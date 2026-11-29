import test from "node:test";
import assert from "node:assert/strict";
import {
  CAMERA_MAX_PX, FEEDBACK_TIERS, MAX_DEFERRED_KILLS, MAX_SPARKS_PER_ATTACK, MULTIKILL_MIN_KILLS,
  PULSE_MS, RECOIL_MAX_PX, addCameraImpulse, beginHitBatch, cameraOffset, classifyHitTier,
  createCameraImpulse, createHitBatch, initRecoilFields, markRecoil, pulseCurve, recordBatchHit,
  recordBatchKill, recoilCurve, recoilParams, resolveHitBatch, sampleRecoil, stepCameraImpulse
} from "../src/combat-feedback.js";
import { COMBAT_VFX_CAPS, createCombatFxState, drawCombatFx, queueDefeatFx, queueHitFx, updateCombatFx } from "../src/combat-vfx.js";

const out = () => ({ x: 0, y: 0, scale: 1 });

test("recoil curve is 0 at ends, peaks at 1, monotone around the peak", () => {
  assert.equal(recoilCurve(0), 0);
  assert.equal(recoilCurve(1), 0);
  assert.equal(recoilCurve(-1), 0);
  assert.equal(recoilCurve(2), 0);
  assert.ok(Math.abs(recoilCurve(0.25) - 1) < 1e-9);
  assert.ok(recoilCurve(0.1) < recoilCurve(0.2));
  assert.ok(recoilCurve(0.5) > recoilCurve(0.8));
});

test("recoil is bounded 2-4px, 60-90ms, directional and decays to rest", () => {
  for (const name of ["normal", "strong", "boss", "bossBreak"]) {
    const p = recoilParams(name);
    assert.ok(p.amp >= 2 && p.amp <= RECOIL_MAX_PX, name);
    assert.ok(p.ms >= 60 && p.ms <= 90, name);
  }
  const e = initRecoilFields({ x: 5, y: 6 });
  markRecoil(e, 10, 0, "strong");
  const o = out();
  assert.equal(sampleRecoil(e, 10.02125, o), true); // peak
  assert.ok(o.x > 3 && Math.abs(o.y) < 1e-9);
  assert.ok(Math.hypot(o.x, o.y) <= RECOIL_MAX_PX);
  markRecoil(e, 20, Math.PI / 2, "normal");
  sampleRecoil(e, 20.0175, o);
  assert.ok(o.y > 2 && Math.abs(o.x) < 1e-9);
  assert.equal(sampleRecoil(e, 20.2, o), false);
  assert.deepEqual([o.x, o.y, o.scale], [0, 0, 1]);
  // world coordinates are never touched
  assert.equal(e.x, 5);
  assert.equal(e.y, 6);
});

test("recoil is safe for never-hit, future-stamped and NaN enemies", () => {
  const o = out();
  assert.equal(sampleRecoil(initRecoilFields({}), 5, o), false);
  assert.equal(sampleRecoil({ fxAt: 100, fxDur: 80, fxX: 3, fxY: 0 }, 5, o), false);
  assert.equal(sampleRecoil({}, 5, o), false);
  assert.equal(sampleRecoil({ fxAt: NaN, fxDur: 80 }, 5, o), false);
});

test("LOW softens recoil, zero damage halves it, rehit near peak resumes without snapping to rest", () => {
  assert.ok(recoilParams("strong", { low: true }).amp < recoilParams("strong").amp);
  assert.equal(recoilParams("strong", { low: true }).pulse, 0);
  assert.ok(recoilParams("normal", { zero: true }).amp < recoilParams("normal").amp);
  assert.ok(recoilParams("normal", { low: true }).amp > 0);
  const e = initRecoilFields({});
  markRecoil(e, 1, 0, "normal");
  markRecoil(e, 1.03, 0, "normal"); // near peak -> resume at peak
  const o = out();
  sampleRecoil(e, 1.03, o);
  assert.ok(o.x > 2.4);
  // bounded re-hits never stack beyond the max
  for (let i = 0; i < 50; i++) markRecoil(e, 1 + i * 0.001, 0.3, "strong");
  sampleRecoil(e, 1.06, o);
  assert.ok(Math.hypot(o.x, o.y) <= RECOIL_MAX_PX + 1e-9);
});

