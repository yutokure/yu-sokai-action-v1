// Gate B build-time distribution coverage (requirement sections 1-2 only).
// Verifies the canonical bundled catalog in assets/bundled-mods-index.json,
// the latest-per-id selection, starter exclusion, dependency closure,
// integrity/quarantine mechanics and Windows/Android Tauri resource inclusion.
// Full 346MB strict-load + dependency resolution runs in
// tools/bundled-mods.mjs audit, not here, to keep this suite fast.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { satisfiesSemver } from "../src/mods3/validation.js";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { FANTASY_BUNDLED_PREDECESSORS } from "../tools/fantasy-realms/build-bundled-compatibility.mjs";
import { fakeResolvedPack } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");

const WARNING_ALLOWLIST = [
  /^\u672A\u5217\u6319JSON\u306F\u8AAD\u307F\u8FBC\u307F\u307E\u305B\u3093: assets\/tiles\/atlas\.meta\.json$/,
  /^\u672A\u5217\u6319JSON\u306F\u8AAD\u307F\u8FBC\u307F\u307E\u305B\u3093: visuals\/resource-manifest\.json$/,
];

async function loadIndex() {
  return JSON.parse(await readFile(INDEX_PATH, "utf8"));
}

async function distPresent() {
  try {
    await stat(path.join(ROOT, "dist"));
    return true;
  } catch {
    return false;
  }
}

test("bundled index is a complete source of truth", async () => {
  const index = await loadIndex();
  assert.equal(index.schemaVersion, 1);
  assert.ok(Array.isArray(index.packs));
  // Recorded catalog size. If the shipped set intentionally changes, rebuild
  // the index with tools/bundled-mjs build and update this snapshot together.
  // v1.1 DSR-01/02: 40 bundled + the 28 authenticated managed MME packages.
  assert.equal(index.packs.filter(pack => pack.defaultEnabled).length, 68, "default bundled catalog");
  const predecessorRows = rows => rows.map(({ id, version, bytes, sha256, file }) => ({ id, version, bytes, sha256, file }))
    .sort((left, right) => left.id.localeCompare(right.id) || left.version.localeCompare(right.version));
  assert.deepEqual(predecessorRows(index.packs.filter(pack => pack.restoreOnly)), predecessorRows(FANTASY_BUNDLED_PREDECESSORS),
    "restore-only entries match the published Fantasy predecessor archives");
  for (const pack of index.packs) {
    for (const field of ["id", "version", "key", "file", "bytes", "sha256", "integrity", "mediaProfile", "resourceRoot", "manifestPath", "source", "defaultEnabled", "dependencies", "warnings"]) {
      assert.notEqual(pack[field], undefined, pack.id + " missing " + field);
      assert.notEqual(pack[field], null, pack.id + " missing " + field);
    }
    assert.equal(pack.key, pack.id + "@" + pack.version);
    assert.equal(pack.source, "bundled");
    assert.equal(pack.defaultEnabled, !pack.restoreOnly);
    assert.match(pack.sha256, /^[0-9a-f]{64}$/);
    assert.ok(pack.bytes > 0);
    assert.ok(pack.file.startsWith("dist/"));
    assert.ok(pack.file.endsWith(".yuactionmod"));
    // Gate R-B resource metadata: the layout the expanded tree and the Tauri
    // backend use is generated, never inferred from file names at runtime.
    assert.equal(pack.resourceRoot, "bundled-mods/" + pack.id + "/" + pack.version);
    assert.equal(pack.manifestPath, pack.resourceRoot + "/manifest.json");
  }
  const ids = index.packs.filter(pack => pack.defaultEnabled).map(pack => pack.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate active pack id in index");
  assert.equal(new Set(index.packs.map(pack => pack.key)).size, index.packs.length, "duplicate package key");
  const roots = index.packs.map((p) => p.resourceRoot.toLowerCase());
  assert.equal(new Set(roots).size, roots.length, "resource roots must be case-insensitively unique for Android");
});

test("starter excluded and only latest versions selected", async () => {
  const index = await loadIndex();
  const ids = index.packs.map((p) => p.id);
  assert.ok(!ids.includes("yu-sokai-starter"), "examples starter must not be bundled");
  assert.ok(!index.packs.some((p) => String(p.file).includes("examples/")));
  const byId = new Map(index.packs.filter(pack => pack.defaultEnabled).map((p) => [p.id, p.version]));
  assert.equal(byId.get("yu-standard-tiles"), "1.1.0");
  assert.equal(byId.get("worldgen-biomes"), "0.3.0");
  assert.ok(![...byId.values()].includes("0.1.0") || byId.get("worldgen-biomes") === "0.3.0");
  const stale = index.excluded?.staleVersions || [];
  assert.deepEqual(stale, [], "release catalog must not retain stale artifacts from cleaned owned output directories");
});

test("required dependencies close inside the catalog", async () => {
  const index = await loadIndex();
  const byId = new Map(index.packs.filter(pack => pack.defaultEnabled).map((p) => [p.id, p]));
  for (const pack of index.packs) {
    for (const dep of pack.dependencies) {
      const target = byId.get(dep.pack);
      assert.ok(target, pack.id + " requires missing pack " + dep.pack);
      assert.ok(
        satisfiesSemver(target.version, dep.version || "*"),
        pack.id + " requires " + dep.pack + "@" + dep.version + " but catalog has " + target.version,
      );
    }
  }
  // Spot-check the load-bearing edges.
  assert.ok(byId.get("fantasy-realms-golden-recipes").dependencies.some((d) => d.pack === "fantasy-sylvan"));
  assert.ok(byId.get("worldgen45-showcase").dependencies.some((d) => d.pack === "worldgen-research-algorithms"));
  assert.ok(byId.get("core-visual-showcase").dependencies.some((d) => d.pack === "yu-standard-tiles"));
});

test("duplicate ids and missing required dependencies are rejected", async () => {
  const left = fakeResolvedPack("dup-pack", { version: "1.0.0" });
  const right = fakeResolvedPack("dup-pack", { version: "2.0.0", integrity: "other-hash" });
  await assert.rejects(resolveMod3Set([left, right], 7), /\u540C\u3058ID/);
  const missing = fakeResolvedPack("missing-owner", { imports: [{ pack: "no-such-pack", version: "*", required: true }] });
  await assert.rejects(resolveMod3Set([missing], 7), /\u5FC5\u9808\u4F9D\u5B58|missing|required/i);
});

test("integrity mismatch is detectable and recorded hashes match dist bytes", async () => {
  const index = await loadIndex();
  const target = index.packs.find((p) => p.id === "core-visual-showcase");
  assert.ok(target, "core-visual-showcase must be catalogued");
  if (!(await distPresent())) {
    assert.ok(target.sha256, "index carries integrity even when dist is absent");
    return;
  }
  const bytes = await readFile(path.join(ROOT, target.file));
  assert.equal(bytes.length, target.bytes);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), target.sha256);
  const tampered = Buffer.from(bytes);
  tampered[0] ^= 0xff;
  assert.notEqual(createHash("sha256").update(tampered).digest("hex"), target.sha256, "tampered bytes must not match recorded integrity");
});

