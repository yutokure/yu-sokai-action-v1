import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { applyObjectCollisionMask, normalizeBinding, rotatedObjectFootprint, stableBindingKey } from "../core-visuals/bindings.js";
import { createMapFragment } from "../worldgen3/map-fragment.js";

export class FixedTileReferenceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FixedTileReferenceError";
    this.code = code;
  }
}

function materialSetParts(reference) {
  const parts = String(reference || "").split(":");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new FixedTileReferenceError("unqualified-material-set", `materialSet must be fully qualified: ${reference}`);
  }
  return { packId: parts[0], localId: parts[1] };
}

function lookupSet(reference, resources) {
  if (resources instanceof Map) return resources.get(reference) || null;
  if (typeof resources === "function") return resources(reference) || null;
  return resources?.[reference] || null;
}

export function resolveFixedTileMaterialReference(reference, resources) {
  const { materialSet, material, kind } = reference;
  const set = lookupSet(materialSet, resources);
  if (!set) throw new FixedTileReferenceError("material-set-missing", `materialSet does not exist: ${materialSet}`);
  const expected = kind === "wall" ? set.walls || [] : set.floors || [];
  const opposite = kind === "wall" ? set.floors || [] : set.walls || [];
  const matches = entries => entries.find(entry => String(entry?.id || entry?.localId || "").split(":").at(-1) === material);
  const resolved = matches(expected);
  if (resolved) return Object.freeze({ set, material: resolved, kind });
  if (matches(opposite)) {
    throw new FixedTileReferenceError("material-kind-mismatch", `${materialSet}:${material} is not a ${kind} material`);
  }
  throw new FixedTileReferenceError("material-missing", `${materialSet} has no ${kind} material ${material}`);
}

export function fixedTileMaterialReferences(resource) {
  const tables = resource?.tileMap?.bindings || {};
  const references = new Map();
  for (const kind of ["floor", "wall"]) {
    for (const binding of tables[kind] || []) {
      if (!binding?.materialSet) continue;
      const row = Object.freeze({
        type: "materialSet",
        reference: binding.materialSet,
        materialSet: binding.materialSet,
        material: binding.material,
        kind,
        resourceId: resource.id || resource.localId || null
      });
      references.set(`${kind}|${binding.materialSet}|${binding.material}`, row);
    }
  }
  return [...references.values()];
}

function validateLocalMaterialReferences(resource, ownerPackId, resources) {
  for (const reference of fixedTileMaterialReferences(resource)) {
    const packId = materialSetParts(reference.materialSet).packId;
    if (packId !== ownerPackId) continue;
    try {
      resolveFixedTileMaterialReference(reference, resources);
    } catch (error) {
      if (error instanceof FixedTileReferenceError && error.code === "material-set-missing") {
        throw new FixedTileReferenceError("local-material-set-missing", `local materialSet is missing: ${reference.materialSet}`);
      }
      throw error;
    }
  }
}

function bindingTable(kind, raw, library) {
  const table = [null];
  const keys = new Set();
  for (let index = 1; index < raw.length; index++) {
    const binding = normalizeBinding(kind, raw[index], { library });
    const key = stableBindingKey(kind, binding);
    if (keys.has(key)) throw new Error(`duplicate ${kind} binding at index ${index}`);
    keys.add(key);
    table[index] = binding;
  }
  return Object.freeze(table);
}

function borderCell(x, y, width, height) {
  return x === 0 || y === 0 || x === width - 1 || y === height - 1;
}

function largestPassableRegion(terrain, blocked, width, height) {
  const label = new Int32Array(width * height);
  const sizes = [0];
  for (let start = 0; start < label.length; start++) {
    if (label[start] || terrain[start] !== 1 || blocked.has(start)) continue;
    const id = sizes.length;
    let count = 0;
    const stack = [start];
    label[start] = id;
    while (stack.length) {
      const cell = stack.pop();
      count++;
      const x = cell % width;
      const y = (cell - x) / width;
      for (const next of [x > 0 ? cell - 1 : -1, x < width - 1 ? cell + 1 : -1, y > 0 ? cell - width : -1, y < height - 1 ? cell + width : -1]) {
        if (next < 0 || label[next] || terrain[next] !== 1 || blocked.has(next)) continue;
        label[next] = id;
        stack.push(next);
      }
    }
    sizes[id] = count;
  }
  let best = 0;
  for (let id = 1; id < sizes.length; id++) if (sizes[id] > sizes[best]) best = id;
  return { label, best };
}

// Fixed-tile v1.1: the authored spawn must stand on open floor (not under a
// blocking footprint) inside the map's main explorable region. A bad value is
// rejected, never moved.
function checkedSpawn(resource, blockingCells) {
  if (resource.spawn === undefined) return null;
  const { width, height } = resource.space;
  const { x, y } = resource.spawn;
  const index = y * width + x;
  if (resource.tileMap.terrain[index] !== 1) throw new Error(`spawn ${x},${y} is not a floor cell`);
  if (borderCell(x, y, width, height)) throw new Error(`spawn ${x},${y} is on the outer border`);
  const blocked = new Set(blockingCells);
  if (blocked.has(index)) throw new Error(`spawn ${x},${y} is inside a blocking object footprint`);
  const { label, best } = largestPassableRegion(resource.tileMap.terrain, blocked, width, height);
  if (label[index] !== best) throw new Error(`spawn ${x},${y} is not connected to the main explorable region`);
  return Object.freeze({ x, y });
}

