import { normalizeEnvironmentVisualQuality } from "../settings.js";

export function snapshotMod3RenderSettings(settings = {}) {
  const lowEffects = settings.effects === "low";
  return Object.freeze({
    modEnvironmentFxEnabled: settings.modEnvironmentFxEnabled !== false,
    environmentVisualQuality: normalizeEnvironmentVisualQuality(settings.environmentVisualQuality),
    environmentDensity: settings.modEnvironmentDensity || "medium",
    reduceDarkness: Boolean(settings.reduceModDarkness),
    reduceFlashing: Boolean(settings.reduceModFlashing),
    reduceGlow: Boolean(settings.reduceModGlow || lowEffects),
    reduceScreenEffects: Boolean(settings.reduceModScreenEffects || lowEffects),
    lowEffects
  });
}

export function activeMod3RenderSettings(map) {
  return map?.mod3Visual?.renderSettings || null;
}

export function mod3CommittedRenderQuality(visual) {
  return visual?.renderSettings?.environmentVisualQuality || "standard";
}

export function mod3EnvironmentSourceCacheKey(visual, { minX, minY, maxX, maxY, spaces }) {
  return `${minX},${minY},${maxX},${maxY}:${[...spaces].sort().join(",")}:${mod3CommittedRenderQuality(visual)}`;
}

function visualSnapshot(visual) {
  if (!visual) return null;
  return Object.freeze({
    generation: visual.prepareGeneration ?? null,
    identity: visual.prepareGeneration ?? null,
    quality: visual.renderSettings?.environmentVisualQuality ?? null,
    ready: visual.ready === true
  });
}

export function mod3VisualTransactionSnapshot(map, desiredSettings) {
  const desired = snapshotMod3RenderSettings(desiredSettings);
  return Object.freeze({
    active: visualSnapshot(map?.mod3Visual),
    pending: visualSnapshot(map?.mod3VisualPending),
    desired: Object.freeze({
      quality: desired.environmentVisualQuality,
      renderSettings: desired
    })
  });
}
