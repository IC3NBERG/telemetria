import { startListener, getLastError } from './udp-listener'
import { rendererStream, raceAssistantEngine } from './main'
import { sessionManager } from './session/manager'
import { sendToWorker } from './ipc/handlers'
import { parsePacket, PACKET_NAMES } from './packet-parser'
import type { ParsedPacket } from './packet-parser/types'
import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, CarTelemetrySnapshot } from '../shared/types'

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getAllWindows()[0] ?? null
}

let packetCallback: ((buffer: Buffer, packetId: number) => void) | null = null

function createPacketCallback(buffer: Buffer, packetId: number): void {
  const sessionUID = buffer.readBigUInt64LE(6).toString()
  const frameId = buffer.readUInt32LE(18)
  const overallFrameId = buffer.readUInt32LE(22)
  const sessionTime = buffer.readFloatLE(14)

  const parsed = parsePacket(buffer, packetId)
  if (!parsed) return

  console.log('Received packetId:', parsed.header.packetId, 'type:', PACKET_NAMES[parsed.header.packetId] ?? 'unknown')

  route(parsed, frameId, overallFrameId, sessionTime, sessionUID)
}

export function getPacketCallback(): ((buffer: Buffer, packetId: number) => void) | null {
  if (!packetCallback) {
    packetCallback = createPacketCallback
  }
  return packetCallback
}

export async function registerPacketProcessing(): Promise<void> {
  packetCallback = createPacketCallback
  try {
    await startListener(packetCallback)
  } catch (err) {
    console.error('[packet-router] failed to start UDP listener:', err)
    packetCallback = null
  }
}

