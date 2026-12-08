// Issue #7 regression tests: the shipped MME catalog must come from the
// authenticated managed distribution, and the runtime seal must refuse an
// incomplete or stale catalog instead of recomputing a build ID from it.
//
// Every expectation here is derived from the declaration + authenticated gzip
// original, never from the shipped file, so a self-consistent wrong catalog
// cannot be blessed as the expected value.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

import {
  MANAGED_CONFIG_PATH,
  MANAGED_MANIFEST_PATH,
  PRODUCT_CATALOG_GZIP_PATH,
  PRODUCT_CATALOG_PATH,
  RELEASE_CATALOG_PATH,
  assertProductCatalogAuthority,
  catalogAuthorityPresent,
  loadCatalogAuthority,
  stageProductCatalog
} from "../tools/mme-g16/distribution-authority.mjs";
import { writeRuntimeRelease } from "../tools/runtime-release.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const CATALOG_GZIP = "distribution/mme/archives/catalog.json.gz";
const RUNTIME_BUILD_ID = "c".repeat(64);
const ids = (category, count) => Array.from({ length: count }, (_, index) => `mme-${category}-${String(index + 1).padStart(2, "0")}`);

function worldIds(categories = 3, perCategory = 6) {
  return Array.from({ length: categories }, (_, index) => ids(String(index + 1).padStart(2, "0"), perCategory)).flat();
}

function catalogBytesFor(logicalWorldIds, { packageVersions = {}, historyRecords = 0 } = {}) {
  const document = {
    schemaVersion: "mme-distribution-catalog-v1",
    dependencyHistory: Array.from({ length: historyRecords }, (_, index) => ({ id: `history-${index}` })),
    packageVersions,
    worlds: logicalWorldIds.map((logicalWorldId) => ({
      profile: { logicalWorldId, packageId: `mega-mega-expansion-t${logicalWorldId.slice(4, 6)}` },
      artifact: {},
      selectionPlan: {}
    }))
  };
  return Buffer.from(JSON.stringify(document), "utf8");
}

function write(root, relative, bytes) {
  const target = path.join(root, ...relative.split("/"));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  return target;
}

/**
 * Write a complete declaration -> manifest -> gzip original chain plus a
 * product catalog. `productBytes` defaults to the authenticated bytes.
 */
function authorityFixture(t, {
  logicalWorldIds = worldIds(),
  packageVersions = { "mega-mega-expansion-t01": "1.0.0" },
  historyRecords = 0,
  productBytes = null,
  declaredWorlds = null,
  gzipBytes = null,
  manifestMutator = null,
  configMutator = null
} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mme-authority-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const releaseId = "a".repeat(64);
  const catalog = catalogBytesFor(logicalWorldIds, { packageVersions, historyRecords });
  const packed = gzipBytes ?? gzipSync(catalog);
  const manifest = {
    schemaVersion: "mme-v1-distribution-inputs",
    releaseId,
    files: [{
      path: RELEASE_CATALOG_PATH,
      bytes: catalog.length,
      sha256: sha256(catalog),
      source: { format: "gzip", file: CATALOG_GZIP, sha256: sha256(packed) }
    }]
  };
  if (manifestMutator) manifestMutator(manifest);
  const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const config = {
    schemaVersion: "mme-g16-managed-distribution-v1",
    releaseId,
    manifest: MANAGED_MANIFEST_PATH,
    manifestSha256: sha256(manifestBytes),
    catalogSha256: sha256(catalog),
    worlds: declaredWorlds ?? logicalWorldIds.length,
    historyRecords,
    logicalWorldIds: [...logicalWorldIds].sort(),
    packages: [],
    runtimeBuildId: RUNTIME_BUILD_ID
  };
  if (configMutator) configMutator(config);
  write(root, CATALOG_GZIP, packed);
  write(root, MANAGED_MANIFEST_PATH, manifestBytes);
  write(root, MANAGED_CONFIG_PATH, Buffer.from(`${JSON.stringify(config, null, 2)}\n`, "utf8"));
  write(root, PRODUCT_CATALOG_PATH, productBytes ?? catalog);
  return { root, catalog, packed, config, manifest };
}

