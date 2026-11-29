import { gameplayExperienceReport } from "../../src/worldgen45/gameplay-bridge.js";
import { comparisonPresentation, PRESENTATION_COMPARISON_V2 } from './presentation-comparison.mjs';
import { canonical, hash, measured, unavailable, ratio, neighbors, components, paths, edgeDisjointPaths } from "./metric-utils.mjs";

export const EXPLORATION_VERSION = "mme-exploration-descriptor-v3";
export const EXPLORATION_VERSION_V4 = "mme-exploration-descriptor-v4";
const HOST_NEUTRAL_BIOME = "host:neutral";
const missing = reason => unavailable("missing", reason);
const payload = value => value?.value || value;

function raster(source, bounds, key = "data") {
  if (!source) return null;
  const value = payload(source), b = value.bounds;
  if (!b || !["x", "y", "width", "height"].every(k => b[k] === bounds[k])
      || value[key]?.length !== bounds.width * bounds.height) throw new Error(`Metric raster ${key}: bounds/length mismatch`);
  const data = Array.from(value[key]);
  if (data.some(v => !Number.isFinite(v))) throw new Error(`Metric raster ${key}: non-finite value`);
  return data;
}

function graphMetrics(mask, bounds) {
  const groups = components(mask, bounds), degrees = mask.map((v, i) => v ? neighbors(i, bounds).filter(n => mask[n]).length : 0);
  const vertices = mask.reduce((sum, v) => sum + v, 0), edges = degrees.reduce((sum, v) => sum + v, 0) / 2;
  const visitedEdges = new Set(), corridorLengths = [];
  const key = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;
  const trace = (start, next) => {
    let previous = start, current = next, length = 1;
    visitedEdges.add(key(previous, current));
    while (degrees[current] === 2) {
      const onward = neighbors(current, bounds).find(n => mask[n] && n !== previous);
      if (visitedEdges.has(key(current, onward))) break;
      visitedEdges.add(key(current, onward));
      previous = current;
      current = onward;
      length++;
    }
    corridorLengths.push(length);
  };
  for (let i = 0; i < mask.length; i++) if (mask[i] && degrees[i] !== 2) {
    for (const n of neighbors(i, bounds)) if (mask[n] && !visitedEdges.has(key(i, n))) trace(i, n);
  }
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    for (const n of neighbors(i, bounds)) if (mask[n] && !visitedEdges.has(key(i, n))) trace(i, n);
  }
  // A chamber is a connected union of cells belonging to an entirely walkable 2x2 block.
  const chamberMask = new Uint8Array(mask.length);
  for (let y = 0; y + 1 < bounds.height; y++) for (let x = 0; x + 1 < bounds.width; x++) {
    const i = y * bounds.width + x, block = [i, i + 1, i + bounds.width, i + bounds.width + 1];
    if (block.every(n => mask[n])) for (const n of block) chamberMask[n] = 1;
  }
  return {
    vertices: measured(vertices), edges: measured(edges), loopRank: measured(edges - vertices + groups.length),
    componentSizes: measured(groups.map(g => g.length).sort((a, b) => a - b)),
    corridorEdgeLengths: measured(corridorLengths.sort((a, b) => a - b)),
    chamberCellSizes: measured(components(chamberMask, bounds).map(g => g.length).sort((a, b) => a - b))
  };
}

function categoryMetrics(data, mask, bounds) {
  const counts = new Map(), seen = new Uint8Array(mask.length);
  let total = 0, boundaryEdges = 0, regionCount = 0;
  for (let i = 0; i < data.length; i++) {
    if (!mask[i]) continue;
    total++;
    counts.set(data[i], (counts.get(data[i]) || 0) + 1);
    for (const next of neighbors(i, bounds)) if (next > i && mask[next] && data[next] !== data[i]) boundaryEdges++;
    if (seen[i]) continue;
    regionCount++;
    const queue = [i];
    seen[i] = 1;
    for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head], bounds)) {
      if (!mask[next] || seen[next] || data[next] !== data[i]) continue;
      seen[next] = 1;
      queue.push(next);
    }
  }
  return {
    diversity: measured(counts.size), entropyBits: total ? measured(-[...counts.values()].reduce((s, n) => s + n / total * Math.log2(n / total), 0))
      : unavailable("unmeasurable", "no-observed-cells"),
    boundaryEdges: measured(boundaryEdges), regionCount: measured(regionCount),
    occupancy: measured([...counts].sort(([a], [b]) => String(a).localeCompare(String(b), "en")).map(([category, cells]) => ({ category, cells, ratio: cells / total })))
  };
}

