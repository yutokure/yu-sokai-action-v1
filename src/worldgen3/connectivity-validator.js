// Gate C — Connectivity / Spawn / Exit analysis (Findings 20-26).
//
// Design contract: work/gate-review/contracts/GATE-C-DESIGN-CONTRACT.md
// (frozen L2). This module owns the search semantics: completeness,
// one normalized domain, one traversability predicate, integer cell
// identity, the scale-aware acceptance threshold and the shared
// clearance / degree / dead-end definitions (C-SHARE-1).
//
// Read-path contract (C-CONN-3 / GB-ACCESS-2): an analysis either receives a
// supplied snapshot, materializes its declared domain exactly once through the
// explicit ensure step, or uses a caller-provided non-generating peek/read
// path. Per-cell reads never generate, evict or reorder chunks. A cell that a
// snapshot or peek/read path cannot resolve fails explicitly; "unknown" never
// becomes wall or floor.
//
// Completeness contract (C-CONN-1 / C-CONN-2): the default search is
// complete by construction (the reachable set is bounded by the declared
// domain). An explicit discovery cap is a work bound only: hitting it is
// reported as TRUNCATED and the compatibility wrappers throw instead of
// returning a partial array that looks complete.

import { snapshotRequiredCollision, snapshotCoversBounds } from "./world-snapshot.js";
import { WORLD_ACCESS_LIMITS } from "./world-access-limits.js";

// Absolute floor for the acceptance threshold (spec MOD_3_0_SPEC section 5:
// fixed spaces need 12 connected floor cells). The scale-aware default never
// goes below this (C-SCALE-1).
export const CONNECTIVITY_ABSOLUTE_MINIMUM = 12;
// Area divisor for the scale-aware default: default = max(12, floor(area/64)),
// about 1.56 percent of the declared domain. Monotone non-decreasing in
// domain scale by construction (C-SCALE-1).
export const CONNECTIVITY_THRESHOLD_AREA_DIVISOR = 64;
// Shared clearance cap. Clearance is the largest r <= cap such that all four
// orthogonal neighbours at every distance 1..r are inside the domain and
// traversable. This is the same notion worldDiversityMetrics reports as
// averageOpenness (C-SHARE-1).
export const CONNECTIVITY_CLEARANCE_CAP = 8;

function describeDomain(domain) {
  return "x=" + domain.x + " y=" + domain.y + " width=" + domain.width + " height=" + domain.height;
}

// One normalized declared domain for every stage of a search (C-CONN-5):
// floored integer origin and extent, width/height >= 1. Non-integer caller
// bounds floor onto the same domain as their integer equivalent.
export function normalizeSearchDomain(bounds) {
  if (!bounds || typeof bounds !== "object") {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): bounds object required, received " + String(bounds));
  }
  var rawX = Number(bounds.x);
  var rawY = Number(bounds.y);
  var rawW = Number(bounds.width);
  var rawH = Number(bounds.height);
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY) || !Number.isFinite(rawW) || !Number.isFinite(rawH)) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): non-finite bounds x=" + String(bounds.x) + " y=" + String(bounds.y) + " width=" + String(bounds.width) + " height=" + String(bounds.height));
  }
  var x = Math.floor(rawX);
  var y = Math.floor(rawY);
  var width = Math.floor(rawW);
  var height = Math.floor(rawH);
  if (width < 1 || height < 1) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): width/height >= 1 required, received " + width + "x" + height);
  }
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || !Number.isSafeInteger(width) || !Number.isSafeInteger(height)) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): domain exceeds safe integer range");
  }
  var area = width * height;
  if (area > WORLD_ACCESS_LIMITS.ensure.maxCells) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): domain area " + area + " exceeds analysis budget " + WORLD_ACCESS_LIMITS.ensure.maxCells + " (domain " + describeDomain({ x: x, y: y, width: width, height: height }) + ")");
  }
  return { x: x, y: y, width: width, height: height };
}

