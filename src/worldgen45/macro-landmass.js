import { MACRO_LANDMASS_KINDS, MACRO_LANDMASS_PARAM_SPECS, MACRO_LANDMASS_SEED_POLICIES, MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed, createDeterministicRng, hashText32, stableStringify } from "../mods3/hash.js";
import {
  boundsContains,
  cropTypedValue,
  normalizeWorldgen45Bounds
} from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { clamp01, fractalNoise2d, hashUnit, valueNoise2d, noiseFunctions, normalizeNoiseABI } from "./procedural-noise.js";
import { cloneTypedValue, createTypedValue } from "./types.js";

export const FOUNDATIONAL_MACRO_LANDMASS_KIND = "continental";
export const E0_MACRO_LANDMASS_KIND = FOUNDATIONAL_MACRO_LANDMASS_KIND;

function uint32(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) >>> 0 : 0;
}

function coordinate(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${path}は有限の座標が必要です`);
  return Math.floor(number);
}

function continentalSignal(seed, x, y) {
  const broad = valueNoise2d(seed, x / 96, y / 96, "continental-broad");
  const regional = valueNoise2d(seed, x / 32, y / 32, "continental-regional");
  const detail = valueNoise2d(seed, x / 12, y / 12, "continental-detail");
  return broad * 0.62 + regional * 0.28 + detail * 0.1;
}

function landAt(seed, x, y) {
  return continentalSignal(seed, x, y) >= 0.49;
}

function coastDistance(seed, x, y, land) {
  const limit = 32;
  for (let radius = 1; radius <= limit; radius++) {
    for (let offset = -radius; offset <= radius; offset++) {
      const perimeter = [
        [x + offset, y - radius],
        [x + offset, y + radius],
        [x - radius, y + offset],
        [x + radius, y + offset]
      ];
      if (perimeter.some(([sampleX, sampleY]) => landAt(seed, sampleX, sampleY) !== land)) return radius;
    }
  }
  return limit + 1;
}

function definitionHash(definition) {
  return `e0-${hashText32(stableStringify(definition)).toString(16).padStart(8, "0")}`;
}

function macroLandmassWorkBound(cells) {
  return Object.freeze({
    classificationCells: cells,
    componentCells: cells,
    distancePasses: 2,
    distanceCells: cells * 2,
    totalCellVisits: cells * 4
  });
}

export function estimateMacroLandmassWorkUpperBound(boundsValue) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$macroLandmass.bounds");
  const cells = bounds.width * bounds.height;
  const work = macroLandmassWorkBound(cells);
  return Object.freeze({
    bounds,
    cells,
    work,
    breakdown: work,
    workUpperBound: work.totalCellVisits
  });
}

export const estimateMacroLandmassPreflight = estimateMacroLandmassWorkUpperBound;

export class FoundationalContinentalLandmass {
  constructor({ worldSeed = 0, id = FOUNDATIONAL_MACRO_LANDMASS_KIND, bounds } = {}) {
    this.kind = FOUNDATIONAL_MACRO_LANDMASS_KIND;
    this.id = String(id);
    this.worldSeed = uint32(worldSeed);
    this.bounds = bounds === undefined ? null : normalizeWorldgen45Bounds(bounds, "$landmass.bounds");
    this.definition = Object.freeze({
      id: this.id,
      kind: this.kind,
      seedPolicy: "world",
      ...(this.bounds ? { bounds: this.bounds } : {})
    });
    this.definitionHash = definitionHash(this.definition);
    Object.freeze(this);
  }

  isLand(xValue, yValue) {
    return landAt(this.worldSeed, coordinate(xValue, "$x"), coordinate(yValue, "$y"));
  }

  sample(xValue, yValue) {
    const x = coordinate(xValue, "$x");
    const y = coordinate(yValue, "$y");
    const land = landAt(this.worldSeed, x, y);
    const distance = coastDistance(this.worldSeed, x, y, land);
    return Object.freeze({
      x,
      y,
      land,
      water: !land,
      landmassId: land ? 1 : 0,
      coastDistance: distance,
      interiorDistance: land ? distance : 0,
      elevationBasis: land ? continentalSignal(this.worldSeed, x, y) : 0
    });
  }

  valueAt(x, y) {
    return this.sample(x, y);
  }

  materialize(boundsValue = this.bounds) {
    const bounds = normalizeWorldgen45Bounds(boundsValue, "$landmass.materialize.bounds");
    const cells = bounds.width * bounds.height;
    const data = new Uint8Array(cells);
    const landmassIds = new Uint8Array(cells);
    const coastDistances = new Uint16Array(cells);
    const interiorDistances = new Uint16Array(cells);
    for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
      const index = y * bounds.width + x;
      const sample = this.sample(bounds.x + x, bounds.y + y);
      data[index] = sample.land ? 1 : 0;
      landmassIds[index] = sample.landmassId;
      coastDistances[index] = sample.coastDistance;
      interiorDistances[index] = sample.interiorDistance;
    }
    return createTypedValue("binary-mask", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      landmassIds,
      coastDistances,
      interiorDistances,
      kind: this.kind
    });
  }

  generate(invocation = {}) {
    return this.materialize(invocation.generationBounds || invocation.bounds || this.bounds);
  }
}

export function createContinentalLandmass(options = {}) {
  return new FoundationalContinentalLandmass(options);
}

export const createFoundationalMacroLandmass = createContinentalLandmass;

export function macroLandmassKinds() {
  return MACRO_LANDMASS_KINDS;
}

const FORMAL_DEFAULT_BOUNDS = Object.freeze({ x: -64, y: -64, width: 128, height: 128 });
const FORMAL_NAMESPACE = "macroLandmass";
const GATE_N_CRATER_RESOURCE = "worldgen45-showcase:macro-11-crater-landmass";
const GATE_N_CRATER_GEOMETRY = "gate-n-offset-caldera-v4";
const FORMAL_DEFAULT_PARAMETERS = Object.freeze({
  continental: Object.freeze({ threshold: 0.49, scale: 96 }),
  "multi-continent": Object.freeze({ componentCount: 3, scale: 96, threshold: 0.12 }),
  archipelago: Object.freeze({ islandScale: 22, islandRadius: 0.3, noiseAmplitude: 0.15 }),
  "island-chain": Object.freeze({ chainCount: 1, chainSpacing: 0.22, islandRadius: 0.11 }),
  supercontinent: Object.freeze({ scale: 96, threshold: 0, noiseAmplitude: 0.08 }),
  "fractured-continent": Object.freeze({ fractureCount: 3, riftWidth: 0.055, scale: 96, threshold: 0 }),
  "inland-sea": Object.freeze({ lakeRadius: 0.24, lakeOffsetX: 0.08, lakeOffsetY: -0.05, noiseAmplitude: 0.07 }),
  "peninsula-world": Object.freeze({ armCount: 3, armWidth: 0.07, armLength: 1 }),
  "rifted-world": Object.freeze({ riftWidth: 0.085, riftWaviness: 0.045, angle: 0 }),
  "basin-world": Object.freeze({ basinRadius: 0.3, basinDepth: 0.38, noiseAmplitude: 0.05 }),
  "crater-landmass": Object.freeze({ craterRadius: 0.31, rimWidth: 0.1, craterDepth: 0.42, noiseAmplitude: 0.05 }),
  "noise-islands": Object.freeze({ scale: 30, detailScale: 9, threshold: 0.52 })
});

const EIGHT_NEIGHBORS = Object.freeze([
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1]
]);

function formalKind(kind, path = "$kind") {
  if (typeof kind !== "string" || !MACRO_LANDMASS_KINDS.includes(kind)) {
    throw new Error(`${path}は正式macroLandmass kindではありません: ${String(kind)}`);
  }
  return kind;
}

function formalSeedPolicy(seedPolicy, path = "$seedPolicy") {
  if (typeof seedPolicy !== "string" || !MACRO_LANDMASS_SEED_POLICIES.includes(seedPolicy)) {
    throw new Error(`${path}は正式macroLandmass seed policyではありません: ${String(seedPolicy)}`);
  }
  return seedPolicy;
}

function formalDefinitionObject(value, path = "$definition") {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${path}はdefinition objectが必要です`);
  return value;
}

