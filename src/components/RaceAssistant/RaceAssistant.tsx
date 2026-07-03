import { useCarData, useHistory } from '../../hooks/useTelemetry'
import { useTelemetry } from '../../context/TelemetryContext'
import { getTyreName } from '../../../shared/tyres'
import type { RaceAssistantAdvice } from '../../../shared/types'

export function RaceAssistant() {
  const { car, meta, connected } = useCarData(0)
  const { state } = useTelemetry()
  const history = useHistory()
  const advice = state.live?.advice ?? []

  if (!connected || !car) {
    return (
      <div style={{
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono)',
        fontSize: '11px',
      }}>
        Waiting for telemetry...
      </div>
    )
  }

  const avgWear = car.tyreWear.reduce((a, b) => a + b, 0) / 4

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      height: '100%',
      overflow: 'auto',
      padding: '4px',
    }}>
      <div style={{
        fontSize: '10px',
        fontFamily: 'var(--font-mono)',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        color: 'var(--text-muted)',
        padding: '0 4px 4px 4px',
        borderBottom: '1px solid var(--border)',
      }}>
        Race Assistant
      </div>

      {advice.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {advice.map((a, i) => (
            <AdviceCard key={`${a.type}-${i}`} advice={a} />
          ))}
        </div>
      )}

      <StatusSection title="Tyre Status">
        <StatusRow label="Compound" value={getTyreName(car.tyreCompoundVisual)} />
        <StatusRow label="Age" value={`${car.tyresAgeLaps} laps`} />
        <StatusRow label="Avg Wear" value={`${avgWear.toFixed(1)}%`} color={avgWear > 70 ? 'var(--accent-yellow)' : avgWear > 50 ? 'var(--accent)' : 'var(--accent-green)'} />
        {/* Wheel order from game: RL=0, RR=1, FL=2, FR=3 */}
        <StatusRow label="FL" value={`${(car.tyreInnerTemp[2] ?? 0).toFixed(0)}°C / ${(car.tyreWear[2] ?? 0).toFixed(1)}%`} />
        <StatusRow label="FR" value={`${(car.tyreInnerTemp[3] ?? 0).toFixed(0)}°C / ${(car.tyreWear[3] ?? 0).toFixed(1)}%`} />
        <StatusRow label="RL" value={`${(car.tyreInnerTemp[0] ?? 0).toFixed(0)}°C / ${(car.tyreWear[0] ?? 0).toFixed(1)}%`} />
        <StatusRow label="RR" value={`${(car.tyreInnerTemp[1] ?? 0).toFixed(0)}°C / ${(car.tyreWear[1] ?? 0).toFixed(1)}%`} />
      </StatusSection>

      <StatusSection title="Fuel & ERS">
        <StatusRow label="Fuel" value={`${car.fuelInTank.toFixed(1)} kg`} />
        <StatusRow label="Fuel Laps" value={`${car.fuelRemainingLaps.toFixed(1)} laps`} />
        <StatusRow label="ERS" value={`${(car.ersStoreEnergy / 1000000).toFixed(2)} MJ`} />
        <StatusRow label="ERS Mode" value={String(car.ersDeployMode)} />
      </StatusSection>

      <StatusSection title="Damage">
        <StatusRow label="Floor" value={`${car.floorDamage}%`} color={car.floorDamage > 25 ? 'var(--accent-yellow)' : undefined} />
        <StatusRow label="Diffuser" value={`${car.diffuserDamage}%`} />
        <StatusRow label="Engine" value={`${car.engineDamage}%`} color={car.engineDamage > 50 ? 'var(--accent)' : undefined} />
        <StatusRow label="Gearbox" value={`${car.gearBoxDamage}%`} />
        <StatusRow label="Front Wing" value={`${car.frontWingDamage}%`} />
        <StatusRow label="Rear Wing" value={`${car.rearWingDamage}%`} />
      </StatusSection>

      {history.length >= 5 && (
        <StatusSection title="Stint Analysis">
          <StatusRow label="Laps on stint" value={`${car.tyresAgeLaps}`} />
          <StatusRow label="Avg lap" value={`${(history.reduce((s, h) => s + h.speed, 0) / history.length).toFixed(0)} km/h`} />
          <StatusRow label="History pts" value={`${history.length}`} />
        </StatusSection>
      )}
    </div>
  )
}

function AdviceCard({ advice }: { advice: RaceAssistantAdvice }) {
  const bgColor = advice.severity === 'critical' ? 'rgba(232, 16, 45, 0.15)'
    : advice.severity === 'warning' ? 'rgba(255, 184, 0, 0.12)'
    : 'rgba(0, 168, 255, 0.1)'
  const borderColor = advice.severity === 'critical' ? 'var(--accent)'
    : advice.severity === 'warning' ? 'var(--accent-yellow)'
    : 'var(--accent-blue)'

  return (
    <div style={{
      background: bgColor,
      border: `1px solid ${borderColor}`,
      borderRadius: 'var(--radius-sm)',
      padding: '8px 10px',
    }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 600,
        fontFamily: 'var(--font-mono)',
        color: borderColor,
        marginBottom: '2px',
      }}>
        {advice.message}
      </div>
      <div style={{
        fontSize: '9px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--text-secondary)',
        lineHeight: 1.3,
      }}>
        {advice.detail}
      </div>
    </div>
  )
}

function StatusSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '8px 10px',
    }}>
      <div style={{
        fontSize: '9px',
        fontFamily: 'var(--font-mono)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        color: 'var(--text-muted)',
        marginBottom: '6px',
      }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {children}
      </div>
    </div>
  )
}

function StatusRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: '10px',
      fontFamily: 'var(--font-mono)',
    }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ color: color ?? 'var(--text-primary)', fontWeight: 500 }}>{value}</span>
    </div>
  )
}
