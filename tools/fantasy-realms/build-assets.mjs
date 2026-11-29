import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { BLOB47_MASKS } from "../../src/visual3/autotile.js";
import { encodeCollisionBinary } from "../../src/editor3/collision-codec.js";
import { REALMS, realmCards } from "../../mods/fantasy-realms/world-cards.mjs";
import {
  ATLAS_LAYOUT, assertRealmReviewApproved, registryEntryForRealm, sha256File, validateAuthoringManifest, writeAtlasMeta
} from "../tile-atlas-policy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ART_ROOT = path.join(ROOT, "art", "fantasy-realms");
const OUTPUT_ROOT = path.join(ROOT, "generated", "fantasy-realms");
const ROLES = ["fringe", "threshold", "wound", "heart", "echo", "afterglow"];

function pixelIndex(image, x, y) {
  return (Math.max(0, Math.min(image.height - 1, y)) * image.width + Math.max(0, Math.min(image.width - 1, x))) * 4;
}

function sourcePixel(source, x, y) {
  const index = pixelIndex(source, ((x % source.width) + source.width) % source.width, ((y % source.height) + source.height) % source.height);
  return [source.data[index], source.data[index + 1], source.data[index + 2], source.data[index + 3]];
}

function put(image, x, y, color, alpha = color[3] ?? 255) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const index = (y * image.width + x) * 4;
  const amount = alpha / 255;
  image.data[index] = Math.round(color[0] * amount + image.data[index] * (1 - amount));
  image.data[index + 1] = Math.round(color[1] * amount + image.data[index + 1] * (1 - amount));
  image.data[index + 2] = Math.round(color[2] * amount + image.data[index + 2] * (1 - amount));
  image.data[index + 3] = Math.max(image.data[index + 3], alpha);
}

function circle(image, cx, cy, radius, color, alpha = 255, inner = 0) {
  const r2 = radius * radius;
  const i2 = inner * inner;
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
    const distance = (x - cx) ** 2 + (y - cy) ** 2;
    if (distance <= r2 && distance >= i2) put(image, x, y, color, alpha);
  }
}

function line(image, x0, y0, x1, y1, width, color, alpha = 255) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    circle(image, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, width / 2, color, alpha);
  }
}

function tint(color, factor, shift = [0, 0, 0]) {
  return [0, 1, 2].map(index => Math.max(0, Math.min(255, Math.round(color[index] * factor + shift[index]))));
}

function sampleColor(source, seed) {
  const x = (seed * 977 + 137) % source.width;
  const y = (seed * 577 + 89) % source.height;
  return sourcePixel(source, x, y);
}

function cropPixel(source, crop, x, y) {
  const wrappedX = ((Math.floor(x) % crop.width) + crop.width) % crop.width;
  const wrappedY = ((Math.floor(y) % crop.height) + crop.height) % crop.height;
  return sourcePixel(source, crop.x + wrappedX, crop.y + wrappedY);
}

function blendPair(image, x1, y1, x2, y2, weight) {
  const first = pixelIndex(image, x1, y1);
  const second = pixelIndex(image, x2, y2);
  for (let channel = 0; channel < 3; channel += 1) {
    const average = (image.data[first + channel] + image.data[second + channel]) / 2;
    image.data[first + channel] = Math.round(image.data[first + channel] * (1 - weight) + average * weight);
    image.data[second + channel] = Math.round(image.data[second + channel] * (1 - weight) + average * weight);
  }
}

function makePeriodic(tile, band = 7) {
  for (let inset = 0; inset < band; inset += 1) {
    const weight = 1 - inset / band;
    for (let y = 0; y < tile.height; y += 1) blendPair(tile, inset, y, tile.width - 1 - inset, y, weight);
    for (let x = 0; x < tile.width; x += 1) blendPair(tile, x, inset, x, tile.height - 1 - inset, weight);
  }
  return tile;
}

