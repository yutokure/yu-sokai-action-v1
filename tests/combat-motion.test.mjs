import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MOTION, OVERSHOOT_CAP, EASE, motionDuration, dangerCycles
} from "../src/combat-ui-tokens.js";
import {
  STAGGER_K, TRAIL, TRAIL_TOTAL_MS, UI_MAX_MS, WINDUP_RING_PX, SLIDE_PX,
  alphaOf, createToastMotion, createTrail, envelope, eased, observeTrail, phase, popDecay, pulse, pulseCurve, pulseMs,
  pulseSpan, resetTrail, scaleOf, slideIn, slideOut, stagger, timeScale, toastAlpha, trailDrainValue, trailHead,
  trailScale, trailSpan, updateToastMotion, windupRingExtra
} from "../src/combat-motion.js";
import { createHudEffects, getHudBarView, syncHudEffects, updateHudEffects } from "../src/hud-effects.js";
import { createBossHud, updateBossHud } from "../src/combat-boss-hud.js";
import { createTrailEntry, stepTrail, trailValue } from "../src/combat-enemy-info.js";
import { dangerPulse } from "../src/combat-player-hud.js";
import { damageMotion, DAMAGE_STYLE_KEYS } from "../src/combat-damage-style.js";
import { createCombatFxState, getTotalPulseView, queueTotalPulse, updateCombatFx, COMBAT_VFX_CAPS } from "../src/combat-vfx.js";

const SEMANTICS = ["enter", "exit", "change", "confirm", "danger"];
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const HIGH = { effects: "high", reduced: false };
const LOW = { effects: "low", reduced: false };
const REDUCED = { effects: "high", reduced: true };

function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// ---------------------------------------------------------------------------------------------
// phase()
// ---------------------------------------------------------------------------------------------
test("phase: 0 -> 0, duration -> 1, done flag, ms by semantic / LOW / reduced", () => {
  for (const semantic of SEMANTICS) {
    for (const options of [HIGH, LOW]) {
      const ms = motionDuration(semantic, options);
      assert.equal(phase(semantic, 0, options).t, 0, `${semantic} starts at 0`);
      assert.equal(phase(semantic, 0, options).done, false);
      const end = phase(semantic, ms, options);
      assert.equal(end.t, 1, `${semantic} ends at 1`);
      assert.equal(end.raw, 1);
      assert.equal(end.done, true);
      assert.equal(end.ms, ms);
      assert.equal(phase(semantic, ms * 10, options).t, 1, "stays at 1");
      assert.equal(phase(semantic, -50, options).t, 0, "negative time clamps");
    }
    assert.equal(phase(semantic, 0, REDUCED).t, 1, `${semantic} reduced: final state at once`);
    assert.equal(phase(semantic, 0, REDUCED).done, true);
    assert.equal(phase(semantic, 0, REDUCED).ms, 0);
    assert.equal(motionDuration(semantic, LOW), Math.round(MOTION.semantic[semantic].ms * MOTION.lowScale));
    assert.ok(phase(semantic, 1e9, undefined).done, "options are optional");
  }
  assert.equal(phase("enter", 100, HIGH).ms, 200);
  assert.equal(phase("exit", 100, HIGH).ms, 160);
  assert.equal(phase("change", 100, HIGH).ms, 200);
  assert.equal(phase("confirm", 100, HIGH).ms, 140);
  assert.equal(phase("danger", 100, HIGH).ms, 360);
  assert.equal(phase("enter", 100, LOW).ms, 144);
});

test("phase: monotone for non-overshoot easings, overshoot only for confirm and <= the cap", () => {
  for (const semantic of ["enter", "exit", "change"]) {
    let last = -1;
    for (let ms = 0; ms <= 400; ms += 4) {
      const p = phase(semantic, ms, HIGH);
      assert.ok(p.t >= last - 1e-12, `${semantic} monotone at ${ms}`);
      assert.ok(p.t <= 1 + 1e-12, `${semantic} never above 1`);
      last = p.t;
    }
  }
  let peak = 0;
  for (let ms = 0; ms <= 200; ms++) peak = Math.max(peak, phase("confirm", ms, HIGH).t);
  assert.ok(peak > 1 && peak <= 1 + OVERSHOOT_CAP, `confirm peak ${peak}`);
  assert.ok(peak - 1 <= MOTION.semantic.confirm.overshoot + 1e-9 + 0.0001, "token overshoot (4%) respected");
  for (const semantic of SEMANTICS) {
    for (let i = 0; i <= 500; i++) assert.ok(phase(semantic, i * 2, HIGH).t <= 1 + OVERSHOOT_CAP);
  }
  assert.ok(Number.isFinite(phase("enter", NaN, HIGH).t) && phase("enter", NaN, HIGH).t === 0);
  assert.equal(phase("nope", 1000, HIGH).t, 1, "unknown semantic falls back to change");
  const out = { t: 9, raw: 9, done: false, ms: 9 };
  assert.equal(phase("enter", 200, HIGH, out), out, "writes into out");
  assert.equal(out.t, 1);
});

