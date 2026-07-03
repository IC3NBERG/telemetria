import { HEADER_SIZE, parseHeader } from '../header'
import { readUInt16Array, readUInt8Array, readFloatArray } from '../utils'
import type { ParsedPacket, CarTelemetryEntry } from '../types'

const CAR_TELEMETRY_SIZE = 60

export function parseCarTelemetry(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const carTelemetryData: CarTelemetryEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * CAR_TELEMETRY_SIZE
    if (o + CAR_TELEMETRY_SIZE > buf.length) break

    carTelemetryData.push({
      carIndex: i,
      speed: buf.readUInt16LE(o),
      throttle: buf.readFloatLE(o + 2),
      steer: buf.readFloatLE(o + 6),
      brake: buf.readFloatLE(o + 10),
      clutch: buf.readUInt8(o + 14),
      gear: buf.readInt8(o + 15),
      engineRPM: buf.readUInt16LE(o + 16),
      drs: buf.readUInt8(o + 18),
      revLightsPercent: buf.readUInt8(o + 19),
      revLightsBitValue: buf.readUInt16LE(o + 20),
      brakesTemperature: readUInt16Array(buf, o + 22, 4),
      tyresSurfaceTemperature: readUInt8Array(buf, o + 30, 4),
      tyresInnerTemperature: readUInt8Array(buf, o + 34, 4),
      engineTemperature: buf.readUInt16LE(o + 38),
      tyresPressure: readFloatArray(buf, o + 40, 4),
      surfaceType: readUInt8Array(buf, o + 56, 4),
    })
  }

  const extraOffset = HEADER_SIZE + 22 * CAR_TELEMETRY_SIZE
  const mfdPanelIndex = buf.readUInt8(extraOffset)
  const mfdPanelIndexSecondaryPlayer = buf.readUInt8(extraOffset + 1)
  const suggestedGear = buf.readInt8(extraOffset + 2)

  return {
    header,
    data: { carTelemetryData, mfdPanelIndex, mfdPanelIndexSecondaryPlayer, suggestedGear },
  }
}
