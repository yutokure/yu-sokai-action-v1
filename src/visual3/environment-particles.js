import { combineSeed, createDeterministicRng } from "../mods3/hash.js";
import { particleBudget, particleDensityMultiplier } from "./visual-scene.js";

const DEFAULT_PARTICLE_OPACITY = Object.freeze({ start: 0, middle: 0.8, end: 0 });

function range(value, rng, fallback = 0) {
  if (Array.isArray(value)) {
    const minimum = Number(value[0]) || 0;
    const maximum = Number(value[1]) || minimum;
    return minimum + (maximum - minimum) * rng();
  }
  if (value && typeof value === "object") {
    const minimum = Number(value.min) || 0;
    const maximum = Number(value.max) || minimum;
    return minimum + (maximum - minimum) * rng();
  }
  return Number(value) || fallback;
}

function inside(point, viewport, margin = 32) {
  return point.x >= viewport.x - margin && point.y >= viewport.y - margin && point.x <= viewport.x + viewport.width + margin && point.y <= viewport.y + viewport.height + margin;
}

function referenceMatches(allowed, candidates) {
  if (!Array.isArray(allowed) || !allowed.length) return true;
  const values = (Array.isArray(candidates) ? candidates : [candidates]).filter(value => value !== undefined && value !== null).map(String);
  return allowed.some(reference => values.some(value => String(reference) === value || String(reference).endsWith(`:${value}`) || value.endsWith(`:${reference}`)));
}

export function matchesPropParticleEmitter(emitter, source) {
  return referenceMatches(emitter.props, [source?.prop, source?.propId]);
}

export function particleEmitterHasVisibleOutput(emitter) {
  const { start = 0, middle = DEFAULT_PARTICLE_OPACITY.middle, end = 0 } = emitter.opacity ?? {};
  return emitter.rate > 0 && (start > 0 || middle > 0 || end > 0);
}

function emitterSources(emitter, sources) {
  return sources.filter(source => {
    if (source.space !== emitter.space) return false;
    if (emitter.space === "biome" && !referenceMatches(emitter.biomes, [source.biome, source.biomeId])) return false;
    if (emitter.space === "tile" && !referenceMatches(emitter.materials, [source.material, source.materialId])) return false;
    if (emitter.space === "prop" && !matchesPropParticleEmitter(emitter, source)) return false;
    return !source.emitter || source.emitter === emitter.id || String(source.emitter).endsWith(`:${emitter.id}`) || emitter.id.endsWith(`:${source.emitter}`);
  });
}

export class EnvironmentParticleSystem3 {
  constructor({ seed = 1, touch = false, lowEffects = false, density = "medium" } = {}) {
    this.seed = Number(seed) >>> 0;
    this.touch = touch;
    this.lowEffects = lowEffects;
    this.density = density;
    this.emitters = new Map();
    this.particles = [];
    this.elapsed = 0;
    this.sourceInput = null;
    this.emitterSourceCache = new Map();
  }

  register(emitter) {
    if (this.emitters.size >= 32) throw new Error("環境particle emitterは32件以下です");
    const id = String(emitter?.id || "");
    if (!id || this.emitters.has(id)) throw new Error(`particle emitter IDが不正または重複しています: ${id}`);
    this.emitters.set(id, {
      ...emitter,
      accumulator: 0,
      emitted: 0,
      rng: createDeterministicRng(combineSeed(this.seed, id))
    });
    this.sourceInput = null;
    this.emitterSourceCache.clear();
    return id;
  }

