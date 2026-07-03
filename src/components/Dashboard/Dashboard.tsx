import { LiveTelemetry } from '../LiveTelemetry/LiveTelemetry'
import { useTelemetry } from '../../context/TelemetryContext'

export function Dashboard() {
  const { state } = useTelemetry()

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      overflow: 'hidden',
    }}>
      {state.live && (
        <div style={{
          display: 'flex',
          gap: '8px',
          fontSize: '10px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-secondary)',
          padding: '6px 10px',
          background: 'var(--bg-card)',
          border: '1px solid var(--accent)',
          borderRadius: 'var(--radius-sm)',
        }}>
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>●</span>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {state.live.sessionTypeLabel}
          </span>
          {state.live.sessionMeta?.airTemp !== undefined && (
            <>
              <span>Air: {state.live.sessionMeta.airTemp}°C</span>
              <span>Track: {state.live.sessionMeta.trackTemp}°C</span>
            </>
          )}
          {state.live.sessionMeta && (
            <span>
              Track: {state.live.sessionMeta.trackId}
            </span>
          )}
        </div>
      )}

      <LiveTelemetry />
    </div>
  )
}
