import { useEffect, useState } from 'react';
import { AppRail } from './components/AppRail.js';
import { Explorer } from './components/Explorer.js';
import { Inspector } from './components/Inspector.js';
import { NewNoteDialog } from './components/NewNoteDialog.js';
import { TopBar } from './components/TopBar.js';
import { useVault } from './hooks/useVault.js';
import { FlowView } from './views/FlowView.js';
import { NotesView } from './views/NotesView.js';
import { SearchView } from './views/SearchView.js';
import { SettingsView } from './views/SettingsView.js';
import { TodayView } from './views/TodayView.js';

export function App() {
  const app = useVault();
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  useEffect(() => {
    const compactLayout = window.matchMedia('(max-width: 900px)');
    const syncPanels = (event: MediaQueryListEvent) => {
      app.setExplorerOpen(!event.matches);
      app.setInspectorOpen(!event.matches);
    };
    compactLayout.addEventListener('change', syncPanels);
    return () => compactLayout.removeEventListener('change', syncPanels);
  }, [app.setExplorerOpen, app.setInspectorOpen]);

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

  const createLooseNote = () => setQuickCreateOpen(true);
  const closeExplorerForCompactLayout = () => {
    if (window.matchMedia('(max-width: 900px)').matches) {
      app.setExplorerOpen(false);
    }
  };
  const contextLabel = app.view === 'flow'
    ? app.activeBoard?.name ?? ''
    : app.view === 'notes'
      ? app.selectedNote?.title ?? ''
      : app.vault.name;

  return (
    <div
      className="app-shell"
      data-explorer={app.explorerOpen}
      data-inspector={app.inspectorOpen}
      data-settings={app.view === 'settings'}
    >
      <AppRail
        view={app.view}
        onViewChange={(view) => {
          app.setView(view);
          closeExplorerForCompactLayout();
        }}
        vaultName={app.vault.name}
      />
      <Explorer
        vault={app.vault}
        view={app.view}
        selectedNoteId={app.selectedNoteId}
        onSelectNote={(id) => {
          app.openNote(id);
          closeExplorerForCompactLayout();
        }}
        onCreateNote={createLooseNote}
        open={app.explorerOpen}
      />
      {app.explorerOpen && (
        <button
          className="explorer-backdrop"
          type="button"
          onClick={() => app.setExplorerOpen(false)}
          aria-label="Close explorer"
        />
      )}

      <div className="workspace" data-explorer={app.explorerOpen} data-inspector={app.inspectorOpen}>
        <TopBar
          view={app.view}
          contextLabel={contextLabel}
          explorerOpen={app.explorerOpen}
          inspectorOpen={app.inspectorOpen}
          onToggleExplorer={() => app.setExplorerOpen((open) => !open)}
          onToggleInspector={() => app.setInspectorOpen((open) => !open)}
          onSearch={() => app.setView('search')}
          onCreate={createLooseNote}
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
          {app.view === 'settings' && <SettingsView vault={app.vault} onReset={app.resetVault} />}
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
