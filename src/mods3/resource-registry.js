import { registerLegacyGeneratorsInMod3 } from "./compatibility-v2.js";
import { Worldgen3Registry } from "../worldgen3/generator-registry.js";
import { BUILTIN_STANDARD_TILES } from "../visual3/standard-tiles.js";
import { WORLDGEN45_RESOURCE_TYPES } from "./constants.js";

const STORED_RESOURCE_TYPES = [
  "materialSet", "imageAtlas", "visualScene", "decorationSet", "surfaceTreatmentSet", "animation", "particleEmitter", "audioScene", "fixedMap",
  "realmProfile", "palette", "assetCollection", "generatorTemplate", "catalogRecipe", "objectSet", "audioAsset",
  "worldArchitecture", "worldComposition",
  ...WORLDGEN45_RESOURCE_TYPES
];

export function localReference(reference, packId) {
  const value = String(reference || "");
  return value.includes(":") ? value : `${packId}:${value}`;
}

function resolveReference(reference, packId, type, optionalRows = [], inlineFallback = null) {
  let id = localReference(reference, packId);
  if (!optionalRows.length) return { id, state: "direct" };
  let visited;
  while (true) {
    const [targetPack, targetId] = id.split(":");
    const missing = optionalRows.find(row => row.missingPack === targetPack);
    if (!missing) return { id, state: visited ? "substitute" : "direct" };
    if (visited?.has(id)) return { id: null, state: "cyclic-fallback" };
    const key = `${type}:${targetId}`;
    const fallback = missing.fallbacks?.[key] || (!visited && inlineFallback);
    if (!fallback) {
      return { id: null, state: !visited && missing.omitted?.includes(key) ? "omitted" : "missing-fallback" };
    }
    visited ??= new Set();
    visited.add(id);
    id = localReference(fallback, packId);
  }
}

function resolvedReference(reference, packId, type, optionalRows, inlineFallback = null) {
  return resolveReference(reference, packId, type, optionalRows, inlineFallback).id;
}

// Resource definitions are shared by media loading, drawing, audio and Workshop.
// Keep diagnostics beside the effective definition so runtime behavior can
// degrade safely and authoring can distinguish a permitted omission from a
// broken substitution without interpreting the manifest a second time.
const mediaReferenceStates = new WeakMap();

export function mod3MediaReferenceState(resource) {
  return mediaReferenceStates.get(resource);
}

function normalizeMediaReferences(type, source, resolve) {
  let definition = source;
  let error = null;
  let omitted = false;
  let substitute = false;
  const rewrite = (field, resourceType, multiple = false) => {
    const value = source[field];
    let resolution = null;
    const replace = reference => {
      const { id, state } = resolve(resourceType, reference);
      if (state === "direct") return reference;
      resolution = state;
      if (state === "substitute") substitute = true;
      else if (state === "omitted") omitted = true;
      else error ??= `${state}: ${resourceType}/${reference}`;
      return id;
    };
    if (!value) return;
    const replacement = multiple ? value.map(replace).filter(Boolean) : replace(value);
    if (resolution) definition = { ...definition, [field]: multiple ? Object.freeze(replacement) : replacement };
    return resolution;
  };
  switch (type) {
    case "materialSet": {
      if (rewrite("atlas", "imageAtlas") === "omitted") {
        const withoutAtlasTiles = materials => Object.freeze(materials.map(({ tile, variations, autotile, ...material }) => Object.freeze(material)));
        definition.floors = withoutAtlasTiles(source.floors || []);
        definition.walls = withoutAtlasTiles(source.walls || []);
      }
      break;
    }
    case "visualScene":
      rewrite("materialSet", "materialSet");
      rewrite("audioScene", "audioScene");
      rewrite("decorationSets", "decorationSet", true);
      rewrite("surfaceTreatmentSets", "surfaceTreatmentSet", true);
      rewrite("animations", "animation", true);
      rewrite("particleEmitters", "particleEmitter", true);
      break;
    case "animation": rewrite("particleEmitter", "particleEmitter"); break;
    case "objectSet":
    case "decorationSet": {
      const entries = source.entries?.map(entry => normalizeMediaReferences("member", entry, resolve));
      if (entries?.some((entry, index) => entry !== source.entries[index])) {
        return Object.freeze({ ...source, entries: Object.freeze(entries) });
      }
      break;
    }
    case "member":
      rewrite("animation", "animation");
      rewrite("particleEmitter", "particleEmitter");
      break;
    case "fixedMap":
      rewrite("visualScene", "visualScene");
      rewrite("audioScene", "audioScene");
      break;
    case "palette": rewrite("fallback", "palette"); break;
  }
  if (definition !== source) {
    mediaReferenceStates.set(definition, Object.freeze({ omitted, substitute, error }));
    Object.freeze(definition);
  }
  return definition;
}

