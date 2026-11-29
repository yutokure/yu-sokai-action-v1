import { resolvedModSetIdentity } from "./resolved-set-identity.js";
import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import { RESOURCE_TYPES, WORLDGEN45_RESOURCE_TYPES } from "./constants.js";
import { sha256Hex, stableStringify } from "./hash.js";
import { satisfiesSemver } from "./validation.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { fixedTileMaterialReferences, resolveFixedTileMaterialReference } from "./fixed-tile-compiler.js";

export class Mod3DependencyError extends Error {
  constructor(message, packId = null) {
    super(message);
    this.name = "Mod3DependencyError";
    this.packId = packId;
  }
}

function parseAllowedReference(value) {
  const [type, id, ...extra] = String(value || "").split(":");
  if (extra.length || !RESOURCE_TYPES.includes(type) || !id) return null;
  return { type, id };
}

function activePackMap(packs) {
  const active = new Map();
  for (const pack of packs.filter(pack => pack && pack.enabled !== false)) {
    if (active.has(pack.id)) throw new Mod3DependencyError(t("mod-dependency.multiple-versions", { pack: pack.id }), pack.id);
    active.set(pack.id, pack);
  }
  return active;
}

function validateAllowedExports(owner, dependencyPack, dependency) {
  const exported = dependencyPack.manifest.exports || {};
  for (const raw of dependency.allow || []) {
    const parsed = parseAllowedReference(raw);
    if (!parsed) throw new Mod3DependencyError(t("mod-dependency.invalid-allow", { reference: raw }), owner.id);
    if (!(exported[parsed.type] || []).includes(parsed.id)) {
      throw new Mod3DependencyError(t("mod-dependency.not-exported", { pack: dependencyPack.id, reference: raw }), owner.id);
    }
  }
}

export function declaredReferences(pack) {
  if (!(pack.resources instanceof Map)) return [];
  const result = [];
  const add = (type, reference) => {
    if (typeof type === "string" && typeof reference === "string" && reference) result.push({ type, reference });
  };
  const addTyped = (fallbackType, value) => {
    if (typeof value === "string") return add(fallbackType, value);
    if (!value || typeof value !== "object") return;
    add(value.type || fallbackType, value.resource || value.reference);
  };
  const addTypedArray = (fallbackType, values) => {
    for (const value of values || []) addTyped(fallbackType, value);
  };
  for (const generator of pack.resources.get("generator")?.values() || []) {
    add("visualScene", generator.visualScene);
    add("audioScene", generator.audioScene);
    const composition = generator.composition;
    add("generator", composition?.generator);
    for (const entry of composition?.entries || []) add("generator", entry.generator);
    for (const pass of composition?.passes || []) add("generator", pass.generator);
    for (const pass of composition?.passes || []) add("modifier", pass.modifier);
    for (const biome of composition?.biomes || []) add("biome", biome.id);
  }
  for (const biome of pack.resources.get("biome")?.values() || []) {
    add("generator", biome.generator);
    add("visualScene", biome.visualScene);
    add("audioScene", biome.audioScene);
  }
  for (const materialSet of pack.resources.get("materialSet")?.values() || []) add("imageAtlas", materialSet.atlas);
  for (const scene of pack.resources.get("visualScene")?.values() || []) {
    add("fixedMap", scene.fixedMap);
    add("materialSet", scene.materialSet);
    add("audioScene", scene.audioScene);
    for (const reference of scene.surfaceTreatmentSets || []) add("surfaceTreatmentSet", reference);
    for (const reference of scene.decorationSets || []) add("decorationSet", reference);
    for (const reference of scene.animations || []) add("animation", reference);
    for (const reference of scene.particleEmitters || []) add("particleEmitter", reference);
  }
  for (const set of pack.resources.get("decorationSet")?.values() || []) for (const entry of set.entries || []) {
    add("animation", entry.animation);
    add("particleEmitter", entry.particleEmitter);
  }
  for (const animation of pack.resources.get("animation")?.values() || []) add("particleEmitter", animation.particleEmitter);
  for (const fixedMap of pack.resources.get("fixedMap")?.values() || []) {
    add("visualScene", fixedMap.visualScene);
    add("audioScene", fixedMap.audioScene);
    for (const reference of fixedTileMaterialReferences(fixedMap)) result.push({ ...reference, fixedTileMaterial: true });
  }
  for (const profile of pack.resources.get("realmProfile")?.values() || []) {
    add("palette", profile.palette);
    for (const reference of profile.visualScenes || []) add("visualScene", reference);
    for (const reference of profile.audioScenes || []) add("audioScene", reference);
  }
  const addMember = member => add(member?.type, member?.resource);
  for (const palette of pack.resources.get("palette")?.values() || []) {
    add("palette", palette.fallback);
    for (const members of Object.values(palette.slots || {})) for (const member of members) addMember(member);
  }
  for (const collection of pack.resources.get("assetCollection")?.values() || []) for (const member of collection.members || []) addMember(member);
  const addRecipe = recipe => {
    add("generator", recipe.generator);
    add("generatorTemplate", recipe.template);
    add("palette", recipe.palette);
    add("palette", recipe.secondaryPalette);
    for (const modifier of recipe.modifiers || []) add("modifier", modifier);
    for (const member of Object.values(recipe.slotBindings || {})) addMember(member);
  };
  for (const recipe of pack.resources.get("catalogRecipe")?.values() || []) addRecipe(recipe);
  for (const composition of pack.resources.get("worldComposition")?.values() || []) {
    add("worldArchitecture", composition.architecture);
    for (const region of composition.regions || []) {
      add("palette", region.palette);
      add("palette", region.secondaryPalette);
      for (const modifier of region.modifiers || []) add("modifier", modifier);
      for (const member of Object.values(region.slotBindings || {})) addMember(member);
      for (const biome of region.biomes || []) {
        if (biome.recipe) add("catalogRecipe", biome.recipe);
        else addRecipe(biome);
      }
    }
  }
  for (const pipeline of pack.resources.get("algorithmPipeline")?.values() || []) {
    for (const node of pipeline.nodes || []) add("algorithmKernel", node.kernel);
  }
  for (const field of pack.resources.get("environmentalField")?.values() || []) {
    addTypedArray("environmentalField", field.inputs);
    addTypedArray("environmentalField", field.sampler?.inputs);
  }
  for (const network of pack.resources.get("macroFeatureNetwork")?.values() || []) {
    addTypedArray(null, network.sources);
    addTyped(null, network.algorithm);
  }
  for (const architecture of pack.resources.get("biomeArchitecture")?.values() || []) {
    addTypedArray("environmentalField", architecture.fields);
    for (const archetype of architecture.archetypes || []) {
      add("biome", archetype.biome);
      addTyped("algorithmPipeline", archetype.pipeline);
      for (const predicate of archetype.predicates || []) addTyped("environmentalField", predicate.field);
    }
  }
  for (const profile of pack.resources.get("ecotoneProfile")?.values() || []) {
    addTypedArray("biome", profile.biomes);
    add("materialSet", profile.material);
    add("decorationSet", profile.decoration);
  }
  for (const geography of pack.resources.get("worldGeography")?.values() || []) {
    add("macroLandmass", geography.landmass);
    addTypedArray("environmentalField", geography.fields);
    add("worldArchitecture", geography.architecture);
    add("biomeArchitecture", geography.biomeArchitecture);
    addTypedArray("macroFeatureNetwork", geography.networks);
    addTypedArray("ecotoneProfile", geography.ecotones);
  }
  add("visualScene", pack.manifest.defaultVisualScene);
  add("audioScene", pack.manifest.defaultAudioScene);
  return result;
}

