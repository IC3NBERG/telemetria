from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_string

LOBBY_PLAYER_SIZE = 48


def parse_lobby_info(data: bytes) -> dict:
    header = parse_header(data)
    players = []

    for i in range(22):
        o = HEADER_SIZE + i * LOBBY_PLAYER_SIZE
        if o + LOBBY_PLAYER_SIZE > len(data):
            break
        players.append({
            'carIndex': i,
            'aiControlled': read_u8(data, o),
            'teamId': read_u8(data, o + 1),
            'nationality': read_u8(data, o + 2),
            'platform': read_u8(data, o + 3),
            'name': read_string(data, o + 4, 48),
            'carNumber': read_u8(data, o + 44),
            'readyStatus': read_u8(data, o + 45),
        })

    return {'header': header.to_dict(), 'data': {'lobbyPlayers': players}}
