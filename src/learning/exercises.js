import { calculateCombatPower, formatPower } from "../combat-power.js";
import { computeFlowField, generateMap, reachableCellCoverage } from "../generator.js";

export const powerExercises = Object.freeze({
  "power-intro": { levels: [71], formats: ["scientific", "comma", "manoku"], observed: ["71/scientific", "71/manoku"], answer: "billion" },
  "power-use": { levels: [70, 71, 101, 131], formats: ["scientific", "kmbt", "smartphone", "manoku", "log"],
    observed: ["70/scientific", "71/scientific", "71/kmbt"], answer: "one-b" },
  "power-analysis": { levels: [5100, 5101], formats: ["comma", "scientific"], observed: ["5100/comma", "5101/comma"], answer: "513" }
});

export function powerObservation(level, format) {
  const { log10 } = calculateCombatPower(level);
  return { level, display: formatPower(log10, format), digits: Math.floor(log10) + 1 };
}

export const mazeExercises = Object.freeze({
  "maze-intro": { seeds: [27, 27], answer: "same", choices: ["same", "changed", "count-only"] },
  "maze-use": { seeds: [27, 28], answer: "seed-27", choices: ["seed-27", "seed-28", "same-distance"] },
  "maze-analysis": { seeds: [], answer: "unreachable", choices: ["unreachable", "one", "two"] }
});

export function mazeObservation(seed) {
  const { grid } = generateMap({ width: 15, height: 15, type: "maze", seed });
  const start = { x: 1, y: 1 };
  const goal = { x: 13, y: 13 };
  return { grid, count: reachableCellCoverage(grid, start).cells.length, distance: computeFlowField(grid, goal)[start.y][start.x] };
}

export function diagonalObservation() {
  const grid = [[0, 1], [1, 0]];
  return { grid, count: reachableCellCoverage(grid, { x: 0, y: 0 }).cells.length, distance: computeFlowField(grid, { x: 1, y: 1 })[0][0] };
}
