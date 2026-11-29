import test from "node:test";
import assert from "node:assert/strict";
import { expForEnemy } from "../src/math.js";
import {
  advanceExperience,
  drawRewardOrbs,
  enemyRewardAmount,
  experienceOrbRadius,
  findHealthOrbPosition,
  projectedLevel,
  RewardLedger,
  RewardOrbs,
  rollHealthOrb
} from "../src/combat-rewards.js";

const owner = { runId: "run-1", visitId: "visit-1", segmentId: "segment-1" };
const nextVisit = { ...owner, visitId: "visit-2" };
const nextSegment = { ...owner, segmentId: "segment-2" };
const normal = { level: 1, boss: false };

function grant(player, amount) {
  const { level, exp } = advanceExperience(player.level, player.exp, amount);
  player.level = level;
  player.exp = exp;
}

function defeat(ledger, player, enemy) {
  return ledger.add(owner, enemyRewardAmount(player, ledger, enemy));
}

test("only the active run, visit and segment contribute to projected defeat rewards", () => {
  const player = { level: 1, exp: 950 };
  const ledger = new RewardLedger();
  ledger.add(nextVisit, 100_000);
  ledger.add(nextSegment, 100_000);
  ledger.add({ ...owner, runId: "other-run" }, 100_000);
  assert.equal(projectedLevel(player, ledger, owner), 1);
  assert.equal(enemyRewardAmount(player, ledger, normal, owner), expForEnemy(1, normal.level, normal.boss));
  assert.equal(ledger.consume(null, owner), 0);
  ledger.add(owner, 150);
  assert.equal(projectedLevel(player, ledger, owner), 2);
  assert.equal(ledger.consume(null, owner), 150);
  assert.equal(ledger.total, 300_000);
});

test("ten defeats in one attack use sequential projected levels and grant 1,350 EXP on collection", () => {
  const player = { level: 1, exp: 0 };
  const ledger = new RewardLedger();
  const rewards = Array.from({ length: 10 }, () => defeat(ledger, player, normal));
  assert.deepEqual(rewards.map(reward => reward.amount), [150, 150, 150, 150, 150, 150, 150, 100, 100, 100]);
  assert.equal(projectedLevel(player, ledger), 2);
  assert.deepEqual(player, { level: 1, exp: 0 });
  assert.equal(ledger.total, 1350);
  grant(player, ledger.consume(null, owner));
  assert.deepEqual(player, { level: 2, exp: 350 });
  assert.equal(ledger.total, 0);
});

test("reverse-order partial collection, a multi-level boss and direct EXP agree with immediate progression", () => {
  const player = { level: 1, exp: 980 };
  const immediate = { ...player };
  const ledger = new RewardLedger();
  const pending = [];
  function verifyDefeat(enemy) {
    const amount = expForEnemy(immediate.level, enemy.level, enemy.boss);
    const reward = defeat(ledger, player, enemy);
    assert.equal(reward.amount, amount);
    pending.push(reward.rewardId);
    grant(immediate, amount);
    assert.equal(projectedLevel(player, ledger), immediate.level);
  }
  verifyDefeat(normal);
  const boss = { level: 17, boss: true };
  verifyDefeat(boss);
  assert.equal(immediate.level, 4);
  assert.equal(projectedLevel(player, ledger), 4);
  assert.equal(ledger.consume(pending, nextVisit), 0);
  assert.equal(ledger.consume(pending, nextSegment), 0);
  grant(player, ledger.consume([pending.pop()], owner));
  assert.equal(projectedLevel(player, ledger), immediate.level);
  grant(player, 725);
  grant(immediate, 725);
  verifyDefeat(normal);
  verifyDefeat({ level: 5, boss: true });
  grant(player, ledger.consume(pending.reverse(), owner));
  assert.deepEqual(player, immediate);
  assert.equal(ledger.consume(pending, owner), 0);
  assert.equal(ledger.total, 0);
  assert.deepEqual(advanceExperience(999_999_999, 975, 2500), { level: 1_000_000_002, exp: 475, gained: 3 });
  const maximum = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(advanceExperience(maximum - 1, 975, 2500), { level: maximum, exp: 475, gained: 1 });
  assert.deepEqual(advanceExperience(maximum, 475, 1000), { level: maximum, exp: 475, gained: 0 });
});

