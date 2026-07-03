import { parentPort } from 'worker_threads'
import Database from 'better-sqlite3'
import { CREATE_TABLES } from './schema'

let db: Database.Database | null = null
let insertTelemetry: Database.Statement | null = null
let insertLap: Database.Statement | null = null
let insertEvent: Database.Statement | null = null
let batchBuffer: unknown[][] = []
let lapBatchBuffer: unknown[][] = []
const BATCH_INTERVAL_MS = 200
let batchTimer: ReturnType<typeof setInterval> | null = null
let sessionId: number | null = null

function initDb(path: string) {
  db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('busy_timeout = 5000')

  db.exec(CREATE_TABLES)

  insertTelemetry = db.prepare(`
    INSERT INTO telemetry (
      session_id, frame_id, overall_frame_id, session_time, car_index,
      speed, throttle, brake, steer, gear, rpm, drs, drs_allowed,
      world_pos_x, world_pos_y, world_pos_z,
      g_force_lateral, g_force_longitudinal,
      brake_temp_rl, brake_temp_rr, brake_temp_fl, brake_temp_fr,
      tyre_surface_temp_rl, tyre_surface_temp_rr, tyre_surface_temp_fl, tyre_surface_temp_fr,
      tyre_inner_temp_rl, tyre_inner_temp_rr, tyre_inner_temp_fl, tyre_inner_temp_fr,
      tyre_pressure_rl, tyre_pressure_rr, tyre_pressure_fl, tyre_pressure_fr,
      tyre_wear_rl, tyre_wear_rr, tyre_wear_fl, tyre_wear_fr,
      tyre_damage_rl, tyre_damage_rr, tyre_damage_fl, tyre_damage_fr,
      tyres_age_laps, tyre_compound, tyre_compound_visual,
      fuel_in_tank, fuel_remaining_laps, ers_store_energy, ers_deploy_mode,
      position, lap_number, lap_distance, total_distance,
      current_lap_invalid, sector, pit_status, vehicle_fia_flags,
      floor_damage, diffuser_damage, sidepod_damage, engine_damage, gear_box_damage,
      front_wing_damage, rear_wing_damage
    ) VALUES (
      @session_id, @frame_id, @overall_frame_id, @session_time, @car_index,
      @speed, @throttle, @brake, @steer, @gear, @rpm, @drs, @drs_allowed,
      @world_pos_x, @world_pos_y, @world_pos_z,
      @g_force_lateral, @g_force_longitudinal,
      @brake_temp_rl, @brake_temp_rr, @brake_temp_fl, @brake_temp_fr,
      @tyre_surface_temp_rl, @tyre_surface_temp_rr, @tyre_surface_temp_fl, @tyre_surface_temp_fr,
      @tyre_inner_temp_rl, @tyre_inner_temp_rr, @tyre_inner_temp_fl, @tyre_inner_temp_fr,
      @tyre_pressure_rl, @tyre_pressure_rr, @tyre_pressure_fl, @tyre_pressure_fr,
      @tyre_wear_rl, @tyre_wear_rr, @tyre_wear_fl, @tyre_wear_fr,
      @tyre_damage_rl, @tyre_damage_rr, @tyre_damage_fl, @tyre_damage_fr,
      @tyres_age_laps, @tyre_compound, @tyre_compound_visual,
      @fuel_in_tank, @fuel_remaining_laps, @ers_store_energy, @ers_deploy_mode,
      @position, @lap_number, @lap_distance, @total_distance,
      @current_lap_invalid, @sector, @pit_status, @vehicle_fia_flags,
      @floor_damage, @diffuser_damage, @sidepod_damage, @engine_damage, @gear_box_damage,
      @front_wing_damage, @rear_wing_damage
    )
    ON CONFLICT(session_id, frame_id, car_index) DO UPDATE SET
      overall_frame_id = COALESCE(excluded.overall_frame_id, overall_frame_id),
      session_time = COALESCE(excluded.session_time, session_time),
      speed = COALESCE(excluded.speed, speed),
      throttle = COALESCE(excluded.throttle, throttle),
      brake = COALESCE(excluded.brake, brake),
      steer = COALESCE(excluded.steer, steer),
      gear = COALESCE(excluded.gear, gear),
      rpm = COALESCE(excluded.rpm, rpm),
      drs = COALESCE(excluded.drs, drs),
      drs_allowed = COALESCE(excluded.drs_allowed, drs_allowed),
      world_pos_x = COALESCE(excluded.world_pos_x, world_pos_x),
      world_pos_y = COALESCE(excluded.world_pos_y, world_pos_y),
      world_pos_z = COALESCE(excluded.world_pos_z, world_pos_z),
      g_force_lateral = COALESCE(excluded.g_force_lateral, g_force_lateral),
      g_force_longitudinal = COALESCE(excluded.g_force_longitudinal, g_force_longitudinal),
      brake_temp_rl = COALESCE(excluded.brake_temp_rl, brake_temp_rl),
      brake_temp_rr = COALESCE(excluded.brake_temp_rr, brake_temp_rr),
      brake_temp_fl = COALESCE(excluded.brake_temp_fl, brake_temp_fl),
      brake_temp_fr = COALESCE(excluded.brake_temp_fr, brake_temp_fr),
      tyre_surface_temp_rl = COALESCE(excluded.tyre_surface_temp_rl, tyre_surface_temp_rl),
      tyre_surface_temp_rr = COALESCE(excluded.tyre_surface_temp_rr, tyre_surface_temp_rr),
      tyre_surface_temp_fl = COALESCE(excluded.tyre_surface_temp_fl, tyre_surface_temp_fl),
      tyre_surface_temp_fr = COALESCE(excluded.tyre_surface_temp_fr, tyre_surface_temp_fr),
      tyre_inner_temp_rl = COALESCE(excluded.tyre_inner_temp_rl, tyre_inner_temp_rl),
      tyre_inner_temp_rr = COALESCE(excluded.tyre_inner_temp_rr, tyre_inner_temp_rr),
      tyre_inner_temp_fl = COALESCE(excluded.tyre_inner_temp_fl, tyre_inner_temp_fl),
      tyre_inner_temp_fr = COALESCE(excluded.tyre_inner_temp_fr, tyre_inner_temp_fr),
      tyre_pressure_rl = COALESCE(excluded.tyre_pressure_rl, tyre_pressure_rl),
      tyre_pressure_rr = COALESCE(excluded.tyre_pressure_rr, tyre_pressure_rr),
      tyre_pressure_fl = COALESCE(excluded.tyre_pressure_fl, tyre_pressure_fl),
      tyre_pressure_fr = COALESCE(excluded.tyre_pressure_fr, tyre_pressure_fr),
      tyre_wear_rl = COALESCE(excluded.tyre_wear_rl, tyre_wear_rl),
      tyre_wear_rr = COALESCE(excluded.tyre_wear_rr, tyre_wear_rr),
      tyre_wear_fl = COALESCE(excluded.tyre_wear_fl, tyre_wear_fl),
      tyre_wear_fr = COALESCE(excluded.tyre_wear_fr, tyre_wear_fr),
      tyre_damage_rl = COALESCE(excluded.tyre_damage_rl, tyre_damage_rl),
      tyre_damage_rr = COALESCE(excluded.tyre_damage_rr, tyre_damage_rr),
      tyre_damage_fl = COALESCE(excluded.tyre_damage_fl, tyre_damage_fl),
      tyre_damage_fr = COALESCE(excluded.tyre_damage_fr, tyre_damage_fr),
      tyres_age_laps = COALESCE(excluded.tyres_age_laps, tyres_age_laps),
      tyre_compound = COALESCE(excluded.tyre_compound, tyre_compound),
      tyre_compound_visual = COALESCE(excluded.tyre_compound_visual, tyre_compound_visual),
      fuel_in_tank = COALESCE(excluded.fuel_in_tank, fuel_in_tank),
      fuel_remaining_laps = COALESCE(excluded.fuel_remaining_laps, fuel_remaining_laps),
      ers_store_energy = COALESCE(excluded.ers_store_energy, ers_store_energy),
      ers_deploy_mode = COALESCE(excluded.ers_deploy_mode, ers_deploy_mode),
      position = COALESCE(excluded.position, position),
      lap_number = COALESCE(excluded.lap_number, lap_number),
      lap_distance = COALESCE(excluded.lap_distance, lap_distance),
      total_distance = COALESCE(excluded.total_distance, total_distance),
      current_lap_invalid = COALESCE(excluded.current_lap_invalid, current_lap_invalid),
      sector = COALESCE(excluded.sector, sector),
      pit_status = COALESCE(excluded.pit_status, pit_status),
      vehicle_fia_flags = COALESCE(excluded.vehicle_fia_flags, vehicle_fia_flags),
      floor_damage = COALESCE(excluded.floor_damage, floor_damage),
      diffuser_damage = COALESCE(excluded.diffuser_damage, diffuser_damage),
      sidepod_damage = COALESCE(excluded.sidepod_damage, sidepod_damage),
      engine_damage = COALESCE(excluded.engine_damage, engine_damage),
      gear_box_damage = COALESCE(excluded.gear_box_damage, gear_box_damage),
      front_wing_damage = COALESCE(excluded.front_wing_damage, front_wing_damage),
      rear_wing_damage = COALESCE(excluded.rear_wing_damage, rear_wing_damage)
  `)

  insertLap = db.prepare(`
    INSERT OR IGNORE INTO laps (session_id, car_index, lap_number, lap_time_ms, sector1_ms, sector2_ms, sector3_ms, valid)
    VALUES (@session_id, @car_index, @lap_number, @lap_time_ms, @sector1_ms, @sector2_ms, @sector3_ms, @valid)
  `)

  insertEvent = db.prepare(`
    INSERT INTO events (session_id, event_type, event_code, frame_id, session_time, details_json)
    VALUES (@session_id, @event_type, @event_code, @frame_id, @session_time, @details_json)
  `)
}

