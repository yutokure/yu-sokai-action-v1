// Gate ANDROID-ASSET-FD-ROOTFIX: vendored fs-plugin adoption evidence (AC1).
//
// STRUCTURAL ONLY: this proves the app resolves tauri-plugin-fs to the
// locally fixed vendor tree (not the registry copy with the fd-only APK
// asset bug), that the vendor tree carries the offset/size/source contract
// on both the Rust and Kotlin sides, and that the bounded reader, build SHA,
// and manual probe are wired. It never executes the Android transport; the
// device half stays ANDROID MANUAL REQUIRED.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { REPO_ROOT, cargoLockVersion } from "./tauri-source-helpers.mjs";

const VENDOR = path.join(REPO_ROOT, "src-tauri", "vendor", "tauri-plugin-fs");

async function vendorFile(relativePath) {
  return readFile(path.join(VENDOR, ...relativePath.split("/")), "utf8");
}

async function vendorExists(relativePath) {
  try {
    await stat(path.join(VENDOR, ...relativePath.split("/")));
    return true;
  } catch {
    return false;
  }
}

test("AC1 the app patches tauri-plugin-fs to the pinned vendor tree", async () => {
  const manifest = await readFile(path.join(REPO_ROOT, "src-tauri", "Cargo.toml"), "utf8");
  assert.match(manifest, /tauri-plugin-fs = "=2\.5\.1"/);
  assert.match(manifest, /\[patch\.crates-io\][\s\S]*?tauri-plugin-fs = \{ path = "vendor\/tauri-plugin-fs" \}/);
  assert.equal(await cargoLockVersion("tauri-plugin-fs"), "2.5.1");
  // A path dependency has no registry source line in the lock.
  const lock = await readFile(path.join(REPO_ROOT, "src-tauri", "Cargo.lock"), "utf8");
  const entry = lock.match(/\[\[package\]\]\nname = "tauri-plugin-fs"\nversion = "2\.5\.1"\n(.*?)\n\[\[package\]\]/s);
  assert.ok(entry, "Cargo.lock must pin tauri-plugin-fs 2.5.1");
  assert.equal(entry[1].includes("source = "), false, "vendored crate must not resolve from the registry");
});

test("AC1 the vendor tree carries the full distributable crate", async () => {
  for (const file of [
    "Cargo.toml",
    "Cargo.toml.orig",
    "build.rs",
    "src/lib.rs",
    "src/android.rs",
    "src/models.rs",
    "src/file_segment.rs",
    "src/desktop.rs",
    "android/src/main/java/FsPlugin.kt",
    "permissions/default.toml",
    "LICENSE_MIT",
    "LICENSE_APACHE-2.0"
  ]) {
    assert.equal(await vendorExists(file), true, "vendor tree must carry " + file);
  }
  const vendored = await vendorFile("Cargo.toml");
  assert.match(vendored, /name = "tauri-plugin-fs"/);
  assert.match(vendored, /version = "2\.5\.1"/);
});

