import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import type { DockState, OpenWindowEntry, PinnedApp } from '../../../shared/types'
import type { PanelId } from './Panels'
import { AppIcon, IconBluetooth, IconChevronUp, IconGear, IconSearch, IconSpark, IconTaskbar, IconVolume, IconWifi, IconWidgets } from './Icons'

interface Props {
  state: DockState
  activePanel: PanelId | null
  onPanel: (p: PanelId) => void
  onChanged: () => void
  /** Solo las apps ancladas (estilo escritorio: el resto vive en la columna lateral). */
  bare?: boolean
  /** Ancho que necesita la barra para mostrar todo su contenido (modo de ancho automático). */
  onFit?: (width: number) => void
}

const STATUS_BUTTONS: { id: PanelId; icon: ReactNode; label: string }[] = [
  { id: 'widgets', icon: <IconWidgets />, label: 'Widgets' },
  { id: 'claude', icon: <IconSpark />, label: 'Claude' },
  { id: 'sonido', icon: <IconVolume />, label: 'Sonido' },
  { id: 'red', icon: <IconWifi />, label: 'Red' },
  { id: 'bluetooth', icon: <IconBluetooth />, label: 'Bluetooth' },
  { id: 'bandeja', icon: <IconChevronUp />, label: 'Bandeja' },
  { id: 'ajustes', icon: <IconGear />, label: 'Ajustes' }
]

const IGNORED = new Set(['electron', 'nexu dock', 'nexu-dock', 'textinputhost', 'systemsettings', 'searchhost', 'startmenuexperiencehost', 'shellexperiencehost', 'lockapp'])
const stem = (p: string): string => (p.split(/[\\/]/).pop() ?? '').replace(/\.[^.]+$/, '').toLowerCase()

