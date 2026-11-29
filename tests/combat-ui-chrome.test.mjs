// GF-Q: lightweight richness layer. Pure-module checks (fake 2D contexts) + source scans of the per-frame draw paths.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CHROME, CHROME_VARIANT, CHROME_VARIANT_NAMES, CORNER, chromeKey, createChromeCache, drawChrome, drawFlatPlate, drawShine,
  getChromeBitmap, paintChrome, shineAlpha, shineDuration, shineProgress, shineSegment, traceCornerTicks, traceCutRect
} from "../src/combat-ui-chrome.js";
import { ALPHA } from "../src/combat-ui-tokens.js";

const read = rel => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const mainSource = read("src/main.js");

function fakeCtx() {
  const calls = [];
  const ctx = { calls, gradients: 0 };
  for (const name of ["beginPath", "moveTo", "lineTo", "closePath", "fill", "stroke", "fillRect", "drawImage", "save", "restore", "translate", "scale"]) {
    ctx[name] = (...args) => calls.push([name, ...args]);
  }
  ctx.createLinearGradient = () => { ctx.gradients += 1; return { addColorStop() {} }; };
  return ctx;
}
function fakeFactory(log) {
  return (w, h) => {
    const ctx = fakeCtx();
    const canvas = { width: w, height: h, getContext: () => ctx, ctx };
    log.push(canvas);
    return canvas;
  };
}
function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function fnBody(name, source = mainSource) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  let depth = 0;
  let i = source.indexOf("{", start);
  const open = i;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) break;
  }
  return source.slice(open, i + 1);
}

test("cache is bounded: 10^5 random sizes never exceed the cap, LRU keeps the most recent", () => {
  const cache = createChromeCache(24);
  const rnd = lcg(7);
  const made = [];
  const create = fakeFactory(made);
  for (let i = 0; i < 100_000; i++) {
    const w = 1 + Math.floor(rnd() * 3000);
    const h = 1 + Math.floor(rnd() * 3000);
    const variant = CHROME_VARIANT_NAMES[i % CHROME_VARIANT_NAMES.length];
    getChromeBitmap(cache, variant, w, h, i % 2 === 0, 1 + (i % 3) * 0.5, create);
    assert.ok(cache.size <= 24);
  }
  assert.equal(cache.size, 24);
  // hits do not create canvases
  const before = made.length;
  getChromeBitmap(cache, "panel", 100, 50, false, 1, create);
  getChromeBitmap(cache, "panel", 100, 50, false, 1, create);
  assert.equal(made.length, before + 1);
  // LRU: touching an entry keeps it alive while others are evicted
  const small = createChromeCache(3);
  small.set("a", 1); small.set("b", 2); small.set("c", 3);
  small.get("a");
  small.set("d", 4);
  assert.deepEqual(small.keys(), ["c", "a", "d"]);
});

test("cache key is deterministic and normalises sizes / unknown variants", () => {
  assert.equal(chromeKey("panel", 388.4, 148.2, false, 1), chromeKey("panel", 388, 148, false, 1));
  assert.notEqual(chromeKey("panel", 388, 148, false, 1), chromeKey("panel", 388, 148, true, 1));
  assert.notEqual(chromeKey("panel", 388, 148, false, 1), chromeKey("panel", 388, 148, false, 2));
  assert.equal(chromeKey("nope", 10, 10, false), chromeKey("panel", 10, 10, false));
  assert.equal(chromeKey("panel", -5, NaN, false), chromeKey("panel", 1, 1, false));
  assert.match(chromeKey("panel", 99999, 99999, false), new RegExp(`\\|${CHROME.maxSide}\\|${CHROME.maxSide}\\|`));
});

