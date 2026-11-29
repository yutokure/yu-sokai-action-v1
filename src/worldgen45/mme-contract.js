// Shared by the B1 compiler and the browser-side MME runtime. Keep these
// execution ceilings in one place so both sides enforce the same contract.
export const MME_EXECUTION_LIMITS = Object.freeze({
  maxLocalSources: 16,
  maxPatches: 8,
  maxPatchCells: 256,
  maxTotalPatchCells: 2048,
  minPatchDimension: 3,
  maxPipelineCells: 4096
});

// Additive MME adapter contract; these are permissions, never MapFragment data.
export const MME_LOCAL_EDIT_MASK_VERSION = "mme-local-edit-mask-v1";
export const MME_LOCAL_EDIT_CHANNELS = Object.freeze(["collision", "material", "object", "decoration"]);

export function validateMMELocalEditMask(policy, bounds) {
  if (!Object.hasOwn(policy || {}, "editMask")) return null;
  if (Object.keys(policy).length !== 3 || !["geography", "local-source"].includes(policy.collisionAuthority)
    || !Number.isSafeInteger(policy.maxPatchCells) || policy.maxPatchCells < bounds?.width * bounds?.height
    || policy.maxPatchCells > MME_EXECUTION_LIMITS.maxPatchCells) throw new TypeError("MME editMask policy must declare bounded collisionAuthority and maxPatchCells");
  const mask = policy.editMask;
  const keys = ["schemaVersion", ...MME_LOCAL_EDIT_CHANNELS];
  if (!isPlainObject(mask) || Object.keys(mask).length !== keys.length
    || keys.some(key => !Object.hasOwn(mask, key)) || mask.schemaVersion !== MME_LOCAL_EDIT_MASK_VERSION) {
    throw new TypeError("MME editMask requires an explicit version and exactly four channels");
  }
  const area = bounds?.width * bounds?.height;
  if (!Number.isSafeInteger(area) || area < 9 || area > MME_EXECUTION_LIMITS.maxPatchCells) {
    throw new RangeError("MME editMask rectangle exceeds patch area budget");
  }
  for (const channel of MME_LOCAL_EDIT_CHANNELS) {
    const values = mask[channel];
    if (!Array.isArray(values) || values.length !== area) throw new TypeError(`MME editMask.${channel} area mismatch`);
    for (let i = 0; i < area; i++) {
      if (!Object.hasOwn(values, i) || (values[i] !== 0 && values[i] !== 1)) throw new TypeError(`MME editMask.${channel} must contain only binary permissions`);
      const x = i % bounds.width, y = Math.floor(i / bounds.width);
      if (values[i] && (x === 0 || y === 0 || x === bounds.width - 1 || y === bounds.height - 1)) {
        const error = new TypeError("MME editMask violates one-cell seam guard");
        error.code = "E_EDIT_MASK_SEAM";
        throw error;
      }
      if (channel === "collision" && values[i] && policy.collisionAuthority !== "local-source") {
        throw new TypeError("MME editMask collision requires local-source authority");
      }
    }
  }
  return mask;
}

