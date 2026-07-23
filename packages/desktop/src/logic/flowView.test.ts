import { describe, expect, it } from 'vitest';
import { createSampleVault } from '@noteflow/vault-core';
import { getDueState, getFlowColumns } from './flowView.js';

describe('Flow view selectors', () => {
  it('groups active notes by board and column in board order', () => {
    const vault = createSampleVault();

    const columns = getFlowColumns(vault, 'default');

    expect(columns.map((column) => column.id)).toEqual(['inbox', 'doing', 'review', 'done']);
    expect(columns.find((column) => column.id === 'doing')?.notes.map((note) => note.id)).toContain('note-desktop');
    expect(columns.flatMap((column) => column.notes).map((note) => note.id)).not.toContain('note-daily');
  });

  it('keeps column structure while filtering matching notes', () => {
    const vault = createSampleVault();

    const columns = getFlowColumns(vault, 'default', 'sync');

    expect(columns).toHaveLength(4);
    expect(columns.flatMap((column) => column.notes).map((note) => note.id)).toEqual(['note-sync']);
  });

  it('hides archived notes', () => {
    const vault = createSampleVault();
    vault.notes[0] = { ...vault.notes[0]!, archivedAt: '2026-07-22T12:00:00.000Z' };

    expect(getFlowColumns(vault, 'default').flatMap((column) => column.notes).map((note) => note.id)).not.toContain('note-welcome');
  });

  it('classifies due dates relative to an injected day', () => {
    const vault = createSampleVault();
    const inbox = vault.notes.find((note) => note.id === 'note-welcome')!;
    const active = vault.notes.find((note) => note.id === 'note-desktop')!;
    const review = vault.notes.find((note) => note.id === 'note-sync')!;

    expect(getDueState(inbox, '2026-07-22')).toBe('overdue');
    expect(getDueState(active, '2026-07-22')).toBe('today');
    expect(getDueState(review, '2026-07-22')).toBe('upcoming');
  });
});
