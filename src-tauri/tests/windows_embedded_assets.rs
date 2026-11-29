//! Gate BR-X Phase C: Windows single-EXE embedding proof, without a window.
//!
//! `generate_context!` embeds the effective frontendDist of this target
//! (tauri-dist-windows on Windows through tauri.windows.conf.json). Reading
//! keys back through the production asset provider proves the business end of
//! the single-EXE contract — compress at build time, serve at runtime — byte
//! for byte, including the bundled MOD tree the Windows transport reads over
//! fetch. An interactive window boot stays a manual check.
use tauri::utils::assets::AssetKey;

fn staged_path(relative: &str) -> std::path::PathBuf {
  std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
    .join("..")
    .join("tauri-dist-windows")
    .join(relative.replace('/', std::path::MAIN_SEPARATOR.to_string().as_str()))
}

fn embedded_text<R: tauri::Runtime>(assets: &dyn tauri::Assets<R>, key: &str) -> Vec<u8> {
  assets
    .get(&AssetKey::from(key))
    .unwrap_or_else(|| panic!("embedded frontend must serve {key}"))
    .to_vec()
}

#[test]
fn embedded_frontend_serves_the_bundled_tree_byte_identical() {
  let context: tauri::Context<tauri::Wry> = tauri::generate_context!();
  let assets = &*context.assets;

  // The frontend root serves. HTML is the one transformed asset kind (the
  // build injects CSP tokens into it), so only presence and content carry
  // over; every other kind below must be byte-identical.
  let root = embedded_text(assets, "index.html");
  assert!(!root.is_empty(), "embedded index.html must serve");
  assert!(
    root.windows(b"game-shell".len()).any(|window| window == b"game-shell"),
    "embedded index.html must keep the app shell"
  );

  // The bundled catalog the embedded transport probes first.
  let index = embedded_text(assets, "bundled-mods/index.json");
  assert_eq!(index, std::fs::read(staged_path("bundled-mods/index.json")).unwrap());

  // Representative pack metadata resolved from the served catalog itself, so
  // this test follows the canonical set instead of hardcoding pack ids.
  let catalog: serde_json::Value = serde_json::from_slice(&index).unwrap();
  let packs = catalog.get("packs").and_then(serde_json::Value::as_array).unwrap();
  assert!(!packs.is_empty(), "embedded catalog must index at least one pack");
  for pack in packs.iter().take(3) {
    let root = pack.get("resourceRoot").and_then(serde_json::Value::as_str).unwrap();
    for file in ["mod3-package.json", "manifest.json"] {
      let key = format!("{root}/{file}");
      assert_eq!(embedded_text(assets, &key), std::fs::read(staged_path(&key)).unwrap(), "{key}");
    }
  }

  // The provider layer has no fallback: an unknown key is None here (the
  // index.html fallback lives one layer up, in the request handler), so a
  // missing embedded file can never be mistaken for served bytes at this
  // boundary.
  assert!(assets.get(&AssetKey::from("bundled-mods/no-such-pack/9.9.9/manifest.json")).is_none());
}
