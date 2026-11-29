//! Bundled MOD resources: the expanded pack tree shipped as Tauri resources.
//!
//! Manual Batch root fix, Gate R-B (Tauri distribution / build pipeline).
//!
//! Exactly one physical copy of every bundled pack ships inside the
//! application resources, produced by tools/build-bundled-resources.mjs:
//!
//!   $RESOURCE/bundled-mods/index.json            runtime catalog
//!   $RESOURCE/bundled-mods/<id>/<version>/...    expanded pack files
//!
//! Windows and Android both go through these two commands, so no runtime or
//! package manager code branches on the platform. The resource directory is
//! resolved by Tauri (a directory next to the executable on Windows,
//! `asset://localhost/` inside the APK on Android), and file reads go through
//! the Tauri file system plugin, whose Android implementation resolves those
//! asset URIs through the Android asset manager.
//!
//! The frontend cannot use these commands to read arbitrary files: a request
//! must be exactly one resource root listed by the bundle-resident catalog plus
//! a relative path of plain ASCII segments (no `..`, no absolute or drive path,
//! no backslash, no URL escape, no non-ASCII).
use std::path::PathBuf;

use serde_json::Value;
use tauri::path::BaseDirectory;
use tauri::Manager;
use tauri_plugin_fs::FsExt;

/// Directory (relative to the app resource directory) that owns every bundled
/// pack. The same relative layout exists in the staged build tree
/// (tauri-resources/bundled-mods), which is the layout the frontend audit and
/// the Android path audit check.
pub const BUNDLED_RESOURCE_DIR: &str = "bundled-mods";
/// Canonical logical path passed to Tauri's resource resolver.
pub const BUNDLED_INDEX_PATH: &str = "bundled-mods/index.json";
/// Staged development tree written by tools/prepare-tauri-build.mjs --dev.
/// Only debug builds look here, so a release binary can never read a developer
/// checkout instead of its own resources.
#[cfg(debug_assertions)]
const DEV_RESOURCE_TREE: &str = "tauri-resources";
/// Maximum accepted size for one pack resource. Reads go through the
/// plugin's bounded byte API, which refuses larger sizes before buffering.
const MAX_RESOURCE_BYTES: u64 = 64 * 1024 * 1024;
/// Maximum accepted size for the runtime catalog itself. The catalog is small
/// JSON, so it carries a much smaller cap than pack payloads.
const MAX_INDEX_BYTES: u64 = 1024 * 1024;
/// Longest resource path the read API accepts (the runtime path limit is 240).
const MAX_RESOURCE_PATH: usize = 240;

/// Resolve one canonical logical path through Tauri. The bundle maps the
/// source directory to `bundled-mods`, so the resolver receives the complete
/// logical path and must not be given a resource-root path plus that path.
fn resolve_resource_path(app: &tauri::AppHandle, logical: &str) -> Result<PathBuf, String> {
  validate_relative_path(logical)?;
  app.path()
    .resolve(logical, BaseDirectory::Resource)
    .map_err(|error| format!("同梱リソースを解決できません: {logical}: {error}"))
}

#[cfg(debug_assertions)]
fn debug_resource_path(logical: &str) -> PathBuf {
  PathBuf::from(env!("CARGO_MANIFEST_DIR"))
    .join("..")
    .join(DEV_RESOURCE_TREE)
    .join(logical)
}

fn is_allowed_segment(segment: &str) -> bool {
  !segment.is_empty()
    && segment != "."
    && segment != ".."
    && segment
      .bytes()
      .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'+' | b'-' | b'@'))
}

/// Path security rule of the bundled read API (Gate R-B.6).
pub fn validate_relative_path(path: &str) -> Result<(), String> {
  if path.is_empty() {
    return Err("empty path".to_string());
  }
  if path.len() > MAX_RESOURCE_PATH {
    return Err("path too long".to_string());
  }
  if path.bytes().any(|byte| byte == 0) {
    return Err("NUL byte".to_string());
  }
  if path.contains('\\') {
    return Err("backslash separator".to_string());
  }
  if path.starts_with('/') {
    return Err("absolute path".to_string());
  }
  let bytes = path.as_bytes();
  if bytes.len() > 1 && bytes[1] == b':' && bytes[0].is_ascii_alphabetic() {
    return Err("drive path".to_string());
  }
  for segment in path.split('/') {
    if !is_allowed_segment(segment) {
      return Err(format!("invalid segment: {segment}"));
    }
  }
  Ok(())
}