test("phase helpers: alpha / scale / slide are bounded", () => {
  for (let ms = 0; ms <= 300; ms += 5) {
    const c = phase("confirm", ms, HIGH);
    assert.ok(alphaOf(c) >= 0 && alphaOf(c) <= 1 && alphaOf(c, true) >= 0 && alphaOf(c, true) <= 1);
    assert.ok(scaleOf(c, 0.84) <= 1 + OVERSHOOT_CAP && scaleOf(c, 0.84) >= 0.84 - 1e-9);
    const e = phase("enter", ms, HIGH);
    assert.ok(Math.abs(slideIn(e, 1000)) <= SLIDE_PX.enter && Math.abs(slideIn(e, -1000)) <= SLIDE_PX.enter);
    const x = phase("exit", ms, HIGH);
    assert.ok(Math.abs(slideOut(x, 1000)) <= SLIDE_PX.exit);
  }
  assert.equal(slideIn(phase("enter", 0, HIGH), 16), 16);
  assert.equal(slideIn(phase("enter", 200, HIGH), 16), 0);
  assert.equal(slideOut(phase("exit", 0, HIGH), 12), 0);
  assert.equal(SLIDE_PX.enter, 16);
  assert.equal(slideIn(phase("enter", 0, HIGH), NaN), 0);
  assert.equal(eased("enter", 0.5), EASE.outCubic(0.5));
  assert.equal(stagger(2, HIGH), Math.round(2 * STAGGER_K * 200));
  assert.equal(stagger(2, REDUCED), 0);
  assert.ok(stagger(3, LOW) < stagger(3, HIGH));
});

test("every ordinary UI motion is <= 400ms; semantics respect their token maxima", () => {
  assert.equal(UI_MAX_MS, 400);
  for (const name of SEMANTICS) {
    const def = MOTION.semantic[name];
    assert.ok(def.ms <= UI_MAX_MS && def.ms <= def.maxMs, name);
  }
  assert.ok(TRAIL_TOTAL_MS <= UI_MAX_MS, "hold + drain fits the cap");
  assert.ok(MOTION.hudBar.increase <= UI_MAX_MS);
  assert.ok(MOTION.hudBar.decreaseDisplay + 0 <= UI_MAX_MS);
  assert.equal(MOTION.hudBar.increase, MOTION.semantic.change.ms, "bar change = the change semantic");
  assert.equal(MOTION.hudBar.decreaseHold, MOTION.tier.quick);
  assert.equal(MOTION.hudBar.decreaseTrail, MOTION.tier.emphasis);
  assert.ok(COMBAT_VFX_CAPS.totalEnter * 1000 === MOTION.semantic.enter.ms && COMBAT_VFX_CAPS.totalExit * 1000 === MOTION.semantic.exit.ms);
  assert.ok(MOTION.semantic.confirm.overshoot <= OVERSHOOT_CAP);
  assert.equal(timeScale(LOW), MOTION.lowScale);
  assert.equal(timeScale(HIGH), 1);
  assert.equal(timeScale(undefined), 1);
});

