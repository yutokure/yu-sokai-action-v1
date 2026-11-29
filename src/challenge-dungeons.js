import { bossLevel, floorEnemyLevelRange, worldStartLevel } from "./math.js";

export const CHALLENGE_DEFINITION_VERSION = 1;
export const CHALLENGE_FIRST_DUNGEON = Object.freeze({ worldId: "A", dungeonId: "1" });

// These are existing, render-only Core/Standard visual profiles. The grade
// is used by mixed visits where the original materials must be preserved.
const worldVisuals = [
  ["A", "VF", "#9bc67d", 0.10],
  ["B", "DV", "#e97945", 0.20],
  ["C", "CI", "#9ce8ff", 0.19],
  ["D", "XH", "#7963aa", 0.18],
  ["E", "NC", "#e8cd68", 0.17],
  ["F", "CW", "#61b5df", 0.18],
  ["G", "DA", "#c7a17c", 0.19],
  ["H", "AD", "#d18bda", 0.17],
  ["I", "CE", "#f9e5a6", 0.16],
  ["J", "NS", "#8c9adb", 0.18],
  ["X", "XC", "#c176a5", 0.19]
];

// These IDs are the set shown by Yu Roguelike's world picker. New worlds can
// have their own identity without being presented as part of that set.
const legacyWorldIds = new Set(["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "X"]);

const generatorIds = ["field", "cave", "narrow-maze", "rooms", "circle", "snake", "wide-maze", "circle-rooms", "single-room", "mixed"];
const ordinaryLastFloor = 10;
const extremeBaseLevel = 1000;
const extremeLastFloor = 25;

function defineDungeon(worldId, dungeonId, generatorId, baseLevel, lastFloor) {
  const nameKey = `challenge.dungeon.${worldId.toLowerCase()}.${dungeonId.toLowerCase()}.name`;
  return Object.freeze({ worldId, dungeonId, nameKey, generatorId, baseLevel, lastFloor,
    mixed: generatorId === "mixed" });
}

const dungeonsByWorld = new Map();

export const CHALLENGE_WORLDS = Object.freeze(worldVisuals.map(([id, profile, accent, strength]) => {
  const world = {
    id,
    legacyWorldId: legacyWorldIds.has(id) ? id : null,
    nameKey: `challenge.world.${id.toLowerCase()}.name`,
    levelOffset: id === "X" ? null : worldStartLevel(id) - 1,
    appearance: Object.freeze({ profile, accent, grade: Object.freeze({ color: accent, strength }) })
  };
  const extreme = id === "X";
  const dungeons = extreme ? [defineDungeon(id, "X", "mixed", extremeBaseLevel, extremeLastFloor)]
    : generatorIds.map((generator, index) => defineDungeon(id, String(1 + index * 10), generator,
      worldStartLevel(id, index), ordinaryLastFloor));
  dungeonsByWorld.set(id, Object.freeze(dungeons));
  return Object.freeze(world);
}));

const EMPTY_DUNGEONS = Object.freeze([]);

export function getChallengeWorld(worldId) {
  return CHALLENGE_WORLDS.find(world => world.id === worldId) ?? null;
}

export function getChallengeDungeons(worldId) {
  return dungeonsByWorld.get(worldId) ?? EMPTY_DUNGEONS;
}

export function getChallengeDungeon(worldId, dungeonId) {
  return getChallengeDungeons(worldId).find(dungeon => dungeon.dungeonId === dungeonId) ?? null;
}

export function challengeFloorSpec(dungeon, floor) {
  if (!dungeon || !Number.isSafeInteger(floor) || floor < 1 || floor > dungeon.lastFloor) return null;
  const startLevel = dungeon.baseLevel + (dungeon.worldId === "X" ? floor : 0);
  const boss = floor === dungeon.lastFloor;
  const levelRange = floorEnemyLevelRange(startLevel, floor);
  return {
    outerFloor: floor,
    objectiveSize: 15 + 5 * floor,
    maxFloor: dungeon.lastFloor,
    startLevel,
    boss,
    emptyFloor: false,
    enemyCount: boss ? 1 : null,
    enemyLevelAt(index) {
      return boss ? bossLevel(startLevel, floor) : levelRange.min + index % (levelRange.max - levelRange.min + 1);
    }
  };
}

export function challengeFloorSeed(rootSeed, outerFloor) {
  if (!Number.isSafeInteger(rootSeed) || rootSeed < 0 || rootSeed > 0xffffffff
    || !Number.isSafeInteger(outerFloor) || outerFloor < 1 || outerFloor > extremeLastFloor) return null;
  return (rootSeed ^ Math.imul(outerFloor, 0x9e3779b1)) >>> 0;
}
