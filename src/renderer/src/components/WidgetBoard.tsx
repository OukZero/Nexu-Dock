import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, type WheelEvent as RWheelEvent } from 'react'
import { DEFAULT_WIDGET, EXTRA_TYPES, type DockSettings, type DockState, type MediaState, type QuickLink, type WidgetConfig } from '../../../shared/types'
import { appearanceVars, applyTheme } from '../appearance'
import { IconGear, IconHeart, IconNexu, IconPause, IconPlay, IconSkip, IconVolume } from './Icons'
import { Switch } from './Panels'
import { ExtraCard } from './ExtraWidgets'
import { StudyBoard } from './StudyBoard'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const WEEK_HEAD = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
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
      <div className="wb-date">{DAYS[(now.getDay() + 6) % 7]} {String(now.getMonth() + 1).padStart(2, '0')}/{String(now.getDate()).padStart(2, '0')}</div>
    </div>
  )
}

function Calendar({ now }: { now: Date }) {
  const y = now.getFullYear()
  const m = now.getMonth()
  const lead = new Date(y, m, 1).getDay() // semana desde domingo
  const total = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)]
  return (
    <div className="wb-cal">
      <strong>{MONTHS[m]}</strong>
      <div className="wb-cal-grid">
        {WEEK_HEAD.map((d, i) => <b key={i}>{d}</b>)}
        {cells.map((d, i) => <span key={i} className={d === now.getDate() ? 'is-today' : ''}>{d ?? ''}</span>)}
      </div>
      <i className="wb-cal-bar" />
    </div>
  )
}

function Music() {
  const [media, setMedia] = useState<MediaState | null>(null)
  const [liked, setLiked] = useState(false)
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
        <button className={liked ? 'is-liked' : ''} onClick={() => setLiked((v) => !v)} title="Me gusta"><IconHeart width={14} height={14} filled={liked} /></button>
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
  const estudio = w.layout !== 'clasico'
  const solid = !!bg || editing || estudio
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
    <div className={`wb edge-${s.edge} ${bg ? 'has-bg' : ''} ${estudio ? 'layout-estudio layout-' + w.layout : ''} ${editing ? 'is-editing' : ''}`} style={{ ...style, backgroundImage: bg ? `url(${bg})` : undefined }}>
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
        {estudio && <StudyBoard variant={w.layout as 'estudio' | 'completo' | 'anime'} now={now} userName={w.userName} tagline={w.tagline} study={w.study} onChange={(p) => setWidget({ study: { ...w.study, ...p } })} />}
        {!estudio && <section className="wb-board" ref={boardRef} style={{ width: `${w.boardW}%`, height: `${w.boardH}%` }}>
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
              <span className="wb-logo"><IconNexu width={16} height={16} /></span>
              <span className="wb-user-pill"><b>{w.userName}</b><i>{w.userName.slice(0, 1).toUpperCase()}</i></span>
            </div>
            {w.showGreeting && <h2 className="wb-hello">Hi {w.userName}!!</h2>}
            {w.showPhotos && (
              <div className="wb-photos">
                <Photo className="p0" path={w.photos[0]} editing={editing} onPick={photoPick(0)} />
                <Photo className="p1" path={w.photos[1]} editing={editing} onPick={photoPick(1)} />
                <Photo className="p2" path={w.photos[2]} editing={editing} onPick={photoPick(2)} />
              </div>
            )}
            {w.showMusic && <Music />}
          </div>
        </section>}
        {w.extras.map((x) => (
          <ExtraCard key={x.id} x={x} editing={editing} stageRef={stageRef} onChange={(p) => setWidget({ extras: w.extras.map((e) => (e.id === x.id ? { ...e, ...p } : e)) })} onRemove={() => setWidget({ extras: w.extras.filter((e) => e.id !== x.id) })} />
        ))}
      </div>

      {editing && <Editor state={state} w={w} set={setWidget} onClose={() => setEditing(false)} onDisable={() => { setWidget({ enabled: false }) }} />}
    </div>
  )
}

// ---------- Editor ----------

type Tab = 'imagenes' | 'tablero' | 'widgets' | 'accesos'
const TABS: { id: Tab; label: string }[] = [
  { id: 'imagenes', label: 'Imágenes' },
  { id: 'tablero', label: 'Tablero' },
  { id: 'widgets', label: 'Widgets' },
  { id: 'accesos', label: 'Accesos' }
]

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="ed-card">
      <header><h4>{title}</h4>{hint && <small>{hint}</small>}</header>
      {children}
    </section>
  )
}