function domainAreaOf(domainOrArea) {
  if (typeof domainOrArea === "number") return domainOrArea;
  if (domainOrArea && typeof domainOrArea === "object") {
    var w = Number(domainOrArea.width);
    var h = Number(domainOrArea.height);
    if (Number.isFinite(w) && Number.isFinite(h) && w >= 0 && h >= 0) return w * h;
  }
  throw new Error("connectivity: invalid domain (INVALID DOMAIN): cannot derive area from " + String(domainOrArea && domainOrArea.width) + "x" + String(domainOrArea && domainOrArea.height));
}

// Scale-aware default threshold: max(12, floor(area/64)). A 7x7 domain (area
// 49) keeps 12, a 31x31 request (area 961) uses 15, a 64x64 domain (area
// 4096) uses 64. Calibrated so the baseline corpus still passes: the
// 108-world fantasy audit minimum is 384 cells and the shared-contract
// fixture is a 25-cell region in a 49-cell domain (C-SCALE-1 section 12).
export function defaultConnectivityMinimum(domainOrArea) {
  var area = domainAreaOf(domainOrArea);
  if (!Number.isFinite(area) || area < 0) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): invalid area " + String(area));
  }
  var scaled = Math.floor(area / CONNECTIVITY_THRESHOLD_AREA_DIVISOR);
  return Math.max(CONNECTIVITY_ABSOLUTE_MINIMUM, scaled);
}

// Effective threshold plus its source. An explicitly supplied minimum stays
// an absolute override (legacy ABI); otherwise the scale-aware default
// applies. Every audit/test that checks accessibility must consume this
// function instead of a private literal (C-SCALE-1).
export function resolveConnectivityMinimum(domainOrArea, explicitMinimum) {
  if (explicitMinimum === undefined || explicitMinimum === null) {
    return { effectiveMinimum: defaultConnectivityMinimum(domainOrArea), minimumSource: "default" };
  }
  var n = Number(explicitMinimum);
  if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(Math.floor(n))) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): minimum must be a non-negative integer, received " + String(explicitMinimum));
  }
  return { effectiveMinimum: Math.floor(n), minimumSource: "explicit" };
}

// Authoritative traversability predicate (C-SHARE-1): a cell is traversable
// exactly when its WorldGen-decided collision is 0 (spec section 18).
export function isTraversableCollision(collision) {
  return collision === 0;
}

// Domain-relative linear cell identity (C-CONN-4): injective over the domain,
// allocation-free, bounds-checked before encoding. Public results stay world
// coordinates; this encoding is internal to the scan.
export function domainLinearIndex(domain, width, x, y) {
  var lx = x - domain.x;
  var ly = y - domain.y;
  if (lx < 0 || ly < 0 || lx >= width || ly >= domain.height) return -1;
  return ly * width + lx;
}

export function domainCellForIndex(domain, width, index) {
  var lx = index % width;
  var ly = Math.floor(index / width);
  return { x: domain.x + lx, y: domain.y + ly };
}

// Number of traversable 4-neighbours inside the domain grid. degree === 1 is
// a dead end (shared with worldDiversityMetrics, C-SHARE-1).
export function cellDegreeAt(grid, width, height, lx, ly) {
  var degree = 0;
  if (lx > 0 && grid[ly * width + (lx - 1)]) degree += 1;
  if (lx + 1 < width && grid[ly * width + (lx + 1)]) degree += 1;
  if (ly > 0 && grid[(ly - 1) * width + lx]) degree += 1;
  if (ly + 1 < height && grid[(ly + 1) * width + lx]) degree += 1;
  return degree;
}

// Shared clearance / openness (C-SHARE-1): largest r <= cap such that the four
// orthogonal neighbours at every distance 1..r are inside the domain and
// traversable. Matches the averageOpenness notion.
export function cellClearanceAt(grid, width, height, lx, ly, cap) {
  var limit = cap === undefined || cap === null ? CONNECTIVITY_CLEARANCE_CAP : cap;
  var radius = 0;
  for (var step = 1; step <= limit; step++) {
    if (lx - step < 0 || !grid[ly * width + (lx - step)]) break;
    if (lx + step >= width || !grid[ly * width + (lx + step)]) break;
    if (ly - step < 0 || !grid[(ly - step) * width + lx]) break;
    if (ly + step >= height || !grid[(ly + step) * width + lx]) break;
    radius = step;
  }
  return radius;
}

