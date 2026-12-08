// Gate R-B focused harness (Manual Batch root fix: Tauri distribution / build
// pipeline). Covers the requirement sections this Gate owns:
//
//  R-B.1/R-B.3  expanded distribution layout + generated resource metadata
//  R-B.4/R-B.10 one physical copy: bundle.resources owns the packs, frontendDist
//               keeps only the bootstrap catalog, index and resource set are 1:1
//  R-B.5        runtime access through the Tauri backend (Windows + Android
//               share one transport; the reader is the only place that knows)
//  R-B.6        bundled read API rejects traversal / absolute / drive /
//               backslash / URL-escape / non-ASCII paths
//  R-B.7/R-B.8  one pipeline, no Tauri CLI recursion
//  R-B.9        dev reuse keeps only an exactly matching tree
//  R-B.11       Android case-sensitive resource paths stay unique per pack root
//
// Scenario matrix (Given/When/Expected -> test):
//  1. catalog pack / resourceRoot generated / canonical layout, manifestPath
//     inside the root -> layout tests
//  2. unsafe resource path / read / rejected before any backend call ->
//     path security tests
//  3. Tauri backend available / load catalog + read one file / one request per
//     file through the resource path, never a whole-archive path -> transport
//     test
//  4. plain page / load catalog / bootstrap copy + relative-path reads ->
//     web transport test
//  5. built distribution / audit / 1:1 resource set, hashes verified, no
//     frontendDist payload -> duplication test
//  6. built distribution / mutate tree / extra/missing/size/hash drift FAIL ->
//     drift tests
//  7. dev pipeline / second run / reuse only while the tree matches ->
//     reuse tests
//  8. two packs sharing a file name / resource paths / distinct, no flattening
//     -> Android path test
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import {
  BUNDLED_BOOTSTRAP_INDEX_PATH,
  BUNDLED_INDEX_COMMAND,
  BUNDLED_INDEX_PATH,
  BUNDLED_READ_COMMAND,
  BUNDLED_RESOURCE_DIR,
  bundledManifestPath,
  bundledResourceRoot,
  createTauriBundledResourceReader,
  loadBundledResourceSource,
  normalizeBundledResourcePath
} from "../src/mods3/bundled-resources.js";
import { sha256Hex } from "../src/mods3/hash.js";
import {
  BUNDLED_RESOURCE_TREE,
  auditBundledFrontendDistribution,
  auditBundledResourceTree,
  materializeBundledResourceTree
} from "../tools/lib/bundled-resources.mjs";
import { auditBundledResources } from "../tools/build-bundled-resources.mjs";
import { readEffectiveTauriConfig } from "../tools/lib/tauri-config.mjs";
import { bundledPackFixture, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

function cavesManifest(id, version) {
  return minimalManifest({
    id,
    name: id,
    version,
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  });
}

// Every resource path of a fixture, exactly as the runtime requests it.
function resourceMapFor(fixture) {
  const resources = new Map();
  for (const [relative, content] of fixture.files) resources.set(fixture.resourceRoot + "/" + relative, content);
  resources.set(fixture.resourceRoot + "/mod3-package.json", new TextEncoder().encode(JSON.stringify(fixture.catalog)));
  return resources;
}

// Stand-in for the Rust commands: answers the bundle-resident catalog and one
// file per request, and records every call.
function fakeTauriBackend({ index, resources }) {
  const calls = [];
  const invoke = async (command, args) => {
    const payload = args || {};
    calls.push({ command, path: payload.path });
    if (command === BUNDLED_INDEX_COMMAND) return JSON.stringify(index);
    if (command === BUNDLED_READ_COMMAND) {
      const bytes = resources.get(String(payload.path));
      if (!bytes) throw new Error("catalog has no such resource: " + payload.path);
      // Tauri delivers a raw IPC response as an ArrayBuffer.
      return bytes.slice().buffer;
    }
    throw new Error("unexpected command: " + command);
  };
  return { calls, invoke };
}

// A hermetic repository layout: dist artifacts + canonical catalog, so the real
// materialization and audit code can run without the 346 MiB catalog.
async function scratchDistribution(packs) {
  const root = await mkdtemp(path.join(tmpdir(), "yu-rb-"));
  const indexPacks = [];
  for (const pack of packs) {
    const fileName = pack.id + ".yuactionmod";
    const bytes = new Uint8Array(await storedZip(pack.entries, fileName).arrayBuffer());
    const relativeFile = "dist/" + pack.id + "/" + fileName;
    await mkdir(path.join(root, "dist", pack.id), { recursive: true });
    await writeFile(path.join(root, ...relativeFile.split("/")), bytes);
    const sha256 = await sha256Hex(bytes);
    const resourceRoot = bundledResourceRoot({ id: pack.id, version: pack.version });
    indexPacks.push({
      id: pack.id,
      version: pack.version,
      key: pack.id + "@" + pack.version,
      file: relativeFile,
      bytes: bytes.length,
      sha256,
      integrity: sha256,
      mediaProfile: "normal",
      resourceRoot,
      manifestPath: bundledManifestPath(resourceRoot),
      defaultEnabled: true,
      source: "bundled",
      sourcePath: relativeFile,
      dependencies: [],
      warnings: []
    });
  }
  const index = { schemaVersion: 1, generatedAt: "2026-09-21T00:00:00.000Z", sourceCommit: "test", policy: {}, packs: indexPacks };
  const text = JSON.stringify(index, null, 2) + "\n";
  await mkdir(path.join(root, "assets"), { recursive: true });
  await writeFile(path.join(root, "assets", "bundled-mods-index.json"), text);
  return { root, index, text, treeDir: path.join(root, ...BUNDLED_RESOURCE_TREE.split("/")) };
}

async function scratchTrees(t) {
  const scratch = await scratchDistribution([
    { id: "rb-caves", version: "1.0.0", entries: [["manifest.json", cavesManifest("rb-caves", "1.0.0")]] },
    { id: "rb-city", version: "2.0.0", entries: [["manifest.json", cavesManifest("rb-city", "2.0.0")]] }
  ]);
  t.after(() => rm(scratch.root, { recursive: true, force: true }));
  return scratch;
}

test("R-B.1/R-B.3 the catalog carries the canonical resource root and manifest path", async () => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const entries = normalizeBundledIndex(index);
  assert.ok(entries.length > 0);
  for (const entry of entries) {
    const root = bundledResourceRoot({ id: entry.id, version: entry.version });
    assert.equal(entry.resourceRoot, root);
    assert.ok(root.startsWith(BUNDLED_RESOURCE_DIR + "/"));
    assert.equal(entry.manifestPath, root + "/manifest.json");
    assert.equal(normalizeBundledResourcePath(root), root);
  }
});