function indexOf(point, bounds) {
  if (!point || !Number.isSafeInteger(point.x) || !Number.isSafeInteger(point.y)) return -1;
  const x = point.x - bounds.x, y = point.y - bounds.y;
  return x >= 0 && y >= 0 && x < bounds.width && y < bounds.height ? y * bounds.width + x : -1;
}
const localPoint = (point, bounds) => point ? { x: point.x - bounds.x, y: point.y - bounds.y } : null;

function biomeCategories(assignment) {
  const value = payload(assignment);
  if (value?.categories === undefined || value.categories === null) {
    return { status: "missing", value: null, reason: "no-biome-category-authority", byIndex: null };
  }
  if (!Array.isArray(value.categories)) throw new Error("Invalid formal Biome categories");
  const byIndex = new Map();
  for (const [position, category] of value.categories.entries()) {
    const index = category?.index ?? position;
    if (!Number.isSafeInteger(index) || index < 0 || byIndex.has(index)) throw new Error("Invalid formal Biome category index");
    const identity = typeof category?.biome === "string" && category.biome.length ? category.biome
      : typeof category?.id === "string" && category.id.length ? category.id : null;
    byIndex.set(index, identity);
  }
  return { status: "measured", value: null, reason: null, byIndex };
}

function resolveBiomeRaster(values, categories, {
  missingReason,
  unresolvedReason,
  missingCategoryAuthorityReason = unresolvedReason,
  hostNeutralWithoutCategories = false
}) {
  if (values === null || values === undefined) return unavailable("missing", missingReason);
  const resolved = [];
  let unresolved = false;
  for (const value of values) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid Biome category value");
    const hasAuthority = categories.byIndex !== null;
    if (hasAuthority && categories.byIndex.has(value)) {
      const identity = categories.byIndex.get(value);
      if (typeof identity !== "string" || !identity.length) unresolved = true;
      else resolved.push(identity);
    } else if (hostNeutralWithoutCategories && value === 0 && (!hasAuthority || categories.byIndex.size === 0)) {
      resolved.push(HOST_NEUTRAL_BIOME);
    } else {
      unresolved = true;
    }
  }
  return unresolved ? unavailable("unmeasurable",
    categories.byIndex === null ? missingCategoryAuthorityReason : unresolvedReason) : measured(resolved);
}

function biomeFinalCells(projection, categories) {
  const counts = projection?.biomeFinalCellsByCategory;
  if (counts === null || counts === undefined) return unavailable("missing", "no-player-facing-biome-counts");
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw new Error("Invalid player-facing Biome category counts");
  const byBiome = new Map();
  let unresolved = false;
  for (const [key, count] of Object.entries(counts)) {
    if (!/^(0|[1-9]\d*)$/.test(key) || !Number.isSafeInteger(count) || count < 0) {
      throw new Error("Invalid player-facing Biome category/count");
    }
    const index = Number(key);
    const identity = categories.byIndex?.get(index);
    if (typeof identity !== "string" || !identity.length) { unresolved = true; continue; }
    byBiome.set(identity, (byBiome.get(identity) || 0) + count);
  }
  return unresolved ? unavailable("unmeasurable", categories.byIndex === null
    ? "no-formal-biome-category-authority" : "unresolved-player-facing-biome-category")
    : measured(Object.fromEntries([...byBiome].sort(([a], [b]) => a.localeCompare(b, "en"))));
}

