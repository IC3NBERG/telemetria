from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_u16, read_u32, read_f32

FINAL_CLASSIFICATION_SIZE = 39


def parse_final_classification(data: bytes) -> dict:
    header = parse_header(data)
    num_cars = read_u8(data, HEADER_SIZE)
    classifications = []

    for i in range(22):
        o = HEADER_SIZE + 1 + i * FINAL_CLASSIFICATION_SIZE
        if o + FINAL_CLASSIFICATION_SIZE > len(data):
            break
        classifications.append({
            'carIndex': i,
            'position': read_u8(data, o),
            'numLaps': read_u8(data, o + 1),
            'gridPosition': read_u8(data, o + 2),
            'points': read_u8(data, o + 3),
            'numPitStops': read_u8(data, o + 4),
            'resultStatus': read_u8(data, o + 5),
            'bestLapTimeInMS': read_u32(data, o + 6),
            'totalRaceTime': read_f32(data, o + 10),
            'penaltiesTime': read_u8(data, o + 14),
            'numPenalties': read_u8(data, o + 15),
            'numTyreStints': read_u8(data, o + 16),
            'tyreStintsActual': [read_u8(data, o + 17 + j) for j in range(8)],
            'tyreStintsVisual': [read_u8(data, o + 25 + j) for j in range(8)],
            'tyreStintsEndLaps': [read_u8(data, o + 33 + j) for j in range(6)],
        })

    return {
        'header': header.to_dict(),
        'data': {'numCars': num_cars, 'classificationData': classifications},
    }
