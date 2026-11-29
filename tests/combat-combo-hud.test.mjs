import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  COMBO_MILESTONES,
  COMBO_SLIDE_MAX_PX,
  COMBO_STYLE,
  MILESTONE_FLASH_MS,
  comboAlpha,
  comboMilestoneCrossed,
  comboMilestoneFlash,
  comboPulseScale,
  comboSlidePx,
  comboStyleFor,
  formatComboCount,
  layoutComboBlock
} from "../src/combat-combo-hud.js";
import { COLOR, OVERSHOOT_CAP, TEXT_OUTLINE, motionDuration } from "../src/combat-ui-tokens.js";
import { computeHudLayout, rectContains } from "../src/combat-hud-layout.js";
import { formatTotal } from "../src/math.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const mainSource = read("src/main.js");
function fnBody(name) {
  const start = mainSource.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} missing`);
  const next = mainSource.indexOf("\nfunction ", start + 10);
  return mainSource.slice(start, next < 0 ? undefined : next);
}

// independent WCAG helpers
const rgb = hex => { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => { const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

const layout = computeHudLayout({ comboActive: true });
const ZONES = { player: layout.comboPlayer.zone, enemy: layout.comboEnemy.zone };
// width of a string at a resolved size: 0.62em per glyph is wider than the real proportional font
const fakeMeasure = scale => (weight, text, size) => String(text).length * size * scale * 0.62 * (Number(weight) >= 800 ? 1.06 : 1);

test("milestone truth table: one flash per threshold crossing, never per hit", () => {
  assert.deepEqual([...COMBO_MILESTONES], [10, 25, 50, 100]);
  const cases = [[0, 1, 0], [8, 9, 0], [9, 10, 10], [10, 11, 0], [24, 25, 25], [49, 50, 50], [99, 100, 100], [100, 101, 0], [0, 100, 100], [150, 151, 0], [-3, NaN, 0]];
  for (const [prev, next, want] of cases) assert.equal(comboMilestoneCrossed(prev, next), want, `${prev}->${next}`);
  let flashes = 0;
  for (let count = 1; count <= 300; count++) if (comboMilestoneCrossed(count - 1, count)) flashes += 1;
  assert.equal(flashes, COMBO_MILESTONES.length);
});

test("milestone flash is bounded: 1 -> 0 monotonic, LOW shorter, invalid ages are 0", () => {
  assert.equal(comboMilestoneFlash(0), 1);
  let last = 1;
  for (let ms = 0; ms <= MILESTONE_FLASH_MS; ms += 10) {
    const v = comboMilestoneFlash(ms);
    assert.ok(v >= 0 && v <= 1 && v <= last + 1e-9);
    last = v;
  }
  assert.equal(comboMilestoneFlash(MILESTONE_FLASH_MS), 0);
  assert.equal(comboMilestoneFlash(Infinity), 0);
  assert.equal(comboMilestoneFlash(-5), 0);
  assert.equal(comboMilestoneFlash(undefined), 0);
  assert.equal(comboMilestoneFlash(Math.round(MILESTONE_FLASH_MS * 0.72) + 1, { effects: "low" }), 0);
  assert.ok(comboMilestoneFlash(Math.round(MILESTONE_FLASH_MS * 0.72) + 1, { effects: "high" }) > 0);
  assert.ok(MILESTONE_FLASH_MS <= 360);
});

test("count pulse: restrained (<= token cap), player + HIGH only, none for enemy / LOW / reduced", () => {
  const view = side => ({ side, comboScale: 1.1 });
  const peak = comboPulseScale(view("player"));
  assert.ok(peak > 1 && peak <= 1 + OVERSHOOT_CAP, `peak ${peak}`);
  assert.ok(peak <= 1.04 + 1e-9);
  assert.equal(comboPulseScale(view("enemy")), 1);
  assert.equal(comboPulseScale(view("player"), { effects: "low" }), 1);
  assert.equal(comboPulseScale(view("player"), { reduced: true }), 1);
  assert.equal(comboPulseScale(null), 1);
  for (const cs of [0.9, 1, 1.03, 1.1, 1.5, NaN, undefined]) {
    const v = comboPulseScale({ side: "player", comboScale: cs });
    assert.ok(v >= 1 && v <= 1 + OVERSHOOT_CAP);
  }
});

test("enter / exit alpha uses the token curves and the slide never exceeds the token distance", () => {
  assert.equal(comboAlpha(null), 1);
  assert.equal(comboAlpha({ phase: "active", alpha: 1 }), 1);
  assert.equal(comboAlpha({ phase: "enter", alpha: 0 }), 0);
  assert.equal(comboAlpha({ phase: "enter", alpha: 1 }), 1);
  assert.ok(comboAlpha({ phase: "enter", alpha: 0.5 }) > 0.5, "outCubic leads linear");
  assert.equal(comboAlpha({ phase: "exit", alpha: 1 }), 1);
  assert.equal(comboAlpha({ phase: "exit", alpha: 0 }), 0);
  assert.ok(comboAlpha({ phase: "exit", alpha: 0.5 }) < 0.5, "exit leaves quickly (outQuad)");
  assert.equal(comboAlpha({ phase: "exit", alpha: 0.9 }, { reduced: true }), 0);
  for (const offset of [-46, -34, -1, 0, 1, 34, 46, 1e9, NaN]) assert.ok(Math.abs(comboSlidePx({ offset })) <= COMBO_SLIDE_MAX_PX);
  assert.equal(comboSlidePx({ offset: 46 }, { reduced: true }), 0);
  assert.equal(comboSlidePx(null), 0);
  assert.ok(motionDuration("exit") <= 320 && motionDuration("enter") <= 320);
});

test("player vs enemy: different roles, wording, colour, size; enemy combo never celebrates", () => {
  const p = COMBO_STYLE.player;
  const e = COMBO_STYLE.enemy;
  assert.equal(comboStyleFor("player"), p);
  assert.equal(comboStyleFor("enemy"), e);
  assert.equal(comboStyleFor("anything-else"), p);
  assert.equal(p.label.text, "COMBO");
  assert.equal(p.totalLabel.text, "TOTAL DAMAGE");
  assert.equal(e.label.text, "HITS TAKEN");
  assert.equal(e.totalLabel.text, "DAMAGE TAKEN");
  assert.doesNotMatch(e.label.text + e.totalLabel.text, /COMBO|TOTAL DAMAGE/);
  assert.equal(e.count.color, COLOR.damageTaken);
  assert.equal(e.totalValue.color, COLOR.damageTaken);
  assert.ok(e.count.base < p.count.base, "enemy count is smaller");
  assert.ok(e.alpha < p.alpha, "enemy block is quieter");
  assert.equal(e.pulse, false);
  assert.equal(e.milestone, false);
  assert.equal(p.pulse, true);
  assert.equal(p.milestone, true);
  const gold = new Set([COLOR.gold, COLOR.goldBright, COLOR.goldDeep, COLOR.rare, COLOR.keyline, COLOR.keylineStrong]);
  for (const colour of [e.count.color, e.label.color, e.totalLabel.color, e.totalValue.color, e.keyline]) assert.ok(!gold.has(colour), `enemy uses gold ${colour}`);
  assert.equal(comboPulseScale({ side: "enemy", comboScale: 1.1 }), 1);
});

test("hierarchy: COMBO number > total value >= captions; outlines within the token cap; keyline is thin", () => {
  for (const style of [COMBO_STYLE.player, COMBO_STYLE.enemy]) {
    assert.ok(style.count.base >= 24);
    assert.ok(style.count.base > style.totalValue.base, "count dominates the total");
    assert.ok(style.totalValue.base >= style.totalLabel.base, "value >= its caption");
    assert.ok(style.count.weight > style.totalValue.weight || style.count.weight >= 800);
    assert.ok(style.totalLabel.weight < style.totalValue.weight, "caption is lighter than the value");
    assert.ok(style.outlineWidth <= TEXT_OUTLINE.normal && style.outlineWidth >= TEXT_OUTLINE.light);
    assert.ok(style.captionOutlineWidth >= 2 && style.captionOutlineWidth <= style.outlineWidth);
    assert.ok(style.keylineWidth <= 1.5);
    for (const part of [style.count, style.totalValue, style.totalLabel, style.label]) assert.ok(part.min >= 10 && part.base >= part.min);
  }
  assert.ok(COMBO_STYLE.player.count.base <= 48, "never above numericHero");
});

test("contrast: every combo text colour reads against its outline (3:1+) and the quiet navy (4.5:1+)", () => {
  for (const style of [COMBO_STYLE.player, COMBO_STYLE.enemy]) {
    for (const part of [style.count, style.label, style.totalLabel, style.totalValue]) {
      assert.ok(contrast(part.color, style.outline) >= 3, `${part.color} on ${style.outline}`);
      assert.ok(contrast(part.color, COLOR.surface) >= 4.5, `${part.color} on surface`);
    }
    assert.ok(contrast(style.keyline, COLOR.scrim) >= 3 || style === COMBO_STYLE.enemy, "player keyline readable on its underlay");
  }
});

test("formatComboCount: grouped, compact for huge, tolerant of junk", () => {
  assert.equal(formatComboCount(0), "0");
  assert.equal(formatComboCount(15), "15");
  assert.equal(formatComboCount(12345), "12,345");
  assert.equal(formatComboCount(999_999_999), "999,999,999");
  assert.equal(formatComboCount(1.234e12), "1.23e12");
  assert.equal(formatComboCount(-4), "0");
  assert.equal(formatComboCount(NaN), "0");
  assert.equal(formatComboCount(Infinity), "∞");
});

test("layout keeps every row inside the zone: huge values, phone text scales, slide, both sides", () => {
  const counts = [1, 3, 25, 100, 12345, 987654, 1.234e9, 1e15, 9.99e99];
  const totals = ["0", "123", "123,456,789", "1,000,000,000", formatTotal({ exact: Infinity, log10: 12345.6 }), "9.99×10⁹⁹⁹⁹⁹"];
  const scales = [[1, 1], [1.16, 1.03], [1.42, 1.15], [1.68, 1.28]];
  let checked = 0;
  for (const side of ["player", "enemy"]) {
    const zone = ZONES[side];
    for (const [small, large] of scales) {
      for (const slide of [-16, 0, 16, 400, -400]) {
        for (const count of counts) {
          for (const total of totals) {
            const block = layoutComboBlock({ zone, side, countText: formatComboCount(count), totalText: total, measure: fakeMeasure(1), scaleSmall: small, scaleLarge: large, slide });
            // measure() above is per base size; scale the widths like hudMeasure does (resolved size)
            const measured = layoutComboBlock({ zone, side, countText: formatComboCount(count), totalText: total, measure: (w, t, s) => fakeMeasure(s <= 24 ? small : large)(w, t, s), scaleSmall: small, scaleLarge: large, slide });
            for (const b of [block, measured]) {
              assert.ok(rectContains(zone, b.bounds), `${side} ${count} ${total} s${small} slide${slide} bounds ${JSON.stringify(b.bounds)}`);
              for (const part of [b.count, b.label, b.totalLabel, b.totalValue]) {
                assert.ok(part.size >= 10 || part === b.count && part.size >= 14, `size ${part.size}`);
                const x1 = part.align === "right" ? part.x - part.width : part.x;
                assert.ok(x1 >= zone.x - 0.5 && x1 + part.width <= zone.x + zone.w + 0.5, `${part.text} x-range`);
              }
              assert.ok(b.keyline.x1 >= zone.x && b.keyline.x2 <= zone.x + zone.w);
              assert.ok(b.keyline.y > zone.y && b.keyline.y < zone.y + zone.h);
            }
            checked += 1;
          }
        }
      }
    }
  }
  assert.ok(checked > 1000);
});

test("layout order: count above the keyline above the total row; player right-aligned, enemy left-aligned", () => {
  const args = side => ({ zone: ZONES[side], side, countText: "15", totalText: "123,456", measure: fakeMeasure(1) });
  for (const side of ["player", "enemy"]) {
    const b = layoutComboBlock(args(side));
    assert.ok(b.count.y < b.keyline.y && b.keyline.y < b.totalLabel.y);
    assert.equal(b.totalLabel.y, b.totalValue.y);
    assert.ok(b.count.size > b.totalValue.size);
    assert.ok(b.totalLabel.x < b.totalValue.x);
  }
  const p = layoutComboBlock(args("player"));
  const e = layoutComboBlock(args("enemy"));
  assert.equal(p.count.align, "right");
  assert.equal(e.count.align, "left");
  assert.ok(p.label.x > p.count.x - 1, "COMBO label sits right of the count");
  assert.ok(e.label.x > e.count.x, "HITS TAKEN label sits right of the count");
  assert.ok(p.count.size > e.count.size);
});

test("huge counts shrink the count but keep it larger than the quiet total line", () => {
  const big = layoutComboBlock({ zone: ZONES.player, side: "player", countText: "9,999,999", totalText: "9.99×10⁹⁹", measure: fakeMeasure(1) });
  assert.ok(big.fits);
  assert.ok(big.count.size >= big.totalValue.size);
});

test("main.js wiring: drawCombo is flat, token driven and gradient/filter free; milestone + reset hooks exist", () => {
  const body = fnBody("drawCombo");
  for (const banned of [/createLinearGradient/, /createRadialGradient/, /shadowBlur/, /\.filter\s*=/, /outlinedText\(/]) assert.doesNotMatch(body, banned);
  for (const needed of [/layoutComboBlock\(/, /comboPulseScale\(/, /comboAlpha\(/, /comboMilestoneFlash\(/, /hudLayout\.combo(Player|Enemy)/]) assert.match(body, needed);
  const hit = fnBody("registerComboHit");
  assert.match(hit, /comboMilestoneCrossed\(/);
  assert.match(hit, /side === "player"/);
  assert.match(fnBody("resetCombo"), /flashAge = Infinity/);
  // the combo draw helpers must not allocate gradients either
  for (const name of ["comboText", "comboFont", "comboMeasure"]) assert.doesNotMatch(fnBody(name), /createLinearGradient|shadowBlur|\.filter/);
});

test("new combo module is pure: no DOM / canvas / gradient / filter", () => {
  const source = read("src/combat-combo-hud.js");
  for (const banned of [/\bdocument\b/, /\bwindow\b/, /createLinearGradient/, /createRadialGradient/, /shadowBlur/, /\.filter\b/, /Math\.random/]) assert.doesNotMatch(source, banned);
  assert.match(source, /clampCentre\(/);
});

test("old arcade treatment is gone: no TOTAL DAMAGE giant row, no 7-8px outlines in drawCombo", () => {
  const body = fnBody("drawCombo");
  assert.doesNotMatch(body, /"#160e1c"/);
  assert.doesNotMatch(body, /#a56af4|#df431f|#ff9f31/);
});
