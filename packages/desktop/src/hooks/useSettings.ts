import { useCallback, useMemo, useState } from 'react';
import type { SettingsPreferences } from '../contracts/settings.js';
import { BrowserSettingsStore, DEFAULT_SETTINGS } from '../data/browserSettings.js';
import { createDesktopBridge } from '../data/desktopBridge.js';

function getTauriInvoke() {
  if (!('__TAURI_INTERNALS__' in window)) return undefined;
  return async (command: string, args?: Record<string, unknown>) => {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke(command, args);
  };
}

export function useSettings() {
  const store = useMemo(() => new BrowserSettingsStore(window.localStorage), []);
  const bridge = useMemo(() => createDesktopBridge(getTauriInvoke()), []);
  const [preferences, setPreferences] = useState<SettingsPreferences>(() => store.load());
  const [operationMessage, setOperationMessage] = useState<string | null>(null);

  const savePreferences = useCallback((next: SettingsPreferences) => {
    store.save(next);
    setPreferences(next);
  }, [store]);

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

  return {
    preferences,
    savePreferences,
    chooseVaultFolder,
    operationMessage,
    clearOperationMessage: () => setOperationMessage(null),
    native: bridge.native,
    defaults: DEFAULT_SETTINGS,
  };
}
