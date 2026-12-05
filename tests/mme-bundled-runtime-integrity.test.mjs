// P1-01 server distribution contract: the expanded resource cache and the
// directly servable dist archives are independent integrity contracts.
//
// Every state the review requires is covered here with real modules (the real
// restore helper, the real server):
//
//  (1) cache present + dist present        -> both served, no rebuild, no Git
//  (2) cache present + dist missing        -> only that archive is restored
//                                            (HTTP verified on a real server)
//  (3) cache missing + dist present        -> cache built, dist untouched
//  (4) cache missing + dist missing        -> managed restore + official build
//  (5) tampered archive                    -> never served (repaired or 404)
//  (6) tampered expanded cache             -> fails closed, never served
//  (7) generation mismatch                 -> fails closed, no old-generation
//                                            fallback
//  (8) authenticated original missing      -> fails closed, no regeneration
//
// P2-01 adds the second half of the archive contract: startup verifies the
// catalog size AND SHA-256 of every record, including the 54 archives the
// managed distribution does not own (40 active + 14 restore-only):
//
//  (9) same-size corrupted non-managed     -> repaired through the official
//                                            builder exactly once
// (10) non-managed size mismatch / missing -> repaired the same way
// (11) restore-only record                 -> content-verified too
// (12) unrepairable non-managed            -> explicit fail-closed startup
// (13) HTTP after repair                   -> only catalog-verified bytes 200
// (14) managed restore + builder repair    -> independent repairs coexist
// (15) everything valid                    -> no rewrite, no builder call
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { startServer } from "../server.mjs";
import { prepareBrowserBundledRuntime } from "../tools/browser-bundled-runtime.mjs";
import { authenticateManagedPackageSet } from "../tools/mme-g16/restore-bundled-packages.mjs";
import {
  cacheTreeFor,
  corruptSameSize,
  managedRuntimeFixture,
  readExpandedCatalog,
  sha256,
  writeFixtureRuntimeTree
} from "./mme-bundled-runtime-fixtures.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

const noBuild = () => { throw new Error("the official builder must not run in this state"); };

// Official-builder stand-in: writes exactly the catalog bytes of the given
// fixture packs and counts how often it ran. A test can therefore prove both
// "the builder ran once" and "the bytes on disk are the catalog bytes".
function repairByWriting(...packs) {
  const state = { builds: 0 };
  state.callback = async () => {
    state.builds += 1;
    for (const pack of packs) {
      await mkdir(path.dirname(pack.target), { recursive: true });
      await writeFile(pack.target, pack.bytes);
    }
  };
  return state;
}

async function snapshotArchives(packs) {
  const snapshot = new Map();
  for (const pack of packs) {
    snapshot.set(pack.fileName, {
      hash: sha256(await readFile(pack.target)),
      mtimeMs: (await stat(pack.target)).mtimeMs
    });
  }
  return snapshot;
}

