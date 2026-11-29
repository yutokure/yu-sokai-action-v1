import { MOD3_LIMITS } from "./mods3/constants.js";
import { WORLD_ACCESS_LIMITS } from "./worldgen3/world-access-limits.js";
import { normalizeWorldgen45Bounds } from "./worldgen45/canonical-window.js";

export const FLOOR_GENERATION_VERSION = "floor-generation-v2";
export const GATE_N_FLOOR_GENERATION_VERSION = "floor-generation-v3";
export const GATE_N_CURRENT_FLOOR_GENERATION_VERSION = "floor-generation-v4";

const GATE_N_V4_RESOURCES = new Set([
  "worldgen45-showcase:world-01-climate-grid",
  "worldgen45-showcase:world-11-island-zonation",
  "worldgen45-showcase:world-13-radial-ecology",
  "worldgen45-showcase:world-17-climate-grid-chunked"
]);

export function currentGateNFloorGenerationVersion(resourceId) {
  return GATE_N_V4_RESOURCES.has(resourceId)
    ? GATE_N_CURRENT_FLOOR_GENERATION_VERSION : GATE_N_FLOOR_GENERATION_VERSION;
}

export function isGateNFloorGenerationVersion(value) {
  return value === GATE_N_FLOOR_GENERATION_VERSION || value === GATE_N_CURRENT_FLOOR_GENERATION_VERSION;
}

// Match the fixed-space declaration validated by MOD3's validateSpace, and
// the gameplay minimum enforced by WG4.5's gameplayBounds.
const FIXED_GENERATOR_MIN_AXIS = 3;
const FIXED_GENERATOR_MAX_AXIS = 1024;
const WORLDGEN45_GAMEPLAY_MIN_AXIS = 6;
const MAX_CHUNK_SIZE = Math.max(...WORLD_ACCESS_LIMITS.chunkSizes);
const MAX_QUERY_RADIUS = 1 + Math.max(...Object.values(WORLD_ACCESS_LIMITS.queryRadius));

function chunkEnvelopeMaxSpan(chunkSize) {
  // At a misaligned origin a request can include the tail of one more chunk.
  return Math.ceil((WORLD_ACCESS_LIMITS.objective.maxSpan + chunkSize - 1) / chunkSize) * chunkSize;
}

function fitsChunkedBounds({ x, y, width, height }) {
  const span = Math.max(width, height);
  if (span < WORLD_ACCESS_LIMITS.objective.minSpan || span > chunkEnvelopeMaxSpan(MAX_CHUNK_SIZE)) return false;
  if (span <= WORLD_ACCESS_LIMITS.objective.maxSpan) return true;
  // An extent larger than the logical span is only published as a complete
  // aligned envelope. The loaded generator supplies its exact chunk size.
  return WORLD_ACCESS_LIMITS.chunkSizes.some(chunkSize => span <= chunkEnvelopeMaxSpan(chunkSize)
    && [x, y, width, height].every(value => value % chunkSize === 0));
}

export function normalizeFloorGenerationBounds(value, variant) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { x, y, width, height } = value;
  if (![x, y, width, height].every(Number.isSafeInteger) || width < 1 || height < 1) return null;
  const bounds = { x, y, width, height };
  if (variant === "gate-n" || variant === "worldgen45") {
    // WG4.5 has its own explicit-window axes, area and coordinate limits.
    if (Math.min(width, height) < WORLDGEN45_GAMEPLAY_MIN_AXIS) return null;
    try {
      return normalizeWorldgen45Bounds(bounds, "$checkpoint.runConfig.floorGeneration.bounds");
    } catch {
      return null;
    }
  }
  if (variant === "authored") {
    if (x !== 0 || y !== 0 || Math.max(width, height) > MOD3_LIMITS.large.fixedMapDimension) return null;
  } else if (variant === "fixed") {
    if (Math.min(width, height) < FIXED_GENERATOR_MIN_AXIS || Math.max(width, height) > FIXED_GENERATOR_MAX_AXIS) return null;
  } else if (variant === "chunked") {
    if (!fitsChunkedBounds(bounds)) return null;
  } else return null;

  if (width * height > WORLD_ACCESS_LIMITS.ensure.maxCells) return null;
  // Leave room for an aligned chunk and the host read/graph padding, in
  // both directions, before any code iterates over an exclusive endpoint.
  const margin = MAX_QUERY_RADIUS + (variant === "chunked" ? MAX_CHUNK_SIZE - 1 : 0);
  if (![x - margin, y - margin, x + width + margin, y + height + margin].every(Number.isSafeInteger)) return null;
  return bounds;
}

function token(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 256;
}

export function normalizeFloorGeneration(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { policyVersion, scope, variant } = value;
  if (policyVersion !== FLOOR_GENERATION_VERSION
    && (!isGateNFloorGenerationVersion(policyVersion) || variant !== "gate-n")) return null;
  const bounds = normalizeFloorGenerationBounds(value.bounds, variant);
  if (!bounds || !scope || typeof scope !== "object" || Array.isArray(scope)
    || !token(scope.generationKey) || !Number.isSafeInteger(scope.seed)
    || !Number.isSafeInteger(scope.floor) || scope.floor < 1
    || (scope.visitId != null && !token(scope.visitId))) return null;
  return {
    policyVersion,
    bounds,
    variant,
    scope: { generationKey: scope.generationKey, seed: scope.seed, floor: scope.floor,
      ...(scope.visitId != null ? { visitId: scope.visitId } : {}) }
  };
}

export function scopedFloorGeneration(value, scope) {
  const policy = normalizeFloorGeneration(value);
  return policy && policy.scope.generationKey === scope.generationKey
    && policy.scope.seed === scope.seed && policy.scope.floor === scope.floor
    && (policy.scope.visitId ?? null) === (scope.visitId ?? null) ? policy : null;
}

export function sameFloorBounds(left, right) {
  return left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;
}