function materialTile(source, crop, seed, { wall = false } = {}) {
  const tile = new PNG({ width: ATLAS_LAYOUT.tileWidth, height: ATLAS_LAYOUT.tileHeight });
  const scale = Math.max(1, Math.min(crop.width, crop.height) / 112);
  const offsetX = (seed * 131 + 37) % crop.width;
  const offsetY = (seed * 197 + 71) % crop.height;
  for (let y = 0; y < tile.height; y += 1) for (let x = 0; x < tile.width; x += 1) {
    const sampled = cropPixel(source, crop, offsetX + x * scale, offsetY + y * scale);
    const microVariation = 0.965 + ((x * 5 + y * 3 + seed) % 7) * .006;
    const factor = (wall ? .76 : .92) * microVariation;
    const index = (y * tile.width + x) * 4;
    tile.data[index] = Math.round(sampled[0] * factor);
    tile.data[index + 1] = Math.round(sampled[1] * factor);
    tile.data[index + 2] = Math.round(sampled[2] * factor);
    tile.data[index + 3] = 255;
  }
  return makePeriodic(tile);
}

function overlayBand(tile, side, width, color, peakAlpha) {
  for (let depth = 0; depth < width; depth += 1) {
    const alpha = Math.round(peakAlpha * (1 - depth / width));
    if (side === "north") for (let x = 0; x < tile.width; x += 1) put(tile, x, depth, color, alpha);
    if (side === "east") for (let y = 0; y < tile.height; y += 1) put(tile, tile.width - 1 - depth, y, color, alpha);
    if (side === "south") for (let x = 0; x < tile.width; x += 1) put(tile, x, tile.height - 1 - depth, color, alpha);
    if (side === "west") for (let y = 0; y < tile.height; y += 1) put(tile, depth, y, color, alpha);
  }
}

function wallTile(base, mask) {
  const tile = PNG.sync.read(PNG.sync.write(base));
  let total = [0, 0, 0];
  for (let index = 0; index < tile.data.length; index += 4) for (let channel = 0; channel < 3; channel += 1) total[channel] += tile.data[index + channel];
  const pixels = tile.width * tile.height;
  const average = total.map(value => Math.round(value / pixels));
  const highlight = tint(average, 1.35, [12, 12, 12]);
  const shadow = tint(average, .24);
  if (!(mask & 1)) overlayBand(tile, "north", 6, highlight, 150);
  if (!(mask & 4)) overlayBand(tile, "east", 7, shadow, 190);
  if (!(mask & 16)) overlayBand(tile, "south", 8, shadow, 225);
  if (!(mask & 64)) overlayBand(tile, "west", 6, highlight, 105);
  const cornerSpecs = [
    [1, 4, 2, tile.width - 4, 3],
    [4, 16, 8, tile.width - 4, tile.height - 4],
    [16, 64, 32, 3, tile.height - 4],
    [64, 1, 128, 3, 3]
  ];
  for (const [first, second, diagonal, x, y] of cornerSpecs) if ((mask & first) && (mask & second) && !(mask & diagonal)) circle(tile, x, y, 5, shadow, 145);
  return tile;
}

function placeAtlasTile(atlas, tile, tileIndex) {
  const slotX = tileIndex % 40 * 50 + 1;
  const slotY = Math.floor(tileIndex / 40) * 50 + 1;
  for (let y = -1; y <= 48; y++) for (let x = -1; x <= 48; x++) {
    const sx = Math.max(0, Math.min(47, x));
    const sy = Math.max(0, Math.min(47, y));
    const source = (sy * 48 + sx) * 4;
    const target = ((slotY + y) * atlas.width + slotX + x) * 4;
    atlas.data[target] = tile.data[source]; atlas.data[target + 1] = tile.data[source + 1];
    atlas.data[target + 2] = tile.data[source + 2]; atlas.data[target + 3] = 255;
  }
}

