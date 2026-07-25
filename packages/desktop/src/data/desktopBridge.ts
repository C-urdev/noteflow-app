import type { OperationResult } from '../contracts/settings.js';

export type DesktopInvoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

export interface DesktopBridge {
  readonly native: boolean;
  chooseVaultFolder(): Promise<OperationResult<string | null>>;
}

const FOLDER_UNAVAILABLE = 'Folder sync is available in the NoteFlow desktop app.';

export function createDesktopBridge(invoke: DesktopInvoke | undefined): DesktopBridge {
  return {
    native: Boolean(invoke),
    async chooseVaultFolder(): Promise<OperationResult<string | null>> {
      if (!invoke) return { kind: 'unavailable', message: FOLDER_UNAVAILABLE };
      try {
        const value = await invoke('choose_vault_folder');
        if (value === null || typeof value === 'string') return { kind: 'success', value };
        return { kind: 'error', message: 'NoteFlow received an invalid folder selection.' };
      } catch (error) {
        return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to choose a vault folder.' };
      }
    },
  };
}
