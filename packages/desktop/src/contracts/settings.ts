export type PreferenceTheme = 'light' | 'dark' | 'system';
export type TextScale = 'compact' | 'comfortable';
export type SettingsSection = 'general' | 'notes' | 'editor' | 'mcp';
export type StorageMode = 'preview' | 'folder' | 'encrypted';

export interface SettingsPreferences {
  theme: PreferenceTheme;
  textScale: TextScale;
  vaultPath: string | null;
}

export interface McpStatus {
  running: boolean;
  port: number | null;
  tokenEnvVar: 'NOTEFLOW_MCP_TOKEN';
  configSnippet: string | null;
}

export interface McpStartResult {
  status: McpStatus;
  token: string;
}

export interface ProductionSettings {
  storageMode: StorageMode;
  vaultPath: string | null;
  encryptionEnabled: boolean;
  mcp: McpStatus;
}

export type OperationResult<T = undefined> =
  | { kind: 'success'; value: T }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string };