function validateReferencePolicy(pack, active) {
  const policy = pack.manifest.usePolicy || "allow-list";
  for (const declared of declaredReferences(pack)) {
    const { type, reference } = declared;
    const parts = reference.split(":");
    if (parts.length === 1) {
      if (!pack.resources.get(type)?.has(`${pack.id}:${reference}`)) {
        throw new Mod3DependencyError(t("mod-dependency.missing-local", { type, reference }), pack.id);
      }
      continue;
    }
    const [targetPackId, targetId] = parts;
    if (targetPackId === pack.id) {
      if (declared.fixedTileMaterial) {
        try {
          resolveFixedTileMaterialReference(declared, pack.resources.get("materialSet"));
        } catch (error) {
          throw new Mod3DependencyError(error?.message || String(error), pack.id);
        }
      }
      continue;
    }
    if (targetPackId === "core") {
      if (declared.fixedTileMaterial) {
        const coreSet = CORE_VISUAL_LIBRARY.resources?.materialSet;
        try {
          resolveFixedTileMaterialReference(declared, new Map(coreSet ? [[coreSet.id, coreSet]] : []));
        } catch (error) {
          throw new Mod3DependencyError(error?.message || String(error), pack.id);
        }
      }
      continue;
    }
    if (policy === "self-only") throw new Mod3DependencyError(t("mod-dependency.self-only", { type, reference }), pack.id);
    const target = active.get(targetPackId);
    const dependency = (pack.manifest.imports || []).find(candidate => candidate.pack === targetPackId);
    if (policy !== "all-enabled" && !dependency) throw new Mod3DependencyError(t("mod-dependency.undeclared", { type, reference }), pack.id);
    if (policy === "allow-list" && !(dependency?.allow || []).includes(`${type}:${targetId}`)) {
      throw new Mod3DependencyError(t("mod-dependency.not-allowed", { type, reference }), pack.id);
    }
    if (!target || dependency?.required === false && !satisfiesSemver(target.version, dependency.version || "*")) {
      if (declared.fixedTileMaterial) throw new Mod3DependencyError(t("mod-dependency.missing-tile-pack", { pack: targetPackId }), pack.id);
      continue;
    }
    if (!(target.manifest.exports?.[type] || []).includes(targetId)) {
      throw new Mod3DependencyError(t("mod-dependency.not-exported", { pack: targetPackId, reference: `${type}:${targetId}` }), pack.id);
    }
    if (declared.fixedTileMaterial) {
      try {
        resolveFixedTileMaterialReference(declared, target.resources?.get("materialSet"));
      } catch (error) {
        throw new Mod3DependencyError(error?.message || String(error), pack.id);
      }
    }
  }
}

