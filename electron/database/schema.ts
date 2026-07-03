export const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS weekends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  weekend_uid INTEGER UNIQUE NOT NULL,
  track_id INTEGER NOT NULL,
  game_mode INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  weekend_id INTEGER REFERENCES weekends(id),
  session_uid TEXT UNIQUE NOT NULL,
  session_type INTEGER NOT NULL,
  session_type_label TEXT,
  track_id INTEGER,
  track_length INTEGER,
  weather INTEGER,
  air_temp REAL,
  track_temp REAL,
  total_laps INTEGER,
  session_duration INTEGER,
  formula INTEGER,
  safety_car_status INTEGER,
  network_game INTEGER,
  season_link_identifier INTEGER,
  weekend_link_identifier INTEGER,
  session_link_identifier INTEGER,
  status TEXT NOT NULL DEFAULT 'live',
  start_time TEXT NOT NULL DEFAULT (datetime('now')),
  end_time TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS telemetry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  frame_id INTEGER NOT NULL,
  overall_frame_id INTEGER NOT NULL,
  session_time REAL NOT NULL,
  car_index INTEGER NOT NULL,
  speed REAL,
  throttle REAL,
  brake REAL,
  steer REAL,
  gear INTEGER,
  rpm INTEGER,
  drs INTEGER,
  drs_allowed INTEGER,
  world_pos_x REAL,
  world_pos_y REAL,
  world_pos_z REAL,
  g_force_lateral REAL,
  g_force_longitudinal REAL,
  brake_temp_rl REAL, brake_temp_rr REAL, brake_temp_fl REAL, brake_temp_fr REAL,
  tyre_surface_temp_rl REAL, tyre_surface_temp_rr REAL, tyre_surface_temp_fl REAL, tyre_surface_temp_fr REAL,
  tyre_inner_temp_rl REAL, tyre_inner_temp_rr REAL, tyre_inner_temp_fl REAL, tyre_inner_temp_fr REAL,
  tyre_pressure_rl REAL, tyre_pressure_rr REAL, tyre_pressure_fl REAL, tyre_pressure_fr REAL,
  tyre_wear_rl REAL, tyre_wear_rr REAL, tyre_wear_fl REAL, tyre_wear_fr REAL,
  tyre_damage_rl REAL, tyre_damage_rr REAL, tyre_damage_fl REAL, tyre_damage_fr REAL,
  tyres_age_laps INTEGER,
  tyre_compound INTEGER,
  tyre_compound_visual INTEGER,
  fuel_in_tank REAL,
  fuel_remaining_laps REAL,
  ers_store_energy REAL,
  ers_deploy_mode INTEGER,
  position INTEGER,
  lap_number INTEGER,
  lap_distance REAL,
  total_distance REAL,
  current_lap_invalid INTEGER,
  sector INTEGER,
  pit_status INTEGER,
  vehicle_fia_flags INTEGER,
  floor_damage REAL,
  diffuser_damage REAL,
  sidepod_damage REAL,
  engine_damage REAL,
  gear_box_damage REAL,
  front_wing_damage REAL,
  rear_wing_damage REAL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_telemetry_session_frame_car ON telemetry(session_id, frame_id, car_index);
CREATE INDEX IF NOT EXISTS idx_telemetry_session_car ON telemetry(session_id, car_index, lap_number);

CREATE TABLE IF NOT EXISTS laps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  car_index INTEGER NOT NULL,
  lap_number INTEGER NOT NULL,
  lap_time_ms INTEGER,
  sector1_ms INTEGER,
  sector2_ms INTEGER,
  sector3_ms INTEGER,
  valid INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_laps_session_car ON laps(session_id, car_index, lap_number);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  event_type TEXT NOT NULL,
  event_code TEXT,
  frame_id INTEGER,
  session_time REAL,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);

CREATE TABLE IF NOT EXISTS car_setups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  car_index INTEGER NOT NULL,
  frame_id INTEGER,
  session_time REAL,
  front_wing INTEGER,
  rear_wing INTEGER,
  on_throttle_diff INTEGER,
  off_throttle_diff INTEGER,
  front_camber REAL,
  rear_camber REAL,
  front_toe REAL,
  rear_toe REAL,
  front_suspension INTEGER,
  rear_suspension INTEGER,
  front_anti_roll_bar INTEGER,
  rear_anti_roll_bar INTEGER,
  front_suspension_height INTEGER,
  rear_suspension_height INTEGER,
  brake_pressure INTEGER,
  brake_bias INTEGER,
  engine_braking INTEGER,
  rear_left_tyre_pressure REAL,
  rear_right_tyre_pressure REAL,
  front_left_tyre_pressure REAL,
  front_right_tyre_pressure REAL,
  ballast INTEGER,
  fuel_load REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_setups_session_car ON car_setups(session_id, car_index);

CREATE TABLE IF NOT EXISTS session_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  car_index INTEGER NOT NULL,
  lap_number INTEGER NOT NULL,
  lap_time_ms INTEGER,
  sector1_ms INTEGER,
  sector2_ms INTEGER,
  sector3_ms INTEGER,
  valid INTEGER DEFAULT 0,
  tyre_actual_compound INTEGER,
  tyre_visual_compound INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sesh_history_session ON session_history(session_id, car_index);

CREATE TABLE IF NOT EXISTS tyre_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  car_index INTEGER NOT NULL,
  set_index INTEGER NOT NULL,
  actual_compound INTEGER,
  visual_compound INTEGER,
  wear REAL,
  available INTEGER,
  recommended_session INTEGER,
  life_span INTEGER,
  usable_life INTEGER,
  lap_delta_time INTEGER,
  fitted INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tyre_sets_session_car ON tyre_sets(session_id, car_index);

CREATE TABLE IF NOT EXISTS lap_positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  lap_number INTEGER NOT NULL,
  lap_start_index INTEGER NOT NULL,
  car_index INTEGER NOT NULL,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_lap_positions_session ON lap_positions(session_id, lap_number);

CREATE TABLE IF NOT EXISTS final_classification (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  car_index INTEGER NOT NULL,
  position INTEGER,
  num_laps INTEGER,
  grid_position INTEGER,
  points INTEGER,
  num_pit_stops INTEGER,
  result_status INTEGER,
  best_lap_time_ms INTEGER,
  total_race_time REAL,
  penalties_time REAL,
  num_penalties INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`

export const MIGRATIONS = [
  {
    version: 1,
    sql: CREATE_TABLES,
  },
]
