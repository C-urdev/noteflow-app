import { useCallback, useMemo, useState } from 'react';
import {
  createNote as createVaultNote,
  moveNote as moveVaultNote,
  pinNote as pinVaultNote,
  removeNote as removeVaultNote,
  updateNote as updateVaultNote,
  type CreateNoteInput,
  type NoteUpdate,
  type VaultSnapshot,
} from '@noteflow/vault-core';
import { BrowserVaultStore } from '../data/browserVault.js';
import {
  createNavigationHistory,
  navigateBack,
  navigateForward,
  pushNavigationEntry,
  type NavigationEntry,
} from '../logic/navigationHistory.js';

export type AppView = 'flow' | 'notes' | 'today' | 'search' | 'settings';

function noteId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useVault() {
  const store = useMemo(() => new BrowserVaultStore(window.localStorage), []);
  const initialVault = useMemo(() => store.load(), [store]);
  const initialSelectedNoteId = useMemo(() => (
    initialVault.notes.find((note) => note.flow?.pinned)?.id ?? null
  ), [initialVault.notes]);
  const [vault, setVault] = useState<VaultSnapshot>(() => initialVault);
  const [view, setView] = useState<AppView>('flow');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => initialSelectedNoteId);
  const [navigationHistory, setNavigationHistory] = useState(() => (
    createNavigationHistory({ view: 'flow', selectedNoteId: initialSelectedNoteId })
  ));
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectorOpen, setInspectorOpen] = useState(() => !window.matchMedia('(max-width: 900px)').matches);
  const [lastSavedAt, setLastSavedAt] = useState(() => new Date());

  const commit = useCallback((mutation: (current: VaultSnapshot) => VaultSnapshot) => {
    setVault((current) => {
      const next = mutation(current);
      store.save(next);
      return next;
    });
    setLastSavedAt(new Date());
  }, [store]);

  const commitNavigation = useCallback((entry: NavigationEntry) => {
    setView(entry.view);
    setSelectedNoteId(entry.selectedNoteId);
  }, []);

  const navigateTo = useCallback((entry: NavigationEntry) => {
    commitNavigation(entry);
    setNavigationHistory((history) => pushNavigationEntry(history, entry));
  }, [commitNavigation]);

  const replaceNavigation = useCallback((entry: NavigationEntry) => {
    commitNavigation(entry);
    setNavigationHistory(createNavigationHistory(entry));
  }, [commitNavigation]);

  const createNote = useCallback((input: CreateNoteInput): string => {
    const id = noteId();
    commit((current) => createVaultNote(current, input, { id }));
    navigateTo({ view: 'notes', selectedNoteId: id });
    return id;
  }, [commit, navigateTo]);

  const updateNote = useCallback((id: string, patch: NoteUpdate) => {
    commit((current) => updateVaultNote(current, id, patch));
  }, [commit]);

  const moveNote = useCallback((id: string, boardId: string, columnId: string) => {
    commit((current) => moveVaultNote(current, id, boardId, columnId));
  }, [commit]);

  const togglePin = useCallback((id: string) => {
    commit((current) => {
      const note = current.notes.find((candidate) => candidate.id === id);
      if (!note) return current;
      if (note.flow?.pinned) {
        return updateVaultNote(current, id, { flow: { ...note.flow, pinned: false } });
      }
      return pinVaultNote(current, id);
    });
  }, [commit]);

  const removeNote = useCallback((id: string) => {
    commit((current) => removeVaultNote(current, id));
    setSelectedNoteId((selected) => selected === id ? null : selected);
  }, [commit]);

  const resetVault = useCallback(() => {
    const reset = store.reset();
    const selectedResetNoteId = reset.notes.find((note) => note.flow?.pinned)?.id ?? null;
    setVault(reset);
    setSearchQuery('');
    replaceNavigation({ view: 'flow', selectedNoteId: selectedResetNoteId });
    setLastSavedAt(new Date());
  }, [replaceNavigation, store]);

  const createEmptyNotes = useCallback((name?: string) => {
    const emptyNotes = store.createEmptyNotes(name);
    setVault(emptyNotes);
    setSearchQuery('');
    replaceNavigation({ view: 'flow', selectedNoteId: null });
    setLastSavedAt(new Date());
  }, [replaceNavigation, store]);

  const openNote = useCallback((id: string, targetView: AppView = 'notes') => {
    navigateTo({ view: targetView, selectedNoteId: id });
  }, [navigateTo]);

  const navigateView = useCallback((targetView: AppView) => {
    navigateTo({ view: targetView, selectedNoteId });
  }, [navigateTo, selectedNoteId]);

  const goBack = useCallback(() => {
    setNavigationHistory((history) => {
      const result = navigateBack(history);
      commitNavigation(result.entry);
      return result.history;
    });
  }, [commitNavigation]);

  const goForward = useCallback(() => {
    setNavigationHistory((history) => {
      const result = navigateForward(history);
      commitNavigation(result.entry);
      return result.history;
    });
  }, [commitNavigation]);

  const selectedNote = vault.notes.find((note) => note.id === selectedNoteId && !note.archivedAt) ?? null;
  const activeBoard = vault.boards.find((board) => board.id === vault.activeBoardId) ?? vault.boards[0] ?? null;

  return {
    vault,
    view,
    setView: navigateView,
    selectedNote,
    selectedNoteId,
    setSelectedNoteId,
    activeBoard,
    searchQuery,
    setSearchQuery,
    inspectorOpen,
    setInspectorOpen,
    lastSavedAt,
    createNote,
    updateNote,
    moveNote,
    togglePin,
    removeNote,
    resetVault,
    createEmptyNotes,
    openNote,
    goBack,
    goForward,
    canGoBack: navigationHistory.canGoBack,
    canGoForward: navigationHistory.canGoForward,
  };
}
