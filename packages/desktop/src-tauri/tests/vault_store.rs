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
