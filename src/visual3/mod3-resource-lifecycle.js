function clearMap(value) {
  if (value instanceof Map) value.clear();
}

function clearArray(value) {
  if (Array.isArray(value)) value.length = 0;
}

/** Release scene-owned decoded media and derived map resources exactly once. */
export function disposeMod3VisualResources(visual) {
  if (!visual || visual.resourcesReleased === true) return false;
  visual.resourcesReleased = true;
  visual.disposed = true;
  visual.ready = false;

  try { visual.imageLoadController?.abort(); } catch { /* keep releasing remaining resources */ }
  visual.imageLoadController = null;
  try { visual.particles?.dispose?.(); } catch { /* keep releasing remaining resources */ }
  try { visual.animationSystem?.clear?.(); } catch { /* keep releasing remaining resources */ }
  try { visual.resolver?.dispose?.(); } catch { /* keep releasing remaining resources */ }
  if (visual.resolver) visual.resolver.atlasMediaMissingHook = null;

  for (const handle of visual.assetHandles || []) {
    try {
      if (typeof handle?.release === "function") handle.release();
      else handle?.pack?.assetRegistry?.revoke?.(handle.path);
    } catch { /* one failed release must not retain the rest of the scene */ }
  }
  clearArray(visual.assetHandles);

  try { visual.fixedRenderer?.dispose?.(); } catch { /* best-effort renderer release */ }
  visual.fixedRenderer = null;
  visual.fixedMinimap = null;
  visual.environmentSourceCache = null;
  visual.decorationRasterCache?.clear();
  visual.decorationRasterCache = null;
  visual.decorationPlacementCache = null;
  visual.chunkedDecorationPlacementCache = null;

  for (const key of [
    "images", "imagePromises", "sceneImagePromises", "atlasPages", "mediaInFlight",
    "animations", "localeScenes", "decorationSceneIndices", "decorationWeights",
    "emitterSceneIndices", "emitterWeights"
  ]) clearMap(visual[key]);
  for (const key of ["sceneRows", "activeScenes", "decorationSets", "surfaceTreatmentSets"]) clearArray(visual[key]);

  visual.ensureSceneImages = null;
  visual.ensureMaterialSetMedia = null;
  visual.atmosphereController = null;
  visual.ambientCycle = null;
  visual.materialSet = null;
  visual.materialRegistry = null;
  visual.definition = null;
  visual.scene = null;
  visual.resolver = null;
  visual.biomeWeights = Object.freeze({});
  visual.ambientCycleValues = Object.freeze({ phase: 0, volume: 1, particleRate: 1, fog: 1, ambientLight: 1 });
  return true;
}
