import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BOSS_MAX_DT_MS,
  BOSS_NOTCHES,
  BOSS_PHASE,
  BOSS_STAGGER,
  BOSS_TONE,
  bossHudTimings,
  bossHudVisible,
  bossToneFor,
  createBossHud,
  resetBossHud,
  updateBossHud
} from "../src/combat-boss-hud.js";
import { MOTION } from "../src/combat-ui-tokens.js";
import { computeHudLayout, rectContains } from "../src/combat-hud-layout.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const FRAME = 1000 / 60;

function run(model, input, ms, step = FRAME) {
  let left = ms;
  while (left > 1e-9) {
    const dt = Math.min(step, left);
    updateBossHud(model, input, dt);
    left -= dt;
  }
  return model;
}
const live = (extra = {}) => ({ present: true, id: 7, ratio: 1, effects: "high", reduced: false, ...extra });
const phases = (model, input, ms) => {
  const seen = [];
  let left = ms;
  while (left > 0) {
    updateBossHud(model, input, FRAME);
    if (seen[seen.length - 1] !== model.phase) seen.push(model.phase);
    left -= FRAME;
  }
  return seen;
};

test("hidden until a boss exists, then entering -> steady", () => {
  const m = createBossHud();
  run(m, { present: false }, 500);
  assert.equal(m.phase, BOSS_PHASE.hidden);
  assert.equal(m.view.visible, false);
  assert.equal(m.view.alpha, 0);
  assert.equal(bossHudVisible(m), false);
  assert.deepEqual(phases(m, live(), 800), [BOSS_PHASE.entering, BOSS_PHASE.steady]);
  assert.equal(m.view.alpha, 1);
  assert.equal(m.view.railT, 1);
});

test("entrance stages are ordered keyline -> name -> rail and finish inside the token bound", () => {
  const m = createBossHud();
  updateBossHud(m, live(), 0);
  assert.equal(m.phase, BOSS_PHASE.entering);
  assert.equal(m.view.nameT, 0);
  assert.equal(m.view.railT, 0);
  run(m, live(), 150);
  assert.ok(m.view.keylineT > 0.9);
  assert.ok(m.view.nameT < 1 && m.view.nameT > 0);
  assert.equal(m.view.railT, 0);
  run(m, live(), 150);
  assert.ok(m.view.nameT > 0.95);
  assert.ok(m.view.railT > 0 && m.view.railT < 1);
  const hi = bossHudTimings({ effects: "high" });
  assert.equal(hi.enterTotal, Math.round(MOTION.semantic.enter.ms * (1 + 2 * BOSS_STAGGER)));
  assert.ok(hi.enterTotal <= 700);
  assert.ok(hi.enterStage <= MOTION.semantic.enter.maxMs);
  assert.ok(hi.exit <= MOTION.semantic.exit.maxMs);
  assert.ok(hi.pulse <= MOTION.semantic.danger.maxMs);
  const lo = bossHudTimings({ effects: "low" });
  assert.ok(lo.enterTotal < hi.enterTotal && lo.defeat < hi.defeat && lo.exit < hi.exit && lo.pulse < hi.pulse);
  assert.deepEqual(bossHudTimings({ reduced: true }), { enterStage: 0, enterTotal: 0, defeat: 0, exit: 0, pulse: 0 });
});

test("LOW finishes the entrance sooner; reduced motion is instant", () => {
  const timeToSteady = input => {
    const m = createBossHud();
    let t = 0;
    while (t < 2000) {
      updateBossHud(m, input, 1);
      t += 1;
      if (m.phase === BOSS_PHASE.steady) return t;
    }
    return Infinity;
  };
  const high = timeToSteady(live());
  const low = timeToSteady(live({ effects: "low" }));
  assert.ok(low < high && high <= 700, `${low} ${high}`);
  assert.ok(timeToSteady(live({ reduced: true })) <= 1);
  const m = createBossHud();
  updateBossHud(m, live({ reduced: true }), 16);
  assert.equal(m.view.railT, 1);
  assert.equal(m.view.nameT, 1);
  assert.equal(m.view.keylineT, 1);
});

