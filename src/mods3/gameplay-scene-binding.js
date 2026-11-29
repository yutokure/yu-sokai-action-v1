import { selectMapBgm } from "../audio3/audio-scene.js";
import { normalizeVisualScene } from "../visual3/visual-scene.js";
import { qualifyMod3Reference } from "./pack-identity.js";

export { qualifyMod3Reference } from "./pack-identity.js";

function resolveSceneRef(runtime, type, reference, ownerPackId) {
  return runtime.resolveMediaReference
    ? runtime.resolveMediaReference(type, reference, ownerPackId).id
    : qualifyMod3Reference(reference, ownerPackId);
}

export function gameplayResultToMod3SceneContext(started) {
  const definition = started?.definition;
  if (!definition?.packId) return null;
  const visualSceneProvenance = started?.visualScene
    ? started.mmeProfile?.artifact?.provenance?.resources?.find(row =>
      row.resourceType === "visualScene" && row.resourceId === started.visualScene)
    : null;
  return {
    definition,
    visualScene: started.visualScene,
    audioScene: started.audioScene,
    modSetHash: started.resolvedModSetHash,
    ...(started.mmeVisualSceneIdentity ? { mmeVisualSceneIdentity: started.mmeVisualSceneIdentity } : {}),
    ...(started.mmeIdentity ? { mmeIdentity: started.mmeIdentity } : {}),
    ...(visualSceneProvenance ? {
      mmeVisualSceneDefinitionIdentity: JSON.stringify([
        visualSceneProvenance.resourceId,
        visualSceneProvenance.packId,
        visualSceneProvenance.packVersion,
        visualSceneProvenance.definitionHash,
        visualSceneProvenance.canonicalSha256
      ])
    } : {})
  };
}

export function resolveGameplayVisualSceneDefinition(map, runtime, { defaultSceneRef } = {}) {
  if (!map?.mod3 || !runtime) return null;
  const definition = map.mod3.definition;
  const packDefault = defaultSceneRef === undefined
    ? runtime.packForResource?.(definition)?.manifest?.defaultVisualScene
    : defaultSceneRef;
  const sceneRef = qualifyMod3Reference(map.mod3.visualScene || definition.visualScene, definition.packId)
    || resolveSceneRef(runtime, "visualScene", packDefault, definition.packId);
  const sceneDefinition = map.mod3.previewVisualScene || (sceneRef ? runtime.resource("visualScene", sceneRef) : null);
  return { sceneRef, sceneDefinition };
}

export function prepareGameplayVisualScene(map, runtime, { defaultSceneRef, settings = {}, touch = false } = {}) {
  const selection = resolveGameplayVisualSceneDefinition(map, runtime, { defaultSceneRef });
  if (!selection) return null;
  const { sceneRef, sceneDefinition } = selection;
  const definition = map.mod3.definition;
  const scene = normalizeGameplaySceneDefinition(sceneDefinition || { id: sceneRef || `${definition.packId}:default` }, definition.packId, { settings, touch });
  return Object.freeze({ sceneRef, sceneDefinition, scene });
}

// Both base and Biome-local scenes share this qualification boundary. Runtime
// resource ownership wins over the calling Generator's fallback pack.
function normalizeGameplaySceneDefinition(definition, fallbackPackId, { settings = {}, touch = false } = {}) {
  const qualified = definition?.materialSet
    ? { ...definition, materialSet: qualifyMod3Reference(definition.materialSet, definition.packId || fallbackPackId) }
    : definition;
  return normalizeVisualScene(qualified, settings, { touch });
}

// A generator's biome table and a fixed image's region map have different
// origins. Visual scenes, tile filters and ambient loops consume the same IDs.
const biomeBindings = new WeakMap();

function biomeBindingsFor(definition) {
  if (!definition) return null;
  if (biomeBindings.has(definition)) return biomeBindings.get(definition);
  const references = Object.create(null);
  const offset = definition.kind === "fixed-image" && definition.imageMap?.regionMap ? 1 : 0;
  const composed = definition.composition?.biomes;
  if (Array.isArray(composed)) composed.forEach((biome, index) => {
    references[index + 1] = qualifyMod3Reference(biome?.id, definition.packId);
  });
  for (const [index, reference] of (definition.biomeTable || []).entries()) {
    references[index + offset] = qualifyMod3Reference(reference, definition.packId);
  }
  const aliases = new Map();
  for (const reference of Object.values(references)) {
    if (!reference) continue;
    const local = reference.slice(reference.lastIndexOf(":") + 1);
    aliases.set(local, !aliases.has(local) || aliases.get(local) === reference ? reference : null);
  }
  const bindings = { references, aliases, offset };
  biomeBindings.set(definition, bindings);
  return bindings;
}

