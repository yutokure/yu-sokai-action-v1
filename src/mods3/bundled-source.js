// Bundled MOD source: expanded app resources + build-generated pack catalog.
//
// Architecture (Manual Batch root fix, Gate R-A: source / archive / lazy
// memory):
//
//   assets/bundled-mods-index.json    bootstrap catalog: which packs exist
//     entry.resourceRoot             "bundled-mods/<pack-dir>"
//       mod3-package.json            build-generated catalog of that pack
//       manifest.json, content JSON, assets/**   read on demand only
//
// The build writes one catalog per pack root:
//
//   { schemaVersion: 1, key, integrity, packageBytes,
//     files: [{ path, bytes, sha256, kind, mime?, width?, height? }] }
//
// `key`/`integrity` are the identity of the .yuactionmod the root was expanded
// from and must equal the canonical index entry; `bytes`/`sha256` are the
// expanded file facts every read is verified against; `kind`/`mime`/`width`/
// `height` are the asset metadata that replaces boot-time media reads
// (Gate R-A.5).
//
// A bundled pack is never fetched as a whole .yuactionmod and no archive
// bytes stay resident: Mod3BundledResourceArchive answers has/get/list from
// the build catalog and reads single files through the injected
// readFile(relativePath). Every read is verified against the recorded size
// and sha256, so payload drift is reported when a file is used instead of
// hiding behind a resident archive copy. Windows and Android share this
// contract; the reader itself (Tauri resource command or frontend fetch) lives
// in bundled-resources.js. This module never touches IndexedDB or the DOM.
import { MOD3_LIMITS } from "./constants.js";
import { sha256Hex } from "./hash.js";
import { Mod3ArchiveError, normalizeArchivePath } from "./zip-reader.js";
import { Mod3ArchiveSource } from "./archive-source.js";
import { BUNDLED_MANIFEST_FILE, normalizeBundledResourcePath } from "./bundled-resources.js";

export const BUNDLED_SOURCE = "bundled";
export const USER_SOURCE = "user";
// Build-generated catalog that ships inside each expanded pack root.
export const BUNDLED_CATALOG_FILE = "mod3-package.json";
export const BUNDLED_CATALOG_SCHEMA_VERSION = 1;

const CATALOG_FILE_KINDS = Object.freeze(["json", "binary", "image", "audio"]);

function normalizeResourcePath(file) {
  return String(file || "").replaceAll("\\", "/").replace(/^\.\/+/u, "");
}

function basenameOf(file) {
  return normalizeResourcePath(file).split("/").pop() || "";
}

function toBytes(value, path) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  throw new Mod3ArchiveError(`同梱リソースの形式が不正です: ${path}`);
}

// Resource roots are relative to the bundled resource root and must stay
// inside the app resources; the backend reader re-validates them (Gate R-B
// path security) and the distribution audit checks the canonical
// bundled-mods/<id>/<version> layout of everything that ships.
function normalizeResourceRoot(value, key) {
  const root = normalizeResourcePath(value);
  if (!root) return "";
  try {
    return normalizeBundledResourcePath(root);
  } catch {
    throw new Error("bundled index resource root must stay inside the app resources: " + String(key));
  }
}

// Build-recorded manifest path (Gate R-B.3). It must stay inside its own pack
// root; an index without the field keeps the Gate R-A layout contract as the
// single authority and derives it.
function normalizeManifestPath(value, resourceRoot, key) {
  const path = normalizeResourcePath(value);
  if (!path) return resourceRoot + "/" + BUNDLED_MANIFEST_FILE;
  let normalized = "";
  try {
    normalized = normalizeBundledResourcePath(path);
  } catch {
    throw new Error("bundled index manifest path must stay inside the app resources: " + String(key));
  }
  if (!normalized.startsWith(resourceRoot + "/")) {
    throw new Error("bundled index manifest path must stay inside its pack root: " + String(key));
  }
  return normalized;
}

