import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import type { DockState, PinnedApp } from '../../../shared/types'
import type { PanelId } from './Panels'
import { AppIcon, IconBluetooth, IconClose, IconGear, IconNexu, IconSearch, IconSpark, IconVolume, IconWifi, IconChevronUp, IconWidgets } from './Icons'

interface Props {
  state: DockState
  activePanel: PanelId | null
  editing: boolean
  onPanel: (p: PanelId) => void
  onChanged: () => void
  children?: ReactNode
}

type Slot =
  | { key: string; label: string; app: PinnedApp }
  | { key: string; label: string; panel: PanelId; icon: ReactNode }

const SYSTEM: Slot[] = [
  { key: 'p-buscar', label: 'Buscar', panel: 'buscar', icon: <IconSearch /> },
  { key: 'p-widgets', label: 'Widgets', panel: 'widgets', icon: <IconWidgets /> },
  { key: 'p-claude', label: 'Claude', panel: 'claude', icon: <IconSpark /> },
  { key: 'p-sonido', label: 'Sonido', panel: 'sonido', icon: <IconVolume /> },
  { key: 'p-red', label: 'Red', panel: 'red', icon: <IconWifi /> },
  { key: 'p-bluetooth', label: 'Bluetooth', panel: 'bluetooth', icon: <IconBluetooth /> },
  { key: 'p-bandeja', label: 'Bandeja oculta', panel: 'bandeja', icon: <IconChevronUp /> },
  { key: 'p-ajustes', label: 'Ajustes', panel: 'ajustes', icon: <IconGear /> }
]

const HUB_C = 36
const VISIBLE = (100 * Math.PI) / 180 // ángulo máximo visible desde el eje central

