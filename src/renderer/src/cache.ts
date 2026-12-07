// Caché en memoria del renderer: al reabrir un panel se muestra al instante lo último que se sabía
// y solo se vuelve a consultar (en segundo plano) si los datos son más viejos que `maxAge`.
import { useCallback, useEffect, useRef, useState } from 'react'

interface Entry { data: unknown; at: number }

const cache = new Map<string, Entry>()
const inflight = new Map<string, Promise<unknown>>()

function load<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  let p = inflight.get(key) as Promise<T> | undefined
  if (!p) {
    p = fetcher()
      .then((data) => { cache.set(key, { data, at: Date.now() }); return data })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

/** Precarga los datos de los paneles, de uno en uno, para no disparar la CPU al arrancar. */
export async function warmUp(): Promise<void> {
  const jobs: [string, () => Promise<unknown>][] = [
    ['audio', () => window.dock.audioGet()],
    ['network', () => window.dock.network()],
    ['bluetooth', () => window.dock.bluetooth()],
    ['tray', () => window.dock.tray()],
    ['apps', () => window.dock.apps()]
  ]
  for (const [key, fetcher] of jobs) {
    try { await load(key, fetcher) } catch { /* el panel lo reintentará al abrirse */ }
  }
}

/** Guarda un dato ya conocido (p. ej. tras cambiar el volumen) sin volver a consultarlo. */
export function setCached<T>(key: string, data: T): void {
  cache.set(key, { data, at: Date.now() })
}

interface Options {
  /** Milisegundos durante los que el dato se considera fresco. */
  maxAge: number
  /** Si se indica, refresca cada tantos ms mientras el panel siga abierto. */
  poll?: number
}

export function useCached<T>(key: string, fetcher: () => Promise<T>, { maxAge, poll }: Options) {
  const [data, setData] = useState<T | null>(() => (cache.get(key)?.data as T | undefined) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const fetchRef = useRef(fetcher)
  fetchRef.current = fetcher

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      setData(await load(key, () => fetchRef.current()))
      setError(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setRefreshing(false)
    }
  }, [key])

  useEffect(() => {
    const hit = cache.get(key)
    if (hit) setData(hit.data as T)
    if (!hit || Date.now() - hit.at > maxAge) void refresh()
    if (!poll) return
    const t = window.setInterval(() => void refresh(), poll)
    return () => window.clearInterval(t)
  }, [key, maxAge, poll, refresh])

  const update = useCallback((next: T) => { setCached(key, next); setData(next) }, [key])

  return { data, error, refreshing, refresh, update }
}
