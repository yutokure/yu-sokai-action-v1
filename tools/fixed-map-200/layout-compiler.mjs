// Fixed Map 200 authoring compiler (FM-06).
//
// Authoring sources are readable character grids plus a legend. This module
// compiles them into the frozen FM-04 fixed-tile v1 resource (dense-v1) and
// performs only authoring-side checks; the shipped JSON is still validated by
// the production MOD 3.0 validator and fixed-tile compiler.
//
// Source shape (format "fixed-map-200-layout-v1"):
//   terrain:     rows; each character is a key of legend.floor or legend.wall
//   objects:     rows; "." = none, otherwise a key of legend.object (anchor cell)
//   decorations: rows; "." = none, otherwise a key of legend.decoration
// Bindings are emitted in first-use row-major order so that the output is
// deterministic and contains no unused bindings.
import { CORE_VISUAL_LIBRARY } from "../../src/core-visuals/catalog.js";
import { normalizeBinding, rotatedObjectFootprint, stableBindingKey } from "../../src/core-visuals/bindings.js";

export const LAYOUT_FORMAT = "fixed-map-200-layout-v1";
const EMPTY = ".";
const RESOURCE_FIELDS = ["id", "name", "description", "tags"];

function fail(source, message) {
  throw new Error(`${source?.canonicalId || source?.id || "layout"}: ${message}`);
}

function grid(source, name, { required = true } = {}) {
  const rows = source[name];
  if (rows === undefined && !required) return null;
  if (!Array.isArray(rows) || !rows.length || rows.some(row => typeof row !== "string")) fail(source, `${name} must be a non-empty string array`);
  return rows.map(row => [...row]);
}

// Equal bindings are merged by the same semantic key the runtime uses to
// reject duplicates (e.g. an explicit orientation 0 equals the default).
function bindingCollector(kind, library) {
  const table = [null];
  const byKey = new Map();
  return {
    table,
    index(legendKey, definition) {
      const identity = stableBindingKey(kind, normalizeBinding(kind, definition, { library }));
      if (byKey.has(identity)) return byKey.get(identity);
      table.push(structuredClone(definition));
      byKey.set(identity, table.length - 1);
      return table.length - 1;
    },
    kind
  };
}

export function objectFootprint(definition, library = CORE_VISUAL_LIBRARY) {
  const asset = library.asset(definition.asset);
  return rotatedObjectFootprint(asset.footprint, definition.orientation || 0);
}

