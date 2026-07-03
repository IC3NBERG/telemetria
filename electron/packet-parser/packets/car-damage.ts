import { HEADER_SIZE, parseHeader } from '../header'
import { readFloatArray, readUInt8Array } from '../utils'
import type { ParsedPacket, CarDamageEntry } from '../types'

const CAR_DAMAGE_SIZE = 46

export function parseCarDamage(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const carDamageData: CarDamageEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + i * CAR_DAMAGE_SIZE
    if (o + CAR_DAMAGE_SIZE > buf.length) break

    carDamageData.push({
      carIndex: i,
      tyresWear: readFloatArray(buf, o, 4),
      tyresDamage: readUInt8Array(buf, o + 16, 4),
      brakesDamage: readUInt8Array(buf, o + 20, 4),
      tyreBlisters: readUInt8Array(buf, o + 24, 4),
      frontLeftWingDamage: buf.readUInt8(o + 28),
      frontRightWingDamage: buf.readUInt8(o + 29),
      rearWingDamage: buf.readUInt8(o + 30),
      floorDamage: buf.readUInt8(o + 31),
      diffuserDamage: buf.readUInt8(o + 32),
      sidepodDamage: buf.readUInt8(o + 33),
      drsFault: buf.readUInt8(o + 34),
      ersFault: buf.readUInt8(o + 35),
      gearBoxDamage: buf.readUInt8(o + 36),
      engineDamage: buf.readUInt8(o + 37),
      engineMGUHWear: buf.readUInt8(o + 38),
      engineESWear: buf.readUInt8(o + 39),
      engineCEWear: buf.readUInt8(o + 40),
      engineICEWear: buf.readUInt8(o + 41),
      engineMGUKWear: buf.readUInt8(o + 42),
      engineTCWear: buf.readUInt8(o + 43),
      engineBlown: buf.readUInt8(o + 44),
      engineSeized: buf.readUInt8(o + 45),
    })
  }

  return {
    header,
    data: { carDamageData },
  }
}