async function closeServer(server) {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

async function fetchBytes(origin, relative) {
  const response = await fetch(origin + "/" + relative);
  return { status: response.status, bytes: Buffer.from(await response.arrayBuffer()) };
}

function manifestResource(pack) {
  return "bundled-mods/" + pack.id + "/" + pack.version + "/manifest.json";
}

async function startFixtureServer(fixture, readBundle) {
  await writeFixtureRuntimeTree(fixture.root, { indexBytes: fixture.indexBytes });
  const server = await startServer({ root: fixture.root, port: 0, bundledRuntime: readBundle });
  return { server, origin: "http://127.0.0.1:" + server.address().port };
}

async function fileHash(target) {
  return sha256(await readFile(target));
}

test("P1-01 (1) valid cache + valid dist: both identities are served without a rebuild or Git", async t => {
  const fixture = await managedRuntimeFixture(t);
  const first = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const cacheTree = await cacheTreeFor(fixture.root, fixture.indexBytes);
  await writeFile(path.join(cacheTree, "cache-sentinel.txt"), "keep");
  const before = new Map();
  for (const pack of fixture.packs) before.set(pack.fileName, { hash: await fileHash(pack.target), mtimeMs: (await stat(pack.target)).mtimeMs });

  // Nothing is missing: the normal state must not require the authenticated
  // restore path at all (this fixture root has no Git repository).
  const second = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const manifest = await second(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
  assert.ok(manifest.equals(await first(manifestResource(fixture.managed))), "the cached resource must be byte-identical");
  for (const pack of fixture.packs) {
    assert.equal(await fileHash(pack.target), pack.entry.sha256, "a valid direct archive must not be rewritten: " + pack.distRelative);
    assert.equal((await stat(pack.target)).mtimeMs, before.get(pack.fileName).mtimeMs);
    // The catalog hash is the expected sha256 for the directly servable archive.
    assert.equal(pack.entry.integrity, pack.entry.sha256);
  }
  assert.equal(await readFile(path.join(cacheTree, "cache-sentinel.txt"), "utf8"), "keep", "a valid cache must not be regenerated");
});

test("P1-01 (2) cache present + managed dist missing: only that archive is restored from authenticated originals", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const cacheTree = await cacheTreeFor(fixture.root, fixture.indexBytes);
  await writeFile(path.join(cacheTree, "cache-sentinel.txt"), "keep");
  const builderBefore = { hash: await fileHash(fixture.builder.target), mtimeMs: (await stat(fixture.builder.target)).mtimeMs };

  await rm(fixture.managed.target);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true, buildMissingArtifacts: noBuild
  });

  const restored = await readFile(fixture.managed.target);
  assert.ok(restored.equals(fixture.managed.bytes), "the restored archive must be the authenticated original");
  assert.equal(sha256(restored), fixture.managed.entry.sha256, "the restored archive must match the catalog SHA-256");
  // Only the missing archive is repaired; the other dist output and the cache
  // are untouched.
  assert.equal(await fileHash(fixture.builder.target), builderBefore.hash);
  assert.equal((await stat(fixture.builder.target)).mtimeMs, builderBefore.mtimeMs);
  assert.equal(await readFile(path.join(cacheTree, "cache-sentinel.txt"), "utf8"), "keep");
  assert.deepEqual(await readdir(path.join(fixture.root, "dist", "mega-mega-expansion")), [fixture.managed.fileName]);
  // The expanded resource still comes from the untouched cache.
  const manifest = await readBundle(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
});

test("P1-01 (2-http) a real HTTP server serves the expanded resource and the direct archive after restore", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  await rm(fixture.managed.target);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true, buildMissingArtifacts: noBuild
  });
  const { server, origin } = await startFixtureServer(fixture, readBundle);
  try {
    const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
    const expectedResourceSha = catalog.files.find(file => file.path === "manifest.json").sha256;

    const resource = await fetchBytes(origin, manifestResource(fixture.managed));
    assert.equal(resource.status, 200, "expanded resource must be served over HTTP");
    assert.equal(sha256(resource.bytes), expectedResourceSha, "expanded resource SHA-256 over HTTP");

    const archive = await fetchBytes(origin, fixture.managed.distRelative);
    assert.equal(archive.status, 200, "directly servable archive must be served over HTTP");
    assert.equal(sha256(archive.bytes), fixture.managed.entry.sha256, "direct archive SHA-256 over HTTP");
    assert.ok(archive.bytes.equals(fixture.managed.bytes));

    const builderArchive = await fetchBytes(origin, fixture.builder.distRelative);
    assert.equal(builderArchive.status, 200);
    assert.equal(sha256(builderArchive.bytes), fixture.builder.entry.sha256);
  } finally {
    await closeServer(server);
  }
});

test("P1-01 (3) dist present + cache missing: the cache is built without rewriting any archive", async t => {
  const fixture = await managedRuntimeFixture(t);
  await rm(path.join(fixture.root, "work"), { recursive: true, force: true });
  const before = new Map();
  for (const pack of fixture.packs) before.set(pack.fileName, { hash: await fileHash(pack.target), mtimeMs: (await stat(pack.target)).mtimeMs });
  let builds = 0;
  // This fixture root has no Git: the official (default) mode must work because
  // no archive needs restoration.
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => { builds += 1; }
  });
  assert.equal(builds, 0, "present dist archives must never trigger the builder");
  assert.ok(await stat(await cacheTreeFor(fixture.root, fixture.indexBytes)));
  for (const pack of fixture.packs) {
    assert.equal(await fileHash(pack.target), before.get(pack.fileName).hash);
    assert.equal((await stat(pack.target)).mtimeMs, before.get(pack.fileName).mtimeMs);
  }
  const manifest = await readBundle(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
});