function normalizeWatershedIds(source, bounds) {
  const ids = raster(source, bounds, "watershedIds");
  if (ids === null) return null;
  const labels = new Map();
  let nextLabel = 1;
  return ids.map(id => {
    if (!Number.isSafeInteger(id) || id < 0) throw new Error("Metric watershedIds must contain non-negative safe integers");
    if (id === 0) return 0;
    if (!labels.has(id)) labels.set(id, nextLabel++);
    return labels.get(id);
  });
}

function localGeometryPoint(point, bounds, path, { cell = false, includeMaximum = false } = {}) {
  if (!point || typeof point !== "object" || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error(`Feature geometry ${path}: non-finite coordinate`);
  }
  if (cell && (!Number.isSafeInteger(point.x) || !Number.isSafeInteger(point.y))) {
    throw new Error(`Feature geometry ${path}: river cells must use integer coordinates`);
  }
  const x = point.x - bounds.x, y = point.y - bounds.y;
  if (x < 0 || y < 0 || x > bounds.width - (includeMaximum ? 0 : 1) || y > bounds.height - (includeMaximum ? 0 : 1)) {
    throw new Error(`Feature geometry ${path}: point outside measurement bounds`);
  }
  return { x, y };
}

function normalizeFeatureItems(value, bounds) {
  const hasGeometryCollections = ["riverItems", "watershedItems", "ridgeItems", "valleyItems", "coastItems", "items", "paths"]
    .some(key => value[key] !== undefined) || value.riverNetwork !== undefined;
  if (!hasGeometryCollections) return [];
  const groups = [], aliases = [];
  const normalize = (items, source, defaultKind) => items.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error(`Feature geometry ${source}[${index}] must be an object`);
    const pointsKey = ["points", "coordinates", "path", "cells"].find(key => item[key] !== undefined);
    if (pointsKey && !Array.isArray(item[pointsKey])) throw new Error(`Feature geometry ${source}[${index}].${pointsKey} must be an array`);
    const itemKind = typeof item.kind === "string" ? item.kind : defaultKind;
    const points = pointsKey ? item[pointsKey].map((point, pointIndex) => localGeometryPoint(point, bounds,
      `${source}[${index}].${pointsKey}[${pointIndex}]`, { cell: itemKind === "river", includeMaximum: itemKind === "coast" })) : null;
    let itemBounds = null;
    if (item.bounds !== undefined) {
      const b = item.bounds;
      if (!b || !["x", "y", "width", "height"].every(key => Number.isSafeInteger(b[key])) || b.width < 1 || b.height < 1
          || b.x < bounds.x || b.y < bounds.y || b.x + b.width > bounds.x + bounds.width || b.y + b.height > bounds.y + bounds.height) {
        throw new Error(`Feature geometry ${source}[${index}].bounds is invalid or outside measurement bounds`);
      }
      itemBounds = { x: b.x - bounds.x, y: b.y - bounds.y, width: b.width, height: b.height };
    }
    const point = item.point === undefined ? null : localGeometryPoint(item.point, bounds, `${source}[${index}].point`, {
      includeMaximum: itemKind === "coast"
    });
    if ((!pointsKey || !points.length) && !itemBounds && !point) throw new Error(`Feature geometry ${source}[${index}] has no supported shape`);
    return { kind: itemKind,
      ...(pointsKey ? { points } : {}), ...(itemBounds ? { bounds: itemBounds } : {}), ...(point ? { point } : {}) };
  }).sort((a, b) => JSON.stringify(canonical(a)).localeCompare(JSON.stringify(canonical(b)), "en"));
  const addGroup = (key, kind) => {
    if (value[key] === undefined) return;
    if (!Array.isArray(value[key])) throw new Error(`Feature geometry ${key} must be an array`);
    groups.push(...normalize(value[key], key, kind));
  };
  for (const [key, kind] of [["riverItems", "river"], ["watershedItems", "watershed"], ["ridgeItems", "ridge"],
    ["valleyItems", "valley"], ["coastItems", "coast"]]) addGroup(key, kind);
  if (value.riverNetwork !== undefined) {
    if (!value.riverNetwork || typeof value.riverNetwork !== "object" || !Array.isArray(value.riverNetwork.paths)) {
      throw new Error("Feature geometry riverNetwork.paths must be an array");
    }
    const networkPaths = normalize(value.riverNetwork.paths, "riverNetwork.paths", "river");
    aliases.push(["riverNetwork.paths", networkPaths]);
    if (value.riverItems === undefined) groups.push(...networkPaths);
  }
  for (const key of ["items", "paths"]) if (value[key] !== undefined) {
    if (!Array.isArray(value[key])) throw new Error(`Feature geometry ${key} must be an array`);
    aliases.push([key, normalize(value[key], key, value.featureKind ?? value.kind ?? null)]);
  }
  if (aliases.length && value.items !== undefined && value.paths !== undefined
      && JSON.stringify(aliases.at(-2)[1]) !== JSON.stringify(aliases.at(-1)[1])) {
    throw new Error("Feature geometry aliases disagree: items and paths");
  }
  if (value.riverItems !== undefined && value.riverNetwork !== undefined) {
    const itemPaths = normalize(value.riverItems, "riverItems", "river");
    const networkPaths = aliases.find(([key]) => key === "riverNetwork.paths")[1];
    if (JSON.stringify(itemPaths) !== JSON.stringify(networkPaths)) throw new Error("Feature geometry aliases disagree: riverItems and riverNetwork.paths");
  }
  if (value.items !== undefined || value.paths !== undefined) {
    groups.push(...(value.items !== undefined ? aliases.find(([key]) => key === "items")[1] : aliases.find(([key]) => key === "paths")[1]));
  }
  if (!value.bounds || !["x", "y", "width", "height"].every(key => value.bounds[key] === bounds[key])) {
    throw new Error("Feature geometry bounds mismatch");
  }
  return groups.sort((a, b) => JSON.stringify(canonical(a)).localeCompare(JSON.stringify(canonical(b)), "en"));
}

