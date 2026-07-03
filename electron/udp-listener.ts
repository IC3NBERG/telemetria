import { createSocket, Socket } from 'dgram'
import { getSettings } from './settings/store'
import { rendererStream } from './main'
import { sessionManager } from './session/manager'
import { frameGapDetector } from './utils/frame-gap-detector'

let socket: Socket | null = null
let running = false
let lastError: string | null = null

export function isListening(): boolean {
  return running
}

export function getLastError(): string | null {
  return lastError
}

export function clearLastError(): void {
  lastError = null
}

export function startListener(onPacket?: (buffer: Buffer, packetId: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (running) {
      resolve()
      return
    }

    const settings = getSettings()
    socket = createSocket({ type: 'udp4', reuseAddr: true })

    socket.on('error', (err) => {
      console.error('[udp] socket error:', err)
      lastError = err.message
      running = false
      reject(err)
    })

    socket.on('message', (msg) => {
      if (!running) return

      if (msg.length < 29) return

      const packetFormat = msg.readUInt16LE(0)
      if (packetFormat !== settings.udpFormat) return

      const packetId = msg.readUInt8(5)
      const frameId = msg.readUInt32LE(18)
      const overallFrameId = msg.readUInt32LE(22)
      const sessionTime = msg.readFloatLE(14)

      const { isDuplicate } = frameGapDetector.check(`p${packetId}`, frameId)
      if (isDuplicate) return

      if (onPacket) {
        onPacket(msg, packetId)
      }
    })

    socket.bind(settings.udpPort, settings.udpIp, () => {
      lastError = null
      running = true
      console.log(`[udp] listening on ${settings.udpIp}:${settings.udpPort}`)
      resolve()
    })
  })
}

export function stopListener(): void {
  running = false
  if (socket) {
    try { socket.close() } catch { /* ignore */ }
    socket = null
  }
  console.log('[udp] listener stopped')
}

export function restartListener(onPacket?: (buffer: Buffer, packetId: number) => void): Promise<void> {
  stopListener()
  return startListener(onPacket)
}
