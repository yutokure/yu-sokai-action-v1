// Declared resource ledger for the WorldMap access contract (Gate B / GB-BUDGET-1).
//
// Every value below is a counted resource (chunks, cells, bits, bytes) or an
// explicitly declared query radius.  No elapsed-time or frame-count heuristic is
// part of the access contract (Gate B section 20 A8, Gate C section 6), so a
// budget is always enforceable before generation starts.
//
// The ledger is exported so audits and tools can read the declared limits
// instead of restating a private literal, and so a change to a limit is visible
// in one place.

export const WORLD_ACCESS_LIMITS = Object.freeze({
  // Chunk sizes the WorldGen 3/4 chunked backend accepts (mirrors MOD3_LIMITS.chunkSizes).
  chunkSizes: Object.freeze([16, 32, 64]),

  // One explicit materialization request (ensureChunk / ensureRegion).
  // Both domains are declared: neither substitutes for the other, so an extent
  // that is small in chunks but huge in cells (or the reverse) is still rejected.
  ensure: Object.freeze({
    maxChunks: 256,
    maxCells: 1_048_576
  }),

  // The requested logical objective span (objectiveSize).  The maximum is chosen
  // so that the materialization envelope of a maximum request always fits
  // ensure.maxChunks at every accepted chunk size (see GB-BUDGET-3).
  objective: Object.freeze({
    defaultSpan: 31,
    minSpan: 3,
    maxSpan: 160
  }),

  // Generation cache residency.
  cache: Object.freeze({
    defaultLimit: 96,
    minimumLimit: 4
  }),

  // Declared read radii (cells).  A query path may not read further than the
  // radius declared here, and a read phase's window must cover its radius
  // (GB-WINDOW-1).
  queryRadius: Object.freeze({
    peek: 0,
    autotile: 1,
    transition: 1,
    surfaceTreatment: 1,
    decorationPlacement: 1,
    lineOfSight: 0,
    atmosphereMax: 16
  }),

  // Discovery history cost model (GB-DISC-2 option (b)): the history is stored
  // compactly on write, at one bit per discovered cell plus one index entry per
  // discovered chunk.  The index overhead is a declared estimate used by the
  // footprint audit, not a measured value.
  discovery: Object.freeze({
    bitsPerCell: 1,
    indexOverheadBytesPerChunk: 48
  })
});

export function ensureBudget() {
  return WORLD_ACCESS_LIMITS.ensure;
}

export function objectiveSpanLimits() {
  return WORLD_ACCESS_LIMITS.objective;
}