// Accessible-neighbourhood area (C-OBJ-1): traversable region members inside
// the (2*radius+1) square centred on the cell, clipped to the domain.
// Counts only cells of the canonical region, so walled-off pockets never
// inflate a spawn candidate's score.
export function cellLocalAreaAt(grid, width, height, lx, ly, radius) {
  var r = radius === undefined || radius === null ? 2 : radius;
  var count = 0;
  for (var dy = -r; dy <= r; dy++) {
    var y = ly + dy;
    if (y < 0 || y >= height) continue;
    for (var dx = -r; dx <= r; dx++) {
      var x = lx + dx;
      if (x < 0 || x >= width) continue;
      if (grid[y * width + x]) count += 1;
    }
  }
  return count;
}

// Analysis / validation / audit phases materialize their declared domain
// exactly once through the explicit ensure step and afterwards resolve cells
// read-only from the returned snapshot (GB-ACCESS-2, Gate C section 5.3 /
// C-CONN-3). A cell the snapshot cannot resolve fails explicitly:
// "not materialized" never becomes wall, floor or a connectivity result.
export function analysisSnapshot(world, bounds) {
  if (!world || typeof world.ensureRegion !== "function") throw new Error("snapshotを提供できるWorldが必要です");
  var domain = normalizeSearchDomain(bounds);
  return world.ensureRegion(domain);
}

function requiredPeekCollision(world, x, y) {
  var collision = typeof world.peekCollisionAt === "function"
    ? world.peekCollisionAt(x, y)
    : world.readCollisionAt(x, y);
  if (collision !== 0 && collision !== 1) {
    throw new Error("connectivity: world contract violation (WORLD CONTRACT): non-generating read could not resolve collision at " + x + "," + y);
  }
  return collision;
}

function acquireDomainRead(world, domain) {
  if (world && typeof world.ensureRegion === "function") {
    var snapshot = world.ensureRegion(domain);
    if (!snapshotCoversBounds(snapshot, domain)) {
      throw new Error("connectivity: world contract violation (WORLD CONTRACT): snapshot does not cover the declared domain (domain " + describeDomain(domain) + ")");
    }
    return { snapshot: snapshot, readPath: "snapshot", resolveCollision: function (x, y) { return snapshotRequiredCollision(snapshot, x, y); } };
  }
  if (world && (typeof world.peekCollisionAt === "function" || typeof world.readCollisionAt === "function")) {
    return { snapshot: null, readPath: "peek", resolveCollision: function (x, y) { return requiredPeekCollision(world, x, y); } };
  }
  throw new Error("connectivity: world contract violation (WORLD CONTRACT): snapshotまたはnon-generating peek/readを提供できるWorldが必要です");
}

function parseExplicitLimit(value) {
  if (value === undefined || value === null) return null;
  var n = Number(value);
  if (!Number.isFinite(n) || !Number.isSafeInteger(Math.floor(n)) || Math.floor(n) < 1) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): limit must be an integer >= 1, received " + String(value));
  }
  return Math.floor(n);
}

function truncatedSearchError(limit, domain, detail) {
  return new Error("connectivity: SEARCH TRUNCATED (explicit discovery limit " + limit + " reached; work budget/上限): " + detail + " (domain " + describeDomain(domain) + " limit=" + limit + " complete=false truncated=true)");
}

function tooSmallRegionError(observed, effectiveMinimum, minimumSource, domain, complete, truncated) {
  return new Error("攻略可能な連結床は" + effectiveMinimum + "マス以上必要です (connected floor region too small: observed=" + observed + " effectiveMinimum=" + effectiveMinimum + " minimumSource=" + minimumSource + " domain " + describeDomain(domain) + " complete=" + complete + " truncated=" + truncated + ")");
}

