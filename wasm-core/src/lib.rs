include!(concat!(env!("OUT_DIR"), "/constants.rs"));

use aes::cipher::{BlockDecrypt, BlockEncrypt, KeyInit, generic_array::GenericArray};
use aes::{Aes128, Aes256};
use aes_gcm::aead::Aead;
use aes_gcm::{Aes128Gcm, Nonce};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use cbc::cipher::{block_padding::Pkcs7, BlockEncryptMut, KeyIvInit};
use hmac::{Hmac, Mac};
use num_bigint::BigUint;
use num_traits::Num;
use serde::Deserialize;
use sha2::Sha256;
use x25519_dalek::{PublicKey, StaticSecret};

type HmacSha256 = Hmac<Sha256>;

#[link(wasm_import_module = "env")]
extern "C" {
    fn js_random(ptr: *mut u8, len: usize);
}

static mut OUT: Vec<u8> = Vec::new();

fn set_out(bytes: Vec<u8>) {
    unsafe {
        OUT = bytes;
    }
}

fn random_bytes(len: usize) -> Vec<u8> {
    let mut value = vec![0u8; len];
    unsafe { js_random(value.as_mut_ptr(), len) };
    value
}

fn hmac_sha256(key: &[u8], message: &[u8]) -> Vec<u8> {
    let mut mac = <HmacSha256 as Mac>::new_from_slice(key).expect("hmac key");
    mac.update(message);
    mac.finalize().into_bytes().to_vec()
}

fn pkcs7_pad(data: &[u8]) -> Vec<u8> {
    let padding = 16 - (data.len() % 16);
    let mut output = data.to_vec();
    output.extend(std::iter::repeat(padding as u8).take(padding));
    output
}

fn pkcs7_unpad(data: &[u8]) -> Result<Vec<u8>, String> {
    let last = *data.last().ok_or("empty plaintext")? as usize;
    if last == 0 || last > 16 || last > data.len() {
        return Err("invalid padding".into());
    }
    if data[data.len() - last..].iter().any(|value| *value as usize != last) {
        return Err("invalid padding".into());
    }
    Ok(data[..data.len() - last].to_vec())
}

fn aes_ecb_encrypt(key: &[u8], data: &[u8]) -> Result<Vec<u8>, String> {
    let padded = pkcs7_pad(data);
    let mut output = padded;
    match key.len() {
        16 => {
            let cipher = Aes128::new(GenericArray::from_slice(key));
            for chunk in output.chunks_exact_mut(16) {
                cipher.encrypt_block(GenericArray::from_mut_slice(chunk));
            }
        }
        32 => {
            let cipher = Aes256::new(GenericArray::from_slice(key));
            for chunk in output.chunks_exact_mut(16) {
                cipher.encrypt_block(GenericArray::from_mut_slice(chunk));
            }
        }
        _ => return Err("invalid aes key".into()),
    }
    Ok(output)
}

fn aes_ecb_decrypt(key: &[u8], data: &[u8]) -> Result<Vec<u8>, String> {
    if data.is_empty() || data.len() % 16 != 0 {
        return Err("invalid ciphertext".into());
    }
    let mut output = data.to_vec();
    match key.len() {
        16 => {
            let cipher = Aes128::new(GenericArray::from_slice(key));
            for chunk in output.chunks_exact_mut(16) {
                cipher.decrypt_block(GenericArray::from_mut_slice(chunk));
            }
        }
        32 => {
            let cipher = Aes256::new(GenericArray::from_slice(key));
            for chunk in output.chunks_exact_mut(16) {
                cipher.decrypt_block(GenericArray::from_mut_slice(chunk));
            }
        }
        _ => return Err("invalid aes key".into()),
    }
    pkcs7_unpad(&output)
}

fn aes_cbc_base64(key: &[u8], iv: &[u8], plaintext: &[u8]) -> Result<String, String> {
    if key.len() != 16 || iv.len() != 16 {
        return Err("invalid aes-cbc parameters".into());
    }
    let encrypted = cbc::Encryptor::<Aes128>::new_from_slices(key, iv)
        .map_err(|_| "invalid aes-cbc key")?
        .encrypt_padded_vec_mut::<Pkcs7>(plaintext);
    Ok(STANDARD.encode(encrypted))
}

