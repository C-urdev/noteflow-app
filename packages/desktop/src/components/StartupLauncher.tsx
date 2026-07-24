import { useState } from 'react';
import {
  ArrowRight,
  CloudArrowUp,
  DotsThreeVertical,
  FolderOpen,
  NotePencil,
  Plus,
} from '@phosphor-icons/react';

interface StartupLauncherProps {
  notesName: string;
  noteCount: number;
  onCreateNotes: (name: string) => void;
  onOpenNotes: () => void;
}

function formatNoteCount(noteCount: number): string {
  return `${noteCount} ${noteCount === 1 ? 'note' : 'notes'}`;
}

export function StartupLauncher({
  notesName,
  noteCount,
  onCreateNotes,
  onOpenNotes,
}: StartupLauncherProps) {
  const [notebookName, setNotebookName] = useState('Untitled notes');

  return (
    <div className="startup-screen">
      <aside className="startup-recents" aria-label="Recent notebooks">
        <button className="startup-recent" type="button" onClick={onOpenNotes}>
          <span>
            <strong>{notesName}</strong>
            <small>Local notebook</small>
          </span>
          <DotsThreeVertical size={18} aria-hidden="true" />
        </button>
      </aside>

      <main className="startup-main">
        <div className="startup-brand" aria-hidden="true">
          <span>N</span>
        </div>
        <h1>NoteFlow</h1>
        <p>Version 0.1.0</p>

        <section className="startup-panel" aria-label="Open NoteFlow">
          <div className="startup-action">
            <span className="startup-action__icon"><Plus size={19} weight="bold" /></span>
            <span className="startup-action__copy">
              <strong>Create new notebook</strong>
              <small>Start clean, or keep the default name.</small>
            </span>
            <button className="button button--primary" type="button" onClick={() => onCreateNotes(notebookName)}>
              Create
            </button>
          </div>

          <label className="startup-name-field">
            <span>Notebook name</span>
            <input
              value={notebookName}
              onChange={(event) => setNotebookName(event.target.value)}
              placeholder="Untitled notes"
            />
          </label>

          <div className="startup-action">
            <span className="startup-action__icon"><FolderOpen size={19} /></span>
            <span className="startup-action__copy">
              <strong>Open notebook</strong>
              <small>Continue with {formatNoteCount(noteCount)} saved on this device.</small>
            </span>
            <button className="button button--secondary" type="button" onClick={onOpenNotes}>
              Open
            </button>
          </div>

          <div className="startup-action startup-action--muted">
            <span className="startup-action__icon"><CloudArrowUp size={19} /></span>
            <span className="startup-action__copy">
              <strong>Open notebook from NoteFlow Sync</strong>
              <small>Remote notebooks will connect after the native adapter.</small>
            </span>
            <button className="button button--secondary" type="button" disabled>
              Sign in
            </button>
          </div>

          <button className="startup-continue" type="button" onClick={onOpenNotes}>
            <NotePencil size={16} />
            Continue to NoteFlow
            <ArrowRight size={15} />
          </button>
        </section>
      </main>
    </div>
  );
}
