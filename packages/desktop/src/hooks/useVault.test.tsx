// @vitest-environment jsdom
import { createSampleVault } from '@noteflow/vault-core';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useVault, type VaultPersistence } from './useVault.js';

beforeEach(() => {
  window.localStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});

describe('useVault', () => {
  it('loads the selected native vault folder when a native store is configured', async () => {
    const nativeVault = { ...createSampleVault(), name: 'Native notes' };
    const nativeStore: VaultPersistence = {
      load: vi.fn().mockResolvedValue(nativeVault),
      save: vi.fn().mockResolvedValue(undefined),
    };

    const { result } = renderHook(() => useVault({ vaultPath: 'C:\\Notes', nativeStore }));

    await waitFor(() => expect(result.current.vault.name).toBe('Native notes'));
    expect(nativeStore.load).toHaveBeenCalledWith('C:\\Notes');
  });

  it('seeds the connected folder when it has no vault file yet', async () => {
    const nativeStore: VaultPersistence = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
    };

    renderHook(() => useVault({ vaultPath: 'C:\\Notes', nativeStore }));

    await waitFor(() => expect(nativeStore.save).toHaveBeenCalled());
    const seeded = (nativeStore.save as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    expect(seeded).toEqual(expect.objectContaining({ notes: expect.any(Array) }));
  });

  it('adopts a newer external snapshot without saving it back', async () => {
    const nativeVault = createSampleVault();
    const updatedVault = {
      ...nativeVault,
      updatedAt: '2026-08-05T01:00:00.000Z',
      notes: nativeVault.notes.map((note, index) => index === 0
        ? {
            ...note,
            updatedAt: '2026-08-05T01:00:00.000Z',
            flow: note.flow ? { ...note.flow, columnId: 'doing' } : note.flow,
          }
        : note),
    };
    let notifyExternalChange: (() => void) | undefined;
    const nativeStore: VaultPersistence = {
      load: vi.fn().mockResolvedValueOnce(nativeVault).mockResolvedValueOnce(updatedVault),
      save: vi.fn().mockResolvedValue(undefined),
      subscribe: vi.fn((_path, callback) => {
        notifyExternalChange = callback;
        return () => undefined;
      }),
    };

    const { result } = renderHook(() => useVault({ vaultPath: 'C:\\Notes', nativeStore }));
    await waitFor(() => expect(result.current.vault.updatedAt).toBe(nativeVault.updatedAt));

    notifyExternalChange?.();

    await waitFor(() => expect(result.current.vault.updatedAt).toBe(updatedVault.updatedAt));
    expect(result.current.vault.notes[0]?.flow?.columnId).toBe('doing');
    expect(nativeStore.save).not.toHaveBeenCalled();
  });
});