test("an invalid package is quarantined by the strict loader", async () => {
  const bytes = Buffer.from("not a yuactionmod archive");
  const file = {
    name: "stale-invalid-9.9.9.yuactionmod",
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
  await assert.rejects(inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true }));
});

test("indexed warnings stay within the known sidecar allowlist", async () => {
  const index = await loadIndex();
  for (const pack of index.packs) {
    for (const warning of pack.warnings || []) {
      assert.ok(WARNING_ALLOWLIST.some((re) => re.test(warning)), pack.id + " unexpected warning: " + warning);
    }
  }
});

test("Windows/Android Tauri resource ownership and legacy route", async () => {
  // Gate BR-X Phase C: the base file carries no bundled resources. Android
  // owns the expanded tree through its platform overlay; Windows embeds its
  // own frontend tree (tauri-dist-windows) and owns no external resources.
  const { readEffectiveTauriConfig } = await import("../tools/lib/tauri-config.mjs");
  const base = JSON.parse(await readFile(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
  assert.equal(base.bundle?.resources, undefined, "bundled resources live in the Android platform overlay, not the base file");
  assert.equal(base.build?.frontendDist, "../tauri-dist");
  assert.equal(base.build?.beforeBuildCommand, "node tools/prepare-tauri-build.mjs");
  assert.equal(base.build?.beforeDevCommand, "node tools/prepare-tauri-build.mjs --dev");
  const android = await readEffectiveTauriConfig({ root: ROOT, platform: "android" });
  const resources = android.bundle?.resources;
  assert.ok(resources && !Array.isArray(resources) && typeof resources === "object", "bundle.resources must use the map form so the resource path is deterministic");
  assert.equal(resources["../tauri-resources/bundled-mods"], "bundled-mods");
  assert.equal(android.build?.frontendDist, "../tauri-dist");
  const windows = await readEffectiveTauriConfig({ root: ROOT, platform: "windows" });
  assert.equal(windows.bundle?.resources, undefined, "Windows embeds its frontend tree and owns no external resources");
  assert.equal(windows.build?.frontendDist, "../tauri-dist-windows");
  const stage = await readFile(path.join(ROOT, "tools", "stage-tauri-dist.mjs"), "utf8");
  assert.match(stage, /bundled pack payload must not be staged/);
  assert.match(stage, /legacy-dungeontypes/);
  await stat(path.join(ROOT, "legacy-dungeontypes"));
});

test("indexed files exist in dist when the distribution is present", async () => {
  if (!(await distPresent())) return;
  const index = await loadIndex();
  for (const pack of index.packs) {
    const info = await stat(path.join(ROOT, pack.file));
    assert.ok(info.size > 0, pack.file + " is empty");
  }
});
