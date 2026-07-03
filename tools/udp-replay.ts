import { createSocket } from 'dgram'
import fs from 'fs'
import path from 'path'

const F1TL_MAGIC = 'F1TL'

interface ReplayOptions {
  port: number
  address: string
  speed: number
  loop: boolean
}

const INPUT = process.argv[2]
const PORT = parseInt(process.argv[3] || '20777', 10)
const SPEED = parseFloat(process.argv[4] || '1.0')

if (!INPUT) {
  console.error('Usage: npx tsx tools/udp-replay.ts <file.f1telemetry> [port] [speed]')
  process.exit(1)
}

const socket = createSocket('udp4')

function replay(): void {
  const data = fs.readFileSync(path.resolve(INPUT))

  const magic = data.toString('ascii', 0, 4)
  if (magic !== F1TL_MAGIC) {
    console.error('Invalid file format')
    process.exit(1)
  }

  const formatVersion = data.readUInt16LE(4)
  const packetFormat = data.readUInt16LE(6)
  console.log(`[replay] format v${formatVersion}, packetFormat=${packetFormat}`)

  let offset = 64
  let packetIndex = 0

  function sendNext(): void {
    if (offset >= data.length) {
      socket.close()
      console.log(`[replay] finished (${packetIndex} packets)`)
      return
    }

    const len = data.readUInt32LE(offset)
    const packet = data.subarray(offset + 4, offset + 4 + len)
    offset += 4 + len
    packetIndex++

    socket.send(packet, PORT, '127.0.0.1', (err) => {
      if (err) console.error('[replay] send error:', err)
    })

    setImmediate(sendNext)
  }

  sendNext()
}

replay()