test("P1-01 (4) cache and dist both missing: managed archives restored, builder outputs rebuilt, tree built", async t => {
  const fixture = await managedRuntimeFixture(t);
  await rm(path.join(fixture.root, "work"), { recursive: true, force: true });
  await rm(path.join(fixture.root, "dist"), { recursive: true, force: true });
  let builds = 0;
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true,
    buildMissingArtifacts: async () => {
      builds += 1;
      await mkdir(path.dirname(fixture.builder.target), { recursive: true });
      await writeFile(fixture.builder.target, fixture.builder.bytes);
    }
  });
  assert.equal(builds, 1, "exactly the non-managed archive goes through the official builder");
  assert.ok((await readFile(fixture.managed.target)).equals(fixture.managed.bytes), "managed archive restored from authenticated original");
  assert.ok((await readFile(fixture.builder.target)).equals(fixture.builder.bytes), "builder-produced archive re-verified");
  const manifest = await readBundle(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
});

test("P1-01 (5) a tampered managed archive is restored from the authenticated original before serving", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  // Same-size tampering: the startup size check alone cannot see it, so this
  // proves the managed sha256 check and the narrow restore.
  const original = await readFile(fixture.managed.target);
  const tampered = Buffer.from(original);
  tampered[Math.floor(tampered.length / 2)] ^= 0xff;
  await writeFile(fixture.managed.target, tampered);
  assert.equal(tampered.length, fixture.managed.entry.bytes);
  assert.notEqual(sha256(tampered), fixture.managed.entry.sha256);

  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true, buildMissingArtifacts: noBuild
  });
  const repaired = await readFile(fixture.managed.target);
  assert.ok(repaired.equals(fixture.managed.bytes), "the tampered content must be replaced by the authenticated original");
  const manifest = await readBundle(manifestResource(fixture.managed));
  assert.equal(sha256(manifest), (await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed))
    .files.find(file => file.path === "manifest.json").sha256);

  // A truncated archive (size mismatch) is repaired the same way.
  await writeFile(fixture.managed.target, original.subarray(0, original.length - 1));
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true, buildMissingArtifacts: noBuild
  });
  assert.ok((await readFile(fixture.managed.target)).equals(fixture.managed.bytes));
});

test("P1-01 (5-http) request-time check repairs a managed archive and never serves an unverifiable one", async t => {
  const fixture = await managedRuntimeFixture(t);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true, buildMissingArtifacts: noBuild
  });
  const { server, origin } = await startFixtureServer(fixture, readBundle);
  try {
    const original = await readFile(fixture.managed.target);
    const tampered = Buffer.from(original);
    tampered[0] ^= 0xff;
    await writeFile(fixture.managed.target, tampered);
    const archive = await fetchBytes(origin, fixture.managed.distRelative);
    assert.equal(archive.status, 200, "a restorable tampered archive is repaired on the request path");
    assert.equal(sha256(archive.bytes), fixture.managed.entry.sha256);
    assert.ok(archive.bytes.equals(fixture.managed.bytes));

    // A builder-owned archive has no authenticated original; it must not be
    // served when its content no longer matches the pinned catalog hash.
    const builderOriginal = await readFile(fixture.builder.target);
    const builderTampered = Buffer.from(builderOriginal);
    builderTampered[0] ^= 0xff;
    await writeFile(fixture.builder.target, builderTampered);
    const builderResponse = await fetchBytes(origin, fixture.builder.distRelative);
    assert.equal(builderResponse.status, 404, "unverifiable archive content must never be served");
  } finally {
    await closeServer(server);
  }
});

