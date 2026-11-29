// Gate BR-X Phase C: Windows single-EXE embedded transport + distribution (T7-T17).
//
// Windows embeds the canonical expanded tree in its own frontendDist
// (tauri-dist-windows) and reads it per file over fetch (transport
// "embedded-frontend"); Android keeps the Tauri resource commands (transport
// "tauri-resource"); a plain page keeps the installed-MODs-only fallback.
// Transport selection is content-probed inside bundled-resources.js: no
// caller branches, no user-agent sniffing.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import {
  BUNDLED_BOOT_DEGRADED,
  BUNDLED_BOOT_READY,
  BUNDLED_BOOT_REASON_CATALOG_INVALID,
  BUNDLED_BOOT_WEB_FALLBACK,
  BUNDLED_INDEX_COMMAND,
  BUNDLED_INDEX_PATH,
  BUNDLED_READ_COMMAND,
  BUNDLED_TRANSPORT_EMBEDDED_FRONTEND,
  BUNDLED_TRANSPORT_TAURI_RESOURCE,
  loadBundledResourceSource,
  resolveBundledResourceSource
} from "../src/mods3/bundled-resources.js";
import {
  BUNDLED_RESOURCE_TREE,
  FRONTEND_DIST_DIR,
  WINDOWS_FRONTEND_DIST_DIR,
  auditBundledFrontendDistribution,
  auditBundledResourceTree,
  auditWindowsFrontendDistribution
} from "../tools/lib/bundled-resources.mjs";
import { mergePatch, readEffectiveTauriConfig } from "../tools/lib/tauri-config.mjs";
import { auditAndroidBundled } from "../tools/android-bundled-harness.mjs";
import { minimalManifest } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");

// One synthetic pack as the embedded tree would serve it: build catalog with
// real size+sha256 facts plus the manifest bytes it describes.
function makeEmbeddedPack(id, version) {
  const key = `${id}@${version}`;
  const resourceRoot = `bundled-mods/${id}/${version}`;
  const manifestBytes = Buffer.from(JSON.stringify(minimalManifest({ id, name: id, version })));
  const integrity = createHash("sha256").update(`package:${key}`).digest("hex");
  const catalog = {
    schemaVersion: 1,
    key,
    integrity,
    packageBytes: manifestBytes.length,
    files: [{
      path: "manifest.json",
      bytes: manifestBytes.length,
      sha256: createHash("sha256").update(manifestBytes).digest("hex"),
      kind: "json"
    }]
  };
  const entry = {
    id,
    version,
    key,
    file: `dist/synthetic/${id}-${version}.yuactionmod`,
    resourceRoot,
    manifestPath: `${resourceRoot}/manifest.json`,
    bytes: manifestBytes.length,
    integrity,
    mediaProfile: "normal",
    defaultEnabled: true,
    dependencies: []
  };
  return { key, entry, resourceRoot, catalogBytes: Buffer.from(JSON.stringify(catalog)), manifestBytes };
}

function embeddedTree(packs) {
  const files = new Map();
  files.set(BUNDLED_INDEX_PATH, Buffer.from(JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) })));
  for (const pack of packs) {
    files.set(`${pack.resourceRoot}/mod3-package.json`, pack.catalogBytes);
    files.set(`${pack.resourceRoot}/manifest.json`, pack.manifestBytes);
  }
  return files;
}

// Fetch over an embedded tree. Missing files either 404 (static server) or
// answer the production index.html fallback with HTTP 200 (Tauri asset
// protocol SPA fallback); both must keep the transport decision correct.
function treeFetch(filesByPath, { htmlFallback = false } = {}) {
  const urls = [];
  const fetchImpl = async url => {
    const key = String(url);
    urls.push(key);
    const bytes = filesByPath.get(key);
    if (bytes) {
      const copy = Buffer.from(bytes);
      return {
        ok: true,
        status: 200,
        text: async () => copy.toString("utf8"),
        arrayBuffer: async () => copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength)
      };
    }
    if (htmlFallback) {
      return { ok: true, status: 200, text: async () => "<!DOCTYPE html><html><body>app</body></html>" };
    }
    return { ok: false, status: 404 };
  };
  return { urls, fetch: fetchImpl };
}

