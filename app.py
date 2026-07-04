#!/usr/bin/env python3
"""
Telemetria F1 2025 — App desktop locale per telemetria UDP.
Refactoring da Electron/TS a Python/Flask-SocketIO.
"""
import os
import sys
import json
import uuid
import logging
import threading
import subprocess
import webbrowser
from datetime import datetime, timezone
from typing import Any

import flask
from flask_socketio import SocketIO, emit

from database.manager import db
from packet_parser.packets import parse_packet, PACKET_NAMES
from packet_parser.types import SESSION_TYPE_LABELS, TRACK_IDS, WEATHER_LABELS
from udp_listener import UDPListener
from session_manager import session_manager
from race_assistant import race_assistant
from exporter import export_data

# ── Configurazione ────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(name)s] %(levelname)s: %(message)s',
    datefmt='%H:%M:%S',
)
log = logging.getLogger('telemetria')

CONFIG_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'config.json')

def load_config() -> dict:
    try:
        with open(CONFIG_PATH) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        log.warning('config.json non trovato o invalido, uso default')
        default = {'udp_port': 20777, 'session_timeout_seconds': 8,
                   'telemetry_sample_ms': 100, 'theme': 'dark'}
        save_config(default)
        return default

def save_config(cfg: dict):
    with open(CONFIG_PATH, 'w') as f:
        json.dump(cfg, f, indent=4)
    log.info('Configurazione salvata')

config = load_config()

# ── IP locale ─────────────────────────────────────────────────────────────────

def get_local_ip() -> str:
    try:
        result = subprocess.run(
            ['ipconfig', 'getifaddr', 'en0'],
            capture_output=True, text=True, timeout=3
        )
        ip = result.stdout.strip()
        if ip:
            return ip
    except Exception:
        pass
    try:
        import socket
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        pass
    return '127.0.0.1'

LOCAL_IP = get_local_ip()
log.info('IP locale: %s', LOCAL_IP)

# ── Flask + SocketIO ──────────────────────────────────────────────────────────

app = flask.Flask(__name__, template_folder='templates')
app.config['SECRET_KEY'] = os.urandom(16).hex()
socketio = SocketIO(app, cors_allowed_origins='*', async_mode='threading')

THROTTLE_HZ = 25
THROTTLE_INTERVAL = 1.0 / THROTTLE_HZ

# Stato live
live_state: dict[str, Any] = {
    'lastFrame': None,
    'carState': {},
    'allCars': {},
    'raceState': {},
    'opponents': [],
    'history': [],
    'advice': [],
}

_car_state_lock = threading.Lock()
_telemetry_buffer: list[tuple] = []
_telemetry_buffer_lock = threading.Lock()
_last_telemetry_commit = datetime.now(timezone.utc)
_last_sample_time: dict[int, float] = {}  # car_index -> last sample time (ms)
_samples_ms = config.get('telemetry_sample_ms', 100)

# ── Packet routing ────────────────────────────────────────────────────────────

def get_car_state(car_index: int) -> dict:
    with _car_state_lock:
        if car_index not in live_state['allCars']:
            live_state['allCars'][car_index] = {}
        return live_state['allCars'][car_index]

def update_car_state(car_index: int, data: dict):
    with _car_state_lock:
        state = live_state['allCars'].get(car_index, {})
        state.update(data)
        live_state['allCars'][car_index] = state

