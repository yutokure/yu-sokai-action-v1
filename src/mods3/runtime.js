import { mugenBiomeBinding, applyMugenBiomeToFragment } from "./mugen-biome-adapter.js";
import { mmeContentProducers } from '../mme-content-producers.js';
import { Mod3ResourceRegistry, localReference } from "./resource-registry.js";
import { currentPlayableArtifactAdmission } from '../worldgen45/mme-current-playable.js';
import { dependencyPipelineExecutionIdentity, dependencyGeographyClosureCompatibility } from "../worldgen45/mme-dependency-compatibility.js";
import { coreAdditionGeographyClosureCompatibility } from '../worldgen45/mme-core-compatibility.js';
import { clearDependencyAuthority } from "../worldgen45/mme-dependency-authority.js";
import { digest, generationResourceSnapshot, pipelineGenerationIdentity, GENERATION_VERSION, GENERATION_VERSION_V2 } from "../worldgen45/mme-foundation-identity.js";
import { resolveExecutionGenerationIdentityVersion } from "../worldgen45/execution-context.js";
import { categoryAdditionPipelineExecutionIdentity, categoryAdditionGeographyClosureCompatibility } from "../worldgen45/mme-category-compatibility.js";
import { analyzeWorldFloorRegion, largestWorldFloorRegion } from "../worldgen3/connectivity-validator.js";
import { worldAcceptanceDeclarations } from "../worldgen3/objective-acceptance.js";
import { selectWorldObjectives } from "../worldgen3/objective-placement.js";
import { generateMapRecipe } from "../worldgen3/map-recipe.js";
import { applyMapFragment, createMapFragment, setFragmentBindings, setFragmentCollision } from "../worldgen3/map-fragment.js";
import { ChunkedWorldMap, FixedWorldMap, objectiveEnvelopeForChunked } from "../worldgen3/world-map.js";
import { snapshotCoveringFragments } from "../worldgen3/world-snapshot.js";
import { FLOOR_GENERATION_VERSION, GATE_N_CURRENT_FLOOR_GENERATION_VERSION, currentGateNFloorGenerationVersion,
  isGateNFloorGenerationVersion, sameFloorBounds, scopedFloorGeneration } from "../floor-generation.js";
import { applyObjectCollisionMask } from "../core-visuals/bindings.js";
import { materializeFixedTileFragment } from "./fixed-tile-compiler.js";
import { createFixedTileOverlayIndex } from "../visual3/fixed-tile-overlay-cache.js";
import { recipeExplorationParams } from "../worldgen3/recipe-exploration.js";
import { applyCuratedRecipeTerrain, curatedRecipeGameplayBounds } from "../worldgen3/curated-recipe-terrain.js";
import { applyCuratedSacredRecipe, curatedSacredRecipeBounds } from "../worldgen3/curated-recipe-sacred.js";
import { applyCuratedRecipeWater, curatedWaterRecipeBounds } from "../worldgen3/curated-recipe-water.js";
import { applyCuratedRecipeRoutes, curatedRecipeBounds } from "../worldgen3/curated-recipe-routes.js";
import { coastGameplayBounds, generateFamily, isFamilyKind } from "../worldgen3/generator-families.js";
import { FANTASY_EXPLORATION_NODE } from "../worldgen3/fantasy-exploration-config.js";
import { applyTerrainModifier, applyTopologyModifierParams, modifierPhase } from "../worldgen3/terrain-modifiers.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { STANDARD_TILES_CONTRACT } from "../core-visuals/standard-tiles-contract.generated.js";
import { VisualResourceResolver } from "../visual3/resource-resolver.js";
import { createArchitectureSampler } from "../worldgen4/architecture-samplers.js";
import { normalizeWeight } from "../worldgen4/weighting.js";
import {
  CHANNEL_PRIMARY_SLOT,
  LEGACY_BINDING_SLOTS,
  resolveBindingSlot,
  resolvePaletteMember
} from "./palette-slots.js";
import { createMacroWorldPlan as buildMacroWorldPlan } from "../worldgen4/macro-world-plan.js";
import { createMacroComposedWorldMap } from "../worldgen4/macro-composed-world-map.js";
import { describeRepairOverlay, repairOverlayFootprint } from "../worldgen4/macro-composed-world-map.js";
import { generationTypeKey, normalizeGenerationType } from "../generation-types.js";
import {
  SECONDARY_FEATURE_KINDS,
  WORLDGEN45_RESOURCE_TYPES
} from "./constants.js";
import { combineSeed, hashText32, stableStringify, worldGeographyDefinitionSnapshot } from "./hash.js";
import { assertMod3PackCount, assertMod3PackKeys } from "./pack-identity.js";
import { createAlgorithmKernelRegistry } from "../worldgen45/algorithm-kernel-registry.js";
import { createDefaultAlgorithmAdapterRegistry } from "../worldgen45/algorithm-adapters.js";
import { executeAlgorithmPipeline } from "../worldgen45/algorithm-pipeline.js";
import { gateNSettlementIntent } from "../worldgen45/gate-n-settlement.js";
import { materializeGateNExplorationCrossings } from "../worldgen45/gate-n-island-crossings.js";
import { createMacroLandmassRegistry, withGateNCraterGeometry } from "../worldgen45/macro-landmass.js";
import { createEnvironmentalFieldRegistry, createEnvironmentalFieldSet } from "../worldgen45/environmental-field-operators.js";
import {
  PRIMARY_NATURAL_FEATURE_KINDS,
  PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES
} from "./constants.js";
import {
  assertPrimaryNaturalDependencyContract,
  createPrimaryNaturalFeatureRegistry,
  estimatePrimaryNaturalFeatureWorkUpperBound
} from "../worldgen45/primary-natural-features.js";
import {
  BIOME_ARCHITECTURE_STRATEGY_REGISTRY,
  createBiomeArchitectureSet
} from "../worldgen45/biome-architecture-gate-i.js";
import { createEcotonePlanSet } from "../worldgen45/ecotone-gate-j.js";
import {
  assertSecondaryFeatureDefinition,
  createSecondaryFeatureRegistry
} from "../worldgen45/macro-feature-network.js";
import { cloneTypedValue, createTypedValue } from "../worldgen45/types.js";
import {
  createWorldGeographyPlan as createFormalWorldGeographyPlan,
  materializeWorldGeographyPlan as materializeFormalWorldGeographyPlan
} from "../worldgen45/world-geography-plan.js";
import {
  WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT,
  WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION,
  WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION,
  verifiedWorldGeographyContinuationTransition,
  createFixedWorldGeographyMap as createFormalFixedWorldGeographyMap,
  createChunkedWorldGeographyMap as createFormalChunkedWorldGeographyMap,
  createWorldGeographyMap as createFormalWorldGeographyMap,
  createWorldGeographyContinuationDescriptor as createFormalWorldGeographyContinuationDescriptor,
  normalizeWorldGeographyContinuationDescriptor as normalizeFormalWorldGeographyContinuationDescriptor,
  restoreWorldGeographyMap as restoreFormalWorldGeographyMap
} from "../worldgen45/world-geography-backend.js";
import { createWorldgen45GameplayCatalog } from "../worldgen45/gameplay-bridge.js";
import { gameplayWorldProvider } from "./gameplay-world-provider.js";
import { WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION, isWorldgen45GameplayTelemetry } from "../worldgen45/gameplay-telemetry.js";

// A fixed number of small SHA256-bound credentials, scoped to this Runtime's
// loadGeneration. No original snapshots or large descriptor strings retained.
const geographyContinuationCredentials = new WeakMap();
const GEOGRAPHY_CONTINUATION_CREDENTIAL_LIMIT = 8;
const continuationCredentialKey = value => digest({ schemaVersion: 'verified-geography-continuation-key-v1', descriptor: stableStringify(value) });

const GAMEPLAY_CATALOG_MATERIALIZATION_PHASES = Object.freeze([
  "bridge-build",
  "sort-order",
  "runtime-merge",
  "freeze",
  "readiness-publication",
  "main-js-handoff"
]);

function createGameplayCatalogMaterializationProbe() {
  return {
    phase: null,
    total: 0,
    unphased: 0,
    afterMaterialization: null,
    counts: Object.fromEntries(GAMEPLAY_CATALOG_MATERIALIZATION_PHASES.map(phase => [phase, 0]))
  };
}

// These tokens are intentionally module-private.  A MOD or ordinary caller
// can request a World Geography plan, but cannot opt into either of the two
// Gameplay Bridge-only policies below.  Keeping them separate is important:
// the K1 work override must never be inferred from the K2 degraded-secondary
// policy (or vice versa).
const WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN = Symbol("worldgen45-gameplay-k1-host-token");
const WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN = Symbol("worldgen45-gameplay-k2-host-token");
const FORMAL_WORLD_GEOGRAPHY_POLICY = Object.freeze({
  [WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN]: false,
  [WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN]: false
});
const GAMEPLAY_WORLD_GEOGRAPHY_POLICY = Object.freeze({
  [WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN]: true,
  [WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN]: true
});

// WorldGen 4.5 Geography gameplay may request a window larger than the
// semantic settlement frame that the authored K1 resources were tuned for.  The
// K1 host has a hard per-stage work limit, so for a requested window that would
// overshoot the normal resource budget we derive a bounded, deterministic
// execution parameter set.  Resource constraints.maxWork is the normal budget
// hint; only this host-owned composite Gameplay Bridge path may raise it, and
// only up to WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT.
function deriveBoundedPrimaryExecutionParams(definition, bounds) {
  const constraints = definition?.constraints || {};
  const declaredMaxWork = Number.isFinite(constraints.maxWork) ? constraints.maxWork : null;
  if (!declaredMaxWork) return null;
  let baseline;
  try {
    baseline = estimatePrimaryNaturalFeatureWorkUpperBound({ bounds, constraints });
  } catch {
    return null;
  }
  if (baseline.workUpperBound <= declaredMaxWork) return null;
  // The normal resource budget is smaller than the requested gameplay window.
  // Escalate it only through the host-owned composite limit and only as far as
  // the formal upper bound requires, so no unbounded generation happens.
  if (baseline.workUpperBound > WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT) return null;
  return Object.freeze({ maxWork: Math.ceil(baseline.workUpperBound) });
}

// A connector/path failure is a recoverable K2 outcome: the geography remains a
// faithful full-geography composition (landmass, fields, K1, biome, ecotones)
// but the affected K2 network cannot be routed inside this canonical window.
// Instead of discarding everything and collapsing to a Macro Landmass-only map,
// the host materializes an explicitly flagged empty K2 envelope.  The
// degradation is observable through repairMetadata.degraded and is never
// reported as a normal quality PASS.
function createDegradedSecondaryEnvelope(record, bounds, reason) {
  const cells = bounds.width * bounds.height;
  const rasterData = new Uint8Array(cells);
  const raster = Object.freeze({
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: rasterData,
    algorithm: "worldgen45-degraded-empty-secondary",
    rasterHash: `worldgen45-degraded-${record.resourceId}`,
    scope: "canonical-bounds"
  });
  const graph = Object.freeze({
    bounds,
    points: Object.freeze([]),
    edges: Object.freeze([]),
    triangles: Object.freeze([]),
    pointCount: 0,
    edgeCount: 0,
    triangleCount: 0,
    cropPolicy: "full-item-containment",
    canonicalStrategy: "finite-single-window"
  });
  const degradationReason = String(reason || "connector failure").slice(0, 512);
  const repair = Object.freeze({
    repairCount: 0,
    repairAttemptCount: 0,
    repairs: Object.freeze([]),
    connectorSegmentCount: 0,
    maxRepairAttempts: 0,
    totalRepairAttemptUpperBound: 0,
    degraded: true,
    degradationCode: "connector-failure",
    degradationReason,
    stage: "k2-secondary-features"
  });
  return createTypedValue("feature-set", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    items: Object.freeze([]),
    paths: Object.freeze([]),
    count: 0,
    featureKind: record.kind,
    secondaryFeatureKind: record.kind,
    connectionGraph: graph,
    candidateGraph: graph,
    protectedConnectors: Object.freeze([]),
    repair,
    raster,
    canonicalRaster: raster,
    canonicalRasterBounds: bounds,
    canonicalRasterHash: raster.rasterHash,
    rasterHash: raster.rasterHash,
    rasterized: true,
    sourceBounds: bounds,
    cropPolicy: "full-item-containment",
    canonicalStrategy: "finite-single-window",
    featureHashes: Object.freeze({}),
    degraded: true,
    degradationCode: "connector-failure",
    degradationReason
  }, { path: `$worldGeography.degradedSecondary.${record.resourceId}` });
}

function qualifyPaletteMember(member, packId) {
  if (!member || typeof member !== "object") return member;
  return Object.freeze({
    ...member,
    resource: localReference(member.resource, packId)
  });
}

function materialBinding(member, recipeId, slot) {
  if (!member || member.type !== "materialSet" || !member.resource || !member.member) {
    throw new Error(`Catalog Recipeの${slot} slotはmaterialSet memberである必要があります: ${recipeId}`);
  }
  return { materialSet: member.resource, material: member.member };
}

function describePaletteMember(member) {
  if (!member || typeof member !== "object") return "(empty member)";
  return `${member.type || "(no type)"}:${member.resource || "(no resource)"}${member.member ? `#${member.member}` : " (set reference)"}`;
}

function projectableSetEntry(resource, recipeId, slot, channel, bindingIndex, member) {
  const entries = Array.isArray(resource?.entries) ? resource.entries : [];
  const projectable = entries.filter(entry => entry && typeof entry.proceduralAsset === "string" && entry.proceduralAsset);
  if (projectable.length === 0) {
    throw new Error(
      `Catalog Recipeの${slot} slotは射影可能な${channel} entryがありません (spriteのみのsetはfragment bindingへ射影できません): ${recipeId} -> ${channel}[index=${bindingIndex}] slot=${slot} member=${describePaletteMember(member)}`
    );
  }
  // Declaration order + channel deterministic selection limited to projectable
  // entries. The first projectable entry in declaration order is stable for a
  // fixed resource definition and keeps set references deterministic without
  // depending on binding array layout.
  return projectable[0];
}

function paletteMemberBinding(runtime, member, recipeId, slot, channel, context = {}) {
  const bindingIndex = context.bindingIndex ?? "?";
  if (["floor", "wall"].includes(channel)) {
    try {
      return materialBinding(member, recipeId, slot);
    } catch (error) {
      throw new Error(
        `Catalog Recipeの${slot} slotを${channel}[index=${bindingIndex}]へ解決できません: ${recipeId} member=${describePaletteMember(member)}: ${error?.message || error}`
      );
    }
  }
  const where = `${recipeId} -> ${channel}[index=${bindingIndex}] slot=${slot} member=${describePaletteMember(member)}`;
  const resource = runtime.resource(member?.type, member?.resource);
  if (channel === "object" && member?.type === "objectSet") {
    if (member.member === undefined) {
      const entry = projectableSetEntry(resource, recipeId, slot, channel, bindingIndex, member);
      return { asset: entry.proceduralAsset, collision: entry.blocking ? "blocking" : "passable" };
    }
    const entry = resource?.entries?.find(candidate => candidate.id === member.member);
    if (!entry?.proceduralAsset) {
      throw new Error(`Catalog Recipeの${slot} slotはprocedural object memberである必要があります (射影不能なsprite entryの可能性があります): ${where}`);
    }
    return { asset: entry.proceduralAsset, collision: entry.blocking ? "blocking" : "passable" };
  }
  if (channel === "decoration" && member?.type === "decorationSet") {
    if (member.member === undefined) {
      const entry = projectableSetEntry(resource, recipeId, slot, channel, bindingIndex, member);
      return { asset: entry.proceduralAsset };
    }
    const entry = resource?.entries?.find(candidate => candidate.id === member.member);
    if (!entry?.proceduralAsset) {
      throw new Error(`Catalog Recipeの${slot} slotはprocedural decoration memberである必要があります (射影不能なsprite entryの可能性があります): ${where}`);
    }
    return { asset: entry.proceduralAsset };
  }
  throw new Error(`Catalog Recipeの${slot} slotは${channel} bindingに使用できません: ${where}`);
}

