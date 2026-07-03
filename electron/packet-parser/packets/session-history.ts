import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket } from '../types'

const LAP_HISTORY_SIZE = 16
const TYRE_STINT_SIZE = 3
const MAX_LAPS = 100
const MAX_TYRE_STINTS = 8

export function parseSessionHistory(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)

  const carIdx = buf.readUInt8(HEADER_SIZE)
  const numLaps = buf.readUInt8(HEADER_SIZE + 1)
  const numTyreStints = buf.readUInt8(HEADER_SIZE + 2)
  const bestLapTimeLapNum = buf.readUInt8(HEADER_SIZE + 3)
  const bestSector1LapNum = buf.readUInt8(HEADER_SIZE + 4)
  const bestSector2LapNum = buf.readUInt8(HEADER_SIZE + 5)
  const bestSector3LapNum = buf.readUInt8(HEADER_SIZE + 6)

  const lapHistory: Record<string, unknown>[] = []
  let o = HEADER_SIZE + 7

  for (let i = 0; i < Math.min(numLaps, MAX_LAPS); i++) {
    const lo = o + i * LAP_HISTORY_SIZE
    if (lo + LAP_HISTORY_SIZE > buf.length) break

    lapHistory.push({
      lapTimeInMS: buf.readUInt32LE(lo),
      sector1TimeInMS: buf.readUInt16LE(lo + 4),
      sector1TimeMinutes: buf.readUInt8(lo + 6),
      sector2TimeInMS: buf.readUInt16LE(lo + 7),
      sector2TimeMinutes: buf.readUInt8(lo + 9),
      sector3TimeInMS: buf.readUInt16LE(lo + 10),
      sector3TimeMinutes: buf.readUInt8(lo + 12),
      lapValidBitFlags: buf.readUInt8(lo + 13),
    })
  }

  o += MAX_LAPS * LAP_HISTORY_SIZE
  const tyreStints: Record<string, unknown>[] = []

  for (let i = 0; i < Math.min(numTyreStints, MAX_TYRE_STINTS); i++) {
    const to = o + i * TYRE_STINT_SIZE
    if (to + TYRE_STINT_SIZE > buf.length) break

    tyreStints.push({
      endLap: buf.readUInt8(to),
      tyreActualCompound: buf.readUInt8(to + 1),
      tyreVisualCompound: buf.readUInt8(to + 2),
    })
  }

  return {
    header,
    data: { carIdx, numLaps, numTyreStints, bestLapTimeLapNum, bestSector1LapNum, bestSector2LapNum, bestSector3LapNum, lapHistory, tyreStints },
  }
}
