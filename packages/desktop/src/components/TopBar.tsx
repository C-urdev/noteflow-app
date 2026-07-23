import {
  Command,
  MagnifyingGlass,
  Plus,
  SidebarSimple,
} from '@phosphor-icons/react';
import type { AppView } from '../hooks/useVault.js';

interface TopBarProps {
  view: AppView;
  contextLabel: string;
  explorerOpen: boolean;
  inspectorOpen: boolean;
  onToggleExplorer: () => void;
  onToggleInspector: () => void;
  onSearch: () => void;
  onCreate: () => void;
}

const viewTitles: Record<AppView, string> = {
  flow: 'Flow',
  notes: 'Notes',
  today: 'Today',
  search: 'Search',
  settings: 'Settings',
};

export function TopBar({
  view,
  contextLabel,
  explorerOpen,
  inspectorOpen,
  onToggleExplorer,
  onToggleInspector,
  onSearch,
  onCreate,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar__leading">
        <button
          className="icon-button"
          type="button"
          onClick={onToggleExplorer}
          aria-label={explorerOpen ? 'Hide explorer' : 'Show explorer'}
          title={explorerOpen ? 'Hide explorer' : 'Show explorer'}
        >
          <SidebarSimple size={19} />
        </button>
        <div className="breadcrumbs">
          <strong>{viewTitles[view]}</strong>
          {contextLabel && <><span>/</span><span>{contextLabel}</span></>}
        </div>
      </div>

      <div className="top-bar__actions">
        <button className="command-button" type="button" onClick={onSearch}>
          <MagnifyingGlass size={16} />
          <span>Search</span>
          <kbd><Command size={12} />K</kbd>
        </button>
        <button className="icon-button inspector-toggle" type="button" onClick={onToggleInspector} aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'} title={inspectorOpen ? 'Hide inspector' : 'Show inspector'}>
          <SidebarSimple className="icon-flip" size={19} />
        </button>
        <button className="button button--primary" type="button" onClick={onCreate}>
          <Plus size={16} weight="bold" />
          New note
        </button>
      </div>
    </header>
  );
}
