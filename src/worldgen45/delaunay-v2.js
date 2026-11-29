import { MOD3_LIMITS } from '../mods3/constants.js';
import { normalizeWorldgen45Bounds } from './canonical-window.js';
import { createTypedValue } from './types.js';

const MAX_POINTS = 1024;
const MAX_COORDINATE = 2_000_000_000;
const sign = value => value > 0 ? 1 : value < 0 ? -1 : 0;
const ordinal = (left, right) => left < right ? -1 : left > right ? 1 : 0;
const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;

// Every finite binary64 value is an integer times a power of two. With the
// coordinate bound below, common-denominator coordinates need at most 1106
// bits, and the degree-four incircle determinant needs fewer than 4432 bits.
function dyadic(value, view) {
  view.setFloat64(0, value, false);
  const bits = view.getBigUint64(0, false);
  const exponent = Number((bits >> 52n) & 2047n);
  const fraction = bits & ((1n << 52n) - 1n);
  const magnitude = exponent ? fraction | (1n << 52n) : fraction;
  return { integer: bits >> 63n ? -magnitude : magnitude, exponent: exponent ? exponent - 1075 : -1074 };
}

function predicates(points, budget) {
  let exact;
  const integers = () => {
    if (!exact) {
      const view = new DataView(new ArrayBuffer(8));
      const rows = points.map(point => [dyadic(point.x, view), dyadic(point.y, view)]);
      const exponent = Math.min(...rows.flatMap(row => row.filter(value => value.integer !== 0n).map(value => value.exponent)), 0);
      exact = rows.map(row => row.map(value => value.integer << BigInt(value.exponent - exponent)));
    }
    return exact;
  };
  const orient = (ai, bi, ci) => {
    budget.consume('evaluations');
    const a = points[ai], b = points[bi], c = points[ci];
    const left = (b.x - a.x) * (c.y - a.y), right = (b.y - a.y) * (c.x - a.x);
    const determinant = left - right;
    // The filter only accepts a sign outside the binary64 roundoff bound.
    const magnitude = Math.abs(left) + Math.abs(right);
    if (magnitude > 1e-280 && Math.abs(determinant) > 3.3306690738754716e-16 * magnitude) return sign(determinant);
    const values = integers(), [ax, ay] = values[ai], [bx, by] = values[bi], [cx, cy] = values[ci];
    return sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  };
  const incircle = (ai, bi, ci, di) => {
    budget.consume('evaluations');
    const a = points[ai], b = points[bi], c = points[ci], d = points[di];
    const ax = a.x - d.x, ay = a.y - d.y, bx = b.x - d.x, by = b.y - d.y, cx = c.x - d.x, cy = c.y - d.y;
    const ab = ax * by - bx * ay, bc = bx * cy - cx * by, ca = cx * ay - ax * cy;
    const aa = ax * ax + ay * ay, bb = bx * bx + by * by, cc = cx * cx + cy * cy;
    const determinant = aa * bc + bb * ca + cc * ab;
    const permanent = (Math.abs(bx * cy) + Math.abs(cx * by)) * aa
      + (Math.abs(cx * ay) + Math.abs(ax * cy)) * bb + (Math.abs(ax * by) + Math.abs(bx * ay)) * cc;
    if (permanent > 1e-280 && Math.abs(determinant) > 1.1102230246251577e-15 * permanent) return sign(determinant);
    const values = integers(), [aX, aY] = values[ai], [bX, bY] = values[bi], [cX, cY] = values[ci], [dX, dY] = values[di];
    const x = aX - dX, y = aY - dY, u = bX - dX, v = bY - dY, r = cX - dX, s = cY - dY;
    return sign((x * x + y * y) * (u * s - r * v)
      + (u * u + v * v) * (r * y - x * s) + (r * r + s * s) * (x * v - u * y));
  };
  return { orient, incircle };
}

