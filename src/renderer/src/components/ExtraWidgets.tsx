import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react'
import type { ExtraWidget, SystemInfo, WeatherInfo } from '../../../shared/types'

const TITLES: Record<ExtraWidget['type'], string> = { notes: 'Notas', tasks: 'Tareas', system: 'Sistema', timer: 'Temporizador', weather: 'Clima', clock: 'Reloj', calendar: 'Calendario', calculator: 'Calculadora', stopwatch: 'Cronómetro', countdown: 'Cuenta atrás', worldclock: 'Reloj mundial' }

/** Concede el foco del teclado a la ventana del tablero solo mientras se escribe (por defecto no roba el foco). */
export const typing = {
  onFocus: () => void window.dock.widgetsTyping(true),
  onBlur: () => void window.dock.widgetsTyping(false)
}

export function useDebouncedSave<T>(value: T, save: (v: T) => void, ms = 450): void {
  const first = useRef(true)
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const t = setTimeout(() => saveRef.current(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
}

function Notes({ x, onChange }: { x: ExtraWidget; onChange: (p: Partial<ExtraWidget>) => void }) {
  const [text, setText] = useState(x.text ?? '')
  useDebouncedSave(text, (v) => onChange({ text: v }))
  return <textarea className="wb-notes" {...typing} value={text} placeholder="Escribe una nota…" onChange={(e) => setText(e.target.value)} />
}

function Tasks({ x, onChange }: { x: ExtraWidget; onChange: (p: Partial<ExtraWidget>) => void }) {
  const [draft, setDraft] = useState('')
  const tasks = x.tasks ?? []
  const add = (): void => {
    const t = draft.trim()
    if (!t) return
    onChange({ tasks: [...tasks, { id: crypto.randomUUID(), text: t, done: false }] })
    setDraft('')
  }
  return (
    <div className="wb-tasks">
      <div className="wb-tasks-list">
        {tasks.map((t) => (
          <label key={t.id} className={t.done ? 'is-done' : ''}>
            <input type="checkbox" checked={t.done} onChange={() => onChange({ tasks: tasks.map((k) => (k.id === t.id ? { ...k, done: !k.done } : k)) })} />
            <span>{t.text}</span>
            <button title="Quitar" onClick={() => onChange({ tasks: tasks.filter((k) => k.id !== t.id) })}>×</button>
          </label>
        ))}
        {tasks.length === 0 && <small className="muted">Sin tareas</small>}
      </div>
      <input className="wb-input" {...typing} value={draft} placeholder="Nueva tarea y Enter" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
    </div>
  )
}

function Meter({ label, value, text }: { label: string; value: number; text: string }) {
  return (
    <div className="wb-meter">
      <div><span>{label}</span><b>{text}</b></div>
      <i><u style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></i>
    </div>
  )
}

function System() {
  const [info, setInfo] = useState<SystemInfo | null>(null)
  useEffect(() => {
    let alive = true
    const load = (): void => void window.dock.sysinfo().then((i) => alive && setInfo(i))
    load()
    const t = setInterval(load, 2000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  if (!info) return <small className="muted">Leyendo…</small>
  const gb = (n: number): string => (n / 1024 ** 3).toFixed(1)
  const memPct = (info.memUsed / info.memTotal) * 100
  return (
    <div className="wb-system">
      <Meter label="CPU" value={info.cpu} text={`${info.cpu}%`} />
      <Meter label="RAM" value={memPct} text={`${gb(info.memUsed)} / ${gb(info.memTotal)} GB`} />
    </div>
  )
}

function Timer() {
  const [mode, setMode] = useState<'work' | 'rest'>('work')
  const [left, setLeft] = useState(25 * 60)
  const [run, setRun] = useState(false)
  useEffect(() => {
    if (!run) return
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(t)
  }, [run])
  useEffect(() => {
    if (left === 0 && run) {
      const next = mode === 'work' ? 'rest' : 'work'
      setMode(next)
      setLeft((next === 'work' ? 25 : 5) * 60)
    }
  }, [left, run, mode])
  const reset = (m = mode): void => { setRun(false); setLeft((m === 'work' ? 25 : 5) * 60) }
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  return (
    <div className="wb-timer">
      <div className="wb-timer-time">{mm}:{ss}</div>
      <small className="muted">{mode === 'work' ? 'Concentración · 25 min' : 'Descanso · 5 min'}</small>
      <div className="wall-row">
        <button className="btn" onClick={() => setRun((r) => !r)}>{run ? 'Pausar' : 'Iniciar'}</button>
        <button className="btn" onClick={() => reset()}>Reiniciar</button>
        <button className="btn" onClick={() => { const m = mode === 'work' ? 'rest' : 'work'; setMode(m); reset(m) }}>{mode === 'work' ? 'Descanso' : 'Trabajo'}</button>
      </div>
    </div>
  )
}

export function weatherText(code: number): string {
  if (code === 0) return '☀️ Despejado'
  if (code <= 2) return '🌤️ Poco nublado'
  if (code === 3) return '☁️ Nublado'
  if (code === 45 || code === 48) return '🌫️ Niebla'
  if (code >= 51 && code <= 67) return '🌧️ Lluvia'
  if (code >= 71 && code <= 77) return '❄️ Nieve'
  if (code >= 80 && code <= 82) return '🌦️ Chubascos'
  if (code >= 95) return '⛈️ Tormenta'
  return '🌡️ Variable'
}

function Weather({ x, onChange }: { x: ExtraWidget; onChange: (p: Partial<ExtraWidget>) => void }) {
  const city = x.city ?? 'Madrid'
  const [data, setData] = useState<WeatherInfo | null | undefined>(undefined)
  const [draft, setDraft] = useState(city)
  useEffect(() => {
    let alive = true
    setData(undefined)
    const load = (): void => void window.dock.weather(city).then((d) => alive && setData(d))
    load()
    const t = setInterval(load, 15 * 60 * 1000)
    return () => { alive = false; clearInterval(t) }
  }, [city])
  return (
    <div className="wb-weather">
      {data === undefined && <small className="muted">Consultando…</small>}
      {data === null && <small className="muted">No se encontró «{city}» o no hay conexión</small>}
      {data && (
        <>
          <div className="wb-weather-temp">{data.temp}°</div>
          <strong>{data.city}</strong>
          <small>{weatherText(data.code)} · viento {data.wind} km/h</small>
        </>
      )}
      <input className="wb-input" {...typing} value={draft} placeholder="Ciudad" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && draft.trim() && onChange({ city: draft.trim() })} />
    </div>
  )
}

/** Tarjeta de widget extra: se arrastra por la barra superior en modo edición. */
function useNow(ms = 1000): Date {
  const [n, setN] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setN(new Date()), ms); return () => clearInterval(t) }, [ms])
  return n
}

function Clock() {
  const n = useNow()
  return (
    <div className="wb-timer">
      <div className="wb-timer-time">{n.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</div>
      <small className="muted">{n.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
    </div>
  )
}

function CalendarW() {
  const n = useNow(60000)
  const y = n.getFullYear(), m = n.getMonth()
  const first = (new Date(y, m, 1).getDay() + 6) % 7
  const days = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="wb-cal">
      <strong>{n.toLocaleDateString('es', { month: 'long', year: 'numeric' })}</strong>
      <div className="wb-cal-grid">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d} className="wb-cal-h">{d}</span>)}
        {cells.map((c, i) => <span key={i} className={c === n.getDate() ? 'wb-cal-today' : ''}>{c ?? ''}</span>)}
      </div>
    </div>
  )
}

