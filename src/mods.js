import { clamp } from "./math.js";
import { createRng, findNearestFloor, generateMap, reachableCells } from "./generator.js";
import { buildVisualTheme, publishVisualTheme, unregisterVisualTheme } from "./visuals.js";
import { getLegacyVisualMapping, normalizeLegacyAmbientType } from "./legacy-visual-registry.js";
import { BUILTIN_GENERATOR_DESCRIPTION } from "./localization/ja-generation-display.js";
import { sha256Hex, stableStringify } from "./mods3/hash.js";
import { convertV2ManifestToMod3 } from "./mods3/compatibility-v2.js";

export const LEGACY_COMMIT = "16995303a80e7e9f4e80a3acd06378493d19ab69";

export const BUILTIN_GENERATORS = Object.freeze([
  { id: "field", name: "フィールド" },
  { id: "grid", name: "格子区画" },
  { id: "open-space", name: "大広間" },
  { id: "cave", name: "洞窟" },
  { id: "maze", name: "迷路" },
  { id: "imperfect-maze", name: "不完全迷路" },
  { id: "rooms", name: "部屋連結" },
  { id: "single-room", name: "単一大部屋" },
  { id: "circle", name: "円形領域" },
  { id: "narrow-maze", name: "狭路迷路" },
  { id: "wide-maze", name: "広路迷路" },
  { id: "snake", name: "蛇行回廊" },
  { id: "mixed", name: "混合型" },
  { id: "circle-rooms", name: "円環部屋群" }
]);

const addons = new Map();
const generators = new Map();
const structures = new Map();
const blockEntries = {
  blocks1: new Map(),
  blocks2: new Map(),
  blocks3: new Map()
};
const v2AssetUrls = new Map();
let activeV2Packs = [];
let activeV2Themes = [];
const stats = {
  legacyPacks: 0,
  legacyGenerators: 0,
  legacyDeclaredGenerators: 0,
  v2Packs: 0,
  visualThemes: 0,
  rejected: [],
  ready: false
};

let legacyLoadPromise = null;
let blockDataPromise = null;

function boundedString(value, maximum = 240) {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function sanitizedHintValue(value, depth = 0) {
  if (depth > 2 || value === null || value === undefined || typeof value === "function") return undefined;
  if (["string", "number", "boolean"].includes(typeof value)) return typeof value === "string" ? value.slice(0, 240) : value;
  if (Array.isArray(value)) return value.slice(0, 32).map(entry => sanitizedHintValue(entry, depth + 1)).filter(entry => entry !== undefined);
  if (typeof value === "object") {
    const result = {};
    for (const [key, entry] of Object.entries(value).slice(0, 32)) {
      const sanitized = sanitizedHintValue(entry, depth + 1);
      if (sanitized !== undefined) result[String(key).slice(0, 80)] = sanitized;
    }
    return result;
  }
  return undefined;
}

function createGeneratorMeta(generator, generatorId, addonId, source) {
  const rawMeta = generator?.meta && typeof generator.meta === "object" ? generator.meta : {};
  const tags = Array.isArray(generator?.mixin?.tags) ? generator.mixin.tags.slice(0, 32).map(value => String(value).slice(0, 80)) : [];
  return Object.freeze({
    source,
    addonId,
    generatorId,
    legacyId: String(generator?.id || generatorId),
    stableKey: `${addonId}/${String(generator?.id || generatorId)}`,
    name: boundedString(generator?.name || generatorId, 160),
    description: boundedString(generator?.description, 800),
    tags: Object.freeze(tags),
    visualHints: Object.freeze({
      dark: Boolean(generator?.dark),
      noise: sanitizedHintValue(generator?.noise),
      poisonFog: sanitizedHintValue(generator?.poisonFog),
      palette: sanitizedHintValue(rawMeta.palette),
      lighting: sanitizedHintValue(rawMeta.lighting),
      soundscape: sanitizedHintValue(rawMeta.soundscape),
      flavor: sanitizedHintValue(rawMeta.flavor),
      floorColor: sanitizedHintValue(rawMeta.floorColor),
      wallColor: sanitizedHintValue(rawMeta.wallColor)
    })
  });
}

function normalizedPattern(pattern) {
  if (!Array.isArray(pattern) || !pattern.length) return null;
  const rows = pattern.map(row => Array.isArray(row) ? row.join("") : String(row));
  const width = Math.max(...rows.map(row => row.length));
  return { rows, width, height: rows.length };
}

export function registerDungeonAddon(definition, source = "legacy") {
  if (!definition || typeof definition !== "object" || !definition.id) return false;
  const id = String(definition.id);
  const normalized = { ...definition, id, source };
  addons.set(id, normalized);
  if (source === "legacy-v1") stats.legacyDeclaredGenerators += Array.isArray(definition.generators) ? definition.generators.length : 0;
  for (const raw of Array.isArray(definition.structures) ? definition.structures : []) {
    if (!raw?.id) continue;
    const pattern = normalizedPattern(raw.pattern);
    if (!pattern) continue;
    const rawId = String(raw.id);
    let structureId = structures.has(rawId) ? `${id}:${rawId}` : rawId;
    let structureSuffix = 2;
    while (structures.has(structureId)) structureId = `${id}:${rawId}:${structureSuffix++}`;
    structures.set(structureId, { ...raw, id: structureId, ...pattern, addonId: id });
  }
  const generatorIds = new Map();
  for (const raw of Array.isArray(definition.generators) ? definition.generators : []) {
    if (!raw?.id) continue;
    const rawId = String(raw.id);
    let generatorId = generators.has(rawId) ? `${id}:${rawId}` : rawId;
    let generatorSuffix = 2;
    while (generators.has(generatorId)) generatorId = `${id}:${rawId}:${generatorSuffix++}`;
    generators.set(generatorId, {
      ...raw,
      id: generatorId,
      legacyId: rawId,
      addonId: id,
      source,
      generatorMeta: createGeneratorMeta(raw, generatorId, id, source),
      runLifecycle: legacyVisitLifecycle(raw)
    });
    generatorIds.set(rawId, generatorId);
  }
  for (const slot of ["blocks1", "blocks2", "blocks3"]) {
    for (const raw of Array.isArray(definition.blocks?.[slot]) ? definition.blocks[slot] : []) {
      if (!raw?.key) continue;
      const rawKey = String(raw.key);
      let catalogId = `${id}:${slot}:${rawKey}`;
      let suffix = 2;
      while (blockEntries[slot].has(catalogId)) catalogId = `${id}:${slot}:${rawKey}:${suffix++}`;
      blockEntries[slot].set(catalogId, {
        ...raw,
        id: catalogId,
        key: rawKey,
        seedKey: catalogId,
        slot,
        addonId: id,
        source,
        type: generatorIds.get(String(raw.type || "")) || raw.type
      });
    }
  }
  return true;
}

if (typeof window !== "undefined") {
  window.registerDungeonAddon = definition => registerDungeonAddon(definition, "legacy-v1");
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const element = document.createElement("script");
    element.src = src;
    element.async = false;
    element.onload = () => resolve();
    element.onerror = () => reject(new Error(`ロード失敗: ${src}`));
    document.head.append(element);
  });
}