function throwingInvoke(calls = []) {
  return async (command, args) => {
    calls.push({ command, ...(args || {}) });
    throw new Error("backend must not be called on the embedded path: " + command);
  };
}

test("platform config merge follows JSON Merge Patch with per-platform overlays", async () => {
  assert.deepEqual(mergePatch({ a: { b: 1, c: 2 }, arr: [1] }, { a: { b: 9 }, arr: [3] }), { a: { b: 9, c: 2 }, arr: [3] });
  assert.deepEqual(mergePatch({ a: 1, b: 2 }, { b: null }), { a: 1 });
  await assert.rejects(() => readEffectiveTauriConfig({ root: ROOT, platform: "amiga" }), /unknown Tauri platform/);
  const base = await readEffectiveTauriConfig({ root: ROOT, platform: null });
  assert.equal(base.build.frontendDist, "../tauri-dist");
  const windows = await readEffectiveTauriConfig({ root: ROOT, platform: "windows" });
  assert.equal(windows.build.frontendDist, "../tauri-dist-windows");
  assert.equal(windows.bundle.targets[0], "nsis", "the overlay must merge, not replace, the base bundle section");
  const android = await readEffectiveTauriConfig({ root: ROOT, platform: "android" });
  assert.equal(android.bundle.resources["../tauri-resources/bundled-mods"], "bundled-mods");
  assert.equal(android.build.frontendDist, "../tauri-dist");
});

test("prepare target parsing selects the platform frontend", async () => {
  const { BUNDLED_BUILD_TARGETS, parseBundledBuildTarget, prepareTauriBuild } = await import("../tools/prepare-tauri-build.mjs");
  assert.deepEqual([...BUNDLED_BUILD_TARGETS], ["all", "windows", "android"]);
  assert.equal(parseBundledBuildTarget([]), "all");
  assert.equal(parseBundledBuildTarget(["--target=windows"]), "windows");
  assert.equal(parseBundledBuildTarget(["--target", "android"]), "android");
  assert.throws(() => parseBundledBuildTarget(["--target=amiga"]), /unknown --target/);
  await assert.rejects(() => prepareTauriBuild({ target: "amiga" }), /unknown target/);
});

test("T7 Windows selects embedded-frontend and reads lazily per file", async () => {
  const packs = [makeEmbeddedPack("t7-alpha", "1.0.0"), makeEmbeddedPack("t7-beta", "2.0.0")];
  const { urls, fetch } = treeFetch(embeddedTree(packs));
  const backendCalls = [];
  const source = await loadBundledResourceSource({ invoke: throwingInvoke(backendCalls), fetchImpl: fetch });
  assert.equal(source.transport, BUNDLED_TRANSPORT_EMBEDDED_FRONTEND);
  assert.equal(source.indexPath, BUNDLED_INDEX_PATH);
  assert.equal(source.index.packs.length, 2);
  assert.deepEqual(backendCalls, [], "the embedded path must not invoke the backend");
  assert.deepEqual(urls, [BUNDLED_INDEX_PATH], "loading the source reads the index only");
  const archive = await openBundledResourceArchive(source.index.packs[0], { readFile: source.readFile });
  try {
    assert.deepEqual(urls, [BUNDLED_INDEX_PATH, "bundled-mods/t7-alpha/1.0.0/mod3-package.json"]);
    assert.equal((await archive.readJson("manifest.json")).id, "t7-alpha");
    assert.deepEqual(urls, [
      BUNDLED_INDEX_PATH,
      "bundled-mods/t7-alpha/1.0.0/mod3-package.json",
      "bundled-mods/t7-alpha/1.0.0/manifest.json"
    ]);
  } finally {
    archive.dispose();
  }
});

