// Both committed commands and auditioned drafts accept the active surface's
// bands alias; storage keeps graphic and parametric bands independently.
export function mergeMusicSettings(current, patch) {
  const eq = { ...current.eq, ...patch.eq };
  if (Array.isArray(patch.eq?.bands)) {
    const surface = eq.mode === "parametric" ? "parametric" : "graphic";
    eq[surface] = { ...eq[surface], bands: patch.eq.bands };
  }
  return {
    ...current, ...patch, eq,
    deEsser: { ...current.deEsser, ...patch.deEsser },
    limiter: { ...current.limiter, ...patch.limiter },
    normalization: { ...current.normalization, ...patch.normalization },
    leveler: { ...current.leveler, ...patch.leveler }
  };
}

export const EFFECT_SECTIONS = Object.freeze(["eq", "deEsser", "limiter", "normalization", "leveler"]);

function freezeTree(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(freezeTree);
    Object.freeze(value);
  }
  return value;
}

export function musicEffectsSnapshot(settings) {
  const effects = { effectsVersion: settings.effectsVersion };
  for (const section of EFFECT_SECTIONS) effects[section] = settings[section];
  return freezeTree(structuredClone(effects));
}
