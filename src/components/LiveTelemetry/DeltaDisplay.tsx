interface DeltaDisplayProps {
  label: string
  minutesPart: number
  msPart: number
  invert?: boolean
}

export function DeltaDisplay({ label, minutesPart, msPart, invert }: DeltaDisplayProps) {
  const totalMs = minutesPart * 60000 + msPart
  const isNegative = totalMs === 0
  const display = totalMs > 0
    ? `${minutesPart > 0 ? `${minutesPart}:` : ''}${(msPart / 1000).toFixed(3)}`
    : '--.---'

  const color = invert
    ? 'var(--accent-green)'
    : 'var(--text-primary)'

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '8px 12px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '2px' }}>
        {label}
      </div>
      <div style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'var(--font-mono)', color }}>
        {display}
      </div>
    </div>
  )
}
