import type { NoteRecord, VaultSnapshot } from '@noteflow/vault-core';

export interface TodaySections {
  activeTask: NoteRecord | null;
  overdue: NoteRecord[];
  dueToday: NoteRecord[];
  dailyNote: NoteRecord | null;
  recent: NoteRecord[];
}

function localDateKey(now: Date): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodaySections(vault: VaultSnapshot, now = new Date()): TodaySections {
  const today = localDateKey(now);
  const active = vault.notes.filter((note) => !note.archivedAt);
  const unfinished = active.filter((note) => note.flow && note.flow.columnId !== 'done');

  return {
    activeTask: active.find((note) => note.flow?.pinned) ?? null,
    overdue: unfinished
      .filter((note) => Boolean(note.flow?.dueDate && note.flow.dueDate < today))
      .sort((left, right) => (left.flow?.dueDate ?? '').localeCompare(right.flow?.dueDate ?? '')),
    dueToday: unfinished
      .filter((note) => note.flow?.dueDate === today)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    dailyNote: active.find((note) => note.path === `Daily/${today}.md`) ?? null,
    recent: [...active]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .slice(0, 5),
  };
}