async function buildAtlasFromAuthoring(manifestFile, validation) {
  const { manifest } = validation;
  const atlas = new PNG({ width: ATLAS_LAYOUT.width, height: ATLAS_LAYOUT.height });
  const manifestDir = path.dirname(manifestFile);
  const sources = new Map();
  for (const family of manifest.families) {
    if (!sources.has(family.source.path)) sources.set(family.source.path, PNG.sync.read(await readFile(path.resolve(manifestDir, family.source.path))));
  }
  for (const family of manifest.families.filter(value => value.kind === "floor").sort((a, b) => a.slot - b.slot)) {
    const source = sources.get(family.source.path);
    for (let variation = 0; variation < ATLAS_LAYOUT.floorVariations; variation += 1) {
      placeAtlasTile(atlas, materialTile(source, family.source.crop, family.slot * 17 + variation * 23), family.slot * ATLAS_LAYOUT.floorVariations + variation);
    }
  }
  for (const family of manifest.families.filter(value => value.kind === "wall").sort((a, b) => a.slot - b.slot)) {
    const source = sources.get(family.source.path);
    const base = materialTile(source, family.source.crop, 2000 + family.slot * 29, { wall: true });
    for (let maskIndex = 0; maskIndex < ATLAS_LAYOUT.wallMasks; maskIndex += 1) {
      const tileIndex = ATLAS_LAYOUT.floorFamilies * ATLAS_LAYOUT.floorVariations + family.slot * ATLAS_LAYOUT.wallMasks + maskIndex;
      placeAtlasTile(atlas, wallTile(base, BLOB47_MASKS[maskIndex]), tileIndex);
    }
  }
  return atlas;
}

async function buildGovernedAtlas(realmId, packRoot) {
  const entry = await registryEntryForRealm(realmId);
  if (!entry) throw new Error(`${realmId}: tile atlas registry entry is missing`);
  const output = path.join(packRoot, "assets", "tiles", "atlas.png");
  if (entry.policy !== "authoring-required") {
    await access(output);
    return { mode: entry.policy, output, meta: null };
  }
  const manifestFile = path.resolve(ROOT, entry.authoring);
  const validation = await validateAuthoringManifest(manifestFile);
  if (!validation.ok) throw new Error(`${realmId}: ${validation.errors.join("; ")}`);
  const atlas = await buildAtlasFromAuthoring(manifestFile, validation);
  await writePng(output, atlas);
  const atlasSha256 = await sha256File(output);
  const metaFile = path.join(packRoot, "assets", "tiles", "atlas.meta.json");
  let derivedTileReviewStatus = "pending";
  try {
    await assertRealmReviewApproved(realmId, { requireUser: false });
    derivedTileReviewStatus = "accepted";
  } catch {
    // Preview builds remain available before review or after any hash-changing edit.
  }
  const meta = await writeAtlasMeta(metaFile, validation.manifest, {
    manifestSha256: validation.manifestSha256,
    atlasSha256,
    derivedTileReviewStatus
  });
  return { mode: "authoring", output, meta, manifestSha256: validation.manifestSha256, atlasSha256 };
}

function buildPropSheet(source, roleIndex) {
  const sheet = new PNG({ width: 48 * 12, height: 48 });
  for (let frame = 0; frame < 12; frame++) {
    const ox = frame * 48;
    const primary = sampleColor(source, roleIndex * 31 + frame * 7);
    const secondary = tint(sampleColor(source, roleIndex * 43 + frame * 11 + 3), 1.15, [8, 8, 8]);
    circle(sheet, ox + 24, 40, 7, [8, 10, 14], 90);
    if (frame % 4 === 0) {
      line(sheet, ox + 24, 41, ox + 24, 18, 5, tint(primary, .55));
      circle(sheet, ox + 24, 14, 10, secondary, 235);
    } else if (frame % 4 === 1) {
      circle(sheet, ox + 24, 29, 12, tint(primary, .7), 240, 8);
      circle(sheet, ox + 24, 29, 4, secondary, 245);
    } else if (frame % 4 === 2) {
      line(sheet, ox + 14, 38, ox + 24, 15, 4, tint(primary, .6));
      line(sheet, ox + 34, 38, ox + 24, 15, 4, tint(primary, .6));
      circle(sheet, ox + 24, 13, 6, secondary, 240);
    } else {
      for (let petal = 0; petal < 6; petal++) {
        const angle = petal / 6 * Math.PI * 2;
        circle(sheet, ox + 24 + Math.cos(angle) * 9, 25 + Math.sin(angle) * 7, 5, primary, 230);
      }
      circle(sheet, ox + 24, 25, 4, secondary, 255);
    }
  }
  return sheet;
}

