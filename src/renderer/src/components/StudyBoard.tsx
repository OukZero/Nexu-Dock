import { useEffect, useState, type ReactNode } from 'react'
import type { MediaState, StudyData, WeatherInfo } from '../../../shared/types'
import { IconPause, IconPlay, IconSkip } from './Icons'
import { typing, useDebouncedSave, System, Calculator, Stopwatch, WorldClock } from './ExtraWidgets'
import { Select } from './Select'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const COLORS = ['#8b5cf6', '#3b82f6', '#f59e0b', '#22c55e', '#ec4899', '#14b8a6']
const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const uid = (): string => crypto.randomUUID()

function icon(code: number): string {
  if (code === 0) return '☀️'
  if (code <= 2) return '⛅'
  if (code === 3) return '☁️'
  if (code === 45 || code === 48) return '🌫️'
  if (code >= 51 && code <= 67) return '🌧️'
  if (code >= 71 && code <= 77) return '❄️'
  if (code >= 80 && code <= 82) return '🌦️'
  if (code >= 95) return '⛈️'
  return '🌡️'
}
function desc(code: number): string {
  if (code === 0) return 'Despejado'
  if (code <= 2) return 'Poco nublado'
  if (code === 3) return 'Nublado'
  if (code === 45 || code === 48) return 'Niebla'
  if (code >= 51 && code <= 67) return 'Lluvia'
  if (code >= 71 && code <= 77) return 'Nieve'
  if (code >= 80 && code <= 82) return 'Chubascos'
  if (code >= 95) return 'Tormenta'
  return 'Variable'
}

function Card({ title, action, className = '', children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`sb-card ${className}`}>
      <header><h3>{title}</h3>{action}</header>
      {children}
    </section>
  )
}

const Plus = ({ on, onClick }: { on?: boolean; onClick: () => void }) => (
  <button className={`sb-plus ${on ? 'is-on' : ''}`} title={on ? 'Cerrar' : 'Añadir'} onClick={onClick}>{on ? '×' : '+'}</button>
)

function CalendarCard({ now, marks }: { now: Date; marks: Set<string> }) {
  const [off, setOff] = useState(0)
  const base = new Date(now.getFullYear(), now.getMonth() + off, 1)
  const y = base.getFullYear()
  const m = base.getMonth()
  const lead = (base.getDay() + 6) % 7
  const total = new Date(y, m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)]
  return (
    <Card title="Calendario" className="sb-cal">
      <div className="sb-cal-nav">
        <button onClick={() => setOff(off - 1)}>‹</button>
        <span>{MONTHS[m]} {y}</span>
        <button onClick={() => setOff(off + 1)}>›</button>
      </div>
      <div className="sb-cal-grid">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => <b key={i}>{d}</b>)}
        {cells.map((d, i) => {
          const key = d ? iso(new Date(y, m, d)) : ''
          const today = d !== null && off === 0 && d === now.getDate()
          return <span key={i} className={`${today ? 'is-today' : ''} ${d && marks.has(key) ? 'has-mark' : ''}`}>{d ?? ''}</span>
        })}
      </div>
    </Card>
  )
}