fn form_encode(value: &str) -> String {
    let mut output = String::new();
    for byte in value.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'*' | b'-' | b'.' | b'_' => output.push(*byte as char),
            b' ' => output.push('+'),
            other => output.push_str(&format!("%{other:02X}")),
        }
    }
    output
}

fn base64_decode(value: &str) -> Result<Vec<u8>, String> {
    STANDARD
        .decode(value)
        .or_else(|_| URL_SAFE_NO_PAD.decode(value))
        .map_err(|_| "invalid base64".into())
}

fn xeapi_s(public_key_b64: &str, dynamic_key: &[u8], sk: &str, os: &str) -> Result<Vec<u8>, String> {
    let peer_bytes = base64_decode(public_key_b64)?;
    if peer_bytes.len() != 32 {
        return Err("invalid peer key".into());
    }
    let mut peer = [0u8; 32];
    peer.copy_from_slice(&peer_bytes);
    let mut ephemeral = [0u8; 32];
    ephemeral.copy_from_slice(&random_bytes(32));
    let secret = StaticSecret::from(ephemeral);
    let public = PublicKey::from(&secret);
    let shared = secret.diffie_hellman(&PublicKey::from(peer));
    let zeros = [0u8; 32];
    let prk = hmac_sha256(&zeros, shared.as_bytes());
    let mut message = public.as_bytes().to_vec();
    message.push(1);
    let key_material = hmac_sha256(&prk, &message);
    let cipher = Aes128Gcm::new_from_slice(&key_material[..16]).map_err(|_| "invalid gcm key")?;
    let iv = random_bytes(12);
    let plaintext = format!("{}|{}|{}", STANDARD.encode(dynamic_key), os, sk);
    let encrypted = cipher
        .encrypt(Nonce::from_slice(&iv), plaintext.as_bytes())
        .map_err(|_| "gcm encrypt failed")?;
    let mut output = public.as_bytes().to_vec();
    output.extend(iv);
    output.extend(encrypted);
    Ok(output)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct XeapiInput {
    path: String,
    payload: Vec<(String, String)>,
    public_key: String,
    sk: String,
    version: String,
    os: String,
}

fn build_xeapi_body(input: &[u8]) -> Result<Vec<u8>, String> {
    let request: XeapiInput = serde_json::from_slice(input).map_err(|error| error.to_string())?;
    let mut entries: Vec<(String, String)> = request
        .payload
        .into_iter()
        .filter(|(key, _)| key != "e_r")
        .collect();
    entries.sort_by(|left, right| left.0.cmp(&right.0));
    let form_body = entries
        .iter()
        .map(|(key, value)| format!("{}={}", form_encode(key), form_encode(value)))
        .collect::<Vec<_>>()
        .join("&");
    let query = match request.path.split_once('?') {
        Some((_, rest)) => format!("{rest}&e_r=true"),
        None => "e_r=true".into(),
    };
    let mut envelope = serde_json::Map::new();
    envelope.insert("queryString".into(), serde_json::Value::String(query));
    if !form_body.is_empty() {
        envelope.insert("content".into(), serde_json::Value::String(form_body));
    }
    let envelope_json = serde_json::to_vec(&serde_json::Value::Object(envelope)).map_err(|error| error.to_string())?;
    let static_key = XEAPI_STATIC_KEY;
    let inner = aes_ecb_encrypt(static_key, &envelope_json)?;
    let dynamic_key = random_bytes(16);
    let random = random_bytes(16);
    let masked: Vec<u8> = inner
        .iter()
        .enumerate()
        .map(|(index, value)| value ^ random[index & 15])
        .collect();
    let rotation = if masked.is_empty() { 0 } else { (random[0] & 15) as usize % masked.len() };
    let mut middle = random.clone();
    middle.extend_from_slice(&masked[rotation..]);
    middle.extend_from_slice(&masked[..rotation]);
    let c = aes_ecb_encrypt(&dynamic_key, &middle)?;
    let s = xeapi_s(&request.public_key, &dynamic_key, &request.sk, &request.os)?;
    let r = aes_ecb_encrypt(static_key, format!("{}|", request.version).as_bytes())?;
    let output = serde_json::json!({
        "C": URL_SAFE_NO_PAD.encode(c),
        "S": STANDARD.encode(s),
        "R": STANDARD.encode(r),
    });
    Ok(serde_json::to_vec(&output).map_err(|error| error.to_string())?)
}

#[derive(Deserialize)]
struct WeapiInput {
    payload: serde_json::Value,
}

fn build_weapi_body(input: &[u8]) -> Result<Vec<u8>, String> {
    let request: WeapiInput = serde_json::from_slice(input).map_err(|error| error.to_string())?;
    let alphabet = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let random = random_bytes(16);
    let session_key: String = random
        .iter()
        .map(|value| alphabet[*value as usize % alphabet.len()] as char)
        .collect();
    let payload_json = serde_json::to_vec(&request.payload).map_err(|error| error.to_string())?;
    let first = aes_cbc_base64(WEAPI_PRESET_KEY, WEAPI_IV, &payload_json)?;
    let enc_text = aes_cbc_base64(session_key.as_bytes(), WEAPI_IV, first.as_bytes())?;
    let modulus = BigUint::from_str_radix(WEAPI_MODULUS_HEX, 16).map_err(|_| "invalid modulus")?;
    let exponent = BigUint::from_str_radix(WEAPI_EXPONENT_HEX, 16).map_err(|_| "invalid exponent")?;
    let mut plain = BigUint::from(0u8);
    for (index, byte) in session_key.bytes().enumerate() {
        plain += BigUint::from(byte) << (8 * index);
    }
    let encrypted = plain.modpow(&exponent, &modulus);
    let mut hex = format!("{encrypted:x}");
    let pad = (4 - (hex.len() % 4)) % 4;
    hex = format!("{}{hex}", "0".repeat(pad));
    let output = serde_json::json!({ "params": enc_text, "encSecKey": hex });
    Ok(serde_json::to_vec(&output).map_err(|error| error.to_string())?)
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buffer = vec![0u8; len];
    let pointer = buffer.as_mut_ptr();
    std::mem::forget(buffer);
    pointer
}

#[no_mangle]
pub extern "C" fn dealloc(pointer: *mut u8, len: usize) {
    unsafe {
        let _ = Vec::from_raw_parts(pointer, len, len);
    }
}

#[no_mangle]
pub extern "C" fn result_ptr() -> *const u8 {
    unsafe { (*std::ptr::addr_of!(OUT)).as_ptr() }
}

#[no_mangle]
pub extern "C" fn result_len() -> usize {
    unsafe { (*std::ptr::addr_of!(OUT)).len() }
}

fn read_input(pointer: *const u8, len: usize) -> &'static [u8] {
    unsafe { std::slice::from_raw_parts(pointer, len) }
}

fn write_result(result: Result<Vec<u8>, String>) -> i32 {
    match result {
        Ok(bytes) => {
            set_out(bytes);
            0
        }
        Err(message) => {
            set_out(serde_json::json!({ "error": message }).to_string().into_bytes());
            1
        }
    }
}

#[no_mangle]
pub extern "C" fn xeapi_encode(pointer: *const u8, len: usize) -> i32 {
    write_result(build_xeapi_body(read_input(pointer, len)))
}

#[no_mangle]
pub extern "C" fn xeapi_decrypt(pointer: *const u8, len: usize) -> i32 {
    write_result(aes_ecb_decrypt(EAPI_KEY, read_input(pointer, len)))
}

#[no_mangle]
pub extern "C" fn weapi_encode(pointer: *const u8, len: usize) -> i32 {
    write_result(build_weapi_body(read_input(pointer, len)))
}
