import { t } from "../localization/index.js";
import "../localization/ja-workshop-scene.js";
import { MaterialRegistry3 } from "../visual3/material-registry.js";

export const WORKSHOP_SCENE_RESOURCE_TYPES = Object.freeze({
  visualScene: "visualScene", audioScene: "audioScene", particleEmitter: "particleEmitter", palette: "palette",
  surfaceTreatmentSet: "surfaceTreatmentSet", decorationSet: "decorationSet",
  bgmAsset: "audioAsset", ambientAsset: "audioAsset", intermittentAsset: "audioAsset", audioAsset: "audioAsset"
});

// A material table can keep old slots for history or reuse. Cells and the
// active terrain layer determine what the current revision actually needs.
export function workshopActiveTerrainBindings(terrain) {
  if (!terrain) return [];
  const { floorBindings, wallBindings, floorMaterialMap, wallMaterialMap, wallMask } = terrain;
  const floorUsed = new Set(), wallUsed = new Set();
  const hasFloors = floorBindings.some(binding => binding?.materialSet);
  const hasWalls = wallBindings.some(binding => binding?.materialSet);
  if (hasFloors || hasWalls) for (let index = 0; index < wallMask.length; index++) {
    if (wallMask[index]) {
      if (hasWalls) wallUsed.add(wallMaterialMap[index]);
    } else if (hasFloors) floorUsed.add(floorMaterialMap[index]);
  }
  return [
    ...[...floorUsed].filter(index => floorBindings[index]?.materialSet).map(index => ({ kind: "floor", binding: floorBindings[index] })),
    ...[...wallUsed].filter(index => wallBindings[index]?.materialSet).map(index => ({ kind: "wall", binding: wallBindings[index] }))
  ];
}

export function workshopInheritedTerrainBindings(runtime, sourceDefinition, bindings) {
  const inherited = new Set();
  if (!sourceDefinition || !bindings.length) return inherited;
  const authorized = new Map(runtime.queryResources("materialSet", { ownerPackId: sourceDefinition.packId })
    .map(definition => [definition.id, definition]));
  const registry = new MaterialRegistry3();
  for (const reference of bindings) {
    const { kind, binding } = reference;
    const definition = authorized.get(binding.materialSet);
    if (!definition) continue;
    if (!registry.hasSet(definition.id)) registry.register(definition.packId, definition);
    if (!registry.getMaterialInSet(definition.id, kind, binding.material)) {
      throw new Error(t("workshop-scene.document.source-binding-missing", { id: definition.id, material: String(binding.material) }));
    }
    inherited.add(reference);
  }
  return inherited;
}

function addQualifiedPack(packs, id) {
  if (typeof id !== "string") return;
  const delimiter = id.indexOf(":");
  if (delimiter > 0 && delimiter < id.length - 1) packs.add(id.slice(0, delimiter));
}

function sourcePacks(document) {
  const packs = new Set();
  const presentation = document.source.presentation;
  if (presentation?.packId) packs.add(presentation.packId);
  addQualifiedPack(packs, presentation?.visualScene);
  addQualifiedPack(packs, presentation?.audioScene);
  return packs;
}

function placementPacks(document) {
  const packs = new Set();
  for (const { binding } of workshopActiveTerrainBindings(document.terrain)) addQualifiedPack(packs, binding.materialSet);
  for (const entity of document.entities) {
    addQualifiedPack(packs, entity.assetRef?.id);
    for (const attachment of entity.attachments ?? []) addQualifiedPack(packs, attachment.assetRef?.id);
  }
  const scene = document.scene;
  for (const key of Object.keys(WORKSHOP_SCENE_RESOURCE_TYPES)) {
    if (scene[key]) addQualifiedPack(packs, scene.assetRefs?.[key]?.id ?? scene[key]);
  }
  for (const [key, reference] of Object.entries(scene.assetRefs ?? {})) {
    if (scene[key]) addQualifiedPack(packs, reference?.id);
  }
  for (const overlay of Object.values(scene.tileAppearance ?? {})) addQualifiedPack(packs, overlay.treatment?.id);
  return packs;
}

function sameSourceOwner(previous, candidate) {
  if (previous === candidate) return true;
  if (!candidate.regionGeneration || previous.regionGeneration === candidate.regionGeneration) return false;
  const keys = Object.keys(previous).filter(key => key !== "regionGeneration");
  return Object.keys(candidate).length === keys.length + 1
    && keys.every(key => Object.hasOwn(candidate, key) && previous[key] === candidate[key]);
}

export function reconcileWorkshopDependencies(previous, candidate) {
  if (!candidate.dependencies.length || (previous.terrain === candidate.terrain && previous.entities === candidate.entities
      && previous.scene === candidate.scene && previous.source === candidate.source && previous.dependencies === candidate.dependencies)) {
    return candidate;
  }
  const used = placementPacks(candidate), inherited = sourcePacks(candidate);
  const existing = new Set(previous.dependencies.map(pin => pin.packId));
  // Old blank Workshop saves did not distinguish placements and explicit pins.
  // Removing a witnessed placement is safe. An unknown old pin or an opaque
  // source dependency lacks that evidence and continues to be checked on load.
  const priorPlacements = previous.source.kind === "blank" ? placementPacks(previous) : null;
  const sameSource = sameSourceOwner(previous.source, candidate.source);
  let changed = false;
  const dependencies = [];
  for (const pin of candidate.dependencies) {
    if (inherited.has(pin.packId)) {
      dependencies.push(pin);
    } else if (!used.has(pin.packId) && (pin.usage === "placement" || (sameSource && priorPlacements?.has(pin.packId)))) {
      changed = true;
    } else if (sameSource && used.has(pin.packId) && !existing.has(pin.packId) && pin.usage === undefined) {
      dependencies.push(Object.freeze({ ...pin, usage: "placement" }));
      changed = true;
    } else dependencies.push(pin);
  }
  return changed ? Object.freeze({ ...candidate, dependencies: Object.freeze(dependencies) }) : candidate;
}