function buildLandmarks(source, frames, size, regional = false) {
  const sheet = new PNG({ width: frames * size, height: size });
  for (let frame = 0; frame < frames; frame++) {
    const ox = frame * size;
    const color = sampleColor(source, 400 + frame * 17);
    const glow = tint(color, 1.3, [18, 18, 18]);
    circle(sheet, ox + size / 2, size * .86, size * .12, [4, 6, 10], 90);
    if (regional) {
      line(sheet, ox + size * .5, size * .82, ox + size * .5, size * .28, size * .08, tint(color, .55));
      circle(sheet, ox + size * .5, size * .24, size * .16, glow, 235, size * .11);
    } else {
      circle(sheet, ox + size * .5, size * .46, size * .32, tint(color, .55), 255, size * .25);
      circle(sheet, ox + size * .5, size * .46, size * .21, glow, 225, size * .18);
      for (let ray = 0; ray < 8; ray++) {
        const angle = ray / 8 * Math.PI * 2;
        line(sheet, ox + size * .5 + Math.cos(angle) * size * .18, size * .46 + Math.sin(angle) * size * .18,
          ox + size * .5 + Math.cos(angle) * size * .29, size * .46 + Math.sin(angle) * size * .29, size * .025, glow, 210);
      }
    }
  }
  return sheet;
}

function buildParticle(source, index) {
  const image = new PNG({ width: 32, height: 32 });
  const color = tint(sampleColor(source, 700 + index * 13), 1.35, [10, 10, 10]);
  for (let radius = 9; radius >= 1; radius--) circle(image, 16, 16, radius, color, Math.round(18 + (9 - radius) * 22));
  return image;
}

function resampledBackground(source, roleIndex) {
  const image = new PNG({ width: 1280, height: 720 });
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const sx = Math.floor(x / image.width * source.width + roleIndex * 83) % source.width;
    const sy = Math.floor(y / image.height * source.height + roleIndex * 47) % source.height;
    const sampled = sourcePixel(source, sx, sy);
    const factor = .62 + roleIndex * .045 + y / image.height * .18;
    const index = (y * image.width + x) * 4;
    image.data[index] = sampled[0] * factor; image.data[index + 1] = sampled[1] * factor;
    image.data[index + 2] = sampled[2] * factor; image.data[index + 3] = 255;
  }
  return image;
}

function buildForeground(source, index) {
  const image = new PNG({ width: 1280, height: 720 });
  const color = tint(sampleColor(source, 900 + index * 29), .32);
  for (let branch = 0; branch < 18; branch++) {
    const fromLeft = branch % 2 === 0;
    const x0 = fromLeft ? -20 : 1300;
    const x1 = fromLeft ? 130 + branch * 9 : 1150 - branch * 9;
    const y0 = branch % 3 * 70;
    const y1 = 120 + branch * 18;
    line(image, x0, y0, x1, y1, 12 + branch % 5 * 3, color, 135);
  }
  return image;
}