export function loadBundledLegacyAddons() {
  if (legacyLoadPromise) return legacyLoadPromise;
  legacyLoadPromise = (async () => {
    try {
      await loadScript("./legacy-dungeontypes/manifest.json.js");
      const manifest = Array.isArray(window.DUNGEONTYPE_MANIFEST) ? window.DUNGEONTYPE_MANIFEST : [];
      await Promise.all(manifest.map(async entry => {
        if (!entry?.entry || /:\/\//.test(entry.entry)) return;
        const filename = String(entry.entry).replace(/^.*[\\/]/, "");
        try {
          await loadScript(`./legacy-dungeontypes/${encodeURIComponent(filename)}`);
        } catch (error) {
          stats.rejected.push({ id: entry.id || filename, reason: String(error.message || error) });
        }
      }));
      stats.legacyPacks = [...addons.values()].filter(addon => addon.source === "legacy-v1").length;
      stats.legacyGenerators = [...generators.values()].filter(generator => generator.source === "legacy-v1").length;
      stats.ready = true;
    } catch (error) {
      stats.rejected.push({ id: "legacy-manifest", reason: String(error.message || error) });
    }
    return { ...stats };
  })();
  return legacyLoadPromise;
}

export function getModStats() {
  return {
    ...stats,
    totalGenerators: BUILTIN_GENERATORS.length + generators.size,
    totalBlocks: Object.values(blockEntries).reduce((total, entries) => total + entries.size, 0)
  };
}

export function getGeneratorCatalog() {
  const builtinGenerators = BUILTIN_GENERATORS.map(generator => ({
    ...generator,
    source: "builtin",
    addonId: null,
    description: generator.description || BUILTIN_GENERATOR_DESCRIPTION,
    tags: ["builtin", generator.id]
  }));
  const addonGenerators = [...generators.values()].map(generator => ({
    id: generator.id,
    name: generator.name || generator.id,
    addonId: generator.addonId,
    source: generator.source,
    description: generator.description || "",
    tags: Array.isArray(generator.mixin?.tags) ? generator.mixin.tags.map(String) : [],
    legacyId: generator.legacyId || generator.id,
    generatorMeta: generator.generatorMeta,
    ...(generator.runLifecycle ? { runLifecycle: generator.runLifecycle } : {})
  }));
  return [...builtinGenerators, ...addonGenerators];
}

export function getBlockCatalog(baseData = {}) {
  const dimensions = (Array.isArray(baseData.dimensions) ? baseData.dimensions : []).map((entry, index) => ({
    ...entry,
    id: entry.id || `base:dimensions:${entry.key || index}`,
    key: String(entry.key || `dimension-${index + 1}`),
    seedKey: String(entry.key || `dimension-${index + 1}`),
    slot: "dimensions",
    addonId: null,
    source: "builtin"
  }));
  const catalog = { dimensions, blocks1: [], blocks2: [], blocks3: [] };
  for (const slot of ["blocks1", "blocks2", "blocks3"]) {
    const base = (Array.isArray(baseData[slot]) ? baseData[slot] : []).map((entry, index) => ({
      ...entry,
      id: entry.id || `base:${slot}:${entry.key || index}`,
      key: String(entry.key || `${slot}-${index + 1}`),
      seedKey: String(entry.key || `${slot}-${index + 1}`),
      slot,
      addonId: null,
      source: "builtin"
    }));
    catalog[slot] = [...base, ...blockEntries[slot].values()];
  }
  return catalog;
}

export function getGeneratorDefinition(id) {
  return generators.get(id) || null;
}

export function getLegacyGeneratorVisualMapping(entry) {
  if (entry?.source !== "legacy-v1") return null;
  const owner = entry.compatibilityProvider || entry.addonId;
  const meta = entry.generatorMeta || getGeneratorDefinition(entry.id)?.generatorMeta;
  if (meta?.source !== "legacy-v1" || meta.addonId !== owner) return null;
  return getLegacyVisualMapping(meta.addonId, meta.legacyId);
}

export function validateRegisteredGenerators({ width = 31, height = 31, seed = 20260725, start = 0, count = Infinity } = {}) {
  const results = [];
  const catalog = getGeneratorCatalog();
  const selected = catalog.slice(Math.max(0, start), Math.max(0, start) + Math.max(0, count));
  for (const generator of selected) {
    const startedAt = performance.now();
    try {
      const first = generateCompatibleMap({ width, height, seed, type: generator.id, floor: 1, maxFloor: 10 });
      const second = generateCompatibleMap({ width, height, seed, type: generator.id, floor: 1, maxFloor: 10 });
      const center = findNearestFloor(first.grid, first.width / 2, first.height / 2);
      const reachable = reachableCells(first.grid, center);
      const serializedFirst = first.grid.map(row => row.join("")).join("\n");
      const serializedSecond = second.grid.map(row => row.join("")).join("\n");
      const borderSafe = first.grid[0].every(Boolean)
        && first.grid[first.height - 1].every(Boolean)
        && first.grid.every(row => row[0] && row[first.width - 1]);
      results.push({
        id: generator.id,
        source: generator.source || "builtin",
        ok: borderSafe && reachable.length >= 12 && serializedFirst === serializedSecond,
        borderSafe,
        reachable: reachable.length,
        deterministic: serializedFirst === serializedSecond,
        milliseconds: Number((performance.now() - startedAt).toFixed(2))
      });
    } catch (error) {
      results.push({
        id: generator.id,
        source: generator.source || "builtin",
        ok: false,
        error: String(error?.message || error),
        milliseconds: Number((performance.now() - startedAt).toFixed(2))
      });
    }
  }
  return {
    catalogTotal: catalog.length,
    start: Math.max(0, start),
    total: results.length,
    passed: results.filter(result => result.ok).length,
    failed: results.filter(result => !result.ok),
    results
  };
}

function makeGrid(width, height, fill = 1) {
  return Array.from({ length: height }, () => Array(width).fill(fill));
}

function forceBorderWalls(grid) {
  const height = grid.length;
  const width = grid[0]?.length || 0;
  for (let x = 0; x < width; x++) {
    grid[0][x] = 1;
    grid[height - 1][x] = 1;
  }
  for (let y = 0; y < height; y++) {
    grid[y][0] = 1;
    grid[y][width - 1] = 1;
  }
}

export function carveLine(grid, from, to, width = 1) {
  const radius = Math.max(0, Math.floor((Number(width) || 1) / 2));
  const distance = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2));
  let previous = null;
  const carveCell = (x, y) => {
    for (let oy = -radius; oy <= radius; oy++) {
      for (let ox = -radius; ox <= radius; ox++) {
        if (grid[y + oy]?.[x + ox] !== undefined && y + oy > 0 && x + ox > 0 && y + oy < grid.length - 1 && x + ox < grid[0].length - 1) {
          grid[y + oy][x + ox] = 0;
        }
      }
    }
  };
  for (let index = 0; index <= distance; index++) {
    const x = Math.round(from.x + (to.x - from.x) * index / distance);
    const y = Math.round(from.y + (to.y - from.y) * index / distance);
    carveCell(x, y);
    if (previous && previous.x !== x && previous.y !== y) {
      // The game uses four-directional collision. Bridge every diagonal step so
      // a visually continuous line is also traversable by the player.
      carveCell(x, previous.y);
    }
    previous = { x, y };
  }
}

