import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MiniApi } from '../shared/types'

function on<T extends unknown[]>(channel: string) {
  return (cb: (...args: T) => void) => {
    const listener = (_e: IpcRendererEvent, ...args: unknown[]): void => cb(...(args as T))
    ipcRenderer.on(channel, listener)
    return () => {
      ipcRenderer.removeListener(channel, listener)
    }
  }
}

const api: MiniApi = {
  auth: {
    status: () => ipcRenderer.invoke('auth:status'),
    login: () => ipcRenderer.invoke('auth:login'),
    logout: () => ipcRenderer.invoke('auth:logout'),
    setClientId: (clientId) => ipcRenderer.invoke('auth:set-client-id', clientId),
    onChange: on('auth:changed')
  },
  spotify: {
    request: (method, path, body) => ipcRenderer.invoke('spotify:request', method, path, body),
    onPlayerChanged: on('player:changed')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    onChange: on('settings:changed')
  },
  win: {
    setMode: (mode) => ipcRenderer.invoke('win:set-mode', mode),
    setOpacity: (value) => ipcRenderer.invoke('win:set-opacity', value),
    setAlwaysOnTop: (value) => ipcRenderer.invoke('win:set-always-on-top', value),
    hide: () => ipcRenderer.invoke('win:hide'),
    quit: () => ipcRenderer.invoke('app:quit')
  }
}

contextBridge.exposeInMainWorld('mini', api)
