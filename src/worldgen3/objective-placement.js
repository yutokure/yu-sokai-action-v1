// Gate C — Objective / spawn / exit placement (Findings 23-25).
//
// Design contract: work/gate-review/contracts/GATE-C-DESIGN-CONTRACT.md
// (C-CONN-5, C-OBJ-1, C-OBJ-2, C-SHARE-1).
//
// One canonical traversal: the playable region, the spawn distance field
// and accessibleCells derive from a single structured analysis
// (analyzeWorldFloorRegion) plus in-memory work over its region set. No
// second domain enumeration, no second snapshot, no per-cell generating
// reads. The distance field domain is exactly the returned accessibleCells
// set; a missing distance is an explicit failure, never a defaulted 0.
//
// Spawn (C-OBJ-1) is a quality-scored cell of the canonical region: local
// open area / clearance, corridor width and dead-end avoidance are
// first-class criteria while proximity to the objective centre stays the
// primary preference among qualifying cells. Selection relaxes along a
// documented ladder (chamber -> open -> connected -> legacy) and reports
// the tier that produced the spawn.
//
// Exit (C-OBJ-2) is a reachable far-field cell inside a declared distance
// band of the maximum spawn distance, so distance quality stays primary
// and room quality is secondary. Ties break by explicit coordinates.

import { analyzeWorldFloorRegion, assertAnalysisUsable, cellDegreeAt, cellClearanceAt, cellLocalAreaAt, CONNECTIVITY_CLEARANCE_CAP } from "./connectivity-validator.js";

// Maximum fraction of the maximum spawn distance the exit may give up in
// favour of room quality (C-OBJ-2: bandRatio <= 0.2). The exit band is
// distance(exit) >= maximumDistance - max(1, floor(maximumDistance * ratio)).
export const OBJECTIVE_EXIT_BAND_RATIO = 0.2;
// Spawn relaxation ladder, strict first (C-OBJ-1). chamber: clear room cell;
// open: reasonably open non-dead-end cell; connected: any non-dead-end cell
// of the canonical region; legacy: nearest-to-centre traversable cell (the
// pre-Gate-C guarantee, always exists for a non-empty region).
export const OBJECTIVE_SPAWN_TIERS = Object.freeze(["chamber", "open", "connected", "legacy"]);

function distanceSquared(left, right) {
  return (left.x - right.x) * (left.x - right.x) + (left.y - right.y) * (left.y - right.y);
}

function metricsForRegionGrid(grid, width, height, index) {
  var lx = index % width;
  var ly = Math.floor(index / width);
  var degree = cellDegreeAt(grid, width, height, lx, ly);
  var clearance = cellClearanceAt(grid, width, height, lx, ly, CONNECTIVITY_CLEARANCE_CAP);
  var localArea = cellLocalAreaAt(grid, width, height, lx, ly, 2);
  return { degree: degree, clearance: clearance, localArea: localArea, deadEnd: degree === 1 };
}

function spawnTierFor(metrics) {
  if (!metrics.deadEnd && metrics.clearance >= 2 && metrics.degree >= 3 && metrics.localArea >= 13) return "chamber";
  if (!metrics.deadEnd && metrics.clearance >= 1 && metrics.degree >= 2) return "open";
  if (!metrics.deadEnd) return "connected";
  return "legacy";
}

function tierRank(tier) {
  if (tier === "chamber") return 0;
  if (tier === "open") return 1;
  if (tier === "connected") return 2;
  return 3;
}

