import { useState } from 'react';
import {
  CloudArrowUp,
  Database,
  HardDrives,
  LockKey,
  Palette,
  Plugs,
  Trash,
} from '@phosphor-icons/react';
import type { VaultSnapshot } from '@noteflow/vault-core';

interface SettingsViewProps {
  vault: VaultSnapshot;
  onReset: () => void;
}

export function SettingsView({ vault, onReset }: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="view settings-view">
      <div className="view-header settings-header">
        <div>
          <h1>Settings</h1>
          <p>Local preferences for this NoteFlow preview.</p>
        </div>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          <button data-active type="button">General</button>
          <button type="button">Vault</button>
          <button type="button">Editor</button>
          <button type="button">MCP</button>
        </nav>

        <div className="settings-content">
          <section className="settings-group">
            <h2>Workspace</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><HardDrives size={19} /></span>
              <span className="setting-row__content"><strong>{vault.name}</strong><small>Browser preview vault with {vault.notes.filter((note) => !note.archivedAt).length} notes</small></span>
              <span className="status-label">Local</span>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><Database size={19} /></span>
              <span className="setting-row__content"><strong>Development storage</strong><small>Saved in this browser until the native filesystem adapter is connected</small></span>
              <span className="status-label">Persistent</span>
            </div>
          </section>

          <section className="settings-group">
            <h2>Appearance</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><Palette size={19} /></span>
              <span className="setting-row__content"><strong>Theme</strong><small>Warm light workspace</small></span>
              <select aria-label="Theme" value="light" disabled><option value="light">Light</option></select>
            </div>
          </section>

          <section className="settings-group">
            <h2>Connections</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><CloudArrowUp size={19} /></span>
              <span className="setting-row__content"><strong>Folder sync</strong><small>Uses an operating-system folder in the native application</small></span>
              <span className="status-label status-label--muted">Preview</span>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><Plugs size={19} /></span>
              <span className="setting-row__content"><strong>MCP automation</strong><small>Desktop integration is not connected in this slice</small></span>
              <span className="status-label status-label--muted">Offline</span>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><LockKey size={19} /></span>
              <span className="setting-row__content"><strong>Vault encryption</strong><small>Optional encrypted vaults arrive with the native adapter</small></span>
              <span className="status-label status-label--muted">Unavailable</span>
            </div>
          </section>

          <section className="settings-group settings-group--danger">
            <h2>Preview data</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><Trash size={19} /></span>
              <span className="setting-row__content"><strong>Reset sample vault</strong><small>Remove local edits and restore the original NoteFlow examples</small></span>
              {!confirmReset ? (
                <button className="button button--secondary" type="button" onClick={() => setConfirmReset(true)}>Reset</button>
              ) : (
                <span className="confirm-actions">
                  <button className="button button--secondary" type="button" onClick={() => setConfirmReset(false)}>Cancel</button>
                  <button className="button button--danger" type="button" onClick={() => { onReset(); setConfirmReset(false); }}>Confirm reset</button>
                </span>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
