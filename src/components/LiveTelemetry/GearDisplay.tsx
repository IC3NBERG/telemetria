interface GearDisplayProps {
  gear: number
  drs: number
}

export function GearDisplay({ gear, drs }: GearDisplayProps) {
  const gearLabel = gear === -1 ? 'R' : gear === 0 ? 'N' : String(gear)
  const isHighGear = gear >= 7

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '4px',
    }}>
      <div style={{
        fontSize: '36px',
        fontWeight: 800,
        fontFamily: 'var(--font-mono)',
        color: isHighGear ? 'var(--accent-green)' : 'var(--text-primary)',
        lineHeight: 1,
        minWidth: '48px',
        textAlign: 'center',
      }}>
        {gearLabel}
      </div>
      <div style={{
        fontSize: '9px',
        fontFamily: 'var(--font-mono)',
        color: drs ? 'var(--accent-green)' : 'var(--text-muted)',
        fontWeight: drs ? 700 : 400,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
      }}>
        {drs ? 'DRS' : '---'}
      </div>
    </div>
  )
}
