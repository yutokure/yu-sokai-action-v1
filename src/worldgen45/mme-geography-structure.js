import { stableStringify } from "../mods3/hash.js";

// A category's formal D2 adoption is separate from CSC building/landmark
// contracts. This declaration survives compilation; legacy profiles omit it.
export const MME_GEOGRAPHY_STRUCTURE_VERSION = "mme-geography-structure-v1";
export const MME_GEOGRAPHY_STRUCTURE_MODES = Object.freeze(["formal", "custom", "reference"]);

function deepFreeze(value) { for (const child of Object.values(value)) if (child && typeof child === "object") deepFreeze(child); return Object.freeze(value); }

// Versioned runtime ABI snapshot of the D2 carriers, not a second editable
// authoring library. Builder admission and parity tests compare this snapshot
// with the canonical preset compiler. Changing these rules needs a successor.
export const MME_GEOGRAPHY_STRUCTURE_PRESETS = deepFreeze({
  G25: { architecture: "radial", entrance: { u: 0.62, v: 0.1 }, core: { u: 0, v: 0 }, zoning: "settlement-gradient", k1: ["coast"], primaryRoute: { kind: "settlement-connection", landChannel: "k1", landProducer: "coast" } },
  G26: { architecture: "linear-journey", entrance: { u: -0.69, v: -0.05 }, core: { u: 0.3, v: 0.63 }, zoning: "linear-succession", k1: ["coast"], primaryRoute: { kind: "route", landChannel: "k1", landProducer: "coast" } },
  G27: { architecture: "archipelago", entrance: { u: -0.65, v: 0.45 }, core: { u: 0.6, v: 0.45 }, zoning: "island-zonation", k1: [], primaryRoute: { kind: "road", landChannel: "unrestricted" } },
  G28: { architecture: "ring", entrance: { u: 0.68, v: 0 }, core: { u: -0.68, v: 0 }, zoning: "coast-gradient", k1: ["ridge", "coast"], primaryRoute: { kind: "route", landChannel: "k1", landProducer: "coast" } },
  G29: { architecture: "nested", entrance: { u: 0.72, v: 0.08 }, core: { u: 0, v: 0 }, zoning: "settlement-gradient", k1: ["ridge"], primaryRoute: { kind: "settlement-connection", landChannel: "k1", landProducer: "ridge" } },
  G30: { architecture: "spiral", entrance: { u: 0.72, v: 0.08 }, core: { u: 0, v: 0 }, zoning: "radial-ecology", k1: ["ridge"], primaryRoute: { kind: "none" } },
  G31: { architecture: "hub-and-spoke", entrance: { u: 0.7, v: 0.2 }, core: { u: 0.26, v: 0.02 }, zoning: "watershed-mosaic", k1: ["river", "watershed"], primaryRoute: { kind: "road", landChannel: "k1", landProducer: "river" } },
  G32: { architecture: "coastline", entrance: { u: 0.46, v: 0.12 }, core: { u: -0.46, v: -0.12 }, zoning: "coast-gradient", k1: ["river", "coast"], primaryRoute: { kind: "road", landChannel: "k1", landProducer: "coast" } },
  G33: { architecture: "grid-provinces", entrance: { u: -0.7, v: -0.62 }, core: { u: 0, v: 0 }, zoning: "patch-mosaic", k1: ["coast"], primaryRoute: { kind: "road", landChannel: "k1", landProducer: "coast" } },
  G34: { architecture: "voronoi-provinces", entrance: { u: 0.72, v: 0.25 }, core: { u: 0.32, v: -0.22 }, zoning: "voronoi-ecology", k1: ["valley", "river"], primaryRoute: { kind: "road", landChannel: "k1", landProducer: "valley" } },
  G35: { architecture: "fractured", entrance: { u: 0.6, v: 0.45 }, core: { u: -0.55, v: -0.4 }, zoning: "patch-mosaic", k1: [], primaryRoute: { kind: "route", landChannel: "unrestricted" } },
  G36: { architecture: "nested", entrance: { u: 0.75, v: 0.3 }, core: { u: -0.1, v: -0.1 }, zoning: "nested-biomes", k1: ["ridge"], primaryRoute: { kind: "route", landChannel: "k1", landProducer: "ridge" } }
});

function fail(message) { const error = new TypeError(`D2 structural contract: ${message}`); error.code = "E_GEOGRAPHY_STRUCTURE"; throw error; }
const equal = (left, right) => stableStringify(left) === stableStringify(right);
const refId = ref => typeof ref === "string" ? ref : ref?.resource;

