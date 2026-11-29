import { hashText32 } from "../mods3/hash.js";
import { setFragmentBindings } from "../worldgen3/map-fragment.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { coastPresentation } from './coast-material-policy.js';
import { gateNSettlementSite, isGateNSettlementIntent } from './gate-n-settlement.js';

const STANDARD_MATERIAL_SET = "yu-standard-tiles:standard-materials";
const DEFAULT_FLOOR_MATERIALS = Object.freeze([
  "surface-grass",
  "surface-dirt",
  "surface-moss",
  "surface-gravel"
]);
const BIOME_DECORATIONS = Object.freeze({
  forest: "core:decor-tall-grass",
  marsh: "core:decor-reed-clump",
  meadow: "core:decor-wildflower-cluster",
  flower: "core:decor-wildflower-cluster",
  desert: "core:decor-desert-grass",
  sand: "core:decor-desert-grass"
});
const SETTLEMENT_GRADIENT_DECORATIONS = Object.freeze([
  "core:decor-wildflower-cluster",
  "core:decor-grass-tuft",
  "core:decor-tall-grass",
  "core:decor-moss-patch"
]);
// One global-coordinate sample and explicit channel priority prevent independent semantic passes from stacking their decoration rates.
const DECORATION_CHANNEL_POLICY = Object.freeze({
  biome: Object.freeze({ priority: 10, density: 0.2 }),
  voronoiProvince: Object.freeze({ priority: 15, density: 0.16 }),
  voronoiBoundary: Object.freeze({ priority: 18, density: 0.12 }),
  environmental: Object.freeze({ priority: 42, density: 0.18 }),
  watershed: Object.freeze({ priority: 30, density: 0.14 }),
  k1DistanceRiver: Object.freeze({ priority: 35, density: 0.18 }),
  k1DistanceCoast: Object.freeze({ priority: 34, density: 0.18 }),
  k1DistanceRidge: Object.freeze({ priority: 33, density: 0.16 }),
  k1DistanceValley: Object.freeze({ priority: 32, density: 0.16 }),
  settlementGradient: Object.freeze({ priority: 40, density: 0.22 }),
  ecotone: Object.freeze({ priority: 45, density: 0.24 }),
  coast: Object.freeze({ priority: 60, density: 0.28 }),
  river: Object.freeze({ priority: 65, density: 0.3 }),
  naturalRouteSurface: Object.freeze({ priority: 80, density: 1, reserve: true }),
  urbanRouteSurface: Object.freeze({ priority: 80, density: 1, reserve: true }),
  urbanRoadMarking: Object.freeze({ priority: 90, density: 0.12 }),
  urbanRoadsideSign: Object.freeze({ priority: 100, density: 0.08 })
});
const WATERSHED_MATERIALS = Object.freeze([
  "surface-moss",
  "surface-gravel",
  "surface-polished-stone"
]);
const BIOME_REGION_PRESERVATION_PERCENT = 70;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function payloadOf(value) {
  return value && typeof value === "object" && typeof value.type === "string" && "value" in value
    ? value.value
    : value;
}

function sameBounds(left, right) {
  return Boolean(left && right)
    && ["x", "y", "width", "height"].every(key => Number(left[key]) === Number(right[key]));
}

function areaOf(bounds) {
  return bounds.width * bounds.height;
}

function localIndex(bounds, x, y) {
  const localX = Math.floor(Number(x)) - bounds.x;
  const localY = Math.floor(Number(y)) - bounds.y;
  if (localX < 0 || localY < 0 || localX >= bounds.width || localY >= bounds.height) return -1;
  return localY * bounds.width + localX;
}

function worldCoordinates(bounds, index) {
  return {
    x: bounds.x + index % bounds.width,
    y: bounds.y + Math.floor(index / bounds.width)
  };
}

function atWorldBoundary(bounds, index, worldBounds) {
  if (!worldBounds) return false;
  const { x, y } = worldCoordinates(bounds, index);
  return x === worldBounds.x || y === worldBounds.y
    || x === worldBounds.x + worldBounds.width - 1
    || y === worldBounds.y + worldBounds.height - 1;
}

function worldInterior(bounds, index, worldBounds) {
  if (!worldBounds) return true;
  const { x, y } = worldCoordinates(bounds, index);
  return x > worldBounds.x && y > worldBounds.y
    && x < worldBounds.x + worldBounds.width - 1
    && y < worldBounds.y + worldBounds.height - 1;
}

function protectedRouteIndex(bounds, index, worldBounds) {
  if (!atWorldBoundary(bounds, index, worldBounds)) return index;
  if (bounds.width < 1 || bounds.height < 1) return -1;
  const x = index % bounds.width;
  const y = Math.floor(index / bounds.width);
  const world = worldCoordinates(bounds, index);
  const inwardX = world.x === worldBounds.x ? 1 : world.x === worldBounds.x + worldBounds.width - 1 ? -1 : 0;
  const inwardY = world.y === worldBounds.y ? 1 : world.y === worldBounds.y + worldBounds.height - 1 ? -1 : 0;
  const candidates = [
    [x + inwardX, y + inwardY],
    [x + inwardX, y],
    [x, y + inwardY]
  ];
  for (const [candidateX, candidateY] of candidates) {
    const candidate = candidateY * bounds.width + candidateX;
    if (candidateX >= 0 && candidateY >= 0 && candidateX < bounds.width && candidateY < bounds.height
      && worldInterior(bounds, candidate, worldBounds)) return candidate;
  }
  return -1;
}

function semanticText(value, identity = "") {
  const payload = payloadOf(value);
  if (!payload || typeof payload !== "object") return "";
  const parts = [
    payload.biome,
    payload.featureKind,
    payload.secondaryFeatureKind,
    payload.kind,
    payload.role,
    payload.semanticRole,
    payload.canonicalBiomePair,
    payload.semanticTags
  ];
  return [...parts, identity].flatMap(part => Array.isArray(part) ? part : [part])
    .filter(part => typeof part === "string")
    .join(" ")
    .toLowerCase();
}

function contains(text, ...tokens) {
  return tokens.some(token => text.includes(token));
}

function exactArray(value, bounds, { threshold = 0 } = {}) {
  const payload = payloadOf(value);
  const sourceBounds = payload?.bounds || bounds;
  const data = payload?.data && typeof payload.data.length === "number" ? payload.data : payload;
  if (!data || typeof data.length !== "number" || data.length !== areaOf(bounds)) return null;
  if (payload?.bounds && !sameBounds(sourceBounds, bounds)) return null;
  const result = new Set();
  for (let index = 0; index < data.length; index++) {
    if (Number(data[index]) > threshold) result.add(index);
  }
  return result;
}

function addPoint(target, bounds, point) {
  if (!point || typeof point !== "object") return;
  const index = localIndex(bounds, point.x, point.y);
  if (index >= 0) target.add(index);
}

function addFeatureValue(target, bounds, value, seen = new Set()) {
  if (value === null || value === undefined || typeof value !== "object") return;
  if (seen.has(value)) return;
  seen.add(value);
  if (ArrayBuffer.isView(value)) {
    if (value.length === areaOf(bounds)) {
      for (let index = 0; index < value.length; index++) if (Number(value[index]) > 0) target.add(index);
    }
    seen.delete(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item && typeof item === "object" && Number.isFinite(Number(item.x)) && Number.isFinite(Number(item.y))) {
        addPoint(target, bounds, item);
      } else {
        addFeatureValue(target, bounds, item, seen);
      }
    }
    seen.delete(value);
    return;
  }
  if (Number.isFinite(Number(value.x)) && Number.isFinite(Number(value.y))) addPoint(target, bounds, value);
  for (const key of ["points", "cells", "coordinates", "path", "items", "paths", "features", "protectedConnectors"]) {
    if (value[key] !== undefined) addFeatureValue(target, bounds, value[key], seen);
  }
  seen.delete(value);
}

function addFeaturePoints(target, value, seen = new Set()) {
  if (value === null || value === undefined || typeof value !== "object" || ArrayBuffer.isView(value)) return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) addFeaturePoints(target, item, seen);
    seen.delete(value);
    return;
  }
  if (Number.isFinite(Number(value.x)) && Number.isFinite(Number(value.y))) {
    target.push({ x: Math.floor(Number(value.x)), y: Math.floor(Number(value.y)) });
  }
  for (const key of ["points", "cells", "coordinates", "path", "items", "paths", "features", "protectedConnectors"]) {
    if (value[key] !== undefined) addFeaturePoints(target, value[key], seen);
  }
  seen.delete(value);
}

function featureCells(payload, bounds, maskKeys, pointKeys) {
  const result = new Set();
  for (const key of maskKeys) {
    const mask = exactArray(payload?.[key], bounds);
    if (mask) for (const index of mask) result.add(index);
  }
  for (const key of pointKeys) addFeatureValue(result, bounds, payload?.[key]);
  return result;
}

function numericValues(value, bounds) {
  const payload = payloadOf(value);
  const sourceBounds = payload?.bounds || bounds;
  const data = payload?.data && typeof payload.data.length === "number" ? payload.data : payload;
  if (!data || typeof data.length !== "number" || data.length !== areaOf(bounds)) return null;
  if (payload?.bounds && !sameBounds(sourceBounds, bounds)) return null;
  return data;
}

function valueRange(values) {
  if (!values || typeof values.length !== "number") return null;
  const finite = [...values].map(Number).filter(Number.isFinite).sort((left, right) => left - right);
  if (finite.length < 2 || finite[0] === finite.at(-1)) return null;
  return {
    minimum: finite[0],
    maximum: finite.at(-1),
    lowLimit: finite[Math.floor((finite.length - 1) * 0.25)],
    highLimit: finite[Math.floor((finite.length - 1) * 0.75)]
  };
}

function fixedRange(minimum, maximum) {
  const low = Number(minimum), high = Number(maximum);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return null;
  return {
    minimum: low,
    maximum: high,
    lowLimit: low + (high - low) * 0.25,
    highLimit: low + (high - low) * 0.75
  };
}

function fieldBandRange(payload, values) {
  const text = [payload?.field, payload?.fieldKind, payload?.kind]
    .filter(value => typeof value === "string").join(" ").toLowerCase();
  if (payload?.sampler === "global-coordinate" || contains(text, "elevation", "temperature", "moisture", "roughness", "disturbance", "fertility")) {
    return fixedRange(0, 1);
  }
  return valueRange(values);
}

function distanceBandRange(payload, bounds) {
  const canonicalBounds = payload?.sourceBounds || payload?.provenance?.canonicalBounds || bounds;
  const cap = Math.max(Number(canonicalBounds?.width) || 0, Number(canonicalBounds?.height) || 0, 1);
  return fixedRange(0, cap);
}

function valueBand(value, range) {
  const number = Number(value);
  if (!range || !Number.isFinite(number)) return null;
  if (number <= range.lowLimit) return "low";
  if (number >= range.highLimit) return "high";
  return "middle";
}

function distanceMaterialFor(kind, band) {
  const materials = {
    river: { low: "surface-river", middle: "surface-riverbank", high: "surface-moss" },
    coast: { low: "surface-riverbank", middle: "surface-moss", high: "surface-grass" },
    ridge: { low: "surface-cliff", middle: "surface-rough-rock", high: "surface-grass" },
    valley: { low: "surface-mud", middle: "surface-moss", high: "surface-grass" }
  };
  return materials[kind]?.[band] || null;
}

function distanceDecorationFor(kind, band) {
  const decorations = {
    river: { low: "core:decor-reed-clump", middle: "core:decor-moss-patch", high: "core:decor-grass-tuft" },
    coast: { low: "core:decor-seaweed", middle: "core:decor-moss-patch", high: "core:decor-grass-tuft" },
    ridge: { low: "core:decor-tall-grass", middle: "core:decor-moss-patch", high: "core:decor-wildflower-cluster" },
    valley: { low: "core:decor-moss-patch", middle: "core:decor-grass-tuft", high: "core:decor-wildflower-cluster" }
  };
  return decorations[kind]?.[band] || "core:decor-moss-patch";
}