test("R-B.6 resource paths reject traversal, absolute, drive, URL and non-ASCII escapes", () => {
  for (const value of [
    "",
    ".",
    "..",
    "../outside.json",
    BUNDLED_RESOURCE_DIR + "/../../outside.json",
    "/etc/passwd",
    "C:/windows/system32/config",
    "c:\\windows\\system32",
    BUNDLED_RESOURCE_DIR + "/pack/1.0.0/%2e%2e/secret.json",
    BUNDLED_RESOURCE_DIR + "/pack/1.0.0/manifest.json?x=1",
    BUNDLED_RESOURCE_DIR + "/pack/1.0.0/manifest.json#frag",
    BUNDLED_RESOURCE_DIR + "/pack/1.0.0/manifest .json",
    BUNDLED_RESOURCE_DIR + "/pack/1.0.0/マニフェスト.json"
  ]) {
    assert.throws(() => normalizeBundledResourcePath(value), /同梱リソース|危険なパス/u, "must be rejected: " + value);
  }
  assert.throws(
    () => normalizeBundledResourcePath(BUNDLED_RESOURCE_DIR + "\\pack\\1.0.0\\manifest.json"),
    /同梱リソース/u
  );
  assert.equal(
    normalizeBundledResourcePath(BUNDLED_RESOURCE_DIR + "/fantasy-arcane/1.1.0/assets/tiles/atlas.meta.json"),
    BUNDLED_RESOURCE_DIR + "/fantasy-arcane/1.1.0/assets/tiles/atlas.meta.json"
  );
  assert.throws(() => bundledResourceRoot({ id: "../escape", version: "1.0.0" }), /パス要素/u);
  assert.throws(() => bundledResourceRoot({ id: "pack", version: "../2.0.0" }), /パス要素/u);
});

