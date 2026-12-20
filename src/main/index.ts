// Proceso principal de Nexu Dock: ventana flotante, IPC, atajos y barra de Windows.
import { app, BrowserWindow, dialog, globalShortcut, ipcMain, screen, shell } from 'electron'
import { basename, extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { cpus, freemem, totalmem } from 'node:os'
import { listApps, iconFor } from './apps'
import { loadStore, saveStore, store } from './store'
import { runPs } from './ps'
import { abortChat, resetChat, streamChat } from './chat'
import { setWindowsTaskbarVisible } from './taskbar'
import { releaseAppBar, reservation, reserveAppBar } from './appbar'
import { checkForUpdate, downloadUpdate, getUpdateState, initUpdater, installUpdate } from './updater'
import { sendToBottom, bringToTop, foregroundWindow, hwndOf } from './zorder'
import { listWindows, focusWindow, previewWindow } from './windows'
import { BAR_WIDTH_MIN, autoBarWidth } from '../shared/types'
import type { MediaState, AudioState, DisplayInfo, BluetoothDevice, DockSettings, DockState, NetworkState, OpenWindowEntry, PinnedApp, TrayAppEntry } from '../shared/types'

const HEADROOM = 12            // espacio sobre la barra para el efecto de crecer
const PREVIEW_AREA = 200       // vista previa de ventana + separación
const PANEL_AREA = 440         // panel 430 + separación
const EDIT_AREA = 370          // barra de herramientas del modo edición + separación
const PANEL_WIDTH = 780
const EDIT_WIDTH = 600
const BOTTOM_MARGIN = 12

let win: BrowserWindow | null = null
/** Tablero del modo widget: ventana aparte, fija en el escritorio y por debajo del resto. */
let wwin: BrowserWindow | null = null
let widgetEditing = false
let bottomTimer: NodeJS.Timeout | null = null
let panelOpen = false
let previewOpen = false // espacio extra sobre la barra para la vista previa de una ventana
let fitWidth = 0 // ancho que necesita el contenido de la barra (lo mide la interfaz)
let editing = false

const HUB_C = 36               // centro del botón de la rueda respecto al borde de pantalla
const HUB_BOX = 72
const LABEL_W = 170            // espacio a un lado de la rueda para el nombre de la app bajo el mouse
const SIDE_PANEL_H = 440

// ---------- Ventana ----------

/** Rectángulo utilizable: el área de trabajo, o la pantalla completa si la barra de Windows está oculta. */
function areaOf(s: DockSettings): Electron.Rectangle {
  const d = targetDisplay(s)
  if (store().taskbarHidden) return d.bounds
  const wa = d.workArea
  // El espacio que reservamos nosotros como barra de aplicación no cuenta: la barra se coloca sobre él.
  const r = reservation()
  if (!r || r.displayId !== d.id) return wa
  return r.edge === 'top'
    ? { x: wa.x, y: wa.y - r.thickness, width: wa.width, height: wa.height + r.thickness }
    : { ...wa, height: wa.height + r.thickness }
}

/** En estilo barra la ventana reserva su franja del borde (las ventanas maximizadas no la tapan); en los demás estilos no. */
function syncAppBar(): void {
  if (!win) return
  const s = store().settings
  if (s.style !== 'barra' || !win.isVisible()) { releaseAppBar(); return }
  const d = targetDisplay(s)
  const a = areaOf(s)
  const h = barHeight(s)
  const edge = s.edge === 'top' ? 'top' : 'bottom'
  reserveAppBar(win, d.id, edge, { x: a.x, y: edge === 'top' ? a.y : a.y + a.height - h, width: a.width, height: h })
}

/** Pantalla elegida por el usuario; si ya no existe (monitor desconectado) se usa la principal. */
function targetDisplay(s: DockSettings): Electron.Display {
  return screen.getAllDisplays().find((d) => d.id === s.displayId) ?? screen.getPrimaryDisplay()
}

export function barHeight(s: DockSettings): number {
  return s.iconSize + (s.style === 'barra' ? 18 : 26)
}

export function wheelRadius(iconSize: number, workHeight: number): number {
  return Math.min(140 + iconSize, Math.floor((workHeight - iconSize - 24) / 2))
}

/**
 * Rueda anclada al borde: botón central, abanico de iconos o panel lateral.
 * La ventana tiene SIEMPRE el mismo tamaño (el del mayor contenido posible) y el renderer la hace «transparente al clic»
 * fuera de lo interactivo. Redimensionarla al abrir hacía que el botón saltara de sitio durante unos fotogramas.
 */
function wheelLayout(s: DockSettings): Electron.Rectangle {
  const wa = areaOf(s)
  const R = wheelRadius(s.iconSize, wa.height)
  const wheelW = HUB_C + R + Math.ceil(s.iconSize / 2) + 16 + LABEL_W
  const wheelH = 2 * R + s.iconSize + 24
  const sideH = Math.min(wa.height, SIDE_PANEL_H)
  const maxH = Math.max(wheelH, sideH)
  const cy = Math.min(wa.y + wa.height - maxH / 2, Math.max(wa.y + maxH / 2, wa.y + (wa.height * s.wheelY) / 100))
  const width = Math.min(wa.width, Math.max(wheelW, HUB_BOX + 10 + Math.max(EDIT_WIDTH, PANEL_WIDTH)))
  const height = maxH
  const x = s.side === 'left' ? wa.x : wa.x + wa.width - width
  return { x, y: Math.round(cy - height / 2), width, height }
}

function layoutFor(s: DockSettings, open: boolean, edit: boolean): Electron.Rectangle {
  if (s.style === 'rueda') return wheelLayout(s)
  const wa = areaOf(s)
  const flush = s.style === 'barra'
  const barW = flush ? wa.width : s.barWidth ? Math.min(wa.width, Math.max(BAR_WIDTH_MIN, s.barWidth)) : Math.min(wa.width, fitWidth || autoBarWidth(wa.width))
  const width = Math.min(wa.width, Math.max(barW, edit ? EDIT_WIDTH : open ? PANEL_WIDTH : 0))
  const height = Math.min(wa.height, barHeight(s) + HEADROOM + (edit ? EDIT_AREA : open ? PANEL_AREA : previewOpen ? PREVIEW_AREA : 0))

  const cx = flush || !s.pos ? wa.x + wa.width / 2 : s.pos.cx
  const x = Math.min(wa.x + wa.width - width, Math.max(wa.x, Math.round(cx - width / 2)))
  if (s.edge === 'top') {
    // Anclada arriba: la ventana crece hacia abajo. pos.bottom guarda aquí el borde superior de la barra.
    const topWanted = flush ? wa.y : s.pos ? s.pos.bottom : wa.y + BOTTOM_MARGIN
    const y = Math.min(wa.y + wa.height - height, Math.max(wa.y, topWanted))
    return { x, y, width, height }
  }
  const bottomWanted = flush ? wa.y + wa.height : s.pos ? s.pos.bottom : wa.y + wa.height - BOTTOM_MARGIN
  const bottom = Math.min(wa.y + wa.height, Math.max(wa.y + height, bottomWanted))
  return { x, y: bottom - height, width, height }
}

function applyLayout(): void {
  if (!win) return
  const s = store().settings
  win.setMovable(editing && s.style === 'flotante')
  if (s.style !== 'rueda') win.setIgnoreMouseEvents(false)
  win.setBounds(layoutFor(s, panelOpen, editing))
  syncAppBar()
  syncWidgets()
  syncSink()
  syncAutostart()
}

function rendererLoad(w: BrowserWindow, hash?: string): void {
  if (process.env.ELECTRON_RENDERER_URL) void w.loadURL(process.env.ELECTRON_RENDERER_URL + (hash ? '#' + hash : ''))
  else void w.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
}

// ---------- Modo widget ----------

function createWidgetWindow(): void {
  wwin = new BrowserWindow({
    ...areaOf(store().settings),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    // Sin foco: hacer clic en el tablero no lo sube por encima de las demás ventanas.
    focusable: false,
    show: false,
    title: 'Nexu Widgets',
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: false }
  })
  rendererLoad(wwin, 'widgets')
  wwin.once('ready-to-show', () => { wwin?.showInactive(); if (wwin && !widgetEditing) sendToBottom(wwin) })
  wwin.on('closed', () => { wwin = null; widgetEditing = false })
  // Windows puede subirla al mostrar el escritorio o cambiar de ventana: se vuelve a dejar al fondo.
  if (!bottomTimer) bottomTimer = setInterval(() => { if (wwin && !widgetEditing) sendToBottom(wwin) }, 1500)
}