// Called before hydration's resolved fast path as well as by the Compiler.
export function validateMMELocalEditContracts(sources) {
  if (!Array.isArray(sources) || sources.length > MME_EXECUTION_LIMITS.maxLocalSources) throw new TypeError("MME editMask source budget exceeded");
  if (!sources.some(source => Object.hasOwn(source.patchPolicy || {}, "editMask"))) return;
  let cells = 0, patches = 0;
  for (const source of sources) {
    const bounds = source.scope?.bounds;
    if (Object.hasOwn(source.patchPolicy || {}, "editMask")) validateMMELocalEditMask(source.patchPolicy, bounds);
    if (!bounds) continue;
    const { x, y, width, height } = bounds, area = width * height;
    if (![x, y, width, height, x + width, y + height, area].every(Number.isSafeInteger)
      || width < 3 || height < 3 || area > MME_EXECUTION_LIMITS.maxPatchCells) throw new RangeError("MME editMask patch rectangle invalid/budget exceeded");
    cells += area; patches++;
  }
  if (patches > MME_EXECUTION_LIMITS.maxPatches || cells > MME_EXECUTION_LIMITS.maxTotalPatchCells) throw new RangeError("MME editMask total patch budget exceeded");
  // Mixed contracts cannot silently grant v1's inferred claims new semantics.
  for (let a = 0; a < sources.length; a++) for (let b = a + 1; b < sources.length; b++) {
    const p = sources[a], q = sources[b], pb = p.scope?.bounds, qb = q.scope?.bounds;
    const pm = p.patchPolicy?.editMask, qm = q.patchPolicy?.editMask;
    if (!pb || !qb || (!pm && !qm)) continue;
    const left = Math.max(pb.x, qb.x), top = Math.max(pb.y, qb.y);
    const right = Math.min(pb.x + pb.width, qb.x + qb.width), bottom = Math.min(pb.y + pb.height, qb.y + qb.height);
    if (left >= right || top >= bottom) continue;
    if (!pm || !qm) throw new TypeError("MME mixed legacy/editMask patch rectangles overlap");
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const pi = (y - pb.y) * pb.width + x - pb.x, qi = (y - qb.y) * qb.width + x - qb.x;
      for (const channel of MME_LOCAL_EDIT_CHANNELS) if (pm[channel][pi] && qm[channel][qi]) {
        throw new TypeError(`MME editMask ${channel} claims overlap at ${x},${y}`);
      }
    }
  }
}

