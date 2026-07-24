import {
  CalendarBlank,
  GearSix,
  Kanban,
  MagnifyingGlass,
  NotePencil,
  Plus,
} from '@phosphor-icons/react';
import type { AppView } from '../hooks/useVault.js';

interface AppRailProps {
  view: AppView;
  onViewChange: (view: AppView) => void;
  notesName: string;
  onCreateNote: () => void;
}

const navigation = [
  { id: 'flow' as const, label: 'Flow', icon: Kanban },
  { id: 'notes' as const, label: 'Notes', icon: NotePencil },
  { id: 'today' as const, label: 'Today', icon: CalendarBlank },
  { id: 'search' as const, label: 'Search', icon: MagnifyingGlass },
];

export function AppRail({ view, onViewChange, notesName, onCreateNote }: AppRailProps) {
  return (
    <>
      <aside className="app-rail" aria-label="Primary navigation">
        <button className="brand-button" type="button" aria-label={notesName} title={notesName}>
          <span>N</span>
        </button>

        <button className="rail-create-button" type="button" onClick={onCreateNote} aria-label="New note" title="New note">
          <Plus size={21} weight="bold" />
        </button>

        <nav className="app-rail__nav">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className="rail-button"
                data-active={view === item.id}
                type="button"
                onClick={() => onViewChange(item.id)}
                aria-label={item.label}
                aria-current={view === item.id ? 'page' : undefined}
                title={item.label}
              >
                <Icon size={20} weight={view === item.id ? 'fill' : 'regular'} />
              </button>
            );
          })}
        </nav>

        <button
          className="rail-button rail-button--settings"
          data-active={view === 'settings'}
          type="button"
          onClick={() => onViewChange('settings')}
          aria-label="Settings"
          aria-current={view === 'settings' ? 'page' : undefined}
          title="Settings"
        >
          <GearSix size={20} weight={view === 'settings' ? 'fill' : 'regular'} />
        </button>
      </aside>

      <nav className="mobile-nav" aria-label="Primary navigation">
        <button type="button" onClick={onCreateNote}>
          <Plus size={21} weight="bold" />
          <span>New</span>
        </button>
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              data-active={view === item.id}
              type="button"
              onClick={() => onViewChange(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
            >
              <Icon size={21} weight={view === item.id ? 'fill' : 'regular'} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
