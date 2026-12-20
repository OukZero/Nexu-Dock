import { createPortal } from 'react-dom'
import { ThemeStudio } from './ThemeStudio'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { useCached } from '../cache'
import {
  AppIcon, IconApp, IconBluetooth, IconClose, IconEthernet, IconMove, IconPause, IconPin, IconPlay, IconPlus, IconSearch, IconSkip, IconWidgets, IconSpark, IconVolume, IconWifi
} from './Icons'
import type {
  AppEntry, AudioState, MediaState, BarStyle, BluetoothDevice, DockState, NetworkState, OpenWindowEntry, TrayAppEntry, UpdateState
} from '../../../shared/types'
import { SKINS, THEMES } from '../../../shared/types'

export type PanelId = 'widgets' | 'buscar' | 'claude' | 'sonido' | 'red' | 'bluetooth' | 'bandeja' | 'ajustes'

interface Props {
  id: PanelId
  state: DockState
  onClose: () => void
  onChanged: () => void
  onPanel: (p: PanelId) => void
  onEdit: () => void
}

const TITLES: Record<PanelId, string> = {
  widgets: 'Widgets',
  buscar: 'Buscar',
  claude: 'Claude',
  sonido: 'Sonido',
  red: 'Red',
  bluetooth: 'Bluetooth',
  bandeja: 'Bandeja oculta',
  ajustes: 'Ajustes'
}

const GLYPHS: Record<PanelId, ReactNode> = {
  widgets: <IconWidgets width={15} height={15} />,
  buscar: <IconSearch width={15} height={15} />,
  claude: <IconSpark width={15} height={15} />,
  sonido: <IconVolume width={15} height={15} />,
  red: <IconWifi width={15} height={15} />,
  bluetooth: <IconBluetooth width={15} height={15} />,
  bandeja: <IconApp width={15} height={15} />,
  ajustes: <IconPin width={15} height={15} />
}