export function validateGeographyStructure(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)
    || Object.keys(value).some(key => !["schemaVersion", "mode", "presetId"].includes(key))
    || value.schemaVersion !== MME_GEOGRAPHY_STRUCTURE_VERSION
    || !MME_GEOGRAPHY_STRUCTURE_MODES.includes(value.mode)
    || !/^G(2[5-9]|3[0-6])$/.test(value.presetId || "")) {
    const error = new TypeError("geographyStructure requires a versioned D2 preset and formal/custom/reference mode");
    error.code = "E_GEOGRAPHY_STRUCTURE";
    throw error;
  }
  return value;
}

export function validateGeographyStructureResources(contract, geography, runtime) {
  if (contract === undefined) return;
  validateGeographyStructure(contract);
  if (contract.mode !== "formal") return;
  const expected = MME_GEOGRAPHY_STRUCTURE_PRESETS[contract.presetId];
  const landmass = runtime.materializeMacroLandmass(refId(geography.landmass));
  const bounds = landmass.bounds;
  // Version1's twelve signed D2 presets all have one 64x64 canonical frame.
  if (bounds.width !== 64 || bounds.height !== 64) fail("formal D2 v1 requires its 64x64 frame");
  if (refId(geography.architecture) !== `worldgen-biomes:${expected.architecture}`) fail("World Architecture identity differs from the formal preset");
  const anchor = (id, point, weight) => ({ id,
    x: Math.round(bounds.x + (bounds.width - 1) / 2 + point.u * bounds.width / 2),
    y: Math.round(bounds.y + (bounds.height - 1) / 2 + point.v * bounds.height / 2), role: id, weight });
  const anchors = [anchor("entrance", expected.entrance, 1), anchor("core", expected.core, 3)];
  const intentBounds = { x: bounds.x + 1, y: bounds.y + 1, width: bounds.width - 2, height: bounds.height - 2 };
  if (!equal(geography.settlementIntent?.anchors, anchors) || !equal(geography.settlementIntent?.bounds, intentBounds)) fail("formal entrance/core carrier is missing or changed");
  const biomeId = refId(geography.biomeArchitecture);
  const biome = runtime.materializeBiomeArchitecture(biomeId);
  if (biome.strategy !== expected.zoning) fail("formal zoning carrier differs");
  // Every selected D2 v1 zoning strategy declares elevation. Parity is checked
  // against STRATEGY_FIELDS by the Category admission helper.
  const fields = (biome.fields || []).map(ref => runtime.materializeEnvironmentalField(refId(ref)).kind);
  if (!fields.includes("elevation")) fail("formal zoning field elevation is missing");
  const networks = (geography.networks || []).map(ref => runtime.materializeMacroFeatureNetwork(refId(ref)));
  const primary = networks.filter(network => network.stage === "primary");
  if (!equal(primary.map(network => network.kind).sort(), [...expected.k1].sort())) fail("formal owned K1 carriers differ");
  const secondary = networks.filter(network => network.stage === "secondary");
  if (secondary.length !== (expected.primaryRoute.kind === "none" ? 0 : 1)) fail("formal K2 carrier count differs");
  if (!secondary.length) return;
  const network = secondary[0];
  if (network.kind !== expected.primaryRoute.kind || refId(network.algorithm) !== "worldgen-research-algorithms:hybrid-geometry-delaunay-mst"
    || network.algorithm?.type !== "algorithmPipeline") fail("formal K2 kind/algorithm differs");
  if (network.constraints?.landWater !== "land-only" || (network.protectedConnectors || []).length) fail("formal K2 route constraints differ");
  const producer = expected.primaryRoute.landProducer;
  if ((network.sources || []).length !== (producer ? 2 : 1)) fail("formal K2 source count differs");
  if (!(network.sources || []).some(source => source.type === "biomeArchitecture" && refId(source) === biomeId)) fail("formal K2 zoning source is missing");
  const sourceNetworks = (network.sources || []).filter(source => source.type === "macroFeatureNetwork");
  if (producer) {
    if (sourceNetworks.length !== 1 || sourceNetworks[0].stage !== "primary") fail("formal K2 requires its owned K1 land channel");
    const sourceId = refId(sourceNetworks[0]);
    if (!networks.some(row => row.id === sourceId && row.stage === "primary" && row.kind === producer)) fail("formal K2 land producer differs");
  } else if (sourceNetworks.length) fail("unrestricted formal K2 must not acquire a K1 land channel");
}