// The runtime inputs a release root needs; the catalog itself is the file the
// seal authenticates above.
function addRuntimeInputs(root) {
  const files = {
    "index.html": "<!doctype html>\n",
    "styles.css": "body {}\n",
    "manifest.webmanifest": "{}\n",
    "assets/hero-directional.json": "{}\n",
    "assets/blockdata.json": "{}\n",
    "assets/bundled-mods-index.json": "{\"schemaVersion\":1,\"packs\":[]}\n",
    "assets/characters-alpha.png": "fixture\n",
    "assets/hero-directional.png": "fixture\n",
    "assets/hero-directional-gold.png": "fixture\n",
    "assets/hero-portrait-normal.png": "fixture\n",
    "assets/hero-portrait-awakened.png": "fixture\n",
    "assets/hero-weapon-sword.png": "fixture\n",
    "assets/hero-weapon-gun.png": "fixture\n",
    "assets/tiles-atlas.png": "fixture\n",
    "assets/icon.svg": "<svg></svg>\n",
    "assets/audio/se/se-attack-hit.wav": "fixture\n",
    "assets/audio/se/se-enemy-defeat.ogg": "fixture\n",
    "assets/audio/se/se-level-up.ogg": "fixture\n",
    "assets/audio/se/se-enemy-clear.ogg": "fixture\n",
    "assets/audio/se/se-ui-confirm.ogg": "fixture\n",
    "assets/audio/se/se-player-death.wav": "fixture\n",
    "assets/audio/se/se-footstep.wav": "fixture\n",
    "assets/audio/se/se-health-recover.wav": "fixture\n",
    "src/runtime-fixture.js": "export const fixture = 1;\n",
    "schemas/mod3/resources.schema.json": "{\"$defs\":{}}\n",
    "legacy-dungeontypes/manifest.json.js": "export default {};\n",
    "sw.template.js": fs.readFileSync(path.join(ROOT, "sw.template.js"), "utf8")
  };
  for (const [relative, content] of Object.entries(files)) write(root, relative, content);
}

test("an authenticated fixture stages the gzip original byte-for-byte and reuses it", async (t) => {
  const logicalWorldIds = worldIds(2, 3);
  const fixture = authorityFixture(t, { logicalWorldIds, packageVersions: { "mega-mega-expansion-t01": "1.0.0" } });
  // Start from a stale product catalog so staging has real work to do.
  write(fixture.root, PRODUCT_CATALOG_PATH, catalogBytesFor(logicalWorldIds.slice(0, 3)));

  const staged = await stageProductCatalog({ root: fixture.root });
  assert.equal(staged.action, "staged");
  assert.equal(staged.worlds, 6);
  assert.equal(staged.categories, 2);
  assert.equal(staged.sha256, sha256(fixture.catalog));
  const written = fs.readFileSync(path.join(fixture.root, ...PRODUCT_CATALOG_PATH.split("/")));
  assert.deepEqual(written, fixture.catalog, "the staged catalog must be the authenticated bytes, never a regeneration");

  const reused = await stageProductCatalog({ root: fixture.root });
  assert.equal(reused.action, "reused", "an already-authenticated catalog is not rewritten");

  const verified = await assertProductCatalogAuthority({ root: fixture.root, require: true });
  assert.equal(verified.status, "verified");
  assert.equal(verified.worlds, 6);
});

test("the seal refuses the pre-fix 84-World catalog and writes no build ID", async (t) => {
  const logicalWorldIds = worldIds(24, 6); // 144 declared Worlds
  const fixture = authorityFixture(t, { logicalWorldIds, productBytes: catalogBytesFor(logicalWorldIds.slice(0, 84)) });
  addRuntimeInputs(fixture.root);
  const releaseFile = write(fixture.root, "runtime-release.json", Buffer.from("{\"buildId\":\"untouched\"}\n", "utf8"));

  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /Refusing to seal an incomplete or unauthenticated MME catalog[\s\S]*60 declared World\(s\) missing[\s\S]*mme-15-01/);
  assert.equal(fs.readFileSync(releaseFile, "utf8"), "{\"buildId\":\"untouched\"}\n",
    "a refused seal must not emit a new build identity");
});

test("the seal refuses a catalog that is missing exactly one World", async (t) => {
  const logicalWorldIds = worldIds(3, 6);
  const productIds = logicalWorldIds.filter((id) => id !== "mme-02-03");
  const fixture = authorityFixture(t, { logicalWorldIds, productBytes: catalogBytesFor(productIds) });
  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /1 declared World\(s\) missing[\s\S]*mme-02-03/);
});

