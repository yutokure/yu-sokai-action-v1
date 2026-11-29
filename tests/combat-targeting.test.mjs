import test from "node:test";
import assert from "node:assert/strict";
import { selectAutoAttackTarget } from "../src/combat-targeting.js";

const player = { x: 0, y: 0 };
const enemy = (id, x, y, radius = 0.3) => ({ id, x, y, radius, alive: true });

test("auto attack selects the nearest visible enemy inside weapon range", () => {
  const enemies = [enemy(1, 4, 0), enemy(2, 1, 0), enemy(3, 2, 0)];
  const target = selectAutoAttackTarget({
    player,
    enemies,
    weapon: "gun",
    gunRange: 10,
    swordRange: 1.5,
    hasLineOfSight: (_player, candidate) => candidate.id !== 2
  });
  assert.equal(target.id, 3);
});

test("sword range includes enemy radius and gun range does not", () => {
  const target = enemy(1, 1.75, 0, 0.3);
  assert.equal(selectAutoAttackTarget({
    player,
    enemies: [target],
    weapon: "sword",
    swordRange: 1.5,
    gunRange: 1.5
  }), target);
  assert.equal(selectAutoAttackTarget({
    player,
    enemies: [target],
    weapon: "gun",
    swordRange: 1.5,
    gunRange: 1.5
  }), null);
});

test("dead, blocked, and out-of-range enemies are ignored", () => {
  const dead = enemy(1, 0.5, 0);
  dead.alive = false;
  assert.equal(selectAutoAttackTarget({
    player,
    enemies: [dead, enemy(2, 20, 0), enemy(3, 1, 0)],
    weapon: "gun",
    gunRange: 10,
    swordRange: 1.5,
    hasLineOfSight: (_player, candidate) => candidate.id !== 3
  }), null);
});