function fieldDecorationFor(kind, band) {
  const text = String(kind || "").toLowerCase();
  if (contains(text, "moisture", "water", "rainfall", "wet")) {
    return band === "high" ? "core:decor-reed-clump" : band === "low" ? "core:decor-grass-tuft" : "core:decor-moss-patch";
  }
  if (contains(text, "temperature", "climate")) {
    return band === "high" ? "core:decor-wildflower-cluster" : band === "low" ? "core:decor-moss-patch" : "core:decor-grass-tuft";
  }
  if (contains(text, "elevation", "roughness", "geology", "altitude")) {
    return band === "high" ? "core:decor-tall-grass" : band === "low" ? "core:decor-moss-patch" : "core:decor-grass-tuft";
  }
  if (contains(text, "disturbance", "fertility")) {
    return band === "high" ? "core:decor-wildflower-cluster" : band === "low" ? "core:decor-grass-tuft" : "core:decor-moss-patch";
  }
  return band === "high" ? "core:decor-wildflower-cluster" : band === "low" ? "core:decor-grass-tuft" : "core:decor-moss-patch";
}

function ridgeFallbackCells(payload, declaredFeatureKind, bounds) {
  // Some valid K1 ridge envelopes have no thresholded ridgeMask cells in the
  // selected window, while their explicit ridge channel still carries an
  // elevation raster.  Use that declared K1 raster to expose a high-ground
  // visual; this is not a generic Environmental Field-to-collision rule.
  if (!contains(String(declaredFeatureKind || "").toLowerCase(), "ridge")) return new Set();
  const elevation = numericValues(payload?.elevation, bounds);
  if (!elevation) return new Set();
  const range = fieldBandRange({ fieldKind: "elevation", sampler: "global-coordinate" }, elevation);
  if (!range) return new Set();
  const threshold = range.highLimit;
  const result = new Set();
  for (let index = 0; index < elevation.length; index++) if (Number(elevation[index]) >= threshold) result.add(index);
  return result;
}

function declaredRidgeCells(view, bounds) {
  const result = new Set();
  for (const [identity, typed] of Object.entries(view?.primaryNaturalFeatures || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    const network = payloadOf(view?.primaryNetworks?.[identity]);
    const declaredFeatureKind = [
      network?.kind,
      network?.featureKind,
      payload?.featureKind,
      payload?.kind
    ].find(value => typeof value === "string" && value.length > 0);
    const ridge = featureCells(payload, bounds, ["ridgeMask"], ["ridgeItems"]);
    const distance = numericValues(payload?.distanceToRidge, bounds);
    if (distance) for (let index = 0; index < distance.length; index++) {
      if (Number.isFinite(Number(distance[index])) && Number(distance[index]) === 0) ridge.add(index);
    }
    if (!ridge.size) mergeSet(ridge, ridgeFallbackCells(payload, declaredFeatureKind, bounds));
    mergeSet(result, ridge);
  }
  return result;
}

function distanceSource(payload, key, declaredFeatureKind, bounds) {
  const values = numericValues(payload?.[key], bounds);
  const range = valueRange(values);
  if (values && (range || key !== "distanceToRidge")) {
    return { values, source: "formal-distance", range: distanceBandRange(payload, bounds) };
  }
  if (key !== "distanceToRidge" || !contains(String(declaredFeatureKind || "").toLowerCase(), "ridge")) return null;
  const elevation = numericValues(payload?.elevation, bounds);
  const elevationRange = fieldBandRange({ fieldKind: "elevation" }, elevation);
  if (!elevation || !elevationRange) return null;
  const derived = new Float32Array(elevation.length);
  for (let index = 0; index < elevation.length; index++) {
    const value = Number(elevation[index]);
    derived[index] = Number.isFinite(value) ? Math.fround(elevationRange.maximum - value) : Number.NaN;
  }
  return { values: derived, source: "declared-k1-ridge-elevation", range: fixedRange(0, 1) };
}

function bindingKey(raw) {
  return JSON.stringify(raw);
}

function createBindingRegistry(kind, initialValues = null) {
  const values = Array.isArray(initialValues)
    ? Array.from(initialValues, value => value ?? null)
    : kind === "object" || kind === "decoration" ? [null] : {};
  if (Array.isArray(values) && values.length === 0) values.push(null);
  const keys = new Map();
  let next = Math.max(1, values.length || 0);
  for (let index = 1; index < values.length; index++) {
    if (values[index] === null || values[index] === undefined) continue;
    const key = bindingKey(values[index]);
    if (!keys.has(key)) keys.set(key, index);
  }
  return {
    values,
    ensure(raw) {
      const key = bindingKey(raw);
      const existing = keys.get(key);
      if (existing !== undefined) return existing;
      const index = next++;
      values[index] = raw;
      keys.set(key, index);
      return index;
    }
  };
}

// Host fallback shared with sparse collision reconciliation; never a Source donation.
export function geographyTerrainFallbackBinding(kind) {
  if (kind !== "floor" && kind !== "wall") throw new TypeError("Geography terrain kind must be floor or wall");
  return standardBinding(kind === "floor" ? "surface-grass" : "wall-earth-bank");
}

function standardBinding(material) {
  return { materialSet: STANDARD_MATERIAL_SET, material };
}

function objectBinding(asset) {
  return { asset, collision: "passable" };
}

function decorationBinding(asset) {
  return { asset };
}

function stableChoice(index, salt, count, bounds = null) {
  const key = bounds
    ? `${bounds.x + index % bounds.width},${bounds.y + Math.floor(index / bounds.width)}`
    : index;
  return hashText32(`${salt}:${key}`) % count;
}

function stableUnit(seed, ...parts) {
  return hashText32(`${String(seed)}|${parts.map(part => String(part)).join("|")}`) / 0x100000000;
}

function voronoiSiteAt(seed, x, y, spacing) {
  const cellX = Math.floor(x / spacing);
  const cellY = Math.floor(y / spacing);
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestX = 0;
  let bestY = 0;
  for (let offsetY = -2; offsetY <= 2; offsetY++) for (let offsetX = -2; offsetX <= 2; offsetX++) {
    const siteX = cellX + offsetX;
    const siteY = cellY + offsetY;
    const jitterX = (stableUnit(seed, "voronoi-x", siteX, siteY) - 0.5) * spacing * 0.8;
    const jitterY = (stableUnit(seed, "voronoi-y", siteX, siteY) - 0.5) * spacing * 0.8;
    const dx = x - (siteX * spacing + spacing * 0.5 + jitterX);
    const dy = y - (siteY * spacing + spacing * 0.5 + jitterY);
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance || (distance === bestDistance && `${siteX},${siteY}` < `${bestX},${bestY}`)) {
      bestDistance = distance;
      bestX = siteX;
      bestY = siteY;
    }
  }
  return Object.freeze({ x: bestX, y: bestY, key: `${bestX},${bestY}` });
}

function voronoiProvinceMaterial(seed, site) {
  return DEFAULT_FLOOR_MATERIALS[hashText32(`${String(seed)}|voronoi-province-material|${site.key}`) % DEFAULT_FLOOR_MATERIALS.length];
}

function voronoiProvinceDecoration(seed, site) {
  const decorations = [
    "core:decor-grass-tuft",
    "core:decor-wildflower-cluster",
    "core:decor-tall-grass",
    "core:decor-moss-patch"
  ];
  return decorations[hashText32(`${String(seed)}|voronoi-province-decoration|${site.key}`) % decorations.length];
}

function materialForBiome(category, categoryIndex) {
  const text = semanticText(category);
  if (contains(text, "river")) return "surface-river";
  if (contains(text, "marsh", "swamp", "wetland", "wet")) return "surface-swamp";
  if (contains(text, "forest", "wood", "jungle")) return "surface-dense-forest";
  if (contains(text, "snow", "tundra", "frost", "ice", "alpine")) return "surface-snow";
  if (contains(text, "badland")) return "surface-barren-ground";
  if (contains(text, "desert", "dune", "sand")) return "surface-sand";
  if (contains(text, "rock", "ridge", "mountain", "highland", "cave", "crystal")) return "surface-rough-rock";
  if (contains(text, "ruin")) return "surface-barren-ground";
  if (contains(text, "city", "urban", "structure")) return "surface-cobblestone";
  if (contains(text, "oasis")) return "surface-grass";
  if (contains(text, "meadow", "grass", "prairie", "flower", "wild")) return "surface-grass";
  return DEFAULT_FLOOR_MATERIALS[Math.abs(Math.floor(Number(categoryIndex) || 0)) % DEFAULT_FLOOR_MATERIALS.length];
}

function materialForBiomeWall(category) {
  const text = semanticText(category);
  if (contains(text, "shallow", "shore", "coast", "marsh", "swamp", "wetland")) return "surface-shallow-water-as-wall";
  if (contains(text, "water", "ocean", "sea", "lake", "river")) return "surface-deep-water-as-wall";
  // A wall produced by the Geography landmass raster is the player-facing
  // representation of non-land.  Formal Biome categories may not declare a
  // separate water archetype, so preserve that topology as a water wall
  // instead of silently presenting every non-land cell as generic earth.
  return "surface-deep-water-as-wall";
}

function decorationForBiome(category) {
  const text = semanticText(category);
  if (isBuiltEnvironmentText(text)) return null;
  for (const [token, asset] of Object.entries(BIOME_DECORATIONS)) if (text.includes(token)) return asset;
  return "core:decor-grass-tuft";
}

function isBuiltEnvironmentText(text) {
  return contains(text, "urban", "city", "town", "village", "infrastructure", "structure", "built environment", "built-environment");
}

function materialForEcotone(category) {
  const text = semanticText(category);
  if (contains(text, "river", "water", "coast", "marsh", "wet")) return "surface-riverbank";
  if (contains(text, "forest", "meadow", "flower")) return "surface-moss";
  if (contains(text, "desert", "sand")) return "surface-gravel";
  return "surface-dirt";
}

function wallMaterialForEcotone(category) {
  const text = semanticText(category);
  return contains(text, "river", "water", "coast", "marsh", "wet")
    ? "wall-coral"
    : "wall-earth-bank";
}

function materialForWatershed(identity) {
  const number = Number(identity);
  const index = Number.isFinite(number) ? Math.abs(Math.floor(number)) : hashText32(String(identity || "watershed"));
  return WATERSHED_MATERIALS[index % WATERSHED_MATERIALS.length];
}

function naturalDecorationForBand(band, category = null) {
  const index = Math.max(0, Math.min(SETTLEMENT_GRADIENT_DECORATIONS.length - 1, band));
  const text = semanticText(category);
  if (isBuiltEnvironmentText(text)) return null;
  if (contains(text, "marsh", "swamp", "wetland", "wet", "river", "coast")) {
    return ["core:decor-reed-clump", "core:decor-moss-patch", "core:decor-grass-tuft", "core:decor-moss-patch"][index];
  }
  if (contains(text, "forest", "wood", "jungle")) {
    return ["core:decor-tall-grass", "core:decor-moss-patch", "core:decor-wildflower-cluster", "core:decor-grass-tuft"][index];
  }
  if (contains(text, "desert", "dune", "sand", "badland")) {
    return ["core:decor-desert-grass", "core:decor-grass-tuft", "core:decor-moss-patch", "core:decor-grass-tuft"][index];
  }
  return SETTLEMENT_GRADIENT_DECORATIONS[index];
}

function naturalRouteMaterial(category) {
  const text = semanticText(category);
  return contains(text, "desert", "dune", "sand", "badland", "rock", "ridge", "mountain", "highland", "cave")
    ? "surface-gravel"
    : "surface-trail";
}

function isDevelopedSettlementAnchor(anchor) {
  const text = [anchor?.role, anchor?.kind, anchor?.type, anchor?.semanticRole, anchor?.settlementType, anchor?.semanticTags]
    .flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => typeof value === "string")
    .join(" ")
    .toLowerCase();
  return contains(text, "urban", "city", "town", "village", "capital", "market", "harbor", "outpost");
}

