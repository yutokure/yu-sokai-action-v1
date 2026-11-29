import { crc32 } from "../src/mods3/zip-reader.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { BUNDLED_CATALOG_FILE, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { bundledManifestPath, bundledResourceRoot } from "../src/mods3/bundled-resources.js";
// The Gate R-B build pipeline is the single expansion implementation, so these
// fixtures exercise the same code that produces tauri-resources/bundled-mods.
import { buildPackResourceCatalog, expandArchiveToResourceFiles } from "../tools/lib/bundled-resources.mjs";

function bytes(value) {
  return value instanceof Uint8Array ? value : new TextEncoder().encode(typeof value === "string" ? value : JSON.stringify(value));
}

function u16(value) {
  return Uint8Array.of(value & 255, value >>> 8 & 255);
}

function u32(value) {
  return Uint8Array.of(value & 255, value >>> 8 & 255, value >>> 16 & 255, value >>> 24 & 255);
}

function concat(parts) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export function storedZip(entries, filename = "synthetic.yuactionmod") {
  const locals = [];
  const central = [];
  let localOffset = 0;
  for (const [name, raw] of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const data = bytes(raw);
    const crc = crc32(data);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes, data
    ]);
    locals.push(local);
    central.push(concat([
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(localOffset), nameBytes
    ]));
    localOffset += local.length;
  }
  const localBytes = concat(locals);
  const centralBytes = concat(central);
  const result = concat([
    localBytes,
    centralBytes,
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(centralBytes.length), u32(localBytes.length), u16(0)
  ]);
  return {
    name: filename,
    size: result.length,
    async arrayBuffer() {
      return result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
    }
  };
}

export function minimalManifest(overrides = {}) {
  return {
    api: "3.0",
    kind: "map-visual",
    id: "synthetic-pack",
    name: "Synthetic Pack",
    version: "1.0.0",
    author: "Test",
    ...overrides
  };
}

export function fakeResolvedPack(id, { version = "1.0.0", integrity = `${id}-hash`, imports = [], exports = {}, features = [], minimumRuntime, resources = {} } = {}) {
  return {
    id,
    version,
    integrity,
    enabled: true,
    manifest: { imports, exports, features, ...(minimumRuntime ? { minimumRuntime } : {}) },
    resourceSummary: {
      generator: resources.generator || [],
      modifier: resources.modifier || [],
      biome: resources.biome || [],
      materialSet: resources.materialSet || [],
      imageAtlas: resources.imageAtlas || [],
      visualScene: resources.visualScene || [],
      decorationSet: resources.decorationSet || [],
      animation: resources.animation || [],
      particleEmitter: resources.particleEmitter || [],
      audioScene: resources.audioScene || [],
      fixedMap: resources.fixedMap || [],
      realmProfile: resources.realmProfile || [],
      palette: resources.palette || [],
      assetCollection: resources.assetCollection || [],
      generatorTemplate: resources.generatorTemplate || [],
      catalogRecipe: resources.catalogRecipe || [],
      objectSet: resources.objectSet || [],
      audioAsset: resources.audioAsset || [],
      worldArchitecture: resources.worldArchitecture || [],
      worldComposition: resources.worldComposition || [],
      algorithmKernel: resources.algorithmKernel || [],
      algorithmPipeline: resources.algorithmPipeline || [],
      macroLandmass: resources.macroLandmass || [],
      environmentalField: resources.environmentalField || [],
      macroFeatureNetwork: resources.macroFeatureNetwork || [],
      biomeArchitecture: resources.biomeArchitecture || [],
      ecotoneProfile: resources.ecotoneProfile || [],
      worldGeography: resources.worldGeography || []
    }
  };
}

// Every buffer reachable from a value through own enumerable state. Used to
// assert memory ownership directly (what a source still holds) instead of
// measuring a proxy such as the number of live Blob URLs.
export function collectBuffers(value, seen = new Set(), out = []) {
  if (!value || typeof value !== "object" || seen.has(value)) return out;
  seen.add(value);
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    out.push(value.byteLength);
    return out;
  }
  if (value instanceof Map) {
    for (const [key, item] of value) {
      collectBuffers(key, seen, out);
      collectBuffers(item, seen, out);
    }
    return out;
  }
  if (value instanceof Set) {
    for (const item of value) collectBuffers(item, seen, out);
    return out;
  }
  for (const key of Object.keys(value)) collectBuffers(value[key], seen, out);
  return out;
}

