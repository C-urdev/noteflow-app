import type { VaultSnapshot } from '@noteflow/vault-core';
import type { DesktopInvoke } from './desktopBridge.js';

function isVaultSnapshot(value: unknown): value is VaultSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<VaultSnapshot>;
  return (
    typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && Array.isArray(candidate.notes)
    && Array.isArray(candidate.boards)
  );
}

export class NativeVaultStore {
  constructor(private readonly invoke: DesktopInvoke) {}

  async load(folderPath: string): Promise<VaultSnapshot | null> {
    const value = await this.invoke('load_vault_snapshot', { folderPath });
    if (value === null) return null;
    if (typeof value !== 'string') throw new Error('Native vault load returned invalid data.');
    const parsed: unknown = JSON.parse(value);
    if (!isVaultSnapshot(parsed)) throw new Error('Native vault file is not a NoteFlow vault.');
    return parsed;
  }

  async save(folderPath: string, snapshot: VaultSnapshot): Promise<void> {
    await this.invoke('save_vault_snapshot', { folderPath, contents: JSON.stringify(snapshot) });
  }
}
