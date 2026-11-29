const MAGIC = Uint8Array.of(0x59, 0x55, 0x43, 0x47); // YUCG
const HEADER_BYTES = 10;

function dimensions(width, height, maximum = 1024) {
  const w = Math.floor(Number(width) || 0);
  const h = Math.floor(Number(height) || 0);
  if (w < 3 || h < 3 || w > maximum || h > maximum || w * h > 1_048_576) throw new Error(`衝突グリッドは3〜${maximum}セルです`);
  return { width: w, height: h, size: w * h };
}

function normalizedGrid(values, width, height) {
  const { size } = dimensions(width, height);
  if (!values || values.length !== size) throw new Error("衝突グリッドのセル数が一致しません");
  return Uint8Array.from(values, value => value ? 1 : 0);
}

function bytesToBase64(bytes) {
  if (typeof btoa === "function") {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }
  return Buffer.from(bytes).toString("base64");
}

function base64ToBytes(value) {
  if (typeof atob === "function") {
    const binary = atob(String(value));
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }
  return new Uint8Array(Buffer.from(String(value), "base64"));
}

export function packCollisionBits(grid) {
  const result = new Uint8Array(Math.ceil(grid.length / 8));
  for (let index = 0; index < grid.length; index++) if (grid[index]) result[index >>> 3] |= 1 << (index & 7);
  return result;
}

export function unpackCollisionBits(bits, size) {
  if (bits.length < Math.ceil(size / 8)) throw new Error("衝突bitsetが短すぎます");
  const result = new Uint8Array(size);
  for (let index = 0; index < size; index++) result[index] = bits[index >>> 3] >>> (index & 7) & 1;
  return result;
}

export function encodeCollisionBinary({ width, height, grid }) {
  const normalized = normalizedGrid(grid, width, height);
  const bits = packCollisionBits(normalized);
  const result = new Uint8Array(HEADER_BYTES + bits.length);
  result.set(MAGIC, 0);
  result[4] = 1;
  result[5] = 1;
  const view = new DataView(result.buffer);
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  result.set(bits, HEADER_BYTES);
  return result;
}

export function decodeCollisionBinary(bytes, maximum = 1024) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length < HEADER_BYTES || !MAGIC.every((value, index) => data[index] === value)) throw new Error("YUCG衝突バイナリではありません");
  if (data[4] !== 1 || data[5] !== 1) throw new Error("未対応のYUCG versionまたはbit順です");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const { size } = dimensions(width, height, maximum);
  return { width, height, grid: unpackCollisionBits(data.slice(HEADER_BYTES), size), encoding: "yucg-v1" };
}

export function encodeCollisionRle({ width, height, grid }) {
  const normalized = normalizedGrid(grid, width, height);
  const runs = [];
  let value = normalized[0];
  let count = 1;
  for (let index = 1; index < normalized.length; index++) {
    if (normalized[index] === value && count < 1_048_576) count += 1;
    else {
      runs.push([value, count]);
      value = normalized[index];
      count = 1;
    }
  }
  runs.push([value, count]);
  return { encoding: "rle-v1", width, height, runs };
}

export function encodeCollisionBitsetJson({ width, height, grid }) {
  const normalized = normalizedGrid(grid, width, height);
  return { encoding: "bitset-v1", bitOrder: "lsb-row-major", width, height, data: bytesToBase64(packCollisionBits(normalized)) };
}

