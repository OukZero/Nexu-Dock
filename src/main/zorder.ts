// Coloca una ventana al fondo del orden Z (por debajo de las demás ventanas, sin activarla).
import koffi from 'koffi'
import type { BrowserWindow } from 'electron'

const user32 = koffi.load('user32.dll')
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(intptr_t hWnd, intptr_t after, int x, int y, int cx, int cy, uint32 flags)')

const HWND_BOTTOM = 1
const SWP_NOSIZE = 0x1
const SWP_NOMOVE = 0x2
const SWP_NOACTIVATE = 0x10

export function sendToBottom(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  const hwnd = Number(win.getNativeWindowHandle().readBigUInt64LE(0))
  SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE)
}

const RECT = koffi.struct('NEXU_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()')
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(intptr_t hWnd, _Out_ NEXU_RECT *r)')
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hWnd, _Out_ uint16 *buf, int max)')

export const hwndOf = (win: BrowserWindow): number => Number(win.getNativeWindowHandle().readBigUInt64LE(0))

/** Ventana en primer plano: su rectángulo (px físicos) y su clase, o null si no hay. */
export function foregroundWindow(): { hwnd: number; rect: { left: number; top: number; right: number; bottom: number }; cls: string } | null {
  const hwnd = GetForegroundWindow()
  if (!hwnd) return null
  const r = { left: 0, top: 0, right: 0, bottom: 0 }
  if (!GetWindowRect(hwnd, r)) return null
  const buf = new Uint16Array(64)
  const n = GetClassNameW(hwnd, buf, 64)
  return { hwnd, rect: r, cls: String.fromCharCode(...buf.slice(0, n)) }
}

/** Sube la ventana al primer plano (siempre encima), sin activarla. */
export function bringToTop(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  win.setAlwaysOnTop(true, 'floating')
  win.moveTop()
}
