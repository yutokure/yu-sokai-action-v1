// Runtime MME distribution catalog source (F-1, v1.1.2).
//
// The 144-World catalog is 322,022,288 bytes expanded. On Android the Tauri
// asset protocol materialises every intercepted response as ONE Java `byte[]`
// (wry `handle_request` -> `byte_array_from_slice`), so a 322 MB response can
// never be allocated inside the 256 MiB app heap. It is therefore shipped as
// the authenticated gzip original (~41 MiB) and expanded here, in the WebView,
// where the only limit is the renderer heap.
//
// Guarantees kept from the previous static-import form:
//   - exactly one fetch+expand per session (memoised, no duplicate parse);
//   - nothing can read the catalog before it is ready: consumers call
//     `getMmeDistributionSource()` and get E_MME_CATALOG_NOT_READY (not started)
//     or E_MME_CATALOG_LOAD_FAILED (attempt failed);
//   - a failed load can be retried explicitly and never returns a stale or
//     partially parsed object.
//
// Integrity: the expected identity is the sealed one, published by
// tools/runtime-release.mjs in src/runtime-release.generated.js (that module is
// part of the generation manifest, so a Service-Worker-controlled page can still
// serve it; runtime-release.json itself cannot be sealed or precached). The gzip
// bytes are checked against the sealed size and SHA-256, the gzip trailer ISIZE
// is checked against the decoded length, and the gzip CRC/size trailer is
// validated by `DecompressionStream`. The expanded SHA-256 is verified by the
// build-time authority and the Node audits/tests, which can hash the 322 MB
// stream without a second 322 MB buffer in the client.
import nature from './mme-nature.generated.json' with { type: 'json' };
import tree from './mme-world-tree.generated.json' with { type: 'json' };
import { RUNTIME_MME_CATALOG } from './runtime-release.generated.js';

export const MME_DISTRIBUTION_ASSET = './mme-distribution.generated.json.gz';

const NOT_READY_CODE = 'E_MME_CATALOG_NOT_READY';
const LOAD_FAILED_CODE = 'E_MME_CATALOG_LOAD_FAILED';

let loaded = null;
let pending = null;
let lastError = null;

function notReadyError() {
  const error = new Error('The MME distribution catalog has not finished loading');
  error.code = NOT_READY_CODE;
  return error;
}

function loadError(detail, cause) {
  const error = new Error(`The MME distribution catalog could not be loaded: ${detail}`);
  error.code = LOAD_FAILED_CODE;
  if (cause) error.cause = cause;
  return error;
}

