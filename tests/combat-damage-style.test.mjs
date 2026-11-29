import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DAMAGE_STYLES,
  DAMAGE_STYLE_KEYS,
  LOW_LIFE_SCALE,
  popFraction,
  classifyDamagePopup,
  damageFont,
  damageLife,
  damageMotion,
  damagePlateColor,
  damageStyle
} from "../src/combat-damage-style.js";
import { COLOR, OVERSHOOT_CAP, TEXT_OUTLINE } from "../src/combat-ui-tokens.js";
import { classifyHitTier, FEEDBACK_TIERS } from "../src/combat-feedback.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const mainSource = read("src/main.js");
function fnBody(name) {
  const start = mainSource.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} missing`);
  const next = mainSource.indexOf("\nfunction ", start + 10);
  return mainSource.slice(start, next < 0 ? undefined : next);
}

const rgb = hex => { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => { const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// Mirrors main.js resolvedTextSize() so the ordering is proven AFTER the phone text scale too.
function resolved(size, { phone, index }) {
  if (!phone) return size * [1, 1.12, 1.25][index];
  return size * (size >= 24 ? [1.03, 1.15, 1.28] : [1.16, 1.42, 1.68])[index];
}

test("classification truth table", () => {
  const T = (popup, want) => assert.equal(classifyDamagePopup(popup), want, JSON.stringify(popup));
  T({ side: "player", tier: "normal" }, "normal");
  T({ side: "player" }, "normal");
  T({ side: "player", tier: "strong" }, "strong");
  T({ side: "player", tier: "multikill" }, "strong");
  T({ side: "player", zero: true }, "zero");
  T({ side: "player", zero: true, boss: true, tier: "strong" }, "zero");
  T({ side: "player", boss: true, tier: "boss" }, "boss");
  T({ side: "player", boss: true, tier: "bossBreak" }, "boss");
  T({ side: "player", boss: true, tier: "strong" }, "boss");
  T({ side: "player", isDefeat: true }, "defeat");
  T({ side: "player", isDefeat: true, tier: "strong" }, "defeat");
  T({ side: "player", isDefeat: true, boss: true }, "bossDefeat");
  T({ side: "enemy" }, "taken");
  T({ side: "enemy", zero: true }, "zero");
  T({ side: "enemy", lethal: true }, "takenLethal");
  T({ side: "player", lethal: true }, "takenLethal");
  T({ exp: true }, "exp");
  T({ exp: true, side: "player", zero: true }, "exp");
  T(undefined, "normal");
  T({}, "normal");
  T({ side: "player", tier: "does-not-exist" }, "normal");
  assert.deepEqual([...DAMAGE_STYLE_KEYS].sort(), Object.keys(DAMAGE_STYLES).sort());
});

test("every GF-E hit tier a player hit can produce maps to a valid style (classifyHitTier x boss x defeat)", () => {
  for (const boss of [false, true]) for (const defeat of [false, true]) for (const hitstopTier of ["none", "fodder", "strong", "bossImpact", "bossDefeat"]) for (const strongEnemy of [false, true]) {
    const tier = classifyHitTier({ boss, defeat, hitstopTier, strongEnemy });
    assert.ok(FEEDBACK_TIERS[tier]);
    const key = classifyDamagePopup({ side: "player", boss, isDefeat: defeat, tier });
    assert.ok(DAMAGE_STYLES[key], key);
    if (defeat) assert.equal(key, boss ? "bossDefeat" : "defeat");
    else if (boss) assert.equal(key, "boss");
    else assert.equal(key, strongEnemy || hitstopTier === "strong" ? "strong" : "normal");
  }
});

test("strict size ordering zero < normal < boss < strong < lethal, at every phone/desktop text scale", () => {
  const S = k => DAMAGE_STYLES[k].size;
  assert.ok(S("zero") < S("normal") && S("normal") < S("boss") && S("boss") < S("strong") && S("strong") < S("defeat"));
  assert.ok(S("bossDefeat") <= S("defeat"), "boss kill is never bigger than a lethal hit");
  assert.ok(S("takenLethal") <= S("defeat"));
  assert.ok(S("taken") > S("normal") && S("taken") < S("strong"));
  assert.ok(S("exp") <= S("normal"), "exp popup does not compete");
  for (const key of DAMAGE_STYLE_KEYS) assert.ok(S(key) >= 24, `${key} stays in one resolvedTextSize bracket`);
  for (const phone of [false, true]) for (const index of [0, 1, 2]) {
    const R = k => resolved(S(k), { phone, index });
    assert.ok(R("zero") < R("normal") && R("normal") < R("boss") && R("boss") < R("strong") && R("strong") < R("defeat"), `phone=${phone} idx=${index}`);
  }
  assert.ok(S("defeat") <= 36, "nothing grows past the old 31px + one tier");
});

test("weight, outline, life and rise follow the hierarchy (not everything is big)", () => {
  const D = DAMAGE_STYLES;
  assert.ok(D.zero.weight < D.normal.weight && D.normal.weight < D.strong.weight);
  assert.ok(D.boss.weight >= D.normal.weight);
  assert.ok(D.zero.strokeWidth <= D.normal.strokeWidth && D.normal.strokeWidth <= D.strong.strokeWidth);
  assert.ok(D.zero.life < D.normal.life && D.normal.life < D.strong.life && D.strong.life < D.defeat.life);
  assert.ok(D.zero.fadeStart < D.normal.fadeStart);
  assert.ok(D.zero.alpha < 1 && D.normal.alpha === 1);
  assert.ok(D.zero.riseK < D.normal.riseK);
  assert.equal(D.zero.popFrom, 1, "zero has no pop");
  for (const s of Object.values(D)) {
    assert.ok(s.strokeWidth >= TEXT_OUTLINE.light && s.strokeWidth <= TEXT_OUTLINE.normal, `${s.key} outline within the cap`);
    assert.ok(s.life > 0.3 && s.life <= 1.6);
    assert.ok(s.riseK > 0 && s.riseK <= 1);
    assert.ok(s.popFrom >= 0.75 && s.popFrom <= 1);
    assert.ok(s.fadeStart > 0.3 && s.fadeStart < 0.95);
    assert.ok(Number.isFinite(s.size) && s.size <= 48);
    assert.ok(Object.isFrozen(s));
  }
  assert.equal(D.takenLethal.life, 1.5, "matches the death-sequence override in main.js");
});

test("colour roles: dealt = ivory/gold, taken = crimson (no violet), zero muted grey, exp cool and quiet", () => {
  const D = DAMAGE_STYLES;
  assert.equal(D.taken.fill, COLOR.damageTaken);
  assert.equal(D.takenLethal.fill, COLOR.damageTaken);
  assert.equal(D.zero.fill, COLOR.damageZero);
  assert.equal(D.normal.fill, COLOR.damageDealt);
  assert.equal(D.exp.fill, COLOR.expHigh);
  for (const k of ["normal", "boss", "strong", "defeat", "bossDefeat"]) assert.notEqual(D[k].fill, D.taken.fill);
  const everything = JSON.stringify(D).toLowerCase();
  for (const violet of ["#d8b4ff", "#351458", "#a56af4", "#b88aff"]) assert.ok(!everything.includes(violet), violet);
  const r = rgb(D.taken.fill);
  assert.ok(r[0] > r[2] && r[0] > r[1], "taken fill is red-dominant");
  const z = rgb(D.zero.fill);
  assert.ok(Math.max(...z) - Math.min(...z) < 24, "zero is neutral grey");
});

test("contrast: fill vs its outline >= 4.5 and vs plausible floors >= 3 (outline is the local background)", () => {
  const backgrounds = ["#050a13", "#0b1a30", "#183e70", "#3d5a2a", "#6b6b6b", "#a89a7a", "#e8e8e8", "#ffffff"];
  for (const s of Object.values(DAMAGE_STYLES)) {
    assert.ok(contrast(s.fill, s.stroke) >= 4.5, `${s.key} fill/outline ${contrast(s.fill, s.stroke).toFixed(2)}`);
    // a >=3px centred outline leaves a >=1.5px rim; text must stay readable if the rim is lost on a bright floor
    for (const bg of backgrounds) {
      const best = Math.max(contrast(s.fill, bg), contrast(s.fill, s.stroke));
      assert.ok(best >= 3, `${s.key} on ${bg}`);
    }
    // the outline itself must separate from bright floors
    assert.ok(contrast(s.stroke, "#ffffff") >= 3, `${s.key} outline vs white`);
    if (s.plate) {
      assert.ok(contrast(s.fill, s.plate) >= 4.5, `${s.key} fill on plate`);
      assert.ok(contrast(s.accentColor, s.plate) >= 3, `${s.key} accent on plate`);
    }
    assert.ok(s.alpha >= 0.8, "muted styles still keep readable alpha");
  }
});

test("motion: bounded scale (<= token overshoot cap), alpha 0..style alpha, fade at the end, LOW keeps the look", () => {
  const out = { scale: 1, alpha: 1 };
  for (const key of DAMAGE_STYLE_KEYS) {
    const s = damageStyle(key);
    let last = Infinity;
    for (let i = 0; i <= 100; i++) {
      const p = i / 100;
      const m = damageMotion(key, p, { effects: "high" }, out);
      assert.ok(m.scale > 0.7 && m.scale <= 1 + OVERSHOOT_CAP + 1e-9, `${key} scale ${m.scale}`);
      assert.ok(m.alpha >= 0 && m.alpha <= s.alpha + 1e-9);
      if (p > s.fadeStart) { assert.ok(m.alpha <= last + 1e-9, `${key} fades monotonically`); last = m.alpha; }
    }
    assert.equal(damageMotion(key, 1, { effects: "high" }, out).alpha, 0);
    assert.equal(damageMotion(key, 2, { effects: "high" }, out).alpha, 0);
    assert.ok(damageMotion(key, -1, { effects: "high" }, out).alpha <= 0.0001);
    assert.equal(damageMotion(key, 0.5, { effects: "high" }, out).scale, 1);
    for (const options of [{ effects: "low" }, { effects: "high", reduced: true }]) {
      for (let i = 0; i <= 20; i++) assert.equal(damageMotion(key, i / 20, options, out).scale, 1, `${key} no pop in LOW/reduced`);
    }
    assert.ok(damageMotion(key, popFraction(key) / 2, { effects: "high" }, out).scale <= 1 + OVERSHOOT_CAP);
  }
  assert.ok(damageMotion("strong", 0.02, { effects: "high" }, out).scale < 1, "HIGH pops in from below 1");
  assert.ok(Number.isNaN(damageMotion("normal", NaN, { effects: "high" }, out).scale) === false);
  assert.equal(damageMotion("normal", 0.5, undefined, out).scale, 1);
});

test("LOW parity: classification is identical and style rows are shared; only life shrinks (and stays >= 0.4s)", () => {
  const popups = [{ side: "player" }, { side: "player", zero: true }, { side: "player", tier: "strong" }, { side: "player", isDefeat: true }, { side: "player", boss: true }, { side: "enemy" }, { exp: true }];
  for (const popup of popups) {
    const key = classifyDamagePopup(popup);
    assert.equal(damageStyle(key), DAMAGE_STYLES[key]);
    const high = damageLife(key, { effects: "high" });
    const low = damageLife(key, { effects: "low" });
    assert.ok(low < high && low >= 0.4);
    assert.ok(Math.abs(low - high * LOW_LIFE_SCALE) < 0.001);
  }
  assert.equal(damageLife("normal"), DAMAGE_STYLES.normal.life);
});

test("font / plate caches return stable strings and stay bounded", () => {
  assert.equal(damageFont("normal", 26), damageFont("normal", 26));
  assert.match(damageFont("strong", 30), /^900 30px "Yu Gothic UI", sans-serif$/);
  assert.match(damageFont("zero", 24.5), /^600 24\.5px /);
  for (let i = 0; i < 700; i++) damageFont("normal", 20 + i / 10);
  assert.match(damageFont("normal", 26), /^700 26px/);
  assert.equal(damagePlateColor("normal", 0.8), null);
  assert.equal(damagePlateColor("defeat", 0.8), damagePlateColor("defeat", 0.8));
  assert.match(damagePlateColor("defeat", 0.8), /^rgba\(/);
  assert.equal(damageStyle("nope"), DAMAGE_STYLES.normal);
});

test("popup cap, lane and lethal mechanisms in main.js are intact", () => {
  const make = fnBody("makePopup");
  assert.match(make, /if \(!state\.settings\.damageNumbers\) return;/);
  assert.match(make, /state\.popups\.length >= 48/);
  assert.match(make, /findIndex\(popup => !popup\.isDefeat\)/);
  assert.match(make, /% 4;/);
  assert.match(make, /lane \* 0\.28/);
  assert.match(make, /isDefeat: Boolean\(options\.isDefeat\)/);
  assert.match(make, /classifyDamagePopup\(popup\)/);
  assert.match(make, /damageLife\(/);
  const death = fnBody("beginDeathSequence");
  assert.match(death, /lethal\.lethal = true;/);
  assert.match(death, /lethal\.maxLife = 1\.5;/);
  assert.match(death, /classifyDamagePopup\(lethal\)/);
  // the hit tier is computed before the popup so it can style "strong"
  const hit = fnBody("hitEnemy");
  assert.ok(hit.indexOf("classifyHitTier(") < hit.indexOf("makePopup("), "tier before popup");
  assert.match(hit, /tier: tierName/);
  assert.match(mainSource, /const step = popup\.workshopEntity != null \? realDt : dt;\s*popup\.life -= step;\s*popup\.x \+= popup\.drift \* step;\s*popup\.y -= step \* 0\.65 \* \(popup\.rise \?\? 1\);/);
});

test("particles are untouched: popups never create bursts or fx", () => {
  assert.doesNotMatch(fnBody("makePopup"), /createBurst|queueHitFx|state\.particles/);
  assert.doesNotMatch(read("src/combat-damage-style.js"), /createBurst|particles\.push/);
});

test("drawPopups / drawExpPopup are flat: no gradient, shadowBlur, filter, per-frame font strings", () => {
  for (const name of ["drawPopups", "drawExpPopup", "drawPopupAccent", "popupTextWidth", "motionOptions"]) {
    const body = fnBody(name);
    for (const banned of [/createLinearGradient/, /createRadialGradient/, /shadowBlur/, /\.filter\s*=/, /outlinedText\(/, /`[^`]*\$\{[^}]*\}px/]) assert.doesNotMatch(body, banned, `${name} ${banned}`);
  }
  assert.match(fnBody("drawPopups"), /damageFont\(key, px\)/);
  assert.match(fnBody("drawPopups"), /damageMotion\(/);
  assert.match(fnBody("drawExpPopup"), /damageStyle\("exp"\)/);
  assert.doesNotMatch(fnBody("drawPopups"), /"#fff2a5"|"#d8b4ff"|"#7a3208"|"#351458"/);
});

test("new damage-style module is pure: no DOM / canvas / gradient / filter / randomness", () => {
  const source = read("src/combat-damage-style.js");
  for (const banned of [/\bdocument\b/, /\bwindow\b/, /createLinearGradient/, /createRadialGradient/, /shadowBlur/, /\.filter\b/, /Math\.random/]) assert.doesNotMatch(source, banned);
});

test("huge damage text stays a bounded string: popups are capped by formatDamagePopup", async () => {
  const { formatDamagePopup } = await import("../src/math.js");
  const widest = formatDamagePopup({ log10: 400, isHuge: true, value: Infinity });
  assert.equal(widest, "999,999,999+");
  assert.ok(widest.length <= 12);
});

test("L1: dense-melee aggregation folds only fresh, ordinary, same-side popups", async () => {
  const { canMergePopup, mergePopupInto, POPUP_MERGE } = await import("../src/combat-damage-style.js");
  const mk = (o = {}) => ({ side: "player", ax: 0, ay: 0, x: 0, y: 0, life: 0.7, maxLife: 0.7, text: "100", magnitude: 2, tier: "normal", ...o });
  const a = mk();
  assert.ok(canMergePopup(a, mk({ ax: 1 })), "nearby ordinary hit folds");
  assert.ok(!canMergePopup(a, mk({ ax: POPUP_MERGE.radius + 0.1 })), "too far");
  assert.ok(!canMergePopup(mk({ life: 0.7 - POPUP_MERGE.windowSec - 0.05 }), mk()), "too old");
  assert.ok(!canMergePopup(a, mk({ isDefeat: true })), "lethal never folds");
  assert.ok(!canMergePopup(a, mk({ boss: true })), "boss never folds");
  assert.ok(!canMergePopup(a, mk({ tier: "strong" })), "strong never folds");
  assert.ok(!canMergePopup(a, mk({ zero: true })), "zero never folds");
  assert.ok(!canMergePopup(a, mk({ side: "enemy" })), "sides stay apart");
  const t = mk({ side: "enemy", text: "50" });
  assert.ok(canMergePopup(t, mk({ side: "enemy" })), "ordinary taken folds");
  assert.ok(!canMergePopup(t, mk({ side: "enemy", heavy: true })), "heavy taken never folds");
  assert.ok(!canMergePopup(t, mk({ side: "enemy", lethal: true })), "lethal taken never folds");
  // merge keeps the largest single hit and a hit count, never a sum
  const m = mk();
  mergePopupInto(m, mk({ text: "300", magnitude: 2.5 }));
  mergePopupInto(m, mk({ text: "40", magnitude: 1.6 }));
  assert.equal(m.text, "300 ×3");
  assert.equal(m.hits, 3);
  // cap on stack size
  assert.ok(!canMergePopup(mk({ hits: POPUP_MERGE.maxHits }), mk()));
});

test("L1: 30 simultaneous ordinary hits become a bounded number of popups", async () => {
  const { canMergePopup, mergePopupInto } = await import("../src/combat-damage-style.js");
  const live = [];
  for (let i = 0; i < 30; i++) {
    const p = { side: "player", ax: (i % 6) * 0.4, ay: Math.floor(i / 6) * 0.4, x: 0, y: 0, life: 0.7, maxLife: 0.7, text: String(100 + i), magnitude: 2 + i * 0.001, tier: "normal" };
    const target = live.find(l => canMergePopup(l, p));
    if (target) mergePopupInto(target, p); else live.push(p);
  }
  assert.ok(live.length <= 5, `expected a few stacks, got ${live.length}`);
});
