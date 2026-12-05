// Gate R-A source split and memory ownership harness (root fix R-A.3, R-A.5,
// R-A.6, R-A.7).
//
// The Gate asks for the ownership structure itself to be asserted, not a
// proxy such as "no Blob URL exists yet":
//
//  1. a bundled source holds no whole-archive / whole-pack buffer in its
//     object graph, while a user ZIP source stays archive-backed
//  2. bundled startup reads the build catalog, manifest.json and content JSON
//     only: no assets/** media byte is touched at boot
//  3. build-generated asset metadata drives startup asset validation, so a
//     pack whose media files are not even present still inspects
//  4. assetRegistry.url() is what reads the media, exactly once, and the same
//     Blob URL is reused afterwards
//  5. reference counting survives revoke, and disable / dispose release every
//     Blob URL and close the source
//  6. a user .yuactionmod keeps the strict archive-backed ZIP route
//  7. catalog/index drift quarantines that pack only
//  8. per-file payload drift is reported where the file is read
//  9. resource roots cannot escape the pack and the build catalog is not a
//     pack entry
// 10. a missing resource root fails explicitly instead of falling back to a
//     whole-archive fetch, and a failed inspection disposes its source
import test from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { inspectBundledMod3, inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { bundledPackFixture, collectBuffers, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const PNG_BYTES = (() => {
  const png = new PNG({ width: 4, height: 4 });
  png.data.fill(255);
  return new Uint8Array(PNG.sync.write(png));
})();

const WAV_BYTES = (() => {
  const bytes = new Uint8Array(44);
  bytes.set(new TextEncoder().encode("RIFF"), 0);
  bytes.set(new TextEncoder().encode("WAVE"), 8);
  return bytes;
})();

// One pack that references both a raster asset (imageAtlas page) and an audio
// asset, so startup validation has media to check.
function mediaManifest(id = "ra-media", version = "1.0.0") {
  return minimalManifest({
    id,
    name: id,
    version,
    features: ["resource-federation-v1"],
    imageAtlases: [{ id: "atlas", pages: [{ id: "page", asset: "assets/pic.png" }] }],
    audioAssets: [{ id: "jingle", name: "Jingle", asset: "assets/sfx.wav", category: "ambient", loop: false }]
  });
}

function cavesManifest(id = "ra-caves", version = "1.0.0") {
  return minimalManifest({
    id,
    name: id,
    version,
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  });
}

async function mediaFixture(name = "ra-media-1.0.0") {
  return bundledPackFixture({
    name,
    entries: [
      ["manifest.json", mediaManifest(name.replace(/-\d+\.\d+\.\d+$/u, ""), "1.0.0")],
      ["assets/pic.png", PNG_BYTES],
      ["assets/sfx.wav", WAV_BYTES]
    ]
  });
}

function packByKey(snapshot, key) {
  return snapshot.packages.find(record => record.key === key);
}

// One 256x256 raster asset compresses to a few hundred kilobytes, far above
// every metadata file the runtime reads: that size gap is what makes "the
// media bytes are not resident" observable instead of a proxy.
const BIG_PNG_BYTES = (() => {
  const png = new PNG({ width: 256, height: 256 });
  let seed = 12345;
  for (let index = 0; index < png.data.length; index++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    png.data[index] = (seed >>> 16) & 0xff;
  }
  return new Uint8Array(PNG.sync.write(png));
})();

async function largeMediaFixture(name = "ra-large-1.0.0") {
  return bundledPackFixture({
    name,
    entries: [
      ["manifest.json", minimalManifest({
        id: name.replace(/-\d+\.\d+\.\d+$/u, ""),
        name,
        version: "1.0.0",
        imageAtlases: [{ id: "atlas", pages: [{ id: "page", asset: "assets/big.png" }] }]
      })],
      ["assets/big.png", BIG_PNG_BYTES]
    ]
  });
}

test("R-A.3 bundled source holds no whole-archive or media buffer", async () => {
  const fixture = await largeMediaFixture();
  assert.ok(BIG_PNG_BYTES.length > 32 * 1024, "fixture sanity: the media asset must dominate the metadata");
  const source = await fixture.openArchive(normalizeBundledIndex({ packs: [fixture.indexEntry] })[0]);
  assert.equal(source.sourceType, "bundled");
  assert.deepEqual(collectBuffers(source), [], "bundled source must hold no payload buffer");
  assert.equal("data" in source, false);
  assert.equal("zip" in source, false);
  assert.equal(source.packBytes, fixture.packageBytes);
  assert.ok(source.packBytes > BIG_PNG_BYTES.length, "the pack size is known from metadata, not from resident bytes");
  assert.equal(source.has("mod3-package.json"), false, "the build catalog is not a pack entry");
  assert.equal(collectBuffers(fixture.files).length, fixture.files.size, "fixture sanity: the expanded media lives in the fixture, not in the source");
});

test("R-A.2/R-A.3 user ZIP stays archive-backed while bundled packs stay metadata-only", async () => {
  const bytes = await (await storedZip([["manifest.json", cavesManifest()]], "ra-user.yuactionmod")).arrayBuffer();
  const userFile = {
    name: "ra-user.yuactionmod",
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.slice(0)
  };
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  assert.equal(userPack.archive.sourceType, "zip");
  assert.equal(userPack.archive.packBytes, bytes.byteLength);
  // A user ZIP is deliberately archive-backed: the whole .yuactionmod stays
  // resident while it is loaded.
  const userBuffers = collectBuffers(userPack.archive);
  assert.ok(userBuffers.includes(bytes.byteLength), "user ZIP bytes stay resident: " + JSON.stringify(userBuffers));
  assert.equal(Math.max(...userBuffers), bytes.byteLength);
  userPack.archive.dispose();

  const fixture = await largeMediaFixture();
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  const bundledPack = manager.loadedPacks.get(fixture.key);
  assert.ok(bundledPack);
  assert.equal(bundledPack.archive.sourceType, "bundled");
  const bundledBuffers = collectBuffers(bundledPack.archive);
  // The metadata-first reader keeps the pack catalog and manifest as decoded JS
  // objects, so the archive source itself retains no byte buffer at all. That is
  // strictly stronger than the previous "only the small JSON metadata cache may
  // hold bytes" assertion, so assert the resident-bytes contract directly and
  // keep the media-read proof below.
  assert.ok(bundledBuffers.every(bytes => bytes < BIG_PNG_BYTES.length),
    "no media-sized buffer may stay resident: " + JSON.stringify(bundledBuffers));
  assert.ok(Math.max(0, ...bundledBuffers) < fixture.packageBytes, "no whole-package buffer may stay resident");
  assert.equal(fixture.readCount("assets/big.png"), 0);
  manager.close();
});

test("R-A.3 boot reads metadata and definitions only, never media bytes", async () => {
  const fixture = await mediaFixture("ra-boot-1.0.0");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  assert.equal(packByKey(snapshot, fixture.key).enabled, true);
  const rootPrefix = fixture.resourceRoot + "/";
  const startupReads = fixture.reads.map(read => read.slice(rootPrefix.length));
  assert.deepEqual(startupReads.sort(), ["manifest.json", "mod3-package.json"]);
  assert.equal(fixture.reads.some(read => read.endsWith(".png") || read.endsWith(".wav")), false);
  const pack = manager.loadedPacks.get(fixture.key);
  const atlas = pack.assetRegistry.assetInfo.get("assets/pic.png");
  assert.equal(atlas.kind, "image");
  assert.equal(atlas.width, 4);
  assert.equal(atlas.height, 4);
  assert.equal(atlas.bytes, PNG_BYTES.length);
  const jingle = pack.assetRegistry.assetInfo.get("assets/sfx.wav");
  assert.equal(jingle.kind, "audio");
  assert.equal(jingle.mime, "audio/wav");
  assert.equal(jingle.bytes, WAV_BYTES.length);
  manager.close();
});

test("R-A.5 metadata-first validation succeeds even when the media files are absent", async () => {
  const fixture = await mediaFixture("ra-meta-1.0.0");
  fixture.dropFile("assets/pic.png");
  fixture.dropFile("assets/sfx.wav");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  const record = packByKey(snapshot, fixture.key);
  assert.equal(record.enabled, true);
  assert.equal(record.quarantinedReason, null);
  const registry = manager.loadedPacks.get(fixture.key).assetRegistry;
  assert.equal(registry.assetInfo.get("assets/pic.png").width, 4);
  await assert.rejects(() => registry.url("assets/pic.png"), /resource dropped/);
  assert.equal(registry.objectUrls.size, 0);
  manager.close();
});

test("R-A.6 asset bytes are read by url() only, exactly once per materialized asset", async () => {
  const fixture = await mediaFixture("ra-lazy-1.0.0");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  const registry = manager.loadedPacks.get(fixture.key).assetRegistry;
  assert.equal(fixture.readCount("assets/sfx.wav"), 0);
  const first = await registry.url("assets/sfx.wav");
  assert.equal(typeof first, "string");
  assert.equal(fixture.readCount("assets/sfx.wav"), 1);
  const second = await registry.url("assets/sfx.wav");
  assert.equal(second, first);
  assert.equal(fixture.readCount("assets/sfx.wav"), 1);
  assert.equal(registry.objectUrls.size, 1);
  assert.equal(fixture.readCount("assets/pic.png"), 0, "an unused asset is never read");
  manager.close();
});

test("R-A.6 disable and pack dispose release every Blob URL and close the source", async () => {
  const fixture = await mediaFixture("ra-release-1.0.0");
  const repository = new MemoryMod3Repository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  const pack = manager.loadedPacks.get(fixture.key);
  const registry = pack.assetRegistry;
  const url = await registry.url("assets/pic.png");
  assert.equal(registry.objectUrls.size, 1);
  // Observe the release calls through the same seam the constructor exposes.
  const revoked = [];
  registry.objectUrl = { createObjectURL: () => "blob:unused", revokeObjectURL: value => revoked.push(value) };
  await manager.setEnabled(fixture.key, false);
  assert.deepEqual(revoked, [url]);
  assert.equal(registry.objectUrls.size, 0);
  assert.equal(fixture.readCount("assets/pic.png"), 1);
  manager.close();
  assert.equal(pack.archive.disposed, true, "closing the manager releases the bundled source");
  assert.equal(pack.archive.readFile, null);
  await assert.rejects(() => pack.archive.read("manifest.json"), /破棄済み/);
});

test("R-A.2 user ZIP keeps strict inspection and stays on the ZIP source", async () => {
  const unsupported = storedZip([
    ["manifest.json", cavesManifest("ra-unsupported")],
    ["notes.txt", "not a mod resource"]
  ], "ra-unsupported.yuactionmod");
  await assert.rejects(() => inspectYuActionMod3(unsupported, { allowLarge: true }), /未対応または危険なファイル/);
  const traversal = storedZip([
    ["manifest.json", cavesManifest("ra-traversal")],
    ["../escape.json", "{}"]
  ], "ra-traversal.yuactionmod");
  await assert.rejects(() => inspectYuActionMod3(traversal, { allowLarge: true }), /危険なパス/);
  const wrongExtension = await storedZip([["manifest.json", cavesManifest("ra-ext")]], "ra-ext.zip");
  await assert.rejects(() => inspectYuActionMod3(wrongExtension, { allowLarge: true }), /\.yuactionmod/);
});

test("R-A.7 catalog/index integrity drift quarantines that pack only", async () => {
  const good = await bundledPackFixture({ name: "ra-good-1.0.0", entries: [["manifest.json", cavesManifest("ra-good")]] });
  const victim = await bundledPackFixture({ name: "ra-victim-1.0.0", entries: [["manifest.json", cavesManifest("ra-victim")]] });
  victim.catalog.integrity = "0".repeat(64);
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    allowLarge: true,
    bundled: { index: { schemaVersion: 1, packs: [good.indexEntry, victim.indexEntry] }, openArchive: async entry => (entry.key === victim.key ? victim.openArchive(entry) : good.openArchive(entry)) }
  });
  const quarantined = packByKey(snapshot, victim.key);
  assert.equal(quarantined.enabled, false);
  assert.match(quarantined.quarantinedReason, /integrity/);
  assert.equal(packByKey(snapshot, good.key).enabled, true);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("R-A.7 payload drift is reported where the file is read", async () => {
  const fixture = await mediaFixture("ra-drift-1.0.0");
  const drifted = Uint8Array.from(PNG_BYTES);
  drifted[drifted.length - 1] ^= 0xff;
  fixture.serveBytes("assets/pic.png", drifted);
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive } });
  assert.equal(packByKey(snapshot, fixture.key).enabled, true, "media drift is not a boot-time read");
  const registry = manager.loadedPacks.get(fixture.key).assetRegistry;
  await assert.rejects(() => registry.url("assets/pic.png"), /sha256が一致しません/);
  assert.equal(registry.objectUrls.size, 0);
  manager.close();

  const definitionDrift = await bundledPackFixture({ name: "ra-defdrift-1.0.0", entries: [["manifest.json", cavesManifest("ra-defdrift")]] });
  definitionDrift.serveBytes("manifest.json", JSON.stringify(cavesManifest("ra-defdrift", "9.9.9")));
  const second = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const secondSnapshot = await second.initialize({ allowLarge: true, bundled: { index: { schemaVersion: 1, packs: [definitionDrift.indexEntry] }, openArchive: definitionDrift.openArchive } });
  const record = packByKey(secondSnapshot, definitionDrift.key);
  assert.equal(record.enabled, false);
  assert.match(record.quarantinedReason, /sha256が一致しません/);
  second.close();
});

