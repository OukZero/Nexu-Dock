// Iconos propios de Nexu Dock: trazo fino redondeado, hereda el color (currentColor).
import { useEffect, useState, type ReactElement, type ReactNode, type SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

function Base({ children, ...p }: P & { children: ReactNode }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...p}
    >
      {children}
    </svg>
  )
}

export const IconWidgets = (p: P) => (
  <Base {...p}><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></Base>
)

export const IconPlay = (p: P) => (
  <Base {...p}><path d="M8 5.5v13l10-6.5z" fill="currentColor" /></Base>
)

export const IconPause = (p: P) => (
  <Base {...p}><path d="M8 5v14M16 5v14" strokeWidth="3" /></Base>
)

export const IconSkip = ({ back, ...p }: P & { back?: boolean }) => (
  <Base {...p}><g transform={back ? "translate(24 0) scale(-1 1)" : undefined}><path d="M6 5.5v13l9-6.5z" fill="currentColor" /><path d="M18 5v14" /></g></Base>
)

export const IconHeart = ({ filled, ...p }: P & { filled?: boolean }) => (
  <Base {...p}><path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.4a3.9 3.9 0 0 1 7 2.5c0 5.3-7 9.6-7 9.6z" fill={filled ? 'currentColor' : 'none'} /></Base>
)

export const IconSearch = (p: P) => (
  <Base {...p}><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></Base>
)

export const IconVolume = ({ level = 2, ...p }: P & { level?: 0 | 1 | 2 }) => (
  <Base {...p}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" fillOpacity=".18" />
    {level === 0 ? <path d="m16 9.5 4.5 5m0-5-4.5 5" /> : <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />}
    {level === 2 && <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />}
  </Base>
)

export const IconWifi = ({ off, ...p }: P & { off?: boolean }) => (
  <Base {...p}>
    <path d="M3 9.2a13 13 0 0 1 18 0" />
    <path d="M6 12.5a8.6 8.6 0 0 1 12 0" />
    <path d="M9 15.7a4.2 4.2 0 0 1 6 0" />
    <circle cx="12" cy="19" r="1.1" fill="currentColor" />
    {off && <path d="M4 4l16 16" />}
  </Base>
)

export const IconEthernet = (p: P) => (
  <Base {...p}>
    <rect x="4" y="5" width="16" height="10" rx="2" />
    <path d="M8 15v4M12 15v4M16 15v4M8 9v2M12 9v2M16 9v2" />
  </Base>
)

export const IconBluetooth = (p: P) => (
  <Base {...p}><path d="m7 7 10 10-5 4.5V2.5L17 7 7 17" /></Base>
)

export const IconChevronUp = (p: P) => (
  <Base {...p}><path d="m6 14 6-6 6 6" /></Base>
)

export const IconGear = (p: P) => (
  <Base {...p}>
    <path d="M10.3 2.8a1.7 1.7 0 0 1 3.4 0l.2 1.3a7.8 7.8 0 0 1 1.9.8l1.1-.8a1.7 1.7 0 0 1 2.4 2.4l-.8 1.1c.35.6.62 1.24.8 1.9l1.3.2a1.7 1.7 0 0 1 0 3.4l-1.3.2a7.8 7.8 0 0 1-.8 1.9l.8 1.1a1.7 1.7 0 0 1-2.4 2.4l-1.1-.8c-.6.35-1.24.62-1.9.8l-.2 1.3a1.7 1.7 0 0 1-3.4 0l-.2-1.3a7.8 7.8 0 0 1-1.9-.8l-1.1.8a1.7 1.7 0 0 1-2.4-2.4l.8-1.1a7.8 7.8 0 0 1-.8-1.9l-1.3-.2a1.7 1.7 0 0 1 0-3.4l1.3-.2c.18-.66.45-1.3.8-1.9l-.8-1.1a1.7 1.7 0 0 1 2.4-2.4l1.1.8c.6-.35 1.24-.62 1.9-.8z" />
    <circle cx="12" cy="12" r="3.1" />
  </Base>
)

export const IconTaskbar = ({ hidden, ...p }: P & { hidden?: boolean }) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3 15h18" strokeDasharray={hidden ? '2 2.4' : undefined} />
  </Base>
)

export const IconClose = (p: P) => (
  <Base {...p}><path d="m6 6 12 12M18 6 6 18" /></Base>
)

/** Inicial de Nexu: logotipo del botón central de la rueda. */
export const IconNexu = (p: P) => (
  <Base {...p}>
    <path d="M6.5 19V5l11 14V5" />
  </Base>
)

export const IconPlus = (p: P) => (
  <Base {...p}><path d="M12 5v14M5 12h14" /></Base>
)

export const IconApp = (p: P) => (
  <Base {...p}>
    <rect x="4" y="4" width="7" height="7" rx="2" />
    <rect x="13" y="4" width="7" height="7" rx="2" />
    <rect x="4" y="13" width="7" height="7" rx="2" />
    <rect x="13" y="13" width="7" height="7" rx="2" />
  </Base>
)

export const IconHeadset = (p: P) => (
  <Base {...p}>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="3" y="14" width="4" height="6" rx="1.6" />
    <rect x="17" y="14" width="4" height="6" rx="1.6" />
  </Base>
)

/** Icono de una app: se pide al proceso principal bajo demanda (con caché). */
export function AppIcon({ path, name, className }: { path: string; name: string; className?: string }): ReactElement {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void window.dock.icon(path).then((d) => { if (alive) setSrc(d) })
    return () => { alive = false }
  }, [path])
  return src
    ? <img className={className} src={src} alt="" draggable={false} />
    : <span className="initials">{name.slice(0, 2)}</span>
}

export const IconMove = (p: P) => (
  <Base {...p}><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></Base>
)

export const IconPin =(p: P) => (
  <Base {...p}><path d="m14.5 3.5 6 6-3 .8-3.2 3.2.4 4-1.5 1.5-3.6-3.6-5.6 5.6-.8-.8 5.6-5.6-3.6-3.6 1.5-1.5 4 .4 3.2-3.2.8-3Z" fill="currentColor" fillOpacity=".25" /></Base>
)

export const IconSpark = (p: P) => (
  <Base {...p}><path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" fill="currentColor" fillOpacity=".22" /><path d="M19 16.5c.2 1.4.8 2 2 2.2-1.2.2-1.8.8-2 2.1-.2-1.300-.8-1.900-2-2.100 1.200-.2 1.800-.8 2-2.200Z" /></Base>
)
