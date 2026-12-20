// Actualizaciones automáticas con electron-updater: los instaladores se publican en GitHub Releases
// (ver .github/workflows/release.yml). Solo funciona con la versión instalada (Setup); en desarrollo no hay nada que actualizar.
import { app, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/types'
import { store } from './store'

const HOUR = 3_600_000
let state: UpdateState = { status: app.isPackaged ? 'idle' : 'dev', current: app.getVersion() }
let wired = false

const auto = (): boolean => store().settings.autoUpdate !== false

function set(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch, current: app.getVersion() }
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('dock:update', state)
}

export const getUpdateState = (): UpdateState => state

function explain(e: Error): string {
  const m = (e.message || String(e)).split('\n')[0]
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|net::|getaddrinfo/i.test(m)) return 'Sin conexión con GitHub: se reintentará más tarde.'
  if (/404|Not Found/i.test(m)) return 'Aún no hay versiones publicadas.'
  if (/app-update\.yml/i.test(m)) return 'Esta copia no se actualiza sola: instala la versión con el instalador (Setup).'
  return m.slice(0, 200)
}

function wire(): void {
  if (wired) return
  wired = true
  autoUpdater.autoInstallOnAppQuit = true // si queda descargada, se instala sola al cerrar
  autoUpdater.logger = null
  autoUpdater.on('checking-for-update', () => set({ status: 'checking', error: undefined }))
  autoUpdater.on('update-not-available', () => set({ status: 'none', checkedAt: Date.now(), version: undefined, percent: undefined }))
  autoUpdater.on('update-available', (i) => set({ status: auto() ? 'downloading' : 'available', version: i.version, percent: 0, checkedAt: Date.now() }))
  autoUpdater.on('download-progress', (p) => set({ status: 'downloading', percent: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (i) => set({ status: 'ready', version: i.version, percent: 100 }))
  autoUpdater.on('error', (e) => set({ status: 'error', error: explain(e), checkedAt: Date.now() }))
}

export async function checkForUpdate(): Promise<UpdateState> {
  if (!app.isPackaged) return state
  wire()
  if (['checking', 'downloading', 'ready'].includes(state.status)) return state
  autoUpdater.autoDownload = auto()
  try {
    await autoUpdater.checkForUpdates()
  } catch (e) {
    if (state.status !== 'error') set({ status: 'error', error: explain(e as Error), checkedAt: Date.now() })
  }
  return state
}

export async function downloadUpdate(): Promise<void> {
  if (!app.isPackaged || state.status !== 'available') return
  set({ status: 'downloading', percent: 0 })
  try { await autoUpdater.downloadUpdate() } catch (e) { set({ status: 'error', error: explain(e as Error) }) }
}

/** Cierra la app, instala la versión descargada en silencio y la vuelve a abrir. */
export function installUpdate(): void {
  if (state.status !== 'ready') return
  autoUpdater.quitAndInstall(true, true)
}

export function initUpdater(): void {
  if (!app.isPackaged) return
  wire()
  setTimeout(() => auto() && void checkForUpdate(), 30_000)
  setInterval(() => auto() && void checkForUpdate(), 4 * HOUR)
}
