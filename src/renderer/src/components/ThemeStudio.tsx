import { useState } from 'react'
import type { CustomTheme, DockSettings } from '../../../shared/types'

const BLANK: Omit<CustomTheme, 'id'> = { name: 'Mi tema', dark: true, surface: '#1b1b24', bar: '#2a2a38', text: '#f1f3f9', accent: '#ff7a59' }
const HEX = /^#[0-9a-f]{6}$/i

function sanitize(raw: unknown): CustomTheme | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const col = (v: unknown, d: string): string => (typeof v === 'string' && HEX.test(v) ? v : d)
  return {
    id: crypto.randomUUID(),
    name: typeof r.name === 'string' ? r.name.slice(0, 24) : 'Importado',
    dark: r.dark !== false,
    surface: col(r.surface, BLANK.surface),
    bar: col(r.bar, BLANK.bar),
    text: col(r.text, BLANK.text),
    accent: col(r.accent, BLANK.accent)
  }
}

/** Crear, editar, importar y exportar temas propios, y CSS libre para rediseñar la barra y el tablero. */
export function ThemeStudio({ s, set }: { s: DockSettings; set: (p: Partial<DockSettings>) => void }) {
  const [draft, setDraft] = useState<CustomTheme | null>(null)
  const [css, setCss] = useState(s.customCss)
  const [msg, setMsg] = useState('')
  const themes = s.customThemes

  const save = (): void => {
    if (!draft) return
    const exists = themes.some((t) => t.id === draft.id)
    set({ customThemes: exists ? themes.map((t) => (t.id === draft.id ? draft : t)) : [...themes, draft], theme: draft.id })
    setDraft(null)
  }
  const remove = (id: string): void => {
    set({ customThemes: themes.filter((t) => t.id !== id), ...(s.theme === id ? { theme: 'terracota' } : {}) })
    setDraft(null)
  }
  const exportAll = async (): Promise<void> => {
    const out = themes.map(({ id: _id, ...t }) => t)
    await navigator.clipboard.writeText(JSON.stringify({ nexuThemes: out, css: s.customCss }, null, 2))
    setMsg('Copiado al portapapeles')
  }
  const importAll = async (): Promise<void> => {
    try {
      const data = JSON.parse(await navigator.clipboard.readText()) as { nexuThemes?: unknown[]; css?: unknown }
      const added = (Array.isArray(data.nexuThemes) ? data.nexuThemes : []).map(sanitize).filter((t): t is CustomTheme => !!t)
      const patch: Partial<DockSettings> = {}
      if (added.length) patch.customThemes = [...themes, ...added]
      if (typeof data.css === 'string') { patch.customCss = data.css.slice(0, 20000); setCss(patch.customCss) }
      if (!added.length && patch.customCss === undefined) throw new Error('vacío')
      set(patch)
      setMsg(`Importados ${added.length} tema(s)`)
    } catch { setMsg('El portapapeles no contiene temas de Nexu') }
  }
  const field = (k: 'surface' | 'bar' | 'text' | 'accent', label: string) => (
    <label className="ts-color">
      <input className="color-input" type="color" value={draft![k]} onChange={(e) => setDraft({ ...draft!, [k]: e.target.value })} />
      <small>{label}</small>
    </label>
  )

  return (
    <div className="card list theme-studio">
      <div className="line"><strong>Temas propios</strong><button className="btn btn--tiny" onClick={() => setDraft({ id: crypto.randomUUID(), ...BLANK })}>+ Nuevo</button></div>
      {themes.length > 0 && (
        <div className="theme-grid">
          {themes.map((t) => (
            <button key={t.id} className={`theme-card ${s.theme === t.id ? 'is-on' : ''}`} onClick={() => set({ theme: t.id })} onDoubleClick={() => setDraft(t)} title="Clic: usar · doble clic: editar">
              <span className="theme-swatch" style={{ background: t.surface }}><i style={{ background: t.bar }} /><i style={{ background: t.accent }} /></span>
              <small>{t.name}</small>
            </button>
          ))}
        </div>
      )}
      {themes.length > 0 && !draft && <small className="muted">Doble clic en un tema propio para editarlo.</small>}
      {draft && (
        <div className="ts-editor">
          <input className="wb-input" value={draft.name} maxLength={24} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <div className="ts-colors">{field('surface', 'Fondo')}{field('bar', 'Barra')}{field('text', 'Texto')}{field('accent', 'Acento')}</div>
          <div className="line"><span>Tema oscuro</span><button className="btn btn--tiny" onClick={() => setDraft({ ...draft, dark: !draft.dark })}>{draft.dark ? 'Oscuro' : 'Claro'}</button></div>
          <div className="wall-row">
            <button className="btn btn--primary" onClick={save}>Guardar y usar</button>
            <button className="btn" onClick={() => setDraft(null)}>Cancelar</button>
            {themes.some((t) => t.id === draft.id) && <button className="btn btn--danger" onClick={() => remove(draft.id)}>Eliminar</button>}
          </div>
        </div>
      )}
      <div className="line"><strong>CSS personalizado</strong><small className="muted">avanzado</small></div>
      <textarea
        className="ts-css" spellCheck={false} value={css}
        placeholder={'/* Ej.: .bar { box-shadow: 0 0 30px var(--accent); } */\n/* Clases: .bar .dock-icon .wb-board .wb-extra … */'}
        onChange={(e) => setCss(e.target.value)}
        onBlur={() => css !== s.customCss && set({ customCss: css })}
      />
      <div className="wall-row">
        <button className="btn" onClick={() => void exportAll()}>Exportar</button>
        <button className="btn" onClick={() => void importAll()}>Importar del portapapeles</button>
      </div>
      {msg && <small className="muted">{msg}</small>}
    </div>
  )
}
