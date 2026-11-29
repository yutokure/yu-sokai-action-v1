import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, mediaLimits } from "./constants.js";
import { normalizeArchivePath } from "./zip-reader.js";

function extension(path) {
  return String(path).toLowerCase().split(".").pop() || "";
}

export function imageMime(path) {
  return ({ png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg" })[extension(path)] || "";
}

export function audioMime(path) {
  return ({ ogg: "audio/ogg", webm: "audio/webm", mp3: "audio/mpeg", wav: "audio/wav" })[extension(path)] || "";
}

function pngDimensions(bytes) {
  if (bytes.length < 24 || bytes[0] !== 0x89 || String.fromCharCode(...bytes.slice(1, 4)) !== "PNG") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20), format: "png" };
}

function jpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { width: bytes[offset + 7] * 256 + bytes[offset + 8], height: bytes[offset + 5] * 256 + bytes[offset + 6], format: "jpeg" };
    }
    const size = bytes[offset + 2] * 256 + bytes[offset + 3];
    if (size < 2) return null;
    offset += size + 2;
  }
  return null;
}

function webpDimensions(bytes) {
  if (bytes.length < 30 || String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" || String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP") return null;
  const kind = String.fromCharCode(...bytes.slice(12, 16));
  if (kind === "VP8X") return { width: 1 + bytes[24] + bytes[25] * 256 + bytes[26] * 65536, height: 1 + bytes[27] + bytes[28] * 256 + bytes[29] * 65536, format: "webp" };
  if (kind === "VP8 ") return { width: (bytes[26] | bytes[27] << 8) & 0x3fff, height: (bytes[28] | bytes[29] << 8) & 0x3fff, format: "webp" };
  if (kind === "VP8L" && bytes[20] === 0x2f) {
    const bits = bytes[21] | bytes[22] << 8 | bytes[23] << 16 | bytes[24] << 24;
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, format: "webp" };
  }
  return null;
}

export function readImageDimensions(bytes, path = "") {
  const type = extension(path);
  return type === "png" ? pngDimensions(bytes) : type === "webp" ? webpDimensions(bytes) : jpegDimensions(bytes);
}