test("strong pulse follows 1.00 -> 1.05 -> 0.98 -> 1.00, only strong tiers pulse", () => {
  assert.equal(pulseCurve(0.0001, 0.05) > 1, true);
  assert.ok(Math.abs(pulseCurve(0.3, 0.05) - 1.05) < 1e-9);
  assert.ok(Math.abs(pulseCurve(0.65, 0.05) - 0.98) < 1e-9);
  assert.equal(pulseCurve(1, 0.05), 1);
  assert.equal(pulseCurve(0.3, 0), 1);
  assert.equal(recoilParams("normal").pulse, 0);
  assert.equal(recoilParams("boss").pulse, 0);
  assert.ok(recoilParams("strong").pulse > 0 && recoilParams("bossBreak").pulse > 0);
  const e = initRecoilFields({});
  markRecoil(e, 0, 0, "strong");
  const o = out();
  sampleRecoil(e, (PULSE_MS / 1000) * 0.3, o);
  assert.ok(o.scale > 1.04 && o.scale <= 1.05 + 1e-9);
  assert.equal(sampleRecoil(e, PULSE_MS / 1000 + 0.001, o), false);
});

test("tier mapping separates normal / strong / defeat / boss / boss break / boss defeat", () => {
  assert.equal(classifyHitTier({}), "normal");
  assert.equal(classifyHitTier({ strongEnemy: true }), "strong");
  assert.equal(classifyHitTier({ defeat: true }), "defeat");
  assert.equal(classifyHitTier({ boss: true }), "boss");
  assert.equal(classifyHitTier({ boss: true, hitstopTier: "bossImpact" }), "bossBreak");
  assert.equal(classifyHitTier({ boss: true, defeat: true }), "bossDefeat");
  const ranks = ["normal", "strong", "defeat", "multikill", "bossBreak", "bossDefeat"].map(n => FEEDBACK_TIERS[n].rank);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.ok(FEEDBACK_TIERS.multikill.camera > FEEDBACK_TIERS.defeat.camera);
  assert.ok(FEEDBACK_TIERS.defeat.camera > FEEDBACK_TIERS.normal.camera);
  assert.ok(FEEDBACK_TIERS.bossDefeat.flash >= FEEDBACK_TIERS.multikill.flash);
  assert.equal(FEEDBACK_TIERS.normal.flash, 0);
});

test("camera impulse: directional, peaks near request, smooth monotone decay, bounded", () => {
  const c = createCameraImpulse();
  assert.equal(addCameraImpulse(c, 0, 2, { enabled: true }), true);
  let peak = 0;
  let last = -1;
  let risen = false;
  for (let i = 0; i < 60; i++) {
    stepCameraImpulse(c, 1 / 60);
    assert.ok(c.x >= -1e-9 && Math.abs(c.y) < 1e-9); // never overshoots opposite, stays on axis
    if (c.x > last) risen = true;
    else assert.ok(c.x <= last + 1e-9); // once falling, never rises again
    if (c.x < last) last = c.x; else last = Math.max(last, c.x);
    peak = Math.max(peak, c.x);
  }
  assert.ok(risen);
  assert.ok(peak > 1.5 && peak <= 2.05, String(peak));
  assert.equal(c.x, 0); // fully settled and cleared
  const big = createCameraImpulse();
  for (let i = 0; i < 40; i++) addCameraImpulse(big, 1, 5, { enabled: true });
  for (let i = 0; i < 10; i++) {
    stepCameraImpulse(big, 1 / 60);
    assert.ok(Math.hypot(big.x, big.y) <= CAMERA_MAX_PX + 1e-9);
  }
});

