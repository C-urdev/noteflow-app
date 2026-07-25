import type { DesktopInvoke } from './desktopBridge.js';

export function getTauriInvoke(): DesktopInvoke | undefined {
  if (!('__TAURI_INTERNALS__' in window)) return undefined;
  return async (command: string, args?: Record<string, unknown>) => {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke(command, args);
  };
}