test("R-B.6 the Tauri reader validates before it calls the backend", async () => {
  const calls = [];
  const reader = createTauriBundledResourceReader({
    invoke: async (command, args) => {
      calls.push({ command, args });
      return new ArrayBuffer(4);
    }
  });
  await assert.rejects(() => reader("../escape.json"), /同梱リソース|危険なパス/u);
  await assert.rejects(() => reader(BUNDLED_RESOURCE_DIR + "/pack/1.0.0/%2e%2e.json"), /同梱リソース/u);
  assert.deepEqual(calls, [], "an unsafe path must never reach the backend");
  assert.throws(() => createTauriBundledResourceReader({}), /invoke/u);
});

test("R-B.5 Tauri transport reads the bundle catalog and one file per request", async () => {
  const fixture = await bundledPackFixture({ name: "rb-transport-1.0.0", entries: [["manifest.json", cavesManifest("rb-transport", "1.0.0")]] });
  const index = { schemaVersion: 1, packs: [fixture.indexEntry] };
  const backend = fakeTauriBackend({ index, resources: resourceMapFor(fixture) });
  const source = await loadBundledResourceSource({ invoke: backend.invoke });
  assert.equal(source.transport, "tauri-resource");
  assert.equal(source.indexPath, BUNDLED_INDEX_PATH);
  assert.deepEqual(backend.calls.map(call => call.command), [BUNDLED_INDEX_COMMAND]);

  const [entry] = normalizeBundledIndex(source.index);
  const archive = await openBundledResourceArchive(entry, { readFile: source.readFile });
  await archive.read("manifest.json");
  assert.deepEqual(
    backend.calls.map(call => call.command),
    [BUNDLED_INDEX_COMMAND, BUNDLED_READ_COMMAND, BUNDLED_READ_COMMAND]
  );
  assert.deepEqual(
    backend.calls.slice(1).map(call => call.path),
    [fixture.resourceRoot + "/mod3-package.json", fixture.resourceRoot + "/manifest.json"]
  );
  assert.equal(backend.calls.some(call => String(call.path).endsWith(".yuactionmod")), false, "no whole-archive path may ever be requested");
  archive.dispose();
});

test("R-B.5 a Tauri boot reads the shipped resources file by file without media at startup", async () => {
  const fixture = await bundledPackFixture({ name: "rb-boot-1.0.0", entries: [["manifest.json", cavesManifest("rb-boot", "1.0.0")]] });
  const backend = fakeTauriBackend({ index: { schemaVersion: 1, packs: [fixture.indexEntry] }, resources: resourceMapFor(fixture) });
  const source = await loadBundledResourceSource({ invoke: backend.invoke });
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    allowLarge: true,
    bundled: { index: source.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: source.readFile }) }
  });
  assert.equal(snapshot.packages.length, 1);
  assert.equal(snapshot.packages[0].enabled, true);
  assert.equal(snapshot.packages[0].quarantinedReason, null);
  assert.deepEqual(
    backend.calls.slice(1).map(call => call.path).sort(),
    [fixture.resourceRoot + "/manifest.json", fixture.resourceRoot + "/mod3-package.json"].sort()
  );
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("R-B.5 a missing or drifting backend file is reported, not silently accepted", async () => {
  const fixture = await bundledPackFixture({ name: "rb-drift-1.0.0", entries: [["manifest.json", cavesManifest("rb-drift", "1.0.0")]] });
  const resources = resourceMapFor(fixture);
  const backend = fakeTauriBackend({ index: { schemaVersion: 1, packs: [fixture.indexEntry] }, resources });
  const source = await loadBundledResourceSource({ invoke: backend.invoke });
  const [entry] = normalizeBundledIndex(source.index);
  const archive = await openBundledResourceArchive(entry, { readFile: source.readFile });
  resources.delete(fixture.resourceRoot + "/manifest.json");
  await assert.rejects(() => archive.read("manifest.json"), /同梱リソースを読み取れません/u);
  archive.dispose();

  // A Tauri build with no bundle catalog fails explicitly instead of booting
  // with an empty bundled set.
  await assert.rejects(
    () => loadBundledResourceSource({ invoke: async () => { throw new Error("no resources"); } }),
    /同梱カタログを読み取れません/u
  );
  await assert.rejects(
    () => loadBundledResourceSource({ invoke: async () => "not json" }),
    /同梱カタログを解析できません/u
  );
});