// ---------------------------------------------------------------------------------------------
// envelope / toast
// ---------------------------------------------------------------------------------------------
test("envelope: enter, hold, exit inside a life; LOW shorter; reduced = visible until the life ends", () => {
  const life = 1900;
  assert.equal(envelope(0, life, HIGH), 0);
  assert.ok(envelope(100, life, HIGH) > 0 && envelope(100, life, HIGH) < 1);
  assert.equal(envelope(300, life, HIGH), 1);
  assert.equal(envelope(life - 200, life, HIGH), 1);
  assert.ok(envelope(life - 80, life, HIGH) < 1 && envelope(life - 80, life, HIGH) > 0);
  assert.equal(envelope(life, life, HIGH), 0);
  assert.equal(envelope(life + 50, life, HIGH), 0);
  assert.ok(envelope(60, life, LOW) > envelope(60, life, HIGH), "LOW enters sooner");
  assert.equal(envelope(0, life, REDUCED), 1);
  assert.equal(envelope(life - 1, life, REDUCED), 1);
  assert.equal(envelope(life, life, REDUCED), 0);
  assert.equal(envelope(100, life, HIGH, 360), 0, "delayed stage not started");
  assert.ok(envelope(500, life, HIGH, 360) > 0);
  assert.equal(envelope(NaN, life, HIGH), 0, "NaN age is 'not started' (alpha 0), never NaN");
  for (let a = 0; a <= life; a += 7) {
    const v = envelope(a, life, HIGH);
    assert.ok(v >= 0 && v <= 1);
  }
});

test("toast motion: restarts on new text / re-trigger, exits in the last exit ms, bounded, never NaN", () => {
  const m = createToastMotion();
  assert.equal(toastAlpha(m, HIGH), 0);
  updateToastMotion(m, "hello", 1.8, 16);
  assert.equal(m.ageMs, 0);
  assert.equal(toastAlpha(m, HIGH), 0, "enter starts from 0");
  let timer = 1.8;
  const alphas = [];
  while (timer > 0) {
    timer = Math.max(0, timer - 0.016);
    updateToastMotion(m, "hello", timer, 16);
    alphas.push(toastAlpha(m, HIGH));
  }
  assert.equal(alphas.at(-1), 0);
  assert.ok(alphas.slice(0, 20).some(a => a === 1), "reaches full alpha within the enter phase");
  assert.ok(alphas.every(a => a >= 0 && a <= 1 && Number.isFinite(a)));
  const firstFull = alphas.indexOf(1);
  assert.ok(firstFull * 16 <= 220);
  // new text restarts
  updateToastMotion(m, "a", 2, 16);
  updateToastMotion(m, "a", 1.9, 16);
  updateToastMotion(m, "a", 1.8, 16);
  assert.ok(m.ageMs > 0);
  updateToastMotion(m, "b", 1.7, 16);
  assert.equal(m.ageMs, 0);
  // re-trigger with the same text (timer went up)
  updateToastMotion(m, "b", 1.6, 16);
  updateToastMotion(m, "b", 1.8, 16);
  assert.equal(m.ageMs, 0);
  assert.equal(toastAlpha(updateToastMotion(createToastMotion(), "x", 2, 16), REDUCED), 1, "reduced shows instantly");
  updateToastMotion(m, "b", NaN, NaN);
  assert.equal(toastAlpha(m, HIGH), 0);
  for (let i = 0; i < 1000; i++) updateToastMotion(m, "z", 5, 1e9);
  assert.ok(m.ageMs <= 1e7);
});

// ---------------------------------------------------------------------------------------------
// trail
// ---------------------------------------------------------------------------------------------
test("trail drain: holds, drains monotonically to the target, bounded, scales for LOW, instant when reduced", () => {
  assert.equal(trailDrainValue(1, 0.4, 0), 1);
  assert.equal(trailDrainValue(1, 0.4, TRAIL.holdMs), 1, "still held at exactly the hold time");
  assert.ok(trailDrainValue(1, 0.4, TRAIL.holdMs + 30) < 1);
  assert.equal(trailDrainValue(1, 0.4, TRAIL.holdMs + TRAIL.drainMs), 0.4);
  assert.equal(trailDrainValue(1, 0.4, 1e9), 0.4);
  let last = 2;
  for (let ms = 0; ms <= 500; ms += 3) {
    const v = trailDrainValue(1, 0.4, ms);
    assert.ok(v <= last + 1e-12 && v >= 0.4 && v <= 1);
    last = v;
  }
  assert.equal(trailDrainValue(1, 0.4, 100, 0), 0.4, "scale 0 = instant");
  assert.equal(trailDrainValue(0.3, 0.4, 0), 0.4, "a rising target has no trail");
  assert.equal(trailDrainValue(1, 0.4, NaN), 1, "NaN time holds, does not explode");
  assert.equal(trailSpan(1), TRAIL_TOTAL_MS);
  assert.equal(trailSpan(0), 0);
  assert.equal(trailScale(REDUCED), 0);
  assert.equal(trailScale(LOW), MOTION.lowScale);
  assert.equal(trailScale(HIGH), 1);
  assert.equal(trailDrainValue(1, 0.4, (TRAIL.holdMs + TRAIL.drainMs) * 0.72 + 1, 0.72), 0.4);
  assert.ok(trailDrainValue(1, 0.4, (TRAIL.holdMs + TRAIL.drainMs) * 0.72 - 20, 0.72) > 0.4);
});

