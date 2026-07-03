import { startListener } from './udp-listener'
import { rendererStream, raceAssistantEngine } from './main'
import { sessionManager } from './session/manager'
import { sendToWorker } from './ipc/handlers'
import { parsePacket } from './packet-parser'
import type { ParsedPacket } from './packet-parser/types'
import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, CarTelemetrySnapshot } from '../shared/types'

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getAllWindows()[0] ?? null
}

interface MergedCarState {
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

function newMergedState(): MergedCarState {
  return {
    speed: 0, throttle: 0, brake: 0, steer: 0, gear: 0, rpm: 0, drs: 0,
    worldPosX: 0, worldPosY: 0, worldPosZ: 0,
    gForceLateral: 0, gForceLongitudinal: 0,
    brakeTemp: [0, 0, 0, 0],
    tyreSurfaceTemp: [0, 0, 0, 0],
    tyreInnerTemp: [0, 0, 0, 0],
    tyrePressure: [0, 0, 0, 0],
    tyreWear: [0, 0, 0, 0],
    tyreDamage: [0, 0, 0, 0],
    tyresAgeLaps: 0, tyreCompound: 0, tyreCompoundVisual: 0,
    fuelInTank: 0, fuelRemainingLaps: 0,
    ersStoreEnergy: 0, ersDeployMode: 0,
    position: 0, lapNumber: 0, lapDistance: 0, totalDistance: 0,
    currentLapInvalid: 0, sector: 0, pitStatus: 0,
    drsAllowed: 0, vehicleFiaFlags: 0,
    floorDamage: 0, diffuserDamage: 0, sidepodDamage: 0,
    engineDamage: 0, gearBoxDamage: 0, frontWingDamage: 0, rearWingDamage: 0,
  }
}

const carState = new Map<number, MergedCarState>()
let latestSessionMeta: Record<string, unknown> | null = null
let latestSessionUID = ''

function toSnapshot(ci: number): CarTelemetrySnapshot {
  const s = carState.get(ci) ?? newMergedState()
  return {
    carIndex: ci,
    speed: s.speed,
    throttle: s.throttle,
    brake: s.brake,
    steer: s.steer,
    gear: s.gear,
    rpm: s.rpm,
    drs: s.drs,
    worldPosX: s.worldPosX,
    worldPosY: s.worldPosY,
    worldPosZ: s.worldPosZ,
    gForceLateral: s.gForceLateral,
    gForceLongitudinal: s.gForceLongitudinal,
    brakeTemp: s.brakeTemp,
    tyreSurfaceTemp: s.tyreSurfaceTemp,
    tyreInnerTemp: s.tyreInnerTemp,
    tyrePressure: s.tyrePressure,
    tyreWear: s.tyreWear,
    tyreDamage: s.tyreDamage,
    tyresAgeLaps: s.tyresAgeLaps,
    tyreCompound: s.tyreCompound,
    tyreCompoundVisual: s.tyreCompoundVisual,
    fuelInTank: s.fuelInTank,
    fuelRemainingLaps: s.fuelRemainingLaps,
    ersStoreEnergy: s.ersStoreEnergy,
    ersDeployMode: s.ersDeployMode,
    position: s.position,
    lapNumber: s.lapNumber,
    lapDistance: s.lapDistance,
    totalDistance: s.totalDistance,
    currentLapInvalid: s.currentLapInvalid,
    sector: s.sector,
    pitStatus: s.pitStatus,
    drsAllowed: s.drsAllowed,
    vehicleFiaFlags: s.vehicleFiaFlags,
    floorDamage: s.floorDamage,
    diffuserDamage: s.diffuserDamage,
    sidepodDamage: s.sidepodDamage,
    engineDamage: s.engineDamage,
    gearBoxDamage: s.gearBoxDamage,
    frontWingDamage: s.frontWingDamage,
    rearWingDamage: s.rearWingDamage,
  }
}

function pushFrame(frameId: number, overallFrameId: number, sessionTime: number) {
  const snapshots: CarTelemetrySnapshot[] = []
  for (let i = 0; i < 22; i++) {
    snapshots.push(toSnapshot(i))
  }

  const metaRecord = latestSessionMeta ?? sessionManager.getSessionMeta()
  const meta = metaRecord
    ? {
        sessionType: (metaRecord.session_type as number) ?? 0,
        sessionTypeLabel: (metaRecord.session_type_label as string) ?? '',
        trackId: (metaRecord.track_id as number) ?? -1,
        trackLength: (metaRecord.track_length as number) ?? 0,
        weather: (metaRecord.weather as number) ?? 0,
        airTemp: (metaRecord.air_temp as number) ?? 0,
        trackTemp: (metaRecord.track_temp as number) ?? 0,
        totalLaps: (metaRecord.total_laps as number) ?? 0,
        sessionTimeLeft: (metaRecord.session_duration as number) ?? 0,
        sessionDuration: (metaRecord.session_duration as number) ?? 0,
        safetyCarStatus: (metaRecord.safety_car_status as number) ?? 0,
        formula: (metaRecord.formula as number) ?? 0,
        networkGame: (metaRecord.network_game as number) ?? 0,
        seasonLinkIdentifier: 0,
        weekendLinkIdentifier: 0,
        sessionLinkIdentifier: 0,
        pitStopWindowIdealLap: 0,
        pitStopWindowLatestLap: 0,
      }
    : null

  rendererStream.push({
    sessionUID: latestSessionUID,
    frameId,
    overallFrameId,
    sessionTime,
    cars: snapshots,
    sessionMeta: meta,
  })

  raceAssistantEngine.feed({
    sessionUID: latestSessionUID,
    frameId,
    overallFrameId,
    sessionTime,
    cars: snapshots,
    sessionMeta: meta,
  })
}

let packetCallback: ((buffer: Buffer, packetId: number) => void) | null = null

function createPacketCallback(buffer: Buffer, packetId: number): void {
  latestSessionUID = buffer.readBigUInt64LE(6).toString()

  const parsed = parsePacket(buffer, packetId)
  if (!parsed) return

  route(parsed)
}

export function getPacketCallback(): ((buffer: Buffer, packetId: number) => void) | null {
  return packetCallback
}

export async function registerPacketProcessing(): Promise<void> {
  packetCallback = createPacketCallback
}

export function resetCarState(): void {
  carState.clear()
  latestSessionMeta = null
  latestSessionUID = ''
}

function route(parsed: ParsedPacket): void {
  const pid = parsed.header.packetId
  const data = parsed.data as Record<string, unknown>
  const { frameIdentifier, overallFrameIdentifier, sessionTime, playerCarIndex } = parsed.header

  switch (pid) {
    case 0:
      handleMotion(data, playerCarIndex)
      break
    case 1:
      handleSession(data, sessionTime)
      break
    case 2:
      handleLapData(data, frameIdentifier, overallFrameIdentifier, sessionTime)
      break
    case 3:
      handleEvent(data, sessionTime)
      break
    case 4:
      handleParticipants(data)
      break
    case 5:
      handleCarSetups(data, sessionTime)
      break
    case 6:
      handleCarTelemetry(data, frameIdentifier, overallFrameIdentifier, sessionTime)
      break
    case 7:
      handleCarStatus(data)
      break
    case 8:
      handleFinalClassification(data)
      break
    case 10:
      handleCarDamage(data, frameIdentifier, overallFrameIdentifier, sessionTime)
      break
    case 11:
      handleSessionHistory(data)
      break
    case 12:
      handleTyreSets(data)
      break
    default:
      break
  }
}

function handleSession(data: Record<string, unknown>, sessionTime: number): void {
  const uid = latestSessionUID
  if (uid !== sessionManager.getCurrentSessionUID()) {
    resetCarState()
    raceAssistantEngine.reset()
  }
  sessionManager.handleSessionPacket(data, 0, sessionTime, uid)
  latestSessionMeta = sessionManager.getSessionMeta()
}

function handleCarTelemetry(
  data: Record<string, unknown>,
  frameId: number,
  overallFrameId: number,
  sessionTime: number,
): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const telemetry = data.carTelemetryData as Array<Record<string, unknown>> | undefined
  if (!telemetry) return

