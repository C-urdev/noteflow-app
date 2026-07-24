import { useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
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
  onDragOverColumn: (columnId: string | null) => void;
  onDragEnd: () => void;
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

interface PointerDragState {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
}

function dropColumnIdAt(clientX: number, clientY: number): string | null {
  const target = document.elementFromPoint(clientX, clientY);
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>('[data-flow-column-id]')?.dataset.flowColumnId ?? null;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, input, select, textarea, a'));
}

export function FlowCard({ note, board, selected, onOpen, onMove, onDragOverColumn, onDragEnd, onTogglePin }: FlowCardProps) {
  const dragState = useRef<PointerDragState | null>(null);
  const suppressClick = useRef(false);
  if (!note.flow) return null;
  const flow = note.flow;
  const complete = note.checklist.filter((item) => item.done).length;
  const excerpt = note.body.replace(/[#*_`>\[\]]/g, '').trim();
  const due = dueLabel(note);
  const dueState = getDueState(note, new Date().toISOString().slice(0, 10));

  const pointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return;
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: PointerEvent<HTMLElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
    if (!state.dragging && distance < 6) return;
    state.dragging = true;
    event.preventDefault();
    onDragOverColumn(dropColumnIdAt(event.clientX, event.clientY));
  };

  const pointerUp = (event: PointerEvent<HTMLElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragState.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);

    if (!state.dragging) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = true;
    const columnId = dropColumnIdAt(event.clientX, event.clientY);
    if (columnId && columnId !== flow.columnId) {
      onMove(note.id, columnId);
    }
    onDragEnd();
  };

  const pointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (dragState.current?.pointerId !== event.pointerId) return;
    dragState.current = null;
    onDragEnd();
  };

  const click = (event: MouseEvent<HTMLElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onOpen(note.id);
  };

  const togglePin = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onTogglePin(note.id);
  };

  return (
    <article
      className="flow-card"
      data-selected={selected}
      data-pinned={flow.pinned}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerCancel}
      onClick={click}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onOpen(note.id);
      }}
      aria-label={`${note.title}, ${flow.priority} priority`}
    >
      <div className="flow-card__topline">
        <span className={`priority priority--${flow.priority}`}>{flow.priority}</span>
        <button className="card-icon-button" type="button" onClick={togglePin} aria-label={flow.pinned ? 'Unpin active task' : 'Set active task'} title={flow.pinned ? 'Unpin active task' : 'Set active task'}>
          <PushPin size={14} weight={flow.pinned ? 'fill' : 'regular'} />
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
          value={flow.columnId}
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