function landmarkMetrics(rows, mask, bounds, spawn) {
  if (rows === null) return missing("no-landmark-evidence");
  const start = indexOf(spawn, bounds);
  if (start < 0 || !mask[start]) return unavailable("unmeasurable", "no-valid-spawn");
  const search = paths(mask, bounds, start);
  return measured(rows.map(row => {
    const target = indexOf(row.approachCell, bounds), distance = target < 0 ? -1 : search.distances[target];
    const path = [];
    if (distance >= 0) for (let n = target; n >= 0; n = search.parents[n]) path.push(n);
    path.reverse();
    const straight = target < 0 ? null : Math.hypot(target % bounds.width - start % bounds.width,
      Math.floor(target / bounds.width) - Math.floor(start / bounds.width));
    return {
      id: row.id, class: row.class, required: row.required === true,
      landmark: localPoint(row.landmarkCell, bounds), approach: localPoint(row.approachCell, bounds),
      distance: distance < 0 ? unavailable("unmeasurable", "unreachable-or-unplaced-approach") : measured(distance),
      directness: distance < 0 ? unavailable("unmeasurable", "unreachable-or-unplaced-approach")
        : distance === 0 ? unavailable("not_applicable", "coincident-endpoints") : measured(straight / distance),
      edgeDisjointPathCount: distance < 0 ? unavailable("unmeasurable", "unreachable-or-unplaced-approach")
        : edgeDisjointPaths(mask, bounds, start, target),
      path
    };
  }).sort((a, b) => a.id.localeCompare(b.id, "en")));
}

function routeRelations(landmarks) {
  if (landmarks.status !== "measured") return landmarks;
  const primary = landmarks.value.filter(r => r.class === "primary"), secondary = landmarks.value.filter(r => r.class === "secondary");
  if (!primary.length || !secondary.length) return unavailable("not_applicable", "primary-and-secondary-required");
  return measured(primary.flatMap(a => secondary.map(b => {
    if (a.distance.status !== "measured" || b.distance.status !== "measured") return {
      primary: a.id, secondary: b.id, relation: unavailable("unmeasurable", "unreachable-route")
    };
    const setA = new Set(a.path), setB = new Set(b.path), shared = b.path.filter(n => setA.has(n));
    let rejoins = 0, diverged = false;
    for (const n of b.path) {
      if (!setA.has(n)) diverged = true;
      else if (diverged) { rejoins++; diverged = false; }
    }
    return { primary: a.id, secondary: b.id, relation: measured({
      sharedCells: shared.length, overlapRatio: shared.length / new Set([...setA, ...setB]).size, rejoinCount: rejoins
    }) };
  })));
}

