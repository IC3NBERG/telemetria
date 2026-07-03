import { useEffect, useState } from 'react'
import type { Settings, ThemeMode } from '../../../shared/types'

const DEFAULT_SETTINGS: Settings = {
  udpPort: 20777,
  udpIp: '127.0.0.1',
  udpFormat: 2025,
  sessionTimeoutSeconds: 8,
  rendererThrottleHz: 25,
  theme: 'dark',
}

export function SettingsPanel({ onThemeChange }: { onThemeChange: (theme: ThemeMode) => void }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    window.telemetria?.getSettings().then((s) => {
      if (s) setSettings(s as Settings)
    })
  }, [])

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    const next = { ...settings, [key]: value }
    setSettings(next)
    window.telemetria?.updateSettings({ [key]: value })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '4px', overflow: 'auto', height: '100%' }}>
      <Section title="UDP Connection">
        <Field label="Listen IP">
          <input
            value={settings.udpIp}
            onChange={(e) => update('udpIp', e.target.value)}
            style={inputStyle}
          />
        </Field>
        <Field label="Port">
          <input
            type="number"
            value={settings.udpPort}
            onChange={(e) => update('udpPort', parseInt(e.target.value) || 20777)}
            style={{ ...inputStyle, width: '100px' }}
          />
        </Field>
        <Field label="Send Rate (Hz)">
          <input
            type="number"
            min={10}
            max={60}
            value={settings.rendererThrottleHz}
            onChange={(e) => update('rendererThrottleHz', Math.max(10, Math.min(60, parseInt(e.target.value) || 25)))}
            style={{ ...inputStyle, width: '80px' }}
          />
        </Field>
      </Section>

      <Section title="Appearance">
        <Field label="Theme">
          <div style={{ display: 'flex', gap: '6px' }}>
            {(['dark', 'light'] as ThemeMode[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  update('theme', t)
                  onThemeChange(t)
                }}
                style={{
                  background: settings.theme === t ? 'var(--accent)' : 'var(--bg-tertiary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  color: settings.theme === t ? '#fff' : 'var(--text-primary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  padding: '5px 14px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  letterSpacing: '0.06em',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </Field>
      </Section>

      <Section title="How to Connect F1 2025">
        <ol style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', lineHeight: 1.8, paddingLeft: '18px' }}>
          <li>Open F1 2025 settings</li>
          <li>Go to <strong>Settings → UDP Telemetry</strong></li>
          <li>Set <strong>UDP Telemetry = ON</strong></li>
          <li>IP Address: <code style={{ color: 'var(--accent)' }}>127.0.0.1</code></li>
          <li>Port: <code style={{ color: 'var(--accent)' }}>20777</code></li>
          <li>Send Rate: <code style={{ color: 'var(--accent)' }}>60 Hz</code></li>
          <li>Launch Telemetria and click <strong>Start</strong></li>
        </ol>
      </Section>

      <Section title="First Launch">
        <p style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          If macOS blocks the app, open Terminal and run:
        </p>
        <pre style={{
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          padding: '8px 10px',
          fontSize: '9px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--accent-green)',
          marginTop: '6px',
          overflow: 'auto',
        }}>
          xattr -d com.apple.quarantine /Applications/Telemetria.app
        </pre>
        <p style={{ fontSize: '9px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: '6px', lineHeight: 1.5 }}>
          This only needs to be done once per version update.
        </p>
      </Section>

      {saved && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          background: 'var(--accent-green)',
          color: '#000',
          fontFamily: 'var(--font-mono)',
          fontSize: '10px',
          padding: '6px 14px',
          borderRadius: 'var(--radius-sm)',
        }}>
          Saved
        </div>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '12px 14px',
    }}>
      <div style={{
        fontSize: '9px',
        fontFamily: 'var(--font-mono)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        color: 'var(--text-muted)',
        marginBottom: '10px',
      }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '10px',
    }}>
      <span style={{
        fontSize: '10px',
        fontFamily: 'var(--font-mono)',
        color: 'var(--text-secondary)',
        flexShrink: 0,
      }}>
        {label}
      </span>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-mono)',
  fontSize: '10px',
  padding: '4px 8px',
  outline: 'none',
  width: '180px',
}
