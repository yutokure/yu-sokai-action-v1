import test from "node:test";
import assert from "node:assert/strict";
import {
  COMBAT_POWER_DISPLAY_FORMATS,
  calculateCombatPower,
  formatComma,
  formatCopyNotation,
  formatCombatPower,
  formatPower,
  formatTetrational,
  normalizeCombatPowerDisplayFormat
} from "../src/combat-power.js";
import { canFitText } from "../src/text-layout.js";

test("combat power uses the existing level-difference multiplier", () => {
  const expected = new Map([
    [1, 100],
    [2, 125],
    [3, 150],
    [5, 200],
    [6, 200],
    [11, 1000],
    [21, 10000]
  ]);
  for (const [level, value] of expected) {
    const result = calculateCombatPower(level);
    assert.equal(result.level, level);
    assert.equal(result.levelDifference, level - 1);
    assert.ok(Math.abs(10 ** result.log10 - value) < 1e-8, `Lv${level}`);
    assert.equal(formatCombatPower(result.log10, "scientific"), `${value.toLocaleString("en-US")} J`);
  }
});

test("high levels stay finite in log10 form across the Number.MAX_VALUE boundary", () => {
  const before = calculateCombatPower(3063);
  const after = calculateCombatPower(3064);
  assert.ok(Number.isFinite(before.log10));
  assert.ok(Number.isFinite(after.log10));
  assert.ok(after.log10 > before.log10);
  assert.ok(after.log10 > Math.log10(Number.MAX_VALUE));
  for (const level of [101, 1001, 10000]) {
    const result = calculateCombatPower(level);
    assert.ok(Number.isFinite(result.log10));
    assert.doesNotMatch(formatCombatPower(result.log10, "scientific"), /NaN|Infinity|undefined/);
  }
});

test("scientific mode keeps ordinary integers below one billion", () => {
  assert.equal(formatPower(Math.log10(999_999_999), "scientific"), "999,999,999");
  assert.equal(formatPower(9, "scientific"), "1.00×10⁹");
  assert.equal(formatPower(9, "comma"), "1,000,000,000");
});

test("copy notation matches the roguelike repeat-count convention", () => {
  assert.equal(formatCopyNotation(102), "1×9[102]");
  assert.equal(formatCopyNotation(100), "1×9[100]");
  assert.equal(formatCopyNotation(2.9), "7.94×9[2]");
  assert.equal(formatCopyNotation(1), "1×9[1]");
  assert.equal(formatCopyNotation(0), "1×9[1]");
  assert.equal(formatCopyNotation(-0.5), "3.16×9[1]");
});

test("combat power comma fallback uses measured width through the minimum size", () => {
  const optionsFor = weight => ({
    maxWidth: 585,
    baseSize: 27,
    minimumSize: 10,
    measureText: (value, size) => {
      const glyphWidth = [...value].reduce((total, glyph) => total + (
        glyph === "," ? 5 : glyph === " " ? 5 : glyph === "J" ? 8 : glyph === "×" ? 15 : 14
      ), 0);
      return glyphWidth * (size / 27) * (weight === "900" ? 1.02 : 1);
    }
  });
  const displayFor = level => {
    const power = calculateCombatPower(level);
    const full = formatCombatPower(power.log10, "comma");
    const compact = formatCopyNotation(power.log10) + " J";
    return canFitText(full, optionsFor("900")) ? full : compact;
  };

  for (const level of [1, 101]) {
    const power = calculateCombatPower(level);
    const full = formatCombatPower(power.log10, "comma");
    assert.equal(displayFor(level), full, "Lv" + level + " remains comma-formatted");
    assert.equal(canFitText(full, optionsFor("900")), true, "Lv" + level + " fits at minimum size");
  }
  for (const level of [1001, 3064]) {
    const power = calculateCombatPower(level);
    const full = formatComma(power.log10);
    const compact = formatCopyNotation(power.log10) + " J";
    assert.match(full, /,/);
    assert.equal(canFitText(full + " J", optionsFor("900")), false, "Lv" + level + " exceeds the measured width");
    assert.equal(displayFor(level), compact, "Lv" + level + " uses bounded compact fallback");
  }
  const level10000 = calculateCombatPower(10000);
  const bounded = displayFor(10000);
  assert.ok(bounded.length < 40);
  assert.doesNotMatch(bounded, /NaN|Infinity|undefined/);
  assert.equal(formatComma(level10000.log10), formatCopyNotation(level10000.log10));
});

test("all display formats remain bounded and valid for representative huge values", () => {
  const logs = [2, 9, 12, 100, 102, 1000, 1001];
  for (const { id } of COMBAT_POWER_DISPLAY_FORMATS) {
    for (const log10 of logs) {
      const value = formatCombatPower(log10, id);
      assert.doesNotMatch(value, /NaN|Infinity|undefined/);
      assert.ok(value.endsWith(" J"));
      assert.ok(value.length < 600, `${id} at 10^${log10}`);
    }
  }
  assert.match(formatTetrational(102), /^2↑↑/);
  assert.match(formatPower(102, "manoku"), /グーゴル|無量大数|×10/);
  assert.match(formatPower(102, "arrow"), /^10↑/);
});

test("display format normalization defaults safely", () => {
  assert.equal(normalizeCombatPowerDisplayFormat(undefined), "scientific");
  assert.equal(normalizeCombatPowerDisplayFormat("not-a-format"), "scientific");
  assert.equal(normalizeCombatPowerDisplayFormat("manoku"), "manoku");
});

test("scientific mode uses ASCII exponent past 10^999 (no Unicode superscript run)", () => {
  assert.equal(formatPower(999, "scientific"), "1.00×10⁹⁹⁹");
  assert.equal(formatPower(1000, "scientific"), "1.00e+1000");
  assert.doesNotMatch(formatPower(123456.7, "scientific"), /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/);
  assert.equal(formatPower(Infinity, "scientific"), "Infinity");
});
