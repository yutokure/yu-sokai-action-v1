import { bossLevel, floorEnemyLevelRange, worldStartLevel } from "./math.js";

export function maximumRunFloor({ entryMode, blockDim, world }, lifecycle) {
  if (entryMode === "special") return Infinity;
  if (lifecycle) return lifecycle.lastFloor;
  if (entryMode === "blockdim" && blockDim.spec) return blockDim.spec.depth;
  return world === "X" ? 25 : 10;
}

// The session selects the encounter. Terrain and combat consume this decision
// without changing the player's stats or drawing additional random samples.
export function runFloorEncounter(run, lifecycle, mugenGameplay, specialPlan) {
  const { floor, entryMode } = run;
  const maxFloor = maximumRunFloor(run, lifecycle);
  const block = entryMode === "blockdim" ? run.blockDim.spec : null;
  const mugenLevel = mugenGameplay?.enemyLevel ?? null;
  const startLevel = mugenLevel ?? block?.level ?? worldStartLevel(run.world, run.dungeon - 1);
  // MME terminals keep the World roster. BlockDim bosses may precede its terminal.
  const boss = !lifecycle && mugenLevel === null && (block ? block.bossFloors.includes(floor) : floor === maxFloor);
  const fixedLevel = entryMode === "special" ? Math.max(1, floor) : mugenLevel;
  const range = floorEnemyLevelRange(startLevel, floor);
  return {
    maxFloor, startLevel, boss,
    emptyFloor: specialPlan?.emptyFloor ?? run.explorationMode,
    enemyCount: specialPlan?.enemyCount ?? mugenGameplay?.enemyCount ?? null,
    enemyLevelAt(index) {
      if (fixedLevel !== null) return fixedLevel;
      if (boss) return bossLevel(startLevel, floor);
      return range.min + index % (range.max - range.min + 1);
    }
  };
}