/// Resource roots declared by the bundle-resident catalog.
pub fn parse_index_roots(bytes: &[u8]) -> Result<Vec<String>, String> {
  let index: Value =
    serde_json::from_slice(bytes).map_err(|error| format!("同梱MODカタログを解析できません: {error}"))?;
  let packs = index
    .get("packs")
    .and_then(Value::as_array)
    .ok_or_else(|| "同梱MODカタログのpacksが不正です".to_string())?;
  let mut roots = Vec::new();
  for pack in packs {
    let root = pack
      .get("resourceRoot")
      .and_then(Value::as_str)
      .ok_or_else(|| "同梱MODカタログのresourceRootがありません".to_string())?;
    validate_relative_path(root)
      .map_err(|reason| format!("同梱MODカタログのresourceRootが不正です: {root}: {reason}"))?;
    if !root.starts_with(&format!("{BUNDLED_RESOURCE_DIR}/")) {
      return Err(format!("同梱MODカタログのresourceRootが不正です: {root}"));
    }
    roots.push(root.to_string());
  }
  Ok(roots)
}

/// Resolve a request to the canonical logical path passed to Tauri.
///
/// The request must be exactly one indexed root plus a non-empty relative path.
/// The longest matching root wins, so a root sharing a prefix with another
/// cannot be used to reach outside its own pack.
pub fn resolve_indexed_resource(roots: &[String], requested: &str) -> Result<PathBuf, String> {
  validate_relative_path(requested)?;
  if !requested.starts_with(&format!("{BUNDLED_RESOURCE_DIR}/")) {
    return Err(format!("同梱リソースの論理パスが不正です: {requested}"));
  }
  let mut matched: Option<&str> = None;
  for root in roots {
    let is_prefix = requested.len() > root.len() + 1
      && requested.starts_with(root.as_str())
      && requested.as_bytes()[root.len()] == b'/';
    if is_prefix && matched.map_or(true, |best| root.len() > best.len()) {
      matched = Some(root.as_str());
    }
  }
  let root = matched.ok_or_else(|| format!("同梱MODカタログにないリソースです: {requested}"))?;
  let relative = &requested[root.len() + 1..];
  validate_relative_path(relative)?;
  // `requested` is already the complete logical path. Returning `root.join`
  // here invites callers to prepend the bundled directory a second time.
  Ok(PathBuf::from(requested))
}

/// Read every bundled resource through the plugin's bounded byte API. This is
/// shared by the runtime catalog and every pack payload so Android asset
/// reads honor the asset's offset/size range and never buffer past the cap.
/// Catalog and payload callers pass their own cap; both travel the same
/// Android FD/segment contract.
fn read_bundled_resource_bytes(
  app: &tauri::AppHandle,
  logical: &str,
  max_bytes: u64,
) -> Result<Vec<u8>, String> {
  let resolved = match resolve_resource_path(app, logical) {
    Ok(path) => path,
    Err(error) => {
      #[cfg(debug_assertions)]
      {
        let dev_path = debug_resource_path(logical);
        return app
          .fs()
          .read_bounded(dev_path.clone(), max_bytes)
          .map_err(|dev_error| format!("{logical}: resource resolution: {error}; debug {dev_path:?}: {dev_error}"));
      }
      #[cfg(not(debug_assertions))]
      return Err(error);
    }
  };
  match app.fs().read_bounded(resolved.clone(), max_bytes) {
    Ok(bytes) => Ok(bytes),
    Err(error) => {
      #[cfg(debug_assertions)]
      {
        let dev_path = debug_resource_path(logical);
        return app.fs().read_bounded(dev_path.clone(), max_bytes).map_err(|dev_error| {
          format!("{logical}: resource {resolved:?}: {error}; debug {dev_path:?}: {dev_error}")
        });
      }
      #[cfg(not(debug_assertions))]
      Err(format!("{logical}: {resolved:?}: {error}"))
    }
  }
}

fn validate_resource_size(logical: &str, size: u64) -> Result<(), String> {
  if size == 0 || size > MAX_RESOURCE_BYTES {
    return Err(format!("同梱リソースのサイズが不正です: {logical}: {size} bytes"));
  }
  Ok(())
}

fn validate_pack_resource_bytes(logical: &str, bytes: Vec<u8>) -> Result<Vec<u8>, String> {
  validate_resource_size(logical, bytes.len() as u64)?;
  Ok(bytes)
}

