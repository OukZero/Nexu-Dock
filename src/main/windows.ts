// Ventanas abiertas de Windows (EnumWindows), enfocar una ventana concreta y capturar su vista previa.
import koffi from 'koffi'
import { desktopCapturer } from 'electron'
import { basename, extname } from 'path'
import type { OpenWindowEntry } from '../shared/types'

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const EnumProc = koffi.proto('bool __stdcall NexuEnumProc(intptr_t hwnd, intptr_t lparam)')
const EnumWindows = user32.func('bool __stdcall EnumWindows(NexuEnumProc *cb, intptr_t lparam)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t h)')
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t h)')
const IsWindow = user32.func('bool __stdcall IsWindow(intptr_t h)')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(intptr_t h, _Out_ uint16 *buf, int max)')
const GetWindowLongW = user32.func('int32 __stdcall GetWindowLongW(intptr_t h, int idx)')
const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t h, uint32 cmd)')
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t h, _Out_ uint32 *pid)')
const ShowWindow = user32.func('bool __stdcall ShowWindow(intptr_t h, int cmd)')
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(intptr_t h)')
const BringWindowToTop = user32.func('bool __stdcall BringWindowToTop(intptr_t h)')
const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()')
const AttachThreadInput = user32.func('bool __stdcall AttachThreadInput(uint32 a, uint32 b, bool attach)')
const keybd_event = user32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)')
const GetCurrentThreadId = kernel32.func('uint32 __stdcall GetCurrentThreadId()')
const OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)')
const CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t h)')
const QueryFullProcessImageNameW = kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32 flags, _Out_ uint16 *buf, _Inout_ uint32 *size)')
const DwmGetWindowAttribute = dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr_t h, uint32 attr, _Out_ uint32 *v, uint32 size)')

const GWL_EXSTYLE = -20
const WS_EX_TOOLWINDOW = 0x80
const WS_EX_APPWINDOW = 0x40000
const GW_OWNER = 4
const SW_RESTORE = 9
const DWMWA_CLOAKED = 14

const text = (buf: Uint16Array, n: number): string => String.fromCharCode(...buf.slice(0, n))

function exePath(pid: number): string | undefined {
  const h = OpenProcess(0x1000 /* PROCESS_QUERY_LIMITED_INFORMATION */, false, pid)
  if (!h) return undefined
  try {
    const buf = new Uint16Array(1024)
    const size = [1024]
    return QueryFullProcessImageNameW(h, 0, buf, size) ? text(buf, size[0]) : undefined
  } finally { CloseHandle(h) }
}

const pathCache = new Map<number, string | undefined>()

/** Ventanas de nivel superior visibles que aparecerían en la barra de tareas (incluye las minimizadas). */
export function listWindows(): OpenWindowEntry[] {
  const out: OpenWindowEntry[] = []
  const seen = new Set<number>()
  const cb = koffi.register((hwnd: number) => {
    try {
      if (!IsWindowVisible(hwnd)) return true
      const ex = GetWindowLongW(hwnd, GWL_EXSTYLE)
      if ((ex & WS_EX_TOOLWINDOW) && !(ex & WS_EX_APPWINDOW)) return true
      if (GetWindow(hwnd, GW_OWNER) && !(ex & WS_EX_APPWINDOW)) return true
      const cloaked = [0]
      DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, cloaked, 4)
      if (cloaked[0]) return true // ventanas de otros escritorios virtuales / apps UWP suspendidas
      const buf = new Uint16Array(512)
      const n = GetWindowTextW(hwnd, buf, 512)
      if (n <= 0) return true
      const pid = [0]
      GetWindowThreadProcessId(hwnd, pid)
      if (!pathCache.has(pid[0])) pathCache.set(pid[0], exePath(pid[0]))
      const path = pathCache.get(pid[0])
      out.push({ hwnd, pid: pid[0], name: path ? basename(path, extname(path)) : 'ventana', title: text(buf, n), path, minimized: !!IsIconic(hwnd) })
      seen.add(pid[0])
    } catch { /* ventana que desaparece mientras se lee */ }
    return true
  }, koffi.pointer(EnumProc))
  try { EnumWindows(cb, 0) } finally { koffi.unregister(cb) }
  if (pathCache.size > 400) pathCache.clear()
  return out
}

/** Trae una ventana al frente (restaurándola si está minimizada), saltando el bloqueo de primer plano de Windows. */
export function focusWindow(hwnd: number): boolean {
  if (!IsWindow(hwnd)) return false
  if (IsIconic(hwnd)) ShowWindow(hwnd, SW_RESTORE)
  const fg = GetForegroundWindow()
  const me = GetCurrentThreadId()
  const fgThread = fg ? GetWindowThreadProcessId(fg, [0]) : 0
  const targetThread = GetWindowThreadProcessId(hwnd, [0])
  // Pulsar y soltar Alt permite que SetForegroundWindow funcione aunque la app no esté en primer plano.
  keybd_event(0x12, 0, 0, 0)
  keybd_event(0x12, 0, 2, 0)
  if (fgThread && fgThread !== me) AttachThreadInput(me, fgThread, true)
  if (targetThread && targetThread !== me) AttachThreadInput(me, targetThread, true)
  BringWindowToTop(hwnd)
  const ok = SetForegroundWindow(hwnd)
  if (fgThread && fgThread !== me) AttachThreadInput(me, fgThread, false)
  if (targetThread && targetThread !== me) AttachThreadInput(me, targetThread, false)
  return !!ok || GetForegroundWindow() === hwnd
}

/** Vista previa (data URL) de una ventana; null si no se puede capturar (p. ej. minimizada). */
export async function previewWindow(hwnd: number): Promise<string | null> {
  try {
    const srcs = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 480, height: 300 }, fetchWindowIcons: false })
    const s = srcs.find((x) => x.id.startsWith(`window:${hwnd}:`))
    if (!s || s.thumbnail.isEmpty()) return null
    return s.thumbnail.toDataURL()
  } catch { return null }
}
