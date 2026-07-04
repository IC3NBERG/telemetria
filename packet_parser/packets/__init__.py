from .motion import parse_motion
from .session import parse_session
from .lap_data import parse_lap_data
from .event import parse_event
from .participants import parse_participants
from .car_setups import parse_car_setups
from .car_telemetry import parse_car_telemetry
from .car_status import parse_car_status
from .final_classification import parse_final_classification
from .lobby_info import parse_lobby_info
from .car_damage import parse_car_damage
from .session_history import parse_session_history
from .tyre_sets import parse_tyre_sets
from .motion_ex import parse_motion_ex
from .time_trial import parse_time_trial
from .lap_positions import parse_lap_positions
from typing import Optional
from ..header import HEADER_SIZE, parse_header

PACKET_PARSERS: dict[int, callable] = {
    0: parse_motion,
    1: parse_session,
    2: parse_lap_data,
    3: parse_event,
    4: parse_participants,
    5: parse_car_setups,
    6: parse_car_telemetry,
    7: parse_car_status,
    8: parse_final_classification,
    9: parse_lobby_info,
    10: parse_car_damage,
    11: parse_session_history,
    12: parse_tyre_sets,
    13: parse_motion_ex,
    14: parse_time_trial,
    15: parse_lap_positions,
}

PACKET_NAMES: dict[int, str] = {
    0: 'Motion', 1: 'Session', 2: 'LapData', 3: 'Event',
    4: 'Participants', 5: 'CarSetups', 6: 'CarTelemetry', 7: 'CarStatus',
    8: 'FinalClassification', 9: 'LobbyInfo', 10: 'CarDamage',
    11: 'SessionHistory', 12: 'TyreSets', 13: 'MotionEx',
    14: 'TimeTrial', 15: 'LapPositions',
}


def parse_packet(data: bytes) -> Optional[dict]:
    if len(data) < HEADER_SIZE:
        return None

    header = parse_header(data)

    if header.packetFormat not in (2024, 2025):
        import logging
        logging.getLogger('telemetria').warning(
            'Formato pacchetto sconosciuto: %d', header.packetFormat
        )

    parser = PACKET_PARSERS.get(header.packetId)
    if parser is None:
        return {'header': header.to_dict(), 'data': {'_raw': True}}

    try:
        return parser(data)
    except Exception:
        import logging
        logging.getLogger('telemetria').error(
            'Errore parsing pacchetto %d (%s)',
            header.packetId, PACKET_NAMES.get(header.packetId, '?')
        )
        return None