fn read_index_bytes_with(
  read_bytes: impl FnOnce(&str) -> Result<Vec<u8>, String>,
) -> Result<Vec<u8>, String> {
  read_bytes(BUNDLED_INDEX_PATH)
    .map_err(|error| format!("同梱MODカタログが見つかりません: {error}"))
}

fn read_index_bytes(app: &tauri::AppHandle) -> Result<Vec<u8>, String> {
  read_index_bytes_with(|logical| read_bundled_resource_bytes(app, logical, MAX_INDEX_BYTES))
}

fn read_pack_resource_bytes_with(
  requested: &str,
  logical: &str,
  read_bytes: impl FnOnce(&str) -> Result<Vec<u8>, String>,
) -> Result<Vec<u8>, String> {
  let bytes = read_bytes(logical)
    .map_err(|error| format!("同梱リソースを読み取れません: {requested}: {error}"))?;
  validate_pack_resource_bytes(requested, bytes)
}

/// Runtime catalog of the bundled MOD resources, as JSON text.
#[tauri::command]
pub fn bundled_mod_index(app: tauri::AppHandle) -> Result<String, String> {
  let bytes = read_index_bytes(&app)?;
  String::from_utf8(bytes).map_err(|_| "同梱MODカタログがUTF-8ではありません".to_string())
}

/// Read one bundled resource file.
///
/// The path argument is a resource root listed by the bundle catalog plus a
/// relative path, for example
/// `bundled-mods/fantasy-arcane/1.1.0/manifest.json`.
#[tauri::command]
pub fn read_bundled_mod_file(path: String, app: tauri::AppHandle) -> Result<tauri::ipc::Response, String> {
  let index_bytes = read_index_bytes(&app)?;
  let roots = parse_index_roots(&index_bytes)?;
  let logical = resolve_indexed_resource(&roots, &path)?;
  let logical = logical.to_string_lossy();
  let bytes = read_pack_resource_bytes_with(&path, &logical, |logical| {
    read_bundled_resource_bytes(&app, logical, MAX_RESOURCE_BYTES)
  })?;
  Ok(tauri::ipc::Response::new(bytes))
}

/// Build identifier baked in by build.rs (`git rev-parse HEAD`, the
/// `YU_BUILD_SHA` override, or "unknown"). Diagnostics report it so a probe
/// run is attributable to one source state. Never user data.
pub fn build_sha() -> &'static str {
  env!("YU_BUILD_SHA")
}

/// Fixed manual-probe targets. Nothing else is probeable: the probe exists to
/// make the Android asset transport visible, not to browse resources. Normal
/// startup never pre-reads these; the probe runs only on explicit invocation.
pub const BUNDLED_PROBE_ALLOWLIST: [&str; 3] = [
  "bundled-mods/index.json",
  "bundled-mods/fantasy-ruins/1.1.0/maps/ruins-oracle-plaza-regions.png",
  "bundled-mods/yu-standard-tiles/1.1.0/assets/tiles/atlas.png",
];

/// Build this binary was produced from, for device attribution.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BundledBuildInfo {
  pub build_sha: String,
  pub package_version: String,
  pub locale_review: bool,
}

/// One manual probe of a bundled asset through the production read chain.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BundledProbeReport {
  pub build_sha: String,
  pub logical_path: String,
  pub transport: String,
  pub source: String,
  pub fd_offset: Option<u64>,
  pub declared_size: Option<u64>,
  pub returned_bytes: usize,
  pub expected_bytes: Option<u64>,
  pub expected_sha256: Option<String>,
  pub actual_sha256: String,
  pub length_match: Option<bool>,
  pub sha256_match: Option<bool>,
  pub error_stage: Option<String>,
}

#[tauri::command]
pub fn bundled_build_info(app: tauri::AppHandle) -> BundledBuildInfo {
  BundledBuildInfo {
    build_sha: build_sha().to_string(),
    package_version: env!("CARGO_PKG_VERSION").to_string(),
    locale_review: cfg!(feature = "lta-review") && app.config().identifier == "com.yutokure.yusokaiaction.review",
  }
}

pub fn validate_probe_path(path: &str) -> Result<(), String> {
  validate_relative_path(path)?;
  if BUNDLED_PROBE_ALLOWLIST.contains(&path) {
    Ok(())
  } else {
    Err(format!("not a probeable bundled path: {path}"))
  }
}

fn probe_transport() -> &'static str {
  if cfg!(target_os = "android") {
    "android-fs"
  } else {
    "desktop-fs"
  }
}

struct ProbeSegmentMeta {
  source: String,
  offset: Option<u64>,
  declared_size: Option<u64>,
}

