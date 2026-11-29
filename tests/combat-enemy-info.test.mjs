// GF-O: enemy information refinement. Pure-module checks + source scans (main.js needs a DOM).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ENEMY_INFO, LABEL_MODES, ROLE, TIER, TIER_STYLE, TRAIL, clearInfoCaches, createTrailEntry, enemyTier, infoCacheSizes, infoFont,
  isImportantCandidate, labelBudgetFor, labelColorFor, labelText, labelVisible, labelWidth, levelRole, railFillWidth, railRect,
  railVisible, selectImportantIds, stepTrail, trailValue
} from "../src/combat-enemy-info.js";
import { COLOR } from "../src/combat-ui-tokens.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const moduleSource = readFileSync(new URL("../src/combat-enemy-info.js", import.meta.url), "utf8");

function functionBody(name) {
  const start = mainSource.search(new RegExp(`function ${name}\\(`));
  assert.ok(start >= 0, `${name} exists`);
  const next = mainSource.slice(start + 10).search(/\n(async )?function \w+\(/);
  return mainSource.slice(start, next < 0 ? undefined : start + 10 + next);
}

// ---- Reference copies of the PRE-GF-O logic (verbatim from main.js at 49b7f54) --------------
function oldImportantIds(visibleEnemies, state) {
  const importantLabelBudget = visibleEnemies.length > 40 ? 8 : 14;
  return new Set(
    visibleEnemies
      .filter(enemy => enemy.boss || enemy.lastHitTimer > 0 || enemy.level !== state.player.level)
      .sort((left, right) => {
        const leftSelected = state.enemies[state.pauseSelection] === left || state.enemies[state.hoverEnemy] === left;
        const rightSelected = state.enemies[state.pauseSelection] === right || state.enemies[state.hoverEnemy] === right;
        const leftPriority = (left.boss ? 10_000 : 0) + (leftSelected ? 5_000 : 0) + (left.lastHitTimer > 0 ? 2_500 : 0)
          + Math.abs(left.level - state.player.level) * 50 - Math.hypot(left.x - state.player.x, left.y - state.player.y);
        const rightPriority = (right.boss ? 10_000 : 0) + (rightSelected ? 5_000 : 0) + (right.lastHitTimer > 0 ? 2_500 : 0)
          + Math.abs(right.level - state.player.level) * 50 - Math.hypot(right.x - state.player.x, right.y - state.player.y);
        return rightPriority - leftPriority;
      })
      .slice(0, importantLabelBudget)
      .map(enemy => enemy.id)
  );
}
const oldRail = (enemy, selected) => Boolean(enemy.boss || enemy.lastHitTimer > 0 || selected || enemy.hp / enemy.maxHp <= 0.25);
const oldLabel = (mode, enemy, selected, important) => mode === "always"
  || (mode === "important" && (enemy.boss || selected || enemy.lastHitTimer > 0 || important));

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function scene(random, count) {
  const player = { level: 1 + Math.floor(random() * 30), x: 10 + random() * 4, y: 10 + random() * 4 };
  const enemies = [];
  for (let i = 0; i < count; i++) {
    enemies.push({
      id: i + 1, boss: random() < 0.04, level: Math.max(1, player.level + Math.floor(random() * 15) - 7),
      lastHitTimer: random() < 0.25 ? random() * 1.5 : 0, hp: Math.floor(random() * 100), maxHp: 100,
      x: random() * 24, y: random() * 24
    });
  }
  return { player, enemies, pauseSelection: Math.floor(random() * count) - 1, hoverEnemy: Math.floor(random() * count) - 1 };
}

test("important-label selection is identical to the pre-GF-O logic (random scenes, ties, budgets)", () => {
  const random = rng(240725);
  for (let round = 0; round < 400; round++) {
    const count = [0, 1, 5, 14, 15, 30, 40, 41, 60][round % 9];
    const state = scene(random, count);
    if (round % 7 === 0) for (const e of state.enemies) { e.x = 12; e.y = 12; } // exact priority ties -> stable order
    if (round % 11 === 0) for (const e of state.enemies) e.level = state.player.level + 2; // all same diff
    const expected = oldImportantIds(state.enemies, state);
    const actual = selectImportantIds(state.enemies, state.player.level, state.player.x, state.player.y,
      state.enemies[state.pauseSelection], state.enemies[state.hoverEnemy]);
    assert.deepEqual([...actual].sort((a, b) => a - b), [...expected].sort((a, b) => a - b), `round ${round}`);
    assert.ok(actual.size <= labelBudgetFor(count));
  }
});

test("label budget never exceeds 14 (<=40 visible) / 8 (>40 visible)", () => {
  assert.equal(labelBudgetFor(0), 14);
  assert.equal(labelBudgetFor(40), 14);
  assert.equal(labelBudgetFor(41), 8);
  const random = rng(7);
  for (const count of [10, 40, 41, 90]) {
    const state = scene(random, count);
    for (const e of state.enemies) e.level = state.player.level + 1;
    const ids = selectImportantIds(state.enemies, state.player.level, 0, 0, undefined, undefined);
    assert.equal(ids.size, count > 40 ? 8 : Math.min(14, count));
  }
});

test("rail + label display conditions: modes x {selected, recentlyHit, lowHp, boss, important} parity table", () => {
  let rows = 0;
  for (const mode of [...LABEL_MODES, undefined, "bogus"]) {
    for (const boss of [false, true]) for (const selected of [false, true]) for (const hit of [0, 1.2])
      for (const hp of [100, 26, 25, 1, 0]) for (const important of [false, true]) {
        const enemy = { boss, lastHitTimer: hit, hp, maxHp: 100 };
        const ratio = enemy.hp / enemy.maxHp;
        assert.equal(railVisible(boss, hit, selected, ratio), oldRail(enemy, selected));
        assert.equal(labelVisible(mode, boss, selected, hit, important), Boolean(oldLabel(mode, enemy, selected, important)));
        rows++;
      }
  }
  assert.ok(rows === 5 * 2 * 2 * 2 * 5 * 2);
  assert.equal(railVisible(false, 0, false, NaN), false, "maxHp 0 / NaN never shows a rail (as before)");
  assert.equal(labelVisible("off", true, true, 1, true), false, "off hides every label including boss");
});

test("important candidates are boss / recently hit / level different", () => {
  assert.equal(isImportantCandidate({ boss: false, lastHitTimer: 0, level: 5 }, 5), false);
  assert.equal(isImportantCandidate({ boss: false, lastHitTimer: 0, level: 6 }, 5), true);
  assert.equal(isImportantCandidate({ boss: false, lastHitTimer: 0.1, level: 5 }, 5), true);
  assert.equal(isImportantCandidate({ boss: true, lastHitTimer: 0, level: 5 }, 5), true);
});

test("tier classification truth table (boss > selected > danger > hit > low > normal)", () => {
  const E = ROLE.even, D = ROLE.danger;
  const cases = [
    // boss, selected, windup, hit, low, role -> tier
    [true, true, true, true, true, D, TIER.boss],
    [false, true, true, true, true, D, TIER.selected],
    [false, false, true, true, true, E, TIER.danger],
    [false, false, false, true, true, D, TIER.danger],
    [false, false, false, true, true, E, TIER.hit],
    [false, false, false, false, true, E, TIER.low],
    [false, false, false, false, false, E, TIER.normal],
    [false, false, false, false, false, ROLE.higher, TIER.normal],
    [false, false, false, false, false, ROLE.lower, TIER.normal]
  ];
  for (const [b, s, w, h, l, r, want] of cases) assert.equal(enemyTier(b, s, w, h, l, r), want, JSON.stringify([b, s, w, h, l, r]));
});

test("level roles and label colours", () => {
  assert.equal(levelRole(0), ROLE.even);
  assert.equal(levelRole(NaN), ROLE.even);
  assert.equal(levelRole(1), ROLE.higher);
  assert.equal(levelRole(ENEMY_INFO.dangerLevelDelta - 1), ROLE.higher);
  assert.equal(levelRole(ENEMY_INFO.dangerLevelDelta), ROLE.danger);
  assert.equal(levelRole(-9), ROLE.lower);
  assert.equal(labelColorFor(TIER.normal, ROLE.even), COLOR.textSecondary, "normal enemies are quiet (secondary, GF-Q)");
  assert.equal(labelColorFor(TIER.selected, ROLE.even), COLOR.textPrimary, "selected is ivory");
  assert.equal(labelColorFor(TIER.normal, ROLE.danger), COLOR.danger);
  assert.notEqual(COLOR.enemy, COLOR.hp, "enemy rail colour differs from the player HP colour");
  assert.notEqual(COLOR.danger, COLOR.hpDanger);
});

test("tier styles: normal is quiet, boss has no text and a thin rail, plates only for selected/danger", () => {
  assert.equal(TIER_STYLE[TIER.normal].plate, false);
  assert.equal(TIER_STYLE[TIER.boss].label, false);
  assert.ok(TIER_STYLE[TIER.boss].railH <= 2);
  assert.equal(TIER_STYLE[TIER.selected].plate && TIER_STYLE[TIER.danger].plate, true);
  assert.equal(TIER_STYLE[TIER.hit].plate, false);
  for (const style of Object.values(TIER_STYLE)) assert.ok(style.railH >= 2 && style.railH <= 4);
  for (const tier of [TIER.normal, TIER.low, TIER.hit, TIER.danger, TIER.selected]) assert.ok(TIER_STYLE[tier].railH >= 3 && TIER_STYLE[tier].railH <= 4);
});

test("rail geometry stays inside a bounded box above the sprite for every tier and size", () => {
  const out = { x: 0, y: 0, w: 0, h: 0 };
  for (const tier of Object.values(TIER)) for (const size of [20, 33]) {
    railRect(tier, size, out);
    assert.ok(out.w > 0 && out.w <= 64 && out.h > 0 && out.h <= 4);
    assert.equal(out.x, -out.w / 2);
    assert.ok(out.y + out.h < -size, `rail sits above the body (tier ${tier})`);
    assert.ok(out.y >= -80);
  }
  assert.equal(railFillWidth(40, 0.5), 20);
  assert.equal(railFillWidth(40, 3), 40);
  assert.equal(railFillWidth(40, -1), 0);
  assert.equal(railFillWidth(40, NaN), 0);
});

test("delayed-damage trail: starts on a drop, holds, decays to the live ratio, ignores heals, LOW is shorter", () => {
  const e = createTrailEntry();
  assert.equal(stepTrail(e, 1, 0), 1);
  assert.equal(trailValue(e, 1, 0.01), 1, "no trail without damage");
  stepTrail(e, 0.6, 1);
  assert.equal(trailValue(e, 0.6, 1.0), 1, "head holds");
  assert.ok(trailValue(e, 0.6, 1 + TRAIL.holdSeconds + 0.001) <= 1);
  const mid = trailValue(e, 0.6, 1 + TRAIL.holdSeconds + TRAIL.decaySeconds / 2);
  assert.ok(mid > 0.6 && mid < 1);
  assert.equal(trailValue(e, 0.6, 1 + TRAIL.holdSeconds + TRAIL.decaySeconds + 0.01), 0.6);
  // second hit while the trail is still up extends from the visible head
  stepTrail(e, 0.4, 1 + TRAIL.holdSeconds + TRAIL.decaySeconds / 2);
  assert.ok(e.from >= mid - 1e-9);
  // heal
  stepTrail(e, 0.9, 10);
  assert.equal(trailValue(e, 0.9, 10), 0.9);
  const low = createTrailEntry();
  stepTrail(low, 1, 0, TRAIL.lowScale);
  stepTrail(low, 0.5, 1, TRAIL.lowScale);
  assert.equal(trailValue(low, 0.5, 1 + (TRAIL.holdSeconds + TRAIL.decaySeconds) * TRAIL.lowScale + 0.01, TRAIL.lowScale), 0.5);
  for (const bad of [NaN, -3, Infinity, undefined]) {
    const entry = createTrailEntry();
    const value = stepTrail(entry, bad, 0);
    assert.ok(value >= 0 && value <= 1);
  }
});

test("text caches stay bounded under 10^5 random levels and reuse strings", () => {
  clearInfoCaches();
  const random = rng(99);
  let measured = 0;
  const measure = text => { measured++; return text.length * 6; };
  for (let i = 0; i < 100_000; i++) {
    const level = Math.floor(random() * 1e9);
    const px = 10 + Math.floor(random() * 20);
    labelText(level);
    labelWidth(level, px, 600, measure);
    infoFont(px + random(), [600, 700][i & 1]);
    const sizes = infoCacheSizes();
    assert.ok(sizes.labels <= ENEMY_INFO.cacheLimit && sizes.widths <= ENEMY_INFO.cacheLimit && sizes.fonts <= ENEMY_INFO.cacheLimit);
  }
  clearInfoCaches();
  measured = 0;
  for (let i = 0; i < 1000; i++) labelWidth(12, 11, 700, measure);
  assert.equal(measured, 1, "measureText once per level/px/weight");
  assert.equal(labelText(12), "Lv12");
  assert.equal(labelText(12), labelText(12));
  assert.equal(infoFont(11, 700), infoFont(11, 700));
});

test("Attack Director cap documented: danger ring is only reachable by committed attackers", () => {
  assert.match(moduleSource, /COMMITTED token/);
  assert.match(mainSource, /Attack Director caps these at 3 \+ boss/);
  const ringStart = mainSource.indexOf("if (enemy.attackWindup > 0) {\n    // GF-O");
  assert.ok(ringStart > 0);
});

test("source scan: new module and draw path have no gradient / filter / shadow / unicode glyphs", () => {
  const draw = functionBody("drawEnemyInfo");
  for (const [name, source] of [["module", moduleSource], ["drawEnemyInfo", draw]]) {
    assert.doesNotMatch(source, /createLinearGradient|createRadialGradient|createConicGradient/, name);
    assert.doesNotMatch(source.replace(/\/\/.*$/gm, ""), /\bfilter\b|shadowBlur|shadowColor/, name);
    assert.doesNotMatch(source.replace(/\/\/.*$/gm, ""), /[←-⇿■-➿\u{1f300}-\u{1faff}]/u, `${name} has no arrow/symbol/emoji glyphs`);
    assert.doesNotMatch(source, /context\.save\(\)/, name);
  }
  assert.match(draw, /enemyLabelWidth\(/, "widths come from the cache");
  assert.ok((draw.match(/measureText/g) || []).length === 0, "no direct measureText in the per-enemy path");
  assert.match(mainSource, /const measureInfoText = value => context\.measureText\(value\)\.width;/);
});

test("source scan: drawEnemy keeps conditions via the module, flash is baked, important ids come from the module", () => {
  const body = functionBody("drawEnemy");
  assert.match(body, /enemyRailVisible\(/);
  assert.match(body, /enemyLabelVisible\(/);
  assert.match(body, /queueEnemyInfo\(/);
  assert.match(mainSource, /runOptionalVisualLayer\("enemy-info", flushEnemyInfo/);
  assert.doesNotMatch(body, /context\.fillRect\(-width \/ 2/, "old inline rail removed");
  assert.match(body, /getEnemyFlashSprite\(baseSprite\)/);
  assert.match(mainSource, /const importantLabelIds = selectImportantIds\(/);
  assert.doesNotMatch(mainSource, /importantLabelBudget/);
  // Normal combat filters only the uncached raw-sheet fallback. The other
  // assignments are the outline of a held object in Workshop.
  assert.match(body, /const outline = workshopShapeFilter\(enemy\.id\);/);
  assert.match(functionBody("workshopShapeFilter"),
    /if \(workshopOutlineRemaining === null \|\| !workshop\.editor\.held\.has\(id\)\) return null;/);
  const workshopDraw = functionBody("drawWorkshop");
  assert.match(workshopDraw, /const god = editor\.mode === "god" && !workshop\.formal;/);
  assert.match(workshopDraw, /if \(god && editor\.production\) workshopOutlineRemaining = \d+;/);
  const drawScope = /try \{([^}]*?drawWorld\([^\n]*\);\s*)\} finally \{([^}]+)\}/.exec(workshopDraw);
  assert.ok(drawScope, "the world is drawn within the Workshop rendering scope");
  assert.match(drawScope[2], /workshopOutlineRemaining = null;/);
  assert.deepEqual((body.match(/[^\n]*context\.filter[^\n]*/g) || []).map(line => line.trim()), [
    'if (enemy.flash > 0 && !sprite) context.filter = "brightness(2.6) saturate(0)";',
    "if (outline) context.filter = outline;",
    "if (outline) { context.save(); context.filter = outline; }"
  ]);
});
