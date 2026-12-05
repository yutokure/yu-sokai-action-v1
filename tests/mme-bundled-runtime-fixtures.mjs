// Lightweight fixtures for the P1-01 server distribution contract:
// expanded resource cache + directly servable dist archives + the pinned
// managed distribution that authenticates individual archives.
//
// Nothing here reads a real 350MB pack. The managed distribution fixture writes
// the same shape the real one has (distribution.v1.json + manifest.json + gzip
// originals), and `fixture: true` marks these roots as isolated test fixtures
// for the Git-verification contract (P2-05).
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { expandYuActionModArchive, storedZip } from "./mod3-test-helpers.mjs";

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
export const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + "\n");
const gzip = bytes => zlib.gzipSync(bytes);

export function minimalPackManifest(id, version) {
  return { api: "3.0", kind: "map-visual", id, name: id, version, author: "Test" };
}

export async function makePackage(fileName, id, version) {
  const file = storedZip([["manifest.json", minimalPackManifest(id, version)]], fileName);
  return Buffer.from(await file.arrayBuffer());
}

// Write one real .yuactionmod and the canonical index entry that records it at
// a directly servable dist path. `restoreOnly` marks the Fantasy Realms
// predecessor records: they are part of the same 82-record integrity contract
// even though they are not default enabled.
export async function createBundledPack(root, { id, version, fileName, distDirectory, restoreOnly = false }) {
  const file = storedZip([["manifest.json", minimalPackManifest(id, version)]], fileName);
  const inspected = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const bytes = Buffer.from(await file.arrayBuffer());
  inspected.archive.dispose();
  const resourceRoot = "bundled-mods/" + id + "/" + version;
  const distRelative = "dist/" + distDirectory + "/" + fileName;
  const target = path.join(root, ...distRelative.split("/"));
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  const expanded = await expandYuActionModArchive(bytes, {
    key: id + "@" + version, resourceRoot, integrity: inspected.integrity,
    mediaProfile: inspected.mediaProfile, fileName
  });
  const catalogBytes = Buffer.from(JSON.stringify(expanded.catalog, null, 2) + "\n");
  const entry = {
    ...expanded.indexEntry,
    file: distRelative,
    bytes: bytes.length,
    sha256: sha256(bytes),
    integrity: inspected.integrity,
    mediaProfile: inspected.mediaProfile,
    resourceCatalogSha256: sha256(catalogBytes),
    defaultEnabled: !restoreOnly,
    ...(restoreOnly ? { restoreOnly: true } : {}),
    source: "bundled",
    dependencies: [],
    warnings: []
  };
  return { id, version, fileName, distRelative, distDirectory, target, bytes, entry, catalogBytes, resourceRoot, restoreOnly };
}

// Flip one byte in the middle without changing the length. This is the exact
// state a size-only startup check cannot see (P2-01): the archive still has the
// catalog bytes, only the content identity differs.
export function corruptSameSize(bytes) {
  const copy = Buffer.from(bytes);
  copy[Math.floor(copy.length / 2)] ^= 0xff;
  return copy;
}

export function bundledIndexFor(packs) {
  const indexBytes = Buffer.from(JSON.stringify({ schemaVersion: 1, packs: packs.map(pack => pack.entry) }));
  return { indexBytes, index: JSON.parse(indexBytes) };
}

// Pinned managed distribution fixture: every non-host package is restored from
// its authenticated gzip original by the real restore module.
export async function writeManagedDistribution(root, { releaseId = "a".repeat(64), packages }) {
  const rows = [];
  const payloads = new Map();
  payloads.set("catalog.json", jsonBytes({ schemaVersion: "mme-distribution-catalog-v1", dependencyHistory: [], worlds: [] }));
  const normalized = packages.map(pkg => ({ ...pkg, sha256: pkg.sha256 || sha256(pkg.bytes) }));
  for (const pkg of normalized) payloads.set(pkg.path, pkg.bytes);
  const index = {
    schemaVersion: "mme-distribution-index-v1",
    releaseId,
    packages: normalized.map(pkg => ({
      id: pkg.id, version: pkg.version, path: pkg.path, sha256: pkg.sha256,
      ...(pkg.role ? { role: pkg.role } : {}),
      ...(pkg.categoryId ? { categoryId: pkg.categoryId } : {})
    }))
  };
  payloads.set("index.json", jsonBytes(index));
  for (const [relative, raw] of payloads) {
    const sourceFile = "distribution/mme/archives/" + relative + ".gz";
    rows.push({
      path: relative, bytes: raw.length, sha256: sha256(raw),
      source: { format: "gzip", file: sourceFile, sha256: sha256(gzip(raw)) }
    });
    const target = path.join(root, ...sourceFile.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, gzip(raw));
  }
  const manifest = { schemaVersion: "mme-managed-manifest-v1", releaseId, files: rows };
  const manifestBytes = jsonBytes(manifest);
  const config = {
    schemaVersion: "mme-g16-managed-distribution-v1",
    releaseId,
    manifest: "distribution/mme/manifest.json",
    manifestSha256: sha256(manifestBytes),
    catalogSha256: rows.find(row => row.path === "catalog.json").sha256,
    runtimeBuildId: "b".repeat(64),
    packages: normalized.map(pkg => ({ id: pkg.id, sha256: pkg.sha256 }))
  };
  await mkdir(path.join(root, "tools", "mme-g16"), { recursive: true });
  await mkdir(path.join(root, "distribution", "mme"), { recursive: true });
  await writeFile(path.join(root, "distribution", "mme", "manifest.json"), manifestBytes);
  await writeFile(path.join(root, "tools", "mme-g16", "distribution.v1.json"), jsonBytes(config));
  return {
    config, manifest, index, rows, packages: normalized,
    archivePath: relative => path.join(root, "distribution", "mme", "archives", relative + ".gz")
  };
}

