import {
  Command,
  MagnifyingGlass,
  SidebarSimple,
} from '@phosphor-icons/react';
import type { AppView } from '../hooks/useVault.js';

interface TopBarProps {
  view: AppView;
  contextLabel: string;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onSearch: () => void;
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
  inspectorOpen,
  onToggleInspector,
  onSearch,
}: TopBarProps) {
  return (
    <header className="top-bar">
      <div className="top-bar__leading">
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
      </div>
    </header>
  );
}
