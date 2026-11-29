import { combineSeed, hashTypedArray, stableStringify } from "../mods3/hash.js";
import { createTypedValue } from "./types.js";

// Keep open sea and small offshore outcrops. Only the showcase worlds whose
// critical route crosses neighboring islands receive this playfield overlay.
const CROSSING_POLICIES = new Map([
  ["worldgen45-showcase:world-02-altitude-bands", { limit: 2, waterGap: 18 }],
  ["worldgen45-showcase:world-03-moisture-gradient", { limit: 4, waterGap: 11 }],
  ["worldgen45-showcase:world-14-linear-succession", { limit: 2, waterGap: 18 }],
  ["worldgen45-showcase:world-15-settlement-gradient", { limit: 4, waterGap: 11 }]
]);

function neighbors(index, width, height) {
  const x = index % width;
  const y = Math.floor(index / width);
  const adjacent = [];
  if (x > 1) adjacent.push(index - 1);
  if (x < width - 2) adjacent.push(index + 1);
  if (y > 1) adjacent.push(index - width);
  if (y < height - 2) adjacent.push(index + width);
  return adjacent;
}

function landComponents(landMask, width, height) {
  const labels = new Int32Array(landMask.length).fill(-1);
  const components = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const start = y * width + x;
    if (!landMask[start] || labels[start] >= 0) continue;
    const label = components.length;
    const cells = [start];
    labels[start] = label;
    for (let head = 0; head < cells.length; head++) {
      for (const next of neighbors(cells[head], width, height)) {
        if (!landMask[next] || labels[next] >= 0) continue;
        labels[next] = label;
        cells.push(next);
      }
    }
    components.push(cells);
  }
  return { labels, components };
}

function bestCrossing(source, crossings, labels, components, joined, formalLandMask, bounds, policy, baseSize) {
  const { width, height } = bounds;
  const distance = new Int32Array(formalLandMask.length).fill(-1);
  const predecessor = new Int32Array(formalLandMask.length).fill(-1);
  const queue = [...source];
  for (const cell of source) distance[cell] = 0;
  const minimumIslandSize = Math.max(16, Math.ceil(baseSize * .22));
  let best = null;
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const gap = distance[current];
    for (const next of neighbors(current, width, height)) {
      if (distance[next] >= 0) continue;
      const island = labels[next];
      if (island >= 0) {
        if (joined.has(island) || components[island].length < minimumIslandSize || gap === 0) continue;
        const score = gap - 2 * components[island].length / baseSize;
        if (!best || score < best.score) best = { island, landing: next, lastWater: current, score };
      } else if (!formalLandMask[next] && !crossings.has(next) && gap < policy.waterGap) {
        distance[next] = gap + 1;
        predecessor[next] = current;
        queue.push(next);
      }
    }
  }
  if (!best) return null;
  const path = [best.landing];
  for (let cell = best.lastWater; cell >= 0; cell = predecessor[cell]) path.push(cell);
  return { island: best.island, path };
}

// Returns row-major indices for the four-connected approaches and spans.
// Mask channels are borrowed read-only; formal ridges are never crossed.
export function buildGateNIslandCrossings(resourceId, bounds, landMask, formalLandMask = landMask) {
  const crossings = new Set();
  const policy = CROSSING_POLICIES.get(resourceId);
  const { width, height } = bounds;
  const area = width * height;
  if (!policy || !landMask || landMask.length !== area || formalLandMask?.length !== area) return crossings;
  const { labels, components } = landComponents(landMask, width, height);
  if (components.length < 2) return crossings;
  let primary = 0;
  for (let i = 1; i < components.length; i++) {
    if (components[i].length > components[primary].length) primary = i;
  }
  const joined = new Set([primary]);
  const source = [...components[primary]];
  const baseSize = source.length;
  for (let i = 0; i < policy.limit && joined.size < components.length; i++) {
    const bridge = bestCrossing(source, crossings, labels, components, joined, formalLandMask, bounds, policy, baseSize);
    if (!bridge) break;
    joined.add(bridge.island);
    for (const cell of components[bridge.island]) source.push(cell);
    for (const cell of bridge.path) crossings.add(cell);
  }
  return crossings;
}