test("T8 Android selects tauri-resource when no embedded tree is served", async () => {
  const packs = [makeEmbeddedPack("t8-alpha", "1.0.0")];
  const indexText = JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
  const appShell = await readFile(path.join(ROOT, "index.html"), "utf8");
  const htmlFallbackWithHeaders = headers => async url => {
    if (String(url) === BUNDLED_INDEX_PATH) {
      return { ok: true, status: 200, headers, text: async () => "<!DOCTYPE html><html><body>app</body></html>" };
    }
    return { ok: false, status: 404 };
  };
  for (const [label, fetchImpl] of [
    ["static 404", treeFetch(new Map()).fetch],
    ["production index.html fallback", treeFetch(new Map(), { htmlFallback: true }).fetch],
    ["repository app shell bytes", async url => (
      String(url) === BUNDLED_INDEX_PATH
        ? { ok: true, status: 200, text: async () => appShell }
        : { ok: false, status: 404 }
    )],
    ["fallback with Headers content-type", htmlFallbackWithHeaders({ get: name => (String(name).toLowerCase() === "content-type" ? "text/html; charset=utf-8" : null) })],
    ["fallback with plain-object content-type", htmlFallbackWithHeaders({ "Content-Type": "text/html" })]
  ]) {
    const backendCalls = [];
    const source = await loadBundledResourceSource({
      fetchImpl,
      invoke: async command => {
        backendCalls.push(command);
        assert.equal(command, BUNDLED_INDEX_COMMAND);
        return indexText;
      }
    });
    assert.equal(source.transport, BUNDLED_TRANSPORT_TAURI_RESOURCE, label);
    assert.equal(source.index.packs.length, 1, label);
    assert.deepEqual(backendCalls, [BUNDLED_INDEX_COMMAND], label);
  }
});

test("T9 plain Web probes the expanded bundle and falls back when it is absent", async () => {
  let fetches = 0;
  const boot = await resolveBundledResourceSource({
    fetchImpl: async () => {
      fetches += 1;
      return { ok: false, status: 404 };
    }
  });
  assert.equal(boot.status, BUNDLED_BOOT_WEB_FALLBACK);
  assert.equal(boot.requirement, "optional");
  assert.equal(boot.transport, null);
  assert.equal(boot.index, null);
  assert.equal(boot.readFile, null);
  assert.equal(fetches, 1);
});

test("ordinary Web starts with the same expanded package catalog as the embedded build", async () => {
  const { fetch } = treeFetch(embeddedTree([makeEmbeddedPack("web-bundled", "1.0.0")]));
  const boot = await resolveBundledResourceSource({ fetchImpl: fetch });
  assert.equal(boot.status, BUNDLED_BOOT_READY);
  assert.equal(boot.requirement, "optional");
  assert.equal(boot.index.packs[0].key, "web-bundled@1.0.0");
});

test("T10 Windows embedded valid catalog boots READY with zero resource errors", async () => {
  const packs = [makeEmbeddedPack("t10-alpha", "1.0.0"), makeEmbeddedPack("t10-beta", "1.0.0")];
  const { fetch } = treeFetch(embeddedTree(packs));
  const boot = await resolveBundledResourceSource({ invoke: throwingInvoke(), fetchImpl: fetch });
  assert.equal(boot.status, BUNDLED_BOOT_READY);
  assert.equal(boot.requirement, "required");
  assert.equal(boot.transport, BUNDLED_TRANSPORT_EMBEDDED_FRONTEND);
  assert.equal(boot.error, null);
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  try {
    const snapshot = await manager.initialize({
      bundled: { index: boot.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: boot.readFile }) }
    });
    assert.equal(snapshot.packages.length, 2);
    assert.ok(snapshot.packages.every(record => record.enabled && record.source === "bundled"));
    const health = manager.bundledResourceHealth();
    assert.equal(health.expected, 2);
    assert.deepEqual(health.resourceErrors, []);
    assert.equal(health.quarantined, 0);
    assert.equal(health.degraded, false);
    assert.ok(snapshot.modSetHash);
  } finally {
    manager.close();
  }
});

