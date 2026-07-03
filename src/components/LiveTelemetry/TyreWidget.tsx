interface TyreWidgetProps {
  label: string
  surfaceTemp: number
  innerTemp: number
  pressure: number
  wear: number
}

const WHEEL_ORDER: Array<{ key: 'fl' | 'fr' | 'rl' | 'rr'; label: string }> = [
  { key: 'fl', label: 'FL' },
  { key: 'fr', label: 'FR' },
  { key: 'rl', label: 'RL' },
  { key: 'rr', label: 'RR' },
]

export function TyreWidget({ surfaceTemp, innerTemp, pressure, wear }: TyreWidgetProps) {
  const tempColor = (t: number) => {
    if (t > 120) return 'var(--accent)'
    if (t > 105) return 'var(--accent-yellow)'
    if (t < 60) return 'var(--accent-blue)'
    return 'var(--accent-green)'
  }

  const wearColor = (w: number) => {
    if (w > 80) return 'var(--accent)'
    if (w > 50) return 'var(--accent-yellow)'
    return 'var(--accent-green)'
  }

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '10px',
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
    }}>
      <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>
        TYRES
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        {WHEEL_ORDER.map((w) => (
          <div key={w.key} style={{
            padding: '6px 8px',
            background: 'var(--bg-secondary)',
            borderRadius: 'var(--radius-sm)',
            borderLeft: `3px solid ${tempColor(innerTemp)}`,
          }}>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: '2px' }}>{w.label}</div>
            <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>
              {Math.round(innerTemp)}° / {Math.round(pressure)}psi
            </div>
            <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
              <div style={{ flex: 1, height: '3px', background: 'var(--bg-tertiary)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${Math.min(wear, 100)}%`,
                  background: wearColor(wear),
                  borderRadius: '2px',
                  transition: 'width 0.5s',
                }} />
              </div>
              <span style={{ fontSize: '8px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{Math.round(wear)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
