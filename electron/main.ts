import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { autoUpdater } from 'electron-updater'
import { initDatabase, closeDatabase, isDbReady } from './database'
import { registerIpcHandlers } from './ipc/handlers'
import { startListener, stopListener, isListening, getLastError } from './udp-listener'
import { sessionManager } from './session/manager'
import { RendererStream } from './utils/renderer-stream'
import { getSettings } from './settings/store'
import { registerPacketProcessing, getPacketCallback } from './packet-router'
import { RaceAssistantEngine } from './race-assistant'
import { IPC_CHANNELS } from '../shared/types'

export const rendererStream = new RendererStream(25)
export const raceAssistantEngine = new RaceAssistantEngine()

let mainWindow: BrowserWindow | null = null
const isDev = process.argv.includes('--dev')

const gotLock = app.requestSingleInstanceLock?.()
if (gotLock === false) {
  app.quit()
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  }
})

function createWindow(): void {
  if (!app.isReady()) return
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Telemetria',
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  rendererStream.setWindow(mainWindow)
  raceAssistantEngine.setWindow(mainWindow)
  sessionManager.setWindow(mainWindow)

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function setupAutoUpdater() {
  if (isDev) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('update-available', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.UPDATE_AVAILABLE, true)
    }
  })

  autoUpdater.on('update-downloaded', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.UPDATE_DOWNLOADED, true)
    }
  })

  autoUpdater.checkForUpdates().catch(() => {})
}

async function initialize(): Promise<void> {
  const settings = getSettings()
  rendererStream.setHz(settings.rendererThrottleHz)
  sessionManager.setSessionTimeout(settings.sessionTimeoutSeconds)

  await initDatabase()

  registerIpcHandlers()

  ipcMain.handle(IPC_CHANNELS.UDP_START, async () => {
    try {
      if (!isListening()) {
        const cb = getPacketCallback()
        await startListener(cb ?? undefined)
      }
      rendererStream.start()
      raceAssistantEngine.start()
      sessionManager.startWatchdog()
      return { status: 'started', lastError: null }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { status: 'error', lastError: msg }
    }
  })

  ipcMain.handle(IPC_CHANNELS.UDP_STOP, () => {
    stopListener()
    rendererStream.stop()
    raceAssistantEngine.stop()
    sessionManager.stopWatchdog()
    return { status: 'stopped' }
  })

  ipcMain.handle(IPC_CHANNELS.UDP_STATUS, () => {
    return { listening: isListening(), dbReady: isDbReady(), lastError: getLastError() }
  })

  await registerPacketProcessing()

  setupAutoUpdater()

  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, () => {
    return app.getVersion()
  })

  ipcMain.handle(IPC_CHANNELS.UPDATE_QUIT_AND_INSTALL, () => {
    autoUpdater.quitAndInstall()
  })
}

app.whenReady().then(async () => {
  try {
    await initialize()
    createWindow()
    console.log('[telemetria] ready')
  } catch (err) {
    console.error('[telemetria] init failed:', err)
  }
})

app.on('window-all-closed', async () => {
  stopListener()
  sessionManager.endSession()
  rendererStream.stop()
  await closeDatabase()
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