export function gameplayBiomeReference(definition, index) {
  return biomeBindingsFor(definition)?.references[index] || null;
}

export function gameplayBiomeWeights(definition, weights, scenePackId = null) {
  const bindings = biomeBindingsFor(definition);
  const expanded = new Map(Object.entries(weights));
  for (const [index, weight] of Object.entries(weights)) {
    const reference = bindings?.references[index];
    if (!reference) continue;
    const combined = (expanded.get(reference) || 0) + weight;
    expanded.set(reference, combined);
    const local = reference.slice(reference.lastIndexOf(":") + 1);
    const localReference = scenePackId ? qualifyMod3Reference(local, scenePackId) : bindings.aliases.get(local);
    if (!/^\d+$/.test(local) && localReference === reference) expanded.set(local, combined);
  }
  return Object.freeze(Object.fromEntries(expanded));
}

export function prepareGameplayBiomeVisualScenes(map, runtime, { settings = {}, touch = false } = {}) {
  if (!map?.mod3 || !runtime) return Object.freeze([]);
  const definition = map.mod3.definition;
  const { offset, references } = biomeBindingsFor(definition);
  const rows = (definition.biomeTable || []).map((_, index) => {
    const biome = runtime.resource("biome", references[index + offset]);
    const localDefinition = biome?.visualScene
      ? runtime.resource("visualScene", qualifyMod3Reference(biome.visualScene, biome.packId || definition.packId))
      : null;
    if (!localDefinition) return null;
    return Object.freeze({ index: String(index + offset), definition: localDefinition,
      scene: normalizeGameplaySceneDefinition(localDefinition, biome.packId || definition.packId, { settings, touch }) });
  }).filter(Boolean);
  return Object.freeze(rows);
}

export function createGameplayVisualResourceResolver(runtime, scene, { materialRegistry = null, imageResolver = null, tileTintCache = null } = {}) {
  return runtime.createVisualResourceResolver({
    theme: scene?.coreStyle?.theme || "core:scene-geometry-neutral",
    materialSet: scene?.materialSet || null,
    materialRegistry,
    imageResolver,
    tileTintCache
  });
}

export function prepareGameplayAudioScene(map, runtime, { visualDefinition = map?.mod3Visual?.definition || null } = {}) {
  if (!map?.mod3 || !runtime) return null;
  const definition = map.mod3.definition;
  const pack = runtime.packForResource(definition);
  const generatorAudioReference = map.mod3.audioScene || definition.audioScene;
  const generatorAudio = generatorAudioReference
    ? runtime.resource("audioScene", qualifyMod3Reference(generatorAudioReference, definition.packId))
    : null;
  const visualAudio = visualDefinition?.audioScene
    ? runtime.resource("audioScene", qualifyMod3Reference(visualDefinition.audioScene, visualDefinition.packId || definition.packId))
    : null;
  const defaultAudio = pack?.manifest.defaultAudioScene
    ? runtime.resource("audioScene", resolveSceneRef(runtime, "audioScene", pack.manifest.defaultAudioScene, pack.id))
    : null;
  const selectedScene = generatorAudio || visualAudio || defaultAudio;
  const { owner: bgmOwner, bgm, source: bgmSource } = selectMapBgm(generatorAudio, visualDefinition, visualAudio, defaultAudio);
  return Object.freeze({ generatorAudioReference, generatorAudio, visualAudio, defaultAudio, selectedScene, bgm, bgmOwner, bgmSource });
}

export function mmeVisualSceneCacheIdentity(map) {
  const mod3 = map?.mod3;
  const identity = mod3?.mmeIdentity;
  const legacyIdentity = mod3?.mmeVisualSceneIdentity;
  if (!identity && !legacyIdentity) return {};
  return {
    mmeSceneIdentity: JSON.stringify({
      identity: identity ? [
        identity.schemaVersion ?? null,
        identity.logicalWorldId ?? null,
        identity.authoringDefinitionHash ?? null,
        identity.packageId ?? null,
        identity.compiledDescriptorSha256 ?? null
      ] : null,
      legacyIdentity: identity ? null : legacyIdentity,
      visualSceneDefinitionIdentity: mod3.mmeVisualSceneDefinitionIdentity || null
    }),
    mmeSceneReference: mod3.visualScene || null
  };
}