function isUrbanInfrastructurePayload(payload) {
  const text = semanticText(payload);
  return isBuiltEnvironmentText(text) || contains(text, "street", "traffic", "market");
}

function routeKind(payload) {
  const text = semanticText(payload);
  return contains(text, "road") ? "road"
    : contains(text, "route") ? "route"
      : contains(text, "settlement-connection", "settlement connection") ? "settlement-connection"
        : null;
}

function materializedRouteFeatures(view, bounds, worldBounds) {
  const features = new Map();
  const settlementInfrastructure = isGateNSettlementIntent(view?.worldGeography?.resourceId, payloadOf(view?.settlementIntent));
  for (const [identity, typed] of Object.entries(view?.secondaryFeatures || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    const nativeKind = routeKind(payload)
      || (settlementInfrastructure && (payload.featureKind === "infrastructure" || payload.kind === "infrastructure")
        ? "infrastructure" : null);
    const crossingByCell = new Map();
    for (const item of Array.isArray(payload.items) ? payload.items : []) {
      if (!["fracture-pass", "river-bridge", "island-causeway", "shore-bridge"].includes(item?.gateNCrossing)) continue;
      for (const point of item.points || []) {
        const index = localIndex(bounds, point.x, point.y);
        const routeIndex = index < 0 ? -1 : protectedRouteIndex(bounds, index, worldBounds);
        if (routeIndex >= 0) crossingByCell.set(routeIndex, item.gateNCrossing);
      }
    }
    if (!nativeKind && !crossingByCell.size) continue;
    const cells = new Set();
    if (nativeKind) {
      const raster = payload.raster || payload.canonicalRaster;
      const rasterCells = exactArray(raster, bounds);
      if (rasterCells) mergeSet(cells, rasterCells);
      addFeatureValue(cells, bounds, payload.items);
    }
    const routeIndices = new Set(crossingByCell.keys());
    let boundaryCells = 0;
    for (const index of cells) {
      const routeIndex = protectedRouteIndex(bounds, index, worldBounds);
      if (routeIndex < 0) continue;
      if (routeIndex !== index) boundaryCells += 1;
      routeIndices.add(routeIndex);
    }
    features.set(identity, { payload, kind: nativeKind || "route", routeIndices, boundaryCells, crossingByCell });
  }
  return features;
}

/**
 * Cells already carrying explicit K1/K2/active-ecotone semantics are owned
 * by Geography and are unavailable to MME local collision patches. Biome
 * identity stays in MapFragment.biomeMap and is projected after the patch.
 */
export function geographySemanticOwnershipMask(view, boundsValue, worldBoundsValue = undefined) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.semanticOwnership.bounds");
  const area = areaOf(bounds);
  const mask = new Uint8Array(area);
  const mark = cells => {
    for (const index of cells || []) if (Number.isInteger(index) && index >= 0 && index < area) mask[index] = 1;
  };
  const markFeaturePayload = (payload, maskKeys = [], pointKeys = []) => {
    if (!isPlainObject(payload)) return;
    mark(featureCells(payload, bounds, maskKeys, pointKeys));
    for (const key of ["raster", "canonicalRaster"]) {
      const raster = exactArray(payload[key], bounds);
      if (raster) mark(raster);
    }
  };

  for (const typed of Object.values(view?.primaryNaturalFeatures || {})) {
    const payload = payloadOf(typed);
    markFeaturePayload(payload,
      ["riverMask", "coastMask", "ridgeMask"],
      ["riverItems", "riverNetwork", "coastItems", "ridgeItems", "items", "features", "paths"]);
    for (const key of ["riverItems", "riverNetwork", "coastItems", "ridgeItems"]) {
      const cells = new Set();
      addFeatureValue(cells, bounds, payload?.[key]);
      mark(cells);
    }
  }
  mark(declaredRidgeCells(view, bounds));

  for (const typed of Object.values(view?.ecotonePlans || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    const cells = new Set();
    addFeatureValue(cells, bounds, payload.items);
    addFeatureValue(cells, bounds, payload.features);
    mark(cells);
  }

  const selectedWorldBounds = worldBoundsValue !== undefined
    ? worldBoundsValue
    : view && Object.hasOwn(view, "worldBounds")
      ? view.worldBounds
      : view?.canonicalBounds ?? bounds;
  const worldBounds = selectedWorldBounds === null
    ? null
    : normalizeWorldgen45Bounds(selectedWorldBounds, "$worldgen45.semanticOwnership.worldBounds");
  for (const feature of materializedRouteFeatures(view, bounds, worldBounds).values()) mark(feature.routeIndices);
  for (const typed of Object.values(view?.secondaryFeatures || {})) {
    const payload = payloadOf(typed);
    markFeaturePayload(payload, ["routeMask", "featureMask"], [
      "anchor", "landmark", "items", "features", "paths", "protectedConnectors", "points", "cells", "coordinates"
    ]);
  }
  const intent = payloadOf(view?.settlementIntent);
  if (isPlainObject(intent)) for (const key of ["anchors", "requiredAnchors", "items", "landmarks"]) {
    const cells = new Set();
    addFeatureValue(cells, bounds, intent[key]);
    mark(cells);
  }
  return mask;
}

/**
 * Build the passability expectation from formal Geography inputs and declared
 * collision owners. This mask is independent of projected/final MapFragment
 * collision and is the source for Geography quality-threshold adaptation.
 */
export function deriveGeographyExpectedTopology(landmassData, view, boundsValue, { worldBounds: worldBoundsValue = undefined } = {}) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.expectedTopology.bounds");
  const area = areaOf(bounds);
  if (!landmassData || typeof landmassData.length !== "number" || landmassData.length !== area) return null;
  const selectedWorldBounds = worldBoundsValue !== undefined
    ? worldBoundsValue
    : view && Object.hasOwn(view, "worldBounds")
      ? view.worldBounds
      : view?.canonicalBounds ?? bounds;
  const worldBounds = selectedWorldBounds === null
    ? null
    : normalizeWorldgen45Bounds(selectedWorldBounds, "$worldgen45.expectedTopology.worldBounds");
  const ridgeCells = declaredRidgeCells(view, bounds);
  const routeFeatures = materializedRouteFeatures(view, bounds, worldBounds);
  const routeCells = new Set();
  for (const feature of routeFeatures.values()) mergeSet(routeCells, feature.routeIndices);
  const formalLandMask = new Uint8Array(area);
  const declaredRidgeMask = new Uint8Array(area);
  const materializedProtectedRouteMask = new Uint8Array(area);
  const expectedPassableMask = new Uint8Array(area);
  for (let index = 0; index < area; index++) {
    const localX = index % bounds.width;
    const localY = Math.floor(index / bounds.width);
    const fixedBorder = localX === 0 || localY === 0
      || localX === bounds.width - 1 || localY === bounds.height - 1;
    formalLandMask[index] = Number(landmassData[index]) > 0 ? 1 : 0;
    declaredRidgeMask[index] = ridgeCells.has(index) ? 1 : 0;
    const route = routeCells.has(index);
    materializedProtectedRouteMask[index] = route ? 1 : 0;
    let passable = Boolean(formalLandMask[index]);
    if (passable && declaredRidgeMask[index]) passable = false;
    if (route) passable = true;
    // FixedWorldMap finalizes every Gameplay Geography with forceBorder=true;
    // that host-owned closure is applied after the protected-route exception.
    if (fixedBorder) passable = false;
    expectedPassableMask[index] = passable ? 1 : 0;
  }
  return {
    bounds,
    formalLandMask,
    declaredRidgeMask,
    materializedProtectedRouteMask,
    expectedPassableMask
  };
}

function isFixedBorderIndex(bounds, index) {
  const x = index % bounds.width;
  const y = Math.floor(index / bounds.width);
  return x === 0 || y === 0 || x === bounds.width - 1 || y === bounds.height - 1;
}

/**
 * Produce a category-complete Biome ledger from formal assignments and the
 * final Gameplay MapFragment. Ownership comes from declared K1/K2 geometry;
 * final channel values are used only to prove readable output.
 */
