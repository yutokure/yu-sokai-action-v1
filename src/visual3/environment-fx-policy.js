export function environmentFxEnabled(settings) {
  return settings?.modEnvironmentFxEnabled !== false;
}

export function mod3EnvironmentFxAllowed(map, desired) {
  const visual = map?.mod3Visual;
  return Boolean(map?.mod3 && !map.mod3RuntimeReloadRequired && visual?.ready && !visual.disposed
    && environmentFxEnabled(desired) && environmentFxEnabled(visual.renderSettings));
}

/** Rebase only the FX bit. Pending quality/reduction state belongs to its transaction. */
export function rebaseMod3FxPolicy(map, visual, desired, { invalidate, elapsed = 0 } = {}) {
  if (!visual || visual.disposed) return;
  const enabled = environmentFxEnabled(desired);
  const changed = visual.fxPolicyEnabled !== enabled;
  visual.renderSettings = Object.freeze({ ...visual.renderSettings, modEnvironmentFxEnabled: enabled });
  visual.fxPolicyRevision = Number(map.fxPolicyRevision) || 0;
  if (visual.transactionState) visual.transactionState.renderSettings = visual.renderSettings;
  if (changed) {
    visual.particles?.reset();
    visual.animationSystem?.clear();
    visual.animationEpoch = elapsed;
    visual.environmentSourceCache = null;
    invalidate?.(map, visual);
  }
  visual.fxPolicyEnabled = enabled;
}

export function publishMod3FxPolicy(map, desired, options) {
  if (!map?.mod3) return;
  map.fxPolicyRevision = (Number(map.fxPolicyRevision) || 0) + 1;
  for (const visual of new Set([map.mod3Visual, map.mod3VisualPending])) {
    rebaseMod3FxPolicy(map, visual, desired, options);
  }
}