function Calculator() {
  const [expr, setExpr] = useState('')
  const [res, setRes] = useState('')
  const press = (k: string): void => {
    if (k === 'C') { setExpr(''); setRes(''); return }
    if (k === '⌫') { setExpr((e) => e.slice(0, -1)); return }
    if (k === '=') {
      try {
        if (!/^[0-9+\-*/.() ]+$/.test(expr)) throw new Error('x')
        const v = Function('"use strict";return (' + expr + ')')() as number
        if (!Number.isFinite(v)) throw new Error('x')
        const s = String(Math.round(v * 1e9) / 1e9)
        setRes(s); setExpr(s)
      } catch { setRes('Error') }
      return
    }
    setRes(''); setExpr((e) => e + k)
  }
  return (
    <div className="wb-calc">
      <div className="wb-calc-disp">{res === 'Error' ? 'Error' : expr || '0'}</div>
      <div className="wb-calc-keys">
        {['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '⌫', '='].map((k) => (
          <button key={k} className="btn" onClick={() => press(k)}>{k === '*' ? '×' : k === '/' ? '÷' : k}</button>
        ))}
      </div>
    </div>
  )
}

function Stopwatch() {
  const [ms, setMs] = useState(0)
  const [run, setRun] = useState(false)
  const [laps, setLaps] = useState<number[]>([])
  useEffect(() => {
    if (!run) return
    const st = Date.now() - ms
    const t = setInterval(() => setMs(Date.now() - st), 50)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])
  const fmt = (v: number): string => {
    const m = Math.floor(v / 60000), s = Math.floor(v / 1000) % 60, c = Math.floor(v / 10) % 100
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0')
  }
  return (
    <div className="wb-timer">
      <div className="wb-timer-time">{fmt(ms)}</div>
      <div className="wall-row">
        <button className="btn" onClick={() => setRun((r) => !r)}>{run ? 'Pausar' : 'Iniciar'}</button>
        <button className="btn" disabled={!run} onClick={() => setLaps((l) => [ms, ...l].slice(0, 4))}>Vuelta</button>
        <button className="btn" onClick={() => { setRun(false); setMs(0); setLaps([]) }}>Reiniciar</button>
      </div>
      {laps.map((l, i) => <small key={i} className="muted">Vuelta {laps.length - i}: {fmt(l)}</small>)}
    </div>
  )
}