test("T11 Windows embedded malformed catalog fails closed with catalog-invalid and zero backend calls", async () => {
  const packs = [makeEmbeddedPack("t11-alpha", "1.0.0")];
  const files = embeddedTree(packs);
  files.set(BUNDLED_INDEX_PATH, Buffer.from("not json"));
  // Both transports broken: the boot must degrade, never silently succeed.
  const broken = await resolveBundledResourceSource({
    fetchImpl: treeFetch(files).fetch,
    invoke: async () => { throw new Error("no resources"); }
  });
  assert.equal(broken.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(broken.transport, null);
  assert.equal(broken.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID);
  assert.match(String(broken.error?.message || broken.error), /同梱カタログ/);
  // Fail-closed: a corrupt embedded catalog degrades even when the backend is
  // healthy — the backend must never carry (and mask) a broken Windows
  // distribution, including via debug_resource_path on a dev machine.
  const backendCalls = [];
  const degraded = await resolveBundledResourceSource({
    fetchImpl: treeFetch(files).fetch,
    invoke: async command => {
      backendCalls.push(command);
      return JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
    }
  });
  assert.equal(degraded.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(degraded.transport, null);
  assert.equal(degraded.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID);
  assert.match(String(degraded.error?.message || degraded.error), /同梱カタログ/);
  assert.deepEqual(backendCalls, [], "an invalid embedded catalog must not fall back to the backend");
});

test("E1 embedded valid catalog boots embedded-frontend READY with zero backend calls", async () => {
  const packs = [makeEmbeddedPack("e1-alpha", "1.0.0")];
  const { fetch } = treeFetch(embeddedTree(packs));
  const backendCalls = [];
  const boot = await resolveBundledResourceSource({
    fetchImpl: fetch,
    invoke: async command => {
      backendCalls.push(command);
      return JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
    }
  });
  assert.equal(boot.status, BUNDLED_BOOT_READY);
  assert.equal(boot.reason, null);
  assert.equal(boot.transport, BUNDLED_TRANSPORT_EMBEDDED_FRONTEND);
  assert.equal(boot.index.packs.length, 1);
  assert.deepEqual(backendCalls, []);
});

test("E3 embedded fetch failure is absent and falls back to the backend", async () => {
  const packs = [makeEmbeddedPack("e3-alpha", "1.0.0")];
  const backendCalls = [];
  const source = await loadBundledResourceSource({
    fetchImpl: async () => { throw new Error("network down"); },
    invoke: async command => {
      backendCalls.push(command);
      assert.equal(command, BUNDLED_INDEX_COMMAND);
      return JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
    }
  });
  assert.equal(source.transport, BUNDLED_TRANSPORT_TAURI_RESOURCE);
  assert.equal(source.index.packs.length, 1);
  assert.deepEqual(backendCalls, [BUNDLED_INDEX_COMMAND]);
});

test("E5b embedded unreadable catalog body fails closed without backend calls", async () => {
  const packs = [makeEmbeddedPack("e5b-alpha", "1.0.0")];
  const healthyIndex = JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
  for (const [label, fetchImpl] of [
    ["text() throws", async () => ({ ok: true, status: 200, text: async () => { throw new Error("truncated"); } })],
    ["no readable body", async () => ({ ok: true, status: 200 })],
    ["invalid UTF-8 bytes", async () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([0xff, 0xfe, 0xfd]).buffer })]
  ]) {
    const backendCalls = [];
    const boot = await resolveBundledResourceSource({
      fetchImpl,
      invoke: async command => {
        backendCalls.push(command);
        return healthyIndex;
      }
    });
    assert.equal(boot.status, BUNDLED_BOOT_DEGRADED, label);
    assert.equal(boot.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID, label);
    assert.deepEqual(backendCalls, [], label);
  }
});