function visualCells(fragment) {
  return ["floor", "wall", "object", "decoration"].map(kind => {
    const table = fragment[`${kind}Bindings`] || [], map = fragment[`${kind === "floor" || kind === "wall" ? kind + "Material" : kind}Map`];
    const values = map ? Array.from(map, (slot, i) => {
      if (kind === "floor" && !fragment.floorMask[i] || kind === "wall" && !fragment.wallMask[i]) return null;
      if ((kind === "object" || kind === "decoration") && slot === 0) return null;
      return table[slot] ? JSON.stringify(canonical(table[slot])) : null;
    }) : null;
    if (!values) return null;
    const bindings = [...new Set(values.filter(v => v !== null))].sort();
    const codes = new Map(bindings.map((v, i) => [v, i]));
    return { bindings, cells: values.map(v => v === null ? -1 : codes.get(v)) };
  });
}

function featureContent(sources, bounds) {
  if (!sources) return null;
  return Object.values(sources).map(source => {
    const v = payload(source), result = { kind: v.featureKind ?? v.kind ?? null };
    for (const key of ["riverMask", "ridgeMask", "valleyMask", "coastMask", "watershedIds", "elevation"]) {
      if (v[key]) result[key] = key === "watershedIds" ? normalizeWatershedIds(v, bounds) : raster(v, bounds, key);
    }
    if (v.raster) result.raster = raster(v.raster, bounds);
    if (v.canonicalRaster) result.canonicalRaster = raster(v.canonicalRaster, bounds);
    // K1 envelope collections are producer aliases; normalize one geometry set and reject disagreement.
    // Materialized items are actual geometry; protectedConnectors are requests and excluded.
    result.items = normalizeFeatureItems(v, bounds);
    return result;
  }).sort((a, b) => JSON.stringify(canonical(a)).localeCompare(JSON.stringify(canonical(b)), "en"));
}