// Expand an already-built .yuactionmod into the per-file resource tree plus
// the build catalog the runtime reads (the Gate R-A bundled layout, realized
// in memory). The caller passes the build-recorded identity from the
// canonical index, so this mirrors the real build pipeline instead of
// re-inspecting the archive.
export async function expandYuActionModArchive(bytes, { key, resourceRoot, integrity, mediaProfile = "normal", fileName = null }) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const files = await expandArchiveToResourceFiles(view);
  const [id, version] = key.split("@");
  const root = resourceRoot || bundledResourceRoot({ id, version });
  const catalog = await buildPackResourceCatalog({ key, integrity, packageBytes: view.length, files });
  return {
    files,
    catalog,
    indexEntry: {
      id,
      version,
      key,
      resourceRoot: root,
      manifestPath: bundledManifestPath(root),
      bytes: view.length,
      sha256: integrity,
      integrity,
      mediaProfile,
      defaultEnabled: true,
      source: "bundled",
      dependencies: [],
      ...(fileName ? { file: "dist/" + id + "/" + fileName } : {})
    }
  };
}

// Synthetic bundled pack fixture for the Gate R-A source contract: build the
// .yuactionmod, inspect it strictly at build time, then expand it into the
// per-file resource tree plus the build catalog the runtime reads
// (mod3-package.json). The returned readFile is the only way the runtime can
// touch the payload, so tests observe every startup and on-demand read and can
// drop, drift or poison single files.
export async function bundledPackFixture({ name, entries, resourceRoot = null, allowLarge = true }) {
  const file = storedZip(entries, name + ".yuactionmod");
  // Build-time strict verification of the artifact the fixture expands.
  const pack = await inspectYuActionMod3(file, { allowLarge, deviceSupportsLargeImages: true });
  const archiveBytes = await file.arrayBuffer();
  pack.archive.dispose();
  const root = resourceRoot || bundledResourceRoot({ id: pack.id, version: pack.version });
  const expanded = await expandYuActionModArchive(archiveBytes, {
    key: pack.key,
    resourceRoot: root,
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    fileName: name + ".yuactionmod"
  });
  const files = expanded.files;
  const catalog = expanded.catalog;
  const reads = [];
  const overrides = new Map();
  const dropped = new Set();
  const readFile = async relativePath => {
    const target = String(relativePath);
    reads.push(target);
    const prefix = root + "/";
    if (!target.startsWith(prefix)) throw new Error("pack root escape: " + target);
    const relative = target.slice(prefix.length);
    if (dropped.has(relative)) throw new Error("resource dropped: " + target);
    if (overrides.has(relative)) return overrides.get(relative).slice();
    if (relative === BUNDLED_CATALOG_FILE) return new TextEncoder().encode(JSON.stringify(catalog));
    const bytes = files.get(relative);
    if (!bytes) throw new Error("resource missing: " + target);
    return bytes.slice();
  };
  return {
    name,
    key: pack.key,
    id: pack.id,
    version: pack.version,
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    resourceRoot: root,
    packageBytes: archiveBytes.byteLength,
    files,
    catalog,
    reads,
    indexEntry: { ...expanded.indexEntry, file: "dist/" + pack.id + "/" + name + ".yuactionmod" },
    readFile,
    openArchive: entry => openBundledResourceArchive(entry, { readFile }),
    dropFile(path) {
      dropped.add(path);
    },
    serveBytes(path, bytes) {
      overrides.set(path, bytes instanceof Uint8Array ? bytes : new TextEncoder().encode(bytes));
    },
    readCount(path) {
      return reads.filter(read => read === root + "/" + path).length;
    }
  };
}

// Bundled catalog + opener over one or more fixtures, mirroring the shape
// Mod3PackageManager.initialize({ bundled }) consumes.
export async function bundledHarness(defs) {
  const fixtures = [];
  for (const def of defs) fixtures.push(await bundledPackFixture(def));
  const byKey = new Map(fixtures.map(fixture => [fixture.key, fixture]));
  const index = { schemaVersion: 1, packs: fixtures.map(fixture => fixture.indexEntry) };
  const calls = [];
  const openArchive = async entry => {
    calls.push(entry.key);
    const fixture = byKey.get(entry.key);
    if (!fixture) throw new Error("missing bundled resource root: " + entry.key);
    return fixture.openArchive(entry);
  };
  return { fixtures, byKey, index, calls, openArchive, bundled: { index, openArchive } };
}