  for (const car of telemetry) {
    const ci = car.carIndex as number
    const brakesTemp = car.brakesTemperature as number[] | undefined
    const surfTemp = car.tyresSurfaceTemperature as number[] | undefined
    const innerTemp = car.tyresInnerTemperature as number[] | undefined
    const pressure = car.tyresPressure as number[] | undefined

    const s = carState.get(ci) ?? newMergedState()
    s.speed = car.speed as number
    s.throttle = car.throttle as number
    s.brake = car.brake as number
    s.steer = car.steer as number
    s.gear = car.gear as number
    s.rpm = car.engineRPM as number
    s.drs = car.drs as number
    s.brakeTemp = [
      (brakesTemp?.[0] ?? s.brakeTemp[0]) as number,
      (brakesTemp?.[1] ?? s.brakeTemp[1]) as number,
      (brakesTemp?.[2] ?? s.brakeTemp[2]) as number,
      (brakesTemp?.[3] ?? s.brakeTemp[3]) as number,
    ]
    s.tyreSurfaceTemp = [
      (surfTemp?.[0] ?? s.tyreSurfaceTemp[0]) as number,
      (surfTemp?.[1] ?? s.tyreSurfaceTemp[1]) as number,
      (surfTemp?.[2] ?? s.tyreSurfaceTemp[2]) as number,
      (surfTemp?.[3] ?? s.tyreSurfaceTemp[3]) as number,
    ]
    s.tyreInnerTemp = [
      (innerTemp?.[0] ?? s.tyreInnerTemp[0]) as number,
      (innerTemp?.[1] ?? s.tyreInnerTemp[1]) as number,
      (innerTemp?.[2] ?? s.tyreInnerTemp[2]) as number,
      (innerTemp?.[3] ?? s.tyreInnerTemp[3]) as number,
    ]
    s.tyrePressure = [
      (pressure?.[0] ?? s.tyrePressure[0]) as number,
      (pressure?.[1] ?? s.tyrePressure[1]) as number,
      (pressure?.[2] ?? s.tyrePressure[2]) as number,
      (pressure?.[3] ?? s.tyrePressure[3]) as number,
    ]
    carState.set(ci, s)

    const row: Record<string, unknown> = {
      frame_id: frameId,
      overall_frame_id: overallFrameId,
      session_time: sessionTime,
      car_index: ci,
      speed: s.speed,
      throttle: s.throttle,
      brake: s.brake,
      steer: s.steer,
      gear: s.gear,
      rpm: s.rpm,
      drs: s.drs,
      brake_temp_rl: s.brakeTemp[0],
      brake_temp_rr: s.brakeTemp[1],
      brake_temp_fl: s.brakeTemp[2],
      brake_temp_fr: s.brakeTemp[3],
      tyre_surface_temp_rl: s.tyreSurfaceTemp[0],
      tyre_surface_temp_rr: s.tyreSurfaceTemp[1],
      tyre_surface_temp_fl: s.tyreSurfaceTemp[2],
      tyre_surface_temp_fr: s.tyreSurfaceTemp[3],
      tyre_inner_temp_rl: s.tyreInnerTemp[0],
      tyre_inner_temp_rr: s.tyreInnerTemp[1],
      tyre_inner_temp_fl: s.tyreInnerTemp[2],
      tyre_inner_temp_fr: s.tyreInnerTemp[3],
      tyre_pressure_rl: s.tyrePressure[0],
      tyre_pressure_rr: s.tyrePressure[1],
      tyre_pressure_fl: s.tyrePressure[2],
      tyre_pressure_fr: s.tyrePressure[3],
    }

    sendToWorker({ type: 'telemetry', data: row })
  }

