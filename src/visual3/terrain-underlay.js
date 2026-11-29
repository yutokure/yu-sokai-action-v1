export const TERRAIN_UNDERLAY_NEIGHBORS = Object.freeze([
  Object.freeze({ key: "northWest", dx: -1, dy: -1 }),
  Object.freeze({ key: "north", dx: 0, dy: -1 }),
  Object.freeze({ key: "northEast", dx: 1, dy: -1 }),
  Object.freeze({ key: "east", dx: 1, dy: 0 }),
  Object.freeze({ key: "southEast", dx: 1, dy: 1 }),
  Object.freeze({ key: "south", dx: 0, dy: 1 }),
  Object.freeze({ key: "southWest", dx: -1, dy: 1 }),
  Object.freeze({ key: "west", dx: -1, dy: 0 })
]);

const UNDERLAY_GRID = Object.freeze([
  Object.freeze(["northWest", "north", "northEast"]),
  Object.freeze(["west", "center", "east"]),
  Object.freeze(["southWest", "south", "southEast"])
]);

function terrainKindOf(tile) {
  return tile?.terrainKind === "floor" || tile?.terrainKind === "wall"
    ? tile.terrainKind
    : tile?.collision ? "wall" : "floor";
}

function sourceColor(material, asset, color) {
  const selected = material?.representativeColor ?? material?.color ?? asset?.color ?? color ?? null;
  return typeof selected === "string" && selected.length ? selected : null;
}

export function terrainUnderlaySource({
  materialSetId = null,
  materialId = null,
  material = null,
  asset = null,
  color = null
} = {}) {
  const identity = materialId ?? material?.runtimeId ?? material?.id ?? asset?.id ?? null;
  if (identity === null && !sourceColor(material, asset, color)) return Object.freeze({ state: "unknown" });
  return Object.freeze({
    state: "materialized",
    materialSetId: materialSetId === null ? null : String(materialSetId),
    materialId: identity === null ? null : String(identity),
    material,
    asset,
    color: sourceColor(material, asset, color)
  });
}

export function terrainUnderlaySourceFromResolved(resolved) {
  const primary = resolved?.primary || resolved || null;
  if (!primary) return Object.freeze({ state: "unknown" });
  return terrainUnderlaySource({
    materialSetId: primary.materialSet || null,
    materialId: primary.resolvedId || primary.material?.runtimeId || primary.material?.id || primary.asset?.id || null,
    material: primary.material || null,
    asset: primary.asset || null,
    color: primary.minimapColor || resolved?.minimapColor || null
  });
}

function sourceForNeighbor(value) {
  if (value?.state === "unknown" || value?.state === "world-border") return Object.freeze({ state: value.state });
  if (value?.source) return value.source;
  if (value?.state === "materialized") return value;
  return Object.freeze({ state: "unknown" });
}

function commonNeighborSource(neighbors) {
  let selected = null;
  for (const { key } of TERRAIN_UNDERLAY_NEIGHBORS) {
    const source = neighbors[key];
    if (source?.state !== "materialized" || !source.materialId) return null;
    const identity = `${source.materialSetId || ""}/${source.materialId}`;
    if (selected && selected.identity !== identity) return null;
    selected = { identity, source };
  }
  return selected?.source || null;
}

/**
 * Build the compositing plan for one terrain cell. A collision wall's own
 * floor binding is deliberately excluded: it may be only a generation-time
 * reservation. Its transparent pixels are filled from the corresponding
 * materialized neighbor cells instead.
 */
export function resolveTerrainUnderlayPlan({ tile, resolved, centerSource = null, neighbors = {} } = {}) {
  const center = centerSource || terrainUnderlaySourceFromResolved(resolved);
  if (terrainKindOf(tile) !== "wall") {
    return Object.freeze({ kind: "single", center });
  }

  const sources = {};
  for (const { key } of TERRAIN_UNDERLAY_NEIGHBORS) sources[key] = sourceForNeighbor(neighbors[key]);
  return Object.freeze({
    kind: "neighbor-field",
    center: commonNeighborSource(sources) || Object.freeze({ state: "reserved-floor-ignored" }),
    neighbors: Object.freeze(sources)
  });
}

/** Draw one resolved plan; material identity remains available for future texture sampling. */
export function drawTerrainUnderlayPlan(context, plan, x, y, size) {
  if (!context || !plan) return;
  if (plan.kind === "single") {
    const source = plan.center;
    if (source?.state !== "materialized" || source.color === null) return;
    context.fillStyle = source.color;
    context.fillRect(x, y, size + 1, size + 1);
    return;
  }
  if (plan.kind !== "neighbor-field") return;

  const cell = size / 3;
  for (let row = 0; row < UNDERLAY_GRID.length; row++) {
    for (let column = 0; column < UNDERLAY_GRID[row].length; column++) {
      const key = UNDERLAY_GRID[row][column];
      const source = key === "center" ? plan.center : plan.neighbors[key];
      if (source?.state !== "materialized" || source.color === null) continue;
      const left = x + column * cell;
      const top = y + row * cell;
      const right = x + (column + 1) * cell;
      const bottom = y + (row + 1) * cell;
      context.fillStyle = source.color;
      context.fillRect(left, top, right - left + (column < 2 ? 0.5 : 0), bottom - top + (row < 2 ? 0.5 : 0));
    }
  }
}

export function legacyTerrainUnderlayMaterial(materialSet, tile, primaryMaterial) {
  if (terrainKindOf(tile) === "wall") return null;
  const floors = materialSet?.floors;
  const rawIndex = tile?.floorMaterial === null || tile?.floorMaterial === undefined || tile?.floorMaterial === ""
    ? -1
    : Number(tile.floorMaterial);
  const floorMaterial = Array.isArray(floors)
    && Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < floors.length
    ? floors[rawIndex]
    : null;
  return primaryMaterial || floorMaterial || null;
}