// WG4-REPAIR-01/02: machine-readable repair record assembled by
// createWorldComposition. No world-spanning recarve, no reseed.
function describeCompositionRepairRecord(applied, reason, budget, applications) {
  return Object.freeze({
    applied: applied === true,
    reason,
    budget: Math.floor(Number(budget)) || 0,
    applications: Object.freeze([...applications])
  });
}

const COMPOSITION_REPAIR_DIRECTIONS = Object.freeze(["east", "south", "west", "north"]);

// WG4-REPAIR-01: derive one minimal world-space corridor from the detected
// deficiency. Pure function of (analysis, attempt): same deficiency always
// describes the same overlay, independent of generation order or eviction.
function describeCompositionRepair(world, bounds, deficiency, attempt) {
  const analysis = analyzeWorldFloorRegion(world, bounds, {});
  if (analysis.truncated) {
    throw new Error("World Compositionの探索が打ち切られました (SEARCH TRUNCATED): " + (world.macroPlan?.id || world.generatorId || "(unknown)"));
  }
  const cells = analysis.cells || [];
  if (cells.length === 0) {
    throw new Error(`局所repairの起点がありません (empty floor region): ${world.macroPlan?.id || world.generatorId || "(unknown)"} (attempt=${attempt} cause=${deficiency?.cause || deficiency?.kind || "unknown"})`);
  }
  const ordered = [...cells].sort((left, right) => left.y - right.y || left.x - right.x);
  const anchor = ordered[Math.floor(ordered.length / 2)];
  const domain = analysis.domain;
  const direction = COMPOSITION_REPAIR_DIRECTIONS[attempt % COMPOSITION_REPAIR_DIRECTIONS.length];
  let segment;
  if (direction === "east") segment = { x1: anchor.x, y1: anchor.y, x2: domain.x + domain.width - 1, y2: anchor.y };
  else if (direction === "west") segment = { x1: domain.x, y1: anchor.y, x2: anchor.x, y2: anchor.y };
  else if (direction === "south") segment = { x1: anchor.x, y1: anchor.y, x2: anchor.x, y2: domain.y + domain.height - 1 };
  else segment = { x1: anchor.x, y1: domain.y, x2: anchor.x, y2: anchor.y };
  return describeRepairOverlay({
    reason: deficiency?.kind || "objective-unusable",
    segments: [segment],
    width: 1,
    attempt,
    anchor,
    observed: cells.length,
    domain
  });
}
// Gate H (FH-ABI-01): numeric binding indices are a compatibility ABI owned by
// ./palette-slots.js. This module never maps indices to slots itself; it only
// calls resolveBindingSlot / resolvePaletteMember.
function paletteBindingFailure(materialized, channel, index, slot) {
  const paletteId = materialized.palette || "(no palette)";
  return new Error(
    `Catalog Recipeのpalette解決に失敗しました (silent hybrid禁止): ${materialized.id} -> ${channel}[index=${index}] slot=${slot} palette=${paletteId}`
  );
}

function applyRecipePalette(runtime, fragment, materialized) {
  if (!materialized.palette && !Object.keys(materialized.slotBindings || {}).length) return fragment;
  const structured = Boolean(materialized.bindingSlots || materialized.secondaryPalette || materialized.hasExplicitSlotBindings);
  // Simple path is the no-declaration degenerate of the structured path: it
  // covers floor/wall only, uses the same semantic slot resolution, honors
  // explicit slotBindings, and uses the same binding library option.
  const channels = structured ? ["floor", "wall", "object", "decoration"] : ["floor", "wall"];
  const channelBindings = {};
  for (const channel of channels) {
    const source = fragment[`${channel}Bindings`] || [];
    const bindings = {};
    for (let index = 0; index < source.length; index++) {
      if (!source[index]) continue;
      const slot = resolveBindingSlot(channel, index, materialized.bindingSlots);
      const member = resolvePaletteMember(materialized.paletteSlots, materialized.slotBindings, slot, channel);
      if (!member) throw paletteBindingFailure(materialized, channel, index, slot);
      bindings[index] = paletteMemberBinding(runtime, member, materialized.id, slot, channel, { bindingIndex: index });
    }
    channelBindings[channel] = bindings;
  }
  for (const [channel, bindings] of Object.entries(channelBindings)) {
    if (Object.keys(bindings).length) setFragmentBindings(fragment, channel, bindings, { library: runtime.coreVisualLibrary });
  }
  return fragment;
}

function resourceContainsMember(resource, type, member) {
  if (!member) return true;
  if (type === "materialSet") return [...(resource.floors || []), ...(resource.walls || [])].some(entry => entry.id === member);
  if (["objectSet", "decorationSet"].includes(type)) return (resource.entries || []).some(entry => entry.id === member);
  if (type === "imageAtlas") return (resource.pages || []).some(entry => entry.id === member);
  return true;
}

function assertPaletteMember(runtime, member, recipeId, slot) {
  const resource = runtime.resource(member.type, member.resource);
  if (!resource) throw new Error(`Catalog RecipeのPalette member resourceがありません: ${recipeId} -> ${slot} -> ${member.type}:${member.resource}`);
  if (!resourceContainsMember(resource, member.type, member.member)) throw new Error(`Catalog RecipeのPalette memberがありません: ${recipeId} -> ${slot} -> ${member.member}`);
}

function collectPaletteSlots(runtime, palette, recipeId, seen = new Set()) {
  if (!palette) return {};
  if (seen.has(palette.id)) throw new Error(`Palette fallbackが循環しています: ${[...seen, palette.id].join(" -> ")}`);
  const nextSeen = new Set(seen).add(palette.id);
  let result = {};
  if (palette.fallback) {
    const fallbackId = localReference(palette.fallback, palette.packId);
    const fallback = runtime.resource("palette", fallbackId);
    if (!fallback) throw new Error(`Palette fallbackがありません: ${palette.id} -> ${fallbackId}`);
    result = collectPaletteSlots(runtime, fallback, recipeId, nextSeen);
  }
  for (const [slot, members] of Object.entries(palette.slots || {})) {
    const qualified = Object.freeze(members.map(member => qualifyPaletteMember(member, palette.packId)));
    for (const member of qualified) assertPaletteMember(runtime, member, recipeId, slot);
    result[slot] = qualified;
  }
  return result;
}

function materializeRecipeDefinition(runtime, recipe, { id = recipe.id, packId = recipe.packId, tier = recipe.tier || "curated" } = {}) {
  const generatorId = localReference(recipe.generator, packId);
  const generator = runtime.resource("generator", generatorId);
  if (!generator) throw new Error(`Catalog RecipeのGeneratorがありません: ${id} -> ${generatorId}`);
  const modifierIds = (recipe.modifiers || []).map(reference => localReference(reference, packId));
  if (modifierIds.length > 2) throw new Error(`Catalog RecipeのModifierは最大2件です: ${id}`);
  for (const modifierId of modifierIds) {
    const modifier = runtime.resource("modifier", modifierId);
    if (!modifier) throw new Error(`Catalog RecipeのModifierがありません: ${id} -> ${modifierId}`);
    if (generator.profile?.modifierSafe === false) throw new Error(`Catalog RecipeのGeneratorはModifier非対応です: ${id} -> ${generatorId}`);
    if ((modifier.excludesFamilies || []).includes(generator.family)) {
      throw new Error(`Catalog RecipeのModifierはGenerator familyと非互換です: ${id} -> ${modifierId} / ${generator.family || "unknown"}`);
    }
  }
  const templateId = recipe.template ? localReference(recipe.template, packId) : null;
  const template = templateId ? runtime.resource("generatorTemplate", templateId) : null;
  if (templateId && !template) throw new Error(`Catalog RecipeのTemplateがありません: ${id} -> ${templateId}`);
  const paletteId = recipe.palette ? localReference(recipe.palette, packId) : null;
  const palette = paletteId ? runtime.resource("palette", paletteId) : null;
  if (paletteId && !palette) throw new Error(`Catalog RecipeのPaletteがありません: ${id} -> ${paletteId}`);
  const secondaryPaletteId = recipe.secondaryPalette ? localReference(recipe.secondaryPalette, packId) : null;
  const secondaryPalette = secondaryPaletteId ? runtime.resource("palette", secondaryPaletteId) : null;
  if (secondaryPaletteId && !secondaryPalette) throw new Error(`Catalog Recipeのsecondary Paletteがありません: ${id} -> ${secondaryPaletteId}`);
  const paletteSlots = collectPaletteSlots(runtime, palette, id);
  const secondarySlots = collectPaletteSlots(runtime, secondaryPalette, id);
  for (const slot of recipe.secondarySlots || []) {
    if (!secondarySlots[slot]?.length) throw new Error(`Catalog Recipeのsecondary Palette slotがありません: ${id} -> ${slot}`);
    if (recipe.slotBindings?.[slot]) throw new Error(`Catalog RecipeのPalette ownershipが衝突しています: ${id} -> ${slot}`);
    paletteSlots[slot] = secondarySlots[slot];
  }
  const slotBindings = Object.fromEntries(Object.entries(recipe.slotBindings || {}).map(([slot, member]) => [slot, qualifyPaletteMember(member, packId)]));
  for (const [slot, member] of Object.entries(slotBindings)) assertPaletteMember(runtime, member, id, slot);
  for (const slot of template?.requiredSlots || []) {
    if (slotBindings[slot]) continue;
    const member = paletteSlots[slot]?.[0];
    if (!member) throw new Error(`Catalog Recipeの必須Palette slotがありません: ${id} -> ${slot}`);
    slotBindings[slot] = member;
  }
  return Object.freeze({
    id,
    tier,
    kernel: recipe.kernel || generator.kind || template?.kind || null,
    generator: generatorId,
    modifiers: Object.freeze(modifierIds),
    template: templateId,
    palette: paletteId,
    secondaryPalette: secondaryPaletteId,
    secondarySlots: Object.freeze([...(recipe.secondarySlots || [])]),
    params: Object.freeze({ ...(template?.defaults || {}), ...(recipe.params || {}) }),
    bindingSlots: template?.bindingSlots || null,
    hasExplicitSlotBindings: Object.keys(recipe.slotBindings || {}).length > 0,
    slotBindings: Object.freeze(slotBindings),
    paletteSlots: Object.freeze(paletteSlots)
  });
}

// Gate H (FH-MOD-DEDUPE-01): region x biome modifier merge dedupes by
// fully-qualified semantic identity. Declaration order is preserved
// (biome first, then region) and the first occurrence wins. An intentional
// double application survives only when EVERY declaring source opts in via
// allowDuplicateModifiers:true. Pack-relative references are qualified before
// comparison so "mod" and "pack:mod" dedupe correctly; the kept entry preserves
// its original reference form to keep materialized representation stable.
function qualifiedModifierId(reference, packId) {
  return localReference(reference, packId);
}

function dedupeMergedModifiers({ biomeModifiers, regionModifiers, biomeOptIn, regionOptIn, packId }) {
  const ordered = [
    ...(biomeModifiers || []).map(reference => ({ reference, optIn: biomeOptIn === true })),
    ...(regionModifiers || []).map(reference => ({ reference, optIn: regionOptIn === true }))
  ];
  const firstIndexByQualified = new Map();
  const optInsByQualified = new Map();
  for (const entry of ordered) {
    const qualified = qualifiedModifierId(entry.reference, packId);
    if (!firstIndexByQualified.has(qualified)) firstIndexByQualified.set(qualified, entry);
    if (!optInsByQualified.has(qualified)) optInsByQualified.set(qualified, []);
    optInsByQualified.get(qualified).push(entry.optIn);
  }
  const result = [];
  const emitted = new Set();
  for (const entry of ordered) {
    const qualified = qualifiedModifierId(entry.reference, packId);
    if (!emitted.has(qualified)) {
      result.push(entry.reference);
      emitted.add(qualified);
      continue;
    }
    // Duplicate occurrence: keep only under explicit opt-in from every source.
    const allOptIn = (optInsByQualified.get(qualified) || []).every(Boolean);
    if (allOptIn) result.push(entry.reference);
  }
  return Object.freeze(result);
}

function mergeWorldRegionRecipe(region, biome, options = {}) {
  const packId = options.packId ?? region?.packId ?? biome?.packId ?? null;
  const biomeOptIn = options.biomeOptIn ?? biome?.allowDuplicateModifiers ?? false;
  const regionOptIn = options.regionOptIn ?? region?.allowDuplicateModifiers ?? false;
  return {
    ...biome,
    modifiers: dedupeMergedModifiers({
      biomeModifiers: biome?.modifiers,
      regionModifiers: region?.modifiers,
      biomeOptIn,
      regionOptIn,
      packId
    }),
    palette: biome.palette || region.palette,
    secondaryPalette: biome.secondaryPalette || region.secondaryPalette,
    secondarySlots: biome.secondarySlots || region.secondarySlots,
    slotBindings: Object.freeze({ ...(region.slotBindings || {}), ...(biome.slotBindings || {}) })
  };
}

function collisionFragment(compiled) {
  const { width, height, grid } = compiled.collision;
  const fragment = createMapFragment({ x: 0, y: 0, width, height });
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    setFragmentCollision(fragment, x, y, grid[index] ? 1 : 0);
    if (compiled.regionMap) fragment.biomeMap[index] = compiled.regionMap.grid[index];
  }
  fragment.visualTags.add(`fixed-image:${compiled.resource.id}`);
  return fragment;
}

function definitionBounds(definition, objectiveSize, legacyGameplayBounds) {
  if (definition.space?.mode === "fixed") return { x: 0, y: 0, width: definition.space.width, height: definition.space.height };
  if (legacyGameplayBounds) return legacyGameplayBounds;
  const size = Math.max(15, Math.min(160, Math.floor(Number(objectiveSize) || 31)));
  return { x: 0, y: 0, width: size, height: size };
}

function gateNPlayLandmass(native, worldId, seed, explore, current) {
  const playable = native.seedPolicy === "definition"
    ? { ...native, seedPolicy: "world-definition",
      ...(native.kind === "archipelago" ? { params: { ...native.params, islandScale: 25, islandRadius: 0.42 } } : {}) }
    : native;
  if (!explore) return playable;
  const unit = channel => combineSeed(seed, worldId, channel) / 0x100000000;
  if (worldId === "worldgen45-showcase:world-07-nested-biomes") {
    const angle = unit("inland-sea-direction") * 2 * Math.PI;
    return { ...playable, params: { ...playable.params,
      lakeOffsetX: 0.08 + 0.21 * Math.cos(angle),
      lakeOffsetY: -0.05 + 0.23 * Math.sin(angle),
      lakeRadius: 0.21 + 0.10 * unit("inland-sea-radius")
    } };
  }
  if (worldId === "worldgen45-showcase:world-11-island-zonation") {
    if (current) return withGateNCraterGeometry(playable);
    return { ...playable, params: { ...playable.params,
      craterRadius: 0.23 + 0.17 * unit("crater-radius"),
      craterDepth: 0.32 + 0.18 * unit("crater-depth"),
      rimWidth: 0.075 + 0.045 * unit("crater-rim")
    } };
  }
  return playable;
}

function boundedGameplayMap(fragment, library) {
  const world = new FixedWorldMap(fragment);
  if (world.fragment.compatibility?.collisionSource !== "explicit" && world.fragment.objectBindings.some(Boolean)) {
    applyObjectCollisionMask(world.fragment, { library, strictBounds: false });
  }
  return world;
}

