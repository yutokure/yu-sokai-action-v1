import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { mergeBindingTable, normalizeBindingTable } from "../core-visuals/bindings.js";
import { combineSeed } from "../mods3/hash.js";
import { createMapFragment, setFragmentCollision } from "./map-fragment.js";

export const WORLDGEN_MODIFIER_KINDS = Object.freeze([
  "frozen", "flooded", "lava-scarred", "crystallized", "ruined", "overgrown", "collapsed", "ashen", "darkened", "corrupted-organic",
  "snow-covered", "sandy", "mossy", "muddy", "obsidianized", "charred", "salt-crusted", "rime-coated",
  "more-loops", "fewer-loops", "branching", "fragmented", "centralized", "ring-shaped", "radial", "linearized",
  "widened", "narrowed", "giant-chambers", "dense-rooms", "sparse-rooms", "broken-corridors", "extra-shortcuts", "dead-end-heavy",
  "rootbound", "mushroom-infested", "thorny", "coral-grown", "kelp-grown", "fungal", "dead-vegetation", "blooming",
  "abandoned", "ancient", "rebuilt", "war-damaged", "excavated", "buried", "fire-damaged", "repurposed"
]);

export const STRUCTURAL_MODIFIER_KINDS = Object.freeze([
  "more-loops", "fewer-loops", "branching", "fragmented", "centralized", "ring-shaped", "radial", "linearized",
  "widened", "narrowed", "giant-chambers", "dense-rooms", "sparse-rooms", "broken-corridors", "extra-shortcuts", "dead-end-heavy"
]);

// Gate E: explicit phase contract. Structural modifiers run pre-generation
// through applyTopologyModifierParams; fragment modifiers run post-generation
// through applyTerrainModifier. The two phases never share an entry point,
// so a structural modifier routed post-generation is a fail-fast error,
// never a silent successful no-op.
export const FRAGMENT_EFFECT_KERNELS = Object.freeze([
  "atmosphere-overlay",
  "decoration-overlay",
  "material-overlay",
  "geology-transform",
  "hydrology-carve",
  "hydrology-fill",
  "infrastructure-carve"
]);

// The kernel owns the post-generation stage for fragment modifiers.  A
// topology stage here still means that the fragment changes topology after a
// generator has materialized it; it does not turn a fragment modifier into a
// generator-parameter modifier.  Structural modifiers have their own
// topology-parameter kernel and are the only declarations that run before
// generation.
const FRAGMENT_KERNEL_STAGES = Object.freeze({
  "atmosphere-overlay": Object.freeze(["visual"]),
  "decoration-overlay": Object.freeze(["objects"]),
  "material-overlay": Object.freeze(["surface", "objects"]),
  "geology-transform": Object.freeze(["surface", "topology", "objects"]),
  "hydrology-carve": Object.freeze(["surface", "topology"]),
  "hydrology-fill": Object.freeze(["surface", "topology"]),
  "infrastructure-carve": Object.freeze(["topology"])
});

function phaseContractError(definition, message) {
  const id = String(definition?.id || definition?.kind || "unknown");
  throw new Error(`Modifier phase contract is inconsistent for ${id}: ${message}`);
}

export function isStructuralModifier(definition) {
  return modifierPhase(definition) === "structural";
}

export function modifierPhase(definition) {
  const kind = String(definition?.kind || "");
  const effectKernel = definition?.effectKernel === undefined ? null : String(definition.effectKernel);
  const stage = definition?.stage === undefined ? null : String(definition.stage);
  const knownKind = WORLDGEN_MODIFIER_KINDS.includes(kind);
  const structuralKind = STRUCTURAL_MODIFIER_KINDS.includes(kind);

  if (structuralKind) {
    if (effectKernel !== null && effectKernel !== "topology-parameter") {
      phaseContractError(definition, `kind ${kind} requires effectKernel topology-parameter, received ${effectKernel}`);
    }
    if (stage !== null && stage !== "topology") {
      phaseContractError(definition, `structural kind ${kind} requires stage topology, received ${stage}`);
    }
    return "structural";
  }

  if (effectKernel === "topology-parameter") {
    if (knownKind) {
      phaseContractError(definition, `fragment kind ${kind} cannot use structural effectKernel topology-parameter`);
    }
    if (stage !== null && stage !== "topology") {
      phaseContractError(definition, `topology-parameter requires stage topology, received ${stage}`);
    }
    return "structural";
  }

  if (effectKernel && FRAGMENT_EFFECT_KERNELS.includes(effectKernel)) {
    const allowedStages = FRAGMENT_KERNEL_STAGES[effectKernel];
    if (stage !== null && !allowedStages.includes(stage)) {
      phaseContractError(definition, `effectKernel ${effectKernel} cannot use stage ${stage}; expected ${allowedStages.join(" or ")}`);
    }
  }
  return "fragment";
}

