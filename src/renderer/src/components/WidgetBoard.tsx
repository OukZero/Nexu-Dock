import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, type WheelEvent as RWheelEvent } from 'react'
import { DEFAULT_WIDGET, EXTRA_TYPES, type DockSettings, type DockState, type MediaState, type QuickLink, type WidgetConfig } from '../../../shared/types'
import { appearanceVars, applyTheme } from '../appearance'
import { IconGear, IconPause, IconPlay, IconSkip, IconVolume } from './Icons'
import { Switch } from './Panels'
import { ExtraCard } from './ExtraWidgets'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const pct = (v: number, min: number, max: number): string => `${((v - min) / (max - min)) * 100}%`

/** Carga una imagen del disco como data URL (el renderer no puede leer rutas locales directamente). */
function useImage(path: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    if (!path) { setUrl(null); return }
    void window.dock.imageGet(path).then((u) => alive && setUrl(u))
    return () => { alive = false }
  }, [path])
  return url
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function Clock({ now }: { now: Date }) {
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return (
    <div className="wb-clock">
      <div className="wb-time">{hh}<span>:</span>{mm}</div>
      <div className="wb-date">{DAYS[(now.getDay() + 6) % 7]} {String(now.getDate()).padStart(2, '0')}/{String(now.getMonth() + 1).padStart(2, '0')}</div>
    </div>
  )
}

function Calendar({ now }: { now: Date }) {
  const y = now.getFullYear()
  const m = now.getMonth()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7
  const total = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)]
  return (
    <div className="wb-cal">
      <strong>{MONTHS[m]}</strong>
      <div className="wb-cal-grid">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => <b key={i}>{d}</b>)}
        {cells.map((d, i) => <span key={i} className={d === now.getDate() ? 'is-today' : ''}>{d ?? ''}</span>)}
      </div>
      <i className="wb-cal-bar" />
    </div>
  )
}