  latestSessionMeta = sessionManager.getSessionMeta()
  pushFrame(frameId, overallFrameId, sessionTime)
}

function handleCarStatus(data: Record<string, unknown>): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const statusData = data.carStatusData as Array<Record<string, unknown>> | undefined
  if (!statusData) return

  for (const car of statusData) {
    const ci = car.carIndex as number
    const s = carState.get(ci) ?? newMergedState()
    s.fuelInTank = (car.fuelInTank as number) ?? s.fuelInTank
    s.fuelRemainingLaps = (car.fuelRemainingLaps as number) ?? s.fuelRemainingLaps
    s.ersStoreEnergy = (car.ersStoreEnergy as number) ?? s.ersStoreEnergy
    s.ersDeployMode = (car.ersDeployMode as number) ?? s.ersDeployMode
    s.drsAllowed = (car.drsAllowed as number) ?? s.drsAllowed
    s.tyreCompound = (car.actualTyreCompound as number) ?? s.tyreCompound
    s.tyreCompoundVisual = (car.visualTyreCompound as number) ?? s.tyreCompoundVisual
    s.tyresAgeLaps = (car.tyresAgeLaps as number) ?? s.tyresAgeLaps
    s.vehicleFiaFlags = (car.vehicleFiaFlags as number) ?? s.vehicleFiaFlags
    carState.set(ci, s)

    sendToWorker({
      type: 'telemetry',
      data: {
        frame_id: 0,
        overall_frame_id: 0,
        session_time: 0,
        car_index: ci,
        fuel_in_tank: car.fuelInTank,
        fuel_remaining_laps: car.fuelRemainingLaps,
        ers_store_energy: car.ersStoreEnergy,
        ers_deploy_mode: car.ersDeployMode,
        drs_allowed: car.drsAllowed,
        tyre_compound: car.actualTyreCompound,
        tyre_compound_visual: car.visualTyreCompound,
        tyres_age_laps: car.tyresAgeLaps,
        vehicle_fia_flags: car.vehicleFiaFlags,
      },
    })
  }
}

