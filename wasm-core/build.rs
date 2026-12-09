use std::{env, fs, path::PathBuf};

fn extract(source: &str, name: &str) -> String {
    let marker = format!("const {name} =");
    let start = source.find(&marker).unwrap_or_else(|| panic!("missing {name}"));
    let rest = &source[start + marker.len()..];
    let quote = rest.find('\'').expect("missing quote");
    let end = rest[quote + 1..].find('\'').expect("missing closing quote");
    rest[quote + 1..quote + 1 + end].to_string()
}

fn hex_bytes(value: &str) -> String {
    let bytes: Vec<String> = value
        .as_bytes()
        .chunks(2)
        .map(|pair| format!("0x{}", std::str::from_utf8(pair).unwrap()))
        .collect();
    format!("&[{}]", bytes.join(", "))
}

fn main() {
    let manifest = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let script = fs::read_to_string(manifest.join("../互助脚本.user.js")).unwrap();
    let preset = extract(&script, "MUSICIAN_WEAPI_PRESET_KEY");
    let iv = extract(&script, "MUSICIAN_WEAPI_IV");
    let modulus = extract(&script, "MUSICIAN_WEAPI_MODULUS");
    let exponent = extract(&script, "MUSICIAN_WEAPI_EXPONENT");
    let eapi = extract(&script, "MUSICIAN_EAPI_KEY");
    let static_key = extract(&script, "MUSICIAN_XEAPI_STATIC_KEY");
    let generated = format!(
        "pub const WEAPI_PRESET_KEY: &[u8] = b\"{preset}\";\n\
         pub const WEAPI_IV: &[u8] = b\"{iv}\";\n\
         pub const WEAPI_MODULUS_HEX: &str = \"{modulus}\";\n\
         pub const WEAPI_EXPONENT_HEX: &str = \"{exponent}\";\n\
         pub const EAPI_KEY: &[u8] = b\"{eapi}\";\n\
         pub const XEAPI_STATIC_KEY: &[u8] = {};\n",
        hex_bytes(&static_key),
    );
    let out = PathBuf::from(env::var("OUT_DIR").unwrap()).join("constants.rs");
    fs::write(out, generated).unwrap();
    println!("cargo:rerun-if-changed=../互助脚本.user.js");
}
