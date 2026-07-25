import { useEffect, useMemo, useState } from 'react';
import { AppRail } from './components/AppRail.js';
import { Inspector } from './components/Inspector.js';
import { NewNoteDialog } from './components/NewNoteDialog.js';
import { StartupLauncher } from './components/StartupLauncher.js';
import { TopBar } from './components/TopBar.js';
import { useVault } from './hooks/useVault.js';
import { useSettings } from './hooks/useSettings.js';
import { resolveTheme } from './data/browserSettings.js';
import { NativeVaultStore } from './data/nativeVault.js';
import { getTauriInvoke } from './data/tauriInvoke.js';
import { FlowView } from './views/FlowView.js';
import { NotesView } from './views/NotesView.js';
import { SearchView } from './views/SearchView.js';
import { SettingsView } from './views/SettingsView.js';
import { TodayView } from './views/TodayView.js';

export function App() {
  const settings = useSettings();
  const nativeVaultStore = useMemo(() => {
    const invoke = getTauriInvoke();
    return invoke ? new NativeVaultStore(invoke) : undefined;
  }, []);
  const app = useVault({ vaultPath: settings.preferences.vaultPath, nativeStore: nativeVaultStore });
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [startupOpen, setStartupOpen] = useState(() => window.sessionStorage.getItem('noteflow:startup-opened') !== 'true');

  useEffect(() => {
    const compactLayout = window.matchMedia('(max-width: 900px)');
    const syncInspector = (event: MediaQueryListEvent) => {
      app.setInspectorOpen(!event.matches);
    };
    compactLayout.addEventListener('change', syncInspector);
    return () => compactLayout.removeEventListener('change', syncInspector);
  }, [app.setInspectorOpen]);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault();
        app.setView('search');
      }
      if (event.key === 'Escape' && app.view === 'search' && app.searchQuery) {
        app.setSearchQuery('');
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [app]);

  useEffect(() => {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = resolveTheme(settings.preferences.theme, systemDark);
  }, [settings.preferences.theme]);

  useEffect(() => {
    const mouseNavigate = (event: MouseEvent) => {
      if (event.button !== 3 && event.button !== 4) return;
      event.preventDefault();
      event.stopPropagation();

      if (event.button === 3 && app.canGoBack) {
        app.goBack();
      }
      if (event.button === 4 && app.canGoForward) {
        app.goForward();
      }
    };
    const preventNativeAuxNavigation = (event: MouseEvent) => {
      if (event.button !== 3 && event.button !== 4) return;
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener('mouseup', mouseNavigate, { capture: true });
    window.addEventListener('auxclick', preventNativeAuxNavigation, { capture: true });
    return () => {
      window.removeEventListener('mouseup', mouseNavigate, { capture: true });
      window.removeEventListener('auxclick', preventNativeAuxNavigation, { capture: true });
    };
  }, [app]);

  const createLooseNote = () => setQuickCreateOpen(true);
  const openStartupNotes = () => {
    window.sessionStorage.setItem('noteflow:startup-opened', 'true');
    setStartupOpen(false);
  };
  const createStartupNotes = (name: string) => {
    app.createEmptyNotes(name);
    openStartupNotes();
  };
  const contextLabel = app.view === 'flow'
    ? app.activeBoard?.name ?? ''
    : app.view === 'notes'
      ? app.selectedNote?.title ?? ''
      : app.vault.name;
  const notesDisplayName = app.vault.name.toLocaleLowerCase().endsWith('notes')
    ? app.vault.name
    : `${app.vault.name} notes`;

  if (startupOpen) {
    return (
      <StartupLauncher
        notesName={notesDisplayName}
        noteCount={app.vault.notes.filter((note) => !note.archivedAt).length}
        onCreateNotes={createStartupNotes}
        onOpenNotes={openStartupNotes}
      />
    );
  }

  return (
    <div
      className="app-shell"
      data-inspector={app.inspectorOpen}
      data-settings={app.view === 'settings'}
    >
      <AppRail
        view={app.view}
        onViewChange={(view) => {
          app.setView(view);
        }}
        notesName={notesDisplayName}
        onCreateNote={createLooseNote}
      />

      <div className="workspace" data-inspector={app.inspectorOpen}>
        <TopBar
          view={app.view}
          contextLabel={contextLabel}
          inspectorOpen={app.inspectorOpen}
          onToggleInspector={() => app.setInspectorOpen((open) => !open)}
          onSearch={() => app.setView('search')}
        />

        <main className="main-content">
          {app.view === 'flow' && app.activeBoard && (
            <FlowView
              vault={app.vault}
              board={app.activeBoard}
              selectedNoteId={app.selectedNoteId}
              onOpenNote={(id) => app.openNote(id)}
              onMoveNote={(id, columnId) => app.moveNote(id, app.activeBoard!.id, columnId)}
              onTogglePin={app.togglePin}
              onCreateNote={(input) => app.createNote(input)}
            />
          )}
          {app.view === 'notes' && (
            <NotesView note={app.selectedNote} lastSavedAt={app.lastSavedAt} onUpdate={app.updateNote} onCreate={createLooseNote} />
          )}
          {app.view === 'today' && <TodayView vault={app.vault} onOpenNote={(id) => app.openNote(id)} />}
          {app.view === 'search' && (
            <SearchView vault={app.vault} query={app.searchQuery} onQueryChange={app.setSearchQuery} onOpenNote={(id) => app.openNote(id)} />
          )}
          {app.view === 'settings' && (
            <SettingsView
              vault={app.vault}
              onReset={app.resetVault}
              preferences={settings.preferences}
              onSavePreferences={settings.savePreferences}
              onChooseVaultFolder={settings.chooseVaultFolder}
              mcpStatus={settings.mcpStatus}
              mcpTokenCommand={settings.mcpTokenCommand}
              onStartMcp={settings.startMcp}
              onStopMcp={settings.stopMcp}
              operationMessage={settings.operationMessage}
              native={settings.native}
            />
          )}
        </main>
      </div>

      {app.view !== 'settings' && (
        <Inspector
          note={app.selectedNote}
          board={app.activeBoard}
          open={app.inspectorOpen}
          onUpdate={app.updateNote}
          onTogglePin={app.togglePin}
          onDelete={app.removeNote}
        />
      )}

      <NewNoteDialog
        open={quickCreateOpen}
        boardId={app.activeBoard?.id ?? 'default'}
        columnId={null}
        onClose={() => setQuickCreateOpen(false)}
        onCreate={(input) => {
          const id = app.createNote(input);
          app.openNote(id);
        }}
      />
    </div>
  );
}
