# NoteFlow Production and Codex MCP Design

**Status:** Draft for implementation approval
**Owner:** NoteFlow desktop
**Last updated:** July 25, 2026

## Context Snapshot

NoteFlow is a Tauri 2 desktop app with a React/Vite frontend and a platform-neutral
`@noteflow/vault-core` package. The current production risk is that the app still
persists the active vault through `BrowserVaultStore` in `localStorage`, while the
Settings screen advertises storage, encryption, and MCP capabilities that are not
fully backed by native services. The Tauri backend currently exposes only a folder
picker command.

The target product is a local-first production desktop notes app that can also be
used from Codex through MCP. Codex access is local machine automation, not public
internet exposure. Hosted sync can come later as a separate authenticated service.

## Goals

- Replace preview-only vault persistence with durable native vault storage.
- Keep browser preview mode available, but label it honestly as preview mode.
- Make Settings controls operate real services or show a disabled state with a
  specific reason.
- Expose NoteFlow to Codex through a loopback-only MCP server.
- Provide a copyable Codex config snippet that matches the user's local
  `url` plus `bearer_token_env_var` MCP configuration style.
- Package and verify NoteFlow as a desktop app, including the MCP startup path.

## Non-goals

- Public internet access to the desktop MCP server.
- Hosted user accounts or cloud collaboration in this plan.
- Mobile apps.
- Automatic bidirectional background folder watching.
- Silent conflict merging.

## Production Architecture

```text
React desktop UI
  -> useVault / useSettings hooks
    -> typed desktop bridge
      -> Tauri commands
        -> native vault store
        -> folder sync service
        -> encrypted envelope service
        -> loopback MCP service

Codex
  -> ~/.codex/config.toml
    -> http://127.0.0.1:<port>/mcp
      -> NoteFlow MCP service
        -> same vault service used by the app
```

The native vault store is the production source of truth. Browser localStorage
remains only a web-preview fallback. The MCP service must never read a separate
copy of vault data; it talks to the same vault service used by the app, so Codex
and the desktop UI see the same notes.

## Data and Storage

Production storage uses a user-selected folder containing:

```text
noteflow.vault.json
noteflow.settings.json
noteflow.lock
backups/
exports/
```

`noteflow.vault.json` contains a versioned `VaultSnapshot` while encryption is
disabled. When encryption is enabled, the folder stores `noteflow.vault.nfvault`
with a versioned encrypted envelope instead of plaintext vault JSON.

All writes use temp-file replacement:

```text
noteflow.vault.json.tmp -> fsync -> rename to noteflow.vault.json
```

If a write fails, the previous valid vault file remains untouched.

## MCP Behavior for Codex

The MCP server starts only from an explicit Settings action. It binds to
`127.0.0.1` and returns a token once. The user stores that token in an
environment variable, then adds a Codex MCP entry:

```toml
[mcp_servers.noteflow]
url = "http://127.0.0.1:47832/mcp"
bearer_token_env_var = "NOTEFLOW_MCP_TOKEN"
```

The MCP service supports the Streamable HTTP style that Codex can connect to via
a URL-based MCP server configuration. The first implementation only needs tools,
not resources or prompts.

Allowed tools:

| Tool | Purpose | Mutation |
| --- | --- | --- |
| `noteflow_list_notes` | Return note ids, titles, paths, tags, and updated time. | No |
| `noteflow_search_notes` | Search title, body, path, and tags. | No |
| `noteflow_read_note` | Return one note by id. | No |
| `noteflow_create_note` | Create one note with title/body/path/tags. | Yes |
| `noteflow_update_note` | Update title/body/path/tags for one note. | Yes |

The server rejects every request when the vault is locked, the token is missing,
or the bearer token is wrong. The MCP token is never written to logs or persisted
in plaintext by NoteFlow.

## Settings UX

Settings needs honest states:

- Storage: `Preview`, `Folder`, `Encrypted`, `Error`.
- Folder sync: `Choose folder`, `Sync now`, `Last synced`, conflict count.
- Encryption: `Enable`, `Unlock`, `Lock`, `Disable only after confirmation`.
- MCP: `Start MCP`, `Stop MCP`, `Copy Codex config`, `Copy env token command`.

The MCP section should make the connection path obvious:

1. Start MCP.
2. Copy token command.
3. Add the Codex config snippet.
4. Restart Codex or reload MCP servers.
5. Ask Codex to use the NoteFlow tools.

## Security Rules

- MCP binds only to `127.0.0.1`, never `0.0.0.0`.
- MCP starts disabled on every app launch.
- Starting MCP requires an unlocked vault.
- Locking the vault stops MCP immediately.
- A failed unlock never starts MCP.
- The bearer token must have at least 128 bits of entropy.
- Note bodies and tokens must not be logged.
- The app should keep the latest successful backup before storage migrations.

## Production Readiness

A release is production-ready only when all of these pass:

- Desktop unit tests.
- Vault-core unit tests.
- Rust native tests.
- Frontend production build.
- Tauri desktop build.
- Manual smoke test: create note, restart app, confirm note persists.
- Manual smoke test: start MCP, connect Codex, list/read/create/update notes.
- Manual smoke test: stop MCP, confirm Codex cannot use NoteFlow tools.
- Manual smoke test: lock vault, confirm MCP stops.

## Delivery Sequence

1. Native vault persistence.
2. Folder sync and conflict reporting.
3. Encryption and lock state.
4. MCP service core and Codex config generation.
5. Settings UI wiring for production states.
6. Packaging and production verification.

## Open Decision

This plan intentionally keeps online/cloud sync out of the first production
release. After local production and Codex MCP are stable, hosted sync should get
its own design covering auth, accounts, remote storage, conflict protocol, and
key management.
