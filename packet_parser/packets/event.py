from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_f32, read_u32, read_string


def parse_event(data: bytes) -> dict:
    header = parse_header(data)
    o = HEADER_SIZE

    event_string_code = read_string(data, o, 4)
    details = {}
    eo = o + 4

    if event_string_code == 'FTLP':
        details['vehicleIdx'] = read_u8(data, eo)
        details['lapTime'] = read_f32(data, eo + 1)
    elif event_string_code == 'RTMT':
        details['vehicleIdx'] = read_u8(data, eo)
        details['reason'] = read_u8(data, eo + 1)
    elif event_string_code == 'DRSD':
        details['reason'] = read_u8(data, eo)
    elif event_string_code == 'TMPT':
        details['vehicleIdx'] = read_u8(data, eo)
    elif event_string_code == 'RCWN':
        details['vehicleIdx'] = read_u8(data, eo)
    elif event_string_code == 'PENA':
        details['penaltyType'] = read_u8(data, eo)
        details['infringementType'] = read_u8(data, eo + 1)
        details['vehicleIdx'] = read_u8(data, eo + 2)
        details['otherVehicleIdx'] = read_u8(data, eo + 3)
        details['time'] = read_u8(data, eo + 4)
        details['lapNum'] = read_u8(data, eo + 5)
        details['placesGained'] = read_u8(data, eo + 6)
    elif event_string_code == 'SPTP':
        details['vehicleIdx'] = read_u8(data, eo)
        details['speed'] = read_f32(data, eo + 1)
        details['isOverallFastestInSession'] = read_u8(data, eo + 5)
        details['isDriverFastestInSession'] = read_u8(data, eo + 6)
    elif event_string_code == 'STLG':
        details['numLights'] = read_u8(data, eo)
    elif event_string_code == 'DTSV':
        details['vehicleIdx'] = read_u8(data, eo)
    elif event_string_code == 'SGSV':
        details['vehicleIdx'] = read_u8(data, eo)
        details['stopTime'] = read_f32(data, eo + 1)
    elif event_string_code == 'FLBK':
        details['flashbackFrameIdentifier'] = read_u32(data, eo)
        details['flashbackSessionTime'] = read_f32(data, eo + 4)
    elif event_string_code == 'BUTN':
        details['buttonStatus'] = read_u32(data, eo)
    elif event_string_code == 'OVTK':
        details['overtakingVehicleIdx'] = read_u8(data, eo)
        details['beingOvertakenVehicleIdx'] = read_u8(data, eo + 1)
    elif event_string_code == 'SCAR':
        details['safetyCarType'] = read_u8(data, eo)
        details['eventType'] = read_u8(data, eo + 1)
    elif event_string_code == 'COLL':
        details['vehicle1Idx'] = read_u8(data, eo)
        details['vehicle2Idx'] = read_u8(data, eo + 1)
    elif event_string_code in ('SSTA', 'SEND', 'DRSE', 'CHQF', 'LGOT', 'RDFL'):
        pass

    return {
        'header': header.to_dict(),
        'data': {'eventStringCode': event_string_code, 'details': details},
    }