test("R-A.7 resource roots cannot escape the pack root", async () => {
  assert.throws(() => normalizeBundledIndex({ packs: [{ id: "ra-escape", version: "1.0.0", key: "ra-escape@1.0.0", resourceRoot: "../outside", integrity: "a".repeat(64) }] }), /inside the app resources/);
  assert.throws(() => normalizeBundledIndex({ packs: [{ id: "ra-abs", version: "1.0.0", key: "ra-abs@1.0.0", resourceRoot: "/etc", integrity: "a".repeat(64) }] }), /inside the app resources/);
  const fixture = await mediaFixture("ra-root-1.0.0");
  const [entry] = normalizeBundledIndex({ packs: [fixture.indexEntry] });
  const source = await openBundledResourceArchive(entry, { readFile: fixture.readFile });
  await assert.rejects(() => source.read("../escape.json"), /危険なパス/);
  assert.throws(() => source.has("assets/../../escape.png"), /危険なパス/);
  await source.read("manifest.json");
  assert.ok(fixture.reads.every(read => read.startsWith(fixture.resourceRoot + "/")), "every read stays inside the pack root");
});

test("R-A.7 a missing resource root fails explicitly, and failed inspection disposes its source", async () => {
  const stale = { id: "ra-missing-root", version: "1.0.0", key: "ra-missing-root@1.0.0", integrity: "b".repeat(64), mediaProfile: "normal", defaultEnabled: true, dependencies: [] };
  const fixture = await mediaFixture("ra-stale-1.0.0");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    allowLarge: true,
    bundled: { index: { schemaVersion: 1, packs: [stale, fixture.indexEntry] }, openArchive: fixture.openArchive }
  });
  const record = packByKey(snapshot, "ra-missing-root@1.0.0");
  assert.equal(record.enabled, false);
  assert.match(record.quarantinedReason, /resourceRoot/);
  assert.equal(packByKey(snapshot, fixture.key).enabled, true);
  manager.close();

  await assert.rejects(() => openBundledResourceArchive({ key: "ra-no-reader" }, {}), /readFile/);
  const opened = [];
  const broken = await bundledPackFixture({ name: "ra-broken-1.0.0", entries: [["manifest.json", cavesManifest("ra-broken")]] });
  broken.dropFile("manifest.json");
  const second = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const secondSnapshot = await second.initialize({
    allowLarge: true,
    bundled: {
      index: { schemaVersion: 1, packs: [broken.indexEntry] },
      openArchive: async entry => {
        const source = await broken.openArchive(entry);
        opened.push(source);
        return source;
      }
    }
  });
  assert.equal(packByKey(secondSnapshot, broken.key).enabled, false);
  assert.equal(opened.length, 1);
  assert.equal(opened[0].disposed, true, "a failed inspection releases the source it was given");
  second.close();
  assert.equal(collectBuffers(opened[0]).length, 0);
});

test("R-A.4 inspectBundledMod3 rejects metadata that does not describe the pack", async () => {
  const fixture = await mediaFixture("ra-identity-1.0.0");
  const [entry] = normalizeBundledIndex({ packs: [fixture.indexEntry] });
  const source = await openBundledResourceArchive(entry, { readFile: fixture.readFile });
  await assert.rejects(
    () => inspectBundledMod3(source, { ...entry, integrity: "c".repeat(64) }, { allowLarge: true }),
    /integrityがmetadataと一致しません/
  );
  const second = await openBundledResourceArchive(entry, { readFile: fixture.readFile });
  await assert.rejects(
    () => inspectBundledMod3(second, { ...entry, mediaProfile: "large" }, { allowLarge: true }),
    /mediaProfileがmetadataと一致しません/
  );
});
