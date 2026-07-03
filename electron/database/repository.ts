import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'

let db: Database.Database | null = null
let dbPath: string

export function getDbPath(): string {
  if (!dbPath) {
    dbPath = path.join(app.getPath('userData'), 'telemetria.db')
  }
  return dbPath
}

export function openDb(readonly = false): Database.Database {
  if (db && !readonly) return db
  const d = new Database(getDbPath(), {
    readonly,
    fileMustExist: readonly || false,
  })
  d.pragma('journal_mode = WAL')
  d.pragma('synchronous = NORMAL')
  d.pragma('busy_timeout = 5000')
  if (!readonly) {
    db = d
  }
  return d
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}

export function getDb(): Database.Database | null {
  return db
}

export function isOpen(): boolean {
  return db !== null
}
