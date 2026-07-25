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
