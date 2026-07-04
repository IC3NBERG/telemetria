from ..header import HEADER_SIZE, parse_header
from ..utils import read_u8, read_i8, read_u16, read_f32, read_u32

MARSHAL_ZONE_SIZE = 5
WEATHER_SAMPLE_SIZE = 8
MAX_MARSHAL_ZONES = 21
MAX_WEATHER_SAMPLES = 64


def parse_session(data: bytes) -> dict:
    header = parse_header(data)
    if len(data) < 699:
        return {'header': header.to_dict(), 'data': {'_truncated': True}}

    o = HEADER_SIZE

    weather = read_u8(data, o)
    track_temperature = read_i8(data, o + 1)
    air_temperature = read_i8(data, o + 2)
    total_laps = read_u8(data, o + 3)
    track_length = read_u16(data, o + 4)
    session_type = read_u8(data, o + 6)
    track_id = read_i8(data, o + 7)
    formula = read_u8(data, o + 8)
    o += 9

    session_time_left = read_u16(data, o)
    session_duration = read_u16(data, o + 2)
    pit_speed_limit = read_u8(data, o + 4)
    o += 5

    game_paused = read_u8(data, o)
    is_spectating = read_u8(data, o + 1)
    spectator_car_index = read_u8(data, o + 2)
    sli_pro_native_support = read_u8(data, o + 3)
    num_marshal_zones = read_u8(data, o + 4)
    o += 5

    marshal_zones = []
    for i in range(min(num_marshal_zones, MAX_MARSHAL_ZONES)):
        marshal_zones.append({
            'zoneStart': read_f32(data, o + i * MARSHAL_ZONE_SIZE),
            'zoneFlag': read_i8(data, o + i * MARSHAL_ZONE_SIZE + 4),
        })
    o += MAX_MARSHAL_ZONES * MARSHAL_ZONE_SIZE

    safety_car_status = read_u8(data, o)
    network_game = read_u8(data, o + 1)
    num_weather_forecast_samples = read_u8(data, o + 2)
    o += 3

    weather_forecast_samples = []
    for i in range(min(num_weather_forecast_samples, MAX_WEATHER_SAMPLES)):
        ws = o + i * WEATHER_SAMPLE_SIZE
        weather_forecast_samples.append({
            'sessionType': read_u8(data, ws),
            'timeOffset': read_u8(data, ws + 1),
            'weather': read_u8(data, ws + 2),
            'trackTemperature': read_i8(data, ws + 3),
            'airTemperature': read_i8(data, ws + 5),
            'rainPercentage': read_u8(data, ws + 7),
        })
    o += MAX_WEATHER_SAMPLES * WEATHER_SAMPLE_SIZE

    forecast_accuracy = read_u8(data, o)
    ai_difficulty = read_u8(data, o + 1)
    season_link_identifier = read_u32(data, o + 2)
    weekend_link_identifier = read_u32(data, o + 6)
    session_link_identifier = read_u32(data, o + 10)
    pit_stop_window_ideal_lap = read_u8(data, o + 14)
    pit_stop_window_latest_lap = read_u8(data, o + 15)
    pit_stop_rejoin_position = read_u8(data, o + 16)
    o += 17

    game_mode = read_u8(data, o + 9)
    rule_set = read_u8(data, o + 10)
    time_of_day = read_u32(data, o + 11)
    session_length = read_u8(data, o + 15)

    return {
        'header': header.to_dict(),
        'data': {
            'weather': weather, 'trackTemperature': track_temperature,
            'airTemperature': air_temperature, 'totalLaps': total_laps,
            'trackLength': track_length, 'sessionType': session_type,
            'trackId': track_id, 'formula': formula,
            'sessionTimeLeft': session_time_left,
            'sessionDuration': session_duration,
            'pitSpeedLimit': pit_speed_limit,
            'safetyCarStatus': safety_car_status,
            'networkGame': network_game,
            'forecastAccuracy': forecast_accuracy,
            'aiDifficulty': ai_difficulty,
            'seasonLinkIdentifier': season_link_identifier,
            'weekendLinkIdentifier': weekend_link_identifier,
            'sessionLinkIdentifier': session_link_identifier,
            'pitStopWindowIdealLap': pit_stop_window_ideal_lap,
            'pitStopWindowLatestLap': pit_stop_window_latest_lap,
            'pitStopRejoinPosition': pit_stop_rejoin_position,
            'gameMode': game_mode, 'ruleSet': rule_set,
            'timeOfDay': time_of_day, 'sessionLength': session_length,
            'marshalZones': marshal_zones,
            'weatherForecastSamples': weather_forecast_samples,
        },
    }
