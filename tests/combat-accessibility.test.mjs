// GF-G: locks the accessibility / safety invariants of the GF-A..F combat-feel work.
// Pure-module checks plus source-level wiring checks for main.js (repo convention: main.js needs a DOM).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CAMERA_MAX_PX, FEEDBACK_TIERS, MAX_SPARKS_PER_ATTACK_LOW, addCameraImpulse, beginHitBatch, cameraOffset,
  createCameraImpulse, createHitBatch, markRecoil, recordBatchHit, recordBatchKill, recoilParams,
  resolveHitBatch, sampleRecoil, stepCameraImpulse
} from "../src/combat-feedback.js";
import { HITSTOP_TIERS, clearHitstop, requestHitstop, tickHitstop } from "../src/combat-rhythm.js";
import { COMBAT_VFX_CAPS, createCombatFxState, queueDefeatFx, queueHitFx, updateCombatFx } from "../src/combat-vfx.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

function functionBody(name) {
  const start = mainSource.search(new RegExp(`(async )?function ${name}\\(`));
  assert.ok(start >= 0, `${name} exists in main.js`);
  const next = mainSource.slice(start + 10).search(/\n(async )?function \w+\(/);
  return mainSource.slice(start, next < 0 ? undefined : start + 10 + next);
}

// ---- Screen Shake OFF -------------------------------------------------------

test("shake OFF: every combat path yields an exactly-zero camera, even through a full attack + player hit", () => {
  const fx = createCombatFxState();
  for (const tier of Object.keys(FEEDBACK_TIERS)) {
    for (const low of [false, true]) {
      addCameraImpulse(fx.camera, 0.7, FEEDBACK_TIERS[tier].camera, { enabled: false, low, factor: 1 });
    }
  }
  for (let i = 0; i < 90; i++) updateCombatFx(fx, 1 / 60, 1 / 60);
  assert.deepEqual([fx.camera.x, fx.camera.y, fx.camera.vx, fx.camera.vy], [0, 0, 0, 0]);
  const o = { x: 5, y: 5 };
  cameraOffset(fx.camera, false, o);
  assert.ok(Object.is(o.x, 0) && Object.is(o.y, 0), "offset is +0, not -0 or tiny");
});

test("shake toggled OFF mid-impulse hides the offset immediately; toggled ON resumes decay without a jump", () => {
  const c = createCameraImpulse();
  addCameraImpulse(c, 0.3, 4, { enabled: true });
  for (let i = 0; i < 2; i++) stepCameraImpulse(c, 1 / 60);
  const o = { x: 0, y: 0 };
  cameraOffset(c, true, o);
  assert.ok(Math.hypot(o.x, o.y) > 0.5, "impulse visible while ON");
  cameraOffset(c, false, o);
  assert.ok(Object.is(o.x, 0) && Object.is(o.y, 0));
  cameraOffset(c, true, o);
  assert.ok(Math.hypot(o.x, o.y) <= CAMERA_MAX_PX + 1e-9, "never exceeds the hard bound");
});

test("main.js wiring: no legacy camera.shake, every impulse is gated by the Screen Shake setting, draw gate present", () => {
  assert.equal(/camera\.shake/.test(mainSource), false, "legacy random-jitter shake is gone");
  const calls = [...mainSource.matchAll(/addCameraImpulse\(([\s\S]*?)\n?\s*\);/g)].map(match => match[1]);
  assert.ok(calls.length >= 2, "finishHitBatch + applyPlayerDamage both feed the camera");
  for (const call of calls) assert.match(call, /enabled:\s*state\.settings\.screenShake/, `impulse call gated: ${call.slice(0, 60)}`);
  assert.match(mainSource, /cameraOffset\(state\.combatFx\.camera,\s*canAnimate && state\.settings\.screenShake,/);
});

// ---- Rumble / damage numbers / labels ------------------------------------------

test("main.js wiring: rumble is only ever fired behind the rumble setting, damage numbers behind their setting", () => {
  const lines = mainSource.split("\n").filter(line => /\brumbleGamepad\(/.test(line) && !/^\s*(import|export|function)/.test(line) && !/^\s*rumbleGamepad,?\s*$/.test(line));
  assert.ok(lines.length >= 1);
  for (const line of lines) assert.match(line, /state\.settings\.gamepad\?\.rumble/, line.trim());
  assert.match(functionBody("makePopup"), /if \(!state\.settings\.damageNumbers\) return;/);
  // GF-C..F add no new rumble or popup source
  assert.equal((mainSource.match(/\brumbleGamepad\(/g) || []).length, lines.length + 0);
});

test("main.js wiring: enemy recoil wraps only the body draw; bars and labels are drawn after restore and gated by enemyLabels", () => {
  const body = functionBody("drawEnemy");
  const restore = body.indexOf("if (recoiling) context.restore();");
  assert.ok(restore > 0);
  assert.ok(body.indexOf("sampleRecoil(") < restore);
  assert.ok(body.indexOf("state.settings.enemyLabels") > restore, "labels are drawn outside the recoil transform");
  assert.ok(body.indexOf("enemy.hp / enemy.maxHp") > restore, "hp bar is drawn outside the recoil transform");
});

// ---- LOW still conveys what happened ------------------------------------------------

test("LOW keeps hit, defeat, multikill and boss readable (smaller, never absent)", () => {
  // recoil still exists for normal/strong/boss tiers
  for (const tier of ["normal", "strong", "boss", "bossBreak"]) {
    const params = recoilParams(tier, { low: true });
    assert.ok(params.amp > 0 && params.ms > 0, `${tier} recoil survives LOW`);
  }
  const e = { x: 3, y: 4, fxAt: -1, fxX: 0, fxY: 0, fxDur: 0, fxPulse: 0 };
  assert.equal(markRecoil(e, 1, 0, "normal", { low: true }), true);
  const sample = { x: 0, y: 0, scale: 1 };
  assert.equal(sampleRecoil(e, 1.02, sample), true);
  assert.deepEqual([e.x, e.y], [3, 4], "recoil never touches world coordinates");

  // a LOW attack still sparks (capped) and a strong hit always sparks
  const b = beginHitBatch(createHitBatch(), "sword", 0);
  let sparks = 0;
  for (let i = 0; i < 40; i++) if (recordBatchHit(b, "normal", { low: true })) sparks++;
  assert.equal(sparks, MAX_SPARKS_PER_ATTACK_LOW);
  assert.ok(sparks >= 1);
  assert.equal(recordBatchHit(b, "bossBreak", { low: true }), true);

  // flashes shrink but stay visible for the events that matter
  for (const tier of ["multikill", "bossBreak", "bossDefeat"]) {
    assert.ok(FEEDBACK_TIERS[tier].flashLow > 0, `${tier} keeps a LOW flash`);
    assert.ok(FEEDBACK_TIERS[tier].flashLow < FEEDBACK_TIERS[tier].flash);
  }
  assert.ok(FEEDBACK_TIERS.bossDefeat.flashLow > FEEDBACK_TIERS.multikill.flashLow, "boss defeat still outranks multikill in LOW");
  assert.ok(FEEDBACK_TIERS.bossDefeat.camera > FEEDBACK_TIERS.defeat.camera);
});

test("LOW multikill still produces one aggregated event plus kill marks, and the same hitstop as HIGH", () => {
  for (const low of [false, true]) {
    const fx = createCombatFxState();
    const batch = beginHitBatch(createHitBatch(), "sword", 0);
    for (let i = 0; i < 12; i++) {
      recordBatchHit(batch, "defeat", { low });
      recordBatchKill(batch, { x: i, y: 0, radius: 0.3, seed: i, hitstopTier: "fodder" });
    }
    const result = resolveHitBatch(batch, { low });
    assert.equal(result.multikill, true);
    assert.ok(result.flash > 0, "LOW flash is reduced, not removed");
    queueDefeatFx(fx, { x: result.cx, y: result.cy, radius: 0.45, seed: 1, multi: result.scale, low, hitstopTier: result.hitstopTier });
    assert.equal(fx.defeats.length, 1);
    assert.equal(fx.defeats[0].kind, "multi");
    assert.equal(fx.hitstop, HITSTOP_TIERS.fodder, `hitstop is independent of Effects ${low ? "LOW" : "HIGH"}`);
    assert.ok(fx.screenFlash.alpha > 0);
  }
});

test("LOW boss defeat keeps the strongest hitstop and a visible flash", () => {
  const fx = createCombatFxState();
  queueDefeatFx(fx, { x: 0, y: 0, boss: true, radius: 0.6, seed: 1, low: true, hitstopTier: "bossDefeat" });
  assert.equal(fx.hitstop, HITSTOP_TIERS.bossDefeat);
  assert.ok(fx.screenFlash.alpha >= FEEDBACK_TIERS.bossDefeat.flashLow);
  assert.equal(fx.defeats[0].boss, true);
});

test("LOW hit impacts are still queued per weapon kind and stay under the event cap", () => {
  const fx = createCombatFxState();
  for (let i = 0; i < COMBAT_VFX_CAPS.maxEvents * 3; i++) {
    queueHitFx(fx, { x: i, y: 0, side: "player", weapon: i % 2 ? "gun" : "sword", low: true, weight: i % 3, angle: 0, radius: 0.3 });
  }
  assert.ok(fx.impacts.length > 0);
  assert.ok(fx.impacts.length <= COMBAT_VFX_CAPS.maxEvents);
  assert.ok(fx.impacts.some(impact => impact.kind === "slash") && fx.impacts.some(impact => impact.kind === "point"));
});

// ---- Hitstop aggregation fuzz ----------------------------------------------------

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test("hitstop never dominates the timeline, whatever mix of tiers is thrown at it every frame", () => {
  const tiers = ["fodder", "strong", "bossImpact", "bossDefeat"];
  const frame = 1 / 60;
  for (const seed of [1, 7, 42, 1234]) {
    const rand = seeded(seed);
    const fx = createCombatFxState();
    let frozen = 0;
    const total = 60 * 20;
    for (let i = 0; i < total; i++) {
      const burst = rand() < 0.5 ? 1 + Math.floor(rand() * 4) : 0;
      for (let k = 0; k < burst; k++) requestHitstop(fx, tiers[Math.floor(rand() * tiers.length)]);
      assert.ok(fx.hitstop <= HITSTOP_TIERS.bossDefeat + 1e-9, "a single stop never exceeds the strongest tier");
      if (fx.hitstop > 0) frozen++;
      tickHitstop(fx, frame);
    }
    assert.ok(frozen / total <= 0.45, `seed ${seed}: frozen ${(frozen / total * 100).toFixed(1)}% of frames`);
  }
  // the pure worst case: a request for every tier on every frame
  const fx = createCombatFxState();
  let frozen = 0;
  for (let i = 0; i < 60 * 20; i++) {
    for (const tier of ["fodder", "strong", "bossImpact", "bossDefeat"]) requestHitstop(fx, tier);
    if (fx.hitstop > 0) frozen++;
    tickHitstop(fx, 1 / 60);
  }
  assert.ok(frozen / (60 * 20) <= 0.3, `constant spam stays under 30% (got ${(frozen / 12).toFixed(1)}%)`);
  clearHitstop(fx);
  assert.equal(fx.hitstop, 0);
});

// ---- Input isolation (GF-A/B) ------------------------------------------------------------

test("main.js wiring: UI repeat is never used by gameplay movement, attack or continuous map pan", () => {
  for (const name of ["updatePlaying", "performAttack", "switchWeapon", "updateFullMapInput", "updateMapInput"]) {
    if (!new RegExp(`function ${name}\\(`).test(mainSource)) continue;
    assert.equal(/uiNavStep\(/.test(functionBody(name)), false, `${name} must not call uiNavStep`);
  }
  // the continuous map pan keeps reading held keys directly
  assert.match(mainSource, /input\.keys\.has\("ArrowLeft"\) \|\| state\.gamepad\.heldActions\.has\("left"\)/);
});

test("main.js wiring: attack buffer is armed only by explicit presses and cleared on every transition", () => {
  const playing = functionBody("updatePlaying");
  assert.match(playing, /armAttackBuffer\(attackBuffer\)/);
  const arm = playing.match(/if \((.*)\) \{\s*armAttackBuffer/);
  assert.ok(arm, "arm site found");
  assert.equal(/pointerDown|keys\.has|attackHeld/.test(arm[1]), false, "held inputs never arm the buffer");
  assert.match(arm[1], /input\.attackPressed/);
  assert.ok((mainSource.match(/clearAttackBuffer\(attackBuffer\)/g) || []).length >= 6);
});