export function geographyBiomeCategoryFidelityLedger(view, fragment, boundsValue, {
  worldBounds: worldBoundsValue = undefined,
  semanticOwnersByCell = null
} = {}) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.biomeLedger.bounds");
  if (!sameBounds(fragment?.bounds, bounds)) throw new Error("Biome ledger boundsとfinal MapFragment boundsが一致しません");
  const biomeInput = view?.biomeAssignment;
  const landmassInput = view?.landmassSnapshot;
  const biome = payloadOf(view?.biomeAssignment);
  const landmass = payloadOf(view?.landmassSnapshot);
  const data = biome?.data;
  const categories = Array.isArray(biome?.categories) ? biome.categories : [];
  const area = areaOf(bounds);
  const formalLandData = landmass?.data && typeof landmass.data.length === "number" ? landmass.data : null;
  const categoryIndices = categories.map((category, position) => Number(category?.index ?? position));
  const validCategoryIndices = categoryIndices.every(index => Number.isSafeInteger(index) && index >= 0)
    && new Set(categoryIndices).size === categoryIndices.length;
  const complete = Boolean(biomeInput?.type === "categorical-field" && ["binary-mask", "tile-map"].includes(landmassInput?.type)
    && data && typeof data.length === "number" && data.length === area
    && formalLandData?.length === area && categories.length > 0 && validCategoryIndices
    && sameBounds(biome.bounds, bounds) && sameBounds(landmass.bounds, bounds));
  const selectedWorldBounds = worldBoundsValue !== undefined
    ? worldBoundsValue
    : view && Object.hasOwn(view, "worldBounds")
      ? view.worldBounds
      : view?.canonicalBounds ?? bounds;
  const worldBounds = selectedWorldBounds === null
    ? null
    : normalizeWorldgen45Bounds(selectedWorldBounds, "$worldgen45.biomeLedger.worldBounds");
  const ridgeCells = declaredRidgeCells(view, bounds);
  const routeFeatures = materializedRouteFeatures(view, bounds, worldBounds);
  const routeCells = new Set();
  for (const feature of routeFeatures.values()) mergeSet(routeCells, feature.routeIndices);
  const createAlternateEvidence = () => ({
    sourceCellCount: 0,
    readableFinalCellCount: 0,
    observedFinalReadableRepresentation: null
  });
  const alternateEvidenceFor = (row, channel) => row.owningAlternateChannels[channel]
    || (row.owningAlternateChannels[channel] = createAlternateEvidence());
  const categoryRows = new Map();
  const categoryByIndex = new Map();
  let invalidAssignmentCount = 0;
  for (const [position, category] of categories.entries()) {
    const rawIndex = Number(category?.index ?? position);
    if (!Number.isFinite(rawIndex) || rawIndex < 0) continue;
    const index = Math.floor(rawIndex);
    const categoryId = String(category?.id ?? category?.biome ?? index);
    const row = {
      categoryId,
      categoryIndex: index,
      status: "unassigned",
      formalSourceCellCount: 0,
      eligibleDirectCellCount: 0,
      overriddenCellCount: 0,
      owningAlternateChannels: {
        "k1-ridge": createAlternateEvidence(),
        "k2-protected-route": createAlternateEvidence(),
        "host-fixed-border": createAlternateEvidence()
      },
      hostFixedBorderCellCount: 0,
      directReadableFinalCellCount: 0,
      directReadableCoverage: 0
    };
    categoryRows.set(index, row);
    categoryByIndex.set(index, category);
  }
  const assignedIndices = new Uint8Array(area);
  const floorMaterialByCategory = new Map();
  const usedFloorMaterials = new Set();
  if (complete) for (let index = 0; index < area; index++) {
    const categoryIndexValue = Number(data[index]);
    const categoryIndex = Number.isFinite(categoryIndexValue) ? Math.max(0, Math.floor(categoryIndexValue)) : 0;
    let row = categoryRows.get(categoryIndex);
    if (!row) {
      invalidAssignmentCount += 1;
      row = {
        categoryId: String(categoryByIndex.get(categoryIndex)?.id ?? categoryByIndex.get(categoryIndex)?.biome ?? categoryIndex),
        categoryIndex,
        status: "invalid-assignment",
        formalSourceCellCount: 0,
        eligibleDirectCellCount: 0,
        overriddenCellCount: 0,
        owningAlternateChannels: {
          "k1-ridge": createAlternateEvidence(),
          "k2-protected-route": createAlternateEvidence(),
          "host-fixed-border": createAlternateEvidence()
        },
        hostFixedBorderCellCount: 0,
        directReadableFinalCellCount: 0,
        directReadableCoverage: 0
      };
      categoryRows.set(categoryIndex, row);
    }
    assignedIndices[index] = 1;
    row.formalSourceCellCount += 1;
    const fixedBorder = isFixedBorderIndex(bounds, index);
    const routeOwned = routeCells.has(index) && !fixedBorder;
    const ridgeOwned = ridgeCells.has(index) && !routeOwned && !fixedBorder;
    if (fixedBorder) {
      row.hostFixedBorderCellCount += 1;
      row.owningAlternateChannels["host-fixed-border"].sourceCellCount += 1;
      row.overriddenCellCount += 1;
    } else if (routeOwned) {
      row.owningAlternateChannels["k2-protected-route"].sourceCellCount += 1;
      row.overriddenCellCount += 1;
    } else if (ridgeOwned) {
      row.owningAlternateChannels["k1-ridge"].sourceCellCount += 1;
      row.overriddenCellCount += 1;
    }

    if (Number(formalLandData[index]) > 0 && !floorMaterialByCategory.has(categoryIndex)) {
      const category = categoryByIndex.get(categoryIndex) || null;
      let material = materialForBiome(category, categoryIndex);
      if (usedFloorMaterials.has(material)) material = DEFAULT_FLOOR_MATERIALS.find(candidate => !usedFloorMaterials.has(candidate)) || material;
      floorMaterialByCategory.set(categoryIndex, material);
      usedFloorMaterials.add(material);
    }
  }
  const finalFloorBinding = index => fragment.floorBindings?.[fragment.floorMaterialMap[index]];
  const finalWallBinding = index => fragment.wallBindings?.[fragment.wallMaterialMap[index]];
  const directBiomeMaterialAt = (index, categoryIndex) => {
    const category = categoryByIndex.get(categoryIndex) || null;
    return Number(formalLandData[index]) > 0
      ? floorMaterialByCategory.get(categoryIndex)
      : materialForBiomeWall(category);
  };
  const hasDirectBiomeRepresentation = (index, categoryIndex) => {
    const directMaterial = directBiomeMaterialAt(index, categoryIndex);
    if (Number(formalLandData[index]) > 0) {
      const binding = finalFloorBinding(index);
      return Boolean(fragment.floorMask?.[index] && !fragment.wallMask?.[index] && binding?.material === directMaterial);
    }
    const binding = finalWallBinding(index);
    return Boolean(fragment.wallMask?.[index] && !fragment.floorMask?.[index] && binding?.material === directMaterial);
  };
  if (complete) for (let index = 0; index < area; index++) {
    if (!assignedIndices[index]) continue;
    const categoryValue = Number(data[index]);
    const categoryIndex = Number.isFinite(categoryValue) ? Math.max(0, Math.floor(categoryValue)) : 0;
    const row = categoryRows.get(categoryIndex);
    if (!row) continue;
    if (isFixedBorderIndex(bounds, index)) {
      const category = categoryByIndex.get(categoryIndex) || null;
      const binding = finalWallBinding(index);
      const expectedMaterial = materialForBiomeWall(category);
      if (fragment.wallMask?.[index] && !fragment.floorMask?.[index] && binding?.material === expectedMaterial) {
        const evidence = row.owningAlternateChannels["host-fixed-border"];
        evidence.readableFinalCellCount += 1;
        evidence.observedFinalReadableRepresentation = {
          kind: "category-linked-biome-wall",
          material: binding.material,
          cellCount: evidence.readableFinalCellCount
        };
      }
      continue;
    }
    const routeOwned = routeCells.has(index);
    const ridgeOwned = ridgeCells.has(index) && !routeOwned;
    if (routeOwned) {
      const floorBinding = finalFloorBinding(index);
      if (fragment.protectedRouteMask?.[index] && fragment.floorMask?.[index] && !fragment.wallMask?.[index]
        && typeof floorBinding?.material === "string" && floorBinding.material.length > 0) {
        row.owningAlternateChannels["k2-protected-route"].readableFinalCellCount += 1;
        row.owningAlternateChannels["k2-protected-route"].observedFinalReadableRepresentation = {
          kind: "passable-route-floor",
          material: floorBinding.material,
          cellCount: row.owningAlternateChannels["k2-protected-route"].readableFinalCellCount
        };
      }
      continue;
    }
    if (ridgeOwned) {
      const wallBinding = finalWallBinding(index);
      if (fragment.wallMask?.[index] && !fragment.floorMask?.[index]
        && typeof wallBinding?.material === "string" && wallBinding.material.length > 0) {
        row.owningAlternateChannels["k1-ridge"].readableFinalCellCount += 1;
        row.owningAlternateChannels["k1-ridge"].observedFinalReadableRepresentation = {
          kind: "ridge-wall",
          material: wallBinding.material,
          cellCount: row.owningAlternateChannels["k1-ridge"].readableFinalCellCount
        };
      }
      continue;
    }
    const semanticOwner = semanticOwnersByCell?.[index] || null;
    if (semanticOwner && !hasDirectBiomeRepresentation(index, categoryIndex)) {
      const evidence = alternateEvidenceFor(row, semanticOwner.channel);
      evidence.sourceCellCount += 1;
      row.overriddenCellCount += 1;
      const binding = semanticOwner.layer === "wall" ? finalWallBinding(index) : finalFloorBinding(index);
      const readable = semanticOwner.layer === "wall"
        ? fragment.wallMask?.[index] && !fragment.floorMask?.[index]
        : fragment.floorMask?.[index] && !fragment.wallMask?.[index];
      if (readable && binding?.material === semanticOwner.material) {
        evidence.readableFinalCellCount += 1;
        evidence.observedFinalReadableRepresentation = {
          kind: semanticOwner.layer === "wall" ? "declared-wall-material" : "declared-floor-material",
          material: binding.material,
          cellCount: evidence.readableFinalCellCount
        };
      }
      continue;
    }
    row.eligibleDirectCellCount += 1;
    if (hasDirectBiomeRepresentation(index, categoryIndex)) row.directReadableFinalCellCount += 1;
  }
  const rows = [...categoryRows.values()].sort((left, right) => left.categoryIndex - right.categoryIndex);
  for (const row of rows) {
    if (row.status !== "invalid-assignment") {
      row.status = row.formalSourceCellCount === 0
        ? "unassigned"
        : row.eligibleDirectCellCount === 0 ? "assigned-fully-overridden" : "assigned-direct-eligible";
    }
    row.directReadableCoverage = row.eligibleDirectCellCount > 0
      ? +(row.directReadableFinalCellCount / row.eligibleDirectCellCount).toFixed(4)
      : 0;
    row.owningAlternateChannels = Object.fromEntries(Object.entries(row.owningAlternateChannels)
      .filter(([, evidence]) => evidence.sourceCellCount > 0));
  }
  return { complete: complete && invalidAssignmentCount === 0, categories: rows };
}

function landmarkCell(fragment, preferred, occupied, worldBounds = null) {
  const bounds = fragment.bounds;
  if (!preferred || !Number.isFinite(Number(preferred.x)) || !Number.isFinite(Number(preferred.y))) return -1;
  const originX = Math.floor(Number(preferred.x));
  const originY = Math.floor(Number(preferred.y));
  const maximumRadius = worldBounds ? Math.max(worldBounds.width, worldBounds.height) : 64;
  for (let radius = 0; radius <= maximumRadius; radius++) {
    const candidates = [];
    for (let dy = -radius; dy <= radius; dy++) {
      const dx = radius - Math.abs(dy);
      candidates.push({ x: originX - dx, y: originY + dy }, ...(dx ? [{ x: originX + dx, y: originY + dy }] : []));
    }
    candidates.sort((left, right) => left.y - right.y || left.x - right.x);
    for (const candidate of candidates) {
      if (worldBounds && (candidate.x < worldBounds.x || candidate.y < worldBounds.y
        || candidate.x >= worldBounds.x + worldBounds.width || candidate.y >= worldBounds.y + worldBounds.height)) continue;
      const index = localIndex(bounds, candidate.x, candidate.y);
      if (index < 0) return -1;
      if (!worldInterior(bounds, index, worldBounds) || occupied.has(index)) continue;
      if (fragment.floorMask[index] && !fragment.wallMask[index]) return index;
    }
  }
  return -1;
}

function mergeSet(target, source) {
  for (const value of source) target.add(value);
}

export const WORLDGEN45_SEMANTIC_PROJECTION_VERSION = "worldgen45-semantic-projection-v6";

/**
 * Convert already-materialized Geography semantics into MapFragment presentation.
 * This is host-owned and intentionally consumes only typed stage outputs; it
 * never mutates formal stage values.  Environmental Field scalar values are
 * consumed only when the Biome output explicitly declares the field kind; the
 * resulting mapping is a deterministic floor decoration and never collision.
 */
