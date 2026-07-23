import { createSampleVault } from './sample.js';
import type {
  BoardDefinition,
  CreateNoteInput,
  FlowPlacement,
  MutationContext,
  NoteRecord,
  NoteUpdate,
  VaultSnapshot,
} from './types.js';

function timestamp(context: MutationContext): string {
  return context.now ?? new Date().toISOString();
}

function generatedId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function getBoard(vault: VaultSnapshot, boardId: string): BoardDefinition {
  const board = vault.boards.find((candidate) => candidate.id === boardId);
  if (!board) throw new Error(`Unknown board: ${boardId}`);
  return board;
}

function assertColumn(vault: VaultSnapshot, boardId: string, columnId: string): void {
  const board = getBoard(vault, boardId);
  const column = board.columns.find((candidate) => candidate.id === columnId && !candidate.archived);
  if (!column) throw new Error(`Unknown column: ${boardId}/${columnId}`);
}

function defaultFlow(vault: VaultSnapshot, input: CreateNoteInput): FlowPlacement | null {
  if (input.flow === null) return null;
  const boardId = input.flow?.boardId ?? vault.activeBoardId;
  const board = getBoard(vault, boardId);
  const inbox = board.columns.find((column) => column.id === 'inbox' && !column.archived)
    ?? board.columns.find((column) => !column.archived);
  if (!inbox) throw new Error(`Board has no active columns: ${boardId}`);
  const columnId = input.flow?.columnId ?? inbox.id;
  assertColumn(vault, boardId, columnId);
  return {
    boardId,
    columnId,
    priority: input.flow?.priority ?? 'medium',
    dueDate: input.flow?.dueDate ?? null,
    pinned: input.flow?.pinned ?? false,
    sortOrder: input.flow?.sortOrder ?? 0,
  };
}

function updateVaultNote(
  vault: VaultSnapshot,
  noteId: string,
  updater: (note: NoteRecord) => NoteRecord,
  now: string
): VaultSnapshot {
  let found = false;
  const notes = vault.notes.map((note) => {
    if (note.id !== noteId) return note;
    found = true;
    return updater(note);
  });
  if (!found) throw new Error(`Unknown note: ${noteId}`);
  return { ...vault, notes, updatedAt: now };
}

export { createSampleVault };

export function createNote(
  vault: VaultSnapshot,
  input: CreateNoteInput,
  context: MutationContext = {}
): VaultSnapshot {
  const now = timestamp(context);
  const id = context.id ?? generatedId();
  const title = input.title.trim();
  if (!title) throw new Error('Note title is required');
  if (vault.notes.some((note) => note.id === id)) throw new Error(`Duplicate note: ${id}`);

  const note: NoteRecord = {
    id,
    title,
    body: input.body ?? '',
    path: input.path ?? `Notes/${title}.md`,
    tags: [...(input.tags ?? [])],
    attachments: (input.attachments ?? []).map((attachment) => ({ ...attachment })),
    checklist: (input.checklist ?? []).map((item) => ({ ...item })),
    flow: defaultFlow(vault, input),
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };

  const base = note.flow?.pinned
    ? { ...vault, notes: vault.notes.map((existing) => existing.flow ? { ...existing, flow: { ...existing.flow, pinned: false } } : existing) }
    : vault;
  return { ...base, notes: [...base.notes, note], updatedAt: now };
}

export function updateNote(
  vault: VaultSnapshot,
  noteId: string,
  patch: NoteUpdate,
  context: MutationContext = {}
): VaultSnapshot {
  const now = timestamp(context);
  if (patch.flow) assertColumn(vault, patch.flow.boardId, patch.flow.columnId);
  return updateVaultNote(
    vault,
    noteId,
    (note) => ({
      ...note,
      ...patch,
      tags: patch.tags ? [...patch.tags] : note.tags,
      attachments: patch.attachments ? patch.attachments.map((attachment) => ({ ...attachment })) : note.attachments,
      checklist: patch.checklist ? patch.checklist.map((item) => ({ ...item })) : note.checklist,
      flow: patch.flow === undefined ? note.flow : patch.flow ? { ...patch.flow } : null,
      updatedAt: now,
    }),
    now
  );
}

export function moveNote(
  vault: VaultSnapshot,
  noteId: string,
  boardId: string,
  columnId: string,
  context: MutationContext = {}
): VaultSnapshot {
  assertColumn(vault, boardId, columnId);
  const now = timestamp(context);
  return updateVaultNote(
    vault,
    noteId,
    (note) => ({
      ...note,
      flow: {
        boardId,
        columnId,
        priority: note.flow?.priority ?? 'medium',
        dueDate: note.flow?.dueDate ?? null,
        pinned: note.flow?.pinned ?? false,
        sortOrder: note.flow?.sortOrder ?? 0,
      },
      updatedAt: now,
    }),
    now
  );
}

export function pinNote(
  vault: VaultSnapshot,
  noteId: string,
  context: MutationContext = {}
): VaultSnapshot {
  const now = timestamp(context);
  const target = vault.notes.find((note) => note.id === noteId);
  if (!target) throw new Error(`Unknown note: ${noteId}`);
  const board = getBoard(vault, vault.activeBoardId);
  const doing = board.columns.find((column) => column.id === 'doing' && !column.archived)
    ?? board.columns.find((column) => !column.archived);
  if (!doing) throw new Error(`Board has no active columns: ${board.id}`);

  const notes = vault.notes.map((note) => {
    if (!note.flow && note.id !== noteId) return note;
    if (note.id === noteId) {
      return {
        ...note,
        flow: {
          boardId: note.flow?.boardId ?? board.id,
          columnId: note.flow?.columnId ?? doing.id,
          priority: note.flow?.priority ?? 'medium',
          dueDate: note.flow?.dueDate ?? null,
          sortOrder: note.flow?.sortOrder ?? 0,
          pinned: true,
        },
        updatedAt: now,
      };
    }
    return note.flow?.pinned
      ? { ...note, flow: { ...note.flow, pinned: false }, updatedAt: now }
      : note;
  });
  return { ...vault, notes, updatedAt: now };
}

export function removeNote(
  vault: VaultSnapshot,
  noteId: string,
  context: MutationContext = {}
): VaultSnapshot {
  const now = timestamp(context);
  return updateVaultNote(
    vault,
    noteId,
    (note) => ({ ...note, archivedAt: now, updatedAt: now }),
    now
  );
}

export function searchVault(vault: VaultSnapshot, query: string): NoteRecord[] {
  const normalized = query.trim().toLocaleLowerCase();
  return vault.notes.filter((note) => {
    if (note.archivedAt) return false;
    if (!normalized) return true;
    const searchable = [
      note.title,
      note.body,
      note.path,
      ...note.tags,
      ...note.attachments.flatMap((attachment) => [attachment.name, attachment.path]),
      ...note.checklist.map((item) => item.text),
    ].join('\n').toLocaleLowerCase();
    return searchable.includes(normalized);
  });
}
