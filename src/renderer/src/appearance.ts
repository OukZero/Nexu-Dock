import type { DockSettings } from '../../shared/types'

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
