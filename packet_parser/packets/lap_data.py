from ..header import HEADER_SIZE, parse_header
from ..utils import read_u32, read_u16, read_u8, read_f32

LAP_DATA_SIZE = 56


def parse_lap_data(data: bytes) -> dict:
    header = parse_header(data)
    lap_data = []

    for i in range(22):
        o = HEADER_SIZE + i * LAP_DATA_SIZE
        if o + LAP_DATA_SIZE > len(data):
            break

        lap_data.append({
            'carIndex': i,
            'lastLapTimeInMS': read_u32(data, o),
            'currentLapTimeInMS': read_u32(data, o + 4),
            'sector1TimeMSPart': read_u16(data, o + 8),
            'sector1TimeMinutesPart': read_u8(data, o + 10),
            'sector2TimeMSPart': read_u16(data, o + 11),
            'sector2TimeMinutesPart': read_u8(data, o + 13),
            'sector3TimeMSPart': read_u16(data, o + 14),
            'sector3TimeMinutesPart': read_u8(data, o + 16),
            'lapDistance': read_f32(data, o + 23),
            'totalDistance': read_f32(data, o + 27),
            'safetyCarDelta': read_f32(data, o + 31),
            'carPosition': read_u8(data, o + 35),
            'currentLapNum': read_u8(data, o + 36),
            'pitStatus': read_u8(data, o + 37),
            'numPitStops': read_u8(data, o + 38),
            'sector': read_u8(data, o + 39),
            'currentLapInvalid': read_u8(data, o + 40),
            'penalties': read_u8(data, o + 41),
            'gridPosition': read_u8(data, o + 44),
            'driverStatus': read_u8(data, o + 45),
            'resultStatus': read_u8(data, o + 46),
            'pitLaneTimerActive': read_u8(data, o + 47),
            'pitLaneTimeInLaneInMS': read_u16(data, o + 48),
            'pitStopTimerInMS': read_u16(data, o + 50),
            'speedTrapFastestSpeed': read_u16(data, o + 52),
            'speedTrapFastestLap': read_u8(data, o + 54),
        })

    extra = HEADER_SIZE + 22 * LAP_DATA_SIZE
    time_trial_pb_car_idx = read_u8(data, extra) if len(data) >= extra + 1 else 255
    time_trial_rival_car_idx = read_u8(data, extra + 1) if len(data) >= extra + 2 else 255

    return {
        'header': header.to_dict(),
        'data': {
            'lapData': lap_data,
            'timeTrialPBCarIdx': time_trial_pb_car_idx,
            'timeTrialRivalCarIdx': time_trial_rival_car_idx,
        },
    }
