# NoteFlow Production Codex MCP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make NoteFlow production-ready as a local-first desktop notes app and expose it to Codex through a loopback-only MCP server.

**Architecture:** `@noteflow/vault-core` remains the source of domain operations. The desktop app moves durable side effects behind a typed Tauri bridge and Rust services for vault files, encryption, and MCP. Codex connects to NoteFlow through `http://127.0.0.1:<port>/mcp` with a bearer token stored in an environment variable.

**Tech Stack:** React 18, TypeScript 5, Vitest 2, Tauri 2, Rust, serde, rfd, Argon2id, AES-256-GCM, loopback HTTP MCP transport.

## Global Constraints

- Do not expose the desktop MCP server beyond `127.0.0.1`.
- Do not put MCP tokens, note bodies, passphrases, or derived keys in logs.
- Browser preview may keep localStorage, but packaged desktop storage must use native files.
- MCP starts disabled on app launch.
- Locking the vault stops MCP immediately.
- Every Settings success state must correspond to persisted state or a completed native operation.
- Each task must run its focused test before implementation, then rerun the focused test after implementation.
- Do not mix this plan with unrelated UI/color commits already present in the worktree.

## File Structure

- Modify `packages/desktop/src/contracts/settings.ts` for production settings, storage, encryption, and MCP status types.
- Modify `packages/desktop/src/data/desktopBridge.ts` for typed Tauri command calls.
- Create `packages/desktop/src/data/nativeVault.ts` for app-side native vault adapter orchestration.
- Modify `packages/desktop/src/hooks/useVault.ts` so packaged desktop mode can load/save through native vault storage.
- Modify `packages/desktop/src/hooks/useSettings.ts` for folder, encryption, and MCP actions.
- Modify `packages/desktop/src/views/SettingsView.tsx` for production controls and Codex config snippets.
- Modify `packages/desktop/src/styles.css` only for controls introduced by this plan.
- Modify `packages/desktop/src-tauri/src/lib.rs` to register native services and commands.
- Create `packages/desktop/src-tauri/src/vault_store.rs` for atomic vault/settings file IO.
- Create `packages/desktop/src-tauri/src/encryption.rs` for encrypted vault envelopes.
- Create `packages/desktop/src-tauri/src/mcp.rs` for loopback MCP service lifecycle and JSON-RPC handling.
- Create `packages/desktop/src-tauri/tests/vault_store.rs`, `encryption.rs`, and `mcp.rs` for native service tests.
- Modify `packages/desktop/src-tauri/Cargo.toml` for new Rust dependencies.
- Update `STRUCTURE.md` after production storage and MCP behavior are implemented.

## Task 1: Production Settings Contracts

**Files:**
- Modify: `packages/desktop/src/contracts/settings.ts`
- Test: `packages/desktop/src/data/desktopBridge.test.ts`

**Interfaces:**
- Produces:
  - `StorageMode = 'preview' | 'folder' | 'encrypted'`
  - `McpStatus = { running: boolean; port: number | null; tokenEnvVar: 'NOTEFLOW_MCP_TOKEN'; configSnippet: string | null }`
  - `ProductionSettings = { storageMode: StorageMode; vaultPath: string | null; encryptionEnabled: boolean; mcp: McpStatus }`

- [ ] **Step 1: Write the failing bridge contract test**

Add this case to `packages/desktop/src/data/desktopBridge.test.ts`:

```ts
it('normalizes mcp status returned by the native bridge', async () => {
  const bridge = createDesktopBridge(async (command) => {
    if (command !== 'get_mcp_status') throw new Error('unexpected command');
    return {
      running: true,
      port: 47832,
      tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
      configSnippet: '[mcp_servers.noteflow]\\nurl = "http://127.0.0.1:47832/mcp"\\nbearer_token_env_var = "NOTEFLOW_MCP_TOKEN"',
    };
  });

  await expect(bridge.getMcpStatus()).resolves.toEqual({
    kind: 'success',
    value: {
      running: true,
      port: 47832,
      tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
      configSnippet: '[mcp_servers.noteflow]\\nurl = "http://127.0.0.1:47832/mcp"\\nbearer_token_env_var = "NOTEFLOW_MCP_TOKEN"',
    },
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `corepack pnpm --filter @noteflow/desktop test -- desktopBridge`

Expected: FAIL because `getMcpStatus` and `McpStatus` do not exist.

- [ ] **Step 3: Add settings/MCP types and bridge method**

Add these exports to `settings.ts`:

```ts
export type StorageMode = 'preview' | 'folder' | 'encrypted';