// Shared enforcement for every caller that needs a usable canonical region:
// truncated searches and too-small regions throw distinguishable diagnostics
// (classes 3 and 2). The structured analysis API itself never calls this; it
// reports the status and lets the caller decide.
export function assertAnalysisUsable(analysis) {
  if (analysis.truncated) {
    throw truncatedSearchError(analysis.limit, analysis.domain, "canonical region search stopped by explicit limit");
  }
  if (!analysis.minimumSatisfied) {
    throw tooSmallRegionError(analysis.cells.length, analysis.effectiveMinimum, analysis.minimumSource, analysis.domain, analysis.complete, analysis.truncated);
  }
  return analysis;
}

// Canonical structured analysis (Gate C section 5.1): one normalized domain,
// one domain enumeration, one traversability predicate. Reports instead of
// throwing for "region too small" and "truncated"; throws only for invalid
// input and world-contract violations (classes 1 and 4).
export function analyzeWorldFloorRegion(world, bounds, options) {
  var opts = options || {};
  var domain = normalizeSearchDomain(bounds);
  var width = domain.width;
  var height = domain.height;
  var area = width * height;
  var hasExplicitMinimum = Object.prototype.hasOwnProperty.call(opts, "minimum") && opts.minimum !== undefined && opts.minimum !== null;
  var resolved = resolveConnectivityMinimum(domain, hasExplicitMinimum ? opts.minimum : undefined);
  var limit = parseExplicitLimit(Object.prototype.hasOwnProperty.call(opts, "limit") ? opts.limit : (Object.prototype.hasOwnProperty.call(opts, "maximum") ? opts.maximum : null));
  var readPath = "snapshot";
  var snapshot = null;
  var resolveCollision = null;
  if (opts.snapshot !== undefined && opts.snapshot !== null) {
    snapshot = opts.snapshot;
    if (!snapshotCoversBounds(snapshot, domain)) {
      throw new Error("connectivity: world contract violation (WORLD CONTRACT): provided snapshot does not cover the declared domain (domain " + describeDomain(domain) + ")");
    }
    resolveCollision = function (x, y) { return snapshotRequiredCollision(snapshot, x, y); };
  } else {
    var acquired = acquireDomainRead(world, domain);
    snapshot = acquired.snapshot;
    readPath = acquired.readPath;
    resolveCollision = acquired.resolveCollision;
  }
  var grid = new Uint8Array(area);
  var floorCount = 0;
  for (var ly = 0; ly < height; ly++) {
    var y = domain.y + ly;
    var rowBase = ly * width;
    for (var lx = 0; lx < width; lx++) {
      var collision = resolveCollision(domain.x + lx, y);
      if (isTraversableCollision(collision)) {
        grid[rowBase + lx] = 1;
        floorCount += 1;
      }
    }
  }
  if (floorCount === 0) {
    return Object.freeze({
      domain: Object.freeze({ x: domain.x, y: domain.y, width: width, height: height }),
      cells: Object.freeze([]),
      components: 0,
      visitedCount: 0,
      complete: true,
      truncated: false,
      limit: limit,
      touchesDomainEdge: false,
      effectiveMinimum: resolved.effectiveMinimum,
      minimumSource: resolved.minimumSource,
      minimumSatisfied: 0 >= resolved.effectiveMinimum,
      readPath: readPath
    });
  }
  var visited = new Uint8Array(area);
  var components = 0;
  var largest = null;
  var largestSize = 0;
  var overallTruncated = false;
  var visitedCount = 0;
  var queue = [];
  outer: for (var start = 0; start < area; start++) {
    if (!grid[start] || visited[start]) continue;
    if (limit !== null && visitedCount >= limit) {
      overallTruncated = true;
      break outer;
    }
    components += 1;
    queue.length = 0;
    queue.push(start);
    visited[start] = 1;
    visitedCount += 1;
    var discovered = 1;
    var componentTruncated = false;
    for (var head = 0; head < queue.length; head++) {
      var current = queue[head];
      var cx = current % width;
      var cy = Math.floor(current / width);
      var list = [];
      if (cx > 0) list.push(current - 1);
      if (cx + 1 < width) list.push(current + 1);
      if (cy > 0) list.push(current - width);
      if (cy + 1 < height) list.push(current + width);
      for (var ni = 0; ni < list.length; ni++) {
        var next = list[ni];
        if (!grid[next] || visited[next]) continue;
        if (limit !== null && visitedCount >= limit) {
          componentTruncated = true;
          overallTruncated = true;
          continue;
        }
        visited[next] = 1;
        queue.push(next);
        discovered += 1;
        visitedCount += 1;
      }
      if (componentTruncated) break;
    }
    if (componentTruncated) {
      if (discovered > largestSize) {
        largestSize = discovered;
        largest = queue.slice();
      }
      break outer;
    }
    if (discovered > largestSize) {
      largestSize = discovered;
      largest = queue.slice();
    }
  }
  var cells = (largest || []).map(function (index) {
    return domainCellForIndex(domain, width, index);
  });
  cells.sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
  var touchesEdge = false;
  for (var ci = 0; ci < cells.length; ci++) {
    if (cells[ci].x === domain.x || cells[ci].y === domain.y || cells[ci].x === domain.x + width - 1 || cells[ci].y === domain.y + height - 1) {
      touchesEdge = true;
      break;
    }
  }
  var frozenCells = Object.freeze(cells.map(function (cell) { return Object.freeze({ x: cell.x, y: cell.y }); }));
  return Object.freeze({
    domain: Object.freeze({ x: domain.x, y: domain.y, width: width, height: height }),
    cells: frozenCells,
    components: components,
    visitedCount: visitedCount,
    complete: !overallTruncated,
    truncated: overallTruncated,
    limit: limit,
    touchesDomainEdge: touchesEdge,
    effectiveMinimum: resolved.effectiveMinimum,
    minimumSource: resolved.minimumSource,
    minimumSatisfied: largestSize >= resolved.effectiveMinimum,
    readPath: readPath
  });
}