/** Build-time measurement of the final Fixed gameplay map, never a new acceptance evaluator. */
export function measureExploration(input, options = {}) {
  const world = input.world || input, fragment = world.fragment, bounds = fragment?.bounds;
  if (!bounds) throw new Error("Exploration metrics require a final MapFragment-backed world");
  const area = bounds.width * bounds.height;
  if (![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isSafeInteger)
      || bounds.width < 1 || bounds.height < 1 || !Number.isSafeInteger(area)) throw new Error("Invalid measurement bounds");
  for (const key of ["floorMask", "wallMask", "objectCollisionMask", "protectedRouteMask"]) {
    if (fragment[key]?.length !== area) throw new Error(`Missing or invalid ${key}`);
  }
  const mask = Uint8Array.from(fragment.floorMask, (v, i) => v && !fragment.wallMask[i] && !fragment.objectCollisionMask[i] ? 1 : 0);
  const view = options.geographyView || input.geographyView || null;
  const projection = input.semanticProjection || fragment.compatibility?.worldgen45?.semanticProjection || null;
  const evidence = options.landmarkEvidence || input.mmeLandmarkIntegration || null;
  if (evidence && (!["x", "y", "width", "height"].every(k => evidence.selectedBounds?.[k] === bounds[k]))) {
    throw new Error("Landmark evidence bounds mismatch");
  }
  const rows = options.landmarks ?? evidence?.landmarks ?? null;
  const spawn = options.spawn || evidence?.landmarks.find(r => r.shortestReachablePath?.length)?.shortestReachablePath[0] || null;
  const landmarks = landmarkMetrics(rows, mask, bounds, spawn);
  const experience = gameplayExperienceReport(world, {
    accessibleCells: input.accessibleCells, view, geographyPlan: input.geographyPlan,
    repairMetadata: input.repairMetadata, semanticProjection: projection
  });
  const graph = graphMetrics(mask, bounds);
  const protectedMask = Uint8Array.from(fragment.protectedRouteMask, (v, i) => v && mask[i] ? 1 : 0);
  const protectedRouteGraph = graphMetrics(protectedMask, bounds);
  const assignmentRaster = raster(view?.biomeAssignment, bounds);
  const categories = biomeCategories(view?.biomeAssignment);
  const formalBiomes = resolveBiomeRaster(assignmentRaster, categories, {
    missingReason: "no-formal-biome-assignment", unresolvedReason: "unresolved-formal-biome-category",
    missingCategoryAuthorityReason: "no-formal-biome-category-authority"
  });
  if (fragment.biomeMap !== null && fragment.biomeMap !== undefined && fragment.biomeMap.length !== area) {
    throw new Error("Final Biome map bounds/length mismatch");
  }
  const finalBiomeMap = resolveBiomeRaster(fragment.biomeMap ? Array.from(fragment.biomeMap) : null, categories, {
    missingReason: "no-final-biome-map", unresolvedReason: "unresolved-final-biome-category",
    hostNeutralWithoutCategories: true
  });
  const biomeData = formalBiomes.status === "measured" ? formalBiomes
    : formalBiomes.status === "missing" ? finalBiomeMap : formalBiomes;
  const biomes = biomeData.status === "measured" ? measured(categoryMetrics(biomeData.value, mask, bounds)) : biomeData;
  const formal = formalBiomes.status === "measured"
    ? measured(categoryMetrics(formalBiomes.value, new Uint8Array(area).fill(1), bounds)) : formalBiomes;
  const land = payload(view?.landmassSnapshot);
  let water = raster(options.semanticWater, bounds);
  let waterSource = water ? "explicit-semantic-water" : null;
  if (!water && land?.water) { water = raster(land, bounds, "water").map(v => v ? 1 : 0); waterSource = "landmass.water"; }
  // Formal binary-mask land semantics: 1 land, 0 water. No material-name inference.
  if (!water && view?.landmassSnapshot?.type === "binary-mask") {
    water = raster(land, bounds).map(v => v ? 0 : 1); waterSource = "binary-landmass";
  }
  const primaryFeatureContent = featureContent(view?.primaryNaturalFeatures, bounds);
  const secondaryFeatureContent = featureContent(view?.secondaryFeatures, bounds);
  if (water) for (const source of Object.values(view?.primaryNaturalFeatures || {})) {
    const value = payload(source);
    const riverMask = value?.riverMask ? raster(value, bounds, "riverMask") : null;
    const hasRiverGeometry = value?.riverItems !== undefined || value?.riverNetwork !== undefined
      || ((value?.featureKind ?? value?.kind) === "river" && (value?.items !== undefined || value?.paths !== undefined));
    const riverItems = hasRiverGeometry ? normalizeFeatureItems(value, bounds) : [];
    if (!riverMask && !riverItems.length) continue;
    const riverCells = new Uint8Array(area);
    if (riverMask) for (let i = 0; i < area; i++) if (riverMask[i]) riverCells[i] = 1;
    for (const item of riverItems) if (item.kind === "river") {
      for (const point of item.points || []) riverCells[point.y * bounds.width + point.x] = 1;
    }
    water = water.map((v, i) => v || riverCells[i] ? 1 : 0);
  }
  const ecotoneSources = view && Object.hasOwn(view, "ecotonePlans") ? Object.values(view.ecotonePlans) : null;
  const ecotoneMask = ecotoneSources === null ? null : new Uint8Array(area);
  for (const source of ecotoneSources || []) {
    const value = payload(source);
    if (!value?.data && !value?.transitionStrength) throw new Error("Ecotone plan has no raster");
    for (const key of ["data", "transitionStrength"]) if (value[key]) {
      const data = raster(value, bounds, key);
      for (let i = 0; i < area; i++) if (data[i] > 0) ecotoneMask[i] = 1;
    }
  }
  let elevation = raster(options.elevation, bounds);
  if (!elevation) {
    const sources = Object.values(view?.fieldSnapshots || {}).filter(s => payload(s)?.fieldKind === "elevation");
    if (sources.length === 1) elevation = raster(sources[0], bounds);
  }
  const differences = [];
  if (elevation) for (let i = 0; i < area; i++) for (const n of neighbors(i, bounds)) if (n > i) differences.push(Math.abs(elevation[i] - elevation[n]));
  differences.sort((a, b) => a - b);
  const reachableCount = spawn ? paths(mask, bounds, indexOf(spawn, bounds)).distances.filter(d => d >= 0).length : null;
  const reachableLandmarks = landmarks.status === "measured" ? landmarks.value.filter(r => r.distance.status === "measured").length : null;
  const semantic = {
    biomes, formalBiomes: formal,
    water: water ? measured({ source: waterSource, cells: water.reduce((s, v) => s + (v ? 1 : 0), 0), coverage: water.filter(Boolean).length / area }) : missing("no-semantic-water-authority"),
    ecotone: ecotoneMask ? measured({ cells: ecotoneMask.filter(Boolean).length, coverage: ecotoneMask.filter(Boolean).length / area,
      boundaryEdges: categoryMetrics(Array.from(ecotoneMask), new Uint8Array(area).fill(1), bounds).boundaryEdges.value }) : missing("no-ecotone-authority"),
    playerFacing: projection ? measured({ visibleChannels: projection.visibleChannels ?? null,
      biomeFinalCellsByBiome: biomeFinalCells(projection, categories), ecotoneReadableCells: projection.ecotoneReadableCells ?? null }) : missing("no-semantic-projection"),
    elevationRoughness: elevation ? differences.length ? measured({ mean: differences.reduce((s, v) => s + v, 0) / differences.length,
      maximum: differences.at(-1), median: (differences[Math.floor((differences.length - 1) / 2)]
        + differences[Math.floor(differences.length / 2)]) / 2 }) : unavailable("not_applicable", "no-adjacent-cell-pairs") : missing("no-elevation-authority"),
    featureDensity: view && Object.hasOwn(view, "primaryNaturalFeatures") && Object.hasOwn(view, "secondaryFeatures")
      ? measured((Object.keys(view.primaryNaturalFeatures).length + Object.keys(view.secondaryFeatures).length) / area) : missing("no-complete-feature-inventory"),
    discoveryDensity: reachableLandmarks === null ? landmarks : reachableCount === null ? missing("no-spawn") : ratio(reachableLandmarks, reachableCount),
    repairChangedCellRatio: evidence ? measured(evidence.changedCellRatio) : missing("no-mme-repair-evidence")
  };
  const identityFreeLandmarks = landmarks.status === "measured" ? measured(landmarks.value.map(({ id, path, ...r }) => r)
    .sort((a, b) => JSON.stringify(canonical(a)).localeCompare(JSON.stringify(canonical(b)), "en"))) : landmarks;
  const topologyContent = { width: bounds.width, height: bounds.height, collision: Array.from(mask), protectedRoute: Array.from(fragment.protectedRouteMask) };
  const geographyContent = { biomes: biomeData, finalBiomeMap,
    water, ecotone: ecotoneMask ? Array.from(ecotoneMask) : null, elevation,
    primaryFeatures: primaryFeatureContent, secondaryFeatures: secondaryFeatureContent,
    landmarks: identityFreeLandmarks, playerFacing: semantic.playerFacing };
  const presentationVersion = options.presentationComparisonVersion;
  if (presentationVersion !== undefined && presentationVersion !== PRESENTATION_COMPARISON_V2) throw new Error('Unknown C0 presentation successor');
  const visualContent = { cells: visualCells(fragment), presentation: presentationVersion
    ? comparisonPresentation(options.presentation ?? null, presentationVersion) : options.presentation ?? null };
  const result = {
    schemaVersion: presentationVersion ? EXPLORATION_VERSION_V4 : EXPLORATION_VERSION,
    ...(presentationVersion ? { presentationComparisonVersion: presentationVersion } : {}),
    bounds, scope: "final-gameplay-window", sample: { seed: options.seed ?? evidence?.seed ?? null, floorIndex: options.floorIndex ?? evidence?.activeFloorIndex ?? null },
    reusedExperience: experience, graph, protectedRouteGraph, landmarks, routeRelations: routeRelations(landmarks), semantic,
    // Compact, explicit comparable features; no acceptance score or World identity enters these vectors.
    vectors: {
      topology: { floorRatio: measured(experience.topology.floorRatio), dominantOpenAreaRatio: measured(experience.topology.dominantOpenAreaRatio),
        deadEndRatio: measured(experience.topology.deadEndRatio), branchRatio: measured(experience.topology.branchRatio),
        corridorRatio: measured(experience.topology.corridorRatio), patternDiversity: measured(experience.topology.localTopologyPatternDiversity),
        cycleDensity: ratio(graph.loopRank.value, graph.vertices.value), componentDensity: ratio(graph.componentSizes.value.length, graph.vertices.value) },
      geography: { biomeEntropy: biomes.status === "measured" ? biomes.value.entropyBits : biomes,
        biomeRegionDensity: biomes.status === "measured" ? ratio(biomes.value.regionCount.value, graph.vertices.value) : biomes,
        waterCoverage: semantic.water.status === "measured" ? measured(semantic.water.value.coverage) : semantic.water,
        ecotoneCoverage: semantic.ecotone.status === "measured" ? measured(semantic.ecotone.value.coverage) : semantic.ecotone,
        discoveryDensity: semantic.discoveryDensity,
        meanDirectness: landmarks.status === "measured" && landmarks.value.some(r => r.directness.status === "measured")
          ? measured(landmarks.value.filter(r => r.directness.status === "measured").reduce((s, r) => s + r.directness.value, 0) / landmarks.value.filter(r => r.directness.status === "measured").length)
          : unavailable("not_applicable", "no-measured-landmark-route") }
    },
    signatures: { topology: hash(topologyContent), geography: hash(geographyContent), visual: hash(visualContent) },
    // Full content is retained for explainable spatial comparisons; cache descriptors once per sample.
    content: { topology: topologyContent, geography: geographyContent, visual: visualContent }
  };
  return canonical(result);
}

