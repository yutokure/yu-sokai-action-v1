import { stableStringify } from '../mods3/hash.js';
import { mmeSha256Hex } from './mme-contract.js';
import { snapshotValue } from './types.js';
export const CATALOG_PREFLIGHT_CACHE_VERSION = 'worldgen45-catalog-preflight-v1';
const runtimes = new WeakMap(), MAX_ENTRIES = 256;
const freeze = value => {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
};
// Process-local, runtime-owned, finite successful admission summaries only.
// Cache contents are never serialized, loaded from a pack, or used by World
// execution. Current materialization/compilation and host resolution precede it.
export function memoizeCatalogPreflight(runtime, basis, hostImplementations, evaluate) {
  let state = runtimes.get(runtime);
  if (!state) { state = { entries:new Map(), identities:new WeakMap(), next:0, hits:0, misses:0 }; runtimes.set(runtime,state); }
  const tokens=hostImplementations.map(host=>{
    if (!host || typeof host !== 'object' && typeof host !== 'function') throw new Error('Preflight cache requires actual host implementation identities');
    if (!state.identities.has(host)) state.identities.set(host,++state.next);
    return state.identities.get(host);
  });
  const key=mmeSha256Hex(stableStringify({version:CATALOG_PREFLIGHT_CACHE_VERSION,basis,hosts:tokens}));
  if (state.entries.has(key)) {
    const value=state.entries.get(key);state.entries.delete(key);state.entries.set(key,value);state.hits++;return value;
  }
  state.misses++;
  const result=evaluate();
  if (result?.pass === true) {
    const value=freeze(snapshotValue(result));state.entries.set(key,value);
    while(state.entries.size>MAX_ENTRIES)state.entries.delete(state.entries.keys().next().value);
    return value;
  }
  return result;
}
export function catalogPreflightCacheStats(runtime) {
  const state=runtimes.get(runtime);
  return Object.freeze({version:CATALOG_PREFLIGHT_CACHE_VERSION,entries:state?.entries.size||0,hits:state?.hits||0,misses:state?.misses||0,maximumEntries:MAX_ENTRIES});
}
