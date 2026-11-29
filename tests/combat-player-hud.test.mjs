import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  HP_NOTCHES,
  HP_STATE,
  capBaseSizeToRow,
  compactNumber,
  createHpAlert,
  dangerPulse,
  dangerPulseSpan,
  fitCandidates,
  hpStateFor,
  hpStyleFor,
  layoutHpNumbers,
  updateHpAlert
} from "../src/combat-player-hud.js";
import * as icons from "../src/combat-ui-icons.js";
import { COLOR, HP_THRESHOLDS, MOTION } from "../src/combat-ui-tokens.js";
import { auditOverlaps, computeHudLayout, rectContains } from "../src/combat-hud-layout.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const mainSource = read("src/main.js");

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  let depth = 0;
  let i = source.indexOf("{", start);
  const begin = i;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) break;
  }
  return source.slice(begin, i + 1);
}

// ---------------------------------------------------------------------------------------------
// HP state
// ---------------------------------------------------------------------------------------------
test("hp state thresholds are inclusive and come from the tokens", () => {
  assert.equal(hpStateFor(1), HP_STATE.normal);
  assert.equal(hpStateFor(0.36), HP_STATE.normal);
  assert.equal(hpStateFor(HP_THRESHOLDS.low), HP_STATE.low);
  assert.equal(hpStateFor(0.35), HP_STATE.low);
  assert.equal(hpStateFor(0.26), HP_STATE.low);
  assert.equal(hpStateFor(0.25), HP_STATE.danger);
  assert.equal(hpStateFor(0.01), HP_STATE.danger);
  assert.equal(hpStateFor(0), HP_STATE.danger);
  assert.equal(hpStateFor(-3), HP_STATE.danger);
  assert.equal(hpStateFor(NaN), HP_STATE.danger);
  assert.equal(hpStateFor(7), HP_STATE.normal);
  assert.deepEqual([...HP_NOTCHES], [HP_THRESHOLDS.danger, HP_THRESHOLDS.low]);
});

test("hp styles use the token ramps and low/danger carry a non-colour marker", () => {
  assert.equal(hpStyleFor("normal").fill, COLOR.hp);
  assert.equal(hpStyleFor("low").fill, COLOR.hpLow);
  assert.equal(hpStyleFor("danger").fill, COLOR.hpDanger);
  assert.equal(hpStyleFor("low").deep, COLOR.hpLowRamp[0]);
  assert.equal(hpStyleFor("danger").high, COLOR.hpDangerRamp[2]);
  assert.equal(hpStyleFor("normal").marker, null);
  assert.equal(hpStyleFor("low").marker, "low");
  assert.equal(hpStyleFor("danger").marker, "danger");
  assert.equal(hpStyleFor("nonsense"), hpStyleFor("normal"));
});

// ---------------------------------------------------------------------------------------------
// Danger pulse: bounded, LOW shorter, reduced = none
// ---------------------------------------------------------------------------------------------
test("danger pulse is bounded: HIGH 3 cycles, LOW 1, reduced 0, then exactly steady", () => {
  const peaks = (opts, until) => {
    let count = 0;
    let prev = 0;
    let rising = false;
    for (let t = 0; t <= until; t += 5) {
      const v = dangerPulse(t, opts);
      assert.ok(v >= 0 && v <= 1, `pulse in range at ${t}`);
      if (v > prev) rising = true;
      else if (v < prev && rising) { count++; rising = false; }
      prev = v;
    }
    return count;
  };
  assert.equal(peaks({ effects: "high" }, 6000), MOTION.semantic.danger.maxCycles);
  assert.equal(peaks({ effects: "low" }, 6000), MOTION.semantic.danger.lowMaxCycles);
  assert.equal(peaks({ reduced: true }, 6000), 0);
  assert.equal(peaks({ effects: "low", reduced: true }, 6000), 0);
  for (const effects of ["high", "low"]) {
    const span = dangerPulseSpan({ effects });
    assert.ok(span > 0);
    for (let t = span; t < span + 4000; t += 37) assert.equal(dangerPulse(t, { effects }), 0, `${effects} steady after ${span}ms`);
  }
  assert.equal(dangerPulseSpan({ reduced: true }), 0);
  assert.equal(dangerPulse(-5), 0);
  assert.equal(dangerPulse(NaN), 0);
  assert.ok(dangerPulse(MOTION.semantic.danger.ms / 2) > 0.99, "peak mid pulse");
});

