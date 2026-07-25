# NoteFlow Repository Structure

## Runtime Path

`package.json` makes NoteFlow the default startup surface. `prestart` compiles `@noteflow/vault-core`, then `@noteflow/desktop` opens the Tauri desktop shell. `start:web` keeps the browser-only Vite preview on loopback-only `127.0.0.1:5175`.

## Active NoteFlow Packages

### `packages/vault-core`

The platform-neutral source of truth for vaults, boards, notes, Flow placement, checklists, attachments, tags, and priorities. Its operations are immutable and contain no React, browser, filesystem, or network code.

### `packages/desktop`

The current runnable client and Tauri desktop shell. React components consume vault-core operations through `useVault()`. Browser preview mode still uses `BrowserVaultStore` under `noteflow:desktop-preview:v1`, while packaged desktop mode can use a user-selected native vault folder containing `noteflow.vault.json`.

Main areas:

- `src/components` - shell, explorer, inspector, cards, dialogs, and editor controls
- `src/views` - Flow, Notes, Today, Search, and Settings
- `src/logic` - deterministic presentation selectors
- `src/data` - persistence adapters
- `src/hooks` - application state and mutation orchestration
- `src-tauri` - native Tauri app wrapper, desktop window config, permissions, icons, and Rust entrypoint

Native desktop services now own production vault file reads/writes, encrypted vault envelopes, lock-state transitions, and the opt-in Codex MCP service. The MCP service is started only from Settings, binds to `127.0.0.1`, requires a generated bearer token via `NOTEFLOW_MCP_TOKEN`, and exposes only list/search/read/create/update note tools.

## Approved Later Slices

Later work will add portable Markdown-per-note storage, cloud/online sync, provider-neutral conflict resolution, richer encryption unlock flows, and packaged iOS/Android clients. Hosted online sync is intentionally separate from the local desktop Codex MCP service.