test("thresholds cross once each; 50% and 25% pulse exactly once, 75% is a quiet notch", () => {
  const m = createBossHud();
  run(m, live(), 600);
  assert.deepEqual(m.view.crossed, [false, false, false]);
  let pulses = 0;
  let prev = false;
  const ratios = [1, 0.8, 0.76, 0.74, 0.7, 0.6, 0.51, 0.49, 0.6, 0.45, 0.3, 0.26, 0.24, 0.5, 0.2, 0.1];
  const pulseStarts = [];
  for (const ratio of ratios) {
    for (let i = 0; i < 40; i++) {
      updateBossHud(m, live({ ratio }), FRAME);
      const active = m.phase === BOSS_PHASE.danger;
      if (active && !prev) { pulses += 1; pulseStarts.push(ratio); }
      prev = active;
    }
  }
  assert.equal(pulses, 2);
  assert.deepEqual(pulseStarts, [0.49, 0.24]);
  assert.deepEqual(m.view.crossed, [true, true, true]);
  assert.equal(m.view.crossedCount, 3);
});

test("a pulse is one bounded cycle and returns to steady", () => {
  const m = createBossHud();
  run(m, live(), 600);
  updateBossHud(m, live({ ratio: 0.5 }), FRAME);
  assert.equal(m.phase, BOSS_PHASE.danger);
  let peak = 0;
  for (let i = 0; i < 60; i++) { updateBossHud(m, live({ ratio: 0.5 }), FRAME); peak = Math.max(peak, m.view.pulse); }
  assert.ok(peak > 0.9 && peak <= 1);
  assert.equal(m.phase, BOSS_PHASE.steady);
  assert.equal(m.view.pulse, 0);
  run(m, live({ ratio: 0.5 }), 5000);
  assert.equal(m.view.pulse, 0);
  assert.equal(m.phase, BOSS_PHASE.steady);
});

test("hp jump 100% -> 20% pulses once for the deepest threshold and latches all three", () => {
  const m = createBossHud();
  run(m, live(), 600);
  updateBossHud(m, live({ ratio: 0.2 }), FRAME);
  assert.equal(m.phase, BOSS_PHASE.danger);
  assert.deepEqual(m.view.crossed, [true, true, true]);
  assert.equal(m.pulseIndex, 2);
  assert.equal(m.view.tone, BOSS_TONE.low);
  assert.equal(m.view.lowHp, true);
});

test("joining below a threshold is latched silently; crossing during entrance does not pulse", () => {
  const m = createBossHud();
  updateBossHud(m, live({ ratio: 0.4 }), FRAME);
  assert.deepEqual(m.view.crossed, [true, true, false]);
  assert.equal(m.pulseMs, -1);
  const n = createBossHud();
  updateBossHud(n, live(), FRAME);
  updateBossHud(n, live({ ratio: 0.2 }), FRAME);
  assert.equal(n.phase, BOSS_PHASE.entering);
  assert.equal(n.pulseMs, -1);
  run(n, live({ ratio: 0.2 }), 800);
  assert.equal(n.phase, BOSS_PHASE.steady);
  assert.equal(n.view.lowHp, true);
});

test("low hp keeps a persistent state (tone + flag) after the pulse; reduced motion has no pulse but keeps the state", () => {
  const m = createBossHud();
  run(m, live({ reduced: true }), 100);
  updateBossHud(m, live({ ratio: 0.2, reduced: true }), FRAME);
  assert.notEqual(m.phase, BOSS_PHASE.danger);
  assert.equal(m.view.pulse, 0);
  assert.equal(m.view.tone, BOSS_TONE.low);
  assert.equal(m.view.lowHp, true);
  assert.equal(bossToneFor(0.5), BOSS_TONE.warn);
  assert.equal(bossToneFor(0.51), BOSS_TONE.normal);
  assert.equal(bossToneFor(0.25), BOSS_TONE.low);
});

test("LOW pulse is shorter than HIGH", () => {
  const length = effects => {
    const m = createBossHud();
    run(m, live({ effects }), 600);
    updateBossHud(m, live({ effects, ratio: 0.5 }), 0);
    let t = 0;
    while (m.phase === BOSS_PHASE.danger && t < 2000) { updateBossHud(m, live({ effects, ratio: 0.5 }), 1); t += 1; }
    return t;
  };
  assert.ok(length("low") < length("high"));
});

test("defeat: defeated -> exiting -> hidden, then stays hidden for the dead instance", () => {
  const m = createBossHud();
  run(m, live({ ratio: 0.3 }), 700);
  const seen = phases(m, { present: false, defeated: true, id: 7 }, 900);
  assert.deepEqual(seen, [BOSS_PHASE.defeated, BOSS_PHASE.exiting, BOSS_PHASE.hidden]);
  assert.equal(m.view.visible, false);
  run(m, { present: false, defeated: true, id: 7 }, 2000);
  assert.equal(m.phase, BOSS_PHASE.hidden);
  const total = bossHudTimings({}).defeat + bossHudTimings({}).exit;
  assert.ok(total <= 400, `defeat total ${total}`);
});

