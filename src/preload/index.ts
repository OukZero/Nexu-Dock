// Puente seguro entre el renderer y el proceso principal: window.dock
import { contextBridge, ipcRenderer } from 'electron'
import type { MediaState, AppEntry, AudioState, BluetoothDevice, DisplayInfo, DockSettings, DockState, NetworkState, OpenWindowEntry, PinnedApp, SystemInfo, UpdateState, TrayAppEntry, WeatherInfo } from '../shared/types'

const dock = {
  state: (): Promise<DockState> => ipcRenderer.invoke('dock:state'),
  setSettings: (partial: Partial<DockSettings>): Promise<DockSettings> => ipcRenderer.invoke('dock:settings-set', partial),
  pinAdd: (path?: string): Promise<PinnedApp | null> => ipcRenderer.invoke('dock:pin-add', path),
  pinRemove: (id: string): Promise<boolean> => ipcRenderer.invoke('dock:pin-remove', id),
  pinOrder: (ids: string[]): Promise<boolean> => ipcRenderer.invoke('dock:pin-order', ids),
  launch: (path: string): Promise<true | string> => ipcRenderer.invoke('dock:launch', path),
  apps: (): Promise<AppEntry[]> => ipcRenderer.invoke('dock:apps'),
  icon: (path: string): Promise<string | null> => ipcRenderer.invoke('dock:icon', path),
  windows: (): Promise<OpenWindowEntry[]> => ipcRenderer.invoke('dock:windows'),
  focus: (hwnd: number): Promise<boolean> => ipcRenderer.invoke('dock:focus', hwnd),
  preview: (hwnd: number): Promise<string | null> => ipcRenderer.invoke('dock:preview', hwnd),
  previewSpace: (on: boolean): Promise<boolean> => ipcRenderer.invoke('dock:preview-space', on),
  media: (action: 'get' | 'playpause' | 'next' | 'prev'): Promise<MediaState> => ipcRenderer.invoke('dock:media', action),
  pick: (kind: 'image' | 'app'): Promise<string | null> => ipcRenderer.invoke('dock:pick', kind),
  imageGet: (path: string | null): Promise<string | null> => ipcRenderer.invoke('dock:image-get', path),
  sysinfo: (): Promise<SystemInfo> => ipcRenderer.invoke('dock:sysinfo'),
  weather: (city: string): Promise<WeatherInfo | null> => ipcRenderer.invoke('dock:weather', city),
  widgetsTyping: (on: boolean): Promise<boolean> => ipcRenderer.invoke('widgets:typing', on),
  widgetsEdit: (on: boolean): Promise<boolean> => ipcRenderer.invoke('widgets:edit', on),
  widgetsOpenEditor: (): Promise<boolean> => ipcRenderer.invoke('widgets:open-editor'),
  onOpenEditor: (cb: () => void): (() => void) => {
    const h = (): void => cb()
    ipcRenderer.on('widgets:open-editor', h)
    return () => ipcRenderer.removeListener('widgets:open-editor', h)
  },
  audioGet: (): Promise<AudioState> => ipcRenderer.invoke('dock:audio-get'),
  audioSet: (volume: number): Promise<AudioState> => ipcRenderer.invoke('dock:audio-set', volume),
  audioMute: (muted: boolean): Promise<AudioState> => ipcRenderer.invoke('dock:audio-mute', muted),
  network: (): Promise<NetworkState> => ipcRenderer.invoke('dock:network'),
  bluetooth: (): Promise<BluetoothDevice[]> => ipcRenderer.invoke('dock:bluetooth'),
  tray: (): Promise<TrayAppEntry[]> => ipcRenderer.invoke('dock:tray'),
  taskbarToggle: (): Promise<boolean> => ipcRenderer.invoke('dock:taskbar-toggle'),
  setPanelOpen: (open: boolean): Promise<boolean> => ipcRenderer.invoke('dock:panel', open),
  setIgnoreMouse: (ignore: boolean): Promise<boolean> => ipcRenderer.invoke('dock:ignore', ignore),
  setEditing: (editing: boolean): Promise<boolean> => ipcRenderer.invoke('dock:edit', editing),
  displays: (): Promise<DisplayInfo[]> => ipcRenderer.invoke('dock:displays'),
  onSettingsChanged: (cb: () => void): (() => void) => {
    const h = (): void => cb()
    ipcRenderer.on('dock:settings-changed', h)
    return () => ipcRenderer.removeListener('dock:settings-changed', h)
  },
  resetPosition: (): Promise<boolean> => ipcRenderer.invoke('dock:reset-pos'),
  chatReset: (): Promise<boolean> => ipcRenderer.invoke('chat:reset'),
  chatAbort: (id: string): Promise<boolean> => ipcRenderer.invoke('chat:abort', id),
  chatSend: (id: string, text: string): Promise<string | null> => ipcRenderer.invoke('chat:send', id, text),
  onChatDelta: (cb: (id: string, text: string) => void): (() => void) => {
    const h = (_e: unknown, id: string, t: string): void => cb(id, t)
    ipcRenderer.on('chat:delta', h)
    return () => ipcRenderer.removeListener('chat:delta', h)
  },
  quit:(): Promise<boolean> => ipcRenderer.invoke('dock:quit'),
  barFit: (width: number): void => ipcRenderer.send('dock:fit', width),
  updateState: (): Promise<UpdateState> => ipcRenderer.invoke('dock:update-state'),
  updateCheck: (): Promise<UpdateState> => ipcRenderer.invoke('dock:update-check'),
  updateDownload: (): Promise<void> => ipcRenderer.invoke('dock:update-download'),
  updateInstall: (): Promise<boolean> => ipcRenderer.invoke('dock:update-install'),
  onUpdate: (cb: (s: UpdateState) => void): (() => void) => {
    const h = (_e: unknown, s: UpdateState): void => cb(s)
    ipcRenderer.on('dock:update', h)
    return () => ipcRenderer.removeListener('dock:update', h)
  },
  onFocusSearch: (cb: () => void): (() => void) => {
    const listener = (): void => cb()
    ipcRenderer.on('dock:focus-search', listener)
    return () => ipcRenderer.removeListener('dock:focus-search', listener)
  }
}

contextBridge.exposeInMainWorld('dock', dock)

export type DockApi = typeof dock
