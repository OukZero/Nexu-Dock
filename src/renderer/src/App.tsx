import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { autoBarWidth, type DockSettings, type DockState } from '../../shared/types'
import { warmUp } from './cache'
import { appearanceVars, applyTheme } from './appearance'
import { Dock } from './components/Dock'
import { Wheel } from './components/Wheel'
import { EditToolbar } from './components/EditToolbar'
import { Panel, type PanelId } from './components/Panels'

export default function App() {
  const [state, setState] = useState<DockState | null>(null)
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [editing, setEditing] = useState(false)
  const [fit, setFit] = useState(0) // ancho que pide el contenido de la barra
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setState(await window.dock.state())
    } catch (e) {
      setError(String(e))
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  // Precarga audio, red, Bluetooth, bandeja y catálogo de apps al arrancar, sin esperar a que se abran.
  useEffect(() => {
    const t = window.setTimeout(() => void warmUp(), 800)
    return () => window.clearTimeout(t)
  }, [])

  // Atajo global (Ctrl+Alt+Espacio) pide abrir el buscador.
  useEffect(() => window.dock.onFocusSearch(() => { setEditing(false); setPanel('buscar') }), [])

  // La ventana crece hacia arriba solo mientras hay un panel abierto.
  useEffect(() => { void window.dock.setPanelOpen(panel !== null) }, [panel])

  // Modo edición: el proceso principal habilita el arrastre y reserva espacio para la barra de herramientas.
  useEffect(() => { void window.dock.setEditing(editing) }, [editing])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setEditing(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])

  const cfg = state?.settings
  useEffect(() => { if (cfg) applyTheme(cfg) }, [cfg?.theme, cfg?.customThemes, cfg?.customCss]) // eslint-disable-line react-hooks/exhaustive-deps

  // El proceso principal detecta dónde se soltó la barra (pantalla y borde) y avisa para releer la configuración.
  useEffect(() => window.dock.onSettingsChanged(() => void refresh()), [refresh])

  const setSettings = useCallback((partial: Partial<DockSettings>) => {
    // Se refleja al instante en la interfaz y se persiste en segundo plano.
    setState((s) => (s ? { ...s, settings: { ...s.settings, ...partial } } : s))
    void window.dock.setSettings(partial)
  }, [])

  if (!state) {
    return <div className="shell"><div className="bar bar-loading">{error ?? 'Cargando…'}</div></div>
  }

  const s = state.settings
  const fx = s.fx
  const vars = {
    ['--icon' as string]: `${s.iconSize}px`,
    ['--bar-h' as string]: `${s.iconSize + (s.style === 'barra' ? 18 : 26)}px`,
    ['--bar-w' as string]: s.style === 'barra' ? '100%' : `${Math.min(state.area.width, s.barWidth || fit || autoBarWidth(state.area.width))}px`,
    ...appearanceVars(s),
    ['--bar-blur' as string]: `${fx.blur}px`
  } as CSSProperties
  const look = `skin-${s.skin} ${s.skin === 'cristal' ? 'is-glass' : ''} ${(['glow', 'border', 'shine', 'float', 'iconGlow', 'bounce'] as const).filter((k) => fx[k]).map((k) => 'fx-' + k).join(' ')}`

  const toolbar = editing && (
    <EditToolbar
      settings={s}
      areaWidth={state.area.width}
      onSet={setSettings}
      onReset={() => void window.dock.resetPosition().then(refresh)}
      onDone={() => setEditing(false)}
    />
  )
  const panelEl = panel && !editing && (
    <Panel
      id={panel}
      state={state}
      onClose={() => setPanel(null)}
      onChanged={refresh}
      onPanel={setPanel}
      onEdit={() => { setPanel(null); setEditing(true) }}
    />
  )

  if (s.style === 'rueda') {
    return (
      <div className={`shell dock--rueda ${look} ${editing ? 'is-editing' : ''}`} style={vars}>
        <Wheel
          state={state}
          activePanel={panel}
          editing={editing}
          onPanel={(p) => setPanel((cur) => (cur === p ? null : p))}
          onChanged={refresh}
        >
          {toolbar}
          {panelEl}
        </Wheel>
      </div>
    )
  }

  const dock = (
    <Dock
      state={state}
      activePanel={panel}
      onPanel={(p) => setPanel((cur) => (cur === p ? null : p))}
      onChanged={refresh}
      onFit={(w) => { setFit(w); window.dock.barFit(w) }}
    />
  )

  return (
    <div className={`shell dock--${s.style} edge-${s.edge} ${look} ${editing ? 'is-editing' : ''}`} style={vars}>
      {/* Arriba la barra va primero y los paneles se despliegan hacia abajo. */}
      {s.edge === 'top' ? dock : <>{toolbar}{panelEl}{dock}</>}
      {s.edge === 'top' && <>{toolbar}{panelEl}</>}
    </div>
  )
}