async function sha256Hex(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = await subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readGzipAsset() {
  const response = await fetch(new URL(MME_DISTRIBUTION_ASSET, import.meta.url));
  if (!response.ok) throw new Error(`catalog asset could not be read (HTTP ${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

function gzipIsize(packed) {
  // RFC 1952 trailer: CRC32 then ISIZE (uncompressed size modulo 2^32).
  if (packed.length < 18) throw new Error('catalog asset is too small to be a gzip stream');
  const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
  return view.getUint32(packed.byteLength - 4, true);
}

async function expand(packed, expectedBytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('this WebView has no DecompressionStream, which the compressed catalog requires');
  }
  const declared = gzipIsize(packed);
  let decodedBytes = 0;
  const counter = new TransformStream({
    transform(chunk, controller) {
      decodedBytes += chunk.byteLength;
      controller.enqueue(chunk);
    }
  });
  const readable = new Response(packed).body
    .pipeThrough(new DecompressionStream('gzip'))
    .pipeThrough(counter);
  let text;
  try {
    text = await new Response(readable).text();
  } catch (error) {
    // A malformed deflate stream, a bad CRC or a broken trailer surfaces here.
    throw new Error(`catalog gzip stream could not be expanded: ${String(error?.message || error?.cause?.message || error)}`);
  }
  if (decodedBytes !== declared) {
    throw new Error(`catalog expanded to ${decodedBytes} bytes but its gzip trailer declares ${declared}`);
  }
  if (Number.isSafeInteger(expectedBytes) && decodedBytes !== expectedBytes) {
    throw new Error(`catalog expanded to ${decodedBytes} bytes but the sealed identity declares ${expectedBytes}`);
  }
  return text;
}

function assemble(generated) {
  // Byte-for-byte the object the previous static import produced.
  return generated.embeddedLegacyCatalogs ? { ...generated,
    worlds: [...[nature, tree].flatMap(source => source.worlds), ...(generated.worlds || [])],
    packageVersions: { ...Object.fromEntries([nature, tree].flatMap(source => source.worlds.map(row => [row.profile.packageId, source.packageVersion]))),
      ...(generated.packageVersions || {}) } } : generated;
}

async function download(identity) {
  if (!identity || typeof identity.path !== 'string' || typeof identity.sha256 !== 'string') {
    throw new Error('the sealed runtime identity does not declare the MME distribution catalog');
  }
  if (MME_DISTRIBUTION_ASSET.replace(/^\.\//, 'src/') !== identity.path) {
    throw new Error(`sealed catalog path ${identity.path} is not the shipped asset ${MME_DISTRIBUTION_ASSET}`);
  }
  const packed = await readGzipAsset();
  if (packed.byteLength !== identity.bytes) {
    throw new Error(`catalog asset is ${packed.byteLength} bytes but the sealed identity declares ${identity.bytes}`);
  }
  const digest = await sha256Hex(packed).catch(() => null);
  if (digest) {
    if (digest !== identity.sha256) throw new Error(`catalog asset SHA-256 ${digest} does not match the sealed identity`);
  } else {
    // No Web Crypto in this context: the gzip CRC/ISIZE trailer plus the sealed
    // size still guard the bytes, but the digest is not re-checked here.
    console.warn('crypto.subtle is unavailable; the catalog gzip digest was not re-verified at runtime');
  }
  const text = await expand(packed, identity.expandedBytes);
  // `packed` (43 MB) and `text` (322 MB) overlap only while parsing; `packed`
  // and the request body become unreachable as soon as this function returns.
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`catalog JSON is invalid: ${String(error?.message || error)}`);
  }
  return assemble(parsed);
}

/**
 * Load, expand and parse the distribution catalog. Memoised: concurrent and
 * repeated calls share one attempt, and a successful result is never replaced.
 * A rejected attempt is cleared so an explicit retry can re-read the asset;
 * stale results from an earlier attempt can never win because only the first
 * successful assignment to `loaded` is ever published.
 *
 * `identity` defaults to the sealed identity module and exists so tests can
 * supply a fixture catalog without re-sealing the real one.
 */
export function loadMmeDistributionSource({ identity = RUNTIME_MME_CATALOG } = {}) {
  if (loaded) return Promise.resolve(loaded);
  if (pending) return pending;
  const attempt = (async () => {
    try {
      const source = await download(identity);
      loaded = source;
      lastError = null;
      return source;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const detail = lastError.message || String(lastError.cause?.message || lastError);
      throw loadError(detail, lastError);
    } finally {
      if (pending === attempt) pending = null;
    }
  })();
  pending = attempt;
  // Never leave an unhandled rejection behind when no caller awaits this turn.
  attempt.catch(() => {});
  return attempt;
}

/**
 * Synchronous accessor for the already-initialised catalog. Consumers must never
 * receive `undefined`: an attempt that ran and failed reports the failure, so a
 * caller can distinguish "still loading" from "cannot load".
 */
export function getMmeDistributionSource() {
  if (loaded) return loaded;
  if (lastError) throw loadError(lastError.message || String(lastError), lastError);
  throw notReadyError();
}

export function isMmeDistributionReady() {
  return loaded !== null;
}

export function mmeDistributionStatus() {
  return { ready: loaded !== null, loading: pending !== null, error: lastError ? lastError.message : null };
}
