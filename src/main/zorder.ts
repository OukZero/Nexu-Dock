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
