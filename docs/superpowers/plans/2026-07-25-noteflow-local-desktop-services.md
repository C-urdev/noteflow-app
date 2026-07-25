# NoteFlow Local Desktop Services Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every Settings section real through preferences, local-folder sync, encryption, and opt-in localhost MCP.

**Architecture:** React owns presentation. A typed desktop adapter selects browser fallback or Tauri commands. Native code owns folder selection, atomic writes, encrypted vault envelopes, and the MCP lifecycle.

**Tech Stack:** React 18, TypeScript 5, Vitest 2, Tauri 2, Rust, Argon2id, AES-256-GCM.

## Global Constraints

- Browser preview remains on `127.0.0.1:5175` and never advertises native capabilities as ready.
- Theme is `light`, `dark`, or `system`; settings persist before the view renders.
- Healthy state is green, attention is amber, and destructive/error state is red.
- Folder selection, encryption, and MCP start require an explicit user action.
- Encryption never persists or logs a passphrase or derived key.
- MCP binds only to `127.0.0.1`, requires a generated token, and stops when the vault locks.
- Sync reports conflicting notes instead of replacing either copy.

## File Structure

- Create `packages/desktop/src/contracts/settings.ts` for shared settings and operation types.
- Create `packages/desktop/src/data/browserSettings.ts` for localStorage preferences.
- Create `packages/desktop/src/data/desktopBridge.ts` for browser/Tauri calls.
- Create `packages/desktop/src/hooks/useSettings.ts` for settings state.
- Create tests beside the new TypeScript modules.
- Modify `App.tsx`, `SettingsView.tsx`, `styles.css`, and `useVault.ts`.
- Modify `src-tauri/Cargo.toml` and `src-tauri/src/lib.rs` for native services.
- Create `packages/desktop/src/logic/markdownSync.ts` and tests for manual sync.
- Create `packages/desktop/src-tauri/tests/desktop_services.rs` for encryption and MCP state.

## Task 1: Persisted preferences and desktop boundary

**Files:** Create `contracts/settings.ts`, `data/browserSettings.ts`, `data/desktopBridge.ts`, `data/browserSettings.test.ts`, `data/desktopBridge.test.ts`.

**Interfaces:**

```ts
export type PreferenceTheme = 'light' | 'dark' | 'system';
export interface SettingsPreferences { theme: PreferenceTheme; textScale: 'compact' | 'comfortable'; vaultPath: string | null; }
export const DEFAULT_SETTINGS: SettingsPreferences = { theme: 'system', textScale: 'comfortable', vaultPath: null };
export function resolveTheme(theme: PreferenceTheme, systemDark: boolean): 'light' | 'dark';
```

- [ ] Write `browserSettings.test.ts` with a dark-theme persistence assertion and a system-theme resolution assertion.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- browserSettings.test.ts`; it must fail because these exports do not exist.
- [ ] Implement the contracts, browser store, and bridge fallback. Browser-only calls return an `unavailable` operation status rather than a success state.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- browserSettings.test.ts desktopBridge.test.ts`; it must pass.
- [ ] Commit with `feat: add desktop settings adapters`.

## Task 2: Functional Settings UI and theme redesign

**Files:** Create `hooks/useSettings.ts` and `views/SettingsView.test.tsx`; modify `App.tsx`, `views/SettingsView.tsx`, and `styles.css`.

**Interfaces:**

```ts
export interface UseSettingsResult {
  preferences: SettingsPreferences;
  savePreferences(next: SettingsPreferences): Promise<void>;
  chooseVaultFolder(): Promise<void>;
  syncNow(): Promise<void>;
  enableEncryption(passphrase: string): Promise<void>;
  lockVault(): Promise<void>;
  startMcp(): Promise<void>;
  stopMcp(): Promise<void>;
}
```

