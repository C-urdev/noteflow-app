import type { DragEvent, MouseEvent } from 'react';
import {
  CalendarBlank,
  CheckSquare,
  Paperclip,
  PushPin,
} from '@phosphor-icons/react';
import type { BoardDefinition, NoteRecord } from '@noteflow/vault-core';
import { getDueState } from '../logic/flowView.js';

interface FlowCardProps {
  note: NoteRecord;
  board: BoardDefinition;
  selected: boolean;
  onOpen: (id: string) => void;
  onMove: (id: string, columnId: string) => void;
  onTogglePin: (id: string) => void;
}

function dueLabel(note: NoteRecord): string | null {
  const dueDate = note.flow?.dueDate;
  if (!dueDate) return null;
  const today = new Date().toISOString().slice(0, 10);
  const state = getDueState(note, today);
  if (state === 'today') return 'Today';
  if (state === 'overdue') return 'Overdue';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${dueDate}T12:00:00`));
}

export function FlowCard({ note, board, selected, onOpen, onMove, onTogglePin }: FlowCardProps) {
  if (!note.flow) return null;
  const complete = note.checklist.filter((item) => item.done).length;
  const excerpt = note.body.replace(/[#*_`>\[\]]/g, '').trim();
  const due = dueLabel(note);
  const dueState = getDueState(note, new Date().toISOString().slice(0, 10));

  const dragStart = (event: DragEvent<HTMLElement>) => {
    event.dataTransfer.setData('text/noteflow-note', note.id);
    event.dataTransfer.effectAllowed = 'move';
  };

  const togglePin = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onTogglePin(note.id);
  };

  return (
    <article
      className="flow-card"
      data-selected={selected}
      data-pinned={note.flow.pinned}
      draggable
      onDragStart={dragStart}
      onClick={() => onOpen(note.id)}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onOpen(note.id);
      }}
      aria-label={`${note.title}, ${note.flow.priority} priority`}
    >
      <div className="flow-card__topline">
        <span className={`priority priority--${note.flow.priority}`}>{note.flow.priority}</span>
        <button className="card-icon-button" type="button" onClick={togglePin} aria-label={note.flow.pinned ? 'Unpin active task' : 'Set active task'} title={note.flow.pinned ? 'Unpin active task' : 'Set active task'}>
          <PushPin size={14} weight={note.flow.pinned ? 'fill' : 'regular'} />
        </button>
      </div>
      <h3>{note.title}</h3>
      {excerpt && <p>{excerpt}</p>}
      {note.tags.length > 0 && (
        <div className="flow-card__tags">
          {note.tags.slice(0, 3).map((tag) => <span className="tag" key={tag}>{tag}</span>)}
        </div>
      )}
      <div className="flow-card__meta">
        <div className="flow-card__indicators">
          {due && <span className="card-meta" data-state={dueState}><CalendarBlank size={14} />{due}</span>}
          {note.checklist.length > 0 && <span className="card-meta"><CheckSquare size={14} />{complete}/{note.checklist.length}</span>}
          {note.attachments.length > 0 && <span className="card-meta"><Paperclip size={14} />{note.attachments.length}</span>}
        </div>
        <select
          className="move-select"
          value={note.flow.columnId}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onMove(note.id, event.target.value)}
          aria-label={`Move ${note.title}`}
        >
          {board.columns.filter((column) => !column.archived).map((column) => (
            <option key={column.id} value={column.id}>{column.name}</option>
          ))}
        </select>
      </div>
    </article>
  );
}
