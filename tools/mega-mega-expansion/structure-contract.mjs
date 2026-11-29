import { WORLD_ARCHITECTURE_TYPES } from "../../src/mods3/constants.js";

// Structural contract shared by the library validator and the D2 compiler.
export const K2_KINDS = Object.freeze(["road", "route", "settlement-connection", "infrastructure"]);
export const LAND_CHANNELS = Object.freeze(["k1", "unrestricted"]);
export const K2_ALGORITHM_REFERENCE = "worldgen-research-algorithms:hybrid-geometry-delaunay-mst";
const SKELETON_KEYS = ["entrance", "core", "periphery", "primaryRoute", "regionRelation", "fragmentConnectivity"];
const STRUCTURE_KEYS = new Set(["architecture", "entrance", "core", "primaryRoute", "zoning", "skeleton"]);
export const ZONING_STRATEGIES = Object.freeze([
  "climate-grid", "altitude-bands", "moisture-gradient", "watershed-mosaic", "voronoi-ecology", "patch-mosaic", "nested-biomes",
  "coast-gradient", "river-corridor", "ridge-valley", "island-zonation", "disturbance-mosaic", "radial-ecology", "linear-succession",
  "settlement-gradient", "hybrid-field"
]);
// Fields the lab zoning Biome declares per strategy. Every strategy is listed:
// Gate I needs at least one declared Field, so spatial and K1 strategies
// declare elevation explicitly; nothing is defaulted at compile time.
export const STRATEGY_FIELDS = Object.freeze({
  "climate-grid": ["temperature", "moisture"], "altitude-bands": ["elevation"], "moisture-gradient": ["moisture"],
  "disturbance-mosaic": ["disturbance"], "hybrid-field": ["elevation", "moisture", "roughness"],
  "watershed-mosaic": ["elevation"], "voronoi-ecology": ["elevation"], "patch-mosaic": ["elevation"], "nested-biomes": ["elevation"],
  "coast-gradient": ["elevation"], "river-corridor": ["elevation"], "ridge-valley": ["elevation"], "island-zonation": ["elevation"],
  "radial-ecology": ["elevation"], "linear-succession": ["elevation"], "settlement-gradient": ["elevation"]
});
export const STRATEGY_K1 = Object.freeze({ "watershed-mosaic": ["watershed"], "coast-gradient": ["coast"], "river-corridor": ["river"], "ridge-valley": ["ridge", "valley"] });

function fail(pathValue, message) {
  throw new Error(`${pathValue}: ${message}`);
}

function point(value, pathValue) {
  if (!value || typeof value !== "object" || Object.keys(value).some(key => !["u", "v"].includes(key))) fail(pathValue, "{u,v} required");
  for (const axis of ["u", "v"]) if (!(Number.isFinite(value[axis]) && Math.abs(value[axis]) <= 0.9)) fail(`${pathValue}.${axis}`, "must be within [-0.9,0.9]");
  return value;
}

export function validateStructure(structure, pathValue, k1Kinds) {
  if (!structure || typeof structure !== "object") fail(pathValue, "structure object is required");
  for (const key of Object.keys(structure)) if (!STRUCTURE_KEYS.has(key)) fail(`${pathValue}.${key}`, "unknown field");
  if (!WORLD_ARCHITECTURE_TYPES.includes(structure.architecture)) fail(`${pathValue}.architecture`, `not an existing World Architecture kind: ${structure.architecture}`);
  point(structure.entrance, `${pathValue}.entrance`);
  point(structure.core, `${pathValue}.core`);
  const route = structure.primaryRoute;
  if (!route || typeof route !== "object") fail(`${pathValue}.primaryRoute`, "required");
  for (const key of Object.keys(route)) if (!["kind", "landChannel", "landProducer"].includes(key)) fail(`${pathValue}.primaryRoute.${key}`, "unknown field");
  if (route.kind !== "none") {
    if (!K2_KINDS.includes(route.kind)) fail(`${pathValue}.primaryRoute.kind`, "not a K2 kind");
    if (!LAND_CHANNELS.includes(route.landChannel)) fail(`${pathValue}.primaryRoute.landChannel`, "must be declared explicitly (k1 or unrestricted)");
    if (route.landChannel === "k1" && !k1Kinds.includes(route.landProducer)) fail(`${pathValue}.primaryRoute.landProducer`, `land channel needs an owned K1 producer, got ${route.landProducer}`);
    if (route.landChannel === "unrestricted" && route.landProducer !== undefined) fail(`${pathValue}.primaryRoute.landProducer`, "an unrestricted route has no land producer");
  }
  if (!Array.isArray(structure.zoning) || !structure.zoning.length) fail(`${pathValue}.zoning`, "at least one zoning strategy");
  for (const strategy of structure.zoning) {
    if (!ZONING_STRATEGIES.includes(strategy)) fail(`${pathValue}.zoning`, `unknown strategy ${strategy}`);
    for (const kind of STRATEGY_K1[strategy] || []) if (!k1Kinds.includes(kind)) fail(`${pathValue}.zoning`, `${strategy} needs K1 ${kind}, which this preset does not own`);
  }
  for (const key of SKELETON_KEYS) if (typeof structure.skeleton?.[key] !== "string" || !structure.skeleton[key].trim()) fail(`${pathValue}.skeleton.${key}`, "required");
}