function floorRegions(grid) {
  const height = grid.length;
  const width = grid[0].length;
  const seen = new Set();
  const regions = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const key = `${x},${y}`;
      if (grid[y][x] || seen.has(key)) continue;
      const cells = [];
      const queue = [{ x, y }];
      seen.add(key);
      let head = 0;
      while (head < queue.length) {
        const cell = queue[head++];
        cells.push(cell);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cell.x + dx;
          const ny = cell.y + dy;
          const nextKey = `${nx},${ny}`;
          if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1 || grid[ny][nx] || seen.has(nextKey)) continue;
          seen.add(nextKey);
          queue.push({ x: nx, y: ny });
        }
      }
      regions.push(cells);
    }
  }
  return regions.sort((a, b) => b.length - a.length);
}

export function ensureConnectivity(grid) {
  let regions = floorRegions(grid);
  if (!regions.length) {
    const cx = Math.floor(grid[0].length / 2);
    const cy = Math.floor(grid.length / 2);
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) grid[y][x] = 0;
    return;
  }
  const main = regions[0];
  const maxJoins = Math.max(1, grid.length * grid[0].length);
  let joins = 0;
  while (regions.length > 1) {
    if (joins++ >= maxJoins) {
      throw new Error("Dungeon connectivity repair exceeded its safety limit");
    }
    const region = regions.pop();
    let bestA = main[0];
    let bestB = region[0];
    let bestDistance = Infinity;
    const strideA = Math.max(1, Math.floor(main.length / 80));
    const strideB = Math.max(1, Math.floor(region.length / 50));
    for (let ai = 0; ai < main.length; ai += strideA) {
      for (let bi = 0; bi < region.length; bi += strideB) {
        const distance = Math.abs(main[ai].x - region[bi].x) + Math.abs(main[ai].y - region[bi].y);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestA = main[ai];
          bestB = region[bi];
        }
      }
    }
    carveLine(grid, bestA, bestB, 1);
    main.push(...region);
    regions = floorRegions(grid);
    if (regions.length) main.splice(0, main.length, ...regions[0]);
  }
}