test("pending records survive reload once and expired notification IDs cannot refer to new rewards", () => {
  const player = { level: 2, exp: 0 };
  const original = new RewardLedger();
  const reward = defeat(original, player, normal);
  const durable = JSON.parse(JSON.stringify(original.snapshot()));
  const reloaded = new RewardLedger([...durable, ...durable, { ...reward, rewardId: "invalid", amount: -100 }]);
  assert.equal(reloaded.total, reward.amount);
  grant(player, reloaded.consume(null, owner));
  assert.deepEqual(player, { level: 2, exp: 100 });
  const reopened = new RewardLedger(JSON.parse(JSON.stringify(reloaded.snapshot())));
  const subsequent = defeat(reopened, player, normal);
  assert.notEqual(reward.rewardId, subsequent.rewardId);
  assert.equal(reopened.consume([reward.rewardId], owner), 0);
  assert.equal(reopened.total, 100);
});

test("EXP born at 0 and 0.9 seconds is collected once at 1 second without extending the window", () => {
  const ledger = new RewardLedger();
  const orbs = new RewardOrbs();
  const player = { x: 0, y: 0, hp: 40, maxHp: 100, level: 1, exp: 0 };
  const first = defeat(ledger, player, normal);
  orbs.spawnExperience(first, { x: -1000, y: 0 });
  orbs.advance(0.9, owner, player);
  const second = defeat(ledger, player, normal);
  orbs.spawnExperience(second, { x: 0, y: 0 });
  assert.deepEqual(orbs.advance(0.099, owner, player).expIds, []);
  player.x = 100;
  assert.equal(ledger.total, 300, "attraction doesn't consume the logical record");
  const firstIds = orbs.advance(0.001, owner, player).expIds;
  assert.deepEqual(firstIds, [first.rewardId, second.rewardId]);
  assert.equal(ledger.consume(firstIds, owner), 300);
  assert.equal(ledger.consume(firstIds, owner), 0);
  assert.deepEqual(orbs.takeDueExperience(owner), []);
  player.x = 200;
  orbs.advance(0.1, owner, player);
  const third = defeat(ledger, player, normal);
  orbs.spawnExperience(third, player);
  assert.deepEqual(orbs.advance(0.999, owner, player).expIds, []);
  const secondIds = orbs.advance(0.001, owner, player).expIds;
  assert.deepEqual(secondIds, [third.rewardId]);
  assert.equal(ledger.consume(secondIds, owner), 150);
  assert.deepEqual(orbs.advance(1, owner, player).expIds, []);
});

test("EXP resolves on the boundary frame at 30, 60 and 144 fps and keeps exact-deadline births separate", () => {
  for (const fps of [30, 60, 144]) {
    const ledger = new RewardLedger();
    const orbs = new RewardOrbs();
    const player = { x: 0, y: 0, hp: 40, maxHp: 100, level: 1, exp: 0 };
    const dt = 1 / fps;
    orbs.advance(dt, owner, player);
    const first = defeat(ledger, player, normal);
    orbs.spawnExperience(first, player);
    for (let frame = 0; frame < fps - 1; frame++) {
      assert.deepEqual(orbs.advance(dt, owner, player).expIds, [], `frame ${frame + 1} at ${fps} fps`);
    }
    const late = defeat(ledger, player, normal);
    orbs.advance(dt - 0.001, owner, player);
    orbs.spawnExperience(late, player);
    // A different owner's tick reaches the boundary. Drain the first owner
    // explicitly before registering the defeat at that same clock value.
    assert.deepEqual(orbs.advance(0.001, nextVisit, player).expIds, []);
    assert.deepEqual(orbs.takeDueExperience(owner), [first.rewardId, late.rewardId]);
    const atDeadline = defeat(ledger, player, normal);
    orbs.spawnExperience(atDeadline, player);
    assert.deepEqual(orbs.advance(0.999, owner, player).expIds, []);
    assert.deepEqual(orbs.advance(0.002, owner, player).expIds, [atDeadline.rewardId]);
    assert.deepEqual(orbs.takeDueExperience(owner), []);
  }
});

