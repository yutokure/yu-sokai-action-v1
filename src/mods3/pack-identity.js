// Continuations preserve the complete resolved MOD set. Bound the identity
// data independently from the number and size of installed archives.
export const MAX_ACTIVE_MOD3_PACKS = 128;
export const MAX_MOD3_PACK_KEY_BYTES = 64 * 1024;

export const MOD3_PACK_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const MOD3_PACK_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function qualifyMod3Reference(reference, packId) {
  const value = String(reference || "");
  return value ? value.includes(":") ? value : `${packId}:${value}` : null;
}

function fail(code, path, message) {
  throw Object.assign(new Error(`${path}: ${message}`), { code, path });
}

export function assertMod3PackCount(count, path) {
  if (count > MAX_ACTIVE_MOD3_PACKS) {
    fail("E_MOD3_PACK_LIMIT", path, `有効MODの数が上限を超えています（${count}件、上限${MAX_ACTIVE_MOD3_PACKS}件）`);
  }
}

export function assertMod3PackKeys(value, path = "$mod3PackKeys") {
  if (!Array.isArray(value)) fail("E_MOD3_PACK_KEYS", path, "MOD pack key配列が必要です");
  assertMod3PackCount(value.length, path);
  const ids = new Set();
  let bytes = 0;
  for (const [index, key] of value.entries()) {
    const keyPath = `${path}[${index}]`;
    if (typeof key !== "string") fail("E_MOD3_PACK_KEYS", keyPath, "exact MOD pack keyが必要です");
    // Valid keys use ASCII, so character count bounds their encoded byte size.
    bytes += key.length;
    if (bytes > MAX_MOD3_PACK_KEY_BYTES) {
      fail("E_MOD3_PACK_IDENTITY_SIZE", path, `有効MODの識別子が合計${MAX_MOD3_PACK_KEY_BYTES}バイトの上限を超えています`);
    }
    const separator = key.indexOf("@");
    const id = key.slice(0, separator);
    if (separator < 1 || !MOD3_PACK_ID_PATTERN.test(id) || !MOD3_PACK_VERSION_PATTERN.test(key.slice(separator + 1))) {
      fail("E_MOD3_PACK_KEYS", keyPath, "exact MOD pack keyが必要です");
    }
    if (ids.has(id)) fail("E_MOD3_PACK_KEYS", keyPath, `MOD pack IDが重複しています（${id}）`);
    ids.add(id);
  }
  return value;
}
