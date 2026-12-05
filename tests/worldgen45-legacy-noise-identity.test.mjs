// v1.1.0 DSR-12 PERF-03: pin the exact historic values of the legacy
// (non-V2) WorldGen45 value noise.
//
// DSR-12 trial 1 memoized the FNV prefix and lattice corner hashes and measured
// a +47% MME generation regression, so it was rolled back. This file stays as
// the generation-identity regression the measurement depended on: if the legacy
// noise path is ever optimised again, any sampled-value drift fails here before
// it can change a generated world.
import test from "node:test";
import assert from "node:assert/strict";
import { hashText32 } from "../src/mods3/hash.js";
import {
  createLegacyFractalRasterSampler,
  fractalNoise2d,
  valueNoise2d
} from "../src/worldgen45/procedural-noise.js";

function unit(value) {
  return (value >>> 0) / 0x100000000;
}

function smoothstep(value) {
  return value * value * (3 - 2 * value);
}

function lerp(left, right, amount) {
  return left + (right - left) * amount;
}

// Exact pre-memoisation implementation (kept as the reference).
function referencePrefixState(seed, salt) {
  const finalized = hashText32(`${String(seed)}:${String(salt)}:`);
  return (finalized ^ (finalized >>> 16)) >>> 0;
}

function referenceLattice(prefixState, x, y) {
  return unit(hashText32(`${x}:${y}`, prefixState));
}

function referenceValueNoise2d(seed, x, y, salt = "value") {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smoothstep(x - x0);
  const ty = smoothstep(y - y0);
  const prefixState = referencePrefixState(seed, salt);
  const top = lerp(referenceLattice(prefixState, x0, y0), referenceLattice(prefixState, x0 + 1, y0), tx);
  const bottom = lerp(referenceLattice(prefixState, x0, y0 + 1), referenceLattice(prefixState, x0 + 1, y0 + 1), tx);
  return lerp(top, bottom, ty);
}

function referenceFractalNoise2d(seed, x, y, {
  octaves = 4, frequency = 0.04, lacunarity = 2, gain = 0.5, salt = "fbm"
} = {}) {
  const octaveCount = Math.max(1, Math.min(16, Math.floor(Number(octaves) || 1)));
  const baseFrequency = Number.isFinite(Number(frequency)) && Number(frequency) > 0 ? Number(frequency) : 0.04;
  const octaveLacunarity = Number.isFinite(Number(lacunarity)) && Number(lacunarity) > 1 ? Math.min(8, Number(lacunarity)) : 2;
  const octaveGain = Number.isFinite(Number(gain)) && Number(gain) > 0 ? Math.min(1, Number(gain)) : 0.5;
  let amplitude = 1;
  let frequencyValue = baseFrequency;
  let total = 0;
  let weight = 0;
  for (let octave = 0; octave < octaveCount; octave++) {
    total += referenceValueNoise2d(seed, x * frequencyValue, y * frequencyValue, `${salt}:${octave}`) * amplitude;
    weight += amplitude;
    amplitude *= octaveGain;
    frequencyValue *= octaveLacunarity;
  }
  return weight > 0 ? total / weight : 0.5;
}

const SEEDS = [0, 1, 20260921, 0xffffffff];
const SALTS = ["value", "fbm:0", "fbm:3", "g-noise-islands-detail", "e5-value", ""];
const COORDS = [-13.7, -3.21, -0.5, 0, 0.25, 1, 4.9, 17.31, 120.75, 4096];

test("WORLDGEN45 legacy valueNoise2d keeps the historic sample values", () => {
  for (const seed of SEEDS) {
    for (const salt of SALTS) {
      for (const x of COORDS) {
        for (const y of COORDS) {
          assert.equal(valueNoise2d(seed, x, y, salt), referenceValueNoise2d(seed, x, y, salt),
            `seed ${seed} salt ${salt} (${x},${y})`);
        }
      }
      // A repeated sample (the hot path) must stay identical.
      assert.equal(valueNoise2d(seed, 4.9, 17.31, salt), referenceValueNoise2d(seed, 4.9, 17.31, salt));
    }
  }
});

test("WORLDGEN45 legacy fractalNoise2d keeps the historic sample values across octaves", () => {
  const configs = [
    {},
    { octaves: 1, frequency: 0.2, salt: "raw" },
    { octaves: 6, frequency: 0.013, lacunarity: 2.3, gain: 0.63, salt: "terrain" },
    { octaves: 3, frequency: 1 / 96, lacunarity: 4, gain: 0.4, salt: "continental" }
  ];
  for (const seed of [0, 20260921, 0x9e3779b9]) {
    for (const config of configs) {
      for (const x of COORDS) {
        for (const y of COORDS) {
          assert.equal(fractalNoise2d(seed, x, y, config), referenceFractalNoise2d(seed, x, y, config),
            `seed ${seed} ${JSON.stringify(config)} (${x},${y})`);
        }
      }
    }
  }
});

test("WORLDGEN45 legacy fractal raster sampler keeps the historic raster values", () => {
  const configs = [
    { octaves: 4, frequency: 0.04, lacunarity: 2, gain: 0.5, salt: "fbm" },
    { octaves: 2, frequency: 0.1, lacunarity: 3, gain: 0.7, salt: "island" }
  ];
  for (const seed of [0, 20260921]) {
    for (const config of configs) {
      // Reference copy of the pre-memoisation raster sampler.
      const count = Math.max(1, Math.min(16, Math.floor(Number(config.octaves) || 1)));
      let scale = Number.isFinite(config.frequency) && config.frequency > 0 ? config.frequency : 0.04;
      const scaleStep = Number.isFinite(config.lacunarity) && config.lacunarity > 1 ? Math.min(8, config.lacunarity) : 2;
      const attenuation = Number.isFinite(config.gain) && config.gain > 0 ? Math.min(1, config.gain) : 0.5;
      const layers = [];
      let amplitude = 1;
      let weight = 0;
      for (let octave = 0; octave < count; octave++) {
        const digest = hashText32(`${String(seed)}:${config.salt}:${octave}:`);
        const prefix = (digest ^ (digest >>> 16)) >>> 0;
        layers.push({ scale, amplitude, corner: (x, y) => referenceLattice(prefix, x, y) });
        weight += amplitude;
        amplitude *= attenuation;
        scale *= scaleStep;
      }
      const reference = (x, y) => {
        let total = 0;
        for (const layer of layers) {
          const sx = x * layer.scale, sy = y * layer.scale;
          const x0 = Math.floor(sx), y0 = Math.floor(sy);
          const tx = smoothstep(sx - x0), ty = smoothstep(sy - y0);
          const top = lerp(layer.corner(x0, y0), layer.corner(x0 + 1, y0), tx);
          const bottom = lerp(layer.corner(x0, y0 + 1), layer.corner(x0 + 1, y0 + 1), tx);
          total += lerp(top, bottom, ty) * layer.amplitude;
        }
        return total / weight;
      };
      const sample = createLegacyFractalRasterSampler(seed, config);
      for (let y = 0; y < 12; y++) {
        for (let x = 0; x < 12; x++) {
          const px = x * 7.3 - 11.5;
          const py = y * 5.9 + 2.25;
          assert.equal(sample(px, py), reference(px, py), `seed ${seed} ${JSON.stringify(config)} (${px},${py})`);
        }
      }
    }
  }
});
