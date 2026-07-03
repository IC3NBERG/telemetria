export const HEADER_SIZE = 28

export interface PacketHeader {
  packetFormat: number
  gameMajorVersion: number
  gameMinorVersion: number
  packetVersion: number
  packetId: number
  sessionUID: string
  sessionTime: number
  frameIdentifier: number
  overallFrameIdentifier: number
  playerCarIndex: number
  surfaceType: number
}

export function parseHeader(buf: Buffer): PacketHeader {
  return {
    packetFormat: buf.readUInt16LE(0),
    gameMajorVersion: buf.readUInt8(2),
    gameMinorVersion: buf.readUInt8(3),
    packetVersion: buf.readUInt8(4),
    packetId: buf.readUInt8(5),
    sessionUID: buf.readBigUInt64LE(6).toString(),
    sessionTime: buf.readFloatLE(14),
    frameIdentifier: buf.readUInt32LE(18),
    overallFrameIdentifier: buf.readUInt32LE(22),
    playerCarIndex: buf.readUInt8(26),
    surfaceType: buf.readUInt8(27),
  }
}
