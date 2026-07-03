import { useEffect, useState } from 'react'

interface SessionInfo {
  id: number
  session_uid: string
  session_type: number
  session_type_label: string
  track_id: number
  weather: number
  status: string
  start_time: string
  end_time: string | null
}

const WEATHER_LABELS: Record<number, string> = {
  0: 'Clear', 1: 'Light Cloud', 2: 'Overcast',
  3: 'Light Rain', 4: 'Heavy Rain', 5: 'Storm',
}

export function SessionList({ onSelect }: { onSelect: (session: SessionInfo) => void }) {
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => {
    loadSessions()
    const interval = setInterval(loadSessions, 5000)
    return () => clearInterval(interval)
  }, [])

  async function loadSessions() {
    try {
      const data = await window.telemetria.getSessions()
      setSessions(data as SessionInfo[])
    } catch { /* ignore */ }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
    }}>
      <div style={{
        fontSize: '9px',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono)',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        padding: '0 8px 8px 8px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <span>Sessions</span>
        <span style={{ fontSize: '8px', color: 'var(--text-muted)' }}>{sessions.length}</span>
      </div>
      {sessions.length === 0 && (
        <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textAlign: 'center', padding: '20px 8px' }}>
          No sessions recorded yet
        </div>
      )}
      {sessions.map((s) => (
        <button
          key={s.id}
          onClick={() => { setSelected(s.id); onSelect(s) }}
          style={{
            background: selected === s.id ? 'var(--bg-tertiary)' : 'transparent',
            border: 'none',
            borderLeft: `3px solid ${selected === s.id ? 'var(--accent)' : 'transparent'}`,
            borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
            padding: '8px 12px',
            cursor: 'pointer',
            textAlign: 'left',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            transition: 'background 0.15s',
            width: '100%',
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: '2px', display: 'flex', justifyContent: 'space-between' }}>
            <span>{s.session_type_label || `Session ${s.session_type}`}</span>
            <span style={{
              fontSize: '8px',
              color: s.status === 'live' ? 'var(--accent-green)' : 'var(--text-muted)',
              fontWeight: 400,
            }}>
              {s.status}
            </span>
          </div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '9px' }}>
            {WEATHER_LABELS[s.weather] ?? `Weather ${s.weather}`}
            <span style={{ margin: '0 4px' }}>·</span>
            {new Date(s.start_time).toLocaleString()}
          </div>
        </button>
      ))}
    </div>
  )
}