function fixedMaps(source) {
  const width = 96, height = 72, pixelsPerTile = 24;
  const collision = new Uint8Array(width * height);
  const regions = new PNG({ width, height });
  const luminance = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let total = 0;
    let samples = 0;
    for (const offsetY of [-.32, 0, .32]) for (const offsetX of [-.32, 0, .32]) {
      const sx = Math.max(0, Math.min(source.width - 1, Math.floor((x + .5 + offsetX) / width * source.width)));
      const sy = Math.max(0, Math.min(source.height - 1, Math.floor((y + .5 + offsetY) / height * source.height)));
      const color = sourcePixel(source, sx, sy);
      total += color[0] * .2126 + color[1] * .7152 + color[2] * .0722;
      samples += 1;
    }
    luminance[y * width + x] = total / samples;
  }
  const sortedLuminance = [...luminance].sort((left, right) => left - right);
  const blockerThreshold = sortedLuminance[Math.floor(sortedLuminance.length * .34)];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = x - width / 2, dy = y - height / 2;
    const distance = Math.hypot(dx, dy);
    const onRoad = Math.abs(dx) < 4 || Math.abs(dy) < 4 || Math.abs(distance - 22) < 3
      || Math.abs(dx - dy) < 2.5 || Math.abs(dx + dy) < 2.5;
    const atBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    const entrance = (x === 0 || x === width - 1) ? Math.abs(dy) < 4 : (y === 0 || y === height - 1) && Math.abs(dx) < 4;
    const wall = (atBorder && !entrance) || (!onRoad && luminance[y * width + x] <= blockerThreshold);
    collision[y * width + x] = wall ? 1 : 0;
    const biomeIndex = distance < 15 ? 3 : Math.abs(dx - dy * .55) < 6 ? 2 : distance < 29 ? 1 : distance > 39 ? 4 : 0;
    // Fixed region maps reserve 0 for the fixedMap's default Visual Scene.
    // Values 1..5 address biomeTable[0..4] exactly as the MOD 3.0.1 contract specifies.
    const region = distance > 44 || x < 3 || y < 3 || x >= width - 3 || y >= height - 3 ? 0 : biomeIndex + 1;
    const offset = (y * width + x) * 4;
    regions.data[offset] = region; regions.data[offset + 1] = region; regions.data[offset + 2] = region; regions.data[offset + 3] = 255;
  }
  for (let pass = 0; pass < 16; pass += 1) {
    const previous = collision.slice();
    let changed = false;
    for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      if (!previous[index]) continue;
      const neighbors = previous[index - 1] + previous[index + 1] + previous[index - width] + previous[index + width];
      if (neighbors <= 1) { collision[index] = 0; changed = true; }
    }
    if (!changed) break;
  }
  const base = new PNG({ width: width * pixelsPerTile, height: height * pixelsPerTile });
  const foreground = new PNG({ width: base.width, height: base.height });
  for (let y = 0; y < base.height; y++) for (let x = 0; x < base.width; x++) {
    const cellX = Math.floor(x / pixelsPerTile), cellY = Math.floor(y / pixelsPerTile);
    const sourceColor = sourcePixel(source, Math.floor(x / base.width * source.width), Math.floor(y / base.height * source.height));
    const localX = x % pixelsPerTile;
    const localY = y % pixelsPerTile;
    const edgeSoftening = Math.min(localX, localY, pixelsPerTile - 1 - localX, pixelsPerTile - 1 - localY) / (pixelsPerTile / 2);
    const collisionShade = .74 + Math.max(0, Math.min(1, edgeSoftening)) * .035;
    const floorShade = .87 + regions.data[(cellY * width + cellX) * 4] * .018;
    const factor = collision[cellY * width + cellX] ? collisionShade : floorShade;
    const offset = (y * base.width + x) * 4;
    base.data[offset] = sourceColor[0] * factor; base.data[offset + 1] = sourceColor[1] * factor;
    base.data[offset + 2] = sourceColor[2] * factor; base.data[offset + 3] = 255;
  }
  const gateColor = tint(sampleColor(source, 1200), 1.3, [12, 12, 12]);
  circle(foreground, base.width / 2, base.height / 2, 300, gateColor, 150, 260);
  return { collision, regions, base, foreground, width, height };
}

async function writePng(file, image) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, PNG.sync.write(image));
}

