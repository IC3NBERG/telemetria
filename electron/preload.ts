import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/types'

const api = {
  onTelemetryBatch: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.TELEMETRY_BATCH, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TELEMETRY_BATCH, handler)
  },
  onSessionStarted: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.SESSION_STARTED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SESSION_STARTED, handler)
  },
  onSessionEnded: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.SESSION_ENDED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SESSION_ENDED, handler)
  },
  onSessionUpdate: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.SESSION_UPDATE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SESSION_UPDATE, handler)
  },
  onEvent: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.EVENT_OCCURRED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.EVENT_OCCURRED, handler)
  },
  onAdvice: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.ADVICE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.ADVICE, handler)
  },
  onUpdateAvailable: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.UPDATE_AVAILABLE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.UPDATE_AVAILABLE, handler)
  },
  onUpdateDownloaded: (cb: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => cb(data)
    ipcRenderer.on(IPC_CHANNELS.UPDATE_DOWNLOADED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.UPDATE_DOWNLOADED, handler)
  },

  getSessions: () => ipcRenderer.invoke(IPC_CHANNELS.DB_GET_SESSIONS),
  getLaps: (sessionId: number, carIndex?: number) => ipcRenderer.invoke(IPC_CHANNELS.DB_GET_LAPS, sessionId, carIndex),
  getTelemetry: (sessionId: number, carIndex: number, lapNumbers?: number[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.DB_GET_TELEMETRY, sessionId, carIndex, lapNumbers),
  getEvents: (sessionId: number) => ipcRenderer.invoke(IPC_CHANNELS.DB_GET_EVENTS, sessionId),
  exportData: (sessionId: number, carIndex: number, lapNumbers: number[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.DB_EXPORT, sessionId, carIndex, lapNumbers),
  dbQuery: (sql: string, params?: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.DB_QUERY, sql, params),

  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  updateSettings: (partial: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, partial),

  getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),

  startUdp: () => ipcRenderer.invoke(IPC_CHANNELS.UDP_START),
  stopUdp: () => ipcRenderer.invoke(IPC_CHANNELS.UDP_STOP),
  udpStatus: () => ipcRenderer.invoke(IPC_CHANNELS.UDP_STATUS),
  quitAndInstall: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_QUIT_AND_INSTALL),
}

contextBridge.exposeInMainWorld('telemetria', api)
