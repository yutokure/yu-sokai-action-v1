// Gate BR-X Phase A: shared Tauri resource reader read contract (A1-A5, T1),
// realigned to Gate ANDROID-ASSET-FD-ROOTFIX.
//
// The catalog and pack payloads must use the same bounded Tauri FS byte-read
// helper. This keeps APK asset access inside the plugin's platform-aware
// segment path, refuses oversized reads before buffering, and avoids a
// payload-only std::fs::File reader. Plugin assertions read the VENDORED
// tauri-plugin-fs copy, which is what the app builds ([patch.crates-io]).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { vendoredPluginSource } from "./tauri-source-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const BACKEND = path.join(ROOT, "src-tauri", "src", "bundled_mods.rs");

async function pluginSourceRoot() {
  return vendoredPluginSource("tauri-plugin-fs");
}

test("T1/A1/A2 the production reader uses bounded Tauri FS bytes without open_resource", async () => {
  const source = await readFile(BACKEND, "utf8");
  assert.ok(source.includes("app.fs().read_bounded(resolved.clone(), max_bytes)"));
  assert.equal(source.includes("fn open_resource("), false);
  assert.equal(source.includes(".read_to_end("), false);
});

test("A3 catalog and pack payload callers share the bundled byte reader with their own caps", async () => {
  const source = await readFile(BACKEND, "utf8");
  assert.ok(source.includes("read_index_bytes_with(|logical| read_bundled_resource_bytes(app, logical, MAX_INDEX_BYTES))"));
  assert.ok(source.includes("read_bundled_resource_bytes(&app, logical, MAX_RESOURCE_BYTES)"));
  assert.ok(source.includes("fn read_index_bytes_with("));
  assert.ok(source.includes("fn read_pack_resource_bytes_with("));
});

test("A4 the pinned plugin maps read access to the Android r mode", async t => {
  const { root, version } = await pluginSourceRoot();
  if (!root) {
    t.skip(`vendored tauri-plugin-fs ${version} is not available; Rust byte-read tests still pin the contract`);
    return;
  }
  const lib = await readFile(path.join(root, "src", "lib.rs"), "utf8");
  // Default derives every flag as false; the serde default_true only applies
  // to deserialized (frontend-invoked) options, never to a Rust Default.
  assert.match(lib, /#\[derive\(Debug, Default, Clone, Deserialize\)\][\s\S]*?pub struct OpenOptions/);
  assert.match(lib, /#\[serde\(default = "default_true"\)\]\s*\n\s*read: bool/);
  // android_mode() emits 'r' exactly when read is true.
  assert.match(lib, /fn android_mode[\s\S]*?if self\.read \{\s*\n\s*mode\.push\('r'\);/);
  // Fs::read (the catalog path) builds its options with read: true.
  assert.match(lib, /pub fn read<P: Into<FilePath>>[\s\S]*?read: true,/);
  // Android APK assets answer with fd + offset/size/source. The compressed
  // branch publishes a complete cache copy atomically and opens it read-only;
  // a bare fd without a range is never returned.
  const kotlin = await readFile(path.join(root, "android", "src", "main", "java", "FsPlugin.kt"), "utf8");
  assert.match(kotlin, /openFd\(path\)/);
  assert.match(kotlin, /res\.put\("offset", offset\)/);
  assert.match(kotlin, /res\.put\("size", length\)/);
  assert.match(kotlin, /res\.put\("source", SOURCE_APK_ASSET\)/);
  assert.match(kotlin, /res\.put\("offset", 0L\)/);
  assert.match(kotlin, /res\.put\("source", SOURCE_APK_ASSET_CACHE\)/);
  assert.match(kotlin, /ParcelFileDescriptor\.MODE_READ_ONLY/);
  assert.match(kotlin, /renameTo\(cacheFile\)/);
  assert.match(kotlin, /invoke\.reject\(/);
  assert.doesNotMatch(kotlin, /ParcelFileDescriptor\.parseMode\(args\.mode\)/);
  // The Rust side keeps the range: segments seek + take, bare opens fail.
  const androidRs = await readFile(path.join(root, "src", "android.rs"), "utf8");
  assert.match(androidRs, /pub fn open_segment</);
  assert.match(androidRs, /ErrorKind::Unsupported/);
  const segments = await readFile(path.join(root, "src", "file_segment.rs"), "utf8");
  assert.match(segments, /SeekFrom::Start\(self\.offset\)/);
  assert.match(segments, /\.take\(size\)/);
});

test("A5 desktop resource reads are plain read-only opens", async t => {
  const { root, version } = await pluginSourceRoot();
  if (!root) {
    t.skip(`vendored tauri-plugin-fs ${version} is not available; Rust byte-read tests still pin the contract`);
    return;
  }
  const desktop = await readFile(path.join(root, "src", "desktop.rs"), "utf8");
  assert.match(desktop, /std::fs::OpenOptions::from\(opts\)\.open\(path\)/);
  const lib = await readFile(path.join(root, "src", "lib.rs"), "utf8");
  assert.match(lib, /impl From<OpenOptions> for std::fs::OpenOptions[\s\S]*?opts\.read\(open_options\.read\)/);
});
