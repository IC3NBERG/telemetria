from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_f32_array, read_u8_array

CAR_DAMAGE_SIZE = 46


def parse_car_damage(data: bytes) -> dict:
    header = parse_header(data)
    car_damage = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_DAMAGE_SIZE
        if o + CAR_DAMAGE_SIZE > len(data):
            break

        car_damage.append({
            'carIndex': i,
            'tyresWear': read_f32_array(data, o, 4),
            'tyresDamage': read_u8_array(data, o + 16, 4),
            'brakesDamage': read_u8_array(data, o + 20, 4),
            'tyreBlisters': read_u8_array(data, o + 24, 4),
            'frontLeftWingDamage': read_u8(data, o + 28),
            'frontRightWingDamage': read_u8(data, o + 29),
            'rearWingDamage': read_u8(data, o + 30),
            'floorDamage': read_u8(data, o + 31),
            'diffuserDamage': read_u8(data, o + 32),
            'sidepodDamage': read_u8(data, o + 33),
            'drsFault': read_u8(data, o + 34),
            'ersFault': read_u8(data, o + 35),
            'gearBoxDamage': read_u8(data, o + 36),
            'engineDamage': read_u8(data, o + 37),
            'engineMGUHWear': read_u8(data, o + 38),
            'engineESWear': read_u8(data, o + 39),
            'engineCEWear': read_u8(data, o + 40),
            'engineICEWear': read_u8(data, o + 41),
            'engineMGUKWear': read_u8(data, o + 42),
            'engineTCWear': read_u8(data, o + 43),
            'engineBlown': read_u8(data, o + 44),
            'engineSeized': read_u8(data, o + 45),
        })

    return {'header': header.to_dict(), 'data': {'carDamageData': car_damage}}
