import { HEADER_SIZE, parseHeader } from '../header'
import { readFloatArray } from '../utils'
import type { ParsedPacket } from '../types'

export function parseMotionEx(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const o = HEADER_SIZE

  const data: Record<string, unknown> = {
    suspensionPosition: readFloatArray(buf, o, 4),
    suspensionVelocity: readFloatArray(buf, o + 16, 4),
    suspensionAcceleration: readFloatArray(buf, o + 32, 4),
    wheelSpeed: readFloatArray(buf, o + 48, 4),
    wheelSlipRatio: readFloatArray(buf, o + 64, 4),
    wheelSlipAngle: readFloatArray(buf, o + 80, 4),
    wheelLatForce: readFloatArray(buf, o + 96, 4),
    wheelLongForce: readFloatArray(buf, o + 112, 4),
    heightOfCOGAboveGround: buf.readFloatLE(o + 128),
    localVelocityX: buf.readFloatLE(o + 132),
    localVelocityY: buf.readFloatLE(o + 136),
    localVelocityZ: buf.readFloatLE(o + 140),
    angularVelocityX: buf.readFloatLE(o + 144),
    angularVelocityY: buf.readFloatLE(o + 148),
    angularVelocityZ: buf.readFloatLE(o + 152),
    angularAccelerationX: buf.readFloatLE(o + 156),
    angularAccelerationY: buf.readFloatLE(o + 160),
    angularAccelerationZ: buf.readFloatLE(o + 164),
    frontWheelsAngle: buf.readFloatLE(o + 168),
    wheelVertForce: readFloatArray(buf, o + 172, 4),
    frontAeroHeight: buf.readFloatLE(o + 188),
    rearAeroHeight: buf.readFloatLE(o + 192),
    frontRollAngle: buf.readFloatLE(o + 196),
    rearRollAngle: buf.readFloatLE(o + 200),
    chassisYaw: buf.readFloatLE(o + 204),
    chassisPitch: buf.readFloatLE(o + 208),
    wheelCamber: readFloatArray(buf, o + 212, 4),
    wheelCamberGain: readFloatArray(buf, o + 228, 4),
  }

  return { header, data }
}