function Music() {
  const [media, setMedia] = useState<MediaState | null>(null)
  useEffect(() => {
    let alive = true
    const load = (): void => void window.dock.media('get').then((m) => alive && setMedia(m))
    load()
    const t = setInterval(load, 4000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const act = (a: 'playpause' | 'next' | 'prev'): void => void window.dock.media(a).then(setMedia)
  const ok = !!media?.available
  return (
    <div className="wb-music">
      <div className="wb-music-art"><IconVolume width={18} height={18} /></div>
      <div className="wb-music-info">
        <strong>{ok ? media!.title || 'Sin título' : 'Nada en reproducción'}</strong>
        <small>{ok ? media!.artist : 'Reproduce música o un vídeo'}</small>
      </div>
      <div className="wb-music-ctl">
        <button disabled={!ok} onClick={() => act('prev')} title="Anterior"><IconSkip back width={14} height={14} /></button>
        <button disabled={!ok} onClick={() => act('playpause')} title="Reproducir / pausar">{media?.playing ? <IconPause width={15} height={15} /> : <IconPlay width={15} height={15} />}</button>
        <button disabled={!ok} onClick={() => act('next')} title="Siguiente"><IconSkip width={14} height={14} /></button>
      </div>
    </div>
  )
}

function LinkButton({ link }: { link: QuickLink }) {
  const isUrl = /^https?:\/\//i.test(link.target)
  const [icon, setIcon] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    if (!isUrl) void window.dock.icon(link.target).then((i) => alive && setIcon(i))
    return () => { alive = false }
  }, [link.target, isUrl])
  return (
    <button className="wb-link" title={link.name} onClick={() => void window.dock.launch(link.target)}>
      {icon ? <img src={icon} alt="" /> : <span>{link.name.slice(0, 1).toUpperCase()}</span>}
    </button>
  )
}

function Photo({ path, editing, onPick, className }: { path: string | null; editing: boolean; onPick: () => void; className: string }) {
  const url = useImage(path)
  if (!url && !editing) return <div className={`wb-photo is-empty ${className}`} />
  return (
    <div className={`wb-photo ${url ? '' : 'is-empty'} ${editing ? 'is-editable' : ''} ${className}`} onClick={editing ? onPick : undefined} title={editing ? 'Cambiar foto' : undefined}>
      {url ? <img src={url} alt="" draggable={false} /> : <span>+</span>}
    </div>
  )
}

/** Tablero del modo widget: vive en su propia ventana, fija en el escritorio y por debajo de las demás ventanas. */
export function WidgetBoard() {
  const [state, setState] = useState<DockState | null>(null)
  const [editing, setEditing] = useState(false)
  const now = useNow()
  const boardRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null)

  const refresh = useCallback(() => { void window.dock.state().then(setState) }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => window.dock.onSettingsChanged(refresh), [refresh])
  useEffect(() => window.dock.onOpenEditor(() => setEditing(true)), [])
  useEffect(() => { void window.dock.widgetsEdit(editing) }, [editing])

  const s: DockSettings | undefined = state?.settings
  const w: WidgetConfig = s?.widget ?? DEFAULT_WIDGET
  const bg = useImage(w.bg)
  const char = useImage(w.char)
  useEffect(() => { if (s) applyTheme(s) }, [s?.theme, s?.customThemes, s?.customCss]) // eslint-disable-line react-hooks/exhaustive-deps

  const setWidget = useCallback((partial: Partial<WidgetConfig>) => {
    setState((st) => {
      if (!st) return st
      const widget = { ...st.settings.widget, ...partial }
      void window.dock.setSettings({ widget })
      return { ...st, settings: { ...st.settings, widget } }
    })
  }, [])

  // Sin imagen de fondo la ventana es transparente: los clics fuera del tablero pasan al escritorio.
  const solid = !!bg || editing
  useEffect(() => {
    let ignoring: boolean | null = null
    const set = (v: boolean): void => { if (v !== ignoring) { ignoring = v; void window.dock.setIgnoreMouse(v) } }
    if (solid) { set(false); return }
    set(true)
    const onMouse = (e: MouseEvent): void => set(!(e.target as Element | null)?.closest?.('.wb-board, .wb-pill, .wb-char-img, .wb-extra'))
    document.addEventListener('mousemove', onMouse)
    return () => { document.removeEventListener('mousemove', onMouse); void window.dock.setIgnoreMouse(false) }
  }, [solid])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setEditing(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])

  if (!state || !s) return null

  // Arrastrar el personaje con el mouse y cambiar su tamaño con la rueda (solo en edición).
  const onCharDown = (e: RPointerEvent<HTMLImageElement>): void => {
    if (!editing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, cx: w.charX, cy: w.charY }
  }
  const onCharMove = (e: RPointerEvent<HTMLImageElement>): void => {
    const d = drag.current
    const r = boardRef.current?.getBoundingClientRect()
    if (!d || !r) return
    setWidget({
      charX: Math.round(Math.min(150, Math.max(-50, d.cx + ((e.clientX - d.x) / r.width) * 100))),
      charY: Math.round(Math.min(150, Math.max(-50, d.cy + ((e.clientY - d.y) / r.height) * 100)))
    })
  }
  const onCharWheel = (e: RWheelEvent<HTMLImageElement>): void => {
    if (!editing) return
    setWidget({ charScale: Math.round(Math.min(300, Math.max(20, w.charScale - Math.sign(e.deltaY) * 4))) })
  }

  const style = {
    ['--bar-h' as string]: `${s.iconSize + 26}px`,
    ['--wb-blur' as string]: `${w.blur}px`,
    ['--wb-tint' as string]: `${w.tint}%`,
    ...appearanceVars(s)
  } as CSSProperties
  const photoPick = (i: number) => (): void => void window.dock.pick('image').then((p) => {
    if (p) setWidget({ photos: w.photos.map((x, j) => (j === i ? p : x)) })
  })

  return (
    <div className={`wb edge-${s.edge} ${bg ? 'has-bg' : ''} ${editing ? 'is-editing' : ''}`} style={{ ...style, backgroundImage: bg ? `url(${bg})` : undefined }}>
      {bg && <div className="wb-dim" style={{ opacity: w.bgDim / 100 }} />}

      {(
        <nav className="wb-pill">
          {w.showLinks && w.links.map((l) => <LinkButton key={l.id} link={l} />)}
          <button className={`wb-link wb-gear ${editing ? 'is-active' : ''}`} title="Personalizar widgets" onClick={() => setEditing((v) => !v)}>
            <IconGear width={18} height={18} />
          </button>
        </nav>
      )}

      <div className="wb-stage" ref={stageRef}>
        <section className="wb-board" ref={boardRef} style={{ width: `${w.boardW}%`, height: `${w.boardH}%` }}>
          <div className="wb-glass" />

          {char && (
            <img
              className="wb-char-img"
              src={char}
              alt=""
              draggable={false}
              style={{ left: `${w.charX}%`, top: `${w.charY}%`, height: `${w.charScale}%`, transform: `translate(-50%, -50%) scaleX(${w.charFlip ? -1 : 1})` }}
              onPointerDown={onCharDown}
              onPointerMove={onCharMove}
              onPointerUp={() => { drag.current = null }}
              onWheel={onCharWheel}
            />
          )}

          <div className="wb-col wb-col--l">
            {w.showClock && <Clock now={now} />}
            {w.showCalendar && <Calendar now={now} />}
          </div>

          {w.tagline && <div className="wb-tagline">{w.tagline}</div>}

          <div className="wb-col wb-col--r">
            <div className="wb-user">
              <span className="wb-user-pill"><b>{w.userName}</b><i>{w.userName.slice(0, 1).toUpperCase()}</i></span>
            </div>
            {w.showGreeting && <h2 className="wb-hello">Hola, {w.userName}!!</h2>}
            {w.showPhotos && (
              <div className="wb-photos">
                <Photo className="p0" path={w.photos[0]} editing={editing} onPick={photoPick(0)} />
                <Photo className="p1" path={w.photos[1]} editing={editing} onPick={photoPick(1)} />
                <Photo className="p2" path={w.photos[2]} editing={editing} onPick={photoPick(2)} />
              </div>
            )}
            {w.showMusic && <Music />}
          </div>
        </section>
        {w.extras.map((x) => (
          <ExtraCard key={x.id} x={x} editing={editing} stageRef={stageRef} onChange={(p) => setWidget({ extras: w.extras.map((e) => (e.id === x.id ? { ...e, ...p } : e)) })} onRemove={() => setWidget({ extras: w.extras.filter((e) => e.id !== x.id) })} />
        ))}
      </div>

      {editing && <Editor state={state} w={w} set={setWidget} onClose={() => setEditing(false)} onDisable={() => { setWidget({ enabled: false }) }} />}
    </div>
  )
}

