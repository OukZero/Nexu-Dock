// Catálogo de aplicaciones desde el menú Inicio (accesos .lnk) con sus iconos.
import { app, type NativeImage } from 'electron'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, join, basename, extname } from 'node:path'
import { runPs } from './ps'
import type { AppEntry } from '../shared/types'

const iconCache = new Map<string, string | null>()
const pending = new Map<string, Promise<string | null>>()
let active = 0
const waiting: (() => void)[] = []

// Máximo 2 procesos de PowerShell a la vez para no disparar el consumo.
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 2) await new Promise<void>((r) => waiting.push(r))
  active++
  try { return await fn() } finally { active--; waiting.shift()?.() }
}

function cacheFile(path: string): string {
  const key = createHash('sha1').update('v3|' + path.toLowerCase()).digest('hex')
  return join(app.getPath('userData'), 'icons', `${key}.png`)
}

async function extract(path: string): Promise<string | null> {
  const file = cacheFile(path)
  try {
    return 'data:image/png;base64,' + (await readFile(file)).toString('base64')
  } catch { /* no está en caché */ }
  try {
    const r = await slot(() => runPs<{ png: string }>('icon.ps1', ['-Path', path, '-Size', '128']))
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, Buffer.from(r.png, 'base64'))
    return 'data:image/png;base64,' + r.png
  } catch { /* se usa el icono del sistema */ }
  try {
    const img: NativeImage = await app.getFileIcon(path, { size: 'large' })
    return img.isEmpty() ? null : img.toDataURL()
  } catch {
    return null
  }
}

/** Icono en alta resolución (con caché en memoria y disco). */
export function iconFor(path: string): Promise<string | null> {
  if (iconCache.has(path)) return Promise.resolve(iconCache.get(path) ?? null)
  let p = pending.get(path)
  if (!p) {
    p = extract(path).then((d) => { iconCache.set(path, d); pending.delete(path); return d })
    pending.set(path, p)
  }
  return p
}

async function walk(dir: string, out: string[]): Promise<void> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    const full = join(dir, e.name)
    if (e.isDirectory()) await walk(full, out)
    else if (extname(e.name).toLowerCase() === '.lnk') out.push(full)
  }
}

let catalog: Promise<AppEntry[]> | null = null

/** Lista de apps del menú Inicio (usuario + sistema), sin desinstaladores. */
export function listApps(): Promise<AppEntry[]> {
  if (!catalog) catalog = buildCatalog()
  return catalog
}

async function buildCatalog(): Promise<AppEntry[]> {
  const roots = [
    join(process.env.APPDATA ?? '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    join(process.env.ProgramData ?? '', 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  ]
  const files: string[] = []
  for (const r of roots) await walk(r, files)

  const seen = new Set<string>()
  const entries: AppEntry[] = []
  for (const f of files) {
    const name = basename(f, '.lnk')
    if (/uninstall|desinstal|readme|léame|leeme|help|ayuda/i.test(name)) continue
    if (seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    entries.push({ name, path: f, icon: null })
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return entries
}