/// Read bytes plus the transport metadata the probe reports. On Android this
/// opens the same segment the production reader consumes and validates it
/// through the same bounded segment routine; elsewhere it is the production
/// reader itself.
#[cfg(target_os = "android")]
fn read_probe_bytes(
  app: &tauri::AppHandle,
  logical: &str,
  max_bytes: u64,
) -> Result<(Vec<u8>, ProbeSegmentMeta), String> {
  use tauri_plugin_fs::file_segment::{read_file_bounded, FileOrSegment};

  let resolved = match resolve_resource_path(app, logical) {
    Ok(path) => path,
    Err(error) => {
      #[cfg(debug_assertions)]
      {
        let dev_path = debug_resource_path(logical);
        let bytes = app.fs().read_bounded(dev_path.clone(), max_bytes).map_err(|dev_error| {
          format!("{logical}: resource resolution: {error}; debug {dev_path:?}: {dev_error}")
        })?;
        let meta = ProbeSegmentMeta {
          source: "file".to_string(),
          offset: None,
          declared_size: None,
        };
        return Ok((bytes, meta));
      }
      #[cfg(not(debug_assertions))]
      return Err(error);
    }
  };
  let mut options = tauri_plugin_fs::OpenOptions::new();
  options.read(true);
  let opened = app
    .fs()
    .open_segment(resolved.clone(), options)
    .map_err(|error| format!("open {resolved:?}: {error}"))?;
  match opened {
    FileOrSegment::File(mut file) => {
      let bytes =
        read_file_bounded(&mut file, max_bytes).map_err(|error| format!("read {resolved:?}: {error}"))?;
      let meta = ProbeSegmentMeta {
        source: "file".to_string(),
        offset: None,
        declared_size: None,
      };
      Ok((bytes, meta))
    }
    FileOrSegment::Segment(mut segment) => {
      let meta = ProbeSegmentMeta {
        source: segment.source.as_str().to_string(),
        offset: Some(segment.offset),
        declared_size: Some(segment.size),
      };
      let bytes = segment
        .read_bounded(max_bytes)
        .map_err(|error| format!("read {resolved:?}: {error}"))?;
      Ok((bytes, meta))
    }
  }
}

#[cfg(not(target_os = "android"))]
fn read_probe_bytes(
  app: &tauri::AppHandle,
  logical: &str,
  max_bytes: u64,
) -> Result<(Vec<u8>, ProbeSegmentMeta), String> {
  let bytes = read_bundled_resource_bytes(app, logical, max_bytes)?;
  let meta = ProbeSegmentMeta {
    source: "file".to_string(),
    offset: None,
    declared_size: None,
  };
  Ok((bytes, meta))
}

/// Split a probe payload path into its pack root and pack-relative path.
/// Returns None for the catalog itself, which has no package record.
fn split_probe_package(logical: &str) -> Option<(String, String)> {
  if logical == BUNDLED_INDEX_PATH {
    return None;
  }
  let mut parts = logical.splitn(4, '/');
  let first = parts.next()?;
  let id = parts.next()?;
  let version = parts.next()?;
  let relative = parts.next()?;
  if first != BUNDLED_RESOURCE_DIR || relative.is_empty() {
    return None;
  }
  let root = format!("{first}/{id}/{version}");
  validate_relative_path(&root).ok()?;
  validate_relative_path(relative).ok()?;
  Some((root, relative.to_string()))
}

/// Find one file's (bytes, sha256) record in a pack's mod3-package.json.
/// The package catalog is the final authority for expected values.
fn find_package_file_record(package_bytes: &[u8], relative: &str) -> Result<Option<(u64, String)>, String> {
  let package: Value = serde_json::from_slice(package_bytes)
    .map_err(|error| format!("package catalog is not JSON: {error}"))?;
  let files = package
    .get("files")
    .and_then(Value::as_array)
    .ok_or_else(|| "package catalog has no files array".to_string())?;
  for file in files {
    if file.get("path").and_then(Value::as_str) != Some(relative) {
      continue;
    }
    let bytes = file
      .get("bytes")
      .and_then(Value::as_u64)
      .ok_or_else(|| format!("package record for {relative} has no byte size"))?;
    let sha256 = file
      .get("sha256")
      .and_then(Value::as_str)
      .ok_or_else(|| format!("package record for {relative} has no sha256"))?;
    return Ok(Some((bytes, sha256.to_string())));
  }
  Ok(None)
}

