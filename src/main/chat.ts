// Chat rápido con Claude usando la CLI `claude` ya instalada e iniciada con la cuenta de suscripción (igual que Nexu Workspace).
// No necesita clave de API. Sin herramientas: solo preguntas y respuestas.
import { spawn, type ChildProcess } from 'node:child_process'
import { tmpdir } from 'node:os'

const MODEL = 'haiku'
const SYSTEM = 'Eres un asistente integrado en una barra de escritorio para preguntas rápidas. Responde en español, de forma breve y directa, sin rodeos. Usa listas o código solo si ayudan.'
const CMD = process.env.NEXU_CLAUDE_CMD?.trim() || 'claude'
const AUTH_RE = /authenticat|auth login|setup-token|OAUTH_TOKEN|not logged in|please run \/?login|invalid api key|credentials/i

let sessionId: string | null = null
let gen = 0 // se incrementa en cada «Nueva»: una respuesta tardía de la conversación anterior no pisa la sesión
const procs = new Map<string, ChildProcess>()

export function resetChat(): void {
  sessionId = null
  gen++
}

export function abortChat(id: string): void {
  const c = procs.get(id)
  if (c?.pid) spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true })
}

/** Envía un mensaje (la CLI reanuda la sesión anterior) y emite el texto a medida que llega. */
export function streamChat(id: string, text: string, onDelta: (t: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--model', MODEL, '--tools', '""', '--append-system-prompt', `"${SYSTEM}"`
    ]
    const myGen = gen
    if (sessionId) args.push('--resume', sessionId)
    const child = spawn(`${CMD} ${args.join(' ')}`, { shell: true, cwd: tmpdir(), windowsHide: true })
    procs.set(id, child)
    let buf = ''
    let err = ''
    let failed = ''
    let got = false
    child.stdin?.on('error', () => {})
    child.stdin?.end(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n')
    child.stdout?.on('data', (b: Buffer) => {
      buf += b
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim()
        buf = buf.slice(i + 1)
        if (!line) continue
        try {
          const ev = JSON.parse(line) as {
            type?: string; session_id?: string; is_error?: boolean; result?: string
            event?: { type?: string; delta?: { type?: string; text?: string } }
          }
          if (ev.session_id && ev.type === 'system' && myGen === gen) sessionId = ev.session_id
          if (ev.type === 'stream_event' && ev.event?.type === 'content_block_delta' && ev.event.delta?.type === 'text_delta' && ev.event.delta.text) {
            got = true
            onDelta(ev.event.delta.text)
          } else if (ev.type === 'result' && ev.is_error) failed = ev.result ?? 'Error'
        } catch { /* línea que no es JSON */ }
      }
    })
    child.stderr?.on('data', (b: Buffer) => (err += b))
    child.on('error', (e) => { procs.delete(id); reject(e) })
    child.on('close', (code) => {
      procs.delete(id)
      if (failed || (code !== 0 && err.trim())) {
        const msg = (failed || err).trim()
        if (AUTH_RE.test(msg)) return reject(new Error('Claude no tiene la sesión iniciada. Abre una terminal y ejecuta: claude (o /login).'))
        if (/not recognized|no se reconoce|not found/i.test(msg)) return reject(new Error('No se encontró la CLI «claude». Instálala o define NEXU_CLAUDE_CMD.'))
        return reject(new Error(msg.slice(0, 300)))
      }
      resolve() // también cuando se canceló
    })
  })
}
