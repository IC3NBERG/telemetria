import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket, LapDataEntry } from '../types'

const LAP_DATA_SIZE = 56

export function parseLapData(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const lapData: LapDataEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * LAP_DATA_SIZE
    if (o + LAP_DATA_SIZE > buf.length) break

    const lap: LapDataEntry = {
      carIndex: i,
      lastLapTimeInMS: buf.readUInt32LE(o),
      currentLapTimeInMS: buf.readUInt32LE(o + 4),
      sector1TimeMSPart: buf.readUInt16LE(o + 8),
      sector1TimeMinutesPart: buf.readUInt8(o + 10),
      sector2TimeMSPart: buf.readUInt16LE(o + 11),
      sector2TimeMinutesPart: buf.readUInt8(o + 13),
      sector3TimeMSPart: buf.readUInt16LE(o + 14),
      sector3TimeMinutesPart: buf.readUInt8(o + 16),
      deltaToCarInFrontMSPart: buf.readUInt16LE(o + 17),
      deltaToCarInFrontMinutesPart: buf.readUInt8(o + 19),
      deltaToRaceLeaderMSPart: buf.readUInt16LE(o + 20),
      deltaToRaceLeaderMinutesPart: buf.readUInt8(o + 22),
      lapDistance: buf.readFloatLE(o + 23),
      totalDistance: buf.readFloatLE(o + 27),
      safetyCarDelta: buf.readFloatLE(o + 31),
      carPosition: buf.readUInt8(o + 35),
      currentLapNum: buf.readUInt8(o + 36),
      pitStatus: buf.readUInt8(o + 37),
      numPitStops: buf.readUInt8(o + 38),
      sector: buf.readUInt8(o + 39),
      currentLapInvalid: buf.readUInt8(o + 40),
      penalties: buf.readUInt8(o + 41),
      gridPosition: buf.readUInt8(o + 44),
      driverStatus: buf.readUInt8(o + 45),
      resultStatus: buf.readUInt8(o + 46),
      pitLaneTimerActive: buf.readUInt8(o + 47),
      pitLaneTimeInLaneInMS: buf.readUInt16LE(o + 48),
      pitStopTimerInMS: buf.readUInt16LE(o + 50),
      speedTrapFastestSpeed: buf.readUInt16LE(o + 52),
      speedTrapFastestLap: buf.readUInt8(o + 54),
    }

    lapData.push(lap)
  }

  const timeTrialPBCarIdx = buf.length >= HEADER_SIZE + 22 * LAP_DATA_SIZE + 1
    ? buf.readUInt8(HEADER_SIZE + 22 * LAP_DATA_SIZE)
    : 255
  const timeTrialRivalCarIdx = buf.length >= HEADER_SIZE + 22 * LAP_DATA_SIZE + 2
    ? buf.readUInt8(HEADER_SIZE + 22 * LAP_DATA_SIZE + 1)
    : 255

  return {
    header,
    data: { lapData, timeTrialPBCarIdx, timeTrialRivalCarIdx },
  }
}
