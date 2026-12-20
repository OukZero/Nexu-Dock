// Tipos compartidos entre el proceso principal, el preload y el renderer.

export type BarStyle = 'barra' | 'flotante' | 'rueda'

/** Rediseños de la barra (forma, bordes y relieve); independientes del tema de color. */
export type SkinId = 'clasico' | 'cristal' | 'minimal' | 'neon' | 'burbuja' | 'retro'

export interface PinnedApp {
  id: string
  name: string
  /** Ruta al .exe, .lnk o documento a abrir. */
  path: string
  /** Icono en data URL, rellenado por el proceso principal al entregar el estado. */
  icon?: string | null
}

export type ThemeId =
  | 'terracota' | 'medianoche' | 'bosque' | 'grafito' | 'violeta' | 'rosa' | 'claro'
  | 'sakura' | 'oceano' | 'neon' | 'atardecer' | 'menta' | 'cielo' | 'aurora'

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
  /** Id de un tema incorporado o de uno propio (`customThemes`). */
  theme: string
  /** Pantalla donde vive la barra (id de Electron); null = la principal. */
  displayId: number | null
  /** Barras flotante/clásica: borde de la pantalla donde se ancla; los paneles se abren hacia el lado contrario. */
  edge: 'bottom' | 'top'
  /** Estilo rueda: altura del centro sobre el área de trabajo, en % (0-100). */
  wheelY: number
  /** Rediseño de la barra. */
  skin: SkinId
  /** Radio de las esquinas en px; null = el del rediseño. */
  radius: number | null
  /** Opacidad del fondo de la barra, 30-100. */
  barAlpha: number
  /** Color de acento propio (#rrggbb); null = el del tema. */
  accent: string | null
  /** Modo widget: tablero fijo en el escritorio, por debajo de las ventanas, hasta que se desactive. */
  widget: WidgetConfig
  /** Temas de colores creados por el usuario. */
  customThemes: CustomTheme[]
  /** CSS libre que se aplica a la barra y al tablero. */
  customCss: string
  /** Efectos visuales de la barra. */
  fx: BarFx
  /** Muestra en la barra las ventanas abiertas (con indicador en las ancladas). */
  showOpen: boolean
  /** La barra se va al fondo cuando otra ventana la tapa y vuelve al acercar el mouse. */
  sinkBehind: boolean
  /** Inicia Nexu Dock al iniciar sesión en Windows. */
  startWithSystem: boolean
  /** Descargar las actualizaciones automáticamente. */
  autoUpdate: boolean
}

export interface BarFx {
  /** Resplandor del color de acento alrededor de la barra. */
  glow: boolean
  /** Borde animado con degradado giratorio. */
  border: boolean
  /** Destello que recorre la barra. */
  shine: boolean
  /** Flotación suave. */
  float: boolean
  /** Brillo bajo el icono al pasar el mouse. */
  iconGlow: boolean
  /** Rebote al abrir una app. */
  bounce: boolean
  /** Desenfoque del fondo en px (0 = ninguno). */
  blur: number
}

export const DEFAULT_FX: BarFx = { glow: false, border: false, shine: false, float: false, iconGlow: false, bounce: true, blur: 0 }

export interface CustomTheme {
  id: string
  name: string
  dark: boolean
  surface: string
  bar: string
  text: string
  accent: string
}

export type ExtraType = 'notes' | 'tasks' | 'system' | 'timer' | 'weather' | 'clock' | 'calendar' | 'calculator' | 'stopwatch' | 'countdown' | 'worldclock'

export interface ExtraWidget {
  id: string
  type: ExtraType
  /** Centro del widget como % del área del tablero. */
  x: number
  y: number
  text?: string
  tasks?: { id: string; text: string; done: boolean }[]
  city?: string
  /** Cuenta atrás: fecha objetivo (YYYY-MM-DD) y etiqueta. */
  target?: string
  label?: string
  /** Reloj mundial: zonas horarias IANA. */
  zones?: string[]
}

export const EXTRA_TYPES: { type: ExtraType; label: string }[] = [
  { type: 'notes', label: 'Notas' },
  { type: 'tasks', label: 'Tareas' },
  { type: 'system', label: 'Sistema' },
  { type: 'timer', label: 'Temporizador' },
  { type: 'weather', label: 'Clima' },
  { type: 'clock', label: 'Reloj' },
  { type: 'calendar', label: 'Calendario' },
  { type: 'calculator', label: 'Calculadora' },
  { type: 'stopwatch', label: 'Cronómetro' },
  { type: 'countdown', label: 'Cuenta atrás' },
  { type: 'worldclock', label: 'Reloj mundial' }
]

export interface SystemInfo { cpu: number; memUsed: number; memTotal: number }
export interface WeatherInfo { city: string; temp: number; code: number; wind: number; max?: number; min?: number; days?: { label: string; code: number; max: number }[] }

export interface QuickLink {
  id: string
  name: string
  /** Ruta a una aplicación o dirección http(s). */
  target: string
}

export type WidgetLayout = 'clasico' | 'estudio' | 'completo' | 'anime'

