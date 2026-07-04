from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8

LAP_POSITIONS_PER_LAP = 22


def parse_lap_positions(data: bytes) -> dict:
    header = parse_header(data)
    o = HEADER_SIZE
    lap_count = read_u8(data, o)
    o += 1

    positions = []
    for lap in range(lap_count):
        for car in range(22):
            if o >= len(data):
                break
            positions.append({
                'lapNumber': lap + 1,
                'carIndex': car,
                'position': read_u8(data, o),
            })
            o += 1
        if o >= len(data):
            break

    return {'header': header.to_dict(), 'data': {'lapCount': lap_count, 'lapPositions': positions}}
