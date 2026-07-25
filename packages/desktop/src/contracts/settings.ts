export type PreferenceTheme = 'light' | 'dark' | 'system';
export type TextScale = 'compact' | 'comfortable';
export type SettingsSection = 'general' | 'notes' | 'editor' | 'mcp';

export interface SettingsPreferences {
  theme: PreferenceTheme;
  textScale: TextScale;
  vaultPath: string | null;
}

export type OperationResult<T = undefined> =
  | { kind: 'success'; value: T }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string };