test("AC1 the vendor Rust side keeps the asset range and bounds reads", async () => {
  const androidRs = await vendorFile("src/android.rs");
  assert.match(androidRs, /pub fn open_segment</);
  assert.match(androidRs, /FileOrSegment::Segment/);
  assert.match(androidRs, /classify_response\(/);
  assert.match(androidRs, /is_asset = uri\.starts_with\(tauri::utils::platform::ANDROID_ASSET_PROTOCOL_URI_PREFIX\)/);
  assert.match(androidRs, /ErrorKind::Unsupported/);
  assert.match(androidRs, /pub fn read_bounded</);
  assert.doesNotMatch(androidRs, /unimplemented!\(\)/);
  const models = await vendorFile("src/models.rs");
  assert.match(models, /pub offset: Option<u64>/);
  assert.match(models, /pub size: Option<u64>/);
  assert.match(models, /pub source: Option<String>/);
  const segments = await vendorFile("src/file_segment.rs");
  assert.match(segments, /checked_add\(self\.size\)/);
  assert.match(segments, /SeekFrom::Start\(self\.offset\)/);
  assert.match(segments, /\.take\(size\)/);
  assert.match(segments, /pub fn read_bounded\(/);
  assert.match(segments, /pub fn read_file_bounded\(/);
  const lib = await vendorFile("src/lib.rs");
  assert.match(lib, /pub mod file_segment;/);
  assert.match(lib, /#\[cfg\(not\(target_os = "android"\)\)\]\nimpl<R: Runtime> Fs<R>/);
});

test("AC1 the vendor Kotlin side answers fd plus offset/size/source", async () => {
  const kotlin = await vendorFile("android/src/main/java/FsPlugin.kt");
  assert.match(kotlin, /const val SOURCE_APK_ASSET = "apk-asset"/);
  assert.match(kotlin, /const val SOURCE_APK_ASSET_CACHE = "apk-asset-cache"/);
  assert.match(kotlin, /val assetFd = try \{/);
  assert.match(kotlin, /activity\.assets\.openFd\(path\)/);
  assert.match(kotlin, /res\.put\("offset", offset\)/);
  assert.match(kotlin, /res\.put\("size", length\)/);
  assert.match(kotlin, /renameTo\(cacheFile\)/);
  assert.match(kotlin, /invoke\.reject\(/);
  assert.doesNotMatch(kotlin, /ParcelFileDescriptor\.parseMode\(args\.mode\)/);
  // The old fd-only asset answer must be gone.
  assert.doesNotMatch(kotlin, /openFd\(path\)\.parcelFileDescriptor\?\.detachFd\(\)/);
});

test("AC1 the backend reads bounded bytes with a small catalog cap", async () => {
  const backend = await readFile(path.join(REPO_ROOT, "src-tauri", "src", "bundled_mods.rs"), "utf8");
  assert.match(backend, /const MAX_RESOURCE_BYTES: u64 = 64 \* 1024 \* 1024;/);
  assert.match(backend, /const MAX_INDEX_BYTES: u64 = 1024 \* 1024;/);
  assert.match(backend, /read_bounded\(resolved\.clone\(\), max_bytes\)/);
  assert.doesNotMatch(backend, /app\.fs\(\)\.read\(/);
});

test("AC1 the build SHA and manual probe are wired without user data", async () => {
  const build = await readFile(path.join(REPO_ROOT, "src-tauri", "build.rs"), "utf8");
  assert.match(build, /cargo:rustc-env=YU_BUILD_SHA=/);
  assert.match(build, /\["rev-parse", "HEAD"\]/);
  const backend = await readFile(path.join(REPO_ROOT, "src-tauri", "src", "bundled_mods.rs"), "utf8");
  assert.match(backend, /env!\("YU_BUILD_SHA"\)/);
  assert.match(backend, /pub const BUNDLED_PROBE_ALLOWLIST: \[&str; 3\]/);
  assert.match(backend, /bundled-mods\/index\.json/);
  assert.match(backend, /bundled-mods\/fantasy-ruins\/1\.1\.0\/maps\/ruins-oracle-plaza-regions\.png/);
  assert.match(backend, /bundled-mods\/yu-standard-tiles\/1\.1\.0\/assets\/tiles\/atlas\.png/);
  assert.match(backend, /pub fn probe_bundled_asset/);
  assert.match(backend, /pub fn bundled_build_info/);
  const libRs = await readFile(path.join(REPO_ROOT, "src-tauri", "src", "lib.rs"), "utf8");
  assert.match(libRs, /bundled_mods::probe_bundled_asset/);
  assert.match(libRs, /bundled_mods::bundled_build_info/);
  const ignore = await readFile(path.join(REPO_ROOT, ".gitignore"), "utf8");
  assert.ok(ignore.includes("src-tauri/vendor/tauri-plugin-fs/android/.tauri/"));
});