// Compatibility wrapper (Gate C section 5.2): kept exported, same array
// shape. No limit means a complete domain-bounded search. A legacy numeric
// 4th argument is accepted as a deprecated explicit limit. A truncated search
// throws a diagnostic instead of returning a partial array that looks
// complete (C-CONN-1).
export function reachableWorldCells(world, start, bounds, limitOrOptions, maybeOptions) {
  var limit = null;
  var opts = {};
  if (typeof limitOrOptions === "number") {
    limit = limitOrOptions;
    opts = maybeOptions || {};
  } else if (limitOrOptions !== undefined && limitOrOptions !== null) {
    if (typeof limitOrOptions !== "object") {
      throw new Error("connectivity: invalid domain (INVALID DOMAIN): limit must be a number or options object");
    }
    opts = limitOrOptions;
    if (opts.limit !== undefined && opts.limit !== null) limit = opts.limit;
    else if (opts.maximum !== undefined && opts.maximum !== null) limit = opts.maximum;
    else if (opts.max !== undefined && opts.max !== null) limit = opts.max;
  } else {
    opts = maybeOptions || {};
  }
  var effectiveLimit = parseExplicitLimit(limit);
  var domain = normalizeSearchDomain(bounds);
  if (!start || typeof start !== "object" || !Number.isFinite(Number(start.x)) || !Number.isFinite(Number(start.y))) {
    throw new Error("connectivity: invalid domain (INVALID DOMAIN): start cell required");
  }
  var sx = Math.floor(Number(start.x));
  var sy = Math.floor(Number(start.y));
  if (sx < domain.x || sy < domain.y || sx >= domain.x + domain.width || sy >= domain.y + domain.height) return [];
  var snapshot = opts.snapshot !== undefined && opts.snapshot !== null ? opts.snapshot : null;
  var resolveCollision = null;
  if (snapshot !== null) {
    if (!snapshotCoversBounds(snapshot, domain)) {
      throw new Error("connectivity: world contract violation (WORLD CONTRACT): provided snapshot does not cover the declared domain (domain " + describeDomain(domain) + ")");
    }
    resolveCollision = function (x, y) { return snapshotRequiredCollision(snapshot, x, y); };
  } else {
    var acquired = acquireDomainRead(world, domain);
    snapshot = acquired.snapshot;
    resolveCollision = acquired.resolveCollision;
  }
  if (!isTraversableCollision(resolveCollision(sx, sy))) return [];
  var width = domain.width;
  var height = domain.height;
  var area = width * height;
  var visited = new Uint8Array(area);
  var startIndex = (sy - domain.y) * width + (sx - domain.x);
  visited[startIndex] = 1;
  var queue = [startIndex];
  var discovered = 1;
  for (var head = 0; head < queue.length; head++) {
    var current = queue[head];
    var cx = current % width;
    var cy = Math.floor(current / width);
    var nexts = [];
    if (cx > 0) nexts.push(current - 1);
    if (cx + 1 < width) nexts.push(current + 1);
    if (cy > 0) nexts.push(current - width);
    if (cy + 1 < height) nexts.push(current + width);
    for (var ni = 0; ni < nexts.length; ni++) {
      var next = nexts[ni];
      if (visited[next]) continue;
      var cell = domainCellForIndex(domain, width, next);
      if (!isTraversableCollision(resolveCollision(cell.x, cell.y))) continue;
      if (effectiveLimit !== null && discovered >= effectiveLimit) {
        throw truncatedSearchError(effectiveLimit, domain, "reachable search from start x=" + sx + " y=" + sy + " stopped by explicit limit");
      }
      visited[next] = 1;
      queue.push(next);
      discovered += 1;
    }
  }
  var cells = queue.map(function (index) { return domainCellForIndex(domain, width, index); });
  cells.sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
  return cells;
}

