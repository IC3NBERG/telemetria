from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8

TYRE_SET_SIZE = 10
MAX_TYRE_SETS = 20


def parse_tyre_sets(data: bytes) -> dict:
    header = parse_header(data)
    o = HEADER_SIZE

    car_index = read_u8(data, o)
    num_tyre_sets = read_u8(data, o + 1)
    o += 2

    tyre_sets = []
    for i in range(min(num_tyre_sets, MAX_TYRE_SETS)):
        ts = o + i * TYRE_SET_SIZE
        tyre_sets.append({
            'setIndex': i,
            'actualCompound': read_u8(data, ts),
            'visualCompound': read_u8(data, ts + 1),
            'wear': read_u8(data, ts + 2),
            'available': read_u8(data, ts + 3),
            'recommendedSession': read_u8(data, ts + 4),
            'lifeSpan': read_u8(data, ts + 5),
            'usableLife': read_u8(data, ts + 6),
            'lapDeltaTime': read_u8(data, ts + 7),
            'fitted': read_u8(data, ts + 8),
        })

    return {
        'header': header.to_dict(),
        'data': {'carIndex': car_index, 'numTyreSets': num_tyre_sets, 'tyreSets': tyre_sets},
    }