function Countdown({ x, onChange }: { x: ExtraWidget; onChange: (p: Partial<ExtraWidget>) => void }) {
  const n = useNow(60000)
  const days = x.target ? Math.ceil((new Date(x.target + 'T00:00:00').getTime() - n.getTime()) / 86400000) : null
  return (
    <div className="wb-timer">
      <input className="wb-input" placeholder="Evento (p. ej. Examen)" value={x.label ?? ''} onFocus={typing.onFocus} onBlur={typing.onBlur} onChange={(e) => onChange({ label: e.target.value })} />
      <input className="wb-input" type="date" value={x.target ?? ''} onFocus={typing.onFocus} onBlur={typing.onBlur} onChange={(e) => onChange({ target: e.target.value })} />
      {days !== null && (
        <>
          <div className="wb-timer-time">{Math.max(0, days)}</div>
          <small className="muted">{days > 0 ? (days === 1 ? 'día' : 'días') + ' para ' : days === 0 ? 'Hoy: ' : 'Ya pasó: '}{x.label || 'la fecha'}</small>
        </>
      )}
    </div>
  )
}

const ZONES: [string, string][] = [['Madrid', 'Europe/Madrid'], ['Londres', 'Europe/London'], ['Nueva York', 'America/New_York'], ['Ciudad de México', 'America/Mexico_City'], ['Bogotá', 'America/Bogota'], ['Buenos Aires', 'America/Argentina/Buenos_Aires'], ['Tokio', 'Asia/Tokyo'], ['Sídney', 'Australia/Sydney']]

function WorldClock({ x, onChange }: { x: ExtraWidget; onChange: (p: Partial<ExtraWidget>) => void }) {
  const n = useNow(10000)
  const zones = x.zones ?? ['Europe/Madrid', 'America/New_York', 'Asia/Tokyo']
  const name = (z: string): string => ZONES.find((p) => p[1] === z)?.[0] ?? z
  return (
    <div className="wb-world">
      {zones.map((z, i) => (
        <div key={z + i} className="wb-world-row">
          <select className="wb-input" value={z} onChange={(e) => onChange({ zones: zones.map((q, j) => (j === i ? e.target.value : q)) })}>
            {ZONES.map(([l, v]) => <option key={v} value={v}>{l}</option>)}
            {!ZONES.some((p) => p[1] === z) && <option value={z}>{name(z)}</option>}
          </select>
          <strong>{n.toLocaleTimeString('es', { timeZone: z, hour: '2-digit', minute: '2-digit' })}</strong>
        </div>
      ))}
    </div>
  )
}

export function ExtraCard({ x, editing, stageRef, onChange, onRemove }: {
  x: ExtraWidget
  editing: boolean
  stageRef: RefObject<HTMLDivElement | null>
  onChange: (p: Partial<ExtraWidget>) => void
  onRemove: () => void
}) {
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)
  const down = (e: RPointerEvent<HTMLDivElement>): void => {
    if (!editing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: x.x, y: x.y }
  }
  const move = (e: RPointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    const r = stageRef.current?.getBoundingClientRect()
    if (!d || !r) return
    onChange({
      x: Math.round(Math.min(100, Math.max(0, d.x + ((e.clientX - d.px) / r.width) * 100))),
      y: Math.round(Math.min(100, Math.max(0, d.y + ((e.clientY - d.py) / r.height) * 100)))
    })
  }
  return (
    <div className={`wb-extra wb-extra--${x.type}`} style={{ left: `${x.x}%`, top: `${x.y}%` }}>
      <div className={`wb-extra-head ${editing ? 'is-editable' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null }}>
        <span>{TITLES[x.type]}</span>
        {editing && <button title="Quitar widget" onPointerDown={(e) => e.stopPropagation()} onClick={onRemove}>×</button>}
      </div>
      <div className="wb-extra-body">
        {x.type === 'notes' && <Notes x={x} onChange={onChange} />}
        {x.type === 'tasks' && <Tasks x={x} onChange={onChange} />}
        {x.type === 'system' && <System />}
        {x.type === 'timer' && <Timer />}
        {x.type === 'weather' && <Weather x={x} onChange={onChange} />}
        {x.type === 'clock' && <Clock />}
        {x.type === 'calendar' && <CalendarW />}
        {x.type === 'calculator' && <Calculator />}
        {x.type === 'stopwatch' && <Stopwatch />}
        {x.type === 'countdown' && <Countdown x={x} onChange={onChange} />}
        {x.type === 'worldclock' && <WorldClock x={x} onChange={onChange} />}
      </div>
    </div>
  )
}