export interface StudyData {
  schedule: { id: string; start: string; end: string; title: string; sub: string }[]
  tasks: { id: string; text: string; when: string; done: boolean; star: boolean }[]
  deadlines: { id: string; title: string; due: string; level: 'Alta' | 'Media' | 'Baja' }[]
  notes: string
  habits: { id: string; name: string; days: boolean[] }[]
  city: string
  focusMin: number
  restMin: number
  playlist: string
  playlistSub: string
  hour12: boolean
  /** Zonas horarias del reloj mundial (diseño completo). */
  zones?: string[]
}


export const DEFAULT_STUDY: StudyData = {
  schedule: [],
  tasks: [],
  deadlines: [],
  notes: '',
  habits: [{ id: 'h1', name: 'Estudiar', days: Array(7).fill(false) }, { id: 'h2', name: 'Ejercicio', days: Array(7).fill(false) }],
  city: 'Madrid',
  focusMin: 25,
  restMin: 5,
  playlist: 'Playlist de estudio',
  playlistSub: 'Lo-Fi · Concentración',
  hour12: false
}

export interface WidgetConfig {
  /** Diseño del tablero: el clásico (cristal con personaje) o el panel de estudio. */
  layout: WidgetLayout
  study: StudyData
  enabled: boolean
  /** Imagen de fondo a pantalla completa (ruta). */
  bg: string | null
  /** Oscurecer el fondo, 0-80 %. */
  bgDim: number
  /** Imagen del personaje (mejor PNG con fondo transparente) y su colocación sobre el tablero, en %. */
  char: string | null
  charX: number
  charY: number
  charScale: number
  charFlip: boolean
  /** Tres fotos de la columna derecha. */
  photos: (string | null)[]
  userName: string
  /** Texto vertical junto al personaje. */
  tagline: string
  /** Tamaño del tablero como % del área libre. */
  boardW: number
  boardH: number
  /** Cristal del tablero: desenfoque en px y opacidad del tinte, 0-60 %. */
  blur: number
  tint: number
  showClock: boolean
  showCalendar: boolean
  showMusic: boolean
  showPhotos: boolean
  showLinks: boolean
  showGreeting: boolean
  links: QuickLink[]
  /** Widgets adicionales colocables libremente sobre el tablero. */
  extras: ExtraWidget[]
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
  /** Identificador de la ventana (HWND). */
  hwnd: number
  minimized?: boolean
  pid: number
  name: string
  title: string
  /** Ruta del ejecutable, si se pudo leer. */
  path?: string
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

export interface UpdateState {
  /** dev = ejecutando desde el código (sin actualizaciones). */
  status: 'dev' | 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'error'
  current: string
  version?: string
  percent?: number
  checkedAt?: number
  error?: string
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
  { id: 'claro', label: 'Claro', colors: ['#f3f1ee', '#faf8f5', '#d2602f'] },
  { id: 'sakura', label: 'Sakura', colors: ['#fdf0f4', '#ffffff', '#e8648f'] },
  { id: 'oceano', label: 'Océano', colors: ['#0e1b21', '#162930', '#2fc6c0'] },
  { id: 'neon', label: 'Neón', colors: ['#0b0b12', '#16101f', '#ff2ea6'] },
  { id: 'atardecer', label: 'Atardecer', colors: ['#1d1424', '#33192d', '#ff9a4d'] },
  { id: 'menta', label: 'Menta', colors: ['#eef6f2', '#ffffff', '#1fa37a'] },
  { id: 'cielo', label: 'Cielo', colors: ['#e9f1fb', '#ffffff', '#3b82f6'] },
  { id: 'aurora', label: 'Aurora', colors: ['#0c0b1f', '#1d1a3a', '#8b5cf6'] }
]

export const SKINS: { id: SkinId; label: string; hint: string }[] = [
  { id: 'clasico', label: 'Clásico', hint: 'Sólido y limpio' },
  { id: 'cristal', label: 'Cristal', hint: 'Translúcido' },
  { id: 'minimal', label: 'Minimal', hint: 'Ligero, sin bordes' },
  { id: 'neon', label: 'Neón', hint: 'Borde luminoso' },
  { id: 'burbuja', label: 'Burbuja', hint: 'Redondeado total' },
  { id: 'retro', label: 'Retro', hint: 'Biselado cuadrado' }
]

export const DEFAULT_WIDGET: WidgetConfig = {
  layout: 'clasico',
  study: DEFAULT_STUDY,
  enabled: false,
  bg: null,
  bgDim: 10,
  char: null,
  charX: 50,
  charY: 50,
  charScale: 100,
  charFlip: false,
  photos: [null, null, null],
  userName: 'Nexu',
  tagline: '',
  boardW: 88,
  boardH: 78,
  blur: 14,
  tint: 22,
  showClock: true,
  showCalendar: true,
  showMusic: true,
  showPhotos: true,
  showLinks: true,
  showGreeting: true,
  links: [],
  extras: []
}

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
  skin: 'clasico',
  radius: null,
  barAlpha: 100,
  accent: null,
  widget: DEFAULT_WIDGET,
  customThemes: [],
  customCss: '',
  fx: DEFAULT_FX,
  showOpen: true,
  sinkBehind: false,
  startWithSystem: false,
  autoUpdate: true
}

export const ICON_SIZE_RANGE = { min: 32, max: 72 }
export const BAR_WIDTH_MIN = 380
/** Ancho automático de la barra para un ancho de área de trabajo dado. */
export const autoBarWidth = (workWidth: number): number => Math.min(workWidth - 40, 1040)