// ---------- Editor ----------

function Row({ label, value, children }: { label: string; value?: string; children: ReactNode }) {
  return (
    <div className="edit-row">
      <label>{label} {value !== undefined && <strong>{value}</strong>}</label>
      {children}
    </div>
  )
}

function Range({ label, v, min, max, unit = '', onChange }: { label: string; v: number; min: number; max: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <Row label={label} value={`${v}${unit}`}>
      <input className="slider" type="range" min={min} max={max} step={1} value={v} style={{ ['--pct' as string]: pct(v, min, max) }} onChange={(e) => onChange(Number(e.target.value))} />
    </Row>
  )
}

function ImagePick({ label, path, onSet }: { label: string; path: string | null; onSet: (p: string | null) => void }) {
  const name = path ? path.split(/[\\/]/).pop() : 'Ninguna'
  return (
    <Row label={label} value={undefined}>
      <div className="wall-row">
        <button className="btn btn--wide" title={name ?? ''} onClick={() => void window.dock.pick('image').then((p) => p && onSet(p))}>
          {path ? (name!.length > 22 ? name!.slice(0, 20) + '…' : name) : 'Elegir imagen…'}
        </button>
        {path && <button className="btn" onClick={() => onSet(null)}>Quitar</button>}
      </div>
    </Row>
  )
}