function normalizedComposition(composition, packId, optionalRows) {
  if (!composition) return null;
  const result = { ...composition };
  if (result.generator) result.generator = resolvedReference(result.generator, packId, "generator", optionalRows, result.fallback);
  if (Array.isArray(result.entries)) result.entries = result.entries.map(entry => ({ ...entry, generator: resolvedReference(entry.generator, packId, "generator", optionalRows, entry.fallback) }));
  if (Array.isArray(result.passes)) {
    result.passes = result.passes.map(pass => ({
      ...pass,
      generator: pass.generator ? resolvedReference(pass.generator, packId, "generator", optionalRows, pass.fallback) : pass.generator,
      modifier: pass.modifier ? resolvedReference(pass.modifier, packId, "modifier", optionalRows, pass.fallback) : pass.modifier
    }));
  }
  if (Array.isArray(result.biomes)) result.biomes = result.biomes.map(entry => ({ ...entry, id: resolvedReference(entry.id, packId, "biome", optionalRows, entry.fallback) }));
  return result;
}

function normalizedGenerator(definition, optionalRows, resolveMedia) {
  return Object.freeze({
    ...definition,
    composition: normalizedComposition(definition.composition, definition.packId, optionalRows),
    visualScene: resolveMedia("visualScene", definition.visualScene).id,
    audioScene: resolveMedia("audioScene", definition.audioScene).id,
    fallback: definition.fallback ? localReference(definition.fallback, definition.packId) : null
  });
}

function normalizedBiome(definition, optionalRows, resolveMedia) {
  const packId = definition.packId;
  return Object.freeze({
    ...definition,
    generator: resolvedReference(definition.generator, packId, "generator", optionalRows, definition.fallback),
    visualScene: resolveMedia("visualScene", definition.visualScene).id,
    audioScene: resolveMedia("audioScene", definition.audioScene).id,
    fallback: definition.fallback ? localReference(definition.fallback, packId) : null
  });
}

function normalizedModifier(definition) {
  return Object.freeze({ ...definition });
}

// The runtime inherits this namespace so older callers can still read or
// shadow the live maps. Generation and persistence do not own a second index.
export class Mod3ResourceRegistry {
  constructor(legacy, coreVisualLibrary) {
    this.legacy = legacy;
    this.coreVisualLibrary = coreVisualLibrary;
    this.packs = new Map();
    this.resetResources();
  }

  resetResources() {
    this.registry = new Worldgen3Registry();
    this.resources = new Map(STORED_RESOURCE_TYPES.map(type => [type, new Map()]));
    this.packs.clear();
    this.legacyIds = [];
    this.resolved = null;
    this.registerCoreResources();
  }

  registerCoreResources() {
    const core = this.coreVisualLibrary.resources;
    this.resources.get("materialSet").set(core.materialSet.id, core.materialSet);
    this.resources.get("decorationSet").set(core.decorationSet.id, core.decorationSet);
    for (const set of core.themedDecorationSets || []) this.resources.get("decorationSet").set(set.id, set);
    this.resources.get("objectSet").set(core.objectSet.id, core.objectSet);
    for (const set of core.surfaceTreatmentSets || []) this.resources.get("surfaceTreatmentSet").set(set.id, set);
    for (const scene of core.scenes) this.resources.get("visualScene").set(scene.id, scene);
    for (const resource of [BUILTIN_STANDARD_TILES.imageAtlas, BUILTIN_STANDARD_TILES.materialSet, BUILTIN_STANDARD_TILES.visualScene]) {
      this.resources.get(resource.resourceType).set(resource.id, resource);
    }
  }

  registerResolvedPacks(resolved) {
    this.resolved = resolved || null;
    if (this.legacy) this.legacyIds = [...registerLegacyGeneratorsInMod3(this.registry, this.legacy)];
    for (const pack of resolved?.order || []) {
      this.packs.set(pack.key, pack);
      for (const type of STORED_RESOURCE_TYPES) {
        const destination = this.resources.get(type);
        for (const definition of pack.resources.get(type)?.values() || []) {
          // An installed Standard Tiles declaration can replace the built-in
          // fallback. All other namespace collisions still fail at admission.
          if (destination.has(definition.id) && !(definition.packId === "yu-standard-tiles"
            && destination.get(definition.id)?.packId === "yu-standard-tiles")) {
            throw new Error(`${type} IDが重複しています: ${definition.id}`);
          }
          destination.set(definition.id, definition);
        }
      }
    }
    for (const pack of this.packs.values()) {
      const optionalRows = resolved?.optionalFallbacks?.get(pack.id) || [];
      const resolveMedia = (type, reference) => this.resolveMediaReference(type, reference, pack.id);
      for (const definition of pack.resources.get("generator")?.values() || []) this.registry.registerGenerator(normalizedGenerator(definition, optionalRows, resolveMedia));
      for (const definition of pack.resources.get("modifier")?.values() || []) this.registry.registerModifier(normalizedModifier(definition));
      for (const definition of pack.resources.get("biome")?.values() || []) this.registry.registerBiome(normalizedBiome(definition, optionalRows, resolveMedia));
      if (!optionalRows.length) continue;
      for (const type of ["materialSet", "visualScene", "animation", "objectSet", "decorationSet", "fixedMap", "palette"]) {
        const destination = this.resources.get(type);
        for (const definition of pack.resources.get(type)?.values() || []) {
          destination.set(definition.id, normalizeMediaReferences(type, definition, resolveMedia));
        }
      }
    }
  }

