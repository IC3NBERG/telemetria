from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_u32, read_u16

LAP_HISTORY_SIZE = 16
TYRE_STINT_SIZE = 3
MAX_LAP_HISTORY = 100
MAX_TYRE_STINTS = 8


def parse_session_history(data: bytes) -> dict:
    header = parse_header(data)
    o = HEADER_SIZE

    car_index = read_u8(data, o)
    num_laps = read_u8(data, o + 1)
    num_tyre_stints = read_u8(data, o + 2)
    best_lap_time_lap_num = read_u8(data, o + 3)
    best_sector1_lap_num = read_u8(data, o + 4)
    best_sector2_lap_num = read_u8(data, o + 5)
    best_sector3_lap_num = read_u8(data, o + 6)
    o += 7

    lap_history = []
    for i in range(min(num_laps, MAX_LAP_HISTORY)):
        lo = o + i * LAP_HISTORY_SIZE
        lap_history.append({
            'lapTimeInMS': read_u32(data, lo),
            'sector1TimeInMS': read_u16(data, lo + 4),
            'sector2TimeInMS': read_u16(data, lo + 6),
            'sector3TimeInMS': read_u16(data, lo + 8),
            'sector1Valid': read_u8(data, lo + 10),
            'sector2Valid': read_u8(data, lo + 11),
            'sector3Valid': read_u8(data, lo + 12),
            'lapValid': read_u8(data, lo + 13),
            'resultStatus': read_u8(data, lo + 14),
        })
    o += MAX_LAP_HISTORY * LAP_HISTORY_SIZE

    tyre_stints = []
    for i in range(min(num_tyre_stints, MAX_TYRE_STINTS)):
        ts = o + i * TYRE_STINT_SIZE
        tyre_stints.append({
            'endLap': read_u8(data, ts),
            'actualCompound': read_u8(data, ts + 1),
            'visualCompound': read_u8(data, ts + 2),
        })

    return {
        'header': header.to_dict(),
        'data': {
            'carIndex': car_index,
            'numLaps': num_laps,
            'numTyreStints': num_tyre_stints,
            'bestLapTimeLapNum': best_lap_time_lap_num,
            'bestSector1LapNum': best_sector1_lap_num,
            'bestSector2LapNum': best_sector2_lap_num,
            'bestSector3LapNum': best_sector3_lap_num,
            'lapHistoryData': lap_history,
            'tyreStintsHistory': tyre_stints,
        },
    }