test("trail tracker: hold, drain, retarget mid-drain from the visible head, heal snaps, NaN safe", () => {
  const t = createTrail();
  assert.equal(trailHead(t, 0), 0, "uninitialised head is 0");
  assert.equal(observeTrail(t, 1, 0), 1);
  assert.equal(trailHead(t, 50), 1, "no trail without damage");
  observeTrail(t, 0.6, 100);
  assert.equal(trailHead(t, 100), 1, "head holds at the old value");
  assert.equal(trailHead(t, 100 + TRAIL.holdMs), 1);
  const mid = trailHead(t, 100 + TRAIL.holdMs + TRAIL.drainMs / 2);
  assert.ok(mid > 0.6 && mid < 1);
  assert.equal(trailHead(t, 100 + TRAIL_TOTAL_MS), 0.6);
  // retarget mid-drain: starts from the visible head, never jumps up
  const now = 100 + TRAIL.holdMs + TRAIL.drainMs / 2;
  observeTrail(t, 0.3, now);
  assert.ok(Math.abs(trailHead(t, now) - mid) < 1e-9, "no jump at retarget");
  assert.equal(t.from, mid);
  assert.equal(trailHead(t, now + TRAIL_TOTAL_MS), 0.3);
  // heal snaps
  observeTrail(t, 0.9, now + 10);
  assert.equal(trailHead(t, now + 10), 0.9);
  assert.equal(t.from <= 0.9, true);
  // heal in the middle of a trail never leaves the head above the new value
  const h = resetTrail(createTrail(), 1, 0);
  observeTrail(h, 0.2, 0);
  observeTrail(h, 0.5, 20);
  assert.equal(trailHead(h, 20), 0.5);
  assert.equal(trailHead(h, 50), 0.5);
  // NaN / out of range
  const n = createTrail();
  for (const bad of [NaN, -3, Infinity, undefined, null, "x"]) {
    const v = observeTrail(n, bad, NaN);
    assert.ok(v >= 0 && v <= 1);
    const head = trailHead(n, NaN);
    assert.ok(head >= 0 && head <= 1 && Number.isFinite(head));
  }
  // reduced (scale 0) = no trail at all
  const r = createTrail();
  observeTrail(r, 1, 0, 0);
  observeTrail(r, 0.1, 10, 0);
  assert.equal(trailHead(r, 10, 0), 0.1);
  assert.equal(Object.keys(createTrail()).length, 3, "bounded state: three numbers");
});

test("one trail physics: HUD bar, enemy rail and boss rail drain identically", () => {
  const FRAME = 16;
  const hud = createHudEffects({ hpRatio: 1 });
  syncHudEffects(hud, { hpRatio: 0.5 });
  const enemy = createTrailEntry();
  stepTrail(enemy, 1, 0);
  stepTrail(enemy, 0.5, 0);
  const boss = createBossHud();
  const live = ratio => ({ present: true, id: "b", ratio, effects: "high", reduced: false });
  for (let i = 0; i < 60; i++) updateBossHud(boss, live(1), FRAME);
  updateBossHud(boss, live(0.5), FRAME); // drop observed here: since = 0
  for (let n = 1; n <= 28; n++) {
    updateHudEffects(hud, FRAME / 1000);
    updateBossHud(boss, live(0.5), FRAME);
    const ms = n * FRAME;
    const h = getHudBarView(hud.hp).trail;
    const e = trailValue(enemy, 0.5, ms / 1000);
    const b = boss.view.trail;
    assert.ok(Math.abs(h - e) < 1e-9, `hud vs enemy at ${ms}ms: ${h} ${e}`);
    assert.ok(Math.abs(b - e) < 1e-9, `boss vs enemy at ${ms}ms: ${b} ${e}`);
  }
  assert.equal(getHudBarView(hud.hp).trail, 0.5, "all finished within hold + drain");
  assert.equal(boss.view.trail, 0.5);
});