function finiteComposition(world, bounds, library) {
  const fragment = createMapFragment(bounds);
  const snapshot = world.ensureRegion(bounds);
  for (const chunk of snapshotCoveringFragments(snapshot, bounds)) {
    applyMapFragment(fragment, chunk);
  }
  return boundedGameplayMap(fragment, library);
}

function gameplayStructureBounds(definition, objectiveSize, seed, recipe) {
  if (definition.kind === "coast-family") return coastGameplayBounds(definition, objectiveSize, seed);
  const fantasy = definition.graph?.nodes?.find(node => node.type === FANTASY_EXPLORATION_NODE);
  const region = fantasy?.params?.regionSize;
  if (Number.isSafeInteger(region)) {
    const origin = -Math.floor(region / 2) - 1;
    return { x: origin, y: origin, width: region + 2, height: region + 2 };
  }
  const { routeSpacing, patternScale, blockSize, inletPeriod } = definition.params || {};
  const period = Math.max(routeSpacing || 0, patternScale || 0, blockSize || 0, inletPeriod || 0);
  const size = Math.max(objectiveSize, Math.min(96, Math.ceil(period * 1.5)));
  const recipePeriod = recipe?.params.explorationPeriod;
  if (recipe?.secondaryPalette || recipePeriod) {
    const span = Math.min(96, Math.max(size, (recipePeriod || 29) * 2 + 4));
    const origin = -Math.floor(span / 2);
    return { x: origin, y: origin, width: span, height: span };
  }
  return definitionBounds(definition, size, null);
}

function structuralModifier(definition) {
  // Gate E: single phase source of truth (see terrain-modifiers.js).
  return modifierPhase(definition) === "structural";
}

function resolveExactWorldgen45Resource(runtime, type, requested, ownerPackId, label) {
  const value = String(requested || "");
  const qualified = value.includes(":")
    ? value
    : ownerPackId === undefined || ownerPackId === null
      ? null
      : localReference(value, String(ownerPackId));
  if (!qualified) throw new Error(`${label}にはqualified resource IDまたはownerPackIdが必要です: ${value}`);
  if (ownerPackId !== undefined && ownerPackId !== null && qualified.split(":")[0] !== String(ownerPackId)) {
    throw new Error(`${label}のownerPackIdが一致しません: ${qualified}`);
  }
  const resource = runtime.resource(type, qualified);
  if (!resource || resource.id !== qualified) throw new Error(`${label}をexact resolveできません: ${type}:${qualified}`);
  return resource;
}

function freezeClone(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(item => freezeClone(item)));
  if (!value || typeof value !== "object") return value;
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, freezeClone(child)])));
}

function resolveWorldgen45TypedReference(runtime, definition, value, expectedTypes = null, label = "resource") {
  if (!value || typeof value !== "object") throw new Error(`${label}にはtyped resource参照が必要です`);
  const type = String(value.type || "");
  if (expectedTypes && !expectedTypes.includes(type)) throw new Error(`${label}のresource typeが不正です: ${type}`);
  if (type === "macroFeatureNetwork" && value.stage !== undefined && value.stage !== "primary") {
    throw new Error(`${label}のmacroFeatureNetwork sourceはprimaryである必要があります`);
  }
  const resourceId = localReference(value.resource, definition.packId);
  const resource = runtime.resource(type, resourceId);
  if (!resource) throw new Error(`${label}のresourceがありません: ${type}:${resourceId}`);
  if (type === "macroFeatureNetwork" && resource.stage !== "primary") {
    throw new Error(`${label}のmacroFeatureNetwork sourceは解決先がprimaryである必要があります: ${resourceId}`);
  }
  return { type, resource: resourceId, ...(type === "macroFeatureNetwork" ? { stage: "primary" } : {}) };
}

function resolveWorldgen45Reference(runtime, definition, value, type, label = "resource") {
  const resourceId = localReference(value, definition.packId);
  if (!runtime.resource(type, resourceId)) throw new Error(`${label}のresourceがありません: ${type}:${resourceId}`);
  return resourceId;
}

function resolveWorldgen45ReferenceArray(runtime, definition, values, type, label) {
  return Object.freeze((values || []).map((value, index) => resolveWorldgen45Reference(runtime, definition, value, type, `${label}[${index}]`)));
}

function resolveWorldgen45TypedReferenceArray(runtime, definition, values, expectedTypes = null, label) {
  return Object.freeze((values || []).map((value, index) => resolveWorldgen45TypedReference(runtime, definition, value, expectedTypes, `${label}[${index}]`)));
}

export class Mod3Runtime extends Mod3ResourceRegistry {
  get mmeContentProducers() {
    return mmeContentProducers;
  }

  constructor({ legacy = null, coreVisualLibrary = CORE_VISUAL_LIBRARY, algorithmKernelRegistry = null, algorithmAdapterRegistry = null, macroLandmassRegistry = null, environmentalFieldRegistry = null, primaryNaturalFeatureRegistry = null, secondaryFeatureRegistry = null } = {}) {
    super(legacy, coreVisualLibrary);
    this.algorithmKernelRegistry = algorithmKernelRegistry || createAlgorithmKernelRegistry();
    this.algorithmAdapterRegistry = algorithmAdapterRegistry || createDefaultAlgorithmAdapterRegistry();
    this.macroLandmassRegistry = macroLandmassRegistry || createMacroLandmassRegistry();
    this.environmentalFieldRegistry = environmentalFieldRegistry || createEnvironmentalFieldRegistry();
    this.primaryNaturalFeatureRegistry = primaryNaturalFeatureRegistry || createPrimaryNaturalFeatureRegistry();
    this.secondaryFeatureRegistry = secondaryFeatureRegistry || createSecondaryFeatureRegistry();
    this.loadGeneration = 0;
    this.fixedTileFragmentCache = new Map();
    this.resetGameplayCatalog();
  }

  resetGameplayCatalog() {
    this.gameplayCatalog = Object.freeze([]);
    this.gameplayDiagnostics = Object.freeze([]);
    this.gameplayCatalogAudit = Object.freeze({
      version: "worldgen45-gameplay-bridge-v1",
      resources: Object.freeze({}),
      totalEntries: 0
    });
    this.gameplayCatalogMaterializationProbe = createGameplayCatalogMaterializationProbe();
  }

  reset() {
    this.loadGeneration += 1;
    this.fixedTileFragmentCache.clear();
    this.resetResources();
    this.resetGameplayCatalog();
  }

  load(resolved) {
    clearDependencyAuthority(this);
    this.reset();
    this.registerResolvedPacks(resolved);
    this.rebuildGameplayGenerationCatalog();
    return this.catalog();
  }

  catalog() {
    const generators = [...this.registry.generators.values()].map(definition => Object.freeze({
      id: definition.id,
      name: definition.name || definition.id,
      description: definition.description || "",
      source: definition.packId ? "mod3" : definition.compatibilitySource || "builtin",
      space: definition.space?.mode || "fixed",
      capabilities: Object.freeze([...(definition.capabilities || [definition.space?.mode || "fixed"])]),
      role: definition.role || "independent",
      family: definition.family || null,
      profile: definition.profile || null
    }));
    const fixedMaps = [...this.resources.get("fixedMap").values()].map(definition => Object.freeze({
      id: definition.id,
      name: definition.name || definition.id,
      description: definition.description || "",
      source: "mod3",
      space: "fixed",
      capabilities: Object.freeze(["fixed"]),
      fixedImage: definition.kind === "fixed-image"
    }));
    return Object.freeze([...generators, ...fixedMaps]);
  }

  withGameplayCatalogMaterializationPhase(phase, callback) {
    if (!GAMEPLAY_CATALOG_MATERIALIZATION_PHASES.includes(phase)) {
      throw new Error(`Unknown Gameplay catalog materialization phase: ${phase}`);
    }
    const probe = this.gameplayCatalogMaterializationProbe;
    const previous = probe.phase;
    probe.phase = phase;
    try {
      return callback();
    } finally {
      probe.phase = previous;
    }
  }

  recordGameplayCatalogEntryMaterialization(probe = this.gameplayCatalogMaterializationProbe) {
    probe.total += 1;
    if (probe.phase && Object.hasOwn(probe.counts, probe.phase)) probe.counts[probe.phase] += 1;
    else probe.unphased += 1;
  }

  gameplayCatalogMaterializationAudit() {
    const { phase, total, unphased, counts } = this.gameplayCatalogMaterializationProbe;
    return Object.freeze({
      phase,
      total,
      unphased,
      phases: Object.freeze({ ...counts })
    });
  }

  rebuildGameplayGenerationCatalog() {
    this.gameplayCatalogMaterializationProbe = createGameplayCatalogMaterializationProbe();
    const entries = [];
    const diagnostics = [];
    const seen = new Set();
    const diagnose = (definition, kind, code, error) => {
      const row = Object.freeze({
        kind,
        id: definition?.id || null,
        sourcePackId: definition?.packId || null,
        code,
        message: String(error?.message || error || code)
      });
      diagnostics.push(row);
      if (typeof console !== "undefined" && console.warn) console.warn("WorldGen gameplay catalog entry excluded", row);
    };
    const add = (definition, kind, extra = {}) => {
      const id = String(definition?.id || "");
      const key = generationTypeKey({ kind, id });
      if (!id || !key) return diagnose(definition, kind, "invalid-id", "stable idがありません");
      if (seen.has(key)) return diagnose(definition, kind, "duplicate", `${kind} IDが重複しています: ${id}`);
      if (definition.packId && !this.packForDefinition(definition)) return diagnose(definition, kind, "missing-pack", `source packが有効ではありません: ${definition.packId}`);
      const sourcePack = this.packForDefinition(definition);
      seen.add(key);
      entries.push(Object.freeze({
        key,
        kind,
        id,
        name: definition.name || id,
        description: definition.description || "",
        source: definition.packId ? "mod3" : definition.compatibilitySource || "builtin",
        ...(definition.compatibilityProvider ? { compatibilityProvider: definition.compatibilityProvider } : {}),
        ...(definition.runLifecycle ? { runLifecycle: definition.runLifecycle } : {}),
        sourcePackId: definition.packId || null,
        sourcePackName: sourcePack?.manifest?.name || definition.packId || null,
        realm: definition.realm || null,
        space: extra.space || definition.space?.mode || (kind === "fixed-map" ? "fixed" : "fixed"),
        capabilities: Object.freeze([...(extra.capabilities || definition.capabilities || [extra.space || definition.space?.mode || "fixed"])]),
        tags: Object.freeze([...(definition.tags || [])])
      }));
    };
    for (const definition of this.registry.generators.values()) add(definition, "generator");
    for (const definition of this.resources.get("fixedMap").values()) add(definition, "fixed-map", { space: "fixed", capabilities: ["fixed"] });
    for (const definition of [...this.resources.get("catalogRecipe").values()].sort((left, right) => left.id.localeCompare(right.id))) {
      try {
        const pack = this.packForDefinition(definition);
        if (!pack) {
          diagnose(definition, "catalog-recipe", "missing-pack", `source packが有効ではありません: ${definition.packId || "unknown"}`);
          continue;
        }
        if (!pack.manifest?.features?.includes("catalog-recipes-v1")) {
          diagnose(definition, "catalog-recipe", "feature-gate", "catalog-recipes-v1 feature gateがありません");
          continue;
        }
        if ((definition.secondaryPalette || definition.secondarySlots) && !pack.manifest.features.includes("cross-realm-palette-v1")) {
          diagnose(definition, "catalog-recipe", "feature-gate", "cross-realm-palette-v1 feature gateがありません");
          continue;
        }
        const materialized = this.materializeCatalogRecipe(definition.id);
        const generator = this.resource("generator", materialized.generator);
        const space = generator?.space?.mode || "fixed";
        if (!["fixed", "chunked"].includes(space)) throw new Error(`Catalog Recipe execution backendはfixed/chunkedだけです: ${space}`);
        add(definition, "catalog-recipe", { space, capabilities: [space, "catalog-recipe"] });
      } catch (error) {
        diagnose(definition, "catalog-recipe", "invalid-recipe", error);
      }
    }
    for (const definition of [...this.resources.get("worldComposition").values()].sort((left, right) => left.id.localeCompare(right.id))) {
      try {
        const pack = this.packForDefinition(definition);
        if (!pack) {
          diagnose(definition, "world-composition", "missing-pack", `source packが有効ではありません: ${definition.packId || "unknown"}`);
          continue;
        }
        if (!pack.manifest?.features?.includes("world-composition-v1")) {
          diagnose(definition, "world-composition", "feature-gate", "world-composition-v1 feature gateがありません");
          continue;
        }
        this.materializeWorldComposition(definition.id);
        add(definition, "world-composition", { space: "chunked", capabilities: ["chunked", "chunked-macro"] });
      } catch (error) {
        diagnose(definition, "world-composition", "invalid-composition", error);
      }
    }
    const worldgen45Bridge = createWorldgen45GameplayCatalog(this);
    this.withGameplayCatalogMaterializationPhase("runtime-merge", () => {
      for (let index = 0; index < worldgen45Bridge.entries.length; index++) {
        const metadata = worldgen45Bridge.entryMetadata[index];
        if (seen.has(metadata.key)) {
          diagnose(metadata, metadata.kind, "duplicate", `gameplay generation IDが重複しています: ${metadata.key}`);
          continue;
        }
        seen.add(metadata.key);
        const descriptor = Object.getOwnPropertyDescriptor(worldgen45Bridge.entries, String(index));
        Object.defineProperty(entries, String(entries.length), { ...descriptor, configurable: true });
      }
    });
    diagnostics.push(...worldgen45Bridge.diagnostics);
    this.gameplayCatalog = this.withGameplayCatalogMaterializationPhase("freeze", () => Object.freeze(entries));
    this.gameplayDiagnostics = Object.freeze(diagnostics);
    this.gameplayCatalogAudit = worldgen45Bridge.audit;
    return this.gameplayCatalog;
  }

  gameplayGenerationCatalog() {
    return this.gameplayCatalog;
  }

  gameplayGenerationCatalogDiagnostics() {
    return this.gameplayDiagnostics;
  }

  gameplayGenerationCatalogAudit() {
    return this.gameplayCatalogAudit;
  }

  assertActivePackIdentitySupported() {
    const order = this.resolved?.order || [];
    const path = "$runtime.mod3PackKeys";
    assertMod3PackCount(order.length, path);
    return assertMod3PackKeys(order.map(pack => pack.key), path);
  }

  modSetHashForSeed(seed = 1) {
    if (!this.resolved?.modSetHash) return null;
    const worldSeed = Number(seed) >>> 0;
    if (worldSeed === (Number(this.resolved.worldSeed) >>> 0)) return this.resolved.modSetHash;
    return `${this.resolved.modSetHash}.${worldSeed.toString(16).padStart(8, "0")}`;
  }

  visualModSetHashForDefinition(definition, seed = 1) {
    const base = this.modSetHashForSeed(seed) || `builtin.${(Number(seed) >>> 0).toString(16).padStart(8, "0")}`;
    const serialized = JSON.stringify(definition || {});
    let hash = 2166136261;
    for (const character of serialized) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    const parts = [base];
    if (serialized.includes('"core:')) parts.push(`core-${this.coreVisualLibrary.version}-${this.coreVisualLibrary.sha256.slice(0, 16)}`);
    if (serialized.includes("yu-standard-tiles:")) parts.push(`standard-${STANDARD_TILES_CONTRACT.version}-${STANDARD_TILES_CONTRACT.atlasSha256.slice(0, 16)}-${STANDARD_TILES_CONTRACT.resourceManifestSha256.slice(0, 16)}`);
    if (parts.length > 1) parts.push(`appearance-${(hash >>> 0).toString(16).padStart(8, "0")}`);
    return parts.join(".");
  }