function aStar(grid, start, goal, options = {}) {
  const height = grid.length;
  const width = grid[0].length;
  const startKey = `${start.x},${start.y}`;
  const goalKey = `${goal.x},${goal.y}`;
  const open = [{ x: start.x, y: start.y, score: 0 }];
  const cameFrom = new Map();
  const cost = new Map([[startKey, 0]]);
  while (open.length) {
    open.sort((a, b) => a.score - b.score);
    const current = open.shift();
    const currentKey = `${current.x},${current.y}`;
    if (currentKey === goalKey) {
      const path = [{ x: current.x, y: current.y }];
      let key = currentKey;
      while (cameFrom.has(key)) {
        const previous = cameFrom.get(key);
        path.push(previous);
        key = `${previous.x},${previous.y}`;
      }
      return path.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      const step = grid[ny][nx] ? Number(options.wallCost ?? 2) : Number(options.floorCost ?? 1);
      const nextCost = (cost.get(currentKey) || 0) + step;
      const nextKey = `${nx},${ny}`;
      if (nextCost >= (cost.get(nextKey) ?? Infinity)) continue;
      cost.set(nextKey, nextCost);
      cameFrom.set(nextKey, { x: current.x, y: current.y });
      open.push({ x: nx, y: ny, score: nextCost + Math.abs(goal.x - nx) + Math.abs(goal.y - ny) });
    }
  }
  return [];
}

function transformPattern(structure, options = {}) {
  let matrix = structure.rows.map(row => Array.from({ length: structure.width }, (_, index) => row[index] || " "));
  const scaleValue = options.scale ?? 1;
  const scaleX = Math.max(1, Math.round(Math.abs(Number((options.scaleX ?? (Array.isArray(scaleValue) ? scaleValue[0] : scaleValue.x ?? scaleValue)) || 1))));
  const scaleY = Math.max(1, Math.round(Math.abs(Number((options.scaleY ?? (Array.isArray(scaleValue) ? scaleValue[1] : scaleValue.y ?? scaleValue)) || 1))));
  matrix = matrix.flatMap(row => Array.from({ length: scaleY }, () => row.flatMap(value => Array(scaleX).fill(value))));
  if (options.flipH) matrix = matrix.map(row => [...row].reverse());
  if (options.flipV) matrix.reverse();
  const turns = ((Math.round((Number(options.rotation) || 0) / 90) % 4) + 4) % 4;
  for (let turn = 0; turn < turns; turn++) {
    matrix = Array.from({ length: matrix[0].length }, (_, y) => Array.from({ length: matrix.length }, (_, x) => matrix[matrix.length - 1 - x][y]));
  }
  return matrix;
}

function placeStructure(grid, structure, anchorX, anchorY, options = {}) {
  const matrix = transformPattern(structure, options);
  let offsetX = 0;
  let offsetY = 0;
  const anchor = options.anchor ?? structure.anchor ?? "center";
  if (anchor !== "top-left") {
    if (typeof anchor === "object") {
      offsetX = Number(anchor.x) || 0;
      offsetY = Number(anchor.y) || 0;
    } else {
      offsetX = Math.floor(matrix[0].length / 2);
      offsetY = Math.floor(matrix.length / 2);
    }
  }
  const placements = [];
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      const tx = Math.round(anchorX - offsetX + x);
      const ty = Math.round(anchorY - offsetY + y);
      if (tx <= 0 || ty <= 0 || tx >= grid[0].length - 1 || ty >= grid.length - 1) {
        if (options.strict) return false;
        continue;
      }
      placements.push({ x: tx, y: ty, value: matrix[y][x] });
    }
  }
  for (const placement of placements) {
    if ("#WX1".includes(placement.value)) grid[placement.y][placement.x] = 1;
    else if (".F0".includes(placement.value)) grid[placement.y][placement.x] = 0;
  }
  return true;
}

function fixedMapBundle(definition) {
  const maps = Array.isArray(definition?.floors?.maps) ? definition.floors.maps : [];
  const normalized = maps.map((entry, index) => {
    const layout = Array.isArray(entry.layout) ? entry.layout.map(row => String(row)) : [];
    return {
      floor: Math.max(1, Math.floor(entry.floor || index + 1)),
      width: Math.max(0, ...layout.map(row => row.length)),
      height: layout.length,
      layout
    };
  }).filter(entry => entry.width && entry.height);
  const maximum = Math.max(Number(definition?.floors?.max) || 0, ...normalized.map(entry => entry.floor), 0);
  return {
    max: maximum,
    bossFloors: Array.isArray(definition?.floors?.bossFloors) ? definition.floors.bossFloors : maximum ? [maximum] : [],
    maps: normalized
  };
}

function applyFixedMap(target, fixed) {
  if (!fixed) return false;
  const height = target.length;
  const width = target[0].length;
  for (let y = 0; y < height; y++) target[y].fill(1);
  const offsetX = Math.max(1, Math.floor((width - fixed.width) / 2));
  const offsetY = Math.max(1, Math.floor((height - fixed.height) / 2));
  for (let y = 0; y < fixed.layout.length; y++) {
    for (let x = 0; x < fixed.layout[y].length; x++) {
      const char = fixed.layout[y][x];
      const tx = offsetX + x;
      const ty = offsetY + y;
      if (tx <= 0 || ty <= 0 || tx >= width - 1 || ty >= height - 1) continue;
      target[ty][tx] = ".F0".includes(char) ? 0 : 1;
    }
  }
  return true;
}

function legacyVisitLifecycle(definition) {
  const { max, maps } = fixedMapBundle(definition);
  const authored = new Map();
  for (const map of maps) {
    if (!authored.has(map.floor)) {
      // The legacy fixed-map adapter reserves one outer tile when pasting an
      // authored floor. Preserve its full layout within that border.
      authored.set(map.floor, Object.freeze({ width: Math.max(15, map.width + 2), height: Math.max(15, map.height + 2) }));
    }
  }
  const floors = [...authored.keys()].sort((a, b) => a - b);
  const lastFloor = floors.at(-1) ?? max;
  if (!Number.isSafeInteger(lastFloor) || lastFloor < 2) return null;
  return Object.freeze({ firstFloor: 1, lastFloor, onTerminal: "existing-clear-behavior", unsupportedFloor: "reject",
    ...(floors.length && floors.length !== lastFloor ? { availableFloors: Object.freeze(floors) } : {}),
    ...(authored.size ? { authoredFloorSizes: Object.freeze(Object.fromEntries(authored)) } : {}) });
}

