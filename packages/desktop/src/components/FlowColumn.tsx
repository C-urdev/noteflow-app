import type { DragEvent } from 'react';
import { Plus } from '@phosphor-icons/react';
import type { BoardDefinition } from '@noteflow/vault-core';
import type { FlowColumnView } from '../logic/flowView.js';
import { FlowCard } from './FlowCard.js';

interface FlowColumnProps {
  column: FlowColumnView;
  board: BoardDefinition;
  selectedNoteId: string | null;
  onOpenNote: (id: string) => void;
  onMoveNote: (id: string, columnId: string) => void;
  onTogglePin: (id: string) => void;
  onCreate: (columnId: string) => void;
}

export function FlowColumn({
  column,
  board,
  selectedNoteId,
  onOpenNote,
  onMoveNote,
  onTogglePin,
  onCreate,
}: FlowColumnProps) {
  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const noteId = event.dataTransfer.getData('text/noteflow-note');
    if (noteId) onMoveNote(noteId, column.id);
  };

  return (
    <section className="flow-column" onDragOver={(event) => event.preventDefault()} onDrop={drop} aria-label={`${column.name} column`}>
      <header className="flow-column__header">
        <div className="flow-column__title">
          <span className="status-mark" style={{ backgroundColor: column.color }} />
          <h2>{column.name}</h2>
          <span className="count-badge">{column.notes.length}</span>
        </div>
        <button className="card-icon-button" type="button" onClick={() => onCreate(column.id)} aria-label={`Create note in ${column.name}`} title={`Create note in ${column.name}`}>
          <Plus size={16} />
        </button>
      </header>

      <div className="flow-column__cards">
        {column.notes.map((note) => (
          <FlowCard
            key={note.id}
            note={note}
            board={board}
            selected={selectedNoteId === note.id}
            onOpen={onOpenNote}
            onMove={onMoveNote}
            onTogglePin={onTogglePin}
          />
        ))}
        {column.notes.length === 0 && (
          <button className="column-empty" type="button" onClick={() => onCreate(column.id)}>
            <Plus size={16} />
            Add a note
          </button>
        )}
      </div>
    </section>
  );
}
