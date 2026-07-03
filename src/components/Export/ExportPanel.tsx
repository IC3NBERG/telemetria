import { useState, useEffect } from 'react'

interface SessionInfo {
  id: number
  session_type_label: string
  track_id: number
  status: string
  start_time: string
}

interface LapInfo {
  id: number
  lap_number: number
  lap_time_ms: number
  car_index: number
  valid: number
}

export function ExportPanel() {
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [selectedSession, setSelectedSession] = useState<number | null>(null)
  const [laps, setLaps] = useState<LapInfo[]>([])
  const [selectedLaps, setSelectedLaps] = useState<number[]>([])
  const [carIndex, setCarIndex] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    window.telemetria?.getSessions().then((data) => {
      setSessions(data as SessionInfo[])
    })
  }, [])

  useEffect(() => {
    if (selectedSession === null) return
    window.telemetria?.getLaps(selectedSession, carIndex).then((data) => {
      const lapData = data as LapInfo[]
      setLaps(lapData)
      setSelectedLaps([])
    })
  }, [selectedSession, carIndex])

  function toggleLap(lapNum: number) {
    setSelectedLaps((prev) =>
      prev.includes(lapNum) ? prev.filter((l) => l !== lapNum) : [...prev, lapNum],
    )
  }

  async function doExport() {
    if (selectedSession === null || selectedLaps.length === 0) return
    setExporting(true)
    setResult(null)
    try {
      const data = await window.telemetria.exportData(selectedSession, carIndex, selectedLaps)
      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `telemetria_export_s${selectedSession}_laps${selectedLaps.join('-')}.json`
      a.click()
      URL.revokeObjectURL(url)
      setResult(`Exported ${selectedLaps.length} laps (${(blob.size / 1024).toFixed(1)} KB)`)
    } catch (err) {
      setResult(`Export failed: ${err}`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      overflow: 'hidden',
      padding: '8px 0',
    }}>
      <div style={{ fontSize: '11px', fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
        Export Telemetry Data
      </div>

      <div style={{ display: 'flex', gap: '16px' }}>
        <div style={{ flex: 1 }}>
          <label style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
            Session
          </label>
          <select
            value={selectedSession ?? ''}
            onChange={(e) => setSelectedSession(Number(e.target.value) || null)}
            style={{
              width: '100%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              padding: '6px 8px',
            }}
          >
            <option value="">Select a session</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.session_type_label || `Session ${s.id}`} — {new Date(s.start_time).toLocaleDateString()}
              </option>
            ))}
          </select>
        </div>

        <div style={{ width: '80px' }}>
          <label style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
            Car Index
          </label>
          <input
            type="number"
            min={0}
            max={21}
            value={carIndex}
            onChange={(e) => setCarIndex(Math.min(21, Math.max(0, Number(e.target.value))))}
            style={{
              width: '100%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              padding: '6px 8px',
            }}
          />
        </div>
      </div>

      {laps.length > 0 && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>
            Select laps to export:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            <button
              onClick={() => {
                const allValid = laps.filter((l) => l.valid).map((l) => l.lap_number)
                setSelectedLaps(selectedLaps.length === allValid.length ? [] : allValid)
              }}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-secondary)',
                fontFamily: 'var(--font-mono)',
                fontSize: '9px',
                padding: '3px 8px',
                cursor: 'pointer',
              }}
            >
              {selectedLaps.length === laps.filter((l) => l.valid).length ? 'Deselect all' : 'Select all valid'}
            </button>
            {laps.filter((l) => l.valid).map((lap) => (
              <button
                key={lap.id}
                onClick={() => toggleLap(lap.lap_number)}
                style={{
                  background: selectedLaps.includes(lap.lap_number) ? 'var(--accent-dim)' : 'var(--bg-card)',
                  border: `1px solid ${selectedLaps.includes(lap.lap_number) ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-sm)',
                  color: selectedLaps.includes(lap.lap_number) ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                }}
              >
                L{lap.lap_number}
                <span style={{ fontSize: '8px', marginLeft: '4px', opacity: 0.6 }}>
                  {(lap.lap_time_ms / 1000).toFixed(2)}s
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <button
          onClick={doExport}
          disabled={exporting || selectedLaps.length === 0}
          style={{
            background: selectedLaps.length === 0 ? 'var(--bg-card)' : 'var(--accent)',
            border: `1px solid ${selectedLaps.length === 0 ? 'var(--border)' : 'transparent'}`,
            borderRadius: 'var(--radius-sm)',
            color: selectedLaps.length === 0 ? 'var(--text-muted)' : 'white',
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            fontWeight: 600,
            padding: '8px 20px',
            cursor: selectedLaps.length === 0 ? 'not-allowed' : 'pointer',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          {exporting ? 'Exporting...' : `Export ${selectedLaps.length} lap${selectedLaps.length !== 1 ? 's' : ''} as JSON`}
        </button>
        {result && (
          <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--accent-green)' }}>
            {result}
          </span>
        )}
      </div>
    </div>
  )
}
