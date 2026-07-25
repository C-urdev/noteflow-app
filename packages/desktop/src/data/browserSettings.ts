import type { PreferenceTheme, SettingsPreferences } from '../contracts/settings.js';

export const SETTINGS_STORAGE_KEY = 'noteflow:desktop-settings:v1';

export const DEFAULT_SETTINGS: SettingsPreferences = {
  theme: 'system',
  textScale: 'comfortable',
  vaultPath: null,
};

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isSettingsPreferences(value: unknown): value is SettingsPreferences {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SettingsPreferences>;
  return (
    (candidate.theme === 'light' || candidate.theme === 'dark' || candidate.theme === 'system')
    && (candidate.textScale === 'compact' || candidate.textScale === 'comfortable')
    && (candidate.vaultPath === null || typeof candidate.vaultPath === 'string')
  );
}

export function resolveTheme(theme: PreferenceTheme, systemDark: boolean): 'light' | 'dark' {
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}

export class BrowserSettingsStore {
  constructor(private readonly storage: SettingsStorage) {}

  load(): SettingsPreferences {
    const raw = this.storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isSettingsPreferences(parsed) ? parsed : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  save(settings: SettingsPreferences): void {
    this.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }
}