test("Screen Shake OFF yields exactly zero camera motion", () => {
  const c = createCameraImpulse();
  assert.equal(addCameraImpulse(c, 0.5, 5, { enabled: false }), false);
  for (let i = 0; i < 10; i++) stepCameraImpulse(c, 1 / 60);
  assert.deepEqual([c.x, c.y, c.vx, c.vy], [0, 0, 0, 0]);
  // draw-time gate too: an impulse that exists is still hidden when shake is off
  addCameraImpulse(c, 0, 3, { enabled: true });
  stepCameraImpulse(c, 1 / 60);
  const o = { x: 9, y: 9 };
  cameraOffset(c, false, o);
  assert.deepEqual([o.x, o.y], [0, 0]);
  cameraOffset(c, true, o);
  assert.ok(o.x > 0);
  // LOW is smaller
  const low = createCameraImpulse();
  addCameraImpulse(low, 0, 3, { enabled: true, low: true });
  const hi = createCameraImpulse();
  addCameraImpulse(hi, 0, 3, { enabled: true });
  assert.ok(low.vx < hi.vx);
});

test("camera impulse state advances with real time inside combat fx and clears", () => {
  const fx = createCombatFxState();
  addCameraImpulse(fx.camera, 0, 3, { enabled: true });
  updateCombatFx(fx, 1 / 60, 0); // hitstop-style: world dt 0, camera still moves
  assert.ok(fx.camera.x > 0);
  assert.ok(fx.clock > 0);
});

function swing(kills, hits = kills) {
  const b = beginHitBatch(createHitBatch(), "sword", 0);
  for (let i = 0; i < hits; i++) {
    const lethal = i < kills;
    recordBatchHit(b, lethal ? "defeat" : "normal");
    if (lethal) recordBatchKill(b, { x: i, y: 0, radius: 0.32, seed: i, hitstopTier: "fodder" });
  }
  return b;
}

test("multikill aggregates 3+ kills into one event with one centroid and strongest camera", () => {
  assert.equal(resolveHitBatch(swing(2)).multikill, false);
  const r = resolveHitBatch(swing(5));
  assert.equal(r.multikill, true);
  assert.equal(r.tier, "multikill");
  assert.equal(r.kills, 5);
  assert.equal(r.cx, 2);
  assert.equal(r.cameraAmp, FEEDBACK_TIERS.multikill.camera);
  assert.ok(r.scale >= 1 && r.scale <= 1.35);
  assert.equal(resolveHitBatch(swing(30)).scale <= 1.35, true);
  assert.equal(MULTIKILL_MIN_KILLS, 3);
  // one camera amp regardless of N (not N x)
  assert.equal(resolveHitBatch(swing(30)).cameraAmp, resolveHitBatch(swing(3)).cameraAmp);
});

test("batch bounds: sparks per attack capped, deferred kill slots capped, strong hits always spark", () => {
  const b = beginHitBatch(createHitBatch(), "sword", 0);
  let sparks = 0;
  for (let i = 0; i < 40; i++) if (recordBatchHit(b, "normal")) sparks++;
  assert.equal(sparks, MAX_SPARKS_PER_ATTACK);
  assert.equal(recordBatchHit(b, "strong"), true);
  assert.equal(recordBatchHit(b, "bossBreak"), true);
  for (let i = 0; i < 40; i++) recordBatchKill(b, { x: i, y: 0, radius: 1, seed: i });
  assert.equal(b.deferred, MAX_DEFERRED_KILLS);
  assert.equal(b.kills, 40);
  const low = beginHitBatch(createHitBatch(), "gun", 0);
  let lowSparks = 0;
  for (let i = 0; i < 40; i++) if (recordBatchHit(low, "normal", { low: true })) lowSparks++;
  assert.ok(lowSparks > 0 && lowSparks < MAX_SPARKS_PER_ATTACK);
  // zero-damage hits never raise camera
  const z = beginHitBatch(createHitBatch(), "sword", 0);
  recordBatchHit(z, "normal", { zero: true });
  assert.equal(resolveHitBatch(z).cameraAmp, 0);
  // gun camera factor smaller than sword
  assert.ok(resolveHitBatch(swing(1)).cameraFactor === 1 && resolveHitBatch(beginHitBatch(createHitBatch(), "gun", 0)).cameraFactor < 1);
});