test("HIGH builds exactly one gradient per cache miss; LOW builds none; hits draw one image and no gradient", () => {
  const cache = createChromeCache();
  const made = [];
  const create = fakeFactory(made);
  const ctx = fakeCtx();
  drawChrome(ctx, cache, "panel", 10, 20, 388, 148, false, 1, create);
  assert.equal(made.length, 1);
  assert.equal(made[0].ctx.gradients, 1);
  drawChrome(ctx, cache, "panel", 11, 21, 388, 148, false, 1, create);
  assert.equal(made.length, 1, "second draw is a cache hit");
  assert.equal(ctx.calls.filter(c => c[0] === "drawImage").length, 2);
  assert.equal(ctx.gradients, 0);
  drawChrome(ctx, cache, "panel", 10, 20, 388, 148, true, 1, create);
  assert.equal(made.length, 2);
  assert.equal(made[1].ctx.gradients, 0, "LOW is a flat fill");
  assert.ok(made[1].ctx.calls.some(c => c[0] === "fillRect"), "LOW keeps the inner highlight");
  assert.ok(made[1].ctx.calls.some(c => c[0] === "stroke"), "LOW keeps the keyline");
});

test("no offscreen canvas available: paints directly and does not cache a broken entry forever", () => {
  const cache = createChromeCache();
  const ctx = fakeCtx();
  assert.equal(drawChrome(ctx, cache, "toast", 0, 0, 100, 40, true, 1, () => null), false);
  assert.ok(ctx.calls.some(c => c[0] === "fill"));
});

test("paintChrome is deterministic", () => {
  const a = fakeCtx();
  const b = fakeCtx();
  paintChrome(a, "boss", 420, 68, false);
  paintChrome(b, "boss", 420, 68, false);
  assert.deepEqual(a.calls, b.calls);
});

test("variants share one notch language and keyline tokens; text panels are >= 0.9 alpha", () => {
  for (const name of CHROME_VARIANT_NAMES) {
    const v = CHROME_VARIANT[name];
    assert.ok(v.alpha >= 0.9, `${name} alpha`);
    assert.ok(v.alpha >= ALPHA.panelTextMin);
    assert.ok(v.cut >= 4 && v.cut <= 10, `${name} cut`);
    assert.ok(v.corners === (CORNER.tl | CORNER.br) || v.corners === (CORNER.tl | CORNER.tr), `${name} corners`);
  }
  assert.ok(ALPHA.panelRaised >= 0.9);
  assert.ok(CHROME.plateAlpha >= 0.9);
});

test("traceCutRect notches only the requested corners and clamps the cut", () => {
  const ctx = fakeCtx();
  traceCutRect(ctx, 0, 0, 100, 40, 6, CORNER.tl | CORNER.br);
  assert.equal(ctx.calls.filter(c => c[0] === "lineTo").length, 6);
  const ctx2 = fakeCtx();
  traceCutRect(ctx2, 0, 0, 10, 10, 99, CORNER.tl);
  for (const c of ctx2.calls) if (c[0] === "lineTo" || c[0] === "moveTo") assert.ok(c[1] >= 0 && c[1] <= 10 && c[2] >= 0 && c[2] <= 10);
});

test("shine sweep is one-shot, bounded (<= 360 ms) and absent for LOW / reduced motion", () => {
  assert.ok(CHROME.sweep.ms <= 360 && CHROME.sweep.maxMs <= 360);
  assert.equal(shineDuration({ effects: "high" }), CHROME.sweep.ms);
  assert.equal(shineDuration({ effects: "low" }), 0);
  assert.equal(shineDuration({ effects: "high", reduced: true }), 0);
  const high = { effects: "high", reduced: false };
  assert.equal(shineProgress(-1, high), -1);
  assert.equal(shineProgress(NaN, high), -1);
  assert.equal(shineProgress(Infinity, high), -1);
  assert.equal(shineProgress(0, high), 0);
  assert.ok(shineProgress(CHROME.sweep.ms / 2, high) > 0.49 && shineProgress(CHROME.sweep.ms / 2, high) < 0.51);
  assert.equal(shineProgress(CHROME.sweep.ms, high), -1);
  for (let age = CHROME.sweep.ms; age < 100_000; age += 997) assert.equal(shineProgress(age, high), -1, "never restarts");
  assert.equal(shineProgress(100, { effects: "low" }), -1);
  assert.equal(shineProgress(100, { effects: "high", reduced: true }), -1);
  assert.equal(shineAlpha(0), 0);
  assert.equal(Math.round(shineAlpha(1) * 1e6), 0);
  assert.ok(shineAlpha(0.5) <= CHROME.sweep.peakAlpha + 1e-9 && CHROME.sweep.peakAlpha <= 0.6);
});