// ---------- Barra al fondo ----------

let sinkTimer: NodeJS.Timeout | null = null
let sunk = false

/** Si otra ventana tapa la barra, esta se va al fondo; al acercar el mouse a su zona vuelve al frente. */
function syncSink(): void {
  const on = store().settings.sinkBehind && store().settings.style !== 'rueda'
  if (!on) {
    if (sinkTimer) { clearInterval(sinkTimer); sinkTimer = null }
    if (sunk && win) { sunk = false; bringToTop(win) }
    return
  }
  if (sinkTimer) return
  sinkTimer = setInterval(() => {
    if (!win || !win.isVisible()) return
    if (panelOpen || editing) { if (sunk) { sunk = false; bringToTop(win) } return }
    const b = win.getBounds()
    const barH = barHeight(store().settings)
    const bar = store().settings.edge === 'top'
      ? { x: b.x, y: b.y, width: b.width, height: barH }
      : { x: b.x, y: b.y + b.height - barH, width: b.width, height: barH }
    const p = screen.getCursorScreenPoint()
    const hover = p.x >= bar.x && p.x <= bar.x + bar.width && p.y >= bar.y - 6 && p.y <= bar.y + bar.height + 6
    let covered = false
    const fg = foregroundWindow()
    if (fg && fg.hwnd !== hwndOf(win) && !(wwin && fg.hwnd === hwndOf(wwin)) && !['Progman', 'WorkerW', 'Shell_TrayWnd'].includes(fg.cls)) {
      const r = screen.screenToDipRect(null, { x: fg.rect.left, y: fg.rect.top, width: fg.rect.right - fg.rect.left, height: fg.rect.bottom - fg.rect.top })
      covered = r.x < bar.x + bar.width && r.x + r.width > bar.x && r.y < bar.y + bar.height && r.y + r.height > bar.y
    }
    if (covered && !hover && !sunk) {
      sunk = true; win.setAlwaysOnTop(false); sendToBottom(win)
      // El tablero de widgets va siempre por debajo de la barra: así nunca la tapa.
      if (wwin && !widgetEditing) sendToBottom(wwin)
    }
    else if (!sunk && widgetEditing) win.moveTop()
    else if ((!covered || hover) && sunk) { sunk = false; bringToTop(win) }
  }, 350)
}

