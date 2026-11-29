import { hashText32 } from "../mods3/hash.js";

function unit(value) {
  return (value >>> 0) / 0x100000000;
}

// Narrow, resource-scoped generation ABI. Missing means the exact historic
// lattice; selecting this ABI changes content and is part of resource identity.
export const NOISE_ABI_V2 = 'mme-noise-v2';
export function normalizeNoiseABI(value) {
  if (value !== undefined && value !== NOISE_ABI_V2) throw new TypeError('Unsupported noise ABI');
  return value;
}
function avalanche(value) {
  let hash = value >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export function hashUnitV2(seed, x, y, salt = '') {
  // Structured fields prevent delimiter aliases. Integer signed coordinates,
  // seed and salt are all bound before the final avalanche mixes every bit.
  return unit(avalanche(hashText32(JSON.stringify([String(seed), String(salt), Math.floor(x), Math.floor(y)]))));
}

export function valueNoise2dV2(seed, x, y, salt = 'value') {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = smoothstep(x - x0), ty = smoothstep(y - y0);
  return lerp(lerp(hashUnitV2(seed, x0, y0, salt), hashUnitV2(seed, x0 + 1, y0, salt), tx),
    lerp(hashUnitV2(seed, x0, y0 + 1, salt), hashUnitV2(seed, x0 + 1, y0 + 1, salt), tx), ty);
}

export function noiseFunctions(noiseABI) {
  normalizeNoiseABI(noiseABI);
  return noiseABI === NOISE_ABI_V2 ? successorNoise : legacyNoise;
}

export function hashUnit(seed, x, y, salt = "") {
  return unit(hashText32(`${String(seed)}:${String(salt)}:${Math.floor(x)}:${Math.floor(y)}`));
}

function smoothstep(value) {
  return value * value * (3 - 2 * value);
}

function lerp(left, right, amount) {
  return left + (right - left) * amount;
}

function hashLattice(prefixState, x, y) {
  return unit(hashText32(`${x}:${y}`, prefixState));
}

export function valueNoise2d(seed, x, y, salt = "value") {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smoothstep(x - x0);
  const ty = smoothstep(y - y0);
  const finalizedPrefix = hashText32(`${String(seed)}:${String(salt)}:`);
  // The final xor-shift is its own inverse: recover the unfinalized FNV state.
  const prefixState = (finalizedPrefix ^ (finalizedPrefix >>> 16)) >>> 0;
  const top = lerp(
    hashLattice(prefixState, x0, y0),
    hashLattice(prefixState, x0 + 1, y0),
    tx
  );
  const bottom = lerp(
    hashLattice(prefixState, x0, y0 + 1),
    hashLattice(prefixState, x0 + 1, y0 + 1),
    tx
  );
  return lerp(top, bottom, ty);
}

export function fractalNoise2d(seed, x, y, {
  octaves = 4,
  frequency = 0.04,
  lacunarity = 2,
  gain = 0.5,
  salt = "fbm"
} = {}) {
  const octaveCount = Math.max(1, Math.min(16, Math.floor(Number(octaves) || 1)));
  const baseFrequency = Number.isFinite(Number(frequency)) && Number(frequency) > 0 ? Number(frequency) : 0.04;
  const octaveLacunarity = Number.isFinite(Number(lacunarity)) && Number(lacunarity) > 1
    ? Math.min(8, Number(lacunarity))
    : 2;
  const octaveGain = Number.isFinite(Number(gain)) && Number(gain) > 0
    ? Math.min(1, Number(gain))
    : 0.5;
  let amplitude = 1;
  let frequencyValue = baseFrequency;
  let total = 0;
  let weight = 0;
  for (let octave = 0; octave < octaveCount; octave++) {
    total += valueNoise2d(seed, x * frequencyValue, y * frequencyValue, `${salt}:${octave}`) * amplitude;
    weight += amplitude;
    amplitude *= octaveGain;
    frequencyValue *= octaveLacunarity;
  }
  return weight > 0 ? total / weight : 0.5;
}

// A bounded raster repeatedly samples each octave's same lattice corners.
// Reuse the exact legacy FNV prefix, corner values and interpolation order.
export function createLegacyFractalRasterSampler(seed, {
  octaves = 4, frequency = 0.04, lacunarity = 2, gain = 0.5, salt = "fbm"
} = {}) {
  const count = Math.max(1, Math.min(16, Math.floor(Number(octaves) || 1)));
  const frequencyValue = Number(frequency), lacunarityValue = Number(lacunarity), gainValue = Number(gain);
  let scale = Number.isFinite(frequencyValue) && frequencyValue > 0 ? frequencyValue : 0.04;
  const scaleStep = Number.isFinite(lacunarityValue) && lacunarityValue > 1 ? Math.min(8, lacunarityValue) : 2;
  const attenuation = Number.isFinite(gainValue) && gainValue > 0 ? Math.min(1, gainValue) : 0.5;
  const layers = [];
  let amplitude = 1;
  let weight = 0;
  for (let octave = 0; octave < count; octave++) {
    const digest = hashText32(`${String(seed)}:${salt}:${octave}:`);
    const prefix = (digest ^ (digest >>> 16)) >>> 0;
    const rows = new Map();
    let cachedCorners = 0;
    layers.push({ scale, amplitude, corner(x, y) {
      let row = rows.get(y);
      let value = row?.get(x);
      if (value === undefined) {
        value = hashLattice(prefix, x, y);
        if (cachedCorners < 512) {
          if (!row) {
            row = new Map();
            rows.set(y, row);
          }
          row.set(x, value);
          cachedCorners++;
        }
      }
      return value;
    } });
    weight += amplitude;
    amplitude *= attenuation;
    scale *= scaleStep;
  }
  return (x, y) => {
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
}

// The explicit successor changes the lattice only; keep the original hot loop
// byte-identical for old resources and select the ABI at the sampler boundary.
export function fractalNoise2dV2(seed, x, y, {
  octaves = 4,
  frequency = 0.04,
  lacunarity = 2,
  gain = 0.5,
  salt = "fbm"
} = {}) {
  const octaveCount = Math.max(1, Math.min(16, Math.floor(Number(octaves) || 1)));
  const baseFrequency = Number.isFinite(Number(frequency)) && Number(frequency) > 0 ? Number(frequency) : 0.04;
  const octaveLacunarity = Number.isFinite(Number(lacunarity)) && Number(lacunarity) > 1
    ? Math.min(8, Number(lacunarity))
    : 2;
  const octaveGain = Number.isFinite(Number(gain)) && Number(gain) > 0
    ? Math.min(1, Number(gain))
    : 0.5;
  let amplitude = 1;
  let frequencyValue = baseFrequency;
  let total = 0;
  let weight = 0;
  for (let octave = 0; octave < octaveCount; octave++) {
    total += valueNoise2dV2(seed, x * frequencyValue, y * frequencyValue, `${salt}:${octave}`) * amplitude;
    weight += amplitude;
    amplitude *= octaveGain;
    frequencyValue *= octaveLacunarity;
  }
  return weight > 0 ? total / weight : 0.5;
}

export function clamp01(value) {
  return Math.max(0, Math.min(1, Number(value)));
}

const legacyNoise = Object.freeze({ hashUnit, valueNoise2d, fractalNoise2d });
const successorNoise = Object.freeze({ hashUnit: hashUnitV2, valueNoise2d: valueNoise2dV2, fractalNoise2d: fractalNoise2dV2 });