test("R-B.5 a plain page keeps the frontend bootstrap catalog and relative-path reads", async () => {
  const fixture = await bundledPackFixture({ name: "rb-web-1.0.0", entries: [["manifest.json", cavesManifest("rb-web", "1.0.0")]] });
  const resources = resourceMapFor(fixture);
  const requested = [];
  const fetchImpl = async url => {
    requested.push(String(url));
    if (String(url) === BUNDLED_BOOTSTRAP_INDEX_PATH) {
      const text = JSON.stringify({ schemaVersion: 1, packs: [fixture.indexEntry] });
      return { ok: true, status: 200, text: async () => text, arrayBuffer: async () => new TextEncoder().encode(text).buffer };
    }
    const bytes = resources.get(String(url));
    if (!bytes) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    return { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer };
  };
  const source = await loadBundledResourceSource({ fetchImpl });
  assert.equal(source.transport, "frontend-fetch");
  const [entry] = normalizeBundledIndex(source.index);
  const archive = await openBundledResourceArchive(entry, { readFile: source.readFile });
  assert.equal((await archive.readJson("manifest.json")).id, "rb-web");
  assert.deepEqual(requested, [
    BUNDLED_BOOTSTRAP_INDEX_PATH,
    fixture.resourceRoot + "/mod3-package.json",
    fixture.resourceRoot + "/manifest.json"
  ]);
  archive.dispose();
});

test("R-B.1/R-B.10 materialization is 1:1 with the catalog and drift fails the audit", async t => {
  const scratch = await scratchTrees(t);
  const report = await materializeBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.equal(report.packs, 2);
  const clean = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.deepEqual(clean.errors, []);
  assert.equal(clean.counts.indexedFiles, clean.counts.resourceFiles);

  const packRoot = path.join(scratch.treeDir, "rb-caves", "1.0.0");
  const manifestPath = path.join(packRoot, "manifest.json");
  const manifestBytes = await readFile(manifestPath);

  // Extra file.
  await writeFile(path.join(packRoot, "extra.json"), "{}");
  const extra = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.ok(extra.errors.some(finding => finding.includes("unexpected resource file")), JSON.stringify(extra.errors));
  await rm(path.join(packRoot, "extra.json"));

  // Missing file.
  await rm(manifestPath);
  const missing = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.ok(missing.errors.some(finding => finding.includes("missing")), JSON.stringify(missing.errors));
  await writeFile(manifestPath, manifestBytes);

  // Same-size payload drift (hash only).
  const drifted = Buffer.from(manifestBytes);
  drifted[drifted.length - 2] = drifted[drifted.length - 2] === 0x20 ? 0x21 : 0x20;
  await writeFile(manifestPath, drifted);
  const hashDrift = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.ok(hashDrift.errors.some(finding => finding.includes("sha256")), JSON.stringify(hashDrift.errors));
  await writeFile(manifestPath, manifestBytes);

  // Size drift.
  await writeFile(manifestPath, Buffer.concat([manifestBytes, Buffer.from(" ")]));
  const sizeDrift = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.ok(sizeDrift.errors.some(finding => finding.includes("サイズ")), JSON.stringify(sizeDrift.errors));
  await writeFile(manifestPath, manifestBytes);

  // Stale runtime catalog.
  const stale = JSON.parse(scratch.text);
  stale.packs = stale.packs.slice(0, 1);
  await writeFile(path.join(scratch.treeDir, "index.json"), JSON.stringify(stale));
  const staleIndex = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.ok(staleIndex.errors.some(finding => finding.includes("byte copy")), JSON.stringify(staleIndex.errors));
  await writeFile(path.join(scratch.treeDir, "index.json"), scratch.text);

  const recovered = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.deepEqual(recovered.errors, []);
});

