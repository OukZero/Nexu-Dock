// Tipos compartidos entre el proceso principal, el preload y el renderer.

export type BarStyle = 'barra' | 'flotante' | 'rueda' | 'escritorio'

export interface PinnedApp {
  id: string
  name: string
  /** Ruta al .exe, .lnk o documento a abrir. */
  path: string
  /** Icono en data URL, rellenado por el proceso principal al entregar el estado. */
  icon?: string | null
}

export type ThemeId = 'terracota' | 'medianoche' | 'bosque' | 'grafito' | 'violeta' | 'rosa' | 'claro'

export interface DockSettings {
  style: BarStyle
  /** Efecto de crecer el icono al pasar el mouse. */
  zoom: boolean
  /** Factor máximo de crecimiento (1.0 = sin efecto). */
  zoomFactor: number
  /** Muestra la hora en la barra. */
  showClock: boolean
  /** Tamaño de los iconos en px (define la altura de la barra). */
  iconSize: number
  /** Ancho de la barra en px; 0 = automático. */
  barWidth: number
  /** Posición guardada (centro horizontal y borde inferior, en coordenadas de pantalla); null = por defecto. */
  pos: { cx: number; bottom: number } | null
  /** Estilo rueda: lado de la pantalla donde queda anclada. */
  side: 'left' | 'right'
  /** Tema de colores. */
  theme: ThemeId
  /** Pantalla donde vive la barra (id de Electron); null = la principal. */
  displayId: number | null
  /** Barras flotante/clásica: borde de la pantalla donde se ancla; los paneles se abren hacia el lado contrario. */
  edge: 'bottom' | 'top'
  /** Estilo rueda: altura del centro sobre el área de trabajo, en % (0-100). */
  wheelY: number
  /** Aspecto de cristal esmerilado (translúcido). */
  glass: boolean
  /** Estilo escritorio: ruta de la imagen de fondo; null = sin imagen. */
  wallpaper: string | null
}

export interface DisplayInfo {
  id: number
  label: string
  primary: boolean
  width: number
  height: number
}

export interface AppEntry {
  name: string
  path: string
  /** Icono en data URL (PNG), si se pudo obtener. */
  icon: string | null
}

export interface OpenWindowEntry {
  pid: number
  name: string
  title: string
}

export interface AudioState {
  volume: number // 0-100
  muted: boolean
}

export interface MediaState {
  available: boolean
  title: string
  artist: string
  playing: boolean
}

export interface NetworkState {
  connected: boolean
  type: 'wifi' | 'ethernet' | 'otra' | 'ninguna'
  detail: string
}

export interface BluetoothDevice {
  name: string
  connected: boolean
  /** Porcentaje 0-100, o null si el dispositivo no lo reporta. */
  battery: number | null
}

export interface TrayAppEntry {
  name: string
  path: string
  /** true = el usuario la dejó visible en la bandeja. */
  promoted: boolean
}

export interface DockState {
  pinned: PinnedApp[]
  settings: DockSettings
  taskbarHidden: boolean
  /** Área que la barra puede usar en su pantalla (toda la pantalla si la barra de Windows está oculta). */
  area: { width: number; height: number }
  now: number
}

export const THEMES: { id: ThemeId; label: string; colors: [string, string, string] }[] = [
  { id: 'terracota', label: 'Terracota', colors: ['#1f1b19', '#36302c', '#e0805c'] },
  { id: 'medianoche', label: 'Medianoche', colors: ['#12151f', '#1a1e2e', '#6ea0ff'] },
  { id: 'bosque', label: 'Bosque', colors: ['#131a16', '#1e2923', '#5fcf8f'] },
  { id: 'grafito', label: 'Grafito', colors: ['#151515', '#242424', '#d4d4d8'] },
  { id: 'violeta', label: 'Violeta', colors: ['#1a1424', '#2a203c', '#b78cff'] },
  { id: 'rosa', label: 'Rosa', colors: ['#221419', '#382129', '#ff7aa8'] },
  { id: 'claro', label: 'Claro', colors: ['#f3f1ee', '#faf8f5', '#d2602f'] }
]

export const DEFAULT_SETTINGS: DockSettings = {
  style: 'flotante',
  zoom: true,
  zoomFactor: 1.35,
  showClock: true,
  iconSize: 46,
  barWidth: 0,
  pos: null,
  side: 'right',
  wheelY: 50,
  theme: 'terracota',
  displayId: null,
  edge: 'bottom',
  glass: false,
  wallpaper: null
}

export const ICON_SIZE_RANGE = { min: 32, max: 72 }
export const BAR_WIDTH_MIN = 380
/** Ancho automático de la barra para un ancho de área de trabajo dado. */
export const autoBarWidth = (workWidth: number): number => Math.min(workWidth - 40, 1040)