// Validate the canonical index structurally and return frozen entries.
// Throws explicitly on any structural problem so a catalog/resource mismatch
// is never silently ignored at runtime.
export function normalizeBundledIndex(index) {
  const packs = index?.packs;
  if (!Array.isArray(packs)) throw new Error("bundled index packs must be an array");
  const entries = packs.map(pack => {
    if (!pack || typeof pack !== "object") throw new Error("bundled index entry must be an object");
    const { id, version, key, file: rawFile, resourceRoot: rawRoot } = pack;
    if (!id || !version || !key) {
      throw new Error("bundled index entry is missing id/version/key: " + String(key ?? id ?? "?"));
    }
    if (key !== id + "@" + version) throw new Error("bundled index key mismatch: " + String(key));
    // `file` records the build-verified .yuactionmod artifact and is consumed
    // by the build audits only: the runtime resolves a bundled pack through
    // `resourceRoot`, so the artifact path stays optional here.
    const file = normalizeResourcePath(rawFile);
    if (rawFile !== undefined && rawFile !== null && !file) {
      throw new Error("bundled index entry has an empty file path: " + String(key));
    }
    if (file.split("/").includes("..")) {
      throw new Error("bundled index file path must stay inside the app resources: " + String(key));
    }
    const resourceRoot = normalizeResourceRoot(rawRoot, key);
    const manifestPath = resourceRoot ? normalizeManifestPath(pack.manifestPath, resourceRoot, key) : "";
    const integrity = pack.integrity || pack.sha256;
    if (!integrity) throw new Error("bundled index entry is missing integrity: " + String(key));
    const dependencies = Array.isArray(pack.dependencies) ? pack.dependencies : [];
    return Object.freeze({
      id: String(id),
      version: String(version),
      key: String(key),
      file: String(file),
      basename: basenameOf(file),
      resourceRoot,
      manifestPath,
      bytes: Number(pack.bytes) || 0,
      integrity: String(integrity),
      mediaProfile: pack.mediaProfile === "large" ? "large" : "normal",
      defaultEnabled: pack.defaultEnabled !== false,
      ...(pack.restoreOnly === true ? { restoreOnly: true } : {}),
      dependencies: Object.freeze(dependencies.map(dependency => Object.freeze({ ...dependency })))
    });
  });
  if (new Set(entries.map(entry => entry.key)).size !== entries.length) throw new Error("Duplicate bundled package key");
  for (const entry of entries.filter(pack => pack.restoreOnly)) {
    const isRealmPredecessor = /^fantasy-(?!realms-)/.test(entry.id) && entry.version === "1.1.0";
    const isRecipePredecessor = ["fantasy-realms-golden-recipes@1.1.0", "fantasy-realms-worldgen-compositions@1.0.0"].includes(entry.key);
    if (entry.defaultEnabled || (!isRealmPredecessor && !isRecipePredecessor)
      || !entries.some(pack => pack.id === entry.id && !pack.restoreOnly && pack.defaultEnabled && pack.version !== entry.version)) {
      throw new Error("Invalid Fantasy Realms checkpoint predecessor: " + entry.key);
    }
  }
  return Object.freeze(entries);
}