/** Inicio con el sistema (solo en la versión instalada/empaquetada). */
function syncAutostart(): void {
  if (!app.isPackaged) return
  try { app.setLoginItemSettings({ openAtLogin: store().settings.startWithSystem, path: process.execPath }) } catch { /* ignorar */ }
}

/** Crea, mueve o cierra el tablero según la configuración. */
function syncWidgets(): void {
  const s = store().settings
  if (!s.widget.enabled) {
    if (wwin) { widgetEditing = false; wwin.close() }
    if (bottomTimer) { clearInterval(bottomTimer); bottomTimer = null }
    return
  }
  if (!wwin) { createWidgetWindow(); return }
  wwin.setBounds(areaOf(s))
  if (!widgetEditing) sendToBottom(wwin)
}

function setWidgetEditing(on: boolean): void {
  if (!wwin) return
  widgetEditing = on
  if (on) {
    // Para escribir hace falta foco y quedar por encima mientras se edita; la barra sigue encima de todo.
    wwin.setFocusable(true)
    wwin.setAlwaysOnTop(true, 'floating')
    wwin.focus()
    win?.moveTop()
  } else {
    wwin.setAlwaysOnTop(false)
    wwin.setFocusable(false)
    sendToBottom(wwin)
  }
}

function createWindow(): void {
  win = new BrowserWindow({
    ...layoutFor(store().settings, false, false),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false, // solo se activa en modo edición
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    title: 'Nexu Dock',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })
  win.setAlwaysOnTop(true, 'floating')

  rendererLoad(win)

  win.once('ready-to-show', () => win?.showInactive())
  win.on('closed', () => { win = null })

  // Al terminar de arrastrar en modo edición se guarda la posición.
  win.on('moved', () => {
    if (!win || !editing || store().settings.style !== 'flotante') return
    // Se detecta dónde quedó la barra: en qué pantalla y en qué mitad (arriba/abajo), y los paneles se orientan en consecuencia.
    const b = win.getBounds()
    const cur = store().settings
    const d = screen.getDisplayMatching(b)
    const barH = barHeight(cur)
    const barTop = cur.edge === 'top' ? b.y : b.y + b.height - barH
    const edge = barTop + barH / 2 < (store().taskbarHidden ? d.bounds : d.workArea).y + (store().taskbarHidden ? d.bounds : d.workArea).height / 2 ? 'top' : 'bottom'
    store().settings = {
      ...cur,
      displayId: d.id,
      edge,
      pos: { cx: Math.round(b.x + b.width / 2), bottom: edge === 'top' ? barTop : barTop + barH }
    }
    saveStore()
    applyLayout()
    win.webContents.send('dock:settings-changed')
  })
}

