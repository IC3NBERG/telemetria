import csv
import json
import io
import logging
from datetime import datetime
from typing import Any, Optional

from database.manager import db
from packet_parser.types import SESSION_TYPE_LABELS, TRACK_IDS, WEATHER_LABELS, get_tyre_name

log = logging.getLogger('telemetria.exporter')

COLUMN_GROUPS = {
    'base': ['speed', 'rpm', 'gear', 'throttle', 'brake', 'drs', 'drs_allowed', 'steer'],
    'vehicle': ['fuel_in_tank', 'fuel_remaining_laps', 'ers_store_energy', 'ers_deploy_mode',
                'tyre_compound', 'tyre_compound_visual', 'tyres_age_laps',
                'tyre_wear_fl', 'tyre_wear_fr', 'tyre_wear_rl', 'tyre_wear_rr',
                'tyre_surface_temp_fl', 'tyre_surface_temp_fr', 'tyre_surface_temp_rl', 'tyre_surface_temp_rr',
                'tyre_inner_temp_fl', 'tyre_inner_temp_fr', 'tyre_inner_temp_rl', 'tyre_inner_temp_rr',
                'brakes_temp_fl', 'brakes_temp_fr', 'brakes_temp_rl', 'brakes_temp_rr',
                'tyres_pressure_fl', 'tyres_pressure_fr', 'tyres_pressure_rl', 'tyres_pressure_rr'],
    'damage': ['floor_damage', 'diffuser_damage', 'sidepod_damage', 'engine_damage',
               'gear_box_damage', 'front_wing_damage', 'rear_wing_damage',
               'drs_fault', 'ers_fault', 'engine_blown', 'engine_seized',
               'tyres_damage_fl', 'tyres_damage_fr', 'tyres_damage_rl', 'tyres_damage_rr',
               'brakes_damage_fl', 'brakes_damage_fr', 'brakes_damage_rl', 'brakes_damage_rr'],
    'lap': ['current_lap_num', 'current_lap_time_ms', 'last_lap_time_ms', 'best_lap_time_ms',
            'sector', 's1_ms', 's2_ms', 's3_ms', 'lap_distance', 'position', 'session_time'],
}

def export_data(session_id: int, lap_numbers: list[int], car_index: int = 0,
                fmt: str = 'json', include_params: Optional[list[str]] = None,
                ai_summary: bool = True) -> str:
    session = db.fetch_one('SELECT * FROM sessions WHERE id = ?', (session_id,))
    if not session:
        raise ValueError(f'Sessione {session_id} non trovata')

    if not lap_numbers:
        laps_data = db.fetch_all(
            'SELECT DISTINCT lap_number FROM telemetry WHERE session_id = ? AND car_index = ? ORDER BY lap_number',
            (session_id, car_index)
        )
        lap_numbers = [l['lap_number'] for l in laps_data]

    placeholders = ','.join('?' * len(lap_numbers))
    telemetry = db.fetch_all(
        f'SELECT * FROM telemetry WHERE session_id = ? AND car_index = ? AND lap_number IN ({placeholders}) ORDER BY lap_number, frame_id',
        [session_id, car_index] + lap_numbers
    )

    laps = db.fetch_all(
        f'SELECT * FROM laps WHERE session_id = ? AND car_index = ? AND lap_number IN ({placeholders}) ORDER BY lap_number',
        [session_id, car_index] + lap_numbers
    )

    # Filter columns based on include_params
    if include_params:
        kept = set()
        for group in include_params:
            kept.update(COLUMN_GROUPS.get(group, []))
        if telemetry:
            always = ['frame_id', 'session_id', 'car_index', 'lap_number', 'session_time']
            filtered_columns = {c for c in telemetry[0].keys() if c in always or c in kept}
            telemetry = [_filter_row(r, filtered_columns) for r in telemetry]

    # Build per-lap summary for AI
    lap_meta = _build_lap_meta(telemetry, laps, session)

    if ai_summary:
        summary = _build_summary(session, laps, telemetry, lap_meta)
    else:
        summary = ''

    if fmt == 'csv':
        return _to_csv(session, summary, telemetry, laps)
    else:
        return _to_json(session, summary, telemetry, laps, lap_meta)


def _filter_row(row: dict, columns: set) -> dict:
    return {k: v for k, v in row.items() if k in columns}


def _build_lap_meta(telemetry: list[dict], laps: list[dict], session: dict) -> list[dict]:
    """Calculate per-lap statistics for the AI summary."""
    meta = []
    for l in laps:
        ln = l.get('lap_number')
        lap_frames = [t for t in telemetry if t.get('lap_number') == ln]
        if not lap_frames:
            continue
        avg_speed = sum(t.get('speed', 0) or 0 for t in lap_frames) / len(lap_frames) if lap_frames else 0
        max_speed = max((t.get('speed', 0) or 0) for t in lap_frames) if lap_frames else 0
        avg_throttle = sum(t.get('throttle', 0) or 0 for t in lap_frames) / len(lap_frames) if lap_frames else 0
        meta.append({
            'lap_number': ln,
            'avg_speed_kmh': round(avg_speed, 1),
            'max_speed_kmh': max_speed,
            'avg_throttle_pct': round(avg_throttle, 1),
            'frames': len(lap_frames),
        })
    return meta


