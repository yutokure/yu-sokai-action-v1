import test from "node:test";
import assert from "node:assert/strict";
import {
  ATTACK_BUFFER_WINDOW,
  HITSTOP_COOLDOWN_GAP,
  HITSTOP_TIERS,
  armAttackBuffer,
  clearAttackBuffer,
  clearHitstop,
  createAttackBuffer,
  requestHitstop,
  selectHitstopTier,
  takeBufferedAttack,
  tickAttackBuffer,
  tickHitstop
} from "../src/combat-rhythm.js";
import {
  COMBAT_VFX_CAPS,
  clearCombatFx,
  createCombatFxState,
  queueDefeatFx,
  updateCombatFx
} from "../src/combat-vfx.js";

test("tier values sit inside the GF-C target ranges", () => {
  assert.ok(HITSTOP_TIERS.fodder >= 0.02 && HITSTOP_TIERS.fodder <= 0.035);
  assert.ok(HITSTOP_TIERS.strong >= 0.04 && HITSTOP_TIERS.strong <= 0.06);
  assert.ok(HITSTOP_TIERS.bossImpact >= 0.09 && HITSTOP_TIERS.bossImpact <= 0.12);
  assert.ok(HITSTOP_TIERS.bossDefeat >= 0.09 && HITSTOP_TIERS.bossDefeat <= 0.12);
  assert.equal(HITSTOP_TIERS.none, 0);
});

test("tier selection uses existing level/boss/hp information", () => {
  assert.equal(selectHitstopTier({ defeat: true, enemyLevel: 5, playerLevel: 5 }), "fodder");
  assert.equal(selectHitstopTier({ defeat: true, enemyLevel: 7, playerLevel: 5 }), "fodder");
  assert.equal(selectHitstopTier({ defeat: true, enemyLevel: 8, playerLevel: 5 }), "strong");
  assert.equal(selectHitstopTier({ defeat: false, enemyLevel: 99, playerLevel: 1 }), "none");
  assert.equal(selectHitstopTier({ boss: true, defeat: true }), "bossDefeat");
  // non-lethal boss hit inside the same quarter: no freeze
  assert.equal(selectHitstopTier({ boss: true, hpBefore: 1400, hpAfter: 1300, maxHp: 1500 }), "none");
  // crossing a 25% step: meaningful impact
  assert.equal(selectHitstopTier({ boss: true, hpBefore: 1200, hpAfter: 1100, maxHp: 1500 }), "bossImpact");
  assert.equal(selectHitstopTier({ boss: true, hpBefore: 100, hpAfter: 1, maxHp: 1500 }), "none");
  assert.equal(selectHitstopTier({ boss: true, hpBefore: 1500, hpAfter: 1500, maxHp: 1500 }), "none");
});

test("single fodder kill freezes for the fodder tier only", () => {
  const fx = createCombatFxState();
  requestHitstop(fx, "fodder");
  assert.equal(fx.hitstop, HITSTOP_TIERS.fodder);
  tickHitstop(fx, 0.05);
  assert.equal(fx.hitstop, 0);
});

test("rapid 5 and 20 kills in one attack never sum", () => {
  for (const count of [5, 20]) {
    const fx = createCombatFxState();
    for (let i = 0; i < count; i++) requestHitstop(fx, "fodder");
    assert.equal(fx.hitstop, HITSTOP_TIERS.fodder);
  }
});

test("strongest event wins within one attack, regardless of order", () => {
  const a = createCombatFxState();
  requestHitstop(a, "fodder");
  requestHitstop(a, "strong");
  requestHitstop(a, "fodder");
  assert.equal(a.hitstop, HITSTOP_TIERS.strong);
  const b = createCombatFxState();
  requestHitstop(b, "strong");
  requestHitstop(b, "fodder");
  assert.equal(b.hitstop, HITSTOP_TIERS.strong);
  const c = createCombatFxState();
  requestHitstop(c, "fodder");
  requestHitstop(c, "bossDefeat");
  assert.equal(c.hitstop, HITSTOP_TIERS.bossDefeat);
});

test("upgrade after elapsed time does not extend beyond the stronger tier total", () => {
  const fx = createCombatFxState();
  requestHitstop(fx, "fodder");
  tickHitstop(fx, 0.02);
  requestHitstop(fx, "strong");
  assert.ok(Math.abs(fx.hitstop - (HITSTOP_TIERS.strong - 0.02)) < 1e-9);
});

