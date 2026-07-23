import { CalendarBlank, Hash, Paperclip, PushPin, Trash } from '@phosphor-icons/react';
import type { BoardDefinition, NoteRecord, NoteUpdate, Priority } from '@noteflow/vault-core';

interface InspectorProps {
  note: NoteRecord | null;
  board: BoardDefinition | null;
  open: boolean;
  onUpdate: (id: string, patch: NoteUpdate) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
}

export function Inspector({ note, board, open, onUpdate, onTogglePin, onDelete }: InspectorProps) {
  return (
    <aside className="inspector" data-open={open} aria-label="Note properties">
      <div className="inspector__header">
        <span>Properties</span>
      </div>
      {!note ? (
        <div className="inspector__empty">Select a note to inspect its details.</div>
      ) : (
        <div className="inspector__content">
          <div className="property-row">
            <span className="property-row__label"><Hash size={15} /> Tags</span>
            <div className="tag-list">
              {note.tags.length ? note.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>) : <span className="property-empty">None</span>}
            </div>
          </div>

          {note.flow && board && (
            <>
              <label className="property-row">
                <span className="property-row__label">Status</span>
                <select
                  value={note.flow.columnId}
                  onChange={(event) => onUpdate(note.id, { flow: { ...note.flow!, columnId: event.target.value } })}
                >
                  {board.columns.filter((column) => !column.archived).map((column) => (
                    <option key={column.id} value={column.id}>{column.name}</option>
                  ))}
                </select>
              </label>
              <label className="property-row">
                <span className="property-row__label">Priority</span>
                <select
                  value={note.flow.priority}
                  onChange={(event) => onUpdate(note.id, { flow: { ...note.flow!, priority: event.target.value as Priority } })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
              <label className="property-row">
                <span className="property-row__label"><CalendarBlank size={15} /> Due</span>
                <input
                  type="date"
                  value={note.flow.dueDate ?? ''}
                  onChange={(event) => onUpdate(note.id, { flow: { ...note.flow!, dueDate: event.target.value || null } })}
                />
              </label>
            </>
          )}

          <div className="property-row">
            <span className="property-row__label"><Paperclip size={15} /> Attachments</span>
            <span>{note.attachments.length}</span>
          </div>

          <div className="inspector__section">
            <div className="inspector__section-title">Linked mentions</div>
            <p>No linked mentions yet.</p>
          </div>

          <div className="inspector__footer">
            {note.flow && (
              <button className="button button--secondary button--full" type="button" onClick={() => onTogglePin(note.id)}>
                <PushPin size={16} weight={note.flow.pinned ? 'fill' : 'regular'} />
                {note.flow.pinned ? 'Unpin active task' : 'Set active task'}
              </button>
            )}
            <button className="button button--danger-ghost button--full" type="button" onClick={() => onDelete(note.id)}>
              <Trash size={16} />
              Move to trash
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