test("lifecycle EXP settlement cancels the old visual batch and the next one opens at its own birth", () => {
  const ledger = new RewardLedger();
  const orbs = new RewardOrbs();
  const player = { x: 0, y: 0, hp: 40, maxHp: 100, level: 1, exp: 0 };
  orbs.spawnExperience(defeat(ledger, player, normal), player);
  orbs.advance(0.6, owner, player);
  assert.equal(ledger.consume(null, owner), 150);
  orbs.clearExperience(owner);
  const next = defeat(ledger, player, normal);
  orbs.spawnExperience(next, player);
  assert.deepEqual(orbs.advance(0.4, owner, player).expIds, []);
  assert.deepEqual(orbs.advance(0.6, owner, player).expIds, [next.rewardId]);
});

test("drawing caps and the reduced renderer do not limit EXP settlement", () => {
  const ledger = new RewardLedger();
  const orbs = new RewardOrbs();
  const player = { x: 0, y: 0, hp: 40, maxHp: 100, level: 1, exp: 0 };
  for (let index = 0; index < 150; index++) {
    orbs.spawnExperience(defeat(ledger, player, normal), { x: index - 20, y: 20 });
  }
  orbs.spawnExperience(defeat(ledger, player, normal), null);
  let outlines = 0;
  const context = { save() {}, restore() {}, beginPath() {}, arc() {}, ellipse() {}, fill() {}, stroke() { outlines++; } };
  drawRewardOrbs(context, orbs, { player, owner, project: (x, y) => ({ x, y }), width: 110, height: 100, reduced: true });
  assert.equal(outlines, 48);
  assert.equal(context.shadowBlur, 0);
  const expected = ledger.total;
  const { expIds } = orbs.advance(1, owner, player);
  assert.equal(expIds.length, 151);
  assert.equal(ledger.consume(expIds, owner), expected);
  assert.equal(ledger.total, 0);
  assert.ok(experienceOrbRadius(1) < experienceOrbRadius(150));
  assert.ok(experienceOrbRadius(150) <= experienceOrbRadius(2400));
  assert.equal(experienceOrbRadius(999_999_999), experienceOrbRadius(2400));
});

test("a late EXP orb compresses both jumps and the attraction into its remaining time", () => {
  const ledger = new RewardLedger();
  const orbs = new RewardOrbs();
  const player = { x: 30, y: 50, hp: 50, maxHp: 100, level: 1, exp: 0 };
  const first = defeat(ledger, player, normal);
  orbs.spawnExperience(first, { x: -1000, y: 50 });
  orbs.advance(0.999, owner, player);
  const late = defeat(ledger, player, normal);
  orbs.spawnExperience(late, { x: 90, y: 50 });
  const body = () => {
    const arcs = [];
    const context = { save() {}, restore() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, arc(x, y) { arcs.push({ x, y }); } };
    drawRewardOrbs(context, orbs, { player, owner, project: (x, y) => ({ x, y }), width: 150, height: 100 });
    // The original orb may be on screen late in the flight, so read the
    // final orb body before its highlight.
    return arcs.at(-2);
  };
  const born = body();
  assert.equal(born.x, 90);
  orbs.advance(0.00014, owner, player);
  assert.equal(body().x, born.x);
  assert.ok(body().y < born.y);
  orbs.advance(0.00036, owner, player);
  assert.ok(body().x < born.x && body().x > player.x);
  orbs.advance(0.000499999, owner, player);
  assert.ok(Math.abs(body().x - player.x) < 0.001);
  assert.deepEqual(orbs.advance(0.000000001, owner, player).expIds, [first.rewardId, late.rewardId]);
});

test("HP rolls use the one-in-seven boundary and blocked placements seek reachable cells", () => {
  let draws = 0;
  const random = value => () => { draws++; return value; };
  assert.equal(rollHealthOrb(random(0)), true);
  assert.equal(rollHealthOrb(random(1 / 7 - Number.EPSILON)), true);
  assert.equal(rollHealthOrb(random(1 / 7)), false);
  assert.equal(rollHealthOrb(random(0.95)), false);
  assert.equal(draws, 4);
  const blocked = { x: 2.4, y: 2.4 };
  const fallback = { x: 0.5, y: 1.5 };
  const canStand = (x, y) => y === 1.5;
  const canReach = candidate => candidate.x <= 1.5;
  assert.deepEqual(findHealthOrbPosition(blocked, fallback, canStand, canReach), { x: 1.5, y: 1.5 });
  assert.equal(findHealthOrbPosition(blocked, fallback, canStand, () => false), fallback);
});

