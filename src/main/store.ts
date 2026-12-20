// Persistencia sencilla en JSON dentro de %APPDATA%\<app>\nexu-dock.json.
import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_FX, DEFAULT_SETTINGS, DEFAULT_STUDY, DEFAULT_WIDGET, type DockSettings, type PinnedApp } from '../shared/types'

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

/** Mezcla con los valores por defecto y convierte ajustes de versiones anteriores. */
function migrate(raw: Record<string, unknown> = {}): DockSettings {
  const old = raw as Partial<DockSettings> & { glass?: boolean; wallpaper?: string | null }
  const s = { ...DEFAULT_SETTINGS, ...old } as DockSettings & { glass?: boolean; wallpaper?: string | null }
  const widget = { ...DEFAULT_WIDGET, ...(old.widget ?? {}) }
  if (!Array.isArray(widget.photos) || widget.photos.length !== 3) widget.photos = [null, null, null]
  if (!Array.isArray(widget.links)) widget.links = []
  if (!Array.isArray(widget.extras)) widget.extras = []
  widget.study = { ...DEFAULT_STUDY, ...(widget.study ?? {}) }
  if (!['estudio', 'completo', 'anime'].includes(widget.layout)) widget.layout = 'clasico'
  if (!Array.isArray(s.customThemes)) s.customThemes = []
  if (typeof s.customCss !== 'string') s.customCss = ''
  s.fx = { ...DEFAULT_FX, ...(old.fx ?? {}) }
  // Antes existían el estilo «escritorio» y el interruptor de cristal.
  if ((raw.style as string) === 'escritorio') {
    s.style = 'flotante'
    widget.enabled = true
    if (old.wallpaper) widget.bg = old.wallpaper
  }
  if (old.glass && !raw.skin) s.skin = 'cristal'
  delete s.glass
  delete s.wallpaper
  return { ...s, widget }
}

export function loadStore(): StoreData {
  try {
    if (existsSync(file())) {
      const raw = JSON.parse(readFileSync(file(), 'utf8')) as Partial<StoreData>
      data = {
        pinned: Array.isArray(raw.pinned) ? raw.pinned : [],
        settings: migrate(raw.settings as Record<string, unknown> | undefined),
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
