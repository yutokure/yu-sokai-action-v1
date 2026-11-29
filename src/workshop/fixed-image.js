import "../localization/ja-workshop-scene.js";
import { t } from "../localization/index.js";
import { decodeFixedImage, fixedImageFileInfo } from "../editor3/fixed-image-files.js";
import { validateFixedImageDimensions } from "../editor3/collision-codec.js";
import { findNearestFloor } from "../generator.js";
import { MOD3_LIMITS } from "../mods3/constants.js";
import { sha256Hex } from "../mods3/hash.js";
import { createMapFragment, finalizeMapFragment, setFragmentCollision } from "../worldgen3/map-fragment.js";
import { assertWorkshopInboxFile } from "./file-inbox.js";
import { MAX_SCENE_EDGE, sceneFixedPassabilityCandidate, sceneFixedPassabilityEdit, sceneHasFixedImage,
  validateSceneDocument } from "./scene.js";

const IMAGE_EXTENSIONS = new Map([["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"]]);
const IMAGE_LIMITS = MOD3_LIMITS.normal;
const normalizedAssets = new WeakSet();
const decodedImages = new Map();

function encodeImageBytes(bytes) {
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 16384)));
  }
  return btoa(chunks.join(""));
}

export function workshopImageBytes(asset) {
  if (typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(asset.data);
  const binary = atob(asset.data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function normalizeImage(asset) {
  if (normalizedAssets.has(asset)) return asset;
  const { id, mime, width, height, data } = asset ?? {};
  if (!IMAGE_EXTENSIONS.has(mime) || typeof id !== "string" || !/^[a-f0-9]{64}$/u.test(id)
      || typeof data !== "string" || !data || data.length > 4 * Math.ceil(IMAGE_LIMITS.imageBytes / 3)
      || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(data)
      || [width, height].some(edge => !Number.isSafeInteger(edge) || edge < 1 || edge > IMAGE_LIMITS.imageDimension)) {
    throw new Error(t("workshop-scene.fixed-image.corrupt-image"));
  }
  const result = Object.freeze({ id, mime, width, height, data });
  normalizedAssets.add(result);
  return result;
}

function rememberImage(asset, image) {
  const key = asset.id;
  decodedImages.delete(key);
  decodedImages.set(key, typeof WeakRef === "function"
    ? { asset: new WeakRef(asset), image: new WeakRef(image) } : { asset, image });
  if (decodedImages.size > 4) decodedImages.delete(decodedImages.keys().next().value);
  return image;
}

export function peekWorkshopImage(asset) {
  if (!asset) return null;
  const entry = decodedImages.get(asset.id);
  const cached = entry?.asset?.deref ? entry.asset.deref() : entry?.asset;
  if (!cached || cached.width !== asset.width || cached.height !== asset.height
      || cached.mime !== asset.mime || cached.data !== asset.data) return null;
  return (entry.image.deref ? entry.image.deref() : entry.image) ?? null;
}

export async function readWorkshopImage(file) {
  assertWorkshopInboxFile(file, "fixed-image");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { mime } = fixedImageFileInfo(bytes, file.name);
  const image = await decodeFixedImage(bytes, file.name);
  const id = await sha256Hex(bytes);
  const asset = normalizeImage({ id, mime, width: image.naturalWidth, height: image.naturalHeight, data: encodeImageBytes(bytes) });
  rememberImage(asset, image);
  return asset;
}

export async function decodeWorkshopImage(asset) {
  const existing = peekWorkshopImage(asset);
  if (existing) return rememberImage(asset, existing);
  const bytes = workshopImageBytes(asset);
  if (bytes.length > IMAGE_LIMITS.imageBytes || await sha256Hex(bytes) !== asset.id) throw new Error(t("workshop-scene.fixed-image.corrupt-image"));
  const name = `image.${IMAGE_EXTENSIONS.get(asset.mime)}`;
  const image = await decodeFixedImage(bytes, name);
  if (image.naturalWidth !== asset.width || image.naturalHeight !== asset.height) throw new Error(t("workshop-scene.fixed-image.image-dimensions"));
  return rememberImage(asset, image);
}

export async function prepareWorkshopFixedImages(document, { signal } = {}) {
  signal?.throwIfAborted();
  if (document?.fixedImage) {
    await Promise.all(workshopImageAssets(document).map(decodeWorkshopImage));
    signal?.throwIfAborted();
  }
  return document;
}

export function workshopImageAssets(document) {
  const { base, foreground } = document?.fixedImage ?? {};
  return base ? [base, ...(foreground && foreground.id !== base.id ? [foreground] : [])] : [];
}

export function hydrateWorkshopFixedImage(image, imageData) {
  const hydrate = asset => {
    if (!imageData.has(asset.id)) throw new Error(t("workshop-scene.fixed-image.asset-unavailable"));
    return { ...asset, data: imageData.get(asset.id) };
  };
  return { ...image, base: hydrate(image.base), ...(image.foreground && { foreground: hydrate(image.foreground) }) };
}

function imageBounds(image, pixelsPerTile) {
  return {
    width: Math.max(3, Math.ceil(image.width / pixelsPerTile)),
    height: Math.max(3, Math.ceil(image.height / pixelsPerTile))
  };
}

export function workshopFixedImageBounds({ base, pixelsPerTile }) {
  return imageBounds(base, pixelsPerTile);
}

export function workshopFixedPixelSizes(image) {
  return Array.from({ length: 128 }, (_, index) => index + 1).filter(size => {
    const { width, height } = imageBounds(image, size);
    return Math.max(width, height) <= MAX_SCENE_EDGE;
  });
}

export function preferredWorkshopPixelSize(image) {
  const desired = Math.max(1, Math.round(Math.max(image.width, image.height) / 64));
  const candidates = workshopFixedPixelSizes(image);
  const compare = size => Math.abs(size - desired) + Number(image.width % size !== 0 || image.height % size !== 0) * 2;
  return candidates.reduce((best, size) => compare(size) < compare(best) ? size : best, candidates[0]);
}

export function createWorkshopFixedImage({ base, foreground, pixelsPerTile = preferredWorkshopPixelSize(base) }) {
  return normalizeWorkshopFixedImage({ base, foreground, pixelsPerTile }, imageBounds(base, pixelsPerTile));
}

export function normalizeWorkshopFixedImage(fixedImage, bounds) {
  if (!fixedImage) return undefined;
  const { pixelsPerTile } = fixedImage;
  const base = normalizeImage(fixedImage.base);
  const foreground = fixedImage.foreground ? normalizeImage(fixedImage.foreground) : null;
  if (!Number.isSafeInteger(pixelsPerTile) || pixelsPerTile < 1 || pixelsPerTile > 128) throw new Error(t("workshop-scene.fixed-image.pixels-per-tile"));
  const { width, height } = imageBounds(base, pixelsPerTile);
  if (bounds.width !== width || bounds.height !== height || width > MAX_SCENE_EDGE || height > MAX_SCENE_EDGE) {
    throw new Error(t("workshop-scene.fixed-image.different-tile-count"));
  }
  if (foreground) {
    validateFixedImageDimensions({ width: base.width, height: base.height, pixelsPerTile: 1,
      imageWidth: foreground.width, imageHeight: foreground.height });
    if (base.id === foreground.id && (base.mime !== foreground.mime || base.data !== foreground.data)) {
      throw new Error(t("workshop-scene.fixed-image.corrupt-reference"));
    }
  }
  return Object.freeze({ base, ...(foreground && { foreground }), pixelsPerTile });
}

function assertGridSize(data, { width, height }, label) {
  if (data && (data.width !== width || data.height !== height || data.grid?.length !== width * height)) {
    throw new Error(t("workshop-scene.fixed-image.grid-size", { label, width: String(width), height: String(height) }));
  }
}

function isEdge(x, y, width, height) {
  return x === 0 || y === 0 || x === width - 1 || y === height - 1;
}

export function workshopFixedImagePatch(document, fixedImage, { collision, region, initial = "keep" } = {}) {
  const { width, height } = workshopFixedImageBounds(fixedImage);
  fixedImage = normalizeWorkshopFixedImage(fixedImage, { width, height });
  assertGridSize(collision, { width, height }, t("workshop-scene.fixed-image.collision-label"));
  assertGridSize(region, { width, height }, t("workshop-scene.fixed-image.regions-label"));
  const previous = document?.terrain;
  const before = previous?.bounds ?? { x: 0, y: 0 };
  const sameSize = before.width === width && before.height === height;
  const keepCollision = initial === "keep" && sameSize && sceneHasFixedImage(document);
  if (keepCollision && document.fixedImage && !collision && region === undefined) return { fixedImage };
  const terrain = createMapFragment({ x: before.x, y: before.y, width, height }, sameSize ? previous : {
    objectBindings: previous?.objectBindings, decorationBindings: previous?.decorationBindings,
    ...(previous?.compatibility?.collisionSource && { compatibility: { collisionSource: previous.compatibility.collisionSource } })
  });
  if (!sameSize && previous) {
    for (let index = 0; index < previous.floorMask.length; index++) {
      const x = index % before.width, y = Math.floor(index / before.width);
      const occupied = previous.objectMap[index] || previous.objectCollisionMask[index] || previous.decorationMap[index];
      const protectedCell = previous.protectedRouteMask[index];
      if (!occupied && !protectedCell) continue;
      if (x >= width || y >= height) throw new Error(t("workshop-scene.fixed-image.placements-outside"));
      for (const name of ["objectMap", "objectCollisionMask", "decorationMap", "protectedRouteMask"]) {
        terrain[name][y * width + x] = previous[name][index];
      }
    }
  }
  const start = document?.spawn ?? { x: Math.floor(width / 2) + 0.5, y: Math.floor(height / 2) + 0.5 };
  const startX = Math.floor(start.x), startY = Math.floor(start.y);
  const closing = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    const blocked = Number(isEdge(x, y, width, height) || (collision ? Boolean(collision.grid[index])
      : keepCollision ? Boolean(previous.wallMask[index]) : initial === "blocked" && (x !== startX || y !== startY)));
    if (blocked && terrain.protectedRouteMask[index]) {
      throw Object.assign(new Error(t("workshop-scene.fixed-image.protected-route")), { position: { x: x + 0.5, y: y + 0.5 } });
    }
    if (blocked && (terrain.objectMap[index] || terrain.objectCollisionMask[index] || terrain.decorationMap[index])) {
      throw Object.assign(new Error(t("workshop-scene.fixed-image.blocked-placement")), { position: { x: x + 0.5, y: y + 0.5 } });
    }
    if (blocked && sameSize && !previous.wallMask[index]) closing.push({ x, y });
    setFragmentCollision(terrain, before.x + x, before.y + y, blocked);
    if (region !== undefined) terrain.biomeMap[index] = region?.grid[index] ?? 0;
  }
  if (closing.length) {
    const { error } = sceneFixedPassabilityCandidate(document, closing, 1);
    if (error) throw error;
  }
  const changedTerrain = finalizeMapFragment(terrain);
  if (!document) {
    const grid = Array.from({ length: height }, (_, y) => terrain.wallMask.subarray(y * width, (y + 1) * width));
    if (terrain.wallMask[startY * width + startX]) {
      if (!terrain.floorMask.some(Boolean)) throw new Error(t("workshop-scene.fixed-image.no-start"));
      const safe = findNearestFloor(grid, start.x, start.y);
      if (grid[Math.floor(safe.y)]?.[Math.floor(safe.x)] !== 0) throw new Error(t("workshop-scene.fixed-image.no-start"));
      return { fixedImage, terrain: changedTerrain, spawn: safe };
    }
    return { fixedImage, terrain: changedTerrain, spawn: start };
  }
  const patch = { fixedImage, terrain: changedTerrain };
  if (document.scene.tileAppearance) {
    const tileAppearance = Object.fromEntries(Object.entries(document.scene.tileAppearance).filter(([key]) => {
      const [x, y] = key.split(",").map(Number);
      return x < width && y < height;
    }));
    patch.scene = Object.freeze({ ...document.scene, tileAppearance: Object.freeze(tileAppearance) });
  }
  validateSceneDocument({ ...document, ...patch });
  return patch;
}

export function workshopCollisionFilePatch(document, decoded) {
  if (!sceneHasFixedImage(document)) throw new Error(t("workshop-scene.fixed-image.open-image-project"));
  if (!decoded) throw new Error(t("workshop-scene.fixed-image.select-collision"));
  const { width, height } = document.terrain.bounds;
  assertGridSize(decoded, { width, height }, t("workshop-scene.fixed-image.collision-label"));
  const cells = [[], []];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    const value = Number(Boolean(decoded.grid[index]));
    if (!isEdge(x, y, width, height) && value !== document.terrain.wallMask[index]) cells[value].push({ x, y });
  }
  let next = document;
  for (const collision of [0, 1]) {
    if (cells[collision].length) next = { ...next, ...sceneFixedPassabilityEdit(next, cells[collision], collision) };
  }
  validateSceneDocument(next);
  return next === document ? {} : { terrain: next.terrain };
}
