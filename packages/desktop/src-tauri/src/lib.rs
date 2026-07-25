use std::sync::Mutex;

use desktop_state::{lock_vault_state, DesktopState};
use mcp::{McpServerState, McpStartResult, McpStatus};

pub mod desktop_state;
pub mod encryption;
pub mod mcp;
pub mod vault_store;

fn vault_folder_label(path: &str) -> String {
    path.to_owned()
}

#[tauri::command]
fn choose_vault_folder() -> Result<Option<String>, String> {
    Ok(rfd::FileDialog::new()
        .pick_folder()
        .map(|path| vault_folder_label(&path.to_string_lossy())))
}

#[tauri::command]
fn save_vault_snapshot(folder_path: String, contents: String) -> Result<(), String> {
    vault_store::write_vault_file(&folder_path, &contents)
}

#[tauri::command]
fn load_vault_snapshot(folder_path: String) -> Result<Option<String>, String> {
    vault_store::read_vault_file(&folder_path)
}

#[tauri::command]
fn lock_vault(
    state: tauri::State<'_, Mutex<DesktopState>>,
    mcp_state: tauri::State<'_, Mutex<McpServerState>>,
) -> Result<(), String> {
    let mut desktop_state = state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow desktop state.".to_string())?;
    lock_vault_state(&mut desktop_state);
    mcp_state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow MCP state.".to_string())?
        .stop();
    Ok(())
}

#[tauri::command]
fn get_mcp_status(mcp_state: tauri::State<'_, Mutex<McpServerState>>) -> Result<McpStatus, String> {
    Ok(mcp_state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow MCP state.".to_string())?
        .status())
}

#[tauri::command]
fn start_mcp(
    folder_path: Option<String>,
    state: tauri::State<'_, Mutex<DesktopState>>,
    mcp_state: tauri::State<'_, Mutex<McpServerState>>,
) -> Result<McpStartResult, String> {
    let mut desktop_state = state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow desktop state.".to_string())?;
    if !desktop_state.unlocked {
        return Err("Unlock the NoteFlow vault before starting MCP.".to_string());
    }
    let result = mcp_state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow MCP state.".to_string())?
        .start(47832, folder_path)?;
    desktop_state.mcp_running = true;
    Ok(result)
}

#[tauri::command]
fn stop_mcp(
    state: tauri::State<'_, Mutex<DesktopState>>,
    mcp_state: tauri::State<'_, Mutex<McpServerState>>,
) -> Result<McpStatus, String> {
    mcp_state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow MCP state.".to_string())?
        .stop();
    state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow desktop state.".to_string())?
        .mcp_running = false;
    get_mcp_status(mcp_state)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(DesktopState::default()))
        .manage(Mutex::new(McpServerState::default()))
        .invoke_handler(tauri::generate_handler![
            choose_vault_folder,
            save_vault_snapshot,
            load_vault_snapshot,
            lock_vault,
            get_mcp_status,
            start_mcp,
            stop_mcp,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::vault_folder_label;

    #[test]
    fn vault_folder_label_returns_a_windows_path() {
        assert_eq!(vault_folder_label("C:\\Notes"), "C:\\Notes");
    }
}