function flushBatch() {
  if (!db || !insertTelemetry) return
  if (batchBuffer.length === 0 && lapBatchBuffer.length === 0) return

  const txn = db.transaction(() => {
    if (batchBuffer.length > 0) {
      for (const row of batchBuffer) {
        insertTelemetry!.run(row)
      }
    }
    if (lapBatchBuffer.length > 0) {
      for (const row of lapBatchBuffer) {
        insertLap!.run(row)
      }
    }
  })

  try {
    txn()
    if (batchBuffer.length > 0) {
      parentPort?.postMessage({ type: 'telemetry_written', count: batchBuffer.length })
    }
    batchBuffer = []
    lapBatchBuffer = []
  } catch (err) {
    console.error('[db-worker] batch insert error:', err)
    parentPort?.postMessage({ type: 'error', message: String(err) })
  }
}

parentPort?.on('message', (msg) => {
  switch (msg.type) {
    case 'init':
      initDb(msg.path)
      batchTimer = setInterval(flushBatch, BATCH_INTERVAL_MS)
      parentPort?.postMessage({ type: 'ready' })
      break

    case 'set_session':
      sessionId = msg.sessionId
      break

    case 'telemetry':
      if (sessionId === null) break
      batchBuffer.push({
        session_id: sessionId,
        ...msg.data,
      })
      break

    case 'lap':
      if (sessionId === null) break
      lapBatchBuffer.push({
        session_id: sessionId,
        ...msg.data,
      })
      break

    case 'event':
      if (!db || !insertEvent) break
      insertEvent.run({
        session_id: sessionId,
        ...msg.data,
      })
      break

    case 'flush':
      flushBatch()
      break

    case 'close':
      if (batchTimer) clearInterval(batchTimer)
      flushBatch()
      if (db) db.close()
      parentPort?.postMessage({ type: 'closed' })
      break

    case 'setup':
      if (sessionId === null || !db) break
      try {
        const d = msg.data as Record<string, unknown>
        const cols = ['session_id', ...Object.keys(d)]
        const vals = [sessionId, ...Object.values(d)]
        const placeholders = cols.map(() => '?').join(',')
        db.prepare(`INSERT INTO car_setups (${cols.join(',')}) VALUES (${placeholders})`).run(...vals)
      } catch { /* best effort */ }
      break

    case 'exec':
      if (!db) break
      try {
        db.exec(msg.sql)
        parentPort?.postMessage({ type: 'exec_done' })
      } catch (err) {
        parentPort?.postMessage({ type: 'error', message: String(err) })
      }
      break
  }
})
