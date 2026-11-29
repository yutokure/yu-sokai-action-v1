export function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
}

const FNV32_OFFSET_BASIS = 2166136261;
const FNV32_PRIME = 16777619;

function assertHashableTypedArray(value) {
  if (!ArrayBuffer.isView(value) || value instanceof DataView) {
    throw new Error("hashTypedArrayにはTypedArrayが必要です");
  }
  return value;
}

/**
 * Host-owned incremental FNV-1a hash state.  updateTypedArray() only creates
 * a byte view over the existing buffer; it never materializes a JavaScript
 * number array copy of the raster.
 */
export function createIncrementalHash32(seed = FNV32_OFFSET_BASIS) {
  let hash = Number(seed) >>> 0;
  const updateByte = byte => {
    hash ^= byte;
    hash = Math.imul(hash, FNV32_PRIME);
  };
  const updateText = value => {
    const text = String(value);
    for (let index = 0; index < text.length; index++) updateByte(text.charCodeAt(index));
  };
  const updateBytes = bytes => {
    if (bytes instanceof Uint8Array && bytes[Symbol.iterator] === Uint8Array.prototype[Symbol.iterator]) {
      let state = hash;
      for (let index = 0; index < bytes.length; index++) state = Math.imul(state ^ bytes[index], FNV32_PRIME);
      hash = state;
      return;
    }
    for (const byte of bytes) updateByte(byte);
  };
  const updateTypedArray = value => {
    const typed = assertHashableTypedArray(value);
    updateText(`typed:${typed.constructor.name}:${typed.length}:${typed.byteLength}|`);
    updateBytes(new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength));
  };
  const digest = () => {
    let finalized = hash >>> 0;
    finalized ^= finalized >>> 16;
    return finalized >>> 0;
  };
  return Object.freeze({ updateText, updateBytes, updateTypedArray, digest });
}

export function hashTypedArray(prefix, value, seed = FNV32_OFFSET_BASIS) {
  const hasher = createIncrementalHash32(seed);
  hasher.updateText(`${String(prefix)}|`);
  hasher.updateTypedArray(value);
  return `${String(prefix)}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

export function hashText32(value, seed = 2166136261) {
  const text = String(value);
  let hash = seed >>> 0;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  return hash >>> 0;
}

export function combineSeed(...values) {
  let hash = 2166136261;
  for (const value of values) hash = hashText32(`${typeof value}:${String(value)}|`, hash);
  return hash >>> 0;
}

export const WORLD_GEOGRAPHY_METADATA_PROFILE = Symbol("world-geography-metadata-profile");

export function worldGeographyDefinitionSnapshot(definition) {
  if (!definition || typeof definition !== "object") return definition;
  const profile = Object.getPrototypeOf(definition);
  if (profile?.[WORLD_GEOGRAPHY_METADATA_PROFILE] !== true) return definition;
  return Object.assign({}, profile, definition);
}

export function createDeterministicRng(seed) {
  let state = Number(seed) >>> 0 || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export async function sha256Hex(value) {
  const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
    return [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }
  const first = hashText32(String(value), 2166136261).toString(16).padStart(8, "0");
  const second = hashText32(String(value), 0x9e3779b9).toString(16).padStart(8, "0");
  return `${first}${second}`.repeat(4);
}

export function canonicalResourceDefinition(resource, type = null) {
  const {
    id,
    localId,
    packId,
    resourceType,
    packFeatures,
    minimumRuntime,
    definitionHash,
    ...definition
  } = resource || {};
  return {
    ...(type ? { type } : resourceType ? { type: resourceType } : {}),
    id: localId || id,
    ...definition
  };
}

export function canonicalResourceDefinitions(resources, types = []) {
  return Object.fromEntries(types.map(type => [
    type,
    [...(resources?.get?.(type)?.values?.() || [])]
      .map(resource => canonicalResourceDefinition(resource, type))
      .sort((left, right) => String(left.id).localeCompare(String(right.id)))
  ]));
}