function ScheduleCard({ st, up }: { st: StudyData; up: (p: Partial<StudyData>) => void }) {
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ start: '09:00', end: '10:00', title: '', sub: '' })
  const add = (): void => {
    if (!f.title.trim()) return
    up({ schedule: [...st.schedule, { id: uid(), ...f, title: f.title.trim() }].sort((a, b) => a.start.localeCompare(b.start)) })
    setF({ ...f, title: '', sub: '' })
  }
  return (
    <Card title="Horario de hoy" className="sb-sched" action={<Plus on={adding} onClick={() => setAdding(!adding)} />}>
      {adding && (
        <div className="sb-form">
          <input type="time" {...typing} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
          <input type="time" {...typing} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
          <input {...typing} placeholder="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input {...typing} placeholder="Detalle (opcional)" value={f.sub} onChange={(e) => setF({ ...f, sub: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="sb-btn" onClick={add}>Añadir</button>
        </div>
      )}
      <div className="sb-list">
        {st.schedule.map((s, i) => (
          <div key={s.id} className="sb-ev" style={{ ['--c' as string]: COLORS[i % COLORS.length] }}>
            <div className="sb-ev-time"><b>{s.start}</b><small>{s.end}</small></div>
            <div className="sb-ev-info"><strong><i />{s.title}</strong>{s.sub && <small>{s.sub}</small>}</div>
            <button className="sb-x" title="Quitar" onClick={() => up({ schedule: st.schedule.filter((e) => e.id !== s.id) })}>×</button>
          </div>
        ))}
        {st.schedule.length === 0 && <small className="sb-empty">Sin eventos. Pulsa + para añadir uno.</small>}
      </div>
    </Card>
  )
}

function WeatherCard({ st, up }: { st: StudyData; up: (p: Partial<StudyData>) => void }) {
  const [data, setData] = useState<WeatherInfo | null | undefined>(undefined)
  const [draft, setDraft] = useState(st.city)
  useEffect(() => {
    let alive = true
    setData(undefined)
    const load = (): void => void window.dock.weather(st.city).then((d) => alive && setData(d))
    load()
    const t = setInterval(load, 15 * 60 * 1000)
    return () => { alive = false; clearInterval(t) }
  }, [st.city])
  return (
    <Card title="Clima" className="sb-weather">
      {data === undefined && <small className="sb-empty">Consultando…</small>}
      {data === null && <small className="sb-empty">No se encontró «{st.city}» o no hay conexión.</small>}
      {data && (
        <>
          <div className="sb-w-main"><span className="sb-w-ico">{icon(data.code)}</span><span className="sb-w-temp">{data.temp}°</span></div>
          <div className="sb-w-desc">{desc(data.code)} · {data.city}</div>
          {data.max !== undefined && <div className="sb-w-range">↑ {data.max}° <span>↓ {data.min}°</span></div>}
          <div className="sb-w-days">
            {(data.days ?? []).map((d, i) => <div key={i}><small>{d.label}</small><span>{icon(d.code)}</span><b>{d.max}°</b></div>)}
          </div>
        </>
      )}
      <input className="sb-city" {...typing} value={draft} placeholder="Ciudad" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && draft.trim() && up({ city: draft.trim() })} />
    </Card>
  )
}

function TasksCard({ st, up }: { st: StudyData; up: (p: Partial<StudyData>) => void }) {
  const [tab, setTab] = useState<'all' | 'today' | 'next' | 'done'>('all')
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [when, setWhen] = useState('Hoy')
  const add = (): void => {
    if (!text.trim()) return
    up({ tasks: [...st.tasks, { id: uid(), text: text.trim(), when, done: false, star: false }] })
    setText('')
  }
  const list = st.tasks.filter((t) => tab === 'all' || (tab === 'today' && t.when === 'Hoy' && !t.done) || (tab === 'next' && t.when !== 'Hoy' && !t.done) || (tab === 'done' && t.done))
  const patch = (id: string, p: Partial<StudyData['tasks'][number]>): void => up({ tasks: st.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) })
  const TABS: [typeof tab, string][] = [['all', 'Todas'], ['today', 'Hoy'], ['next', 'Próximas'], ['done', 'Completadas']]
  return (
    <Card title="Mis tareas" className="sb-tasks" action={<button className="sb-btn" onClick={() => setAdding(!adding)}>{adding ? 'Cerrar' : '+ Añadir tarea'}</button>}>
      <div className="sb-tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {adding && (
        <div className="sb-form sb-form--row">
          <input {...typing} placeholder="Nueva tarea" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <Select value={when} options={['Hoy', 'Mañana', 'Esta semana', 'Más adelante']} onChange={setWhen} />
          <button className="sb-btn" onClick={add}>Añadir</button>
        </div>
      )}
      <div className="sb-list">
        {list.map((t) => (
          <div key={t.id} className={`sb-task ${t.done ? 'is-done' : ''}`}>
            <button className="sb-check" onClick={() => patch(t.id, { done: !t.done })}>{t.done ? '✓' : ''}</button>
            <span>{t.text}</span>
            <small>{t.when}</small>
            <button className={`sb-star ${t.star ? 'is-on' : ''}`} onClick={() => patch(t.id, { star: !t.star })}>{t.star ? '★' : '☆'}</button>
            <button className="sb-x" title="Quitar" onClick={() => up({ tasks: st.tasks.filter((k) => k.id !== t.id) })}>×</button>
          </div>
        ))}
        {list.length === 0 && <small className="sb-empty">Nada por aquí.</small>}
      </div>
    </Card>
  )
}

