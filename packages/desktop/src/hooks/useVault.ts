import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSampleVault,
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

export interface VaultPersistence {
  load(folderPath: string): Promise<VaultSnapshot | null>;
  save(folderPath: string, snapshot: VaultSnapshot): Promise<void>;
  subscribe?(folderPath: string, onChange: () => void): () => void;
}

export interface UseVaultOptions {
  vaultPath?: string | null;
  nativeStore?: VaultPersistence;
}

function noteId(): string {
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function versionValue(value: string): number {
  if (/^\d+$/.test(value)) return Number(value);
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function shouldAdoptExternalSnapshot(current: VaultSnapshot, external: VaultSnapshot): boolean {
  const currentVersion = versionValue(current.updatedAt);
  const externalVersion = versionValue(external.updatedAt);
  if (externalVersion !== currentVersion) return externalVersion > currentVersion;
  return JSON.stringify(current) !== JSON.stringify(external);
}

export function useVault(options: UseVaultOptions = {}) {
  const store = useMemo(() => new BrowserVaultStore(window.localStorage), []);
  const initialVault = useMemo(() => store.load(), [store]);
  const initialSelectedNoteId = useMemo(() => (
    initialVault.notes.find((note) => note.flow?.pinned)?.id ?? null
  ), [initialVault.notes]);
  const [vault, setVault] = useState<VaultSnapshot>(() => initialVault);
  const latestVaultRef = useRef(vault);
  latestVaultRef.current = vault;
  const [view, setView] = useState<AppView>('flow');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => initialSelectedNoteId);
  const [navigationHistory, setNavigationHistory] = useState(() => (
    createNavigationHistory({ view: 'flow', selectedNoteId: initialSelectedNoteId })
  ));
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectorOpen, setInspectorOpen] = useState(() => !window.matchMedia('(max-width: 900px)').matches);
  const [lastSavedAt, setLastSavedAt] = useState(() => new Date());

  const saveSnapshot = useCallback((snapshot: VaultSnapshot) => {
    if (options.nativeStore && options.vaultPath) {
      void options.nativeStore.save(options.vaultPath, snapshot);
      return;
    }
    store.save(snapshot);
  }, [options.nativeStore, options.vaultPath, store]);

  const commit = useCallback((mutation: (current: VaultSnapshot) => VaultSnapshot) => {
    setVault((current) => {
      const next = mutation(current);
      saveSnapshot(next);
      return next;
    });
    setLastSavedAt(new Date());
  }, [saveSnapshot]);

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

  useEffect(() => {
    if (!options.nativeStore || !options.vaultPath) return undefined;
    let cancelled = false;

    void options.nativeStore.load(options.vaultPath).then(async (nativeVault) => {
      if (cancelled) return;
      if (nativeVault) {
        const selectedNativeNoteId = nativeVault.notes.find((note) => note.flow?.pinned)?.id ?? null;
        setVault(nativeVault);
        setSearchQuery('');
        replaceNavigation({ view: 'flow', selectedNoteId: selectedNativeNoteId });
        setLastSavedAt(new Date());
        return;
      }
      await options.nativeStore!.save(options.vaultPath!, latestVaultRef.current);
    });

    const unsubscribe = options.nativeStore.subscribe?.(options.vaultPath, () => {
      void options.nativeStore!.load(options.vaultPath!).then((externalVault) => {
        if (!externalVault || cancelled || !shouldAdoptExternalSnapshot(latestVaultRef.current, externalVault)) return;
        setVault(externalVault);
        setLastSavedAt(new Date());
      });
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [options.nativeStore, options.vaultPath, replaceNavigation]);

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
    const reset = createSampleVault();
    saveSnapshot(reset);
    const selectedResetNoteId = reset.notes.find((note) => note.flow?.pinned)?.id ?? null;
    setVault(reset);
    setSearchQuery('');
    replaceNavigation({ view: 'flow', selectedNoteId: selectedResetNoteId });
    setLastSavedAt(new Date());
  }, [replaceNavigation, saveSnapshot]);

  const createEmptyNotes = useCallback((name?: string) => {
    const now = new Date().toISOString();
    const notebookName = name?.trim() || 'Untitled notes';
    const base = createSampleVault();
    const emptyNotes = {
      ...base,
      id: `notes-${Date.now().toString(36)}`,
      name: notebookName,
      notes: [],
      createdAt: now,
      updatedAt: now,
    };
    saveSnapshot(emptyNotes);
    setVault(emptyNotes);
    setSearchQuery('');
    replaceNavigation({ view: 'flow', selectedNoteId: null });
    setLastSavedAt(new Date());
  }, [replaceNavigation, saveSnapshot]);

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