test("E6 embedded structurally invalid catalog fails closed without backend calls", async () => {
  const packs = [makeEmbeddedPack("e6-alpha", "1.0.0")];
  const healthyIndex = JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
  for (const [label, body] of [
    ["packs not an array", JSON.stringify({ schemaVersion: 1, packs: "nope" })],
    ["entry missing key", JSON.stringify({ schemaVersion: 1, packs: [{ id: "x", version: "1.0.0" }] })],
    ["scalar document", JSON.stringify(42)],
    ["array document", JSON.stringify([])]
  ]) {
    const files = new Map();
    files.set(BUNDLED_INDEX_PATH, Buffer.from(body));
    const backendCalls = [];
    const boot = await resolveBundledResourceSource({
      fetchImpl: treeFetch(files).fetch,
      invoke: async command => {
        backendCalls.push(command);
        return healthyIndex;
      }
    });
    assert.equal(boot.status, BUNDLED_BOOT_DEGRADED, label);
    assert.equal(boot.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID, label);
    assert.deepEqual(backendCalls, [], label);
  }
});

test("E7 embedded empty catalog fails closed without backend calls", async () => {
  const packs = [makeEmbeddedPack("e7-alpha", "1.0.0")];
  const files = new Map();
  files.set(BUNDLED_INDEX_PATH, Buffer.from(JSON.stringify({ schemaVersion: 1, packs: [] })));
  const backendCalls = [];
  const boot = await resolveBundledResourceSource({
    fetchImpl: treeFetch(files).fetch,
    invoke: async command => {
      backendCalls.push(command);
      return JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) });
    }
  });
  assert.equal(boot.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(boot.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID);
  assert.match(String(boot.error?.message || boot.error), /at least one pack/);
  assert.deepEqual(backendCalls, []);
});

test("E8 embedded valid catalog with a later missing file stays on the embedded transport", async () => {
  const packs = [makeEmbeddedPack("e8-alpha", "1.0.0"), makeEmbeddedPack("e8-beta", "1.0.0")];
  const files = embeddedTree(packs);
  files.delete("bundled-mods/e8-beta/1.0.0/manifest.json");
  const backendCalls = [];
  const boot = await resolveBundledResourceSource({
    fetchImpl: treeFetch(files).fetch,
    invoke: async command => {
      backendCalls.push(command);
      throw new Error("the embedded transport must not switch to the backend: " + command);
    }
  });
  assert.equal(boot.status, BUNDLED_BOOT_READY);
  assert.equal(boot.transport, BUNDLED_TRANSPORT_EMBEDDED_FRONTEND);
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  try {
    const snapshot = await manager.initialize({
      bundled: { index: boot.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: boot.readFile }) }
    });
    const missing = snapshot.packages.find(record => record.key === "e8-beta@1.0.0");
    assert.equal(missing.enabled, false);
    assert.match(String(missing.quarantinedReason), /manifest\.json/);
    const health = manager.bundledResourceHealth();
    assert.equal(health.quarantined, 1);
    assert.equal(health.degraded, true);
  } finally {
    manager.close();
  }
  assert.deepEqual(backendCalls, [], "a pack resource failure must not switch transports");
});

test("T12 Windows embedded missing file quarantines that pack with a resource failure", async () => {
  const packs = [makeEmbeddedPack("t12-alpha", "1.0.0"), makeEmbeddedPack("t12-beta", "1.0.0")];
  const files = embeddedTree(packs);
  files.delete("bundled-mods/t12-beta/1.0.0/manifest.json");
  const boot = await resolveBundledResourceSource({ invoke: throwingInvoke(), fetchImpl: treeFetch(files).fetch });
  assert.equal(boot.status, BUNDLED_BOOT_READY, "the catalog itself is valid; the failure is per-pack");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  try {
    const snapshot = await manager.initialize({
      bundled: { index: boot.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: boot.readFile }) }
    });
    const healthy = snapshot.packages.find(record => record.key === "t12-alpha@1.0.0");
    const missing = snapshot.packages.find(record => record.key === "t12-beta@1.0.0");
    assert.equal(healthy.enabled, true);
    assert.equal(missing.enabled, false);
    assert.match(String(missing.quarantinedReason), /manifest\.json/);
    const health = manager.bundledResourceHealth();
    assert.equal(health.expected, 2);
    assert.equal(health.quarantined, 1);
    assert.equal(health.resourceErrors.length, 1);
    assert.equal(health.resourceErrors[0].key, "t12-beta@1.0.0");
    assert.equal(health.degraded, true);
  } finally {
    manager.close();
  }
});

