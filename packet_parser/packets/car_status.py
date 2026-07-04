from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_f32, read_u16

CAR_STATUS_SIZE = 55


def parse_car_status(data: bytes) -> dict:
    header = parse_header(data)
    car_status = []

    for i in range(22):
        o = HEADER_SIZE + i * CAR_STATUS_SIZE
        if o + CAR_STATUS_SIZE > len(data):
            break

        car_status.append({
            'carIndex': i,
            'tractionControl': read_u8(data, o),
            'antiLockBrakes': read_u8(data, o + 1),
            'fuelMix': read_u8(data, o + 2),
            'frontBrakeBias': read_u8(data, o + 3),
            'pitLimiterStatus': read_u8(data, o + 4),
            'fuelInTank': read_f32(data, o + 5),
            'fuelCapacity': read_f32(data, o + 9),
            'fuelRemainingLaps': read_f32(data, o + 13),
            'maxRPM': read_u16(data, o + 17),
            'idleRPM': read_u16(data, o + 19),
            'maxGears': read_u8(data, o + 21),
            'drsAllowed': read_u8(data, o + 22),
            'drsActivationDistance': read_u16(data, o + 23),
            'actualTyreCompound': read_u8(data, o + 25),
            'visualTyreCompound': read_u8(data, o + 26),
            'tyresAgeLaps': read_u8(data, o + 27),
            'vehicleFiaFlags': read_u8(data, o + 28),
            'enginePowerICE': read_f32(data, o + 29),
            'enginePowerMGUK': read_f32(data, o + 33),
            'ersStoreEnergy': read_f32(data, o + 37),
            'ersDeployMode': read_u8(data, o + 41),
            'ersHarvestedThisLapMGUK': read_f32(data, o + 42),
            'ersHarvestedThisLapMGUH': read_f32(data, o + 46),
            'ersDeployedThisLap': read_f32(data, o + 50),
        })

    return {'header': header.to_dict(), 'data': {'carStatusData': car_status}}
