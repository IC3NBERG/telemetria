import { useTelemetry } from '../context/TelemetryContext'

export function useCarData(carIndex = 0) {
  const { state } = useTelemetry()
  const car = state.live?.allCars.get(carIndex) ?? null
  const meta = state.live?.sessionMeta ?? null
  return { car, meta, connected: state.connected }
}

export function useLiveFrame() {
  const { state } = useTelemetry()
  return state.live?.latestFrame ?? null
}

export function useSessionMeta() {
  const { state } = useTelemetry()
  return state.live?.sessionMeta ?? null
}

export function useHistory() {
  const { state } = useTelemetry()
  return state.live?.history ?? []
}

export function useAllCars() {
  const { state } = useTelemetry()
  return state.live?.allCars ?? new Map()
}
