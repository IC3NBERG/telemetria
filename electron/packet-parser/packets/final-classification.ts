import { HEADER_SIZE, parseHeader } from '../header'
import { readUInt8Array } from '../utils'
import type { ParsedPacket } from '../types'

const CLASSIFICATION_SIZE = 39

export function parseFinalClassification(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const numCars = buf.readUInt8(HEADER_SIZE)
  const classificationData: Record<string, unknown>[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + 1 + i * CLASSIFICATION_SIZE
    if (o + CLASSIFICATION_SIZE > buf.length) break

    classificationData.push({
      carIndex: i,
      position: buf.readUInt8(o),
      numLaps: buf.readUInt8(o + 1),
      gridPosition: buf.readUInt8(o + 2),
      points: buf.readUInt8(o + 3),
      numPitStops: buf.readUInt8(o + 4),
      resultStatus: buf.readUInt8(o + 5),
      bestLapTimeInMS: buf.readUInt32LE(o + 8),
      totalRaceTime: buf.readDoubleLE(o + 12),
      penaltiesTime: buf.readUInt8(o + 20),
      numPenalties: buf.readUInt8(o + 21),
      numTyreStints: buf.readUInt8(o + 22),
      tyreStintsActual: readUInt8Array(buf, o + 23, 8),
      tyreStintsVisual: readUInt8Array(buf, o + 31, 8),
    })
  }

  return {
    header,
    data: { numCars, classificationData },
  }
}