function createLegacyContext({ definition, width, height, seed, floor, maxFloor }) {
  const grid = makeGrid(width, height, 1);
  const rng = createRng(seed);
  const floorColors = new Map();
  const wallColors = new Map();
  const floorTypes = new Map();
  const textures = new Map();
  const ambient = { globals: [], points: [], ignored: [] };
  const ambientKeys = new Set();
  const fixed = fixedMapBundle(definition);
  const key = (x, y) => `${Math.floor(x)},${Math.floor(y)}`;
  const ctx = {
    width,
    height,
    map: grid,
    floor,
    maxFloor,
    generatorId: definition.id,
    addonId: definition.addonId,
    random: rng,
    inBounds: (x, y) => x > 0 && y > 0 && x < width - 1 && y < height - 1,
    set(x, y, value) {
      x = Math.floor(x);
      y = Math.floor(y);
      if (ctx.inBounds(x, y)) grid[y][x] = value ? 1 : 0;
    },
    get(x, y) {
      return grid[Math.floor(y)]?.[Math.floor(x)] ?? 1;
    },
    ensureConnectivity: () => ensureConnectivity(grid),
    carvePath(path, pathWidth = 1) {
      if (!Array.isArray(path)) return;
      for (let index = 1; index < path.length; index++) carveLine(grid, path[index - 1], path[index], pathWidth);
    },
    aStar: (from, to, options) => aStar(grid, from, to, options),
    setFloorColor(x, y, color) {
      if (typeof color === "string") floorColors.set(key(x, y), color.slice(0, 80));
    },
    setWallColor(x, y, color) {
      if (typeof color === "string") wallColors.set(key(x, y), color.slice(0, 80));
    },
    setFloorType(x, y, type) {
      // Compatibility-only visual metadata. Yu Sokai Action never executes hazards.
      const sanitized = typeof type === "object" ? sanitizedHintValue(type) : { type: String(type || "normal").slice(0, 80) };
      if (sanitized && typeof sanitized === "object") floorTypes.set(key(x, y), sanitized);
    },
    setFloorTexture(x, y, texture) {
      if (!texture) return;
      const sanitized = typeof texture === "string" ? texture.slice(0, 80) : sanitizedHintValue(texture);
      if (sanitized) textures.set(key(x, y), sanitized);
    },
    setAmbientEffect(...args) {
      let raw;
      if (args.length >= 3) raw = { x: args[0], y: args[1], type: args[2] };
      else if (typeof args[0] === "string") raw = { type: args[0] };
      else if (args[0] && typeof args[0] === "object") raw = args[0];
      else return false;
      const type = normalizeLegacyAmbientType(raw.type || raw.effect || raw.id);
      if (!type) {
        const ignored = String(raw.type || raw.effect || raw.id || "unknown").slice(0, 80);
        if (!ambient.ignored.includes(ignored) && ambient.ignored.length < 64) ambient.ignored.push(ignored);
        return false;
      }
      const x = Number(raw.x);
      const y = Number(raw.y);
      const density = Math.max(0, Math.min(1, Number(raw.density) || 1));
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const normalized = { type, x: Math.floor(x), y: Math.floor(y), density };
        if (!ctx.inBounds(normalized.x, normalized.y)) return false;
        const ambientKey = `${normalized.x},${normalized.y},${type}`;
        if (!ambientKeys.has(ambientKey) && ambient.points.length < 4096) {
          ambientKeys.add(ambientKey);
          ambient.points.push(Object.freeze(normalized));
        }
        return true;
      }
      if (!ambient.globals.some(entry => entry.type === type) && ambient.globals.length < 32) ambient.globals.push(Object.freeze({ type, density }));
      return true;
    },
    clearTileMeta(x, y) {
      floorColors.delete(key(x, y));
      wallColors.delete(key(x, y));
      floorTypes.delete(key(x, y));
      textures.delete(key(x, y));
      const tileX = Math.floor(x);
      const tileY = Math.floor(y);
      ambient.points = ambient.points.filter(effect => effect.x !== tileX || effect.y !== tileY);
    },
    getTileMeta(x, y) {
      const tileKey = key(x, y);
      const value = {
        floorColor: floorColors.get(tileKey),
        wallColor: wallColors.get(tileKey),
        floorType: floorTypes.get(tileKey),
        texture: textures.get(tileKey)
      };
      return Object.values(value).some(Boolean) ? value : null;
    },
    structures: {
      get(id) {
        const rawId = String(id);
        return structures.get(`${definition.addonId}:${rawId}`) || structures.get(rawId) || null;
      },
      list(filter = {}) {
        return [...structures.values()].filter(structure => {
          if (filter.addonId && structure.addonId !== filter.addonId) return false;
          const tags = Array.isArray(structure.tags) ? structure.tags : [];
          if (filter.tag && !tags.includes(filter.tag)) return false;
          if (filter.tags && !filter.tags.every(tag => tags.includes(tag))) return false;
          if (filter.excludeTags && filter.excludeTags.some(tag => tags.includes(tag))) return false;
          return true;
        });
      },
      pick(filter = {}, random = rng) {
        const list = ctx.structures.list(filter);
        return list.length ? list[Math.floor(random() * list.length)] : null;
      },
      place(idOrDefinition, x, y, options) {
        const structure = typeof idOrDefinition === "string"
          ? structures.get(`${definition.addonId}:${idOrDefinition}`) || structures.get(idOrDefinition)
          : { ...idOrDefinition, ...normalizedPattern(idOrDefinition?.pattern) };
        return structure?.rows ? placeStructure(grid, structure, x, y, options) : false;
      },
      placePattern(pattern, x, y, options) {
        const normalized = normalizedPattern(pattern);
        return normalized ? placeStructure(grid, normalized, x, y, options) : false;
      }
    },
    fixedMaps: {
      available: fixed.maps.length > 0,
      meta: fixed.maps.length ? { max: fixed.max, bossFloors: fixed.bossFloors, addonId: definition.addonId, generatorId: definition.id } : undefined,
      list: () => fixed.maps.map(entry => ({ floor: entry.floor, width: entry.width, height: entry.height })),
      get(selectedFloor = floor) {
        return fixed.maps.find(entry => entry.floor === selectedFloor) || fixed.maps[(selectedFloor - 1) % fixed.maps.length] || null;
      },
      apply(selectedFloor = floor) {
        return applyFixedMap(grid, ctx.fixedMaps.get(selectedFloor));
      },
      applyCurrent() {
        return ctx.fixedMaps.apply(floor);
      }
    },
    __meta: { floorColors, wallColors, floorTypes, textures, ambient }
  };
  return ctx;
}