test("the seal refuses duplicate World IDs even when every declared World is covered", async (t) => {
  const logicalWorldIds = worldIds(2, 6);
  const productIds = [...logicalWorldIds, "mme-01-01"];
  const fixture = authorityFixture(t, { logicalWorldIds, productBytes: catalogBytesFor(productIds) });
  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /duplicate World ID\(s\) \(mme-01-01x2\)/);
});

test("the seal refuses a catalog with the declared count but a different ID set", async (t) => {
  const logicalWorldIds = worldIds(2, 6);
  const productIds = [...logicalWorldIds.slice(0, 11), "mme-99-01"];
  const fixture = authorityFixture(t, { logicalWorldIds, productBytes: catalogBytesFor(productIds) });
  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /1 declared World\(s\) missing[\s\S]*1 undeclared World\(s\)/);
});

test("the seal refuses a catalog whose Worlds are complete but whose package versions drift", async (t) => {
  const logicalWorldIds = worldIds(2, 6);
  const fixture = authorityFixture(t, {
    logicalWorldIds,
    packageVersions: { "mega-mega-expansion-t01": "1.0.0", "mega-mega-expansion-t02": "2.0.0" },
    productBytes: catalogBytesFor(logicalWorldIds, { packageVersions: { "mega-mega-expansion-t01": "1.0.0", "mega-mega-expansion-t02": "2.0.1" } })
  });
  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /package version drift[\s\S]*mega-mega-expansion-t02: 2\.0\.1 != 2\.0\.0/);
});

test("the seal refuses a category composition that is wrong even when the total is right", async (t) => {
  const logicalWorldIds = [...ids("01", 6), ...ids("02", 4), ...ids("03", 2)];
  const productIds = [...ids("01", 6), ...ids("02", 6)];
  const fixture = authorityFixture(t, { logicalWorldIds, productBytes: catalogBytesFor(productIds) });
  await assert.rejects(() => writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true }),
    /declared World\(s\) missing|category count drift/);
});

test("a tampered gzip original stops staging instead of falling back to the existing catalog", async (t) => {
  const logicalWorldIds = worldIds(2, 3);
  const fixture = authorityFixture(t, { logicalWorldIds });
  const gzipFile = path.join(fixture.root, ...CATALOG_GZIP.split("/"));
  const tampered = Buffer.from(fixture.packed);
  tampered[tampered.length - 1] ^= 0xff;
  fs.writeFileSync(gzipFile, tampered);
  const before = fs.readFileSync(path.join(fixture.root, ...PRODUCT_CATALOG_PATH.split("/")));

  await assert.rejects(() => stageProductCatalog({ root: fixture.root }),
    /Authenticated catalog gzip original changed or is missing/);
  await assert.rejects(() => assertProductCatalogAuthority({ root: fixture.root, require: true }),
    /Authenticated catalog gzip original changed or is missing/);
  assert.deepEqual(fs.readFileSync(path.join(fixture.root, ...PRODUCT_CATALOG_PATH.split("/"))), before,
    "the previous catalog must not be silently reused or rewritten");
});

test("a missing gzip original fails closed instead of trusting the shipped catalog", async (t) => {
  const logicalWorldIds = worldIds(2, 3);
  const fixture = authorityFixture(t, { logicalWorldIds });
  fs.rmSync(path.join(fixture.root, ...CATALOG_GZIP.split("/")));
  await assert.rejects(() => assertProductCatalogAuthority({ root: fixture.root, require: true }),
    /Authenticated catalog gzip original is missing/);
});

test("a tampered manifest and a declaration that disagrees with the original are rejected", async (t) => {
  const tamperedManifest = authorityFixture(t, { logicalWorldIds: worldIds(2, 3) });
  const manifestFile = path.join(tamperedManifest.root, ...MANAGED_MANIFEST_PATH.split("/"));
  fs.appendFileSync(manifestFile, " ");
  await assert.rejects(() => loadCatalogAuthority({ root: tamperedManifest.root }),
    /manifest does not match the declaration/);

  const wrongCount = authorityFixture(t, { logicalWorldIds: worldIds(2, 3), declaredWorlds: 7 });
  await assert.rejects(() => loadCatalogAuthority({ root: wrongCount.root }),
    /declares 7 Worlds but lists 6/);

  const missingWorld = authorityFixture(t, { logicalWorldIds: worldIds(2, 3) });
  // The declaration is derived from the catalog in the fixture, so drop one ID
  // from the config to simulate a declaration that no longer matches the
  // authenticated original.
  const configFile = path.join(missingWorld.root, ...MANAGED_CONFIG_PATH.split("/"));
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  config.logicalWorldIds = config.logicalWorldIds.slice(0, 5);
  config.worlds = 5;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + "\n");
  await assert.rejects(() => loadCatalogAuthority({ root: missingWorld.root }),
    /Authenticated release catalog has 6 Worlds; the declaration says 5/);
});

