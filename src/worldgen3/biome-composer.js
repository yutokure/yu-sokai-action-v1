import { mergeBindingTable, normalizeBindingTable } from "../core-visuals/bindings.js";
import { combineSeed } from "../mods3/hash.js";
import {
  createBiomeAssignment,
  isClipSafeDefinition,
  maskFragmentToOwner,
  mergeBiomeMetadata,
  metadataForDefinition,
  ownershipPartitions,
  recordBiomeGenerationWork,
  recordBiomeMetadataAcquisition,
  recordBiomePartitionCount,
  writeAssignmentBiomeMap
} from "./biome-mixer.js";
import { applyMapFragment, createMapFragment, setFragmentCollision } from "./map-fragment.js";

export {
  biomeCompositionMetrics,
  recordBiomeGenerationWork,
  recordBiomeMetadataAcquisition,
  recordBiomePartitionCount,
  resetBiomeCompositionMetrics
} from "./biome-mixer.js";

function trailBinding(fragment) {
  const source = normalizeBindingTable("floor", { 1: { materialSet: "yu-standard-tiles:standard-materials", material: "surface-trail" } });
  return mergeBindingTable("floor", fragment.floorBindings, source).get(1);
}

function routeMod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

// Gate D Finding 30: this is an explicit global safety route, not a
// region/biome adjacency connector.  It never inspects biome boundaries; it
// guarantees a walkable protected lattice so composed regions stay reachable.
// Real biome adjacency stays the job of connectivity validation downstream.
// Findings 31/32/33: routeWidth means exact cells, the lattice phase is
// derived from (seed, generatorId) so every world stops showing the same
// coordinate skeleton, and cells that are already floor keep their own floor
// material instead of being homogenized to trail.
export function applyGlobalSafetyRoute(fragment, assignment, {
  routeSpacing = 64,
  routeWidth = 1,
  seed = 1,
  generatorId = "composer",
  routeOffsetX = null,
  routeOffsetY = null
} = {}) {
  const spacing = Math.max(24, Math.min(192, Math.floor(Number(routeSpacing) || 64)));
  const width = Math.max(1, Math.min(9, Math.floor(Number(routeWidth) || 1)));
  const offsetX = routeOffsetX === null || routeOffsetX === undefined
    ? combineSeed(Number(seed) >>> 0, String(generatorId), "safety-route-offset-x") % spacing
    : Math.floor(Number(routeOffsetX) || 0);
  const offsetY = routeOffsetY === null || routeOffsetY === undefined
    ? combineSeed(Number(seed) >>> 0, String(generatorId), "safety-route-offset-y") % spacing
    : Math.floor(Number(routeOffsetY) || 0);
  const { x: minX, y: minY, width: mapWidth, height } = fragment.bounds;
  let trail = 0;
  const trailMaterial = () => {
    if (!trail) trail = trailBinding(fragment);
    return trail;
  };
  for (let localY = 0; localY < height; localY++) for (let localX = 0; localX < mapWidth; localX++) {
    const x = minX + localX, y = minY + localY;
    // Exact-width centered lattice: a cell is on a vertical line when its
    // lattice distance satisfies distance * 2 < width; even widths take the
    // +side edge cell as well so API width always equals actual width.
    const modX = routeMod(x - offsetX, spacing);
    const modY = routeMod(y - offsetY, spacing);
    const dx = Math.min(modX, spacing - modX);
    const dy = Math.min(modY, spacing - modY);
    const onVertical = dx * 2 < width || (width % 2 === 0 && modX === width / 2);
    const onHorizontal = dy * 2 < width || (width % 2 === 0 && modY === width / 2);
    if (!onVertical && !onHorizontal) continue;
    const index = localY * mapWidth + localX;
    const wasFloor = fragment.floorMask[index] === 1;
    const previousFloorMaterial = fragment.floorMaterialMap[index];
    setFragmentCollision(fragment, x, y, 0);
    // Finding 33: keep each world's own terrain expression where the route
    // only protects existing floor; trail marks only carved cells.
    fragment.floorMaterialMap[index] = wasFloor
      && previousFloorMaterial !== undefined
      && previousFloorMaterial !== null
      ? previousFloorMaterial
      : trailMaterial();
    // A floor cell keeps no wall material (MapFragment floor coherence).
    fragment.wallMaterialMap[index] = 0;
    fragment.objectMap[index] = 0;
    fragment.objectCollisionMask[index] = 0;
    fragment.protectedRouteMask[index] = 1;
    fragment.biomeMap[index] = assignment[index] + 1;
  }
  fragment.visualTags.add("biome-composed");
  return fragment;
}