function builtinMap(id, width, height, seed) {
  const rng = createRng(seed);
  if (id === "mixed") {
    const choices = ["rooms", "cave", "field", "maze", "grid", "circle-rooms"];
    return builtinMap(choices[Math.floor(rng() * choices.length)], width, height, seed ^ 0x6e44);
  }
  if (["rooms", "cave", "field", "maze"].includes(id)) return generateMap({ width, height, seed, type: id });
  if (id === "imperfect-maze" || id === "narrow-maze" || id === "wide-maze") {
    const result = generateMap({ width, height, seed, type: "maze" });
    if (id === "imperfect-maze") {
      for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) if (result.grid[y][x] && rng() < 0.09) result.grid[y][x] = 0;
    }
    if (id === "wide-maze") {
      const original = result.grid.map(row => [...row]);
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (!original[y][x]) {
            if (x + 1 < width - 1) result.grid[y][x + 1] = 0;
            if (y + 1 < height - 1) result.grid[y + 1][x] = 0;
          }
        }
      }
    }
    forceBorderWalls(result.grid);
    return { ...result, type: id };
  }
  const grid = makeGrid(width, height, 1);
  if (id === "open-space" || id === "single-room") {
    for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) grid[y][x] = id === "open-space" && rng() < 0.025 ? 1 : 0;
  } else if (id === "circle") {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.43;
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (Math.hypot((x - cx) * 1.05, y - cy) < radius) grid[y][x] = 0;
  } else if (id === "grid") {
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) if (x % 5 !== 0 || y % 5 !== 0) grid[y][x] = 0;
    }
  } else if (id === "snake") {
    let direction = 1;
    for (let y = 2; y < height - 2; y += 3) {
      if (direction > 0) {
        for (let x = 2; x < width - 2; x++) grid[y][x] = 0;
        if (y + 1 < height - 2) grid[y + 1][width - 3] = 0;
        if (y + 2 < height - 2) grid[y + 2][width - 3] = 0;
      } else {
        for (let x = width - 3; x >= 2; x--) grid[y][x] = 0;
        if (y + 1 < height - 2) grid[y + 1][2] = 0;
        if (y + 2 < height - 2) grid[y + 2][2] = 0;
      }
      direction *= -1;
    }
  } else if (id === "circle-rooms") {
    const cx = width / 2;
    const cy = height / 2;
    const orbit = Math.min(width, height) * 0.31;
    let previous = null;
    for (let room = 0; room < 8; room++) {
      const angle = room * Math.PI / 4;
      const center = { x: Math.round(cx + Math.cos(angle) * orbit), y: Math.round(cy + Math.sin(angle) * orbit) };
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (grid[center.y + oy]?.[center.x + ox] !== undefined) grid[center.y + oy][center.x + ox] = 0;
      if (previous) carveLine(grid, previous, center, 2);
      previous = center;
    }
    carveLine(grid, previous, { x: Math.round(cx + orbit), y: Math.round(cy) }, 2);
  } else {
    return generateMap({ width, height, seed, type: "rooms" });
  }
  forceBorderWalls(grid);
  ensureConnectivity(grid);
  return { grid, width, height, type: id, seed };
}

export function generateCompatibleMap({ width, height, seed, type, floor = 1, maxFloor = 10 }) {
  const safeWidth = clamp(Math.floor(width), 15, 160);
  const safeHeight = clamp(Math.floor(height), 15, 160);
  const definition = generators.get(type);
  if (!definition) return builtinMap(type, safeWidth, safeHeight, seed);
  const ctx = createLegacyContext({ definition, width: safeWidth, height: safeHeight, seed, floor, maxFloor });
  try {
    let returned;
    if (typeof definition.algorithm === "function") returned = definition.algorithm(ctx);
    else if (ctx.fixedMaps.available) ctx.fixedMaps.applyCurrent();
    if (Array.isArray(returned) && Array.isArray(returned[0])) {
      ctx.map.splice(0, ctx.map.length, ...returned.slice(0, safeHeight).map(row => Array.from({ length: safeWidth }, (_, x) => row[x] ? 1 : 0)));
    }
    forceBorderWalls(ctx.map);
    ensureConnectivity(ctx.map);
    const center = findNearestFloor(ctx.map, safeWidth / 2, safeHeight / 2);
    if (reachableCells(ctx.map, center).length < 12) return builtinMap("rooms", safeWidth, safeHeight, seed);
    return {
      grid: ctx.map,
      width: safeWidth,
      height: safeHeight,
      type,
      seed,
      tileMeta: ctx.__meta,
      addonId: definition.addonId,
      generatorName: definition.name || type,
      generatorMeta: definition.generatorMeta,
      visualProfile: definition.visualProfile || null,
      fixed: fixedMapBundle(definition)
    };
  } catch (error) {
    stats.rejected.push({ id: type, reason: `実行時フォールバック: ${String(error.message || error)}` });
    return builtinMap("rooms", safeWidth, safeHeight, seed);
  }
}