test("shine segment stays inside the rect, moves left to right and is 2px wide", () => {
  const out = { x1: 0, y1: 0, x2: 0, y2: 0 };
  let last = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    if (!shineSegment(300, 60, t, out)) continue;
    for (const [x, y] of [[out.x1, out.y1], [out.x2, out.y2]]) {
      assert.ok(x >= -1e-6 && x <= 300 + 1e-6 && y >= -1e-6 && y <= 60 + 1e-6);
    }
    const mid = (out.x1 + out.x2) / 2;
    assert.ok(mid >= last - 1e-6, "monotonic");
    last = mid;
  }
  assert.equal(shineSegment(300, 60, -0.1, out), false);
  assert.equal(shineSegment(0, 60, 0.5, out), false);
  assert.equal(CHROME.sweep.widthPx, 2);
  const ctx = fakeCtx();
  ctx.globalAlpha = 1;
  assert.equal(drawShine(ctx, 0, 0, 300, 60, 0.5, 1), true);
  assert.equal(ctx.lineWidth, 2);
  assert.equal(ctx.globalAlpha, 1, "restores the caller alpha");
  assert.equal(drawShine(ctx, 0, 0, 300, 60, -1, 1), false);
});

test("flat plate and corner ticks use no gradient", () => {
  const ctx = fakeCtx();
  drawFlatPlate(ctx, 10, 10, 60, 16, "#000", "#fff", 1);
  traceCornerTicks(ctx, 0, 0, 100, 50, 12, 1);
  assert.equal(ctx.gradients, 0);
});

// ---- source scans ---------------------------------------------------------------------------
const BANNED = /createLinearGradient|createRadialGradient|createConicGradient|shadowBlur|shadowColor|\.filter\s*=|ctx\.filter|context\.filter/;

test("per-frame combat UI draw paths contain no gradient / shadowBlur / filter", () => {
  for (const name of [
    "drawHud", "drawBossHud", "drawCombo", "drawPopups", "drawExpPopup", "drawPopupAccent", "drawEnemyInfo", "flushEnemyInfo", "drawLevelBanner",
    "drawToast", "drawMinimap", "drawMobileDeviceStatus", "drawCombatRail", "combatPanel", "chromePlate", "comboText", "hudFitText"
  ]) {
    assert.doesNotMatch(fnBody(name), BANNED, name);
  }
});

test("chrome module: gradients exist only inside the cache builder (paintChrome)", () => {
  const source = read("src/combat-ui-chrome.js");
  const code = source.replace(/\/\/.*$/gm, "");
  const builder = fnBody("paintChrome", code);
  const rest = code.replace(builder, "");
  assert.match(builder, /createLinearGradient/);
  assert.doesNotMatch(rest, BANNED);
  assert.doesNotMatch(code, /createRadialGradient|createConicGradient|shadowBlur|\.filter|Math\.random|Date\.now|performance\.now|requestAnimationFrame/);
  assert.doesNotMatch(builder, /Math\.random/);
});

test("main.js wires the family: panel, boss, toast, banner, plates, combo sweep", () => {
  assert.match(fnBody("combatPanel"), /chromePlate\("panel"/);
  assert.match(fnBody("drawBossHud"), /chromePlate\("boss"/);
  assert.match(fnBody("drawBossHud"), /drawShine\(/);
  assert.match(fnBody("drawToast"), /chromePlate\("toast"/);
  assert.match(fnBody("drawLevelBanner"), /traceCutRect\(/);
  assert.match(fnBody("drawLevelBanner"), /shineProgress\(/);
  assert.match(fnBody("drawEnemyInfo"), /drawFlatPlate\(/);
  assert.match(fnBody("drawCombo"), /shineProgress\(/);
  assert.match(fnBody("drawPopupAccent"), /traceCutRect\(/);
  assert.match(fnBody("drawHud"), /traceCornerTicks\(/);
  assert.match(fnBody("flushEnemyInfo"), /pass/);
});

test("sweeps are keyed on one-shot ages only (no clock, no loop)", () => {
  for (const name of ["drawBossHud", "drawLevelBanner", "drawCombo"]) {
    const body = fnBody(name);
    assert.doesNotMatch(body, /state\.elapsed|performance\.now|Date\.now|Math\.sin\(/, name);
  }
});