- [ ] Write a test that clicks `Editor`, selects `dark` from `Theme`, and expects `onSavePreferences` to receive `{ theme: 'dark' }`.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- SettingsView.test.tsx`; it must fail because the current tabs are static and Theme is disabled.
- [ ] Implement keyboard-accessible active tabs, persisted Light/Dark/System select control, folder/sync actions, password-confirmed encryption action, MCP start/stop action, and status/retry copy.
- [ ] Add CSS token overrides under `[data-theme='dark']`; give each interactive control at least a 40px hit area and retain visible focus rings.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- SettingsView.test.tsx` and `corepack pnpm --filter @noteflow/desktop build`; both must pass.
- [ ] Commit with `feat: make settings controls functional`.

## Task 3: Conflict-safe local-folder persistence and manual sync

**Files:** Create `logic/markdownSync.ts` and `logic/markdownSync.test.ts`; modify `useVault.ts`, `desktopBridge.ts`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, and `package.json`.

**Interfaces:**

```ts
export interface SyncFile { path: string; content: string; revision: string; }
export interface SyncConflict { noteId: string; path: string; }
export function exportVaultMarkdown(vault: VaultSnapshot): SyncFile[];
export function detectSyncConflicts(local: SyncFile[], external: SyncFile[]): { writes: SyncFile[]; conflicts: SyncConflict[] };
```

- [ ] Write a test with two divergent `Notes/Plan.md` revisions; expect one conflict and zero writes.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- markdownSync.test.ts`; it must fail because the sync module does not exist.
- [ ] Implement deterministic Markdown front matter with note id and revision. Native Tauri commands select a folder with `rfd`, validate paths, and atomically write approved sync files.
- [ ] Route `useVault` persistence through the bridge after a vault folder is selected; retain BrowserVaultStore only as web-preview fallback.
- [ ] Run `corepack pnpm --filter @noteflow/desktop test -- markdownSync.test.ts` and `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml`; both must pass.
- [ ] Commit with `feat: add conflict-safe vault folder sync`.

## Task 4: Encryption, lock state, and local MCP lifecycle

**Files:** Modify `contracts/settings.ts`, `desktopBridge.ts`, `useSettings.ts`, `SettingsView.tsx`, `src-tauri/Cargo.toml`, and `src-tauri/src/lib.rs`; create `src-tauri/tests/desktop_services.rs`.

**Interfaces:**

```rust
fn encrypt_bytes(plain: &[u8], passphrase: &str) -> Result<EncryptedEnvelope, String>;
fn decrypt_bytes(envelope: &EncryptedEnvelope, passphrase: &str) -> Result<Vec<u8>, String>;
#[tauri::command] fn lock_vault(state: tauri::State<'_, Mutex<DesktopState>>) -> Result<(), String>;
```

- [ ] Write Rust tests that reject a wrong passphrase and prove MCP state is false immediately after `lock_vault`.
- [ ] Run `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml desktop_services`; it must fail because the encryption helpers and lock-aware state do not exist.
- [ ] Add `argon2`, `aes-gcm`, `rand`, and a loopback HTTP implementation. Derive a 32-byte key with Argon2id, use a fresh nonce for AES-256-GCM, hold the derived key in memory only, and return no token in logs or UI status text.
- [ ] Permit only list, search, read, create, and update MCP tools. Generate a short-lived token, bind to `127.0.0.1`, and stop the bridge during lock, token expiry, or manual stop.
- [ ] Run `cargo test --manifest-path packages/desktop/src-tauri/Cargo.toml`, `corepack pnpm --filter @noteflow/desktop test`, `corepack pnpm build`, and `corepack pnpm build:desktop`; all must pass.
- [ ] Commit with `feat: add encrypted vault and local mcp controls`.

## Plan Self-Review

- Tasks 1–2 cover real settings tabs, persisted theme, semantic visual states, and accessible controls.
- Task 3 covers selected local folders, Markdown sync, and no-overwrite conflict behavior.
- Task 4 covers encryption, lock state, loopback-only token-protected MCP, and package verification.
- All later interfaces are introduced before their consumers.
