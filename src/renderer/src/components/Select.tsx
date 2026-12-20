import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

export interface SelectOption { value: string; label: string }

/** Selector propio (sustituye al <select> nativo, que no se puede tematizar): lista flotante con teclado. */
export function Select({ value, options, onChange, className = '', disabled }: {
  value: string
  options: (string | SelectOption)[]
  onChange: (v: string) => void
  className?: string
  disabled?: boolean
}) {
  const opts: SelectOption[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const [pos, setPos] = useState<CSSProperties>({})
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const cur = opts.find((o) => o.value === value)

  const show = (): void => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const maxH = 260
    const up = window.innerHeight - r.bottom < Math.min(maxH, opts.length * 36 + 12) && r.top > window.innerHeight - r.bottom
    setPos({
      left: Math.max(6, Math.min(window.innerWidth - r.width - 6, r.left)), minWidth: Math.max(r.width, 120),
      ...(up ? { bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(maxH, r.top - 12) } : { top: r.bottom + 6, maxHeight: Math.min(maxH, window.innerHeight - r.bottom - 12) })
    })
    setHi(Math.max(0, opts.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  const pick = (v: string): void => { onChange(v); setOpen(false); btn.current?.focus() }

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent): void => {
      const t = e.target as Node
      if (!list.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    const close = (): void => setOpen(false)
    document.addEventListener('mousedown', away, true)
    window.addEventListener('blur', close)
    window.addEventListener('resize', close)
    return () => { document.removeEventListener('mousedown', away, true); window.removeEventListener('blur', close); window.removeEventListener('resize', close) }
  }, [open])
  useEffect(() => { if (open) list.current?.children[hi]?.scrollIntoView({ block: 'nearest' }) }, [open, hi])

  const onKey = (e: React.KeyboardEvent): void => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show() }
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(opts.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(opts[hi].value) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false) }
  }

  return (
    <>
      <button ref={btn} type="button" disabled={disabled} className={`ui-select ${open ? 'is-open' : ''} ${className}`} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span>{cur?.label ?? value}</span>
        <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && createPortal(
        <div ref={list} className="ui-select-list" style={pos} role="listbox">
          {opts.map((o, i) => (
            <div key={o.value} role="option" aria-selected={o.value === value} className={`ui-select-opt ${o.value === value ? 'is-sel' : ''} ${i === hi ? 'is-hi' : ''}`} onMouseEnter={() => setHi(i)} onClick={() => pick(o.value)}>
              <span>{o.label}</span>
              {o.value === value && <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="m2.5 6.5 2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  )
}