export function runDelaunayV2({ inputs, budget, maxMemoryBytes }) {
  const source = inputs.points?.value?.items;
  if (!Array.isArray(source) || source.length < 1 || source.length > MAX_POINTS) throw new Error('delaunay-v2 requires 1..1024 points');
  const rows = source.map((value, index) => {
    if (!value || typeof value !== 'object' || (Array.isArray(value) && value.length !== 2)) throw new Error('delaunay-v2 point requires a coordinate object or two-number array');
    const x = Array.isArray(value) ? value[0] : value.x, y = Array.isArray(value) ? value[1] : value.y;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)
      || Math.abs(x) > MAX_COORDINATE || Math.abs(y) > MAX_COORDINATE) throw new Error('delaunay-v2 point coordinate is outside the finite number coordinate range');
    const hasId = Object.prototype.hasOwnProperty.call(value, 'id');
    if (hasId && (typeof value.id !== 'string' || !value.id.length || value.id.length > 256)) throw new Error('delaunay-v2 point ID must be a nonempty string of at most 256 characters');
    return { id: hasId ? value.id : `point-${index + 1}`, x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
  }).sort((a, b) => a.x - b.x || a.y - b.y || ordinal(a.id, b.id));
  const bounds = normalizeWorldgen45Bounds(inputs.points.value.bounds || {
    x: Math.floor(rows[0].x), y: Math.floor(Math.min(...rows.map(point => point.y))),
    width: Math.floor(rows.at(-1).x) - Math.floor(rows[0].x) + 1,
    height: Math.floor(Math.max(...rows.map(point => point.y))) - Math.floor(Math.min(...rows.map(point => point.y))) + 1
  }, 'delaunay-v2.points.bounds');
  if (rows.some(point => point.x < bounds.x || point.y < bounds.y || point.x >= bounds.x + bounds.width || point.y >= bounds.y + bounds.height)) throw new Error('delaunay-v2 point lies outside declared bounds');
  // Includes conservative JS record/Map overhead, two simultaneous triangle
  // snapshots (at most 2n each), <=7n cavity edges, exact coordinates and scratch.
  const memoryBreakdown = { pointSnapshotBytes: rows.length * 512, exactCoordinateBytes: rows.length * 512,
    triangleWorkspaceBytes: rows.length * 2048, edgeWorkspaceBytes: rows.length * 4096,
    outputSnapshotBytes: rows.length * 1024, predicateWorkspaceBytes: 32_768, metadataSnapshotBytes: 32_768 };
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (memoryEstimateBytes > Number(maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes)) throw new Error('delaunay-v2 memory estimate exceeds maxMemoryBytes');
  const points = [], duplicatePoints = [], ids = new Map();
  for (const row of rows) {
    const previousId = ids.get(row.id);
    if (previousId && (previousId.x !== row.x || previousId.y !== row.y)) throw new Error('delaunay-v2 point ID refers to different coordinates');
    ids.set(row.id, row);
    const previous = points.at(-1);
    if (previous && previous.x === row.x && previous.y === row.y) {
      let duplicate = duplicatePoints.at(-1);
      if (duplicate?.representativeIndex !== points.length - 1) {
        duplicate = { representativeIndex: points.length - 1, ids: [previous.id] };
        duplicatePoints.push(duplicate);
      }
      duplicate.ids.push(row.id);
    } else points.push(row);
  }
  const { orient, incircle } = predicates(points, budget);
  budget.consume('iterations', points.length);
  let initial = 2, initialSign = 0;
  while (initial < points.length && !(initialSign = orient(0, 1, initial))) initial++;
  let triangles = [], hull = points.map((_, index) => index);
  if (initial < points.length) {
    hull = Array.from({ length: initial }, (_, index) => index);
    if (initialSign < 0) hull.reverse();
    hull.push(initial);
    for (let index = 0; index < initial - 1; index++) triangles.push(initialSign > 0 ? [index, index + 1, initial] : [index + 1, index, initial]);
    // Lexicographic insertion always lies outside the current hull. Combine
    // visible hull fans with the empty-circle cavity by toggling shared edges.
    // No finite or infinite artificial vertices influence the triangulation.
    for (let point = initial + 1; point < points.length; point++) {
      const visible = hull.map((vertex, index) => orient(vertex, hull[(index + 1) % hull.length], point) < 0);
      const start = visible.findIndex((value, index) => value && !visible[(index + hull.length - 1) % hull.length]);
      if (start < 0) throw new Error('delaunay-v2 exterior insertion has no visible hull edge');
      let count = 0;
      while (count < hull.length && visible[(start + count) % hull.length]) count++;
      const boundary = new Map();
      const toggle = (a, b) => { const key = edgeKey(a, b); if (boundary.has(key)) boundary.delete(key); else boundary.set(key, [a, b]); };
      const retained = [];
      for (const triangle of triangles) {
        if (incircle(...triangle, point) >= 0) for (let index = 0; index < 3; index++) toggle(triangle[index], triangle[(index + 1) % 3]);
        else retained.push(triangle);
      }
      for (let index = 0; index < hull.length; index++) if (visible[index]) toggle(hull[index], hull[(index + 1) % hull.length]);
      for (const [a, b] of boundary.values()) {
        const direction = orient(a, b, point);
        if (direction) retained.push(direction > 0 ? [a, b, point] : [b, a, point]);
      }
      triangles = retained;
      const nextHull = [hull[start], point];
      for (let index = count; index < hull.length; index++) nextHull.push(hull[(start + index) % hull.length]);
      hull = nextHull;
    }
  }
  // Preserve CCW orientation, rotate to the smallest index, then sort rows.
  triangles = triangles.map(triangle => { const first = triangle.indexOf(Math.min(...triangle)); return triangle.slice(first).concat(triangle.slice(0, first)); })
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const edgeMap = new Map();
  for (const triangle of triangles) for (let index = 0; index < 3; index++) {
    const a = triangle[index], b = triangle[(index + 1) % 3];
    edgeMap.set(edgeKey(a, b), [Math.min(a, b), Math.max(a, b)]);
  }
  if (!triangles.length) for (let index = 1; index < points.length; index++) edgeMap.set(edgeKey(index - 1, index), [index - 1, index]);
  const edges = [...edgeMap.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([from, to], index) => ({
    id: `edge-${index + 1}`, from, to, weight: Math.hypot(points[to].x - points[from].x, points[to].y - points[from].y)
  }));
  return { graph: createTypedValue('graph', { bounds, points, edges, triangles, hullIndices: hull,
    algorithm: 'delaunay', algorithmVersion: 'delaunay-v2', canonicalStrategy: 'finite-single-window',
    degeneracy: triangles.length ? 'triangulation' : points.length > 1 ? 'collinear-chain' : 'single-point',
    duplicatePoints, memoryEstimateBytes, memoryBreakdown }) };
}