def handle_packet(data: bytes):
    parsed = parse_packet(data)
    if parsed is None:
        return

    header = parsed['header']
    packet_id = header['packetId']
    pdata = parsed['data']
    session_uid = header['sessionUID']
    frame_id = header['frameIdentifier']
    overall_frame_id = header['overallFrameIdentifier']
    session_time = header['sessionTime']
    player_car_index = header['playerCarIndex']

    # Session packet — gestione sessione
    if packet_id == 1:
        session_manager.handle_session_packet(
            pdata, frame_id, session_time, session_uid
        )

    # Event packet
    if packet_id == 3:
        event_code = pdata.get('eventStringCode', '')
        details = pdata.get('details', {})
        log.info('Evento: %s %s', event_code, details)

        sid = session_manager.current_session_id
        if sid:
            db.execute(
                'INSERT INTO events (session_id, event_type, event_code, frame_id, session_time, details_json) '
                'VALUES (?, ?, ?, ?, ?, ?)',
                (sid, event_code or 'UNKNOWN', event_code, frame_id, session_time,
                 json.dumps(details))
            )
            db.commit()

        if event_code == 'SEND':
            session_manager.end_session('finished')

        # Emetti evento in tempo reale
        socketio.emit('event', {
            'eventStringCode': event_code,
            'details': details,
            'sessionTime': session_time,
        })

        # Race assistant reagisce a eventi di danno
        if event_code in ('COLL', 'RTMT'):
            pass  # già gestito dai dati telemetria

    # Car Telemetry (packet 6) + Car Status (packet 7) + Car Damage (packet 10)
    player_state = {}
    player_car_state = get_car_state(player_car_index)
    damage_state = {}

    if packet_id == 6:
        telem_entries = pdata.get('carTelemetryData', [])
        for entry in telem_entries:
            ci = entry.get('carIndex', 0)
            car_dict = get_car_state(ci)
            car_dict.update({
                'speed': entry.get('speed', 0),
                'throttle': entry.get('throttle', 0),
                'brake': entry.get('brake', 0),
                'steer': entry.get('steer', 0),
                'gear': entry.get('gear', 0),
                'rpm': entry.get('engineRPM', 0),
                'drs': entry.get('drs', 0),
                'brakesTemperature': entry.get('brakesTemperature', [0]*4),
                'tyreSurfaceTemperature': entry.get('tyresSurfaceTemperature', [0]*4),
                'tyreInnerTemperature': entry.get('tyresInnerTemperature', [0]*4),
                'tyresPressure': entry.get('tyresPressure', [0]*4),
            })
            update_car_state(ci, car_dict)

        if telem_entries:
            player_entry = telem_entries[player_car_index] if player_car_index < len(telem_entries) else telem_entries[0]
            player_state = {
                'speed': player_entry.get('speed', 0),
                'throttle': player_entry.get('throttle', 0),
                'brake': player_entry.get('brake', 0),
                'steer': player_entry.get('steer', 0),
                'gear': player_entry.get('gear', 0),
                'rpm': player_entry.get('engineRPM', 0),
                'drs': player_entry.get('drs', 0),
                'brakesTemperature': player_entry.get('brakesTemperature', [0]*4),
                'tyreSurfaceTemperature': player_entry.get('tyresSurfaceTemperature', [0]*4),
                'tyreInnerTemperature': player_entry.get('tyresInnerTemperature', [0]*4),
                'tyresPressure': player_entry.get('tyresPressure', [0]*4),
            }

            # Salva telemetria campionata
            sid = session_manager.current_session_id
            if sid:
                ts_now = session_time * 1000
                for entry in telem_entries:
                    ci = entry.get('carIndex', 0)
                    last = _last_sample_time.get(ci, -999999)
                    if ts_now - last < _samples_ms:
                        continue
                    _last_sample_time[ci] = ts_now
                    car_state = get_car_state(ci)
                    with _telemetry_buffer_lock:
                        tyre_wear = car_state.get('tyreWear', [0]*4)
                        tyre_damage = car_state.get('tyresDamage', [0]*4)
                        _telemetry_buffer.append((
                            sid, frame_id, overall_frame_id, session_time, ci,
                            float(entry.get('speed', 0)),
                            float(entry.get('throttle', 0)),
                            float(entry.get('brake', 0)),
                            float(entry.get('steer', 0)),
                            int(entry.get('gear', 0)),
                            int(entry.get('engineRPM', 0)),
                            int(entry.get('drs', 0)),
                            int(car_state.get('drsAllowed', 0)),
                            float(entry.get('brakesTemperature', [0,0,0,0])[0]),
                            float(entry.get('brakesTemperature', [0,0,0,0])[1]),
                            float(entry.get('brakesTemperature', [0,0,0,0])[2]),
                            float(entry.get('brakesTemperature', [0,0,0,0])[3]),
                            float(entry.get('tyreSurfaceTemperature', [0,0,0,0])[0]),
                            float(entry.get('tyreSurfaceTemperature', [0,0,0,0])[1]),
                            float(entry.get('tyreSurfaceTemperature', [0,0,0,0])[2]),
                            float(entry.get('tyreSurfaceTemperature', [0,0,0,0])[3]),
                            float(entry.get('tyreInnerTemperature', [0,0,0,0])[0]),
                            float(entry.get('tyreInnerTemperature', [0,0,0,0])[1]),
                            float(entry.get('tyreInnerTemperature', [0,0,0,0])[2]),
                            float(entry.get('tyreInnerTemperature', [0,0,0,0])[3]),
                            float(entry.get('tyresPressure', [0,0,0,0])[0]),
                            float(entry.get('tyresPressure', [0,0,0,0])[1]),
                            float(entry.get('tyresPressure', [0,0,0,0])[2]),
                            float(entry.get('tyresPressure', [0,0,0,0])[3]),
                            float(tyre_wear[0]), float(tyre_wear[1]),
                            float(tyre_wear[2]), float(tyre_wear[3]),
                            float(tyre_damage[0]), float(tyre_damage[1]),
                            float(tyre_damage[2]), float(tyre_damage[3]),
                            int(car_state.get('tyresAgeLaps', 0)),
                            int(car_state.get('tyreCompound', 0)),
                            int(car_state.get('tyreCompoundVisual', 0)),
                            float(car_state.get('fuelInTank', 0)),
                            float(car_state.get('fuelRemainingLaps', 0)),
                            float(car_state.get('ersStoreEnergy', 0)),
                            int(car_state.get('ersDeployMode', 0)),
                            int(car_state.get('position', 0)),
                            int(car_state.get('currentLapNum', 0)),
                            float(car_state.get('lapDistance', 0)),
                            float(car_state.get('totalDistance', 0)),
                            int(car_state.get('currentLapInvalid', 0)),
                            int(car_state.get('sector', 0)),
                            int(car_state.get('pitStatus', 0)),
                            int(car_state.get('vehicleFiaFlags', 0)),
                            float(car_state.get('floorDamage', 0)),
                            float(car_state.get('diffuserDamage', 0)),
                            float(car_state.get('sidepodDamage', 0)),
                            float(car_state.get('engineDamage', 0)),
                            float(car_state.get('gearBoxDamage', 0)),
                            float(car_state.get('frontWingDamage', 0)),
                            float(car_state.get('rearWingDamage', 0)),
                        ))

    if packet_id == 7:
        status_entries = pdata.get('carStatusData', [])
        for entry in status_entries:
            ci = entry.get('carIndex', 0)
            car_dict = get_car_state(ci)
            car_dict.update({
                'fuelInTank': entry.get('fuelInTank', 0),
                'fuelRemainingLaps': entry.get('fuelRemainingLaps', 0),
                'fuelCapacity': entry.get('fuelCapacity', 0),
                'ersStoreEnergy': entry.get('ersStoreEnergy', 0),
                'ersDeployMode': entry.get('ersDeployMode', 0),
                'tyreCompound': entry.get('actualTyreCompound', 0),
                'tyreCompoundVisual': entry.get('visualTyreCompound', 0),
                'tyresAgeLaps': entry.get('tyresAgeLaps', 0),
                'drsAllowed': entry.get('drsAllowed', 0),
                'vehicleFiaFlags': entry.get('vehicleFiaFlags', 0),
            })
            update_car_state(ci, car_dict)

        if status_entries:
            player_entry = status_entries[player_car_index] if player_car_index < len(status_entries) else status_entries[0]
            player_state.update({
                'fuelInTank': player_entry.get('fuelInTank', 0),
                'fuelRemainingLaps': player_entry.get('fuelRemainingLaps', 0),
                'ersStoreEnergy': player_entry.get('ersStoreEnergy', 0),
                'ersDeployMode': player_entry.get('ersDeployMode', 0),
                'tyreCompound': player_entry.get('actualTyreCompound', 0),
                'tyreCompoundVisual': player_entry.get('visualTyreCompound', 0),
                'tyresAgeLaps': player_entry.get('tyresAgeLaps', 0),
                'drsAllowed': player_entry.get('drsAllowed', 0),
                'vehicleFiaFlags': player_entry.get('vehicleFiaFlags', 0),
            })

    if packet_id == 10:
        damage_entries = pdata.get('carDamageData', [])
        for entry in damage_entries:
            ci = entry.get('carIndex', 0)
            car_dict = get_car_state(ci)
            fld = entry.get('frontLeftWingDamage', 0)
            frd = entry.get('frontRightWingDamage', 0)
            car_dict.update({
                'tyreWear': entry.get('tyresWear', [0]*4),
                'tyresDamage': entry.get('tyresDamage', [0]*4),
                'brakesDamage': entry.get('brakesDamage', [0]*4),
                'floorDamage': entry.get('floorDamage', 0),
                'diffuserDamage': entry.get('diffuserDamage', 0),
                'sidepodDamage': entry.get('sidepodDamage', 0),
                'engineDamage': entry.get('engineDamage', 0),
                'gearBoxDamage': entry.get('gearBoxDamage', 0),
                'frontWingDamage': max(fld, frd),
                'rearWingDamage': entry.get('rearWingDamage', 0),
                'drsFault': entry.get('drsFault', 0),
                'ersFault': entry.get('ersFault', 0),
                'engineBlown': entry.get('engineBlown', 0),
                'engineSeized': entry.get('engineSeized', 0),
            })
            update_car_state(ci, car_dict)

    # Lap Data (packet 2)
    if packet_id == 2:
        lap_entries = pdata.get('lapData', [])
        for entry in lap_entries:
            ci = entry.get('carIndex', 0)
            car_dict = get_car_state(ci)
            car_dict.update({
                'position': entry.get('carPosition', 0),
                'currentLapNum': entry.get('currentLapNum', 0),
                'currentLapTimeInMS': entry.get('currentLapTimeInMS', 0),
                'lastLapTimeInMS': entry.get('lastLapTimeInMS', 0),
                'sector': entry.get('sector', 0),
                'lapDistance': entry.get('lapDistance', 0),
                'totalDistance': entry.get('totalDistance', 0),
                'currentLapInvalid': entry.get('currentLapInvalid', 0),
                'pitStatus': entry.get('pitStatus', 0),
                'numPitStops': entry.get('numPitStops', 0),
                's1': entry.get('sector1TimeMSPart', 0),
                's2': entry.get('sector2TimeMSPart', 0),
                's3': entry.get('sector3TimeMSPart', 0),
            })
            update_car_state(ci, car_dict)

        # Salva giro completato
        for entry in lap_entries:
            ci = entry.get('carIndex', 0)
            if ci == player_car_index and entry.get('currentLapNum', 0) > 1:
                last_lap = entry.get('lastLapTimeInMS', 0)
                if last_lap > 0:
                    sid = session_manager.current_session_id
                    if sid:
                        lap_num = entry.get('currentLapNum', 1) - 1
                        existing = db.fetch_one(
                            'SELECT id FROM laps WHERE session_id = ? AND car_index = ? AND lap_number = ?',
                            (sid, ci, lap_num)
                        )
                        if not existing:
                            car_state = get_car_state(ci)
                            db.execute('''
                                INSERT INTO laps (session_id, car_index, lap_number, lap_time_ms,
                                    sector1_ms, sector2_ms, sector3_ms, valid,
                                    tyre_compound, fuel_at_end)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            ''', (
                                sid, ci, lap_num, last_lap,
                                entry.get('sector1TimeMSPart', 0) + entry.get('sector1TimeMinutesPart', 0) * 60000,
                                entry.get('sector2TimeMSPart', 0) + entry.get('sector2TimeMinutesPart', 0) * 60000,
                                entry.get('sector3TimeMSPart', 0) + entry.get('sector3TimeMinutesPart', 0) * 60000,
                                0 if entry.get('currentLapInvalid') else 1,
                                car_state.get('tyreCompound', 0),
                                car_state.get('fuelInTank', 0),
                            ))
                            db.commit()

                            race_assistant.record_lap({
                                'lap': lap_num,
                                'lapTimeMs': last_lap,
                                'tyreWearMax': max(car_state.get('tyreWear', [0])),
                                'fuelUsed': 0,
                            })

        # Opponenti per race assistant
        opponents = []
        if lap_entries:
            player_lap = lap_entries[player_car_index] if player_car_index < len(lap_entries) else lap_entries[0]
            player_pos = player_lap.get('carPosition', 0)
            player_dist = player_lap.get('totalDistance', 0)
            for entry in lap_entries:
                ci = entry.get('carIndex', 0)
                pos = entry.get('carPosition', 0)
                if ci != player_car_index and pos > 0:
                    opponents.append({
                        'carIndex': ci,
                        'position': pos,
                        'gapToPlayer': abs(entry.get('totalDistance', 0) - player_dist) / 100.0 if player_dist > 0 else 99,
                        'gapToLeader': 0,
                        'lastLapTime': entry.get('lastLapTimeInMS', 0),
                    })

        # Emetti classifica live
        standings = []
        for entry in lap_entries:
            ci = entry.get('carIndex', 0)
            pos = entry.get('carPosition', 0)
            if pos > 0:
                car = get_car_state(ci)
                standings.append({
                    'position': pos,
                    'carIndex': ci,
                    'driverName': car.get('driverName', f'P{ci}'),
                    'lastLapTime': entry.get('lastLapTimeInMS', 0),
                    'currentLapTime': entry.get('currentLapTimeInMS', 0),
                    'sector': entry.get('sector', 0),
                    'pitStatus': entry.get('pitStatus', 0),
                    'tyreCompound': car.get('tyreCompoundVisual', 0),
                    'gap': 0,
                })
        standings.sort(key=lambda x: x['position'])
        socketio.emit('standings', standings)

        with _car_state_lock:
            live_state['opponents'] = opponents
            live_state['raceState'] = {
                'position': player_lap.get('carPosition', 0) if player_car_index < len(lap_entries) else 0,
                'currentLap': player_lap.get('currentLapNum', 0) if player_car_index < len(lap_entries) else 0,
            }

    # Participants (packet 4)
    if packet_id == 4:
        participants = pdata.get('participants', [])
        for p in participants:
            update_car_state(p['carIndex'], {'driverName': p.get('name', '')})

    # Car Setups (packet 5)
    if packet_id == 5:
        setups = pdata.get('carSetups', [])
        sid = session_manager.current_session_id
        if sid:
            for s in setups:
                db.execute('''
                    INSERT INTO car_setups (session_id, car_index, frame_id, session_time,
                        front_wing, rear_wing, on_throttle_diff, off_throttle_diff,
                        front_camber, rear_camber, front_toe, rear_toe,
                        front_suspension, rear_suspension, front_anti_roll_bar, rear_anti_roll_bar,
                        front_suspension_height, rear_suspension_height, brake_pressure, brake_bias,
                        engine_braking, rear_left_tyre_pressure, rear_right_tyre_pressure,
                        front_left_tyre_pressure, front_right_tyre_pressure, ballast, fuel_load)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    sid, s.get('carIndex', 0), frame_id, session_time,
                    s.get('frontWing', 0), s.get('rearWing', 0),
                    s.get('onThrottle', 0), s.get('offThrottle', 0),
                    s.get('frontCamber', 0), s.get('rearCamber', 0),
                    s.get('frontToe', 0), s.get('rearToe', 0),
                    s.get('frontSuspension', 0), s.get('rearSuspension', 0),
                    s.get('frontAntiRollBar', 0), s.get('rearAntiRollBar', 0),
                    s.get('frontSuspensionHeight', 0), s.get('rearSuspensionHeight', 0),
                    s.get('brakePressure', 0), s.get('brakeBias', 0),
                    s.get('engineBraking', 0),
                    s.get('rearLeftTyrePressure', 0), s.get('rearRightTyrePressure', 0),
                    s.get('frontLeftTyrePressure', 0), s.get('frontRightTyrePressure', 0),
                    s.get('ballast', 0), s.get('fuelLoad', 0),
                ))
            db.commit()

    # Final Classification (packet 8)
    if packet_id == 8:
        classifications = pdata.get('classificationData', [])
        sid = session_manager.current_session_id
        if sid:
            for c in classifications:
                db.execute('''
                    INSERT INTO final_classification (session_id, car_index, position, num_laps,
                        grid_position, points, num_pit_stops, result_status,
                        best_lap_time_ms, total_race_time, penalties_time, num_penalties)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    sid, c.get('carIndex', 0), c.get('position', 0),
                    c.get('numLaps', 0), c.get('gridPosition', 0),
                    c.get('points', 0), c.get('numPitStops', 0),
                    c.get('resultStatus', 0), c.get('bestLapTimeInMS', 0),
                    c.get('totalRaceTime', 0), c.get('penaltiesTime', 0),
                    c.get('numPenalties', 0),
                ))
            db.commit()

    # Session History (packet 11)
    if packet_id == 11:
        sid = session_manager.current_session_id
        if sid:
            hist = pdata.get('lapHistoryData', [])
            ci = pdata.get('carIndex', 0)
            for h in hist:
                db.execute('''
                    INSERT OR IGNORE INTO session_history
                        (session_id, car_index, lap_number, lap_time_ms,
                         sector1_ms, sector2_ms, sector3_ms, valid)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    sid, ci, hist.index(h) + 1,
                    h.get('lapTimeInMS', 0), h.get('sector1TimeInMS', 0),
                    h.get('sector2TimeInMS', 0), h.get('sector3TimeInMS', 0),
                    h.get('lapValid', 0),
                ))
            db.commit()

    # Tyre Sets (packet 12)
    if packet_id == 12:
        sid = session_manager.current_session_id
        if sid:
            sets = pdata.get('tyreSets', [])
            ci = pdata.get('carIndex', 0)
            for ts in sets:
                db.execute('''
                    INSERT OR IGNORE INTO tyre_sets
                        (session_id, car_index, set_index, actual_compound, visual_compound,
                         wear, available, recommended_session, life_span, usable_life,
                         lap_delta_time, fitted)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    sid, ci, ts.get('setIndex', 0), ts.get('actualCompound', 0),
                    ts.get('visualCompound', 0), ts.get('wear', 0),
                    ts.get('available', 0), ts.get('recommendedSession', 0),
                    ts.get('lifeSpan', 0), ts.get('usableLife', 0),
                    ts.get('lapDeltaTime', 0), ts.get('fitted', 0),
                ))
            db.commit()

    # ── Emetti live frame ──
    player_car = get_car_state(player_car_index)
    best_lap_time = player_car.get('lastLapTimeInMS', 0)

    session_meta = session_manager.get_session_meta() or {}

    frame = {
        'sessionId': session_manager.current_session_id,
        'sessionType': session_meta.get('session_type'),
        'sessionTypeLabel': SESSION_TYPE_LABELS.get(session_meta.get('session_type', 0), ''),
        'trackId': session_meta.get('track_id'),
        'trackName': TRACK_IDS.get(session_meta.get('track_id', -1), ''),
        'weather': WEATHER_LABELS.get(session_meta.get('weather', 0), ''),
        'airTemp': session_meta.get('air_temp'),
        'trackTemp': session_meta.get('track_temp'),
        'currentLap': player_car.get('currentLapNum', 0),
        'totalLaps': session_meta.get('total_laps', 0),
        'position': player_car.get('position', 0),
        'speed': player_car.get('speed', 0),
        'gear': player_car.get('gear', 0),
        'rpm': player_car.get('rpm', 0),
        'throttle': player_car.get('throttle', 0),
        'brake': player_car.get('brake', 0),
        'steer': player_car.get('steer', 0),
        'drs': player_car.get('drs', 0),
        'drsAllowed': player_car.get('drsAllowed', 0),
        'fuelInTank': player_car.get('fuelInTank', 0),
        'fuelRemainingLaps': player_car.get('fuelRemainingLaps', 0),
        'ersStoreEnergy': player_car.get('ersStoreEnergy', 0),
        'ersDeployMode': player_car.get('ersDeployMode', 0),
        'tyreCompound': player_car.get('tyreCompound', 0),
        'tyreCompoundVisual': player_car.get('tyreCompoundVisual', 0),
        'tyresAgeLaps': player_car.get('tyresAgeLaps', 0),
        'tyreWear': player_car.get('tyreWear', [0, 0, 0, 0]),
        'tyreSurfaceTemp': player_car.get('tyreSurfaceTemperature', [0, 0, 0, 0]),
        'tyreInnerTemp': player_car.get('tyreInnerTemperature', [0, 0, 0, 0]),
        'tyresPressure': player_car.get('tyresPressure', [0, 0, 0, 0]),
        'brakesTemperature': player_car.get('brakesTemperature', [0, 0, 0, 0]),
        'currentLapTime': player_car.get('currentLapTimeInMS', 0),
        'lastLapTime': player_car.get('lastLapTimeInMS', 0),
        'bestLapTime': best_lap_time,
        'sector': player_car.get('sector', 0),
        's1': player_car.get('s1', 0),
        's2': player_car.get('s2', 0),
        's3': player_car.get('s3', 0),
        'lapDistance': player_car.get('lapDistance', 0),
        'floorDamage': player_car.get('floorDamage', 0),
        'diffuserDamage': player_car.get('diffuserDamage', 0),
        'sidepodDamage': player_car.get('sidepodDamage', 0),
        'engineDamage': player_car.get('engineDamage', 0),
        'gearBoxDamage': player_car.get('gearBoxDamage', 0),
        'frontWingDamage': player_car.get('frontWingDamage', 0),
        'rearWingDamage': player_car.get('rearWingDamage', 0),
        'drsFault': player_car.get('drsFault', 0),
        'ersFault': player_car.get('ersFault', 0),
        'tyresDamage': player_car.get('tyresDamage', [0, 0, 0, 0]),
        'brakesDamage': player_car.get('brakesDamage', [0, 0, 0, 0]),
        'engineBlown': player_car.get('engineBlown', 0),
        'engineSeized': player_car.get('engineSeized', 0),
    }

    with _car_state_lock:
        live_state['lastFrame'] = frame
        live_state['history'].append(frame)
        if len(live_state['history']) > 3000:
            live_state['history'] = live_state['history'][-3000:]

    socketio.emit('telemetry', frame)

    # Race assistant
    race_data = {
        'sessionType': session_meta.get('session_type', 0),
        'totalLaps': session_meta.get('total_laps', 0),
        'currentLap': player_car.get('currentLapNum', 0),
        'position': player_car.get('position', 0),
        'airTemp': session_meta.get('air_temp', 0),
        'trackTemp': session_meta.get('track_temp', 0),
        'weather': session_meta.get('weather', 0),
        'safetyCarStatus': session_meta.get('safety_car_status', 0),
        'pitStopWindowIdealLap': session_meta.get('pit_stop_window_ideal_lap', 0),
        'pitStopWindowLatestLap': session_meta.get('pit_stop_window_latest_lap', 0),
    }

    race_assistant.feed(player_car, race_data, live_state['opponents'])