export function projectGeographyVisuals(fragment, view, boundsValue, contextOptions = {}) {
  const coastStyle=coastPresentation(view?.worldGeography?.coastMaterialPolicy);
  const context = boundsValue?.windowBounds ? boundsValue : contextOptions;
  const windowBoundsValue = boundsValue?.windowBounds || boundsValue;
  const bounds = normalizeWorldgen45Bounds(windowBoundsValue, "$worldgen45.semanticProjection.windowBounds");
  const selectedWorldBounds = context?.worldBounds !== undefined
    ? context.worldBounds
    : view && Object.hasOwn(view, "worldBounds")
      ? view.worldBounds
      : view?.canonicalBounds ?? bounds;
  const worldBounds = selectedWorldBounds === null
    ? null
    : normalizeWorldgen45Bounds(selectedWorldBounds, "$worldgen45.semanticProjection.worldBounds");
  if (!sameBounds(fragment?.bounds, bounds)) throw new Error("semantic projection boundsとMapFragment boundsが一致しません");
  const localCollisionOwnershipMask = context?.localCollisionOwnershipMask || null;
  const localDecorationOwnershipMask = context?.localDecorationOwnershipMask || null;
  // MEX-11.6 AMEND-v2 (opt-in, fungal site selection only): exact Composite
  // member cells excluded from this landscape decoration writer. Grants nothing.
  const decorationReservationMask = context?.decorationReservationMask || null;
  const localMaterialOwnershipMask = context?.localMaterialOwnershipMask || null;
  const localObjectOwnershipMask = context?.localObjectOwnershipMask || null;
  const localPatchArea = areaOf(bounds);
  for (const [label, mask] of [["collision", localCollisionOwnershipMask], ["material", localMaterialOwnershipMask], ["object", localObjectOwnershipMask], ["decoration", localDecorationOwnershipMask], ["decoration reservation", decorationReservationMask]]) {
    if (mask !== null && (!(mask instanceof Uint8Array) || mask.length !== localPatchArea)) {
      throw new Error(`MME local ${label} ownership maskとMapFragment boundsが一致しません`);
    }
  }
  const routeFeatures = materializedRouteFeatures(view, bounds, worldBounds);
  const ridgeSourceCells = declaredRidgeCells(view, bounds);

  const floors = createBindingRegistry("floor", localCollisionOwnershipMask || localMaterialOwnershipMask ? fragment.floorBindings : null);
  const walls = createBindingRegistry("wall", localCollisionOwnershipMask || localMaterialOwnershipMask ? fragment.wallBindings : null);
  const objects = createBindingRegistry("object", localCollisionOwnershipMask || localDecorationOwnershipMask || localObjectOwnershipMask ? fragment.objectBindings : null);
  const decorations = createBindingRegistry("decoration", localDecorationOwnershipMask ? fragment.decorationBindings : null);
  const wallMaterialCells = new Set();
  const decorationCells = new Set();
  const biomeDecorationCells = new Set();
  const decorationPriorityByCell = new Int16Array(fragment.decorationMap.length);
  decorationPriorityByCell.fill(-1);
  const decorationAuthorityByCell = new Array(fragment.decorationMap.length).fill("");
  const decorationDensitySampleByCell = new Int16Array(fragment.decorationMap.length);
  decorationDensitySampleByCell.fill(-1);
  const floorPriority = new Uint8Array(fragment.floorMask.length);
  const visualOwnerByCell = new Array(fragment.floorMask.length).fill(null);
  const biomeMaterialByCell = new Map();
  const biomePreservationCells = new Set();
  const watershedIdentityByCell = new Map();
  const stats = {
    version: WORLDGEN45_SEMANTIC_PROJECTION_VERSION,
    generic: true,
    resourceIdSpecialCaseCount: 0,
    biomeCells: 0,
    biomeCategoryCount: 0,
    biomeMaterialCount: 0,
    biomeFinalCells: 0,
    biomeFinalMaterialCount: 0,
    biomeWallCells: 0,
    biomeWallMaterialCount: 0,
    biomeWallWaterCells: 0,
    biomeWallReadableCells: 0,
    biomeDecorationCells: 0,
    biomeSourceCellsByCategory: {},
    biomeFinalCellsByCategory: {},
    biomeFinalCoverageByCategory: {},
    biomeEligibleSourceCellsByCategory: {},
    biomeEligibleFinalCellsByCategory: {},
    biomeEffectiveFinalCoverageByCategory: {},
    biomeOverriddenCellsByCategory: {},
    biomeMinimumFinalCoverage: 0,
    voronoiProvinceCount: 0,
    voronoiProvinceCells: 0,
    voronoiBoundaryCells: 0,
    voronoiBoundaryDecorationCells: 0,
    voronoiProvinceMaterialCount: 0,
    voronoiBoundaryContrast: 0,
    ecotonePlans: 0,
    ecotoneActivePlans: 0,
    ecotoneInactivePlans: 0,
    ecotoneCells: 0,
    ecotoneReadableCells: 0,
    k1Features: 0,
    k1ReadableCells: 0,
    k1DistanceProjectionCells: { river: 0, coast: 0, ridge: 0, valley: 0 },
    k1DistanceProjectionSources: { river: new Set(), coast: new Set(), ridge: new Set(), valley: new Set() },
    ridgeVisualCells: 0,
    ridgeBarrierCells: 0,
    ridgeFallbackCells: 0,
    watershedIdentityCount: 0,
    watershedDecorationCells: 0,
    k2FeatureSets: 0,
    routeSets: 0,
    routes: 0,
    routeCells: 0,
    routeBoundaryCells: 0,
    routeRelocatedCells: 0,
    routeMaterialCells: 0,
    protectedConnectors: 0,
    infrastructureFeatureSets: 0,
    infrastructureLandmarks: 0,
    settlementAnchors: 0,
    settlementInWindowAnchors: 0,
    settlementLandmarks: 0,
    settlementLandmarkCells: 0,
    settlementDistanceBandCount: 0,
    settlementGradientCells: 0,
    decorationCells: 0,
    objectCells: 0,
    wallMaterialCells: 0,
    environmentalFieldCount: Object.keys(view?.fieldSnapshots || {}).length,
    environmentalFieldProjectionCount: 0,
    environmentalFieldProjectionByKind: {},
    environmentalFieldCollisionProjectionCount: 0
  };

  // Connectivity repair may turn a wall cell into a floor after this
  // projection has run.  Reserve a valid floor binding for that lifecycle
  // transition; semantic layers overwrite it only on cells they can explain.
  const defaultFloorBindingIndex = floors.ensure(geographyTerrainFallbackBinding("floor"));
  for (let index = 0; index < fragment.floorMaterialMap.length; index++) {
    if (!localMaterialOwnershipMask?.[index] && (!localCollisionOwnershipMask?.[index] || !fragment.floorBindings[fragment.floorMaterialMap[index]])) {
      fragment.floorMaterialMap[index] = defaultFloorBindingIndex;
    }
  }

  // FixedWorldMap owns the final border closure and may turn the outer ring
  // into walls after this projection returns.  Reserve the same explicit
  // wall material for that host-owned lifecycle step so those generated wall
  // cells never fall back to a neutral visual.
  const defaultWallBindingIndex = walls.ensure(geographyTerrainFallbackBinding("wall"));
  for (let index = 0; index < fragment.wallMaterialMap.length; index++) {
    if (atWorldBoundary(bounds, index, worldBounds)
      || (localCollisionOwnershipMask?.[index] && !fragment.wallBindings[fragment.wallMaterialMap[index]])) {
      fragment.wallMaterialMap[index] = defaultWallBindingIndex;
    }
  }

  const setFloor = (index, material, priority = 10, ownerChannel = null) => {
    if (index < 0 || !fragment.floorMask[index] || fragment.wallMask[index]) return false;
    if (localCollisionOwnershipMask?.[index] || localMaterialOwnershipMask?.[index]) return false;
    if (priority > 10 && biomePreservationCells.has(index)
      && !(ownerChannel === "settlement-site" && fragment.protectedRouteMask[index])) return false;
    if (priority < floorPriority[index]) return false;
    fragment.floorMaterialMap[index] = floors.ensure(standardBinding(material));
    floorPriority[index] = priority;
    if (ownerChannel) visualOwnerByCell[index] = { channel: ownerChannel, layer: "floor", material };
    return true;
  };
  const setWall = (index, material, ownerChannel = null) => {
    if (index < 0 || !fragment.wallMask[index] || fragment.floorMask[index]) return false;
    if (localCollisionOwnershipMask?.[index] || localMaterialOwnershipMask?.[index]) return false;
    fragment.wallMaterialMap[index] = walls.ensure(standardBinding(material));
    wallMaterialCells.add(index);
    if (ownerChannel) visualOwnerByCell[index] = { channel: ownerChannel, layer: "wall", material };
    return true;
  };
  const setRidgeBarrier = index => {
    if (index < 0 || !fragment.floorMask[index] || fragment.wallMask[index]) return false;
    if (localCollisionOwnershipMask?.[index]) {
      throw new Error("K1 ridge collision conflicts with an MME-owned local patch cell");
    }
    fragment.floorMask[index] = 0;
    fragment.wallMask[index] = 1;
    return setWall(index, "wall-cliff-rock", "k1-ridge");
  };
  const setObject = (index, asset) => {
    if (index < 0 || !fragment.floorMask[index] || fragment.wallMask[index] || fragment.objectMap[index] || localObjectOwnershipMask?.[index]) return false;
    fragment.objectMap[index] = objects.ensure(objectBinding(asset));
    fragment.objectCollisionMask[index] = 0;
    return true;
  };

  for (let index = 0; index < fragment.wallMask.length; index++) if (fragment.wallMask[index]) {
    setWall(index, "wall-earth-bank");
  }

  const biomePayload = payloadOf(view?.biomeAssignment);
  const biomeData = exactArray(biomePayload?.data ? { ...biomePayload, data: biomePayload.data } : null, bounds);
  const biomeCategories = Array.isArray(biomePayload?.categories) ? biomePayload.categories : [];
  const biomeCategoryByIndex = new Map(biomeCategories.map((category, index) => [Number(category?.index ?? index), category]));
  const biomeMaterials = new Set();
  const biomeCategoriesSeen = new Set();
  const biomeMaterialByCategory = new Map();
  const biomeCategoryByCell = new Map();
  const categoryForCell = index => {
    const categoryIndex = biomeCategoryByCell.get(index);
    return categoryIndex === undefined
      ? null
      : biomeCategoryByIndex.get(categoryIndex) || biomeCategories[categoryIndex] || null;
  };
  const biomeSemanticText = new Map();
  const categoryTextForCell = index => {
    const category = categoryForCell(index);
    if (!biomeSemanticText.has(category)) biomeSemanticText.set(category, semanticText(category));
    return biomeSemanticText.get(category);
  };
  const setDecoration = (index, asset, channel, options = null) => {
    if (index < 0 || !fragment.floorMask[index] || fragment.wallMask[index]) return false;
    if (localDecorationOwnershipMask?.[index]) return false;
    if (decorationReservationMask?.[index]) return false;
    const policy = DECORATION_CHANNEL_POLICY[channel];
    if (!policy) throw new Error(`unknown W45 decoration channel: ${channel}`);

    const candidatePriority = policy.priority;
    const currentPriority = decorationPriorityByCell[index];
    if (currentPriority > candidatePriority) return false;
    const tieKey = options?.tieKey || "";
    const candidateAuthority = `${channel}:${tieKey}:${asset || ""}`;
    const currentAuthority = decorationAuthorityByCell[index];
    // Equal-priority candidates use a stable key rather than pass visitation order.
    if (currentPriority === candidatePriority && currentAuthority) {
      if (candidateAuthority === currentAuthority) return true;
      if (candidateAuthority > currentAuthority) return false;
    }

    if (asset) {
      const categoryText = categoryTextForCell(index);
      if (isBuiltEnvironmentText(categoryText) && !channel.startsWith("urban")) return false;
      const requestedDensity = options?.density;
      let densityLimit = requestedDensity !== null && requestedDensity !== undefined && Number.isFinite(Number(requestedDensity))
        ? Number(requestedDensity)
        : policy.density;
      if (contains(categoryText, "marsh", "swamp", "wetland", "wet", "river", "coast")
        && ["settlementGradient", "ecotone", "coast", "river"].includes(channel)) {
        densityLimit = Math.min(0.34, densityLimit + 0.04);
      }
      if (contains(categoryText, "desert", "dune", "sand", "badland", "snow", "tundra", "frost", "ice", "rock", "mountain", "highland")
        && ["biome", "voronoiProvince", "voronoiBoundary", "settlementGradient"].includes(channel)) {
        densityLimit = Math.min(densityLimit, 0.16);
      }
      let sample = decorationDensitySampleByCell[index];
      if (sample < 0) {
        sample = stableChoice(index, "w45-decoration-composition-density", 1000, bounds);
        decorationDensitySampleByCell[index] = sample;
      }
      if (sample >= Math.max(0, Math.min(1, densityLimit)) * 1000) return false;
      fragment.decorationMap[index] = decorations.ensure(decorationBinding(asset));
      decorationCells.add(index);
    } else {
      if (!policy.reserve) return false;
      fragment.decorationMap[index] = 0;
      decorationCells.delete(index);
    }
    decorationPriorityByCell[index] = candidatePriority;
    decorationAuthorityByCell[index] = candidateAuthority;
    return true;
  };
  const usedBiomeMaterials = new Set();
  if (biomeData && biomeCategories.length > 0) {
    for (let index = 0; index < fragment.floorMask.length; index++) {
      const categoryIndex = Number(biomePayload.data[index]);
      const normalizedCategoryIndex = Number.isFinite(categoryIndex) ? Math.max(0, Math.floor(categoryIndex)) : 0;
      const category = biomeCategoryByIndex.get(normalizedCategoryIndex) || biomeCategories[normalizedCategoryIndex] || null;
      if (isFixedBorderIndex(bounds, index)) {
        // FixedWorldMap owns collision at the requested viewport edge. Keep
        // the formal Biome's existing wall-channel representation so the
        // final wall remains attributable to the category assignment.
        fragment.wallMaterialMap[index] = walls.ensure(standardBinding(materialForBiomeWall(category)));
      }
      if (fragment.wallMask[index] && !fragment.floorMask[index]) {
        setWall(index, materialForBiomeWall(category));
        continue;
      }
      if (!fragment.floorMask[index]) continue;
      let material = biomeMaterialByCategory.get(normalizedCategoryIndex);
      if (!material) {
        material = materialForBiome(category, normalizedCategoryIndex);
        if (usedBiomeMaterials.has(material)) {
          material = DEFAULT_FLOOR_MATERIALS.find(candidate => !usedBiomeMaterials.has(candidate)) || material;
        }
        biomeMaterialByCategory.set(normalizedCategoryIndex, material);
        usedBiomeMaterials.add(material);
      }
      if (setFloor(index, material, 10)) {
        stats.biomeCells += 1;
        biomeMaterials.add(material);
        biomeCategoriesSeen.add(normalizedCategoryIndex);
        biomeMaterialByCell.set(index, material);
        biomeCategoryByCell.set(index, normalizedCategoryIndex);
        const biomeDecoration = decorationForBiome(category);
        if (biomeDecoration && setDecoration(index, biomeDecoration, "biome")) {
          biomeDecorationCells.add(index);
        }
      }
    }
  }
  stats.biomeCategoryCount = biomeCategoriesSeen.size;
  stats.biomeMaterialCount = biomeMaterials.size;
  stats.biomeDecorationCells = biomeDecorationCells.size;
  if (stats.biomeCells) fragment.visualTags.add("worldgen45:semantic-projection:biome");

  const intent = payloadOf(view?.settlementIntent);
  const anchors = Array.isArray(intent?.anchors) ? intent.anchors : [];
  const developedAnchors = anchors.filter(isDevelopedSettlementAnchor);
  const isNearDevelopedAnchor = (index, radius = 2) => {
    if (!developedAnchors.length) return false;
    const worldX = bounds.x + index % bounds.width;
    const worldY = bounds.y + Math.floor(index / bounds.width);
    return developedAnchors.some(anchor => {
      const anchorX = Math.floor(Number(anchor.x));
      const anchorY = Math.floor(Number(anchor.y));
      const influence = Number(anchor.visualRadius ?? anchor.influenceRadius ?? anchor.radius);
      const effectiveRadius = Number.isFinite(influence) ? Math.max(radius, influence) : radius;
      return Math.abs(worldX - anchorX) + Math.abs(worldY - anchorY) <= effectiveRadius;
    });
  };
  const isDevelopedCell = index => isBuiltEnvironmentText(categoryTextForCell(index))
    || isNearDevelopedAnchor(index);

  const routeCells = new Set();
  const routeMaterialByCell = new Map();
  const formalLand = payloadOf(view?.landmassSnapshot)?.data;
  const infrastructureCandidates = [];
  for (const [identity, typed] of Object.entries(view?.secondaryFeatures || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    stats.k2FeatureSets += 1;
    const routeFeature = routeFeatures.get(identity);
    const kind = routeFeature?.kind || routeKind(payload);
    if (kind) {
      stats.routeSets += 1;
      stats.routes += 1;
      // protectedConnectors contains requested endpoint metadata.  The
      // materialized items/raster above are the only authoritative geometry;
      // K2 may repair requested endpoints off water before storing that path.
      stats.routeBoundaryCells += routeFeature?.boundaryCells || 0;
      stats.routeRelocatedCells += routeFeature?.boundaryCells || 0;
      for (const routeIndex of routeFeature?.routeIndices || []) {
        if (localCollisionOwnershipMask?.[routeIndex] || localDecorationOwnershipMask?.[routeIndex]) {
          throw new Error("K2 protected route conflicts with an MME-owned local patch cell");
        }
        routeCells.add(routeIndex);
        const crossing = routeFeature.crossingByCell.get(routeIndex);
        const causeway = payload.semanticRole === "gate-n-island-causeway"
          || (crossing && crossing !== "fracture-pass" && formalLand?.[routeIndex] === 0);
        const urban = !crossing && (isDevelopedCell(routeIndex) || isUrbanInfrastructurePayload(payload));
        const material = causeway ? "surface-wood-floor"
          : crossing === "fracture-pass" ? "surface-gravel"
          : urban ? "surface-paved-road" : naturalRouteMaterial(categoryForCell(routeIndex));
        const previous = routeMaterialByCell.get(routeIndex);
        if (!previous || crossing || causeway || (urban && !previous.urban && !previous.crossing)) {
          routeMaterialByCell.set(routeIndex, { material, urban, crossing });
        }
      }
      if (Array.isArray(payload.protectedConnectors)) stats.protectedConnectors += payload.protectedConnectors.length;
      fragment.visualTags.add(`worldgen45:k2:${kind}`);
    } else if (contains(semanticText(payload), "infrastructure")) {
      stats.infrastructureFeatureSets += 1;
      const canonicalPoints = [];
      addFeaturePoints(canonicalPoints, payload.anchor || payload.landmark || payload.items);
      infrastructureCandidates.push(canonicalPoints);
      fragment.visualTags.add("worldgen45:k2:infrastructure");
    }
  }
  for (const index of routeCells) {
    fragment.floorMask[index] = 1;
    fragment.wallMask[index] = 0;
    fragment.protectedRouteMask[index] = 1;
  }
  stats.routeCells = routeCells.size;
  const biomeCellsByCategory = new Map();
  for (const [index] of biomeMaterialByCell) {
    if (routeCells.has(index) || !fragment.floorMask[index] || fragment.wallMask[index]) continue;
    const categoryIndex = biomeCategoryByCell.get(index);
    if (!biomeCellsByCategory.has(categoryIndex)) biomeCellsByCategory.set(categoryIndex, []);
    biomeCellsByCategory.get(categoryIndex).push(index);
  }
  for (const [categoryIndex, indices] of biomeCellsByCategory) {
    const stable = indices.filter(index => stableChoice(index, `biome-region:${categoryIndex}`, 100, bounds) < BIOME_REGION_PRESERVATION_PERCENT);
    for (const index of stable) biomePreservationCells.add(index);
    const stableNonRidge = stable.some(index => !ridgeSourceCells.has(index));
    if (!stableNonRidge) {
      const nonRidge = indices.filter(index => !ridgeSourceCells.has(index));
      if (nonRidge.length) {
        const anchor = [...nonRidge].sort((left, right) => {
          const leftX = bounds.x + left % bounds.width;
          const rightX = bounds.x + right % bounds.width;
          const leftY = bounds.y + Math.floor(left / bounds.width);
          const rightY = bounds.y + Math.floor(right / bounds.width);
          return leftY - rightY || leftX - rightX;
        })[0];
        biomePreservationCells.add(anchor);
      }
    }
    if (!stable.length && indices.length) {
      // Small categories still need one deterministic readable region. The
      // fallback is ordered by global coordinates, not crop-local insertion,
      // so it remains stable for normal overlapping windows.
      const anchor = [...indices].sort((left, right) => {
        const leftX = bounds.x + left % bounds.width;
        const rightX = bounds.x + right % bounds.width;
        const leftY = bounds.y + Math.floor(left / bounds.width);
        const rightY = bounds.y + Math.floor(right / bounds.width);
        return leftY - rightY || leftX - rightX;
      })[0];
      biomePreservationCells.add(anchor);
    }
  }

  // The formal Voronoi strategy exposes its canonical spacing and global
  // coordinate policy, but its categorical result may legitimately collapse
  // to one archetype in a crop.  Reconstruct the declared site partition for
  // player-facing province material and boundary decoration without changing
  // the formal Biome raster.
  const voronoiSitesByCell = new Map();
  const voronoiBoundaryEdges = [];
  const biomeStrategy = String(biomePayload?.strategy || "").toLowerCase();
  const voronoiSpacing = Number(biomePayload?.strategyParameters?.siteSpacing);
  if (biomeStrategy === "voronoi-ecology" && Number.isFinite(voronoiSpacing) && voronoiSpacing > 0) {
    const voronoiSites = new Map();
    const worldSeed = Number.isFinite(Number(view?.worldSeed)) ? Number(view.worldSeed) : 0;
    for (let index = 0; index < fragment.floorMask.length; index++) {
      if (!fragment.floorMask[index] || fragment.wallMask[index]) continue;
      const worldX = bounds.x + index % bounds.width;
      const worldY = bounds.y + Math.floor(index / bounds.width);
      const site = voronoiSiteAt(worldSeed, worldX, worldY, voronoiSpacing);
      voronoiSitesByCell.set(index, site);
      if (!voronoiSites.has(site.key)) voronoiSites.set(site.key, site);
      setFloor(index, voronoiProvinceMaterial(worldSeed, site), 11, "biome-voronoi");
      setDecoration(index, voronoiProvinceDecoration(worldSeed, site), "voronoiProvince", { tieKey: site.key });
    }
    for (const [index, site] of voronoiSitesByCell) {
      const x = index % bounds.width;
      const y = Math.floor(index / bounds.width);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const neighbor = voronoiSitesByCell.get((y + dy) * bounds.width + x + dx);
        if (neighbor && neighbor.key !== site.key) voronoiBoundaryEdges.push([index, (y + dy) * bounds.width + x + dx]);
      }
    }
    const boundaryCells = new Set(voronoiBoundaryEdges.flat());
    for (const index of boundaryCells) {
      if (routeCells.has(index)) continue;
      if (setDecoration(index, "core:decor-moss-patch", "voronoiBoundary")) stats.voronoiBoundaryDecorationCells += 1;
    }
    stats.voronoiProvinceCount = voronoiSites.size;
    stats.voronoiProvinceCells = voronoiSitesByCell.size;
    stats.voronoiBoundaryCells = boundaryCells.size;
    if (voronoiSites.size) fragment.visualTags.add("worldgen45:semantic-projection:voronoi-province");
  }

  // Only fields explicitly declared by the Biome Architecture provenance or
  // its requiredEnvironmentalKinds are eligible for presentation.  This
  // keeps Environmental Fields from becoming an accidental generic collision
  // channel while still making a selected scalar value observable to players.
  const declaredFieldDescriptors = [
    ...(Array.isArray(biomePayload?.provenance?.effectiveEnvironmentalFields)
      ? biomePayload.provenance.effectiveEnvironmentalFields : []),
    ...(Array.isArray(biomePayload?.strategyParameters?.requiredEnvironmentalKinds)
      ? biomePayload.strategyParameters.requiredEnvironmentalKinds.map(kind => ({ kind })) : [])
  ];
  for (const [fieldId, typed] of Object.entries(view?.fieldSnapshots || {})) {
    const payload = payloadOf(typed);
    const identifiers = [fieldId, payload?.fieldId, payload?.fieldKind, payload?.field, payload?.kind]
      .filter(value => typeof value === "string").map(value => value.toLowerCase());
    const declaration = declaredFieldDescriptors.find(candidate => {
      const declared = [candidate?.kind, candidate?.requestedResource, candidate?.resolvedResource]
        .filter(value => typeof value === "string").map(value => value.toLowerCase());
      return declared.some(value => identifiers.includes(value) || identifiers.some(identifier => identifier.endsWith(`:${value}`)));
    });
    const fieldKind = String(declaration?.kind || "").toLowerCase();
    if (!declaration || !fieldKind) continue;
    const data = numericValues(payload, bounds);
    const range = fieldBandRange(payload, data);
    if (!data || !range) continue;
    let projected = 0;
    for (let index = 0; index < data.length; index++) {
      if (!fragment.floorMask[index] || fragment.wallMask[index] || routeCells.has(index)) continue;
      const band = valueBand(data[index], range);
      if (!band || !setDecoration(index, fieldDecorationFor(fieldKind, band), "environmental", { tieKey: `${fieldKind}:${band}` })) continue;
      projected += 1;
    }
    if (projected > 0) {
      stats.environmentalFieldProjectionCount += projected;
      stats.environmentalFieldProjectionByKind[fieldKind] = (stats.environmentalFieldProjectionByKind[fieldKind] || 0) + projected;
      fragment.visualTags.add(`worldgen45:environmental-field:${fieldKind}`);
    }
  }

  const k1ChannelSets = {
    river: new Set(),
    coast: new Set(),
    ridge: new Set(),
    valley: new Set(),
    watershed: new Set()
  };
  const k1DistanceProjectionByCell = new Map();
  const k1DistanceDecorationChannel = Object.freeze({
    river: "k1DistanceRiver",
    coast: "k1DistanceCoast",
    ridge: "k1DistanceRidge",
    valley: "k1DistanceValley"
  });
  const k1DistanceProjectionCandidates = {
    river: new Map(),
    coast: new Map(),
    ridge: new Map(),
    valley: new Map()
  };
  for (const [identity, typed] of Object.entries(view?.primaryNaturalFeatures || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    stats.k1Features += 1;
    const network = payloadOf(view?.primaryNetworks?.[identity]);
    const declaredFeatureKind = [
      network?.kind,
      network?.featureKind,
      payload?.featureKind,
      payload?.kind
    ].find(value => typeof value === "string" && value.length > 0);
    const river = featureCells(payload, bounds, ["riverMask"], ["riverItems", "riverNetwork"]);
    const coast = featureCells(payload, bounds, ["coastMask"], ["coastItems"]);
    const ridge = featureCells(payload, bounds, ["ridgeMask"], ["ridgeItems"]);
    const ridgeDistance = numericValues(payload?.distanceToRidge, bounds);
    if (ridgeDistance) for (let index = 0; index < ridgeDistance.length; index++) {
      if (Number.isFinite(Number(ridgeDistance[index])) && Number(ridgeDistance[index]) === 0) ridge.add(index);
    }
    if (!ridge.size) {
      const fallback = ridgeFallbackCells(payload, declaredFeatureKind, bounds);
      stats.ridgeFallbackCells += fallback.size;
      mergeSet(ridge, fallback);
    }
    const valley = featureCells(payload, bounds, ["valleyMask"], ["valleyItems"]);
    const watershed = featureCells(payload, bounds, ["watershedIds"], ["watershedItems"]);
    for (const [kind, key, priority] of [
      ["river", "distanceToRiver", 16],
      ["coast", "distanceToCoast", 15],
      ["ridge", "distanceToRidge", 14],
      ["valley", "distanceToValley", 13]
    ]) {
      const distance = distanceSource(payload, key, declaredFeatureKind, bounds);
      if (!distance) continue;
      const { values: distances, source } = distance;
      const range = distance.range;
      if (!range) continue;
      stats.k1DistanceProjectionSources[kind].add(source);
      for (let index = 0; index < distances.length; index++) {
        if (!fragment.floorMask[index] || fragment.wallMask[index] || routeCells.has(index)) continue;
        const band = valueBand(distances[index], range);
        const material = distanceMaterialFor(kind, band);
        if (!material) continue;
        const candidate = { kind, material, band, priority };
        k1DistanceProjectionCandidates[kind].set(index, candidate);
        const previous = k1DistanceProjectionByCell.get(index);
        if (!previous || priority > previous.priority) k1DistanceProjectionByCell.set(index, candidate);
      }
    }
    const watershedIds = numericValues(payload?.watershedIds, bounds);
    if (watershedIds) for (let index = 0; index < watershedIds.length; index++) {
      const identityValue = Number(watershedIds[index]);
      if (identityValue > 0 && !watershedIdentityByCell.has(index)) watershedIdentityByCell.set(index, identityValue);
    }
    mergeSet(k1ChannelSets.river, river);
    mergeSet(k1ChannelSets.coast, coast);
    mergeSet(k1ChannelSets.ridge, ridge);
    mergeSet(k1ChannelSets.valley, valley);
    mergeSet(k1ChannelSets.watershed, watershed);
  }
  const k1Readable = new Set();
  const projectedDistanceCells = {
    river: new Set(),
    coast: new Set(),
    ridge: new Set(),
    valley: new Set()
  };
  for (const [index, projection] of k1DistanceProjectionByCell) {
    const projected = setFloor(index, projection.material, projection.priority, `k1-distance-${projection.kind}`)
      || setDecoration(index, distanceDecorationFor(projection.kind, projection.band), k1DistanceDecorationChannel[projection.kind]);
    if (!projected) continue;
    projectedDistanceCells[projection.kind].add(index);
    k1Readable.add(index);
  }
  // Distance fields are independent semantic channels.  When two fields
  // share a walkable cell, retain the highest-priority floor material above
  // but expose the other declared distance through deterministic decoration.
  for (const [kind, candidates] of Object.entries(k1DistanceProjectionCandidates)) {
    for (const [index, projection] of candidates) {
      if (k1DistanceProjectionByCell.get(index)?.kind === kind) continue;
      if (setDecoration(index, distanceDecorationFor(kind, projection.band), k1DistanceDecorationChannel[kind])) projectedDistanceCells[kind].add(index);
    }
  }
  for (const [kind, cells] of Object.entries(projectedDistanceCells)) stats.k1DistanceProjectionCells[kind] = cells.size;
  for (const index of k1ChannelSets.watershed) {
    if (!fragment.floorMask[index] || fragment.wallMask[index]) continue;
    const identity = watershedIdentityByCell.get(index) || index;
    if (stableChoice(index, `watershed-material:${identity}`, 5, bounds) === 0
      && setFloor(index, materialForWatershed(identity), 12, "k1-watershed")) k1Readable.add(index);
    if (setDecoration(index, naturalDecorationForBand(Math.abs(Math.floor(Number(identity) || 0)) % 3), "watershed", { tieKey: String(identity) })) {
      stats.watershedDecorationCells += 1;
    }
  }
  stats.watershedIdentityCount = new Set(watershedIdentityByCell.values()).size;
  for (const index of k1ChannelSets.valley) if (!routeCells.has(index) && stableChoice(index, "valley-contrast", 4, bounds) === 0) {
    // Valley identity must remain visible when its distance raster overlaps
    // another K1 distance channel; ridge/coast/river explicit masks below
    // still retain their stronger terrain-specific priorities.
    if (setFloor(index, "surface-mud", 22, "k1-valley")) k1Readable.add(index);
  }
  for (const index of k1ChannelSets.coast) {
    if (setFloor(index, "surface-riverbank", 30, "k1-coast")) k1Readable.add(index);
    else if (setWall(index, coastStyle.wall, "k1-coast")) k1Readable.add(index);
    setDecoration(index, coastStyle.decoration, "coast");
  }
  for (const index of k1ChannelSets.river) {
    if (setFloor(index, "surface-river", 31, "k1-river")) k1Readable.add(index);
    else if (setWall(index, "wall-canal", "k1-river")) k1Readable.add(index);
    setDecoration(index, "core:decor-reed-clump", "river");
  }
  for (const index of k1ChannelSets.ridge) {
    if (routeCells.has(index)) continue;
    // A declared ridge is a player-facing collision boundary. K2 route cells
    // are handled above as an explicit passable exception and therefore never
    // become ridge barriers; every other land ridge cell must remain a wall
    // after the host-owned FixedWorldMap finalization.
    if (setRidgeBarrier(index)) {
      stats.ridgeBarrierCells += 1;
      k1Readable.add(index);
      stats.ridgeVisualCells += 1;
    } else if (setFloor(index, "surface-cliff", 32, "k1-ridge") || setWall(index, "wall-cliff-rock", "k1-ridge")) {
      k1Readable.add(index);
      stats.ridgeVisualCells += 1;
    }
  }
  if (k1ChannelSets.river.size) fragment.visualTags.add("worldgen45:k1:river");
  if (k1ChannelSets.coast.size) fragment.visualTags.add("worldgen45:k1:coast");
  if (k1ChannelSets.ridge.size) fragment.visualTags.add("worldgen45:k1:ridge");
  if (k1ChannelSets.valley.size) fragment.visualTags.add("worldgen45:k1:valley");
  if (k1ChannelSets.watershed.size) fragment.visualTags.add("worldgen45:k1:watershed");
  stats.k1ReadableCells = k1Readable.size;

  const ecotoneCells = new Set();
  for (const typed of Object.values(view?.ecotonePlans || {})) {
    const payload = payloadOf(typed);
    if (!isPlainObject(payload)) continue;
    stats.ecotonePlans += 1;
    const data = exactArray(payload?.data ? { ...payload, data: payload.data } : null, bounds);
    const strength = exactArray(payload?.transitionStrength ? { ...payload, data: payload.transitionStrength } : null, bounds);
    const cells = new Set();
    if (data) mergeSet(cells, data);
    if (strength) mergeSet(cells, strength);
    if (cells.size) stats.ecotoneActivePlans += 1;
    else stats.ecotoneInactivePlans += 1;
    const categories = Array.isArray(payload.categories) ? payload.categories : [];
    for (const index of cells) {
      if (routeCells.has(index)) continue;
      const categoryIndex = data && payload.data ? Number(payload.data[index]) : 0;
      const category = categories.find(candidate => Number(candidate?.index) === categoryIndex) || categories[categoryIndex] || payload;
      const floorVisible = fragment.floorMask[index] && !fragment.wallMask[index];
      if (floorVisible) {
        setFloor(index, materialForEcotone(category), 20, "ecotone");
        setDecoration(index, "core:decor-moss-patch", "ecotone");
      }
      const wallVisible = !floorVisible && setWall(index, wallMaterialForEcotone(category), "ecotone");
      if (floorVisible || wallVisible) {
        ecotoneCells.add(index);
      }
    }
  }
  stats.ecotoneCells = ecotoneCells.size;
  stats.ecotoneReadableCells = ecotoneCells.size;
  if (stats.ecotonePlans) fragment.visualTags.add("worldgen45:semantic-projection:ecotone");

  for (const [index, material] of routeMaterialByCell) {
    setFloor(index, material.material, 40, "k2-protected-route");
    if (material.urban) {
      setDecoration(index, null, "urbanRouteSurface");
      const signCandidate = stableChoice(index, "urban-road-sign-choice", 5, bounds) === 0;
      if (!signCandidate || !setDecoration(index, "core:decor-road-sign", "urbanRoadsideSign")) {
        setDecoration(index, "core:decor-road-marking", "urbanRoadMarking");
      }
    } else {
      setDecoration(index, null, "naturalRouteSurface");
    }
  }
  stats.routeMaterialCells = routeMaterialByCell.size;
  if (routeCells.size) fragment.visualTags.add("worldgen45:semantic-projection:k2-route");

  const occupiedLandmarks = new Set();
  stats.settlementAnchors = anchors.length;
  const anchorsInWindow = anchors.filter(anchor => localIndex(bounds, anchor?.x, anchor?.y) >= 0);
  stats.settlementInWindowAnchors = anchorsInWindow.length;
  const orderedAnchors = [...anchors].filter(anchor => Number.isFinite(Number(anchor?.x)) && Number.isFinite(Number(anchor?.y)))
    .sort((left, right) => Number(left.y) - Number(right.y) || Number(left.x) - Number(right.x)
      || String(left.id || "").localeCompare(String(right.id || "")));
  const projectSettlementSites = isGateNSettlementIntent(view?.worldGeography?.resourceId, intent);
  for (const anchor of orderedAnchors) {
    const site = projectSettlementSites ? gateNSettlementSite(anchor, {
      isRoad: point => routeCells.has(localIndex(bounds, point.x, point.y)),
      isWater: point => formalLand?.[localIndex(bounds, point.x, point.y)] === 0
    }) : null;
    const siteCells = site?.cells.map(point => localIndex(bounds, point.x, point.y))
      .filter(index => index >= 0 && !routeCells.has(index) && worldInterior(bounds, index, worldBounds)) ?? [];
    let painted = 0;
    for (const index of siteCells) if (setFloor(index, site.material, 46, "settlement-site")) painted++;
    const anchorIndex = localIndex(bounds, anchor.x, anchor.y);
    if (site && !painted && routeCells.has(anchorIndex)) {
      // A coastal pinch may leave only the road's endpoint clear for the harbor deck.
      setFloor(anchorIndex, site.material, 46, "settlement-site");
    }
    const index = siteCells.find(index => fragment.floorMask[index] && !fragment.wallMask[index]
      && !occupiedLandmarks.has(index) && !fragment.objectMap[index])
      ?? landmarkCell(fragment, anchor, occupiedLandmarks, worldBounds);
    if (index < 0) continue;
    const text = [anchor.role, anchor.id].filter(value => typeof value === "string").join(" ").toLowerCase();
    const asset = site?.asset ?? (contains(text, "harbor", "outpost") ? "core:obstacle-stone-lantern" : "core:obstacle-standing-stone");
    if (setObject(index, asset)) {
      occupiedLandmarks.add(index);
      stats.settlementLandmarks += 1;
      stats.objectCells += 1;
      stats.settlementLandmarkCells += 1;
    }
  }
  for (const candidateSet of infrastructureCandidates) {
    const candidates = [...candidateSet].sort((left, right) => left.y - right.y || left.x - right.x);
    // Use a globally ordered point from materialized K2 item geometry. A
    // raster-only crop cannot prove which point is canonical, so it does not
    // place a substitute landmark.
    const canonicalCandidate = candidates[0];
    const index = landmarkCell(fragment, canonicalCandidate, occupiedLandmarks, worldBounds);
    if (index < 0 || index === undefined) continue;
    if (setObject(index, "core:obstacle-standing-stone")) {
      occupiedLandmarks.add(index);
      stats.infrastructureLandmarks += 1;
      stats.objectCells += 1;
    }
  }
  if (stats.settlementAnchors) fragment.visualTags.add("worldgen45:semantic-projection:settlement-anchor");
  if (stats.infrastructureLandmarks) fragment.visualTags.add("worldgen45:semantic-projection:infrastructure");

  const settlementBands = new Set();
  const gradientAnchors = anchors.filter(anchor => Number.isFinite(Number(anchor?.x)) && Number.isFinite(Number(anchor?.y)));
  const canonicalBoundsCandidate = worldBounds || view?.canonicalBounds
    || payloadOf(view?.biomeAssignment)?.sourceBounds
    || Object.values(view?.fieldSnapshots || {}).map(payloadOf).find(payload => payload?.sourceBounds)?.sourceBounds
    || Object.values(view?.primaryNaturalFeatures || {}).map(payloadOf).find(payload => payload?.sourceBounds)?.sourceBounds
    || bounds;
  const canonicalBounds = normalizeWorldgen45Bounds(canonicalBoundsCandidate, "$worldgen45.semanticProjection.canonicalBounds");
  const gradientBounds = canonicalBounds.width >= bounds.width && canonicalBounds.height >= bounds.height
    ? canonicalBounds
    : bounds;
  if (gradientAnchors.length) {
    const bandWidth = Math.max(1, Math.ceil(Math.max(gradientBounds.width, gradientBounds.height) / SETTLEMENT_GRADIENT_DECORATIONS.length));
    for (let index = 0; index < fragment.floorMask.length; index++) {
      if (!fragment.floorMask[index] || fragment.wallMask[index]) continue;
      const worldX = bounds.x + index % bounds.width;
      const worldY = bounds.y + Math.floor(index / bounds.width);
      const distance = Math.min(...gradientAnchors.map(anchor => Math.abs(worldX - Math.floor(Number(anchor.x))) + Math.abs(worldY - Math.floor(Number(anchor.y)))));
      const band = Math.min(SETTLEMENT_GRADIENT_DECORATIONS.length - 1, Math.floor(distance / bandWidth));
      settlementBands.add(band);
      if (routeCells.has(index) || fragment.objectMap[index]) continue;
      const decoration = naturalDecorationForBand(band, categoryForCell(index));
      if (!decoration) continue;
      const density = Math.max(0.12, 0.32 - band * 0.06);
      if (setDecoration(index, decoration, "settlementGradient", { density, tieKey: String(band) })) stats.settlementGradientCells += 1;
    }
  }
  stats.settlementDistanceBandCount = settlementBands.size;

  stats.wallMaterialCells = wallMaterialCells.size;
  stats.decorationCells = decorationCells.size;
  if (biomeData && biomeCategories.length > 0) {
    const finalBiomeWallMaterials = new Set();
    for (let index = 0; index < fragment.wallMask.length; index++) {
      if (!fragment.wallMask[index] || fragment.floorMask[index]) continue;
      stats.biomeWallCells += 1;
      const binding = walls.values[fragment.wallMaterialMap[index]];
      if (!binding?.material) continue;
      stats.biomeWallReadableCells += 1;
      finalBiomeWallMaterials.add(binding.material);
      if (binding.material.endsWith("-as-wall") && binding.material.includes("water")) stats.biomeWallWaterCells += 1;
    }
    stats.biomeWallMaterialCount = finalBiomeWallMaterials.size;
  }
  const finalBiomeMaterials = new Set();
  const finalBiomeCellsByCategory = new Map();
  const eligibleBiomeCellsByCategory = new Map();
  const eligibleBiomeFinalCellsByCategory = new Map();
  const sourceBiomeCellsByCategory = new Map();
  for (const [index, material] of biomeMaterialByCell) {
    const categoryIndex = biomeCategoryByCell.get(index);
    sourceBiomeCellsByCategory.set(categoryIndex, (sourceBiomeCellsByCategory.get(categoryIndex) || 0) + 1);
    const eligible = !ridgeSourceCells.has(index) && !routeCells.has(index);
    if (eligible) eligibleBiomeCellsByCategory.set(categoryIndex, (eligibleBiomeCellsByCategory.get(categoryIndex) || 0) + 1);
    const finalBinding = floors.values[fragment.floorMaterialMap[index]];
    if (fragment.floorMask[index] && finalBinding?.material === material) {
      stats.biomeFinalCells += 1;
      finalBiomeMaterials.add(material);
      finalBiomeCellsByCategory.set(categoryIndex, (finalBiomeCellsByCategory.get(categoryIndex) || 0) + 1);
      if (eligible) eligibleBiomeFinalCellsByCategory.set(categoryIndex, (eligibleBiomeFinalCellsByCategory.get(categoryIndex) || 0) + 1);
    }
  }
  stats.biomeFinalMaterialCount = finalBiomeMaterials.size;
  const sortedCategoryEntries = source => Object.fromEntries([...source.entries()]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([category, count]) => [String(category), count]));
  stats.biomeSourceCellsByCategory = sortedCategoryEntries(sourceBiomeCellsByCategory);
  stats.biomeFinalCellsByCategory = sortedCategoryEntries(finalBiomeCellsByCategory);
  stats.biomeFinalCoverageByCategory = Object.fromEntries([...sourceBiomeCellsByCategory.entries()]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([category, count]) => [
      String(category),
      +(Number(finalBiomeCellsByCategory.get(category) || 0) / Math.max(1, count)).toFixed(4)
    ]));
  stats.biomeEligibleSourceCellsByCategory = sortedCategoryEntries(eligibleBiomeCellsByCategory);
  stats.biomeEligibleFinalCellsByCategory = sortedCategoryEntries(eligibleBiomeFinalCellsByCategory);
  stats.biomeEffectiveFinalCoverageByCategory = Object.fromEntries([...eligibleBiomeCellsByCategory.entries()]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([category, count]) => [
      String(category),
      +(Number(eligibleBiomeFinalCellsByCategory.get(category) || 0) / Math.max(1, count)).toFixed(4)
    ]));
  stats.biomeOverriddenCellsByCategory = Object.fromEntries([...sourceBiomeCellsByCategory.entries()]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([category, count]) => [String(category), count - Number(eligibleBiomeCellsByCategory.get(category) || 0)]));
  const finalCoverageValues = Object.values(stats.biomeFinalCoverageByCategory).map(Number).filter(Number.isFinite);
  stats.biomeMinimumFinalCoverage = finalCoverageValues.length ? Math.min(...finalCoverageValues) : 0;
  if (voronoiSitesByCell.size) {
    const provinceMaterials = new Set();
    for (const index of voronoiSitesByCell.keys()) {
      if (!fragment.floorMask[index] || fragment.wallMask[index]) continue;
      const binding = floors.values[fragment.floorMaterialMap[index]];
      if (binding?.material) provinceMaterials.add(binding.material);
    }
    stats.voronoiProvinceMaterialCount = provinceMaterials.size;
    const eligibleEdges = voronoiBoundaryEdges.filter(([left, right]) =>
      fragment.floorMask[left] && !fragment.wallMask[left]
      && fragment.floorMask[right] && !fragment.wallMask[right]);
    if (eligibleEdges.length) {
      const visualSignature = index => {
        const material = floors.values[fragment.floorMaterialMap[index]]?.material || "";
        const decoration = decorations.values[fragment.decorationMap[index]]?.asset || "";
        return `${material}|${decoration}`;
      };
      stats.voronoiBoundaryContrast = +(eligibleEdges.filter(([left, right]) =>
        visualSignature(left) !== visualSignature(right)).length / eligibleEdges.length).toFixed(4);
    }
  }
  for (let index = 0; index < fragment.floorMask.length; index++) {
    if (fragment.protectedRouteMask[index]) {
      fragment.floorMask[index] = 1;
      fragment.wallMask[index] = 0;
    }
  }
  decorationCells.clear();
  for (let index = 0; index < fragment.decorationMap.length; index++) {
    if (!fragment.floorMask[index] || fragment.wallMask[index]) {
      fragment.decorationMap[index] = 0;
      continue;
    }
    if (fragment.decorationMap[index]) decorationCells.add(index);
  }
  stats.decorationCells = decorationCells.size;
  if (stats.decorationCells) fragment.visualTags.add("worldgen45:semantic-projection:decoration");

  setFragmentBindings(fragment, "floor", floors.values);
  setFragmentBindings(fragment, "wall", walls.values);
  setFragmentBindings(fragment, "object", objects.values);
  setFragmentBindings(fragment, "decoration", decorations.values);
  fragment.visualTags.add("worldgen45:semantic-projection");

  const biomeCategoryLedger = geographyBiomeCategoryFidelityLedger(view, fragment, bounds, {
    worldBounds,
    semanticOwnersByCell: visualOwnerByCell
  });
  for (const row of biomeCategoryLedger.categories) {
    for (const evidence of Object.values(row.owningAlternateChannels)) {
      if (evidence.observedFinalReadableRepresentation) Object.freeze(evidence.observedFinalReadableRepresentation);
      Object.freeze(evidence);
    }
    Object.freeze(row.owningAlternateChannels);
    Object.freeze(row);
  }
  Object.freeze(biomeCategoryLedger.categories);
  Object.freeze(biomeCategoryLedger);

  return Object.freeze({
    ...stats,
    biomeCategoryLedger,
    k1Cells: Object.freeze(Object.fromEntries(Object.entries(k1ChannelSets).map(([key, value]) => [key, value.size]))),
    k1DistanceProjectionCells: Object.freeze({ ...stats.k1DistanceProjectionCells }),
    k1DistanceProjectionSources: Object.freeze(Object.fromEntries(
      Object.entries(stats.k1DistanceProjectionSources).map(([kind, sources]) => [kind, Object.freeze([...sources].sort())])
    )),
    biomeSourceCellsByCategory: Object.freeze({ ...stats.biomeSourceCellsByCategory }),
    biomeFinalCellsByCategory: Object.freeze({ ...stats.biomeFinalCellsByCategory }),
    biomeFinalCoverageByCategory: Object.freeze({ ...stats.biomeFinalCoverageByCategory }),
    biomeEligibleSourceCellsByCategory: Object.freeze({ ...stats.biomeEligibleSourceCellsByCategory }),
    biomeEligibleFinalCellsByCategory: Object.freeze({ ...stats.biomeEligibleFinalCellsByCategory }),
    biomeEffectiveFinalCoverageByCategory: Object.freeze({ ...stats.biomeEffectiveFinalCoverageByCategory }),
    biomeOverriddenCellsByCategory: Object.freeze({ ...stats.biomeOverriddenCellsByCategory }),
    environmentalFieldProjectionByKind: Object.freeze({ ...stats.environmentalFieldProjectionByKind }),
    visibleChannels: Object.freeze({
      biome: (stats.biomeCells > 0 || stats.biomeWallReadableCells > 0)
        && (stats.biomeMaterialCount > 0 || stats.biomeWallMaterialCount > 0),
      ecotone: stats.ecotoneReadableCells > 0,
      k1: stats.k1ReadableCells > 0,
      k2: stats.routeMaterialCells > 0 || stats.infrastructureLandmarks > 0,
      settlement: stats.settlementLandmarks > 0 || stats.settlementGradientCells > 0
    })
  });
}
