import { useEffect, useRef, useState } from 'react'

/**
 * Tooltips propios para toda la aplicación: toman el atributo title (o data-tip) de cualquier elemento,
 * lo ocultan al sistema y lo muestran con un diseño coherente. En la barra pide a la ventana espacio extra para poder dibujarse.
 */
export function Tooltips({ dock }: { dock: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ text: string; keys: string | null } | null>(null)
  const target = useRef<HTMLElement | null>(null)
  const timer = useRef(0)
  const lastHide = useRef(0)
  const grown = useRef(false)

  useEffect(() => {
    const grow = (on: boolean): void => {
      if (!dock || grown.current === on) return
      grown.current = on
      void window.dock.previewSpace(on)
    }
    const hide = (): void => {
      window.clearTimeout(timer.current)
      if (target.current) lastHide.current = Date.now()
      target.current = null
      setTip(null)
      grow(false)
    }
    const over = (e: MouseEvent): void => {
      const el = (e.target as Element | null)?.closest?.('[title], [data-tip]') as HTMLElement | null
      if (!el || el === target.current) return
      const title = el.getAttribute('title')
      if (title) { el.setAttribute('data-tip', title); el.removeAttribute('title') }
      const text = el.getAttribute('data-tip')
      if (!text) return
      hide()
      const delay = Date.now() - lastHide.current < 300 ? 0 : 420
      timer.current = window.setTimeout(() => {
        if (!el.isConnected || document.querySelector('.win-preview')) return
        target.current = el
        const m = /^(.*?)\s*\(([^()]*\+[^()]*)\)\s*$/.exec(text)
        setTip(m ? { text: m[1], keys: m[2] } : { text, keys: null })
        grow(true)
      }, delay)
    }
    const out = (e: MouseEvent): void => {
      const el = target.current
      if (el && !el.contains(e.relatedTarget as Node | null)) hide()
      else if (!el) window.clearTimeout(timer.current)
    }
    document.addEventListener('mouseover', over)
    document.addEventListener('mouseout', out)
    document.addEventListener('mousedown', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      document.removeEventListener('mouseover', over)
      document.removeEventListener('mouseout', out)
      document.removeEventListener('mousedown', hide, true)
      window.removeEventListener('blur', hide)
      window.clearTimeout(timer.current)
    }
  }, [dock])

  // Coloca el tooltip junto al elemento y lo sigue mientras la ventana se redimensiona.
  useEffect(() => {
    if (!tip) return
    let raf = 0
    const place = (): void => {
      const el = target.current
      const tt = ref.current
      if (!el || !tt) return
      if (!el.isConnected || document.querySelector('.win-preview')) { target.current = null; setTip(null); return }
      const r = el.getBoundingClientRect()
      const w = tt.offsetWidth
      const h = tt.offsetHeight
      const below = dock ? !!document.querySelector('.edge-top') : r.top < h + 16
      const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))
      const y = below ? Math.min(window.innerHeight - h - 6, r.bottom + 10) : Math.max(6, r.top - h - 10)
      tt.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      tt.style.setProperty('--ax', `${Math.round(Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x)))}px`)
      tt.dataset.side = below ? 'bottom' : 'top'
      tt.classList.add('is-on')
      raf = requestAnimationFrame(place)
    }
    place()
    return () => cancelAnimationFrame(raf)
  }, [tip, dock])

  return (
    <div ref={ref} className="tip" role="tooltip" style={{ visibility: tip ? 'visible' : 'hidden' }}>
      {tip && <><span>{tip.text}</span>{tip.keys && <kbd>{tip.keys}</kbd>}</>}
    </div>
  )
}