test("defeat drains the rail, dims it, fades the name, then fades the plate", () => {
  const m = createBossHud();
  run(m, live({ ratio: 0.3 }), 700);
  updateBossHud(m, { present: false, defeated: true, id: 7 }, FRAME);
  assert.equal(m.view.fill, 0);
  assert.ok(m.view.trail > 0);
  run(m, { present: false, defeated: true, id: 7 }, 120);
  assert.ok(m.view.dim > 0 && m.view.nameT < 1);
  assert.equal(m.view.lowHp, false);
  run(m, { present: false, defeated: true, id: 7 }, 90);
  assert.equal(m.phase, BOSS_PHASE.exiting);
  assert.ok(m.view.alpha < 1 && m.view.alpha > 0);
});

test("reduced motion: defeat and vanish hide instantly", () => {
  const m = createBossHud();
  run(m, live({ reduced: true }), 50);
  updateBossHud(m, { present: false, defeated: true, id: 7, reduced: true }, FRAME);
  assert.equal(m.phase, BOSS_PHASE.hidden);
  const n = createBossHud();
  run(n, live({ reduced: true }), 50);
  updateBossHud(n, { present: false, id: 7, reduced: true }, FRAME);
  assert.equal(n.phase, BOSS_PHASE.hidden);
});

test("boss that vanishes (floor change) exits quickly without a defeat phase", () => {
  const m = createBossHud();
  run(m, live(), 700);
  const seen = phases(m, { present: false }, 400);
  assert.deepEqual(seen, [BOSS_PHASE.exiting, BOSS_PHASE.hidden]);
});

test("restart: respawn, new instance mid-encounter, leave and re-enter", () => {
  const m = createBossHud();
  run(m, live({ ratio: 0.2 }), 700);
  assert.equal(m.view.crossedCount, 3);
  // new instance while the old one is still shown
  updateBossHud(m, live({ id: 8 }), FRAME);
  assert.equal(m.phase, BOSS_PHASE.entering);
  assert.equal(m.view.crossedCount, 0);
  assert.equal(m.view.fill, 1);
  // kill, wait, new boss with the same id after hidden (floor reload) restarts
  run(m, { present: false, defeated: true, id: 8 }, 900);
  assert.equal(m.phase, BOSS_PHASE.hidden);
  updateBossHud(m, live({ id: 8 }), FRAME);
  assert.equal(m.phase, BOSS_PHASE.entering);
  // respawn during the exit animation
  run(m, { present: false, defeated: true, id: 8 }, 250);
  assert.equal(m.phase, BOSS_PHASE.exiting);
  updateBossHud(m, live({ id: 9 }), FRAME);
  assert.equal(m.phase, BOSS_PHASE.entering);
  assert.equal(m.view.crossedCount, 0);
  // reset
  resetBossHud(m);
  assert.equal(m.phase, BOSS_PHASE.hidden);
  assert.equal(m.view.visible, false);
  assert.deepEqual(m.view.crossed, [false, false, false]);
});

test("hostile input: NaN, negative / infinite dt, hp > max, hp increase, undefined boss", () => {
  const m = createBossHud();
  run(m, live(), 700);
  updateBossHud(m, live({ ratio: NaN }), NaN);
  assert.equal(m.view.fill, 1);
  updateBossHud(m, live({ ratio: 5 }), -100);
  assert.equal(m.view.fill, 1);
  updateBossHud(m, live({ ratio: -3 }), Infinity);
  assert.equal(m.view.fill, 0);
  assert.ok(m.elapsedMs <= 700 + BOSS_MAX_DT_MS + 5000);
  updateBossHud(m, { present: true, id: undefined, ratio: undefined }, 16);
  updateBossHud(m, undefined, 16);
  updateBossHud(m, {}, 16);
  for (const key of ["t", "alpha", "keylineT", "nameT", "railT", "fill", "trail", "dim", "pulse"]) {
    assert.ok(Number.isFinite(m.view[key]) && m.view[key] >= 0 && m.view[key] <= 1, key);
  }
  // hp increase: fill follows, crossed flags stay latched (no repeat pulse)
  const h = createBossHud();
  run(h, live(), 700);
  run(h, live({ ratio: 0.4 }), 700);
  const crossed = h.view.crossedCount;
  run(h, live({ ratio: 0.9 }), 100);
  assert.equal(h.view.fill, 0.9);
  assert.equal(h.view.tone, BOSS_TONE.normal);
  run(h, live({ ratio: 0.4 }), 700);
  assert.equal(h.view.crossedCount, crossed);
  assert.notEqual(h.phase, BOSS_PHASE.danger);
});

