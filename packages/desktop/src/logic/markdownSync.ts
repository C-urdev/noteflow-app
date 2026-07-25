import type { VaultSnapshot } from '@noteflow/vault-core';

export interface SyncFile {
  path: string;
  noteId: string;
  revision: string;
  content: string;
}

export interface SyncConflict {
  noteId: string;
  path: string;
}

function markdownPath(path: string): string {
  const trimmed = path.replaceAll('\\', '/').replace(/^\/+/, '');
  return trimmed.endsWith('.md') ? trimmed : `${trimmed}.md`;
}

function yamlScalar(value: string): string {
  return JSON.stringify(value);
}

export function exportVaultMarkdown(vault: VaultSnapshot): SyncFile[] {
  return vault.notes
    .filter((note) => !note.archivedAt)
    .map((note) => ({
      path: markdownPath(note.path || `Notes/${note.title || note.id}.md`),
      noteId: note.id,
      revision: note.updatedAt,
      content: `---\nid: ${yamlScalar(note.id)}\nrevision: ${yamlScalar(note.updatedAt)}\n---\n\n# ${note.title}\n\n${note.body}\n`,
    }));
}

export function detectSyncConflicts(local: SyncFile[], external: SyncFile[]): { writes: SyncFile[]; conflicts: SyncConflict[] } {
  const externalByPath = new Map(external.map((file) => [file.path, file]));
  const writes: SyncFile[] = [];
  const conflicts: SyncConflict[] = [];

  for (const file of local) {
    const existing = externalByPath.get(file.path);
    if (!existing || existing.content === file.content) {
      writes.push(file);
      continue;
    }
    if (existing.noteId === file.noteId && existing.revision !== file.revision) {
      conflicts.push({ noteId: file.noteId, path: file.path });
      continue;
    }
    conflicts.push({ noteId: file.noteId, path: file.path });
  }

  return { writes, conflicts };
}