function assertPostGenerationModifier(definition) {
  if (modifierPhase(definition) === "structural") {
    const id = String(definition?.id || definition?.kind || "unknown");
    const kind = String(definition?.kind || "unknown");
    throw new Error("Structural Modifierは生成前topology parameter経路が必要です: " + id + " (" + kind + ") — applyTerrainModifierではなくapplyTopologyModifierParamsを使用してください");
  }
  const kind = String(definition?.kind || "");
  const kernel = definition?.effectKernel;
  if (!WORLDGEN_MODIFIER_KINDS.includes(kind) && !FRAGMENT_EFFECT_KERNELS.includes(kernel)) {
    throw new Error("安全な地形Modifierがありません: " + (kind || kernel || "unknown"));
  }
}

const STANDARD_MATERIALS = "yu-standard-tiles:standard-materials";

function numeric(value, fallback, minimum = 0, maximum = 1) {
  const candidate = Number(value);
  return Math.max(minimum, Math.min(maximum, Number.isFinite(candidate) ? candidate : fallback));
}

function hash01(seed, ...parts) {
  return (combineSeed(seed, ...parts) >>> 0) / 0x1_0000_0000;
}

function addBinding(fragment, kind, binding) {
  const source = normalizeBindingTable(kind, { 1: binding });
  const target = fragment[`${kind}Bindings`];
  return mergeBindingTable(kind, target, source).get(1);
}

function material(material) {
  return { materialSet: STANDARD_MATERIALS, material };
}

function adjusted(value, fallback, factor, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, numeric(value, fallback, minimum, maximum) * factor));
}

export function applyTopologyModifierParams(definition, input = {}) {
  const params = { ...input };
  const phase = modifierPhase(definition);
  if (phase !== "structural") return Object.freeze(params);
  const kind = String(definition?.kind || "");
  const strength = numeric(definition.params?.strength, .5, 0, 1);
  const grow = 1 + strength * .7, shrink = 1 / grow;
  if (definition?.effectKernel === "topology-parameter" && !STRUCTURAL_MODIFIER_KINDS.includes(kind)) {
    const mode = definition.params?.mode || (hash01(combineSeed(definition.id), "topology-mode") < .5 ? "branching" : "looping");
    params.topology = mode;
    params.routeSpacing = adjusted(params.routeSpacing, 48, mode === "looping" ? shrink : grow, 24, 192);
    params.roadSpacing = adjusted(params.roadSpacing, 34, mode === "looping" ? shrink : grow, 18, 96);
    params.obstacleCoverage = Math.max(0, Math.min(.65, numeric(params.obstacleCoverage, .18) + (strength - .5) * .2));
    return Object.freeze(params);
  }
  if (kind === "more-loops") { params.topology = "looping"; params.routeSpacing = adjusted(params.routeSpacing, 48, shrink, 24, 192); params.roadSpacing = adjusted(params.roadSpacing, 34, shrink, 18, 96); }
  if (kind === "fewer-loops") { params.topology = "branching"; params.routeSpacing = adjusted(params.routeSpacing, 48, grow, 24, 192); params.roadSpacing = adjusted(params.roadSpacing, 34, grow, 18, 96); }
  if (kind === "branching") { params.topology = "branching"; params.meander = adjusted(params.meander, 13, grow, 0, 40); }
  if (kind === "fragmented") { params.fragmentation = Math.min(.55, numeric(params.fragmentation, .12) + strength * .35); params.erosion = Math.min(.8, numeric(params.erosion, .35) + strength * .28); }
  if (kind === "centralized") { params.basinSpacing = adjusted(params.basinSpacing, 58, grow, 28, 128); params.fortressSpacing = adjusted(params.fortressSpacing, 64, grow, 36, 128); params.centerWall = true; }
  if (kind === "ring-shaped") { params.topology = "ring"; params.rings = Math.max(2, Math.round(numeric(params.rings, 2, 1, 4))); }
  if (kind === "radial") { params.topology = "radial"; params.spokes = Math.round(5 + strength * 5); }
  if (kind === "linearized") { params.topology = "branching"; params.crossAxis = false; params.islandStretch = adjusted(params.islandStretch, 1, grow, .45, 2.4); }
  if (kind === "widened") for (const key of ["roadWidth", "corridorWidth", "tunnelWidth", "axisWidth", "shoreWidth", "protectedRouteWidth"]) params[key] = adjusted(params[key], 2, grow, .8, 14);
  if (kind === "narrowed") for (const key of ["roadWidth", "corridorWidth", "tunnelWidth", "axisWidth", "shoreWidth"]) params[key] = adjusted(params[key], 2, shrink, .8, 14);
  if (kind === "giant-chambers") { params.chamberRadiusScale = adjusted(params.chamberRadiusScale, 1, grow, .55, 1.8); params.courtyardRadius = adjusted(params.courtyardRadius, 12, grow, 5, 30); params.islandRadius = adjusted(params.islandRadius, 8, grow, 3, 32); }
  if (kind === "dense-rooms") { params.blockSize = adjusted(params.blockSize, 20, shrink, 10, 52); params.buildingRate = Math.min(.92, numeric(params.buildingRate, .62) + strength * .22); }
  if (kind === "sparse-rooms") { params.blockSize = adjusted(params.blockSize, 20, grow, 10, 52); params.buildingRate = Math.max(.15, numeric(params.buildingRate, .62) - strength * .3); }
  if (kind === "broken-corridors") { params.topology = "broken-grid"; params.erosion = Math.min(.8, numeric(params.erosion, .35) + strength * .2); }
  if (kind === "extra-shortcuts") { params.topology = "looping"; params.protectedRouteWidth = adjusted(params.protectedRouteWidth, 1.35, grow, .5, 4); }
  if (kind === "dead-end-heavy") { params.topology = "branching"; params.roadWidth = adjusted(params.roadWidth, 2, shrink, .8, 7); params.obstacleCoverage = Math.min(.65, numeric(params.obstacleCoverage, .18) + strength * .18); }
  return Object.freeze(params);
}