test("alert tracker restarts the pulse clock on entering danger and clears on leaving", () => {
  const alert = createHpAlert();
  updateHpAlert(alert, 1, 16);
  assert.equal(alert.state, "normal");
  updateHpAlert(alert, 0.3, 16);
  assert.equal(alert.state, "low");
  assert.equal(alert.elapsedMs, 0, "low never pulses");
  updateHpAlert(alert, 0.2, 100);
  assert.equal(alert.state, "danger");
  assert.equal(alert.elapsedMs, 0, "clock starts on the entering frame");
  updateHpAlert(alert, 0.2, 100);
  updateHpAlert(alert, 0.1, 50);
  assert.equal(alert.elapsedMs, 150);
  updateHpAlert(alert, 0.5, 16);
  assert.equal(alert.elapsedMs, 0);
  updateHpAlert(alert, 0.2, 16);
  updateHpAlert(alert, 0.2, -50);
  assert.equal(alert.elapsedMs, 0, "negative / invalid dt cannot rewind");
});

// ---------------------------------------------------------------------------------------------
// Number formatting stays inside widths
// ---------------------------------------------------------------------------------------------
const fakeMeasure = (text, size) => String(text).length * size * 0.58;

test("compactNumber keeps small values grouped and abbreviates huge ones", () => {
  assert.equal(compactNumber(10), "10");
  assert.equal(compactNumber(999999), "999,999");
  assert.equal(compactNumber(9.88e10), "9.88e10");
  assert.equal(compactNumber(12345678), "1.23e7");
  assert.equal(compactNumber(-5), "0");
  assert.equal(compactNumber(NaN), "0");
  assert.ok(compactNumber(1e300).length <= 9);
});

test("fitCandidates prefers a readable compact form over a tiny full form and never exceeds the width", () => {
  const full = "ATK 98,800,000,000  DEF 45,000,000,000";
  const compact = "ATK 9.88e10  DEF 4.50e10";
  for (const width of [220, 160, 120, 90]) {
    const fit = fitCandidates([full, compact], fakeMeasure, width, 12, 9);
    if (fit.fits) assert.ok(fit.width <= width + 1e-9, `${fit.text} fits ${width}`);
  }
  const wide = fitCandidates([full, compact], fakeMeasure, 400, 12, 9);
  assert.equal(wide.text, full);
  assert.equal(wide.size, 12);
  const narrow = fitCandidates([full, compact], fakeMeasure, 130, 12, 9);
  assert.equal(narrow.text, compact, "compact at a comfortable size wins over the shrunk full form");
  assert.ok(narrow.size >= 9);
  const impossible = fitCandidates([full, compact], fakeMeasure, 20, 12, 9);
  assert.equal(impossible.fits, false);
  assert.equal(impossible.size, 9, "the floor is respected, never smaller");
});

test("layoutHpNumbers fits current / max inside the rail width at every magnitude", () => {
  const cases = [[100, 100], [12345, 99999], [987654321, 987654321], [987654321012, 987654321012], [1e15, 1e15]];
  for (const [cur, max] of cases) {
    for (const width of [250, 200, 160]) {
      const r = layoutHpNumbers({ cur, max, maxWidth: width, curBase: 22, curMin: 12, maxBase: 14, maxMin: 10, measureCur: fakeMeasure, measureMax: fakeMeasure });
      assert.ok(r.curSize >= 12 && r.maxSize >= 10, "never below the floors");
      assert.ok(r.curSize >= r.maxSize - 4, "current stays the strong number");
      if (r.fits) assert.ok(r.curW + r.maxW <= width + 1e-9);
      assert.ok(r.fits, `${cur}/${max} @${width} -> ${JSON.stringify(r)}`);
    }
  }
  const small = layoutHpNumbers({ cur: 100, max: 100, maxWidth: 250, curBase: 22, curMin: 12, maxBase: 14, maxMin: 10, measureCur: fakeMeasure, measureMax: fakeMeasure });
  assert.equal(small.curSize, 22);
  assert.equal(small.compact, false);
  assert.equal(small.maxText, " / 100");
  const huge = layoutHpNumbers({ cur: 987654321012, max: 987654321012, maxWidth: 150, curBase: 22, curMin: 12, maxBase: 14, maxMin: 10, measureCur: fakeMeasure, measureMax: fakeMeasure });
  assert.equal(huge.compact, true);
});

