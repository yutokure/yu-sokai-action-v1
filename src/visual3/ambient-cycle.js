function clamp(value, minimum, maximum, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

export function normalizeAmbientCycle3(definition = {}) {
  return Object.freeze({
    seconds: clamp(definition.seconds, 90, 180, 120),
    volumeVariance: clamp(definition.volumeVariance, 0, .25, .08),
    particleRateVariance: clamp(definition.particleRateVariance, 0, .4, .15),
    fogVariance: clamp(definition.fogVariance, 0, .2, .05),
    ambientLightVariance: clamp(definition.ambientLightVariance, 0, .2, .08),
    affectsGameplay: false
  });
}

export class AmbientCycle3 {
  constructor(definition = {}, { seed = 0 } = {}) {
    this.definition = normalizeAmbientCycle3(definition);
    const phaseSeed = (Number(seed) >>> 0) % 104729;
    this.elapsed = phaseSeed / 104729 * this.definition.seconds;
    this.values = Object.freeze({ phase: this.elapsed / this.definition.seconds, volume: 1, particleRate: 1, fog: 1, ambientLight: 1 });
  }

  update(delta) {
    this.elapsed = (this.elapsed + Math.max(0, Math.min(1, Number(delta) || 0))) % this.definition.seconds;
    const phase = this.elapsed / this.definition.seconds;
    const primary = Math.sin(Math.PI * 2 * phase);
    const secondary = Math.sin(Math.PI * 4 * phase + Math.PI * .35);
    this.values = Object.freeze({
      phase,
      volume: 1 + primary * this.definition.volumeVariance,
      particleRate: 1 + secondary * this.definition.particleRateVariance,
      fog: 1 + Math.sin(Math.PI * 2 * phase + Math.PI * .62) * this.definition.fogVariance,
      ambientLight: 1 + Math.sin(Math.PI * 2 * phase - Math.PI * .27) * this.definition.ambientLightVariance
    });
    return this.values;
  }
}
