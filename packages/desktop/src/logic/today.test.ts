import { describe, expect, it } from 'vitest';
import { createSampleVault } from '@noteflow/vault-core';
import { getTodaySections } from './today.js';

describe('Today selectors', () => {
  it('groups the active task, overdue work, due-today work, daily note, and recent notes', () => {
    const vault = createSampleVault();

    const sections = getTodaySections(vault, new Date('2026-07-22T12:00:00.000Z'));

    expect(sections.activeTask?.id).toBe('note-desktop');
    expect(sections.overdue.map((note) => note.id)).toEqual(['note-welcome']);
    expect(sections.dueToday.map((note) => note.id)).toEqual(['note-desktop']);
    expect(sections.dailyNote?.id).toBe('note-daily');
    expect(sections.recent.map((note) => note.id)).toContain('note-desktop');
  });

  it('excludes archived notes from every section', () => {
    const vault = createSampleVault();
    vault.notes = vault.notes.map((note) => ({ ...note, archivedAt: '2026-07-22T12:00:00.000Z' }));

    const sections = getTodaySections(vault, new Date('2026-07-22T12:00:00.000Z'));

    expect(sections.activeTask).toBeNull();
    expect(sections.overdue).toEqual([]);
    expect(sections.dueToday).toEqual([]);
    expect(sections.dailyNote).toBeNull();
    expect(sections.recent).toEqual([]);
  });
});