export async function makeTempRoot(t, prefix = "yu-sokai-bundled-runtime-") {
  const root = await mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

// One managed MME-style pack below dist/mega-mega-expansion (restorable from the
// authenticated originals) and one ordinary bundled builder pack below
// dist/builder-pack (only the official builder can produce it). `restoreOnly`
// adds a non-managed, non-default-enabled predecessor record so the restore-only
// half of the 82-record integrity contract is covered too.
export async function managedRuntimeFixture(t, { managedPack = true, builderPack = true, restoreOnlyPack = false } = {}) {
  const root = await makeTempRoot(t);
  const packs = [];
  const managedPackages = [];
  if (managedPack) {
    const pack = await createBundledPack(root, {
      id: "mme-test-core", version: "1.0.0", fileName: "Mme-Test-Core-1.0.0.yuactionmod",
      distDirectory: "mega-mega-expansion"
    });
    packs.push(pack);
    managedPackages.push({ id: pack.id, version: pack.version, role: "core", path: pack.fileName, bytes: pack.bytes });
  }
  if (builderPack) {
    const pack = await createBundledPack(root, {
      id: "builder-pack", version: "1.0.0", fileName: "Builder-Pack-1.0.0.yuactionmod",
      distDirectory: "builder-pack"
    });
    packs.push(pack);
  }
  if (restoreOnlyPack) {
    // The real index carries each restore-only record next to its newer active
    // counterpart, and normalizeBundledIndex enforces exactly that pairing.
    const active = await createBundledPack(root, {
      id: "fantasy-arcane", version: "1.2.0", fileName: "fantasy-arcane.yuactionmod",
      distDirectory: "fantasy-realms"
    });
    packs.push(active);
    const predecessor = await createBundledPack(root, {
      id: "fantasy-arcane", version: "1.1.0", fileName: "Fantasy-Arcane-1.1.0.yuactionmod",
      distDirectory: "fantasy-realms/compatibility", restoreOnly: true
    });
    packs.push(predecessor);
  }
  const distribution = managedPackages.length ? await writeManagedDistribution(root, { packages: managedPackages }) : null;
  const { indexBytes, index } = bundledIndexFor(packs);
  const managed = packs.find(pack => pack.distDirectory === "mega-mega-expansion") || null;
  const builder = packs.find(pack => pack.distDirectory === "builder-pack") || null;
  const restoreOnly = packs.find(pack => pack.restoreOnly === true) || null;
  const restoreOnlyActive = packs.find(pack => pack.id === "fantasy-arcane" && !pack.restoreOnly) || null;
  return {
    root, packs, managed, builder, restoreOnly, restoreOnlyActive,
    managedPackages, distribution, indexBytes, index
  };
}

export async function cacheTreeFor(root, indexBytes) {
  return path.join(root, "work", "browser-bundled-runtime", sha256(indexBytes));
}

export async function readExpandedCatalog(root, indexBytes, pack) {
  const tree = await cacheTreeFor(root, indexBytes);
  return JSON.parse(await readFile(path.join(tree, pack.id, pack.version, "mod3-package.json"), "utf8"));
}

// Minimal runtime-release tree so the real startServer() can boot against a
// fixture root without the managed preparation. These are the same required
// inputs tools/runtime-release.mjs fingerprints for the real runtime.
const REQUIRED_RUNTIME_INPUTS = Object.freeze([
  "index.html", "styles.css", "manifest.webmanifest",
  "assets/hero-directional.json", "assets/blockdata.json", "assets/bundled-mods-index.json",
  "assets/characters-alpha.png", "assets/hero-directional.png", "assets/hero-directional-gold.png",
  "assets/hero-portrait-normal.png", "assets/hero-portrait-awakened.png",
  "assets/hero-weapon-sword.png", "assets/hero-weapon-gun.png",
  "assets/tiles-atlas.png", "assets/icon.svg",
  "assets/audio/se/se-attack-hit.wav", "assets/audio/se/se-enemy-defeat.ogg",
  "assets/audio/se/se-level-up.ogg", "assets/audio/se/se-enemy-clear.ogg",
  "assets/audio/se/se-ui-confirm.ogg", "assets/audio/se/se-player-death.wav",
  "assets/audio/se/se-health-recover.wav", "assets/audio/se/se-footstep.wav",
  "sw.template.js"
]);
const SW_TEMPLATE = [
  'const RUNTIME_BUILD_ID = "__RUNTIME_BUILD_ID__";',
  "const RUNTIME_APP_SHELL_FILES = __RUNTIME_APP_SHELL_FILES__;",
  "const RUNTIME_BUNDLED_PACKAGE_FILES = __RUNTIME_BUNDLED_PACKAGE_FILES__;",
  'const CACHE_VERSION = `yu-sokai-action-runtime-${RUNTIME_BUILD_ID}`;',
  ""
].join("\n");

export async function writeFixtureRuntimeTree(root, { indexBytes }) {
  for (const relative of REQUIRED_RUNTIME_INPUTS) {
    const target = path.join(root, ...relative.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    if (relative === "assets/bundled-mods-index.json") await writeFile(target, indexBytes);
    else if (relative === "sw.template.js") await writeFile(target, SW_TEMPLATE);
    else await writeFile(target, "fixture:" + relative + "\n");
  }
  for (const directory of ["src", "schemas", "legacy-dungeontypes", "assets/guide"]) {
    await mkdir(path.join(root, ...directory.split("/")), { recursive: true });
  }
  const { writeRuntimeRelease } = await import("../tools/runtime-release.mjs");
  const release = await writeRuntimeRelease({ root });
  return release;
}
