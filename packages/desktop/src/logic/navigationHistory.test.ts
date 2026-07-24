import { describe, expect, it } from 'vitest';
import { createNavigationHistory, navigateBack, navigateForward, pushNavigationEntry } from './navigationHistory.js';

describe('navigation history', () => {
  it('moves back and forward through note navigation entries', () => {
    const first = { view: 'flow' as const, selectedNoteId: 'note-a' };
    const second = { view: 'notes' as const, selectedNoteId: 'note-b' };
    const third = { view: 'search' as const, selectedNoteId: 'note-b' };
    let history = createNavigationHistory(first);

    history = pushNavigationEntry(history, second);
    history = pushNavigationEntry(history, third);

    const back = navigateBack(history);
    expect(back.entry).toEqual(second);
    expect(back.history.canGoForward).toBe(true);

    const forward = navigateForward(back.history);
    expect(forward.entry).toEqual(third);
    expect(forward.history.canGoBack).toBe(true);
  });

  it('drops forward entries when navigating after going back', () => {
    const first = { view: 'flow' as const, selectedNoteId: null };
    const second = { view: 'today' as const, selectedNoteId: null };
    const third = { view: 'settings' as const, selectedNoteId: null };
    const branch = { view: 'notes' as const, selectedNoteId: 'note-new' };
    let history = createNavigationHistory(first);

    history = pushNavigationEntry(history, second);
    history = pushNavigationEntry(history, third);
    history = navigateBack(history).history;
    history = pushNavigationEntry(history, branch);

    expect(history.entries).toEqual([first, second, branch]);
    expect(history.canGoForward).toBe(false);
  });

  it('ignores duplicate consecutive entries', () => {
    const entry = { view: 'notes' as const, selectedNoteId: 'note-a' };
    let history = createNavigationHistory(entry);

    history = pushNavigationEntry(history, entry);

    expect(history.entries).toEqual([entry]);
    expect(history.canGoBack).toBe(false);
  });
});
