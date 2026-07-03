import { HEADER_SIZE, parseHeader } from '../header'
import type { ParsedPacket, CarStatusEntry } from '../types'

const CAR_STATUS_SIZE = 55

export function parseCarStatus(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const carStatusData: CarStatusEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * CAR_STATUS_SIZE
    if (o + CAR_STATUS_SIZE > buf.length) break

    carStatusData.push({
      carIndex: i,
      tractionControl: buf.readUInt8(o),
      antiLockBrakes: buf.readUInt8(o + 1),
      fuelMix: buf.readUInt8(o + 2),
      frontBrakeBias: buf.readUInt8(o + 3),
      pitLimiterStatus: buf.readUInt8(o + 4),
      fuelInTank: buf.readFloatLE(o + 5),
      fuelCapacity: buf.readFloatLE(o + 9),
      fuelRemainingLaps: buf.readFloatLE(o + 13),
      maxRPM: buf.readUInt16LE(o + 17),
      idleRPM: buf.readUInt16LE(o + 19),
      maxGears: buf.readUInt8(o + 21),
      drsAllowed: buf.readUInt8(o + 22),
      drsActivationDistance: buf.readUInt16LE(o + 23),
      actualTyreCompound: buf.readUInt8(o + 25),
      visualTyreCompound: buf.readUInt8(o + 26),
      tyresAgeLaps: buf.readUInt8(o + 27),
      vehicleFiaFlags: buf.readInt8(o + 28),
      enginePowerICE: buf.readFloatLE(o + 29),
      enginePowerMGUK: buf.readFloatLE(o + 33),
      ersStoreEnergy: buf.readFloatLE(o + 37),
      ersDeployMode: buf.readUInt8(o + 41),
      ersHarvestedThisLapMGUK: buf.readFloatLE(o + 42),
      ersHarvestedThisLapMGUH: buf.readFloatLE(o + 46),
      ersDeployedThisLap: buf.readFloatLE(o + 50),
    })
  }

  return {
    header,
    data: { carStatusData },
  }
}