fn sha256_hex(bytes: &[u8]) -> String {
  use sha2::Digest;
  let digest = sha2::Sha256::digest(bytes);
  let mut hex = String::with_capacity(64);
  for byte in digest.iter() {
    hex.push_str(&format!("{byte:02x}"));
  }
  hex
}

fn evaluate_probe_match(
  expected: Option<(u64, String)>,
  actual_bytes: usize,
  actual_sha256: &str,
) -> (Option<bool>, Option<bool>) {
  match expected {
    None => (None, None),
    Some((bytes, sha256)) => (
      Some(bytes == actual_bytes as u64),
      Some(sha256.to_lowercase() == actual_sha256),
    ),
  }
}

fn probe_expected_bytes(app: &tauri::AppHandle, logical: &str) -> Result<Option<(u64, String)>, String> {
  let Some((root, relative)) = split_probe_package(logical) else {
    return Ok(None);
  };
  let package_path = format!("{root}/mod3-package.json");
  let package_bytes = read_bundled_resource_bytes(app, &package_path, MAX_INDEX_BYTES)?;
  find_package_file_record(&package_bytes, &relative)?
    .map_or_else(|| Err(format!("no package record for {relative}")), |record| Ok(Some(record)))
}

/// Manual probe of one allowlisted bundled asset through the production read
/// chain (catalog, roots, resolve, bounded ranged read), matched against the
/// pack's own package metadata. Fails closed like production: empty payloads
/// and transport errors are explicit failures, and a missing expected record
/// is reported via `error_stage` instead of a forged match.
#[tauri::command]
pub fn probe_bundled_asset(path: String, app: tauri::AppHandle) -> Result<BundledProbeReport, String> {
  validate_probe_path(&path)?;
  let (index_bytes, index_meta) = read_probe_bytes(&app, BUNDLED_INDEX_PATH, MAX_INDEX_BYTES)
    .map_err(|error| format!("{path}: stage=catalog: {error}"))?;
  let roots =
    parse_index_roots(&index_bytes).map_err(|error| format!("{path}: stage=catalog-parse: {error}"))?;
  let (bytes, meta) = if path == BUNDLED_INDEX_PATH {
    (index_bytes, index_meta)
  } else {
    let logical =
      resolve_indexed_resource(&roots, &path).map_err(|error| format!("{path}: stage=resolve: {error}"))?;
    let logical = logical.to_string_lossy();
    read_probe_bytes(&app, &logical, MAX_RESOURCE_BYTES)
      .map_err(|error| format!("{path}: stage=read: {error}"))?
  };
  if bytes.is_empty() {
    return Err(format!("{path}: stage=read: empty payload"));
  }
  let actual_sha256 = sha256_hex(&bytes);
  let (expected, error_stage) = match probe_expected_bytes(&app, &path) {
    Ok(expected) => (expected, None),
    Err(stage_error) => (None, Some(format!("expected-metadata: {stage_error}"))),
  };
  let (length_match, sha256_match) = evaluate_probe_match(expected.clone(), bytes.len(), &actual_sha256);
  Ok(BundledProbeReport {
    build_sha: build_sha().to_string(),
    logical_path: path,
    transport: probe_transport().to_string(),
    source: meta.source,
    fd_offset: meta.offset,
    declared_size: meta.declared_size,
    returned_bytes: bytes.len(),
    expected_bytes: expected.as_ref().map(|record| record.0),
    expected_sha256: expected.map(|record| record.1),
    actual_sha256,
    length_match,
    sha256_match,
    error_stage,
  })
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::path::Path;

  fn roots() -> Vec<String> {
    vec![
      "bundled-mods/arc/1.0.0".to_string(),
      "bundled-mods/arc-extra/1.0.0".to_string(),
      "bundled-mods/sub/pack/2.0.0".to_string(),
    ]
  }

  #[test]
  fn resource_paths_stay_inside_an_indexed_root() {
    let resolved = resolve_indexed_resource(&roots(), "bundled-mods/arc/1.0.0/assets/pic.png").unwrap();
    assert_eq!(resolved, Path::new("bundled-mods/arc/1.0.0/assets/pic.png"));
    // A root that shares a prefix with another root must not match the shorter one.
    let sibling = resolve_indexed_resource(&roots(), "bundled-mods/arc-extra/1.0.0/manifest.json").unwrap();
    assert_eq!(sibling, Path::new("bundled-mods/arc-extra/1.0.0/manifest.json"));
    // Nested roots resolve to the deepest declared root.
    let nested = resolve_indexed_resource(&roots(), "bundled-mods/sub/pack/2.0.0/manifest.json").unwrap();
    assert_eq!(nested, Path::new("bundled-mods/sub/pack/2.0.0/manifest.json"));
  }

  #[test]
  fn tauri_receives_the_complete_logical_resource_path_once() {
    let roots = vec!["bundled-mods/fantasy-arcane/1.1.0".to_string()];
    let requested = "bundled-mods/fantasy-arcane/1.1.0/manifest.json";
    let logical = resolve_indexed_resource(&roots, requested).unwrap();
    assert_eq!(logical, Path::new(requested));
    assert_ne!(logical, Path::new("bundled-mods").join(requested));
  }

  #[test]
  fn requests_outside_the_catalog_are_rejected() {
    // Pack root that the catalog does not list.
    assert!(resolve_indexed_resource(&roots(), "bundled-mods/other/1.0.0/manifest.json").is_err());
    // The catalog root itself is not a file.
    assert!(resolve_indexed_resource(&roots(), "bundled-mods/arc/1.0.0").is_err());
    // A sibling root reached through traversal inside the request.
    assert!(resolve_indexed_resource(&roots(), "bundled-mods/arc/1.0.0/../arc-extra/1.0.0/manifest.json").is_err());
    assert!(resolve_indexed_resource(&[], "bundled-mods/arc/1.0.0/manifest.json").is_err());
  }

  #[test]
  fn traversal_absolute_drive_and_url_escapes_are_rejected() {
    for path in [
      "",
      ".",
      "..",
      "bundled-mods/../secret.json",
      "bundled-mods/arc/1.0.0/../../secret.json",
      "/etc/passwd",
      "C:/windows/system32/config",
      "c:\\windows\\system32",
      "bundled-mods\\arc\\1.0.0\\manifest.json",
      "bundled-mods/arc/1.0.0/%2e%2e/secret.json",
      "bundled-mods/arc/1.0.0/manifest.json?x=1",
      "bundled-mods/arc/1.0.0/manifest.json#frag",
      "bundled-mods/arc/1.0.0/manifest .json",
      "bundled-mods/arc/1.0.0/マニフェスト.json",
      "bundled-mods/arc/1.0.0/.",
      "bundled-mods//arc/1.0.0/manifest.json",
    ] {
      assert!(validate_relative_path(path).is_err(), "must be rejected: {path}");
    }
    for allowed in [
      "bundled-mods/arc/1.0.0/manifest.json",
      "bundled-mods/arc/1.0.0/assets/tiles/atlas.meta.json",
      "bundled-mods/arc/1.0.0/assets/pic+alt-1_0@2.png",
    ] {
      assert!(validate_relative_path(allowed).is_ok(), "must be accepted: {allowed}");
    }
  }

  #[test]
  fn catalog_roots_are_validated() {
    let index = br#"{"schemaVersion":1,"packs":[{"key":"arc@1.0.0","resourceRoot":"bundled-mods/arc/1.0.0"}]}"#;
    assert_eq!(parse_index_roots(index).unwrap(), vec!["bundled-mods/arc/1.0.0".to_string()]);
    assert!(parse_index_roots(br#"{"packs":"nope"}"#).is_err());
    assert!(parse_index_roots(br#"{"packs":[{"key":"arc@1.0.0"}]}"#).is_err());
    assert!(parse_index_roots(br#"{"packs":[{"resourceRoot":"../outside"}]}"#).is_err());
    assert!(parse_index_roots(br#"{"packs":[{"resourceRoot":"arc/1.0.0"}]}"#).is_err());
    assert!(parse_index_roots(b"not json").is_err());
  }

  #[test]
  fn catalog_and_pack_payload_use_the_shared_byte_reader_contract() {
    let logical = "bundled-mods/fantasy-ruins/1.1.0/maps/ruins-oracle-plaza-regions.png";
    let mut read_paths = Vec::new();
    let index = read_index_bytes_with(|path| {
      read_paths.push(path.to_string());
      Ok(b"catalog".to_vec())
    })
    .unwrap();
    let payload = read_pack_resource_bytes_with(logical, logical, |path| {
      read_paths.push(path.to_string());
      Ok(b"PNG".to_vec())
    })
    .unwrap();

    assert_eq!(index, b"catalog");
    assert_eq!(payload, b"PNG");
    assert_eq!(read_paths, [BUNDLED_INDEX_PATH, logical]);
  }

  #[test]
  fn pack_resource_bytes_reject_empty_and_preserve_binary_payloads() {
    let logical = "bundled-mods/arc/1.0.0/assets/image.png";
    let empty = read_pack_resource_bytes_with(logical, logical, |_| Ok(Vec::new())).unwrap_err();
    assert!(empty.contains("同梱リソースのサイズが不正です"));
    assert!(empty.contains(": 0 bytes"));

    for expected in [b"small binary".as_slice(), b"\x89PNG\r\n\x1a\n\0\xff".as_slice()] {
      let bytes = expected.to_vec();
      let actual = read_pack_resource_bytes_with(logical, logical, |_| Ok(bytes)).unwrap();
      assert_eq!(actual, expected);
    }
  }

  #[test]
  fn pack_resource_size_limit_is_inclusive_and_reports_oversize_length() {
    assert!(validate_resource_size("bundled-mods/arc/1.0.0/file.bin", MAX_RESOURCE_BYTES).is_ok());
    let oversized = MAX_RESOURCE_BYTES + 1;
    let error = validate_resource_size("bundled-mods/arc/1.0.0/file.bin", oversized).unwrap_err();
    assert!(error.contains("bundled-mods/arc/1.0.0/file.bin"));
    assert!(error.contains(&format!("{oversized} bytes")));
  }

  #[test]
  fn catalog_and_pack_read_failures_keep_their_error_classification() {
    let catalog_error = read_index_bytes_with(|_| Err("catalog transport failure".to_string())).unwrap_err();
    assert!(catalog_error.starts_with("同梱MODカタログが見つかりません:"));
    assert!(catalog_error.contains("catalog transport failure"));

    let path = "bundled-mods/arc/1.0.0/manifest.json";
    let pack_error = read_pack_resource_bytes_with(path, path, |_| Err("payload transport failure".to_string())).unwrap_err();
    assert!(pack_error.starts_with("同梱リソースを読み取れません:"));
    assert!(pack_error.contains(path));
    assert!(pack_error.contains("payload transport failure"));
  }

  #[test]
  fn real_catalog_roots_resolve_their_metadata_files() {
    // Gate BR-X Phase B: the request validation the read command applies
    // (parse_index_roots + resolve_indexed_resource) must accept the real
    // canonical catalog, including the exact files the device failed to open:
    // every indexed root resolves its build catalog and manifest to the
    // logical path the resource resolver receives.
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let bytes = std::fs::read(manifest_dir.join("../assets/bundled-mods-index.json")).unwrap();
    let roots = parse_index_roots(&bytes).unwrap();
    assert!(!roots.is_empty(), "canonical catalog must index at least one pack");
    for root in &roots {
      for file in ["mod3-package.json", "manifest.json"] {
        let requested = format!("{root}/{file}");
        let logical = resolve_indexed_resource(&roots, &requested).unwrap();
        assert_eq!(logical, Path::new(&requested));
      }
    }
    // When the expanded tree is staged, the staged runtime catalog is a byte
    // copy and every resolved logical path names a real staged file, so the
    // bytes the commands return are the canonical tree bytes (B5). An
    // unstaged checkout skips only this half instead of failing the suite.
    let tree = manifest_dir.join("../tauri-resources");
    if !tree.join(BUNDLED_INDEX_PATH).exists() {
      eprintln!("tauri-resources/bundled-mods is not staged; skipping the staged-bytes half");
      return;
    }
    let staged_index = std::fs::read(tree.join(BUNDLED_INDEX_PATH)).unwrap();
    assert_eq!(staged_index, bytes, "staged runtime catalog must be a byte copy");
    for root in &roots {
      for file in ["mod3-package.json", "manifest.json"] {
        let staged = std::fs::read(tree.join(format!("{root}/{file}"))).unwrap();
        assert!(!staged.is_empty(), "staged file must not be empty: {root}/{file}");
      }
    }
  }

  #[test]
  fn development_tree_uses_the_staged_layout() {
    let dev = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
      .join("..")
      .join(DEV_RESOURCE_TREE)
      .join(BUNDLED_RESOURCE_DIR);
    let text = dev.to_string_lossy().replace('\\', "/");
    assert!(text.ends_with("/tauri-resources/bundled-mods"), "{text}");
  }

  #[test]
  fn catalog_cap_is_smaller_than_the_payload_cap() {
    assert_eq!(MAX_INDEX_BYTES, 1024 * 1024);
    assert_eq!(MAX_RESOURCE_BYTES, 64 * 1024 * 1024);
    assert!(MAX_INDEX_BYTES < MAX_RESOURCE_BYTES);
  }

  #[test]
  fn probe_accepts_only_the_fixed_allowlist() {
    assert_eq!(BUNDLED_PROBE_ALLOWLIST.len(), 3);
    for path in BUNDLED_PROBE_ALLOWLIST {
      assert!(validate_probe_path(path).is_ok(), "must be probeable: {path}");
    }
    for path in [
      "",
      "bundled-mods/index.json ",
      "bundled-mods/other/1.0.0/manifest.json",
      "bundled-mods/fantasy-ruins/1.1.0/manifest.json",
      "bundled-mods/yu-standard-tiles/1.1.0/assets/tiles/atlas.meta.json",
      "bundled-mods/fantasy-ruins/1.1.0/maps/../manifest.json",
      "bundled-mods/index.json/../index.json",
    ] {
      assert!(validate_probe_path(path).is_err(), "must be rejected: {path}");
    }
  }

  #[test]
  fn probe_package_split_finds_roots_and_relative_paths() {
    assert_eq!(split_probe_package(BUNDLED_INDEX_PATH), None);
    assert_eq!(
      split_probe_package("bundled-mods/fantasy-ruins/1.1.0/maps/ruins-oracle-plaza-regions.png"),
      Some((
        "bundled-mods/fantasy-ruins/1.1.0".to_string(),
        "maps/ruins-oracle-plaza-regions.png".to_string(),
      ))
    );
    assert_eq!(
      split_probe_package("bundled-mods/yu-standard-tiles/1.1.0/assets/tiles/atlas.png"),
      Some((
        "bundled-mods/yu-standard-tiles/1.1.0".to_string(),
        "assets/tiles/atlas.png".to_string(),
      ))
    );
    assert_eq!(split_probe_package("bundled-mods/arc/1.0.0"), None);
    assert_eq!(split_probe_package("elsewhere/arc/1.0.0/file.bin"), None);
  }

  #[test]
  fn package_file_records_come_from_the_files_array() {
    let package = br#"{"key":"x@1.0.0","files":[
      {"path":"maps/a.png","bytes":1092,"sha256":"abc123"},
      {"path":"assets/tiles/atlas.png","bytes":7863371,"sha256":"DEF456"}
    ]}"#;
    assert_eq!(
      find_package_file_record(package, "maps/a.png").unwrap(),
      Some((1092, "abc123".to_string()))
    );
    assert_eq!(
      find_package_file_record(package, "assets/tiles/atlas.png").unwrap(),
      Some((7863371, "DEF456".to_string()))
    );
    assert_eq!(find_package_file_record(package, "maps/missing.png").unwrap(), None);
    assert!(find_package_file_record(b"not json", "maps/a.png").is_err());
    assert!(find_package_file_record(br#"{"files":[]}"#, "maps/a.png").unwrap().is_none());
    assert!(find_package_file_record(br#"{}"#, "maps/a.png").is_err());
    assert!(find_package_file_record(
      br#"{"files":[{"path":"maps/a.png","bytes":1092}]}"#,
      "maps/a.png"
    )
    .is_err());
  }

  #[test]
  fn sha256_hex_matches_the_standard_vectors() {
    assert_eq!(
      sha256_hex(b""),
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    assert_eq!(
      sha256_hex(b"abc"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  }

  #[test]
  fn probe_match_compares_length_and_hash_without_forging() {
    let sha = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".to_string();
    assert_eq!(evaluate_probe_match(None, 3, &sha), (None, None));
    assert_eq!(
      evaluate_probe_match(Some((3, sha.clone())), 3, &sha),
      (Some(true), Some(true))
    );
    assert_eq!(
      evaluate_probe_match(Some((3, sha.to_uppercase())), 3, &sha),
      (Some(true), Some(true))
    );
    assert_eq!(
      evaluate_probe_match(Some((4, sha.clone())), 3, &sha),
      (Some(false), Some(true))
    );
    assert_eq!(
      evaluate_probe_match(Some((3, "0".repeat(64))), 3, &sha),
      (Some(true), Some(false))
    );
  }

  #[test]
  fn build_sha_is_a_full_sha_or_unknown() {
    let sha = build_sha();
    assert!(!sha.is_empty(), "build SHA must never be empty");
    assert!(
      sha == "unknown" || (sha.len() == 40 && sha.bytes().all(|byte| byte.is_ascii_hexdigit())),
      "unexpected build SHA: {sha}"
    );
  }
}
