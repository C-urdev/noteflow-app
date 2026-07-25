fn vault_folder_label(path: &str) -> String {
    path.to_owned()
}

#[tauri::command]
fn choose_vault_folder() -> Result<Option<String>, String> {
    Ok(rfd::FileDialog::new()
        .pick_folder()
        .map(|path| vault_folder_label(&path.to_string_lossy())))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![choose_vault_folder])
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