// ---------- Barra de Windows ----------

function setTaskbar(hidden: boolean): void {
  setWindowsTaskbarVisible(!hidden)
  store().taskbarHidden = hidden
  saveStore()
  applyLayout() // el espacio de la barra de Windows pasa a ser utilizable (o deja de serlo)
}

function restoreTaskbarOnExit(): void {
  // Se ejecuta siempre al cerrar Nexu Dock: la barra de Windows vuelve a aparecer.
  if (store().taskbarHidden) {
    try { setWindowsTaskbarVisible(true) } catch { /* ya no se puede hacer nada más */ }
    store().taskbarHidden = false
    try { saveStore() } catch { /* ignorar */ }
  }
}

// ---------- Estado y acciones ----------

async function fullState(): Promise<DockState> {
  return {
    pinned: store().pinned,
    settings: store().settings,
    taskbarHidden: store().taskbarHidden,
    area: (() => { const a = areaOf(store().settings); return { width: a.width, height: a.height } })(),
    now: Date.now()
  }
}

async function pinFromPath(path: string, name?: string): Promise<PinnedApp> {
  const existing = store().pinned.find((p) => p.path.toLowerCase() === path.toLowerCase())
  if (existing) return existing
  const entry: PinnedApp = {
    id: randomUUID(),
    name: name ?? basename(path, extname(path)),
    path
  }
  store().pinned.push(entry)
  saveStore()
  return entry
}

