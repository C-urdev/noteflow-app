import { describe, expect, it } from 'vitest';
import { BrowserVaultStore, STORAGE_KEY, type StorageLike } from './browserVault.js';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describe('BrowserVaultStore', () => {
  it('seeds the NoteFlow sample vault on first load', () => {
    const storage = new MemoryStorage();
    const store = new BrowserVaultStore(storage);

    const vault = store.load();

    expect(vault.name).toBe('Personal');
    expect(vault.notes.length).toBeGreaterThan(0);
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('loads a previously saved vault', () => {
    const storage = new MemoryStorage();
    const store = new BrowserVaultStore(storage);
    const vault = store.load();
    store.save({ ...vault, name: 'Studio' });

    expect(new BrowserVaultStore(storage).load().name).toBe('Studio');
  });

  it('recovers from malformed persisted state', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{bad json');

    const vault = new BrowserVaultStore(storage).load();

    expect(vault.name).toBe('Personal');
    expect(() => JSON.parse(storage.getItem(STORAGE_KEY) ?? '')).not.toThrow();
  });

  it('resets persisted changes to a fresh sample vault', () => {
    const storage = new MemoryStorage();
    const store = new BrowserVaultStore(storage);
    store.save({ ...store.load(), name: 'Changed' });

    const reset = store.reset();

    expect(reset.name).toBe('Personal');
    expect(store.load().name).toBe('Personal');
  });

  it('creates an empty local notebook with a default name', () => {
    const storage = new MemoryStorage();
    const store = new BrowserVaultStore(storage);

    const notes = store.createEmptyNotes();

    expect(notes.name).toBe('Untitled notes');
    expect(notes.notes).toHaveLength(0);
    expect(notes.boards.length).toBeGreaterThan(0);
    expect(store.load().id).toBe(notes.id);
  });

  it('uses a trimmed notebook name when creating empty notes', () => {
    const storage = new MemoryStorage();
    const store = new BrowserVaultStore(storage);

    const notes = store.createEmptyNotes('  Client research  ');

    expect(notes.name).toBe('Client research');
    expect(store.load().name).toBe('Client research');
  });
});
