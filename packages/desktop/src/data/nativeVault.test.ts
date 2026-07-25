import { createSampleVault } from '@noteflow/vault-core';
import { describe, expect, it } from 'vitest';
import { NativeVaultStore } from './nativeVault.js';

describe('NativeVaultStore', () => {
  it('saves a serialized vault through the desktop bridge', async () => {
    const calls: Array<{ command: string; args?: Record<string, unknown> }> = [];
    const store = new NativeVaultStore(async (command, args) => {
      calls.push({ command, args });
      return undefined;
    });
    const vault = createSampleVault();

    await store.save('C:\\Notes', vault);

    expect(calls[0]?.command).toBe('save_vault_snapshot');
    expect(calls[0]?.args?.folderPath).toBe('C:\\Notes');
    expect(JSON.parse(String(calls[0]?.args?.contents)).id).toBe(vault.id);
  });

  it('loads a vault snapshot returned by the desktop bridge', async () => {
    const vault = createSampleVault();
    const store = new NativeVaultStore(async (command, args) => {
      expect(command).toBe('load_vault_snapshot');
      expect(args).toEqual({ folderPath: 'C:\\Notes' });
      return JSON.stringify(vault);
    });

    await expect(store.load('C:\\Notes')).resolves.toEqual(vault);
  });
});