function Range({ label, v, min, max, unit = '', onChange }: { label: string; v: number; min: number; max: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <div className="ed-range">
      <div><span>{label}</span><b>{v}{unit}</b></div>
      <input className="slider" type="range" min={min} max={max} step={1} value={v} style={{ ['--pct' as string]: pct(v, min, max) }} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <div className="ed-toggle"><span>{label}</span><Switch checked={checked} onChange={onChange} /></div>
}

/** Selector de imagen con miniatura. */
function ImagePick({ label, path, onSet, wide }: { label: string; path: string | null; onSet: (p: string | null) => void; wide?: boolean }) {
  const url = useImage(path)
  const name = path ? path.split(/[\\/]/).pop() : null
  const choose = (): void => void window.dock.pick('image').then((p) => p && onSet(p))
  return (
    <div className={`ed-img ${wide ? 'is-wide' : ''}`}>
      <button className="ed-thumb" onClick={choose} title={name ?? 'Elegir imagen'}>
        {url ? <img src={url} alt="" draggable={false} /> : <span>+</span>}
      </button>
      <div className="ed-img-info">
        <strong>{label}</strong>
        <small title={name ?? ''}>{name ?? 'Sin imagen'}</small>
        <div>
          <button className="btn btn--tiny" onClick={choose}>{path ? 'Cambiar' : 'Elegir…'}</button>
          {path && <button className="btn btn--tiny" onClick={() => onSet(null)}>Quitar</button>}
        </div>
      </div>
    </div>
  )
}

function Editor({ w, set, onClose, onDisable }: { state: DockState; w: WidgetConfig; set: (p: Partial<WidgetConfig>) => void; onClose: () => void; onDisable: () => void }) {
  const [tab, setTab] = useState<Tab>('imagenes')
  const [url, setUrl] = useState('')
  const addLink = (target: string, name: string): void => set({ links: [...w.links, { id: crypto.randomUUID(), name, target }] })
  const addUrl = (): void => {
    let t = url.trim()
    if (!t) return
    if (!/^https?:\/\//i.test(t)) t = 'https://' + t
    try { addLink(t, new URL(t).hostname.replace(/^www\./, '')); setUrl('') } catch { /* dirección inválida */ }
  }
  const label = (type: string): string => EXTRA_TYPES.find((e) => e.type === type)?.label ?? type

  return (
    <aside className="wb-editor">
      <header className="wb-editor-head">
        <h3>Personalizar widgets</h3>
        <button className="btn btn--primary" onClick={onClose}>Listo</button>
      </header>
      <nav className="ed-tabs">
        {TABS.map((t) => <button key={t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </nav>

      <div className="ed-body" key={tab}>
        {tab === 'imagenes' && (
          <>
            <Section title="Fondo" hint="Ocupa toda la pantalla">
              <ImagePick label="Imagen de fondo" path={w.bg} onSet={(p) => set({ bg: p })} wide />
              <Range label="Oscurecer" v={w.bgDim} min={0} max={80} unit="%" onChange={(n) => set({ bgDim: n })} />
            </Section>
            <Section title="Personaje" hint="Arrástralo sobre el tablero · rueda = tamaño">
              <ImagePick label="Imagen (PNG transparente)" path={w.char} onSet={(p) => set({ char: p })} />
              <Range label="Tamaño" v={w.charScale} min={20} max={300} unit="%" onChange={(n) => set({ charScale: n })} />
              <div className="ed-two">
                <Range label="Horizontal" v={w.charX} min={-50} max={150} unit="%" onChange={(n) => set({ charX: n })} />
                <Range label="Vertical" v={w.charY} min={-50} max={150} unit="%" onChange={(n) => set({ charY: n })} />
              </div>
              <Toggle label="Voltear" checked={w.charFlip} onChange={(v) => set({ charFlip: v })} />
            </Section>
            <Section title="Fotos" hint="Columna derecha">
              {[0, 1, 2].map((i) => (
                <ImagePick key={i} label={`Foto ${i + 1}`} path={w.photos[i]} onSet={(p) => set({ photos: w.photos.map((x, j) => (j === i ? p : x)) })} />
              ))}
            </Section>
          </>
        )}

        {tab === 'tablero' && (
          <>
            <Section title="Diseño" hint="Cambia toda la composición del tablero">
              <div className="ed-chips">
                <button className={w.layout === 'clasico' ? 'is-on' : ''} onClick={() => set({ layout: 'clasico' })}>Clásico</button>
                <button className={w.layout === 'estudio' ? 'is-on' : ''} onClick={() => set({ layout: 'estudio' })}>Estudio</button>
                <button className={w.layout === 'completo' ? 'is-on' : ''} onClick={() => set({ layout: 'completo' })}>Completo</button>
                <button className={w.layout === 'anime' ? 'is-on' : ''} onClick={() => set({ layout: 'anime' })}>Anime</button>
              </div>
              <small className="muted">Estudio: saludo, reloj, calendario, horario, clima, tareas, temporizador, plazos, notas, música y hábitos. Completo: añade sistema, calculadora, cronómetro y reloj mundial. Anime: el panel de estudio con estética anime (neón, pétalos y colores vivos).</small>
            </Section>
            {w.layout !== 'clasico' && (
              <Section title="Panel de estudio">
                <label className="ed-field"><span>Ciudad del clima</span><input className="wb-input" value={w.study.city} onChange={(e) => set({ study: { ...w.study, city: e.target.value } })} /></label>
                <label className="ed-field"><span>Lista de música (sin reproducir nada)</span><input className="wb-input" value={w.study.playlist} onChange={(e) => set({ study: { ...w.study, playlist: e.target.value } })} /></label>
                <Range label="Enfoque" v={w.study.focusMin} min={5} max={90} unit=" min" onChange={(n) => set({ study: { ...w.study, focusMin: n } })} />
                <Range label="Descanso" v={w.study.restMin} min={1} max={30} unit=" min" onChange={(n) => set({ study: { ...w.study, restMin: n } })} />
                <Toggle label="Reloj de 12 h (AM/PM)" checked={w.study.hour12} onChange={(v) => set({ study: { ...w.study, hour12: v } })} />
              </Section>
            )}
            <Section title="Textos">
              <label className="ed-field"><span>Nombre</span><input className="wb-input" value={w.userName} maxLength={24} onChange={(e) => set({ userName: e.target.value })} /></label>
              <label className="ed-field"><span>Texto vertical</span><input className="wb-input" value={w.tagline} maxLength={60} placeholder="(vacío = sin texto)" onChange={(e) => set({ tagline: e.target.value })} /></label>
            </Section>
            <Section title="Cristal">
              <Range label="Desenfoque" v={w.blur} min={0} max={40} unit="px" onChange={(n) => set({ blur: n })} />
              <Range label="Opacidad del tinte" v={w.tint} min={0} max={60} unit="%" onChange={(n) => set({ tint: n })} />
            </Section>
            <Section title="Tamaño del tablero">
              <div className="ed-two">
                <Range label="Ancho" v={w.boardW} min={40} max={100} unit="%" onChange={(n) => set({ boardW: n })} />
                <Range label="Alto" v={w.boardH} min={40} max={100} unit="%" onChange={(n) => set({ boardH: n })} />
              </div>
            </Section>
            <Section title="Qué mostrar">
              <Toggle label="Reloj" checked={w.showClock} onChange={(v) => set({ showClock: v })} />
              <Toggle label="Calendario" checked={w.showCalendar} onChange={(v) => set({ showCalendar: v })} />
              <Toggle label="Saludo" checked={w.showGreeting} onChange={(v) => set({ showGreeting: v })} />
              <Toggle label="Fotos" checked={w.showPhotos} onChange={(v) => set({ showPhotos: v })} />
              <Toggle label="Música" checked={w.showMusic} onChange={(v) => set({ showMusic: v })} />
              <Toggle label="Columna de accesos" checked={w.showLinks} onChange={(v) => set({ showLinks: v })} />
            </Section>
          </>
        )}

        {tab === 'widgets' && (
          <>
            <Section title="Añadir widget" hint="Se colocan sobre el tablero y se arrastran por su barra superior">
              <div className="ed-chips">
                {EXTRA_TYPES.map((e) => (
                  <button key={e.type} className="btn" onClick={() => set({ extras: [...w.extras, { id: crypto.randomUUID(), type: e.type, x: 50, y: 50, ...(e.type === 'weather' ? { city: 'Madrid' } : {}) }] })}>+ {e.label}</button>
                ))}
              </div>
            </Section>
            <Section title={`En el tablero (${w.extras.length})`}>
              {w.extras.length === 0 && <small className="muted">Todavía no hay widgets extra.</small>}
              {w.extras.map((x) => (
                <div className="ed-item" key={x.id}>
                  <span>{label(x.type)}{x.type === 'weather' && x.city ? ` · ${x.city}` : ''}</span>
                  <button className="btn btn--tiny" onClick={() => set({ extras: w.extras.map((e) => (e.id === x.id ? { ...e, x: 50, y: 50 } : e)) })}>Centrar</button>
                  <button className="btn btn--tiny" onClick={() => set({ extras: w.extras.filter((e) => e.id !== x.id) })}>Quitar</button>
                </div>
              ))}
            </Section>
          </>
        )}

        {tab === 'accesos' && (
          <Section title="Accesos rápidos" hint="Iconos de la columna izquierda">
            {w.links.length === 0 && <small className="muted">Sin accesos todavía.</small>}
            {w.links.map((l) => (
              <div className="ed-item" key={l.id}>
                <span title={l.target}>{l.name}</span>
                <button className="btn btn--tiny" onClick={() => set({ links: w.links.filter((x) => x.id !== l.id) })}>Quitar</button>
              </div>
            ))}
            <button className="btn btn--wide" onClick={() => void window.dock.pick('app').then((p) => p && addLink(p, (p.split(/[\\/]/).pop() ?? 'App').replace(/\.[^.]+$/, '')))}>Añadir aplicación…</button>
            <div className="wall-row">
              <input className="wb-input" placeholder="https://… (sitio web)" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addUrl()} />
              <button className="btn" onClick={addUrl}>Añadir</button>
            </div>
          </Section>
        )}
      </div>

      <footer className="wb-editor-foot">
        <button className="btn" onClick={() => set({ ...DEFAULT_WIDGET, enabled: true })}>Restablecer</button>
        <button className="btn btn--danger" onClick={onDisable}>Desactivar modo widget</button>
      </footer>
    </aside>
  )
}