test("HP uses maximum at pickup, caps health, and protects full, dead and other visits", () => {
  const orbs = new RewardOrbs();
  const player = { x: 0, y: 0, hp: 100, maxHp: 100 };
  const id = orbs.spawnHealth(owner, player);
  assert.deepEqual(orbs.advance(2, owner, player).hpIds, []);
  player.hp = 60;
  assert.deepEqual(orbs.advance(2, owner, player, { canReachHp: () => false }).hpIds, []);
  assert.deepEqual(orbs.advance(0, owner, player).hpIds, []);
  player.maxHp = 140;
  const { hpIds } = orbs.advance(0.16, owner, player);
  assert.deepEqual(hpIds.map(pickup => pickup.id), [id]);
  assert.equal(orbs.collectHealth(hpIds, nextVisit, player), 0);
  assert.equal(orbs.collectHealth(hpIds, owner, player), 14);
  assert.equal(orbs.collectHealth(hpIds, owner, player), 0);
  player.hp = 139;
  orbs.spawnHealth(owner, player);
  orbs.spawnHealth(owner, player);
  const capped = orbs.advance(0.56, owner, player).hpIds;
  assert.equal(capped.length, 2);
  assert.equal(orbs.collectHealth(capped, owner, player), 1);
  player.hp = 0;
  assert.equal(orbs.collectHealth(capped, owner, player), 0);
  orbs.clearVisit(owner);
  player.hp = 1;
  assert.deepEqual(orbs.advance(2, nextVisit, player).hpIds, []);
  assert.deepEqual(orbs.advance(2, owner, player).hpIds, []);
});

test("HP orb snapshots preserve IDs, positions and full-HP drops across a same-visit reload", () => {
  const original = new RewardOrbs();
  const point = { x: 2.25, y: 3.5 };
  const player = { ...point, hp: 160, maxHp: 160 };
  const id = original.spawnHealth(owner, point);
  const hidden = original.spawnHealth(owner, { x: 9000, y: 120 });
  original.spawnHealth(nextVisit, point);
  assert.deepEqual(original.advance(1, owner, player).hpIds, []);
  const persisted = JSON.parse(JSON.stringify(original.snapshotHealth(owner)));
  const landed = { bounceRemaining: 0, pickupLockRemaining: 0 };
  assert.deepEqual(persisted, [{ id, ...point, ...landed }, { id: hidden, x: 9000, y: 120, ...landed }]);

  const reloaded = new RewardOrbs();
  reloaded.restoreHealth(nextSegment, [...persisted, persisted[0], { id: "bad", x: null, y: 3 }]);
  assert.deepEqual(reloaded.snapshotHealth(nextSegment), persisted);
  assert.deepEqual(reloaded.snapshotHealth(nextVisit), []);
  assert.deepEqual(reloaded.advance(1, nextSegment, player).hpIds, []);
  player.hp = 115;
  reloaded.advance(0, nextSegment, player);
  const { hpIds } = reloaded.advance(0.16, nextSegment, player);
  assert.equal(reloaded.collectHealth(hpIds, owner, player), 0);
  assert.equal(reloaded.collectHealth(hpIds, nextSegment, player), 16);
  assert.deepEqual(reloaded.snapshotHealth(nextSegment), [persisted[1]]);
  assert.equal(reloaded.collectHealth(hpIds, nextSegment, player), 0);
  const newId = reloaded.spawnHealth(nextSegment, point);
  assert.ok(!persisted.some(record => record.id === newId));
});

test("old pickup requests cannot collect a restored orb even after it attracts again", () => {
  const orbs = new RewardOrbs();
  const player = { x: 10, y: 8, hp: 45, maxHp: 100 };
  const id = orbs.spawnHealth(owner, player);
  const stale = orbs.advance(0.56, owner, player).hpIds;
  assert.deepEqual(stale.map(pickup => pickup.id), [id]);
  const persisted = orbs.snapshotHealth(owner);
  orbs.restoreHealth(owner, persisted);
  assert.equal(orbs.collectHealth(stale, owner, player), 0);
  orbs.advance(0, owner, player);
  const fresh = orbs.advance(0.16, owner, player).hpIds;
  assert.deepEqual(fresh.map(pickup => pickup.id), [id]);
  assert.equal(orbs.collectHealth(stale, owner, player), 0);
  assert.equal(orbs.collectHealth(fresh, owner, player), 10);
});

