import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import {
  commitFixedTilePlacement,
  fixedTilePlacementCollisionAt,
  prepareFixedTilePlacement
} from "./fixed-tile-overlay-cache.js";
import { invalidateFixedTilePlacementCaches } from "./render-cache.js";

/**
 * Apply a fixed-tile placement to a gameplay map and synchronize its collision
 * grid and local visual caches. x/y are map-local cell coordinates.
 */
export function updateFixedTilePlacementForMap(map, x, y, placement = {}, {
  library = CORE_VISUAL_LIBRARY,
  halo = 1,
  invalidateNavigation
} = {}) {
  if (!map?.worldMap || !Array.isArray(map.grid)) throw new Error("game map with a fixed-tile world and collision grid is required");
  if (typeof invalidateNavigation !== "function") throw new Error("navigation invalidation callback is required");
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new Error("map-local placement coordinates must be integers");

  const world = map.worldMap;
  const originX = map.originX ?? world.fragment?.bounds?.x ?? 0;
  const originY = map.originY ?? world.fragment?.bounds?.y ?? 0;
  if (!Number.isSafeInteger(originX) || !Number.isSafeInteger(originY)) throw new Error("game map origin must use integer coordinates");
  const worldX = originX + x;
  const worldY = originY + y;
  if (!Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) throw new Error("placement coordinates exceed the safe integer range");

  const plan = prepareFixedTilePlacement(world, worldX, worldY, placement, { library, halo });
  const localCell = cell => ({ x: cell.x - originX, y: cell.y - originY });
  const visualCells = plan.visualCells.map(localCell);
  const collisionCells = plan.collisionCells.map(localCell);
  const gridWrites = [];
  let passabilityChanged = false;

  for (const cell of collisionCells) {
    const row = map.grid[cell.y];
    if (!Array.isArray(row) || cell.x < 0 || cell.x >= row.length) {
      throw new Error(`game collision grid does not cover fixed-tile footprint at ${cell.x},${cell.y}`);
    }
    const worldCellX = originX + cell.x;
    const worldCellY = originY + cell.y;
    const collision = fixedTilePlacementCollisionAt(world, plan, worldCellX, worldCellY);
    const previous = row[cell.x];
    gridWrites.push({ row, x: cell.x, worldX: worldCellX, worldY: worldCellY });
    if (Boolean(previous) !== Boolean(collision)) passabilityChanged = true;
  }
  for (const cell of visualCells) {
    const row = map.grid[cell.y];
    if (!Array.isArray(row) || cell.x < 0 || cell.x >= row.length) {
      throw new Error(`game collision grid does not cover fixed-tile visual footprint at ${cell.x},${cell.y}`);
    }
  }

  const placementResult = commitFixedTilePlacement(world, plan);
  for (const write of gridWrites) write.row[write.x] = world.collisionAt(write.worldX, write.worldY);
  const cacheInvalidation = invalidateFixedTilePlacementCaches(
    map,
    visualCells,
    placementResult.affectedRenderChunks,
    { halo }
  );
  if (passabilityChanged) invalidateNavigation();

  return Object.freeze({
    ...placementResult,
    affectedCells: Object.freeze(visualCells),
    passabilityChanged,
    cacheInvalidation: Object.freeze(cacheInvalidation)
  });
}
