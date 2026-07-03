interface TelemetriaAPI {
  onTelemetryBatch: (cb: (data: unknown) => void) => () => void
  onSessionStarted: (cb: (data: unknown) => void) => () => void
  onSessionEnded: (cb: (data: unknown) => void) => () => void
  onSessionUpdate: (cb: (data: unknown) => void) => () => void
  onEvent: (cb: (data: unknown) => void) => () => void
  onAdvice: (cb: (data: unknown) => void) => () => void
  onUpdateAvailable: (cb: (data: unknown) => void) => () => void
  onUpdateDownloaded: (cb: (data: unknown) => void) => () => void

  getVersion: () => Promise<string>

  getSessions: () => Promise<unknown>
  getLaps: (sessionId: number, carIndex?: number) => Promise<unknown>
  getTelemetry: (sessionId: number, carIndex: number, lapNumbers?: number[]) => Promise<unknown>
  getEvents: (sessionId: number) => Promise<unknown>
  exportData: (sessionId: number, carIndex: number, lapNumbers: number[]) => Promise<unknown>
  dbQuery: (sql: string, params?: Record<string, unknown>) => Promise<unknown>

  getSettings: () => Promise<unknown>
  updateSettings: (partial: Record<string, unknown>) => Promise<unknown>

  startUdp: () => Promise<unknown>
  stopUdp: () => Promise<unknown>
  udpStatus: () => Promise<unknown>
  quitAndInstall: () => Promise<unknown>
}

interface Window {
  telemetria: TelemetriaAPI
}