// Compatibility wrapper (Gate C section 5.2): returns the canonical playable
// region in the declared domain. An explicit minimum is an absolute
// override; otherwise the scale-aware default applies. Throws when the
// search is truncated and when the region is below the effective threshold;
// diagnostics state the effective threshold, its source, the observed size,
// the domain and the completeness (C-SCALE-1, section 11).
export function largestWorldFloorRegion(world, bounds, options) {
  var opts = options || {};
  var analysis = analyzeWorldFloorRegion(world, bounds, {
    minimum: Object.prototype.hasOwnProperty.call(opts, "minimum") ? opts.minimum : undefined,
    limit: Object.prototype.hasOwnProperty.call(opts, "limit") ? opts.limit : (Object.prototype.hasOwnProperty.call(opts, "maximum") ? opts.maximum : undefined),
    allowGeneratingReads: opts.allowGeneratingReads,
    snapshot: opts.snapshot !== undefined ? opts.snapshot : null
  });
  assertAnalysisUsable(analysis);
  return analysis.cells.map(function (cell) { return { x: cell.x, y: cell.y }; });
}

export function explorationMetrics(world, accessibleCells, options) {
  var opts = options || {};
  var incomplete = opts.truncated === true || opts.complete === false ||
    (opts.analysis && (opts.analysis.truncated === true || opts.analysis.complete === false));
  if (incomplete) {
    throw new Error("exploration: incomplete region cannot be used as denominator (SEARCH TRUNCATED): pass a complete canonical region");
  }
  var cells = Array.isArray(accessibleCells) ? accessibleCells : [];
  var discovered = 0;
  for (var i = 0; i < cells.length; i++) {
    if (world.isDiscovered(cells[i].x, cells[i].y)) discovered += 1;
  }
  return {
    discovered: discovered,
    accessible: cells.length,
    percent: cells.length ? Math.floor(discovered * 100 / cells.length) : 0
  };
}