function Editor({ w, set, onClose, onDisable }: { state: DockState; w: WidgetConfig; set: (p: Partial<WidgetConfig>) => void; onClose: () => void; onDisable: () => void }) {
  const [url, setUrl] = useState('')
  const addLink = (target: string, name: string): void => set({ links: [...w.links, { id: crypto.randomUUID(), name, target }] })
  const addUrl = (): void => {
    let t = url.trim()
    if (!t) return
    if (!/^https?:\/\//i.test(t)) t = 'https://' + t
    try { addLink(t, new URL(t).hostname.replace(/^www\./, '')); setUrl('') } catch { /* dirección inválida */ }
  }
  const toggle = (k: keyof WidgetConfig, label: string) => (
    <div className="line"><span>{label}</span><Switch checked={w[k] as boolean} onChange={(v) => set({ [k]: v } as Partial<WidgetConfig>)} /></div>
  )

  return (
    <aside className="wb-editor">
      <header className="wb-editor-head">
        <h3>Personalizar widgets</h3>
        <button className="btn btn--primary" onClick={onClose}>Listo</button>
      </header>
      <p className="muted wb-tip">Arrastra al personaje sobre el tablero para moverlo y usa la rueda del mouse sobre él para cambiar su tamaño. Clic en una foto vacía para elegirla.</p>

      <h4>Fondo</h4>
      <ImagePick label="Imagen de fondo" path={w.bg} onSet={(p) => set({ bg: p })} />
      <Range label="Oscurecer" v={w.bgDim} min={0} max={80} unit="%" onChange={(n) => set({ bgDim: n })} />

      <h4>Personaje</h4>
      <ImagePick label="Imagen" path={w.char} onSet={(p) => set({ char: p })} />
      <Range label="Tamaño" v={w.charScale} min={20} max={300} unit="%" onChange={(n) => set({ charScale: n })} />
      <Range label="Posición horizontal" v={w.charX} min={-50} max={150} unit="%" onChange={(n) => set({ charX: n })} />
      <Range label="Posición vertical" v={w.charY} min={-50} max={150} unit="%" onChange={(n) => set({ charY: n })} />
      <div className="line"><span>Voltear</span><Switch checked={w.charFlip} onChange={(v) => set({ charFlip: v })} /></div>

      <h4>Fotos</h4>
      {[0, 1, 2].map((i) => (
        <ImagePick key={i} label={`Foto ${i + 1}`} path={w.photos[i]} onSet={(p) => set({ photos: w.photos.map((x, j) => (j === i ? p : x)) })} />
      ))}

      <h4>Textos</h4>
      <Row label="Nombre"><input className="wb-input" value={w.userName} maxLength={24} onChange={(e) => set({ userName: e.target.value })} /></Row>
      <Row label="Texto vertical"><input className="wb-input" value={w.tagline} maxLength={24} placeholder="(vacío = sin texto)" onChange={(e) => set({ tagline: e.target.value })} /></Row>

      <h4>Cristal y tamaño</h4>
      <Range label="Desenfoque" v={w.blur} min={0} max={40} unit="px" onChange={(n) => set({ blur: n })} />
      <Range label="Opacidad del tinte" v={w.tint} min={0} max={60} unit="%" onChange={(n) => set({ tint: n })} />
      <Range label="Ancho del tablero" v={w.boardW} min={40} max={100} unit="%" onChange={(n) => set({ boardW: n })} />
      <Range label="Alto del tablero" v={w.boardH} min={40} max={100} unit="%" onChange={(n) => set({ boardH: n })} />

      <h4>Mostrar</h4>
      {toggle('showClock', 'Reloj')}
      {toggle('showCalendar', 'Calendario')}
      {toggle('showGreeting', 'Saludo')}
      {toggle('showPhotos', 'Fotos')}
      {toggle('showMusic', 'Música')}
      {toggle('showLinks', 'Columna de accesos')}

      <h4>Widgets extra</h4>
      <p className="muted wb-tip">Se colocan sobre el tablero: arrástralos desde su barra superior.</p>
      <div className="wall-row wrap">
        {EXTRA_TYPES.map((e) => (
          <button key={e.type} className="btn" onClick={() => set({ extras: [...w.extras, { id: crypto.randomUUID(), type: e.type, x: 50, y: 50, ...(e.type === 'weather' ? { city: 'Madrid' } : {}) }] })}>+ {e.label}</button>
        ))}
      </div>

      <h4>Accesos rápidos</h4>
      {w.links.map((l) => (
        <div className="line" key={l.id}>
          <span title={l.target}>{l.name}</span>
          <button className="btn" onClick={() => set({ links: w.links.filter((x) => x.id !== l.id) })}>Quitar</button>
        </div>
      ))}
      <div className="wall-row">
        <button className="btn btn--wide" onClick={() => void window.dock.pick('app').then((p) => p && addLink(p, (p.split(/[\\/]/).pop() ?? 'App').replace(/\.[^.]+$/, '')))}>Añadir aplicación…</button>
      </div>
      <div className="wall-row">
        <input className="wb-input" placeholder="https://… (sitio web)" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addUrl()} />
        <button className="btn" onClick={addUrl}>Añadir</button>
      </div>

      <footer className="wb-editor-foot">
        <button className="btn" onClick={() => set({ ...DEFAULT_WIDGET, enabled: true })}>Restablecer</button>
        <button className="btn btn--danger" onClick={onDisable}>Desactivar modo widget</button>
      </footer>
    </aside>
  )
}