test("reduced motion: boss rail has no trail; LOW trail is shorter than HIGH", () => {
  const run = options => {
    const boss = createBossHud();
    const live = ratio => ({ present: true, id: "b", ratio, ...options });
    for (let i = 0; i < 60; i++) updateBossHud(boss, live(1), 16);
    updateBossHud(boss, live(0.4), 16);
    updateBossHud(boss, live(0.4), 16);
    const first = boss.view.trail;
    let frames = 0;
    while (boss.view.trail > 0.4 + 1e-9 && frames < 100) { updateBossHud(boss, live(0.4), 16); frames++; }
    return { first, frames };
  };
  const reduced = run({ reduced: true });
  assert.equal(reduced.first, 0.4);
  assert.equal(reduced.frames, 0);
  const high = run({ effects: "high", reduced: false });
  const low = run({ effects: "low", reduced: false });
  assert.ok(high.first > 0.9 && low.first > 0.9);
  assert.ok(low.frames < high.frames);
  assert.ok(high.frames * 16 <= TRAIL_TOTAL_MS + 32);
});

// ---------------------------------------------------------------------------------------------
// pulse
// ---------------------------------------------------------------------------------------------
test("pulse: bounded cycles (HIGH 3, LOW 1, reduced 0), then exactly 0; boss one-shot", () => {
  const peaks = (options, until) => {
    let count = 0;
    let prev = 0;
    for (let ms = 0; ms <= until; ms += 4) {
      const v = pulse(ms, options);
      assert.ok(v >= 0 && v <= 1);
      if (prev < 0.99 && v >= 0.99) count++;
      prev = v;
    }
    return count;
  };
  assert.equal(peaks(HIGH, 8000), dangerCycles(HIGH));
  assert.equal(peaks(LOW, 8000), dangerCycles(LOW));
  assert.equal(peaks(REDUCED, 8000), 0);
  assert.equal(peaks({ ...HIGH, cycles: 1 }, 8000), 1);
  assert.equal(peaks({ ...HIGH, cycles: 99 }, 8000), 3, "cannot exceed the token cap");
  assert.equal(pulse(1e9, HIGH), 0);
  assert.equal(pulse(NaN, HIGH), 0);
  assert.equal(pulse(-1, HIGH), 0);
  assert.equal(pulse(undefined, HIGH), 0);
  assert.ok(pulse(MOTION.semantic.danger.ms / 2, HIGH) > 0.99);
  assert.equal(pulseCurve(0), 0);
  assert.equal(pulseCurve(1), 0);
  assert.equal(pulseCurve(0.5), 1);
  assert.equal(pulseMs(HIGH), 360);
  assert.equal(pulseMs(REDUCED), 0);
  assert.equal(pulseSpan(HIGH), 3000);
  assert.ok(pulseSpan(LOW) < pulseSpan(HIGH));
  assert.equal(pulseSpan(REDUCED), 0);
  assert.equal(pulseSpan({ ...HIGH, cycles: 1 }), 1000);
  for (let ms = 0; ms < 4000; ms += 13) assert.equal(dangerPulse(ms, HIGH), pulse(ms, HIGH), "player HUD delegates");
});

test("count pop and windup ring are bounded and end on their rest state", () => {
  assert.equal(popDecay(0, HIGH), 1);
  assert.equal(popDecay(140, HIGH), 0);
  assert.equal(popDecay(1000, HIGH), 0);
  assert.equal(popDecay(0, REDUCED), 0);
  assert.ok(popDecay(50, LOW) < popDecay(50, HIGH));
  for (let ms = 0; ms < 200; ms += 3) assert.ok(popDecay(ms, HIGH) >= 0 && popDecay(ms, HIGH) <= 1);
  assert.equal(windupRingExtra(0.22, 0.22, HIGH), WINDUP_RING_PX);
  assert.equal(windupRingExtra(0, 0.22, HIGH), 0);
  assert.equal(windupRingExtra(0.1, 0.22, REDUCED), 0);
  let last = Infinity;
  for (let w = 0.22; w >= -0.01; w -= 0.005) {
    const v = windupRingExtra(w, 0.22, HIGH);
    assert.ok(v >= 0 && v <= WINDUP_RING_PX && v <= last + 1e-12);
    last = v;
  }
  for (const bad of [NaN, -1, Infinity, undefined]) {
    assert.ok(Number.isFinite(windupRingExtra(bad, 0.22, HIGH)));
    assert.ok(Number.isFinite(windupRingExtra(0.1, bad, HIGH)));
  }
});

