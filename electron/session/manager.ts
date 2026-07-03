import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, SessionMeta } from '../../shared/types'
import { dbQuery, dbGet, getWorker } from '../database'
import { sendToWorker } from '../ipc/handlers'

const SESSION_TYPE_LABELS: Record<number, string> = {
  0: 'Unknown',
  1: 'FP1',
  2: 'FP2',
  3: 'FP3',
  4: 'FP Short',
  5: 'Q1',
  6: 'Q2',
  7: 'Q3',
  8: 'Q Short',
  9: 'OSQ',
  10: 'SQ1',
  11: 'SQ2',
  12: 'SQ3',
  13: 'SQS',
  14: 'Sprint Qualifying',
  15: 'Sprint Race',
  16: 'Race',
  17: 'Race 2',
  18: 'Time Trial',
}

export class SessionManager {
  private currentSessionId: number | null = null
  private currentSessionUID: string | null = null
  private lastHeartbeat = 0
  private window: BrowserWindow | null = null
  private watchdogTimer: ReturnType<typeof setInterval> | null = null
  private timeoutSeconds: number

  constructor(timeoutSeconds = 8) {
    this.timeoutSeconds = timeoutSeconds
  }

  setWindow(win: BrowserWindow) {
    this.window = win
  }

  setSessionTimeout(seconds: number) {
    this.timeoutSeconds = seconds
  }

  getCurrentSessionId(): number | null {
    return this.currentSessionId
  }

  getCurrentSessionUID(): string | null {
    return this.currentSessionUID
  }

  handleSessionPacket(sessionData: Record<string, unknown>, frameId: number, sessionTime: number, sessionUID: string): void {
    this.lastHeartbeat = Date.now()

    if (sessionUID === this.currentSessionUID) {
      this.updateSessionMeta(sessionData)
      return
    }

    const now = new Date().toISOString()

    const existing = dbGet(
      'SELECT id, status FROM sessions WHERE session_uid = @session_uid',
      { session_uid: sessionUID },
    ) as { id: number; status: string } | null

    if (existing && existing.status === 'live') {
      this.currentSessionId = existing.id
      this.currentSessionUID = sessionUID
      this.emitSessionUpdate()
      return
    }

    if (existing && existing.status === 'interrupted') {
      dbQuery('UPDATE sessions SET status = @status WHERE id = @id', { status: 'live', id: existing.id })
      this.currentSessionId = existing.id
      this.currentSessionUID = sessionUID
      this.emitSessionUpdate()
      return
    }

    const sessionType = (sessionData.sessionType as number) ?? 0
    const sessionLabel = SESSION_TYPE_LABELS[sessionType] ?? 'Unknown'

    const result = dbQuery(
      `INSERT INTO sessions (
        session_uid, session_type, session_type_label, track_id, track_length,
        weather, air_temp, track_temp, total_laps, session_duration,
        formula, safety_car_status, network_game,
        season_link_identifier, weekend_link_identifier, session_link_identifier,
        status, start_time
      ) VALUES (
        @session_uid, @session_type, @session_type_label, @track_id, @track_length,
        @weather, @air_temp, @track_temp, @total_laps, @session_duration,
        @formula, @safety_car_status, @network_game,
        @season_link_identifier, @weekend_link_identifier, @session_link_identifier,
        'live', @start_time
      )`,
      {
        session_uid: sessionUID,
        session_type: sessionType,
        session_type_label: sessionLabel,
        track_id: sessionData.trackId ?? -1,
        track_length: sessionData.trackLength ?? 0,
        weather: sessionData.weather ?? 0,
        air_temp: sessionData.airTemperature ?? 0,
        track_temp: sessionData.trackTemperature ?? 0,
        total_laps: sessionData.totalLaps ?? 0,
        session_duration: sessionData.sessionDuration ?? 0,
        formula: sessionData.formula ?? 0,
        safety_car_status: sessionData.safetyCarStatus ?? 0,
        network_game: sessionData.networkGame ?? 0,
        season_link_identifier: sessionData.seasonLinkIdentifier ?? 0,
        weekend_link_identifier: sessionData.weekendLinkIdentifier ?? 0,
        session_link_identifier: sessionData.sessionLinkIdentifier ?? 0,
        start_time: now,
      },
    ) as { lastInsertRowid: number }

    this.currentSessionId = result.lastInsertRowid
    this.currentSessionUID = sessionUID

    sendToWorker({ type: 'set_session', sessionId: this.currentSessionId })

    this.emitSessionStarted(sessionData)
    this.emitSessionUpdate()
  }