test("T13 Windows embedded hash mismatch quarantines instead of loading drifted bytes", async () => {
  const packs = [makeEmbeddedPack("t13-alpha", "1.0.0")];
  const files = embeddedTree(packs);
  const tampered = Buffer.from(files.get("bundled-mods/t13-alpha/1.0.0/manifest.json"));
  tampered[tampered.length - 1] ^= 0xff;
  files.set("bundled-mods/t13-alpha/1.0.0/manifest.json", tampered);
  const boot = await resolveBundledResourceSource({ invoke: throwingInvoke(), fetchImpl: treeFetch(files).fetch });
  assert.equal(boot.status, BUNDLED_BOOT_READY);
  const archive = await openBundledResourceArchive(boot.index.packs[0], { readFile: boot.readFile });
  try {
    await assert.rejects(() => archive.read("manifest.json"), /sha256|サイズ/);
  } finally {
    archive.dispose();
  }
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  try {
    const snapshot = await manager.initialize({
      bundled: { index: boot.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: boot.readFile }) }
    });
    assert.equal(snapshot.packages[0].enabled, false);
    assert.match(String(snapshot.packages[0].quarantinedReason), /sha256|サイズ/);
    assert.equal(manager.bundledResourceHealth().quarantined, 1);
  } finally {
    manager.close();
  }
});

async function stagedExists(relative) {
  try {
    await stat(path.join(ROOT, ...relative.split("/")));
    return true;
  } catch {
    return false;
  }
}

async function walkRelativeFiles(directory, prefix = "") {
  const out = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...await walkRelativeFiles(path.join(directory, entry.name), relative));
    else out.push(relative);
  }
  return out;
}

test("T14 the normal frontend carries no bundled payload", async t => {
  if (!(await stagedExists(FRONTEND_DIST_DIR))) {
    t.skip("tauri-dist is not staged; run node tools/prepare-tauri-build.mjs");
    return;
  }
  const canonicalIndexText = await readFile(INDEX_PATH, "utf8");
  const audit = await auditBundledFrontendDistribution({ root: ROOT, canonicalIndexText });
  assert.deepEqual(audit.errors, []);
  assert.equal(audit.ok, true);
  assert.equal(audit.counts.payloadFiles, 0);
  assert.equal(audit.counts.payloadBytes, 0);
  assert.equal(audit.counts.bootstrapIndex, true);
});

test("T15 the Windows frontend owns exactly one verified payload tree", async t => {
  if (!(await stagedExists(`${WINDOWS_FRONTEND_DIST_DIR}/bundled-mods/index.json`))) {
    t.skip("tauri-dist-windows is not staged; run node tools/prepare-tauri-build.mjs --target=windows");
    return;
  }
  const canonicalIndexText = await readFile(INDEX_PATH, "utf8");
  const canonical = JSON.parse(canonicalIndexText);
  const audit = await auditWindowsFrontendDistribution({ root: ROOT, index: canonical, canonicalIndexText, verifyHashes: true });
  assert.deepEqual(audit.errors, []);
  assert.equal(audit.ok, true);
  assert.equal(audit.counts.packs, canonical.packs.length);
  assert.equal(audit.counts.indexedFiles, audit.counts.resourceFiles, "payload files must be exactly the indexed set");
  // filesVerified counts the archive-content reads (size+sha256 each). The
  // build catalogs are parsed and structurally verified when each pack opens
  // rather than counted here.
  assert.equal(audit.counts.filesVerified, audit.counts.indexedFiles - audit.counts.packs, "every payload file is re-read and hash-verified");
  assert.equal(audit.counts.payloadFiles, audit.counts.resourceFiles + 1, "bundled-mods/ holds the payload plus the runtime catalog only");
  assert.equal(audit.counts.bootstrapIndex, true);
  // The embedded index is the canonical index, byte for byte.
  const embeddedIndex = await readFile(path.join(ROOT, WINDOWS_FRONTEND_DIST_DIR, "bundled-mods", "index.json"), "utf8");
  assert.equal(embeddedIndex, canonicalIndexText);
});

