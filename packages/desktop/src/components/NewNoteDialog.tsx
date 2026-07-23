import { useEffect, useState, type FormEvent } from 'react';
import { X } from '@phosphor-icons/react';
import type { CreateNoteInput, Priority } from '@noteflow/vault-core';

interface NewNoteDialogProps {
  open: boolean;
  boardId: string;
  columnId: string | null;
  onClose: () => void;
  onCreate: (input: CreateNoteInput) => void;
}

export function NewNoteDialog({ open, boardId, columnId, onClose, onCreate }: NewNoteDialogProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [tags, setTags] = useState('');

  useEffect(() => {
    if (open) {
      setTitle('');
      setPriority('medium');
      setTags('');
    }
  }, [open]);

  if (!open) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      flow: columnId ? { boardId, columnId, priority } : null,
    });
    onClose();
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-note-title" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
        <div className="dialog__header">
          <div>
            <h2 id="new-note-title">New note</h2>
            <p>{columnId ? 'Create this note directly in Flow.' : 'Create a note outside Flow.'}</p>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        <label className="field">
          <span>Title</span>
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What are you working on?" />
        </label>

        {columnId && (
          <label className="field">
            <span>Priority</span>
            <select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
        )}

        <label className="field">
          <span>Tags</span>
          <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="planning, product" />
          <small>Separate tags with commas.</small>
        </label>

        <div className="dialog__actions">
          <button className="button button--secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="button button--primary" type="submit" disabled={!title.trim()}>Create note</button>
        </div>
      </form>
    </div>
  );
}