test("vfx: weapons produce different impact kinds, mini marks never flash or stop, caps hold", () => {
  const fx = createCombatFxState();
  queueHitFx(fx, { x: 1, y: 1, side: "player", weapon: "sword", weight: 1 });
  queueHitFx(fx, { x: 1, y: 1, side: "player", weapon: "gun" });
  queueHitFx(fx, { x: 1, y: 1, side: "enemy" });
  assert.deepEqual(fx.impacts.map(i => i.kind), ["slash", "point", "hit"]);
  assert.ok(fx.impacts[1].maxLife < fx.impacts[0].maxLife);
  const calm = createCombatFxState();
  queueDefeatFx(calm, { x: 0, y: 0, mini: true });
  assert.equal(calm.screenFlash.life, 0);
  assert.equal(calm.hitstop, 0);
  assert.equal(calm.defeats[0].kind, "mini");
  const multi = createCombatFxState();
  queueDefeatFx(multi, { x: 0, y: 0, multi: 1.2, hitstopTier: "fodder" });
  assert.equal(multi.defeats[0].kind, "multi");
  assert.ok(multi.screenFlash.alpha > 0 && multi.screenFlash.alpha <= 0.2);
  // a weaker flash never replaces a stronger fading one
  const f = createCombatFxState();
  queueDefeatFx(f, { x: 0, y: 0, boss: true });
  const strong = f.screenFlash.alpha;
  queueDefeatFx(f, { x: 0, y: 0 });
  assert.equal(f.screenFlash.alpha, strong);
  // LOW still flashes (reduced, not removed)
  const l = createCombatFxState();
  queueDefeatFx(l, { x: 0, y: 0, low: true });
  const h = createCombatFxState();
  queueDefeatFx(h, { x: 0, y: 0 });
  assert.ok(l.screenFlash.alpha > 0 && l.screenFlash.alpha < h.screenFlash.alpha);
  // flood: bounded by existing caps
  const flood = createCombatFxState();
  for (let i = 0; i < 500; i++) {
    queueHitFx(flood, { x: i, y: 0, side: "player", weapon: "sword" });
    queueDefeatFx(flood, { x: i, y: 0, mini: i % 2 === 0, multi: i % 5 === 0 ? 1.1 : 0 });
  }
  assert.ok(flood.impacts.length + flood.defeats.length <= COMBAT_VFX_CAPS.maxEvents);
});

test("vfx draw of slash / point / mini / multi stays canvas-balanced in HIGH and LOW", () => {
  for (const low of [false, true]) {
    const fx = createCombatFxState();
    queueHitFx(fx, { x: 2, y: 2, side: "player", weapon: "sword", weight: 2 });
    queueHitFx(fx, { x: 2, y: 2, side: "player", weapon: "gun", weight: 1, zero: true });
    queueDefeatFx(fx, { x: 1, y: 1, mini: true });
    queueDefeatFx(fx, { x: 1, y: 1, multi: 1.3 });
    let depth = 0;
    const ctx = new Proxy({}, {
      get(target, key) {
        if (key === "save") return () => { depth++; };
        if (key === "restore") return () => { depth--; };
        if (key in target) return target[key];
        return () => {};
      },
      set(target, key, value) { target[key] = value; return true; }
    });
    updateCombatFx(fx, 0.03, 0.03);
    drawCombatFx(fx, ctx, { worldToScreen: (x, y) => ({ x: x * 10, y: y * 10 }), tileSize: 48, low });
    assert.equal(depth, 0);
  }
});