test("capBaseSizeToRow caps the resolved size to the row at large phone text scales", () => {
  assert.equal(capBaseSizeToRow(22, 1, 22), 22);
  assert.equal(capBaseSizeToRow(22, 1.68, 22), 13);
  assert.equal(capBaseSizeToRow(12, 1.68, 18), 10);
  assert.equal(capBaseSizeToRow(12, 1.68, 4), 9, "floor");
  assert.equal(capBaseSizeToRow(12, 0, 100), 12, "invalid scale treated as 1");
  for (const f of [1, 1.12, 1.25, 1.16, 1.42, 1.68]) {
    const base = capBaseSizeToRow(22, f, 22, 9);
    assert.ok(base * f <= 22 + 1e-9 || base === 9);
  }
});

// ---------------------------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------------------------
function mockContext() {
  const calls = [];
  const points = [];
  let lineWidth = 1;
  const ctx = {
    calls,
    points,
    get lineWidth() { return lineWidth; },
    set lineWidth(v) { lineWidth = v; },
    save() { calls.push("save"); },
    restore() { calls.push("restore"); },
    beginPath() { calls.push("beginPath"); },
    closePath() { calls.push("closePath"); },
    moveTo(x, y) { calls.push("moveTo"); points.push([x, y, lineWidth]); },
    lineTo(x, y) { calls.push("lineTo"); points.push([x, y, lineWidth]); },
    rect(x, y, w, h) { calls.push("rect"); points.push([x, y, lineWidth], [x + w, y + h, lineWidth]); },
    fill() { calls.push("fill"); },
    stroke() { calls.push("stroke"); }
  };
  return ctx;
}

test("every combat icon draws with a mock ctx, stays inside its bounding box and balances save/restore", () => {
  assert.deepEqual([...icons.ICON_NAMES].sort(), ["alert", "bolt", "gun", "pause", "sword"]);
  for (const name of icons.ICON_NAMES) {
    for (const size of [10, 14, 18, 32, 64]) {
      const ctx = mockContext();
      const x = 100.5;
      const y = 40.25;
      assert.equal(icons.drawCombatIcon(ctx, name, x, y, size, "#fff"), true);
      assert.ok(ctx.points.length >= 4, `${name} draws geometry`);
      for (const [px, py, lw] of ctx.points) {
        const m = 0; // icons are fill-only (asserted below), so there is no stroke margin
        assert.ok(px - m >= x - 1e-9 && px + m <= x + size + 1e-9, `${name}@${size} x ${px}`);
        assert.ok(py - m >= y - 1e-9 && py + m <= y + size + 1e-9, `${name}@${size} y ${py}`);
      }
      assert.equal(ctx.calls.filter(c => c === "save").length, ctx.calls.filter(c => c === "restore").length);
      assert.ok(ctx.calls.includes("fill"));
      assert.ok(!ctx.calls.includes("stroke"), `${name} is fill-only`);
    }
  }
  assert.equal(icons.drawCombatIcon(mockContext(), "nope", 0, 0, 10, "#fff"), false);
});

test("icons set only flat colours: no gradients, filters or blur anywhere", () => {
  const ctx = mockContext();
  for (const name of icons.ICON_NAMES) icons.drawCombatIcon(ctx, name, 0, 0, 20, "#abc");
  assert.equal(ctx.createLinearGradient, undefined);
  assert.equal(ctx.shadowBlur, undefined);
  assert.equal(ctx.filter, undefined);
});

// ---------------------------------------------------------------------------------------------
// Source scans
// ---------------------------------------------------------------------------------------------
test("new modules contain no gradient / filter / blur / glyph icon code", () => {
  for (const file of ["src/combat-ui-icons.js", "src/combat-player-hud.js"]) {
    const code = read(file).split("\n").filter(line => !line.trim().startsWith("//")).join("\n");
    for (const banned of ["shadowBlur", "ctx.filter", ".filter =", "createLinearGradient", "createRadialGradient", "backdrop-filter", "fillText"]) {
      assert.ok(!code.includes(banned), `${file} must not use ${banned}`);
    }
    assert.ok(!/[⚔◇⚡Ⅱ▶◆]/u.test(code), `${file} has no Unicode combat glyphs`);
  }
});

