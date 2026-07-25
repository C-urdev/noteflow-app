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
import type { PreferenceTheme, SettingsPreferences, SettingsSection } from '../contracts/settings.js';

interface SettingsViewProps {
  vault: VaultSnapshot;
  onReset: () => void;
  preferences: SettingsPreferences;
  onSavePreferences: (next: SettingsPreferences) => void;
  onChooseVaultFolder?: () => Promise<void>;
  operationMessage?: string | null;
  native?: boolean;
}

const sections: Array<{ id: SettingsSection; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'notes', label: 'Notes' },
  { id: 'editor', label: 'Editor' },
  { id: 'mcp', label: 'MCP' },
];

export function SettingsView({
  vault,
  onReset,
  preferences,
  onSavePreferences,
  onChooseVaultFolder,
  operationMessage,
  native = false,
}: SettingsViewProps) {
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');
  const [confirmReset, setConfirmReset] = useState(false);
  const noteCount = vault.notes.filter((note) => !note.archivedAt).length;
  const saveTheme = (theme: PreferenceTheme) => onSavePreferences({ ...preferences, theme });

  return (
    <div className="view settings-view">
      <div className="view-header settings-header">
        <div>
          <h1>Settings</h1>
          <p>Choose how this local NoteFlow workspace looks and connects.</p>
        </div>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              data-active={activeSection === section.id}
              aria-current={activeSection === section.id ? 'page' : undefined}
              onClick={() => setActiveSection(section.id)}
            >
              {section.label}
            </button>
          ))}
        </nav>

        <div className="settings-content">
          {operationMessage && <p className="settings-notice" role="status">{operationMessage}</p>}

          {activeSection === 'general' && <>
            <section className="settings-group">
              <h2>Workspace</h2>
              <div className="setting-row">
                <span className="setting-row__icon"><HardDrives size={19} /></span>
                <span className="setting-row__content"><strong>{vault.name}</strong><small>{noteCount} active notes in this workspace</small></span>
                <span className="status-label status-label--success">Local</span>
              </div>
              <div className="setting-row">
                <span className="setting-row__icon"><Database size={19} /></span>
                <span className="setting-row__content"><strong>Storage</strong><small>{preferences.vaultPath ?? 'Browser preview storage'}</small></span>
                <span className={`status-label ${preferences.vaultPath ? 'status-label--success' : 'status-label--warning'}`}>{preferences.vaultPath ? 'Folder' : 'Preview'}</span>
              </div>
            </section>

            <section className="settings-group settings-group--danger">
              <h2>Preview data</h2>
              <div className="setting-row">
                <span className="setting-row__icon"><Trash size={19} /></span>
                <span className="setting-row__content"><strong>Reset sample notes</strong><small>Remove local edits and restore the original NoteFlow examples</small></span>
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
          </>}

          {activeSection === 'notes' && <section className="settings-group">
            <h2>Folder sync</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><CloudArrowUp size={19} /></span>
              <span className="setting-row__content"><strong>{preferences.vaultPath ? 'Connected folder' : 'Connect a folder'}</strong><small>{preferences.vaultPath ?? 'Choose a local folder for conflict-safe manual sync.'}</small></span>
              <button className="button button--secondary" type="button" onClick={() => void onChooseVaultFolder?.()}>{preferences.vaultPath ? 'Change folder' : 'Choose folder'}</button>
            </div>
          </section>}

          {activeSection === 'editor' && <section className="settings-group">
            <h2>Editor appearance</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><Palette size={19} /></span>
              <span className="setting-row__content"><strong>Theme</strong><small>Apply your preferred workspace appearance.</small></span>
              <select aria-label="Theme" value={preferences.theme} onChange={(event) => saveTheme(event.target.value as PreferenceTheme)}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </div>
          </section>}

          {activeSection === 'mcp' && <section className="settings-group">
            <h2>MCP automation</h2>
            <div className="setting-row">
              <span className="setting-row__icon"><Plugs size={19} /></span>
              <span className="setting-row__content"><strong>Local automation bridge</strong><small>Starts only for an unlocked vault and listens on localhost.</small></span>
              <span className={`status-label ${native ? 'status-label--info' : 'status-label--muted'}`}>{native ? 'Ready to configure' : 'Desktop only'}</span>
            </div>
            <div className="setting-row">
              <span className="setting-row__icon"><LockKey size={19} /></span>
              <span className="setting-row__content"><strong>Notes encryption</strong><small>Passphrase encryption is available after a desktop folder is connected.</small></span>
              <span className="status-label status-label--warning">Set up next</span>
            </div>
          </section>}
        </div>
      </div>
    </div>
  );
}
