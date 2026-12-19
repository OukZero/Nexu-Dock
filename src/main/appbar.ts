// Registra la ventana como «barra de aplicación» de Windows (igual que la barra de tareas):
// las ventanas maximizadas se detienen en su borde en vez de quedar tapadas por la barra.
import koffi from 'koffi'
import { screen, type BrowserWindow, type Rectangle } from 'electron'

const shell32 = koffi.load('shell32.dll')
const NX_RECT = koffi.struct('NX_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const NX_APPBARDATA = koffi.struct('NX_APPBARDATA', {
  cbSize: 'uint32',
  hWnd: 'intptr_t',
  uCallbackMessage: 'uint32',
  uEdge: 'uint32',
  rc: NX_RECT,
  lParam: 'intptr_t'
})
const SHAppBarMessage = shell32.func('uintptr_t __stdcall SHAppBarMessage(uint32 msg, _Inout_ NX_APPBARDATA *data)')

const ABM_NEW = 0
const ABM_REMOVE = 1
const ABM_SETPOS = 3
const EDGE = { top: 1, bottom: 3 } as const

export interface Reservation { displayId: number; edge: 'top' | 'bottom'; thickness: number }

let registeredHwnd = 0
let current: Reservation | null = null
let currentKey = ''

function data(hwnd: number, edge: number, rc: Rectangle): Record<string, unknown> {
  return {
    cbSize: koffi.sizeof(NX_APPBARDATA),
    hWnd: hwnd,
    uCallbackMessage: 0,
    uEdge: edge,
    rc: { left: rc.x, top: rc.y, right: rc.x + rc.width, bottom: rc.y + rc.height },
    lParam: 0
  }
}

/** Reserva `rectDip` (en píxeles independientes del dispositivo) en el borde indicado de la pantalla. */
export function reserveAppBar(win: BrowserWindow, displayId: number, edge: 'top' | 'bottom', rectDip: Rectangle): void {
  const hwnd = Number(win.getNativeWindowHandle().readBigUInt64LE(0))
  const key = `${hwnd}|${displayId}|${edge}|${rectDip.x},${rectDip.y},${rectDip.width},${rectDip.height}`
  if (key === currentKey) return
  if (registeredHwnd !== hwnd) {
    releaseAppBar()
    SHAppBarMessage(ABM_NEW, data(hwnd, EDGE[edge], rectDip))
    registeredHwnd = hwnd
  }
  const phys = screen.dipToScreenRect(win, rectDip)
  SHAppBarMessage(ABM_SETPOS, data(hwnd, EDGE[edge], phys))
  current = { displayId, edge, thickness: edge === 'top' || edge === 'bottom' ? rectDip.height : 0 }
  currentKey = key
}

export function releaseAppBar(): void {
  if (registeredHwnd) SHAppBarMessage(ABM_REMOVE, data(registeredHwnd, 0, { x: 0, y: 0, width: 0, height: 0 }))
  registeredHwnd = 0
  current = null
  currentKey = ''
}

export function reservation(): Reservation | null {
  return current
}