const ARCHIPELAGO_APPROACH = Object.freeze({
  macroKind: "archipelago", feature: "island-causeway", gap: 13, links: 3, approach: 2, existingCauseways: true
});

const CONTINENTAL_SHOWCASES = new Set([
  "worldgen45-showcase:world-01-climate-grid",
  "worldgen45-showcase:world-13-radial-ecology",
  "worldgen45-showcase:world-17-climate-grid-chunked"
]);
export const GATE_N_MAJOR_CONTINENTAL_REGION_CELLS = 96;

export function hasGateNContinentalShores(resourceId) {
  return CONTINENTAL_SHOWCASES.has(resourceId);
}

const CONTINENTAL_SHELF = Object.freeze({
  macroKind: "continental", feature: "shore-bridge", gap: 16, links: 3, approach: 3,
  destinationSize: GATE_N_MAJOR_CONTINENTAL_REGION_CELLS, shelfDepth: 6
});

const EXPLORATION_POLICIES = new Map([
  ["worldgen45-showcase:world-03-moisture-gradient", ARCHIPELAGO_APPROACH],
  ["worldgen45-showcase:world-06-patch-mosaic", {
    macroKind: "fractured-continent", feature: "fracture-pass", gap: 11, links: 7, approach: 2
  }],
  ["worldgen45-showcase:world-09-river-corridor", {
    macroKind: "rifted-world", feature: "river-bridge", gap: 10, links: 2, approach: 3
  }],
  ["worldgen45-showcase:world-12-disturbance-mosaic", {
    macroKind: "noise-islands", feature: "island-causeway", gap: 13, links: 4, approach: 2
  }],
  ["worldgen45-showcase:world-15-settlement-gradient", ARCHIPELAGO_APPROACH]
]);

function shortestSpans(source, components, labels, policy, terrain) {
  const { land, elevation, coastDistance, distanceToRiver, distanceToValley, width, height } = terrain;
  const distance = new Int32Array(land.length).fill(-1);
  const predecessor = new Int32Array(land.length).fill(-1);
  const queue = components[source].filter(index => land[index]);
  for (const index of components[source]) distance[index] = 0;
  const spans = new Map();

  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const gap = distance[index];
    for (const next of neighbors(index, width, height)) {
      if (distance[next] >= 0) continue;
      const target = labels[next];
      if (target >= 0) {
        if (gap === 0 || !land[next]) continue;
        const cells = [next];
        for (let cell = index; cell >= 0; cell = predecessor[cell]) cells.push(cell);
        cells.reverse();
        const [from] = cells;
        let cost = gap;
        if (policy.feature === "fracture-pass") {
          // Pick a high, narrow saddle within the continental fissure. K1
          // valley access and average saddle elevation break length ties.
          const elevationSum = cells.slice(1, -1).reduce((sum, cell) => sum + elevation[cell], 0);
          cost += 2 * (1 - elevationSum / gap)
            + ((distanceToValley?.[from] || 0) + (distanceToValley?.[next] || 0)) * 0.05;
        } else if (policy.feature === "river-bridge") {
          // Favor short transverse spans near the K1 river banks. The rift
          // interior has the Macro elevation signature of a real gorge.
          const inland = Math.min(from % width, next % width, width - 1 - from % width, width - 1 - next % width);
          cost += ((distanceToRiver?.[from] || 0) + (distanceToRiver?.[next] || 0)) * 0.18
            + Math.max(0, 8 - inland) * 0.35;
        } else {
          // Offshore approaches should follow the shelf where possible.
          cost += cells.slice(1, -1).reduce((sum, cell) => sum + coastDistance[cell], 0) * 0.08;
        }
        if (!spans.has(target) || cost < spans.get(target).cost) spans.set(target, { target, cells, cost, gap });
        continue;
      }
      if (land[next] || gap >= policy.gap) continue;
      if (policy.feature === "fracture-pass" && (elevation[next] <= .28 || distanceToRiver?.[next] === 0)) continue;
      if (policy.feature === "river-bridge" && elevation[next] < .45) continue;
      // Continental crossings follow the near-shore shelf and never cut across deep open sea.
      if (policy.shelfDepth && coastDistance[next] > policy.shelfDepth) continue;
      distance[next] = gap + 1;
      predecessor[next] = index;
      queue.push(next);
    }
  }
  return spans;
}

