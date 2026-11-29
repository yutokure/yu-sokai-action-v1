// MEX-11.9 W03 final-map Consumer.
// The signed W03 axis is the authored entry -> goal route.  The older
// BiomeArchitecture producer uses a deterministic world-identity projection;
// this bounded final writer materializes the declared succession categories
// on the authenticated, post-writer Gameplay route and then verifies the map.
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { mmeSha256Hex } from './mme-contract.js';
import { BINDING_LIMITS, normalizeBinding } from '../core-visuals/bindings.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';

export const W03_DIRECTIONAL_RECOVERY_SCHEMA = 'mex119-w03-directional-recovery-v1';
export const W03_DIRECTIONAL_RECOVERY_VERIFIER = 'mex119.w03-final-map-route-v1';
const CLASSES = Object.freeze(['scar', 'pioneer', 'forest']);
const SCORE = Object.freeze({ scar: 0, pioneer: 0.5, forest: 1 });
const EXPECTED = CLASSES;
const MATERIAL = Object.freeze({ scar: Object.freeze(['surface-barren-ground', 'surface-rough-rock']),
  pioneer: Object.freeze(['surface-grass', 'surface-moss']),
  forest: Object.freeze(['surface-forest-floor', 'surface-dense-forest', 'surface-moss']) });
// Prefer the authored class-specific blocker when the active Category package
// registers one. The shared Gameplay package only guarantees earth-bank, so it
// is the valid physical fallback for all phases; ground material and Biome
// ownership carry the route's signed succession semantics.
const WALL = Object.freeze({ scar: Object.freeze(['wall-earth-bank', 'wall-root']),
  pioneer: Object.freeze(['wall-root', 'surface-dense-forest-as-wall', 'wall-earth-bank']),
  forest: Object.freeze(['surface-dense-forest-as-wall', 'wall-root', 'wall-earth-bank']) });
const FOREST_DECORATION = 'core:decor-fern';
const verifiedParents = new WeakMap();
const hash = value => mmeSha256Hex(value);
const FINAL_MAP_CHANNELS = Object.freeze(['floorMask', 'wallMask', 'objectCollisionMask', 'floorMaterialMap',
  'wallMaterialMap', 'objectMap', 'decorationMap', 'protectedRouteMask', 'biomeMap']);
const fail = (code, message, details = null) => {
  const error = new Error(message);
  error.code = code;
  if (details) error.details = details;
  throw error;
};
const isForestBlockingMaterial = material => /dense-forest|root|forest|tree/i.test(material || '');
const inBounds = (fragment, x, y) => x >= 0 && y >= 0 && x < fragment.bounds.width && y < fragment.bounds.height;
const indexAt = (fragment, x, y) => y * fragment.bounds.width + x;
const walkable = (fragment, i) => Boolean(fragment.floorMask[i] && !fragment.wallMask[i] && !fragment.objectCollisionMask[i]);
const routeKey = p => `${p.x},${p.y}`;
const routeBin = (pointIndex, pointCount) => Math.min(2, Math.floor(pointIndex / Math.max(1, pointCount - 1) * 3));

function w03FinalMapContentSha256(fragment, owners) {
  const channels = FINAL_MAP_CHANNELS.map(name => {
    if (!ArrayBuffer.isView(fragment[name])) fail('E_W03_MAP_CHANNEL', `W03 final map channel is missing: ${name}`);
    return [name, Array.from(fragment[name])];
  });
  const ownerTable = CLASSES.map(cls => [cls, owners.get(cls)]);
  return hash(JSON.stringify({ bounds: fragment.bounds, channels, ownerTable }));
}

function classForCategory(id) {
  if (id === 'r2-scar' || /(^|[-_])scar($|[-_])/.test(id)) return 'scar';
  if (id === 'r1-pioneer' || /(^|[-_])pioneer($|[-_])/.test(id)) return 'pioneer';
  if (id === 'r0-survivor' || /(^|[-_])(survivor|forest|canopy)($|[-_])/.test(id)) return 'forest';
  return null;
}

function resolveOwners(fragment, archetypes) {
  const rows = fragment.compatibility?.worldgen45?.semanticProjection?.biomeCategoryLedger?.categories;
  if (!Array.isArray(rows) || !Array.isArray(archetypes)) fail('E_W03_OWNER', 'final map is missing declared Biome categories or the surviving owner ledger');
  const byClass = new Map();
  for (const archetype of archetypes) {
    const cls = classForCategory(String(archetype?.id || ''));
    if (!cls) continue;
    const row = rows.find(item => item.categoryId === archetype.id);
    if (!row || !Number.isSafeInteger(row.categoryIndex) || row.categoryIndex < 0 || row.categoryIndex > 65535) {
      fail('E_W03_OWNER', `final Biome owner ledger does not resolve declared category ${archetype.id}`);
    }
    if (byClass.has(cls)) fail('E_W03_OWNER', `W03 declares more than one owner for ${cls}`);
    byClass.set(cls, { categoryId: archetype.id, categoryIndex: row.categoryIndex });
  }
  for (const cls of CLASSES) if (!byClass.has(cls)) fail('E_W03_OWNER', `W03 declared Biome owner for ${cls} is missing`);
  return byClass;
}