# ── Committer periodico telemetria ────────────────────────────────────────────

def telemetry_committer():
    while True:
        threading.Event().wait(0.2)
        batch = []
        try:
            with _telemetry_buffer_lock:
                if _telemetry_buffer:
                    batch = list(_telemetry_buffer)
                    _telemetry_buffer.clear()
            if batch:
                db.insert_telemetry_batch(batch)
        except Exception as e:
            log.error('Errore commit telemetria: %s', e)

threading.Thread(target=telemetry_committer, daemon=True, name='db-writer').start()

# ── Session callbacks ─────────────────────────────────────────────────────────

def _on_session_started(data: dict):
    log.info('Sessione iniziata: %s', data)
    socketio.emit('session_started', data)

def _on_session_ended(data: dict):
    log.info('Sessione terminata: %s', data)
    socketio.emit('session_ended', data)

def _on_advice(data: dict):
    with _car_state_lock:
        live_state['advice'].append(data)
        if len(live_state['advice']) > 100:
            live_state['advice'] = live_state['advice'][-100:]
    socketio.emit('advice', data)

session_manager.set_callbacks(
    on_started=_on_session_started,
    on_ended=_on_session_ended,
)
race_assistant.set_on_advice(_on_advice)

# ── SocketIO events ───────────────────────────────────────────────────────────

