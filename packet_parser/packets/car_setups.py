from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_f32

CAR_SETUP_SIZE = 50


def parse_car_setups(data: bytes) -> dict:
    header = parse_header(data)
    car_setups = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_SETUP_SIZE
        if o + CAR_SETUP_SIZE > len(data):
            break
        car_setups.append({
            'carIndex': i,
            'frontWing': read_u8(data, o),
            'rearWing': read_u8(data, o + 1),
            'onThrottle': read_u8(data, o + 2),
            'offThrottle': read_u8(data, o + 3),
            'frontCamber': read_f32(data, o + 4),
            'rearCamber': read_f32(data, o + 8),
            'frontToe': read_f32(data, o + 12),
            'rearToe': read_f32(data, o + 16),
            'frontSuspension': read_u8(data, o + 20),
            'rearSuspension': read_u8(data, o + 21),
            'frontAntiRollBar': read_u8(data, o + 22),
            'rearAntiRollBar': read_u8(data, o + 23),
            'frontSuspensionHeight': read_u8(data, o + 24),
            'rearSuspensionHeight': read_u8(data, o + 25),
            'brakePressure': read_u8(data, o + 26),
            'brakeBias': read_u8(data, o + 27),
            'engineBraking': read_u8(data, o + 28),
            'rearLeftTyrePressure': read_f32(data, o + 29),
            'rearRightTyrePressure': read_f32(data, o + 33),
            'frontLeftTyrePressure': read_f32(data, o + 37),
            'frontRightTyrePressure': read_f32(data, o + 41),
            'ballast': read_u8(data, o + 45),
            'fuelLoad': read_f32(data, o + 46),
        })

    extra = HEADER_SIZE + 22 * CAR_SETUP_SIZE
    next_front_wing = read_u8(data, extra) if len(data) > extra else 0

    return {
        'header': header.to_dict(),
        'data': {'carSetups': car_setups, 'nextFrontWingValue': next_front_wing},
    }
