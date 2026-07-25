use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::Argon2;
use rand::{rngs::OsRng, RngCore};
use serde::{Deserialize, Serialize};

const ENVELOPE_VERSION: u8 = 1;
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;
const KEY_LEN: usize = 32;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct EncryptedEnvelope {
    pub version: u8,
    pub salt: Vec<u8>,
    pub nonce: Vec<u8>,
    pub ciphertext: Vec<u8>,
}

fn derive_key(passphrase: &str, salt: &[u8]) -> Result<[u8; KEY_LEN], String> {
    if passphrase.is_empty() {
        return Err("A passphrase is required.".to_string());
    }
    let mut key = [0_u8; KEY_LEN];
    Argon2::default()
        .hash_password_into(passphrase.as_bytes(), salt, &mut key)
        .map_err(|_| "Unable to derive vault key.".to_string())?;
    Ok(key)
}

pub fn encrypt_bytes(plain: &[u8], passphrase: &str) -> Result<EncryptedEnvelope, String> {
    let mut salt = vec![0_u8; SALT_LEN];
    let mut nonce = vec![0_u8; NONCE_LEN];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce);

    let key = derive_key(passphrase, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key)
        .map_err(|_| "Unable to create vault cipher.".to_string())?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce), plain)
        .map_err(|_| "Unable to encrypt vault.".to_string())?;

    Ok(EncryptedEnvelope {
        version: ENVELOPE_VERSION,
        salt,
        nonce,
        ciphertext,
    })
}

pub fn decrypt_bytes(envelope: &EncryptedEnvelope, passphrase: &str) -> Result<Vec<u8>, String> {
    if envelope.version != ENVELOPE_VERSION
        || envelope.salt.len() != SALT_LEN
        || envelope.nonce.len() != NONCE_LEN
    {
        return Err("Invalid encrypted vault envelope.".to_string());
    }

    let key = derive_key(passphrase, &envelope.salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key)
        .map_err(|_| "Unable to create vault cipher.".to_string())?;

    cipher
        .decrypt(
            Nonce::from_slice(&envelope.nonce),
            envelope.ciphertext.as_ref(),
        )
        .map_err(|_| "Unable to decrypt vault.".to_string())
}
