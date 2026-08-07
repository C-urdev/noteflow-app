# NoteFlow

NoteFlow is a local-first notes workspace where every Flow card is also a note. The current runnable slice combines an Obsidian-style vault shell with Notion-like editing and a focused Inbox, Doing, Review, and Done workflow.

No account, authentication, or hosted service is required. The desktop preview persists its sample vault in browser storage on this machine.

## Run NoteFlow

```powershell
corepack pnpm install
corepack pnpm start
```

`pnpm start` builds the shared vault domain package and launches the NoteFlow Tauri desktop app. For a browser-only development preview, run `corepack pnpm start:web` and open [http://127.0.0.1:5175/](http://127.0.0.1:5175/).

## Current Features

- Persistent local sample vault with no sign-in
- Flow board with Inbox, Doing, Review, and Done columns
- Create, open, edit, move, pin, and archive notes
- Markdown-focused note editor and properties inspector
- Today dashboard for the active task, overdue work, and recent notes
- Full-vault search across titles, bodies, tags, and attachment names
- Live AI task Flow updates through the local MCP bridge (Inbox -> Doing -> Review -> Done)
- Responsive desktop and phone layouts
- Local settings and sample-vault reset

## Packages

- `packages/vault-core` - platform-neutral NoteFlow entities, selectors, and mutations
- `packages/desktop` - React and Vite desktop preview with browser persistence

See [STRUCTURE.md](STRUCTURE.md) for package boundaries and the next native slices.

## Verify

```powershell
corepack pnpm --filter @noteflow/vault-core test
corepack pnpm --filter @noteflow/desktop test
corepack pnpm build
corepack pnpm build:desktop
```
