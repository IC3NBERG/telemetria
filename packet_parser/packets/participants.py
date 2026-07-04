from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_string

PARTICIPANT_SIZE = 67


def parse_participants(data: bytes) -> dict:
    header = parse_header(data)
    num_active_cars = read_u8(data, HEADER_SIZE)
    participants = []

    for i in range(22):
        o = HEADER_SIZE + 1 + i * PARTICIPANT_SIZE
        if o + PARTICIPANT_SIZE > len(data):
            break
        participants.append({
            'carIndex': i,
            'aiControlled': read_u8(data, o),
            'driverId': read_u8(data, o + 1),
            'networkId': read_u8(data, o + 2),
            'teamId': read_u8(data, o + 3),
            'myTeam': read_u8(data, o + 4),
            'raceNumber': read_u8(data, o + 5),
            'nationality': read_u8(data, o + 6),
            'name': read_string(data, o + 7, 48),
            'yourTelemetry': read_u8(data, o + 55),
            'platform': read_u8(data, o + 56),
        })

    return {
        'header': header.to_dict(),
        'data': {'numActiveCars': num_active_cars, 'participants': participants},
    }
