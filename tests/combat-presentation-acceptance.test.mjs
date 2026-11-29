// GF-R acceptance guards (source level; the live matrix is tools/gf-r-matrix.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMBAT_VFX_CAPS } from "../src/combat-vfx.js";

const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

test("every state.particles.push in main.js is preceded by a cap-aware path (createBurst or the level-up burst)", () => {
  // Pushes live in exactly two places: createBurst and the level-up burst. Both must reference the shared cap.
  const pushes = [...main.matchAll(/state\.particles\.push\(/g)].map(m => m.index);
  assert.equal(pushes.length, 2);
  for (const at of pushes) {
    const window = main.slice(Math.max(0, at - 1400), at);
    assert.match(window, /COMBAT_VFX_CAPS\.maxParticles/);
  }
});

test("level-up burst evicts the oldest particles instead of exceeding the cap", () => {
  const body = /const levelUpParticles[\s\S]*?for \(let index = 0; index < levelUpParticles; index\+\+\)/.exec(main)?.[0] || "";
  assert.match(body, /state\.particles\.splice\(0, levelUpOverflow\)/);
  // simulate the arithmetic: any starting length ends <= cap
  for (const start of [0, 100, 700, 719, 720]) {
    for (const burst of [18, 52]) {
      const overflow = start + burst - COMBAT_VFX_CAPS.maxParticles;
      const after = (overflow > 0 ? start - overflow : start) + burst;
      assert.ok(after <= COMBAT_VFX_CAPS.maxParticles, `${start}+${burst}`);
    }
  }
});

test("debug introspection used by the acceptance matrix is a lazy getter (no per-frame cost)", () => {
  const getter = /getCombatUiStats\(\) \{[\s\S]*?\n  \},/.exec(main)?.[0] || "";
  assert.match(getter, /hudLayout/);
  assert.match(getter, /combatChromeCache\.size/);
  // it is only reachable through __yuDebug, never called from the frame path
  const calls = main.match(/getCombatUiStats\(/g) || [];
  assert.equal(calls.length, 1);
});
