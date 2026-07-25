import { describe, expect, it } from 'vitest';
import {
  BrowserSettingsStore,
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  resolveTheme,
  type SettingsStorage,
} from './browserSettings.js';

class MemoryStorage implements SettingsStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe('BrowserSettingsStore', () => {
  it('persists a selected theme', () => {
    const storage = new MemoryStorage();
    const store = new BrowserSettingsStore(storage);

    store.save({ ...DEFAULT_SETTINGS, theme: 'dark' });

    expect(store.load().theme).toBe('dark');
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toContain('"dark"');
  });

  it('uses the operating system preference for the system theme', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('recovers from malformed stored preferences', () => {
    const storage = new MemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, '{bad json');

    expect(new BrowserSettingsStore(storage).load()).toEqual(DEFAULT_SETTINGS);
  });
});