function route(
  parsed: ParsedPacket,
  frameId: number,
  overallFrameId: number,
  sessionTime: number,
  sessionUID: string,
): void {
  const pid = parsed.header.packetId
  const data = parsed.data as Record<string, unknown>

  const playerCarIndex = parsed.header.playerCarIndex

  switch (pid) {
    case 0:
      handleMotion(data, frameId, overallFrameId, sessionTime, playerCarIndex)
      break
    case 1:
      handleSession(data, frameId, sessionTime, sessionUID)
      break
    case 2:
      handleLapData(data)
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
      handleCarTelemetry(data, frameId, overallFrameId, sessionTime, sessionUID)
      break
    case 7:
      handleCarStatus(data, frameId, overallFrameId, sessionTime, sessionUID)
      break
    case 8:
      handleFinalClassification(data)
      break
    case 10:
      handleCarDamage(data, frameId, overallFrameId, sessionTime, sessionUID)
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

function handleSession(data: Record<string, unknown>, frameId: number, sessionTime: number, sessionUID: string): void {
  if (sessionUID !== sessionManager.getCurrentSessionUID()) {
    raceAssistantEngine.reset()
  }
  sessionManager.handleSessionPacket(data, frameId, sessionTime, sessionUID)
}

function handleCarTelemetry(
  data: Record<string, unknown>,
  frameId: number,
  overallFrameId: number,
  sessionTime: number,
  sessionUID: string,
): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const telemetry = data.carTelemetryData as Array<Record<string, unknown>> | undefined
  if (!telemetry) return

  const snapshots: CarTelemetrySnapshot[] = []

  for (const car of telemetry) {
    const ci = car.carIndex as number
    const brakesTemp = car.brakesTemperature as number[]
    const surfTemp = car.tyresSurfaceTemperature as number[]
    const innerTemp = car.tyresInnerTemperature as number[]
    const pressure = car.tyresPressure as number[]
    const surfaceType = car.surfaceType as number[]

    const row: Record<string, unknown> = {
      frame_id: frameId,
      overall_frame_id: overallFrameId,
      session_time: sessionTime,
      car_index: ci,
      speed: car.speed,
      throttle: car.throttle,
      brake: car.brake,
      steer: car.steer,
      gear: car.gear,
      rpm: car.engineRPM,
      drs: car.drs,
      brake_temp_rl: brakesTemp?.[0] ?? 0,
      brake_temp_rr: brakesTemp?.[1] ?? 0,
      brake_temp_fl: brakesTemp?.[2] ?? 0,
      brake_temp_fr: brakesTemp?.[3] ?? 0,
      tyre_surface_temp_rl: surfTemp?.[0] ?? 0,
      tyre_surface_temp_rr: surfTemp?.[1] ?? 0,
      tyre_surface_temp_fl: surfTemp?.[2] ?? 0,
      tyre_surface_temp_fr: surfTemp?.[3] ?? 0,
      tyre_inner_temp_rl: innerTemp?.[0] ?? 0,
      tyre_inner_temp_rr: innerTemp?.[1] ?? 0,
      tyre_inner_temp_fl: innerTemp?.[2] ?? 0,
      tyre_inner_temp_fr: innerTemp?.[3] ?? 0,
      tyre_pressure_rl: pressure?.[0] ?? 0,
      tyre_pressure_rr: pressure?.[1] ?? 0,
      tyre_pressure_fl: pressure?.[2] ?? 0,
      tyre_pressure_fr: pressure?.[3] ?? 0,
    }

    sendToWorker({ type: 'telemetry', data: row })

    snapshots.push({
      carIndex: ci,
      speed: car.speed as number,
      throttle: car.throttle as number,
      brake: car.brake as number,
      steer: car.steer as number,
      gear: car.gear as number,
      rpm: car.engineRPM as number,
      drs: car.drs as number,
      worldPosX: 0,
      worldPosY: 0,
      worldPosZ: 0,
      gForceLateral: 0,
      gForceLongitudinal: 0,
      brakeTemp: [(brakesTemp?.[0] ?? 0) as number, (brakesTemp?.[1] ?? 0) as number, (brakesTemp?.[2] ?? 0) as number, (brakesTemp?.[3] ?? 0) as number],
      tyreSurfaceTemp: [(surfTemp?.[0] ?? 0) as number, (surfTemp?.[1] ?? 0) as number, (surfTemp?.[2] ?? 0) as number, (surfTemp?.[3] ?? 0) as number],
      tyreInnerTemp: [(innerTemp?.[0] ?? 0) as number, (innerTemp?.[1] ?? 0) as number, (innerTemp?.[2] ?? 0) as number, (innerTemp?.[3] ?? 0) as number],
      tyrePressure: [(pressure?.[0] ?? 0) as number, (pressure?.[1] ?? 0) as number, (pressure?.[2] ?? 0) as number, (pressure?.[3] ?? 0) as number],
      tyreWear: [0, 0, 0, 0],
      tyreDamage: [0, 0, 0, 0],
      tyresAgeLaps: 0,
      tyreCompound: 0,
      tyreCompoundVisual: 0,
      fuelInTank: 0,
      fuelRemainingLaps: 0,
      ersStoreEnergy: 0,
      ersDeployMode: 0,
      position: 0,
      lapNumber: 0,
      lapDistance: 0,
      totalDistance: 0,
      currentLapInvalid: 0,
      sector: 0,
      pitStatus: 0,
      drsAllowed: 0,
      vehicleFiaFlags: 0,
      floorDamage: 0,
      diffuserDamage: 0,
      sidepodDamage: 0,
      engineDamage: 0,
      gearBoxDamage: 0,
      frontWingDamage: 0,
      rearWingDamage: 0,
    })
  }

  const sessionMeta = sessionManager.getSessionMeta()
  const meta = sessionMeta
    ? {
        sessionType: (sessionMeta.session_type as number) ?? 0,
        sessionTypeLabel: (sessionMeta.session_type_label as string) ?? '',
        trackId: (sessionMeta.track_id as number) ?? -1,
        trackLength: (sessionMeta.track_length as number) ?? 0,
        weather: (sessionMeta.weather as number) ?? 0,
        airTemp: (sessionMeta.air_temp as number) ?? 0,
        trackTemp: (sessionMeta.track_temp as number) ?? 0,
        totalLaps: (sessionMeta.total_laps as number) ?? 0,
        sessionTimeLeft: (sessionMeta.session_duration as number) ?? 0,
        sessionDuration: (sessionMeta.session_duration as number) ?? 0,
        safetyCarStatus: (sessionMeta.safety_car_status as number) ?? 0,
        formula: (sessionMeta.formula as number) ?? 0,
        networkGame: (sessionMeta.network_game as number) ?? 0,
        seasonLinkIdentifier: 0,
        weekendLinkIdentifier: 0,
        sessionLinkIdentifier: 0,
        pitStopWindowIdealLap: 0,
        pitStopWindowLatestLap: 0,
      }
    : null

  const frame = {
    sessionUID,
    frameId,
    overallFrameId,
    sessionTime,
    cars: snapshots,
    sessionMeta: meta,
  }

  rendererStream.push(frame)
  raceAssistantEngine.feed(frame)
}

function handleCarStatus(
  data: Record<string, unknown>,
  frameId: number,
  overallFrameId: number,
  sessionTime: number,
  sessionUID: string,
): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const statusData = data.carStatusData as Array<Record<string, unknown>> | undefined
  if (!statusData) return

  for (const car of statusData) {
    sendToWorker({
      type: 'telemetry',
      data: {
        frame_id: frameId,
        overall_frame_id: overallFrameId,
        session_time: sessionTime,
        car_index: car.carIndex,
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
  sessionUID: string,
): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const damageData = data.carDamageData as Array<Record<string, unknown>> | undefined
  if (!damageData) return

  let hasChanges = false
  for (const car of damageData) {
    const wear = car.tyresWear as number[]
    const damage = car.tyresDamage as number[]
    const blisters = car.tyreBlisters as number[]

    sendToWorker({
      type: 'telemetry',
      data: {
        frame_id: frameId,
        overall_frame_id: overallFrameId,
        session_time: sessionTime,
        car_index: car.carIndex,
        tyre_wear_rl: wear?.[0] ?? 0,
        tyre_wear_rr: wear?.[1] ?? 0,
        tyre_wear_fl: wear?.[2] ?? 0,
        tyre_wear_fr: wear?.[3] ?? 0,
        tyre_damage_rl: damage?.[0] ?? 0,
        tyre_damage_rr: damage?.[1] ?? 0,
        tyre_damage_fl: damage?.[2] ?? 0,
        tyre_damage_fr: damage?.[3] ?? 0,
        floor_damage: car.floorDamage,
        diffuser_damage: car.diffuserDamage,
        sidepod_damage: car.sidepodDamage,
        engine_damage: car.engineDamage,
        gear_box_damage: car.gearBoxDamage,
        front_wing_damage: car.frontLeftWingDamage,
        rear_wing_damage: car.rearWingDamage,
      },
    })

    if ((car.carIndex as number) === 0) hasChanges = true
  }

  if (hasChanges) raceAssistantEngine.feedNow()
}

function handleMotion(data: Record<string, unknown>, frameId: number, overallFrameId: number, sessionTime: number, playerCarIndex: number): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const cars = data.carMotionData as Array<Record<string, unknown>> | undefined
  if (!cars) return

  if (playerCarIndex < 0 || playerCarIndex >= cars.length) return

  const player = cars[playerCarIndex]
  sendToWorker({
    type: 'telemetry',
    data: {
      frame_id: frameId,
      overall_frame_id: overallFrameId,
      session_time: sessionTime,
      car_index: playerCarIndex,
      world_pos_x: player.worldPositionX,
      world_pos_y: player.worldPositionY,
      world_pos_z: player.worldPositionZ,
      g_force_lateral: player.gForceLateral,
      g_force_longitudinal: player.gForceLongitudinal,
    },
  })
}

function handleLapData(data: Record<string, unknown>): void {
  const sessionId = sessionManager.getCurrentSessionId()
  if (sessionId === null) return

  const lapData = data.lapData as Array<Record<string, unknown>> | undefined
  if (!lapData) return

  for (const lap of lapData) {
    const lapNum = lap.currentLapNum as number
    const lapTime = lap.lastLapTimeInMS as number
    if (lapTime === 0 || lapNum === 0) continue

    sendToWorker({
      type: 'lap',
      data: {
        car_index: lap.carIndex,
        lap_number: lapNum,
        lap_time_ms: lapTime,
        sector1_ms: combineSector(lap.sector1TimeMinutesPart as number, lap.sector1TimeMSPart as number),
        sector2_ms: combineSector(lap.sector2TimeMinutesPart as number, lap.sector2TimeMSPart as number),
        sector3_ms: combineSector(lap.sector3TimeMinutesPart as number, lap.sector3TimeMSPart as number),
        valid: lap.currentLapInvalid === 0 ? 1 : 0,
      },
    })

    if ((lap.carIndex as number) === 0) {
      raceAssistantEngine.recordLap(lapNum, lapTime, 0, 0)
    }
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
