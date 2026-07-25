import { describe, expect, it } from 'vitest';
import { createDesktopBridge } from './desktopBridge.js';

describe('desktop bridge', () => {
  it('marks native-only actions unavailable in browser mode', async () => {
    const bridge = createDesktopBridge(undefined);

    await expect(bridge.chooseVaultFolder()).resolves.toEqual({
      kind: 'unavailable',
      message: 'Folder sync is available in the NoteFlow desktop app.',
    });
  });

  it('forwards supported commands through the supplied invoker', async () => {
    const calls: Array<{ command: string; args: unknown }> = [];
    const bridge = createDesktopBridge(async (command, args) => {
      calls.push({ command, args });
      return 'C:/Notes';
    });

    await expect(bridge.chooseVaultFolder()).resolves.toEqual({ kind: 'success', value: 'C:/Notes' });
    expect(calls).toEqual([{ command: 'choose_vault_folder', args: undefined }]);
  });

  it('normalizes mcp status returned by the native bridge', async () => {
    const bridge = createDesktopBridge(async (command) => {
      if (command !== 'get_mcp_status') throw new Error('unexpected command');
      return {
        running: true,
        port: 47832,
        tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
        configSnippet: '[mcp_servers.noteflow]\nurl = "http://127.0.0.1:47832/mcp"\nbearer_token_env_var = "NOTEFLOW_MCP_TOKEN"',
      };
    });

    await expect(bridge.getMcpStatus()).resolves.toEqual({
      kind: 'success',
      value: {
        running: true,
        port: 47832,
        tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
        configSnippet: '[mcp_servers.noteflow]\nurl = "http://127.0.0.1:47832/mcp"\nbearer_token_env_var = "NOTEFLOW_MCP_TOKEN"',
      },
    });
  });
});
