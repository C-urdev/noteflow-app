import {
  CaretDown,
  FileText,
  FolderSimple,
  Hash,
  Kanban,
  Plus,
} from '@phosphor-icons/react';
import type { VaultSnapshot } from '@noteflow/vault-core';
import type { AppView } from '../hooks/useVault.js';

interface ExplorerProps {
  vault: VaultSnapshot;
  view: AppView;
  selectedNoteId: string | null;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  open: boolean;
}

export function Explorer({
  vault,
  view,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  open,
}: ExplorerProps) {
  const notes = vault.notes
    .filter((note) => !note.archivedAt)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const tags = [...new Set(notes.flatMap((note) => note.tags))].sort();

  return (
    <aside className="explorer" data-open={open} aria-label="Vault explorer">
      <div className="vault-switcher">
        <span className="vault-switcher__mark">N</span>
        <span className="vault-switcher__name">{vault.name}</span>
        <CaretDown size={14} aria-hidden="true" />
      </div>

      <div className="explorer__actions">
        <button className="button button--primary button--full" type="button" onClick={onCreateNote}>
          <Plus size={16} weight="bold" />
          New note
        </button>
      </div>

      <div className="explorer__scroll">
        <section className="explorer-section">
          <div className="explorer-section__label">Workspace</div>
          <button className="explorer-row" type="button">
            <FolderSimple size={17} />
            <span>Notes</span>
            <span className="explorer-row__count">{notes.filter((note) => note.path.startsWith('Notes/')).length}</span>
          </button>
          <button className="explorer-row" type="button">
            <FolderSimple size={17} />
            <span>Daily</span>
            <span className="explorer-row__count">{notes.filter((note) => note.path.startsWith('Daily/')).length}</span>
          </button>
        </section>

        {view === 'flow' && (
          <section className="explorer-section">
            <div className="explorer-section__label">Boards</div>
            {vault.boards.map((board) => (
              <button className="explorer-row" data-active key={board.id} type="button">
                <Kanban size={17} />
                <span>{board.name}</span>
                <span className="explorer-row__count">
                  {notes.filter((note) => note.flow?.boardId === board.id).length}
                </span>
              </button>
            ))}
          </section>
        )}

        <section className="explorer-section">
          <div className="explorer-section__label">Recent notes</div>
          {notes.slice(0, 8).map((note) => (
            <button
              className="explorer-row explorer-row--note"
              data-active={selectedNoteId === note.id}
              key={note.id}
              type="button"
              onClick={() => onSelectNote(note.id)}
            >
              <FileText size={16} />
              <span>{note.title}</span>
            </button>
          ))}
        </section>

        <section className="explorer-section explorer-section--tags">
          <div className="explorer-section__label">Tags</div>
          {tags.slice(0, 7).map((tag) => (
            <div className="explorer-row explorer-row--static" key={tag}>
              <Hash size={15} />
              <span>{tag}</span>
            </div>
          ))}
        </section>
      </div>
    </aside>
  );
}