export async function buildRealmAssets(realmId) {
  const realm = REALMS.find(value => value.id === realmId);
  if (!realm) throw new Error(`未知のrealmです: ${realmId}`);
  const anchorPath = path.join(ART_ROOT, realm.id, "style-anchor.png");
  await access(anchorPath);
  const source = PNG.sync.read(await readFile(anchorPath));
  const fixedSourcePath = path.join(ART_ROOT, realm.id, "fixed-map.png");
  let fixedSource = source;
  try { fixedSource = PNG.sync.read(await readFile(fixedSourcePath)); } catch (error) { if (error?.code !== "ENOENT") throw error; }
  const packRoot = path.join(OUTPUT_ROOT, `fantasy-${realm.id}`);
  const governedAtlas = await buildGovernedAtlas(realm.id, packRoot);
  for (let index = 0; index < ROLES.length; index++) {
    await writePng(path.join(packRoot, "assets", "props", `${ROLES[index]}.png`), buildPropSheet(source, index));
    await writePng(path.join(packRoot, "assets", "backgrounds", `${ROLES[index]}.png`), resampledBackground(source, index));
  }
  for (let index = 0; index < 3; index++) await writePng(path.join(packRoot, "assets", "foregrounds", `foreground-${index + 1}.png`), buildForeground(source, index));
  await writePng(path.join(packRoot, "assets", "landmarks", "origin.png"), buildLandmarks(source, 6, 144));
  await writePng(path.join(packRoot, "assets", "landmarks", "regional.png"), buildLandmarks(source, 12, 96, true));
  await writePng(path.join(packRoot, "assets", "animations", "ambient.png"), buildPropSheet(source, 7));
  for (let index = 0; index < 10; index++) await writePng(path.join(packRoot, "assets", "particles", `particle-${index + 1}.png`), buildParticle(source, index));
  const fixedCard = realmCards(realm.id).find(card => card.fixed);
  const fixed = fixedMaps(fixedSource);
  await writePng(path.join(packRoot, "assets", "maps", `${fixedCard.id}-base.png`), fixed.base);
  await writePng(path.join(packRoot, "assets", "maps", `${fixedCard.id}-foreground.png`), fixed.foreground);
  await writePng(path.join(packRoot, "maps", `${fixedCard.id}-regions.png`), fixed.regions);
  await mkdir(path.join(packRoot, "maps"), { recursive: true });
  await writeFile(path.join(packRoot, "maps", `${fixedCard.id}-collision.bin`), encodeCollisionBinary({ width: fixed.width, height: fixed.height, grid: fixed.collision }));
  return { realm: realm.id, atlasTiles: 896, atlasMode: governedAtlas.mode, staticProps: 72, animations: 8, particles: 10, backgrounds: 6, foregrounds: 3, fixedMaps: 1 };
}

export async function buildRealmFixedAssets(realmId) {
  const realm = REALMS.find(value => value.id === realmId);
  if (!realm) throw new Error(`未知のrealmです: ${realmId}`);
  const anchorPath = path.join(ART_ROOT, realm.id, "style-anchor.png");
  const fixedSourcePath = path.join(ART_ROOT, realm.id, "fixed-map.png");
  let fixedSource = PNG.sync.read(await readFile(anchorPath));
  try { fixedSource = PNG.sync.read(await readFile(fixedSourcePath)); } catch (error) { if (error?.code !== "ENOENT") throw error; }
  const packRoot = path.join(OUTPUT_ROOT, `fantasy-${realm.id}`);
  const fixedCard = realmCards(realm.id).find(card => card.fixed);
  const fixed = fixedMaps(fixedSource);
  await writePng(path.join(packRoot, "assets", "maps", `${fixedCard.id}-base.png`), fixed.base);
  await writePng(path.join(packRoot, "assets", "maps", `${fixedCard.id}-foreground.png`), fixed.foreground);
  await writePng(path.join(packRoot, "maps", `${fixedCard.id}-regions.png`), fixed.regions);
  await mkdir(path.join(packRoot, "maps"), { recursive: true });
  await writeFile(path.join(packRoot, "maps", `${fixedCard.id}-collision.bin`), encodeCollisionBinary({ width: fixed.width, height: fixed.height, grid: fixed.collision }));
  return { realm: realm.id, fixedMaps: 1, regionIds: [0, 1, 2, 3, 4, 5] };
}

export async function buildAvailableRealmAssets() {
  const results = [];
  for (const realm of REALMS) {
    try { results.push(await buildRealmAssets(realm.id)); }
    catch (error) { if (error?.code !== "ENOENT") throw error; }
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const requested = process.argv.find(value => value.startsWith("--realm="))?.split("=")[1];
  const fixedOnly = process.argv.includes("--fixed-only");
  const results = requested
    ? [fixedOnly ? await buildRealmFixedAssets(requested) : await buildRealmAssets(requested)]
    : fixedOnly ? await Promise.all(REALMS.map(realm => buildRealmFixedAssets(realm.id))) : await buildAvailableRealmAssets();
  console.log(JSON.stringify(results, null, 2));
}
