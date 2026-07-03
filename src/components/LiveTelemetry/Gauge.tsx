interface GaugeProps {
  value: number
  max: number
  label: string
  unit: string
  warning?: number
  critical?: number
  size?: number
}

export function Gauge({ value, max, label, unit, warning = max * 0.8, critical = max * 0.95, size = 100 }: GaugeProps) {
  const ratio = Math.min(value / max, 1)
  const angle = -135 + ratio * 270
  const color = value > critical ? 'var(--accent)' : value > warning ? 'var(--accent-yellow)' : 'var(--accent-green)'
  const cx = size / 2
  const cy = size / 2 + 4
  const r = size / 2 - 12

  function polarX(deg: number) { return cx + r * Math.cos((deg * Math.PI) / 180) }
  function polarY(deg: number) { return cy + r * Math.sin((deg * Math.PI) / 180) }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <path
          d={`M ${polarX(-135)} ${polarY(-135)} A ${r} ${r} 0 1 1 ${polarX(135)} ${polarY(135)}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={`M ${polarX(-135)} ${polarY(-135)} A ${r} ${r} 0 ${angle > 0 ? 1 : 0} 1 ${polarX(angle - 135)} ${polarY(angle - 135)}`}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          style={{ transition: 'all 0.1s ease' }}
        />
        <line
          x1={cx} y1={cy}
          x2={polarX(angle - 135)}
          y2={polarY(angle - 135)}
          stroke={color}
          strokeWidth="2"
          style={{ transition: 'all 0.1s ease' }}
        />
        <circle cx={cx} cy={cy} r="3" fill={color} />
        <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--text-primary)" fontSize="16px" fontWeight="700" fontFamily="var(--font-mono)">
          {Math.round(value)}
        </text>
        <text x={cx} y={cy + 28} textAnchor="middle" fill="var(--text-muted)" fontSize="9px" fontFamily="var(--font-mono)">
          {unit}
        </text>
      </svg>
      <span style={{ fontSize: '9px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
    </div>
  )
}

export function DigitalGauge({ value, label, unit, decimals = 1, color }: { value: number; label: string; unit: string; decimals?: number; color?: string }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '10px 14px',
      textAlign: 'center',
      minWidth: '90px',
    }}>
      <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>
        {label}
      </div>
      <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: color ?? 'var(--text-primary)' }}>
        {value.toFixed(decimals)}
      </div>
      <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{unit}</div>
    </div>
  )
}