// ---------------------------------------------------------------------------------------------
// Migrated consumers
// ---------------------------------------------------------------------------------------------
test("combo block (combat-vfx): enter / exit use the shared durations, LOW shorter, reduced instant, offsets <= token slide", () => {
  const run = options => {
    const fx = createCombatFxState();
    queueTotalPulse(fx, {
      side: "player", accepted: true, switched: true, totalChanged: true, count: 3,
      totalBefore: { exact: 0, log10: -Infinity }, totalAfter: { exact: 30, log10: Math.log10(30) }, ...options
    });
    let enterFrames = 0;
    let maxOffset = 0;
    while (getTotalPulseView(fx.totalPulse).phase === "enter" && enterFrames < 100) {
      maxOffset = Math.max(maxOffset, Math.abs(getTotalPulseView(fx.totalPulse).offset));
      updateCombatFx(fx, 0.004, 0);
      enterFrames++;
    }
    return { enterMs: enterFrames * 4, maxOffset, fx };
  };
  const high = run({});
  const low = run({ effects: "low" });
  const reduced = run({ reduced: true });
  assert.ok(Math.abs(high.enterMs - 200) <= 8, `HIGH enter ${high.enterMs}`);
  assert.ok(low.enterMs < high.enterMs && Math.abs(low.enterMs - 144) <= 8);
  assert.ok(reduced.enterMs <= 4);
  assert.ok(high.maxOffset <= SLIDE_PX.enter && high.maxOffset > 0);
  const exitFx = high.fx;
  assert.equal(getTotalPulseView(exitFx.totalPulse).alpha, 1);
  assert.ok(getTotalPulseView(exitFx.totalPulse).comboScale <= 1 + MOTION.ui.pulseSpan + 1e-9);
  // exit: remove after the shared exit duration
  const fx = createCombatFxState();
  queueTotalPulse(fx, { side: "enemy", accepted: true, switched: true, totalChanged: true, count: 1, totalBefore: { exact: 0, log10: -Infinity }, totalAfter: { exact: 5, log10: Math.log10(5) } });
  updateCombatFx(fx, 1, 0);
  fx.totalPulse.phase = "exit";
  fx.totalPulse.life = 0;
  const v0 = getTotalPulseView(fx.totalPulse);
  assert.equal(v0.alpha, 1);
  assert.ok(Math.abs(v0.offset) === 0 && v0.offset <= 0);
  updateCombatFx(fx, 0.15, 0);
  assert.ok(fx.totalPulse, "still exiting at 150ms");
  assert.ok(Math.abs(getTotalPulseView(fx.totalPulse).offset) <= SLIDE_PX.exit);
  updateCombatFx(fx, 0.02, 0);
  assert.equal(fx.totalPulse, null, "gone after 160ms");
});

test("damage popups follow the shared semantics: confirm pop in, exit fade at the end, LOW no scale, reduced instant", () => {
  const out = { scale: 1, alpha: 1 };
  for (const key of DAMAGE_STYLE_KEYS) {
    const lowAtStart = damageMotion(key, 0, LOW, out).scale;
    assert.equal(lowAtStart, 1);
    assert.equal(damageMotion(key, 0, REDUCED, out).scale, 1);
    assert.ok(damageMotion(key, 0.5, REDUCED, out).alpha > 0, "reduced: instant, fully visible");
    const a = damageMotion(key, 0, REDUCED, out).alpha;
    assert.equal(a, damageMotion(key, 0.5, REDUCED, out).alpha, "reduced does not fade mid-life");
    assert.equal(damageMotion(key, 1, REDUCED, out).alpha, 0);
    for (let i = 0; i <= 100; i++) {
      const m = damageMotion(key, i / 100, HIGH, out);
      assert.ok(m.scale <= 1 + OVERSHOOT_CAP && m.alpha >= 0 && m.alpha <= 1);
    }
  }
});