function normalizeCatalogFileEntry(file, index, key) {
  const label = `${key}[files][${index}]`;
  if (!file || typeof file !== "object") throw new Mod3ArchiveError(`同梱カタログのfile項目が不正です: ${label}`);
  const path = normalizeArchivePath(file.path);
  const bytes = Number(file.bytes);
  if (!Number.isInteger(bytes) || bytes < 0) throw new Mod3ArchiveError(`同梱カタログのサイズが不正です: ${label}`);
  const sha256 = String(file.sha256 || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Mod3ArchiveError(`同梱カタログのsha256が不正です: ${label}`);
  const kind = file.kind === undefined || file.kind === null ? "" : String(file.kind);
  if (kind && !CATALOG_FILE_KINDS.includes(kind)) throw new Mod3ArchiveError(`同梱カタログのkindが不正です: ${label}`);
  const width = file.width === undefined || file.width === null ? null : Number(file.width);
  const height = file.height === undefined || file.height === null ? null : Number(file.height);
  if ((width !== null && (!Number.isInteger(width) || width < 1)) || (height !== null && (!Number.isInteger(height) || height < 1))) {
    throw new Mod3ArchiveError(`同梱カタログの寸法が不正です: ${label}`);
  }
  const mime = typeof file.mime === "string" ? file.mime : "";
  return Object.freeze({ name: path, uncompressedSize: bytes, sha256, kind, mime, width, height });
}

function normalizeBundledCatalog(raw, entry, catalogPath) {
  if (!raw || typeof raw !== "object") throw new Mod3ArchiveError(`同梱カタログを解析できません: ${catalogPath}`);
  if (raw.schemaVersion !== BUNDLED_CATALOG_SCHEMA_VERSION) {
    throw new Mod3ArchiveError(`同梱カタログのschemaVersionが不正です: ${catalogPath}`);
  }
  if (String(raw.key || "") !== entry.key) {
    throw new Mod3ArchiveError(`同梱カタログのkeyがindexと一致しません: ${catalogPath}`);
  }
  const integrity = String(raw.integrity || "");
  if (!integrity) throw new Mod3ArchiveError(`同梱カタログのintegrityがありません: ${catalogPath}`);
  if (!Array.isArray(raw.files) || !raw.files.length) {
    throw new Mod3ArchiveError(`同梱カタログのfilesが不正です: ${catalogPath}`);
  }
  const files = new Map();
  let total = 0;
  for (const [index, file] of raw.files.entries()) {
    const normalized = normalizeCatalogFileEntry(file, index, entry.key);
    if (files.has(normalized.name)) throw new Mod3ArchiveError(`同梱カタログのfileが重複しています: ${entry.key} ${normalized.name}`);
    files.set(normalized.name, normalized);
    total += normalized.uncompressedSize;
  }
  if (!files.has("manifest.json")) throw new Mod3ArchiveError(`同梱カタログにmanifest.jsonがありません: ${entry.key}`);
  const packageBytes = Number(raw.packageBytes);
  return Object.freeze({
    key: entry.key,
    integrity,
    packageBytes: Number.isInteger(packageBytes) && packageBytes > 0 ? packageBytes : (entry.bytes || total),
    totalUncompressedBytes: total,
    files
  });
}

// Expanded-resource source for a bundled MOD. It holds build metadata and the
// injected reader only: never archive bytes, never expanded media.
export class Mod3BundledResourceArchive extends Mod3ArchiveSource {
  constructor({ packKey, resourceRoot, catalog, readFile }) {
    super({
      sourceType: BUNDLED_SOURCE,
      packBytes: catalog.packageBytes,
      totalUncompressedBytes: catalog.totalUncompressedBytes,
      declaredIntegrity: catalog.integrity
    });
    this.packKey = packKey;
    this.resourceRoot = resourceRoot;
    this.catalogPath = resourceRoot + "/" + BUNDLED_CATALOG_FILE;
    this.entries = catalog.files;
    this.readFile = readFile;
  }

  static open(entry, { readFile } = {}) {
    return openBundledResourceArchive(entry, { readFile });
  }

  has(path) {
    return this.entries.has(normalizeArchivePath(path));
  }

  get(path) {
    return this.entries.get(normalizeArchivePath(path)) || null;
  }

  list() {
    return [...this.entries.values()].map(entry => ({ ...entry }));
  }

  assetInfo(path) {
    const entry = this.entries.get(normalizeArchivePath(path));
    if (!entry) return null;
    return Object.freeze({
      kind: entry.kind,
      mime: entry.mime,
      bytes: entry.uncompressedSize,
      width: entry.width,
      height: entry.height,
      sha256: entry.sha256
    });
  }

  async read(path, { cache = false } = {}) {
    this.ensureUsable();
    const normalized = normalizeArchivePath(path);
    const entry = this.entries.get(normalized);
    if (!entry) throw new Mod3ArchiveError(`同梱パックに項目がありません: ${this.packKey} ${normalized}`);
    if (cache && this.cache.has(normalized)) return this.cache.get(normalized).slice();
    const bytes = toBytes(await this.readFile(`${this.resourceRoot}/${normalized}`), normalized);
    if (bytes.length !== entry.uncompressedSize) {
      throw new Mod3ArchiveError(`同梱リソースのサイズが一致しません: ${this.packKey} ${normalized}`);
    }
    if ((await sha256Hex(bytes)) !== entry.sha256) {
      throw new Mod3ArchiveError(`同梱リソースのsha256が一致しません: ${this.packKey} ${normalized}`);
    }
    if (cache) this.cache.set(normalized, bytes.slice());
    return bytes;
  }

  dispose() {
    super.dispose();
    this.readFile = null;
  }
}

// Open a bundled pack from its index entry (Gate R-A.4): read that pack's
// build catalog and build the on-demand resource archive. A missing catalog,
// malformed metadata and a missing resource root all fail explicitly so the
// caller can quarantine that key and keep the other packs.
export async function openBundledResourceArchive(entry, { readFile } = {}) {
  if (typeof readFile !== "function") throw new Mod3ArchiveError("同梱パックのreadFileが必要です");
  const key = entry?.key;
  if (!key) throw new Mod3ArchiveError("同梱パックのindex entryが必要です");
  const resourceRoot = normalizeResourceRoot(entry.resourceRoot, key);
  if (!resourceRoot) throw new Mod3ArchiveError("同梱パックのresourceRootがindexにありません: " + key);
  const catalogPath = resourceRoot + "/" + BUNDLED_CATALOG_FILE;
  let bytes;
  try {
    bytes = toBytes(await readFile(catalogPath), catalogPath);
  } catch (error) {
    throw new Mod3ArchiveError(`同梱カタログを読み取れません: ${key} ${catalogPath}: ${String(error?.message || error)}`);
  }
  if (bytes.length > MOD3_LIMITS.jsonBytes) throw new Mod3ArchiveError(`同梱カタログが大きすぎます: ${catalogPath}`);
  let raw = null;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Mod3ArchiveError(`同梱カタログを解析できません: ${catalogPath}`);
  }
  const catalog = normalizeBundledCatalog(raw, entry, catalogPath);
  return new Mod3BundledResourceArchive({ packKey: key, resourceRoot, catalog, readFile });
}
