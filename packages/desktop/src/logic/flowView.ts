import { searchVault, type NoteRecord, type VaultSnapshot } from '@noteflow/vault-core';

export type DueState = 'none' | 'overdue' | 'today' | 'upcoming';

export interface FlowColumnView {
  id: string;
  name: string;
  color: string;
  notes: NoteRecord[];
}

export function getFlowColumns(
  vault: VaultSnapshot,
  boardId: string,
  query = ''
): FlowColumnView[] {
  const board = vault.boards.find((candidate) => candidate.id === boardId);
  if (!board) return [];
  const matches = new Set(searchVault(vault, query).map((note) => note.id));

  return board.columns
    .filter((column) => !column.archived)
    .map((column) => ({
      id: column.id,
      name: column.name,
      color: column.color,
      notes: vault.notes
        .filter((note) => (
          !note.archivedAt
          && matches.has(note.id)
          && note.flow?.boardId === boardId
          && note.flow.columnId === column.id
        ))
        .sort((left, right) => {
          const order = (left.flow?.sortOrder ?? 0) - (right.flow?.sortOrder ?? 0);
          return order || right.updatedAt.localeCompare(left.updatedAt);
        }),
    }));
}

export function getDueState(note: NoteRecord, today: string): DueState {
  const dueDate = note.flow?.dueDate;
  if (!dueDate) return 'none';
  if (dueDate < today) return 'overdue';
  if (dueDate === today) return 'today';
  return 'upcoming';
}
