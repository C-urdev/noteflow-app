import { useMemo, useState } from 'react';
import { CaretDown, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import type { BoardDefinition, CreateNoteInput, VaultSnapshot } from '@noteflow/vault-core';
import { FlowColumn } from '../components/FlowColumn.js';
import { NewNoteDialog } from '../components/NewNoteDialog.js';
import { getFlowColumns } from '../logic/flowView.js';

interface FlowViewProps {
  vault: VaultSnapshot;
  board: BoardDefinition;
  selectedNoteId: string | null;
  onOpenNote: (id: string) => void;
  onMoveNote: (id: string, columnId: string) => void;
  onTogglePin: (id: string) => void;
  onCreateNote: (input: CreateNoteInput) => void;
}

export function FlowView({
  vault,
  board,
  selectedNoteId,
  onOpenNote,
  onMoveNote,
  onTogglePin,
  onCreateNote,
}: FlowViewProps) {
  const [query, setQuery] = useState('');
  const [mobileColumnId, setMobileColumnId] = useState(board.columns.find((column) => !column.archived)?.id ?? 'inbox');
  const [createColumnId, setCreateColumnId] = useState<string | null | undefined>(undefined);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const columns = useMemo(() => getFlowColumns(vault, board.id, query), [vault, board.id, query]);
  const visibleMobileColumn = columns.find((column) => column.id === mobileColumnId) ?? columns[0];
  const notesName = vault.name.toLocaleLowerCase().endsWith('notes') ? vault.name : `${vault.name} notes`;

  return (
    <div className="view flow-view">
      <div className="view-header flow-header">
        <div>
          <div className="view-header__eyeline">{notesName}</div>
          <div className="flow-title-row">
            <h1>{board.name}</h1>
            <button className="title-menu" type="button" aria-label="Choose board"><CaretDown size={16} /></button>
          </div>
          <p>Move notes from first thought to finished work.</p>
        </div>
        <div className="flow-header__actions">
          <label className="search-field search-field--compact">
            <MagnifyingGlass size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter this board" aria-label="Filter board" />
          </label>
          <button className="button button--primary" type="button" onClick={() => setCreateColumnId('inbox')}>
            <Plus size={16} weight="bold" />
            Add note
          </button>
        </div>
      </div>

      <div className="mobile-column-switcher" role="tablist" aria-label="Flow columns">
        {columns.map((column) => (
          <button key={column.id} type="button" role="tab" aria-selected={mobileColumnId === column.id} data-active={mobileColumnId === column.id} onClick={() => setMobileColumnId(column.id)}>
            {column.name}<span>{column.notes.length}</span>
          </button>
        ))}
      </div>

      <div className="flow-board flow-board--desktop">
        {columns.map((column) => (
          <FlowColumn
            key={column.id}
            column={column}
            board={board}
            selectedNoteId={selectedNoteId}
            onOpenNote={onOpenNote}
            onMoveNote={(id, columnId) => onMoveNote(id, columnId)}
            onDragOverColumn={setDragOverColumnId}
            onDragEnd={() => setDragOverColumnId(null)}
            onTogglePin={onTogglePin}
            onCreate={setCreateColumnId}
            dragActive={dragOverColumnId === column.id}
          />
        ))}
      </div>

      <div className="flow-board flow-board--mobile">
        {visibleMobileColumn && (
          <FlowColumn
            column={visibleMobileColumn}
            board={board}
            selectedNoteId={selectedNoteId}
            onOpenNote={onOpenNote}
            onMoveNote={onMoveNote}
            onDragOverColumn={setDragOverColumnId}
            onDragEnd={() => setDragOverColumnId(null)}
            onTogglePin={onTogglePin}
            onCreate={setCreateColumnId}
            dragActive={dragOverColumnId === visibleMobileColumn.id}
          />
        )}
      </div>

      <NewNoteDialog
        open={createColumnId !== undefined}
        boardId={board.id}
        columnId={createColumnId ?? null}
        onClose={() => setCreateColumnId(undefined)}
        onCreate={onCreateNote}
      />
    </div>
  );
}