  visualThemeFor(definition, fallback = "core:scene-geometry-neutral") {
    const reference = definition?.visualScene;
    if (String(reference || "").startsWith("core:scene-")) return reference;
    const scene = reference ? this.resource("visualScene", reference) : null;
    return scene?.coreStyle?.theme || fallback;
  }

  createVisualResourceResolver({ theme = "core:scene-geometry-neutral", imageResolver = null, materialSet = null, materialRegistry = null, tileTintCache = null } = {}) {
    const loadGeneration = this.loadGeneration;
    const resolver = new VisualResourceResolver({
      coreVisualLibrary: this.coreVisualLibrary,
      theme,
      imageResolver,
      materialSet,
      materialRegistry,
      tileTintCache,
      runtimeIdentity: { modSetHash: this.resolved?.modSetHash || null, loadGeneration },
      isRuntimeCurrent: () => this.loadGeneration === loadGeneration
    });
    resolver.registerRuntime(this);
    return resolver;
  }

  generateFragment(id, context) {
    const definition = this.registry.generator(id);
    if (!definition) throw new Error(`generatorがありません: ${id}`);
    return definition.composition
      ? generateMapRecipe(definition, { ...context, registry: this.registry })
      : this.registry.generate(id, context);
  }

  createFixedWorld(id, { seed = 1, validate = true } = {}) {
    const fixedDefinition = this.resources.get("fixedMap").get(String(id));
    if (!fixedDefinition) throw new Error(`fixed mapがありません: ${id}`);
    const pack = this.packs.get(`${fixedDefinition.packId}@${fixedDefinition.version}`)
      || this.packForDefinition(fixedDefinition);
    const compiled = pack?.compiledFixedMaps.get(fixedDefinition.id);
    if (!compiled) throw new Error(`fixed mapがコンパイルされていません: ${id}`);
    let world;
    if (compiled.kind === "fixed-tile" || fixedDefinition.kind === "fixed-tile") {
      const cacheKey = `${fixedDefinition.id}|${pack.integrity}|${this.loadGeneration}`;
      let fragment = this.fixedTileFragmentCache.get(cacheKey);
      if (fragment) {
        this.fixedTileFragmentCache.delete(cacheKey);
        this.fixedTileFragmentCache.set(cacheKey, fragment);
      } else {
        fragment = materializeFixedTileFragment(compiled.descriptor);
        this.fixedTileFragmentCache.set(cacheKey, fragment);
        while (this.fixedTileFragmentCache.size > 2) this.fixedTileFragmentCache.delete(this.fixedTileFragmentCache.keys().next().value);
      }
      world = new FixedWorldMap(fragment);
      // finalizeMapFragment deliberately clears object masks while canonicalizing
      // floor records; derive collision after that finalization to preserve the
      // authored floor beneath blocking objects.
      applyObjectCollisionMask(world.fragment, { library: this.coreVisualLibrary });
      world.fragment.fixedTile = true;
      world.fixedTileOverlayIndex = createFixedTileOverlayIndex(compiled.descriptor.anchors);
      world.fixedTile = true;
    } else {
      world = new FixedWorldMap(collisionFragment(compiled));
    }
    const accessibleCells = validate ? largestWorldFloorRegion(world, world.objectiveBounds) : [];
    const authoredSpawn = compiled.descriptor?.spawn
      ? Object.freeze({ cellX: compiled.descriptor.spawn.x, cellY: compiled.descriptor.spawn.y })
      : null;
    if (validate && authoredSpawn && !accessibleCells.some(cell => cell.x === authoredSpawn.cellX && cell.y === authoredSpawn.cellY)) {
      throw new Error(`fixed mapのspawnが主要探索領域にありません: ${id}`);
    }
    return {
      world,
      accessibleCells,
      acceptance: validate ? worldAcceptanceDeclarations(world, accessibleCells) : null,
      authoredSpawn,
      definition: fixedDefinition,
      visualScene: fixedDefinition.visualScene || null,
      audioScene: fixedDefinition.audioScene || null,
      resolvedModSetHash: this.visualModSetHashForDefinition(fixedDefinition, seed)
    };
  }

  createGeneratorWorld(id, { seed = 1, objectiveSize = 31, floor = 1, maxFloor = 10, mode = null, validate = true,
    cacheLimit = 96, legacyGameplayBounds = null, mugenBiome = null, backendMode = null, playableBounds = null, objectiveCenter, terrainPolicy = null } = {}) {
    const definition = this.registry.generator(id);
    if (!definition) throw new Error(`generatorがありません: ${id}`);
    // Gameplay's combat/exploration setting describes encounters. Keep the
    // v2 generator's infinite space in normal sortie, including combat. A
    // Mugen draw passes an explicit playable rectangle.
    const fantasyGameplay = !legacyGameplayBounds && definition.space?.mode === "chunked"
      && (mode === "combat" || mode === "exploration")
      && definition.graph?.nodes?.some(node => node.type === FANTASY_EXPLORATION_NODE);
    const selectedMode = backendMode || (fantasyGameplay ? "chunked" : mode || definition.space?.mode || "fixed");
    let world;
    if (selectedMode === "chunked") {
      const chunkSize = definition.space?.chunkSize || 32;
      world = new ChunkedWorldMap({
        worldSeed: seed,
        generatorId: definition.id,
        chunkSize,
        cacheLimit,
        objectiveSize,
        objectiveCenter,
        generator: context => applyMugenBiomeToFragment(this.generateFragment(id, { ...context, floor, maxFloor, terrainPolicy }), mugenBiome)
      });
    } else {
      const bounds = playableBounds || definitionBounds(definition, objectiveSize, legacyGameplayBounds);
      const fragment = applyMugenBiomeToFragment(this.generateFragment(id, {
        bounds, seed, worldSeed: seed, floor, maxFloor, terrainPolicy
      }), mugenBiome);
      world = terrainPolicy ? boundedGameplayMap(fragment, this.coreVisualLibrary) : new FixedWorldMap(fragment);
    }
    const accessibleCells = validate ? largestWorldFloorRegion(world, world.objectiveBounds) : [];
    return {
      world,
      accessibleCells,
      acceptance: validate ? worldAcceptanceDeclarations(world, accessibleCells) : null,
      definition,
      visualScene: definition.visualScene || null,
      audioScene: definition.audioScene || null,
      resolvedModSetHash: this.visualModSetHashForDefinition(definition, seed)
    };
  }

  createWorld(id, options = {}) {
    return this.resources.get("fixedMap").has(String(id))
      ? this.createFixedWorld(id, options)
      : this.createGeneratorWorld(id, options);
  }

  createCatalogRecipeWorld(id, { seed = 1, objectiveSize = 31, floor = 1, maxFloor = 10, mode = null, validate = true,
    cacheLimit = 96, legacyGameplayBounds = null, mugenBiome = null, backendMode = null, playableBounds = null, objectiveCenter, terrainPolicy = null } = {}) {
    const definition = this.resource("catalogRecipe", String(id));
    if (!definition) throw new Error(`Catalog Recipeがありません: ${id}`);
    const materialized = this.materializeCatalogRecipe(id);
    const generatorDefinition = this.resource("generator", materialized.generator);
    if (!generatorDefinition) throw new Error(`Catalog RecipeのGeneratorがありません: ${id} -> ${materialized.generator}`);
    const selectedMode = backendMode || mode || generatorDefinition.space?.mode || "fixed";
    let world;
    if (selectedMode === "chunked") {
      const chunkSize = generatorDefinition.space?.chunkSize || 32;
      world = new ChunkedWorldMap({
        worldSeed: seed,
        generatorId: definition.id,
        chunkSize,
        cacheLimit,
        objectiveSize,
        objectiveCenter,
        generator: context => applyMugenBiomeToFragment(this.generateMaterializedCatalogRecipe(materialized, { ...context, floor, maxFloor, terrainPolicy }), mugenBiome)
      });
    } else {
      const bounds = playableBounds || definitionBounds(generatorDefinition, objectiveSize, legacyGameplayBounds);
      const fragment = applyMugenBiomeToFragment(this.generateMaterializedCatalogRecipe(materialized, {
        bounds, seed, worldSeed: seed, generatorId: definition.id, generationPass: 0, floor, maxFloor,
        terrainPolicy, finiteGameplay: true
      }), mugenBiome);
      world = terrainPolicy ? boundedGameplayMap(fragment, this.coreVisualLibrary) : new FixedWorldMap(fragment);
    }
    const accessibleCells = validate ? largestWorldFloorRegion(world, world.objectiveBounds) : [];
    return {
      world,
      accessibleCells,
      acceptance: validate ? worldAcceptanceDeclarations(world, accessibleCells) : null,
      definition,
      materializedRecipe: materialized,
      generatorDefinition,
      visualScene: generatorDefinition.visualScene || null,
      audioScene: generatorDefinition.audioScene || null,
      resolvedModSetHash: this.visualModSetHashForDefinition(materialized, seed)
    };
  }

  createGameplayWorld(reference, options = {}) {
    const generationType = normalizeGenerationType(reference);
    if (!generationType) throw new Error("kindとidを持つ生成タイプが必要です");
    const generationEntry = this.gameplayCatalog.find(entry => entry.kind === generationType.kind && entry.id === generationType.id);
    if (!generationEntry) throw new Error(`利用可能な生成タイプがありません: ${generationType.kind}:${generationType.id}`);
    const mugenBiome = mugenBiomeBinding(this, options.mugenBiomeRef, generationEntry);
    const provider = gameplayWorldProvider(generationEntry);
    const gateN = generationEntry.sourcePackId === "worldgen45-showcase" && generationEntry.resourceKind === "worldGeography";
    if (options.terrainPolicy === GATE_N_CURRENT_FLOOR_GENERATION_VERSION
      && (!gateN || options.mmeProfile || currentGateNFloorGenerationVersion(generationEntry.resourceId) !== options.terrainPolicy)) {
      throw new Error("この生成タイプは指定されたフロアの地形方針に対応していません");
    }
    const useTerrainPolicy = options.terrainPolicy === FLOOR_GENERATION_VERSION
      || (gateN && isGateNFloorGenerationVersion(options.terrainPolicy));
    const terrain = useTerrainPolicy && !options.mmeProfile
      ? this.gameplayTerrainOptions(generationEntry, options) : null;
    let saved = null;
    if (Object.hasOwn(options, "floorGeneration")) {
      saved = scopedFloorGeneration(options.floorGeneration, {
        generationKey: generationTypeKey(generationType), seed: options.seed ?? 1, floor: options.floor ?? 1,
        visitId: options.visitId
      });
      if (!terrain?.expectedBounds || !saved || saved.policyVersion !== options.terrainPolicy
        || terrain.variant !== saved.variant || !sameFloorBounds(terrain.expectedBounds, saved.bounds)) {
        throw new Error("保存されたフロアの地形範囲が一致しません");
      }
    }
    const encounterMode = options.encounterMode ?? options.mode;
    const providerOptions = terrain
      ? { ...options, ...terrain.options, mugenBiome }
      : { ...options, mode: encounterMode, mugenBiome };
    let created = provider.create(this, generationEntry, providerOptions);
    if (terrain?.compositionBounds) {
      created = { ...created, world: finiteComposition(created.world, terrain.compositionBounds, this.coreVisualLibrary) };
    }
    const playableBounds = terrain?.playableBounds ?? created.world.objectiveBounds;
    if (saved && !sameFloorBounds(playableBounds, saved.bounds)) {
      throw new Error("保存されたフロアの地形範囲が一致しません");
    }
    if (terrain && generationEntry.kind !== "fixed-map" && options.validate !== false) {
      const placeObjectives = () => {
        const objectiveSnapshot = created.world.ensureRegion(playableBounds);
        const objectives = selectWorldObjectives(created.world, playableBounds, { snapshot: objectiveSnapshot });
        return { ...created, objectives, objectiveSnapshot, accessibleCells: objectives.accessibleCells };
      };
      created = isWorldgen45GameplayTelemetry(options.telemetry)
        ? options.telemetry.measureStage("objective-placement", placeObjectives) : placeObjectives();
    }
    const baseDefinition = created.definition || this.resource("worldComposition", generationType.id);
    const definition = mugenBiome ? { ...baseDefinition, biomeTable: [mugenBiome.biomeRef], composition: null } : baseDefinition;
    return {
      ...created,
      definition,
      generationType,
      generationEntry,
      ...(terrain ? { terrainVariant: terrain.variant, playableBounds } : {}),
      visualScene: mugenBiome?.visualScene || created.visualScene || null,
      audioScene: mugenBiome?.audioScene || created.audioScene || null
    };
  }

  gameplayTerrainOptions(entry, options) {
    const objectiveSize = options.objectiveSize ?? 31;
    if (entry.sourceSystem === "worldgen45") {
      let bounds = options.bounds;
      const gateN = entry.resourceKind === "worldGeography" && entry.sourcePackId === "worldgen45-showcase";
      if (gateN && !bounds) {
        const definition = this.materializeWorldGeography(entry.resourceId);
        bounds = this.resource("macroLandmass", definition.landmass)?.bounds;
      }
      return {
        variant: gateN ? "gate-n" : "worldgen45",
        expectedBounds: bounds,
        options: { bounds, mode: options.encounterMode ?? options.mode }
      };
    }
    if (entry.kind === "fixed-map") {
      const definition = this.resource("fixedMap", entry.id);
      const pack = this.packs.get(`${definition.packId}@${definition.version}`) || this.packForDefinition(definition);
      const compiled = pack?.compiledFixedMaps.get(entry.id);
      const dimensions = compiled?.descriptor ?? compiled?.collision;
      return { variant: "authored", options: {}, expectedBounds: dimensions
        ? { x: 0, y: 0, width: dimensions.width, height: dimensions.height } : null };
    }
    if (entry.kind === "world-composition") {
      const compositionBounds = options.finiteGameplay
        ? definitionBounds({}, Math.max(64, objectiveSize), null) : null;
      return { variant: compositionBounds ? "fixed" : "chunked",
        expectedBounds: compositionBounds ?? objectiveEnvelopeForChunked(objectiveSize, options.chunkSize ?? 32),
        options: { mode: "chunked", objectiveSize: compositionBounds?.width ?? objectiveSize }, compositionBounds };
    }
    const recipe = entry.kind === "catalog-recipe" ? this.materializeCatalogRecipe(entry.id) : null;
    const definition = this.registry.generator(recipe?.generator ?? entry.id);
    const curatedBounds = recipe && (curatedRecipeBounds(recipe, definition, objectiveSize)
      ?? curatedRecipeGameplayBounds(recipe, definition, objectiveSize)
      ?? curatedSacredRecipeBounds(recipe, definition, objectiveSize)
      ?? curatedWaterRecipeBounds(recipe, definition, objectiveSize, options.seed ?? 1));
    const structural = curatedBounds ?? gameplayStructureBounds(definition, objectiveSize, options.seed ?? 1, recipe);
    const backendMode = options.backendMode ?? (options.finiteGameplay ? "fixed" : definition.space?.mode ?? "fixed");
    const nativeRegion = definition.graph?.nodes?.some(node => node.type === FANTASY_EXPLORATION_NODE);
    const chunkWindow = backendMode === "chunked"
      && (nativeRegion || curatedBounds || recipe?.params.explorationPeriod || definition.kind === "coast-family");
    const nativeBounds = nativeRegion ? {
      x: structural.x + 1, y: structural.y + 1, width: structural.width - 2, height: structural.height - 2
    } : structural;
    const playableBounds = options.playableBounds ?? (chunkWindow ? nativeBounds : structural);
    const providerObjectiveSize = backendMode === "chunked" ? Math.max(playableBounds.width, playableBounds.height) : objectiveSize;
    const objectiveCenter = chunkWindow ? {
      x: playableBounds.x + Math.floor(playableBounds.width / 2),
      y: playableBounds.y + Math.floor(playableBounds.height / 2)
    } : undefined;
    return {
      variant: backendMode,
      expectedBounds: backendMode === "fixed" || chunkWindow ? playableBounds
        : objectiveEnvelopeForChunked(providerObjectiveSize, definition.space?.chunkSize || 32, objectiveCenter),
      ...(chunkWindow ? { playableBounds } : {}),
      options: {
        backendMode,
        playableBounds: backendMode === "fixed" ? playableBounds : null,
        objectiveCenter,
        objectiveSize: providerObjectiveSize,
        legacyGameplayBounds: null,
        validate: false
      }
    };
  }