function applySurface(fragment, seed, coverage, floorIndex, { wallIndex = 0, collision = false, decorationIndex = 0, objectIndex = 0 } = {}) {
  const { x: minX, y: minY, width } = fragment.bounds;
  for (let index = 0; index < fragment.floorMask.length; index++) {
    if (!fragment.floorMask[index] || fragment.protectedRouteMask[index]) continue;
    const x = minX + index % width, y = minY + Math.floor(index / width);
    if (hash01(seed, x, y, "coverage") >= coverage) continue;
    if (collision) setFragmentCollision(fragment, x, y, 1);
    if (collision && wallIndex) fragment.wallMaterialMap[index] = wallIndex;
    else if (floorIndex) fragment.floorMaterialMap[index] = floorIndex;
    if (decorationIndex && hash01(seed, x, y, "decor") < .16) fragment.decorationMap[index] = decorationIndex;
    if (objectIndex && hash01(seed, x, y, "object") < .08) fragment.objectMap[index] = objectIndex;
  }
}

const FEDERATED_SURFACE_MODIFIERS = Object.freeze({
  "snow-covered": { floor: "surface-snow", wall: "wall-ice", decoration: "core:decor-snow-drift" },
  sandy: { floor: "surface-sand", wall: "wall-sandstone", decoration: "core:decor-desert-grass" },
  mossy: { floor: "surface-moss", wall: "wall-root", decoration: "core:decor-moss-patch" },
  muddy: { floor: "surface-mud", wall: "wall-earth-bank", decoration: "core:decor-reed-clump" },
  obsidianized: { floor: "surface-rough-rock", wall: "wall-volcanic", decoration: "core:decor-pebble-cluster" },
  charred: { floor: "surface-ash", wall: "wall-ruin", decoration: "core:decor-ash-pile" },
  "salt-crusted": { floor: "surface-barren-ground", wall: "wall-sandstone", decoration: "core:decor-pebble-cluster" },
  "rime-coated": { floor: "surface-ice", wall: "wall-ice", decoration: "core:decor-ice-crystals" },
  rootbound: { floor: "surface-forest-floor", wall: "wall-root", decoration: "core:decor-moss-patch" },
  "mushroom-infested": { floor: "surface-moss", wall: "wall-root", decoration: "core:decor-small-mushroom" },
  thorny: { floor: "surface-forest-floor", wall: "surface-dense-forest-as-wall", decoration: "core:decor-tall-grass" },
  "coral-grown": { floor: "surface-shallow-water", wall: "wall-coral", decoration: "core:decor-small-crystal" },
  "kelp-grown": { floor: "surface-swamp", wall: "wall-coral", decoration: "core:decor-reed-clump" },
  fungal: { floor: "surface-moss", wall: "wall-root", decoration: "core:decor-slime-patch" },
  "dead-vegetation": { floor: "surface-barren-ground", wall: "wall-root", decoration: "core:decor-ash-pile" },
  blooming: { floor: "surface-grass", wall: "wall-earth-bank", decoration: "core:decor-wildflower-cluster" },
  abandoned: { floor: "surface-gravel", wall: "wall-ruin", decoration: "core:decor-rubble" },
  ancient: { floor: "surface-cobblestone", wall: "wall-ruin", decoration: "core:decor-rubble" },
  rebuilt: { floor: "surface-brick", wall: "wall-brick", decoration: "core:decor-pebble-cluster" },
  "war-damaged": { floor: "surface-gravel", wall: "wall-ruin", decoration: "core:decor-rubble" },
  excavated: { floor: "surface-rough-rock", wall: "wall-mine", decoration: "core:decor-pebble-cluster" },
  buried: { floor: "surface-sand", wall: "wall-ruin", decoration: "core:decor-rubble" },
  "fire-damaged": { floor: "surface-ash", wall: "wall-ruin", decoration: "core:decor-ash-pile" },
  repurposed: { floor: "surface-metal-floor", wall: "wall-metal", decoration: "core:decor-rubble" }
});