test("T16 the Android resource payload is exactly one tree", async t => {
  if (!(await stagedExists(`${BUNDLED_RESOURCE_TREE}/index.json`))) {
    t.skip("tauri-resources/bundled-mods is not staged; run node tools/prepare-tauri-build.mjs");
    return;
  }
  const harness = await auditAndroidBundled({ root: ROOT });
  assert.deepEqual(harness.errors, []);
  assert.equal(harness.checks.resourceTarget, "bundled-mods");
  assert.equal(harness.checks.indexResourceFiles, harness.checks.resourceFiles);
  const canonicalIndexText = await readFile(INDEX_PATH, "utf8");
  const canonical = JSON.parse(canonicalIndexText);
  const tree = await auditBundledResourceTree({ root: ROOT, index: canonical, canonicalIndexText, verifyHashes: false });
  assert.deepEqual(tree.errors, []);
  assert.equal(tree.counts.packs, canonical.packs.length);
});

test("T17 no distribution tree ships a .yuactionmod payload", async t => {
  const present = [];
  for (const tree of [FRONTEND_DIST_DIR, WINDOWS_FRONTEND_DIST_DIR, BUNDLED_RESOURCE_TREE]) {
    if (await stagedExists(tree)) present.push(tree);
  }
  if (!present.length) {
    t.skip("no distribution tree is staged; run node tools/prepare-tauri-build.mjs");
    return;
  }
  for (const tree of present) {
    const archives = (await walkRelativeFiles(path.join(ROOT, ...tree.split("/"))))
      .filter(file => file.toLowerCase().endsWith(".yuactionmod"));
    assert.deepEqual(archives, [], tree + " must not ship archive payloads");
  }
});

test("T17 the Windows audit rejects a planted archive payload", async t => {
  const scratch = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-windows-audit-"));
  try {
    const pack = makeEmbeddedPack("t17-alpha", "1.0.0");
    const index = { schemaVersion: 1, packs: [pack.entry] };
    const indexText = JSON.stringify(index);
    const windows = path.join(scratch, WINDOWS_FRONTEND_DIST_DIR);
    const payload = path.join(windows, "bundled-mods", "t17-alpha", "1.0.0");
    await mkdir(path.join(windows, "assets"), { recursive: true });
    await mkdir(payload, { recursive: true });
    await writeFile(path.join(windows, "assets", "bundled-mods-index.json"), indexText);
    await writeFile(path.join(windows, "bundled-mods", "index.json"), indexText);
    await writeFile(path.join(payload, "mod3-package.json"), pack.catalogBytes);
    await writeFile(path.join(payload, "manifest.json"), pack.manifestBytes);
    const clean = await auditWindowsFrontendDistribution({ root: scratch, index, canonicalIndexText: indexText, verifyHashes: true });
    assert.deepEqual(clean.errors, []);
    assert.equal(clean.ok, true);
    await writeFile(path.join(payload, "stray-9.9.9.yuactionmod"), "stray");
    const dirty = await auditWindowsFrontendDistribution({ root: scratch, index, canonicalIndexText: indexText, verifyHashes: true });
    assert.equal(dirty.ok, false);
    assert.match(dirty.errors.join("\n"), /\.yuactionmod/);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