export interface McpStatus {
  running: boolean;
  port: number | null;
  tokenEnvVar: 'NOTEFLOW_MCP_TOKEN';
  configSnippet: string | null;
}

export interface ProductionSettings {
  storageMode: StorageMode;
  vaultPath: string | null;
  encryptionEnabled: boolean;
  mcp: McpStatus;
}
```

Extend `DesktopBridge` in `desktopBridge.ts`:

```ts
getMcpStatus(): Promise<OperationResult<McpStatus>>;
```

The implementation must call `invoke('get_mcp_status')` and validate every field before returning success.

- [ ] **Step 4: Run focused test**

Run: `corepack pnpm --filter @noteflow/desktop test -- desktopBridge`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/desktop/src/contracts/settings.ts packages/desktop/src/data/desktopBridge.ts packages/desktop/src/data/desktopBridge.test.ts
git commit -m "feat: add noteflow mcp settings contract"
```

## Task 2: Native Vault File Storage

**Files:**
- Create: `packages/desktop/src-tauri/src/vault_store.rs`
- Create: `packages/desktop/src-tauri/tests/vault_store.rs`
- Modify: `packages/desktop/src-tauri/src/lib.rs`
- Modify: `packages/desktop/src-tauri/Cargo.toml`

**Interfaces:**
- Consumes: `VaultSnapshot` JSON string from the desktop bridge.
- Produces:
  - `write_vault_file(folder_path: &str, contents: &str) -> Result<(), String>`
  - `read_vault_file(folder_path: &str) -> Result<Option<String>, String>`
  - Tauri commands `save_vault_snapshot(folder_path: String, contents: String)` and `load_vault_snapshot(folder_path: String)`

- [ ] **Step 1: Write native failing tests**

Create `packages/desktop/src-tauri/tests/vault_store.rs`:

```rust
use noteflow_lib::vault_store::{read_vault_file, write_vault_file};

#[test]
fn writes_and_reads_vault_atomically() {
    let dir = tempfile::tempdir().expect("temp dir");
    let path = dir.path().to_string_lossy().to_string();

    write_vault_file(&path, r#"{"id":"vault-1"}"#).expect("write vault");

    assert_eq!(
        read_vault_file(&path).expect("read vault"),
        Some(r#"{"id":"vault-1"}"#.to_string())
    );
}

#[test]
fn rejects_empty_folder_paths() {
    let error = write_vault_file("", "{}").expect_err("empty path rejected");
    assert!(error.contains("folder path"));
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml vault_store`

Expected: FAIL because `vault_store` and `tempfile` do not exist.

- [ ] **Step 3: Add native vault store**

Add `tempfile = "3"` under `[dev-dependencies]` in `Cargo.toml`.

Implement `vault_store.rs`:

```rust
use std::{fs, io::Write, path::PathBuf};

const VAULT_FILE: &str = "noteflow.vault.json";

fn resolve_folder(folder_path: &str) -> Result<PathBuf, String> {
    if folder_path.trim().is_empty() {
        return Err("A vault folder path is required.".to_string());
    }
    Ok(PathBuf::from(folder_path))
}

pub fn write_vault_file(folder_path: &str, contents: &str) -> Result<(), String> {
    let folder = resolve_folder(folder_path)?;
    fs::create_dir_all(&folder).map_err(|error| format!("Unable to create vault folder: {error}"))?;
    let target = folder.join(VAULT_FILE);
    let temp = folder.join(format!("{VAULT_FILE}.tmp"));
    {
        let mut file = fs::File::create(&temp).map_err(|error| format!("Unable to create vault temp file: {error}"))?;
        file.write_all(contents.as_bytes()).map_err(|error| format!("Unable to write vault temp file: {error}"))?;
        file.sync_all().map_err(|error| format!("Unable to flush vault temp file: {error}"))?;
    }
    fs::rename(&temp, &target).map_err(|error| format!("Unable to replace vault file: {error}"))?;
    Ok(())
}

pub fn read_vault_file(folder_path: &str) -> Result<Option<String>, String> {
    let folder = resolve_folder(folder_path)?;
    let target = folder.join(VAULT_FILE);
    if !target.exists() {
        return Ok(None);
    }
    fs::read_to_string(&target).map(Some).map_err(|error| format!("Unable to read vault file: {error}"))
}
```