export function selectWorldObjectives(world, bounds, { snapshot = null } = {}) {
  if (!world || bounds === undefined || bounds === null) {
    if (!world || !(world.objectiveBounds || world.objectiveEnvelope)) throw new Error("Worldとobjective boundsが必要です");
    bounds = world.objectiveBounds || world.objectiveEnvelope;
  }
  // Single structured analysis: one ensure, one domain enumeration. Everything
  // below is in-memory over its region set (C-CONN-5).
  var analysis = analyzeWorldFloorRegion(world, bounds, { snapshot });
  // Empty region is class 5 (NO PLACEMENT POSSIBLE): the legacy explicit
  // error path. Small-but-nonempty regions fall through to the class 2
  // threshold diagnostic in assertAnalysisUsable.
  if (analysis.cells.length === 0) throw new Error("spawnまたはstairsを配置できません");
  assertAnalysisUsable(analysis);
  var domain = analysis.domain;
  var width = domain.width;
  var height = domain.height;
  var grid = new Uint8Array(width * height);
  var cellIndex = new Map();
  for (var i = 0; i < analysis.cells.length; i++) {
    var idx = (analysis.cells[i].y - domain.y) * width + (analysis.cells[i].x - domain.x);
    grid[idx] = 1;
    cellIndex.set(idx, i);
  }
  var center = { x: domain.x + (width - 1) / 2, y: domain.y + (height - 1) / 2 };
  // Spawn: best tier available, nearest to centre within the tier with
  // explicit coordinate tie-breaks. Deterministic pure function of
  // (world state, domain); independent of traversal order (C-OBJ-1).
  var bestTier = "legacy";
  var bestRank = 3;
  for (var si = 0; si < analysis.cells.length; si++) {
    var sIdx = (analysis.cells[si].y - domain.y) * width + (analysis.cells[si].x - domain.x);
    var rank = tierRank(spawnTierFor(metricsForRegionGrid(grid, width, height, sIdx)));
    if (rank < bestRank) {
      bestRank = rank;
      bestTier = OBJECTIVE_SPAWN_TIERS[rank];
    }
  }
  var spawn = null;
  var spawnScore = null;
  for (var ci = 0; ci < analysis.cells.length; ci++) {
    var cIdx = (analysis.cells[ci].y - domain.y) * width + (analysis.cells[ci].x - domain.x);
    if (spawnTierFor(metricsForRegionGrid(grid, width, height, cIdx)) !== bestTier) continue;
    var cell = analysis.cells[ci];
    var score = [distanceSquared(cell, center), cell.y, cell.x];
    if (spawn === null || score[0] < spawnScore[0] || (score[0] === spawnScore[0] && (score[1] < spawnScore[1] || (score[1] === spawnScore[1] && score[2] < spawnScore[2])))) {
      spawn = cell;
      spawnScore = score;
    }
  }
  if (spawn === null) throw new Error("spawnまたはstairsを配置できません");
  // Spawn distance field: one BFS over the canonical region from spawn. The
  // region is connected, so every accessible cell gets an exact distance and
  // the distance domain equals the accessible set (C-CONN-5).
  var spawnIdx = (spawn.y - domain.y) * width + (spawn.x - domain.x);
  var distances = new Int32Array(width * height).fill(-1);
  distances[spawnIdx] = 0;
  var queue = [spawnIdx];
  var maximumDistance = 0;
  for (var head = 0; head < queue.length; head++) {
    var current = queue[head];
    var cx = current % width;
    var cy = Math.floor(current / width);
    var nextDistance = distances[current] + 1;
    if (cx > 0 && grid[current - 1] && distances[current - 1] < 0) {
      distances[current - 1] = nextDistance;
      if (nextDistance > maximumDistance) maximumDistance = nextDistance;
      queue.push(current - 1);
    }
    if (cx + 1 < width && grid[current + 1] && distances[current + 1] < 0) {
      distances[current + 1] = nextDistance;
      if (nextDistance > maximumDistance) maximumDistance = nextDistance;
      queue.push(current + 1);
    }
    if (cy > 0 && grid[current - width] && distances[current - width] < 0) {
      distances[current - width] = nextDistance;
      if (nextDistance > maximumDistance) maximumDistance = nextDistance;
      queue.push(current - width);
    }
    if (cy + 1 < height && grid[current + width] && distances[current + width] < 0) {
      distances[current + width] = nextDistance;
      if (nextDistance > maximumDistance) maximumDistance = nextDistance;
      queue.push(current + width);
    }
  }
  if (queue.length !== analysis.cells.length) {
    throw new Error("connectivity: world contract violation (WORLD CONTRACT): distance field does not cover the canonical region (" + queue.length + "/" + analysis.cells.length + ")");
  }
  // Exit: far-field band first (distance primary), room quality secondary
  // within the band, explicit coordinate tie-breaks (C-OBJ-2).
  var bandFloor = maximumDistance - Math.max(1, Math.floor(maximumDistance * OBJECTIVE_EXIT_BAND_RATIO));
  var exit = null;
  var exitKey = null;
  for (var ei = 0; ei < analysis.cells.length; ei++) {
    var eCell = analysis.cells[ei];
    var eIdx = (eCell.y - domain.y) * width + (eCell.x - domain.x);
    var dist = distances[eIdx];
    if (dist < 0) throw new Error("connectivity: world contract violation (WORLD CONTRACT): missing distance for accessible cell x=" + eCell.x + " y=" + eCell.y);
    if (dist < bandFloor) continue;
    if (maximumDistance > 0 && dist <= 0) continue;
    var m = metricsForRegionGrid(grid, width, height, eIdx);
    // Distance is the primary objective.  Room quality only chooses among
    // candidates at the same far-field distance; putting it before `-dist`
    // silently turns the declared distance band into a quality-first policy.
    var key = [-dist, m.deadEnd ? 1 : 0, -m.clearance, -m.localArea, eCell.y, eCell.x];
    if (exit === null) {
      exit = eCell;
      exitKey = key;
      continue;
    }
    var better = false;
    for (var k = 0; k < key.length; k++) {
      if (key[k] < exitKey[k]) { better = true; break; }
      if (key[k] > exitKey[k]) break;
    }
    if (better) {
      exit = eCell;
      exitKey = key;
    }
  }
  if (exit === null) throw new Error("spawnまたはstairsを配置できません");
  var exitIdx = (exit.y - domain.y) * width + (exit.x - domain.x);
  var distance = distances[exitIdx];
  if (maximumDistance > 0 && !(distance > 0)) throw new Error("spawnまたはstairsを配置できません");
  return Object.freeze({
    spawn: Object.freeze({ x: spawn.x, y: spawn.y }),
    exit: Object.freeze({ x: exit.x, y: exit.y }),
    distance: distance,
    accessibleCells: Object.freeze(analysis.cells.map(function (cell) { return Object.freeze({ x: cell.x, y: cell.y }); })),
    spawnTier: bestTier,
    maximumDistance: maximumDistance
  });
}