function handleCarDamage(
  data: Record<string, unknown>,
  frameId: number,
  overallFrameId: number,
  sessionTime: number,
): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const damageData = data.carDamageData as Array<Record<string, unknown>> | undefined
  if (!damageData) return

  let hasChanges = false
  for (const car of damageData) {
    const ci = car.carIndex as number
    const s = carState.get(ci) ?? newMergedState()
    const wear = car.tyresWear as number[] | undefined
    const damage = car.tyresDamage as number[] | undefined

    if (wear) {
      s.tyreWear = [
        wear[0] ?? s.tyreWear[0],
        wear[1] ?? s.tyreWear[1],
        wear[2] ?? s.tyreWear[2],
        wear[3] ?? s.tyreWear[3],
      ]
    }
    if (damage) {
      s.tyreDamage = [
        damage[0] ?? s.tyreDamage[0],
        damage[1] ?? s.tyreDamage[1],
        damage[2] ?? s.tyreDamage[2],
        damage[3] ?? s.tyreDamage[3],
      ]
    }
    s.floorDamage = (car.floorDamage as number) ?? s.floorDamage
    s.diffuserDamage = (car.diffuserDamage as number) ?? s.diffuserDamage
    s.sidepodDamage = (car.sidepodDamage as number) ?? s.sidepodDamage
    s.engineDamage = (car.engineDamage as number) ?? s.engineDamage
    s.gearBoxDamage = (car.gearBoxDamage as number) ?? s.gearBoxDamage
    s.frontWingDamage = (car.frontLeftWingDamage as number) ?? s.frontWingDamage
    s.rearWingDamage = (car.rearWingDamage as number) ?? s.rearWingDamage
    carState.set(ci, s)

    sendToWorker({
      type: 'telemetry',
      data: {
        frame_id: frameId,
        overall_frame_id: overallFrameId,
        session_time: sessionTime,
        car_index: ci,
        tyre_wear_rl: s.tyreWear[0],
        tyre_wear_rr: s.tyreWear[1],
        tyre_wear_fl: s.tyreWear[2],
        tyre_wear_fr: s.tyreWear[3],
        tyre_damage_rl: s.tyreDamage[0],
        tyre_damage_rr: s.tyreDamage[1],
        tyre_damage_fl: s.tyreDamage[2],
        tyre_damage_fr: s.tyreDamage[3],
        floor_damage: s.floorDamage,
        diffuser_damage: s.diffuserDamage,
        sidepod_damage: s.sidepodDamage,
        engine_damage: s.engineDamage,
        gear_box_damage: s.gearBoxDamage,
        front_wing_damage: s.frontWingDamage,
        rear_wing_damage: s.rearWingDamage,
      },
    })

    if (ci === 0) hasChanges = true
  }

  if (hasChanges) raceAssistantEngine.feedNow()
}

function handleMotion(data: Record<string, unknown>, playerCarIndex: number): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const cars = data.carMotionData as Array<Record<string, unknown>> | undefined
  if (!cars) return

  if (playerCarIndex < 0 || playerCarIndex >= cars.length) return

  const player = cars[playerCarIndex]
  const s = carState.get(playerCarIndex) ?? newMergedState()
  s.worldPosX = (player.worldPositionX as number) ?? s.worldPosX
  s.worldPosY = (player.worldPositionY as number) ?? s.worldPosY
  s.worldPosZ = (player.worldPositionZ as number) ?? s.worldPosZ
  s.gForceLateral = (player.gForceLateral as number) ?? s.gForceLateral
  s.gForceLongitudinal = (player.gForceLongitudinal as number) ?? s.gForceLongitudinal
  carState.set(playerCarIndex, s)

  sendToWorker({
    type: 'telemetry',
    data: {
      frame_id: 0,
      overall_frame_id: 0,
      session_time: 0,
      car_index: playerCarIndex,
      world_pos_x: s.worldPosX,
      world_pos_y: s.worldPosY,
      world_pos_z: s.worldPosZ,
      g_force_lateral: s.gForceLateral,
      g_force_longitudinal: s.gForceLongitudinal,
    },
  })
}