Register commands in `lib.rs` and expose the module with `pub mod vault_store;`.

- [ ] **Step 4: Run native test**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml vault_store`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/desktop/src-tauri/Cargo.toml packages/desktop/src-tauri/Cargo.lock packages/desktop/src-tauri/src/lib.rs packages/desktop/src-tauri/src/vault_store.rs packages/desktop/src-tauri/tests/vault_store.rs
git commit -m "feat: add native noteflow vault storage"
```

## Task 3: Desktop Vault Adapter Wiring

**Files:**
- Create: `packages/desktop/src/data/nativeVault.ts`
- Create: `packages/desktop/src/data/nativeVault.test.ts`
- Modify: `packages/desktop/src/hooks/useVault.ts`
- Modify: `packages/desktop/src/data/desktopBridge.ts`

**Interfaces:**
- Consumes: Tauri commands from Task 2.
- Produces:
  - `NativeVaultStore.load(folderPath: string): Promise<VaultSnapshot | null>`
  - `NativeVaultStore.save(folderPath: string, snapshot: VaultSnapshot): Promise<void>`

- [ ] **Step 1: Write failing native vault adapter test**

Create `packages/desktop/src/data/nativeVault.test.ts`:

```ts
import { createSampleVault } from '@noteflow/vault-core';
import { describe, expect, it } from 'vitest';
import { NativeVaultStore } from './nativeVault.js';

describe('NativeVaultStore', () => {
  it('saves a serialized vault through the desktop bridge', async () => {
    const calls: Array<{ command: string; args?: Record<string, unknown> }> = [];
    const store = new NativeVaultStore(async (command, args) => {
      calls.push({ command, args });
      return undefined;
    });
    const vault = createSampleVault();

    await store.save('C:\\Notes', vault);

    expect(calls[0]?.command).toBe('save_vault_snapshot');
    expect(calls[0]?.args?.folderPath).toBe('C:\\Notes');
    expect(JSON.parse(String(calls[0]?.args?.contents)).id).toBe(vault.id);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `corepack pnpm --filter @noteflow/desktop test -- nativeVault`

Expected: FAIL because `nativeVault.ts` does not exist.

- [ ] **Step 3: Implement adapter**

Create `nativeVault.ts`:

```ts
import type { VaultSnapshot } from '@noteflow/vault-core';
import type { DesktopInvoke } from './desktopBridge.js';

function isVaultSnapshot(value: unknown): value is VaultSnapshot {
  return Boolean(value && typeof value === 'object' && typeof (value as Partial<VaultSnapshot>).id === 'string' && Array.isArray((value as Partial<VaultSnapshot>).notes));
}

export class NativeVaultStore {
  constructor(private readonly invoke: DesktopInvoke) {}

  async load(folderPath: string): Promise<VaultSnapshot | null> {
    const value = await this.invoke('load_vault_snapshot', { folderPath });
    if (value === null) return null;
    if (typeof value !== 'string') throw new Error('Native vault load returned invalid data.');
    const parsed: unknown = JSON.parse(value);
    if (!isVaultSnapshot(parsed)) throw new Error('Native vault file is not a NoteFlow vault.');
    return parsed;
  }