test("P1-01 (6) a tampered expanded cache fails closed and is never served", async t => {
  const fixture = await managedRuntimeFixture(t);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const { server, origin } = await startFixtureServer(fixture, readBundle);
  try {
    const tree = await cacheTreeFor(fixture.root, fixture.indexBytes);
    const manifestFile = path.join(tree, fixture.managed.id, fixture.managed.version, "manifest.json");
    const bytes = await readFile(manifestFile);
    await writeFile(manifestFile, Buffer.concat([bytes, Buffer.from(" ")]));
    const resource = await fetchBytes(origin, manifestResource(fixture.managed));
    assert.equal(resource.status, 404, "a tampered expanded resource must never be served");
    // The direct archive itself is still valid and served.
    const archive = await fetchBytes(origin, fixture.managed.distRelative);
    assert.equal(archive.status, 200);
  } finally {
    await closeServer(server);
  }
  await assert.rejects(() => readBundle(manifestResource(fixture.managed)), /展開済み同梱MODファイルが一致しません/u);
});

test("P1-01 (7) generation mismatch fails closed without using another dist generation", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const oldTree = await cacheTreeFor(fixture.root, fixture.indexBytes);
  await rm(fixture.managed.target);
  // The catalog claims a different identity for the archive than the pinned
  // authenticated original: a mixed generation, not a cache miss.
  const mixed = structuredClone(fixture.index);
  const entry = mixed.packs.find(pack => pack.id === fixture.managed.id);
  entry.sha256 = "c".repeat(64);
  entry.integrity = entry.sha256;
  const mixedBytes = Buffer.from(JSON.stringify(mixed));
  const mixedTree = await cacheTreeFor(fixture.root, mixedBytes);
  let builds = 0;
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: mixedBytes, fixture: true,
    buildMissingArtifacts: async () => { builds += 1; }
  }), /generation mismatch|認証済み原本から復元できません/u);
  assert.equal(builds, 0, "a generation mismatch must not fall back to the official builder");
  await assert.rejects(() => stat(fixture.managed.target), /ENOENT/u, "no archive may be written for a mismatched generation");
  await assert.rejects(() => stat(mixedTree), /ENOENT/u, "no cache tree for the mixed generation");
  assert.ok((await readFile(path.join(oldTree, "index.json"))).equals(fixture.indexBytes), "the previous generation cache is left intact, not reused");
});

test("P1-01 (8) a missing authenticated original fails closed instead of serving or regenerating", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  await rm(fixture.managed.target);
  await rm(fixture.distribution.archivePath(fixture.managed.fileName));
  let builds = 0;
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, fixture: true,
    buildMissingArtifacts: async () => { builds += 1; }
  }), /認証済み原本から復元できません[\s\S]*(compressed original changed or missing|ENOENT)/u);
  assert.equal(builds, 0, "a managed archive must never be silently regenerated");
  await assert.rejects(() => stat(fixture.managed.target), /ENOENT/u);
});

test("P1-01/P2-05 the server restore path defaults to the official Git-verified mode", async t => {
  const fixture = await managedRuntimeFixture(t);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  await rm(fixture.managed.target);
  let builds = 0;
  // No explicit fixture flag: a Git-less root must fail closed and must not
  // repair the archive through the builder fallback.
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => { builds += 1; }
  }), /Git verification is required|differs from the committed authentic file/u);
  assert.equal(builds, 0);
  await assert.rejects(() => stat(fixture.managed.target), /ENOENT/u);
  // The fixture flag is never accepted for the repository itself.
  await assert.rejects(() => authenticateManagedPackageSet({ root: ROOT, fixture: true }),
    /isolated root outside the repository/u);
});