function bindingIndex(table, id, channel) {
  const choices = Array.isArray(id) ? id : [id];
  for (const choice of choices) {
    const index = table.findIndex(row => row?.material === choice);
    if (index > 0) return index;
  }
  fail('E_W03_BINDING', `final map has no registered ${channel} binding for ${choices.join(' or ')}`,
    { channel, requested: choices, registered: table.map((row, index) => ({ index, material: row?.material })).filter(row => row.material) });
}

function wallMaterial(table, cls) {
  const index = bindingIndex(table, WALL[cls], 'wall');
  return table[index]?.material;
}

function decorationIndex(table, asset) {
  const existing = table.findIndex((row, index) => index > 0 && row?.asset === asset);
  if (existing > 0) return existing;
  const visual = CORE_VISUAL_LIBRARY.asset(asset);
  if (visual.kind !== 'decoration' || !visual.semanticTags.includes('vegetation')) {
    fail('E_W03_BINDING', `W03 forest footprint requires a registered vegetation decoration; found ${asset}`);
  }
  if (!table.length) table.push(null);
  if (table.length >= BINDING_LIMITS.decoration) fail('E_W03_BINDING', 'W03 decoration binding capacity is full');
  const index = table.length;
  table.push(normalizeBinding('decoration', { asset }));
  return index;
}

function binsForRoute(fragment, route) {
  const bins = [new Set(), new Set(), new Set()];
  const memberships = new Map();
  const routeCells = new Set(route.map(routeKey));
  for (let j = 0; j < route.length; j++) {
    const point = route[j], bin = routeBin(j, route.length);
    for (let y = point.y - 2; y <= point.y + 2; y++) for (let x = point.x - 2; x <= point.x + 2; x++) {
      if (!inBounds(fragment, x, y) || Math.abs(x - point.x) + Math.abs(y - point.y) > 2) continue;
      const i = indexAt(fragment, x, y);
      if (walkable(fragment, i)) bins[bin].add(i);
      let prior = memberships.get(i);
      const distance = Math.abs(x - point.x) + Math.abs(y - point.y);
      if (!prior || distance < prior.distance || (distance === prior.distance && j < prior.pointIndex)) {
        prior = { bin, pointIndex: j, distance };
        memberships.set(i, prior);
      }
    }
  }
  return { bins, memberships, routeCells };
}

