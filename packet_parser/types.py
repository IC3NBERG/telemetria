TYRE_COMPOUND_NAMES: dict[int, str] = {
    16: 'C5 (Soft)', 17: 'C4 (Medium)', 18: 'C3 (Hard)',
    19: 'C2 (Hard+)', 20: 'C1 (Hard++)', 21: 'C0 (Hard+++)',
    7: 'Inter', 8: 'Wet',
    9: 'Classic Dry', 10: 'Classic Wet',
    11: 'F2 Super Soft', 12: 'F2 Soft', 13: 'F2 Medium', 14: 'F2 Hard', 15: 'F2 Wet',
}

SESSION_TYPE_LABELS: dict[int, str] = {
    0: 'Unknown', 1: 'FP1', 2: 'FP2', 3: 'FP3', 4: 'FP Short',
    5: 'Q1', 6: 'Q2', 7: 'Q3', 8: 'Q Short', 9: 'OSQ',
    10: 'SQ1', 11: 'SQ2', 12: 'SQ3', 13: 'SQS', 14: 'Sprint Qualifying',
    15: 'Sprint Race', 16: 'Race', 17: 'Race 2', 18: 'Time Trial',
}

WEATHER_LABELS: dict[int, str] = {
    0: 'Clear', 1: 'Light Cloud', 2: 'Overcast', 3: 'Light Rain',
    4: 'Heavy Rain', 5: 'Storm', 6: 'Wet',
}

TRACK_IDS: dict[int, str] = {
    0: 'Melbourne', 1: 'Paul Ricard', 2: 'Shanghai', 3: 'Sakhir (Bahrain)',
    4: 'Catalunya', 5: 'Monaco', 6: 'Montreal', 7: 'Silverstone',
    8: 'Hockenheim', 9: 'Hungaroring', 10: 'Spa', 11: 'Monza',
    12: 'Singapore', 13: 'Suzuka', 14: 'Abu Dhabi', 15: 'Texas',
    16: 'Brazil', 17: 'Austria', 18: 'Sochi', 19: 'Mexico',
    20: 'Baku (Azerbaijan)', 21: 'Sakhir (Short)', 22: 'Britain (Short)',
    23: 'Texas (Short)', 24: 'Suzuka (Short)', 25: 'Hanoi',
    26: 'Zandvoort', 27: 'Imola', 28: 'Portimão', 29: 'Jeddah',
    30: 'Miami', 31: 'Las Vegas', 32: 'Losail (Qatar)',
}


def get_tyre_name(compound: int) -> str:
    return TYRE_COMPOUND_NAMES.get(compound, f'Compound {compound}')


def get_session_label(session_type: int) -> str:
    return SESSION_TYPE_LABELS.get(session_type, 'Unknown')
