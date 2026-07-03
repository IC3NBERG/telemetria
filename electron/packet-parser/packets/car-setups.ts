import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket, CarSetupEntry } from '../types'

const SETUP_SIZE = 50

export function parseCarSetups(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const carSetups: CarSetupEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * SETUP_SIZE
    if (o + SETUP_SIZE > buf.length) break

    carSetups.push({
      carIndex: i,
      frontWing: buf.readUInt8(o),
      rearWing: buf.readUInt8(o + 1),
      onThrottle: buf.readUInt8(o + 2),
      offThrottle: buf.readUInt8(o + 3),
      frontCamber: buf.readFloatLE(o + 4),
      rearCamber: buf.readFloatLE(o + 8),
      frontToe: buf.readFloatLE(o + 12),
      rearToe: buf.readFloatLE(o + 16),
      frontSuspension: buf.readUInt8(o + 20),
      rearSuspension: buf.readUInt8(o + 21),
      frontAntiRollBar: buf.readUInt8(o + 22),
      rearAntiRollBar: buf.readUInt8(o + 23),
      frontSuspensionHeight: buf.readUInt8(o + 24),
      rearSuspensionHeight: buf.readUInt8(o + 25),
      brakePressure: buf.readUInt8(o + 26),
      brakeBias: buf.readUInt8(o + 27),
      engineBraking: buf.readUInt8(o + 28),
      rearLeftTyrePressure: buf.readFloatLE(o + 29),
      rearRightTyrePressure: buf.readFloatLE(o + 33),
      frontLeftTyrePressure: buf.readFloatLE(o + 37),
      frontRightTyrePressure: buf.readFloatLE(o + 41),
      ballast: buf.readUInt8(o + 45),
      fuelLoad: buf.readFloatLE(o + 46),
    })
  }

  const nextFrontWingValue = buf.length >= HEADER_SIZE + 22 * SETUP_SIZE + 4
    ? buf.readFloatLE(HEADER_SIZE + 22 * SETUP_SIZE)
    : 0

  return {
    header,
    data: { carSetups, nextFrontWingValue },
  }
}
