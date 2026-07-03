import type { RaceAssistantAdvice } from '../../shared/types'

interface RaceState {
  sessionId: number | null
  sessionType: number
  totalLaps: number
  currentLap: number
  position: number
  airTemp: number
  trackTemp: number
  weather: number
  safetyCarStatus: number
  pitStopWindowIdealLap: number
  pitStopWindowLatestLap: number
}

interface CarState {
  fuelInTank: number
  fuelRemainingLaps: number
  fuelCapacity: number
  ersStoreEnergy: number
  ersDeployMode: number
  tyreCompound: number
  tyreCompoundVisual: number
  tyresAgeLaps: number
  tyreWear: [number, number, number, number]
  tyreSurfaceTemp: [number, number, number, number]
  tyreInnerTemp: [number, number, number, number]
  floorDamage: number
  diffuserDamage: number
  sidepodDamage: number
  engineDamage: number
  gearBoxDamage: number
  frontWingDamage: number
  rearWingDamage: number
  drsFault: number
  ersFault: number
  engineBlown: number
  engineSeized: number
  vehicleFiaFlags: number
}

interface OpponentState {
  carIndex: number
  position: number
  gapToPlayer: number
  gapToLeader: number
  lastLapTime: number
}

interface StrategyInput {
  race: RaceState
  player: CarState
  opponents: OpponentState[]
  lapHistory: Array<{ lap: number; lapTimeMs: number; tyreWear: number; fuelUsed: number }>
}

const TYRE_WEAR_PER_LAP_THRESHOLD = 3.0
const TYRE_WEAR_CRITICAL = 85
const TYRE_WEAR_WARNING = 70
const FUEL_WARNING_MARGIN_LAPS = 3
const DAMAGE_WARNING_THRESHOLD = 25
const UNDERCUT_GAP_THRESHOLD = 2.0
const OVERCUT_GAP_THRESHOLD = 1.5

const TYRE_COMPOUND_NAMES: Record<number, string> = {
  16: 'C5 (Soft)', 17: 'C4 (Medium)', 18: 'C3 (Hard)',
  19: 'C2 (Hard+)', 20: 'C1 (Hard++)', 21: 'C0 (Hard+++)',
  7: 'Inter', 8: 'Wet',
  9: 'Classic Dry', 10: 'Classic Wet',
  11: 'F2 Super Soft', 12: 'F2 Soft', 13: 'F2 Medium', 14: 'F2 Hard', 15: 'F2 Wet',
}

export function getTyreName(compound: number): string {
  return TYRE_COMPOUND_NAMES[compound] ?? `Compound ${compound}`
}

export function analyzeStrategy(input: StrategyInput): RaceAssistantAdvice[] {
  const advice: RaceAssistantAdvice[] = []
  const { race, player, opponents, lapHistory } = input

  if (race.sessionType < 16 || race.totalLaps === 0) return advice

  analyseFuel(player, race.totalLaps - race.currentLap, advice)
  analyseTyreDegradation(player, lapHistory, advice)
  analysePitWindow(race, advice)
  analyseUndercutOvercut(race, player, opponents, advice)
  analyseDamage(player, advice)
  analyseFIAFlags(player, advice)

  return advice
}

function analyseFuel(player: CarState, lapsRemaining: number, advice: RaceAssistantAdvice[]): void {
  if (player.fuelRemainingLaps <= 0 || player.fuelInTank <= 0) return

  if (player.fuelRemainingLaps < lapsRemaining) {
    const severity = player.fuelRemainingLaps < lapsRemaining - FUEL_WARNING_MARGIN_LAPS ? 'critical' : 'warning'
    advice.push({
      type: 'fuel_warning',
      severity,
      message: `Fuel: ${player.fuelRemainingLaps.toFixed(1)} laps remaining`,
      detail: `Need ${lapsRemaining} laps. ${
        severity === 'critical'
          ? 'CRITICAL — will not finish without fuel saving or pit stop.'
          : 'Consider lifting and coasting to extend fuel.'
      }`,
      lapNumber: 0,
    })
  } else {
    const surplus = player.fuelRemainingLaps - lapsRemaining
    if (surplus > 5) {
      advice.push({
        type: 'fuel_warning',
        severity: 'info',
        message: `Fuel: ${player.fuelRemainingLaps.toFixed(1)} laps (+${surplus.toFixed(1)} surplus)`,
        detail: 'Fuel load is comfortable. Consider running rich mix for overtaking.',
        lapNumber: 0,
      })
    }
  }
}

