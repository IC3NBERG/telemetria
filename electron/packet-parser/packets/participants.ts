import { HEADER_SIZE, parseHeader } from '../header'
import { readString } from '../utils'
import type { ParsedPacket, ParticipantEntry } from '../types'

const PARTICIPANT_SIZE = 67

export function parseParticipants(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const numActiveCars = buf.readUInt8(HEADER_SIZE)
  const participants: ParticipantEntry[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + 1 + i * PARTICIPANT_SIZE
    if (o + PARTICIPANT_SIZE > buf.length) break

    participants.push({
      carIndex: i,
      aiControlled: buf.readUInt8(o),
      driverId: buf.readUInt8(o + 1),
      networkId: buf.readUInt8(o + 2),
      teamId: buf.readUInt8(o + 3),
      myTeam: buf.readUInt8(o + 4),
      raceNumber: buf.readUInt8(o + 5),
      nationality: buf.readUInt8(o + 6),
      name: readString(buf, o + 7, 48),
      yourTelemetry: buf.readUInt8(o + 55),
      platform: buf.readUInt8(o + 57),
    })
  }

  return {
    header,
    data: { numActiveCars, participants },
  }
}