test("HP bounce and the 100 ms landing lock survive save, and reduced drawing doesn't change pickup", () => {
  const original = new RewardOrbs();
  const player = { x: 10, y: 10, hp: 45, maxHp: 100 };
  const id = original.spawnHealth(owner, player);
  assert.deepEqual(original.advance(0.15, owner, player).hpIds, []);
  const inAir = JSON.parse(JSON.stringify(original.snapshotHealth(owner)));
  assert.deepEqual(inAir, [{ id, x: 10, y: 10, bounceRemaining: 0.15, pickupLockRemaining: 0.1 }]);

  const landing = new RewardOrbs();
  landing.restoreHealth(nextSegment, inAir);
  let eligibilityChecks = 0;
  const options = { canReachHp: () => { eligibilityChecks++; return true; } };
  landing.advance(0.249, nextSegment, player, options);
  assert.equal(eligibilityChecks, 0);
  const inLock = JSON.parse(JSON.stringify(landing.snapshotHealth(nextSegment)));
  assert.deepEqual(inLock, [{ id, x: 10, y: 10, bounceRemaining: 0, pickupLockRemaining: 0.001 }]);

  const reloaded = new RewardOrbs();
  reloaded.restoreHealth(nextSegment, inLock);
  const context = { save() {}, restore() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, arc() {}, moveTo() {}, lineTo() {} };
  drawRewardOrbs(context, reloaded, { player, owner: nextSegment, project: (x, y) => ({ x, y }), width: 150, height: 100, reduced: true });
  assert.deepEqual(reloaded.advance(0, nextSegment, player, options).hpIds, []);
  assert.equal(eligibilityChecks, 0);
  assert.deepEqual(reloaded.advance(0.001, nextSegment, player, options).hpIds, []);
  assert.equal(eligibilityChecks, 1);
  assert.deepEqual(reloaded.advance(0.159, nextSegment, player, options).hpIds, []);
  const { hpIds } = reloaded.advance(0.001, nextSegment, player, options);
  assert.deepEqual(hpIds.map(pickup => pickup.id), [id]);
  assert.equal(reloaded.collectHealth(hpIds, nextSegment, player), 10);
});

test("a same-frame EXP level-up protects a health orb whose pickup is due", () => {
  const ledger = new RewardLedger();
  const orbs = new RewardOrbs();
  const player = { x: 0, y: 0, hp: 45, maxHp: 100, level: 1, exp: 900 };
  const reward = defeat(ledger, player, normal);
  orbs.spawnExperience(reward, player);
  orbs.advance(0.44, owner, player);
  const healthId = orbs.spawnHealth(owner, player);
  const { expIds, hpIds } = orbs.advance(0.56, owner, player);
  assert.deepEqual(expIds, [reward.rewardId]);
  assert.deepEqual(hpIds.map(pickup => pickup.id), [healthId]);
  grant(player, ledger.consume(expIds, owner));
  assert.equal(player.level, 2);
  player.hp = player.maxHp;
  assert.equal(orbs.collectHealth(hpIds, owner, player), 0);
  assert.equal(orbs.snapshotHealth(owner)[0].id, healthId);
});

test("a missing HP snapshot is empty for that visit and visit cleanup preserves neighboring ownership", () => {
  const orbs = new RewardOrbs();
  const point = { x: 0.5, y: 0.5 };
  const differentRun = { ...owner, runId: "run-2" };
  const ownId = orbs.spawnHealth(owner, point);
  const nextId = orbs.spawnHealth(nextVisit, point);
  const rivalId = orbs.spawnHealth(differentRun, point);
  const timing = { bounceRemaining: 0.3, pickupLockRemaining: 0.1 };
  orbs.restoreHealth(owner, undefined);
  assert.deepEqual(orbs.snapshotHealth(owner), []);
  assert.deepEqual(orbs.snapshotHealth(nextVisit), [{ id: nextId, ...point, ...timing }]);
  assert.deepEqual(orbs.snapshotHealth(differentRun), [{ id: rivalId, ...point, ...timing }]);
  orbs.restoreHealth(owner, [{ id: ownId, ...point }]);
  assert.deepEqual(orbs.snapshotHealth(owner), [{ id: ownId, ...point, bounceRemaining: 0, pickupLockRemaining: 0 }]);
  orbs.clearVisit(owner);
  assert.deepEqual(orbs.snapshotHealth(owner), []);
  assert.deepEqual(orbs.snapshotHealth(nextVisit), [{ id: nextId, ...point, ...timing }]);
});