function analyseTyreDegradation(player: CarState, lapHistory: StrategyInput['lapHistory'], advice: RaceAssistantAdvice[]): void {
  if (player.tyresAgeLaps < 3) return

  const maxWear = Math.max(...player.tyreWear)
  if (maxWear > TYRE_WEAR_CRITICAL) {
    advice.push({
      type: 'tyre_warning',
      severity: 'critical',
      message: `Tyre wear critical: ${maxWear.toFixed(1)}%`,
      detail: `${getTyreName(player.tyreCompoundVisual)} — maximum wear on one axle. Pit immediately or risk puncture.`,
      lapNumber: 0,
    })
  } else if (maxWear > TYRE_WEAR_WARNING) {
    advice.push({
      type: 'tyre_warning',
      severity: 'warning',
      message: `Tyre wear elevated: ${maxWear.toFixed(1)}%`,
      detail: `${getTyreName(player.tyreCompoundVisual)} — ${player.tyresAgeLaps} laps old. Monitor degradation rate.`,
      lapNumber: 0,
    })
  }

  const avgTemp = player.tyreInnerTemp.reduce((a, b) => a + b, 0) / 4
  if (avgTemp > 120) {
    advice.push({
      type: 'tyre_warning',
      severity: 'warning',
      message: `Tyre temperature high: ${Math.round(avgTemp)}°C`,
      detail: 'Tyres overheating. Consider adjusting camber or tyre pressures in next pit stop.',
      lapNumber: 0,
    })
  }

  if (lapHistory.length >= 3) {
    const recent = lapHistory.slice(-3)
    const wearRate = (recent[recent.length - 1].tyreWear - recent[0].tyreWear) / recent.length
    if (wearRate > TYRE_WEAR_PER_LAP_THRESHOLD) {
      const lapsUntilCritical = (TYRE_WEAR_CRITICAL - maxWear) / wearRate
      advice.push({
        type: 'tyre_warning',
        severity: 'info',
        message: `Degradation rate: ${wearRate.toFixed(1)}%/lap`,
        detail: `At current rate, tyres will hit critical in ~${Math.round(lapsUntilCritical)} laps.`,
        lapNumber: 0,
      })
    }
  }
}

function analysePitWindow(race: RaceState, advice: RaceAssistantAdvice[]): void {
  if (race.pitStopWindowIdealLap === 0 && race.pitStopWindowLatestLap === 0) return

  if (race.currentLap > 0 && race.currentLap < race.pitStopWindowIdealLap) {
    const lapsUntilIdeal = race.pitStopWindowIdealLap - race.currentLap
    advice.push({
      type: 'pit_strategy',
      severity: 'info',
      message: `Pit window opens in ${lapsUntilIdeal} laps`,
      detail: `Ideal lap: ${race.pitStopWindowIdealLap} | Latest: ${race.pitStopWindowLatestLap}`,
      lapNumber: 0,
    })
  } else if (race.currentLap >= race.pitStopWindowIdealLap && race.currentLap <= race.pitStopWindowLatestLap) {
    advice.push({
      type: 'pit_strategy',
      severity: 'info',
      message: `Pit window OPEN (lap ${race.currentLap}/${race.pitStopWindowLatestLap})`,
      detail: 'Now is the optimal time to pit for the current strategy.',
      lapNumber: 0,
    })
  } else if (race.currentLap > race.pitStopWindowLatestLap) {
    advice.push({
      type: 'pit_strategy',
      severity: 'warning',
      message: `Pit window PASSED (was ${race.pitStopWindowLatestLap})`,
      detail: 'Pitting now will cost additional time. Evaluate alternatives.',
      lapNumber: 0,
    })
  }
}

