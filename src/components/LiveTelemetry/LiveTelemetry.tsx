import { useCarData } from '../../hooks/useTelemetry'
import { Gauge, DigitalGauge } from './Gauge'
import { TyreWidget } from './TyreWidget'
import { InputGraph } from './InputGraph'
import { GearDisplay } from './GearDisplay'

export function LiveTelemetry() {
  const { car, meta, connected } = useCarData(0)

  if (!connected) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono)',
        fontSize: '12px',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '32px', marginBottom: '12px', opacity: 0.3 }}>⚡</div>
          <div>Waiting for UDP stream...</div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>Ensure F1 2025 is running with UDP telemetry enabled on port 20777</div>
        </div>
      </div>
    )
  }

  if (!car) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono)',
        fontSize: '12px',
      }}>
        Standing by...
      </div>
    )
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
      height: '100%',
      overflow: 'hidden',
    }}>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'flex-end' }}>
          <Gauge value={car.speed} max={360} label="Speed" unit="KM/H" size={90} />
          <Gauge value={car.rpm} max={15000} label="RPM" unit="RPM" size={90} warning={12000} critical={13500} />
        </div>

        <GearDisplay gear={car.gear} drs={car.drs} />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <DigitalGauge value={car.position} label="Position" unit="P" decimals={0} color="var(--accent-purple)" />
          <DigitalGauge value={car.lapNumber} label="Lap" unit={`/ ${meta?.totalLaps ?? '--'}`} decimals={0} />
          <DigitalGauge value={car.ersStoreEnergy / 1000000} label="ERS" unit="MJ" decimals={1} color="var(--accent-blue)" />
          {car.fuelInTank > 0 && (
            <DigitalGauge value={car.fuelInTank} label="Fuel" unit="KG" decimals={1} color="var(--accent-yellow)" />
          )}
          {car.fuelRemainingLaps > 0 && (
            <DigitalGauge value={car.fuelRemainingLaps} label="Fuel Laps" unit="LAPS" decimals={1} />
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '10px', flex: 1, overflow: 'hidden' }}>
        <div style={{ width: '280px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto' }}>
          <InputGraph throttle={car.throttle} brake={car.brake} steer={car.steer} />
          <TyreWidget
            label="Tyres"
            surfaceTemp={car.tyreSurfaceTemp[0]}
            innerTemp={car.tyreInnerTemp[0]}
            pressure={car.tyrePressure[0]}
            wear={car.tyreWear[0]}
          />
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px', overflow: 'hidden' }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: '10px',
            flex: 1,
            overflow: 'hidden',
          }}>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>
              TELEMETRY TRACE (last 300 frames)
            </div>
            <TelemetryTrace speed={car.speed} rpm={car.rpm} throttle={car.throttle} brake={car.brake} />
          </div>
        </div>
      </div>
    </div>
  )
}

function TelemetryTrace({ speed, rpm, throttle, brake }: { speed: number; rpm: number; throttle: number; brake: number }) {
  return (
    <div style={{
      display: 'flex',
      gap: '8px',
      alignItems: 'flex-end',
      height: '100%',
      minHeight: '60px',
    }}>
      <MiniBar value={speed / 360} color="var(--accent-blue)" label="SPD" />
      <MiniBar value={rpm / 15000} color="var(--accent-purple)" label="RPM" />
      <MiniBar value={throttle} color="var(--accent-green)" label="THR" />
      <MiniBar value={brake} color="var(--accent)" label="BRK" />
    </div>
  )
}

function MiniBar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%' }}>
      <div style={{ flex: 1, width: '100%', background: 'var(--bg-secondary)', borderRadius: '3px', position: 'relative', overflow: 'hidden' }}>
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: `${Math.min(value * 100, 100)}%`,
          background: color,
          opacity: 0.7,
          borderRadius: '3px',
          transition: 'height 0.1s ease',
        }} />
      </div>
      <span style={{ fontSize: '8px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{label}</span>
    </div>
  )
}
