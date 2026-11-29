// Shared WG4 / MOD3 weight semantics (Gate F, WG4-WEIGHT-01 / WG4-WEIGHT-02).
//
// An explicit 0 disables an entry: it is never selected by any architecture
// kind, weighted or structural. Only a missing value (undefined) or NaN falls
// back to the declared default of 1. Negative, infinite, and non-numeric
// weights fail fast instead of being clamped or coerced, so configuration
// errors surface at load / materialize time rather than as silent rescaling.
//
// Weight tables are built once at plan / sampler construction time
// (WG4-PERF-02): sampling itself performs no per-call allocation beyond the
// fixed-size walk over the enabled entries.
//
// Gate H reuses this module for the Fantasy runtime. The Fantasy-side
// application of these semantics stays in Gate H scope.

export const DEFAULT_WEIGHT = 1;

export function normalizeWeight(value, label) {
  const where = label || 'weight';
  if (value === undefined) return DEFAULT_WEIGHT;
  if (typeof value === 'number' && Number.isNaN(value)) return DEFAULT_WEIGHT;
  if (typeof value !== 'number') throw new Error(where + 'は数値が必要です');
  if (!Number.isFinite(value)) throw new Error(where + 'は有限の数値が必要です');
  if (value < 0) throw new Error(where + 'は0以上が必要です');
  return value;
}

export function buildWeightTable(entries, label) {
  const where = label || 'weight table';
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(where + 'には1件以上のentryが必要です');
  const weights = [];
  const enabled = [];
  let total = 0;
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index] || {};
    const weight = normalizeWeight(entry.weight, where + '[' + index + '].weight');
    weights.push(weight);
    if (weight > 0) {
      enabled.push(index);
      total += weight;
    }
  }
  if (enabled.length === 0) throw new Error(where + 'にはweight > 0のentryが1件以上必要です');
  return Object.freeze({
    weights: Object.freeze(weights),
    enabled: Object.freeze(enabled),
    total,
  });
}

// unitValue is expected in [0, 1). The result is always a declared entry
// index (never a compacted position), so disabling one entry never renumbers
// the identity of the others (WG4-WEIGHT-02).
export function weightedIndexFromTable(table, unitValue) {
  const clamped = Math.min(0.999999999, Math.max(0, Number(unitValue)));
  if (!Number.isFinite(clamped)) throw new Error('weighted samplingには有限のunit valueが必要です');
  let cursor = clamped * table.total;
  for (let slot = 0; slot < table.enabled.length; slot++) {
    cursor -= table.weights[table.enabled[slot]];
    if (cursor < 0) return table.enabled[slot];
  }
  return table.enabled[table.enabled.length - 1];
}