export function compileFixedTileDescriptor(resource, {
  ownerPackId = resource?.packId || String(resource?.id || "").split(":")[0],
  materialSets = new Map(),
  library = CORE_VISUAL_LIBRARY
} = {}) {
  if (resource?.kind !== "fixed-tile" || resource.space?.mode !== "fixed" || !resource.tileMap) {
    throw new Error("fixed-tile compiler requires a validated fixed-tile resource");
  }
  const { width, height } = resource.space;
  const size = width * height;
  if (!Number.isSafeInteger(size) || size > 65_536) throw new Error(`fixed-tile exceeds 65,536 cells: ${resource.id}`);
  const tileMap = resource.tileMap;
  const bindings = Object.freeze(Object.fromEntries(["floor", "wall", "object", "decoration"].map(kind => [
    kind,
    bindingTable(kind, tileMap.bindings[kind], library)
  ])));
  validateLocalMaterialReferences(resource, ownerPackId, materialSets);

  const terrain = tileMap.terrain;
  const objectCells = new Map();
  const blockingCells = [];
  const anchors = [];
  for (let index = 0; index < size; index++) {
    const x = index % width;
    const y = Math.floor(index / width);
    const objectIndex = tileMap.object[index];
    const decorationIndex = tileMap.decoration[index];
    if (objectIndex > 0) {
      const binding = bindings.object[objectIndex];
      const asset = library.asset(binding.asset);
      if (asset.footprint.length > 1 && binding.orientation !== 0) {
        throw new Error(`${asset.id} multi-cell orientation must be 0 in fixed-tile v1`);
      }
      const footprint = rotatedObjectFootprint(asset.footprint, binding.orientation);
      const occupied = [];
      for (const [dx, dy] of footprint) {
        const cellX = x + dx;
        const cellY = y + dy;
        if (cellX < 0 || cellY < 0 || cellX >= width || cellY >= height) {
          throw new Error(`${asset.id} footprint leaves map at ${cellX},${cellY}`);
        }
        if (borderCell(cellX, cellY, width, height)) {
          throw new Error(`${asset.id} footprint overlaps outer border at ${cellX},${cellY}`);
        }
        const cell = cellY * width + cellX;
        if (terrain[cell] !== 1) throw new Error(`${asset.id} footprint overlaps wall at ${cellX},${cellY}`);
        if (tileMap.decoration[cell] > 0) throw new Error(`${asset.id} footprint overlaps a decoration at ${cellX},${cellY}`);
        const previous = objectCells.get(cell);
        if (previous) throw new Error(`${asset.id} footprint overlaps ${previous.assetId} at ${cellX},${cellY}`);
        objectCells.set(cell, { assetId: asset.id, anchorIndex: index });
        occupied.push(cell);
      }
      if (binding.collision === "blocking") blockingCells.push(...occupied);
      const maxX = Math.max(...footprint.map(([dx]) => dx));
      const maxY = Math.max(...footprint.map(([, dy]) => dy));
      anchors.push(Object.freeze({
        x, y, index, type: "object", bindingIndex: objectIndex,
        width: maxX + 1, height: maxY + 1, footprint: Object.freeze(footprint.map(point => Object.freeze([...point])))
      }));
    }
    if (decorationIndex > 0) {
      const occupant = objectCells.get(index);
      if (occupant) throw new Error(`decoration at ${x},${y} overlaps object footprint ${occupant.assetId}`);
      anchors.push(Object.freeze({ x, y, index, type: "decoration", bindingIndex: decorationIndex, width: 1, height: 1 }));
    }
  }
  anchors.sort((left, right) => left.index - right.index || left.type.localeCompare(right.type));
  blockingCells.sort((left, right) => left - right);
  const spawn = checkedSpawn(resource, blockingCells);
  return Object.freeze({
    kind: "fixed-tile",
    resource,
    width,
    height,
    size,
    bindings,
    anchors: Object.freeze(anchors),
    blockingCells: Object.freeze(blockingCells),
    spawn,
    materialReferences: Object.freeze(fixedTileMaterialReferences(resource))
  });
}

export function materializeFixedTileFragment(descriptor) {
  if (descriptor?.kind !== "fixed-tile") throw new Error("fixed-tile descriptor is required");
  const { width, height, size, resource } = descriptor;
  const fragment = createMapFragment({ x: 0, y: 0, width, height });
  for (const kind of ["floor", "wall", "object", "decoration"]) {
    fragment[`${kind}Bindings`] = descriptor.bindings[kind].slice();
  }
  const tileMap = resource.tileMap;
  for (let index = 0; index < size; index++) {
    fragment.floorMask[index] = tileMap.terrain[index] === 1 ? 1 : 0;
    fragment.wallMask[index] = tileMap.terrain[index] === 2 ? 1 : 0;
    fragment.floorMaterialMap[index] = tileMap.floor[index];
    fragment.wallMaterialMap[index] = tileMap.wall[index];
    fragment.objectMap[index] = tileMap.object[index];
    fragment.decorationMap[index] = tileMap.decoration[index];
  }
  applyObjectCollisionMask(fragment);
  fragment.fixedTile = true;
  fragment.fixedTileAnchors = descriptor.anchors;
  return fragment;
}