function missingOptionalResolution(owner, dependency) {
  const fallbacks = dependency.fallbacks || {};
  const resolved = { missingPack: dependency.pack, fallbacks: {}, omitted: [] };
  for (const raw of dependency.allow || []) {
    const parsed = parseAllowedReference(raw);
    if (!parsed) throw new Mod3DependencyError(t("mod-dependency.invalid-allow", { reference: raw }), owner.id);
    if (["generator", "modifier", "biome", "fixedMap"].includes(parsed.type)) {
      if (typeof fallbacks[raw] !== "string" || !fallbacks[raw]) {
        throw new Mod3DependencyError(t("mod-dependency.required-fallback", { reference: raw }), owner.id);
      }
      resolved.fallbacks[raw] = fallbacks[raw];
    } else if (typeof fallbacks[raw] === "string" && fallbacks[raw]) {
      resolved.fallbacks[raw] = fallbacks[raw];
    } else {
      resolved.omitted.push(raw);
    }
  }
  return resolved;
}

function topologicalOrder(active, edges) {
  const visiting = new Set();
  const visited = new Set();
  const order = [];
  const visit = id => {
    if (visiting.has(id)) throw new Mod3DependencyError(t("mod-dependency.cycle", { packages: [...visiting, id].join(" -> ") }), id);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependencyId of edges.get(id) || []) visit(dependencyId);
    visiting.delete(id);
    visited.add(id);
    order.push(active.get(id));
  };
  for (const id of [...active.keys()].sort()) visit(id);
  return order;
}

export async function resolveMod3Set(packs, worldSeed = 1) {
  const active = activePackMap(packs);
  const edges = new Map();
  const optionalFallbacks = new Map();
  for (const pack of active.values()) {
    const dependencies = [];
    const fallbackRows = [];
    for (const dependency of pack.manifest.imports || []) {
      const target = active.get(dependency.pack);
      if (!target || !satisfiesSemver(target.version, dependency.version || "*")) {
        if (dependency.required !== false) {
          throw new Mod3DependencyError(t("mod-dependency.required-missing", { pack: dependency.pack, version: dependency.version || "*" }), pack.id);
        }
        fallbackRows.push(missingOptionalResolution(pack, dependency));
        continue;
      }
      validateAllowedExports(pack, target, dependency);
      dependencies.push(target.id);
    }
    edges.set(pack.id, dependencies.sort());
    optionalFallbacks.set(pack.id, Object.freeze(fallbackRows));
  }
  for (const pack of active.values()) validateReferencePolicy(pack, active);
  const order = topologicalOrder(active, edges);
  const resolved = resolvedModSetIdentity(order, worldSeed);
  const composedKernel = Object.hasOwn(resolved, "resolvedFederatedSet");
  const worldgen45 = Object.hasOwn(resolved, "worldgen45");
  const modSetHash = await sha256Hex(stableStringify(resolved));
  return Object.freeze({
    ...resolved,
    packs: Object.freeze(resolved.packs),
    resolvedGeneratorSet: Object.freeze(resolved.resolvedGeneratorSet),
    resolvedModifierSet: Object.freeze(resolved.resolvedModifierSet),
    resolvedBiomeSet: Object.freeze(resolved.resolvedBiomeSet),
    resolvedVisualSet: Object.freeze(resolved.resolvedVisualSet),
    resolvedAudioSet: Object.freeze(resolved.resolvedAudioSet),
    ...(composedKernel ? {
      resolvedFederatedSet: Object.freeze(resolved.resolvedFederatedSet),
      resolvedWorldSet: Object.freeze(resolved.resolvedWorldSet)
    } : {}),
    ...(worldgen45 ? {
      worldgen45: Object.freeze({
        runtimeVersion: resolved.worldgen45.runtimeVersion,
        features: Object.freeze(resolved.worldgen45.features),
        resources: Object.freeze(Object.fromEntries(WORLDGEN45_RESOURCE_TYPES.map(type => [type, Object.freeze(resolved.worldgen45.resources[type])] ))),
        definitions: Object.freeze(resolved.worldgen45.definitions)
      })
    } : {}),
    optionalFallbacks,
    modSetHash,
    order: Object.freeze(order)
  });
}