  update(delta, { viewport, sources = [], emitterWeights = {}, heldSourceEntityIds = null } = {}) {
    const dt = Math.max(0, Math.min(.1, Number(delta) || 0));
    if (!viewport || dt <= 0) return;
    this.elapsed += dt;
    const budget = particleBudget({ touch: this.touch, lowEffects: this.lowEffects, density: this.density });
    const density = particleDensityMultiplier(this.density);
    if (this.sourceInput !== sources) {
      this.sourceInput = sources;
      this.emitterSourceCache = new Map([...this.emitters.values()].map(emitter => [
        emitter.id,
        emitterSources(emitter, sources).slice(0, emitter.space === "prop" ? 64 : 2048)
      ]));
    }
    const aliveByEmitter = new Map();
    for (const particle of this.particles) aliveByEmitter.set(particle.emitter, (aliveByEmitter.get(particle.emitter) || 0) + 1);
    for (const emitter of this.emitters.values()) {
      if (this.particles.length >= budget) break;
      const sceneWeight = Math.max(0, Math.min(1, Number(emitterWeights[emitter.id] ?? emitterWeights[emitter.localId] ?? 1) || 0));
      const localSources = this.emitterSourceCache.get(emitter.id) || [];
      emitter.accumulator += Math.max(0, Number(emitter.rate) || 0) * density * sceneWeight * dt;
      const alive = aliveByEmitter.get(emitter.id) || 0;
      let count = Math.min(Math.floor(emitter.accumulator), Math.max(0, (Number(emitter.maxAlive) || budget) - alive), budget - this.particles.length);
      emitter.accumulator -= count;
      while (count-- > 0) {
        if (["biome", "tile", "edge", "prop"].includes(emitter.space) && !localSources.length) continue;
        const source = localSources.length ? localSources[emitter.emitted++ % localSources.length] : null;
        const x = source?.x ?? viewport.x + emitter.rng() * viewport.width;
        const y = source?.y ?? viewport.y + emitter.rng() * viewport.height;
        if (!inside({ x, y }, viewport, 0) && !["world", "edge", "tile", "biome", "prop"].includes(emitter.space)) continue;
        const lifetime = Math.max(.05, range(emitter.lifetime, emitter.rng, 1));
        this.particles.push({
          emitter: emitter.id,
          space: emitter.space,
          ...(source?.sourceEntityId != null && { sourceEntityId: source.sourceEntityId }),
          x,
          y,
          vx: range(emitter.velocity?.x, emitter.rng),
          vy: range(emitter.velocity?.y, emitter.rng),
          size: Math.max(0, range(emitter.size, emitter.rng, 2)),
          age: 0,
          lifetime,
          opacity: emitter.opacity || DEFAULT_PARTICLE_OPACITY,
          texture: emitter.texture || null,
          blendMode: emitter.blendMode || "source-over",
          foreground: emitter.space === "foreground"
        });
      }
    }
    this.particles = this.particles.filter(particle => {
      if (particle.sourceEntityId != null && heldSourceEntityIds?.has(particle.sourceEntityId)) return true;
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      return particle.age < particle.lifetime && inside(particle, viewport);
    });
    if (this.particles.length > budget) this.particles.splice(0, this.particles.length - budget);
  }

  visible(viewport, offset = null) {
    const visible = [];
    for (const source of this.particles) {
      const shift = offset?.(source);
      const particle = shift ? { ...source, x: source.x + shift.x, y: source.y + shift.y } : source;
      if (!inside(particle, viewport)) continue;
      const t = particle.age / particle.lifetime;
      const middle = Number(particle.opacity.middle ?? DEFAULT_PARTICLE_OPACITY.middle);
      const opacity = t < .5
        ? Number(particle.opacity.start || 0) + (middle - Number(particle.opacity.start || 0)) * t * 2
        : middle + (Number(particle.opacity.end || 0) - middle) * (t - .5) * 2;
      visible.push({ ...particle, opacity: Math.max(0, Math.min(particle.foreground ? .45 : 1, opacity)) });
    }
    return visible;
  }

  metrics() {
    return { emitters: this.emitters.size, particles: this.particles.length, budget: particleBudget({ touch: this.touch, lowEffects: this.lowEffects, density: this.density }) };
  }

  reset() {
    this.particles.length = 0;
    this.elapsed = 0;
    this.sourceInput = null;
    this.emitterSourceCache.clear();
    for (const emitter of this.emitters.values()) {
      emitter.accumulator = 0;
      emitter.emitted = 0;
      emitter.rng = createDeterministicRng(combineSeed(this.seed, emitter.id));
    }
  }

  dispose() {
    this.reset();
    this.emitters.clear();
  }
}