/** Depth is observed across floors, not inferred from a profile/model name. */
export function measureDepth(descriptors, { expectedFloorIndices = null } = {}) {
  if (!descriptors.length) return missing("no-floor-samples");
  for (const d of descriptors) if (!(d.schemaVersion === EXPLORATION_VERSION && d.presentationComparisonVersion === undefined
      || d.schemaVersion === EXPLORATION_VERSION_V4 && d.presentationComparisonVersion === PRESENTATION_COMPARISON_V2) || !Number.isSafeInteger(d.sample.floorIndex)
      || d.sample.floorIndex < 1) throw new Error("Depth requires versioned one-based floor descriptors");
  if (new Set(descriptors.map(d => d.schemaVersion)).size !== 1) throw new Error('Depth requires one coherent descriptor contract');
  const sorted = [...descriptors].sort((a, b) => a.sample.floorIndex - b.sample.floorIndex);
  if (new Set(sorted.map(d => d.sample.floorIndex)).size !== sorted.length || new Set(sorted.map(d => d.sample.seed)).size !== 1) {
    throw new Error("Depth requires distinct floors from one seed");
  }
  return measured({ observedFloorCount: sorted.length, expectedFloorIndices, missingFloors: expectedFloorIndices?.filter(i => !sorted.some(d => d.sample.floorIndex === i)) ?? null,
    variationCount: new Set(sorted.map(d => hash({ topology: d.signatures.topology, geography: d.signatures.geography }))).size,
    transitions: sorted.slice(1).map((d, i) => ({ from: sorted[i].sample.floorIndex, to: d.sample.floorIndex,
      consecutive: d.sample.floorIndex === sorted[i].sample.floorIndex + 1,
      topologyChanged: d.signatures.topology !== sorted[i].signatures.topology,
      geographyChanged: d.signatures.geography !== sorted[i].signatures.geography })) });
}