@socketio.on('connect')
def on_connect():
    log.info('Client connesso')
    emit('config', {
        'localIp': LOCAL_IP,
        'port': config.get('udp_port', 20777),
        'theme': config.get('theme', 'dark'),
        'connected': session_manager.current_session_id is not None,
        'sessionId': session_manager.current_session_id,
    })
    emit('state', live_state)

@socketio.on('get_sessions')
def handle_get_sessions():
    sessions = db.fetch_all(
        'SELECT * FROM sessions ORDER BY start_time DESC LIMIT 50'
    )
    emit('sessions', sessions)

@socketio.on('get_laps')
def handle_get_laps(data: dict):
    session_id = data.get('sessionId')
    if not session_id:
        return
    laps = db.fetch_all(
        'SELECT * FROM laps WHERE session_id = ? ORDER BY car_index, lap_number',
        (session_id,)
    )
    emit('laps', laps)

@socketio.on('get_telemetry')
def handle_get_telemetry(data: dict):
    session_id = data.get('sessionId')
    car_index = data.get('carIndex', 0)
    lap_numbers = data.get('lapNumbers')
    if not session_id:
        return
    if lap_numbers:
        placeholders = ','.join('?' * len(lap_numbers))
        rows = db.fetch_all(
            f'SELECT * FROM telemetry WHERE session_id = ? AND car_index = ? AND lap_number IN ({placeholders}) ORDER BY frame_id',
            [session_id, car_index] + lap_numbers
        )
    else:
        rows = db.fetch_all(
            'SELECT * FROM telemetry WHERE session_id = ? AND car_index = ? ORDER BY frame_id',
            (session_id, car_index)
        )
    emit('telemetry_data', rows)

