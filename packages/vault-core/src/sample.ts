import type { BoardDefinition, NoteRecord, VaultSnapshot } from './types.js';

export const DEFAULT_BOARD: BoardDefinition = {
  id: 'default',
  name: 'Product flow',
  columns: [
    { id: 'inbox', name: 'Inbox', color: '#6670c8', archived: false },
    { id: 'doing', name: 'Doing', color: '#b77a22', archived: false },
    { id: 'review', name: 'Review', color: '#8264a8', archived: false },
    { id: 'done', name: 'Done', color: '#4d8060', archived: false },
  ],
};

const CREATED_AT = '2026-07-22T08:00:00.000Z';

const SAMPLE_NOTES: NoteRecord[] = [
  {
    id: 'note-welcome',
    title: 'Welcome to NoteFlow',
    body: 'NoteFlow keeps your notes and active work in one local workspace. Open this note, edit it, or move it through Flow.',
    path: 'Notes/Welcome to NoteFlow.md',
    tags: ['noteflow', 'start-here'],
    attachments: [],
    checklist: [
      { id: 'check-open', text: 'Open a note', done: true },
      { id: 'check-move', text: 'Move a card through Flow', done: false },
    ],
    flow: {
      boardId: 'default',
      columnId: 'inbox',
      priority: 'medium',
      dueDate: '2026-07-21',
      pinned: false,
      sortOrder: 10,
    },
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T08:20:00.000Z',
    archivedAt: null,
  },
  {
    id: 'note-desktop',
    title: 'Shape the desktop workspace',
    body: 'Build the three-pane NoteFlow shell, then verify Flow, Notes, Today, Search, and Settings at desktop and phone widths.',
    path: 'Notes/Shape the desktop workspace.md',
    tags: ['product', 'desktop'],
    attachments: [],
    checklist: [
      { id: 'check-shell', text: 'Build the application shell', done: true },
      { id: 'check-views', text: 'Connect the primary views', done: false },
      { id: 'check-visual', text: 'Run visual verification', done: false },
    ],
    flow: {
      boardId: 'default',
      columnId: 'doing',
      priority: 'high',
      dueDate: '2026-07-22',
      pinned: true,
      sortOrder: 10,
    },
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T11:45:00.000Z',
    archivedAt: null,
  },
  {
    id: 'note-sync',
    title: 'Review provider-neutral sync',
    body: 'Confirm that external folder changes preserve both versions and appear in the Conflict Center without a NoteFlow account.',
    path: 'Notes/Review provider-neutral sync.md',
    tags: ['sync', 'architecture'],
    attachments: [
      { id: 'asset-sync', name: 'sync-notes.pdf', path: 'Attachments/sync-notes.pdf' },
    ],
    checklist: [{ id: 'check-conflict', text: 'Confirm conflict behavior', done: false }],
    flow: {
      boardId: 'default',
      columnId: 'review',
      priority: 'medium',
      dueDate: '2026-07-23',
      pinned: false,
      sortOrder: 10,
    },
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T10:30:00.000Z',
    archivedAt: null,
  },
  {
    id: 'note-foundation',
    title: 'Approve the NoteFlow foundation',
    body: 'The product model, local-first architecture, and visual direction are approved.',
    path: 'Notes/Approve the NoteFlow foundation.md',
    tags: ['decision'],
    attachments: [],
    checklist: [{ id: 'check-approved', text: 'Approve the product design', done: true }],
    flow: {
      boardId: 'default',
      columnId: 'done',
      priority: 'low',
      dueDate: '2026-07-21',
      pinned: false,
      sortOrder: 10,
    },
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T09:00:00.000Z',
    archivedAt: null,
  },
  {
    id: 'note-daily',
    title: 'July 22, 2026',
    body: '## Focus\n\nFinish the first runnable NoteFlow slice.\n\n## Notes\n\nKeep the interaction model quiet and direct.',
    path: 'Daily/2026-07-22.md',
    tags: ['daily'],
    attachments: [],
    checklist: [],
    flow: null,
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T11:20:00.000Z',
    archivedAt: null,
  },
];

export function createSampleVault(): VaultSnapshot {
  return {
    id: 'vault-personal',
    name: 'Personal',
    notes: SAMPLE_NOTES.map((note) => ({
      ...note,
      tags: [...note.tags],
      attachments: note.attachments.map((attachment) => ({ ...attachment })),
      checklist: note.checklist.map((item) => ({ ...item })),
      flow: note.flow ? { ...note.flow } : null,
    })),
    boards: [
      {
        ...DEFAULT_BOARD,
        columns: DEFAULT_BOARD.columns.map((column) => ({ ...column })),
      },
    ],
    activeBoardId: 'default',
    createdAt: CREATED_AT,
    updatedAt: '2026-07-22T11:45:00.000Z',
  };
}