test("R-B.9 reuse keeps only an exactly matching tree", async t => {
  const scratch = await scratchTrees(t);
  const { expandBundledResources } = await import("../tools/build-bundled-resources.mjs");
  const first = await expandBundledResources({ root: scratch.root });
  assert.equal(first.reused, false);
  const second = await expandBundledResources({ root: scratch.root, reuse: true });
  assert.equal(second.reused, true);

  // Drift (here: a modified resource file) forces a rebuild instead of reuse.
  await writeFile(path.join(scratch.treeDir, "rb-city", "2.0.0", "mod3-package.json"), "{}");
  const third = await expandBundledResources({ root: scratch.root, reuse: true });
  assert.equal(third.reused, false);
  const audit = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.deepEqual(audit.errors, []);
});

test("R-B.11 identical file names in different packs stay distinct resource paths", async t => {
  const scratch = await scratchTrees(t);
  await materializeBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  const audit = await auditBundledResourceTree({ root: scratch.root, index: scratch.index, canonicalIndexText: scratch.text, treeDir: scratch.treeDir });
  assert.deepEqual(audit.errors, []);
  const first = path.join(scratch.treeDir, "rb-caves", "1.0.0", "manifest.json");
  const second = path.join(scratch.treeDir, "rb-city", "2.0.0", "manifest.json");
  assert.equal(await pathExists(first), true);
  assert.equal(await pathExists(second), true);
  assert.notEqual(first, second);
  const index = JSON.parse(await readFile(path.join(scratch.root, "assets", "bundled-mods-index.json"), "utf8"));
  const roots = index.packs.map(pack => pack.resourceRoot);
  assert.equal(new Set(roots).size, roots.length);
  assert.equal(new Set(roots.map(root => root.toLowerCase())).size, roots.length);
});

