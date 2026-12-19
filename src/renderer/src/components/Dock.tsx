import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import type { DockState, PinnedApp } from '../../../shared/types'
import type { PanelId } from './Panels'
import { AppIcon, IconBluetooth, IconChevronUp, IconGear, IconSearch, IconSpark, IconTaskbar, IconVolume, IconWifi, IconWidgets } from './Icons'

interface Props {
  state: DockState
  activePanel: PanelId | null
  onPanel: (p: PanelId) => void
  onChanged: () => void
  /** Solo las apps ancladas (estilo escritorio: el resto vive en la columna lateral). */
  bare?: boolean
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

export function Dock({ state, activePanel, onPanel, onChanged, bare }: Props) {
  const { settings, pinned } = state
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [now, setNow] = useState(() => new Date())
  const [dragId, setDragId] = useState<string | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [])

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
  }

  const launch = async (p: PinnedApp) => {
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
    <div className="bar" onMouseMove={onMove} onMouseLeave={onLeave}>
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
            className={`app-item ${dragId === p.id ? 'is-dragging' : ''}`}
            title={p.name}
            draggable
            onDragStart={() => setDragId(p.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => void dropOn(p.id)}
            onDragEnd={() => setDragId(null)}
            onClick={() => void launch(p)}
            onContextMenu={(e) => { e.preventDefault(); void remove(p) }}
          >
            <AppIcon path={p.path} name={p.name} />
          </button>
        ))}
      </div>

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