export function decodeCollisionJson(document, maximum = 1024) {
  if (Array.isArray(document)) document = { layout: document };
  if (!document || typeof document !== "object") throw new Error("衝突JSONが不正です");
  if (Array.isArray(document.layout)) {
    const rows = document.layout.map(String);
    const width = Math.max(...rows.map(row => row.length));
    const height = rows.length;
    dimensions(width, height, maximum);
    const grid = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) grid[y * width + x] = [".", "0", " "].includes(rows[y][x] || "#") ? 0 : 1;
    return { width, height, grid, encoding: "layout" };
  }
  const { width, height, size } = dimensions(document.width, document.height, maximum);
  if (document.encoding === "rle-v1") {
    if (!Array.isArray(document.runs) || document.runs.length > size) throw new Error("RLE runsが不正です");
    const grid = new Uint8Array(size);
    let offset = 0;
    for (const run of document.runs) {
      const value = run?.[0] ? 1 : 0;
      const count = Math.floor(Number(run?.[1]) || 0);
      if (count < 1 || offset + count > size) throw new Error("RLE run長が不正です");
      grid.fill(value, offset, offset + count);
      offset += count;
    }
    if (offset !== size) throw new Error("RLE展開長が一致しません");
    return { width, height, grid, encoding: "rle-v1" };
  }
  if (document.encoding === "bitset-v1" && document.bitOrder === "lsb-row-major") {
    return { width, height, grid: unpackCollisionBits(base64ToBytes(document.data), size), encoding: "bitset-v1" };
  }
  if (Array.isArray(document.grid)) return { width, height, grid: normalizedGrid(document.grid.flat?.() || document.grid, width, height), encoding: "grid" };
  throw new Error("未対応の衝突JSON encodingです");
}

export function collisionFromRgba(rgba, width, height, threshold = 128) {
  const { size } = dimensions(width, height);
  if (!rgba || rgba.length !== size * 4) throw new Error("PNG RGBAサイズが一致しません");
  const grid = new Uint8Array(size);
  for (let index = 0; index < size; index++) {
    const red = rgba[index * 4];
    const green = rgba[index * 4 + 1];
    const blue = rgba[index * 4 + 2];
    const alpha = rgba[index * 4 + 3];
    const luma = (red * 299 + green * 587 + blue * 114) / 1000;
    grid[index] = alpha >= 128 && luma >= threshold ? 0 : 1;
  }
  return { width, height, grid, encoding: "png" };
}

export function regionIdsFromRgba(rgba, width, height, maximum = 1024) {
  const { size } = dimensions(width, height, maximum);
  if (!rgba || rgba.length !== size * 4) throw new Error("region PNG RGBAサイズが一致しません");
  const grid = new Uint8Array(size);
  for (let index = 0; index < size; index++) {
    const red = rgba[index * 4];
    const green = rgba[index * 4 + 1];
    const blue = rgba[index * 4 + 2];
    const alpha = rgba[index * 4 + 3];
    if (alpha !== 255 || red !== green || red !== blue) throw new Error("region mapは不透明グレースケールPNGが必要です");
    grid[index] = red;
  }
  return { width, height, grid, encoding: "region-png-v1" };
}

async function decodePngRgba(bytes, maximum) {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") throw new Error("この環境では衝突PNGをデコードできません");
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  try {
    dimensions(bitmap.width, bitmap.height, maximum);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = false;
    context.drawImage(bitmap, 0, 0);
    return { width: bitmap.width, height: bitmap.height, rgba: context.getImageData(0, 0, bitmap.width, bitmap.height).data };
  } finally {
    bitmap.close();
  }
}

export async function decodeCollisionPng(bytes, { maximum = 1024, threshold = 128 } = {}) {
  const decoded = await decodePngRgba(bytes, maximum);
  return collisionFromRgba(decoded.rgba, decoded.width, decoded.height, threshold);
}

export async function decodeRegionPng(bytes, { maximum = 1024 } = {}) {
  const decoded = await decodePngRgba(bytes, maximum);
  return regionIdsFromRgba(decoded.rgba, decoded.width, decoded.height, maximum);
}

export function validateFixedImageDimensions({ width, height, pixelsPerTile, imageWidth, imageHeight }) {
  const expectedWidth = Math.floor(Number(width) || 0) * Math.floor(Number(pixelsPerTile) || 0);
  const expectedHeight = Math.floor(Number(height) || 0) * Math.floor(Number(pixelsPerTile) || 0);
  if (expectedWidth !== imageWidth || expectedHeight !== imageHeight) throw new Error(`固定画像寸法は${expectedWidth}×${expectedHeight}pxが必要です`);
  return true;
}