export function applyTerrainModifier(definition, input, context = {}) {
  // Gate E (findings 37/39): classify BEFORE cloning. A structural modifier
  // routed post-generation throws here without allocating a Fragment, and an
  // unknown modifier is rejected before any copy is built.
  assertPostGenerationModifier(definition);
  const fragment = createMapFragment(input.bounds, input);
  const params = definition.params || {};
  const seed = combineSeed(Number(context.worldSeed ?? context.seed) >>> 0, definition.id, context.generationPass || 0);
  const { x: originX, y: originY, width: span } = fragment.bounds;
  const sample = context.terrainPolicy === FLOOR_GENERATION_VERSION
    ? (index, channel) => hash01(seed, originX + index % span, originY + Math.floor(index / span), channel)
    : (index, channel) => hash01(seed, index, channel);
  const coverage = Math.min(numeric(definition.maxCoverage, 1), numeric(params.coverage, .2));
  const kind = definition.kind;
  fragment.visualTags.add(`modifier:${kind}`);

  // Gate E (findings 37-39): the phase gate above already classified this
  // definition before the clone, so reaching here means a fragment-phase
  // modifier. Structural input can never fall through to a no-op return.

  if (!WORLDGEN_MODIFIER_KINDS.includes(kind) && definition.effectKernel === "atmosphere-overlay") {
    fragment.backgroundHints.push(params.hint || kind, "worldgen4-atmosphere");
    return fragment;
  }

  if (!WORLDGEN_MODIFIER_KINDS.includes(kind) && definition.effectKernel === "decoration-overlay") {
    const decorationIndex = addBinding(fragment, "decoration", { asset: params.decoration || "core:decor-pebble-cluster" });
    applySurface(fragment, seed, coverage, 0, { decorationIndex });
    return fragment;
  }

  if (!WORLDGEN_MODIFIER_KINDS.includes(kind) && ["material-overlay", "geology-transform"].includes(definition.effectKernel)) {
    const floorIndex = addBinding(fragment, "floor", material(params.floor || (definition.effectKernel === "geology-transform" ? "surface-rough-rock" : "surface-gravel")));
    const wallIndex = addBinding(fragment, "wall", material(params.wall || (definition.effectKernel === "geology-transform" ? "wall-rock" : "wall-ruin")));
    const decorationIndex = addBinding(fragment, "decoration", { asset: params.decoration || "core:decor-pebble-cluster" });
    applySurface(fragment, seed, coverage, floorIndex, { wallIndex, collision: definition.effectKernel === "geology-transform" && params.collision === true, decorationIndex });
    for (let index = 0; index < fragment.wallMask.length; index++) if (fragment.wallMask[index] && sample(index, "kernel-wall") < coverage * .4) fragment.wallMaterialMap[index] = wallIndex;
    return fragment;
  }

  if (!WORLDGEN_MODIFIER_KINDS.includes(kind) && ["hydrology-carve", "hydrology-fill", "infrastructure-carve"].includes(definition.effectKernel)) {
    const isInfrastructure = definition.effectKernel === "infrastructure-carve";
    const floorIndex = addBinding(fragment, "floor", material(params.floor || (isInfrastructure ? "surface-cobblestone" : "surface-shallow-water")));
    const { x: minX, y: minY, width } = fragment.bounds;
    for (let index = 0; index < fragment.floorMask.length; index++) {
      if (fragment.protectedRouteMask[index] && definition.effectKernel === "hydrology-fill") continue;
      const x = minX + index % width, y = minY + Math.floor(index / width);
      const selected = isInfrastructure
        ? (Math.abs(x + (combineSeed(seed, "road-axis") % 17)) % Math.max(3, Math.floor(params.spacing || 11)) <= Math.max(0, Math.floor(params.width || 1)))
        : hash01(seed, x, y, "kernel-water") < coverage;
      if (!selected) continue;
      if (definition.effectKernel === "hydrology-fill" && params.blocking === true) setFragmentCollision(fragment, x, y, 1);
      else setFragmentCollision(fragment, x, y, 0);
      fragment.floorMaterialMap[index] = floorIndex;
      fragment.objectMap[index] = 0;
      fragment.objectCollisionMask[index] = 0;
    }
    return fragment;
  }

  const federatedSurface = FEDERATED_SURFACE_MODIFIERS[kind];
  if (federatedSurface) {
    const floorIndex = addBinding(fragment, "floor", material(params.floor || federatedSurface.floor));
    const wallIndex = addBinding(fragment, "wall", material(params.wall || federatedSurface.wall));
    const decorationIndex = addBinding(fragment, "decoration", { asset: params.decoration || federatedSurface.decoration });
    applySurface(fragment, seed, coverage, floorIndex, { decorationIndex });
    for (let index = 0; index < fragment.wallMask.length; index++) if (fragment.wallMask[index] && sample(index, "federated-wall") < coverage * .45) fragment.wallMaterialMap[index] = wallIndex;
    return fragment;
  }

  if (kind === "darkened") {
    fragment.backgroundHints.push("low-light", "vignette-fog");
    return fragment;
  }

  if (kind === "frozen") {
    const snow = addBinding(fragment, "floor", material(params.floor || "surface-snow"));
    const ice = addBinding(fragment, "floor", material(params.secondaryFloor || "surface-ice"));
    const iceWall = addBinding(fragment, "wall", material(params.wall || "wall-ice"));
    for (let index = 0; index < fragment.floorMask.length; index++) if (fragment.floorMask[index] && sample(index, "frozen") < coverage) fragment.floorMaterialMap[index] = sample(index, "ice") < .35 ? ice : snow;
    for (let index = 0; index < fragment.wallMask.length; index++) if (fragment.wallMask[index] && sample(index, "ice-wall") < coverage * .35) fragment.wallMaterialMap[index] = iceWall;
    return fragment;
  }

  if (kind === "ashen") {
    const ash = addBinding(fragment, "floor", material(params.floor || "surface-ash"));
    const decor = addBinding(fragment, "decoration", { asset: params.decoration || "core:decor-ash-pile" });
    applySurface(fragment, seed, coverage, ash, { decorationIndex: decor });
    return fragment;
  }

  if (kind === "ruined") {
    const ruinFloor = addBinding(fragment, "floor", material(params.floor || "surface-cobblestone"));
    const ruinWall = addBinding(fragment, "wall", material(params.wall || "wall-ruin"));
    const rubble = addBinding(fragment, "decoration", { asset: params.decoration || "core:decor-rubble" });
    applySurface(fragment, seed, coverage, ruinFloor, { decorationIndex: rubble });
    for (let index = 0; index < fragment.wallMask.length; index++) if (fragment.wallMask[index] && sample(index, "ruin-wall") < coverage) fragment.wallMaterialMap[index] = ruinWall;
    return fragment;
  }

  const config = {
    flooded: [params.floor || "surface-shallow-water", params.wall || "surface-deep-water-as-wall", null],
    "lava-scarred": [params.floor || "surface-ash", params.wall || "surface-lava-as-wall", params.decoration || "core:decor-ash-pile"],
    crystallized: [params.floor || "surface-rough-rock", params.wall || "wall-crystal", params.decoration || "core:decor-small-crystal"],
    collapsed: [params.floor || "surface-gravel", params.wall || "wall-ruin", params.decoration || "core:decor-rubble"],
    overgrown: [params.floor || "surface-moss", params.wall || "surface-dense-forest-as-wall", params.decoration || "core:decor-moss-patch"],
    "corrupted-organic": [params.floor || "surface-moss", params.wall || "wall-root", params.decoration || "core:decor-slime-patch"]
  }[kind];
  if (!config) throw new Error(`安全な地形Modifierがありません: ${kind}`);
  const floorIndex = addBinding(fragment, "floor", material(config[0]));
  const wallIndex = addBinding(fragment, "wall", material(config[1]));
  const decorationIndex = config[2] ? addBinding(fragment, "decoration", { asset: config[2] }) : 0;
  applySurface(fragment, seed, coverage, floorIndex, { wallIndex, collision: true, decorationIndex });
  return fragment;
}
