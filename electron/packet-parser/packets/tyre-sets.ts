import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket } from '../types'

const TYRE_SET_SIZE = 10
const MAX_TYRE_SETS = 20

export function parseTyreSets(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)

  const carIdx = buf.readUInt8(HEADER_SIZE)
  const tyreSetData: Record<string, unknown>[] = []

  for (let i = 0; i < MAX_TYRE_SETS; i++) {
    const o = HEADER_SIZE + 1 + i * TYRE_SET_SIZE
    if (o + TYRE_SET_SIZE > buf.length) break

    tyreSetData.push({
      setIndex: i,
      actualTyreCompound: buf.readUInt8(o),
      visualTyreCompound: buf.readUInt8(o + 1),
      wear: buf.readUInt8(o + 2),
      available: buf.readUInt8(o + 3),
      recommendedSession: buf.readUInt8(o + 4),
      lifeSpan: buf.readUInt8(o + 5),
      usableLife: buf.readUInt8(o + 6),
      lapDeltaTime: buf.readInt16LE(o + 7),
      fitted: buf.readUInt8(o + 9),
    })
  }

  const fittedIdx = buf.length >= HEADER_SIZE + 1 + MAX_TYRE_SETS * TYRE_SET_SIZE + 1
    ? buf.readUInt8(HEADER_SIZE + 1 + MAX_TYRE_SETS * TYRE_SET_SIZE)
    : 255

  return {
    header,
    data: { carIdx, tyreSetData, fittedIdx },
  }
}