test("P2-01 (9) a same-size corrupted non-managed archive is detected and repaired by exactly one builder run", async t => {
  const fixture = await managedRuntimeFixture(t);
  // Baseline: cache present and every archive valid, so the repair below is the
  // only reason anything may be written.
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const cacheTree = await cacheTreeFor(fixture.root, fixture.indexBytes);
  await writeFile(path.join(cacheTree, "cache-sentinel.txt"), "keep");
  const managedBefore = { hash: await fileHash(fixture.managed.target), mtimeMs: (await stat(fixture.managed.target)).mtimeMs };

  // The exact P2-01 reproduction: the size still matches, only the content
  // identity differs. A size-only startup check accepts this archive and the
  // direct download then 404s (or serves nothing).
  const tampered = corruptSameSize(fixture.builder.bytes);
  await writeFile(fixture.builder.target, tampered);
  assert.equal(tampered.length, fixture.builder.entry.bytes, "the corruption must keep the catalog size");
  assert.notEqual(sha256(tampered), fixture.builder.entry.sha256, "the corruption must change the content identity");

  const builder = repairByWriting(fixture.builder);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: builder.callback
  });
  assert.equal(builder.builds, 1, "the non-managed archive is repaired through the official builder exactly once");
  assert.equal(sha256(await readFile(fixture.builder.target)), fixture.builder.entry.sha256,
    "the repaired archive must be re-read and re-verified against the catalog");
  // The managed archive and the expanded cache are not touched by that repair.
  assert.equal(await fileHash(fixture.managed.target), managedBefore.hash);
  assert.equal((await stat(fixture.managed.target)).mtimeMs, managedBefore.mtimeMs);
  assert.equal(await readFile(path.join(cacheTree, "cache-sentinel.txt"), "utf8"), "keep");
  const manifest = await readBundle(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
});

test("P2-01 (10) a non-managed size mismatch and a missing archive are both repaired through the builder", async t => {
  const fixture = await managedRuntimeFixture(t);
  // Truncated: a size mismatch is detected before the content hash.
  await writeFile(fixture.builder.target, fixture.builder.bytes.subarray(0, fixture.builder.bytes.length - 1));
  const truncated = repairByWriting(fixture.builder);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: truncated.callback
  });
  assert.equal(truncated.builds, 1, "a truncated non-managed archive must be rebuilt");
  assert.equal(sha256(await readFile(fixture.builder.target)), fixture.builder.entry.sha256);

  // Missing: the official builder is the only owner of this output.
  await rm(fixture.builder.target);
  const missing = repairByWriting(fixture.builder);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: missing.callback
  });
  assert.equal(missing.builds, 1, "a missing non-managed archive must be rebuilt");
  assert.ok((await readFile(fixture.builder.target)).equals(fixture.builder.bytes));
});

test("P2-01 (11) a restore-only record is content-verified at startup as well", async t => {
  const fixture = await managedRuntimeFixture(t, { restoreOnlyPack: true });
  assert.equal(fixture.restoreOnly.entry.restoreOnly, true);
  assert.equal(fixture.restoreOnly.entry.defaultEnabled, false);
  await writeFile(fixture.restoreOnly.target, corruptSameSize(fixture.restoreOnly.bytes));
  const builder = repairByWriting(fixture.restoreOnly);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: builder.callback
  });
  assert.equal(builder.builds, 1, "a corrupted restore-only archive must not pass startup");
  assert.equal(sha256(await readFile(fixture.restoreOnly.target)), fixture.restoreOnly.entry.sha256);

  // The same record with no builder callback fails closed instead of starting
  // with unverified restore-only bytes.
  await writeFile(fixture.restoreOnly.target, corruptSameSize(fixture.restoreOnly.bytes));
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes
  }), /公式ビルダーのコールバックがありません/u);
});

test("P2-01 (12) an unrepairable non-managed archive fails closed and keeps no unverified bytes", async t => {
  const fixture = await managedRuntimeFixture(t);
  await writeFile(fixture.builder.target, corruptSameSize(fixture.builder.bytes));

  // The builder runs but does not repair the archive.
  let builds = 0;
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => { builds += 1; }
  }), /配信可能な状態にできません[\s\S]*SHA-256がカタログと一致しません/u);
  assert.equal(builds, 1);
  assert.notEqual(sha256(await readFile(fixture.builder.target)), fixture.builder.entry.sha256,
    "fail closed must not bless or rewrite the archive with unverified content");

  // The builder writes same-size wrong bytes: the catalogue hash still rejects.
  const wrong = Buffer.from(fixture.builder.bytes);
  wrong[0] ^= 0xff;
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => { await writeFile(fixture.builder.target, wrong); }
  }), /配信可能な状態にできません[\s\S]*SHA-256がカタログと一致しません/u);

  // No builder callback at all: an explicit fail-closed error, not a TypeError.
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes
  }), /公式ビルダーのコールバックがありません/u);
});

