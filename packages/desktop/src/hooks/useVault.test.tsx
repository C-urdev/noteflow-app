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
});