  resolveMediaReference(type, reference, ownerPackId) {
    if (!reference) return { id: null, state: "direct" };
    const rows = this.resolved?.optionalFallbacks?.get(ownerPackId);
    const result = resolveReference(reference, ownerPackId, type, rows);
    if (result.state !== "substitute") return result;
    const target = this.resource(type, result.id);
    if (!target) return { id: null, state: "missing-fallback" };
    const [targetPackId, targetId] = result.id.split(":");
    if (targetPackId === ownerPackId || targetPackId === "core") return result;
    const owner = this.packById(ownerPackId);
    const pack = this.packById(targetPackId);
    const policy = owner?.manifest.usePolicy || "allow-list";
    const dependency = owner?.manifest.imports?.find(candidate => candidate.pack === targetPackId);
    if (!(pack?.manifest.exports?.[type] || []).includes(targetId) || policy === "self-only"
        || (policy !== "all-enabled" && !dependency)
        || (policy === "allow-list" && !dependency.allow?.includes(`${type}:${targetId}`))) {
      return { id: null, state: "unauthorized-fallback" };
    }
    return result;
  }

  resourcesOfType(type) {
    switch (type) {
      case "generator": return this.registry.generators;
      case "modifier": return this.registry.modifiers;
      case "biome": return this.registry.biomes;
      default: return this.resources.get(type);
    }
  }

  resource(type, id) {
    if (type === "proceduralAsset") return this.coreVisualLibrary.asset(String(id), { required: false });
    return this.resourcesOfType(type)?.get(String(id)) || null;
  }

  packById(packId) {
    for (const pack of this.packs.values()) {
      if (pack?.id === packId) return pack;
    }
    return null;
  }

  packForDefinition(definition) {
    return definition?.packId ? this.packById(definition.packId) : null;
  }

  queryResources(type, { ownerPackId = null, tags = [], semanticRoles = [], traits = [], usage = null, reuseScope = null, realm = null, shareGroup = null, policy = null } = {}) {
    const source = [...(this.resourcesOfType(type)?.values() || [])];
    const owner = this.packById(ownerPackId);
    const selectedPolicy = policy || owner?.manifest.usePolicy || "allow-list";
    const requestedTags = [...new Set((tags || []).map(String))].sort();
    const requestedRoles = [...new Set((semanticRoles || []).map(String))].sort();
    const requestedTraits = [...new Set((traits || []).map(String))].sort();
    return Object.freeze(source.filter(definition => {
      if (!requestedTags.every(tag => (definition.tags || []).includes(tag))) return false;
      if (!requestedRoles.every(role => (definition.semanticRoles || []).includes(role))) return false;
      if (!requestedTraits.every(trait => (definition.traits || []).includes(trait))) return false;
      if (usage && definition.usage?.[usage] !== true) return false;
      if (reuseScope && definition.reuseScope !== reuseScope) return false;
      if (realm && definition.realm !== realm) return false;
      if (shareGroup && definition.shareGroup !== shareGroup) return false;
      if (!owner || !definition.packId || definition.packId === owner.id) return true;
      if (selectedPolicy === "self-only") return false;
      const target = this.packForDefinition(definition);
      if (!target) return false;
      const localId = definition.localId || definition.id.split(":").at(-1);
      if (!(target.manifest.exports?.[type] || []).includes(localId)) return false;
      if (selectedPolicy === "all-enabled") return true;
      const dependency = (owner.manifest.imports || []).find(candidate => candidate.pack === target.id);
      if (!dependency) return false;
      if (selectedPolicy === "allow-list") return (dependency.allow || []).includes(`${type}:${localId}`);
      return true;
    }).sort((left, right) => left.id.localeCompare(right.id)));
  }

  packForResource(resourceOrId) {
    const packId = typeof resourceOrId === "string"
      ? String(resourceOrId).split(":")[0]
      : resourceOrId?.packId;
    return this.packById(packId);
  }
}