function inlandApproach(bank, span, labels, terrain, length) {
  const { width, height, land, elevation, coastDistance } = terrain;
  const cells = [];
  const island = labels[bank];
  const inwardX = bank % width - span % width;
  const inwardY = Math.floor(bank / width) - Math.floor(span / width);
  let current = bank;
  for (let offset = 0; offset < length; offset++) {
    let best = -1;
    let bestScore = -Infinity;
    for (const next of neighbors(current, width, height)) {
      if (labels[next] !== island || !land[next] || next === bank || cells.includes(next)) continue;
      const dx = next % width - current % width;
      const dy = Math.floor(next / width) - Math.floor(current / width);
      const score = coastDistance[next] + dx * inwardX + dy * inwardY - 2 * Math.abs(elevation[next] - elevation[current]);
      if (score <= bestScore) continue;
      best = next;
      bestScore = score;
    }
    if (best < 0) break;
    cells.push(best);
    current = best;
  }
  return cells;
}

function explorationSpans(bounds, policy, macro, primary, existingRoute, oldCauseways, anchors) {
  const { width, height } = bounds;
  const land = macro.data;
  const passable = Uint8Array.from(land, (value, index) =>
    existingRoute[index] || (value && !primary?.ridgeMask?.[index]) ? 1 : 0);
  for (const index of oldCauseways) passable[index] = 1;
  const { labels, components } = landComponents(passable, width, height);
  if (components.length < 2) return [];
  const ordered = components.map((_, i) => i).sort((a, b) => components[b].length - components[a].length);
  const [main] = ordered;
  const islands = policy.feature === "island-causeway";
  const destinationSize = policy.destinationSize ?? (islands
    ? Math.max(policy.existingCauseways ? 96 : 48, Math.ceil(components[main].length * .12))
    : 16);
  const required = new Set();
  for (const anchor of anchors) {
    const x = anchor.x - bounds.x;
    const y = anchor.y - bounds.y;
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const component = labels[y * width + x];
    if (component >= 0 && component !== main) required.add(component);
  }
  const destinations = ordered.filter(index => index !== main && (required.has(index) || components[index].length >= destinationSize));
  if (!destinations.length) return [];
  destinations.sort((a, b) => Number(required.has(b)) - Number(required.has(a)));
  const candidates = ordered.filter(index => required.has(index) || components[index].length >= (islands ? 3 : 2));
  const terrain = {
    width, height, land, elevation: macro.elevationBasis, coastDistance: macro.coastDistances,
    distanceToRiver: primary?.distanceToRiver, distanceToValley: primary?.distanceToValley
  };

  // Short-span graph over actual cardinal land parcels. Islets may serve as
  // intermediate landings but do not trigger crossings of their own.
  const pending = new Set(candidates);
  const paths = new Map([[main, { cost: 0, gap: 0, edges: [] }]]);
  while (pending.size) {
    let closest = null;
    for (const candidate of pending) {
      if (paths.has(candidate) && (closest === null || paths.get(candidate).cost < paths.get(closest).cost)) closest = candidate;
    }
    if (closest === null) break;
    pending.delete(closest);
    const previous = paths.get(closest);
    if (previous.edges.length === policy.links) continue;
    for (const span of shortestSpans(closest, components, labels, policy, terrain).values()) {
      if (!pending.has(span.target)) continue;
      const cost = previous.cost + span.cost + 3;
      const gap = previous.gap + span.gap;
      if (islands && gap > 24) continue;
      if (paths.has(span.target) && paths.get(span.target).cost <= cost) continue;
      paths.set(span.target, { cost, gap, edges: [...previous.edges, span] });
    }
  }

  const selected = new Set();
  for (const component of destinations) {
    if (!paths.has(component)) continue;
    const { edges } = paths.get(component);
    if (new Set([...selected, ...edges]).size > policy.links) continue;
    for (const edge of edges) selected.add(edge);
  }
  return [...selected].map(({ cells }) => {
    const head = inlandApproach(cells[0], cells[1], labels, terrain, policy.approach);
    const tail = inlandApproach(cells.at(-1), cells.at(-2), labels, terrain, policy.approach);
    return [...head.reverse(), ...cells, ...tail];
  });
}

