import { recipeRouteSampler } from "./recipe-exploration.js";
import { semanticTerrain, semanticFeatureSeed } from "./semantic-features.js";
import { applyObjectCollisionMask } from "../core-visuals/bindings.js";
import { combineSeed } from "../mods3/hash.js";
import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { createMapFragment, fragmentIndex, setFragmentBindings, setFragmentCollision } from "./map-fragment.js";

export const WORLDGEN_FAMILY_KINDS = Object.freeze([
  "openland-family", "forest-family", "cave-family", "hydrology-family", "highland-family", "structure-family",
  "archipelago-family", "basin-family", "coast-family", "road-network-family", "settlement-family",
  "city-family", "fortress-family", "temple-family", "ruin-family",
  "organic-family", "industrial-family", "crystal-family", "abstract-family", "liminal-family", "void-family",
  "skyland-family", "delta-family", "megastructure-family", "strata-family", "fractal-family", "infrastructure-family"
]);

const STANDARD_MATERIALS = "yu-standard-tiles:standard-materials";

function number(value, fallback, minimum = -Infinity, maximum = Infinity) {
  const candidate = Number(value);
  return Math.max(minimum, Math.min(maximum, Number.isFinite(candidate) ? candidate : fallback));
}

function integer(value, fallback, minimum = 1, maximum = 4096) {
  return Math.floor(number(value, fallback, minimum, maximum));
}

function mod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function hash01(seed, ...parts) {
  return (combineSeed(seed, ...parts) >>> 0) / 0x1_0000_0000;
}

function smoothstep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function valueNoise(seed, x, y, scale = 24) {
  const gx = Math.floor(x / scale), gy = Math.floor(y / scale);
  const tx = smoothstep(mod(x, scale) / scale), ty = smoothstep(mod(y, scale) / scale);
  const a = hash01(seed, gx, gy), b = hash01(seed, gx + 1, gy);
  const c = hash01(seed, gx, gy + 1), d = hash01(seed, gx + 1, gy + 1);
  const top = a + (b - a) * tx, bottom = c + (d - c) * tx;
  return top + (bottom - top) * ty;
}

function fractalNoise(seed, x, y, scale = 32) {
  return valueNoise(seed, x, y, scale) * .57
    + valueNoise(seed ^ 0x9e3779b9, x, y, Math.max(4, scale / 2)) * .29
    + valueNoise(seed ^ 0x85ebca6b, x, y, Math.max(3, scale / 4)) * .14;
}

function lineDistance(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

function protectedRoute(x, y, params) {
  const spacing = integer(params.routeSpacing, 64, 24, 192);
  const width = number(params.protectedRouteWidth, 1.35, .5, 4);
  const dx = Math.min(mod(x, spacing), spacing - mod(x, spacing));
  const dy = Math.min(mod(y, spacing), spacing - mod(y, spacing));
  return dx <= width || dy <= width;
}

function materialBinding(material) {
  return { materialSet: STANDARD_MATERIALS, material };
}

function configureBindings(fragment, params) {
  const floors = [params.floor || "surface-grass", params.secondaryFloor || params.floor || "surface-dirt", params.waterFloor || "surface-shallow-water"];
  const walls = [params.wall || "wall-earth-bank", params.secondaryWall || params.wall || "wall-cliff-rock", params.waterWall || "surface-deep-water-as-wall"];
  setFragmentBindings(fragment, "floor", Object.fromEntries(floors.map((material, index) => [index + 1, materialBinding(material)])));
  setFragmentBindings(fragment, "wall", Object.fromEntries(walls.map((material, index) => [index + 1, materialBinding(material)])));
  if (params.object) setFragmentBindings(fragment, "object", { 1: { asset: params.object, collision: params.objectCollision === "passable" ? "passable" : "blocking" } });
  if (params.decoration) setFragmentBindings(fragment, "decoration", { 1: { asset: params.decoration } });
}

function createFamilyFragment(context, params) {
  const fragment = createMapFragment(context.bounds);
  configureBindings(fragment, params);
  return fragment;
}

function paint(fragment, x, y, collision, { floor = 1, wall = 1, object = 0, decoration = 0, protectedCell = false } = {}) {
  const index = fragmentIndex(fragment, x, y);
  setFragmentCollision(fragment, x, y, collision);
  if (collision === 0) fragment.floorMaterialMap[index] = floor;
  else fragment.wallMaterialMap[index] = wall;
  fragment.objectMap[index] = object;
  fragment.decorationMap[index] = decoration;
  fragment.protectedRouteMask[index] = protectedCell ? 1 : 0;
}

function finalizeObjects(fragment) {
  if (fragment.objectBindings.some(Boolean)) applyObjectCollisionMask(fragment, { strictBounds: false });
  for (let index = 0; index < fragment.protectedRouteMask.length; index++) if (fragment.protectedRouteMask[index]) {
    fragment.objectMap[index] = 0;
    fragment.objectCollisionMask[index] = 0;
  }
  return fragment;
}

function openlandFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const obstacleCoverage = number(params.obstacleCoverage, .08, 0, .45);
  const patchScale = number(params.patchScale, 30, 8, 128);
  const objectDensity = number(params.objectDensity, .025, 0, .2);
  const parcelSize = integer(params.parcelSize, 0, 0, 64);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const noise = fractalNoise(seed, x, y, patchScale);
    const parcelEdge = parcelSize > 0 && (mod(x, parcelSize) <= 1 || mod(y, parcelSize) <= 1);
    const obstacleChance = obstacleCoverage * (.35 + noise * 1.3);
    const blocked = !route && !parcelEdge && hash01(seed, x, y, "terrain-obstacle") < obstacleChance;
    const floor = route && params.routeFloor ? 2 : parcelSize > 0 && !parcelEdge ? 2 : noise < .42 ? 1 : 2;
    const object = !blocked && !route && params.object && hash01(seed, x, y, "object") < objectDensity ? 1 : 0;
    const decoration = !blocked && !object && params.decoration && hash01(seed, x, y, "decor") < number(params.decorationDensity, .08, 0, .5) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor, wall: noise > .75 ? 2 : 1, object, decoration, protectedCell: route });
  }
  return finalizeObjects(fragment);
}

function forestFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const coverage = number(params.canopyCoverage, .46, .12, .78);
  const scale = number(params.clusterScale, 22, 8, 96);
  const gladeSpacing = integer(params.gladeSpacing, 42, 20, 96);
  const gladeRadius = number(params.gladeRadius, 8, 3, 20);
  const objectDensity = number(params.objectDensity, .035, 0, .12);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const cellX = Math.floor(x / gladeSpacing), cellY = Math.floor(y / gladeSpacing);
    let inGlade = false;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = (cellX + ox + .2 + hash01(seed, cellX + ox, cellY + oy, "gx") * .6) * gladeSpacing;
      const gy = (cellY + oy + .2 + hash01(seed, cellX + ox, cellY + oy, "gy") * .6) * gladeSpacing;
      if (Math.hypot(x - gx, y - gy) <= gladeRadius) inGlade = true;
    }
    const noise = fractalNoise(seed ^ 0x41f2, x, y, scale);
    const blocked = !route && !inGlade && noise > 1 - coverage;
    const object = !blocked && !route && !inGlade && params.object && hash01(seed, x, y, "tree") < objectDensity ? 1 : 0;
    const decoration = !blocked && !object && params.decoration && hash01(seed, x, y, "forest-decor") < number(params.decorationDensity, .12, 0, .6) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: noise < .45 ? 1 : 2, wall: noise > .72 ? 2 : 1, object, decoration, protectedCell: route });
  }
  return finalizeObjects(fragment);
}

function caveSite(seed, cellX, cellY, cellSize) {
  return {
    x: (cellX + .25 + hash01(seed, cellX, cellY, "site-x") * .5) * cellSize,
    y: (cellY + .25 + hash01(seed, cellX, cellY, "site-y") * .5) * cellSize,
    radius: cellSize * (.15 + hash01(seed, cellX, cellY, "radius") * .12)
  };
}

function caveFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const cellSize = integer(params.chamberSpacing, 34, 20, 72);
  const radiusScale = number(params.chamberRadiusScale, 1, .55, 1.8);
  const tunnelWidth = number(params.tunnelWidth, 2.1, .8, 6);
  const topology = String(params.topology || "organic");
  const roughness = number(params.roughness, .16, 0, .4);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const protectedCell = protectedRoute(x, y, params);
    const cellX = Math.floor(x / cellSize), cellY = Math.floor(y / cellSize);
    let floor = protectedCell;
    let nearest = Infinity;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const sx = cellX + ox, sy = cellY + oy;
      const site = caveSite(seed, sx, sy, cellSize);
      const distance = Math.hypot(x - site.x, y - site.y);
      nearest = Math.min(nearest, distance);
      if (distance <= site.radius * radiusScale) floor = true;
      const east = caveSite(seed, sx + 1, sy, cellSize), south = caveSite(seed, sx, sy + 1, cellSize);
      const parentEast = topology === "looping" || topology === "maze" || (combineSeed(seed, sx + 1, sy, "parent") & 1) === 0;
      const parentSouth = topology === "looping" || topology === "maze" || (combineSeed(seed, sx, sy + 1, "parent") & 1) === 1;
      const extra = topology === "looping" ? .7 : topology === "organic" ? .18 : .04;
      if ((parentEast || hash01(seed, sx, sy, "extra-e") < extra) && lineDistance(x, y, site.x, site.y, east.x, east.y) <= tunnelWidth) floor = true;
      if ((parentSouth || hash01(seed, sx, sy, "extra-s") < extra) && lineDistance(x, y, site.x, site.y, south.x, south.y) <= tunnelWidth) floor = true;
    }
    if (floor && !protectedCell && fractalNoise(seed ^ 0x91e1, x, y, 7) > 1 - roughness && nearest > tunnelWidth * 1.4) floor = false;
    let water = false;
    if (floor && !protectedCell && params.waterMode === "river") water = Math.abs(y - riverCenter(seed ^ 0x4117, x, params)) <= number(params.waterWidth, 2.5, 1, 8);
    if (floor && !protectedCell && params.waterMode === "lake") {
      const basin = number(params.lakeSpacing, 56, 28, 96);
      const bx = (Math.floor(x / basin) + .5) * basin, by = (Math.floor(y / basin) + .5) * basin;
      water = Math.hypot(x - bx, y - by) <= number(params.waterWidth, 7, 3, 16);
    }
    const decoration = floor && params.decoration && !protectedCell && hash01(seed, x, y, "cave-decor") < number(params.decorationDensity, .055, 0, .35) ? 1 : 0;
    paint(fragment, x, y, water ? 1 : floor ? 0 : 1, { floor: nearest < cellSize * .12 ? 2 : 1, wall: water ? 3 : 1, decoration, protectedCell });
  }
  return fragment;
}

