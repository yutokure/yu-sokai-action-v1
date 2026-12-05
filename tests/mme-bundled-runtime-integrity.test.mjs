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
  managedRuntimeFixture,
  readExpandedCatalog,
  sha256,
  writeFixtureRuntimeTree
} from "./mme-bundled-runtime-fixtures.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

const noBuild = () => { throw new Error("the official builder must not run in this state"); };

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
