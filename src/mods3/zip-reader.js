import { MOD3_LIMITS } from "./constants.js";

export class Mod3ArchiveError extends Error {
  constructor(message) {
    super(message);
    this.name = "Mod3ArchiveError";
  }
}

function archiveError(message) {
  throw new Mod3ArchiveError(message);
}

export function normalizeArchivePath(value) {
  const path = String(value || "").replaceAll("\\", "/").normalize("NFC");
  if (!path || path.includes("\0") || path.startsWith("/") || path.startsWith("//") || /^[a-z]:/i.test(path)) archiveError(`危険なパスです: ${path || "(empty)"}`);
  const parts = path.split("/");
  if (parts.some(part => !part || part === "." || part === "..")) archiveError(`危険なパスです: ${path}`);
  if (path.length > 240) archiveError(`パスが長すぎます: ${path.slice(0, 80)}`);
  return path;
}

function crcTable() {
  const table = new Uint32Array(256);
  for (let value = 0; value < 256; value++) {
    let crc = value;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    table[value] = crc >>> 0;
  }
  return table;
}

const CRC_TABLE = crcTable();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== "function") archiveError("この環境はdeflate ZIPを展開できません");
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    archiveError("deflateデータが壊れています");
  }
}

function requireRange(length, offset, bytes, message) {
  if (!Number.isInteger(offset) || offset < 0 || offset + bytes > length) archiveError(message);
}

export class Mod3ZipArchive {
  constructor(data, entries) {
    this.data = data;
    this.entries = entries;
    this.totalUncompressedBytes = [...entries.values()].reduce((total, entry) => total + entry.uncompressedSize, 0);
    this.cache = new Map();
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

  async read(path, { cache = true } = {}) {
    const normalized = normalizeArchivePath(path);
    if (this.cache.has(normalized)) return this.cache.get(normalized).slice();
    const entry = this.entries.get(normalized);
    if (!entry) archiveError(`ZIP項目がありません: ${normalized}`);
    const compressed = this.data.slice(entry.dataOffset, entry.dataOffset + entry.compressedSize);
    const bytes = entry.compression === 0 ? compressed.slice() : await inflateRaw(compressed);
    if (bytes.length !== entry.uncompressedSize) archiveError(`展開サイズが一致しません: ${normalized}`);
    if (crc32(bytes) !== entry.crc) archiveError(`CRCが一致しません: ${normalized}`);
    if (cache) this.cache.set(normalized, bytes.slice());
    return bytes;
  }

  async readJson(path) {
    const normalized = normalizeArchivePath(path);
    const entry = this.get(normalized);
    if (!entry) archiveError(`JSONがありません: ${normalized}`);
    if (entry.uncompressedSize > MOD3_LIMITS.jsonBytes) archiveError(`JSONは2MB以下にしてください: ${normalized}`);
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await this.read(normalized)));
    } catch (error) {
      if (error instanceof Mod3ArchiveError) throw error;
      archiveError(`JSONを解析できません: ${normalized}`);
    }
  }

  dispose() {
    this.cache.clear();
    this.data = new Uint8Array();
  }
}

export async function readMod3Zip(file) {
  if (!file || typeof file.arrayBuffer !== "function") archiveError("MODファイルを読み取れません");
  if (Number(file.size || 0) > MOD3_LIMITS.hardArchiveBytes) archiveError("MODは192MB以下にしてください");
  const data = new Uint8Array(await file.arrayBuffer());
  if (data.length > MOD3_LIMITS.hardArchiveBytes) archiveError("MODは192MB以下にしてください");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  const firstEndCandidate = Math.max(0, data.length - 65_557);
  for (let offset = data.length - 22; offset >= firstEndCandidate; offset--) {
    if (offset >= 0 && view.getUint32(offset, true) === 0x06054b50) {
      end = offset;
      break;
    }
  }
  if (end < 0) archiveError("ZIP終端がありません");
  requireRange(data.length, end, 22, "ZIP終端が壊れています");
  const disk = view.getUint16(end + 4, true);
  const centralDisk = view.getUint16(end + 6, true);
  const count = view.getUint16(end + 10, true);
  const centralSize = view.getUint32(end + 12, true);
  let cursor = view.getUint32(end + 16, true);
  if (disk !== 0 || centralDisk !== 0) archiveError("分割ZIPには対応していません");
  if (count === 0 || count > MOD3_LIMITS.entryCount) archiveError(`ZIP項目数は1〜${MOD3_LIMITS.entryCount}にしてください`);
  requireRange(data.length, cursor, centralSize, "ZIP中央ディレクトリが壊れています");
  const entries = new Map();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let totalUncompressed = 0;
  for (let index = 0; index < count; index++) {
    requireRange(data.length, cursor, 46, "ZIP中央ディレクトリが壊れています");
    if (view.getUint32(cursor, true) !== 0x02014b50) archiveError("ZIP中央ディレクトリが壊れています");
    const flags = view.getUint16(cursor + 8, true);
    const compression = view.getUint16(cursor + 10, true);
    const crc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const filenameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    if (flags & 1) archiveError("暗号化ZIPには対応していません");
    if (![0, 8].includes(compression)) archiveError(`未対応のZIP圧縮方式です: ${compression}`);
    if ([compressedSize, uncompressedSize, localOffset].includes(0xffffffff)) archiveError("ZIP64には対応していません");
    requireRange(data.length, cursor + 46, filenameLength + extraLength + commentLength, "ZIP項目名が壊れています");
    let rawName;
    try {
      rawName = decoder.decode(data.slice(cursor + 46, cursor + 46 + filenameLength));
    } catch {
      archiveError("ZIP項目名はUTF-8で指定してください");
    }
    if (rawName.endsWith("/")) {
      cursor += 46 + filenameLength + extraLength + commentLength;
      continue;
    }
    const name = normalizeArchivePath(rawName);
    if (entries.has(name)) archiveError(`ZIP項目が重複しています: ${name}`);
    if (compressedSize === 0 && uncompressedSize > 0) archiveError(`不正な圧縮サイズです: ${name}`);
    if (compressedSize > 0 && uncompressedSize / compressedSize > MOD3_LIMITS.compressionRatio) archiveError(`圧縮率が高すぎます: ${name}`);
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MOD3_LIMITS.hardUncompressedBytes) archiveError("ZIP展開後サイズが384MBを超えています");
    requireRange(data.length, localOffset, 30, `ZIPローカル項目が壊れています: ${name}`);
    if (view.getUint32(localOffset, true) !== 0x04034b50) archiveError(`ZIPローカル項目が壊れています: ${name}`);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    requireRange(data.length, dataOffset, compressedSize, `ZIPデータが範囲外です: ${name}`);
    entries.set(name, Object.freeze({
      name,
      compression,
      crc,
      compressedSize,
      uncompressedSize,
      dataOffset
    }));
    cursor += 46 + filenameLength + extraLength + commentLength;
  }
  return new Mod3ZipArchive(data, entries);
}