test("R-B.4/R-B.10 the built distribution owns exactly one physical copy", async t => {
  if (!await pathExists(path.join(ROOT, ...BUNDLED_RESOURCE_TREE.split("/")))) {
    t.skip("tauri-resources/bundled-mods is not built; run node tools/build-bundled-resources.mjs expand first");
    return;
  }
  const report = await auditBundledResources({ root: ROOT, verifyHashes: true });
  assert.deepEqual(report.errors, []);
  assert.equal(report.ok, true);
  // The expanded tree is 1:1 with the canonical catalog, including the 14
  // restore-only predecessors and the 28 managed MME packages (DSR-01/02).
  const canonical = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  assert.equal(report.resourceTree.packs, canonical.packs.length);
  assert.equal(report.resourceTree.indexedFiles, report.resourceTree.resourceFiles);
  assert.ok(report.resourceTree.verifiedBytes > 300 * 1024 * 1024, "the expanded catalog is the ~346MiB payload: " + report.resourceTree.verifiedBytes);
  assert.equal(report.frontendDist.payloadFiles, 0, "frontendDist must carry no pack payload");
  assert.equal(report.frontendDist.payloadBytes, 0);
  assert.equal(report.frontendDist.bootstrapIndex, true);
  // Issue #7: frontendDist now carries the single expanded MME distribution
  // catalog (322 MB) as a runtime input. The historical ratio ("frontend is
  // under a third of the pack payload") was a proxy for "no second payload
  // copy"; it no longer holds now that one legitimate 322 MB input lives in the
  // frontend. Exclude exactly that input and keep the original guarantee for
  // every other frontend file (the pack payload assertions above stay exact).
  const distributionCatalog = path.join(ROOT, "src", "mme-distribution.generated.json");
  let distributionCatalogBytes = 0;
  try { distributionCatalogBytes = (await readFile(distributionCatalog)).length; } catch { distributionCatalogBytes = 0; }
  assert.ok(distributionCatalogBytes > 0, "the MME distribution catalog must be staged (npm run mme:catalog:stage)");
  const frontendBytesBeyondCatalog = report.frontendDist.frontendBytes - distributionCatalogBytes;
  assert.ok(frontendBytesBeyondCatalog < report.resourceTree.verifiedBytes / 3,
    `frontendDist beyond the MME distribution catalog must not hold a second copy of the payload: ${frontendBytesBeyondCatalog}`);
  const frontendAudit = await auditBundledFrontendDistribution({ root: ROOT, canonicalIndexText: await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8") });
  assert.deepEqual(frontendAudit.errors, []);
});

test("R-B.4/R-B.7/R-B.8 the pipeline is the only path to a release build", async () => {
  // Gate BR-X Phase C: the base file carries no bundled resources. Android
  // owns the resource tree through its platform overlay; Windows embeds its
  // own frontend tree and owns no external resources.
  const base = JSON.parse(await readFile(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8"));
  assert.equal(base.bundle?.resources, undefined, "bundled resources live in the Android platform overlay, not the base file");
  assert.equal(base.build.frontendDist, "../tauri-dist");
  assert.equal(base.build.beforeBuildCommand, "node tools/prepare-tauri-build.mjs");
  assert.equal(base.build.beforeDevCommand, "node tools/prepare-tauri-build.mjs --dev");
  const android = await readEffectiveTauriConfig({ root: ROOT, platform: "android" });
  const resources = android.bundle?.resources;
  assert.ok(resources && !Array.isArray(resources) && typeof resources === "object", "resources must use the map form");
  assert.deepEqual(Object.entries(resources), [["../tauri-resources/bundled-mods", BUNDLED_RESOURCE_DIR]]);
  assert.equal(android.build.frontendDist, "../tauri-dist");
  assert.equal(android.build.beforeBuildCommand, "node tools/prepare-tauri-build.mjs --target=android");
  assert.equal(android.build.beforeDevCommand, "node tools/prepare-tauri-build.mjs --dev --target=android");
  const windows = await readEffectiveTauriConfig({ root: ROOT, platform: "windows" });
  assert.equal(windows.bundle?.resources, undefined, "Windows embeds its frontend tree and owns no external resources");
  assert.equal(windows.build.frontendDist, "../tauri-dist-windows");
  assert.equal(windows.build.beforeBuildCommand, "node tools/prepare-tauri-build.mjs --target=windows");
  assert.equal(windows.build.beforeDevCommand, "node tools/prepare-tauri-build.mjs --dev --target=windows");

  const pipeline = await readFile(path.join(ROOT, "tools", "prepare-tauri-build.mjs"), "utf8");
  assert.match(pipeline, /--dev/);
  assert.equal(pipeline.includes("child_process"), false, "the pipeline must not spawn processes");
  assert.equal(pipeline.includes("tauri-apps/cli"), false, "the pipeline must not invoke the Tauri CLI itself");
  assert.match(pipeline, /auditBundledDistribution/);
  assert.match(pipeline, /auditBundledResources/);
  assert.ok(
    pipeline.indexOf('log("frontend: stage tauri-dist")') < pipeline.indexOf('log("bundled resources: audit")'),
    "release preparation must refresh tauri-dist before auditing its bootstrap index"
  );

  // Rust side wiring: the commands the frontend calls must be registered, and
  // the staged dev tree must be the same tree the build writes.
  const libRs = await readFile(path.join(ROOT, "src-tauri", "src", "lib.rs"), "utf8");
  assert.match(libRs, /bundled_mods::bundled_mod_index/);
  assert.match(libRs, /bundled_mods::read_bundled_mod_file/);
  assert.match(libRs, /bundled_mods::bundled_build_info/);
  assert.match(libRs, /bundled_mods::probe_bundled_asset/);
  const rustModule = await readFile(path.join(ROOT, "src-tauri", "src", "bundled_mods.rs"), "utf8");
  assert.match(rustModule, /pub fn bundled_mod_index/);
  assert.match(rustModule, /pub fn read_bundled_mod_file/);
  assert.match(rustModule, /pub fn bundled_build_info/);
  assert.match(rustModule, /pub fn probe_bundled_asset/);
  assert.match(rustModule, /const BUNDLED_RESOURCE_DIR: &str = "bundled-mods"/);
  assert.match(rustModule, /"tauri-resources"/);
  assert.ok(BUNDLED_RESOURCE_TREE.startsWith("tauri-resources/"), BUNDLED_RESOURCE_TREE);

  const packageJson = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(packageJson.scripts["tauri:prepare"], "node tools/prepare-tauri-build.mjs");
});
