interface InputGraphProps {
  throttle: number
  brake: number
  steer: number
}

export function InputGraph({ throttle, brake, steer }: InputGraphProps) {
  const w = 240
  const h = 30

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '8px 12px',
    }}>
      <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>
        INPUTS
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <rect x="0" y="0" width={w} height={h} rx="3" fill="var(--bg-secondary)" />
        <rect x="1" y="1" width={(w - 2) * Math.min(throttle, 1)} height={(h / 2) - 2} rx="2" fill="var(--accent-green)" opacity="0.9" />
        <rect x="1" y={h / 2} width={(w - 2) * Math.min(brake, 1)} height={(h / 2) - 2} rx="2" fill="var(--accent)" opacity="0.9" />
        <line x1={w / 2 + (steer * (w / 2 - 4))} y1="0" x2={w / 2 + (steer * (w / 2 - 4))} y2={h} stroke="var(--accent-blue)" strokeWidth="2" />
        <line x1={w / 2} y1="0" x2={w / 2} y2={h} stroke="var(--border)" strokeWidth="1" strokeDasharray="2,2" />
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginTop: '2px' }}>
        <span style={{ color: 'var(--accent-green)' }}>T {(throttle * 100).toFixed(0)}%</span>
        <span style={{ color: 'var(--accent-blue)' }}>S {(steer * 100).toFixed(0)}%</span>
        <span style={{ color: 'var(--accent)' }}>B {(brake * 100).toFixed(0)}%</span>
      </div>
    </div>
  )
}
