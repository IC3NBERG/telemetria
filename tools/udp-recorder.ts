import { createSocket } from 'dgram'
import fs from 'fs'
import path from 'path'

const F1TL_MAGIC = Buffer.from('F1TL', 'ascii')

interface RecordHeader {
  magic: Buffer
  formatVersion: number
  packetFormat: number
  timestamp: bigint
  reserved: Buffer
}

function createHeader(packetFormat: number): Buffer {
  const buf = Buffer.alloc(64)
  F1TL_MAGIC.copy(buf, 0)
  buf.writeUInt16LE(1, 4)
  buf.writeUInt16LE(packetFormat, 6)
  buf.writeBigUInt64LE(BigInt(Date.now()), 8)
  return buf
}

const PORT = parseInt(process.argv[2] || '20777', 10)
const OUTPUT = process.argv[3] || `telemetry_${Date.now()}.f1telemetry`

const socket = createSocket('udp4')
const writeStream = fs.createWriteStream(path.resolve(OUTPUT))
let count = 0

writeStream.write(createHeader(2025))

socket.on('message', (msg) => {
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32LE(msg.length)
  writeStream.write(lenBuf)
  writeStream.write(msg)
  count++
})

socket.on('error', (err) => {
  console.error(err)
  process.exit(1)
})

socket.bind(PORT, () => {
  console.log(`[recorder] listening on port ${PORT}, writing to ${OUTPUT}`)
})

process.on('SIGINT', () => {
  socket.close()
  writeStream.end()
  console.log(`\n[recorder] saved ${count} packets`)
  process.exit(0)
})
