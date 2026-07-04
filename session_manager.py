import logging
import threading
import json
from datetime import datetime, timezone
from typing import Any, Optional

from database.manager import db
from packet_parser.types import SESSION_TYPE_LABELS

log = logging.getLogger('telemetria.session')


class SessionManager:
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
            return cls._instance

    def init(self, timeout_seconds: int = 8):
        if self._initialized:
            return
        self._current_session_id: Optional[int] = None
        self._current_session_uid: Optional[str] = None
        self._last_heartbeat: float = 0.0
        self._timeout_seconds = timeout_seconds
        self._watchdog_timer: Optional[threading.Timer] = None
        self._on_session_started: Optional[callable] = None
        self._on_session_ended: Optional[callable] = None
        self._on_session_update: Optional[callable] = None
        self._initialized = True
        log.info('SessionManager inizializzato (timeout=%ds)', timeout_seconds)

    def set_callbacks(self, on_started=None, on_ended=None, on_update=None):
        self._on_session_started = on_started
        self._on_session_ended = on_ended
        self._on_session_update = on_update

    @property
    def current_session_id(self) -> Optional[int]:
        return self._current_session_id

    def handle_session_packet(self, session_data: dict, frame_id: int,
                               session_time: float, session_uid: str):
        self._last_heartbeat = datetime.now(timezone.utc).timestamp()

        if session_uid == self._current_session_uid:
            self._update_session_meta(session_data)
            return

        now = datetime.now(timezone.utc).isoformat()

        existing = db.fetch_one(
            'SELECT id, status FROM sessions WHERE session_uid = ?',
            (session_uid,)
        )

        if existing:
            if existing['status'] == 'live':
                self._current_session_id = existing['id']
                self._current_session_uid = session_uid
                self._emit_session_update()
                return
            if existing['status'] == 'interrupted':
                db.execute(
                    'UPDATE sessions SET status = ? WHERE id = ?',
                    ('live', existing['id'])
                )
                db.commit()
                self._current_session_id = existing['id']
                self._current_session_uid = session_uid
                self._emit_session_update()
                return

        session_type = session_data.get('sessionType', 0)
        session_label = SESSION_TYPE_LABELS.get(session_type, 'Unknown')

        db.execute('''
            INSERT INTO sessions (
                session_uid, session_type, session_type_label, track_id, track_length,
                weather, air_temp, track_temp, total_laps, session_duration,
                formula, safety_car_status, network_game,
                season_link_identifier, weekend_link_identifier, session_link_identifier,
                status, start_time
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', ?)
        ''', (
            session_uid, session_type, session_label,
            session_data.get('trackId', -1), session_data.get('trackLength', 0),
            session_data.get('weather', 0), session_data.get('airTemperature', 0),
            session_data.get('trackTemperature', 0), session_data.get('totalLaps', 0),
            session_data.get('sessionDuration', 0), session_data.get('formula', 0),
            session_data.get('safetyCarStatus', 0), session_data.get('networkGame', 0),
            session_data.get('seasonLinkIdentifier', 0),
            session_data.get('weekendLinkIdentifier', 0),
            session_data.get('sessionLinkIdentifier', 0),
            now,
        ))
        db.commit()

        self._current_session_id = db.fetch_one(
            'SELECT id FROM sessions WHERE session_uid = ?', (session_uid,)
        )['id']
        self._current_session_uid = session_uid

        if self._on_session_started:
            self._on_session_started({
                'sessionId': self._current_session_id,
                'sessionUID': session_uid,
                'sessionType': session_type,
                'sessionTypeLabel': session_label,
                'trackId': session_data.get('trackId'),
            })

        self._emit_session_update()

    def _update_session_meta(self, session_data: dict):
        if not self._current_session_id:
            return
        db.execute('''
            UPDATE sessions SET
                weather = ?, air_temp = ?, track_temp = ?,
                total_laps = ?, session_duration = ?, safety_car_status = ?
            WHERE id = ?
        ''', (
            session_data.get('weather', 0), session_data.get('airTemperature', 0),
            session_data.get('trackTemperature', 0), session_data.get('totalLaps', 0),
            session_data.get('sessionDuration', 0), session_data.get('safetyCarStatus', 0),
            self._current_session_id,
        ))
        db.commit()
        self._emit_session_update()

    def check_timeout(self):
        if not self._current_session_id or not self._current_session_uid:
            return
        elapsed = datetime.now(timezone.utc).timestamp() - self._last_heartbeat
        if elapsed > self._timeout_seconds:
            log.info('Timeout sessione %s (%.1fs) — marcata come interrotta',
                     self._current_session_id, elapsed)
            db.execute(
                'UPDATE sessions SET status = ?, end_time = ? WHERE id = ?',
                ('interrupted', datetime.now(timezone.utc).isoformat(),
                 self._current_session_id)
            )
            db.commit()
            if self._on_session_ended:
                self._on_session_ended({
                    'sessionId': self._current_session_id,
                    'reason': 'interrupted',
                })
            self._current_session_id = None
            self._current_session_uid = None

    def end_session(self, reason: str = 'finished'):
        if not self._current_session_id:
            return
        db.execute(
            'UPDATE sessions SET status = ?, end_time = ? WHERE id = ?',
            (reason, datetime.now(timezone.utc).isoformat(), self._current_session_id)
        )
        db.commit()
        if self._on_session_ended:
            self._on_session_ended({
                'sessionId': self._current_session_id,
                'reason': reason,
            })
        self._current_session_id = None
        self._current_session_uid = None

    def get_session_meta(self) -> Optional[dict]:
        if not self._current_session_id:
            return None
        return db.fetch_one('SELECT * FROM sessions WHERE id = ?',
                           (self._current_session_id,))

    def _emit_session_update(self):
        if self._on_session_update:
            meta = self.get_session_meta()
            if meta:
                self._on_session_update(meta)

    def start_watchdog(self):
        def _watch():
            if not self._initialized:
                return
            self.check_timeout()
            if self._current_session_id:
                self._watchdog_timer = threading.Timer(
                    min(self._timeout_seconds, 5), _watch
                )
                self._watchdog_timer.daemon = True
                self._watchdog_timer.start()

        self._watchdog_timer = threading.Timer(
            min(self._timeout_seconds, 5), _watch
        )
        self._watchdog_timer.daemon = True
        self._watchdog_timer.start()

    def stop_watchdog(self):
        if self._watchdog_timer:
            self._watchdog_timer.cancel()
            self._watchdog_timer = None


session_manager = SessionManager()