function FocusCard({ st }: { st: StudyData }) {
  const [mode, setMode] = useState<'work' | 'rest'>('work')
  const total = (mode === 'work' ? st.focusMin : st.restMin) * 60
  const [left, setLeft] = useState(total)
  const [run, setRun] = useState(false)
  useEffect(() => { if (!run) setLeft(total) }, [total, run])
  useEffect(() => {
    if (!run) return
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(t)
  }, [run])
  useEffect(() => {
    if (left === 0 && run) {
      const next = mode === 'work' ? 'rest' : 'work'
      setMode(next)
      setLeft((next === 'work' ? st.focusMin : st.restMin) * 60)
    }
  }, [left, run, mode, st.focusMin, st.restMin])
  const R = 78
  const C = 2 * Math.PI * R
  const frac = total ? left / total : 0
  const reset = (): void => { setRun(false); setLeft(total) }
  return (
    <Card title="Temporizador de enfoque" className="sb-focus">
      <div className="sb-ring">
        <svg viewBox="0 0 190 190">
          <defs><linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#c084fc" /><stop offset="100%" stopColor="#6d3fe0" /></linearGradient></defs>
          <circle cx="95" cy="95" r={R} className="sb-ring-bg" />
          <circle cx="95" cy="95" r={R} className="sb-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 95 95)" />
        </svg>
        <div className="sb-ring-in">
          <b>{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</b>
          <button className="sb-mode" title="Cambiar entre enfoque y descanso" onClick={() => { const m = mode === 'work' ? 'rest' : 'work'; setMode(m); setRun(false); setLeft((m === 'work' ? st.focusMin : st.restMin) * 60) }}>{mode === 'work' ? 'Enfoque' : 'Descanso'}</button>
        </div>
        <button className="sb-play" onClick={() => setRun(!run)} title={run ? 'Pausar' : 'Iniciar'}>{run ? <IconPause width={20} height={20} /> : <IconPlay width={20} height={20} />}</button>
        <button className="sb-reset" onClick={reset} title="Reiniciar">↺</button>
      </div>
    </Card>
  )
}

function DeadlinesCard({ st, up, now }: { st: StudyData; up: (p: Partial<StudyData>) => void; now: Date }) {
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState<{ title: string; due: string; level: 'Alta' | 'Media' | 'Baja' }>({ title: '', due: iso(now), level: 'Media' })
  const add = (): void => {
    if (!f.title.trim() || !f.due) return
    up({ deadlines: [...st.deadlines, { id: uid(), ...f, title: f.title.trim() }].sort((a, b) => a.due.localeCompare(b.due)) })
    setF({ ...f, title: '' })
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const left = (due: string): string => {
    const d = Math.round((new Date(due + 'T00:00:00').getTime() - today) / 86400000)
    return d < 0 ? `Vencida hace ${-d} d` : d === 0 ? 'Vence hoy' : d === 1 ? 'Vence mañana' : `Vence en ${d} días`
  }
  const fmt = (due: string): string => { const d = new Date(due + 'T00:00:00'); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` }
  return (
    <Card title="Próximos plazos" className="sb-dead" action={<Plus on={adding} onClick={() => setAdding(!adding)} />}>
      {adding && (
        <div className="sb-form sb-form--row">
          <input {...typing} placeholder="Entrega o examen" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input type="date" {...typing} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
          <Select value={f.level} options={['Alta', 'Media', 'Baja']} onChange={(v) => setF({ ...f, level: v as 'Alta' | 'Media' | 'Baja' })} />
          <button className="sb-btn" onClick={add}>Añadir</button>
        </div>
      )}
      <div className="sb-list">
        {st.deadlines.map((d, i) => (
          <div key={d.id} className="sb-dl" style={{ ['--c' as string]: COLORS[(i + 1) % COLORS.length] }}>
            <i>{d.title.slice(0, 1).toUpperCase()}</i>
            <div><strong>{d.title}</strong><small>{left(d.due)} · {fmt(d.due)}</small></div>
            <span className={`sb-badge is-${d.level}`}>{d.level}</span>
            <button className="sb-x" title="Quitar" onClick={() => up({ deadlines: st.deadlines.filter((k) => k.id !== d.id) })}>×</button>
          </div>
        ))}
        {st.deadlines.length === 0 && <small className="sb-empty">Sin plazos. Pulsa + para añadir uno.</small>}
      </div>
    </Card>
  )
}

function NotesCard({ st, up }: { st: StudyData; up: (p: Partial<StudyData>) => void }) {
  const [text, setText] = useState(st.notes)
  useDebouncedSave(text, (v) => up({ notes: v }))
  return (
    <Card title="Notas rápidas" className="sb-notes">
      <textarea {...typing} value={text} placeholder={'• Escribe aquí tus ideas…'} onChange={(e) => setText(e.target.value)} />
      <footer>¡Sigue así! Lo estás haciendo genial 💜</footer>
    </Card>
  )
}

function MusicCard({ st }: { st: StudyData }) {
  const [media, setMedia] = useState<MediaState | null>(null)
  useEffect(() => {
    let alive = true
    const load = (): void => void window.dock.media('get').then((m) => alive && setMedia(m))
    load()
    const t = setInterval(load, 4000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const act = (a: 'playpause' | 'next' | 'prev'): void => void window.dock.media(a).then(setMedia)
  const ok = !!media?.available
  return (
    <Card title={ok ? 'Sonando ahora' : st.playlist} className="sb-music">
      <div className="sb-m-info">
        <div className="sb-m-art">♪</div>
        <div><strong>{ok ? media!.title || 'Sin título' : st.playlistSub}</strong><small>{ok ? media!.artist : 'Reproduce algo para controlarlo aquí'}</small></div>
      </div>
      <div className="sb-m-row">
        <div className="sb-m-ctl">
          <button disabled={!ok} onClick={() => act('prev')}><IconSkip back width={16} height={16} /></button>
          <button className="sb-m-play" disabled={!ok} onClick={() => act('playpause')}>{media?.playing ? <IconPause width={18} height={18} /> : <IconPlay width={18} height={18} />}</button>
          <button disabled={!ok} onClick={() => act('next')}><IconSkip width={16} height={16} /></button>
        </div>
        <div className={`sb-bars ${media?.playing ? 'is-playing' : ''}`}>{Array.from({ length: 28 }, (_, i) => <u key={i} style={{ ['--h' as string]: `${25 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 0.12}s` }} />)}</div>
      </div>
    </Card>
  )
}

function HabitsCard({ st, up }: { st: StudyData; up: (p: Partial<StudyData>) => void }) {
  const [name, setName] = useState('')
  const todayIdx = (new Date().getDay() + 6) % 7
  const add = (): void => {
    if (!name.trim()) return
    up({ habits: [...st.habits, { id: uid(), name: name.trim(), days: Array(7).fill(false) }] })
    setName('')
  }
  return (
    <Card title="Seguimiento de hábitos" className="sb-habits" action={<button className="sb-btn" title="Desmarca toda la semana" onClick={() => up({ habits: st.habits.map((h) => ({ ...h, days: Array(7).fill(false) })) })}>Nueva semana</button>}>
      <div className="sb-h-grid">
        <span />
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => <b key={i} className={i === todayIdx ? 'is-today' : ''}>{d}</b>)}
        {st.habits.map((h) => (
          <div key={h.id} className="sb-h-row">
            <span className="sb-h-name">{h.name}<button className="sb-x" title="Quitar" onClick={() => up({ habits: st.habits.filter((k) => k.id !== h.id) })}>×</button></span>
            {h.days.map((on, i) => (
              <button key={i} className={`sb-dot ${on ? 'is-on' : ''}`} onClick={() => up({ habits: st.habits.map((k) => (k.id === h.id ? { ...k, days: k.days.map((v, j) => (j === i ? !v : v)) } : k)) })}>{on ? '✓' : ''}</button>
            ))}
          </div>
        ))}
      </div>
      <input className="sb-city" {...typing} placeholder="Nuevo hábito y Enter" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
    </Card>
  )
}

/** Panel de estudio: saludo, reloj y tarjetas de calendario, horario, clima, tareas, enfoque, plazos, notas, música y hábitos. */
export function StudyBoard({ variant = 'estudio', now, userName, tagline, study, onChange }: { variant?: 'estudio' | 'completo' | 'anime'; now: Date; userName: string; tagline: string; study: StudyData; onChange: (p: Partial<StudyData>) => void }) {
  const h = now.getHours()
  const hello = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
  const mm = String(now.getMinutes()).padStart(2, '0')
  const hh = study.hour12 ? String(h % 12 || 12).padStart(2, '0') : String(h).padStart(2, '0')
  const marks = new Set(study.deadlines.map((d) => d.due))
  const date = `${DAYS[now.getDay()]}, ${now.getDate()} de ${MONTHS[now.getMonth()]} de ${now.getFullYear()}`
  return (
    <div className={`sb sb--${variant}`}>
      {variant === 'anime' && <div className="sb-petals" aria-hidden>{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.3) % 14}s`, animationDuration: `${11 + (i % 5) * 2}s`, ['--s' as string]: `${0.6 + (i % 4) * 0.25}` }} />)}</div>}
      <header className="sb-head">
        <div>
          <h1>{hello},<br /><span>{userName}</span> <em>{variant === 'anime' ? '✨' : '👋'}</em></h1>
          <p>{variant === 'anime' && <b className="sb-kana">頑張れ！</b>}{tagline || 'Enfoca · Planifica · Ejecuta · Triunfa'}</p>
        </div>
        <div className="sb-clock">
          <div className="sb-time">{hh}:{mm}{study.hour12 && <small>{h < 12 ? 'AM' : 'PM'}</small>}</div>
          <div className="sb-date">{date.charAt(0).toUpperCase() + date.slice(1)}</div>
        </div>
      </header>
      <div className="sb-grid">
        <CalendarCard now={now} marks={marks} />
        <ScheduleCard st={study} up={onChange} />
        <WeatherCard st={study} up={onChange} />
        <FocusCard st={study} />
        <TasksCard st={study} up={onChange} />
        <DeadlinesCard st={study} up={onChange} now={now} />
        <NotesCard st={study} up={onChange} />
        <MusicCard st={study} />
        <HabitsCard st={study} up={onChange} />
        {variant === 'completo' && (
          <>
            <Card title="Sistema" className="sb-sys"><System /></Card>
            <Card title="Calculadora" className="sb-calc"><Calculator /></Card>
            <Card title="Cronómetro" className="sb-stop"><Stopwatch /></Card>
            <Card title="Reloj mundial" className="sb-world"><WorldClock zones={study.zones} onZones={(zones) => onChange({ zones })} /></Card>
          </>
        )}
      </div>
    </div>
  )
}