export function compileLayout(source, { library = CORE_VISUAL_LIBRARY } = {}) {
  if (source?.format !== LAYOUT_FORMAT) fail(source, `format must be ${LAYOUT_FORMAT}`);
  const legend = source.legend || {};
  for (const kind of ["floor", "wall", "object", "decoration"]) {
    if (!legend[kind] || typeof legend[kind] !== "object") fail(source, `legend.${kind} is required`);
  }
  for (const key of Object.keys(legend.floor)) if (legend.wall[key]) fail(source, `terrain key ${key} is both floor and wall`);
  const terrainRows = grid(source, "terrain");
  const height = terrainRows.length;
  const width = terrainRows[0].length;
  const objectRows = grid(source, "objects", { required: false }) || Array.from({ length: height }, () => Array(width).fill(EMPTY));
  const decorationRows = grid(source, "decorations", { required: false }) || Array.from({ length: height }, () => Array(width).fill(EMPTY));
  for (const [name, rows] of [["terrain", terrainRows], ["objects", objectRows], ["decorations", decorationRows]]) {
    if (rows.length !== height || rows.some(row => row.length !== width)) fail(source, `${name} must be ${width}x${height}`);
  }

  const collectors = Object.fromEntries(["floor", "wall", "object", "decoration"].map(kind => [kind, bindingCollector(kind, library)]));
  const size = width * height;
  const tileMap = {
    format: "dense-v1",
    bindings: null,
    terrain: new Array(size).fill(0),
    floor: new Array(size).fill(0),
    wall: new Array(size).fill(0),
    object: new Array(size).fill(0),
    decoration: new Array(size).fill(0)
  };
  const occupied = new Map();
  const border = (x, y) => x === 0 || y === 0 || x === width - 1 || y === height - 1;

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    const key = terrainRows[y][x];
    if (legend.floor[key]) {
      if (border(x, y)) fail(source, `outer border must be wall at ${x},${y}`);
      tileMap.terrain[index] = 1;
      tileMap.floor[index] = collectors.floor.index(key, legend.floor[key]);
    } else if (legend.wall[key]) {
      tileMap.terrain[index] = 2;
      tileMap.wall[index] = collectors.wall.index(key, legend.wall[key]);
    } else fail(source, `unknown terrain key "${key}" at ${x},${y}`);
  }

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const key = objectRows[y][x];
    if (key === EMPTY) continue;
    const definition = legend.object[key];
    if (!definition) fail(source, `unknown object key "${key}" at ${x},${y}`);
    const asset = library.asset(definition.asset);
    if (asset.recommendedCollision !== definition.collision) fail(source, `${definition.asset} collision must be ${asset.recommendedCollision}`);
    for (const [dx, dy] of objectFootprint(definition, library)) {
      const cx = x + dx, cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height || border(cx, cy)) fail(source, `${definition.asset} footprint leaves the interior at ${cx},${cy}`);
      const cell = cy * width + cx;
      if (tileMap.terrain[cell] !== 1) fail(source, `${definition.asset} footprint covers wall at ${cx},${cy}`);
      if (occupied.has(cell)) fail(source, `${definition.asset} at ${x},${y} overlaps ${occupied.get(cell)} at ${cx},${cy}`);
      occupied.set(cell, `${definition.asset}@${x},${y}`);
    }
    tileMap.object[y * width + x] = collectors.object.index(key, definition);
  }

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const key = decorationRows[y][x];
    if (key === EMPTY) continue;
    const definition = legend.decoration[key];
    if (!definition) fail(source, `unknown decoration key "${key}" at ${x},${y}`);
    const cell = y * width + x;
    if (tileMap.terrain[cell] !== 1) fail(source, `decoration ${definition.asset} on wall at ${x},${y}`);
    if (occupied.has(cell)) fail(source, `decoration ${definition.asset} at ${x},${y} is inside ${occupied.get(cell)}`);
    tileMap.decoration[cell] = collectors.decoration.index(key, definition);
  }

  tileMap.bindings = Object.fromEntries(Object.entries(collectors).map(([kind, collector]) => [kind, collector.table]));
  const resource = {};
  for (const field of RESOURCE_FIELDS) if (source[field] !== undefined) resource[field] = structuredClone(source[field]);
  resource.kind = "fixed-tile";
  resource.space = { mode: "fixed", width, height };
  resource.tileMap = tileMap;
  // Fixed-tile v1.1 (optional): authored start cell; validated by the runtime.
  if (source.spawn !== undefined) resource.spawn = structuredClone(source.spawn);
  if (source.visualScene) resource.visualScene = source.visualScene;
  if (source.audioScene) resource.audioScene = source.audioScene;
  return resource;
}

// Derived collision of a compiled resource, using the same Core footprints and
// collision declarations as the runtime compiler: 1 = blocked, 0 = passable.
export function derivedCollision(resource, library = CORE_VISUAL_LIBRARY) {
  const { width, height } = resource.space;
  const { tileMap } = resource;
  const blocked = Uint8Array.from(tileMap.terrain, value => value === 2 ? 1 : 0);
  const objectKind = new Array(width * height).fill(null);
  for (let index = 0; index < width * height; index++) {
    const bindingIndex = tileMap.object[index];
    if (!bindingIndex) continue;
    const binding = tileMap.bindings.object[bindingIndex];
    const x = index % width, y = Math.floor(index / width);
    for (const [dx, dy] of objectFootprint(binding, library)) {
      const cell = (y + dy) * width + x + dx;
      objectKind[cell] = { asset: binding.asset, collision: binding.collision, anchor: index === cell };
      if (binding.collision === "blocking") blocked[cell] = 1;
    }
  }
  return { width, height, blocked, objectKind };
}