  async save(folderPath: string, snapshot: VaultSnapshot): Promise<void> {
    await this.invoke('save_vault_snapshot', { folderPath, contents: JSON.stringify(snapshot) });
  }
}
```

- [ ] **Step 4: Wire `useVault` after settings path exists**

Update `useVault` to accept an optional native store and folder path only after `useSettings` can provide a persisted `vaultPath`. Until then, keep `BrowserVaultStore` as the fallback. Do not remove browser preview mode.

- [ ] **Step 5: Run focused tests and build**

Run:

```bash
corepack pnpm --filter @noteflow/desktop test -- nativeVault browserVault
corepack pnpm --filter @noteflow/desktop build
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src/data/nativeVault.ts packages/desktop/src/data/nativeVault.test.ts packages/desktop/src/hooks/useVault.ts packages/desktop/src/data/desktopBridge.ts
git commit -m "feat: wire desktop vault persistence adapter"
```

## Task 4: Encryption and Lock State

**Files:**
- Create: `packages/desktop/src-tauri/src/encryption.rs`
- Create: `packages/desktop/src-tauri/tests/encryption.rs`
- Modify: `packages/desktop/src-tauri/Cargo.toml`
- Modify: `packages/desktop/src-tauri/src/lib.rs`

**Interfaces:**
- Produces:
  - `encrypt_bytes(plain: &[u8], passphrase: &str) -> Result<EncryptedEnvelope, String>`
  - `decrypt_bytes(envelope: &EncryptedEnvelope, passphrase: &str) -> Result<Vec<u8>, String>`
  - `DesktopState { unlocked: bool, mcp_running: bool }`

- [ ] **Step 1: Write failing encryption tests**

Create `packages/desktop/src-tauri/tests/encryption.rs`:

```rust
use noteflow_lib::encryption::{decrypt_bytes, encrypt_bytes};

#[test]
fn encryption_round_trips_with_right_passphrase() {
    let envelope = encrypt_bytes(b"hello notes", "correct horse battery staple").expect("encrypt");
    let plain = decrypt_bytes(&envelope, "correct horse battery staple").expect("decrypt");
    assert_eq!(plain, b"hello notes");
}

