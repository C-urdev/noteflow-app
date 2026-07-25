// @vitest-environment jsdom
import { createSampleVault } from '@noteflow/vault-core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsView } from './SettingsView.js';

describe('SettingsView', () => {
  it('switches to the editor section and persists a selected theme', () => {
    const onSavePreferences = vi.fn();

    render(
      <SettingsView
        vault={createSampleVault()}
        onReset={vi.fn()}
        preferences={{ theme: 'system', textScale: 'comfortable', vaultPath: null }}
        onSavePreferences={onSavePreferences}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Editor' }));
    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'dark' } });

    expect(screen.getByRole('heading', { name: 'Editor appearance' })).toBeTruthy();
    expect(onSavePreferences).toHaveBeenCalledWith({ theme: 'dark', textScale: 'comfortable', vaultPath: null });
  });

  it('uses semantic status colors for local, preview, and desktop-only states', () => {
    render(
      <SettingsView
        vault={createSampleVault()}
        onReset={vi.fn()}
        preferences={{ theme: 'system', textScale: 'comfortable', vaultPath: null }}
        onSavePreferences={vi.fn()}
        native
      />,
    );

    expect(screen.getByText('Local').className).toContain('status-label--success');
    expect(screen.getByText('Preview').className).toContain('status-label--warning');

    fireEvent.click(screen.getByRole('button', { name: 'MCP' }));

    expect(screen.getByText('Ready to configure').className).toContain('status-label--info');
    expect(screen.getByText('Set up next').className).toContain('status-label--warning');
  });
});
