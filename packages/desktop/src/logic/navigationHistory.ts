export type NavigationView = 'flow' | 'notes' | 'today' | 'search' | 'settings';

export interface NavigationEntry {
  view: NavigationView;
  selectedNoteId: string | null;
}

export interface NavigationHistory {
  entries: NavigationEntry[];
  index: number;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface NavigationResult {
  history: NavigationHistory;
  entry: NavigationEntry;
}

function withFlags(entries: NavigationEntry[], index: number): NavigationHistory {
  return {
    entries,
    index,
    canGoBack: index > 0,
    canGoForward: index < entries.length - 1,
  };
}

function sameEntry(left: NavigationEntry, right: NavigationEntry): boolean {
  return left.view === right.view && left.selectedNoteId === right.selectedNoteId;
}

export function createNavigationHistory(entry: NavigationEntry): NavigationHistory {
  return withFlags([entry], 0);
}

export function pushNavigationEntry(history: NavigationHistory, entry: NavigationEntry): NavigationHistory {
  const current = history.entries[history.index];
  if (current && sameEntry(current, entry)) return withFlags(history.entries, history.index);

  const entries = [...history.entries.slice(0, history.index + 1), entry];
  return withFlags(entries, entries.length - 1);
}

export function navigateBack(history: NavigationHistory): NavigationResult {
  const index = Math.max(0, history.index - 1);
  const next = withFlags(history.entries, index);
  return { history: next, entry: next.entries[index]! };
}

export function navigateForward(history: NavigationHistory): NavigationResult {
  const index = Math.min(history.entries.length - 1, history.index + 1);
  const next = withFlags(history.entries, index);
  return { history: next, entry: next.entries[index]! };
}
