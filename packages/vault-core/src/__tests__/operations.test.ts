import { describe, expect, it } from 'vitest';
import {
  createNote,
  createSampleVault,
  moveNote,
  pinNote,
  removeNote,
  searchVault,
  updateNote,
} from '../operations.js';

const NOW = '2026-07-22T12:00:00.000Z';
const LATER = '2026-07-22T12:30:00.000Z';

function emptyVault() {
  return { ...createSampleVault(), notes: [] };
}

describe('NoteFlow vault operations', () => {
  it('creates a note in the default Inbox without mutating the vault', () => {
    const vault = emptyVault();

    const next = createNote(
      vault,
      { title: 'Capture product idea', body: 'A linked thought', tags: ['idea'] },
      { id: 'note-1', now: NOW }
    );

    expect(vault.notes).toHaveLength(0);
    expect(next.notes).toHaveLength(1);
    expect(next.notes[0]).toMatchObject({
      id: 'note-1',
      title: 'Capture product idea',
      body: 'A linked thought',
      tags: ['idea'],
      flow: {
        boardId: 'default',
        columnId: 'inbox',
        priority: 'medium',
        pinned: false,
      },
    });
  });

  it('updates note content immutably', () => {
    const vault = createNote(emptyVault(), { title: 'Draft' }, { id: 'note-1', now: NOW });

    const next = updateNote(vault, 'note-1', { title: 'Final', body: 'Ready' }, { now: LATER });

    expect(vault.notes[0]?.title).toBe('Draft');
    expect(next.notes[0]).toMatchObject({ title: 'Final', body: 'Ready', updatedAt: LATER });
  });

  it('moves a note to a valid board column', () => {
    const vault = createNote(emptyVault(), { title: 'Draft' }, { id: 'note-1', now: NOW });

    const next = moveNote(vault, 'note-1', 'default', 'review', { now: LATER });

    expect(next.notes[0]?.flow?.columnId).toBe('review');
    expect(next.notes[0]?.updatedAt).toBe(LATER);
  });

  it('keeps only one pinned note in a vault', () => {
    let vault = createNote(emptyVault(), { title: 'First' }, { id: 'note-1', now: NOW });
    vault = createNote(vault, { title: 'Second' }, { id: 'note-2', now: NOW });
    vault = pinNote(vault, 'note-1', { now: NOW });

    const next = pinNote(vault, 'note-2', { now: LATER });

    expect(next.notes.find((note) => note.id === 'note-1')?.flow?.pinned).toBe(false);
    expect(next.notes.find((note) => note.id === 'note-2')?.flow?.pinned).toBe(true);
  });

  it('soft deletes a note without removing its record', () => {
    const vault = createNote(emptyVault(), { title: 'Temporary' }, { id: 'note-1', now: NOW });

    const next = removeNote(vault, 'note-1', { now: LATER });

    expect(next.notes).toHaveLength(1);
    expect(next.notes[0]?.archivedAt).toBe(LATER);
  });

  it('searches active notes by title, body, tags, and attachment names', () => {
    let vault = createNote(
      emptyVault(),
      {
        title: 'Launch checklist',
        body: 'Prepare release notes',
        tags: ['shipping'],
        attachments: [{ id: 'asset-1', name: 'release-map.pdf', path: 'Attachments/release-map.pdf' }],
      },
      { id: 'note-1', now: NOW }
    );
    vault = createNote(vault, { title: 'Personal journal' }, { id: 'note-2', now: NOW });

    expect(searchVault(vault, 'LAUNCH').map((note) => note.id)).toEqual(['note-1']);
    expect(searchVault(vault, 'release notes').map((note) => note.id)).toEqual(['note-1']);
    expect(searchVault(vault, 'shipping').map((note) => note.id)).toEqual(['note-1']);
    expect(searchVault(vault, 'release-map').map((note) => note.id)).toEqual(['note-1']);
  });
});
