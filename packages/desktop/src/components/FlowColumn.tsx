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
  onDragOverColumn: (columnId: string | null) => void;
  onDragEnd: () => void;
  onTogglePin: (id: string) => void;
  onCreate: (columnId: string) => void;
  dragActive: boolean;
}

export function FlowColumn({
  column,
  board,
  selectedNoteId,
  onOpenNote,
  onMoveNote,
  onDragOverColumn,
  onDragEnd,
  onTogglePin,
  onCreate,
  dragActive,
}: FlowColumnProps) {
  return (
    <section
      className="flow-column"
      data-flow-column-id={column.id}
      data-drag-active={dragActive}
      aria-label={`${column.name} column`}
    >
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
            onDragOverColumn={onDragOverColumn}
            onDragEnd={onDragEnd}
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
