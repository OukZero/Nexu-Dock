import { useEffect, useState, type ReactNode } from 'react'
import type { DockState } from '../../../shared/types'
import { Dock } from './Dock'
import { WidgetsPanel, type PanelId } from './Panels'
import { IconChevronUp, IconBluetooth, IconGear, IconMove, IconSearch, IconSpark, IconVolume, IconWidgets, IconWifi } from './Icons'

interface Props {
  state: DockState
  activePanel: PanelId | null
  onPanel: (p: PanelId) => void
  onChanged: () => void
  editing?: boolean
  onEdit: () => void
  children?: ReactNode
}

const PILL: { id: PanelId; label: string; icon: ReactNode }[] = [
  { id: 'buscar', label: 'Buscar', icon: <IconSearch /> },
  { id: 'claude', label: 'Claude', icon: <IconSpark /> },
  { id: 'sonido', label: 'Sonido', icon: <IconVolume /> },
  { id: 'red', label: 'Red', icon: <IconWifi /> },
  { id: 'bluetooth', label: 'Bluetooth', icon: <IconBluetooth /> },
  { id: 'bandeja', label: 'Bandeja oculta', icon: <IconChevronUp /> },
  { id: 'ajustes', label: 'Ajustes', icon: <IconGear /> }
]

function greeting(): string {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
}

/** Estilo escritorio: columna de iconos a la izquierda, tablero de widgets con fondo opcional y dock inferior. */
export function Desktop({ state, activePanel, onPanel, onChanged, editing, onEdit, children }: Props) {
  const { settings } = state
  const [dash, setDash] = useState(false)
  const [bg, setBg] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    void window.dock.wallpaperGet().then((u) => alive && setBg(u))
    return () => { alive = false }
  }, [settings.wallpaper])

  // La ventana ocupa toda la pantalla pero deja pasar los clics fuera de lo interactivo.
  useEffect(() => {
    let ignoring: boolean | null = null
    const set = (v: boolean): void => { if (v !== ignoring) { ignoring = v; void window.dock.setIgnoreMouse(v) } }
    const onMouse = (e: MouseEvent): void => {
      const t = e.target as Element | null
      set(!t?.closest?.('.desk-pill, .desk-dock, .desk-dash, .desk-backdrop, .desk-panel'))
    }
    set(true)
    document.addEventListener('mousemove', onMouse)
    return () => { document.removeEventListener('mousemove', onMouse); void window.dock.setIgnoreMouse(false) }
  }, [])

  useEffect(() => {
    if (!dash) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !activePanel) setDash(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dash, activePanel])

  return (
    <div className="desk">
      {dash && (
        <div
          className={`desk-backdrop ${bg ? 'has-img' : ''}`}
          style={bg ? { backgroundImage: `url(${bg})` } : undefined}
          onClick={() => setDash(false)}
        />
      )}

      <nav className="desk-pill">
        <button className={`icon-btn ${dash ? 'is-active' : ''}`} title="Tablero" onClick={() => setDash((v) => !v)}>
          <IconWidgets />
        </button>
        {PILL.map((b) => (
          <button key={b.id} className={`icon-btn ${activePanel === b.id ? 'is-active' : ''}`} title={b.label} onClick={() => onPanel(b.id)}>
            {b.icon}
          </button>
        ))}
        <button className={`icon-btn ${editing ? 'is-active' : ''}`} title="Editar posición y tamaño" onClick={onEdit}>
          <IconMove />
        </button>
      </nav>

      {dash && (
        <section className="desk-dash panel">
          <h1 className="desk-hello">{greeting()}</h1>
          <WidgetsPanel />
        </section>
      )}

      {(activePanel || editing) && <div className="desk-panel">{children}</div>}

      <div className="desk-dock">
        <Dock state={state} activePanel={activePanel} onPanel={onPanel} onChanged={onChanged} bare />
      </div>
    </div>
  )
}