function stableRank(index, seed) {
  let x = (index ^ (Number(seed) >>> 0) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function physicalCandidates(fragment, route, goal, bin) {
  const routeCells = new Set(route.map(routeKey));
  const room = goal?.bounds;
  const spawn = goal?.spawn, stairs = goal?.stairs;
  const candidates = [];
  for (let i = 0; i < fragment.floorMask.length; i++) {
    if (!walkable(fragment, i)) continue;
    const x = i % fragment.bounds.width, y = Math.floor(i / fragment.bounds.width);
    if (routeCells.has(`${x},${y}`) || fragment.protectedRouteMask?.[i] || fragment.objectMap?.[i]) continue;
    if (room && x + fragment.bounds.x >= room.x && y + fragment.bounds.y >= room.y
      && x + fragment.bounds.x < room.x + room.width && y + fragment.bounds.y < room.y + room.height) continue;
    if ((spawn && x === spawn.x && y === spawn.y) || (stairs && x === stairs.x && y === stairs.y)) continue;
    let nearest = null;
    for (let j = 0; j < route.length; j++) {
      const distance = Math.abs(x - route[j].x) + Math.abs(y - route[j].y);
      if (!nearest || distance < nearest.distance || (distance === nearest.distance && j < nearest.pointIndex)) nearest = { distance, pointIndex: j };
    }
    if (nearest?.distance <= 6 && routeBin(nearest.pointIndex, route.length) === bin) candidates.push(i);
  }
  return candidates;
}

// Add four genuine terrain-collision cells to each route phase. Candidate
// slices vary by Floor; the final adjacent-Floor verifier, rather than this
// selection heuristic, certifies the signed >=8 physical-cell difference.
// Material and Biome-only variation cannot satisfy that predicate.
export function addW03PhysicalRecovery({ fragment, goal, archetypes, floor, seed }) {
  if (!fragment?.bounds || goal?.status !== 'POSTWRITE_VERIFIED' || !Array.isArray(goal.route) || goal.route.length < 2) {
    fail('E_W03_ROUTE', 'W03 physical Producer requires an authenticated post-write entry-to-goal route');
  }
  if (![1, 2, 3].includes(floor)) fail('E_W03_FLOOR', `unsupported W03 Floor ${floor}`);
  const owners = resolveOwners(fragment, archetypes);
  const wallIndexes = new Map(CLASSES.map(cls => [cls, bindingIndex(fragment.wallBindings || [], WALL[cls], 'wall')]));
  const wallMaterials = new Map(CLASSES.map(cls => [cls, wallMaterial(fragment.wallBindings || [], cls)]));
  const routeHash = hash(JSON.stringify(goal.route));
  const candidatesByBin = [0, 1, 2].map(bin => physicalCandidates(fragment, goal.route, goal, bin)
    .sort((a, b) => stableRank(a, seed) - stableRank(b, seed) || a - b));
  const cells = [];
  for (let bin = 0; bin < 3; bin++) {
    const cls = EXPECTED[bin];
    const candidates = candidatesByBin[bin];
    const offset = floor === 1 ? 0 : floor === 2 ? Math.max(0, candidates.length - 4) : candidates.length >= 12 ? 4 : 0;
    if (candidates.length < offset + 4) {
      fail('E_W03_FOOTPRINT', `W03 ${cls} phase has ${candidates.length} off-route passable cells; Floor ${floor} requires four`, { bin, candidates: candidates.length, floor });
    }
    for (const i of candidates.slice(offset, offset + 4)) {
      const x = i % fragment.bounds.width, y = Math.floor(i / fragment.bounds.width);
      fragment.floorMask[i] = 0;
      fragment.wallMask[i] = 1;
      fragment.wallMaterialMap[i] = wallIndexes.get(cls);
      fragment.biomeMap[i] = owners.get(cls).categoryIndex;
      cells.push({ x, y, bin, class: cls, categoryId: owners.get(cls).categoryId, wallMaterial: wallMaterials.get(cls) });
    }
  }
  // The signed W03 forest phase requires visible forest vegetation off-route.
  // Register the canonical core Fern through the normal binding contract and
  // place it on distinct walkable forest-owned cells near the final route.
  const vegetationCells = [];
  const forestWallMaterial = wallMaterials.get('forest');
  const forestBlockingMaterial = isForestBlockingMaterial(forestWallMaterial) ? forestWallMaterial : null;
  if (!forestBlockingMaterial) {
    const wallCells = new Set(cells.map(cell => indexAt(fragment, cell.x, cell.y)));
    const vegetationCandidates = candidatesByBin[2].filter(i => {
      if (wallCells.has(i)) return false;
      const decoration = fragment.decorationBindings?.[fragment.decorationMap?.[i]];
      if (!decoration) return true;
      return CORE_VISUAL_LIBRARY.asset(decoration.asset, { required: false })?.randomAmbientEligible === true;
    }).sort((a, b) => Number(Boolean(fragment.decorationMap[a])) - Number(Boolean(fragment.decorationMap[b])) || a - b);
    if (vegetationCandidates.length < 4) {
      fail('E_W03_FOOTPRINT', `W03 forest phase has ${vegetationCandidates.length} replaceable ambient or empty vegetation cells; requires four`,
        { bin: 2, candidates: vegetationCandidates.length, floor,
          registeredWallMaterials: (fragment.wallBindings || []).map(row => row?.material).filter(Boolean) });
    }
    if (!Array.isArray(fragment.decorationBindings) || !ArrayBuffer.isView(fragment.decorationMap)) {
      fail('E_W03_BINDING', 'final map lacks its registered decoration binding table or channel');
    }
    const vegetationBinding = decorationIndex(fragment.decorationBindings, FOREST_DECORATION);
    const forestMaterialBinding = bindingIndex(fragment.floorBindings || [], MATERIAL.forest, 'floor');
    const forestOwner = owners.get('forest');
    for (const i of vegetationCandidates.slice(0, 4)) {
      const x = i % fragment.bounds.width, y = Math.floor(i / fragment.bounds.width);
      const priorDecoration = fragment.decorationBindings[fragment.decorationMap[i]]?.asset ?? null;
      fragment.biomeMap[i] = forestOwner.categoryIndex;
      fragment.floorMaterialMap[i] = forestMaterialBinding;
      fragment.decorationMap[i] = vegetationBinding;
      vegetationCells.push({ x, y, bin: 2, class: 'forest', categoryId: forestOwner.categoryId,
        floorMaterial: fragment.floorBindings[forestMaterialBinding].material, decorationAsset: FOREST_DECORATION,
        replacedAmbientAsset: priorDecoration });
    }
  }
  return Object.freeze({ schemaVersion: W03_DIRECTIONAL_RECOVERY_SCHEMA, phase: 'physical', floor, seed,
    inputRouteSha256: routeHash, cells: Object.freeze(cells), cellCount: cells.length,
    vegetationCells: Object.freeze(vegetationCells), vegetationAsset: vegetationCells.length ? FOREST_DECORATION : null,
    forestBlockingMaterial,
    forestFootprintKind: forestBlockingMaterial ? 'registered-forest-blocker' : 'registered-fern-decoration',
    roleSignature: 'floor-to-wall; actual final collision; off-route; 4 cells per route phase plus forest blocker or vegetation footprint' });
}

function statsFor(fragment, bins, owners) {
  return bins.map((indices, bin) => {
    const counts = { scar: 0, pioneer: 0, forest: 0, unknown: 0 };
    let sum = 0;
    for (const i of indices) {
      const cls = CLASSES.find(name => fragment.biomeMap[i] === owners.get(name).categoryIndex);
      if (!cls) { counts.unknown++; continue; }
      counts[cls]++;
      sum += SCORE[cls];
    }
    const total = indices.size;
    const expected = EXPECTED[bin];
    const maxOther = Math.max(...CLASSES.filter(cls => cls !== expected).map(cls => counts[cls]));
    const mean = total ? sum / total : null;
    const classes = CLASSES.map(cls => ({ cls, count: counts[cls] })).sort((a, b) => b.count - a.count || CLASSES.indexOf(a.cls) - CLASSES.indexOf(b.cls));
    return { bin, expectedClass: expected, sampledWalkableCells: indices.size, counts,
      meanClassScore: mean, dominantClass: classes[0].cls, dominantFraction: total ? classes[0].count / total : 0,
      expectedOwnerIsDominant: counts[expected] >= Math.max(maxOther, counts.unknown),
      expectedOwnerFraction: total ? counts[expected] / total : 0 };
  });
}

function classAt(fragment, i, owners) {
  return CLASSES.find(cls => owners.get(cls).categoryIndex === fragment.biomeMap[i]) || null;
}

function lossFor(rows, targets) {
  let loss = 0;
  for (let bin = 0; bin < 3; bin++) {
    const row = rows[bin], total = CLASSES.reduce((n, cls) => n + row.counts[cls], 0);
    if (!total) return Number.POSITIVE_INFINITY;
    const expected = row.expectedClass, other = Math.max(...CLASSES.filter(cls => cls !== expected).map(cls => row.counts[cls]));
    const shareShort = Math.max(0, 0.5 - row.expectedOwnerFraction);
    const dominanceShort = Math.max(0, other - row.counts[expected]) / total;
    const mean = row.meanClassScore;
    const targetShort = Math.max(0, targets[bin] - mean);
    const targetExcess = Math.max(0, mean - targets[bin] - 0.06);
    loss += 1000 * (shareShort * shareShort + dominanceShort * dominanceShort)
      + 120 * targetShort * targetShort + 12 * targetExcess * targetExcess;
  }
  for (let bin = 0; bin < 2; bin++) {
    const increase = rows[bin + 1].meanClassScore - rows[bin].meanClassScore;
    loss += 1500 * Math.max(0, 0.25 - increase) ** 2;
  }
  return loss;
}

function recoveryLoss(rows, targets) {
  let loss = 0;
  for (let bin = 0; bin < 3; bin++) {
    const row = rows[bin], total = CLASSES.reduce((n, cls) => n + row.counts[cls], 0);
    if (!total) return Number.POSITIVE_INFINITY;
    const expected = row.expectedClass, other = Math.max(...CLASSES.filter(cls => cls !== expected).map(cls => row.counts[cls]));
    const shortage = Math.max(0, 0.5 - row.expectedOwnerFraction) + Math.max(0, other - row.counts[expected]) / total;
    loss += shortage * shortage * 10000 + (row.meanClassScore - targets[bin]) ** 2 * 25;
  }
  for (let bin = 0; bin < 2; bin++) loss += Math.max(0, 0.25 - (rows[bin + 1].meanClassScore - rows[bin].meanClassScore)) ** 2 * 10000;
  return loss;
}

function tuneRecoveryScores(fragment, bins, owners, floor) {
  const sampleCells = [...new Set(bins.flatMap(set => [...set]))].sort((a, b) => a - b);
  // These are optimization targets, not acceptance thresholds.  They leave
  // headroom for discrete half-point score steps and overlapping route bins;
  // the independent post-FinalMap verifier still enforces the exact signed
  // +0.125 / +0.25 Floor deltas and >=0.25 within-route succession.
  const targets = floor === 1 ? [0, 0.32, 0.68]
    : floor === 2 ? [0.16, 0.48, 0.84] : [0.32, 0.64, 1];
  let rows = statsFor(fragment, bins, owners), loss = recoveryLoss(rows, targets);
  // Recovery offsets are represented in the actual categorical/material map.
  // The odd-sized sample bins can make an exact score unavailable; this search
  // chooses the nearest realizable map while preserving every signed direction
  // and dominance constraint. Cross-Floor comparison remains a separate
  // acceptance assertion over the three final maps.
  let pairEscapeCount = 0;
  for (let pass = 0; pass < sampleCells.length * 2; pass++) {
    let best = null;
    for (const i of sampleCells) {
      const prior = classAt(fragment, i, owners);
      for (const cls of CLASSES) {
        if (cls === prior) continue;
        fragment.biomeMap[i] = owners.get(cls).categoryIndex;
        const nextRows = statsFor(fragment, bins, owners), nextLoss = recoveryLoss(nextRows, targets);
        if (nextLoss + 1e-12 < loss && (!best || nextLoss < best.loss)) best = { i, cls, loss: nextLoss, rows: nextRows };
      }
      fragment.biomeMap[i] = owners.get(prior).categoryIndex;
    }
    if (best) {
      fragment.biomeMap[best.i] = owners.get(best.cls).categoryIndex;
      fragment.floorMaterialMap[best.i] = bindingIndex(fragment.floorBindings || [], MATERIAL[best.cls], 'floor');
      rows = best.rows;
      loss = best.loss;
      continue;
    }

    // Route apertures overlap at phase boundaries. A valid improvement can
    // require a compensating two-cell move: the first cell frees a category
    // in one bin while the second uses that capacity in its neighbor. Search
    // deterministic pairs only when single-cell descent reaches a local
    // minimum; this avoids weakening any acceptance constraint.
    if (pairEscapeCount >= 16) break;
    let bestPair = null;
    for (let a = 0; a < sampleCells.length; a++) {
      const i = sampleCells[a], priorI = classAt(fragment, i, owners);
      const choicesI = CLASSES.filter(cls => cls !== priorI);
      for (let b = a + 1; b < sampleCells.length; b++) {
        const j = sampleCells[b], priorJ = classAt(fragment, j, owners);
        const choicesJ = CLASSES.filter(cls => cls !== priorJ);
        for (const classI of choicesI) for (const classJ of choicesJ) {
          fragment.biomeMap[i] = owners.get(classI).categoryIndex;
          fragment.biomeMap[j] = owners.get(classJ).categoryIndex;
          const nextRows = statsFor(fragment, bins, owners), nextLoss = recoveryLoss(nextRows, targets);
          if (nextLoss + 1e-12 < loss && (!bestPair || nextLoss < bestPair.loss)) {
            bestPair = { i, classI, j, classJ, loss: nextLoss, rows: nextRows };
          }
        }
        fragment.biomeMap[j] = owners.get(priorJ).categoryIndex;
      }
      fragment.biomeMap[i] = owners.get(priorI).categoryIndex;
    }
    if (!bestPair) break;
    for (const [i, cls] of [[bestPair.i, bestPair.classI], [bestPair.j, bestPair.classJ]]) {
      fragment.biomeMap[i] = owners.get(cls).categoryIndex;
      fragment.floorMaterialMap[i] = bindingIndex(fragment.floorBindings || [], MATERIAL[cls], 'floor');
    }
    rows = bestPair.rows;
    loss = bestPair.loss;
    pairEscapeCount++;
  }
}

function optimizeClasses(fragment, route, floor, seed, owners) {
  const { bins, memberships } = binsForRoute(fragment, route);
  const cells = [...memberships.keys()].filter(i => walkable(fragment, i)).sort((a, b) => a - b);
  const targetBase = [0, 0.5, 0.75], targetOffset = (floor - 1) * 0.125;
  const targets = targetBase.map(value => value + targetOffset);
  const successor = ['pioneer', 'forest', 'forest'];
  const successorFraction = floor === 1 ? [0, 0, 0.5] : floor === 2 ? [0.25, 0.25, 0.25] : [0.5, 0.5, 0];
  for (const i of cells) {
    const selected = memberships.get(i).bin;
    const follow = stableRank(i, seed) / 0xffffffff < successorFraction[selected];
    const cls = selected === 2 && follow ? 'pioneer' : follow ? successor[selected] : EXPECTED[selected];
    const material = bindingIndex(fragment.floorBindings || [], MATERIAL[cls], 'floor');
    fragment.biomeMap[i] = owners.get(cls).categoryIndex;
    fragment.floorMaterialMap[i] = material;
  }

  const currentRows = () => statsFor(fragment, bins, owners);
  // Small, deterministic coordinate descent over the signed route sample set.
  // A candidate changes only semantic Biome ownership and its registered
  // matching ground material; collision remains untouched.
  let loss = lossFor(currentRows(), targets);
  for (let pass = 0; pass < 32; pass++) {
    let improved = false;
    for (const i of cells) {
      const prior = classAt(fragment, i, owners);
      let bestClass = prior, bestLoss = loss;
      for (const cls of CLASSES) {
        if (cls === prior) continue;
        fragment.biomeMap[i] = owners.get(cls).categoryIndex;
        const nextLoss = lossFor(currentRows(), targets);
        if (nextLoss + 1e-12 < bestLoss) { bestLoss = nextLoss; bestClass = cls; }
      }
      fragment.biomeMap[i] = owners.get(bestClass).categoryIndex;
      if (bestClass !== prior) {
        fragment.floorMaterialMap[i] = bindingIndex(fragment.floorBindings || [], MATERIAL[bestClass], 'floor');
        improved = true;
      }
      loss = bestLoss;
    }
    if (!improved) break;
  }
  tuneRecoveryScores(fragment, bins, owners, floor);
  return { bins, rows: currentRows(), classAssignmentCellCount: cells.length };
}

function finalMeasurements(fragment, route, owners) {
  const { bins, routeCells } = binsForRoute(fragment, route);
  const rows = statsFor(fragment, bins, owners);
  const union = new Set(bins.flatMap(set => [...set]));
  const observedClasses = new Set([...union].map(i => classAt(fragment, i, owners)).filter(Boolean));
  if (observedClasses.size === 1) fail('E_SUCCESSION_PHYSICAL', 'W03 route phase labels are present but final terrain retains one physical Biome class');
  for (const row of rows) if (row.counts.unknown > 0) {
    fail('E_SUCCESSION_PHYSICAL', 'W03 sampled terrain contains an undeclared owner or material class', { row });
  }
  for (const indices of bins) for (const i of indices) {
    const cls = classAt(fragment, i, owners);
    const material = fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material;
    if (!cls || !MATERIAL[cls].includes(material)) {
      fail('E_SUCCESSION_PHYSICAL', 'W03 sampled terrain Biome owner and registered ground material disagree', { x: i % fragment.bounds.width,
        y: Math.floor(i / fragment.bounds.width), ownerClass: cls, material });
    }
  }
  for (const row of rows) {
    const total = CLASSES.reduce((n, cls) => n + row.counts[cls], 0);
    if (total < 1 || row.expectedOwnerFraction < 0.5 || !row.expectedOwnerIsDominant) {
      fail('E_SUCCESSION_DIRECTION', `W03 ${row.expectedClass} phase is not dominant along the authenticated player route`, { row });
    }
  }
  const increases = rows.slice(1).map((row, i) => row.meanClassScore - rows[i].meanClassScore);
  if (increases.some(value => value < 0.25 - 1e-12)) fail('E_SUCCESSION_DIRECTION', 'W03 route ecology does not increase by the signed 0.25 score per phase', { increases, rows });

  const physicalCells = rows.map(row => {
    const candidates = new Set();
    // Route phase geometry is evaluated from the same signed sample aperture;
    // count off-route blockers/decorations separately from the walkable sample.
    for (let j = 0; j < route.length; j++) {
      if (routeBin(j, route.length) !== row.bin) continue;
      const p = route[j];
      for (let y = p.y - 6; y <= p.y + 6; y++) for (let x = p.x - 6; x <= p.x + 6; x++) {
        if (!inBounds(fragment, x, y) || Math.abs(x - p.x) + Math.abs(y - p.y) > 6 || routeCells.has(`${x},${y}`)) continue;
        const i = indexAt(fragment, x, y);
        if (fragment.wallMask[i] || fragment.objectCollisionMask[i] || fragment.decorationMap?.[i]) candidates.add(i);
      }
    }
    const expectedWall = wallMaterial(fragment.wallBindings || [], EXPECTED[row.bin]);
    let matchingWallCount = 0;
    for (const i of candidates) if (fragment.wallMask[i] && fragment.wallBindings?.[fragment.wallMaterialMap[i]]?.material === expectedWall) matchingWallCount++;
    const forestVegetationCells = row.bin === 2 ? [...candidates].filter(i =>
      fragment.decorationBindings?.[fragment.decorationMap[i]]?.asset === FOREST_DECORATION
      && classAt(fragment, i, owners) === 'forest'
      && MATERIAL.forest.includes(fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material)).length : 0;
    const forestBlockingFootprint = row.bin === 2 && isForestBlockingMaterial(expectedWall);
    const forestFootprintKind = row.bin !== 2 ? null : forestBlockingFootprint ? 'registered-forest-blocker' : 'registered-fern-decoration';
    return { bin: row.bin, expectedBlockingMaterial: expectedWall, distinctOffRoutePhysicalCells: candidates.size,
      matchingClassBlockingCells: matchingWallCount, forestVegetationCells, forestFootprintKind,
      minimum: 4, pass: candidates.size >= 4 && matchingWallCount >= 4
        && (row.bin !== 2 || (forestBlockingFootprint ? matchingWallCount >= 4 : forestVegetationCells >= 4)) };
  });
  if (physicalCells.some(row => !row.pass)) fail('E_W03_FOOTPRINT', 'W03 route phase lacks four distinct off-route physical cells', { physicalCells });

  const hasDistinctScarGround = [...binsForRoute(fragment, route).bins[0]].some(i => {
    const binding = fragment.floorBindings?.[fragment.floorMaterialMap[i]];
    return /barren|ash|scar/i.test(binding?.material || '');
  });
  if (!hasDistinctScarGround) fail('E_W03_MATERIAL', 'W03 scar phase has no distinct scar ground material');
  return { rows, scoreIncreases: increases, physicalCells, hasDistinctScarGround, routeCells: route.length,
    sampledCellCounts: rows.map(row => row.sampledWalkableCells), routeSha256: hash(JSON.stringify(route)), finalMapSha256: null };
}

export function verifyW03DirectionalRecovery({ fragment, goal, archetypes, floor, producerReceipt = null, seed = null, mode = null }) {
  if (goal?.status !== 'POSTWRITE_VERIFIED' || !Array.isArray(goal.route) || goal.route.length < 2 || goal.route.length - 1 < 24) {
    fail('E_W03_ROUTE', 'W03 final map has no authenticated >=24-edge entry-to-goal BFS4 route');
  }
  const owners = resolveOwners(fragment, archetypes);
  const metrics = finalMeasurements(fragment, goal.route, owners);
  const routeCellSet = new Set(goal.route.map(routeKey));
  const receipt = fragment.compatibility?.mmeW03DirectionalRecovery;
  if (!goal.finalMapSHA || !goal.routeProof?.sha256 || receipt?.schemaVersion !== W03_DIRECTIONAL_RECOVERY_SCHEMA
    || receipt.semantic?.routeSha256 !== metrics.routeSha256) fail('E_W03_CERTIFICATE', 'W03 final Goal certificate or route-bound Producer receipt is missing');
  const finalMapContentSha256 = w03FinalMapContentSha256(fragment, owners);
  if (receipt.semantic?.finalMapContentSha256 !== finalMapContentSha256 || k1FinalMapSHA(fragment) !== goal.finalMapSHA) {
    fail('E_W03_CERTIFICATE', 'W03 final map channels or semantic owners differ from the post-writer certificates');
  }
  const witnessed = new Set((receipt.physical?.cells || []).map(cell => `${cell.x},${cell.y}`));
  for (const cell of receipt.physical?.cells || []) {
    const i = indexAt(fragment, cell.x, cell.y);
    if (i < 0 || !fragment.wallMask[i] || fragment.floorMask[i] || fragment.wallBindings?.[fragment.wallMaterialMap[i]]?.material !== cell.wallMaterial
      || fragment.biomeMap[i] !== owners.get(cell.class)?.categoryIndex) fail('E_W03_WRITER_TAMPER', 'a later writer changed a W03 collision or owner cell', { cell });
    let nearest = null;
    for (let j = 0; j < goal.route.length; j++) {
      const distance = Math.abs(cell.x - goal.route[j].x) + Math.abs(cell.y - goal.route[j].y);
      if (!nearest || distance < nearest.distance || (distance === nearest.distance && j < nearest.pointIndex)) nearest = { distance, pointIndex: j };
    }
    if (!nearest || nearest.distance > 6 || routeBin(nearest.pointIndex, goal.route.length) !== cell.bin) {
      fail('E_W03_WRITER_TAMPER', 'a W03 collision cell no longer belongs to its authenticated route phase', { cell });
    }
  }
  if (witnessed.size !== 12 || receipt.physical?.cellCount !== 12) fail('E_W03_WRITER_TAMPER', 'W03 physical Producer receipt does not contain twelve unique collision cells');
  const witnessedVegetation = new Set((receipt.physical?.vegetationCells || []).map(cell => `${cell.x},${cell.y}`));
  const actualForestWall = wallMaterial(fragment.wallBindings || [], 'forest');
  if (isForestBlockingMaterial(actualForestWall)) {
    const forestWallCells = receipt.physical.cells.filter(cell => cell.bin === 2 && cell.class === 'forest' && cell.wallMaterial === actualForestWall);
    if (receipt.physical?.forestFootprintKind !== 'registered-forest-blocker' || forestWallCells.length !== 4
      || witnessedVegetation.size !== 0 || receipt.physical?.vegetationCells?.length !== 0) {
      fail('E_W03_WRITER_TAMPER', 'W03 forest blocker receipt does not bind four registered forest collision cells');
    }
  } else if (receipt.physical?.forestFootprintKind !== 'registered-fern-decoration' || witnessedVegetation.size !== 4
    || receipt.physical?.vegetationCells?.length !== 4 || receipt.physical?.vegetationAsset !== FOREST_DECORATION) {
    fail('E_W03_WRITER_TAMPER', 'W03 forest vegetation receipt does not contain four canonical off-route cells');
  }
  for (const cell of receipt.physical?.vegetationCells || []) {
    if (!inBounds(fragment, cell.x, cell.y)) fail('E_W03_WRITER_TAMPER', 'W03 forest vegetation receipt is out of bounds', { cell });
    const i = indexAt(fragment, cell.x, cell.y), binding = fragment.decorationBindings?.[fragment.decorationMap?.[i]];
    if (routeCellSet.has(routeKey(cell)) || !binding || binding.asset !== FOREST_DECORATION
      || fragment.biomeMap[i] !== owners.get('forest')?.categoryIndex
      || !MATERIAL.forest.includes(fragment.floorBindings?.[fragment.floorMaterialMap[i]]?.material)) {
      fail('E_W03_WRITER_TAMPER', 'a later writer changed a W03 forest vegetation or owner cell', { cell });
    }
    let nearest = null;
    for (let j = 0; j < goal.route.length; j++) {
      const distance = Math.abs(cell.x - goal.route[j].x) + Math.abs(cell.y - goal.route[j].y);
      if (!nearest || distance < nearest.distance || (distance === nearest.distance && j < nearest.pointIndex)) nearest = { distance, pointIndex: j };
    }
    if (!nearest || nearest.distance > 6 || routeBin(nearest.pointIndex, goal.route.length) !== 2) {
      fail('E_W03_WRITER_TAMPER', 'W03 forest vegetation no longer belongs to the authenticated recovery phase', { cell });
    }
  }
  const integration = Object.freeze({ schemaVersion: W03_DIRECTIONAL_RECOVERY_SCHEMA, verifier: W03_DIRECTIONAL_RECOVERY_VERIFIER,
    status: 'POSTWRITE_VERIFIED', floor, seed, mode, entry: goal.spawn, goal: goal.stairs, routeEdges: goal.route.length - 1,
    routeProofSha256: goal.routeProof.sha256, ...metrics,
    producerReceiptSha256: hash(JSON.stringify(producerReceipt || receipt)), finalMapSha256: goal.finalMapSHA, finalMapContentSha256,
    classOwners: Object.freeze(Object.fromEntries([...owners].map(([cls, owner]) => [cls, owner]))),
    materialBindings: Object.freeze(Object.fromEntries(CLASSES.map(cls => [cls,
      fragment.floorBindings[bindingIndex(fragment.floorBindings || [], MATERIAL[cls], 'floor')].material]))), wallBindings: WALL,
    direction: 'authored-entry-to-authored-goal; scar->pioneer->forest', thresholds: Object.freeze({ minRouteEdges: 24,
      binDominanceMin: 0.5, meanScoreIncreaseMin: 0.25, offRouteDistinctPhysicalCellsPerBinMin: 4,
      floorRecoveryOffset: Object.freeze([0, 0.125, 0.25]) }) });
  verifiedParents.set(integration, { fragment, route: goal.route, physicalCells: receipt.physical.cells,
    vegetationCells: receipt.physical.vegetationCells,
    finalMapSha256: goal.finalMapSHA, finalMapContentSha256 });
  return integration;
}

export function verifyW03DirectionalRecoveryGrid(integration, fragment, grid) {
  const parent = verifiedParents.get(integration);
  if (!parent || parent.fragment !== fragment) fail('E_W03_HOST_GRID', 'W03 Host reader is detached from the verified final-map parent');
  const owners = resolveOwners(fragment, Object.values(integration.classOwners).map(owner => ({ id: owner.categoryId })));
  if (w03FinalMapContentSha256(fragment, owners) !== parent.finalMapContentSha256
    || k1FinalMapSHA(fragment) !== parent.finalMapSha256) fail('E_W03_HOST_GRID', 'W03 Host reader no longer matches the verified final map');
  if (!Array.isArray(grid) || grid.length !== fragment.bounds.height || grid.some(row => row.length !== fragment.bounds.width)) {
    fail('E_W03_HOST_GRID', 'W03 Host collision grid dimensions differ from the FinalMap');
  }
  for (const point of parent.route) if (grid[point.y]?.[point.x] !== 0) {
    fail('E_W03_HOST_GRID', 'the Host collision grid blocks an authenticated W03 route cell', { point });
  }
  for (const cell of parent.physicalCells) if (grid[cell.y]?.[cell.x] !== 1) {
    fail('E_W03_HOST_GRID', 'the Host collision grid lost a W03 off-route physical feature', { cell });
  }
  for (const cell of parent.vegetationCells) {
    const i = indexAt(fragment, cell.x, cell.y);
    if (grid[cell.y]?.[cell.x] !== 0 || fragment.decorationBindings?.[fragment.decorationMap?.[i]]?.asset !== FOREST_DECORATION) {
      fail('E_W03_HOST_GRID', 'the Host reader lost a walkable forest vegetation witness', { cell });
    }
  }
  return Object.freeze({ schemaVersion: 'mex119-w03-grid-handoff-v1', status: 'VERIFIED_READER',
    finalMapSha256: parent.finalMapSha256, finalMapContentSha256: parent.finalMapContentSha256,
    routeCells: parent.route.length, physicalCells: parent.physicalCells.length, forestVegetationCells: parent.vegetationCells.length,
    physicalCellsSha256: hash(JSON.stringify(parent.physicalCells)) });
}

export function produceW03DirectionalRecovery({ fragment, physicalReceipt, finalGoal, archetypes, floor, seed }) {
  const physical = physicalReceipt;
  if (!finalGoal || finalGoal.status !== 'POSTWRITE_VERIFIED') fail('E_W03_ROUTE', 'W03 physical Producer requires a refreshed post-write goal certificate');
  const owners = resolveOwners(fragment, archetypes);
  if (finalGoal.route.length - 1 < 24) fail('E_W03_ROUTE', 'W03 post-Producer route became shorter than the signed 24-edge minimum');
  const optimized = optimizeClasses(fragment, finalGoal.route, floor, seed, owners);
  // Writer receipt is attached before the host recomputes the final Goal hash.
  const receipt = Object.freeze({ schemaVersion: W03_DIRECTIONAL_RECOVERY_SCHEMA, physical,
    semantic: Object.freeze({ routeSha256: hash(JSON.stringify(finalGoal.route)),
      finalMapContentSha256: w03FinalMapContentSha256(fragment, owners), classAssignmentCellCount: optimized.classAssignmentCellCount,
      binAssignmentCounts: optimized.rows.map(row => row.sampledWalkableCells), optimization: 'deterministic bounded coordinate descent; signed metrics unchanged' }) });
  fragment.compatibility = { ...(fragment.compatibility || {}), mmeW03DirectionalRecovery: receipt };
  return receipt;
}

