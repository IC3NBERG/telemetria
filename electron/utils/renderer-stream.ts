import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, BatchTelemetryFrame } from '../../shared/types'

export class RendererStream {
  private buffer: BatchTelemetryFrame[] = []
  private intervalId: ReturnType<typeof setInterval> | null = null
  private window: BrowserWindow | null = null
  private hz: number

  constructor(hz = 25) {
    this.hz = hz
  }

  setWindow(win: BrowserWindow) {
    this.window = win
    this.buffer = []
  }

  setHz(hz: number) {
    this.hz = hz
    if (this.intervalId) {
      this.stop()
      this.start()
    }
  }

  push(frame: BatchTelemetryFrame) {
    this.buffer.push(frame)
  }

  start() {
    if (this.intervalId) return
    const ms = Math.max(16, Math.round(1000 / this.hz))
    this.intervalId = setInterval(() => {
      this.flush()
    }, ms)
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
    this.flush()
  }

  private flush() {
    if (!this.window || this.window.isDestroyed()) return
    if (this.buffer.length === 0) return
    const batch = this.buffer.splice(0, this.buffer.length)
    this.window.webContents.send(IPC_CHANNELS.TELEMETRY_BATCH, batch)
  }
}
