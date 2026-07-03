import { useState, useEffect } from 'react'

export function UpdateBanner() {
  const [available, setAvailable] = useState(false)
  const [downloaded, setDownloaded] = useState(false)

  useEffect(() => {
    const api = window.telemetria
    if (!api) return

    const unsub1 = api.onUpdateAvailable(() => setAvailable(true))
    const unsub2 = api.onUpdateDownloaded(() => setDownloaded(true))
    return () => { unsub1(); unsub2() }
  }, [])

  if (!downloaded && !available) return null

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '8px 14px',
      background: 'var(--accent-dim)',
      borderBottom: '1px solid var(--accent)',
      fontFamily: 'var(--font-mono)',
      fontSize: '10px',
    }}>
      <span style={{ color: 'var(--text-primary)' }}>
        {downloaded
          ? 'Update downloaded — restart to apply'
          : 'Update available — downloading...'}
      </span>
      {downloaded && (
        <button
          onClick={() => window.telemetria?.quitAndInstall()}
          style={{
            background: 'var(--accent)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
            color: '#fff',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            fontWeight: 600,
            padding: '5px 14px',
            cursor: 'pointer',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Restart
        </button>
      )}
    </div>
  )
}
