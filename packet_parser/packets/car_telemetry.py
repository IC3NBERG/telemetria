from ..header import HEADER_SIZE, parse_header
from ..utils import read_u16, read_f32, read_u8, read_i8, read_u16_array, read_u8_array, read_f32_array

CAR_TELEMETRY_SIZE = 60


def parse_car_telemetry(data: bytes) -> dict:
    header = parse_header(data)
    car_telemetry = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_TELEMETRY_SIZE
        if o + CAR_TELEMETRY_SIZE > len(data):
            break

        car_telemetry.append({
            'carIndex': i,
            'speed': read_u16(data, o),
            'throttle': read_f32(data, o + 2),
            'steer': read_f32(data, o + 6),
            'brake': read_f32(data, o + 10),
            'clutch': read_u8(data, o + 14),
            'gear': read_i8(data, o + 15),
            'engineRPM': read_u16(data, o + 16),
            'drs': read_u8(data, o + 18),
            'revLightsPercent': read_u8(data, o + 19),
            'revLightsBitValue': read_u16(data, o + 20),
            'brakesTemperature': read_u16_array(data, o + 22, 4),
            'tyresSurfaceTemperature': read_u8_array(data, o + 30, 4),
            'tyresInnerTemperature': read_u8_array(data, o + 34, 4),
            'engineTemperature': read_u16(data, o + 38),
            'tyresPressure': read_f32_array(data, o + 40, 4),
            'surfaceType': read_u8_array(data, o + 56, 4),
        })

    extra = HEADER_SIZE + 22 * CAR_TELEMETRY_SIZE
    return {
        'header': header.to_dict(),
        'data': {
            'carTelemetryData': car_telemetry,
            'mfdPanelIndex': read_u8(data, extra) if len(data) > extra else 0,
            'mfdPanelIndexSecondaryPlayer': read_u8(data, extra + 1) if len(data) > extra + 1 else 0,
            'suggestedGear': read_i8(data, extra + 2) if len(data) > extra + 2 else 0,
        },
    }
