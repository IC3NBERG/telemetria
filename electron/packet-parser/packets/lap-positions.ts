import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket } from '../types'

const MAX_NUM_CARS = 22
const MAX_LAPS_IN_PACKET = 50

export function parseLapPositions(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)

  const numLaps = buf.readUInt8(HEADER_SIZE)
  const lapStart = buf.readUInt8(HEADER_SIZE + 1)

  const positions: number[][] = []

  for (let lap = 0; lap < Math.min(numLaps, MAX_LAPS_IN_PACKET); lap++) {
    const lapPositions: number[] = []
    for (let car = 0; car < MAX_NUM_CARS; car++) {
      const idx = HEADER_SIZE + 2 + (lap * MAX_NUM_CARS + car)
      if (idx >= buf.length) break
      const pos = buf.readUInt8(idx)
      lapPositions.push(pos)
    }
    if (lapPositions.length > 0) positions.push(lapPositions)
  }

  return {
    header,
    data: { numLaps, lapStart, positions },
  }
}