  materializeWorldgen45Resource(type, id) {
    if (!WORLDGEN45_RESOURCE_TYPES.includes(type)) throw new Error(`WorldGen 4.5 resource typeが不正です: ${type}`);
    const resource = this.resource(type, String(id));
    if (!resource) throw new Error(`WorldGen 4.5 resourceがありません: ${type}:${id}`);
    const definition = type === "worldGeography" ? worldGeographyDefinitionSnapshot(resource) : resource;
    const result = { ...definition };
    if (type === "algorithmKernel") {
      // Pack declarations intentionally carry the public ABI and bounded
      // parameters only. Search contracts and halo policies are host-owned
      // execution contracts, so hydrate them from the selected kind fallback
      // before executeAlgorithmKernel performs its ABI validation.
      const host = this.algorithmKernelRegistry.resolve(definition.kind, { required: false });
      if (host?.definition) {
        for (const key of ["requiredHaloPolicy", "canonicalStrategy", "searchContract"]) {
          if (result[key] === undefined && host.definition[key] !== undefined) result[key] = host.definition[key];
        }
      }
    } else if (type === "algorithmPipeline") {
      result.nodes = Object.freeze((definition.nodes || []).map((node, index) => {
        const materialized = {
          ...node,
          ...(node.kernel ? { kernel: resolveWorldgen45Reference(this, definition, node.kernel, "algorithmKernel", `algorithmPipeline node[${index}].kernel`) } : {})
        };
        if (node.inputs !== undefined) {
          materialized.inputs = Object.fromEntries(Object.entries(node.inputs).map(([port, literal]) => [
            port,
            cloneTypedValue(literal, { path: `algorithmPipeline node[${index}].inputs.${port}` })
          ]));
        }
        return materialized;
      }));
      result.edges = Object.freeze((definition.edges || []).map(edge => ({ ...edge })));
    } else if (type === "environmentalField") {
      if (Object.prototype.hasOwnProperty.call(definition, "params")) {
        throw new Error(`environmentalField.paramsはformal environmental fieldでは使用できません。sampler.paramsを使用してください: ${definition.id}`);
      }
      const rootInputsDeclared = Object.prototype.hasOwnProperty.call(definition, "inputs");
      const samplerObject = definition.sampler && typeof definition.sampler === "object" ? definition.sampler : null;
      const samplerInputsDeclared = Boolean(samplerObject && Object.prototype.hasOwnProperty.call(samplerObject, "inputs"));
      if (rootInputsDeclared && samplerInputsDeclared) {
        throw new Error(`environmentalField.inputsとenvironmentalField.sampler.inputsは同時に指定できません: ${definition.id}`);
      }
      if (rootInputsDeclared) {
        result.inputs = resolveWorldgen45TypedReferenceArray(this, definition, definition.inputs, ["environmentalField", "macroLandmass"], "environmentalField.inputs");
      }
      if (samplerObject) {
        result.sampler = {
          ...definition.sampler,
          ...(samplerInputsDeclared ? {
            inputs: resolveWorldgen45TypedReferenceArray(this, definition, definition.sampler.inputs, ["environmentalField", "macroLandmass"], "environmentalField.sampler.inputs")
          } : {})
        };
      }
    } else if (type === "macroFeatureNetwork") {
      if (result.stage === "secondary") {
        // Validate the complete source/cardinality contract before resolving
        // or consuming any individual source.  The second validation below
        // verifies the owner-qualified identities returned by the resolver.
        assertSecondaryFeatureDefinition(definition, { requireSources: true });
      }
      const resolvedSources = resolveWorldgen45TypedReferenceArray(this, definition, definition.sources, null, "macroFeatureNetwork.sources");
      result.sources = result.stage === "secondary"
        ? Object.freeze([...resolvedSources].sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`)))
        : resolvedSources;
      result.algorithm = resolveWorldgen45TypedReference(this, definition, definition.algorithm, ["algorithmKernel", "algorithmPipeline"], "macroFeatureNetwork.algorithm");
      result.protectedConnectors = Object.freeze((definition.protectedConnectors || []).map(connector => ({ ...connector })));
      if (result.stage === "secondary") assertSecondaryFeatureDefinition(result, { requireSources: true });
    } else if (type === "biomeArchitecture") {
      result.fields = resolveWorldgen45TypedReferenceArray(this, definition, definition.fields, ["environmentalField"], "biomeArchitecture.fields");
      result.archetypes = Object.freeze((definition.archetypes || []).map((archetype, index) => ({
        ...archetype,
        biome: resolveWorldgen45Reference(this, definition, archetype.biome, "biome", `biomeArchitecture.archetypes[${index}].biome`),
        ...(archetype.pipeline ? {
          pipeline: resolveWorldgen45TypedReference(this, definition, archetype.pipeline, ["algorithmPipeline"], `biomeArchitecture.archetypes[${index}].pipeline`)
        } : {}),
        ...(archetype.predicates ? {
          predicates: Object.freeze(archetype.predicates.map((predicate, predicateIndex) => ({
            ...predicate,
            field: resolveWorldgen45TypedReference(this, definition, predicate.field, ["environmentalField"], `biomeArchitecture.archetypes[${index}].predicates[${predicateIndex}].field`)
          })))
        } : {})
      })));
    } else if (type === "ecotoneProfile") {
      result.biomes = resolveWorldgen45ReferenceArray(this, definition, definition.biomes, "biome", "ecotoneProfile.biomes");
      if (definition.material) result.material = resolveWorldgen45Reference(this, definition, definition.material, "materialSet", "ecotoneProfile.material");
      if (definition.decoration) result.decoration = resolveWorldgen45Reference(this, definition, definition.decoration, "decorationSet", "ecotoneProfile.decoration");
    } else if (type === "worldGeography") {
      result.landmass = resolveWorldgen45Reference(this, definition, definition.landmass, "macroLandmass", "worldGeography.landmass");
      result.fields = resolveWorldgen45TypedReferenceArray(this, definition, definition.fields, ["environmentalField"], "worldGeography.fields");
      result.architecture = resolveWorldgen45Reference(this, definition, definition.architecture, "worldArchitecture", "worldGeography.architecture");
      result.biomeArchitecture = resolveWorldgen45Reference(this, definition, definition.biomeArchitecture, "biomeArchitecture", "worldGeography.biomeArchitecture");
      if (definition.networks) result.networks = resolveWorldgen45ReferenceArray(this, definition, definition.networks, "macroFeatureNetwork", "worldGeography.networks");
      if (definition.ecotones) result.ecotones = resolveWorldgen45ReferenceArray(this, definition, definition.ecotones, "ecotoneProfile", "worldGeography.ecotones");
      if (definition.settlementIntent !== undefined) result.settlementIntent = freezeClone(definition.settlementIntent);
    }
    return freezeClone({ ...result, canonicalDefinition: stableStringify(result) });
  }

  materializeAlgorithmKernel(id) {
    return this.materializeWorldgen45Resource("algorithmKernel", id);
  }

  materializeAlgorithmPipeline(id) {
    return this.materializeWorldgen45Resource("algorithmPipeline", id);
  }

  materializeMacroLandmass(id) {
    return this.materializeWorldgen45Resource("macroLandmass", id);
  }

  createMacroLandmass(id, options = {}) {
    const definition = this.materializeMacroLandmass(id);
    const pack = definition.packId ? this.packs.get(definition.packId) : null;
    if (pack && !(pack.packFeatures || []).includes("macro-landmass-v1")) {
      throw new Error(`macroLandmass resourceがmacro-landmass-v1 featureを要求します: ${id}`);
    }
    return this.macroLandmassRegistry.create(definition, {
      ...options,
      worldSeed: options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0
    });
  }

  materializeMacroLandmassSampler(id, options = {}) {
    return this.createMacroLandmass(id, options);
  }

  sampleMacroLandmass(id, x, y, options = {}) {
    return this.createMacroLandmass(id, options).sample(x, y);
  }

  materializeEnvironmentalField(id) {
    return this.materializeWorldgen45Resource("environmentalField", id);
  }

  _environmentalFieldDefinitions() {
    return [...(this.resources.get("environmentalField")?.values() || [])].map(definition => this.materializeEnvironmentalField(definition.id));
  }

  _environmentalFieldDefinition(id) {
    const requested = String(id);
    const exact = this.resource("environmentalField", requested);
    if (exact) return this.materializeEnvironmentalField(exact.id);
    const matches = [...(this.resources.get("environmentalField")?.values() || [])].filter(definition => definition.localId === requested || definition.id.split(":").pop() === requested);
    if (matches.length !== 1) throw new Error(`environmentalField resourceが一意に解決できません: ${requested}`);
    return this.materializeEnvironmentalField(matches[0].id);
  }

  _createFormalEnvironmentalFieldSet(options = {}) {
    const definitions = options.definitions || this._environmentalFieldDefinitions();
    if (!definitions.length) throw new Error("formal environmental fieldsにはresource definitionが必要です");
    for (const definition of definitions) {
      const packFeatures = definition.packFeatures || [];
      if (definition.packId && !packFeatures.includes("environmental-fields-v1")) {
        throw new Error(`environmentalField resourceがenvironmental-fields-v1 featureを要求します: ${definition.id}`);
      }
    }
    const worldSeed = options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0;
    const firstBounds = options.bounds || definitions[0].bounds;
    const landmassResolver = options.landmassResolver || (reference => {
      const resourceId = String(reference.resource).includes(":")
        ? String(reference.resource)
        : localReference(reference.resource, definitions[0].packId || "");
      const definition = this.resource("macroLandmass", resourceId);
      if (!definition) throw new Error(`environmentalFieldのmacroLandmass dependencyがありません: ${resourceId}`);
      const packFeatures = definition.packFeatures || [];
      if (definition.packId && !packFeatures.includes("macro-landmass-v1")) {
        throw new Error(`macroLandmass resourceがmacro-landmass-v1 featureを要求します: ${definition.id}`);
      }
      return this.createMacroLandmass(definition.id, { worldSeed });
    });
    return createEnvironmentalFieldSet({
      ...options,
      definitions,
      bounds: firstBounds,
      worldSeed,
      landmass: options.landmass || options.macroLandmass || null,
      landmassResolver,
      registry: options.registry || this.environmentalFieldRegistry
    });
  }

  createEnvironmentalFieldSet(options = {}) {
    return this._createFormalEnvironmentalFieldSet(options);
  }

  createEnvironmentalFieldGraph(options = {}) {
    return this._createFormalEnvironmentalFieldSet(options).graph;
  }

  createEnvironmentalField(id, options = {}) {
    const definition = this._environmentalFieldDefinition(id);
    return this._createFormalEnvironmentalFieldSet({
      ...options,
      rootIds: [definition.id]
    }).field(definition.id);
  }

  createFormalEnvironmentalFields(options = {}) {
    return this.createEnvironmentalFieldSet(options);
  }

  sampleEnvironmentalField(id, x, y, options = {}) {
    return this.createEnvironmentalField(id, options).sample(x, y);
  }

  materializeFormalEnvironmentalField(id, options = {}) {
    return this.createEnvironmentalField(id, options).materialize(options.bounds);
  }

  materializeMacroFeatureNetwork(id) {
    return this.materializeWorldgen45Resource("macroFeatureNetwork", id);
  }

  materializeSecondaryFeatureNetwork(id, options = {}) {
    const exact = resolveExactWorldgen45Resource(
      this,
      "macroFeatureNetwork",
      id,
      options.ownerPackId,
      "secondary macroFeatureNetwork"
    );
    assertSecondaryFeatureDefinition(exact, { requireSources: true });
    const definition = this.materializeWorldgen45Resource("macroFeatureNetwork", exact.id);
    assertSecondaryFeatureDefinition(definition, { requireSources: true });
    return definition;
  }

  createSecondaryFeatureSet(id, options = {}) {
    const definition = this.materializeSecondaryFeatureNetwork(id, options);
    const worldSeed = options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0;
    const canonicalBounds = options.canonicalBounds
      ?? options.bounds
      ?? options.regionBounds
      ?? options.region?.bounds;
    const sourceOfType = type => definition.sources.find(source => source.type === type) || null;

    const upstreamOptions = {
      ...options,
      worldSeed,
      ...(canonicalBounds ? { bounds: canonicalBounds } : {})
    };
    for (const key of [
      "ownerPackId", "canonicalBounds", "requestedBounds", "regionBounds", "region",
      "secondaryFeatureRegistry", "featureKind", "protectedConnectors", "algorithm",
      "maxAnchors", "maxCandidateEdges", "maxExtraEdges", "maxFeatures", "maxPathLength",
      "maxRepairAttempts", "extraEdgeRatio", "landWater", "regionBoundary",
      "resolvedSourceIdentities", "settlementIntentSnapshot", "biomeAssignment",
      "ecotone", "ecotonePlan", "ecotoneProfile", "k1", "primaryNaturalFeatures",
      "primaryNaturalFeatureSet", "primaryNaturalFeatureMap", "primaryNaturalFeatureId", "k1Id", "secondaryInputIdentityVersion"
    ]) delete upstreamOptions[key];

    let k1 = options.k1 || options.primaryNaturalFeatures || options.primaryNaturalFeatureSet
      || options.primaryNaturalFeatureMap || null;
    const k1Source = sourceOfType("macroFeatureNetwork");
    if (!k1 && k1Source) {
      const primaryDefinition = this.materializeWorldgen45Resource("macroFeatureNetwork", k1Source.resource);
      if (primaryDefinition.stage !== "primary") throw new Error(`secondary networkのmacroFeatureNetwork sourceはprimaryである必要があります: ${k1Source.resource}`);
      k1 = this.createPrimaryNaturalFeatureSet(k1Source.resource, upstreamOptions);
    }

    let biomeArchitecture = options.biomeArchitecture || options.biomeAssignment || null;
    const biomeSource = sourceOfType("biomeArchitecture");
    if (!biomeArchitecture && biomeSource) {
      biomeArchitecture = this.createBiomeArchitectureSet(biomeSource.resource, {
        ...upstreamOptions,
        ...(k1 ? { k1 } : {}),
        ...(options.settlementIntent ? { settlementIntent: options.settlementIntent } : {})
      });
    }
    if (!biomeArchitecture) throw new Error("K2にはbiomeArchitecture sourceまたはruntime inputが必要です");

    let ecotone = options.ecotone || options.ecotonePlan || options.ecotoneProfile || null;
    const ecotoneSource = sourceOfType("ecotoneProfile");
    if (!ecotone && ecotoneSource) {
      ecotone = this.createEcotonePlanSet(ecotoneSource.resource, {
        ...upstreamOptions,
        ...(canonicalBounds ? { canonicalBounds } : {}),
        biomeArchitecture
      });
    }

    const sourceIdentities = Object.freeze(definition.sources.map(source => {
      const resource = this.resource(source.type, source.resource);
      return Object.freeze({
        type: source.type,
        resource: source.resource,
        definitionHash: resource?.definitionHash || null,
        resourceIdentity: resource?.id || source.resource,
        semanticIdentityHash: resource?.semanticDependencyHash
          || resource?.biomeArchitectureHash
          || resource?.ecotonePlanHash
          || resource?.primaryNaturalFeatureHash
          || resource?.networkHash
          || resource?.definitionHash
          || null
      });
    }));

    const set = this.secondaryFeatureRegistry.create(definition, {
      ...options,
      definition,
      settlementIntent: options.settlementIntent || options.settlementIntentSnapshot,
      biomeArchitecture,
      ...(ecotone ? { ecotone } : {}),
      ...(k1 ? { k1 } : {}),
      worldSeed,
      ...(canonicalBounds ? { bounds: canonicalBounds } : {}),
      resolvedSourceIdentities: sourceIdentities
    });
    if (!SECONDARY_FEATURE_KINDS.includes(set.featureKind)) throw new Error(`K2 feature kindが不正です: ${set.featureKind}`);
    return set;
  }

  createSecondaryFeatureGraph(id, options = {}) {
    return this.createSecondaryFeatureSet(id, options);
  }

  materializeSecondaryFeatureSet(id, options = {}) {
    const set = this.createSecondaryFeatureSet(id, options);
    return set.materialize(options.requestedBounds ?? options.bounds ?? set.bounds);
  }

  materializeSecondaryFeatureGraph(id, options = {}) {
    return this.materializeSecondaryFeatureSet(id, options);
  }

  createPrimaryNaturalFeatureSet(id, options = {}) {
    if (Object.prototype.hasOwnProperty.call(options, "workCeiling")
      && options[WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN] !== true) {
      throw new Error("K1 workCeilingはWorld Geography Gameplay Bridgeのhost-owned contractだけが指定できます");
    }
    const definition = this.materializeMacroFeatureNetwork(id);
    assertPrimaryNaturalDependencyContract(definition, { requireSources: true });
    if (definition.stage !== "primary") throw new Error(`K1はprimary macroFeatureNetworkだけを受け付けます: ${id}`);
    if (!PRIMARY_NATURAL_FEATURE_KINDS.includes(definition.kind)) {
      throw new Error(`K1 feature kindが不正です: ${definition.kind}`);
    }
    const forbidden = (definition.sources || []).filter(source => !PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES.includes(source.type));
    if (forbidden.length) throw new Error(`K1 forbidden source typeです: ${forbidden.map(source => source.type).join(",")}`);
    const worldSeed = options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0;
    const macroReference = definition.sources.find(source => source.type === "macroLandmass");
    const hasMacroOverride = Object.prototype.hasOwnProperty.call(options, "macroLandmass");
    const macroLandmass = hasMacroOverride ? options.macroLandmass : (macroReference
      ? this.createMacroLandmass(macroReference.resource, { worldSeed })
      : null);
    if (!macroLandmass) throw new Error(`K1 macroLandmass sourceが解決できません: ${id}`);
    const requestedBounds = options.bounds || options.regionBounds || options.region?.bounds || macroLandmass.bounds;
    const hasEnvironmentalOverride = Object.prototype.hasOwnProperty.call(options, "environmentalFields");
    const environmentalFields = hasEnvironmentalOverride ? options.environmentalFields : this._createFormalEnvironmentalFieldSet({
        ...options,
        bounds: requestedBounds,
        worldSeed,
        macroLandmass,
        landmass: macroLandmass
      });
    const architectureReference = definition.sources.find(source => source.type === "worldArchitecture");
    const architecture = architectureReference ? this.resource("worldArchitecture", architectureReference.resource) : null;
    const definitionHash = definition.definitionHash || `macro-feature-network-${hashText32(definition.canonicalDefinition || stableStringify(definition)).toString(16).padStart(8, "0")}`;
    const regionIdentity = options.regionIdentity || options.regionId || options.region?.id || architecture?.id || "worldgen45-region";
    const regionIdentityHash = options.regionIdentityHash || options.region?.definitionHash || hashText32(stableStringify({ regionIdentity, bounds: requestedBounds })).toString(16).padStart(8, "0");
    return this.primaryNaturalFeatureRegistry.create(definition, {
      ...options,
      definition,
      bounds: requestedBounds,
      worldSeed,
      macroLandmass,
      environmentalFields,
      regionIdentity,
      regionIdentityHash,
      architecture,
      definitionHash,
      constraints: definition.constraints,
      sourceMacroLandmassHash: macroLandmass.definitionHash || macroLandmass.computedDefinitionHash
    });
  }

  createPrimaryNaturalFeatureGraph(id, options = {}) {
    return this.createPrimaryNaturalFeatureSet(id, options);
  }

  materializePrimaryNaturalFeatureSet(id, options = {}) {
    return this.createPrimaryNaturalFeatureSet(id, options).materialize(options.bounds);
  }

  materializePrimaryNaturalFeatureGraph(id, options = {}) {
    return this.materializePrimaryNaturalFeatureSet(id, options);
  }

  materializeBiomeArchitecture(id) {
    return this.materializeWorldgen45Resource("biomeArchitecture", id);
  }

  createBiomeArchitectureSet(id, options = {}) {
    const definition = this.materializeBiomeArchitecture(id);
    const worldSeed = options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0;
    const explicitMacro = options.macroLandmass || options.landmass;
    const macroId = options.macroLandmassId || options.landmassId;
    let macroLandmass = explicitMacro || null;
    if (!macroLandmass && macroId) macroLandmass = this.createMacroLandmass(macroId, { worldSeed });
    if (!macroLandmass) {
      const macroDefinitions = [...(this.resources.get("macroLandmass")?.values() || [])];
      if (macroDefinitions.length === 1) macroLandmass = this.createMacroLandmass(macroDefinitions[0].id, { worldSeed });
    }
    let environmentalFields = options.environmentalFields || options.fields || null;
    if (!environmentalFields) {
      environmentalFields = this._createFormalEnvironmentalFieldSet({
        ...options,
        bounds: options.bounds || macroLandmass?.bounds || options.region?.bounds,
        worldSeed,
        macroLandmass,
        landmass: macroLandmass
      });
    }
    let k1 = options.k1 || options.primaryNaturalFeatures || options.primaryNaturalFeatureSet || options.primaryNaturalFeatureMap || null;
    const k1Id = options.primaryNaturalFeatureId || options.k1Id;
    if (!k1 && k1Id) k1 = this.createPrimaryNaturalFeatureSet(k1Id, {
      ...options,
      worldSeed,
      macroLandmass,
      environmentalFields
    });
    return createBiomeArchitectureSet({
      ...options,
      definition,
      environmentalFields,
      macroLandmass,
      k1,
      worldSeed,
      bounds: options.bounds || macroLandmass?.bounds || environmentalFields.bounds || options.region?.bounds
    });
  }

  createFormalBiomeArchitecture(id, options = {}) {
    return this.createBiomeArchitectureSet(id, options);
  }

  materializeBiomeAssignment(id, options = {}) {
    return this.createBiomeArchitectureSet(id, options).materialize(options.bounds);
  }

  materializeEcotoneProfile(id) {
    return this.materializeWorldgen45Resource("ecotoneProfile", id);
  }

  createEcotonePlanSet(profileIds, options = {}) {
    const ids = typeof profileIds === "string" ? [profileIds] : profileIds;
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 64 || ids.some(id => typeof id !== "string")) {
      throw new Error("Gate J profileIdsは1〜64件のstringまたはstring配列が必要です");
    }
    const ownerPackId = options.ownerPackId === undefined || options.ownerPackId === null
      ? null
      : String(options.ownerPackId);
    const profiles = ids.map((id, index) => {
      try {
        const requested = String(id);
        const qualified = requested.includes(":")
          ? requested
          : ownerPackId
            ? localReference(requested, ownerPackId)
            : null;
        if (!qualified) throw new Error(`qualified ecotoneProfile resource ID required: ${requested}`);
        const exact = this.resource("ecotoneProfile", qualified);
        if (exact) return this.materializeEcotoneProfile(exact.id);
        throw new Error(`ecotoneProfile resourceがexact resolveできません: ${qualified}`);
      } catch (error) {
        throw new Error(`ecotoneProfile[${index}]をexact resolveできません: ${error?.message || String(error)}`);
      }
    });
    let biomeArchitecture = options.biomeArchitecture || options.biomeAssignment || null;
    const architectureId = options.biomeArchitectureId;
    if (!biomeArchitecture && architectureId) {
      const architectureOptions = options.biomeArchitectureOptions
        ? { ...options.biomeArchitectureOptions }
        : { ...options };
      for (const key of ["profiles", "profileIds", "biomeArchitecture", "biomeAssignment", "biomeArchitectureId", "biomeArchitectureOptions", "requestedBounds", "maxWork", "maxMemoryBytes", "maxOutputCells", "budget"]) delete architectureOptions[key];
      const architectureCanonicalBounds = options.canonicalBounds ?? architectureOptions.canonicalBounds;
      if (architectureCanonicalBounds !== undefined) architectureOptions.bounds = architectureCanonicalBounds;
      delete architectureOptions.canonicalBounds;
      biomeArchitecture = this.createBiomeArchitectureSet(architectureId, architectureOptions);
    }
    if (!biomeArchitecture) throw new Error("Gate JにはbiomeArchitectureまたはbiomeArchitectureIdが必要です");
    const gateOptions = { ...options, profiles, biomeArchitecture };
    delete gateOptions.profileIds;
    delete gateOptions.biomeArchitectureId;
    delete gateOptions.biomeArchitectureOptions;
    delete gateOptions.requestedBounds;
    gateOptions.resourceResolver = (type, id) => this.resource(type, id);
    return createEcotonePlanSet(gateOptions);
  }

  materializeEcotonePlan(profileIds, options = {}) {
    const set = this.createEcotonePlanSet(profileIds, options);
    return set.materialize(options.requestedBounds ?? set.bounds);
  }

  materializeWorldGeography(id) {
    return this.materializeWorldgen45Resource("worldGeography", id);
  }

  createWorldGeographyPlan(id, options = {}) {
    return this._createWorldGeographyPlan(id, options, FORMAL_WORLD_GEOGRAPHY_POLICY);
  }

  // Gameplay Bridge is the only host-owned caller allowed to use the explicit
  // degraded-secondary envelope.  The formal World Geography API above keeps
  // the historical fail-closed K2 connector policy.
  createGameplayWorldGeographyPlan(id, options = {}) {
    return this._createWorldGeographyPlan(id, options, GAMEPLAY_WORLD_GEOGRAPHY_POLICY);
  }

  _createWorldGeographyPlan(id, options = {}, policy = FORMAL_WORLD_GEOGRAPHY_POLICY) {
    const allowDegradedSecondary = policy?.[WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN] === true;
    const allowGameplayK1WorkOverride = policy?.[WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN] === true;
    const generationTelemetry = options[WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION] || null;
    const regionAssignment = options.regionAssignment ?? options.region;
    if (!regionAssignment) throw new Error("Gate Lには明示的な immutable regionAssignment が必要です");
    const root = this.materializeWorldGeography(id);
    const nativeLandmass = this.materializeMacroLandmass(root.landmass);
    const gateN = allowDegradedSecondary && root.packId === "worldgen45-showcase"
      && (options.terrainPolicy === FLOOR_GENERATION_VERSION || isGateNFloorGenerationVersion(options.terrainPolicy));
    const gateNExploration = gateN && isGateNFloorGenerationVersion(options.terrainPolicy);
    const gateNCurrent = gateNExploration && options.terrainPolicy === GATE_N_CURRENT_FLOOR_GENERATION_VERSION
      && currentGateNFloorGenerationVersion(root.id) === options.terrainPolicy;
    const worldSeed = options.worldSeed ?? options.seed ?? this.resolved?.worldSeed ?? 0;
    // Definition-seeded examples stay fixed in formal previews and old saves.
    // New Gate N play uses the original strategy with the visit seed.
    const landmass = gateN ? gateNPlayLandmass(nativeLandmass, root.id, worldSeed, gateNExploration, gateNCurrent) : nativeLandmass;
    const fieldDefinitions = root.fields.map(reference => this.materializeEnvironmentalField(reference.resource));
    const architecture = this.resource("worldArchitecture", root.architecture);
    if (!architecture) throw new Error(`World Architecture resourceがありません: ${root.architecture}`);
    const biomeArchitecture = this.materializeBiomeArchitecture(root.biomeArchitecture);
    const rawNetworkDefinitions = (root.networks || [])
      .map(networkId => this.materializeWorldgen45Resource("macroFeatureNetwork", networkId))
      .sort((left, right) => left.id.localeCompare(right.id));
    const ecotoneDefinitions = (root.ecotones || [])
      .map(profileId => this.materializeEcotoneProfile(profileId))
      .sort((left, right) => left.id.localeCompare(right.id));
    const pipelineIds = new Set();
    const collectPipeline = reference => {
      if (reference?.type === "algorithmPipeline") pipelineIds.add(reference.resource);
    };
    for (const archetype of biomeArchitecture.archetypes || []) collectPipeline(archetype.pipeline);
    for (const network of rawNetworkDefinitions) collectPipeline(network.algorithm);
    const pipelineDefinitions = [...pipelineIds]
      .sort()
      .map(pipelineId => this.materializeAlgorithmPipeline(pipelineId));
    const bounds = options.bounds ?? regionAssignment.bounds ?? landmass.bounds;
    const gateNSampler = gateN ? this.macroLandmassRegistry.create(landmass, { worldSeed }) : null;
    const settlementIntent = options.settlementIntent ?? (gateN
      ? gateNSettlementIntent(root, { bounds, sampler: gateNSampler, seed: worldSeed, includeClimateGrid: gateNExploration }) : undefined);
    const networkDefinitions = rawNetworkDefinitions.map(definition => {
      if (definition.stage !== "primary" || definition.params !== undefined || !allowGameplayK1WorkOverride) return definition;
      const params = deriveBoundedPrimaryExecutionParams(definition, bounds);
      return params ? Object.freeze({ ...definition, params }) : definition;
    });
    const prepared = {
      root,
      landmass,
      gateNSampler,
      gateNExploration,
      gateNCurrent,
      fieldDefinitions,
      architecture,
      biomeArchitecture,
      networkDefinitions,
      ecotoneDefinitions,
      pipelineDefinitions
    };
    return createFormalWorldGeographyPlan({
      definition: root,
      resources: {
        landmass,
        fields: fieldDefinitions,
        architecture,
        biomeArchitecture,
        networks: networkDefinitions,
        ecotones: ecotoneDefinitions,
        pipelines: pipelineDefinitions
      },
      regionAssignment,
      bounds,
      worldSeed,
      settlementIntent: settlementIntent ?? undefined,
      backendPolicy: options.backendPolicy,
      ...(options.generationIdentityVersion ? { generationIdentityVersion: options.generationIdentityVersion } : {}),
      ...(options.secondaryInputIdentityVersion !== undefined ? { secondaryInputIdentityVersion: options.secondaryInputIdentityVersion } : {}),
      stageMaterializer: ({ plan, options: materializationOptions }) => this._materializeWorldGeographyPlanStages(
        prepared,
        plan,
        {
          ...materializationOptions,
          [WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN]: allowGameplayK1WorkOverride,
          [WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN]: allowDegradedSecondary,
          [WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION]: generationTelemetry
        }
      )
    });
  }

  _materializeWorldGeographyPlanStages(prepared, plan, options = {}) {
    const bounds = plan.canonicalBounds;
    const worldSeed = options.worldSeed ?? plan.worldSeed;
    const allowGameplayK1WorkOverride = options[WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN] === true;
    const allowDegradedSecondary = options[WORLDGEN45_GAMEPLAY_K2_HOST_TOKEN] === true;
    const telemetry = options[WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION] || null;
    const measureStage = (stage, work) => telemetry ? telemetry.measureStage(stage, work) : work();
    const macroLandmass = measureStage("macro-landmass", () => prepared.gateNSampler?.worldSeed === worldSeed
      ? prepared.gateNSampler : prepared.gateNSampler
        ? this.macroLandmassRegistry.create(prepared.landmass, { worldSeed })
        : this.createMacroLandmass(prepared.landmass.id, { worldSeed }));
    const environmentalResult = measureStage("environmental-fields", () => {
      const environmentalFields = this.createEnvironmentalFieldSet({
        definitions: prepared.fieldDefinitions,
        bounds,
        worldSeed,
        macroLandmass,
        landmass: macroLandmass,
        landmassResolver: reference => {
          if (reference.resource !== prepared.landmass.id) {
            throw new Error(`Gate L environmental fieldがselected landmass外を参照しました: ${reference.resource}`);
          }
          return macroLandmass;
        }
      });
      const ids = prepared.fieldDefinitions.map(definition => definition.id).sort((left, right) => left.localeCompare(right));
      const fieldSnapshots = prepared.gateNExploration
        ? environmentalFields.graph.materializeShared(ids, bounds)
        : Object.fromEntries(ids.map(id => [id, environmentalFields.field(id).materialize(bounds)]));
      const fieldReaders = prepared.gateNExploration ? {
        field(id) {
          const field = environmentalFields.field(id);
          const raster = fieldSnapshots[field.id]?.value;
          if (!raster) return field;
          return { ...field, sample(x, y) {
            const ix = Math.floor(x) - raster.bounds.x;
            const iy = Math.floor(y) - raster.bounds.y;
            if (ix >= 0 && iy >= 0 && ix < raster.width && iy < raster.height) return raster.data[iy * raster.width + ix];
            return field.sample(x, y);
          } };
        }
      } : environmentalFields;
      return { environmentalFields: fieldReaders, fieldSnapshots };
    });
    const environmentalFields = environmentalResult.environmentalFields;
    const fieldSnapshots = environmentalResult.fieldSnapshots;

    const primarySnapshots = measureStage("k1", () => {
      const snapshots = {};
      for (const record of plan.primaryNetworks) {
        const definition = prepared.networkDefinitions.find(candidate => candidate.id === record.resourceId);
        if (!definition) throw new Error(`Gate L selected K1 definitionがありません: ${record.resourceId}`);
        const k1GameplayOptions = allowGameplayK1WorkOverride
          ? {
            workCeiling: WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT,
            [WORLDGEN45_GAMEPLAY_K1_HOST_TOKEN]: true
          }
          : {};
        const set = this.createPrimaryNaturalFeatureSet(definition.id, {
          bounds,
          worldSeed,
          macroLandmass,
          environmentalFields,
          regionIdentity: plan.regionIdentity,
          regionIdentityHash: plan.regionIdentityHash,
          ...k1GameplayOptions,
          ...(definition.params ? { params: definition.params } : {})
        });
        snapshots[record.resourceId] = set._generateEnvelope();
      }
      return snapshots;
    });

    const requiredK1 = BIOME_ARCHITECTURE_STRATEGY_REGISTRY.resolve(prepared.biomeArchitecture.strategy).requiredK1Fields;
    let biomeK1 = null;
    if (requiredK1.length) {
      const candidates = [];
      const expectedProducer = {
        watershedIds: "watershed",
        distanceToCoast: "coast",
        distanceToRiver: "river",
        distanceToRidge: "ridge",
        distanceToValley: "valley"
      };
      for (const fieldName of requiredK1) {
        const matches = plan.primaryNetworks.filter(record => {
          const payload = primarySnapshots[record.resourceId]?.value;
          return record.kind === expectedProducer[fieldName] && payload?.[fieldName] !== undefined;
        });
        if (matches.length !== 1) {
          throw new Error(`Gate L Biome ArchitectureのK1 dependency ${fieldName} はselected primary networkから一意に解決できません`);
        }
        candidates.push(matches[0].resourceId);
      }
      const uniqueCandidates = [...new Set(candidates)];
      if (uniqueCandidates.length === 1) {
        biomeK1 = primarySnapshots[uniqueCandidates[0]];
      } else {
        const base = primarySnapshots[uniqueCandidates[0]];
        const merged = { ...base.value };
        for (const resourceId of uniqueCandidates) {
          const payload = primarySnapshots[resourceId]?.value;
          for (const fieldName of requiredK1) if (payload?.[fieldName] !== undefined) merged[fieldName] = payload[fieldName];
        }
        biomeK1 = createTypedValue("scalar-field", merged, { path: "$worldGeographyPlan.k1" });
      }
    }

    const biomeAssignment = measureStage("biome-architecture", () => {
      const biomeSet = this.createBiomeArchitectureSet(prepared.biomeArchitecture.id, {
        bounds,
        worldSeed,
        macroLandmass,
        environmentalFields,
        ...(biomeK1 ? { k1: biomeK1 } : {}),
        ...(plan.settlementIntent ? { settlementIntent: plan.settlementIntent } : {}),
        regionIdentity: plan.regionIdentity,
        regionIdentityHash: plan.regionIdentityHash
      });
      return biomeSet._generate(bounds);
    });

    const ecotoneSnapshots = measureStage("ecotone", () => {
      const snapshots = {};
      for (const record of plan.ecotones) {
        const set = this.createEcotonePlanSet(record.resourceId, {
          canonicalBounds: bounds,
          bounds,
          worldSeed,
          regionIdentity: plan.regionIdentity,
          regionIdentityHash: plan.regionIdentityHash,
          biomeArchitecture: biomeAssignment
        });
        snapshots[record.resourceId] = set._generate(bounds);
      }
      return snapshots;
    });

    const landmassSnapshot = measureStage("macro-landmass", () => macroLandmass.materialize(bounds));
    const secondarySnapshots = measureStage("k2", () => {
      const snapshots = {};
      for (const record of plan.secondaryNetworks) {
        const definition = prepared.networkDefinitions.find(candidate => candidate.id === record.resourceId);
        if (!definition) throw new Error(`Gate L selected K2 definitionがありません: ${record.resourceId}`);
        const k1Source = record.sources.find(source => source.type === "macroFeatureNetwork");
        const ecotoneSource = record.sources.find(source => source.type === "ecotoneProfile");
        const stageOptions = {
          bounds,
          canonicalBounds: bounds,
          worldSeed,
          ...(plan.generationIdentityVersion ? { generationIdentityVersion: plan.generationIdentityVersion } : {}),
          ...(plan.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: plan.secondaryInputIdentityVersion } : {}),
          regionIdentity: plan.regionIdentity,
          regionIdentityHash: plan.regionIdentityHash,
          settlementIntent: plan.settlementIntent,
          biomeArchitecture: biomeAssignment,
          ...(k1Source ? { k1: primarySnapshots[k1Source.resource] } : {}),
          ...(ecotoneSource ? { ecotone: ecotoneSnapshots[ecotoneSource.resource] } : {})
        };
        try {
          const set = this.createSecondaryFeatureSet(definition.id, stageOptions);
          snapshots[record.resourceId] = set._generateEnvelope();
        } catch (error) {
          const message = String(error?.message || String(error));
          const connectorFailure = /\$secondary\.path|network edge|bounded land-only path|protected connector segment/i.test(message);
          if (connectorFailure && allowDegradedSecondary) {
            snapshots[record.resourceId] = createDegradedSecondaryEnvelope(record, bounds, message);
            continue;
          }
          const wrapped = new Error(`Gate L / K2 stage failed for ${record.resourceId}: ${error?.message || String(error)}`);
          if (connectorFailure) wrapped.code = "connector-failure";
          if (error?.code !== undefined) wrapped.code = error.code;
          if (error?.preflight !== undefined) wrapped.preflight = error.preflight;
          wrapped.stage = "k2-secondary-features";
          wrapped.cause = error;
          throw wrapped;
        }
      }
      return prepared.gateNExploration
        ? materializeGateNExplorationCrossings(prepared.root.id, bounds, landmassSnapshot, primarySnapshots, snapshots,
          plan.settlementIntent, { connectContinentalShores: prepared.gateNCurrent })
        : snapshots;
    });

    return {
      landmass: landmassSnapshot,
      fields: fieldSnapshots,
      primaryNaturalFeatures: primarySnapshots,
      settlementIntent: plan.settlementIntent,
      biomeAssignment,
      ecotones: ecotoneSnapshots,
      secondaryFeatures: secondarySnapshots,
      connectorPlan: {
        stage: "connector-plan",
        status: "metadata-only",
        enforcement: "deferred",
        protectedK1: plan.connectors.protectedK1,
        protectedK2: plan.connectors.protectedK2,
        evidence: Object.freeze(Object.fromEntries(Object.entries(secondarySnapshots).map(([id, snapshot]) => [
          id,
          Object.freeze({
            repair: snapshot?.value?.repair || snapshot?.repair || null,
            protectedConnectors: snapshot?.value?.protectedConnectors || snapshot?.protectedConnectors || null
          })
        ])))
      },
      repairMetadata: Object.fromEntries(Object.entries(secondarySnapshots).map(([id, snapshot]) => [
        id,
        snapshot?.value?.repair || snapshot?.repair || { repairCount: 0, repairAttemptCount: 0, repairs: [] }
      ]))
    };
  }

  materializeWorldGeographyPlan(idOrPlan, options = {}) {
    const plan = idOrPlan && idOrPlan.type === "world-geography-plan"
      ? idOrPlan
      : this.createWorldGeographyPlan(idOrPlan, options);
    return materializeFormalWorldGeographyPlan(plan, options);
  }

  _worldGeographyBackendPlan(idOrPlan, options = {}) {
    if (options.backendPolicy !== undefined) {
      throw new Error("WorldGeography backend policyはMOD宣言をcaller optionで上書きできません");
    }
    return idOrPlan && idOrPlan.type === "world-geography-plan"
      ? idOrPlan
      : this.createWorldGeographyPlan(idOrPlan, options);
  }

  createFixedWorldGeographyMap(idOrPlan, options = {}) {
    const plan = this._worldGeographyBackendPlan(idOrPlan, options);
    return createFormalFixedWorldGeographyMap(plan, options);
  }

  createChunkedWorldGeographyMap(idOrPlan, options = {}) {
    const plan = this._worldGeographyBackendPlan(idOrPlan, options);
    return createFormalChunkedWorldGeographyMap(plan, options);
  }

  createWorldGeographyMap(idOrPlan, options = {}) {
    const plan = this._worldGeographyBackendPlan(idOrPlan, options);
    return createFormalWorldGeographyMap(plan, options);
  }

  createWorldGeographyContinuationDescriptor(idOrPlan, options = {}) {
    const activePackKeys = this.assertActivePackIdentitySupported();
    const planOptions = { ...options };
    delete planOptions.contentIdentityVersion;
    const plan = this._worldGeographyBackendPlan(idOrPlan, planOptions);
    const descriptorOptions = { ...options };
    if (descriptorOptions.mod3PackKeys === undefined && this.resolved) {
      descriptorOptions.mod3PackKeys = activePackKeys;
    }
    if (descriptorOptions.modSetHash === undefined && this.resolved) {
      descriptorOptions.modSetHash = this.modSetHashForSeed(
        descriptorOptions.worldSeed ?? descriptorOptions.map?.worldSeed ?? plan.worldSeed
      );
    }
    return createFormalWorldGeographyContinuationDescriptor(plan, descriptorOptions);
  }

  restoreWorldGeographyMap(planOrDescriptor, descriptorOrOptions = {}, maybeOptions = {}) {
    const activePackKeys = this.assertActivePackIdentitySupported();
    let descriptor;
    let options;
    let plan;
    if (planOrDescriptor?.type === "world-geography-continuation") {
      descriptor = planOrDescriptor;
      options = descriptorOrOptions || {};
      const normalized = normalizeFormalWorldGeographyContinuationDescriptor(descriptor);
      if (!normalized) return null;
      if (options.generationIdentityVersion !== undefined
        && options.generationIdentityVersion !== (normalized.generationIdentityVersion || GENERATION_VERSION)) return null;
      if (options.secondaryInputIdentityVersion !== undefined && options.secondaryInputIdentityVersion !== normalized.secondaryInputIdentityVersion) return null;
      const storedRegionAssignment = normalized.regionAssignment?.assignment || normalized.regionAssignment;
      const regionAssignment = options.regionAssignment || storedRegionAssignment || {
        identity: normalized.region.identity,
        bounds: normalized.canonicalBounds,
        architectureId: normalized.region.architectureId,
        architectureDefinitionHash: normalized.region.architectureDefinitionHash
      };
      const planOptions = { ...options };
      delete planOptions.backendPolicy;
      const gameplayRestore = planOptions.gameplay === true;
      delete planOptions.gameplay;
      delete planOptions.contentIdentityVersion;
      delete planOptions.currentPlayableAdmission;
      delete planOptions.continuationProfile;
      delete planOptions.continuationLoadedIdentity;
      const createPlan = gameplayRestore ? this.createGameplayWorldGeographyPlan : this.createWorldGeographyPlan;
      plan = createPlan.call(this, normalized.resourceId, {
        ...planOptions,
        ...(normalized.generationIdentityVersion ? { generationIdentityVersion: normalized.generationIdentityVersion } : {}),
        ...(normalized.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: normalized.secondaryInputIdentityVersion } : {}),
        bounds: options.bounds || normalized.canonicalBounds,
        worldSeed: normalized.worldSeed,
        regionAssignment,
        ...(normalized.settlementIntent ? { settlementIntent: options.settlementIntent || normalized.settlementIntent } : {})
      });
    } else {
      const planOptions = { ...maybeOptions };
      delete planOptions.contentIdentityVersion;
      delete planOptions.currentPlayableAdmission;
      delete planOptions.continuationProfile;
      delete planOptions.continuationLoadedIdentity;
      plan = this._worldGeographyBackendPlan(planOrDescriptor, planOptions);
      descriptor = descriptorOrOptions;
      options = maybeOptions || {};
    }
    if (!descriptor) return null;
    const currentScope = options.currentPlayableAdmission;
    if (currentScope !== undefined) {
      const artifact = options.continuationProfile?.artifact;
      currentPlayableArtifactAdmission(this, artifact, currentScope);
    }
    const verificationOptions = { ...options };
    delete verificationOptions.gameplay;
    delete verificationOptions.currentPlayableAdmission;
    if (verificationOptions.worldSeed === undefined) {
      verificationOptions.worldSeed = this.resolved?.worldSeed === undefined
        ? descriptor.worldSeed
        : this.resolved.worldSeed;
    }
    if (verificationOptions.mod3PackKeys === undefined && this.resolved) {
      verificationOptions.mod3PackKeys = activePackKeys;
    }
    if (verificationOptions.modSetHash === undefined && this.resolved) {
      verificationOptions.modSetHash = this.modSetHashForSeed(verificationOptions.worldSeed);
    }
    if (options.contentIdentityVersion === 'world-geography-semantic-v1'
      || [WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION, WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION].includes(descriptor.version)) {
      const actual = { mod3PackKeys: activePackKeys, modSetHash: this.modSetHashForSeed(descriptor.worldSeed) };
      const equalKeys = (left, right) => stableStringify([...(left || [])].sort()) === stableStringify([...(right || [])].sort());
      if (verificationOptions.modSetHash !== actual.modSetHash || !equalKeys(verificationOptions.mod3PackKeys, actual.mod3PackKeys)) {
        if (currentScope !== undefined) return null;
        let certified;
        try {
          if (!options.continuationProfile?.artifact) throw new TypeError('Missing authenticated continuation profile');
          certified = dependencyGeographyClosureCompatibility(this, options.continuationProfile, descriptor, actual, options.continuationLoadedIdentity)
            || coreAdditionGeographyClosureCompatibility(this, options.continuationProfile, descriptor, actual)
            || categoryAdditionGeographyClosureCompatibility(this, options.continuationProfile, descriptor, actual);
        } catch (cause) {
          throw new TypeError('Semantic Geography continuation requires authenticated dependency closure; supplied hash/pack keys are not proof', { cause });
        }
        if (!certified || certified.virtualBase !== verificationOptions.modSetHash
          || !equalKeys(certified.recordedPackKeys, verificationOptions.mod3PackKeys)) {
          throw new TypeError('Semantic Geography continuation requires authenticated dependency closure; supplied hash/pack keys are not proof');
        }
      }
    }
    delete verificationOptions.continuationProfile;
    delete verificationOptions.continuationLoadedIdentity;
    const map = restoreFormalWorldGeographyMap(plan, descriptor, verificationOptions);
    const proof = verifiedWorldGeographyContinuationTransition(map);
    if (proof) {
      let credential = geographyContinuationCredentials.get(this);
      if (!credential || credential.loadGeneration !== this.loadGeneration || credential.resolved !== this.resolved) {
        credential = { loadGeneration: this.loadGeneration, resolved: this.resolved, records: new Map() };
        geographyContinuationCredentials.set(this, credential);
      }
      const key = continuationCredentialKey(proof.recorded);
      credential.records.delete(key);
      credential.records.set(key, Object.freeze({ semanticContentHash: proof.semanticContentHash,
        materializedHash: proof.materializedHash, legacyWitnessSha256: proof.legacyWitnessSha256 }));
      while (credential.records.size > GEOGRAPHY_CONTINUATION_CREDENTIAL_LIMIT) credential.records.delete(credential.records.keys().next().value);
    }
    return map;
  }

  worldGeographyContinuationCompatible(recorded, current, certifiedClosure = null) {
    try {
      const old = normalizeFormalWorldGeographyContinuationDescriptor(recorded);
      const next = normalizeFormalWorldGeographyContinuationDescriptor(current);
      if (!old || !next) return false;
      let certified = { ...next };
      if (certifiedClosure !== null) {
        if (!certifiedClosure || typeof certifiedClosure !== 'object'
          || Object.keys(certifiedClosure).some(key => !['mod3PackKeys', 'modSetHash'].includes(key))) return false;
        certified = { ...certified, ...certifiedClosure };
        certified = normalizeFormalWorldGeographyContinuationDescriptor(certified);
      }
      if (old.version === next.version) return stableStringify(certified) === stableStringify(old);
      if (old.version === WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION
        || next.version !== WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION) return false;
      const credential = geographyContinuationCredentials.get(this);
      if (!credential || credential.loadGeneration !== this.loadGeneration || credential.resolved !== this.resolved) return false;
      const proof = credential.records.get(continuationCredentialKey(old));
      if (!proof || next.canonicalContentHash !== proof.semanticContentHash || next.materializedHash !== proof.materializedHash) return false;
      // These fields are converted only AFTER a real verified old restore and
      // equality with the current actual semantic/physical identity. All other
      // fields (and the separately certified closure) still compare exactly.
      certified = { ...certified, version: old.version, canonicalContentHash: old.canonicalContentHash };
      delete certified.contentIdentityVersion;
      return stableStringify(certified) === stableStringify(old);
    } catch {
      return false;
    }
  }

  registerAlgorithmKernel(definition, implementation) {
    this.algorithmKernelRegistry.register(definition, implementation);
    return this;
  }

  executeWorldgen45Pipeline(id, options = {}) {
    const pipeline = this.materializeAlgorithmPipeline(id);
    const generationVersion = resolveExecutionGenerationIdentityVersion(options);
    if (generationVersion && ![GENERATION_VERSION, GENERATION_VERSION_V2].includes(generationVersion)) throw new TypeError('Unknown Pipeline generation identity version');
    const semanticIdentity = generationVersion ? pipelineGenerationIdentity(this, pipeline, options.executionPlan, generationVersion) : null;
    const executionIdentity = !semanticIdentity && !options.definitionHash && !options.context?.mode && (dependencyPipelineExecutionIdentity(this, pipeline) ?? categoryAdditionPipelineExecutionIdentity(this, pipeline));
    const result = executeAlgorithmPipeline(pipeline, {
      ...options,
      registry: this.algorithmKernelRegistry,
      adapterRegistry: this.algorithmAdapterRegistry,
      definitionHash: options.definitionHash || semanticIdentity || executionIdentity?.definitionHash || pipeline.canonicalDefinition,
      ...(semanticIdentity ? { nodeDefinitionHash: (node, context) => digest({ schemaVersion: generationVersion,
        pipelineIdentity: context.definitionHash, nodeId: node.id,
        definition: generationResourceSnapshot(node.definition, node.kind === 'kernel' ? 'algorithmKernel' : 'algorithmAdapter', null, generationVersion) }) } : {}),
      resolveKernel: reference => this.materializeAlgorithmKernel(reference)
    });
    return executionIdentity ? Object.freeze({ ...result, mmeCategoryExecutionIdentity: executionIdentity.receipt }) : result;
  }

  executeAlgorithmPipeline(id, options = {}) {
    return this.executeWorldgen45Pipeline(id, options);
  }

  materializeCatalogRecipe(id) {
    const recipe = this.resource("catalogRecipe", String(id));
    if (!recipe) throw new Error(`Catalog Recipeがありません: ${id}`);
    return materializeRecipeDefinition(this, recipe);
  }

  materializeWorldComposition(id) {
    const composition = this.resource("worldComposition", String(id));
    if (!composition) throw new Error(`World Compositionがありません: ${id}`);
    const architectureId = localReference(composition.architecture, composition.packId);
    const architecture = this.resource("worldArchitecture", architectureId);
    if (!architecture) throw new Error(`World CompositionのArchitectureがありません: ${composition.id} -> ${architectureId}`);
    if (composition.regions.length < architecture.minimumArchetypes || composition.regions.length > architecture.maximumArchetypes) {
      throw new Error(`World CompositionのRegion Archetype数がArchitecture範囲外です: ${composition.id} (${architecture.minimumArchetypes}..${architecture.maximumArchetypes})`);
    }
    const regions = composition.regions.map(region => {
      const biomes = region.biomes.map((biome, biomeIndex) => {
        let raw;
        let biomeOptIn = biome.allowDuplicateModifiers === true;
        if (biome.recipe) {
          const base = this.materializeCatalogRecipe(localReference(biome.recipe, composition.packId));
          const baseDefinition = this.resource("catalogRecipe", localReference(biome.recipe, composition.packId));
          biomeOptIn = baseDefinition?.allowDuplicateModifiers === true;
          raw = {
            generator: base.generator,
            template: base.template,
            params: base.params,
            modifiers: base.modifiers,
            palette: base.palette,
            secondaryPalette: base.secondaryPalette,
            secondarySlots: base.secondarySlots,
            slotBindings: base.slotBindings
          };
        } else {
          raw = biome;
        }
        const merged = mergeWorldRegionRecipe(region, raw, {
          packId: composition.packId,
          biomeOptIn,
          regionOptIn: region.allowDuplicateModifiers === true
        });
        if ((merged.modifiers || []).length > 2) throw new Error(`Region RecipeのModifierは最大2件です: ${composition.id} -> ${region.id} -> ${biomeIndex}`);
        const recipe = materializeRecipeDefinition(this, merged, {
          id: `${composition.id}#${region.id}/${biomeIndex}`,
          packId: composition.packId,
          tier: "world-region"
        });
        const generator = this.resource("generator", recipe.generator);
        if (generator?.profile?.regionSafe !== true) throw new Error(`World CompositionにはregionSafe Generatorが必要です: ${recipe.id} -> ${recipe.generator}`);
        // Gate H (FH-WEIGHT-01): Fantasy/worldComposition weights reuse the
        // frozen Gate F contract. normalizeWeight keeps an explicit 0 as 0
        // (disabled), defaults only missing/undefined/NaN to 1, and fails fast
        // on negative, infinite, and non-numeric weights. No second helper.
        const biomeWeight = normalizeWeight(biome.weight, `${composition.id} biome weight${region.id ? `@${region.id}` : ""}[${biomeIndex}].weight`);
        return Object.freeze({ id: `${region.id}-biome-${biomeIndex + 1}`, weight: biomeWeight, recipe });
      });
      const regionWeight = normalizeWeight(region.weight, `${composition.id} region weight@${region.id}.weight`);
      if (biomes.length > 0 && biomes.every(entry => entry.weight === 0)) {
        throw new Error(`World CompositionのRegionには有効なBiomeが1件以上必要です (全Biome weight 0): ${composition.id} -> ${region.id}`);
      }
      return Object.freeze({ id: region.id, name: region.name || region.id, weight: regionWeight, biomes: Object.freeze(biomes) });
    });
    if (regions.length > 0 && regions.every(entry => entry.weight === 0)) {
      throw new Error(`World Compositionには有効なRegion Archetypeが1件以上必要です (全Region weight 0): ${composition.id}`);
    }
    return Object.freeze({
      id: composition.id,
      architectureId,
      architecture,
      regions: Object.freeze(regions),
      macroScale: composition.macroScale || 128,
      biomeScale: composition.biomeScale || 32
    });
  }

  worldCompositionCatalog() {
    return Object.freeze([...this.resources.get("worldComposition").values()].map(composition => Object.freeze({
      id: composition.id,
      name: composition.name || composition.id,
      description: composition.description || "",
      architecture: localReference(composition.architecture, composition.packId),
      regionArchetypes: composition.regions.length
    })).sort((left, right) => left.id.localeCompare(right.id)));
  }

  createMacroWorldPlan(id, { seed = 1 } = {}) {
    const composition = typeof id === "string" ? this.materializeWorldComposition(id) : id;
    if (!composition?.architecture || !composition?.regions) throw new Error("materialized World Compositionが必要です");
    const sampler = createArchitectureSampler(composition.architecture, { seed, regions: composition.regions });
    return buildMacroWorldPlan({
      id: composition.id,
      seed,
      architecture: composition.architecture,
      regions: composition.regions,
      sampler,
      macroScale: composition.macroScale,
      biomeScale: composition.biomeScale
    });
  }

  createWorldComposition(id, options = {}) {
    const {
      seed = 1,
      mode = "chunked",
      chunkSize = 32,
      cacheLimit = 96,
      objectiveSize = 31,
      connectorWidth = 1,
      validate = true,
      maxRepairAttempts = 2,
      floor = 1,
      maxFloor = 10,
      terrainPolicy = null
    } = options;
    if (mode !== "chunked") throw new Error("World Composition execution backendはChunked Macroだけです");
    const composition = this.materializeWorldComposition(id);
    const plan = this.createMacroWorldPlan(composition, { seed });
    const budget = validate ? Math.max(0, Math.min(2, Math.floor(Number(maxRepairAttempts) || 0))) : 0;
    const buildWorld = overlay => createMacroComposedWorldMap({
      plan,
      worldSeed: seed,
      chunkSize,
      cacheLimit,
      objectiveSize,
      connectorWidth,
      repairOverlay: overlay,
      generateBiomeFragment: (recipe, context) => this.generateMaterializedCatalogRecipe(recipe, { ...context, floor, maxFloor, terrainPolicy })
    });
    // WG4-SCALE-01 alignment is enforced by createMacroComposedWorldMap
    // before any chunk exists, even when playability validation is skipped.
    if (!validate) {
      const world = buildWorld(null);
      return {
        world, plan, composition,
        repair: describeCompositionRepairRecord(false, "validation-skipped", budget, []),
        accessibleCells: [], objectives: null,
        resolvedModSetHash: this.visualModSetHashForDefinition(composition, seed)
      };
    }
    let overlay = null;
    const applications = [];
    for (let attempt = 0; ; attempt++) {
      const world = buildWorld(overlay);
      try {
        const objectives = selectWorldObjectives(world, world.objectiveBounds);
        if (objectives.distance < 1) throw new Error("World Compositionのspawn/exit距離が不足しています: " + composition.id);
        return {
          world,
          plan,
          composition,
          repair: describeCompositionRepairRecord(applications.length > 0, applications.length > 0 ? "deficiency-repaired" : "healthy", budget, applications),
          objectives,
          spawn: objectives.spawn,
          exit: objectives.exit,
          accessibleCells: objectives.accessibleCells,
          acceptance: worldAcceptanceDeclarations(world, objectives.accessibleCells),
          resolvedModSetHash: this.visualModSetHashForDefinition(composition, seed)
        };
      } catch (error) {
        const message = String((error && error.message) || error);
        // Gate C section 11: a truncated search is a work bound, not a
        // playability failure — preserve the cause instead of mislabelling
        // it as not playable.
        // Match real truncation only: too-small diagnostics carry a
        // "truncated=false" detail field that a bare TRUNCATED pattern
        // would misroute here instead of into local repair.
        if (/SEARCH TRUNCATED|discovery limit/i.test(message)) {
          throw new Error("World Compositionの探索が打ち切られました (SEARCH TRUNCATED): " + composition.id + ": " + message);
        }
        if (attempt >= budget) {
          throw new Error(`World Compositionを局所repair後も攻略可能にできません: ${composition.id}: ${message} (attempts=${attempt + 1} repairs=${applications.length})`);
        }
        const kind = /spawn\/exit距離/.test(message) ? "objective-distance" : "objective-unusable";
        overlay = describeCompositionRepair(world, world.objectiveBounds, { kind, cause: message }, attempt);
        applications.push(Object.freeze({
          attempt,
          reason: overlay.reason,
          cause: message,
          cells: repairOverlayFootprint(overlay),
          domain: overlay.domain,
          anchor: overlay.anchor
        }));
      }
    }
  }

  generateMaterializedCatalogRecipe(materialized, context) {
    if (!materialized?.id || !materialized.generator) throw new Error("materialized Catalog Recipeが必要です");
    const definition = this.resource("generator", materialized.generator);
    if (!definition) throw new Error(`Catalog RecipeのGeneratorがありません: ${materialized.id} -> ${materialized.generator}`);
    const modifiers = materialized.modifiers.map(modifierId => this.resource("modifier", modifierId));
    if (modifiers.some(modifier => !modifier)) throw new Error(`Catalog RecipeのModifierがありません: ${materialized.id}`);
    const realm = palette => /^fantasy-([a-z]+):palette$/.exec(palette || "")?.[1] ?? null;
    const exploration = context.terrainPolicy === FLOOR_GENERATION_VERSION
      && /^fantasy-realms-(golden-recipes|worldgen-compositions):/.test(materialized.id)
      ? recipeExplorationParams(materialized.kernel, realm(materialized.palette), realm(materialized.secondaryPalette)) : {};
    let params = { ...(definition.params || {}), ...exploration, ...(materialized.params || {}) };
    const structural = modifiers.filter(structuralModifier);
    for (const modifier of structural) params = applyTopologyModifierParams(modifier, params);
    if (structural.length && !isFamilyKind(definition.kind)) throw new Error(`Structural ModifierにはFamily Generatorが必要です: ${materialized.id}`);
    let fragment = isFamilyKind(definition.kind)
      ? generateFamily(definition.kind, {
        ...context, generatorId: definition.id, recipeId: materialized.id, semanticFeatures: definition.semanticFeatures
      }, params)
      : this.generateFragment(definition.id, context);
    fragment = applyCuratedRecipeTerrain(fragment, materialized, context, params);
    for (const modifier of modifiers) if (modifierPhase(modifier) === "fragment") fragment = applyTerrainModifier(modifier, fragment, context);
    applyRecipePalette(this, fragment, materialized);
    applyCuratedRecipeRoutes(fragment, materialized, context, params);
    applyCuratedRecipeWater(fragment, materialized, context, params);
    return applyCuratedSacredRecipe(fragment, materialized, context, params);
  }

  generateCatalogRecipe(id, context) {
    return this.generateMaterializedCatalogRecipe(this.materializeCatalogRecipe(id), context);
  }
}