export function validAudioSignature(bytes, path = "") {
  const type = extension(path);
  if (type === "ogg") return bytes.length >= 4 && String.fromCharCode(...bytes.slice(0, 4)) === "OggS";
  if (type === "webm") return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (type === "wav") return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WAVE";
  if (type === "mp3") return bytes.length >= 3 && (String.fromCharCode(...bytes.slice(0, 3)) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
  return false;
}

// Build-generated asset metadata (bundled packs) is authoritative for the
// facts a runtime check needs, so startup never re-reads media bytes. The
// archive path still decides what an asset *is*: metadata that contradicts
// the extension is a build defect and fails loudly instead of loading a
// wrong asset, and metadata that does not carry the needed facts falls back
// to the byte-level validation a user ZIP always uses.
function assertDeclaredAsset(path, declared, kind) {
  if (declared.kind && declared.kind !== kind) throw new Error(t("mod-media.asset-kind", { path }));
  const mime = kind === "image" ? imageMime(path) : audioMime(path);
  if (declared.mime && declared.mime !== mime) throw new Error(t("mod-media.asset-mime", { path }));
  return mime;
}

function declaredImageInfo(path, entry, limits, declared) {
  const mime = assertDeclaredAsset(path, declared, "image");
  if (!Number.isInteger(declared.width) || !Number.isInteger(declared.height)) return null;
  if (declared.width < 1 || declared.height < 1 || declared.width > limits.imageDimension || declared.height > limits.imageDimension) {
    throw new Error(t("mod-media.image-dimension", { path }));
  }
  return Object.freeze({ kind: "image", mime, width: declared.width, height: declared.height, bytes: entry.uncompressedSize });
}

function declaredAudioInfo(path, entry, declared) {
  const mime = assertDeclaredAsset(path, declared, "audio");
  return Object.freeze({ kind: "audio", mime, bytes: entry.uncompressedSize });
}

export class Mod3AssetRegistry {
  constructor(packId, archive, mediaProfile = "normal", objectUrl = globalThis.URL) {
    this.packId = packId;
    this.archive = archive;
    this.mediaProfile = mediaProfile;
    this.objectUrl = objectUrl;
    this.objectUrls = new Map();
    this.objectUrlReferences = new Map();
    this.pendingObjectUrls = new Map();
    this.assetInfo = new Map();
    this.generation = 0;
    this.disposed = false;
  }

  async validate(path) {
    const normalized = normalizeArchivePath(path);
    if (!normalized.startsWith("assets/")) throw new Error(t("mod-media.asset-directory", { path: normalized }));
    const entry = this.archive.get(normalized);
    if (!entry) throw new Error(t("mod-media.asset-missing", { path: normalized }));
    const type = extension(normalized);
    const limits = mediaLimits(this.mediaProfile);
    // Only the source can carry build-generated metadata (bundled packs). A
    // user ZIP has none, so it keeps reading and checking the bytes exactly
    // as before (Gate R-A.2).
    const declared = this.archive.assetInfo?.(normalized) || null;
    if (IMAGE_EXTENSIONS.includes(type)) {
      if (entry.uncompressedSize > limits.imageBytes) throw new Error(t("mod-media.image-size", { path: normalized }));
      if (declared) {
        const declaredInfo = declaredImageInfo(normalized, entry, limits, declared);
        if (declaredInfo) {
          this.assetInfo.set(normalized, declaredInfo);
          return declaredInfo;
        }
      }
      const bytes = await this.archive.read(normalized, { cache: false });
      const dimensions = readImageDimensions(bytes, normalized);
      if (!dimensions) throw new Error(t("mod-media.image-signature", { path: normalized }));
      if (dimensions.width < 1 || dimensions.height < 1 || dimensions.width > limits.imageDimension || dimensions.height > limits.imageDimension) {
        throw new Error(t("mod-media.image-dimension", { path: normalized }));
      }
      const info = Object.freeze({ kind: "image", mime: imageMime(normalized), ...dimensions, bytes: entry.uncompressedSize });
      this.assetInfo.set(normalized, info);
      return info;
    }
    if (AUDIO_EXTENSIONS.includes(type)) {
      if (entry.uncompressedSize > limits.audioBytes) throw new Error(t("mod-media.audio-size", { path: normalized }));
      if (declared) {
        const declaredInfo = declaredAudioInfo(normalized, entry, declared);
        this.assetInfo.set(normalized, declaredInfo);
        return declaredInfo;
      }
      const bytes = await this.archive.read(normalized, { cache: false });
      if (!validAudioSignature(bytes, normalized)) throw new Error(t("mod-media.audio-signature", { path: normalized }));
      const info = Object.freeze({ kind: "audio", mime: audioMime(normalized), bytes: entry.uncompressedSize });
      this.assetInfo.set(normalized, info);
      return info;
    }
    throw new Error(t("mod-media.asset-format", { path: normalized }));
  }

  async url(path) {
    const normalized = normalizeArchivePath(path);
    if (this.disposed) throw new Error(`破棄済みアセットレジストリです: ${normalized}`);
    if (this.objectUrls.has(normalized)) {
      this.objectUrlReferences.set(normalized, (this.objectUrlReferences.get(normalized) || 0) + 1);
      return this.objectUrls.get(normalized);
    }
    let pending = this.pendingObjectUrls.get(normalized);
    if (!pending) {
      const generation = this.generation;
      pending = (async () => {
        const info = this.assetInfo.get(normalized) || await this.validate(normalized);
        if (this.disposed || generation !== this.generation) {
          throw new Error(`破棄済みアセットレジストリです: ${normalized}`);
        }
        const bytes = await this.archive.read(normalized, { cache: false });
        if (this.disposed || generation !== this.generation) {
          throw new Error(`破棄済みアセットレジストリです: ${normalized}`);
        }
        const url = this.objectUrl.createObjectURL(new Blob([bytes], { type: info.mime }));
        if (this.disposed || generation !== this.generation) {
          try { this.objectUrl.revokeObjectURL(url); } catch { /* best-effort URL release */ }
          throw new Error(`破棄済みアセットレジストリです: ${normalized}`);
        }
        this.objectUrls.set(normalized, url);
        return url;
      })();
      this.pendingObjectUrls.set(normalized, pending);
    }
    try {
      const url = await pending;
      if (this.disposed || this.objectUrls.get(normalized) !== url) {
        throw new Error(`破棄済みアセットレジストリです: ${normalized}`);
      }
      this.objectUrlReferences.set(normalized, (this.objectUrlReferences.get(normalized) || 0) + 1);
      return url;
    } finally {
      if (this.pendingObjectUrls.get(normalized) === pending) this.pendingObjectUrls.delete(normalized);
    }
  }

  revoke(path) {
    const normalized = normalizeArchivePath(path);
    const url = this.objectUrls.get(normalized);
    if (!url) return false;
    const references = this.objectUrlReferences.get(normalized) || 0;
    if (references > 1) {
      this.objectUrlReferences.set(normalized, references - 1);
      return true;
    }
    this.objectUrls.delete(normalized);
    this.objectUrlReferences.delete(normalized);
    try { this.objectUrl.revokeObjectURL(url); } catch { /* best-effort URL release */ }
    return true;
  }

  releaseUrls() {
    this.generation += 1;
    const urls = [...this.objectUrls.values()];
    this.objectUrls.clear();
    this.objectUrlReferences.clear();
    this.pendingObjectUrls.clear();
    for (const url of urls) {
      try { this.objectUrl.revokeObjectURL(url); } catch { /* best-effort URL release */ }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseUrls();
    this.assetInfo.clear();
  }
}