function analyseUndercutOvercut(race: RaceState, player: CarState, opponents: OpponentState[], advice: RaceAssistantAdvice[]): void {
  if (opponents.length === 0) return

  const carAhead = opponents.find((o) => o.position === race.position - 1)
  if (carAhead && carAhead.gapToPlayer > 0 && carAhead.gapToPlayer < UNDERCUT_GAP_THRESHOLD) {
    advice.push({
      type: 'undercut',
      severity: 'info',
      message: `Undercut window: ${carAhead.gapToPlayer.toFixed(2)}s ahead`,
      detail: `Car P${carAhead.position} is within undercut range. Pitting this lap could gain position.`,
      lapNumber: 0,
    })
  }

  const carBehind = opponents.find((o) => o.position === race.position + 1)
  if (carBehind && carBehind.gapToPlayer > 0 && carBehind.gapToPlayer < OVERCUT_GAP_THRESHOLD) {
    advice.push({
      type: 'overcut',
      severity: 'warning',
      message: `Overcut threat: ${carBehind.gapToPlayer.toFixed(2)}s behind`,
      detail: `Car P${carBehind.position} is close. Staying out may lose position if they undercut.`,
      lapNumber: 0,
    })
  }
}

function analyseDamage(player: CarState, advice: RaceAssistantAdvice[]): void {
  const damages: Array<{ name: string; value: number }> = [
    { name: 'Floor', value: player.floorDamage },
    { name: 'Diffuser', value: player.diffuserDamage },
    { name: 'Front wing', value: player.frontWingDamage },
    { name: 'Rear wing', value: player.rearWingDamage },
    { name: 'Engine', value: player.engineDamage },
    { name: 'Gearbox', value: player.gearBoxDamage },
  ]

  const critical = damages.filter((d) => d.value > DAMAGE_WARNING_THRESHOLD * 2)
  const warnings = damages.filter((d) => d.value > DAMAGE_WARNING_THRESHOLD && d.value <= DAMAGE_WARNING_THRESHOLD * 2)

  if (critical.length > 0) {
    advice.push({
      type: 'damage_warning',
      severity: 'critical',
      message: `Critical damage: ${critical.map((d) => `${d.name} ${d.value}%`).join(', ')}`,
      detail: 'Significant performance loss. Consider boxing for repairs or retiring.',
      lapNumber: 0,
    })
  }

  if (warnings.length > 0) {
    advice.push({
      type: 'damage_warning',
      severity: 'warning',
      message: `Damage: ${warnings.map((d) => `${d.name} ${d.value}%`).join(', ')}`,
      detail: 'Performance affected. Monitor in case of further incidents.',
      lapNumber: 0,
    })
  }

  if (player.engineBlown || player.engineSeized) {
    advice.push({
      type: 'damage_warning',
      severity: 'critical',
      message: player.engineSeized ? 'ENGINE SEIZED' : 'ENGINE BLOWN',
      detail: 'Engine failure imminent or occurred. Immediate retirement required.',
      lapNumber: 0,
    })
  }
}

function analyseFIAFlags(player: CarState, advice: RaceAssistantAdvice[]): void {
  if (player.vehicleFiaFlags === 3) {
    advice.push({
      type: 'damage_warning',
      severity: 'critical',
      message: 'YELLOW FLAG — be prepared to slow down',
      detail: 'Hazard ahead. Reduce speed and be ready to change direction.',
      lapNumber: 0,
    })
  }
}
