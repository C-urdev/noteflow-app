import { describe, expect, it } from 'vitest';
import { detectSyncConflicts, exportVaultMarkdown, type SyncFile } from './markdownSync.js';
import { createSampleVault } from '@noteflow/vault-core';

describe('markdown sync', () => {
  it('reports a changed external note instead of overwriting it', () => {
    const local: SyncFile[] = [{ path: 'Notes/Plan.md', noteId: 'note-1', revision: '2026-07-25T10:00:00.000Z', content: 'local' }];
    const external: SyncFile[] = [{ path: 'Notes/Plan.md', noteId: 'note-1', revision: '2026-07-25T11:00:00.000Z', content: 'external' }];

    expect(detectSyncConflicts(local, external)).toEqual({
      writes: [],
      conflicts: [{ noteId: 'note-1', path: 'Notes/Plan.md' }],
    });
  });

  it('exports active notes as Markdown with stable note metadata', () => {
    const vault = createSampleVault();

    const files = exportVaultMarkdown(vault);

    expect(files).toHaveLength(vault.notes.filter((note) => !note.archivedAt).length);
    expect(files[0]?.content).toContain('id:');
    expect(files[0]?.content).toContain('# ');
  });
});
