import type { CustomTheme, DockSettings } from '../../shared/types'

/** Variables CSS de la personalización: esquinas, opacidad y color de acento propio. */
export function appearanceVars(s: DockSettings): Record<string, string> {
  const v: Record<string, string> = { '--bar-alpha': String(s.barAlpha) }
  if (s.radius !== null) v['--bar-radius'] = `${s.radius}px`
  if (s.accent) {
    v['--accent'] = s.accent
    v['--accent-2'] = `color-mix(in srgb, ${s.accent} 78%, #000)`
    v['--grad'] = `linear-gradient(135deg, ${s.accent}, color-mix(in srgb, ${s.accent} 72%, #000))`
  }
  return v
}

const mix = (a: string, pct: number, b: string): string => `color-mix(in srgb, ${a} ${pct}%, ${b})`

/** Variables CSS de un tema propio, derivadas de sus cuatro colores. */
export function customThemeVars(t: CustomTheme): Record<string, string> {
  return {
    '--surface': t.surface,
    '--surface-2': mix(t.surface, 92, t.text),
    '--surface-3': mix(t.surface, 84, t.text),
    '--surface-hover': mix(t.surface, 74, t.text),
    '--bar': t.bar,
    '--line': mix(t.text, 9, 'transparent'),
    '--line-strong': mix(t.text, 18, 'transparent'),
    '--text': t.text,
    '--strong': t.text,
    '--muted': mix(t.text, 58, t.surface),
    '--icon-fg': mix(t.text, 78, t.surface),
    '--off': mix(t.text, 38, t.surface),
    '--hover': mix(t.text, 9, 'transparent'),
    '--accent': t.accent,
    '--accent-2': mix(t.accent, 78, '#000'),
    '--grad': `linear-gradient(135deg, ${t.accent}, ${mix(t.accent, 72, '#000')})`,
    '--disc': mix(t.surface, 88, 'transparent'),
    '--ring': mix(t.text, 20, 'transparent'),
    '--tile': mix(t.text, 92, t.surface),
    '--tile-fg': t.surface
  }
}

let appliedKeys: string[] = []

/** Aplica tema (incorporado o propio) y CSS personalizado al documento. Se llama desde la barra y desde el tablero. */
export function applyTheme(s: DockSettings): void {
  const root = document.documentElement
  for (const k of appliedKeys) root.style.removeProperty(k)
  appliedKeys = []
  const custom = (s.customThemes ?? []).find((t) => t.id === s.theme)
  if (custom) {
    root.dataset.theme = 'custom'
    root.style.colorScheme = custom.dark ? 'dark' : 'light'
    for (const [k, v] of Object.entries(customThemeVars(custom))) { root.style.setProperty(k, v); appliedKeys.push(k) }
  } else {
    root.dataset.theme = s.theme ?? 'terracota'
    root.style.removeProperty('color-scheme')
  }
  let el = document.getElementById('nexu-custom-css') as HTMLStyleElement | null
  if (!el) { el = document.createElement('style'); el.id = 'nexu-custom-css'; document.head.appendChild(el) }
  if (el.textContent !== (s.customCss ?? '')) el.textContent = s.customCss ?? ''
}
