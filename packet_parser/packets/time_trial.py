from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_u32

TT_DATA_SIZE = 15


def parse_time_trial(data: bytes) -> dict:
    header = parse_header(data)
    entries = []

    for i in range(3):
        o = HEADER_SIZE + i * TT_DATA_SIZE
        if o + TT_DATA_SIZE > len(data):
            break
        entries.append({
            'carIdx': read_u8(data, o),
            'teamId': read_u8(data, o + 1),
            'lapTimeInMS': read_u32(data, o + 2),
            'sector1TimeInMS': read_u16(data, o + 6),
            'sector2TimeInMS': read_u16(data, o + 8),
            'sector3TimeInMS': read_u16(data, o + 10),
            'tractionControl': read_u8(data, o + 12),
            'gearboxAssist': read_u8(data, o + 13),
            'antiLockBrakes': read_u8(data, o + 14),
        })

    return {'header': header.to_dict(), 'data': {'timeTrialData': entries}}