function registerIpc(): void {
  ipcMain.handle('dock:state', () => fullState())

  ipcMain.handle('dock:displays', (): DisplayInfo[] =>
    screen.getAllDisplays().map((d, i) => ({
      id: d.id,
      label: `Pantalla ${i + 1}`,
      primary: d.id === screen.getPrimaryDisplay().id,
      width: d.size.width,
      height: d.size.height
    }))
  )

  ipcMain.handle('dock:settings-set', (e, partial: Partial<DockSettings>) => {
    const cur = store().settings
    // Cambiar de pantalla o de borde invalida la posición manual guardada.
    const moved = ('displayId' in partial && partial.displayId !== cur.displayId) || ('edge' in partial && partial.edge !== cur.edge)
    store().settings = { ...cur, ...partial, ...(moved && !('pos' in partial) ? { pos: null } : {}) }
    saveStore()
    applyLayout()
    // El tablero y la barra son ventanas distintas: la que no hizo el cambio relee la configuración.
    for (const w of BrowserWindow.getAllWindows()) if (w.webContents !== e.sender) w.webContents.send('dock:settings-changed')
    return store().settings
  })

  ipcMain.handle('dock:pin-add', async (_e, path?: string) => {
    if (path) return pinFromPath(path)
    const options: Electron.OpenDialogOptions = {
      title: 'Anclar aplicación',
      properties: ['openFile'],
      filters: [
        { name: 'Aplicaciones y accesos', extensions: ['exe', 'lnk', 'url', 'bat', 'cmd'] },
        { name: 'Todos los archivos', extensions: ['*'] }
      ]
    }
    // La barra es "siempre encima": se baja de nivel para que el diálogo no quede oculto detrás,
    // y se abre sin ventana padre (con padre transparente puede bloquearse).
    win?.setAlwaysOnTop(false)
    try {
      const res = await dialog.showOpenDialog(options)
      if (res.canceled || res.filePaths.length === 0) return null
      return await pinFromPath(res.filePaths[0])
    } catch (err) {
      console.error('pin-add falló:', err)
      return null
    } finally {
      win?.setAlwaysOnTop(true, 'floating')
    }
  })

  ipcMain.handle('dock:pin-remove', (_e, id: string) => {
    store().pinned = store().pinned.filter((p) => p.id !== id)
    saveStore()
    return true
  })

  ipcMain.handle('dock:pin-order', (_e, ids: string[]) => {
    const byId = new Map(store().pinned.map((p) => [p.id, p]))
    store().pinned = ids.map((id) => byId.get(id)).filter((p): p is PinnedApp => !!p)
    saveStore()
    return true
  })

  ipcMain.handle('dock:launch', async (_e, path: string) => {
    if (/^https?:\/\//i.test(path)) { await shell.openExternal(path); return true }
    const err = await shell.openPath(path)
    return err === '' ? true : err
  })

  ipcMain.handle('dock:apps', () => listApps())
  ipcMain.handle('dock:icon', (_e, path: string) => iconFor(path))

  ipcMain.handle('dock:windows', async (): Promise<OpenWindowEntry[]> => {
    try { return listWindows() } catch { return [] }
  })

  ipcMain.handle('dock:preview', (_e, hwnd: number) => previewWindow(hwnd))
  ipcMain.handle('dock:preview-space', (_e, on: boolean) => {
    if (previewOpen === on) return true
    previewOpen = on
    applyLayout()
    return true
  })
  ipcMain.handle('dock:focus', (_e, hwnd: number) => focusWindow(hwnd)
  )

  ipcMain.handle('dock:media', (_e, action: 'get' | 'playpause' | 'next' | 'prev') =>
    runPs<MediaState>('media.ps1', ['-Action', action]).catch(() => ({ available: false, title: '', artist: '', playing: false }))
  )
  ipcMain.handle('dock:audio-get', () => runPs<AudioState>('audio.ps1', ['-Action', 'get']))
  ipcMain.handle('dock:audio-set', (_e, v: number) =>
    runPs<AudioState>('audio.ps1', ['-Action', 'set', '-Value', String(Math.round(v))])
  )
  ipcMain.handle('dock:audio-mute', (_e, m: boolean) =>
    runPs<AudioState>('audio.ps1', ['-Action', 'mute', '-Value', m ? '1' : '0'])
  )

  ipcMain.handle('dock:network', () => runPs<NetworkState>('system.ps1', ['-Action', 'network']))
  ipcMain.handle('dock:bluetooth', () => runPs<BluetoothDevice[]>('system.ps1', ['-Action', 'bluetooth']))
  ipcMain.handle('dock:tray', () => runPs<TrayAppEntry[]>('system.ps1', ['-Action', 'tray']))

  ipcMain.handle('dock:taskbar-toggle', () => {
    const hide = !store().taskbarHidden
    store().keepTaskbarHidden = hide
    setTaskbar(hide)
    return hide
  })

  ipcMain.handle('dock:panel', (_e, open: boolean) => {
    panelOpen = open && !editing
    applyLayout()
    return true
  })

  ipcMain.handle('dock:edit', (_e, on: boolean) => {
    editing = on
    if (on) panelOpen = false
    // applyLayout habilita el arrastre solo durante el modo edición (estilo flotante).
    applyLayout()
    return true
  })

  // Selector de archivos para el tablero (imágenes o aplicaciones). Se baja el «siempre encima» para que el diálogo no quede oculto.
  ipcMain.handle('dock:pick', async (e, kind: 'image' | 'app') => {
    const parent = BrowserWindow.fromWebContents(e.sender)
    const wasTop = parent?.isAlwaysOnTop() ?? false
    if (wasTop) parent?.setAlwaysOnTop(false)
    try {
      const res = await dialog.showOpenDialog({
        title: kind === 'image' ? 'Elegir imagen' : 'Elegir aplicación',
        properties: ['openFile'],
        filters: kind === 'image'
          ? [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }]
          : [{ name: 'Aplicaciones y accesos', extensions: ['exe', 'lnk', 'url', 'bat', 'cmd'] }]
      })
      return res.canceled ? null : res.filePaths[0] ?? null
    } catch { return null } finally {
      if (wasTop) parent?.setAlwaysOnTop(true, 'floating')
    }
  })

  const imageCache = new Map<string, string>()
  ipcMain.handle('dock:image-get', (_e, p: string | null) => {
    if (!p) return null
    try {
      const key = p + '|' + statSync(p).mtimeMs
      const hit = imageCache.get(key)
      if (hit) return hit
      const ext = extname(p).toLowerCase()
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.bmp' ? 'image/bmp' : ext === '.gif' ? 'image/gif' : 'image/jpeg'
      const url = `data:${mime};base64,${readFileSync(p).toString('base64')}`
      if (imageCache.size > 12) imageCache.clear()
      imageCache.set(key, url)
      return url
    } catch { return null }
  })

  // Widgets extra: uso de CPU/RAM y clima (Open-Meteo, sin clave).
  let lastCpu = cpus().map((c) => ({ ...c.times }))
  ipcMain.handle('dock:sysinfo', () => {
    const now = cpus().map((c) => ({ ...c.times }))
    let idle = 0, total = 0
    now.forEach((t, i) => {
      const p = lastCpu[i]
      if (!p) return
      const d = (Object.keys(t) as (keyof typeof t)[]).reduce((a, k) => a + (t[k] - p[k]), 0)
      total += d
      idle += t.idle - p.idle
    })
    lastCpu = now
    return { cpu: total > 0 ? Math.round((1 - idle / total) * 100) : 0, memUsed: totalmem() - freemem(), memTotal: totalmem() }
  })
  ipcMain.handle('dock:weather', async (_e, city: string) => {
    try {
      const q = String(city || '').trim().slice(0, 80)
      if (!q) return null
      const g = (await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(q)}`)).json()) as { results?: { name: string; latitude: number; longitude: number }[] }
      const r = g.results?.[0]
      if (!r) return null
      const w = (await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${r.latitude}&longitude=${r.longitude}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=4&timezone=auto`)).json()) as { current?: { temperature_2m: number; weather_code: number; wind_speed_10m: number }; daily?: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] } }
      if (!w.current) return null
      return { city: r.name, temp: Math.round(w.current.temperature_2m), code: w.current.weather_code, wind: Math.round(w.current.wind_speed_10m), max: Math.round(w.daily?.temperature_2m_max?.[0] ?? w.current.temperature_2m), min: Math.round(w.daily?.temperature_2m_min?.[0] ?? w.current.temperature_2m), days: (w.daily?.time ?? []).slice(1, 4).map((d, i) => ({ label: ['dom','lun','mar','mié','jue','vie','sáb'][new Date(d + 'T12:00:00').getDay()], code: w.daily!.weather_code[i + 1], max: Math.round(w.daily!.temperature_2m_max[i + 1]) })) }
    } catch { return null }
  })
  // Escribir en el tablero (notas, tareas) necesita foco: se concede solo mientras dura el campo de texto.
  ipcMain.handle('widgets:typing', (_e, on: boolean) => {
    if (!wwin || widgetEditing) return true
    if (on) { wwin.setFocusable(true); wwin.focus() } else { wwin.setFocusable(false); sendToBottom(wwin) }
    return true
  })

  ipcMain.handle('widgets:edit', (_e, on: boolean) => { setWidgetEditing(on); return true })
  // Desde los ajustes de la barra: abre el editor del tablero (lo crea si aún no existe).
  ipcMain.handle('widgets:open-editor', () => {
    const s = store().settings
    if (!s.widget.enabled) {
      store().settings = { ...s, widget: { ...s.widget, enabled: true } }
      saveStore()
      syncWidgets()
    }
    const w = wwin
    if (!w) return false
    const send = (): void => w.webContents.send('widgets:open-editor')
    if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send)
    else send()
    return true
  })

  ipcMain.handle('dock:ignore', (e, ignore: boolean) => {
    const w = BrowserWindow.fromWebContents(e.sender)
    if (ignore) w?.setIgnoreMouseEvents(true, { forward: true })
    else w?.setIgnoreMouseEvents(false)
    return true
  })

  ipcMain.handle('dock:reset-pos', () => {
    store().settings = { ...store().settings, pos: null }
    saveStore()
    applyLayout()
    return true
  })

  ipcMain.handle('chat:reset', () => { resetChat(); return true })
  ipcMain.handle('chat:abort', (_e, id: string) => { abortChat(id); return true })
  ipcMain.handle('chat:send', async (e, id: string, text: string) => {
    try {
      await streamChat(id, String(text).slice(0, 8000), (t) => e.sender.send('chat:delta', id, t))
      return null
    } catch (err) {
      return (err as Error).message
    }
  })
  ipcMain.handle('dock:quit', () => { app.quit(); return true })
  ipcMain.on('dock:fit', (_e, w: number) => {
    const n = Math.round(Number(w))
    if (!Number.isFinite(n) || n < 120 || Math.abs(n - fitWidth) < 2) return
    fitWidth = n
    applyLayout()
  })
  ipcMain.handle('dock:update-state', () => getUpdateState())
  ipcMain.handle('dock:update-check', () => checkForUpdate())
  ipcMain.handle('dock:update-download', () => downloadUpdate())
  ipcMain.handle('dock:update-install', () => { installUpdate(); return true })
}