/** Rueda anclada al borde de la pantalla: se abre al pasar el mouse y gira al moverlo en vertical. */
export function Wheel({ state, activePanel, editing, onPanel, onChanged, children }: Props) {
  const { settings, pinned } = state
  const [hover, setHover] = useState(false)
  const [locked, setLocked] = useState(false)
  // Tras cerrar con el botón central, la rueda no vuelve a abrirse hasta salir y volver a entrar al botón.
  const [dismissed, setDismissed] = useState(false)
  const [rearmed, setRearmed] = useState(false)
  const [norm, setNorm] = useState(0) // -1..1 posición vertical del mouse respecto al centro
  const leaveTimer = useRef<number | null>(null)
  const raf = useRef<number | null>(null)

  const dismissedAt = useRef(0)
  const overHub = useRef(false)
  const open = (hover || locked) && !dismissed && !activePanel && !editing
  const side = settings.side
  const icon = settings.iconSize
  const R = Math.min(140 + icon, Math.floor((state.area.height - icon - 24) / 2))

  // La ventana es fija y transparente: solo captura el mouse sobre lo interactivo; el resto deja pasar los clics.
  useEffect(() => {
    let ignoring: boolean | null = null
    const set = (v: boolean): void => { if (v !== ignoring) { ignoring = v; void window.dock.setIgnoreMouse(v) } }
    const onMouse = (e: MouseEvent): void => {
      const t = e.target as Element | null
      set(!t?.closest?.('.wheel-hub, .wheel-item, .wheel-disc, .wheel-side .panel, .wheel-side .edit-bar'))
    }
    set(true)
    document.addEventListener('mousemove', onMouse)
    return () => { document.removeEventListener('mousemove', onMouse); void window.dock.setIgnoreMouse(false) }
  }, [])

  const dismiss = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    dismissedAt.current = Date.now()
    setLocked(false)
    setHover(false)
    // Si el mouse ya no está sobre el botón, basta con volver a pasar encima; si lo está, primero debe salir.
    setRearmed(!overHub.current)
    setDismissed(true)
  }

  // Al cerrar un panel o terminar la edición (con la X, «Listo» o el botón central) la rueda no se reabre sola.
  const busy = activePanel !== null || editing
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && !busy) dismiss()
    wasBusy.current = busy
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy])
  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current) }, [])

  const slots: Slot[] = useMemo(
    () => [...pinned.map((app) => ({ key: app.id, label: app.name, app })), ...SYSTEM],
    [pinned]
  )

  const step = (icon + 16) / R
  const n = slots.length
  const span = (n - 1) * step
  const maxOffset = Math.max(0, span / 2 - VISIBLE * 0.8)
  const offset = -norm * maxOffset

  const onEnter = () => {
    if (dismissed) return
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    setHover(true)
  }
  const onLeave = () => {
    overHub.current = false
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setHover(false), 350)
  }
  const onMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!open) return
    const y = e.clientY
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = null
      setNorm(Math.max(-1, Math.min(1, (y - window.innerHeight / 2) / (R * 0.9))))
    })
  }

  const activate = async (slot: Slot) => {
    if ('panel' in slot) { onPanel(slot.panel); return }
    const res = await window.dock.launch(slot.app.path)
    if (res !== true) alert(`No se pudo abrir ${slot.app.name}:\n${res}`)
    setLocked(false)
    setHover(false)
  }

  const remove = async (slot: Slot) => {
    if (!('app' in slot)) return
    await window.dock.pinRemove(slot.app.id)
    onChanged()
  }

  const hubClick = () => {
    if (activePanel) onPanel(activePanel)
    else if (open) dismiss()
    else { setDismissed(false); setLocked(true) }
  }

  const dir = side === 'right' ? -1 : 1
  const hubStyle: CSSProperties = { [side === 'right' ? 'right' : 'left']: HUB_C } as CSSProperties
  const hubX = side === 'right' ? `calc(100% - ${HUB_C}px)` : `${HUB_C}px`

  return (
    <div
      className={`wheel wheel--${side} ${open ? 'is-open' : ''}`}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onMouseMove={onMove}
    >
      {open && (
        <>
          <div className="wheel-disc" style={{ width: 2 * R + icon + 20, height: 2 * R + icon + 20, left: hubX }} />
          <div className="wheel-ring" style={{ width: 2 * R, height: 2 * R, left: hubX }} />
          {slots.map((slot, i) => {
            const theta = (i - (n - 1) / 2) * step + offset
            const visible = Math.abs(theta) <= VISIBLE
            const dx = dir * R * Math.cos(theta)
            const dy = R * Math.sin(theta)
            const scale = visible ? 1.12 - (Math.abs(theta) / VISIBLE) * 0.45 : 0.4
            const style: CSSProperties = {
              left: hubX,
              width: icon,
              height: icon,
              opacity: visible ? 1 : 0,
              pointerEvents: visible ? 'auto' : 'none',
              transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(${scale.toFixed(3)})`
            }
            return (
              <button
                key={slot.key}
                className={`wheel-item ${'panel' in slot ? 'wheel-item--sys' : ''}`}
                style={style}
                data-label={slot.label}
                onClick={() => void activate(slot)}
                onContextMenu={(e) => { e.preventDefault(); void remove(slot) }}
              >
                {'panel' in slot ? slot.icon : <AppIcon path={slot.app.path} name={slot.app.name} />}
              </button>
            )
          })}
        </>
      )}

      <button
        className={`wheel-hub ${open || activePanel ? 'is-open' : ''}`}
        style={hubStyle}
        onClick={hubClick}
        onMouseLeave={(e) => {
          overHub.current = false
          if (!dismissed) return
          // Se ignoran las salidas espurias que genera el propio redimensionado de la ventana.
          const r = e.currentTarget.getBoundingClientRect()
          const far = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) > r.width / 2
          if (far && Date.now() - dismissedAt.current > 300) setRearmed(true)
        }}
        onMouseEnter={() => {
          overHub.current = true
          if (dismissed && rearmed) { setDismissed(false); setRearmed(false); setHover(true) }
        }}
        title={open || activePanel ? 'Cerrar' : 'Abrir la rueda'}
      >
        {open || activePanel ? <IconClose /> : <IconNexu />}
      </button>

      {children && <div className="wheel-side">{children}</div>}
    </div>
  )
}
