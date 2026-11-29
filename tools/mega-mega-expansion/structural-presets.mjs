import { compileGeographyPreset, localResourceId } from "./geography-presets.mjs";
import { biomeRef } from "./geography-lab.mjs";
import { K2_ALGORITHM_REFERENCE, STRATEGY_FIELDS, validateStructure } from "./structure-contract.mjs";

export { K2_KINDS, LAND_CHANNELS, validateStructure } from "./structure-contract.mjs";

// D2 Structural Geography. The frozen host gives structure four carriers:
// the inherited Landmass/Field/K1 grammar, Settlement Intent anchors, one K2
// primary route, and a Biome zoning strategy. World Architecture is recorded
// as identity only (the 4.5 formal stages do not sample it).
function anchorAt(bounds, { u, v }) {
  return {
    x: Math.round(bounds.x + (bounds.width - 1) / 2 + u * bounds.width / 2),
    y: Math.round(bounds.y + (bounds.height - 1) / 2 + v * bounds.height / 2)
  };
}

// Neutral fixture Biomes for zoning evaluation; no predicates, so the zoning
// shape comes from the strategy alone. Four equal weights split the selector
// into quarters, except settlement-gradient: its selector (Gate I:
// 1 - min(distance / weight) / (0.7 * frame diagonal)) is known at compile time
// from the authored anchors, so its four zones are cut at the frame's selector
// quartiles. Equal weights there would put every cell in one zone.
const ZONE_BIOMES = Object.freeze(["meadow", "forest", "ruins", "crystal"]);

function settlementZoneWeights(bounds, anchors) {
  const radius = Math.max(1, Math.hypot(bounds.width, bounds.height) * 0.7);
  const values = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
    let nearest = Infinity;
    for (const anchor of anchors) nearest = Math.min(nearest, Math.hypot(x - anchor.x, y - anchor.y) / Math.max(1, anchor.weight));
    values.push(Math.min(1, Math.max(0, 1 - nearest / radius)));
  }
  values.sort((left, right) => left - right);
  const cuts = [0.25, 0.5, 0.75].map(q => values[Math.floor(q * values.length)]);
  return [cuts[0], cuts[1] - cuts[0], cuts[2] - cuts[1], 1 - cuts[2]];
}

export function zoningBiomeArchitecture(compiled, strategy, settlementIntent = null) {
  if (!STRATEGY_FIELDS[strategy]) throw new Error(`no zoning Field declaration for ${strategy}`);
  const fields = STRATEGY_FIELDS[strategy].map(kind => ({ type: "environmentalField", resource: compiled.fieldIds[kind] }));
  if (strategy === "settlement-gradient" && !settlementIntent) throw new Error("settlement-gradient zoning needs the Settlement Intent anchors");
  const weights = strategy === "settlement-gradient" ? settlementZoneWeights(compiled.bounds, settlementIntent.anchors) : null;
  return {
    id: localResourceId(compiled.prefix, `zoning-${strategy}`),
    name: `${compiled.presetId} zoning ${strategy}`,
    strategy,
    fields,
    // Gate I takes archetypes in sorted-id order; the index prefix keeps it the authored order.
    archetypes: ZONE_BIOMES.map((id, index) => ({ id: `z${index}-${id}`, biome: biomeRef(id), ...(weights ? { weight: Number(weights[index].toFixed(6)) } : {}) }))
  };
}

export function compileStructuralPreset(byId, presetId, options = {}) {
  const preset = byId.get(presetId);
  const compiled = compileGeographyPreset(byId, presetId, options);
  const structure = preset.structure;
  validateStructure(structure, `$preset.${presetId}.structure`, compiled.k1Kinds);
  const entrance = anchorAt(compiled.bounds, structure.entrance);
  const core = anchorAt(compiled.bounds, structure.core);
  const { bounds } = compiled;
  const settlementIntent = {
    type: "settlement-intent",
    bounds: { x: bounds.x + 1, y: bounds.y + 1, width: bounds.width - 2, height: bounds.height - 2 },
    anchors: [
      { id: "entrance", x: entrance.x, y: entrance.y, role: "entrance", weight: 1 },
      { id: "core", x: core.x, y: core.y, role: "core", weight: 3 }
    ],
    definitionHash: `${compiled.prefix}-structure-intent`,
    settlementIntentHash: `${compiled.prefix}-structure-intent-hash`
  };
  const zoning = zoningBiomeArchitecture(compiled, structure.zoning[0], settlementIntent);
  const route = structure.primaryRoute;
  const landNetwork = route.landChannel === "k1" ? compiled.networks.find(network => network.kind === route.landProducer) : null;
  const k2 = route.kind === "none" ? [] : [{
    id: localResourceId(compiled.prefix, `k2-${route.kind}`),
    name: `${preset.name.en} primary route`,
    description: structure.skeleton.primaryRoute,
    stage: "secondary",
    kind: route.kind,
    sources: [
      { type: "biomeArchitecture", resource: zoning.id },
      ...(landNetwork ? [{ type: "macroFeatureNetwork", resource: landNetwork.id, stage: "primary" }] : [])
    ],
    algorithm: { type: "algorithmPipeline", resource: K2_ALGORITHM_REFERENCE },
    constraints: { landWater: "land-only" },
    protectedConnectors: []
  }];
  return {
    ...compiled,
    architecture: `worldgen-biomes:${structure.architecture}`,
    architectureIdentityOnly: true,
    settlementIntent,
    anchors: { entrance, core },
    zoningStrategy: structure.zoning[0],
    zoningBiome: zoning,
    primaryRoute: { ...route, networkId: k2[0]?.id ?? null },
    networks: [...compiled.networks, ...k2]
  };
}

export function structuralLabWorld(compiled) {
  return { compiled, biomeArchitecture: compiled.zoningBiome, networks: compiled.networks, settlementIntent: compiled.settlementIntent };
}
