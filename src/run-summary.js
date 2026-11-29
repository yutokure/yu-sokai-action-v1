export const CLEAR_BEHAVIORS = Object.freeze([
  "title",
  "random-next",
  "same-next"
]);

export const DEFAULT_CLEAR_BEHAVIOR = "random-next";

export function normalizeClearBehavior(value) {
  return CLEAR_BEHAVIORS.includes(value) ? value : DEFAULT_CLEAR_BEHAVIOR;
}

export function createRunStats({ startLevel = 1, entryMode = "normal", world = "A", dungeon = 1, specialDungeonId = null } = {}) {
  return {
    startLevel: Math.max(1, Math.floor(Number(startLevel) || 1)),
    totalExp: 0,
    kills: 0,
    entryMode,
    world,
    dungeon: Math.max(1, Math.floor(Number(dungeon) || 1)),
    specialDungeonId: specialDungeonId || null
  };
}

export function addRunExperience(runStats, amount) {
  if (!runStats) return;
  runStats.totalExp += Math.max(0, Math.floor(Number(amount) || 0));
}

export function addRunKill(runStats) {
  if (!runStats) return;
  runStats.kills += 1;
}

export function finalizeRunStats(runStats, { endLevel = runStats?.startLevel || 1, reason = "manual", segment = null } = {}) {
  const safeEndLevel = Math.max(1, Math.floor(Number(endLevel) || 1));
  const startLevel = Math.max(1, Math.floor(Number(segment?.startLevel ?? runStats?.startLevel) || 1));
  return {
    ...(segment ? { segmentId: segment.id } : {}),
    startLevel,
    endLevel: safeEndLevel,
    levelGain: safeEndLevel - startLevel,
    totalExp: Math.max(0, Math.floor(Number(runStats?.totalExp) || 0) - (segment?.startExp ?? 0)),
    kills: Math.max(0, Math.floor(Number(runStats?.kills) || 0) - (segment?.startKills ?? 0)),
    entryMode: runStats?.entryMode || "normal",
    world: runStats?.world || "A",
    dungeon: Math.max(1, Math.floor(Number(runStats?.dungeon) || 1)),
    specialDungeonId: runStats?.specialDungeonId || null,
    reason: reason === "clear" ? "clear" : "manual"
  };
}
