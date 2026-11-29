import { peekWorldTile } from "./world-read.js";

const DEFAULTS = Object.freeze({
  sampleRadius: 4,
  updateInterval: .25,
  fadeSeconds: 3.5,
  hysteresis: .12,
  maxBlendedScenes: 2
});

function clamp(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(minimum, Math.min(maximum, number)) : fallback;
}

function safeWorldCoordinate(value) {
  let number;
  try {
    number = Number(value);
  } catch {
    return null;
  }
  if (!Number.isFinite(number)) return null;
  const coordinate = Math.floor(number);
  return Number.isSafeInteger(coordinate) ? coordinate : null;
}

export function normalizeAtmosphereSettings(value = {}) {
  return Object.freeze({
    sampleRadius: Math.round(clamp(value.sampleRadius, 1, 16, DEFAULTS.sampleRadius)),
    updateInterval: clamp(value.updateInterval, .05, 5, DEFAULTS.updateInterval),
    fadeSeconds: clamp(value.fadeSeconds, .1, 30, DEFAULTS.fadeSeconds),
    hysteresis: clamp(value.hysteresis, 0, .5, DEFAULTS.hysteresis),
    maxBlendedScenes: Math.round(clamp(value.maxBlendedScenes, 1, 2, DEFAULTS.maxBlendedScenes))
  });
}

export function sampleBiomeWeights(world, position, settingsValue = {}, previousIds = []) {
  const source = world?.worldMap || world;
  if (typeof source?.peekTileAt !== "function" && typeof source?.tileAt !== "function") return Object.freeze({});
  const settings = normalizeAtmosphereSettings(settingsValue);
  const centerX = safeWorldCoordinate(position?.x ?? 0);
  const centerY = safeWorldCoordinate(position?.y ?? 0);
  if (centerX === null || centerY === null) return Object.freeze({});
  const totals = new Map();
  for (let dy = -settings.sampleRadius; dy <= settings.sampleRadius; dy++) {
    for (let dx = -settings.sampleRadius; dx <= settings.sampleRadius; dx++) {
      const distance = Math.hypot(dx, dy);
      if (distance > settings.sampleRadius) continue;
      const sampleX = centerX + dx;
      const sampleY = centerY + dy;
      if (!Number.isSafeInteger(sampleX) || !Number.isSafeInteger(sampleY)) continue;
      // Appearance-only sampling: a non-materialized sample contributes nothing
      // and never generates (GB-ACCESS-2 / GB-WINDOW-2(a)).
      const sample = peekWorldTile(world, sampleX, sampleY);
      if (!sample) continue;
      const id = String(sample.biome ?? 0);
      const weight = 1 - distance / (settings.sampleRadius + 1);
      totals.set(id, (totals.get(id) || 0) + weight);
    }
  }
  const previous = new Set(previousIds.map(String));
  const ranked = [...totals].sort((left, right) => {
    const leftScore = left[1] * (previous.has(left[0]) ? 1 + settings.hysteresis : 1);
    const rightScore = right[1] * (previous.has(right[0]) ? 1 + settings.hysteresis : 1);
    return rightScore - leftScore || left[0].localeCompare(right[0]);
  }).slice(0, settings.maxBlendedScenes);
  const sum = ranked.reduce((total, row) => total + row[1], 0) || 1;
  return Object.freeze(Object.fromEntries(ranked.map(([id, weight]) => [id, weight / sum])));
}

export class BiomeAtmosphereController {
  constructor(settings = {}) {
    this.settings = normalizeAtmosphereSettings(settings);
    this.elapsed = this.settings.updateInterval;
    this.current = {};
    this.target = {};
  }

  reset() {
    this.elapsed = this.settings.updateInterval;
    this.current = {};
    this.target = {};
  }

  update(delta, world, position) {
    const dt = Math.max(0, Math.min(1, Number(delta) || 0));
    this.elapsed += dt;
    if (this.elapsed >= this.settings.updateInterval) {
      this.elapsed = this.elapsed % this.settings.updateInterval;
      this.target = sampleBiomeWeights(world, position, this.settings, Object.keys(this.target));
    }
    const ids = new Set([...Object.keys(this.current), ...Object.keys(this.target)]);
    const amount = Math.min(1, dt / this.settings.fadeSeconds);
    const next = {};
    for (const id of ids) {
      const weight = (this.current[id] || 0) + ((this.target[id] || 0) - (this.current[id] || 0)) * amount;
      if (weight > .001) next[id] = weight;
    }
    const sum = Object.values(next).reduce((total, weight) => total + weight, 0) || 1;
    this.current = Object.freeze(Object.fromEntries(Object.entries(next).map(([id, weight]) => [id, weight / sum])));
    return this.current;
  }
}