test("a huge dt cannot skip more than one clamped step", () => {
  const m = createBossHud();
  updateBossHud(m, live(), 1e9);
  assert.ok(m.elapsedMs <= BOSS_MAX_DT_MS);
});

test("trail follows hp loss then drains", () => {
  const m = createBossHud();
  run(m, live(), 700);
  updateBossHud(m, live({ ratio: 0.6 }), FRAME);
  assert.equal(m.view.fill, 0.6);
  assert.ok(m.view.trail > 0.95);
  run(m, live({ ratio: 0.6 }), 800);
  assert.equal(m.view.trail, 0.6);
});

test("deterministic: same inputs give the same model; 1e5 random steps stay finite and in range", () => {
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const script = [];
  for (let i = 0; i < 100000; i++) {
    const r = rnd();
    script.push({
      input: {
        present: rnd() < 0.8,
        defeated: rnd() < 0.3,
        id: Math.floor(rnd() * 3),
        ratio: r < 0.05 ? NaN : r < 0.1 ? 10 : r < 0.15 ? -1 : rnd(),
        effects: rnd() < 0.3 ? "low" : "high",
        reduced: rnd() < 0.1
      },
      dt: rnd() < 0.05 ? -5 : rnd() < 0.05 ? 1e6 : rnd() * 40
    });
  }
  const play = () => {
    const m = createBossHud();
    const trace = [];
    for (let i = 0; i < script.length; i++) {
      updateBossHud(m, script[i].input, script[i].dt);
      const v = m.view;
      for (const key of ["t", "alpha", "keylineT", "nameT", "railT", "fill", "trail", "dim", "pulse"]) {
        if (!(Number.isFinite(v[key]) && v[key] >= 0 && v[key] <= 1)) assert.fail(`${key}=${v[key]} at ${i}`);
      }
      assert.ok(Number.isFinite(v.nameOffsetY) && v.nameOffsetY >= 0 && v.nameOffsetY <= 4);
      assert.ok(v.trail >= v.fill);
      assert.ok(m.pulseMs === -1 || (m.pulseMs >= 0 && m.pulseMs < 400));
      if (i % 997 === 0) trace.push(`${v.phase}:${v.alpha.toFixed(4)}:${v.fill.toFixed(4)}:${v.crossedCount}`);
    }
    return trace.join("|");
  };
  assert.equal(play(), play());
});

test("boss HUD stays inside the layout boss zone (430..850 x 18..86) at every phone/desktop size", () => {
  for (const [w, h] of [[1280, 720], [844, 390], [640, 360], [1920, 1080]]) {
    const layout = computeHudLayout({ width: w, height: h, bossActive: true });
    const L = layout.boss;
    const k = layout.scale;
    assert.ok(rectContains(L.panel, L.bar));
    const rail = { x: L.bar.x, y: L.bar.y, w: L.bar.w, h: 10 * k };
    assert.ok(rectContains(L.panel, rail));
    const hpRowBottom = rail.y + rail.h + 11 * k + 8 * k;
    assert.ok(hpRowBottom <= L.panel.y + L.panel.h + 0.5, `hp row bottom ${hpRowBottom}`);
    assert.ok(L.titleY - 11 * k >= L.panel.y);
  }
  assert.deepEqual(BOSS_NOTCHES.slice(), [0.75, 0.5, 0.25]);
});

test("source scans: no gradients, blur, filters or shadows in the module or drawBossHud", () => {
  const moduleSource = read("src/combat-boss-hud.js");
  const main = read("src/main.js");
  const start = main.indexOf("function updateBossHudState(");
  const end = main.indexOf("function drawMinimap(");
  assert.ok(start > 0 && end > start);
  const draw = main.slice(start, end);
  for (const source of [moduleSource, draw]) {
    assert.doesNotMatch(source, /ctx\.filter|context\.filter|shadowBlur|createLinearGradient|createRadialGradient|backdrop-filter|Date\.now|performance\.now|Math\.random/);
  }
  assert.match(moduleSource, /^import .*combat-ui-tokens\.js/m);
  assert.match(draw, /hudLayout\.boss/);
  assert.match(draw, /hudFitText\(/);
  assert.match(draw, /drawCombatRail\(/);
  assert.doesNotMatch(draw, /panel\(L\.panel|drawBar\(|drawFittedText\(/);
  assert.match(main, /updateBossHudState\(realDt\)/);
  assert.match(main, /resetBossHud\(state\.bossHud/);
});
