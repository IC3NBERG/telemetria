import { HEADER_SIZE, parseHeader } from '../header'
import { readString } from '../utils'
import type { ParsedPacket } from '../types'

const LOBBY_PLAYER_SIZE = 48

export function parseLobbyInfo(buf: Buffer): ParsedPacket {
  const header = parseHeader(buf)
  const numPlayers = buf.readUInt8(HEADER_SIZE)
  const lobbyPlayers: Record<string, unknown>[] = []

  for (let i = 0; i < 22; i++) {
    const o = HEADER_SIZE + 1 + i * LOBBY_PLAYER_SIZE
    if (o + LOBBY_PLAYER_SIZE > buf.length) break

    lobbyPlayers.push({
      aiControlled: buf.readUInt8(o),
      teamId: buf.readUInt8(o + 1),
      nationality: buf.readUInt8(o + 2),
      platform: buf.readUInt8(o + 3),
      name: readString(buf, o + 4, 32),
      carNumber: buf.readUInt8(o + 36),
      yourTelemetry: buf.readUInt8(o + 37),
      readyStatus: buf.readUInt8(o + 40),
    })
  }

  return {
    header,
    data: { numPlayers, lobbyPlayers },
  }
}
