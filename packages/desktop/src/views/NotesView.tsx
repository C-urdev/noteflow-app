import { useRef } from 'react';
import { FileText, Plus } from '@phosphor-icons/react';
import type { NoteRecord, NoteUpdate } from '@noteflow/vault-core';
import { EmptyState } from '../components/EmptyState.js';
import { MarkdownToolbar } from '../components/MarkdownToolbar.js';

interface NotesViewProps {
  note: NoteRecord | null;
  lastSavedAt: Date;
  onUpdate: (id: string, patch: NoteUpdate) => void;
  onCreate: () => void;
}

export function NotesView({ note, lastSavedAt, onUpdate, onCreate }: NotesViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!note) {
    return (
      <div className="view notes-view notes-view--empty">
        <EmptyState
          icon={<FileText size={26} />}
          title="Choose a note"
          description="Open a recent note from the explorer or start a new one."
          action={<button className="button button--primary" type="button" onClick={onCreate}><Plus size={16} />New note</button>}
        />
      </div>
    );
  }

  const words = note.body.trim() ? note.body.trim().split(/\s+/).length : 0;

  return (
    <div className="view notes-view">
      <div className="editor-header">
        <div className="editor-header__path">{note.path}</div>
        <div className="save-status">Saved locally at {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
      </div>
      <div className="editor-document">
        <input
          className="editor-title"
          value={note.title}
          onChange={(event) => onUpdate(note.id, { title: event.target.value })}
          aria-label="Note title"
        />
        <div className="editor-tags">
          {note.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}
        </div>
        <MarkdownToolbar
          value={note.body}
          textareaRef={textareaRef}
          onChange={(body) => onUpdate(note.id, { body })}
        />
        <textarea
          ref={textareaRef}
          className="editor-body"
          value={note.body}
          onChange={(event) => onUpdate(note.id, { body: event.target.value })}
          spellCheck
          aria-label="Markdown note"
          placeholder="Write your note. Type Markdown or use the toolbar."
        />
        <div className="editor-footer">
          <span>{words} {words === 1 ? 'word' : 'words'}</span>
          <span>{note.body.length} characters</span>
        </div>
      </div>
    </div>
  );
}