test("player HUD, device status and touch controls no longer use Unicode combat glyphs", () => {
  for (const name of ["drawHud", "drawCombatRail", "combatPanel", "hudFitText", "drawMobileDeviceStatus", "drawTouchControls", "drawRoundControl"]) {
    const exists = mainSource.includes(`function ${name}(`);
    if (!exists) continue;
    const body = functionBody(mainSource, name);
    assert.ok(!/[⚔◇⚡Ⅱ]/u.test(body), `${name} has no Unicode combat glyph`);
  }
  assert.ok(mainSource.includes("function drawHud("));
  assert.ok(mainSource.includes("function drawMobileDeviceStatus("));
  assert.ok(!functionBody(mainSource, "drawMobileDeviceStatus").includes("⚡"));
});

test("combat HUD drawing code has no per-frame gradients, filters or blur", () => {
  for (const name of ["drawHud", "drawCombatRail", "combatPanel", "hudFitText", "hudMeasure"]) {
    const body = functionBody(mainSource, name);
    for (const banned of ["createLinearGradient", "createRadialGradient", "shadowBlur", "context.filter", "ctx.filter"]) {
      assert.ok(!body.includes(banned), `${name} must not use ${banned}`);
    }
  }
  // the combat portrait path is flat as well (the shared gradient path is only for flat === false)
  const portrait = functionBody(mainSource, "drawHeroPortrait");
  assert.ok(portrait.includes("flat"), "portrait has a flat mode");
  assert.ok(/drawHeroPortrait\(L\.portrait\.x, L\.portrait\.y, L\.portrait\.size, true\)/.test(functionBody(mainSource, "drawHud")));
});

test("drawHud keeps the shared drawBar untouched and routes through the combat helpers", () => {
  const hud = functionBody(mainSource, "drawHud");
  assert.ok(!/drawBar\(/.test(hud), "player HUD uses the combat rail, not the shared menu bar");
  for (const needle of ["drawCombatRail", "hpStateFor", "dangerPulse", "layoutHpNumbers", "drawSwordIcon", "drawAlertIcon", "HP_NOTCHES", "formatInteger"]) {
    assert.ok(hud.includes(needle), `drawHud uses ${needle}`);
  }
  assert.ok(mainSource.includes("function drawBar(x, y, width, height, ratioOrView, colors)"), "drawBar API unchanged");
  assert.ok(/state\.settings\.effects === "low"/.test(hud), "effects LOW honoured");
});

// ---------------------------------------------------------------------------------------------
// Layout: rows are inside the zone and never overlap each other or the portrait
// ---------------------------------------------------------------------------------------------
test("player rows nest inside the player zone with no overlaps, in every layout mode", () => {
  const modes = [{}, { bossActive: true, comboActive: true, toastActive: true }, { coarse: true, phone: true, touchScale: 1.3, bossActive: true, comboActive: true }];
  for (const mode of modes) {
    const layout = computeHudLayout(mode);
    const P = layout.player;
    assert.ok(auditOverlaps(layout).ok);
    const rows = ["lv", "hpText", "hpRail", "expRail", "info"];
    for (const id of rows) assert.ok(rectContains(layout.zones.playerStatus, P[id]), `${id} inside zone`);
    assert.ok(rectContains(layout.zones.playerStatus, P.caption));
    for (let i = 0; i < rows.length; i++) {
      const a = P[rows[i]];
      assert.ok(a.x >= P.portrait.x + P.portrait.size, `${rows[i]} right of portrait`);
      assert.ok(a.y + a.h <= P.caption.y + 0.001, `${rows[i]} above the caption row`);
      for (let j = i + 1; j < rows.length; j++) {
        const b = P[rows[j]];
        assert.ok(a.y + a.h <= b.y + 0.001, `${rows[i]} sits above ${rows[j]} (rail notches use the gap)`);
      }
    }
    assert.ok(P.hpRail.h > P.expRail.h * 3, "HP rail is the thick one, EXP the hairline");
    assert.ok(P.portrait.y + P.portrait.size <= P.caption.y);
    assert.ok(P.hpRail.y + P.hpRail.h + 4 <= P.expRail.y, "room for the threshold notches under the HP rail");
  }
});
