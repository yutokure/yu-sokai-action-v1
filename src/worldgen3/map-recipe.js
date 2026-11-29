import { FRAGMENT_OPERATIONS, MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed, createDeterministicRng } from "../mods3/hash.js";
import {
  createBiomeAssignment,
  isClipSafeGenerator,
  maskFragmentToOwner,
  mergeBiomeMetadata,
  metadataForDefinition,
  ownershipPartitions,
  recordBiomeGenerationWork,
  recordBiomeMetadataAcquisition,
  recordBiomePartitionCount,
  writeAssignmentBiomeMap
} from "./biome-mixer.js";
import { applyMapFragment, createMapFragment, fragmentCollision, setFragmentCollision } from "./map-fragment.js";

function weightedChoice(entries, rng) {
  const valid = entries.filter(entry => Number(entry.weight ?? 1) > 0);
  if (!valid.length) throw new Error("重みが正の候補がありません");
  const total = valid.reduce((sum, entry) => sum + Number(entry.weight ?? 1), 0);
  let roll = rng() * total;
  for (const entry of valid) {
    roll -= Number(entry.weight ?? 1);
    if (roll <= 0) return entry;
  }
  return valid.at(-1);
}

function generateReference(reference, context, registry, stack) {
  const id = String(reference || "");
  if (stack.includes(id)) throw new Error(`generator参照が循環しています: ${[...stack, id].join(" -> ")}`);
  if (stack.length >= MOD3_LIMITS.pipelinePasses) throw new Error("generator参照が深すぎます");
  const definition = registry.generator(id);
  if (!definition) throw new Error(`generatorがありません: ${id}`);
  if (definition.composition) return generateMapRecipe(definition, { ...context, registry, stack: [...stack, id] });
  return registry.generate(id, context);
}

export function generateMapRecipe(recipe, {
  bounds,
  seed = 1,
  worldSeed = seed,
  generatorId = recipe?.id,
  generationPass = 0,
  registry,
  stack = [],
  generationMetrics = null
} = {}) {
  if (!registry) throw new Error("Worldgen3Registryが必要です");
  const composition = recipe?.composition || { mode: "single", generator: recipe?.id };
  const mode = composition.mode;
  const globalFieldSeeding = (recipe?.packFeatures || []).includes("global-field-seeding-v1");
  const recipeSeed = globalFieldSeeding
    ? combineSeed(Number(worldSeed) >>> 0, String(generatorId || recipe?.id || "recipe"), Number(generationPass) || 0)
    : Number(seed) >>> 0;
  const context = {
    bounds,
    seed: Number(seed) >>> 0,
    worldSeed: Number(worldSeed) >>> 0,
    generatorId: String(generatorId || recipe?.id || "recipe"),
    generationPass: Number(generationPass) || 0,
    generationMetrics
  };
  if (mode === "single") return generateReference(composition.generator, context, registry, stack);
  if (mode === "selection") {
    const rng = createDeterministicRng(combineSeed(recipeSeed, recipe.id || "recipe", "selection"));
    const selected = weightedChoice(composition.entries || [], rng);
    return generateReference(selected.generator, context, registry, stack);
  }
  if (mode === "pipeline") {
    if (!Array.isArray(composition.passes) || composition.passes.length > MOD3_LIMITS.pipelinePasses) throw new Error(`pipelineは${MOD3_LIMITS.pipelinePasses}パス以下です`);
    let result = createMapFragment(bounds);
    let baseDefinition = null;
    for (const [index, pass] of composition.passes.entries()) {
      if (!FRAGMENT_OPERATIONS.includes(pass.operation)) throw new Error(`未対応の合成操作です: ${pass.operation}`);
      if (pass.operation === "modify") {
        result = registry.applyModifier(pass.modifier, result, { ...context, generatorDefinition: baseDefinition });
        continue;
      }
      const fragment = generateReference(pass.generator, { ...context, seed: combineSeed(recipeSeed, index, pass.generator) }, registry, stack);
      applyMapFragment(result, fragment, pass.operation);
      if (!baseDefinition && ["base", "replace"].includes(pass.operation)) baseDefinition = registry.generator(pass.generator);
    }
    return result;
  }
  if (mode === "biome-mix") {
    const entries = composition.biomes || [];
    const assignment = createBiomeAssignment(bounds, entries, { seed: combineSeed(recipeSeed, recipe.id || "recipe", "biomes"), regionSize: composition.regionSize || 32 });
    // Gate L: run clip-safe biome generators over compact owner partitions,
    // not one min/max box per owner.  Bounds-relative generators retain one
    // full-bounds pass as their compatibility fallback.  Empty owners use the
    // declarative metadata path and never materialize terrain solely to merge
    // background/visual metadata.
    const partitions = ownershipPartitions(assignment, bounds, entries.length, {
      maxPartitionsPerOwner: composition.partitionCap ?? composition.maxPartitionsPerOwner ?? 128,
      partitionSize: composition.partitionSize
    });
    const result = createMapFragment(bounds);
    for (const [index, entry] of entries.entries()) {
      const biome = registry.biome(entry.id);
      if (!biome) throw new Error(`biomeがありません: ${entry.id}`);
      const metadata = mergeBiomeMetadata(
        metadataForDefinition(biome, context),
        registry.generatorMetadata?.(biome.generator, context)
      );
      mergeBiomeMetadata(result, metadata);
      const ownerPartitions = partitions[index] || [];
      const clipSafe = isClipSafeGenerator(registry, biome.generator);
      if (!ownerPartitions.length) {
        recordBiomeMetadataAcquisition(generationMetrics);
        continue;
      }
      if (!clipSafe) {
        recordBiomeGenerationWork(bounds, bounds, { fullBoundFallback: true, metrics: generationMetrics });
        const generated = generateReference(
          biome.generator,
          { ...context, bounds, seed: combineSeed(recipeSeed, entry.id, index), fullBoundFallback: true },
          registry,
          stack
        );
        applyMapFragment(result, maskFragmentToOwner(generated, assignment, index, bounds), index === 0 ? "base" : "overlay");
        continue;
      }
      recordBiomePartitionCount(ownerPartitions.length, generationMetrics);
      for (const [partitionIndex, partition] of ownerPartitions.entries()) {
        recordBiomeGenerationWork(partition, bounds, { metrics: generationMetrics });
        const generated = generateReference(
          biome.generator,
          {
            ...context,
            bounds: partition,
            seed: combineSeed(recipeSeed, entry.id, index),
            ownershipOwner: index,
            ownershipPartitionIndex: partitionIndex,
            ownershipPartitionCount: ownerPartitions.length,
            fullBoundFallback: false
          },
          registry,
          stack
        );
        const operation = index === 0 && partitionIndex === 0 ? "base" : "overlay";
        applyMapFragment(result, maskFragmentToOwner(generated, assignment, index, bounds), operation);
      }
    }
    writeAssignmentBiomeMap(result, assignment);
    return result;
  }
  throw new Error(`未対応のcomposition.modeです: ${mode}`);
}

export function largestClaimedFloor(fragment) {
  let count = 0;
  for (let index = 0; index < fragment.floorMask.length; index++) if (fragment.floorMask[index]) count += 1;
  return count;
}

export function normalizeRecipeCollision(fragment) {
  for (let y = fragment.bounds.y; y < fragment.bounds.y + fragment.bounds.height; y++) {
    for (let x = fragment.bounds.x; x < fragment.bounds.x + fragment.bounds.width; x++) {
      if (fragmentCollision(fragment, x, y) === null) setFragmentCollision(fragment, x, y, 1);
    }
  }
  return fragment;
}