#[test]
fn encryption_rejects_wrong_passphrase() {
    let envelope = encrypt_bytes(b"hello notes", "right passphrase").expect("encrypt");
    assert!(decrypt_bytes(&envelope, "wrong passphrase").is_err());
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml encryption`

Expected: FAIL because encryption module and crates do not exist.

- [ ] **Step 3: Add crates and implementation**

Add dependencies:

```toml
aes-gcm = "0.10"
argon2 = "0.5"
base64 = "0.22"
rand = "0.8"
```

Implement a versioned envelope with random salt and nonce. Use Argon2id to derive a 32-byte key and AES-256-GCM for encryption. Return generic decrypt errors so wrong passphrase and corrupt payload do not leak details.

- [ ] **Step 4: Run native tests**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml encryption`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/desktop/src-tauri/Cargo.toml packages/desktop/src-tauri/Cargo.lock packages/desktop/src-tauri/src/lib.rs packages/desktop/src-tauri/src/encryption.rs packages/desktop/src-tauri/tests/encryption.rs
git commit -m "feat: add encrypted noteflow vault envelopes"
```

## Task 5: MCP Service Core

**Files:**
- Create: `packages/desktop/src-tauri/src/mcp.rs`
- Create: `packages/desktop/src-tauri/tests/mcp.rs`
- Modify: `packages/desktop/src-tauri/src/lib.rs`
- Modify: `packages/desktop/src-tauri/Cargo.toml`

**Interfaces:**
- Consumes: unlocked vault state and vault read/write functions.
- Produces:
  - `start_mcp_service(state: &mut DesktopState, port: u16) -> Result<McpStatus, String>`
  - `stop_mcp_service(state: &mut DesktopState) -> Result<McpStatus, String>`
  - Tauri commands `start_mcp`, `stop_mcp`, `get_mcp_status`

- [ ] **Step 1: Write failing MCP lifecycle test**

Create `packages/desktop/src-tauri/tests/mcp.rs`:

```rust
use noteflow_lib::mcp::{codex_config_snippet, new_mcp_token};

#[test]
fn codex_config_uses_loopback_and_env_token() {
    let snippet = codex_config_snippet(47832);
    assert!(snippet.contains("[mcp_servers.noteflow]"));
    assert!(snippet.contains("http://127.0.0.1:47832/mcp"));
    assert!(snippet.contains("bearer_token_env_var = \"NOTEFLOW_MCP_TOKEN\""));
    assert!(!snippet.contains("0.0.0.0"));
}

#[test]
fn generated_token_is_long_enough_for_local_auth() {
    let token = new_mcp_token();
    assert!(token.len() >= 32);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml mcp`

Expected: FAIL because `mcp.rs` does not exist.

- [ ] **Step 3: Implement MCP status helpers first**

Implement:

```rust
pub fn codex_config_snippet(port: u16) -> String {
    format!(
        "[mcp_servers.noteflow]\nurl = \"http://127.0.0.1:{port}/mcp\"\nbearer_token_env_var = \"NOTEFLOW_MCP_TOKEN\""
    )
}
```

Implement `new_mcp_token()` using cryptographically secure random bytes encoded as URL-safe base64.

- [ ] **Step 4: Add loopback HTTP JSON-RPC handler**

Add a minimal HTTP implementation that accepts only `POST /mcp`, checks `Authorization: Bearer <token>`, and implements JSON-RPC handlers for:

```text
initialize
tools/list
tools/call
```

`tools/list` returns the five NoteFlow tools. `tools/call` dispatches to vault operations.

- [ ] **Step 5: Run native tests**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml mcp`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src-tauri/Cargo.toml packages/desktop/src-tauri/Cargo.lock packages/desktop/src-tauri/src/lib.rs packages/desktop/src-tauri/src/mcp.rs packages/desktop/src-tauri/tests/mcp.rs
git commit -m "feat: add local noteflow mcp service"
```

## Task 6: NoteFlow MCP Tools

**Files:**
- Modify: `packages/desktop/src-tauri/src/mcp.rs`
- Create: `packages/desktop/src-tauri/tests/mcp_tools.rs`
- Modify: `packages/desktop/src-tauri/src/vault_store.rs`

**Interfaces:**
- Produces MCP tools:
  - `noteflow_list_notes`
  - `noteflow_search_notes`
  - `noteflow_read_note`
  - `noteflow_create_note`
  - `noteflow_update_note`

- [ ] **Step 1: Write failing MCP tool dispatch test**

Create `packages/desktop/src-tauri/tests/mcp_tools.rs`:

```rust
use noteflow_lib::mcp::tool_names;

#[test]
fn exposes_only_approved_noteflow_tools() {
    assert_eq!(
        tool_names(),
        vec![
            "noteflow_list_notes",
            "noteflow_search_notes",
            "noteflow_read_note",
            "noteflow_create_note",
            "noteflow_update_note",
        ]
    );
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml mcp_tools`

Expected: FAIL because `tool_names` does not exist.

- [ ] **Step 3: Implement tool list and read-only calls**

Implement `tool_names()`, `noteflow_list_notes`, `noteflow_search_notes`, and `noteflow_read_note`. Read operations return note id, title, path, tags, updated time, and body only when requested by `read_note`.

- [ ] **Step 4: Implement mutation calls**

Implement `noteflow_create_note` and `noteflow_update_note` through vault-core-compatible JSON transformations. Every mutation saves through `write_vault_file`.

- [ ] **Step 5: Run native tests**

Run: `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml mcp_tools`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src-tauri/src/mcp.rs packages/desktop/src-tauri/src/vault_store.rs packages/desktop/src-tauri/tests/mcp_tools.rs
git commit -m "feat: expose noteflow note tools over mcp"
```

## Task 7: Settings MCP UX for Codex

**Files:**
- Modify: `packages/desktop/src/views/SettingsView.tsx`
- Modify: `packages/desktop/src/views/SettingsView.test.tsx`
- Modify: `packages/desktop/src/hooks/useSettings.ts`
- Modify: `packages/desktop/src/data/desktopBridge.ts`
- Modify: `packages/desktop/src/styles.css`

**Interfaces:**
- Consumes: `startMcp`, `stopMcp`, `getMcpStatus`.
- Produces Settings controls for Codex connection.

- [ ] **Step 1: Write failing Settings MCP test**

Add to `SettingsView.test.tsx`:

```ts
it('shows codex mcp connection controls', () => {
  render(
    <SettingsView
      vault={createSampleVault()}
      onReset={vi.fn()}
      preferences={{ theme: 'system', textScale: 'comfortable', vaultPath: 'C:\\Notes' }}
      onSavePreferences={vi.fn()}
      native
      mcpStatus={{
        running: true,
        port: 47832,
        tokenEnvVar: 'NOTEFLOW_MCP_TOKEN',
        configSnippet: '[mcp_servers.noteflow]\\nurl = "http://127.0.0.1:47832/mcp"\\nbearer_token_env_var = "NOTEFLOW_MCP_TOKEN"',
      }}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'MCP' }));

  expect(screen.getByText('Connected to Codex config')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Stop MCP' })).toBeTruthy();
  expect(screen.getByText(/mcp_servers.noteflow/)).toBeTruthy();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `corepack pnpm --filter @noteflow/desktop test -- SettingsView`

Expected: FAIL because MCP props and controls do not exist.

- [ ] **Step 3: Implement Settings controls**

Add props:

```ts
mcpStatus?: McpStatus;
onStartMcp?: () => Promise<void>;
onStopMcp?: () => Promise<void>;
```

Render:

- `Start MCP` when stopped.
- `Stop MCP` when running.
- Codex config snippet when running.
- Token env var name `NOTEFLOW_MCP_TOKEN`.
- Warning copy when vault is in preview storage.

- [ ] **Step 4: Wire hooks and bridge**

`useSettings` calls `bridge.startMcp()`, `bridge.stopMcp()`, and `bridge.getMcpStatus()`. It refreshes `mcpStatus` after each action.

- [ ] **Step 5: Run focused tests and build**

Run:

```bash
corepack pnpm --filter @noteflow/desktop test -- SettingsView desktopBridge
corepack pnpm --filter @noteflow/desktop build
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/desktop/src/views/SettingsView.tsx packages/desktop/src/views/SettingsView.test.tsx packages/desktop/src/hooks/useSettings.ts packages/desktop/src/data/desktopBridge.ts packages/desktop/src/styles.css
git commit -m "feat: add codex mcp settings controls"
```

## Task 8: Production Verification and Documentation

**Files:**
- Modify: `STRUCTURE.md`
- Create: `docs/noteflow-codex-mcp.md`
- Modify: `package.json` only if a missing script is required.

**Interfaces:**
- Consumes all previous tasks.
- Produces user-facing setup instructions and release verification evidence.

- [ ] **Step 1: Write Codex setup doc**

Create `docs/noteflow-codex-mcp.md`:

```md
# Using NoteFlow from Codex through MCP

1. Open NoteFlow desktop.
2. Open Settings -> MCP.
3. Select a production vault folder if NoteFlow is still in Preview storage.
4. Click Start MCP.
5. Set the token in your shell as NOTEFLOW_MCP_TOKEN.
6. Add the generated [mcp_servers.noteflow] block to C:\Users\svcha\.codex\config.toml.
7. Restart Codex.
8. Ask Codex to list NoteFlow notes.

The NoteFlow MCP server listens only on 127.0.0.1. Do not expose it through a public tunnel.
```

- [ ] **Step 2: Update STRUCTURE.md**

Update the desktop section to state that packaged desktop storage uses native vault files and that Codex MCP is an opt-in loopback service.

- [ ] **Step 3: Run full verification**

Run:

```bash
corepack pnpm test
corepack pnpm build
cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml
corepack pnpm build:desktop
```

Expected: all PASS.

- [ ] **Step 4: Manual smoke test**

Perform these checks:

```text
1. Launch NoteFlow desktop.
2. Create a note.
3. Restart NoteFlow.
4. Confirm the note persists from the native vault folder.
5. Start MCP from Settings.
6. Add the generated config/token to Codex.
7. Confirm Codex can list/read/create/update notes.
8. Stop MCP.
9. Confirm Codex can no longer call NoteFlow tools.
```

- [ ] **Step 5: Commit**

```bash
git add STRUCTURE.md docs/noteflow-codex-mcp.md package.json
git commit -m "docs: add noteflow codex mcp setup"
```

## Plan Self-Review

- Spec coverage: native production storage is Task 2 and Task 3; encryption and lock state are Task 4; MCP core is Task 5; NoteFlow tools are Task 6; Settings UX is Task 7; docs and production verification are Task 8.
- Placeholder scan: no task depends on an unnamed future function; each task declares interfaces it produces.
- Type consistency: `McpStatus`, `NOTEFLOW_MCP_TOKEN`, `127.0.0.1`, `noteflow_*` tool names, and `noteflow.vault.json` are consistent across tasks.
- Scope check: hosted online/cloud sync is intentionally deferred to a later plan. This plan focuses on production local desktop behavior and Codex MCP access.
