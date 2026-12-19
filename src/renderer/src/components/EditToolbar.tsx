import type { DockSettings } from '../../../shared/types'
import { BAR_WIDTH_MIN, ICON_SIZE_RANGE, autoBarWidth } from '../../../shared/types'
import { useEffect, useState } from 'react'
import type { DisplayInfo } from '../../../shared/types'
import { IconMove } from './Icons'

interface Props {
  settings: DockSettings
  areaWidth: number
  onSet: (partial: Partial<DockSettings>) => void
  onReset: () => void
  onDone: () => void
}

const pct = (v: number, min: number, max: number): string => `${((v - min) / (max - min)) * 100}%`

/** Barra de herramientas visible solo en modo edición. */
export function EditToolbar({ settings: s, areaWidth, onSet, onReset, onDone }: Props) {
  const work = areaWidth
  const auto = autoBarWidth(work)
  const width = s.barWidth || auto
  const flush = s.style === 'barra'
  const wheel = s.style === 'rueda'
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  useEffect(() => { void window.dock.displays().then(setDisplays) }, [])
  const currentDisplay = displays.find((d) => d.id === s.displayId)?.id ?? displays.find((d) => d.primary)?.id

  return (
    <section className="edit-bar">
      <header className="edit-head">
        <span className="edit-badge"><IconMove width={15} height={15} /> Modo edición</span>
        <span className="muted">
          {s.style === 'escritorio'
            ? 'Elige arriba o abajo para el dock y ajusta el tamaño de los iconos.'
            : wheel
            ? 'La rueda queda anclada a un lado de la pantalla: elige el lado y la altura.'
            : flush
              ? 'El estilo «Barra» ocupa todo el ancho y no se puede mover.'
              : 'Arrastra la barra para moverla. Ajusta el tamaño aquí abajo.'}
        </span>
      </header>

      {displays.length > 1 && (
        <div className="edit-row">
          <label>Pantalla</label>
          <div className="seg">
            {displays.map((d) => (
              <button
                key={d.id}
                className={currentDisplay === d.id ? 'is-on' : ''}
                title={`${d.width}×${d.height}`}
                onClick={() => onSet({ displayId: d.id })}
              >
                {d.label.replace('Pantalla ', '')}{d.primary ? ' ★' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {!wheel && (
        <div className="edit-row">
          <label>Posición en pantalla</label>
          <div className="seg">
            <button className={s.edge === 'bottom' ? 'is-on' : ''} onClick={() => onSet({ edge: 'bottom' })}>Abajo</button>
            <button className={s.edge === 'top' ? 'is-on' : ''} onClick={() => onSet({ edge: 'top' })}>Arriba</button>
          </div>
        </div>
      )}

      <div className="edit-row">
        <label>Tamaño de iconos <strong>{s.iconSize}px</strong></label>
        <input
          className="slider"
          type="range" min={ICON_SIZE_RANGE.min} max={ICON_SIZE_RANGE.max} step={2}
          value={s.iconSize}
          style={{ ['--pct' as string]: pct(s.iconSize, ICON_SIZE_RANGE.min, ICON_SIZE_RANGE.max) }}
          onChange={(e) => onSet({ iconSize: Number(e.target.value) })}
        />
      </div>

      {wheel && (
        <>
          <div className="edit-row">
            <label>Lado de la pantalla</label>
            <div className="seg">
              <button className={s.side === 'left' ? 'is-on' : ''} onClick={() => onSet({ side: 'left' })}>Izquierda</button>
              <button className={s.side === 'right' ? 'is-on' : ''} onClick={() => onSet({ side: 'right' })}>Derecha</button>
            </div>
          </div>
          <div className="edit-row">
            <label>Altura <strong>{s.wheelY}%</strong></label>
            <input
              className="slider" type="range" min={0} max={100} step={1} value={s.wheelY}
              style={{ ['--pct' as string]: `${s.wheelY}%` }}
              onChange={(e) => onSet({ wheelY: Number(e.target.value) })}
            />
          </div>
        </>
      )}

      <div className={`edit-row ${flush || wheel ? 'is-disabled' : ''}`} hidden={wheel}>
        <label>Ancho de la barra <strong>{s.barWidth ? `${width}px` : 'Automático'}</strong></label>
        <input
          className="slider"
          type="range" min={BAR_WIDTH_MIN} max={work} step={10}
          value={width} disabled={flush || wheel}
          style={{ ['--pct' as string]: pct(width, BAR_WIDTH_MIN, work) }}
          onChange={(e) => onSet({ barWidth: Number(e.target.value) })}
        />
      </div>

      <footer className="edit-actions">
        {s.style === 'escritorio' && <button className="btn" onClick={() => void window.dock.wallpaperPick().then((p) => { if (p) onSet({ wallpaper: p }) })}>Imagen de fondo…</button>}
        {flush && <button className="btn" onClick={() => onSet({ style: 'flotante' })}>Cambiar a Flotante</button>}
        <button className="btn" onClick={() => { onSet({ barWidth: 0, iconSize: 46, side: 'right', wheelY: 50, edge: 'bottom', displayId: null }); onReset() }}>Restablecer todo</button>
        <button className="btn btn--primary" onClick={onDone}>Listo</button>
      </footer>
    </section>
  )
}