@socketio.on('export')
def handle_export(data: dict):
    try:
        fmt = data.get('format', 'json')
        result = export_data(
            session_id=data.get('sessionId'),
            lap_numbers=data.get('lapNumbers', []),
            car_index=data.get('carIndex', 0),
            fmt=fmt,
            include_params=data.get('includeParams'),
            ai_summary=data.get('aiSummary', True),
        )
        emit('export_result', {'success': True, 'data': result, 'format': fmt})
    except Exception as e:
        log.error('Errore export: %s', e)
        emit('export_result', {'success': False, 'error': str(e)})

@socketio.on('export_download')
def handle_export_download(data: dict):
    try:
        fmt = data.get('format', 'json')
        result = export_data(
            session_id=data.get('sessionId'),
            lap_numbers=data.get('lapNumbers', []),
            car_index=data.get('carIndex', 0),
            fmt=fmt,
            include_params=data.get('includeParams'),
            ai_summary=data.get('aiSummary', True),
        )
        ext = 'csv' if fmt == 'csv' else 'json'
        filename = f'telemetria_{data.get("sessionId", "unknown")}_{uuid.uuid4().hex[:8]}.{ext}'
        # Save to a known location so the frontend can download
        export_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_exports')
        os.makedirs(export_dir, exist_ok=True)
        filepath = os.path.join(export_dir, filename)
        with open(filepath, 'w') as f:
            f.write(result)
        download_url = f'/download/{filename}'
        emit('export_download_ready', {'url': download_url, 'filename': filename})
    except Exception as e:
        log.error('Errore export download: %s', e)
        emit('export_download_ready', {'error': str(e)})