export function loadBlockData() {
  if (!blockDataPromise) {
    blockDataPromise = fetch("./assets/blockdata.json")
      .then(response => {
        if (!response.ok) throw new Error("BlockDim data unavailable");
        return response.json();
      })
      .then(data => ({
        dimensions: Array.isArray(data.dimensions) && data.dimensions.length
          ? data.dimensions
          : Array.from({ length: 26 }, (_, index) => ({
              key: String.fromCharCode(97 + index),
              name: `次元 ${String.fromCharCode(65 + index)}`,
              baseLevel: 1 + index * 100
            })),
        blocks1: Array.isArray(data.blocks1) ? data.blocks1 : [],
        blocks2: Array.isArray(data.blocks2) ? data.blocks2 : [],
        blocks3: Array.isArray(data.blocks3) ? data.blocks3 : []
      }));
  }
  return blockDataPromise;
}

function majority(values) {
  const counts = { less: 0, normal: 0, more: 0 };
  for (const value of values) if (value in counts) counts[value] += 1;
  if (counts.normal >= counts.more && counts.normal >= counts.less) return "normal";
  return counts.more >= counts.less ? "more" : "less";
}

export function composeBlockDimSpec(dimension, block1, block2, block3, nested = 1) {
  const blocks = [block1 || {}, block2 || {}, block3 || {}];
  const safeNested = clamp(Math.floor(Number(nested) || 1), 1, 99_999_999);
  const level = Math.max(1,
    Number(dimension?.baseLevel || 1) +
    blocks.reduce((sum, block) => sum + Number(block.level || 0), 0) +
    2600 * (safeNested - 1)
  );
  const sizeFactor = clamp(blocks.reduce((sum, block) => sum + Number(block.size || 0), 0), -2, 2);
  const depth = clamp(1 + blocks.reduce((sum, block) => sum + Number(block.depth || 0), 0), 1, 15);
  const typePool = [...new Set(blocks.map(block => block.type).filter(Boolean))];
  const bossFloors = [...new Set(blocks.flatMap(block => Array.isArray(block.bossFloors) ? block.bossFloors : []))]
    .map(Number)
    .filter(value => value >= 1 && value <= depth)
    .sort((a, b) => a - b);
  if (!bossFloors.length) bossFloors.push(depth);
  return {
    level,
    sizeFactor,
    depth,
    chestBias: majority(blocks.map(block => block.chest)),
    type: "mixed",
    typePool,
    bossFloors,
    nested: safeNested
  };
}

