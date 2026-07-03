import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '../../shared/types'
import { dbQuery, dbGet, getWorker } from '../database'
import { getSettings, updateSettings } from '../settings/store'
import type { Settings } from '../../shared/types'

export function registerIpcHandlers() {
  ipcMain.handle(IPC_CHANNELS.DB_QUERY, (_event, sql: string, params?: Record<string, unknown>) => {
    return dbQuery(sql, params)
  })

  ipcMain.handle(IPC_CHANNELS.DB_GET_SESSIONS, () => {
    return dbQuery(
      'SELECT id, session_uid, session_type, session_type_label, track_id, weather, status, start_time, end_time FROM sessions ORDER BY start_time DESC',
    )
  })

  ipcMain.handle(IPC_CHANNELS.DB_GET_LAPS, (_event, sessionId: number, carIndex?: number) => {
    if (carIndex !== undefined) {
      return dbQuery(
        'SELECT * FROM laps WHERE session_id = @session_id AND car_index = @car_index ORDER BY lap_number',
        { session_id: sessionId, car_index: carIndex },
      )
    }
    return dbQuery(
      'SELECT * FROM laps WHERE session_id = @session_id ORDER BY car_index, lap_number',
      { session_id: sessionId },
    )
  })

  ipcMain.handle(IPC_CHANNELS.DB_GET_TELEMETRY, (
    _event,
    sessionId: number,
    carIndex: number,
    lapNumbers?: number[],
  ) => {
    if (lapNumbers && lapNumbers.length > 0) {
      const lapParams: Record<string, unknown> = { session_id: sessionId, car_index: carIndex }
      const placeholders = lapNumbers.map((ln, i) => {
        const key = `lap${i}`
        lapParams[key] = ln
        return `@${key}`
      }).join(',')
      return dbQuery(
        `SELECT * FROM telemetry WHERE session_id = @session_id AND car_index = @car_index AND lap_number IN (${placeholders}) ORDER BY frame_id`,
        lapParams,
      )
    }
    return dbQuery(
      'SELECT * FROM telemetry WHERE session_id = @session_id AND car_index = @car_index ORDER BY frame_id',
      { session_id: sessionId, car_index: carIndex },
    )
  })

  ipcMain.handle(IPC_CHANNELS.DB_GET_EVENTS, (_event, sessionId: number) => {
    return dbQuery(
      'SELECT * FROM events WHERE session_id = @session_id ORDER BY session_time',
      { session_id: sessionId },
    )
  })

  ipcMain.handle(IPC_CHANNELS.DB_EXPORT, (_event, sessionId: number, carIndex: number, lapNumbers: number[]) => {
    const lapParams: Record<string, unknown> = { session_id: sessionId, car_index: carIndex }
    const placeholders = lapNumbers.map((ln, i) => {
      const key = `lap${i}`
      lapParams[key] = ln
      return `@${key}`
    }).join(',')
    const telemetry = dbQuery(
      `SELECT * FROM telemetry WHERE session_id = @session_id AND car_index = @car_index AND lap_number IN (${placeholders}) ORDER BY frame_id`,
      lapParams,
    ) as Record<string, unknown>[]
    const session = dbGet(
      'SELECT * FROM sessions WHERE id = @session_id',
      { session_id: sessionId },
    ) as Record<string, unknown> | null
    const laps = dbQuery(
      `SELECT * FROM laps WHERE session_id = @session_id AND car_index = @car_index AND lap_number IN (${placeholders}) ORDER BY lap_number`,
      lapParams,
    ) as Record<string, unknown>[]
    return { telemetry, session, laps }
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => {
    return getSettings()
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_event, partial: Partial<Settings>) => {
    return updateSettings(partial)
  })

  ipcMain.handle(IPC_CHANNELS.DEV_SET_SESSION, (_event, sid: number) => {
    const w = getWorker()
    if (w) w.postMessage({ type: 'set_session', sessionId: sid })
    return true
  })
}

export function sendToWorker(msg: Record<string, unknown>): void {
  const w = getWorker()
  if (w) w.postMessage(msg)
}
