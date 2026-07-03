import { createContext, useContext, useReducer, useEffect, useRef, type ReactNode } from 'react'
import type { BatchTelemetryFrame, CarTelemetrySnapshot, SessionMeta, RaceAssistantAdvice } from '../../shared/types'

interface LiveSession {
  sessionId: number
  sessionTypeLabel: string
  sessionMeta: SessionMeta | null
  latestFrame: CarTelemetrySnapshot | null
  allCars: Map<number, CarTelemetrySnapshot>
  history: CarTelemetrySnapshot[]
  lastFrameId: number
  advice: RaceAssistantAdvice[]
}

interface TelemetryState {
  connected: boolean
  live: LiveSession | null
}

type TelemetryAction =
  | { type: 'CONNECTED' }
  | { type: 'DISCONNECTED' }
  | { type: 'SESSION_STARTED'; payload: { sessionId: number; sessionTypeLabel: string } }
  | { type: 'SESSION_ENDED' }
  | { type: 'SESSION_UPDATE'; payload: SessionMeta }
  | { type: 'TELEMETRY_BATCH'; payload: BatchTelemetryFrame[] }
  | { type: 'ADVICE'; payload: RaceAssistantAdvice[] }

function telemetryReducer(state: TelemetryState, action: TelemetryAction): TelemetryState {
  switch (action.type) {
    case 'CONNECTED':
      return { ...state, connected: true }

    case 'DISCONNECTED':
      return { ...state, connected: false }

    case 'SESSION_STARTED':
      return {
        ...state,
        connected: true,
        live: {
          sessionId: action.payload.sessionId,
          sessionTypeLabel: action.payload.sessionTypeLabel,
          sessionMeta: null,
          latestFrame: null,
          allCars: new Map(),
          history: [],
          lastFrameId: -1,
          advice: [],
        },
      }

    case 'SESSION_ENDED':
      return { ...state, live: null }

    case 'ADVICE':
      if (!state.live) return state
      return {
        ...state,
        live: { ...state.live, advice: action.payload },
      }

    case 'SESSION_UPDATE':
      if (!state.live) return state
      return {
        ...state,
        live: { ...state.live, sessionMeta: action.payload },
      }

    case 'TELEMETRY_BATCH': {
      if (!state.live) return state

      let latest: CarTelemetrySnapshot | null = state.live.latestFrame
      const allCars = new Map(state.live.allCars)
      const history = state.live.history
      let lastFrameId = state.live.lastFrameId
      let meta = state.live.sessionMeta

      for (const frame of action.payload) {
        if (frame.frameId <= lastFrameId) continue
        lastFrameId = frame.frameId

        for (const car of frame.cars) {
          allCars.set(car.carIndex, car)
          if (car.carIndex === 0) {
            latest = car
          }
        }

        if (frame.sessionMeta) {
          meta = frame.sessionMeta
        }
      }

      if (latest && history.length < 3000) {
        history.push(latest)
      }

      return {
        ...state,
        live: {
          sessionId: state.live.sessionId,
          sessionTypeLabel: state.live.sessionTypeLabel,
          sessionMeta: meta,
          latestFrame: latest,
          allCars,
          history,
          lastFrameId,
          advice: state.live.advice,
        },
      }
    }

    default:
      return state
  }
}

const initialState: TelemetryState = {
  connected: false,
  live: null,
}

const TelemetryContext = createContext<{
  state: TelemetryState
  dispatch: React.Dispatch<TelemetryAction>
}>({ state: initialState, dispatch: () => {} })

export function TelemetryProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(telemetryReducer, initialState)
  const unsubsRef = useRef<(() => void)[]>([])

  useEffect(() => {
    const api = window.telemetria
    if (!api) return

    const cleanups = [
      api.onTelemetryBatch((data) => {
        dispatch({ type: 'TELEMETRY_BATCH', payload: data as BatchTelemetryFrame[] })
      }),
      api.onSessionStarted((data) => {
        const d = data as { sessionId: number; sessionTypeLabel: string }
        dispatch({ type: 'SESSION_STARTED', payload: d })
      }),
      api.onSessionEnded(() => {
        dispatch({ type: 'SESSION_ENDED' })
      }),
      api.onSessionUpdate((data) => {
        dispatch({ type: 'SESSION_UPDATE', payload: data as SessionMeta })
      }),
      api.onAdvice((data) => {
        dispatch({ type: 'ADVICE', payload: data as RaceAssistantAdvice[] })
      }),
    ]

    unsubsRef.current = cleanups

    return () => {
      cleanups.forEach((fn) => fn())
    }
  }, [])

  return (
    <TelemetryContext.Provider value={{ state, dispatch }}>
      {children}
    </TelemetryContext.Provider>
  )
}

export function useTelemetry() {
  return useContext(TelemetryContext)
}
