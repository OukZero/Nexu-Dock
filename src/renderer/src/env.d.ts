import type { DockApi } from '../../preload/index'

declare global {
  interface Window {
    dock: DockApi
  }
}

export {}
