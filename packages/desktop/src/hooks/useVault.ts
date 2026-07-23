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

export type AppView = 'flow' | 'notes' | 'today' | 'search' | 'settings';

function noteId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useVault() {
  const store = useMemo(() => new BrowserVaultStore(window.localStorage), []);
  const [vault, setVault] = useState<VaultSnapshot>(() => store.load());
  const [view, setView] = useState<AppView>('flow');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => (
    store.load().notes.find((note) => note.flow?.pinned)?.id ?? null
  ));
  const [searchQuery, setSearchQuery] = useState('');
  const [explorerOpen, setExplorerOpen] = useState(() => !window.matchMedia('(max-width: 900px)').matches);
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

  const createNote = useCallback((input: CreateNoteInput): string => {
    const id = noteId();
    commit((current) => createVaultNote(current, input, { id }));
    setSelectedNoteId(id);
    return id;
  }, [commit]);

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
    setVault(reset);
    setSelectedNoteId(reset.notes.find((note) => note.flow?.pinned)?.id ?? null);
    setSearchQuery('');
    setView('flow');
    setLastSavedAt(new Date());
  }, [store]);

  const openNote = useCallback((id: string, targetView: AppView = 'notes') => {
    setSelectedNoteId(id);
    setView(targetView);
  }, []);

  const selectedNote = vault.notes.find((note) => note.id === selectedNoteId && !note.archivedAt) ?? null;
  const activeBoard = vault.boards.find((board) => board.id === vault.activeBoardId) ?? vault.boards[0] ?? null;

  return {
    vault,
    view,
    setView,
    selectedNote,
    selectedNoteId,
    setSelectedNoteId,
    activeBoard,
    searchQuery,
    setSearchQuery,
    explorerOpen,
    setExplorerOpen,
    inspectorOpen,
    setInspectorOpen,
    lastSavedAt,
    createNote,
    updateNote,
    moveNote,
    togglePin,
    removeNote,
    resetVault,
    openNote,
  };
}
