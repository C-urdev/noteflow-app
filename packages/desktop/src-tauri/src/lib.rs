use std::sync::Mutex;

use desktop_state::{lock_vault_state, DesktopState};

pub mod desktop_state;
pub mod encryption;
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
fn lock_vault(state: tauri::State<'_, Mutex<DesktopState>>) -> Result<(), String> {
    let mut desktop_state = state
        .lock()
        .map_err(|_| "Unable to lock NoteFlow desktop state.".to_string())?;
    lock_vault_state(&mut desktop_state);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Mutex::new(DesktopState::default()))
        .invoke_handler(tauri::generate_handler![
            choose_vault_folder,
            save_vault_snapshot,
            load_vault_snapshot,
            lock_vault,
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