export function Dock({ state, activePanel, onPanel, onChanged, bare, onFit }: Props) {
  const barRef = useRef<HTMLDivElement>(null)
  const lastFit = useRef(0)
  const { settings, pinned } = state
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [now, setNow] = useState(() => new Date())
  const [dragId, setDragId] = useState<string | null>(null)
  const [open, setOpen] = useState<OpenWindowEntry[]>([])
  // Vista previa de la ventana bajo el cursor.
  const [pv, setPv] = useState<{ w: OpenWindowEntry; x: number; img: string | null } | null>(null)
  const pvTimer = useRef<number | undefined>(undefined)
  const pvOpen = useRef(false)

  const showPreview = (w: OpenWindowEntry, el: HTMLElement): void => {
    window.clearTimeout(pvTimer.current)
    pvTimer.current = window.setTimeout(async () => {
      const bar = barRef.current
      if (!bar) return
      const r = el.getBoundingClientRect()
      const b = bar.getBoundingClientRect()
      pvOpen.current = true
      await window.dock.previewSpace(true)
      const img = await window.dock.preview(w.hwnd)
      if (!pvOpen.current) return
      setPv({ w, x: Math.max(128, Math.min(b.width - 128, r.left + r.width / 2 - b.left)), img })
    }, 350)
  }
  const hidePreview = (): void => {
    window.clearTimeout(pvTimer.current)
    if (!pvOpen.current) return
    pvOpen.current = false
    setPv(null)
    pvTimer.current = window.setTimeout(() => { if (!pvOpen.current) void window.dock.previewSpace(false) }, 120)
  }
  useEffect(() => () => { window.clearTimeout(pvTimer.current); if (pvOpen.current) void window.dock.previewSpace(false) }, [])

  // Ventanas abiertas: se consultan cada pocos segundos (es una consulta pesada).
  useEffect(() => {
    if (!settings.showOpen) { setOpen([]); return }
    let alive = true
    const load = (): void => { void window.dock.windows().then((w) => { if (alive) setOpen(w.filter((x) => !IGNORED.has(x.name.toLowerCase()))) }) }
    load()
    const t = setInterval(load, 4000)
    return () => { alive = false; clearInterval(t) }
  }, [settings.showOpen])

  // Qué ventana corresponde a cada app anclada, y cuáles ventanas no están ancladas.
  const { runningOf, extra } = useMemo(() => {
    const used = new Set<number>()
    const runningOf = new Map<string, OpenWindowEntry>()
    for (const p of pinned) {
      const key = stem(p.path)
      const w = open.find((o) => !used.has(o.pid) && ((o.path && o.path.toLowerCase() === p.path.toLowerCase()) || o.name.toLowerCase() === key || o.name.toLowerCase() === p.name.toLowerCase()))
      if (w) { runningOf.set(p.id, w); used.add(w.pid) }
    }
    const names = new Set<string>()
    const pinnedKeys = new Set(pinned.map((p) => stem(p.path)))
    const extra = open.filter((o) => {
      if (used.has(o.pid) || pinnedKeys.has(o.name.toLowerCase()) || names.has(o.name.toLowerCase())) return false
      names.add(o.name.toLowerCase())
      return true
    })
    return { runningOf, extra }
  }, [open, pinned])

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])

  // Mide lo que ocupa el contenido (iconos + ventanas + botones) para que la barra se ajuste sola.
  useLayoutEffect(() => {
    const bar = barRef.current
    const items = bar?.querySelector<HTMLElement>('.items')
    if (!onFit || !bar || !items) return
    const kids = Array.from(items.children) as HTMLElement[]
    const gap = parseFloat(getComputedStyle(items).columnGap) || 0
    const content = kids.reduce((n, k) => n + k.offsetWidth, 0) + gap * Math.max(0, kids.length - 1)
    const w = Math.ceil(bar.offsetWidth - items.offsetWidth + content) + 2
    if (Math.abs(w - lastFit.current) >= 2) { lastFit.current = w; onFit(w) }
  })

  const time = useMemo(() => now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), [now])
  const date = useMemo(() => now.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' }), [now])

  // Efecto de crecer: se aplica directamente al DOM para no re-renderizar en cada movimiento.
  const onMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!settings.zoom) return
    const x = e.clientX
    itemRefs.current.forEach((el) => {
      const r = el.getBoundingClientRect()
      const d = Math.abs(x - (r.left + r.width / 2))
      const k = Math.max(0, 1 - d / 110)
      const scale = 1 + (settings.zoomFactor - 1) * k * k
      el.style.transform = `translateY(${(settings.edge === 'top' ? 1 : -1) * (scale - 1) * 18}px) scale(${scale})`
    })
  }
  const onLeave = () => {
    itemRefs.current.forEach((el) => { el.style.transform = '' })
    hidePreview()
  }

  const launch = async (p: PinnedApp) => {
    const w = runningOf.get(p.id)
    if (w) { hidePreview(); void window.dock.focus(w.hwnd); return }
    const res = await window.dock.launch(p.path)
    if (res !== true) alert(`No se pudo abrir ${p.name}:\n${res}`)
  }

  const remove = async (p: PinnedApp) => {
    await window.dock.pinRemove(p.id)
    onChanged()
  }

  const dropOn = async (targetId: string) => {
    if (!dragId || dragId === targetId) return
    const ids = pinned.map((p) => p.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    ids.splice(from, 1)
    ids.splice(to, 0, dragId)
    setDragId(null)
    await window.dock.pinOrder(ids)
    onChanged()
  }

  const toggleTaskbar = async () => {
    await window.dock.taskbarToggle()
    onChanged()
  }

  return (
    <div className="bar" ref={barRef} onMouseMove={onMove} onMouseLeave={onLeave}>
      {!bare && <button
        className={`icon-btn ${activePanel === 'buscar' ? 'is-active' : ''}`}
        title="Buscar aplicaciones (Ctrl+Alt+Espacio)"
        onClick={() => onPanel('buscar')}
      >
        <IconSearch />
      </button>}

      <div className="items">
        {pinned.length === 0 && <span className="hint">Busca una app y pulsa «Anclar» para fijarla aquí</span>}
        {pinned.map((p) => (
          <button
            key={p.id}
            ref={(el) => {
              if (el) itemRefs.current.set(p.id, el)
              else itemRefs.current.delete(p.id)
            }}
            className={`app-item ${dragId === p.id ? 'is-dragging' : ''} ${runningOf.has(p.id) ? 'is-running' : ''}`}
            title={p.name}
            draggable
            onDragStart={() => setDragId(p.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => void dropOn(p.id)}
            onDragEnd={() => setDragId(null)}
            onClick={() => void launch(p)}
            onMouseEnter={(e) => { const w = runningOf.get(p.id); if (w) showPreview(w, e.currentTarget); else hidePreview() }}
            onMouseLeave={hidePreview}
            onContextMenu={(e) => { e.preventDefault(); void remove(p) }}
          >
            <AppIcon path={p.path} name={p.name} />
          </button>
        ))}
        {extra.length > 0 && <span className="items-sep" />}
        {extra.map((w) => (
          <button
            key={'w' + w.hwnd}
            ref={(el) => {
              if (el) itemRefs.current.set('w' + w.hwnd, el)
              else itemRefs.current.delete('w' + w.hwnd)
            }}
            className="app-item is-running is-open"
            title={w.title || w.name}
            onClick={() => { hidePreview(); void window.dock.focus(w.hwnd) }}
            onMouseEnter={(e) => showPreview(w, e.currentTarget)}
            onMouseLeave={hidePreview}
          >
            {w.path ? <AppIcon path={w.path} name={w.name} /> : <span className="initials">{w.name.slice(0, 2)}</span>}
          </button>
        ))}
      </div>

      {pv && (
        <div className="win-preview" style={{ left: pv.x }}>
          <div className="win-preview-img">{pv.img ? <img src={pv.img} alt="" /> : <span>{pv.w.minimized ? 'Ventana minimizada' : 'Sin vista previa'}</span>}</div>
          <strong>{pv.w.title}</strong>
        </div>
      )}

      {!bare && <><span className="sep" />

      <div className="status">
        {STATUS_BUTTONS.map((b) => (
          <button
            key={b.id}
            className={`icon-btn ${activePanel === b.id ? 'is-active' : ''}`}
            title={b.label}
            onClick={() => onPanel(b.id)}
          >
            {b.icon}
          </button>
        ))}
        <button
          className={`icon-btn ${state.taskbarHidden ? 'is-active' : ''}`}
          title={state.taskbarHidden ? 'Mostrar barra de Windows' : 'Ocultar barra de Windows'}
          onClick={() => void toggleTaskbar()}
        >
          <IconTaskbar hidden={state.taskbarHidden} />
        </button>
        {settings.showClock && (
          <div className="clock" title={now.toLocaleString('es-ES')}>
            <strong>{time}</strong>
            <span>{date}</span>
          </div>
        )}
      </div></>}
    </div>
  )
}