function riverCenter(seed, coordinate, params) {
  const period = number(params.meanderPeriod, 86, 24, 256);
  const amplitude = number(params.meander, 13, 0, 40);
  return Math.sin(coordinate / period * Math.PI * 2 + valueNoise(seed, coordinate, 0, period) * Math.PI) * amplitude;
}

function hydrologyFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const width = number(params.waterWidth, 4, 1, 18);
  const bank = number(params.bankWidth, 2, 0, 8);
  const mode = String(params.topology || "river");
  const lakeSpacing = integer(params.lakeSpacing, 54, 24, 128);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    let waterDistance = Infinity;
    if (["river", "braided", "channels"].includes(mode)) {
      waterDistance = Math.abs(y - riverCenter(seed, x, params));
      if (mode === "braided") waterDistance = Math.min(waterDistance, Math.abs(y - riverCenter(seed ^ 0x7331, x, { ...params, meander: number(params.meander, 13) * .7 }) - width * 2.8));
      if (mode === "channels") waterDistance = Math.min(waterDistance, Math.abs(x - riverCenter(seed ^ 0x1771, y, params)));
    } else {
      const cx = Math.floor(x / lakeSpacing), cy = Math.floor(y / lakeSpacing);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const px = (cx + ox + .15 + hash01(seed, cx + ox, cy + oy, "lake-x") * .7) * lakeSpacing;
        const py = (cy + oy + .15 + hash01(seed, cx + ox, cy + oy, "lake-y") * .7) * lakeSpacing;
        const radius = lakeSpacing * (.12 + hash01(seed, cx + ox, cy + oy, "lake-r") * .14);
        waterDistance = Math.min(waterDistance, Math.hypot(x - px, y - py) - radius);
      }
    }
    const water = !route && waterDistance <= width;
    const nearBank = waterDistance <= width + bank;
    const object = !water && !route && params.object && hash01(seed, x, y, "water-object") < number(params.objectDensity, .006, 0, .1) ? 1 : 0;
    const decoration = !water && params.decoration && hash01(seed, x, y, "water-decor") < number(params.decorationDensity, .08, 0, .5) ? 1 : 0;
    paint(fragment, x, y, water ? 1 : 0, { floor: nearBank ? 2 : 1, wall: 3, object, decoration: object ? 0 : decoration, protectedCell: route });
  }
  return finalizeObjects(fragment);
}

function highlandFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const topology = String(params.topology || "ridges");
  const threshold = number(params.ridgeThreshold, .57, .25, .85);
  const passWidth = number(params.passWidth, 2.4, .8, 7);
  const ringRadius = number(params.ringRadius, 22, 6, 64);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const noise = fractalNoise(seed, x, y, number(params.ridgeScale, 38, 12, 128));
    let floor;
    if (topology === "canyon") {
      const center = riverCenter(seed, x, { ...params, meander: number(params.meander, 18) });
      floor = route || Math.abs(y - center) <= number(params.canyonWidth, 7, 2, 20) || Math.abs(y - center * .5 - 18) <= passWidth;
    } else if (topology === "caldera") {
      const localX = mod(x + 64, 128) - 64, localY = mod(y + 64, 128) - 64;
      const radial = Math.abs(Math.hypot(localX, localY) - ringRadius);
      floor = route || radial > number(params.ringWidth, 5, 2, 14) || Math.abs(localX) <= passWidth || Math.abs(localY) <= passWidth;
    } else {
      floor = route || noise < threshold;
    }
    const lava = !route && Boolean(params.lava) && floor && fractalNoise(seed ^ 0x7159, x, y, 25) > .63;
    const object = floor && !lava && !route && params.object && hash01(seed, x, y, "ridge-object") < number(params.objectDensity, .006, 0, .1) ? 1 : 0;
    const decoration = floor && !lava && params.decoration && hash01(seed, x, y, "ridge-decor") < number(params.decorationDensity, .04, 0, .3) ? 1 : 0;
    paint(fragment, x, y, lava ? 1 : floor ? 0 : 1, { floor: noise < .3 ? 2 : 1, wall: lava ? 3 : noise > .72 ? 2 : 1, object, decoration: object ? 0 : decoration, protectedCell: route });
  }
  return finalizeObjects(fragment);
}

function structureFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const block = integer(params.blockSize, 22, 12, 52);
  const corridor = number(params.corridorWidth, 2, 1, 6);
  const roomMargin = integer(params.roomMargin, 4, 2, 10);
  const topology = String(params.topology || "rooms");
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const lx = mod(x, block), ly = mod(y, block);
    const room = lx >= roomMargin && ly >= roomMargin && lx < block - roomMargin && ly < block - roomMargin;
    let corridors = Math.abs(lx - block / 2) <= corridor || Math.abs(ly - block / 2) <= corridor;
    if (topology === "mine") corridors = Math.abs(lx - block / 2) <= corridor || (combineSeed(seed, Math.floor(x / block), Math.floor(y / block), "mine") & 1 ? Math.abs(ly - block / 2) <= corridor : false);
    if (topology === "ring") {
      const distance = Math.hypot(lx - block / 2, ly - block / 2);
      corridors = Math.abs(distance - block * .32) <= corridor || Math.abs(lx - block / 2) <= corridor;
    }
    const ruined = Boolean(params.ruined) && hash01(seed, x, y, "ruin") < number(params.ruinRatio, .12, 0, .4);
    const floor = route || room || corridors || ruined;
    const decoration = floor && params.decoration && !route && hash01(seed, x, y, "structure-decor") < number(params.decorationDensity, .06, 0, .35) ? 1 : 0;
    paint(fragment, x, y, floor ? 0 : 1, { floor: room ? 1 : 2, wall: ruined ? 2 : 1, decoration, protectedCell: route });
  }
  return fragment;
}

function familyVariantSeed(context, params) {
  const seed = Number(context.worldSeed ?? context.seed) >>> 0;
  return params.signature ? combineSeed(seed, String(params.signature)) : seed;
}

function archipelagoFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const spacing = integer(params.islandSpacing, 28, 16, 72);
  const radius = number(params.islandRadius, 8, 3, spacing * .46);
  const stretch = number(params.islandStretch, 1, .45, 2.4);
  const fragmentation = number(params.fragmentation, .12, 0, .55);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const cellX = Math.floor(x / spacing), cellY = Math.floor(y / spacing);
    let islandDistance = Infinity;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const sx = cellX + ox, sy = cellY + oy;
      const cx = (sx + .18 + hash01(seed, sx, sy, "island-x") * .64) * spacing;
      const cy = (sy + .18 + hash01(seed, sx, sy, "island-y") * .64) * spacing;
      const localRadius = radius * (.7 + hash01(seed, sx, sy, "island-r") * .55);
      islandDistance = Math.min(islandDistance, Math.hypot((x - cx) / stretch, (y - cy) * stretch) - localRadius);
    }
    const eroded = fractalNoise(seed ^ 0x5a17, x, y, 9) < fragmentation * .35;
    const land = route || (islandDistance <= 0 && !eroded);
    const shore = islandDistance <= 2.2;
    const decoration = land && !route && params.decoration && hash01(seed, x, y, "island-decor") < number(params.decorationDensity, .07, 0, .4) ? 1 : 0;
    paint(fragment, x, y, land ? 0 : 1, { floor: route || shore ? 2 : 1, wall: 3, decoration, protectedCell: route });
  }
  return fragment;
}

function basinFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const spacing = integer(params.basinSpacing, 58, 28, 128);
  const radius = number(params.basinRadius, spacing * .3, 7, spacing * .46);
  const rimWidth = number(params.rimWidth, 3, 1, 10);
  const centerWall = Boolean(params.centerWall);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const cx = (Math.floor(x / spacing) + .5) * spacing;
    const cy = (Math.floor(y / spacing) + .5) * spacing;
    const warp = (fractalNoise(seed, x, y, number(params.rimScale, 24, 8, 80)) - .5) * number(params.rimRoughness, 8, 0, 18);
    const distance = Math.hypot(x - cx, y - cy) + warp;
    const rim = Math.abs(distance - radius) <= rimWidth;
    const center = centerWall && distance < number(params.centerRadius, radius * .22, 2, radius * .5);
    const blocked = !route && (rim || center);
    const floor = distance < radius ? 2 : 1;
    const decoration = !blocked && params.decoration && hash01(seed, x, y, "basin-decor") < number(params.decorationDensity, .07, 0, .4) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor, wall: center ? 2 : 1, decoration, protectedCell: route });
  }
  return fragment;
}

function coastSeed(context, params) {
  return familyVariantSeed(context, { signature: params.signature ?? context.generatorId });
}

function coastProfile(seed, params) {
  const phase = hash01(seed, "coast-phase") * 120 - 60;
  return {
    seed,
    vertical: (params.orientation === "vertical") !== (hash01(seed, "coast-axis") < .5),
    seaSide: Boolean(params.reverse) !== (hash01(seed, "coast-sea-side") < .5) ? -1 : 1,
    shoreWidth: number(params.shoreWidth, 4, 1, 14),
    offset: number(params.coastOffset, 0, -64, 64),
    meander: number(params.meander, 14, 0, 40),
    meanderPeriod: number(params.meanderPeriod, 86, 24, 256),
    inletStrength: number(params.inletStrength, 0, 0, 20),
    inletPeriod: number(params.inletPeriod, 31, 12, 96),
    barrier: params.signature === "barrier-beach",
    phase
  };
}

function coastBoundary(profile, along) {
  const local = along + profile.phase;
  const inlet = profile.inletStrength * Math.cos(local / profile.inletPeriod * Math.PI);
  return profile.offset + riverCenter(profile.seed, local, profile) - profile.seaSide * inlet;
}

