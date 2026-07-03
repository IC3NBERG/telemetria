import { parseHeader, HEADER_SIZE } from './header'
import { parseMotion } from './packets/motion'
import { parseSession } from './packets/session'
import { parseLapData } from './packets/lap-data'
import { parseEvent } from './packets/event'
import { parseParticipants } from './packets/participants'
import { parseCarSetups } from './packets/car-setups'
import { parseCarTelemetry } from './packets/car-telemetry'
import { parseCarStatus } from './packets/car-status'
import { parseFinalClassification } from './packets/final-classification'
import { parseLobbyInfo } from './packets/lobby-info'
import { parseCarDamage } from './packets/car-damage'
import { parseSessionHistory } from './packets/session-history'
import { parseTyreSets } from './packets/tyre-sets'
import { parseMotionEx } from './packets/motion-ex'
import { parseTimeTrial } from './packets/time-trial'
import { parseLapPositions } from './packets/lap-positions'
import type { ParsedPacket } from './types'

export type { ParsedPacket }
export { parseHeader, HEADER_SIZE }
export { parseMotion, parseSession, parseLapData, parseEvent, parseParticipants, parseCarSetups, parseCarTelemetry, parseCarStatus, parseFinalClassification, parseLobbyInfo, parseCarDamage, parseSessionHistory, parseTyreSets, parseMotionEx, parseTimeTrial, parseLapPositions }

export const PACKET_PARSERS: Record<number, (buf: Buffer) => ParsedPacket> = {
  0: parseMotion,
  1: parseSession,
  2: parseLapData,
  3: parseEvent,
  4: parseParticipants,
  5: parseCarSetups,
  6: parseCarTelemetry,
  7: parseCarStatus,
  8: parseFinalClassification,
  9: parseLobbyInfo,
  10: parseCarDamage,
  11: parseSessionHistory,
  12: parseTyreSets,
  13: parseMotionEx,
  14: parseTimeTrial,
  15: parseLapPositions,
}

export function parsePacket(buf: Buffer, packetId?: number): ParsedPacket | null {
  if (buf.length < HEADER_SIZE) return null

  const id = packetId ?? buf.readUInt8(6)
  const parser = PACKET_PARSERS[id]

  if (!parser) {
    const header = parseHeader(buf)
    return { header, data: { _raw: true } }
  }

  try {
    return parser(buf)
  } catch (err) {
    console.error(`[packet-parser] Error parsing packet ${id} (${PACKET_NAMES[id] ?? 'unknown'}):`, err)
    return null
  }
}

export const PACKET_NAMES: Record<number, string> = {
  0: 'Motion',
  1: 'Session',
  2: 'LapData',
  3: 'Event',
  4: 'Participants',
  5: 'CarSetups',
  6: 'CarTelemetry',
  7: 'CarStatus',
  8: 'FinalClassification',
  9: 'LobbyInfo',
  10: 'CarDamage',
  11: 'SessionHistory',
  12: 'TyreSets',
  13: 'MotionEx',
  14: 'TimeTrial',
  15: 'LapPositions',
}
