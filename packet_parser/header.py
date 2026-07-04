from .utils import read_u16, read_u8, read_u64, read_f32, read_u32

HEADER_SIZE = 28


class PacketHeader:
    __slots__ = (
        'packetFormat', 'gameMajorVersion', 'gameMinorVersion', 'packetVersion',
        'packetId', 'sessionUID', 'sessionTime', 'frameIdentifier',
        'overallFrameIdentifier', 'playerCarIndex', 'surfaceType'
    )

    def __init__(self, data: bytes):
        self.packetFormat = read_u16(data, 0)
        self.gameMajorVersion = read_u8(data, 2)
        self.gameMinorVersion = read_u8(data, 3)
        self.packetVersion = read_u8(data, 4)
        self.packetId = read_u8(data, 5)
        self.sessionUID = str(read_u64(data, 6))
        self.sessionTime = read_f32(data, 14)
        self.frameIdentifier = read_u32(data, 18)
        self.overallFrameIdentifier = read_u32(data, 22)
        self.playerCarIndex = read_u8(data, 26)
        self.surfaceType = read_u8(data, 27)

    def to_dict(self) -> dict:
        return {
            'packetFormat': self.packetFormat,
            'packetId': self.packetId,
            'sessionUID': self.sessionUID,
            'sessionTime': self.sessionTime,
            'frameIdentifier': self.frameIdentifier,
            'overallFrameIdentifier': self.overallFrameIdentifier,
            'playerCarIndex': self.playerCarIndex,
        }


def parse_header(data: bytes) -> PacketHeader:
    return PacketHeader(data)
