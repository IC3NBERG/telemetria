import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket } from '../types'

export function parseTimeTrial(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  let o = HEADER_SIZE

  function readDataSet(): Record<string, unknown> {
    const ds: Record<string, unknown> = {
      carIdx: buf.readUInt8(o),
      teamId: buf.readUInt8(o + 1),
      lapTimeInMS: buf.readUInt32LE(o + 2),
      sector1TimeInMS: buf.readUInt32LE(o + 6),
      sector2TimeInMS: buf.readUInt32LE(o + 10),
      sector3TimeInMS: buf.readUInt32LE(o + 14),
      tractionControl: buf.readUInt8(o + 18),
      gearboxAssist: buf.readUInt8(o + 19),
      antiLockBrakes: buf.readUInt8(o + 20),
      equalCarPerformance: buf.readUInt8(o + 21),
      customSetup: buf.readUInt8(o + 22),
      valid: buf.readUInt8(o + 23),
    }
    o += 24
    return ds
  }

  return {
    header,
    data: {
      playerSessionBestDataSet: readDataSet(),
      personalBestDataSet: readDataSet(),
      rivalDataSet: readDataSet(),
    },
  }
}
