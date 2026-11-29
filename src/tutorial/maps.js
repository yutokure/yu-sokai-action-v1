import { blankTerrain, createSceneDocument } from "../workshop/scene.js";
import { setFragmentCollision } from "../worldgen3/map-fragment.js";
import { t } from "../localization/index.js";
import "./messages.js";

const width = 25;
const height = 17;
const spawn = Object.freeze({ x: 6.5, y: 8.5 });
const stairs = Object.freeze({ x: 20.5, y: 8.5 });
const roomEnemy = Object.freeze({ id: 1, kind: "enemy", x: 10.5, y: 8.5, level: 1 });

export function basicPracticeMap(step, floor = 1) {
  const terrain = blankTerrain(width, height);
  for (let x = 13; x <= 16; x++) {
    setFragmentCollision(terrain, x, 4, 1);
    setFragmentCollision(terrain, x, 12, 1);
  }
  const combat = ["hit", "defeat", "experience", "level-up", "clear"].includes(step.action);
  const hasStairs = step.action === "clear" || (step.action === "floor" && floor === 1);
  return createSceneDocument({ id: `practice-basic-${step.id}-${floor}`, name: t("tutorial.basic.title"),
    seed: 8452 + floor, terrain, spawn, goal: hasStairs ? stairs : null,
    source: { kind: "blank" }, rules: { enemyMode: "individual" }, entities: combat ? [roomEnemy] : [] });
}

export function combatPracticeMap(step) {
  const terrain = blankTerrain(width, height);
  const wallExercise = step.id === "blocked" || step.id === "clear-line";
  if (wallExercise) setFragmentCollision(terrain, 9, 8, 1);
  const enemyX = wallExercise ? 12.5 : 14.5;
  const start = { x: wallExercise ? 7.5 : enemyX - step.targetDistance, y: 8.5 };
  return createSceneDocument({ id: `practice-combat-${step.id}`, name: t("tutorial.menu.practice"),
    seed: 8452, terrain, spawn: start, source: { kind: "blank" }, rules: { enemyMode: "individual" },
    entities: [{ ...roomEnemy, x: enemyX }] });
}
