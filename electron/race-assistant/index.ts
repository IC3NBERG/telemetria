import { BrowserWindow } from 'electron'
import { IPC_CHANNELS, type RaceAssistantAdvice, type BatchTelemetryFrame, type SessionMeta } from '../../shared/types'
import { analyzeStrategy } from './engine'

export class RaceAssistantEngine {
  private intervalId: ReturnType<typeof setInterval> | null = null
  private window: BrowserWindow | null = null
  private player: (BatchTelemetryFrame['cars'][0] & {}) | null = null
  private meta: SessionMeta | null = null
  private allCars: Map<number, BatchTelemetryFrame['cars'][0]> = new Map()
  private lapHistory: Array<{ lap: number; lapTimeMs: number; tyreWear: number; fuelUsed: number }> = []
  private lastAdviceHash: string = ''

  setWindow(win: BrowserWindow) {
    this.window = win
  }

  private get win(): BrowserWindow | null {
    return this.window ?? BrowserWindow.getAllWindows()[0] ?? null
  }

  feed(frame: BatchTelemetryFrame) {
    for (const car of frame.cars) {
      this.allCars.set(car.carIndex, car)
      if (car.carIndex === 0) this.player = car
    }
    if (frame.sessionMeta) this.meta = frame.sessionMeta
  }

  recordLap(lap: number, lapTimeMs: number, _tyreWear: number, _fuelUsed: number) {
    const wear = this.player ? Math.max(...this.player.tyreWear) : _tyreWear
    const fuel = this.player ? this.player.fuelInTank : _fuelUsed
    this.lapHistory.push({ lap, lapTimeMs, tyreWear: wear, fuelUsed: fuel })
    if (this.lapHistory.length > 100) this.lapHistory.shift()
  }

  start() {
    if (this.intervalId) return
    this.intervalId = setInterval(() => this.tick(), 1000)
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }

  reset() {
    this.player = null
    this.meta = null
    this.allCars.clear()
    this.lapHistory = []
    this.lastAdviceHash = ''
  }

  private computeAdvice(): RaceAssistantAdvice[] {
    if (!this.player || !this.meta) return []

    const p = this.player
    const m = this.meta

    const opponentList = Array.from(this.allCars.values())
      .filter((c) => c.carIndex !== 0)
      .map((c) => ({
        carIndex: c.carIndex,
        position: c.position,
        gapToPlayer: 0,
        gapToLeader: 0,
        lastLapTime: 0,
      }))

    return analyzeStrategy({
      race: {
        sessionId: null,
        sessionType: m.sessionType,
        totalLaps: m.totalLaps,
        currentLap: p.lapNumber,
        position: p.position,
        airTemp: m.airTemp,
        trackTemp: m.trackTemp,
        weather: m.weather,
        safetyCarStatus: m.safetyCarStatus,
        pitStopWindowIdealLap: m.pitStopWindowIdealLap,
        pitStopWindowLatestLap: m.pitStopWindowLatestLap,
      },
      player: {
        fuelInTank: p.fuelInTank,
        fuelRemainingLaps: p.fuelRemainingLaps,
        fuelCapacity: 110,
        ersStoreEnergy: p.ersStoreEnergy,
        ersDeployMode: p.ersDeployMode,
        tyreCompound: p.tyreCompound,
        tyreCompoundVisual: p.tyreCompoundVisual,
        tyresAgeLaps: p.tyresAgeLaps,
        tyreWear: p.tyreWear,
        tyreSurfaceTemp: p.tyreSurfaceTemp,
        tyreInnerTemp: p.tyreInnerTemp,
        floorDamage: p.floorDamage,
        diffuserDamage: p.diffuserDamage,
        sidepodDamage: p.sidepodDamage,
        engineDamage: p.engineDamage,
        gearBoxDamage: p.gearBoxDamage,
        frontWingDamage: p.frontWingDamage,
        rearWingDamage: p.rearWingDamage,
        drsFault: 0,
        ersFault: 0,
        engineBlown: 0,
        engineSeized: 0,
        vehicleFiaFlags: p.vehicleFiaFlags,
      },
      opponents: opponentList,
      lapHistory: this.lapHistory,
    })
  }

  feedNow() {
    const advice = this.computeAdvice()
    const hash = JSON.stringify(advice)
    if (hash === this.lastAdviceHash) return
    this.lastAdviceHash = hash

    const w = this.win
    if (w && !w.isDestroyed()) {
      w.webContents.send(IPC_CHANNELS.ADVICE, advice)
    }
  }

  private tick() {
    const w = this.win
    if (!w || w.isDestroyed() || !this.player || !this.meta) return

    const advice = this.computeAdvice()
    const hash = JSON.stringify(advice)
    if (hash === this.lastAdviceHash) return
    this.lastAdviceHash = hash

    w.webContents.send(IPC_CHANNELS.ADVICE, advice)
  }
}