  private updateSessionMeta(sessionData: Record<string, unknown>): void {
    if (!this.currentSessionId) return
    dbQuery(
      `UPDATE sessions SET
        weather = @weather, air_temp = @air_temp, track_temp = @track_temp,
        total_laps = @total_laps, session_duration = @session_duration, safety_car_status = @safety_car_status
      WHERE id = @id`,
      {
        weather: sessionData.weather ?? 0,
        air_temp: sessionData.airTemperature ?? 0,
        track_temp: sessionData.trackTemperature ?? 0,
        total_laps: sessionData.totalLaps ?? 0,
        session_duration: sessionData.sessionDuration ?? 0,
        safety_car_status: sessionData.safetyCarStatus ?? 0,
        id: this.currentSessionId,
      },
    )
  }

  checkTimeout(): void {
    if (!this.currentSessionId || !this.currentSessionUID) return
    const elapsed = Date.now() - this.lastHeartbeat
    if (elapsed > this.timeoutSeconds * 1000) {
      console.log(`[session] timeout (${elapsed}ms) — marking session ${this.currentSessionId} as interrupted`)
      dbQuery('UPDATE sessions SET status = @status, end_time = @end_time WHERE id = @id', {
        status: 'interrupted',
        end_time: new Date().toISOString(),
        id: this.currentSessionId,
      })
      this.emitSessionEnded('interrupted')
      this.currentSessionId = null
      this.currentSessionUID = null
    }
  }

  endSession(reason = 'finished'): void {
    if (!this.currentSessionId) return
    dbQuery('UPDATE sessions SET status = @status, end_time = @end_time WHERE id = @id', {
      status: reason,
      end_time: new Date().toISOString(),
      id: this.currentSessionId,
    })
    this.emitSessionEnded(reason)
    this.currentSessionId = null
    this.currentSessionUID = null
  }

  getSessionMeta(): Record<string, unknown> | null {
    if (!this.currentSessionId) return null
    return dbGet('SELECT * FROM sessions WHERE id = @id', { id: this.currentSessionId }) as Record<string, unknown> | null
  }

  private emitSessionStarted(sessionData: Record<string, unknown>): void {
    if (!this.window || this.window.isDestroyed()) return
    const sessionType = (sessionData.sessionType as number) ?? 0
    this.window.webContents.send(IPC_CHANNELS.SESSION_STARTED, {
      sessionId: this.currentSessionId,
      sessionUID: this.currentSessionUID,
      sessionType,
      sessionTypeLabel: SESSION_TYPE_LABELS[sessionType] ?? 'Unknown',
      trackId: sessionData.trackId,
    })
  }

  private emitSessionEnded(reason: string): void {
    if (!this.window || this.window.isDestroyed()) return
    this.window.webContents.send(IPC_CHANNELS.SESSION_ENDED, {
      sessionId: this.currentSessionId,
      reason,
    })
  }

  private emitSessionUpdate(): void {
    if (!this.window || this.window.isDestroyed()) return
    const meta = this.getSessionMeta()
    if (meta) {
      this.window.webContents.send(IPC_CHANNELS.SESSION_UPDATE, meta)
    }
  }

  startWatchdog(): void {
    if (this.watchdogTimer) return
    this.watchdogTimer = setInterval(() => {
      this.checkTimeout()
    }, Math.min(this.timeoutSeconds * 1000, 5000))
  }

  stopWatchdog(): void {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer)
      this.watchdogTimer = null
    }
  }
}

export const sessionManager = new SessionManager()
