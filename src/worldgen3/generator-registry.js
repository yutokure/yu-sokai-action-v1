import { executeGenerationGraph, migrateLegacyGenerationGraph } from "./generation-graph.js";
import { createMapFragment, setFragmentCollision } from "./map-fragment.js";
import { TERRAIN_NODE_TYPES } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import { composeGeneratorRegions } from "./biome-composer.js";
import { generateFamily, isFamilyKind } from "./generator-families.js";
import { generateMapRecipe } from "./map-recipe.js";
import { applyTerrainModifier, applyTopologyModifierParams, modifierPhase } from "./terrain-modifiers.js";
import { mergeBiomeMetadata, metadataForDefinition } from "./biome-mixer.js";
import { isMMELogicalWorldEntry } from "../mme-catalog-marker.js";

const RANDOM_FAMILY_CLUSTERS = Object.freeze([
  Object.freeze(["openland", "forest", "wetland", "hydrology", "structure"]),
  Object.freeze(["cold", "highland", "hydrology"]),
  Object.freeze(["dryland", "highland", "volcanic", "structure"]),
  Object.freeze(["cave", "structure"]),
  Object.freeze(["special"])
]);

function randomFamilyCompatible(anchor, candidate) {
  if (!anchor || !candidate || anchor === candidate) return true;
  return RANDOM_FAMILY_CLUSTERS.some(cluster => cluster.includes(anchor) && cluster.includes(candidate));
}

export function legacyMetaCandidateDefinitions(definition, definitions) {
  const chaos = definition?.kind === "meta-chaos";
  const requested = new Set((definition?.params?.candidateIds || []).map(String));
  return [...(definitions || [])].filter(candidate => {
    if (isMMELogicalWorldEntry(candidate)) return false;
    if (candidate.id === definition?.id || candidate.kind === "fixed" || candidate.role === "meta" || candidate.profile?.regionSafe === false || candidate.profile?.metaEligible === false) return false;
    if (requested.size && !requested.has(candidate.id)) return false;
    if (chaos) return true;
    return (candidate.profile?.eligibleFor || []).includes("random-biome");
  }).sort((left, right) => left.id.localeCompare(right.id));
}

function fixedLayoutFragment(definition, bounds) {
  const layout = Array.isArray(definition.layout) ? definition.layout.map(String) : [];
  if (!layout.length) throw new Error(`fixed generatorにlayoutがありません: ${definition.id}`);
  const width = Math.max(...layout.map(row => row.length));
  const height = layout.length;
  const targetBounds = bounds || { x: 0, y: 0, width, height };
  const fragment = createMapFragment(targetBounds);
  for (let y = 0; y < targetBounds.height; y++) {
    for (let x = 0; x < targetBounds.width; x++) {
      const value = layout[y % height]?.[x % width] || "#";
      setFragmentCollision(fragment, targetBounds.x + x, targetBounds.y + y, value === "." || value === "0" || value === " " ? 0 : 1);
    }
  }
  return fragment;
}

export class Worldgen3Registry {
  constructor() {
    this.generators = new Map();
    this.modifiers = new Map();
    this.biomes = new Map();
  }

  registerGenerator(definition, handler = null) {
    const normalizedDefinition = definition?.graph
      ? { ...definition, graph: migrateLegacyGenerationGraph(definition.graph) }
      : definition;
    const id = String(normalizedDefinition?.id || "");
    if (!id) throw new Error("generator IDが必要です");
    if (this.generators.has(id)) throw new Error(`generator IDが重複しています: ${id}`);
    this.generators.set(id, Object.freeze({ ...normalizedDefinition, handler }));
    return id;
  }

  registerBiome(definition) {
    const id = String(definition?.id || "");
    if (!id) throw new Error("biome IDが必要です");
    if (this.biomes.has(id)) throw new Error(`biome IDが重複しています: ${id}`);
    this.biomes.set(id, Object.freeze({ ...definition }));
    return id;
  }