export function coastGameplayBounds(definition, objectiveSize, worldSeed) {
  const params = definition.params || {};
  const seed = coastSeed({ worldSeed, generatorId: definition.id }, params);
  const profile = coastProfile(seed, params);
  const size = integer(objectiveSize, 31, 15, 160);
  const alongSpan = Math.max(size, 42, Math.min(96, Math.round(profile.inletPeriod * 1.5)));
  const alongCenter = Math.round((hash01(seed, "coast-window") - .5) * profile.meanderPeriod);
  const alongStart = alongCenter - Math.floor(alongSpan / 2);
  let inmost = Infinity, outmost = -Infinity, total = 0;
  for (let along = alongStart; along < alongStart + alongSpan; along++) {
    const shore = coastBoundary(profile, along) * profile.seaSide;
    inmost = Math.min(inmost, shore);
    outmost = Math.max(outmost, shore);
    total += shore;
  }
  // Include a continuous strip of inland terrain even beside a deep inlet,
  // and preserve room for water beyond the most exposed headland.
  const inlandLimit = Math.floor(inmost) - Math.max(12, profile.shoreWidth + 5);
  const waterLimit = Math.ceil(outmost) + (profile.barrier ? 18 : 10);
  const acrossSpan = Math.max(size, 44, waterLimit - inlandLimit + 1);
  const idealStart = Math.round(total / alongSpan - acrossSpan * (profile.barrier ? .5 : .56));
  const orientedStart = Math.max(waterLimit - acrossSpan + 1, Math.min(inlandLimit, idealStart));
  const acrossStart = profile.seaSide === 1 ? orientedStart : 1 - orientedStart - acrossSpan;
  return profile.vertical
    ? { x: acrossStart, y: alongStart, width: acrossSpan, height: alongSpan }
    : { x: alongStart, y: acrossStart, width: alongSpan, height: acrossSpan };
}

function playableCoastFamily(context, params, seed) {
  const fragment = createFamilyFragment(context, params);
  const profile = coastProfile(seed, params);
  const { x: left, y: top, width, height } = fragment.bounds;
  const alongStart = profile.vertical ? top : left;
  const alongLength = profile.vertical ? height : width;
  const routeWidth = number(params.protectedRouteWidth, 1.6, 1, 4);
  const routeSpacing = integer(params.routeSpacing, 48, 24, 192);
  const decorationDensity = number(params.decorationDensity, .08, 0, .45);
  const coast = Array.from({ length: alongLength }, (_, index) => {
    const along = alongStart + index;
    const locationInPeriod = mod(along + profile.phase, routeSpacing);
    return {
      shore: coastBoundary(profile, along),
      crossingDistance: Math.min(locationInPeriod, routeSpacing - locationInPeriod)
    };
  });
  for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) {
    const { shore, crossingDistance } = coast[(profile.vertical ? y : x) - alongStart];
    const coastDistance = ((profile.vertical ? x : y) - shore) * profile.seaSide;
    // The barrier beach has a long sand ridge outside its lagoon, with narrow
    // spits joining it to the mainland. Only this coast places land offshore.
    const barrier = profile.barrier && coastDistance >= 8 && coastDistance <= 13;
    const spit = profile.barrier && crossingDistance < 3.5 - coastDistance * .15 && coastDistance > 0 && coastDistance < 8;
    const water = coastDistance > 0 && !barrier && !spit;
    const beach = !water && coastDistance >= -profile.shoreWidth;
    // Protected cells follow terrain. The landward paths can survive a
    // modifier without creating straight causeways across the ocean.
    const route = !water && (Math.abs(coastDistance + profile.shoreWidth + 2) <= routeWidth
      || (crossingDistance <= routeWidth && coastDistance > -profile.shoreWidth - 12));
    const decoration = !water && !route && params.decoration && hash01(seed, x, y, "coast-decor") < decorationDensity ? 1 : 0;
    paint(fragment, x, y, water ? 1 : 0, { floor: beach || (route && params.routeFloor) ? 2 : 1, wall: 3, decoration, protectedCell: route });
  }
  return fragment;
}

function coastFamily(context, params) {
  if (context.terrainPolicy === FLOOR_GENERATION_VERSION) return playableCoastFamily(context, params, coastSeed(context, params));
  const seed = familyVariantSeed(context, params);
  const fragment = createFamilyFragment(context, params);
  const vertical = params.orientation === "vertical";
  const reverse = Boolean(params.reverse);
  const shoreWidth = number(params.shoreWidth, 4, 1, 14);
  const offset = number(params.coastOffset, 0, -64, 64);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const primary = vertical ? x : y, along = vertical ? y : x;
    const boundary = offset + riverCenter(seed, along, { ...params, meander: number(params.meander, 14, 0, 40) });
    const signed = (primary - boundary) * (reverse ? -1 : 1);
    const inlet = number(params.inletStrength, 0, 0, 20) * Math.sin(along / number(params.inletPeriod, 31, 12, 96));
    const water = !route && signed + inlet > 0;
    const decoration = !water && params.decoration && hash01(seed, x, y, "coast-decor") < number(params.decorationDensity, .08, 0, .45) ? 1 : 0;
    paint(fragment, x, y, water ? 1 : 0, { floor: Math.abs(signed) <= shoreWidth ? 2 : 1, wall: 3, decoration, protectedCell: route });
  }
  return fragment;
}

function roadNetworkFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const spacing = integer(params.roadSpacing, 34, 18, 96);
  const width = number(params.roadWidth, 2, .8, 7);
  const topology = String(params.topology || "grid");
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const protectedCell = protectedRoute(x, y, params);
    const gx = Math.min(mod(x, spacing), spacing - mod(x, spacing));
    const gy = Math.min(mod(y, spacing), spacing - mod(y, spacing));
    const radius = Math.hypot(mod(x + spacing / 2, spacing) - spacing / 2, mod(y + spacing / 2, spacing) - spacing / 2);
    const angle = Math.atan2(y, x);
    let road = gx <= width || gy <= width;
    if (topology === "branching") road = gy <= width || Math.abs(x - riverCenter(seed, y, { ...params, meander: spacing * .42 })) <= width;
    if (topology === "radial") road = Math.abs(Math.sin(angle * integer(params.spokes, 6, 3, 12)) * radius) <= width * 1.4 || Math.abs(mod(radius, spacing) - spacing / 2) <= width;
    if (topology === "braided") road = Math.abs(y - riverCenter(seed, x, params)) <= width || Math.abs(y - riverCenter(seed ^ 0x7123, x, params) - spacing * .25) <= width;
    if (topology === "inverted") road = gx > width * 2 && gy > width * 2 && (gx <= spacing * .24 || gy <= spacing * .24);
    road ||= protectedCell;
    const verge = gx <= width + 2 || gy <= width + 2;
    const blocked = !road && hash01(seed, Math.floor(x / 3), Math.floor(y / 3), "road-region") < number(params.obstacleCoverage, .18, 0, .65);
    const decoration = !blocked && !road && params.decoration && hash01(seed, x, y, "road-decor") < number(params.decorationDensity, .06, 0, .4) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: road || verge ? 2 : 1, wall: 1, decoration, protectedCell });
  }
  return fragment;
}

function settlementFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const block = integer(params.blockSize, 24, 14, 52);
  const buildingRate = number(params.buildingRate, .62, .15, .92);
  const margin = integer(params.buildingMargin, 5, 3, 10);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const bx = Math.floor(x / block), by = Math.floor(y / block), lx = mod(x, block), ly = mod(y, block);
    const occupied = hash01(seed, bx, by, "settlement-building") < buildingRate;
    const inside = occupied && lx >= margin && ly >= margin && lx < block - margin && ly < block - margin;
    const door = ly >= block - margin - 1 && Math.abs(lx - block / 2) <= 1;
    const wall = inside && !door && (lx === margin || ly === margin || lx === block - margin - 1 || ly === block - margin - 1);
    const center = Math.hypot(lx - block / 2, ly - block / 2) <= number(params.squareRadius, 2, 0, 7);
    const blocked = !route && wall;
    const decoration = !blocked && !route && !center && params.decoration && hash01(seed, x, y, "settlement-decor") < number(params.decorationDensity, .08, 0, .45) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: inside || center ? 2 : 1, wall: 1, decoration, protectedCell: route });
  }
  return fragment;
}

function cityFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const block = integer(params.blockSize, 18, 10, 42);
  const roadWidth = number(params.roadWidth, 2, 1, 6);
  const topology = String(params.topology || "grid");
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const lx = mod(x, block), ly = mod(y, block), radial = Math.hypot(x, y), angle = Math.atan2(y, x);
    let street = lx <= roadWidth || ly <= roadWidth;
    if (topology === "radial") street = Math.abs(Math.sin(angle * integer(params.spokes, 7, 3, 14)) * radial) <= roadWidth * 1.5 || Math.min(mod(radial, block), block - mod(radial, block)) <= roadWidth;
    if (topology === "ring") street = Math.min(mod(radial, block), block - mod(radial, block)) <= roadWidth || Math.abs(x) <= roadWidth;
    if (topology === "canal") street ||= Math.abs(y - riverCenter(seed, x, { ...params, meander: block * .36 })) <= roadWidth + 1;
    if (topology === "broken-grid") street = (lx <= roadWidth && hash01(seed, Math.floor(x / block), Math.floor(y / block), "x-street") > .22) || (ly <= roadWidth && hash01(seed, Math.floor(x / block), Math.floor(y / block), "y-street") > .22);
    street ||= route;
    const inset = integer(params.buildingInset, 4, 2, 8);
    const building = !street && lx >= inset && ly >= inset && lx < block - inset && ly < block - inset;
    const courtyard = building && Math.abs(lx - block / 2) < number(params.courtyardSize, 2, 0, 6) && Math.abs(ly - block / 2) < number(params.courtyardSize, 2, 0, 6);
    const blocked = building && !courtyard;
    const decoration = !blocked && params.decoration && hash01(seed, x, y, "city-decor") < number(params.decorationDensity, .05, 0, .35) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: street ? 2 : 1, wall: hash01(seed, Math.floor(x / block), Math.floor(y / block), "wall-style") > .5 ? 2 : 1, decoration, protectedCell: route });
  }
  return fragment;
}

function fortressFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const spacing = integer(params.fortressSpacing, 64, 36, 128);
  const rings = integer(params.rings, 2, 1, 4);
  const wallWidth = number(params.wallWidth, 2, 1, 5);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const cx = mod(x + spacing / 2, spacing) - spacing / 2, cy = mod(y + spacing / 2, spacing) - spacing / 2;
    const metric = params.shape === "square" ? Math.max(Math.abs(cx), Math.abs(cy)) : Math.hypot(cx, cy);
    let wall = false;
    for (let ring = 1; ring <= rings; ring++) {
      const radius = number(params.radius, spacing * .38, 8, spacing * .48) * ring / rings;
      wall ||= Math.abs(metric - radius) <= wallWidth;
    }
    if (params.starPoints) wall ||= Math.abs(Math.sin(Math.atan2(cy, cx) * integer(params.starPoints, 5, 4, 9)) * metric - number(params.radius, spacing * .38) * .5) <= wallWidth;
    const blocked = !route && wall;
    const decoration = !blocked && params.decoration && hash01(seed, x, y, "fortress-decor") < number(params.decorationDensity, .04, 0, .3) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: metric < spacing * .24 ? 2 : 1, wall: 1, decoration, protectedCell: route });
  }
  return fragment;
}

function templeFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const spacing = integer(params.templeSpacing, 54, 30, 112);
  const axisWidth = number(params.axisWidth, 2, 1, 6);
  const courtyard = number(params.courtyardRadius, 12, 5, 30);
  const rings = integer(params.rings, 2, 1, 4);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const lx = mod(x + spacing / 2, spacing) - spacing / 2, ly = mod(y + spacing / 2, spacing) - spacing / 2;
    const radial = Math.hypot(lx, ly);
    const axis = Math.abs(lx) <= axisWidth || (params.crossAxis !== false && Math.abs(ly) <= axisWidth);
    let sacredWall = false;
    for (let ring = 1; ring <= rings; ring++) sacredWall ||= Math.abs(radial - courtyard * ring / rings) <= number(params.wallWidth, 1.5, 1, 4);
    if (params.shape === "courtyard") sacredWall ||= (Math.abs(Math.max(Math.abs(lx), Math.abs(ly)) - courtyard) <= number(params.wallWidth, 1.5));
    const blocked = !route && !axis && sacredWall;
    const floor = axis || radial <= courtyard ? 2 : 1;
    const decoration = !blocked && params.decoration && hash01(seed, x, y, "temple-decor") < number(params.decorationDensity, .06, 0, .35) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor, wall: 1, decoration, protectedCell: route });
  }
  return fragment;
}

function ruinFamily(context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = familyVariantSeed(context, params);
  const block = integer(params.blockSize, 20, 10, 48);
  const density = number(params.wallDensity, .48, .12, .82);
  const erosion = number(params.erosion, .35, .05, .8);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const route = protectedRoute(x, y, params);
    const lx = mod(x, block), ly = mod(y, block);
    const planWall = lx === integer(params.inset, 4, 2, 8) || ly === integer(params.inset, 4, 2, 8) || lx === block - integer(params.inset, 4, 2, 8) || ly === block - integer(params.inset, 4, 2, 8);
    const strata = fractalNoise(seed ^ 0x611d, x, y, number(params.strataScale, 28, 8, 80));
    const remains = planWall && hash01(seed, x, y, "ruin-remains") < density * (1.25 - erosion * strata);
    const monument = params.monuments && Math.hypot(lx - block / 2, ly - block / 2) < number(params.monumentRadius, 3, 1, 7) && hash01(seed, Math.floor(x / block), Math.floor(y / block), "monument") > erosion;
    const blocked = !route && (remains || monument);
    const decoration = !blocked && params.decoration && hash01(seed, x, y, "ruin-decor") < number(params.decorationDensity, .12, 0, .5) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, { floor: strata > .55 ? 2 : 1, wall: remains ? 2 : 1, decoration, protectedCell: route });
  }
  return fragment;
}

