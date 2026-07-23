# NoteFlow Repository Structure

## Runtime Path

`package.json` makes NoteFlow the default startup surface. `prestart` compiles `@noteflow/vault-core`, then `@noteflow/desktop` opens the Tauri desktop shell. `start:web` keeps the browser-only Vite preview on loopback-only `127.0.0.1:5175`.

## Active NoteFlow Packages

### `packages/vault-core`

The platform-neutral source of truth for vaults, boards, notes, Flow placement, checklists, attachments, tags, and priorities. Its operations are immutable and contain no React, browser, filesystem, or network code.

### `packages/desktop`

The current runnable client and Tauri desktop shell. React components consume vault-core operations through `useVault()`. `BrowserVaultStore` is the only persistence boundary and stores the preview vault under `noteflow:desktop-preview:v1` in local storage.

Main areas:

- `src/components` - shell, explorer, inspector, cards, dialogs, and editor controls
- `src/views` - Flow, Notes, Today, Search, and Settings
- `src/logic` - deterministic presentation selectors
- `src/data` - persistence adapters
- `src/hooks` - application state and mutation orchestration
- `src-tauri` - native Tauri app wrapper, desktop window config, permissions, icons, and Rust entrypoint

## Approved Later Slices

The browser adapter deliberately leaves room for a native persistence adapter. Later work will add portable Markdown vault storage, optional at-rest encryption, provider-neutral sync, migrated NoteFlow MCP tools, and packaged iOS/Android clients. Those capabilities are not represented as complete in the current preview.
