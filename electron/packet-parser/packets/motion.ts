import { HEADER_SIZE, parseHeader } from '../header'
import { readFloatArray, readInt16Array, normalizeDir } from '../utils'
import type { ParsedPacket, CarMotionData } from '../types'

const CAR_MOTION_SIZE = 60

export function parseMotion(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const cars: CarMotionData[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * CAR_MOTION_SIZE
    if (o + CAR_MOTION_SIZE > buf.length) break

    const fwd = readInt16Array(buf, o + 24, 3)
    const right = readInt16Array(buf, o + 30, 3)

    cars.push({
      worldPositionX: buf.readFloatLE(o),
      worldPositionY: buf.readFloatLE(o + 4),
      worldPositionZ: buf.readFloatLE(o + 8),
      worldVelocityX: buf.readFloatLE(o + 12),
      worldVelocityY: buf.readFloatLE(o + 16),
      worldVelocityZ: buf.readFloatLE(o + 20),
      worldForwardDirX: normalizeDir(fwd[0]),
      worldForwardDirY: normalizeDir(fwd[1]),
      worldForwardDirZ: normalizeDir(fwd[2]),
      worldRightDirX: normalizeDir(right[0]),
      worldRightDirY: normalizeDir(right[1]),
      worldRightDirZ: normalizeDir(right[2]),
      gForceLateral: buf.readFloatLE(o + 36),
      gForceLongitudinal: buf.readFloatLE(o + 40),
      gForceVertical: buf.readFloatLE(o + 44),
      yaw: buf.readFloatLE(o + 48),
      pitch: buf.readFloatLE(o + 52),
      roll: buf.readFloatLE(o + 56),
    })
  }

  return {
    header,
    data: { carMotionData: cars },
  }
}