@socketio.on('delete_session')
def handle_delete_session(data: dict):
    session_id = data.get('sessionId')
    if not session_id:
        return
    for table in ('telemetry', 'laps', 'events', 'car_setups', 'session_history',
                  'tyre_sets', 'final_classification'):
        db.execute(f'DELETE FROM {table} WHERE session_id = ?', (session_id,))
    db.execute('DELETE FROM sessions WHERE id = ?', (session_id,))
    db.commit()
    log.info('Sessione %s eliminata', session_id)
    emit('session_deleted', {'sessionId': session_id})
    handle_get_sessions()

@socketio.on('update_config')
def handle_update_config(data: dict):
    global config
    old_port = config.get('udp_port')
    config.update(data)
    save_config(config)
    emit('config', {
        'localIp': LOCAL_IP,
        'port': config.get('udp_port', 20777),
        'theme': config.get('theme', 'dark'),
    })

# ── Route HTTP ────────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return flask.render_template('index.html')

@app.route('/download/<filename>')
def download_file(filename: str):
    export_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_exports')
    filepath = os.path.join(export_dir, filename)
    if not os.path.exists(filepath):
        flask.abort(404)
    return flask.send_file(filepath, as_attachment=True, download_name=filename)

# ── Avvio ─────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    import time

    log.info('=' * 50)
    log.info('TELEMETRIA F1 2025 — Avvio...')
    log.info('IP locale: %s', LOCAL_IP)
    log.info('Porta UDP: %d', config.get('udp_port', 20777))
    log.info('=' * 50)

    # Inizializza database
    db.init_db()

    # Inizializza session manager
    session_manager.init(timeout_seconds=config.get('session_timeout_seconds', 8))
    session_manager.start_watchdog()

    # Inizializza race assistant
    race_assistant.init()

    # Avvia listener UDP
    listener = UDPListener(port=config.get('udp_port', 20777))
    listener.set_on_packet(handle_packet)
    listener.start()

    # Avvia browser
    def _open_browser():
        time.sleep(1.5)
        webbrowser.open('http://localhost:5005')

    threading.Thread(target=_open_browser, daemon=True).start()

    try:
        port = 5005
        log.info('Server web su http://localhost:%d', port)
        socketio.run(app, host='0.0.0.0', port=port, debug=False, allow_unsafe_werkzeug=True)
    except KeyboardInterrupt:
        pass
    finally:
        session_manager.end_session('app_closed')
        session_manager.stop_watchdog()
        listener.stop()
        db.close()
        log.info('App fermata')
