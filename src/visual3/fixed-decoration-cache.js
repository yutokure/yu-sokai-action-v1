// Exact comparison avoids collision-prone digests and observes direct typed
// array mutations without requiring every terrain writer to bump a revision.
// Fixed maps only: no residency changes or undeclared candidate queries.
const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
export const FIXED_DECORATION_CACHE_MAX_ROWS = 16384;

export function fixedDecorationRows(cached, { identities, metadata, channels, key, build }) {
  if (!Array.isArray(identities) || typeof metadata !== 'string' || metadata.length > MAX_SNAPSHOT_BYTES
    || !Array.isArray(channels) || typeof build !== 'function') return null;
  let bytes = metadata.length * 2;
  for (const channel of channels) {
    if (!ArrayBuffer.isView(channel) || channel instanceof DataView) return null;
    bytes += channel.byteLength;
  }
  if (bytes > MAX_SNAPSHOT_BYTES) return null;
  let matches = cached?.metadata === metadata && cached.identities.length === identities.length
    && identities.every((value, index) => value === cached.identities[index]) && cached.channels.length === channels.length;
  if (matches) for (let n = 0; n < channels.length && matches; n++) {
    const current = channels[n], prior = cached.channels[n];
    if (current.constructor !== prior.constructor || current.length !== prior.length) { matches = false; break; }
    for (let i = 0; i < current.length; i++) if (!Object.is(current[i], prior[i])) { matches = false; break; }
  }
  const cache = matches ? cached : { identities: [...identities], metadata, channels: channels.map(c => c.slice()), views: new Map(), snapshotBytes: bytes };
  let rows = cache.views.get(key), hit = !!rows;
  if (!rows) {
    rows = build();
    if (!Array.isArray(rows) || rows.length > FIXED_DECORATION_CACHE_MAX_ROWS) return null;
  }
  cache.views.delete(key); cache.views.set(key, rows);
  while (cache.views.size > 2 || [...cache.views.values()].reduce((sum, view) => sum + view.length, 0) > FIXED_DECORATION_CACHE_MAX_ROWS) cache.views.delete(cache.views.keys().next().value);
  return { cache, rows, stats: { hit, views: cache.views.size, retainedRows: [...cache.views.values()].reduce((sum, view) => sum + view.length, 0),
    maxRows: FIXED_DECORATION_CACHE_MAX_ROWS, maxViews: 2, snapshotBytes: bytes, maxSnapshotBytes: MAX_SNAPSHOT_BYTES } };
}
