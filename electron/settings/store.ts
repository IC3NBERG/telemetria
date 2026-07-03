import ElectronStore from 'electron-store'
import { Settings, DEFAULT_SETTINGS } from '../../shared/types'

const store = new ElectronStore<Settings>({
  defaults: DEFAULT_SETTINGS,
  name: 'telemetria-settings',
})

export function getSettings(): Settings {
  return store.store
}

export function updateSettings(partial: Partial<Settings>): Settings {
  for (const [key, value] of Object.entries(partial)) {
    if (value !== undefined) {
      store.set(key as keyof Settings, value)
    }
  }
  return store.store
}
