// Shared typed tile-map hash contract. This module is pure JavaScript so the
// Node build tools and browser Runtime use the same canonical JSON + SHA-256
// implementation without a Runtime dependency on tools/.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';

export function typedTileMapOutputHash(output) {
  const value = output?.value;
  if (output?.type !== 'tile-map' || !value || typeof value !== 'object'
    || !value.bounds || !Number.isSafeInteger(value.width) || !Number.isSafeInteger(value.height)
    || !(Array.isArray(value.data) || ArrayBuffer.isView(value.data))) {
    throw new TypeError('typed tile-map hash requires type, bounds, dimensions and numeric data');
  }
  // Keep this object shape and field set identical to pipeline-library.mjs's
  // historical typedOutputHash(tile-map) contract.
  return mmeSha256Hex(canonicalMMESerialize({
    type: output.type,
    bounds: value.bounds,
    width: value.width,
    height: value.height,
    data: Array.from(value.data)
  }));
}