/** Compose additional playable routes into the selected K2 stage, before cropping and projection. */
export function materializeGateNExplorationCrossings(resourceId, bounds, landmassSnapshot, primarySnapshots, secondarySnapshots,
  settlementIntent, { connectContinentalShores = false } = {}) {
  const policy = connectContinentalShores && hasGateNContinentalShores(resourceId)
    ? CONTINENTAL_SHELF : EXPLORATION_POLICIES.get(resourceId);
  if (!policy) return secondarySnapshots;
  const macro = landmassSnapshot.value;
  if (macro.kind !== policy.macroKind) return secondarySnapshots;
  const primary = Object.values(primarySnapshots)[0]?.value;
  const [id, snapshot] = Object.entries(secondarySnapshots)[0] || [];
  if (!snapshot) return secondarySnapshots;
  const payload = snapshot.value;
  const rasterData = payload.raster.data;
  const capacity = (payload.preflight?.maxFeatures ?? policy.links + payload.count) - payload.count;
  if (capacity < 1) return secondarySnapshots;
  const oldCauseways = policy.existingCauseways ? buildGateNIslandCrossings(resourceId, bounds, macro.data) : [];
  const paths = explorationSpans(bounds, { ...policy, links: Math.min(policy.links, capacity) }, macro, primary,
    rasterData, oldCauseways, settlementIntent?.anchors ?? []);
  if (!paths.length) return secondarySnapshots;

  const data = rasterData.slice();
  const featureHashes = { ...payload.featureHashes };
  const crossings = paths.map((path, n) => {
    const featureId = `gate-n-${policy.feature}-${n + 1}`;
    for (const cell of path) data[cell] = 1;
    const points = path.map(index => ({ x: bounds.x + index % bounds.width, y: bounds.y + Math.floor(index / bounds.width) }));
    const hash = `gate-n-crossing-${combineSeed(featureId, stableStringify(points)).toString(16).padStart(8, "0")}`;
    featureHashes[featureId] = hash;
    return { id: featureId, canonicalFeatureId: featureId, canonicalFeatureHash: hash,
      gateNCrossing: policy.feature, points, length: points.length - 1 };
  });
  const items = [...payload.items, ...crossings];
  const materializedPlanHash = `gate-n-k2-${combineSeed(payload.materializedPlanHash, ...crossings.map(row => row.canonicalFeatureHash)).toString(16).padStart(8, "0")}`;
  const rasterHash = hashTypedArray("gate-n-k2-raster", data, combineSeed(materializedPlanHash));
  const raster = { ...payload.raster, data, rasterHash };
  const value = createTypedValue("feature-set", {
    ...payload, items, paths: items, count: items.length, featureHashes, materializedPlanHash, rasterHash,
    canonicalRaster: raster, raster
  });
  return { ...secondarySnapshots, [id]: value };
}
