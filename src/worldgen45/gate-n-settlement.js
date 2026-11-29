import { combineSeed } from "../mods3/hash.js";
import { analyzeWorldFloorRegion, cellClearanceAt, cellDegreeAt } from "../worldgen3/connectivity-validator.js";

const PLAYABLE_SETTLEMENTS = new Set([
  "worldgen45-showcase:world-04-watershed-mosaic",
  "worldgen45-showcase:world-12-disturbance-mosaic",
  "worldgen45-showcase:world-16-hybrid-field"
]);
const CLIMATE_GRID = "worldgen45-showcase:world-01-climate-grid";
const CLIMATE_GRID_SETTLEMENTS = new Set([CLIMATE_GRID, "worldgen45-showcase:world-17-climate-grid-chunked"]);
const SITE_ORDER = ["capital", "harbor", "village", "outpost"];
const SETTLEMENT_DEFINITION = "gate-n-playable-settlements-v1";
const CLIMATE_GRID_SETTLEMENT_DEFINITION = "gate-n-climate-grid-settlements-v3";
const MAX_ROAD_DISTANCE = 78;

function roadDistances(land, width, start) {
  const distance = new Int32Array(land.length).fill(-1);
  const queue = [start];
  distance[start] = 0;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const next of [current - width, current - 1, current + 1, current + width]) {
      // The playable mask has a closed border, so every queued cell has all four neighbors.
      if (!land[next] || distance[next] !== -1) continue;
      distance[next] = distance[current] + 1;
      if (distance[next] < MAX_ROAD_DISTANCE) queue.push(next);
    }
  }
  return distance;
}

function roleFit(role, candidate, selected) {
  const { waterEdges, degree, clearance, inland, elevation } = candidate;
  if (role === "capital") return 5 * clearance + 2 * Math.min(inland, 8) + degree;
  if (role === "harbor") return degree * 2 + waterEdges - Math.abs(selected[0] - 20) * 0.3;
  if (role === "village") return 4 * clearance + 2 * degree
    - Math.abs(selected[0] - selected[1]) * 0.8;
  return 4 * elevation + 2 * waterEdges + Math.min(...selected) * 0.55;
}

export function gateNSettlementIntent(root, { bounds, sampler, seed, includeClimateGrid = false }) {
  const climateGrid = includeClimateGrid && CLIMATE_GRID_SETTLEMENTS.has(root.id);
  if (!climateGrid && !PLAYABLE_SETTLEMENTS.has(root.id)) return null;
  // The fixed and chunked showcases share a single climate-grid geography.
  const seedIdentity = climateGrid ? CLIMATE_GRID : root.id;
  const { x, y, width, height } = bounds;
  const { data, interiorDistances, elevationBasis } = sampler.materialize(bounds).value;
  const land = new Uint8Array(data.length);
  const indexOf = (wx, wy) => (wy - y) * width + wx - x;
  for (let row = 1; row < height - 1; row++) {
    const start = row * width + 1;
    land.set(data.subarray(start, start + width - 2), start);
  }

  const analysis = analyzeWorldFloorRegion({
    peekCollisionAt: (wx, wy) => land[indexOf(wx, wy)] ? 0 : 1
  }, bounds);
  const candidates = analysis.cells.map(cell => {
    const index = indexOf(cell.x, cell.y);
    const localX = cell.x - x, localY = cell.y - y;
    const waterEdges = [index - width, index - 1, index + 1, index + width]
      .filter(neighbor => data[neighbor] === 0).length;
    return { ...cell, index, waterEdges,
      degree: cellDegreeAt(land, width, height, localX, localY),
      clearance: cellClearanceAt(land, width, height, localX, localY, 4),
      inland: interiorDistances[index], elevation: elevationBasis[index]
    };
  });

  const distances = [];
  const anchorByRole = new Map(root.settlementIntent.anchors.map(anchor => [anchor.role, anchor]));
  const anchors = [];
  for (const role of SITE_ORDER) {
    const authored = anchorByRole.get(role);
    let best = null;
    let bestScore = -Infinity;
    for (const candidate of candidates) {
      if (role === "harbor" && !candidate.waterEdges) continue;
      const walking = distances.map(field => field[candidate.index]);
      if (walking.some(distance => distance <= 0)) continue;
      const clearancePenalty = walking.some(distance => distance < 7) ? 100 : 0;
      const preferred = Math.abs(candidate.x - authored.x) + Math.abs(candidate.y - authored.y);
      const variation = combineSeed(seed, seedIdentity, role, candidate.index) / 0x100000000;
      const score = roleFit(role, candidate, walking) - clearancePenalty - preferred * 0.24 + variation * 1.4;
      if (!best || score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    if (!best) throw new Error(`Gate N ${root.id}: ${role} をつなぐ陸路を配置できません`);
    anchors.push({ ...authored, x: best.x, y: best.y });
    if (role !== "outpost") distances.push(roadDistances(land, width, best.index));
  }
  return {
    type: "settlement-intent",
    definitionHash: climateGrid ? CLIMATE_GRID_SETTLEMENT_DEFINITION : SETTLEMENT_DEFINITION,
    bounds,
    anchors
  };
}

const SITE_PRESENTATION = Object.freeze({
  capital: { material: "surface-polished-stone", asset: "core:obstacle-knight-statue" },
  harbor: { material: "surface-wood-floor", asset: "core:obstacle-crate-stack" },
  village: { material: "surface-cobblestone", asset: "core:obstacle-bench" },
  outpost: { material: "surface-gravel", asset: "core:obstacle-stone-lantern" }
});
const CARDINAL = [[0, -1], [-1, 0], [1, 0], [0, 1]];

export function isGateNSettlementIntent(resourceId, intent) {
  return (PLAYABLE_SETTLEMENTS.has(resourceId) && intent?.definitionHash === SETTLEMENT_DEFINITION)
    || (CLIMATE_GRID_SETTLEMENTS.has(resourceId) && intent?.definitionHash === CLIMATE_GRID_SETTLEMENT_DEFINITION);
}

export function gateNSettlementSite(anchor, { isWater, isRoad }) {
  const style = SITE_PRESENTATION[anchor.role];
  if (!style) return null;
  const at = (dx, dy) => ({ x: anchor.x + dx, y: anchor.y + dy });
  const cells = [];
  if (anchor.role === "harbor" || anchor.role === "village") {
    const neighbor = anchor.role === "harbor" ? isWater : isRoad;
    const [dx, dy] = CARDINAL.find(([x, y]) => neighbor(at(x, y))) || CARDINAL[0];
    // The berth follows the shore. The village apron opens onto the road.
    for (let depth = 0; depth <= 1; depth++) for (let side = -1; side <= 1; side++) {
      cells.push(at(-depth * dx + side * dy, -depth * dy - side * dx));
    }
  } else {
    const extent = anchor.role === "capital" ? 2 : 1;
    for (let dy = -extent; dy <= extent; dy++) for (let dx = -extent; dx <= extent; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= extent) cells.push(at(dx, dy));
    }
  }
  return { ...style, cells };
}
