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
    fs::create_dir_all(&folder)
        .map_err(|error| format!("Unable to create vault folder: {error}"))?;

    let target = folder.join(VAULT_FILE);
    let temp = folder.join(format!("{VAULT_FILE}.tmp"));

    {
        let mut file = fs::File::create(&temp)
            .map_err(|error| format!("Unable to create vault temp file: {error}"))?;
        file.write_all(contents.as_bytes())
            .map_err(|error| format!("Unable to write vault temp file: {error}"))?;
        file.sync_all()
            .map_err(|error| format!("Unable to flush vault temp file: {error}"))?;
    }

    if target.exists() {
        fs::remove_file(&target)
            .map_err(|error| format!("Unable to prepare vault file replacement: {error}"))?;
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
    fs::read_to_string(&target)
        .map(Some)
        .map_err(|error| format!("Unable to read vault file: {error}"))
}
