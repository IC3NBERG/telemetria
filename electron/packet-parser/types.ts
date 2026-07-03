export interface ParsedPacket {
  header: {
    packetFormat: number
    packetId: number
    sessionUID: string
    sessionTime: number
    frameIdentifier: number
    overallFrameIdentifier: number
    playerCarIndex: number
  }
  data: Record<string, unknown>
}

export interface CarMotionData {
  worldPositionX: number
  worldPositionY: number
  worldPositionZ: number
  worldVelocityX: number
  worldVelocityY: number
  worldVelocityZ: number
  worldForwardDirX: number
  worldForwardDirY: number
  worldForwardDirZ: number
  worldRightDirX: number
  worldRightDirY: number
  worldRightDirZ: number
  gForceLateral: number
  gForceLongitudinal: number
  gForceVertical: number
  yaw: number
  pitch: number
  roll: number
}

export interface ParsedMotionData {
  carMotionData: CarMotionData[]
}

export interface ParsedSessionData {
  weather: number
  trackTemperature: number
  airTemperature: number
  totalLaps: number
  trackLength: number
  sessionType: number
  trackId: number
  formula: number
  sessionTimeLeft: number
  sessionDuration: number
  pitSpeedLimit: number
  safetyCarStatus: number
  networkGame: number
  forecastAccuracy: number
  aiDifficulty: number
  seasonLinkIdentifier: number
  weekendLinkIdentifier: number
  sessionLinkIdentifier: number
  pitStopWindowIdealLap: number
  pitStopWindowLatestLap: number
  pitStopRejoinPosition: number
  gameMode: number
  ruleSet: number
  timeOfDay: number
  sessionLength: number
  weatherForecastSamples: WeatherForecastSample[]
  marshalZones: MarshalZone[]
}

export interface MarshalZone {
  zoneStart: number
  zoneFlag: number
}

export interface WeatherForecastSample {
  sessionType: number
  timeOffset: number
  weather: number
  trackTemperature: number
  airTemperature: number
  rainPercentage: number
}

export interface ParsedLapData {
  lapData: LapDataEntry[]
  timeTrialPBCarIdx: number
  timeTrialRivalCarIdx: number
}

export interface LapDataEntry {
  carIndex: number
  lastLapTimeInMS: number
  currentLapTimeInMS: number
  sector1TimeMSPart: number
  sector1TimeMinutesPart: number
  sector2TimeMSPart: number
  sector2TimeMinutesPart: number
  sector3TimeMSPart: number
  sector3TimeMinutesPart: number
  deltaToCarInFrontMSPart: number
  deltaToCarInFrontMinutesPart: number
  deltaToRaceLeaderMSPart: number
  deltaToRaceLeaderMinutesPart: number
  lapDistance: number
  totalDistance: number
  safetyCarDelta: number
  carPosition: number
  currentLapNum: number
  pitStatus: number
  numPitStops: number
  sector: number
  currentLapInvalid: number
  penalties: number
  gridPosition: number
  driverStatus: number
  resultStatus: number
  pitLaneTimerActive: number
  pitLaneTimeInLaneInMS: number
  pitStopTimerInMS: number
  speedTrapFastestSpeed: number
  speedTrapFastestLap: number
}

export interface ParsedParticipantsData {
  numActiveCars: number
  participants: ParticipantEntry[]
}

export interface ParticipantEntry {
  carIndex: number
  aiControlled: number
  driverId: number
  networkId: number
  teamId: number
  myTeam: number
  raceNumber: number
  nationality: number
  name: string
  yourTelemetry: number
  platform: number
}

export interface ParsedCarSetupData {
  carSetups: CarSetupEntry[]
  nextFrontWingValue: number
}

export interface CarSetupEntry {
  carIndex: number
  frontWing: number
  rearWing: number
  onThrottle: number
  offThrottle: number
  frontCamber: number
  rearCamber: number
  frontToe: number
  rearToe: number
  frontSuspension: number
  rearSuspension: number
  frontAntiRollBar: number
  rearAntiRollBar: number
  frontSuspensionHeight: number
  rearSuspensionHeight: number
  brakePressure: number
  brakeBias: number
  engineBraking: number
  rearLeftTyrePressure: number
  rearRightTyrePressure: number
  frontLeftTyrePressure: number
  frontRightTyrePressure: number
  ballast: number
  fuelLoad: number
}

export interface ParsedCarTelemetryData {
  carTelemetryData: CarTelemetryEntry[]
  mfdPanelIndex: number
  mfdPanelIndexSecondaryPlayer: number
  suggestedGear: number
}

export interface CarTelemetryEntry {
  carIndex: number
  speed: number
  throttle: number
  steer: number
  brake: number
  clutch: number
  gear: number
  engineRPM: number
  drs: number
  revLightsPercent: number
  revLightsBitValue: number
  brakesTemperature: number[]
  tyresSurfaceTemperature: number[]
  tyresInnerTemperature: number[]
  engineTemperature: number
  tyresPressure: number[]
  surfaceType: number[]
}

export interface ParsedCarStatusData {
  carStatusData: CarStatusEntry[]
}

export interface CarStatusEntry {
  carIndex: number
  tractionControl: number
  antiLockBrakes: number
  fuelMix: number
  frontBrakeBias: number
  pitLimiterStatus: number
  fuelInTank: number
  fuelCapacity: number
  fuelRemainingLaps: number
  maxRPM: number
  idleRPM: number
  maxGears: number
  drsAllowed: number
  drsActivationDistance: number
  actualTyreCompound: number
  visualTyreCompound: number
  tyresAgeLaps: number
  vehicleFiaFlags: number
  enginePowerICE: number
  enginePowerMGUK: number
  ersStoreEnergy: number
  ersDeployMode: number
  ersHarvestedThisLapMGUK: number
  ersHarvestedThisLapMGUH: number
  ersDeployedThisLap: number
}

export interface ParsedCarDamageData {
  carDamageData: CarDamageEntry[]
}

export interface CarDamageEntry {
  carIndex: number
  tyresWear: number[]
  tyresDamage: number[]
  brakesDamage: number[]
  tyreBlisters: number[]
  frontLeftWingDamage: number
  frontRightWingDamage: number
  rearWingDamage: number
  floorDamage: number
  diffuserDamage: number
  sidepodDamage: number
  drsFault: number
  ersFault: number
  gearBoxDamage: number
  engineDamage: number
  engineMGUHWear: number
  engineESWear: number
  engineCEWear: number
  engineICEWear: number
  engineMGUKWear: number
  engineTCWear: number
  engineBlown: number
  engineSeized: number
}
