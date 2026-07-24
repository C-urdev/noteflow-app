import { createSampleVault, type VaultSnapshot } from '@noteflow/vault-core';

export const STORAGE_KEY = 'noteflow:desktop-preview:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isVaultSnapshot(value: unknown): value is VaultSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<VaultSnapshot>;
  return (
    typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && typeof candidate.activeBoardId === 'string'
    && typeof candidate.createdAt === 'string'
    && typeof candidate.updatedAt === 'string'
    && Array.isArray(candidate.notes)
    && Array.isArray(candidate.boards)
    && candidate.boards.length > 0
  );
}

export class BrowserVaultStore {
  constructor(private readonly storage: StorageLike) {}

  load(): VaultSnapshot {
    const persisted = this.storage.getItem(STORAGE_KEY);
    if (persisted) {
      try {
        const parsed: unknown = JSON.parse(persisted);
        if (isVaultSnapshot(parsed)) return parsed;
      } catch {
        // Invalid preview data is replaced with the removable sample vault.
      }
    }
    return this.reset();
  }

  save(snapshot: VaultSnapshot): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }

  reset(): VaultSnapshot {
    const sample = createSampleVault();
    this.save(sample);
    return sample;
  }

  createEmptyNotes(name = 'Untitled notes'): VaultSnapshot {
    const now = new Date().toISOString();
    const notebookName = name.trim() || 'Untitled notes';
    const base = createSampleVault();
    const emptyNotes = {
      ...base,
      id: `notes-${Date.now().toString(36)}`,
      name: notebookName,
      notes: [],
      createdAt: now,
      updatedAt: now,
    };
    this.save(emptyNotes);
    return emptyNotes;
  }
}