const SHA256_ROUND_CONSTANTS = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const SHA256_INITIAL_STATE = Object.freeze([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// JSON-compatible canonical form: arrays keep order, object keys use JS's
// UTF-16 lexical ordering, and scalar values use ECMAScript JSON encoding.
export function canonicalMMESerialize(value) {
  const active = new Set();
  const serialize = (item, path) => {
    if (item === null) return "null";
    if (typeof item === "string" || typeof item === "boolean") return JSON.stringify(item);
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new TypeError(`${path} must contain only finite JSON numbers`);
      return JSON.stringify(item);
    }
    if (typeof item !== "object") throw new TypeError(`${path} must contain only JSON values`);
    if (active.has(item)) throw new TypeError(`${path} contains a cycle`);
    if (!Array.isArray(item) && !isPlainObject(item)) throw new TypeError(`${path} must contain only plain JSON objects`);
    if (Object.getOwnPropertySymbols(item).length) throw new TypeError(`${path} must not contain symbol properties`);

    active.add(item);
    let result;
    if (Array.isArray(item)) {
      const values = [];
      for (let index = 0; index < item.length; index++) {
        if (!Object.hasOwn(item, index)) throw new TypeError(`${path}[${index}] must not be an array hole`);
        values.push(serialize(item[index], `${path}[${index}]`));
      }
      result = `[${values.join(",")}]`;
    } else {
      const entries = [];
      for (const key of Object.keys(item).sort()) {
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new TypeError(`${path}.${key} must be a data property`);
        entries.push(`${JSON.stringify(key)}:${serialize(descriptor.value, `${path}.${key}`)}`);
      }
      result = `{${entries.join(",")}}`;
    }
    active.delete(item);
    return result;
  };
  return serialize(value, "$mme");
}

const canonicalUtf8Encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;
function utf8Bytes(value) {
  if (canonicalUtf8Encoder) return canonicalUtf8Encoder.encode(value);
  const bytes = [];
  for (let index = 0; index < value.length; index++) {
    let codePoint = value.charCodeAt(index);
    if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + next - 0xdc00;
        index += 1;
      } else {
        codePoint = 0xfffd;
      }
    } else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
      codePoint = 0xfffd;
    }

    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >>> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(0xe0 | (codePoint >>> 12), 0x80 | ((codePoint >>> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
    } else {
      bytes.push(0xf0 | (codePoint >>> 18), 0x80 | ((codePoint >>> 12) & 0x3f),
        0x80 | ((codePoint >>> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
    }
  }
  return bytes;
}

function rotateRight(value, count) {
  return (value >>> count) | (value << (32 - count));
}

// Synchronous, dependency-free SHA-256 for Node and browsers. Input is UTF-8.
// Exact input text is the complete cache key; it binds every source/ABI/seed/
// bound/dependency byte supplied by each caller. Never cache a partial digest.
// At most 32 strings / 2 MiB of UTF-16 text; larger inputs bypass the cache.
const shaTextCache = new Map();
let shaTextCacheBytes = 0;
export function mmeSha256Hex(value) {
  if (typeof value !== "string") throw new TypeError("mmeSha256Hex expects a string");
  const cached = shaTextCache.get(value);
  if (cached !== undefined) return cached;
  const bytes = utf8Bytes(value);
  const bitLength = bytes.length * 8;
  if (!Number.isSafeInteger(bitLength)) throw new RangeError("SHA-256 input is too large");
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const highBits = Math.floor(bitLength / 0x1_0000_0000);
  const lowBits = bitLength >>> 0;
  const end = paddedLength - 8;
  padded[end] = highBits >>> 24;
  padded[end + 1] = highBits >>> 16;
  padded[end + 2] = highBits >>> 8;
  padded[end + 3] = highBits;
  padded[end + 4] = lowBits >>> 24;
  padded[end + 5] = lowBits >>> 16;
  padded[end + 6] = lowBits >>> 8;
  padded[end + 7] = lowBits;

  const state = Uint32Array.from(SHA256_INITIAL_STATE);
  const words = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index++) {
      const cursor = offset + index * 4;
      words[index] = ((padded[cursor] << 24) | (padded[cursor + 1] << 16)
        | (padded[cursor + 2] << 8) | padded[cursor + 3]) >>> 0;
    }
    for (let index = 16; index < 64; index++) {
      const x = words[index - 15];
      const y = words[index - 2];
      const sigma0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ (x >>> 3);
      const sigma1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ (y >>> 10);
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0;
    }

    let a = state[0];
    let b = state[1];
    let c = state[2];
    let d = state[3];
    let e = state[4];
    let f = state[5];
    let g = state[6];
    let h = state[7];
    for (let index = 0; index < 64; index++) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = (e & f) ^ (~e & g);
      const temp1 = (h + sum1 + choose + SHA256_ROUND_CONSTANTS[index] + words[index]) >>> 0;
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (sum0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    state[0] = (state[0] + a) >>> 0;
    state[1] = (state[1] + b) >>> 0;
    state[2] = (state[2] + c) >>> 0;
    state[3] = (state[3] + d) >>> 0;
    state[4] = (state[4] + e) >>> 0;
    state[5] = (state[5] + f) >>> 0;
    state[6] = (state[6] + g) >>> 0;
    state[7] = (state[7] + h) >>> 0;
  }
  const result = [...state].map(word => word.toString(16).padStart(8, "0")).join("");
  const retainedBytes = value.length * 2;
  if (retainedBytes <= 512 * 1024) {
    while (shaTextCache.size && (shaTextCache.size >= 32 || shaTextCacheBytes + retainedBytes > 2 * 1024 * 1024)) {
      const key = shaTextCache.keys().next().value;
      shaTextCache.delete(key); shaTextCacheBytes -= key.length * 2;
    }
    shaTextCache.set(value, result); shaTextCacheBytes += retainedBytes;
  }
  return result;
}

// The compiled descriptor digest covers the complete descriptor. Its digest
// lives in artifact provenance, outside the descriptor, so it is not recursive.
export function compiledDescriptorSha256(descriptor) {
  return mmeSha256Hex(canonicalMMESerialize(descriptor));
}

// selectionKey is the sole selection-plan field excluded from its own digest.
export function selectionKeySha256(selectionPlan) {
  if (!isPlainObject(selectionPlan)) throw new TypeError("selection plan must be a plain object");
  const payload = Object.fromEntries(Object.entries(selectionPlan).filter(([key]) => key !== "selectionKey"));
  return mmeSha256Hex(canonicalMMESerialize(payload));
}
