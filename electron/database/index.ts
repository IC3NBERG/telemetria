import { Worker } from 'worker_threads'
import path from 'path'
import { app } from 'electron'
import { getDbPath, openDb, closeDb, getDb } from './repository'

let worker: Worker | null = null
let ready = false
let pendingInit: Promise<void> | null = null

export function getWorker(): Worker | null {
  return worker
}

export function initDatabase(): Promise<void> {
  if (pendingInit) return pendingInit

  pendingInit = new Promise((resolve, reject) => {
    const dbPath = getDbPath()

    openDb()
    getDb()?.exec(`
      CREATE TABLE IF NOT EXISTS migrations (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `)

    worker = new Worker(path.join(__dirname, 'database', 'worker.js'))
    worker.on('message', (msg) => {
      if (msg.type === 'ready') {
        ready = true
        resolve()
      }
      if (msg.type === 'error') {
        console.error('[db] worker error:', msg.message)
      }
    })
    worker.on('error', reject)
    worker.postMessage({ type: 'init', path: dbPath })
  })

  return pendingInit
}

export function closeDatabase(): Promise<void> {
  return new Promise((resolve) => {
    if (!worker) {
      closeDb()
      resolve()
      return
    }
    worker.on('message', (msg) => {
      if (msg.type === 'closed') {
        closeDb()
        worker = null
        resolve()
      }
    })
    worker.postMessage({ type: 'close' })
    setTimeout(() => {
      closeDb()
      worker?.terminate()
      worker = null
      resolve()
    }, 3000)
  })
}

export function dbQuery(sql: string, params?: Record<string, unknown>): unknown {
  const d = getDb()
  if (!d) return []
  const stmt = d.prepare(sql)
  if (params) return stmt.all(params)
  return stmt.all()
}

export function dbGet(sql: string, params?: Record<string, unknown>): unknown {
  const d = getDb()
  if (!d) return null
  const stmt = d.prepare(sql)
  if (params) return stmt.get(params)
  return stmt.get()
}

export function isDbReady(): boolean {
  return ready
}
