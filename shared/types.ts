export type ThemeMode = 'dark' | 'light'

export interface Settings {
  udpPort: number
  udpIp: string
  udpFormat: number
  sessionTimeoutSeconds: number
  rendererThrottleHz: number
  theme: ThemeMode
}

export const DEFAULT_SETTINGS: Settings = {
  udpPort: 20777,
  udpIp: '127.0.0.1',
  udpFormat: 2025,
  sessionTimeoutSeconds: 8,
  rendererThrottleHz: 25,
  theme: 'dark',
}

export interface BatchTelemetryFrame {
  sessionUID: string
  frameId: number
  overallFrameId: number
  sessionTime: number
  cars: CarTelemetrySnapshot[]
  sessionMeta: SessionMeta | null
}

export interface CarTelemetrySnapshot {
  carIndex: number
  speed: number
  throttle: number
  brake: number
  steer: number
  gear: number
  rpm: number
  drs: number
  worldPosX: number
  worldPosY: number
  worldPosZ: number
  gForceLateral: number
  gForceLongitudinal: number
  brakeTemp: [number, number, number, number]
  tyreSurfaceTemp: [number, number, number, number]
  tyreInnerTemp: [number, number, number, number]
  tyrePressure: [number, number, number, number]
  tyreWear: [number, number, number, number]
  tyreDamage: [number, number, number, number]
  tyresAgeLaps: number
  tyreCompound: number
  tyreCompoundVisual: number
  fuelInTank: number
  fuelRemainingLaps: number
  ersStoreEnergy: number
  ersDeployMode: number
  position: number
  lapNumber: number
  lapDistance: number
  totalDistance: number
  currentLapInvalid: number
  sector: number
  pitStatus: number
  drsAllowed: number
  vehicleFiaFlags: number
  floorDamage: number
  diffuserDamage: number
  sidepodDamage: number
  engineDamage: number
  gearBoxDamage: number
  frontWingDamage: number
  rearWingDamage: number
}

export interface SessionMeta {
  sessionType: number
  sessionTypeLabel: string
  trackId: number
  trackLength: number
  weather: number
  airTemp: number
  trackTemp: number
  totalLaps: number
  sessionTimeLeft: number
  sessionDuration: number
  safetyCarStatus: number
  formula: number
  networkGame: number
  seasonLinkIdentifier: number
  weekendLinkIdentifier: number
  sessionLinkIdentifier: number
  pitStopWindowIdealLap: number
  pitStopWindowLatestLap: number
}

export interface LapDataSummary {
  carIndex: number
  lapNumber: number
  lapTimeMs: number
  sector1Ms: number
  sector2Ms: number
  sector3Ms: number
  valid: boolean
}

export interface EventData {
  eventType: string
  eventCode: string
  sessionTime: number
  details: Record<string, unknown>
}

export interface RaceAssistantAdvice {
  type: 'pit_strategy' | 'tyre_warning' | 'fuel_warning' | 'undercut' | 'overcut' | 'damage_warning'
  severity: 'info' | 'warning' | 'critical'
  message: string
  detail: string
  lapNumber: number
}

export const IPC_CHANNELS = {
  TELEMETRY_BATCH: 'telemetry:batch',
  SESSION_STARTED: 'session:started',
  SESSION_ENDED: 'session:ended',
  SESSION_UPDATE: 'session:update',
  EVENT_OCCURRED: 'event:occurred',
  ADVICE: 'race:advice',

  DB_QUERY: 'db:query',
  DB_GET_SESSIONS: 'db:getSessions',
  DB_GET_LAPS: 'db:getLaps',
  DB_GET_TELEMETRY: 'db:getTelemetry',
  DB_GET_EVENTS: 'db:getEvents',
  DB_EXPORT: 'db:export',

  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  UDP_START: 'udp:start',
  UDP_STOP: 'udp:stop',
  UDP_STATUS: 'udp:status',

  RECORDER_START: 'recorder:start',
  RECORDER_STOP: 'recorder:stop',

  DEV_SET_SESSION: 'dev:setSession',

  APP_GET_VERSION: 'app:getVersion',
  UPDATE_AVAILABLE: 'app:updateAvailable',
  UPDATE_DOWNLOADED: 'app:updateDownloaded',
  UPDATE_QUIT_AND_INSTALL: 'app:quitAndInstall',
} as const