  registerModifier(definition) {
    const id = String(definition?.id || "");
    if (!id) throw new Error("modifier IDが必要です");
    if (this.modifiers.has(id)) throw new Error(`modifier IDが重複しています: ${id}`);
    // Keep direct registry users on the same phase contract as MOD3 resource
    // validation; malformed declarations must not wait until application.
    modifierPhase(definition);
    this.modifiers.set(id, Object.freeze({ ...definition }));
    return id;
  }

  generator(id) {
    return this.generators.get(String(id)) || null;
  }

  biome(id) {
    return this.biomes.get(String(id)) || null;
  }

  modifier(id) {
    return this.modifiers.get(String(id)) || null;
  }

  // Metadata acquisition is intentionally independent from terrain generation.
  // Empty biome owners can use this path without asking a handler or graph to
  // materialize a full map just to discover background/visual declarations.
  generatorMetadata(id, context = {}, stack = []) {
    const key = String(id || "");
    if (!key || stack.includes(key)) return { backgroundHints: [], visualTags: new Set() };
    const definition = this.generator(key);
    if (!definition) return { backgroundHints: [], visualTags: new Set() };
    const result = metadataForDefinition(definition, context);
    const nextStack = [...stack, key];
    const composition = definition.composition;
    if (!composition) return result;
    if (composition.mode === "single" && composition.generator) {
      mergeBiomeMetadata(result, this.generatorMetadata(composition.generator, context, nextStack));
    } else if (composition.mode === "selection") {
      for (const entry of composition.entries || []) {
        mergeBiomeMetadata(result, this.generatorMetadata(entry.generator, context, nextStack));
      }
    } else if (composition.mode === "pipeline") {
      for (const pass of composition.passes || []) {
        if (pass.generator) mergeBiomeMetadata(result, this.generatorMetadata(pass.generator, context, nextStack));
      }
    } else if (composition.mode === "biome-mix") {
      for (const entry of composition.biomes || []) mergeBiomeMetadata(result, this.biomeMetadata(entry.id, context, nextStack));
    }
    return result;
  }

  biomeMetadata(id, context = {}, stack = []) {
    const key = String(id || "");
    if (!key || stack.includes(`biome:${key}`)) return { backgroundHints: [], visualTags: new Set() };
    const definition = this.biome(key);
    if (!definition) return { backgroundHints: [], visualTags: new Set() };
    const result = metadataForDefinition(definition, context);
    mergeBiomeMetadata(result, this.generatorMetadata(definition.generator, context, [...stack, `biome:${key}`]));
    return result;
  }

  compatibleModifiers(definition, eligibility = null) {
    const family = String(definition?.family || "");
    return [...this.modifiers.values()].filter(modifier => {
      if (eligibility && !(modifier.eligibleFor || []).includes(eligibility)) return false;
      if ((modifier.excludesFamilies || []).includes(family)) return false;
      const allowed = modifier.appliesToFamilies || [];
      return !allowed.length || allowed.includes(family);
    }).sort((left, right) => left.id.localeCompare(right.id));
  }

  applyModifier(id, fragment, context = {}) {
    const definition = this.modifier(id);
    if (!definition) throw new Error(`modifierがありません: ${id}`);
    if (modifierPhase(definition) === "structural") {
      throw new Error(`Structural Modifierは生成前topology parameter経路が必要です: ${definition.id} (${definition.kind})`);
    }
    const generator = context.generatorDefinition || null;
    if (generator && !this.compatibleModifiers(generator).some(candidate => candidate.id === definition.id)) {
      throw new Error(`modifier ${definition.id}はfamily ${generator.family || "unknown"}へ適用できません`);
    }
    return applyTerrainModifier(definition, fragment, context);
  }