test("fuzz: 10^5 random steps keep every tracker finite, bounded and idempotent at rest", () => {
  const rand = lcg(240725);
  const trail = createTrail();
  const hud = createHudEffects({ hpRatio: 1, expRatio: 0 });
  const boss = createBossHud();
  const enemy = createTrailEntry();
  const toast = createToastMotion();
  const fx = createCombatFxState();
  let clock = 0;
  let toastTimer = 0;
  let level = 1;
  const options = [HIGH, LOW, REDUCED];
  for (let i = 0; i < 100000; i++) {
    const dt = rand() < 0.02 ? rand() * 5000 : rand() * 40;
    clock += dt;
    const ratio = rand() < 0.03 ? [NaN, -1, 2, Infinity][Math.floor(rand() * 4)] : rand();
    const o = options[Math.floor(rand() * 3)];
    observeTrail(trail, ratio, clock, trailScale(o));
    const head = trailHead(trail, clock, trailScale(o));
    assert.ok(Number.isFinite(head) && head >= 0 && head <= 1 && head >= trail.value - 1e-9);
    stepTrail(enemy, ratio, clock / 1000, trailScale(o));
    const ev = trailValue(enemy, enemy.value, clock / 1000, trailScale(o) || 1);
    assert.ok(Number.isFinite(ev) && ev >= 0 && ev <= 1);
    if (rand() < 0.01) level += 1;
    syncHudEffects(hud, { hpRatio: Number.isFinite(ratio) ? ratio : 1, expRatio: rand(), level, lowEffects: o.effects === "low" });
    updateHudEffects(hud, dt / 1000);
    for (const bar of [hud.hp, hud.exp]) {
      const v = getHudBarView(bar);
      assert.ok(v.display >= 0 && v.display <= 1 && v.trail >= 0 && v.trail <= 1 && Number.isFinite(v.flash));
    }
    updateBossHud(boss, { present: rand() < 0.9, defeated: rand() < 0.1, id: Math.floor(rand() * 3), ratio, ...o }, dt);
    const bv = boss.view;
    assert.ok(Number.isFinite(bv.trail) && bv.trail >= bv.fill - 1e-9 && bv.trail <= 1 && bv.alpha >= 0 && bv.alpha <= 1 + 1e-9);
    if (rand() < 0.02) { toastTimer = rand() * 5; }
    toastTimer = Math.max(0, toastTimer - dt / 1000);
    updateToastMotion(toast, rand() < 0.05 ? "t" + Math.floor(rand() * 3) : toast.text || "t0", toastTimer, dt);
    const ta = toastAlpha(toast, o);
    assert.ok(ta >= 0 && ta <= 1 && Number.isFinite(ta));
    const pv = pulse(rand() * 20000, o);
    assert.ok(pv >= 0 && pv <= 1);
    assert.ok(windupRingExtra(rand() * 0.4 - 0.05, 0.22, o) <= WINDUP_RING_PX);
    if (rand() < 0.05) queueTotalPulse(fx, { side: rand() < 0.5 ? "player" : "enemy", accepted: true, switched: rand() < 0.3, totalChanged: rand() < 0.7, count: i, totalBefore: { exact: 0, log10: -Infinity }, totalAfter: { exact: i, log10: Math.log10(i + 1) }, effects: o.effects, reduced: o.reduced });
    updateCombatFx(fx, dt / 1000, 0);
    const view = getTotalPulseView(fx.totalPulse);
    if (view) {
      assert.ok(view.alpha >= 0 && view.alpha <= 1 && Math.abs(view.offset) <= SLIDE_PX.enter && view.comboScale >= 1 && view.comboScale <= 1 + MOTION.ui.pulseSpan + 1e-9);
    }
  }
  // at rest every trail settles exactly on the value
  observeTrail(trail, 0.5, clock);
  assert.equal(trailHead(trail, clock + 1e6), 0.5);
});

// ---------------------------------------------------------------------------------------------
// Source scans: the migrated modules use the layer and dropped their old magic motion literals
// ---------------------------------------------------------------------------------------------
test("source scan: migrated modules import the motion layer", () => {
  for (const file of ["src/hud-effects.js", "src/combat-boss-hud.js", "src/combat-enemy-info.js", "src/combat-player-hud.js", "src/combat-combo-hud.js", "src/combat-damage-style.js", "src/combat-vfx.js"]) {
    assert.match(read(file), /from "\.\/combat-motion\.js"/, `${file} imports combat-motion`);
  }
  assert.match(read("src/main.js"), /from "\.\/combat-motion\.js"/);
});