test("consecutive-frame fodder kills are cooled down instead of stop-stop-stop", () => {
  const fx = createCombatFxState();
  let frozen = 0;
  const frame = 1 / 60;
  for (let i = 0; i < 60; i++) { // one second of a kill every frame
    requestHitstop(fx, "fodder");
    frozen += Math.min(fx.hitstop, frame);
    tickHitstop(fx, frame);
  }
  // The cooldown gap allows only a couple of stops per second; never 60 * 30ms.
  assert.ok(frozen <= HITSTOP_TIERS.fodder * 3 + 1e-9, `frozen ${frozen}`);
  assert.ok(frozen >= HITSTOP_TIERS.fodder - 1e-9);
});

test("a kill after the gap freezes again; chain at attack cadence stays light", () => {
  const fx = createCombatFxState();
  let stops = 0;
  const frame = 1 / 60;
  for (let i = 0; i < 60 * 10; i++) {
    if (i % 18 === 0) { // one kill per 0.3s attack interval
      const before = fx.hitstop;
      requestHitstop(fx, "fodder");
      if (before <= 0 && fx.hitstop > 0) stops += 1;
    }
    tickHitstop(fx, frame);
  }
  // 33 kills in 10s: roughly every other kill freezes (lock ~0.43s), never all of them.
  assert.ok(stops >= 14 && stops <= 18, `stops ${stops}`);
});

test("boss tiers are not swallowed by a fodder cooldown, but repeats are", () => {
  const fx = createCombatFxState();
  requestHitstop(fx, "fodder");
  tickHitstop(fx, 0.04); // stop ended, still cooling down
  assert.equal(fx.hitstop, 0);
  requestHitstop(fx, "fodder");
  assert.equal(fx.hitstop, 0);
  requestHitstop(fx, "bossDefeat");
  assert.equal(fx.hitstop, HITSTOP_TIERS.bossDefeat);
  tickHitstop(fx, 0.13);
  requestHitstop(fx, "bossImpact");
  assert.equal(fx.hitstop, 0, "weaker boss event inside the boss cooldown is ignored");
  tickHitstop(fx, HITSTOP_COOLDOWN_GAP + 0.01);
  requestHitstop(fx, "bossImpact");
  assert.equal(fx.hitstop, HITSTOP_TIERS.bossImpact);
});

test("clear and none tier leave no stale hitstop", () => {
  const fx = createCombatFxState();
  requestHitstop(fx, "none");
  assert.equal(fx.hitstop, 0);
  requestHitstop(fx, "bossDefeat");
  clearHitstop(fx);
  assert.equal(fx.hitstop, 0);
  requestHitstop(fx, "fodder");
  assert.equal(fx.hitstop, HITSTOP_TIERS.fodder, "lock is cleared too");
  clearCombatFx(fx);
  assert.equal(fx.hitstop, 0);
  assert.equal(fx.hitstopLock, 0);
});

test("queueDefeatFx honours explicit tier (player death uses none) and aggregates multikills", () => {
  const fx = createCombatFxState();
  queueDefeatFx(fx, { x: 0, y: 0, hitstopTier: "none" });
  assert.equal(fx.hitstop, 0);
  for (let i = 0; i < 20; i++) queueDefeatFx(fx, { x: i, y: 0, seed: i, hitstopTier: "fodder" });
  assert.equal(fx.hitstop, COMBAT_VFX_CAPS.hitstop);
  assert.equal(fx.defeats.length, 21);
  updateCombatFx(fx, 0.05, 0);
  assert.equal(fx.hitstop, 0);
});

test("attack buffer keeps a tap just before cooldown end", () => {
  const buffer = createAttackBuffer();
  armAttackBuffer(buffer);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0.06 }), false);
  tickAttackBuffer(buffer, 0.05);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0.01 }), false);
  tickAttackBuffer(buffer, 0.02);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0 }), true);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0 }), false, "consumed once");
});

test("attack buffer expires and never becomes permanent", () => {
  const buffer = createAttackBuffer();
  armAttackBuffer(buffer);
  tickAttackBuffer(buffer, ATTACK_BUFFER_WINDOW + 0.001);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0 }), false);
  assert.ok(ATTACK_BUFFER_WINDOW >= 0.08 && ATTACK_BUFFER_WINDOW <= 0.12);
});

test("attack buffer waits through hitstop without decaying, then fires once", () => {
  const buffer = createAttackBuffer();
  armAttackBuffer(buffer);
  tickAttackBuffer(buffer, 0.12, true);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0, hitstopActive: true }), false);
  assert.ok(buffer.remaining > 0);
  tickAttackBuffer(buffer, 0.016, false);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0, hitstopActive: false }), true);
});

test("attack buffer clears on weapon switch / pause / transition and never self-arms", () => {
  const buffer = createAttackBuffer();
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0 }), false, "no press, no attack (no auto-attack)");
  armAttackBuffer(buffer);
  clearAttackBuffer(buffer);
  assert.equal(takeBufferedAttack(buffer, { cooldown: 0 }), false);
  assert.equal(takeBufferedAttack(null, { cooldown: 0 }), false);
});