test("P2-01 (13) after the startup repair a real HTTP server serves only catalog-verified bytes", async t => {
  const fixture = await managedRuntimeFixture(t);
  await writeFile(fixture.builder.target, corruptSameSize(fixture.builder.bytes));
  const builder = repairByWriting(fixture.builder);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: builder.callback
  });
  const { server, origin } = await startFixtureServer(fixture, readBundle);
  try {
    const archive = await fetchBytes(origin, fixture.builder.distRelative);
    assert.equal(archive.status, 200, "the repaired non-managed archive must be directly servable");
    assert.equal(sha256(archive.bytes), fixture.builder.entry.sha256, "served bytes must match the catalog SHA-256");
    assert.ok(archive.bytes.equals(fixture.builder.bytes));

    // A later same-size tamper is still never served: no unverified bytes.
    await writeFile(fixture.builder.target, corruptSameSize(fixture.builder.bytes));
    const tampered = await fetchBytes(origin, fixture.builder.distRelative);
    assert.equal(tampered.status, 404, "unverified archive bytes must never be served");
  } finally {
    await closeServer(server);
  }
});

test("P2-01 (14) managed restore and official builder repair stay independent", async t => {
  const fixture = await managedRuntimeFixture(t);
  await writeFile(fixture.managed.target, corruptSameSize(fixture.managed.bytes));
  await writeFile(fixture.builder.target, corruptSameSize(fixture.builder.bytes));
  const builder = repairByWriting(fixture.builder);
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    fixture: true, buildMissingArtifacts: builder.callback
  });
  assert.equal(builder.builds, 1, "only the non-managed archive goes through the builder");
  assert.ok((await readFile(fixture.managed.target)).equals(fixture.managed.bytes),
    "the managed archive is restored from its authenticated original, not built");
  assert.equal(sha256(await readFile(fixture.builder.target)), fixture.builder.entry.sha256,
    "the non-managed archive is repaired by the builder and re-verified");
});

test("P2-01 (15) when every archive is valid nothing is rewritten and the builder never runs", async t => {
  const fixture = await managedRuntimeFixture(t, { restoreOnlyPack: true });
  await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes, buildMissingArtifacts: noBuild
  });
  const cacheTree = await cacheTreeFor(fixture.root, fixture.indexBytes);
  await writeFile(path.join(cacheTree, "cache-sentinel.txt"), "keep");
  const before = await snapshotArchives(fixture.packs);
  let builds = 0;
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot: fixture.root, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => { builds += 1; }
  });
  assert.equal(builds, 0, "valid archives must never trigger the official builder");
  for (const pack of fixture.packs) {
    assert.equal(sha256(await readFile(pack.target)), before.get(pack.fileName).hash,
      "a valid archive must not be rewritten: " + pack.distRelative);
    assert.equal((await stat(pack.target)).mtimeMs, before.get(pack.fileName).mtimeMs,
      "a valid archive mtime must not change: " + pack.distRelative);
  }
  assert.equal(await readFile(path.join(cacheTree, "cache-sentinel.txt"), "utf8"), "keep",
    "a valid expanded cache must not be regenerated");
  // Managed, non-managed and restore-only records were all verified without
  // touching dist: the resource still comes from the untouched cache.
  assert.deepEqual((await readdir(path.join(fixture.root, "dist"))).sort(),
    ["builder-pack", "fantasy-realms", "mega-mega-expansion"]);
  const manifest = await readBundle(manifestResource(fixture.managed));
  const catalog = await readExpandedCatalog(fixture.root, fixture.indexBytes, fixture.managed);
  assert.equal(sha256(manifest), catalog.files.find(file => file.path === "manifest.json").sha256);
});