// ---------- Ciclo de vida ----------

// Menos memoria: límite de heap de V8 y sin funciones de Chromium que la barra no usa.
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=96')
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,CalculateNativeWinOcclusion')

// Un error inesperado no debe tumbar la barra.
process.on('uncaughtException', (err) => console.error('uncaughtException:', err))
process.on('unhandledRejection', (err) => console.error('unhandledRejection:', err))

const gotLock =app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) { win.show(); win.focus() }
  })

  app.whenReady().then(async () => {
    loadStore()
    // Si la sesión anterior terminó sin restaurar la barra, se restaura ahora.
    if (store().taskbarHidden) setTaskbar(false)

    registerIpc()
    createWindow()
    syncWidgets()
    initUpdater()
    // Recuerda la preferencia: si la barra de Windows estaba oculta al cerrar, se vuelve a ocultar al abrir.
    if (store().keepTaskbarHidden) setTaskbar(true)

    globalShortcut.register('Control+Alt+Space', () => {
      if (!win) return
      if (win.isVisible()) { win.hide(); releaseAppBar() }
      else { win.show(); applyLayout(); win.webContents.send('dock:focus-search') }
    })

    // Vigilante: si algo le quita a la barra su lugar encima (o la ventana pierde el estado «siempre visible»), se restaura.
    setInterval(() => {
      if (!win || win.isDestroyed() || !win.isVisible() || sunk) return
      if (!win.isAlwaysOnTop()) bringToTop(win)
      else if (widgetEditing) win.moveTop()
    }, 1500)

    screen.on('display-metrics-changed', applyLayout)
    screen.on('display-added', applyLayout)
    screen.on('display-removed', applyLayout)
  })

  app.on('window-all-closed', () => app.quit())

  app.on('before-quit', () => {
    releaseAppBar()
    restoreTaskbarOnExit()
  })

  app.on('will-quit', () => globalShortcut.unregisterAll())

  process.on('exit', () => { if (store().taskbarHidden) restoreTaskbarOnExit() })
  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => { restoreTaskbarOnExit(); app.quit() })
  }
}

