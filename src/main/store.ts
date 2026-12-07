// Persistencia sencilla en JSON dentro de %APPDATA%\<app>\nexu-dock.json.
import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_SETTINGS, type DockSettings, type PinnedApp } from '../shared/types'

export interface StoreData {
  pinned: PinnedApp[]
  settings: DockSettings
  /** true si la barra de Windows estaba oculta por esta app (se restaura al arrancar tras un cierre inesperado). */
  taskbarHidden: boolean
  /** Preferencia del usuario: ocultar la barra de Windows cada vez que arranca Nexu Dock (siempre se restaura al cerrar). */
  keepTaskbarHidden: boolean
}

const file = (): string => join(app.getPath('userData'), 'nexu-dock.json')

let data: StoreData = { pinned: [], settings: { ...DEFAULT_SETTINGS }, taskbarHidden: false, keepTaskbarHidden: false }

export function loadStore(): StoreData {
  try {
    if (existsSync(file())) {
      const raw = JSON.parse(readFileSync(file(), 'utf8')) as Partial<StoreData>
      data = {
        pinned: Array.isArray(raw.pinned) ? raw.pinned : [],
        settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
        taskbarHidden: raw.taskbarHidden === true,
        keepTaskbarHidden: raw.keepTaskbarHidden === true
      }
    }
  } catch {
    // Archivo dañado: se usan valores por defecto y se sobrescribirá al guardar.
  }
  return data
}

export function saveStore(): void {
  // Escritura atómica: temporal + renombrado, para no dejar el JSON a medias.
  const tmp = file() + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
  renameSync(tmp, file())
}

export function store(): StoreData {
  return data
}
