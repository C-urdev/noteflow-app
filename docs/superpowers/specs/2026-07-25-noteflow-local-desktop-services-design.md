# NoteFlow Local Desktop Services Design

**Status:** Approved  
**Owner:** NoteFlow desktop  
**Last updated:** July 25, 2026

## Scope

Turn NoteFlow's display-only Settings screen into a local-first desktop vault
with working preferences, folder sync, encryption, and opt-in localhost MCP
automation.

## Abstract

NoteFlow currently runs in a Tauri shell but persists its preview vault in
browser local storage. Its Settings tabs do not switch content, the theme
picker is disabled, and Folder sync, MCP automation, and Notes encryption are
status labels rather than working features.

The desktop client will use a typed Tauri bridge for all side effects. React
will own presentation, validation feedback, and consent; native services will
own paths, atomic writes, encryption envelopes, and MCP lifecycle. A control
may only report success after its durable setting or native operation succeeds.

## Goals

- Every Settings control changes persisted state or invokes a real desktop
  operation.
- Support manual folder synchronization without silently overwriting a
  conflicting note.
- Encrypt vault data with an Argon2id-derived key and AES-256-GCM envelope.
- Provide opt-in, token-protected MCP automation on `127.0.0.1` only.
- Apply accessible, semantic status colors and persisted Light, Dark, and
  System themes.

## Non-goals

- Cloud accounts, hosted sync, or remote collaboration.
- Background file watching and automatic conflict merging.
- Passphrase recovery.
- Access to a locked vault through MCP or any other integration.

## Settings Information Architecture

### General

- Show vault name, current storage location, and persistent storage status.
- Let the user select or disconnect a local vault folder.
- Keep reset as a confirmed destructive action.

### Notes

- Show and change manual sync behavior.
- Provide a `Sync now` action, last-success timestamp, and conflict list.
- Use Markdown files for unencrypted vaults. When encryption is enabled, write
  encrypted note envelopes to the selected folder instead; plaintext Markdown
  is never written.

### Editor

- Persist theme (`light`, `dark`, or `system`) and editor presentation
  preferences.
- Apply theme tokens before the settings view renders.
- Use one accent color for selection and focus, green only for healthy states,
  amber for attention/conflicts, and red only for destructive/error states.

### MCP

- Start and stop an explicit local MCP bridge for the unlocked vault.
- Bind only to `127.0.0.1` and require a generated, short-lived bearer token.
- Expose only an allow-list of note tools: list, search, read, create, and
  update.
- Stop the bridge immediately when the vault locks, the token expires, or the
  user turns it off.

### Encryption

- Enable encryption through a user-entered passphrase.
- Derive the vault key with Argon2id and encrypt a versioned envelope with
  AES-256-GCM.
- Store only ciphertext, salt, nonce, and format metadata; never persist or
  log the passphrase or derived key.
- Keep the passphrase and derived key only in memory while the vault is
  unlocked. A forgotten passphrase cannot be recovered.

## Architecture

```text
React Settings UI
  -> typed Tauri bridge
    -> preference store
    -> vault persistence service
    -> folder sync service
    -> encryption service
    -> localhost MCP bridge
```

| Component | Responsibility | Durable state | Failure behavior |
| --- | --- | --- | --- |
| Preference store | Theme, editor preferences, selected folder, capability state | Local settings file, browser-preview fallback | Use safe defaults and show a recoverable save error. |
| Vault persistence | Load and save versioned vault formats | Selected folder and manifest | Fail closed for encrypted data; do not discard unsaved in-memory changes. |
| Folder sync | Import/export Markdown or encrypted envelopes | User-selected folder | Report conflicts; never overwrite automatically. |
| Encryption | Derive key and encrypt/decrypt vault envelope | Ciphertext with salt, nonce, format version | Use atomic replacement and retain the prior valid ciphertext on failure. |
| MCP bridge | Serve approved note tools while unlocked | In-process lifecycle/audit state | Stop on lock, token expiry, bind error, or user action. |

## Data Contracts

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `theme` | `PreferenceTheme` | Yes | `light`, `dark`, or `system`. |
| `vaultPath` | `string \| null` | No | User-selected absolute folder, native-validated. |
| `formatVersion` | `number` | Yes | Unsupported versions are rejected without modifying data. |
| `encryption` | `EncryptionConfig` | Yes | Format metadata, salt, nonce, and lock state; never a passphrase. |
| `syncRevision` | `string` | Yes | Per-note revision for local conflict detection. |
| `mcpCapabilities` | `McpCapability[]` | Yes | Explicit local tool allow-list. |
| `operationStatus` | `OperationStatus` | Yes | Healthy, attention, or error state for status UI and retry. |

## Lifecycle and Consistency

1. A user invokes a settings action: save preference, choose folder, sync, enable
   encryption, unlock, lock, start MCP, stop MCP, or reset.
2. The UI validates form state; native code validates paths, format versions,
   encryption state, and MCP token state.
3. Native services perform the requested operation against a snapshot of the
   active preference and vault revision.
4. Vault and configuration writes use an atomic temporary-file replacement.
5. The UI receives a typed result, updates semantic status and last-success
   time, and exposes a specific retry action for recoverable failures.

Repeated sync with the same note id, revision, and content hash is a no-op.
If local and folder revisions diverge, NoteFlow records a conflict and does not
choose a winner automatically. Failed writes retain the prior valid file.

## Security and Privacy

- The app is single-user and local-first. Folder access requires a path chosen
  by the user.
- No note titles, bodies, passphrases, decrypted payloads, or MCP tokens enter
  logs.
- MCP listens only on `127.0.0.1`, needs an explicit start action and token,
  and cannot operate while the vault is locked.
- Encryption and MCP begin disabled. Debug tooling cannot bypass lock state.
- Reset removes only NoteFlow-managed local data after confirmation.

## Operational Readiness

- A success result means the related setting is persisted or the native
  operation completed.
- A native failure must preserve prior data and return structured retry
  guidance; corruption or silent overwrite blocks release.
- Browser-preview and packaged Tauri modes both need automated tests and a
  manual smoke test.
- Each encryption slice must prove successful round-trip, wrong-passphrase
  rejection, failed-write safety, and absence of plaintext persistence.

## Alternatives Considered

| Alternative | Decision |
| --- | --- |
| UI-only preferences | Rejected: it leaves the advertised desktop capabilities nonfunctional. |
| Cloud-backed sync | Rejected: it adds accounts, hosting, remote key management, and privacy obligations. |
| Plaintext Markdown with an encryption checkbox | Rejected: it would make an encrypted synced folder a false claim. |
| Unauthenticated always-on MCP | Rejected: it exposes local note actions without consent or token protection. |

## Delivery Sequence

1. **Preferences and Settings UI** — working tabs, semantic states, reset flow,
   and Light/Dark/System themes persisted across restart.
2. **Native vault folder and manual sync** — selected-folder persistence,
   Markdown round-trip for unencrypted vaults, and conflict-safe sync.
3. **Encryption** — passphrase unlock/lock, encrypted envelope storage, and
   encrypted-folder sync.
4. **Local MCP bridge** — allow-listed tools, loopback token protection,
   stop-on-lock behavior, and packaged-app validation.

Each step must pass targeted tests, the desktop test suite, and a Tauri smoke
test before the next starts.
