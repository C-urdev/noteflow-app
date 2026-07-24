import { FileText, MagnifyingGlass, Paperclip } from '@phosphor-icons/react';
import { searchVault, type VaultSnapshot } from '@noteflow/vault-core';
import { EmptyState } from '../components/EmptyState.js';

interface SearchViewProps {
  vault: VaultSnapshot;
  query: string;
  onQueryChange: (query: string) => void;
  onOpenNote: (id: string) => void;
}

function snippet(body: string, query: string): string {
  const clean = body.replace(/[#*_`>\[\]]/g, '').trim();
  if (!query) return clean.slice(0, 150);
  const index = clean.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  const start = Math.max(0, index - 35);
  return clean.slice(start, start + 150);
}

export function SearchView({ vault, query, onQueryChange, onOpenNote }: SearchViewProps) {
  const results = query.trim() ? searchVault(vault, query) : [];
  const notesName = vault.name.toLocaleLowerCase().endsWith('notes') ? vault.name : `${vault.name} notes`;

  return (
    <div className="view search-view">
      <div className="search-hero">
        <div>
          <h1>Search your notes</h1>
          <p>Find text, tags, tasks, paths, and attachment names.</p>
        </div>
        <label className="search-field search-field--large">
          <MagnifyingGlass size={21} />
          <input autoFocus value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={`Search ${notesName}`} aria-label="Search notes" />
          {query && <kbd>Esc</kbd>}
        </label>
      </div>

      {!query.trim() ? (
        <div className="search-suggestions">
          <div className="search-suggestions__label">Try searching for</div>
          <button type="button" onClick={() => onQueryChange('product')}>product</button>
          <button type="button" onClick={() => onQueryChange('sync')}>sync</button>
          <button type="button" onClick={() => onQueryChange('desktop')}>desktop</button>
        </div>
      ) : results.length ? (
        <div className="search-results">
          <div className="search-results__header"><strong>{results.length} {results.length === 1 ? 'result' : 'results'}</strong><span>in {vault.name}</span></div>
          {results.map((note) => (
            <button className="search-result" type="button" key={note.id} onClick={() => onOpenNote(note.id)}>
              <span className="search-result__icon"><FileText size={18} /></span>
              <span className="search-result__content">
                <strong>{note.title}</strong>
                <small>{note.path}</small>
                <p>{snippet(note.body, query)}</p>
                <span className="search-result__tags">{note.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</span>
              </span>
              {note.attachments.length > 0 && <span className="search-result__attachments"><Paperclip size={14} />{note.attachments.length}</span>}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState icon={<MagnifyingGlass size={26} />} title="No matching notes" description="Try a different word, tag, or attachment name." />
      )}
    </div>
  );
}
