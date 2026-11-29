// Acceptance declarations for a generated world (Gate B GB-OBJ-2).
//
// Two populations, two labels, never merged into one number:
//
//   playable-window  the blocking playability gate.  It measures the largest
//                    connected floor region over the materialization envelope
//                    (the playable window), exactly as before this Gate.
//   objective-request the requested logical objective domain (objectiveSize).
//                    Additive: it reports its own threshold, its threshold
//                    source and its observed size over the request area, and its
//                    cost is O(request area).
//
// A number produced by one population must never be reported as the other
// (Findings 17/18): the envelope is a clip, not the objective size.

import { analysisSnapshot, resolveConnectivityMinimum } from "./connectivity-validator.js";
import { snapshotRequiredCollision } from "./world-snapshot.js";

export const OBJECTIVE_SCOPED_THRESHOLD = Object.freeze({
  minimum: 12,
  source: "worldgen3/objective-acceptance.js OBJECTIVE_SCOPED_THRESHOLD.minimum (additive objective-scoped floor threshold)"
});

export const PLAYABLE_WINDOW_THRESHOLD = Object.freeze({
  minimum: 12,
  source: "worldgen3/connectivity-validator.js largestWorldFloorRegion default (blocking playability gate)"
});

// Counts the walkable cells of the requested objective domain.  O(request area),
// read-only from an ensured snapshot, and it never scans the envelope instead.
export function objectiveScopedAcceptance(world, { minimum = OBJECTIVE_SCOPED_THRESHOLD.minimum, thresholdSource = OBJECTIVE_SCOPED_THRESHOLD.source, snapshot = null } = {}) {
  const request = world?.objectiveRequest;
  if (!request) throw new Error("objectiveRequestを持つWorldが必要です");
  const bounds = request.bounds;
  const domain = snapshot || analysisSnapshot(world, bounds);
  let observedFloorCells = 0;
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      if (!snapshotRequiredCollision(domain, x, y)) observedFloorCells += 1;
    }
  }
  return Object.freeze({
    domain: "objective-request",
    domainLabel: `objective request ${request.span}x${request.span}`,
    bounds: Object.freeze({ ...bounds }),
    area: request.area,
    observedFloorCells,
    threshold: minimum,
    thresholdSource,
    satisfied: observedFloorCells >= minimum,
    blocking: false
  });
}

// Labels the already-measured window population and adds the objective-scoped
// row, so both are reported with their declared domain and area. The window
// default is the shared scale-aware threshold (C-SCALE-1); an explicit
// minimum stays an absolute override (legacy ABI).
export function worldAcceptanceDeclarations(world, accessibleCells, options) {
  var opts = options || {};
  var hasExplicit = Object.prototype.hasOwnProperty.call(opts, "minimum") && opts.minimum !== undefined && opts.minimum !== null;
  const envelope = world?.objectiveEnvelope || world?.bounds;
  if (!envelope) throw new Error("objectiveEnvelopeを持つWorldが必要です");
  var resolved = resolveConnectivityMinimum(envelope, hasExplicit ? opts.minimum : undefined);
  var minimum = resolved.effectiveMinimum;
  var thresholdSource = opts.thresholdSource || (resolved.minimumSource === "explicit" ? PLAYABLE_WINDOW_THRESHOLD.source : "worldgen3/connectivity-validator.js defaultConnectivityMinimum (scale-aware default for " + envelope.width + "x" + envelope.height + ")");
  const observed = Array.isArray(accessibleCells) ? accessibleCells.length : 0;
  return Object.freeze({
    window: Object.freeze({
      domain: "playable-window",
      domainLabel: `materialization envelope ${envelope.width}x${envelope.height}`,
      bounds: Object.freeze({ ...envelope }),
      area: envelope.width * envelope.height,
      observedFloorCells: observed,
      threshold: minimum,
      thresholdSource,
      satisfied: observed >= minimum,
      blocking: true
    }),
    objective: objectiveScopedAcceptance(world)
  });
}
