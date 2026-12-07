// Oculta y muestra la barra de tareas nativa de Windows (Shell_TrayWnd y las
// secundarias de cada monitor). Solo se oculta mientras Nexu Dock está abierto;
// al salir siempre se vuelve a mostrar.
import koffi from 'koffi'

const user32 = koffi.load('user32.dll')
const FindWindowW = user32.func('void* __stdcall FindWindowW(str16 cls, str16 win)')
const FindWindowExW = user32.func('void* __stdcall FindWindowExW(void* parent, void* after, str16 cls, str16 win)')
const ShowWindow = user32.func('bool __stdcall ShowWindow(void* hwnd, int cmd)')

const SW_HIDE = 0
const SW_SHOW = 5

function allTaskbarHandles(): unknown[] {
  const handles: unknown[] = []
  const primary = FindWindowW('Shell_TrayWnd', null)
  if (primary) handles.push(primary)
  let after: unknown = null
  for (;;) {
    const h = FindWindowExW(null, after, 'Shell_SecondaryTrayWnd', null)
    if (!h) break
    handles.push(h)
    after = h
  }
  return handles
}

export function setWindowsTaskbarVisible(visible: boolean): void {
  for (const h of allTaskbarHandles()) ShowWindow(h, visible ? SW_SHOW : SW_HIDE)
}