export function seedFromBlockSelection(dimensionKey, block1Key, block2Key, block3Key) {
  const text = `${dimensionKey}|${block1Key}|${block2Key}|${block3Key}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== "function") throw new Error("このブラウザは圧縮MODを展開できません");
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZip(file) {
  if (Number(file?.size || 0) > 64 * 1024 * 1024) throw new Error("MODは64MB以下にしてください");
  const data = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (let offset = data.length - 22; offset >= Math.max(0, data.length - 65557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      end = offset;
      break;
    }
  }
  if (end < 0) throw new Error("ZIP終端がありません");
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const files = new Map();
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("ZIP中央ディレクトリが壊れています");
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const filenameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(data.slice(cursor + 46, cursor + 46 + filenameLength)).replaceAll("\\", "/");
    if (name.startsWith("/") || name.includes("../") || /:\/\//.test(name)) throw new Error(`危険なパス: ${name}`);
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error(`ZIP項目が壊れています: ${name}`);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = data.slice(start, start + compressedSize);
    const bytes = compression === 0 ? compressed : compression === 8 ? await inflateRaw(compressed) : null;
    if (!bytes) throw new Error(`未対応の圧縮方式: ${compression}`);
    if (bytes.length > 16 * 1024 * 1024) throw new Error(`1ファイル16MBを超えています: ${name}`);
    files.set(name, bytes);
    cursor += 46 + filenameLength + extraLength + commentLength;
  }
  return files;
}

function safeV2Algorithm(raw) {
  const kind = raw.kind || raw.algorithm || "rooms";
  if (BUILTIN_GENERATORS.some(generator => generator.id === kind)) {
    return ctx => {
      const generated = builtinMap(kind, ctx.width, ctx.height, Math.floor(ctx.random() * 0xffffffff));
      for (let y = 0; y < ctx.height; y++) for (let x = 0; x < ctx.width; x++) ctx.map[y][x] = generated.grid[y][x];
    };
  }
  if (kind === "fixed" && Array.isArray(raw.layout)) {
    return ctx => applyFixedMap(ctx.map, {
      width: Math.max(...raw.layout.map(row => String(row).length)),
      height: raw.layout.length,
      layout: raw.layout.map(String)
    });
  }
  throw new Error(`v2未対応生成方式: ${kind}`);
}

export async function inspectYuActionModV2(file) {
  if (!file?.name?.toLowerCase().endsWith(".yuactionmod")) throw new Error("拡張子 .yuactionmod が必要です");
  const files = await readZip(file);
  const manifestBytes = files.get("manifest.json");
  if (!manifestBytes) throw new Error("manifest.json がありません");
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  const api = String(manifest.api);
  if (!["2", "2.0", "2.1"].includes(api) || !manifest.id) throw new Error("Yuソーカイアクション MOD v2 / 2.1ではありません");
  const internal = convertV2ManifestToMod3(manifest);
  if (/:\/\/|javascript:|data:text\/html/i.test(JSON.stringify(manifest))) throw new Error("外部URL・実行URLは使用できません");
  const id = String(manifest.id);
  const assets = new Map();
  const content = [["manifest.json", await sha256Hex(manifestBytes)]];
  for (const [name, bytes] of files) {
    if (!/^assets\/.+\.(png|webp|jpg|jpeg)$/i.test(name)) continue;
    const mime = name.toLowerCase().endsWith(".png") ? "image/png" : name.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg";
    const blob = new Blob([bytes], { type: mime });
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(blob);
      const valid = bitmap.width <= 4096 && bitmap.height <= 4096;
      bitmap.close();
      if (!valid) throw new Error(`画像は4096×4096以下にしてください: ${name}`);
    }
    assets.set(name, blob);
    content.push([name, await sha256Hex(bytes)]);
  }
  content.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const generators = (manifest.generators || []).map(raw => ({
    id: `${id}:${raw.id}`,
    name: raw.name || raw.id,
    description: raw.description || "",
    algorithm: safeV2Algorithm(raw),
    mixin: { tags: Array.isArray(raw.mixin?.tags) ? raw.mixin.tags.slice(0, 32).map(String) : [] },
    visualProfile: String(raw.visualProfile || "")
  }));
  const themes = api === "2.1" && Array.isArray(manifest.visuals?.themes) ? manifest.visuals.themes.slice(0, 32) : [];
  const version = String(manifest.version || "2.0.0");
  return { id, name: manifest.name || id, version, api, internal, generators, themes, assets,
    identity: { api: 2, id, version, content: await sha256Hex(stableStringify(content)) } };
}

export function activeUserV2Configuration() {
  return activeV2Packs.filter(pack => pack.generators.length || pack.themes.length).map(pack => pack.identity);
}

// Compile the registry changes in private. The resulting publisher only swaps
// prevalidated definitions and URLs following successful persistence.
export function stageUserV2Mods(packs) {
  const urls = new Map();
  const themes = new Map();
  const definitions = [];
  const ids = new Set();
  try {
    for (const pack of packs) {
      const { id } = pack;
      if (ids.has(id) || (addons.has(id) && addons.get(id).source !== "yuactionmod-v2")) throw new Error(`互換MOD IDが競合しています: ${id}`);
      ids.add(id);
      for (const [name, blob] of pack.assets) urls.set(`${id}:${name}`, URL.createObjectURL(blob));
      const themeIds = new Map();
      for (const raw of pack.themes) {
        const atlasPages = (Array.isArray(raw.atlasPages) ? raw.atlasPages : []).map(page => ({
          id: String(page?.id || "page"), path: String(page?.path || ""),
          tileWidth: Number(page?.tileWidth) || undefined, tileHeight: Number(page?.tileHeight) || undefined,
          url: urls.get(`${id}:${String(page?.path || "")}`) || ""
        })).filter(page => page.url);
        const theme = buildVisualTheme({
          id: String(raw.id || "theme"), name: String(raw.name || raw.id || "Theme"),
          mode: raw.mode === "extend" ? "extend" : "new", extends: raw.extends,
          palette: { glow: raw.palette?.glow, void: raw.palette?.void },
          floors: raw.floors, walls: raw.walls, props: raw.props, atlasPages
        }, id, reference => themes.get(reference) || null);
        themes.set(theme.id, theme);
        themeIds.set(String(raw.id || "theme"), theme.id);
      }
      definitions.push({ id, name: pack.name, version: pack.version, api: pack.api, blocks: {},
        generators: pack.generators.map(raw => ({ ...raw, visualProfile: themeIds.get(raw.visualProfile) ?? null })) });
    }
  } catch (error) {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    throw error;
  }
  const catalog = getGeneratorCatalog().filter(row => row.source !== "yuactionmod-v2");
  const generatorIds = new Set(catalog.map(row => row.id));
  for (const definition of definitions) for (const raw of definition.generators) {
    let id = generatorIds.has(raw.id) ? `${definition.id}:${raw.id}` : raw.id;
    let suffix = 2;
    while (generatorIds.has(id)) id = `${definition.id}:${raw.id}:${suffix++}`;
    generatorIds.add(id);
    catalog.push({ id, name: raw.name, description: raw.description,
      addonId: definition.id, source: "yuactionmod-v2", legacyId: raw.id,
      tags: raw.mixin.tags, generatorMeta: createGeneratorMeta(raw, id, definition.id, "yuactionmod-v2") });
  }
  return {
    getCatalog: () => catalog,
    discard() { for (const url of urls.values()) URL.revokeObjectURL(url); },
    publish() {
      for (const pack of activeV2Packs) addons.delete(pack.id);
      for (const [id, row] of generators) if (row.source === "yuactionmod-v2") generators.delete(id);
      for (const themeId of activeV2Themes) unregisterVisualTheme(themeId);
      for (const url of v2AssetUrls.values()) URL.revokeObjectURL(url);
      v2AssetUrls.clear();
      for (const [key, url] of urls) v2AssetUrls.set(key, url);
      for (const theme of themes.values()) publishVisualTheme(theme);
      for (const definition of definitions) registerDungeonAddon(definition, "yuactionmod-v2");
      activeV2Packs = packs;
      activeV2Themes = [...themes.keys()];
      stats.v2Packs = packs.length;
      stats.visualThemes = activeV2Themes.length;
    }
  };
}

export async function importYuActionModV2(file) {
  const pack = await inspectYuActionModV2(file);
  stageUserV2Mods([...activeV2Packs.filter(old => old.id !== pack.id), pack]).publish();
  return { id: pack.id, name: pack.name, generators: pack.generators.length, assets: pack.assets.size,
    visualThemes: pack.themes.length, api: pack.api, internal: pack.internal };
}

export function getV2AssetUrl(packId, assetPath) {
  return v2AssetUrls.get(`${packId}:${assetPath}`) || null;
}
