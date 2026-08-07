# NoteFlow Architecture Context Map

NoteFlow is a local-first notes and task flow workspace built with TypeScript, React, Vite, and Tauri 2.0.

---

## Workspace Structure

The project is structured as a pnpm monorepo:

```
noteflow/
├── packages/
│   ├── vault-core/         # Pure TypeScript core logic (data models, Markdown parser, search, operations)
│   └── desktop/            # Tauri 2.0 desktop frontend & Rust backend wrapper
│       ├── src/            # React + Vite frontend application
│       └── src-tauri/      # Rust backend (Tauri CLI, local vault file I/O, MCP server bridge)
├── docs/                   # Architectural & technical documentation
├── scripts/                # Helper scripts (run-tauri.cjs)
└── package.json            # Root workspace scripts & dependencies
```

---

## Packages Overview

### 1. `@noteflow/vault-core` (`packages/vault-core`)
- **Purpose**: Zero-dependency domain model and core engine.
- **Key Modules**:
  - `vault.ts`: Data types (`VaultSnapshot`, `Note`, `TaskFlow`, `ChecklistItem`, `Attachment`).
  - `operations.ts`: Functional vault mutators (create note, edit note, search notes, tag filters, flow columns).
  - `markdown.ts`: Frontmatter parser and Markdown serializer for local storage.

### 2. `@noteflow/desktop` (`packages/desktop`)
- **Purpose**: React 18 user interface + Tauri desktop integration.
- **Frontend Stack**: React 18, `@phosphor-icons/react`, Vanilla CSS, Vite.
- **Rust Backend Stack (`packages/desktop/src-tauri`)**:
  - `lib.rs`: Tauri command router & application lifecycle.
  - `mcp.rs`: Standalone HTTP JSON-RPC MCP server (`http://127.0.0.1:<PORT>/mcp`).
  - `vault_store.rs`: Local filesystem vault I/O (`noteflow.vault.json`).

---

## MCP Server Bridge

NoteFlow includes a built-in Model Context Protocol (MCP) server for local AI automation.

- **Transport**: HTTP JSON-RPC at `http://127.0.0.1:<PORT>/mcp`
- **Auth**: Bearer token (`Authorization: Bearer <NOTEFLOW_MCP_TOKEN>`)
- **Exposed MCP Tools**:
  1. `noteflow_list_notes`: List active notes in vault.
  2. `noteflow_search_notes`: Search notes by text, title, or tag.
  3. `noteflow_read_note`: Retrieve full note by ID.
  4. `noteflow_create_note`: Create a new note in the vault.
  5. `noteflow_update_note`: Update title, body, path, or tags of an existing note.

---

## Workspace Scripts

- `pnpm start`: Build core and launch Tauri desktop app in dev mode.
- `pnpm start:web` / `pnpm dev`: Launch web-only Vite dev server (`http://127.0.0.1:5175`).
- `pnpm build`: Compile TypeScript and build production web bundle.
- `pnpm build:desktop`: Build production Tauri desktop executable.
- `pnpm test`: Run full unit & integration test suites (Vitest).