function worldgen4Family(kind, context, params) {
  const fragment = createFamilyFragment(context, params);
  const seed = combineSeed(familyVariantSeed(context, params), kind);
  const scale = integer(params.patternScale, 24, 8, 72);
  const density = number(params.density, .46, .12, .82);
  const width = number(params.featureWidth, 2, .8, 7);
  const routeSeed = params.explorationLayout === "rooms" ? combineSeed(seed, context.recipeId) : seed;
  const exploration = context.terrainPolicy === FLOOR_GENERATION_VERSION ? recipeRouteSampler(params, routeSeed, scale) : null;
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const branch = exploration?.at(x, y) ?? 0;
    const route = exploration ? branch > 0 : protectedRoute(x, y, params);
    const a = fractalNoise(seed, x, y, scale);
    const b = fractalNoise(seed ^ 0x9e3779b9, x, y, Math.max(5, scale * .55));
    const lx = mod(x, scale), ly = mod(y, scale);
    const radial = Math.hypot(mod(x + scale / 2, scale) - scale / 2, mod(y + scale / 2, scale) - scale / 2);
    let blocked = false;
    if (kind === "organic-family") blocked = a > 1 - density && Math.abs(Math.sin((x + b * scale) / scale * Math.PI)) > .18;
    else if (kind === "industrial-family") blocked = lx > width && ly > width && hash01(seed, Math.floor(x / scale), Math.floor(y / scale), "industrial") < density;
    else if (kind === "crystal-family") blocked = Math.abs(Math.sin(Math.atan2(y, x) * 7 + radial / Math.max(2, scale / 5))) < density * .22 && a > .32;
    else if (kind === "abstract-family") blocked = Math.sin((x + b * 8) / scale * Math.PI * 2) * Math.cos((y - a * 8) / scale * Math.PI * 2) > 1 - density * 1.6;
    else if (kind === "liminal-family") {
      const wall = lx <= width || ly <= width;
      const doorway = (lx <= width && Math.abs(ly - scale / 2) <= width) || (ly <= width && Math.abs(lx - scale / 2) <= width);
      blocked = wall && !doorway;
    } else if (kind === "void-family") blocked = radial > scale * (.18 + b * .25);
    else if (kind === "skyland-family") blocked = radial > scale * (.25 + a * .18) && a < .72;
    else if (kind === "delta-family") blocked = Math.min(Math.abs(y - riverCenter(seed, x, { meander: scale * .55, meanderPeriod: scale * 3 })), Math.abs(y - riverCenter(seed ^ 0x7731, x, { meander: scale * .35, meanderPeriod: scale * 2 }) - scale * .3)) <= width;
    else if (kind === "megastructure-family") blocked = (lx > width * 2 && lx < scale - width * 2 && ly > width * 2 && ly < scale - width * 2) && radial > scale * .18;
    else if (kind === "strata-family") blocked = Math.abs(mod(y + (a - .5) * scale, scale) - scale / 2) < width * (1 + density);
    else if (kind === "fractal-family") blocked = Math.abs(a - .5) < width / scale * (1 + density) || (a > .72 && b < density);
    else if (kind === "infrastructure-family") {
      const primary = Math.min(lx, scale - lx) <= width || Math.min(ly, scale - ly) <= width;
      blocked = !primary && hash01(seed, Math.floor(x / 3), Math.floor(y / 3), "infrastructure") < density * .75;
    }
    blocked = !route && blocked;
    const realmSide = exploration?.side(x, y, a);
    const environmentalBarrier = kind === "delta-family" || kind === "void-family" || kind === "skyland-family";
    const object = !blocked && !route && params.object && hash01(seed, x, y, "wg4-object") < number(params.objectDensity, .008, 0, .12) ? 1 : 0;
    const decoration = !blocked && !object && params.decoration && hash01(seed, x, y, "wg4-decoration") < number(params.decorationDensity, .08, 0, .4) ? 1 : 0;
    paint(fragment, x, y, blocked ? 1 : 0, {
      floor: (realmSide ?? (branch === 2 || b > .56)) ? 2 : 1,
      wall: environmentalBarrier && exploration ? 3 : (realmSide ?? a > .7) ? 2 : environmentalBarrier ? 3 : 1,
      object,
      decoration,
      protectedCell: route
    });
  }
  return finalizeObjects(fragment);
}

const worldgen4 = kind => (context, params) => worldgen4Family(kind, context, params);

const FAMILY_GENERATORS = new Map([
  ["openland-family", openlandFamily],
  ["forest-family", forestFamily],
  ["cave-family", caveFamily],
  ["hydrology-family", hydrologyFamily],
  ["highland-family", highlandFamily],
  ["structure-family", structureFamily],
  ["archipelago-family", archipelagoFamily],
  ["basin-family", basinFamily],
  ["coast-family", coastFamily],
  ["road-network-family", roadNetworkFamily],
  ["settlement-family", settlementFamily],
  ["city-family", cityFamily],
  ["fortress-family", fortressFamily],
  ["temple-family", templeFamily],
  ["ruin-family", ruinFamily],
  ["organic-family", worldgen4("organic-family")],
  ["industrial-family", worldgen4("industrial-family")],
  ["crystal-family", worldgen4("crystal-family")],
  ["abstract-family", worldgen4("abstract-family")],
  ["liminal-family", worldgen4("liminal-family")],
  ["void-family", worldgen4("void-family")],
  ["skyland-family", worldgen4("skyland-family")],
  ["delta-family", worldgen4("delta-family")],
  ["megastructure-family", worldgen4("megastructure-family")],
  ["strata-family", worldgen4("strata-family")],
  ["fractal-family", worldgen4("fractal-family")],
  ["infrastructure-family", worldgen4("infrastructure-family")]
]);

export function generateFamily(kind, context, params = {}) {
  const generator = FAMILY_GENERATORS.get(String(kind));
  if (!generator) throw new Error(`安全なGenerator Familyがありません: ${kind}`);
  const fragment = generator(context, params);
  const features = context.semanticFeatures;
  if (!features?.terrain || (features.application === "root" && context.semanticFeatureScope === "component")) return fragment;
  const t = features.terrain, seed = semanticFeatureSeed(context);
  // Typed terrain influence is opt-in. Route bridges are explicit material
  // crossings; collision is never inferred from the projected color.
  const floors = [...new Set([t.landMaterial, t.shoreMaterial, t.bridgeMaterial])], walls = [...new Set([t.waterMaterial, t.shallowMaterial])];
  setFragmentBindings(fragment, "floor", Object.fromEntries(floors.map((m, i) => [i + 1, materialBinding(m)])));
  setFragmentBindings(fragment, "wall", Object.fromEntries(walls.map((m, i) => [i + 1, materialBinding(m)])));
  fragment.floorMaterialMap.fill(0);
  fragment.wallMaterialMap.fill(0);
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
    const value = semanticTerrain(features, seed, x, y), route = protectedRoute(x, y, params);
    const material = route && value.collision ? t.bridgeMaterial : value.material;
    const collision = route ? 0 : value.collision;
    const index = (collision ? walls : floors).indexOf(material) + 1;
    paint(fragment, x, y, collision, { floor: index, wall: index, protectedCell: route });
  }
  return finalizeObjects(fragment);
}

export function isFamilyKind(kind) {
  return FAMILY_GENERATORS.has(String(kind));
}