test("source scan: no duplicate easings and no old motion literals remain", () => {
  for (const file of ["src/hud-effects.js", "src/combat-boss-hud.js", "src/combat-enemy-info.js", "src/combat-player-hud.js", "src/combat-combo-hud.js", "src/combat-damage-style.js", "src/combat-vfx.js", "src/main.js"]) {
    assert.doesNotMatch(read(file), /function easeOutCubic\b/, `${file} has no standalone easeOutCubic`);
  }
  const hud = read("src/hud-effects.js");
  for (const banned of [/0\.26\b/, /0\.36\b/, /\b0\.18\b/, /\b0\.12\b/, /\b0\.72\b/, /\b0\.45 : 1\)/, /transitionScale\(lowEffects\) \{\s*return lowEffects \? 0\.72/]) assert.doesNotMatch(hud, banned, `hud-effects ${banned}`);
  const vfx = read("src/combat-vfx.js");
  assert.doesNotMatch(vfx, /totalEnter:\s*0\.18|totalExit:\s*0\.18|totalValue:\s*0\.18/);
  assert.match(vfx, /totalEnter:\s*MOTION\.semantic\.enter\.ms/);
  assert.match(vfx, /totalExit:\s*MOTION\.semantic\.exit\.ms/);
  assert.doesNotMatch(vfx, /\*\s*46\b|\*\s*34\b|1 \+ 0\.12 \*|1 \+ 0\.1 \*/, "combo slide / pulse literals gone");
  const boss = read("src/combat-boss-hud.js");
  for (const banned of [/trailHoldMs/, /TRAIL_DRAIN_MS/, /TRAIL_HOLD_MS/, /dt \/ TRAIL/]) assert.doesNotMatch(boss, banned, `boss ${banned}`);
  assert.doesNotMatch(boss, /x < 0\.5 \? x \* 2 : 2 - x \* 2/, "boss pulse shape comes from the layer");
  const player = read("src/combat-player-hud.js");
  assert.doesNotMatch(player, /Math\.floor\(t \/ period\)|MOTION\.semantic\.danger/, "player danger pulse delegates to the layer");
  const combo = read("src/combat-combo-hud.js");
  assert.doesNotMatch(combo, /SLIDE_FROM_VFX|0\.35|\/ 0\.1\)/);
  assert.doesNotMatch(combo, /EASE\./, "combo HUD reads eased() from the layer");
  const dmg = read("src/combat-damage-style.js");
  assert.doesNotMatch(dmg, /POP_FRACTION|enter \* 1\.5|EASE\.outBackLite\(enter\)/);
  const info = read("src/combat-enemy-info.js");
  assert.doesNotMatch(info, /holdSeconds \* scale|TRAIL\.decaySeconds \* scale|MOTION\.hudBar/, "enemy trail maths lives in the layer");
  const main = read("src/main.js");
  const fnBody = name => {
    const start = main.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    const next = main.indexOf("\nfunction ", start + 10);
    return main.slice(start, next);
  };
  assert.doesNotMatch(fnBody("drawToast"), /toastTimer \* 2/);
  assert.match(fnBody("drawToast"), /toastAlpha\(/);
  const banner = fnBody("drawLevelBanner");
  assert.doesNotMatch(banner, /Math\.sin\(|progress \* 7|progress - 0\.32|banner\.life \* 3/);
  assert.match(banner, /motionEnvelope\(/);
  assert.doesNotMatch(main, /attackWindup \* 18/);
  assert.match(main, /windupRingExtra\(/);
  assert.match(main, /state\.toastTimer = Math\.max\(0, state\.toastTimer - realDt\)/, "toast runs on real time");
});

test("source scan: combat-motion is pure (no DOM, canvas, randomness or clocks) and draws no effects", () => {
  const source = read("src/combat-motion.js");
  for (const banned of [/\bdocument\b/, /\bwindow\b/, /Math\.random/, /Date\.now/, /performance\.now/, /requestAnimationFrame/, /createLinearGradient/, /createRadialGradient/, /shadowBlur/, /\.filter\b/]) assert.doesNotMatch(source, banned);
  assert.match(source, /from "\.\/combat-ui-tokens\.js"/);
});

test("combo block: a second hit of the same swing keeps the running enter phase (no skipped fade-in)", () => {
  const fx = createCombatFxState();
  const base = { side: "player", accepted: true, totalChanged: true, totalBefore: { exact: 0, log10: -Infinity }, totalAfter: { exact: 10, log10: 1 } };
  queueTotalPulse(fx, { ...base, switched: true, count: 1 });
  updateCombatFx(fx, 0.05, 0);
  queueTotalPulse(fx, { ...base, switched: false, count: 2 });
  const view = getTotalPulseView(fx.totalPulse);
  assert.equal(view.phase, "enter");
  assert.ok(view.alpha > 0 && view.alpha < 1, `alpha ${view.alpha}`);
  updateCombatFx(fx, 0.2, 0);
  assert.equal(getTotalPulseView(fx.totalPulse).phase, "active");
});