export function Panel(props: Props) {
  const search = props.id === 'buscar'
  const [slot, setSlot] = useState<HTMLElement | null>(null) // hueco de la cabecera para acciones propias del panel
  return (
    <section key={props.id} className={`panel panel--${props.id} ${search ? 'panel--search' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape') props.onClose() }}>
      {!search && (
        <header className="panel-head">
          <h2><span className="panel-glyph">{GLYPHS[props.id]}</span>{TITLES[props.id]}</h2>
          <div className="head-actions">
            <span ref={setSlot} className="head-slot" />
            <button className="round-btn" onClick={props.onClose} title="Cerrar"><IconClose width={14} height={14} /></button>
          </div>
        </header>
      )}
      <div className="panel-body">
        {props.id === 'widgets' && <WidgetsPanel />}
        {props.id === 'buscar' && <SearchPanel {...props} />}
        {props.id === 'claude' && <ChatPanel slot={slot} />}
        {props.id === 'sonido' && <SoundPanel />}
        {props.id === 'red' && <NetworkPanel />}
        {props.id === 'bluetooth' && <BluetoothPanel />}
        {props.id === 'bandeja' && <TrayPanel />}
        {props.id === 'ajustes' && <SettingsPanel {...props} />}
      </div>
    </section>
  )
}

// ---------- Widgets ----------

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']

export function WidgetsPanel() {
  const [now, setNow] = useState(() => new Date())
  const [media, setMedia] = useState<MediaState | null>(null)
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    let alive = true
    const load = () => void window.dock.media('get').then((m) => alive && setMedia(m))
    load()
    const t = setInterval(load, 4000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const act = (a: 'playpause' | 'next' | 'prev') => void window.dock.media(a).then(setMedia)

  const y = now.getFullYear()
  const m = now.getMonth()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7 // lunes = 0
  const total = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)]
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')

  return (
    <div className="widgets">
      <div className="w-card w-clock">
        <div className="w-time">{hh}<span>:</span>{mm}</div>
        <div className="w-date">{DAYS[(now.getDay() + 6) % 7]}, {now.getDate()} de {MONTHS[m]}</div>
      </div>
      <div className="w-card w-cal">
        <div className="w-cal-title">{MONTHS[m]} {y}</div>
        <div className="w-cal-grid">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => <b key={i}>{d}</b>)}
          {cells.map((d, i) => <span key={i} className={d === now.getDate() ? 'is-today' : ''}>{d ?? ''}</span>)}
        </div>
      </div>
      <div className="w-card w-media">
        <div className="w-media-art"><IconVolume width={22} height={22} /></div>
        <div className="w-media-info">
          <strong>{media?.available ? media.title || 'Sin título' : 'Nada en reproducción'}</strong>
          <small>{media?.available ? media.artist : 'Reproduce música o un vídeo'}</small>
        </div>
        <div className="w-media-ctl">
          <button className="round-btn" disabled={!media?.available} onClick={() => act('prev')} title="Anterior"><IconSkip back width={16} height={16} /></button>
          <button className="round-btn round-btn--big" disabled={!media?.available} onClick={() => act('playpause')} title="Reproducir / pausar">
            {media?.playing ? <IconPause width={18} height={18} /> : <IconPlay width={18} height={18} />}
          </button>
          <button className="round-btn" disabled={!media?.available} onClick={() => act('next')} title="Siguiente"><IconSkip width={16} height={16} /></button>
        </div>
      </div>
    </div>
  )
}

// ---------- Buscador ----------

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Puntuación de coincidencia: 0 = no coincide. Prefiere inicio de nombre, inicio de palabra, contiene y siglas. */
function score(name: string, q: string): number {
  if (!q) return 1
  const n = normalize(name)
  if (n === q) return 100
  if (n.startsWith(q)) return 90 - Math.min(n.length - q.length, 30) * 0.2
  const words = n.split(/[\s\-_.()]+/)
  if (words.some((w) => w.startsWith(q))) return 70
  const idx = n.indexOf(q)
  if (idx >= 0) return 55 - Math.min(idx, 20) * 0.3
  // siglas (p. ej. "vsc" → Visual Studio Code)
  const initials = words.filter(Boolean).map((w) => w[0]).join('')
  if (initials.includes(q)) return 45
  // letras en orden
  let i = 0
  for (const ch of n) if (ch === q[i]) i++
  return i === q.length && q.length >= 3 ? 20 : 0
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const n = normalize(text)
  const i = n.indexOf(q)
  if (i < 0 || n.length !== text.length) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

interface Result {
  key: string
  group: string
  name: string
  sub: string
  path: string | null
  badge?: string
  run: () => Promise<unknown>
  pin?: { pinned: boolean; toggle: () => void }
}

const QUICK: { name: string; sub: string; target: string }[] = [
  { name: 'Configuración de Windows', sub: 'Ajustes del sistema', target: 'ms-settings:' },
  { name: 'Explorador de archivos', sub: 'Abrir carpetas y archivos', target: 'explorer.exe' },
  { name: 'Administrador de tareas', sub: 'Procesos y rendimiento', target: 'taskmgr.exe' },
  { name: 'Calculadora', sub: 'Cálculos rápidos', target: 'calc.exe' }
]

function SearchPanel({ state, onClose, onChanged }: Props) {
  const [query, setQuery] = useState('')
  const { data: appsData } = useCached<AppEntry[]>('apps', () => window.dock.apps(), { maxAge: 5 * 60_000 })
  const apps = appsData ?? []
  const [windows, setWindows] = useState<OpenWindowEntry[]>([])
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    void window.dock.windows().then(setWindows)
  }, [])

  const q = normalize(query.trim())
  const pinnedPaths = useMemo(() => new Set(state.pinned.map((p) => p.path.toLowerCase())), [state.pinned])

  const results = useMemo<Result[]>(() => {
    const launch = (path: string) => async () => {
      const r = await window.dock.launch(path)
      if (r === true) onClose()
      return r
    }
    const out: (Result & { s: number })[] = []

    for (const p of state.pinned) {
      const s = score(p.name, q)
      if (s) out.push({ s: s + 8, key: 'p' + p.id, group: 'Anclados', name: p.name, sub: 'En la barra', path: p.path, run: launch(p.path),
        pin: { pinned: true, toggle: () => void window.dock.pinRemove(p.id).then(onChanged) } })
    }
    for (const w of windows) {
      const s = Math.max(score(w.name, q), score(w.title, q) * 0.8)
      if (s) out.push({ s: s + 4, key: 'w' + w.pid, group: 'Abiertas', name: w.name, sub: w.title, path: null, badge: 'Abierta',
        run: async () => { await window.dock.focus(w.pid); onClose() } })
    }
    for (const a of apps) {
      if (pinnedPaths.has(a.path.toLowerCase())) continue
      const s = score(a.name, q)
      if (s) out.push({ s, key: 'a' + a.path, group: 'Aplicaciones', name: a.name, sub: 'Menú Inicio', path: a.path, run: launch(a.path),
        pin: { pinned: false, toggle: () => void window.dock.pinAdd(a.path).then(onChanged) } })
    }
    if (q) {
      for (const k of QUICK) {
        const s = score(k.name, q)
        if (s) out.push({ s: s - 1, key: 'q' + k.target, group: 'Accesos rápidos', name: k.name, sub: k.sub, path: null, run: launch(k.target) })
      }
    }

    const order = ['Anclados', 'Abiertas', 'Aplicaciones', 'Accesos rápidos']
    const byGroup = new Map<string, (Result & { s: number })[]>()
    for (const r of out) byGroup.set(r.group, [...(byGroup.get(r.group) ?? []), r])
    const flat: Result[] = []
    for (const g of order) {
      const list = (byGroup.get(g) ?? []).sort((x, y) => y.s - x.s || x.name.localeCompare(y.name, 'es'))
      flat.push(...list.slice(0, g === 'Aplicaciones' ? (q ? 12 : 6) : 8))
    }
    return flat
  }, [q, state.pinned, apps, windows, pinnedPaths, onClose, onChanged])

  useEffect(() => { setSel(0) }, [q])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[data-sel="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [sel, results])

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
    else if (e.key === 'Enter') { void results[sel]?.run() }
    else if (e.key === 'Tab' && results[sel]?.pin) { e.preventDefault(); results[sel].pin!.toggle() }
  }

  let lastGroup = ''
  return (
    <div className="search">
      <div className="search-box">
        <IconSearch width={20} height={20} />
        <input
          ref={inputRef}
          placeholder="Busca apps, ventanas abiertas o ajustes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKey}
          spellCheck={false}
        />
        {query && <button className="round-btn" onClick={() => { setQuery(''); inputRef.current?.focus() }}><IconClose width={12} height={12} /></button>}
      </div>

      <div className="results" ref={listRef}>
        {results.map((r, i) => {
          const head = r.group !== lastGroup ? <div className="group-title">{r.group}</div> : null
          lastGroup = r.group
          return (
            <div key={r.key}>
              {head}
              <div className={`result ${i === sel ? 'is-sel' : ''}`} data-sel={i === sel} onMouseMove={() => setSel(i)} onClick={() => void r.run()}>
                {r.path ? <AppIcon className="result-icon" path={r.path} name={r.name} /> : <span className="result-icon result-icon--generic"><IconApp width={20} height={20} /></span>}
                <div className="result-text">
                  <span className="result-name"><Highlight text={r.name} q={q} /></span>
                  <small>{r.sub}</small>
                </div>
                {r.badge && <span className="badge">{r.badge}</span>}
                {r.pin && (
                  <button
                    className={`pin-btn ${r.pin.pinned ? 'is-on' : ''}`}
                    title={r.pin.pinned ? 'Quitar de la barra' : 'Anclar a la barra'}
                    onClick={(e) => { e.stopPropagation(); r.pin!.toggle() }}
                  >
                    {r.pin.pinned ? <IconPin width={15} height={15} /> : <IconPlus width={15} height={15} />}
                    <span>{r.pin.pinned ? 'Anclada' : 'Anclar'}</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {results.length === 0 && (
          <div className="empty"><IconSearch width={28} height={28} /><p>Sin resultados para «{query}»</p></div>
        )}
      </div>

      <footer className="search-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
        <span><kbd>Enter</kbd> abrir</span>
        <span><kbd>Tab</kbd> anclar</span>
        <span><kbd>Esc</kbd> cerrar</span>
        <button className="link-btn" onClick={() => void window.dock.pinAdd().then((p) => { if (p) onChanged() })}>
          <IconPlus width={14} height={14} /> Anclar archivo…
        </button>
      </footer>
    </div>
  )
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}

// ---------- Sonido ----------

function SoundPanel() {
  const { data: audio, error: err, update } = useCached<AudioState>('audio', () => window.dock.audioGet(), { maxAge: 5_000 })
  const [actionError, setActionError] = useState<string | null>(null)
  const error = actionError ?? (audio ? null : err)
  const timer = useRef<number | undefined>(undefined)

  const onVolume = (v: number) => {
    if (audio) update({ ...audio, volume: v })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      window.dock.audioSet(v).then(update).catch((e) => setActionError(String(e)))
    }, 120)
  }

  const toggleMute = () => {
    if (!audio) return
    window.dock.audioMute(!audio.muted).then(update).catch((e) => setActionError(String(e)))
  }

  if (error) return <p className="muted">No se pudo leer el audio: {error}</p>
  if (!audio) return <p className="muted">Cargando…</p>

  const level = audio.muted ? 0 : audio.volume < 40 ? 1 : 2
  return (
    <Card className="sound">
      <button className={`tile-btn ${audio.muted ? '' : 'is-on'}`} onClick={toggleMute} title={audio.muted ? 'Activar sonido' : 'Silenciar'}>
        <IconVolume level={level as 0 | 1 | 2} width={24} height={24} />
      </button>
      <div className="slider-wrap">
        <div className="slider-top"><span>Volumen</span><strong>{audio.muted ? 'Silenciado' : `${audio.volume}%`}</strong></div>
        <input
          className="slider"
          type="range"
          min={0}
          max={100}
          value={audio.volume}
          style={{ ['--pct' as string]: `${audio.volume}%` }}
          onChange={(e) => onVolume(Number(e.target.value))}
          aria-label="Volumen"
        />
      </div>
    </Card>
  )
}

// ---------- Red ----------

function NetworkPanel() {
  const { data: net, error, refresh: load, refreshing } = useCached<NetworkState>('network', () => window.dock.network(), { maxAge: 10_000 })

  if (error && !net) return <p className="muted">Error: {error}</p>
  if (!net) return <p className="muted">Cargando…</p>
  const label = net.type === 'wifi' ? 'Wi-Fi' : net.type === 'ethernet' ? 'Ethernet' : net.type === 'ninguna' ? 'Sin red' : 'Red'
  return (
    <Card className="net">
      <div className={`tile ${net.connected ? 'ok' : 'off'}`}>
        {net.type === 'ethernet' ? <IconEthernet width={26} height={26} /> : <IconWifi off={!net.connected} width={26} height={26} />}
      </div>
      <div className="net-info">
        <strong>{net.connected ? 'Conectado' : 'Sin conexión'}</strong>
        <span className="muted">{label}{net.detail && net.detail !== label ? ` · ${net.detail}` : ''}</span>
      </div>
      <button className="btn" disabled={refreshing} onClick={() => void load()}>{refreshing ? 'Actualizando…' : 'Actualizar'}</button>
      <button className="btn btn--primary" onClick={() => void window.dock.launch('ms-settings:network')}>Ajustes de red</button>
    </Card>
  )
}

// ---------- Bluetooth ----------

function BatteryPill({ pct }: { pct: number }) {
  const tone = pct <= 20 ? 'low' : pct <= 50 ? 'mid' : 'high'
  return (
    <span className={`battery battery--${tone}`} title={`${pct}%`}>
      <span className="battery-body"><span className="battery-fill" style={{ width: `${pct}%` }} /></span>
      <em>{pct}%</em>
    </span>
  )
}

function BluetoothPanel() {
  const { data: devices, error } = useCached<BluetoothDevice[]>('bluetooth', () => window.dock.bluetooth(), { maxAge: 10_000, poll: 20_000 })

  if (error && !devices) return <p className="muted">Error: {error}</p>
  if (!devices) return <p className="muted">Buscando dispositivos…</p>
  if (devices.length === 0) return <div className="empty"><IconBluetooth width={28} height={28} /><p>No hay dispositivos emparejados</p></div>

  const sorted = [...devices].sort((a, b) => Number(b.connected) - Number(a.connected))
  return (
    <div className="stack">
      {sorted.map((d) => (
        <Card key={d.name} className={`bt ${d.connected ? '' : 'is-off'}`}>
          <div className={`tile small ${d.connected ? 'ok' : 'off'}`}><IconBluetooth width={20} height={20} /></div>
          <div className="net-info">
            <strong>{d.name}</strong>
            <span className="muted">{d.connected ? 'Conectado' : 'Desconectado'}</span>
          </div>
          {d.battery !== null ? <BatteryPill pct={d.battery} /> : d.connected && <span className="badge">Sin dato de batería</span>}
        </Card>
      ))}
      <button className="btn" onClick={() => void window.dock.launch('ms-settings:bluetooth')}>Administrar dispositivos</button>
    </div>
  )
}

// ---------- Bandeja oculta ----------

function TrayPanel() {
  const { data: items, error } = useCached<TrayAppEntry[]>('tray', () => window.dock.tray(), { maxAge: 30_000 })

  if (error && !items) return <p className="muted">Error: {error}</p>
  if (!items) return <p className="muted">Cargando…</p>

  // Solo los iconos que Windows esconde en el desbordamiento de la bandeja (^).
  const hidden = items.filter((i) => !i.promoted)
  return (
    <div className="results">
      <div className="group-title">Iconos ocultos · {hidden.length}</div>
      {hidden.length ? (
        <div className="tray-grid">
          {hidden.map((i) => (
            <button className="tray-cell" key={i.name + i.path} title={i.name} onClick={() => i.path && void window.dock.launch(i.path)}>
              {i.path ? <AppIcon className="result-icon" path={i.path} name={i.name} /> : <span className="result-icon result-icon--generic"><IconApp width={20} height={20} /></span>}
            </button>
          ))}
        </div>
      ) : <p className="muted pad">No hay iconos ocultos en este momento.</p>}
      <p className="muted pad">Pulsa un icono para abrir o traer al frente su aplicación.</p>
    </div>
  )
}

// ---------- Chat con Claude ----------

interface ChatMsg { role: 'user' | 'assistant'; content: string }
// La conversación sobrevive al cerrar y abrir el panel (hasta que se pulse "Nueva").
let chatHistory: ChatMsg[] = []

function ChatPanel({ slot }: { slot: HTMLElement | null }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>(chatHistory)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const idRef = useRef<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  // Cerrar el panel cancela la respuesta en curso (el texto parcial se conserva).
  useEffect(() => () => { if (idRef.current) void window.dock.chatAbort(idRef.current) }, [])
  useEffect(() => window.dock.onChatDelta((id, t) => {
    if (id !== idRef.current) return
    const next = chatHistory.slice()
    const last = next[next.length - 1]
    if (last?.role !== 'assistant') return
    next[next.length - 1] = { ...last, content: last.content + t }
    chatHistory = next
    setMsgs(next)
  }), [])

  const send = async () => {
    const text = input.trim()
    if (!text || busy) return
    const base = [...msgs, { role: 'user' as const, content: text }]
    const id = crypto.randomUUID()
    idRef.current = id
    setInput(''); setError(null); setBusy(true)
    chatHistory = [...base, { role: 'assistant', content: '' }]
    setMsgs(chatHistory)
    const err = await window.dock.chatSend(id, text)
    if (idRef.current === id) idRef.current = null
    if (err) setError(err)
    // Quita una respuesta vacía si falló.
    const last = chatHistory[chatHistory.length - 1]
    if (last?.role === 'assistant' && !last.content) chatHistory = chatHistory.slice(0, -1)
    setMsgs(chatHistory)
    setBusy(false)
  }
  const stop = () => { if (idRef.current) void window.dock.chatAbort(idRef.current) }
  const reset = () => { stop(); void window.dock.chatReset(); chatHistory = []; setMsgs([]); setError(null) }
  return (
    <div className="chat">
      {slot && !!msgs.length && createPortal(<button className="chat-new" onClick={reset} title="Empezar una conversación nueva"><IconPlus width={13} height={13} />Nueva</button>, slot)}
      <div className="chat-log">
        {!msgs.length && <p className="muted chat-empty">Pregunta lo que quieras. Respuestas breves, sin contexto previo.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`chat-msg chat-msg--${m.role}`}>
            {m.content || <span className="chat-dots"><i /><i /><i /></span>}
          </div>
        ))}
        {error && <p className="error">{error}</p>}
        <div ref={endRef} />
      </div>
      <div className="chat-input">
        <textarea
          ref={inputRef} rows={1} value={input} placeholder="Pregunta rápida…"
          onChange={(e) => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 90) + 'px' }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }}
        />
        {busy
          ? <button className="chat-btn" onClick={stop} title="Detener"><IconClose width={14} height={14} /></button>
          : <button className="chat-btn is-send" onClick={() => void send()} disabled={!input.trim()} title="Enviar"><IconSpark width={16} height={16} /></button>}
      </div>
    </div>
  )
}

// ---------- Ajustes ----------

const STYLES: { id: BarStyle; label: string; hint: string }[] = [
  { id: 'barra', label: 'Barra', hint: 'Pegada al borde' },
  { id: 'flotante', label: 'Flotante', hint: 'Cápsula separada' },
  { id: 'rueda', label: 'Rueda', hint: 'Carrusel en el borde' }
]

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} className={`switch ${checked ? 'is-on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  )
}

function UpdateCard({ autoUpdate, onAuto }: { autoUpdate: boolean; onAuto: (v: boolean) => void }) {
  const [u, setU] = useState<UpdateState | null>(null)
  useEffect(() => {
    void window.dock.updateState().then(setU)
    return window.dock.onUpdate(setU)
  }, [])
  if (!u) return null
  const msg: Record<UpdateState['status'], string> = {
    dev: 'Versión de desarrollo: no se actualiza sola.',
    idle: 'Sin comprobar todavía.',
    checking: 'Buscando actualizaciones…',
    none: 'Estás al día.',
    available: `Hay una versión nueva: ${u.version}.`,
    downloading: `Descargando ${u.version ?? ''}… ${u.percent ?? 0}%`,
    ready: `La versión ${u.version} está lista para instalar.`,
    error: u.error ?? 'No se pudo comprobar.'
  }
  const busy = u.status === 'checking' || u.status === 'downloading'
  return (
    <Card className="list">
      <div className="line">
        <span><strong>Actualizaciones</strong> <small className="muted">versión {u.current}</small><br /><small className="muted">{msg[u.status]}</small></span>
        {u.status === 'ready'
          ? <button className="btn btn--primary btn--tiny" onClick={() => void window.dock.updateInstall()}>Reiniciar e instalar</button>
          : u.status === 'available'
            ? <button className="btn btn--primary btn--tiny" onClick={() => void window.dock.updateDownload()}>Descargar</button>
            : <button className="btn btn--tiny" disabled={busy || u.status === 'dev'} onClick={() => void window.dock.updateCheck()}>Buscar</button>}
      </div>
      <div className="line">
        <span>Descargar automáticamente <small className="muted">se instala al cerrar la app</small></span>
        <Switch checked={autoUpdate} onChange={onAuto} />
      </div>
    </Card>
  )
}

function SettingsPanel({ state, onChanged, onEdit }: Props) {
  const s = state.settings
  const set = async (partial: Partial<typeof s>) => {
    await window.dock.setSettings(partial)
    onChanged()
  }
  return (
    <div className="stack">
      <div className="style-grid">
        {STYLES.map((st) => (
          <button key={st.id} className={`style-card ${s.style === st.id ? 'is-on' : ''}`} onClick={() => void set({ style: st.id })}>
            <span className={`style-preview style-preview--${st.id}`}><i /><i /><i /></span>
            <strong>{st.label}</strong>
            <small>{st.hint}</small>
          </button>
        ))}
      </div>

      <div className="theme-grid">
        {THEMES.map((t) => (
          <button
            key={t.id}
            className={`theme-card ${(s.theme ?? 'terracota') === t.id ? 'is-on' : ''}`}
            onClick={() => void set({ theme: t.id })}
            title={t.label}
          >
            <span className="theme-swatch" style={{ background: t.colors[0] }}>
              <i style={{ background: t.colors[1] }} />
              <i style={{ background: t.colors[2] }} />
            </span>
            <small>{t.label}</small>
          </button>
        ))}
      </div>

      <ThemeStudio s={s} set={(p) => void set(p)} />

      <Card className="list">
        <div className="line">
          <span>Modo widget <small className="muted">tablero fijo en el escritorio; las ventanas quedan encima</small></span>
          <Switch checked={s.widget.enabled} onChange={(v) => void set({ widget: { ...s.widget, enabled: v } })} />
        </div>
        <button className="btn btn--wide" onClick={() => void window.dock.widgetsOpenEditor().then(onChanged)}>Personalizar widgets…</button>
      </Card>

      <div className="skin-grid">
        {SKINS.map((k) => (
          <button key={k.id} className={`skin-card ${(s.skin ?? 'clasico') === k.id ? 'is-on' : ''}`} onClick={() => void set({ skin: k.id })} title={k.hint}>
            <span className={`skin-preview skin-preview--${k.id}`}><i /><i /><i /></span>
            <small>{k.label}</small>
          </button>
        ))}
      </div>

      <Card className="list">
        <div className="line">
          <span>Esquinas <small className="muted">{s.radius === null ? 'del rediseño' : `${s.radius}px`}</small></span>
          <div className="line-ctl">
            <input className="slider slider--short" type="range" min={0} max={40} step={1} value={s.radius ?? 20} style={{ ['--pct' as string]: `${((s.radius ?? 20) / 40) * 100}%` }} onChange={(e) => void set({ radius: Number(e.target.value) })} />
            {s.radius !== null && <button className="btn btn--tiny" onClick={() => void set({ radius: null })}>Auto</button>}
          </div>
        </div>
        <div className="line">
          <span>Opacidad del fondo <small className="muted">{s.barAlpha}%</small></span>
          <input className="slider slider--short" type="range" min={30} max={100} step={1} value={s.barAlpha} style={{ ['--pct' as string]: `${((s.barAlpha - 30) / 70) * 100}%` }} onChange={(e) => void set({ barAlpha: Number(e.target.value) })} />
        </div>
        <div className="line">
          <span>Color de acento <small className="muted">{s.accent ?? 'el del tema'}</small></span>
          <div className="line-ctl">
            <input className="color-input" type="color" value={s.accent ?? '#e0805c'} onChange={(e) => void set({ accent: e.target.value })} />
            {s.accent && <button className="btn btn--tiny" onClick={() => void set({ accent: null })}>Tema</button>}
          </div>
        </div>
      </Card>

      <Card className="list">
        <div className="line"><span><strong>Efectos de la barra</strong></span></div>
        {([
          ['glow', 'Resplandor', 'luz del color de acento alrededor'],
          ['border', 'Borde animado', 'degradado que gira'],
          ['shine', 'Destello', 'brillo que recorre la barra'],
          ['float', 'Flotación', 'movimiento suave arriba y abajo'],
          ['iconGlow', 'Brillo en los iconos', 'al pasar el mouse'],
          ['bounce', 'Rebote al abrir', 'el icono salta al pulsarlo']
        ] as const).map(([k, label, hint]) => (
          <div className="line" key={k}>
            <span>{label} <small className="muted">{hint}</small></span>
            <Switch checked={s.fx[k]} onChange={(v) => void set({ fx: { ...s.fx, [k]: v } })} />
          </div>
        ))}
        <div className="line">
          <span>Desenfoque del fondo <small className="muted">{s.fx.blur === 0 ? 'ninguno' : `${s.fx.blur}px`}</small></span>
          <input className="slider slider--short" type="range" min={0} max={30} step={1} value={s.fx.blur} style={{ ['--pct' as string]: `${(s.fx.blur / 30) * 100}%` }} onChange={(e) => void set({ fx: { ...s.fx, blur: Number(e.target.value) } })} />
        </div>
      </Card>

      <Card className="list">
        <div className="line">
          <span>Mostrar ventanas abiertas <small className="muted">en la barra, con un punto en las ancladas</small></span>
          <Switch checked={s.showOpen} onChange={(v) => void set({ showOpen: v })} />
        </div>
        <div className="line">
          <span>Ir al fondo si una ventana la tapa <small className="muted">vuelve al acercar el mouse a la barra</small></span>
          <Switch checked={s.sinkBehind} onChange={(v) => void set({ sinkBehind: v })} />
        </div>
        <div className="line">
          <span>Iniciar con Windows <small className="muted">se abre al iniciar sesión (versión instalada)</small></span>
          <Switch checked={s.startWithSystem} onChange={(v) => void set({ startWithSystem: v })} />
        </div>
      </Card>

      <button className="btn btn--primary btn--wide" onClick={onEdit}>
        <IconMove width={16} height={16} /> Editar posición y tamaño
      </button>

      <Card className="list">
        <div className="line">
          <span>Crecer iconos al pasar el mouse</span>
          <Switch checked={s.zoom} onChange={(v) => void set({ zoom: v })} />
        </div>
        <div className={`line ${s.zoom ? '' : 'is-disabled'}`}>
          <span>Intensidad <small className="muted">{s.zoomFactor.toFixed(2)}×</small></span>
          <input
            className="slider slider--short"
            type="range" min={1.1} max={1.8} step={0.05}
            value={s.zoomFactor} disabled={!s.zoom}
            style={{ ['--pct' as string]: `${((s.zoomFactor - 1.1) / 0.7) * 100}%` }}
            onChange={(e) => void set({ zoomFactor: Number(e.target.value) })}
          />
        </div>
        <div className="line">
          <span>Mostrar hora</span>
          <Switch checked={s.showClock} onChange={(v) => void set({ showClock: v })} />
        </div>
        <div className="line">
          <span>Ocultar la barra de Windows <small className="muted">solo mientras Nexu Dock esté abierto</small></span>
          <Switch checked={state.taskbarHidden} onChange={() => void window.dock.taskbarToggle().then(onChanged)} />
        </div>
      </Card>

      <UpdateCard autoUpdate={s.autoUpdate} onAuto={(v) => void set({ autoUpdate: v })} />

      <button className="btn btn--danger" onClick={() => void window.dock.quit()}>Salir de Nexu Dock</button>
    </div>
  )
}