function handleLapData(data: Record<string, unknown>, frameId: number, overallFrameId: number, sessionTime: number): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const lapDataArray = data.lapData as Array<Record<string, unknown>> | undefined
  if (!lapDataArray) return

  let hasUpdates = false

  for (const lap of lapDataArray) {
    const ci = lap.carIndex as number
    const s = carState.get(ci) ?? newMergedState()
    s.position = (lap.carPosition as number) ?? s.position
    s.lapNumber = (lap.currentLapNum as number) ?? s.lapNumber
    s.lapDistance = (lap.lapDistance as number) ?? s.lapDistance
    s.totalDistance = (lap.totalDistance as number) ?? s.totalDistance
    s.currentLapInvalid = (lap.currentLapInvalid as number) ?? s.currentLapInvalid
    s.sector = (lap.sector as number) ?? s.sector
    s.pitStatus = (lap.pitStatus as number) ?? s.pitStatus
    carState.set(ci, s)

    if (lap.currentLapNum !== 0) hasUpdates = true

    const lapNum = lap.currentLapNum as number
    const lapTime = lap.lastLapTimeInMS as number
    if (lapTime === 0 || lapNum === 0) continue

    sendToWorker({
      type: 'lap',
      data: {
        car_index: ci,
        lap_number: lapNum,
        lap_time_ms: lapTime,
        sector1_ms: combineSector(lap.sector1TimeMinutesPart as number, lap.sector1TimeMSPart as number),
        sector2_ms: combineSector(lap.sector2TimeMinutesPart as number, lap.sector2TimeMSPart as number),
        sector3_ms: combineSector(lap.sector3TimeMinutesPart as number, lap.sector3TimeMSPart as number),
        valid: lap.currentLapInvalid === 0 ? 1 : 0,
      },
    })

    if (ci === 0) {
      raceAssistantEngine.recordLap(lapNum, lapTime, 0, 0)
    }
  }

  if (hasUpdates) {
    pushFrame(frameId, overallFrameId, sessionTime)
  }
}

function handleEvent(data: Record<string, unknown>, sessionTime: number): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const eventStringCode = data.eventStringCode as string
  const details = data.details as Record<string, unknown>

  sendToWorker({
    type: 'event',
    data: {
      event_type: eventStringCode ?? '',
      event_code: eventStringCode ?? '',
      frame_id: 0,
      session_time: sessionTime,
      details_json: JSON.stringify(details ?? {}),
    },
  })

  if (eventStringCode === 'SEND') {
    sessionManager.endSession('finished')
    resetCarState()
  }

  if (eventStringCode === 'SSTA') {
    resetCarState()
  }

  const win = getWindow()
  if (win && !win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.EVENT_OCCURRED, {
      eventType: eventStringCode,
      eventCode: eventStringCode,
      sessionTime,
      details,
    })
  }
}

function handleParticipants(data: Record<string, unknown>): void {
  const participants = data.participants as Array<Record<string, unknown>> | undefined
  if (!participants) return

  for (const p of participants) {
    if (p.raceNumber === 0) continue
    console.log(`[participants] #${p.raceNumber} ${p.name} (team=${p.teamId}, driver=${p.driverId})`)
  }
}

function handleCarSetups(data: Record<string, unknown>, _sessionTime: number): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const setups = data.carSetups as Array<Record<string, unknown>> | undefined
  if (!setups) return

  for (const s of setups) {
    sendToWorker({
      type: 'setup',
      data: {
        car_index: s.carIndex,
        frame_id: 0,
        session_time: _sessionTime,
        front_wing: s.frontWing,
        rear_wing: s.rearWing,
        on_throttle_diff: s.onThrottle,
        off_throttle_diff: s.offThrottle,
        front_camber: s.frontCamber,
        rear_camber: s.rearCamber,
        front_toe: s.frontToe,
        rear_toe: s.rearToe,
        front_suspension: s.frontSuspension,
        rear_suspension: s.rearSuspension,
        front_anti_roll_bar: s.frontAntiRollBar,
        rear_anti_roll_bar: s.rearAntiRollBar,
        front_suspension_height: s.frontSuspensionHeight,
        rear_suspension_height: s.rearSuspensionHeight,
        brake_pressure: s.brakePressure,
        brake_bias: s.brakeBias,
        engine_braking: s.engineBraking,
        rear_left_tyre_pressure: s.rearLeftTyrePressure,
        rear_right_tyre_pressure: s.rearRightTyrePressure,
        front_left_tyre_pressure: s.frontLeftTyrePressure,
        front_right_tyre_pressure: s.frontRightTyrePressure,
        ballast: s.ballast,
        fuel_load: s.fuelLoad,
      },
    })
  }
}

function handleFinalClassification(_data: Record<string, unknown>): void {
}

function handleSessionHistory(_data: Record<string, unknown>): void {
}

function handleTyreSets(_data: Record<string, unknown>): void {
}

function combineSector(minutesPart: number, msPart: number): number {
  return (minutesPart * 60000) + msPart
}