  generateMeta(definition, context) {
    const chaos = definition.kind === "meta-chaos";
    let candidates = legacyMetaCandidateDefinitions(definition, this.generators.values());
    if (!candidates.length) throw new Error(`${chaos ? "Chaos" : "Random"} Biomeの候補がありません`);
    const seed = combineSeed(Number(context.worldSeed ?? context.seed) >>> 0, definition.id, context.generationPass || 0);
    const desired = Math.max(1, Math.min(candidates.length, Number(definition.params?.regionCount) || (2 + seed % 3)));
    const selected = [];
    while (selected.length < desired && candidates.length) {
      const index = combineSeed(seed, selected.length, "candidate") % candidates.length;
      const picked = candidates[index];
      selected.push(picked);
      candidates = candidates.filter((_, candidateIndex) => candidateIndex !== index);
      if (!chaos && selected.length === 1) candidates = candidates.filter(candidate => randomFamilyCompatible(picked.family, candidate.family));
    }
    const eligibility = chaos ? "chaos-biome" : "random-biome";
    const uniqueModifiers = this.compatibleModifiers(selected[0], eligibility).filter(modifier => selected.every(candidate =>
      this.compatibleModifiers(candidate, eligibility).some(compatible => compatible.id === modifier.id)
    ));
    let selectedModifier = null;
    if (uniqueModifiers.length && (combineSeed(seed, "modifier-roll") % 100) < Number(definition.params?.modifierChance ?? 45)) {
      selectedModifier = uniqueModifiers[combineSeed(seed, "modifier") % uniqueModifiers.length];
    }

    const selectedPhase = selectedModifier ? modifierPhase(selectedModifier) : null;
    const effectiveDefinitions = selectedPhase === "structural"
      ? selected.map(candidate => {
        if (!isFamilyKind(candidate.kind)) {
          throw new Error(`Random/Chaos BiomeのStructural ModifierにはFamily Generatorが必要です: ${candidate.id} -> ${selectedModifier.id}`);
        }
        return {
          ...candidate,
          params: applyTopologyModifierParams(selectedModifier, candidate.params || {})
        };
      })
      : selected;
    const effectiveById = new Map(effectiveDefinitions.map(candidate => [candidate.id, candidate]));
    let fragment = composeGeneratorRegions({
      definitions: effectiveDefinitions,
      context: { ...context, generatorId: definition.id },
      regionSize: definition.params?.regionSize || 48,
      generate: (id, childContext) => {
        const override = effectiveById.get(String(id));
        return this.generate(id, override ? { ...childContext, definitionOverride: override } : childContext);
      }
    });
    if (selectedModifier && selectedPhase === "fragment") {
      fragment = this.applyModifier(selectedModifier.id, fragment, { ...context, generatorDefinition: selected[0] });
    }
    fragment.compatibility = { ...(fragment.compatibility || {}), composedGenerators: selected.map(candidate => candidate.id) };
    return fragment;
  }

  generate(id, context = {}) {
    const { definitionOverride = null, ...generationContext } = context || {};
    const definition = definitionOverride || this.generator(id);
    if (!definition) throw new Error(`generatorがありません: ${id}`);
    if (typeof definition.handler === "function") return definition.handler({ ...generationContext, definition });
    if (definition.composition) return generateMapRecipe(definition, { ...generationContext, registry: this });
    if (definition.kind === "meta-random" || definition.kind === "meta-chaos") return this.generateMeta(definition, generationContext);
    if (isFamilyKind(definition.kind)) return generateFamily(definition.kind, { ...generationContext, generatorId: definition.id, semanticFeatures: definition.semanticFeatures }, definition.params || {});
    if (definition.graph) return executeGenerationGraph(definition.graph, {
      ...generationContext,
      generatorId: definition.id,
      globalFieldSeeding: (definition.packFeatures || []).includes("global-field-seeding-v1")
    });
    if (definition.kind === "fixed") return fixedLayoutFragment(definition, generationContext.bounds);
    if (TERRAIN_NODE_TYPES.includes(definition.kind)) return executeGenerationGraph({
      nodes: [{ id: "terrain", type: definition.kind, params: definition.params || {} }],
      outputs: { floorMask: { node: "terrain", encoding: "normalized" } },
      collision: "host-derived"
    }, generationContext);
    throw new Error(`generatorを実行できません: ${id}`);
  }
}
