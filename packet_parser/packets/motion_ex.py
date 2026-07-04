from ..header import HEADER_SIZE, parse_header
from ..utils import read_f32, read_f32_array

CAR_MOTION_EX_SIZE = 72


def parse_motion_ex(data: bytes) -> dict:
    header = parse_header(data)
    cars = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_MOTION_EX_SIZE
        if o + CAR_MOTION_EX_SIZE > len(data):
            break
        cars.append({
            'carIndex': i,
            'suspensionPosition': read_f32_array(data, o, 4),
            'suspensionVelocity': read_f32_array(data, o + 16, 4),
            'suspensionAcceleration': read_f32_array(data, o + 32, 4),
            'wheelSpeed': read_f32_array(data, o + 48, 4),
            'wheelSlipRatio': read_f32_array(data, o + 64, 4)[0],
            'wheelSlipAngle': read_f32_array(data, o + 68, 4)[0],
        })

    return {'header': header.to_dict(), 'data': {'motionExData': cars}}
