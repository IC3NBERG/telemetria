// Wheel index order: RL=0, RR=1, FL=2, FR=3
const WHEEL_ORDER: Array<{ idx: number; label: string }> = [
  { idx: 2, label: 'FL' },
  { idx: 3, label: 'FR' },
  { idx: 0, label: 'RL' },
  { idx: 1, label: 'RR' },
]

interface TyreWidgetProps {
  surfaceTemp: number[]
  innerTemp: number[]
  pressure: number[]
  wear: number[]
}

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

export function TyreWidget({ surfaceTemp, innerTemp, pressure, wear }: TyreWidgetProps) {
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
        {WHEEL_ORDER.map((w) => {
          const st = surfaceTemp[w.idx] ?? 0
          const it = innerTemp[w.idx] ?? 0
          const pr = pressure[w.idx] ?? 0
          const wr = wear[w.idx] ?? 0
          return (
            <div key={w.label} style={{
              padding: '6px 8px',
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-sm)',
              borderLeft: `3px solid ${tempColor(it)}`,
            }}>
              <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: '2px' }}>{w.label}</div>
              <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>
                {Math.round(it)}° / {pr.toFixed(1)}psi
              </div>
              <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
                <div style={{ flex: 1, height: '3px', background: 'var(--bg-tertiary)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%',
                    width: `${Math.min(wr, 100)}%`,
                    background: wearColor(wr),
                    borderRadius: '2px',
                    transition: 'width 0.5s',
                  }} />
                </div>
                <span style={{ fontSize: '8px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{Math.round(wr)}%</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
