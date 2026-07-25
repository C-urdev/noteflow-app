import { useCallback, useEffect, useMemo, useState } from 'react';
import type { McpStatus, SettingsPreferences } from '../contracts/settings.js';
import { BrowserSettingsStore, DEFAULT_SETTINGS } from '../data/browserSettings.js';
import { createDesktopBridge } from '../data/desktopBridge.js';
import { getTauriInvoke } from '../data/tauriInvoke.js';

const DEFAULT_MCP_STATUS: McpStatus = {
  running: false,
  port: null,
  tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
  configSnippet: null,
};

export function useSettings() {
  const store = useMemo(() => new BrowserSettingsStore(window.localStorage), []);
  const bridge = useMemo(() => createDesktopBridge(getTauriInvoke()), []);
  const [preferences, setPreferences] = useState<SettingsPreferences>(() => store.load());
  const [mcpStatus, setMcpStatus] = useState<McpStatus>(DEFAULT_MCP_STATUS);
  const [mcpTokenCommand, setMcpTokenCommand] = useState<string | null>(null);
  const [operationMessage, setOperationMessage] = useState<string | null>(null);

  const savePreferences = useCallback((next: SettingsPreferences) => {
    store.save(next);
    setPreferences(next);
  }, [store]);

  const refreshMcpStatus = useCallback(async (announceError = false) => {
    const result = await bridge.getMcpStatus();
    if (result.kind === 'success') {
      setMcpStatus(result.value);
      if (!result.value.running) setMcpTokenCommand(null);
      return;
    }
    if (announceError) setOperationMessage(result.message);
  }, [bridge]);

  useEffect(() => {
    void refreshMcpStatus(false);
  }, [refreshMcpStatus]);

  const chooseVaultFolder = useCallback(async () => {
    const result = await bridge.chooseVaultFolder();
    if (result.kind === 'success' && result.value) {
      savePreferences({ ...preferences, vaultPath: result.value });
      setOperationMessage(`Folder connected: ${result.value}`);
      return;
    }
    if (result.kind === 'success') return;
    setOperationMessage(result.message);
  }, [bridge, preferences, savePreferences]);

  const startMcp = useCallback(async () => {
    if (!preferences.vaultPath) {
      setOperationMessage('Choose a production vault folder before starting MCP.');
      return;
    }

    const result = await bridge.startMcp(preferences.vaultPath);
    if (result.kind !== 'success') {
      setOperationMessage(result.message);
      return;
    }

    setMcpStatus(result.value.status);
    setMcpTokenCommand(`$env:NOTEFLOW_MCP_TOKEN="${result.value.token}"`);
    setOperationMessage(`MCP started on 127.0.0.1:${result.value.status.port}. Add the Codex config and set NOTEFLOW_MCP_TOKEN.`);
  }, [bridge, preferences.vaultPath]);

  const stopMcp = useCallback(async () => {
    const result = await bridge.stopMcp();
    if (result.kind !== 'success') {
      setOperationMessage(result.message);
      return;
    }

    setMcpStatus(result.value);
    setMcpTokenCommand(null);
    setOperationMessage('MCP stopped.');
  }, [bridge]);

  return {
    preferences,
    savePreferences,
    chooseVaultFolder,
    startMcp,
    stopMcp,
    mcpStatus,
    mcpTokenCommand,
    refreshMcpStatus,
    operationMessage,
    clearOperationMessage: () => setOperationMessage(null),
    native: bridge.native,
    defaults: DEFAULT_SETTINGS,
  };
}
