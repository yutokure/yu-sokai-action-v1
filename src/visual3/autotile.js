import { peekWorldTile } from "./world-read.js";

const BITS = Object.freeze({ north: 1, northEast: 2, east: 4, southEast: 8, south: 16, southWest: 32, west: 64, northWest: 128 });

function terrainKindOf(tile) {
  return tile?.terrainKind === "floor" || tile?.terrainKind === "wall"
    ? tile.terrainKind
    : tile?.collision ? "wall" : "floor";
}

export const WALL_TEXTURE_TRANSFORM = Object.freeze({
  GRID_MIRROR: "grid-mirror",
  FLIP_X: 1,
  FLIP_Y: 2
});

export function normalizeBlobMask(mask) {
  let value = Number(mask) & 255;
  if (!(value & BITS.north) || !(value & BITS.east)) value &= ~BITS.northEast;
  if (!(value & BITS.east) || !(value & BITS.south)) value &= ~BITS.southEast;
  if (!(value & BITS.south) || !(value & BITS.west)) value &= ~BITS.southWest;
  if (!(value & BITS.west) || !(value & BITS.north)) value &= ~BITS.northWest;
  return value & 255;
}

export function wallTextureOrientation(material, worldX, worldY) {
  if (material?.wallTextureTransform !== WALL_TEXTURE_TRANSFORM.GRID_MIRROR
    || !Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) return 0;
  return (worldX % 2 !== 0 ? WALL_TEXTURE_TRANSFORM.FLIP_X : 0)
    | (worldY % 2 !== 0 ? WALL_TEXTURE_TRANSFORM.FLIP_Y : 0);
}

export const BLOB47_MASKS = Object.freeze([...new Set(Array.from({ length: 256 }, (_, mask) => normalizeBlobMask(mask)))].sort((a, b) => a - b));
const BLOB47_INDEX = new Map(BLOB47_MASKS.map((mask, index) => [mask, index]));

export const AUTOTILE_KEY_FORMAT = Object.freeze({
  RAW_MASK: "raw-mask",
  BLOB47_INDEX: "blob47-index"
});

export function blob47Index(mask) {
  return BLOB47_INDEX.get(normalizeBlobMask(mask));
}

// Materials without a format marker retain the historical MOD raw-mask
// contract. Canonical-index materials must declare their format explicitly;
// selection never probes one representation after the other.
export function selectAutotileReference(material, connectionMask, canonicalIndex = blob47Index(connectionMask)) {
  const table = material?.autotile;
  if (!table || typeof table !== "object" || !Number.isInteger(connectionMask) || connectionMask < 0 || connectionMask > 255) return null;

  const format = material.autotileKeyFormat === undefined
    ? AUTOTILE_KEY_FORMAT.RAW_MASK
    : material.autotileKeyFormat;
  if (format === AUTOTILE_KEY_FORMAT.RAW_MASK) return table[String(connectionMask)] || null;
  if (format === AUTOTILE_KEY_FORMAT.BLOB47_INDEX && Number.isInteger(canonicalIndex)) {
    return table[String(canonicalIndex)] || null;
  }
  return null;
}

// Materials connect by topology group, not by their numeric slot.  Keeping
// this predicate beside the shared Blob47 helpers prevents each renderer from
// quietly inventing a different notion of "same terrain".
export function materialConnects(left, right) {
  if (!left || !right) return false;
  const leftGroup = left.connectGroup || left.id;
  const rightGroup = right.connectGroup || right.id;
  return Boolean(leftGroup && rightGroup) && String(leftGroup) === String(rightGroup);
}

export function neighborMask8(matches, x, y) {
  let mask = 0;
  if (matches(x, y - 1)) mask |= BITS.north;
  if (matches(x + 1, y - 1)) mask |= BITS.northEast;
  if (matches(x + 1, y)) mask |= BITS.east;
  if (matches(x + 1, y + 1)) mask |= BITS.southEast;
  if (matches(x, y + 1)) mask |= BITS.south;
  if (matches(x - 1, y + 1)) mask |= BITS.southWest;
  if (matches(x - 1, y)) mask |= BITS.west;
  if (matches(x - 1, y - 1)) mask |= BITS.northWest;
  return mask;
}

