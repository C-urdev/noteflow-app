import type { McpStartResult, McpStatus, OperationResult } from '../contracts/settings.js';

export type DesktopInvoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

export interface DesktopBridge {
  readonly native: boolean;
  chooseVaultFolder(): Promise<OperationResult<string | null>>;
  getMcpStatus(): Promise<OperationResult<McpStatus>>;
  startMcp(folderPath: string | null): Promise<OperationResult<McpStartResult>>;
  stopMcp(): Promise<OperationResult<McpStatus>>;
}

const FOLDER_UNAVAILABLE = 'Folder sync is available in the NoteFlow desktop app.';
const MCP_UNAVAILABLE = 'MCP is available in the NoteFlow desktop app after native services are enabled.';

function isMcpStatus(value: unknown): value is McpStatus {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<McpStatus>;
  return (
    typeof candidate.running === 'boolean'
    && (candidate.port === null || typeof candidate.port === 'number')
    && candidate.tokenEnvVar === 'NOTEFLOW_MCP_TOKEN'
    && (candidate.configSnippet === null || typeof candidate.configSnippet === 'string')
  );
}

function isMcpStartResult(value: unknown): value is McpStartResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<McpStartResult>;
  return isMcpStatus(candidate.status) && typeof candidate.token === 'string' && candidate.token.length > 0;
}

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
    async getMcpStatus(): Promise<OperationResult<McpStatus>> {
      if (!invoke) return { kind: 'unavailable', message: MCP_UNAVAILABLE };
      try {
        const value = await invoke('get_mcp_status');
        if (isMcpStatus(value)) return { kind: 'success', value };
        return { kind: 'error', message: 'NoteFlow received an invalid MCP status.' };
      } catch (error) {
        return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to read MCP status.' };
      }
    },
    async startMcp(folderPath: string | null): Promise<OperationResult<McpStartResult>> {
      if (!invoke) return { kind: 'unavailable', message: MCP_UNAVAILABLE };
      try {
        const value = await invoke('start_mcp', { folderPath });
        if (isMcpStartResult(value)) return { kind: 'success', value };
        return { kind: 'error', message: 'NoteFlow received an invalid MCP start response.' };
      } catch (error) {
        return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to start MCP.' };
      }
    },
    async stopMcp(): Promise<OperationResult<McpStatus>> {
      if (!invoke) return { kind: 'unavailable', message: MCP_UNAVAILABLE };
      try {
        const value = await invoke('stop_mcp');
        if (isMcpStatus(value)) return { kind: 'success', value };
        return { kind: 'error', message: 'NoteFlow received an invalid MCP stop response.' };
      } catch (error) {
        return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to stop MCP.' };
      }
    },
  };
}
