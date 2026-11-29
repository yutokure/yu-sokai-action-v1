import { generateChallengeTerrain } from "./challenge-terrain.js";
import { challengeFloorSeed } from "./challenge-dungeons.js";
import { LEGACY_VISUAL_PROFILES } from "./legacy-visual-registry.js";
import { findNearestFloor, reachableCellCoverage } from "./generator.js";

const bossSize = 10;
const bossRadius = 0.56;
const narrowBossRadius = 0.42;
const encounterDistance = 6;
export const CHALLENGE_STAIR_DISTANCE = 0.75;

export function createStandardChallengeTerrain(dungeon, world, floor, rootSeed) {
  const seed = challengeFloorSeed(rootSeed, floor.outerFloor);
  const type = dungeon.generatorId;
  const generationType = Object.freeze({ kind: "generator", id: type });
  const challengeAppearanceProfile = world.appearance.profile;
  const visualProfile = LEGACY_VISUAL_PROFILES[challengeAppearanceProfile].baseThemeId;
  const metadata = { type, seed, generationType, generationKind: generationType.kind, visualProfile, challengeAppearanceProfile };
  if (!floor.boss) return { ...generateChallengeTerrain({ width: floor.objectiveSize,
    height: floor.objectiveSize, seed, type }), ...metadata };

  // Keep the classic arena's player, boss and stair positions; other floors
  // retain the selected dungeon's structural generation profile.
  const size = floor.objectiveSize;
  const start = Math.floor((size - bossSize) / 2);
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) =>
    Number(x < start || y < start || x >= start + bossSize || y >= start + bossSize)));
  return { ...metadata, grid, width: size, height: size, placedObjectives: {
    spawn: { x: start + 1, y: start + bossSize - 2 }, stairs: { x: start + bossSize - 2, y: start + 1 }
  }, challengeBossPosition: { x: start + bossSize / 2 + 0.5, y: start + bossSize / 2 + 0.5 } };
}

function cellCenter({ x, y }) {
  return { x: x + 0.5, y: y + 0.5 };
}

function nearestEncounterStart(grid, preferred) {
  let closest = null;
  let closestDistance = Infinity;
  for (const [y, row] of grid.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== 0) continue;
      const distance = Math.abs(x + 0.5 - preferred.x) + Math.abs(y + 0.5 - preferred.y);
      if (distance >= closestDistance) continue;
      const adjacent = Number(row[x - 1] === 0) + Number(row[x + 1] === 0)
        + Number(grid[y - 1]?.[x] === 0) + Number(grid[y + 1]?.[x] === 0);
      // Every component with space for the player, a foe and the exit has
      // a floor with at least two open neighbors.
      if (adjacent < 2) continue;
      closest = cellCenter({ x, y });
      closestDistance = distance;
    }
  }
  return closest;
}

export function challengeVisitLayout(map) {
  const authored = map.objectiveHandoff ?? map.placedObjectives;
  const fixedSpawn = authored?.spawn ?? map.authoredSpawn;
  let spawn = fixedSpawn ? cellCenter(fixedSpawn) : findNearestFloor(map.grid, map.width / 2, map.height / 2);
  let coverage = reachableCellCoverage(map.grid, spawn);
  if (!fixedSpawn && !authored?.stairs && coverage.cells.length < 3) {
    const alternate = nearestEncounterStart(map.grid, spawn);
    if (alternate) {
      spawn = alternate;
      coverage = reachableCellCoverage(map.grid, spawn);
    }
  }
  const { cells, mask } = coverage;
  const stairs = authored?.stairs ? cellCenter(authored.stairs) : cellCenter(cells.at(-1) ?? spawn);
  const stairX = Math.floor(stairs.x);
  const stairY = Math.floor(stairs.y);
  if (cells.length < 3 || spawn.x === stairs.x && spawn.y === stairs.y
    || stairX < 0 || stairX >= map.width || stairY < 0 || stairY >= map.height
    || !mask[stairY * map.width + stairX]) {
    throw new Error("The visit has no reachable exit");
  }
  return { spawn, stairs, cells, mask };
}

export function challengePointFits(grid, { x, y }, radius) {
  const left = Math.floor(x - radius);
  const right = Math.floor(x + radius);
  const top = Math.floor(y - radius);
  const bottom = Math.floor(y + radius);
  return grid[top]?.[left] === 0 && grid[top]?.[right] === 0
    && grid[bottom]?.[left] === 0 && grid[bottom]?.[right] === 0;
}

function placementFits(grid, { x, y }, radius) {
  const right = Math.floor(x + radius);
  const bottom = Math.floor(y + radius);
  for (let row = Math.floor(y - radius); row <= bottom; row++) {
    for (let column = Math.floor(x - radius); column <= right; column++) {
      if (grid[row]?.[column] !== 0) return false;
    }
  }
  return true;
}

export function challengeBossPlacement(map, { spawn, stairs, cells }) {
  const separate = point => (point.x !== spawn.x || point.y !== spawn.y)
    && (point.x !== stairs.x || point.y !== stairs.y);
  const preferred = map.challengeBossPosition;
  if (preferred && separate(preferred)
    && cells.some(cell => cell.x === Math.floor(preferred.x) && cell.y === Math.floor(preferred.y))
    && placementFits(map.grid, preferred, bossRadius)) {
    return { ...preferred, radius: bossRadius };
  }

  // Prefer a full-size boss even when the only fitting room is near the
  // player. Shrink only when the host terrain cannot fit that footprint.
  const candidates = [];
  const minimumDistanceSquared = encounterDistance ** 2;
  for (const cell of cells) {
    const point = cellCenter(cell);
    if (!separate(point)) continue;
    const distanceSquared = (point.x - spawn.x) ** 2 + (point.y - spawn.y) ** 2;
    const fitsFull = placementFits(map.grid, point, bossRadius);
    if (!fitsFull && !placementFits(map.grid, point, narrowBossRadius)) continue;
    const priority = (fitsFull ? 0 : 2) + Number(distanceSquared < minimumDistanceSquared);
    if (!candidates[priority] || distanceSquared > candidates[priority].distanceSquared) {
      candidates[priority] = { ...point, radius: fitsFull ? bossRadius : narrowBossRadius, distanceSquared };
    }
  }
  const chosen = candidates.find(Boolean);
  if (!chosen) throw new Error("The visit has no reachable boss placement");
  const { x, y, radius } = chosen;
  return { x, y, radius };
}

export function challengeEncounterDefeated(encounter, enemies, defeatedIds, bossFloor) {
  if (!Array.isArray(encounter) || !Array.isArray(enemies) || !(defeatedIds instanceof Set)
    || !encounter.length || enemies.length !== encounter.length || defeatedIds.size !== encounter.length) return false;
  if (bossFloor ? encounter.length !== 1 || encounter[0].boss !== true : encounter.some(enemy => enemy.boss !== false)) return false;
  return encounter.every(({ id, boss }, index) => {
    const enemy = enemies[index];
    return enemy?.id === id && enemy.boss === boss && enemy.hp === 0 && enemy.alive === false && defeatedIds.has(id);
  });
}

export function hasChallengeStairContact(player, stairs) {
  return Number.isFinite(player?.hp) && player.hp > 0 && stairs?.active === true
    && Math.hypot(player.x - stairs.x, player.y - stairs.y) < CHALLENGE_STAIR_DISTANCE;
}