def _build_summary(session: dict, laps: list[dict], telemetry: list[dict], lap_meta: list[dict]) -> str:
    session_label = SESSION_TYPE_LABELS.get(session['session_type'], 'Sconosciuto')
    track = TRACK_IDS.get(session['track_id'], f'Tracciato {session["track_id"]}')
    weather = WEATHER_LABELS.get(session['weather'], 'Sconosciuto')

    best_lap = None
    for l in laps:
        if l.get('valid') and l.get('lap_time_ms'):
            if best_lap is None or l['lap_time_ms'] < best_lap:
                best_lap = l['lap_time_ms']

    best_str = ''
    if best_lap:
        mins = best_lap // 60000
        secs = (best_lap % 60000) / 1000
        best_str = f'{mins}:{secs:06.3f}'

    compounds = set()
    for l in laps:
        if l.get('tyre_compound') is not None:
            compounds.add(get_tyre_name(l['tyre_compound']))

    summary = (
        f'Sessione: {session_label} a {track}\n'
        f'Meteo: {weather} | Aria: {session["air_temp"]}°C | Pista: {session["track_temp"]}°C\n'
    )
    if best_str:
        summary += f'Miglior tempo: {best_str}\n'
    summary += f'Giri analizzati: {len(laps)}\n'
    if compounds:
        summary += f'Gomme utilizzate: {", ".join(sorted(compounds))}\n'

    # AI-style analysis notes
    if len(lap_meta) >= 2:
        avg_speeds = [lm.get('avg_speed_kmh', 0) for lm in lap_meta if lm.get('avg_speed_kmh')]
        if avg_speeds:
            summary += f'Velocità media: {round(sum(avg_speeds)/len(avg_speeds), 1)} km/h\n'

    if telemetry and len(telemetry) >= 2:
        fuel_vals = [t.get('fuel_in_tank', 0) or 0 for t in telemetry if t.get('fuel_in_tank') is not None]
        if fuel_vals and len(fuel_vals) >= 2:
            fuel_consumed = fuel_vals[0] - fuel_vals[-1]
            total_frames = len(telemetry)
            if total_frames > 0 and fuel_consumed > 0:
                laps_count = max(len([t for t in telemetry if t.get('lap_number') == telemetry[0].get('lap_number')]), 1)
                # Estimate fuel per lap from telemetry data
                total_laps_in_data = len(set(t.get('lap_number') for t in telemetry))
                if total_laps_in_data > 1:
                    fuel_per_lap = fuel_consumed / (total_laps_in_data - 1) if total_laps_in_data > 1 else 0
                    summary += f'Consumo medio carburante: {fuel_per_lap:.2f} kg/giro\n'

        wear_cols = ['tyre_wear_fl', 'tyre_wear_fr', 'tyre_wear_rl', 'tyre_wear_rr']
        wear_labels = ['anteriore sinistra', 'anteriore destra', 'posteriore sinistra', 'posteriore destra']
        for wc, wl in zip(wear_cols, wear_labels):
            wear_vals = [t.get(wc, 0) or 0 for t in telemetry if t.get(wc) is not None]
            if len(wear_vals) >= 4:
                first_wear, last_wear = wear_vals[0], wear_vals[-1]
                if last_wear > first_wear and total_frames > 0:
                    laps_in_frames = telemetry[-1].get('lap_number', 0) - telemetry[0].get('lap_number', 0) + 1
                    if laps_in_frames > 1:
                        wear_per_lap = (last_wear - first_wear) / (laps_in_frames - 1)
                        summary += f'Degrado medio gomma {wl}: {wear_per_lap:.1f}%/giro\n'

    return summary.strip()


def _to_csv(session: dict, summary: str, telemetry: list[dict], _laps: list[dict]) -> str:
    output = io.StringIO()
    if summary:
        for line in summary.split('\n'):
            output.write(f'# {line}\n')
    if not telemetry:
        return output.getvalue()

    fieldnames = list(telemetry[0].keys())
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(telemetry)
    return output.getvalue()


def _to_json(session: dict, summary: str, telemetry: list[dict], laps: list[dict], lap_meta: list[dict]) -> str:
    lap_map = {}
    for l in laps:
        lap_map[l['lap_number']] = {
            'lap_time_ms': l.get('lap_time_ms'),
            'sector1_ms': l.get('sector1_ms'),
            'sector2_ms': l.get('sector2_ms'),
            'sector3_ms': l.get('sector3_ms'),
            'valid': bool(l.get('valid')),
            'tyre_compound': l.get('tyre_compound'),
        }

    lap_data = {}
    for t in telemetry:
        ln = t.get('lap_number')
        if ln not in lap_data:
            lap_data[ln] = {'summary': lap_map.get(ln, {}), 'frames': []}
        lap_data[ln]['frames'].append(t)

    session_type_label = SESSION_TYPE_LABELS.get(session['session_type'], 'Sconosciuto')
    track = TRACK_IDS.get(session['track_id'], f'Tracciato {session["track_id"]}')

    result = {
        'metadata': {
            'session_type': session_type_label,
            'track': track,
            'weather': WEATHER_LABELS.get(session['weather'], 'Sconosciuto'),
            'air_temp': session['air_temp'],
            'track_temp': session['track_temp'],
            'total_laps': session['total_laps'],
            'exported_at': datetime.utcnow().isoformat(),
        },
        'laps': {str(k): v for k, v in sorted(lap_data.items())},
    }
    if summary:
        result['summary'] = summary

    return json.dumps(result, indent=2, default=str)
