// Canonical biomeMap encoding for macro-composed worlds (Gate F, WG4-BIOME-01).
//
// The value space is unchanged (WG4-BIOME-01 compatibility clause): value 0
// stays reserved for "no biome", and every real biome encodes as
// 1 + biomeIndex + stride * archetypeIndex with stride derived from the
// declared MOD3 limits (worldRegionArchetypes x worldRegionBiomes), never a
// bare literal at the write site. This module is the single implementation
// allowed to produce those values, and it round-trips them back.

import { MOD3_LIMITS } from '../mods3/constants.js';

export const BIOME_ENCODING_MAX_ARCHETYPES = MOD3_LIMITS.worldRegionArchetypes;
export const BIOME_ENCODING_MAX_BIOMES = MOD3_LIMITS.worldRegionBiomes;
export const BIOME_ENCODING_STRIDE = MOD3_LIMITS.worldRegionArchetypes * MOD3_LIMITS.worldRegionBiomes;
export const BIOME_ENCODING_EMPTY = 0;

function checkedIndex(value, limit, label) {
  const index = Math.floor(Number(value));
  if (!Number.isInteger(index) || index < 0 || index >= limit) {
    throw new Error(label + 'は0以上' + limit + '未満の整数が必要です');
  }
  return index;
}

export function encodeBiomeMapValue(archetypeIndex, biomeIndex) {
  const archetype = checkedIndex(archetypeIndex, BIOME_ENCODING_MAX_ARCHETYPES, 'archetypeIndex');
  const biome = checkedIndex(biomeIndex, BIOME_ENCODING_MAX_BIOMES, 'biomeIndex');
  const value = 1 + biome + BIOME_ENCODING_STRIDE * archetype;
  if (value > 65535) throw new Error('biomeMap値がUint16範囲を超えます');
  return value;
}

export function decodeBiomeMapValue(value) {
  const number = Math.floor(Number(value));
  if (!Number.isInteger(number) || number < 0 || number > 65535) {
    throw new Error('biomeMap値は0以上65535以下の整数が必要です');
  }
  if (number === BIOME_ENCODING_EMPTY) return null;
  const rest = number - 1;
  const archetypeIndex = Math.floor(rest / BIOME_ENCODING_STRIDE);
  const biomeIndex = rest - archetypeIndex * BIOME_ENCODING_STRIDE;
  if (archetypeIndex >= BIOME_ENCODING_MAX_ARCHETYPES || biomeIndex >= BIOME_ENCODING_MAX_BIOMES) {
    throw new Error('biomeMap値が宣言上限を超えています: ' + number);
  }
  return Object.freeze({ archetypeIndex, biomeIndex });
}