function validNumericIndex(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return -1;
  if (value === null || value === undefined || value === "") return -1;
  if (number < 0) return -1;
  return number;
}

function neighborMaterialRecord(tile, wall, materials) {
  if (!tile || !Array.isArray(materials) || !materials.length) return null;
  const raw = wall ? tile.wallMaterial : tile.floorMaterial;
  const index = validNumericIndex(raw);
  if (index < 0 || index >= materials.length) return null;
  return materials[index] || null;
}

// Deprecated numeric compatibility export (GI-CONN-01). The canonical
// connectivity predicate is materialConnects (connectGroup, falling back to
// normalized material id). When material records are available this shim
// normalizes numeric slots to records and delegates to the canonical rule so
// legacy and modern paths agree. Pure-numeric callers without records keep the
// single-set numeric equality only as a deprecated fallback, and invalid
// numeric input never aliases another material (isolated mask, no modulo).
export function materialBlob47Index(world, x, y, materialId, { wall = false, material = null, materials = null, connects = materialConnects } = {}) {
  const centerRecord = (material && typeof material === "object") ? material
    : (materialId && typeof materialId === "object") ? materialId
    : Array.isArray(materials) ? neighborMaterialRecord({ collision: wall ? 1 : 0, floorMaterial: materialId, wallMaterial: materialId }, wall, materials) : null;
  if (centerRecord || Array.isArray(materials)) {
    if (!centerRecord) return blob47Index(0);
    const mask = neighborMask8((tx, ty) => {
      const tile = peekWorldTile(world, tx, ty);
      if (!tile || tile.unknown) return false;
      if ((terrainKindOf(tile) === "wall") !== Boolean(wall)) return false;
      const neighborRecord = neighborMaterialRecord(tile, wall, materials)
        || (terrainKindOf(tile) === "wall" ? tile.wallMaterialDefinition : tile.floorMaterialDefinition)
        || null;
      if (!neighborRecord) return false;
      return connects(centerRecord, neighborRecord);
    }, x, y);
    return blob47Index(mask);
  }
  const centerIndex = validNumericIndex(materialId);
  if (centerIndex < 0 && !(materialId === 0)) {
    if (!(Number(materialId) === 0)) return blob47Index(0);
  }
  const mask = neighborMask8((tx, ty) => {
    // Peek only: an autotile neighbour query must not materialize a chunk, and a
    // non-resident neighbour simply does not connect (GB-ACCESS-2 / GB-WINDOW-2).
    const tile = peekWorldTile(world, tx, ty);
    if (!tile || tile.unknown) return false;
    return wall
      ? terrainKindOf(tile) === "wall" && tile.wallMaterial === materialId
      : terrainKindOf(tile) === "floor" && tile.floorMaterial === materialId;
  }, x, y);
  return blob47Index(mask);
}

export function transitionOwner(left, right) {
  if (!left) return right || null;
  if (!right) return left;
  const leftPriority = Number(left.transitionPriority) || 0;
  const rightPriority = Number(right.transitionPriority) || 0;
  if (leftPriority !== rightPriority) return leftPriority > rightPriority ? left : right;
  return String(left.id || "").localeCompare(String(right.id || "")) <= 0 ? left : right;
}

export function transitionEdges(world, x, y, material) {
  const edges = [];
  const center = peekWorldTile(world, x, y);
  const centerKind = terrainKindOf(center);
  for (const [name, dx, dy] of [["north", 0, -1], ["east", 1, 0], ["south", 0, 1], ["west", -1, 0]]) {
    const neighbor = peekWorldTile(world, x + dx, y + dy);
    if (!neighbor || neighbor.unknown) continue;
    if (terrainKindOf(neighbor) !== centerKind) continue;
    const neighborMaterial = centerKind === "wall" ? neighbor.wallMaterialDefinition : neighbor.floorMaterialDefinition;
    if (!neighborMaterial || materialConnects(material, neighborMaterial)) continue;
    if (transitionOwner(material, neighborMaterial) === material) edges.push(name);
  }
  return edges;
}
