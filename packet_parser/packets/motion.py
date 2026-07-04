from ..header import HEADER_SIZE, parse_header
from ..utils import read_f32_array, read_i16_array, normalize_dir

CAR_MOTION_SIZE = 60


def parse_motion(data: bytes) -> dict:
    header = parse_header(data)
    cars = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_MOTION_SIZE
        if o + CAR_MOTION_SIZE > len(data):
            break

        fwd = read_i16_array(data, o + 24, 3)
        right = read_i16_array(data, o + 30, 3)

        cars.append({
            'worldPositionX': read_f32_array(data, o, 1)[0],
            'worldPositionY': read_f32_array(data, o + 4, 1)[0],
            'worldPositionZ': read_f32_array(data, o + 8, 1)[0],
            'worldVelocityX': read_f32_array(data, o + 12, 1)[0],
            'worldVelocityY': read_f32_array(data, o + 16, 1)[0],
            'worldVelocityZ': read_f32_array(data, o + 20, 1)[0],
            'worldForwardDirX': normalize_dir(fwd[0]),
            'worldForwardDirY': normalize_dir(fwd[1]),
            'worldForwardDirZ': normalize_dir(fwd[2]),
            'worldRightDirX': normalize_dir(right[0]),
            'worldRightDirY': normalize_dir(right[1]),
            'worldRightDirZ': normalize_dir(right[2]),
            'gForceLateral': read_f32_array(data, o + 36, 1)[0],
            'gForceLongitudinal': read_f32_array(data, o + 40, 1)[0],
            'gForceVertical': read_f32_array(data, o + 44, 1)[0],
            'yaw': read_f32_array(data, o + 48, 1)[0],
            'pitch': read_f32_array(data, o + 52, 1)[0],
            'roll': read_f32_array(data, o + 56, 1)[0],
        })

    return {'header': header.to_dict(), 'data': {'carMotionData': cars}}
