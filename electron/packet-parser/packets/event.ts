import { HEADER_SIZE, parseHeader } from '../header'
import { readString } from '../utils'
import type { ParsedPacket } from '../types'

export function parseEvent(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const o = HEADER_SIZE

  const eventStringCode = readString(buf, o, 4)
  const details: Record<string, unknown> = {}

  const eo = o + 4

  switch (eventStringCode) {
    case 'FTLP':
      details.vehicleIdx = buf.readUInt8(eo)
      details.lapTime = buf.readFloatLE(eo + 1)
      break
    case 'RTMT':
      details.vehicleIdx = buf.readUInt8(eo)
      details.reason = buf.readUInt8(eo + 1)
      break
    case 'DRSD':
      details.reason = buf.readUInt8(eo)
      break
    case 'TMPT':
      details.vehicleIdx = buf.readUInt8(eo)
      break
    case 'RCWN':
      details.vehicleIdx = buf.readUInt8(eo)
      break
    case 'PENA':
      details.penaltyType = buf.readUInt8(eo)
      details.infringementType = buf.readUInt8(eo + 1)
      details.vehicleIdx = buf.readUInt8(eo + 2)
      details.otherVehicleIdx = buf.readUInt8(eo + 3)
      details.time = buf.readUInt8(eo + 4)
      details.lapNum = buf.readUInt8(eo + 5)
      details.placesGained = buf.readUInt8(eo + 6)
      break
    case 'SPTP':
      details.vehicleIdx = buf.readUInt8(eo)
      details.speed = buf.readFloatLE(eo + 1)
      details.isOverallFastestInSession = buf.readUInt8(eo + 5)
      details.isDriverFastestInSession = buf.readUInt8(eo + 6)
      break
    case 'STLG':
      details.numLights = buf.readUInt8(eo)
      break
    case 'LGOT':
      break
    case 'DTSV':
      details.vehicleIdx = buf.readUInt8(eo)
      break
    case 'SGSV':
      details.vehicleIdx = buf.readUInt8(eo)
      details.stopTime = buf.readFloatLE(eo + 1)
      break
    case 'FLBK':
      details.flashbackFrameIdentifier = buf.readUInt32LE(eo)
      details.flashbackSessionTime = buf.readFloatLE(eo + 4)
      break
    case 'BUTN':
      details.buttonStatus = buf.readUInt32LE(eo)
      break
    case 'OVTK':
      details.overtakingVehicleIdx = buf.readUInt8(eo)
      details.beingOvertakenVehicleIdx = buf.readUInt8(eo + 1)
      break
    case 'SCAR':
      details.safetyCarType = buf.readUInt8(eo)
      details.eventType = buf.readUInt8(eo + 1)
      break
    case 'COLL':
      details.vehicle1Idx = buf.readUInt8(eo)
      details.vehicle2Idx = buf.readUInt8(eo + 1)
      break
    case 'RDFL':
      break
    case 'SSTA':
    case 'SEND':
    case 'DRSE':
    case 'CHQF':
    default:
      break
  }

  return {
    header,
    data: { eventStringCode, details },
  }
}
