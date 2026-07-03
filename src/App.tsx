import { useEffect, useState } from 'react'
import { TelemetryProvider, useTelemetry } from './context/TelemetryContext'
import { UpdateBanner } from './components/UpdateBanner/UpdateBanner'
import { Dashboard } from './components/Dashboard/Dashboard'
import { SessionList } from './components/SessionPanel/SessionList'
import { ExportPanel } from './components/Export/ExportPanel'
import { RaceAssistant } from './components/RaceAssistant/RaceAssistant'
import { SettingsPanel } from './components/Settings/SettingsPanel'
import type { ThemeMode } from '../shared/types'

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

type Tab = 'live' | 'history' | 'export' | 'settings'

function AppContent() {
  const { state } = useTelemetry()
  const [activeTab, setActiveTab] = useState<Tab>('live')
  const [currentSession, setCurrentSession] = useState<SessionInfo | null>(null)
  const [udpActive, setUdpActive] = useState(false)
  const [udpError, setUdpError] = useState<string | null>(null)
  const [appVersion, setAppVersion] = useState('')

  useEffect(() => {
    window.telemetria?.getVersion().then(setAppVersion).catch(() => {})
  }, [])

  useEffect(() => {
    window.telemetria?.getSettings().then((s) => {
      const settings = s as { theme?: string }
      if (settings?.theme) {
        document.documentElement.dataset.theme = settings.theme
      }
    })
  }, [])

  function handleThemeChange(theme: ThemeMode) {
    document.documentElement.dataset.theme = theme
  }

  useEffect(() => {
    let cancelled = false
    window.telemetria?.startUdp().then((res: unknown) => {
      if (cancelled) return
      const r = res as { status: string; lastError?: string | null }
      if (r.status === 'error') {
        setUdpError(r.lastError ?? 'Unknown error')
        setUdpActive(false)
      } else {
        setUdpActive(true)
        setUdpError(null)
      }
    }).catch(() => {
      if (!cancelled) {
        setUdpActive(false)
        setUdpError('Failed to start UDP listener')
      }
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await window.telemetria?.udpStatus() as { listening: boolean; lastError?: string | null; udpFormat?: number } | undefined
        if (!res) return
        if (res.lastError) setUdpError(res.lastError)
        if (!res.listening) setUdpActive(false)
      } catch { /* ignore */ }
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      padding: '10px',
      gap: '8px',
    }}>
      <UpdateBanner />
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 6px 8px 6px',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <h1 style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '16px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: 'var(--text-primary)',
          }}>
            TELEMETRIA
          </h1>
          <span style={{
            fontSize: '9px',
            color: 'var(--text-muted)',
            padding: '2px 6px',
            border: '1px solid var(--border)',
            borderRadius: '2px',
            fontFamily: 'var(--font-mono)',
          }}>
            F1 2025
          </span>
          {appVersion && (
            <span style={{
              fontSize: '9px',
              color: 'var(--text-muted)',
              padding: '2px 6px',
              border: '1px solid var(--border)',
              borderRadius: '2px',
              fontFamily: 'var(--font-mono)',
            }}>
              v{appVersion}
            </span>
          )}
          <nav style={{ display: 'flex', gap: '2px', marginLeft: '16px' }}>
            {(['live', 'history', 'export', 'settings'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom: activeTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
                  color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  padding: '4px 12px 6px 12px',
                  cursor: 'pointer',
                  transition: 'color 0.15s',
                }}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <StatusDot active={state.connected} />
          <span style={{
            fontSize: '10px',
            fontFamily: 'var(--font-mono)',
            color: state.connected ? 'var(--accent-green)' : 'var(--text-muted)',
          }}>
            {state.connected ? 'LIVE' : 'STANDBY'}
          </span>
          {udpError && (
            <span style={{
              fontSize: '9px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--accent-yellow)',
              maxWidth: '200px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }} title={udpError}>
              {udpError}
            </span>
          )}
          {state.live && (
            <span style={{
              fontSize: '10px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--accent)',
              fontWeight: 600,
              textTransform: 'uppercase',
            }}>
              {state.live.sessionTypeLabel}
            </span>
          )}
          <button
            onClick={() => {
              if (udpActive) {
                window.telemetria?.stopUdp().then(() => setUdpActive(false))
              } else {
                window.telemetria?.startUdp().then(() => setUdpActive(true))
              }
            }}
            style={{
              background: udpActive ? 'var(--accent-dim)' : 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '9px',
              padding: '4px 10px',
              cursor: 'pointer',
              textTransform: 'uppercase',
            }}
          >
            {udpActive ? 'Stop' : 'Start'}
          </button>
        </div>
      </header>

      <main style={{
        flex: 1,
        display: 'flex',
        gap: '10px',
        overflow: 'hidden',
      }}>
        <aside style={{
          width: '240px',
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          overflowY: 'auto',
          borderRight: '1px solid var(--border)',
          paddingRight: '8px',
        }}>
          <SessionList onSelect={setCurrentSession} />
        </aside>

        <section style={{ flex: 1, display: 'flex', flexDirection: 'row', overflow: 'hidden', gap: '8px' }}>
          {activeTab === 'live' && (
            <>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <Dashboard />
              </div>
              <aside style={{
                width: '280px',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                overflowY: 'auto',
                borderLeft: '1px solid var(--border)',
                paddingLeft: '8px',
              }}>
                <RaceAssistant />
              </aside>
            </>
          )}
          {activeTab === 'history' && (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
              {currentSession ? `Session #${currentSession.id} selected` : 'Select a session from the sidebar'}
            </div>
          )}
          {activeTab === 'export' && <ExportPanel />}
          {activeTab === 'settings' && <SettingsPanel onThemeChange={handleThemeChange} />}
        </section>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <TelemetryProvider>
      <AppContent />
    </TelemetryProvider>
  )
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span style={{
      width: '7px',
      height: '7px',
      borderRadius: '50%',
      background: active ? 'var(--accent-green)' : 'var(--text-muted)',
      boxShadow: active ? '0 0 5px var(--accent-green)' : 'none',
      transition: 'all 0.3s',
    }} />
  )
}
