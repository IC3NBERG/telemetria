export const HEADER_SIZE = 29

export interface PacketHeader {
  packetFormat: number
  gameYear: number
  gameMajorVersion: number
  gameMinorVersion: number
  packetVersion: number
  packetId: number
  sessionUID: string
  sessionTime: number
  frameIdentifier: number
  overallFrameIdentifier: number
  playerCarIndex: number
  secondaryPlayerCarIndex: number
}

export function parseHeader(buf: Buffer): PacketHeader {
  return {
    packetFormat: buf.readUInt16LE(0),
    gameYear: buf.readUInt8(2),
    gameMajorVersion: buf.readUInt8(3),
    gameMinorVersion: buf.readUInt8(4),
    packetVersion: buf.readUInt8(5),
    packetId: buf.readUInt8(6),
    sessionUID: buf.readBigUInt64LE(7).toString(),
    sessionTime: buf.readFloatLE(15),
    frameIdentifier: buf.readUInt32LE(19),
    overallFrameIdentifier: buf.readUInt32LE(23),
    playerCarIndex: buf.readUInt8(27),
    secondaryPlayerCarIndex: buf.readUInt8(28),
  }
}
