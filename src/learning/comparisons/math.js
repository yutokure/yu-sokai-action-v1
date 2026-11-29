import { matchBlockDimLevel } from "../../blockdim-match.js";
import { calculateCombatPower, formatPower } from "../../combat-power.js";
import { pickRandomGameplayGeneration } from "../../generation-types.js";
import { createRng } from "../../generator.js";
import { composeBlockDimSpec } from "../../mods.js";

const powerLevels = {
  "math-log-intro": [1, 5, 6],
  "math-log-use": [11, 21],
  "math-log-analysis": [3063, 3064],
  "math-towers-intro": [980, 981]
};

const drawInputs = {
  "math-chance-intro": [[27, 2, 6, 16], [28, 2, 6, 16]],
  "math-chance-use": [[27, 2, 6, 64], [27, 4, 4, 64]],
  "math-chance-analysis": [[27, 2, 6, 16], [27, 2, 6, 128], [28, 2, 6, 128]]
};
const catalog = [{ kind: "generator", id: "g1" }, { kind: "generator", id: "g2" }, { kind: "catalog-recipe", id: "r1" }];

function drawCounts([seed, generator, recipe, count]) {
  const random = createRng(seed);
  const results = { g1: 0, g2: 0, r1: 0 };
  for (let i = 0; i < count; i++) {
    const { id } = pickRandomGameplayGeneration(random, catalog, { generator, recipe });
    results[id]++;
  }
  return [count, results.g1, results.g2, results.r1, (recipe / (generator + recipe)) * 100];
}

const dimensions = [{ id: "a", baseLevel: 1 }, { id: "b", baseLevel: 101 }];
const levels = [[10, 20, 20], [10, 12], [8, 18, 20]];
const [blocks1, blocks2, blocks3] = levels.map(list => list.map(level => ({ level })));

function power(level, lessonId) {
  const { log10 } = calculateCombatPower(level);
  if (lessonId === "math-towers-intro") return [formatPower(log10), formatPower(log10, "manoku"), Math.floor(log10) + 1];
  if (lessonId === "math-log-analysis") return [log10, formatPower(log10), Number.isFinite(10 ** log10)];
  return [formatPower(log10), formatPower(log10, "arrow"), log10];
}

const cases = {
  "math-towers-use": [
    () => { const value = ((2 ** 2) ** 2) ** 2; return [value, formatPower(Math.log10(value), "tetrational")]; },
    () => { const value = 2 ** (2 ** (2 ** 2)); return [value, formatPower(Math.log10(value), "tetrational")]; }
  ],
  "math-towers-analysis": [
    () => [formatPower(Math.log10(100), "tetrational"), Math.log10(100), 3],
    () => { const log10 = 65536 * Math.log10(2); return [formatPower(log10, "tetrational"), log10, Math.floor(log10) + 1]; }
  ],
  "math-combinations-intro": [0, 1].map(middle => () => [
    composeBlockDimSpec(dimensions[0], blocks1[1], blocks2[middle], blocks3[1]).level,
    composeBlockDimSpec(dimensions[0], blocks1[1], blocks2[middle], blocks3[1], 2).level
  ]),
  "math-combinations-use": [
    () => [blocks1.length, blocks2.length, blocks3.length, blocks1.length * blocks2.length * blocks3.length]
  ],
  "math-combinations-analysis": [0, 0.75].map(ticket => () => {
    const { matchedLevel, difference } = matchBlockDimLevel({ playerLevel: 50, dimensions, blocks1, blocks2, blocks3, rng: () => ticket });
    return [matchedLevel, difference, Math.abs(difference)];
  })
};

export function mathComparison(id) {
  if (Object.hasOwn(powerLevels, id)) return powerLevels[id].map(level => () => power(level, id));
  if (Object.hasOwn(drawInputs, id)) return drawInputs[id].map(input => () => drawCounts(input));
  return Object.hasOwn(cases, id) ? cases[id] : null;
}