export function normalizeMacroLandmassParameters(kindValue, parameters = {}, path = "$params") {
  const kind = formalKind(kindValue, "$kind");
  if (!parameters || typeof parameters !== "object" || Array.isArray(parameters) || ArrayBuffer.isView(parameters)) {
    throw new Error(`${path}はflat parameter objectが必要です`);
  }
  const specification = MACRO_LANDMASS_PARAM_SPECS[kind];
  const normalized = {};
  for (const key of Object.keys(parameters).sort()) {
    const rule = specification[key];
    if (!rule) throw new Error(`${path}.${key}は${kind}で未対応です`);
    const value = parameters[key];
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${path}.${key}は有限の数値が必要です`);
    if (rule.integer && !Number.isInteger(value)) throw new Error(`${path}.${key}は整数が必要です`);
    if (value < rule.min || value > rule.max) throw new Error(`${path}.${key}は${rule.min}〜${rule.max}の範囲が必要です`);
    normalized[key] = value;
  }
  return Object.freeze(normalized);
}

function effectiveMacroLandmassParameters(kind, parameters, bounds) {
  const normalized = normalizeMacroLandmassParameters(kind, parameters);
  const merged = {
    ...FORMAL_DEFAULT_PARAMETERS[kind],
    ...normalized,
    distanceCap: normalized.distanceCap ?? Math.max(bounds.width, bounds.height)
  };
  return Object.freeze(Object.fromEntries(Object.entries(merged).sort(([left], [right]) => left.localeCompare(right))));
}

function canonicalMacroDefinition(definition) {
  const source = formalDefinitionObject(definition);
  const kind = formalKind(source.kind);
  const bounds = normalizeWorldgen45Bounds(source.bounds ?? FORMAL_DEFAULT_BOUNDS, "$definition.bounds");
  const id = String(source.id ?? kind);
  const resourceIdentity = String(source.resourceIdentity ?? source.id ?? id);
  const seedPolicy = formalSeedPolicy(source.seedPolicy ?? "world");
  const params = normalizeMacroLandmassParameters(kind, source.params ?? {});
  const craterGeometry = resourceIdentity === GATE_N_CRATER_RESOURCE && kind === "crater-landmass" && seedPolicy === "world-definition"
    && source.craterGeometry === GATE_N_CRATER_GEOMETRY ? source.craterGeometry : null;
  return Object.freeze({ id, resourceIdentity, kind, bounds, seedPolicy, params,
    ...(source.noiseABI === undefined ? {} : { noiseABI: normalizeNoiseABI(source.noiseABI) }),
    ...(craterGeometry ? { craterGeometry } : {}) });
}

export function withGateNCraterGeometry(definition) {
  if ((definition?.resourceIdentity ?? definition?.id) !== GATE_N_CRATER_RESOURCE
    || definition.kind !== "crater-landmass" || definition.seedPolicy !== "world-definition") return definition;
  return { ...definition, craterGeometry: GATE_N_CRATER_GEOMETRY };
}

export function macroLandmassDefinitionHash(definition) {
  const canonical = canonicalMacroDefinition(definition);
  return `macro-g-${hashText32(stableStringify(canonical)).toString(16).padStart(8, "0")}`;
}

function deriveFormalSeed({ worldSeed, seedPolicy, kind, resourceIdentity, definitionHash }) {
  if (seedPolicy === "world") return combineSeed(worldSeed, FORMAL_NAMESPACE, kind);
  if (seedPolicy === "definition") return combineSeed(FORMAL_NAMESPACE, kind, resourceIdentity, definitionHash);
  return combineSeed(worldSeed, FORMAL_NAMESPACE, kind, resourceIdentity, definitionHash);
}

function normalizedShapeCoordinates(bounds, x, y) {
  const centerX = bounds.x + (bounds.width - 1) / 2;
  const centerY = bounds.y + (bounds.height - 1) / 2;
  return {
    u: (x - centerX) / Math.max(1, bounds.width / 2),
    v: (y - centerY) / Math.max(1, bounds.height / 2)
  };
}

const LEGACY_MACRO_NOISE = Object.freeze({ hashUnit, valueNoise2d });
function formalNoise(seed, x, y, scale, salt, noiseABI) {
  const sample = noiseABI === undefined ? fractalNoise2d : noiseFunctions(noiseABI).fractalNoise2d;
  return sample(seed, x, y, {
    octaves: 3,
    frequency: 1 / Math.max(1, scale),
    lacunarity: 2,
    gain: 0.55,
    salt
  });
}

function ellipseScore(u, v, centerX, centerY, radiusX, radiusY) {
  return 1 - Math.hypot((u - centerX) / radiusX, (v - centerY) / radiusY);
}

function pointSegmentDistance(u, v, startX, startY, endX, endY) {
  const dx = endX - startX;
  const dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  const amount = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((u - startX) * dx + (v - startY) * dy) / lengthSquared));
  return Math.hypot(u - (startX + dx * amount), v - (startY + dy * amount));
}

function gateNCraterProfile(worldSeed, parameters) {
  const random = createDeterministicRng(combineSeed(GATE_N_CRATER_RESOURCE, GATE_N_CRATER_GEOMETRY, worldSeed));
  const turn = () => random() * 2 * Math.PI;
  const coastAngle = (random() - 0.5) * 0.68;
  const offsetAngle = turn();
  const offset = 0.135 + 0.115 * random();
  const craterAngle = turn();
  return {
    coastCos: Math.cos(coastAngle), coastSin: Math.sin(coastAngle),
    coastWidth: 0.928 + 0.022 * random(), coastHeight: 0.86 + 0.028 * random(),
    coastPhase: turn(),
    craterX: Math.cos(offsetAngle) * offset, craterY: Math.sin(offsetAngle) * offset,
    craterCos: Math.cos(craterAngle), craterSin: Math.sin(craterAngle),
    craterAspect: 0.65 + 0.22 * random(),
    craterRadius: parameters.craterRadius * (1.03 + 0.32 * random()),
    craterDepth: parameters.craterDepth * (0.98 + 0.22 * random()),
    rimWidth: parameters.rimWidth * (0.83 + 0.30 * random()),
    rimSaddle: turn()
  };
}

function gateNCraterSample(profile, u, v, noise) {
  const shoreX = (profile.coastCos * u + profile.coastSin * v) / profile.coastWidth;
  const shoreY = (profile.coastCos * v - profile.coastSin * u) / profile.coastHeight;
  const shoreRadius = Math.hypot(shoreX, shoreY);
  const shoreAngle = Math.atan2(shoreY, shoreX);
  const coast = 1.02 + 0.022 * Math.cos(shoreAngle * 3 + profile.coastPhase)
    + 0.011 * Math.sin(shoreAngle * 5 - profile.coastPhase);

  // Offset the rim and floor together so the bowl and its inundated floor
  // move as one landform. Keep the outer island separate from this basin.
  const x = u - profile.craterX, y = v - profile.craterY;
  const craterX = profile.craterCos * x + profile.craterSin * y;
  const craterY = (profile.craterCos * y - profile.craterSin * x) / profile.craterAspect;
  const craterRadius = Math.hypot(craterX, craterY);
  const craterAngle = Math.atan2(craterY, craterX);
  const rimDistance = (craterRadius - profile.craterRadius) / profile.rimWidth;
  const floorDistance = craterRadius / (profile.craterRadius * 0.88);
  const nearRim = Math.exp(-(rimDistance ** 2));
  const nearFloor = Math.exp(-(floorDistance ** 2));
  const saddle = 1 - 0.34 * Math.max(0, Math.cos(craterAngle - profile.rimSaddle)) ** 4;
  const elevation = clamp01(0.38 + Math.min(1, shoreRadius) * 0.32 + nearRim * 0.28 * saddle
    - nearFloor * profile.craterDepth + noise);
  return { land: shoreRadius <= coast && elevation >= 0.32, elevation };
}

function formalShapeSample(kind, seed, x, y, bounds, parameters, noiseABI, craterProfile) {
  const { hashUnit, valueNoise2d } = noiseABI === undefined ? LEGACY_MACRO_NOISE : noiseFunctions(noiseABI);
  const { u, v } = normalizedShapeCoordinates(bounds, x, y);
  let land = false;
  let elevation = 0;
  if (kind === "continental") {
    const broad = formalNoise(seed, x, y, parameters.scale, "g-continental-broad", noiseABI);
    const regional = valueNoise2d(seed, x / 32, y / 32, "g-continental-regional");
    const score = broad * 0.78 + regional * 0.22;
    land = score >= parameters.threshold;
    elevation = clamp01(0.22 + score * 0.72);
  } else if (kind === "multi-continent") {
    const centers = [
      [-0.58, -0.18, 0.29, 0.35], [0.5, -0.2, 0.3, 0.34], [-0.05, 0.52, 0.34, 0.27],
      [0.15, -0.55, 0.28, 0.29], [-0.65, 0.45, 0.27, 0.3], [0.6, 0.45, 0.27, 0.28]
    ];
    let best = -Infinity;
    for (let index = 0; index < parameters.componentCount; index++) {
      const [centerX, centerY, radiusX, radiusY] = centers[index];
      const jitterX = (hashUnit(seed, index, 0, "g-multi-center") - 0.5) * 0.12;
      const jitterY = (hashUnit(seed, index, 1, "g-multi-center") - 0.5) * 0.12;
      best = Math.max(best, ellipseScore(u, v, centerX + jitterX, centerY + jitterY, radiusX, radiusY));
    }
    const score = best + (formalNoise(seed, x, y, parameters.scale, "g-multi-noise", noiseABI) - 0.5) * 0.08;
    land = score >= parameters.threshold;
    elevation = clamp01(0.18 + score * 0.72);
  } else if (kind === "archipelago") {
    const cellX = Math.floor(x / parameters.islandScale);
    const cellY = Math.floor(y / parameters.islandScale);
    const centerX = (cellX + 0.5 + (hashUnit(seed, cellX, cellY, "g-archipelago-x") - 0.5) * 0.62) * parameters.islandScale;
    const centerY = (cellY + 0.5 + (hashUnit(seed, cellX, cellY, "g-archipelago-y") - 0.5) * 0.62) * parameters.islandScale;
    const radiusScale = parameters.islandScale * parameters.islandRadius;
    const radiusX = radiusScale * (0.78 + hashUnit(seed, cellX, cellY, "g-archipelago-rx") * 0.5);
    const radiusY = radiusScale * (0.78 + hashUnit(seed, cellX, cellY, "g-archipelago-ry") * 0.5);
    const edgeNoise = valueNoise2d(seed, x / parameters.islandScale, y / parameters.islandScale, "g-archipelago-edge");
    const distance = Math.hypot((x - centerX) / radiusX, (y - centerY) / radiusY);
    land = distance <= 1 + parameters.noiseAmplitude * (edgeNoise - 0.5) * 2;
    elevation = clamp01(1 - distance);
  } else if (kind === "island-chain") {
    const angle = hashUnit(seed, 0, 0, "g-chain-angle") * Math.PI - Math.PI / 2;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const along = u * cos + v * sin;
    const across = -u * sin + v * cos;
    let best = -Infinity;
    for (let chain = 0; chain < parameters.chainCount; chain++) {
      const offset = (chain - (parameters.chainCount - 1) / 2) * parameters.chainSpacing;
      const phase = hashUnit(seed, chain, 0, "g-chain-phase") * Math.PI * 2;
      for (let island = -8; island <= 8; island++) {
        const islandAlong = island * parameters.chainSpacing;
        if (Math.abs(islandAlong) > 1.25) continue;
        const centerAcross = offset + Math.sin(islandAlong * Math.PI * 2 + phase) * parameters.chainSpacing * 0.22;
        const local = Math.hypot(
          (along - islandAlong) / Math.max(0.01, parameters.islandRadius * 1.42),
          (across - centerAcross) / Math.max(0.01, parameters.islandRadius)
        );
        best = Math.max(best, 1 - local);
      }
    }
    land = best >= 0;
    elevation = clamp01(0.2 + best * 0.7);
  } else if (kind === "supercontinent") {
    const base = ellipseScore(u, v, 0, 0, 1.02, 0.84);
    const noise = formalNoise(seed, x, y, parameters.scale, "g-supercontinent-noise", noiseABI);
    const score = base + parameters.noiseAmplitude * (noise - 0.5) * 2;
    land = score >= parameters.threshold;
    elevation = clamp01(0.3 + base * 0.5 + noise * 0.22);
  } else if (kind === "fractured-continent") {
    const base = ellipseScore(u, v, 0, 0, 0.98, 0.82);
    const noise = formalNoise(seed, x, y, parameters.scale, "g-fractured-base", noiseABI);
    const score = base + (noise - 0.5) * 0.06;
    let cracked = false;
    for (let fracture = 0; fracture < parameters.fractureCount; fracture++) {
      const angle = hashUnit(seed, fracture, 0, "g-fracture-angle") * Math.PI;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const along = u * cos + v * sin;
      const across = -u * sin + v * cos;
      const phase = hashUnit(seed, fracture, 1, "g-fracture-phase") * Math.PI * 2;
      const centerline = Math.sin(along * Math.PI * 3 + phase) * parameters.riftWidth * 0.45;
      if (Math.abs(along) < 1.18 && Math.abs(across - centerline) < parameters.riftWidth) cracked = true;
    }
    land = score >= parameters.threshold && !cracked;
    elevation = clamp01(0.28 + score * 0.6 + (cracked ? -0.18 : 0));
  } else if (kind === "inland-sea") {
    const main = ellipseScore(u, v, 0, 0, 1.05, 0.84) >= 0;
    const lakeNoise = valueNoise2d(seed, u / Math.max(0.1, parameters.lakeRadius), v / Math.max(0.1, parameters.lakeRadius), "g-inland-lake");
    const lakeDistance = Math.hypot(
      (u - parameters.lakeOffsetX) / parameters.lakeRadius,
      (v - parameters.lakeOffsetY) / (parameters.lakeRadius * 0.78)
    );
    const lake = lakeDistance <= 1 + parameters.noiseAmplitude * (lakeNoise - 0.5) * 2;
    land = main && !lake;
    elevation = clamp01(0.3 + (1 - Math.min(1, lakeDistance)) * 0.3 + (lake ? -0.16 : 0.25));
  } else if (kind === "peninsula-world") {
    const base = ellipseScore(u, v, 0, 0, 0.53, 0.67) >= 0;
    let arm = false;
    for (let index = 0; index < parameters.armCount; index++) {
      const angle = [0.15, 2.25, -1.15, -2.4, 0.9][index]
        + (hashUnit(seed, index, 0, "g-peninsula-angle") - 0.5) * 0.2;
      const endX = Math.cos(angle) * parameters.armLength;
      const endY = Math.sin(angle) * parameters.armLength;
      if (pointSegmentDistance(u, v, Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, endX, endY) <= parameters.armWidth) arm = true;
    }
    land = base || arm;
    elevation = clamp01(0.3 + (land ? 0.32 : 0));
  } else if (kind === "rifted-world") {
    const base = ellipseScore(u, v, 0, 0, 1.02, 0.84) >= 0;
    const cos = Math.cos(parameters.angle), sin = Math.sin(parameters.angle);
    const along = u * cos + v * sin;
    const across = -u * sin + v * cos;
    const phase = hashUnit(seed, 0, 0, "g-rift-phase") * Math.PI * 2;
    const centerline = Math.sin(along * Math.PI * 2 + phase) * parameters.riftWaviness;
    const rift = Math.abs(along) < 1.3 && Math.abs(across - centerline) < parameters.riftWidth;
    land = base && !rift;
    elevation = clamp01(0.28 + (base ? 0.4 : 0) + (rift ? -0.2 : 0));
  } else if (kind === "basin-world") {
    const radial = Math.hypot(u / 1.0, v / 0.82);
    const outer = radial <= 1.02;
    const basinFactor = Math.max(0, 1 - radial / parameters.basinRadius);
    const noise = valueNoise2d(seed, u / 0.35, v / 0.35, "g-basin-noise");
    elevation = clamp01(0.42 + Math.min(1, radial) * 0.42 - parameters.basinDepth * basinFactor + parameters.noiseAmplitude * (noise - 0.5) * 2);
    land = outer && elevation >= 0.4;
  } else if (kind === "crater-landmass") {
    const noise = valueNoise2d(seed, u / 0.3, v / 0.3, "g-crater-noise");
    if (craterProfile) return gateNCraterSample(craterProfile, u, v, parameters.noiseAmplitude * (noise - 0.5) * 2);
    const radial = Math.hypot(u / 0.96, v / 0.8);
    const outer = radial <= 1.02;
    const floorFactor = Math.exp(-Math.pow(radial / Math.max(0.05, parameters.craterRadius * 0.85), 2));
    const rimFactor = Math.exp(-Math.pow((radial - parameters.craterRadius) / Math.max(0.01, parameters.rimWidth), 2));
    elevation = clamp01(0.38 + Math.min(1, radial) * 0.32 + rimFactor * 0.28
      - floorFactor * parameters.craterDepth + parameters.noiseAmplitude * (noise - 0.5) * 2);
    land = outer && elevation >= 0.32;
  } else if (kind === "noise-islands") {
    const macro = formalNoise(seed, x, y, parameters.scale, "g-noise-islands-macro", noiseABI);
    const detail = valueNoise2d(seed, x / parameters.detailScale, y / parameters.detailScale, "g-noise-islands-detail");
    const fine = valueNoise2d(seed, x / 3, y / 3, "g-noise-islands-fine");
    const score = macro * 0.55 + detail * 0.3 + fine * 0.15;
    land = score >= parameters.threshold;
    elevation = clamp01(0.18 + score * 0.72);
  }
  return { land, elevation };
}

function labelFormalLandmasses(landMask, width, height, queue) {
  const ids = new Uint32Array(landMask.length);
  let componentCount = 0;
  for (let index = 0; index < landMask.length; index++) {
    if (landMask[index] === 0 || ids[index] !== 0) continue;
    componentCount += 1;
    let head = 0, tail = 0;
    ids[index] = componentCount;
    queue[tail++] = index;
    while (head < tail) {
      const current = queue[head++];
      const currentX = current % width;
      const currentY = Math.floor(current / width);
      for (const [offsetX, offsetY] of EIGHT_NEIGHBORS) {
        const nextX = currentX + offsetX;
        const nextY = currentY + offsetY;
        if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (landMask[next] !== 0 && ids[next] === 0) {
          ids[next] = componentCount;
          queue[tail++] = next;
        }
      }
    }
  }
  return { ids, componentCount };
}

function distanceToTerrain(landMask, targetLand, width, height, distanceCap, queue, distances = new Uint32Array(landMask.length)) {
  distances.fill(distanceCap + 1);
  let head = 0, tail = 0;
  for (let index = 0; index < landMask.length; index++) {
    if (Boolean(landMask[index]) === targetLand) {
      distances[index] = 0;
      queue[tail++] = index;
    }
  }
  while (head < tail) {
    const current = queue[head++];
    const currentX = current % width;
    const currentY = Math.floor(current / width);
    const nextDistance = distances[current] + 1;
    if (nextDistance > distanceCap) continue;
    for (const [offsetX, offsetY] of EIGHT_NEIGHBORS) {
      const nextX = currentX + offsetX;
      const nextY = currentY + offsetY;
      if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) continue;
      const next = nextY * width + nextX;
      if (distances[next] > nextDistance) {
        distances[next] = nextDistance;
        queue[tail++] = next;
      }
    }
  }
  return distances;
}

function normalizeDistance(distance, cap) {
  return Math.min(cap, distance > cap ? cap : distance);
}

function formalRasterMemory(cells, includeElevation) {
  const outputRasterBytes = cells * (
    Uint8Array.BYTES_PER_ELEMENT
    + Uint8Array.BYTES_PER_ELEMENT
    + Uint32Array.BYTES_PER_ELEMENT
    + Uint32Array.BYTES_PER_ELEMENT
    + Uint32Array.BYTES_PER_ELEMENT
    + (includeElevation ? Float32Array.BYTES_PER_ELEMENT : 0)
  );
  const generationBreakdown = {
    dataBytes: cells,
    waterBytes: cells,
    landmassIdBytes: cells * 4,
    coastDistanceBytes: cells * 4,
    interiorDistanceBytes: cells * 4,
    ...(includeElevation ? { elevationBasisBytes: cells * 4 } : {}),
    distanceScratchBytes: cells * 4,
    queueBytes: cells * 4
  };
  const generationSnapshotBytes = {
    ...generationBreakdown,
    createTypedValueSnapshotBytes: outputRasterBytes
  };
  const fullMaterializeCloneBytes = {
    canonicalSnapshotBytes: outputRasterBytes,
    cloneTypedValueOutputBytes: outputRasterBytes
  };
  const croppedMaterializeBytes = {
    canonicalSnapshotBytes: outputRasterBytes,
    cloneTypedValueOutputBytes: outputRasterBytes,
    cropTargetArraysBytes: outputRasterBytes,
    cropResultSnapshotBytes: outputRasterBytes
  };
  const phaseBytes = phase => Object.values(phase).reduce((sum, value) => sum + value, 0);
  const phases = Object.freeze({
    generation: Object.freeze({
      memoryEstimateBytes: phaseBytes(generationSnapshotBytes),
      memoryBreakdown: Object.freeze(generationSnapshotBytes)
    }),
    fullMaterializeClone: Object.freeze({
      memoryEstimateBytes: phaseBytes(fullMaterializeCloneBytes),
      memoryBreakdown: Object.freeze(fullMaterializeCloneBytes)
    }),
    partialMaterializeCrop: Object.freeze({
      memoryEstimateBytes: phaseBytes({ ...generationSnapshotBytes, ...croppedMaterializeBytes }),
      memoryBreakdown: Object.freeze({ ...generationSnapshotBytes, ...croppedMaterializeBytes })
    })
  });
  const peakPhase = phases.partialMaterializeCrop;
  return Object.freeze({
    memoryBreakdown: peakPhase.memoryBreakdown,
    peakBytes: peakPhase.memoryEstimateBytes,
    phases,
    outputRasterBytes,
    accountingContract: "maxMemoryBytes is a conservative peak owned raster memory upper bound; GC is not assumed to run between generation, cloning, or cropping"
  });
}

function boundsIntegerCoordinate(xValue, yValue) {
  const x = coordinate(xValue, "$x");
  const y = coordinate(yValue, "$y");
  return { x, y };
}

function formalLimit(value, fallback, path, maximum) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1) throw new Error(`${path}は1以上の整数が必要です`);
  return Math.min(value, maximum);
}

export class MacroLandmassSampler {
  #craterProfile;

  constructor(definition = {}, { worldSeed = 0, seed, maxMemoryBytes, maxOutputCells } = {}) {
    const canonical = canonicalMacroDefinition(definition);
    this.id = canonical.id;
    this.resourceIdentity = canonical.resourceIdentity;
    if (canonical.noiseABI) this.noiseABI = canonical.noiseABI;
    this.kind = canonical.kind;
    this.namespace = FORMAL_NAMESPACE;
    this.bounds = canonical.bounds;
    this.seedPolicy = canonical.seedPolicy;
    this.params = effectiveMacroLandmassParameters(this.kind, canonical.params, this.bounds);
    this.worldSeed = uint32(worldSeed);
    this.#craterProfile = canonical.craterGeometry ? gateNCraterProfile(this.worldSeed, this.params) : null;
    this.definitionHash = String(definition.definitionHash ?? macroLandmassDefinitionHash(canonical));
    this.computedDefinitionHash = macroLandmassDefinitionHash(canonical);
    this.seed = deriveFormalSeed({
      worldSeed: this.worldSeed,
      seedPolicy: this.seedPolicy,
      kind: this.kind,
      resourceIdentity: this.resourceIdentity,
      definitionHash: this.definitionHash
    });
    this.maxMemoryBytes = formalLimit(maxMemoryBytes, MOD3_LIMITS.worldgen45.maxMemoryBytes, "$maxMemoryBytes", MOD3_LIMITS.worldgen45.maxMemoryBytes);
    this.maxOutputCells = formalLimit(maxOutputCells, MOD3_LIMITS.worldgen45.maxOutputCells, "$maxOutputCells", MOD3_LIMITS.worldgen45.maxOutputCells);
    this.distanceCap = Math.min(this.params.distanceCap, Math.max(this.bounds.width, this.bounds.height));
    this._canonicalValue = null;
  }

  _buildCanonical() {
    const { width, height } = this.bounds;
    const cells = width * height;
    if (cells > this.maxOutputCells) throw new Error(`macroLandmassの出力セル数が上限を超えています: ${cells} > ${this.maxOutputCells}`);
    const includeElevation = true;
    const memory = formalRasterMemory(cells, includeElevation);
    if (memory.peakBytes > this.maxMemoryBytes) {
      throw new Error(`macroLandmassの推定peak memoryが上限を超えています: ${memory.peakBytes} > ${this.maxMemoryBytes}`);
    }
    const data = new Uint8Array(cells);
    const water = new Uint8Array(cells);
    const elevationBasis = new Float32Array(cells);
    const queue = new Int32Array(cells);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const shape = formalShapeSample(this.kind, this.seed, this.bounds.x + x, this.bounds.y + y,
          this.bounds, this.params, this.noiseABI, this.#craterProfile);
        data[index] = shape.land ? 1 : 0;
        water[index] = shape.land ? 0 : 1;
        elevationBasis[index] = Number.isFinite(shape.elevation) ? shape.elevation : 0;
      }
    }
    const { ids: landmassIds, componentCount } = labelFormalLandmasses(data, width, height, queue);
    const coastDistances = new Uint32Array(cells);
    const interiorDistances = new Uint32Array(cells);
    const distanceScratch = new Uint32Array(cells);
    distanceToTerrain(data, false, width, height, this.distanceCap, queue, distanceScratch);
    for (let index = 0; index < cells; index++) {
      const distance = normalizeDistance(distanceScratch[index], this.distanceCap);
      coastDistances[index] = distance;
      interiorDistances[index] = data[index] ? distance : 0;
    }
    distanceToTerrain(data, true, width, height, this.distanceCap, queue, distanceScratch);
    for (let index = 0; index < cells; index++) if (!data[index]) coastDistances[index] = normalizeDistance(distanceScratch[index], this.distanceCap);
    const payload = {
      bounds: this.bounds,
      width,
      height,
      data,
      water,
      landmassIds,
      coastDistances,
      interiorDistances,
      elevationBasis,
      kind: this.kind,
      id: this.id,
      namespace: FORMAL_NAMESPACE,
      seedPolicy: this.seedPolicy,
      seed: this.seed,
      componentConnectivity: 8,
      componentCount,
      distanceMetric: "chebyshev",
      distanceCap: this.distanceCap,
      distanceUnit: "cells",
      distanceOverflowPolicy: "explicit-cap",
      definitionHash: this.definitionHash,
      computedDefinitionHash: this.computedDefinitionHash,
      resourceIdentity: this.resourceIdentity,
      memoryEstimateBytes: memory.peakBytes,
      memoryBreakdown: memory.memoryBreakdown,
      peakMemoryEstimateBytes: memory.peakBytes,
      peakMemoryBreakdown: memory.memoryBreakdown,
      memoryAggregation: "peak-live-set",
      memoryAccountingContract: memory.accountingContract,
      memoryPhases: memory.phases,
      workBound: macroLandmassWorkBound(cells)
    };
    return createTypedValue("binary-mask", payload, { path: "$macroLandmass.materialize" });
  }

  _canonical() {
    if (!this._canonicalValue) this._canonicalValue = this._buildCanonical();
    return this._canonicalValue;
  }

  isLand(xValue, yValue) {
    const { x, y } = boundsIntegerCoordinate(xValue, yValue);
    const shape = formalShapeSample(this.kind, this.seed, x, y, this.bounds, this.params, this.noiseABI, this.#craterProfile);
    return Boolean(shape.land);
  }

  sample(xValue, yValue) {
    const { x, y } = boundsIntegerCoordinate(xValue, yValue);
    if (x < this.bounds.x || y < this.bounds.y || x >= this.bounds.x + this.bounds.width || y >= this.bounds.y + this.bounds.height) {
      throw new Error("macroLandmassのsample座標がboundsの範囲外です");
    }
    const value = this._canonical().value;
    const index = (y - this.bounds.y) * this.bounds.width + x - this.bounds.x;
    const land = value.data[index] !== 0;
    return Object.freeze({
      x,
      y,
      land,
      water: value.water[index] !== 0,
      landmassId: value.landmassIds[index],
      coastDistance: value.coastDistances[index],
      interiorDistance: value.interiorDistances[index],
      elevationBasis: value.elevationBasis[index]
    });
  }

  valueAt(x, y) {
    return this.sample(x, y);
  }

  materialize(boundsValue = this.bounds) {
    const target = normalizeWorldgen45Bounds(boundsValue, "$macroLandmass.materialize.bounds");
    if (!boundsContains(this.bounds, target)) throw new Error("macroLandmassのmaterialize boundsがcanonical boundsの範囲外です");
    const canonical = this._canonical();
    return target.x === this.bounds.x && target.y === this.bounds.y
      && target.width === this.bounds.width && target.height === this.bounds.height
      ? cloneTypedValue(canonical, { path: "$macroLandmass.materialize" })
      : cropTypedValue(canonical, target, { path: "$macroLandmass.crop" });
  }

  generate(invocation = {}) {
    return this.materialize(invocation.generationBounds || invocation.bounds || this.bounds);
  }

  createFixedMap(options = {}) {
    return createFixedGeographyMap({
      ...options,
      bounds: options.bounds ?? this.bounds,
      regionBounds: this.bounds,
      canonicalBounds: this.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "binary-mask",
      worldSeed: this.worldSeed,
      regionId: this.resourceIdentity,
      regionIdentityHash: this.definitionHash,
      pipelineId: `${FORMAL_NAMESPACE}:${this.kind}`,
      pipelineIdentityHash: this.definitionHash,
      definitionHash: this.definitionHash,
      nodeId: `macro-landmass-${this.kind}`,
      params: this.params,
      maxMemoryBytes: this.maxMemoryBytes,
      maxOutputCells: this.maxOutputCells,
      generate: invocation => this.generate(invocation)
    });
  }

  createChunkedMap(options = {}) {
    return createChunkedGeographyMap({
      ...options,
      regionBounds: this.bounds,
      canonicalBounds: this.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "binary-mask",
      worldSeed: this.worldSeed,
      regionId: this.resourceIdentity,
      regionIdentityHash: this.definitionHash,
      pipelineId: `${FORMAL_NAMESPACE}:${this.kind}`,
      pipelineIdentityHash: this.definitionHash,
      definitionHash: this.definitionHash,
      nodeId: `macro-landmass-${this.kind}`,
      params: this.params,
      maxMemoryBytes: this.maxMemoryBytes,
      maxOutputCells: this.maxOutputCells,
      generate: invocation => this.generate(invocation)
    });
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

export class MacroLandmassRegistry {
  constructor() {
    this._entries = new Map(MACRO_LANDMASS_KINDS.map(kind => [kind, Object.freeze({
      namespace: FORMAL_NAMESPACE,
      kind,
      create: (definition, options) => new MacroLandmassSampler({ ...definition, kind }, options)
    })]));
  }

  list() {
    return Object.freeze([...this._entries.keys()]);
  }

  resolve(kindValue) {
    const kind = formalKind(kindValue);
    return this._entries.get(kind);
  }

  create(definition, options = {}) {
    const source = typeof definition === "string" ? { ...options, kind: definition } : definition;
    const kind = formalKind(source?.kind);
    const entry = this._entries.get(kind);
    if (typeof definition === "string") {
      const { worldSeed, seed, maxMemoryBytes, maxOutputCells, ...definitionOptions } = options;
      return entry.create({ ...definitionOptions, kind }, {
        worldSeed: worldSeed ?? seed ?? 0,
        maxMemoryBytes,
        maxOutputCells
      });
    }
    return entry.create(source, options);
  }
}

export function createMacroLandmassRegistry() {
  return new MacroLandmassRegistry();
}

export const MACRO_LANDMASS_REGISTRY = createMacroLandmassRegistry();

export function createMacroLandmass(definitionOrKind = {}, options = {}) {
  return MACRO_LANDMASS_REGISTRY.create(definitionOrKind, options);
}

export const createMacroLandmassSampler = createMacroLandmass;

export function materializeMacroLandmass(definitionOrKind = {}, options = {}) {
  const sampler = createMacroLandmass(definitionOrKind, options);
  return sampler.materialize(options.bounds ?? sampler.bounds);
}
