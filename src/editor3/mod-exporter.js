import { crc32, normalizeArchivePath } from "../mods3/zip-reader.js";
import { MOD3_LIMITS } from "../mods3/constants.js";
import { validateManifest3 } from "../mods3/validation.js";
import { requiredResourceFeatures } from "../mods3/resource-features.js";
import { encodeCollisionBinary } from "./collision-codec.js";

function u16(value) {
  return Uint8Array.of(value & 255, value >>> 8 & 255);
}

function u32(value) {
  return Uint8Array.of(value & 255, value >>> 8 & 255, value >>> 16 & 255, value >>> 24 & 255);
}

function concat(parts) {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

async function bytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (typeof Blob !== "undefined" && value instanceof Blob) return new Uint8Array(await value.arrayBuffer());
  return new TextEncoder().encode(typeof value === "string" ? value : JSON.stringify(value, null, 2));
}

async function deflateRaw(data) {
  if (typeof CompressionStream !== "function") return null;
  try {
    const stream = new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

export async function createYuActionMod3Zip(entries, { compress = true } = {}) {
  const locals = [];
  const central = [];
  let localOffset = 0;
  const names = new Set();
  for (const [rawName, value] of entries) {
    const name = normalizeArchivePath(rawName);
    if (names.has(name)) throw new Error(`ZIP書出し項目が重複しています: ${name}`);
    names.add(name);
    const nameBytes = new TextEncoder().encode(name);
    const data = await bytes(value);
    const shouldCompress = compress && /\.(?:json|bin)$/i.test(name);
    const deflated = shouldCompress ? await deflateRaw(data) : null;
    const withinRatio = deflated && data.length <= deflated.length * MOD3_LIMITS.compressionRatio;
    const compressed = withinRatio && deflated.length < data.length ? deflated : data;
    const method = compressed === data ? 0 : 8;
    const crc = crc32(data);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0x0800), u16(method), u16(0), u16(0),
      u32(crc), u32(compressed.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes, compressed
    ]);
    locals.push(local);
    central.push(concat([
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(method), u16(0), u16(0),
      u32(crc), u32(compressed.length), u32(data.length), u16(nameBytes.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(localOffset), nameBytes
    ]));
    localOffset += local.length;
  }
  const localBytes = concat(locals);
  const centralBytes = concat(central);
  const archive = concat([
    localBytes, centralBytes,
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(centralBytes.length), u32(localBytes.length), u16(0)
  ]);
  return new Blob([archive], { type: "application/zip" });
}

export async function exportFixedImageMod3({ id, name, version = "1.0.0", author, description = "", width, height, pixelsPerTile,
  collisionGrid, baseImage, foregroundImage = null, regionMap = null, mediaProfile = "normal" }) {
  if (!baseImage?.path || !baseImage?.data) throw new Error("baseImageが必要です");
  const collisionPath = "maps/collision.bin";
  const regionPath = "maps/region.png";
  const fixedMap = {
    id: "fixed-map",
    kind: "fixed-image",
    space: { mode: "fixed", width, height },
    imageMap: {
      base: normalizeArchivePath(baseImage.path),
      pixelsPerTile,
      collision: collisionPath,
      ...(foregroundImage?.path ? { foreground: normalizeArchivePath(foregroundImage.path) } : {}),
      ...(regionMap ? { regionMap: regionPath } : {})
    }
  };
  const manifest = validateManifest3({
    api: "3.0",
    kind: "map-visual",
    id,
    name,
    version,
    author,
    ...(regionMap ? { features: [...requiredResourceFeatures("fixedMap", fixedMap)] } : {}),
    ...(description ? { description } : {}),
    ...(mediaProfile === "large" ? { mediaProfile: "large" } : {}),
    fixedMaps: [fixedMap]
  });
  const entries = [
    ["manifest.json", manifest],
    [collisionPath, encodeCollisionBinary({ width, height, grid: collisionGrid })],
    [baseImage.path, baseImage.data]
  ];
  if (foregroundImage?.path && foregroundImage?.data) entries.push([foregroundImage.path, foregroundImage.data]);
  if (regionMap) entries.push([regionPath, regionMap]);
  return createYuActionMod3Zip(entries);
}
