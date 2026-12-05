// Scoped sampling hash for the fantasy feature (Voronoi/cellular) nodes.
//
// `nearestFeature()` evaluates the same nine lattice cells for every output
// cell, and `hash01()` rebuilds four FNV string hashes per call through
// `combineSeed()`. Profiling the shipped Fantasy Realms generator showed that
// this hash chain was ~38% of world generation CPU. A per-field sampler memoizes
// the pure `(seed, cellX, cellY, salt) -> [0,1]` value, so the output is
// bit-identical while repeated lattice cells are computed once.
//
// The cache is scoped to one field evaluation (one sampler instance) and its
// size is bounded; clearing it only discards cache, never changes a value.
import { combineSeed } from "../mods3/hash.js";

export const SAMPLING_CACHE_LIMIT = 65_536;

/** The historic value: the exact `hash01` formula used by nearestFeature. */
export function nearestFeatureHash01(seed, x, y, salt = 0) {
  return combineSeed(seed, Math.floor(x), Math.floor(y), salt) / 4294967295;
}

/**
 * Build a memoizing sampler for one generation field.
 * The returned function has the same numeric result as calling
 * `nearestFeatureHash01(seed, x, y, salt)` for the same arguments.
 */
export function createNearestFeatureSampler(seed) {
  const cache = new Map();
  return function sampleFeatureHash(x, y, salt = 0) {
    const cellX = Math.floor(x);
    const cellY = Math.floor(y);
    const key = cellX + ":" + cellY + ":" + String(salt);
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const value = combineSeed(seed, cellX, cellY, salt) / 4294967295;
    if (cache.size >= SAMPLING_CACHE_LIMIT) cache.clear();
    cache.set(key, value);
    return value;
  };
}
