// Shared read contract for the two physical MOD sources (Manual Batch root
// fix, Gate R-A: source / archive / lazy memory).
//
// A MOD 3 pack is always inspected through a Mod3ArchiveSource, never through
// a ZIP parser directly:
//
//   Mod3ArchiveSource
//   ├─ Mod3ZipArchiveSource        user .yuactionmod ZIP bytes (IndexedDB)
//   └─ Mod3BundledResourceArchive  expanded bundled app resources (per file)
//
// The interface exists so the memory ownership rule lives in one place: a
// user ZIP is archive-backed and keeps its bytes, while a bundled pack must
// answer has/get/list from build-generated metadata and read single files on
// demand. Nothing above this layer may assume that whole-archive bytes are
// available, and no bundled source may ever hold them.
import { MOD3_LIMITS } from "./constants.js";
import { sha256Hex } from "./hash.js";
import { Mod3ArchiveError, normalizeArchivePath } from "./zip-reader.js";

function unsupported(method, sourceType) {
  throw new Mod3ArchiveError(`${sourceType}ソースは${method}を実装していません`);
}

export class Mod3ArchiveSource {
  constructor({
    sourceType = "archive",
    packBytes = 0,
    totalUncompressedBytes = 0,
    declaredIntegrity = null,
    cache = null
  } = {}) {
    // Small JSON/metadata cache only: readJson() is the single caller that
    // reads with cache:true, so expanded media never lands here.
    this.cache = cache || new Map();
    this.sourceType = sourceType;
    // Size of the package this source represents (the .yuactionmod bytes for
    // a user ZIP, the build-recorded package size for a bundled pack), used
    // for media-profile limits without touching the payload.
    this.packBytes = packBytes;
    // Sum of the expanded file sizes described by the source.
    this.totalUncompressedBytes = totalUncompressedBytes;
    // Build-recorded package integrity (sha256 of the .yuactionmod), or null
    // when it has to be computed from resident archive bytes.
    this.declaredIntegrity = declaredIntegrity;
    this.disposed = false;
  }

  ensureUsable() {
    if (this.disposed) throw new Mod3ArchiveError(`破棄済みのMODソースです: ${this.sourceType}`);
  }

  has(path) {
    return unsupported("has()", this.sourceType);
  }

  get(path) {
    return unsupported("get()", this.sourceType);
  }

  list() {
    return unsupported("list()", this.sourceType);
  }

  async read(path, options) {
    return unsupported("read()", this.sourceType);
  }

  // Build-generated per-asset metadata for this path, or null when the source
  // has none (a user ZIP never has any). Callers then fall back to reading
  // the bytes and validating the signature/dimensions themselves.
  assetInfo() {
    return null;
  }

  // Canonical pack integrity: the recorded value when the source knows it
  // (bundled build catalog), otherwise computed from resident archive bytes.
  async computeIntegrity() {
    if (this.declaredIntegrity) return this.declaredIntegrity;
    throw new Mod3ArchiveError(`integrityを算出できません: ${this.sourceType}`);
  }

  // Shared JSON reader: entry size limit, JSON-only caching, fatal UTF-8.
  async readJson(path) {
    const normalized = normalizeArchivePath(path);
    const entry = this.get(normalized);
    if (!entry) throw new Mod3ArchiveError(`JSONがありません: ${normalized}`);
    if (entry.uncompressedSize > MOD3_LIMITS.jsonBytes) throw new Mod3ArchiveError(`JSONは2MB以下にしてください: ${normalized}`);
    let bytes;
    try {
      bytes = await this.read(normalized, { cache: true });
    } catch (error) {
      if (error instanceof Mod3ArchiveError) throw error;
      throw new Mod3ArchiveError(`JSONを読み取れません: ${normalized}: ${String(error?.message || error)}`);
    }
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      throw new Mod3ArchiveError(`JSONを解析できません: ${normalized}`);
    }
  }

  dispose() {
    this.cache.clear();
    this.disposed = true;
  }
}

// Archive-backed source for a user MOD: .yuactionmod bytes -> strict ZIP
// validation (zip-reader.js) -> this source. User archive bytes stay resident
// on purpose; Gate R-A only removes whole-archive residency for bundled packs.
export class Mod3ZipArchiveSource extends Mod3ArchiveSource {
  constructor(zip) {
    if (!zip || typeof zip.read !== "function") throw new Mod3ArchiveError("ZIPアーカイブが必要です");
    super({
      sourceType: "zip",
      packBytes: zip.data.length,
      totalUncompressedBytes: zip.totalUncompressedBytes,
      cache: zip.cache
    });
    this.zip = zip;
  }

  // Raw entry map, kept for build-time tools that inspect a ZIP directly.
  get entries() {
    return this.zip.entries;
  }

  has(path) {
    return this.zip.has(path);
  }

  get(path) {
    return this.zip.get(path);
  }

  list() {
    return this.zip.list();
  }

  async read(path, options) {
    this.ensureUsable();
    return this.zip.read(path, options);
  }

  async computeIntegrity() {
    this.ensureUsable();
    return sha256Hex(this.zip.data);
  }

  dispose() {
    this.zip.dispose();
    super.dispose();
  }
}