test("a root without the declaration fails closed when the authority is required", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mme-authority-absent-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  await assert.rejects(() => assertProductCatalogAuthority({ root, require: true }),
    /Managed distribution authority is required/);
  const absent = await assertProductCatalogAuthority({ root });
  assert.equal(absent.status, "absent");
});

test("a fixture root without the declaration still seals and reports the authority as absent", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mme-runtime-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  addRuntimeInputs(root);
  const sealed = await writeRuntimeRelease({ root });
  assert.equal(sealed.catalogAuthority, "absent");
  assert.match(sealed.buildId, /^[a-f0-9]{64}$/);
});

test("a complete authenticated catalog seals and reports the verified authority", async (t) => {
  const logicalWorldIds = worldIds(3, 6);
  const fixture = authorityFixture(t, {
    logicalWorldIds,
    packageVersions: { "mega-mega-expansion-t01": "1.0.0" }
  });
  addRuntimeInputs(fixture.root);
  // F-1 (v1.1.2): the pipeline stages the compressed runtime artifact before it
  // seals, so the seal records the gzip identity and never the expanded catalog.
  const staged = await stageProductCatalog({ root: fixture.root });
  assert.ok(staged.gzip, "staging must produce the compressed runtime artifact");
  const sealed = await writeRuntimeRelease({ root: fixture.root, requireCatalogAuthority: true });
  assert.equal(sealed.catalogAuthority, "verified");
  const metadata = JSON.parse(fs.readFileSync(path.join(fixture.root, "runtime-release.json"), "utf8"));
  assert.equal(metadata.buildId, sealed.buildId);
  assert.equal(metadata.files[PRODUCT_CATALOG_GZIP_PATH], staged.gzip.sha256);
  assert.equal(metadata.sizes[PRODUCT_CATALOG_GZIP_PATH], staged.gzip.bytes);
  assert.equal(staged.gzip.sha256, sha256(fs.readFileSync(path.join(fixture.root, ...CATALOG_GZIP.split("/")))));
  assert.equal(Object.hasOwn(metadata.files, PRODUCT_CATALOG_PATH), false,
    "the expanded catalog must not be sealed as a runtime file");
  assert.equal(Object.hasOwn(metadata.sizes, PRODUCT_CATALOG_PATH), false);
});
test("an incomplete declaration is not an authority and fails closed when required", async (t) => {
  const fixture = authorityFixture(t, { logicalWorldIds: worldIds(1, 2) });
  const configFile = path.join(fixture.root, ...MANAGED_CONFIG_PATH.split("/"));
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  delete config.logicalWorldIds;
  config.worlds = 0;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + "\n");
  assert.equal(catalogAuthorityPresent(fixture.root), false);
  await assert.rejects(() => assertProductCatalogAuthority({ root: fixture.root, require: true }),
    /authority declaration is incomplete/);
  const absent = await assertProductCatalogAuthority({ root: fixture.root });
  assert.equal(absent.status, "absent");
});
test("the seal refuses a catalog whose World bodies were rewritten but whose IDs and packages still match", async (t) => {
  const logicalWorldIds = worldIds(2, 6);
  const authority = authorityFixture(t, {
    logicalWorldIds,
    packageVersions: { "mega-mega-expansion-t01": "1.0.0" }
  });
  // Same World IDs, same categories, same package versions - only one World's
  // body differs. Byte equality with the authenticated original must still win.
  const document = JSON.parse(authority.catalog.toString("utf8"));
  document.worlds[3].artifact = { tampered: true };
  write(authority.root, PRODUCT_CATALOG_PATH, Buffer.from(JSON.stringify(document), "utf8"));
  await assert.rejects(() => writeRuntimeRelease({ root: authority.root, requireCatalogAuthority: true }),
    /content SHA-256 [a-f0-9]{64} != declared [a-f0-9]{64}/);
});