// Deprecated compatibility adapter for the pre-Gate-D name.  "Region
// connector" never described what this does (Finding 30); the adapter keeps
// legacy placement (zero offsets) while sharing the corrected exact-width
// semantics.  New code must call applyGlobalSafetyRoute.
export function connectRegions(fragment, assignment, options = {}) {
  return applyGlobalSafetyRoute(fragment, assignment, {
    ...options,
    routeOffsetX: options.routeOffsetX ?? 0,
    routeOffsetY: options.routeOffsetY ?? 0
  });
}

export function composeGeneratorRegions({ definitions, context, generate, regionSize = 48 }) {
  if (!Array.isArray(definitions) || definitions.length < 1) throw new Error("Biome ComposerにはGeneratorが必要です");
  if (typeof generate !== "function") throw new Error("Biome Composerのgenerate callbackが必要です");
  const entries = definitions.map(definition => ({ id: definition.id, weight: Number(definition.weight) > 0 ? Number(definition.weight) : 1 }));
  const routeSeed = Number(context.worldSeed ?? context.seed) >>> 0;
  const routeGeneratorId = context.generatorId || "composer";
  const assignment = createBiomeAssignment(context.bounds, entries, {
    seed: combineSeed(routeSeed, routeGeneratorId, "regions"),
    regionSize: Math.max(8, Math.min(128, Math.floor(Number(regionSize) || 48)))
  });
  // Gate L: partition ownership into compact local regions.  Composer
  // generators arrive as callbacks, so the caller can opt out per definition
  // with clipGenerators: false (or a per-id map) when its output is not a pure
  // function of world coordinates.  The default remains compatible with the
  // original callback contract: definitions are clip-safe unless explicitly
  // marked otherwise by the caller or definition.
  const partitions = ownershipPartitions(assignment, context.bounds, definitions.length, {
    maxPartitionsPerOwner: context.partitionCap ?? context.maxPartitionsPerOwner ?? 128,
    partitionSize: context.partitionSize
  });
  const clipOption = context.clipGenerators;
  const clipAllowed = index => {
    if (clipOption === false) return false;
    if (clipOption && typeof clipOption === "object" && clipOption[definitions[index].id] === false) return false;
    if (definitions[index].clipSafe === false) return false;
    if (definitions[index].clipSafe === true) return true;
    if (Object.prototype.hasOwnProperty.call(definitions[index], "kind")
      || definitions[index].composition
      || typeof definitions[index].handler === "function") {
      return isClipSafeDefinition(definitions[index]);
    }
    return true;
  };
  const result = createMapFragment(context.bounds);
  const generationMetrics = context.generationMetrics || null;
  definitions.forEach((definition, index) => {
    const ownerPartitions = partitions[index] || [];
    const metadata = metadataForDefinition(definition, context);
    const clipSafe = clipAllowed(index);
    if (!ownerPartitions.length) {
      mergeBiomeMetadata(result, metadata);
      recordBiomeMetadataAcquisition(generationMetrics);
      return;
    }
    if (!clipSafe) {
      const childBounds = context.bounds;
      recordBiomeGenerationWork(childBounds, context.bounds, { fullBoundFallback: true, metrics: generationMetrics });
      const fragment = generate(definition.id, {
        ...context,
        semanticFeatureScope: "component",
        bounds: childBounds,
        generatorId: definition.id,
        seed: combineSeed(routeSeed, definition.id, index),
        ownershipOwner: index,
        ownershipPartitionIndex: 0,
        ownershipPartitionCount: 1,
        fullBoundFallback: true
      });
      applyMapFragment(result, maskFragmentToOwner(fragment, assignment, index, context.bounds), "fill");
      return;
    }
    recordBiomePartitionCount(ownerPartitions.length, generationMetrics);
    for (const [partitionIndex, childBounds] of ownerPartitions.entries()) {
      recordBiomeGenerationWork(childBounds, context.bounds, { metrics: generationMetrics });
      const fragment = generate(definition.id, {
        ...context,
        semanticFeatureScope: "component",
        bounds: childBounds,
        generatorId: definition.id,
        seed: combineSeed(routeSeed, definition.id, index),
        ownershipOwner: index,
        ownershipPartitionIndex: partitionIndex,
        ownershipPartitionCount: ownerPartitions.length,
        fullBoundFallback: false
      });
      applyMapFragment(result, maskFragmentToOwner(fragment, assignment, index, context.bounds), "fill");
    }
  });
  writeAssignmentBiomeMap(result, assignment);
  return applyGlobalSafetyRoute(result, assignment, {
    routeSpacing: 64,
    routeWidth: 1,
    seed: routeSeed,
    generatorId: routeGeneratorId
  });
}
