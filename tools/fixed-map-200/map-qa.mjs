// Fixed Map 200 authoring-side Review Anchor / Protected Route analysis (FM-06).
//
// Every function takes a `blockedAt(x, y)` predicate so that the same checks
// run against the production FixedWorldMap.collisionAt() in tests and against
// the authoring-side derived collision in the build tool.
import { PNG } from "pngjs";

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function passableComponents(width, height, blockedAt) {
  const label = new Int32Array(width * height).fill(-1);
  const sizes = [];
  for (let start = 0; start < width * height; start++) {
    const sx = start % width, sy = Math.floor(start / width);
    if (label[start] >= 0 || blockedAt(sx, sy)) continue;
    const id = sizes.length;
    let size = 0;
    const queue = [start];
    label[start] = id;
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const cell = queue[cursor];
      size++;
      const x = cell % width, y = Math.floor(cell / width);
      for (const [dx, dy] of STEPS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (label[next] >= 0 || blockedAt(nx, ny)) continue;
        label[next] = id;
        queue.push(next);
      }
    }
    sizes.push(size);
  }
  const largest = sizes.length ? sizes.indexOf(Math.max(...sizes)) : -1;
  return { label, sizes, largest, largestSize: largest >= 0 ? sizes[largest] : 0 };
}

export function shortestPath(width, height, blockedAt, from, to) {
  const start = from.y * width + from.x, goal = to.y * width + to.x;
  if (blockedAt(from.x, from.y) || blockedAt(to.x, to.y)) return null;
  const previous = new Int32Array(width * height).fill(-2);
  previous[start] = -1;
  const queue = [start];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const cell = queue[cursor];
    if (cell === goal) break;
    const x = cell % width, y = Math.floor(cell / width);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (previous[next] !== -2 || blockedAt(nx, ny)) continue;
      previous[next] = cell;
      queue.push(next);
    }
  }
  if (previous[goal] === -2) return null;
  const path = [];
  for (let cell = goal; cell !== -1; cell = previous[cell]) path.push([cell % width, Math.floor(cell / width)]);
  return path.reverse();
}

export function namedAnchors(review) {
  const anchors = new Map();
  const add = (name, anchor, role) => { if (anchor) anchors.set(name, { ...anchor, role }); };
  add("entry", review.anchors.entry, "entry");
  add("primaryLandmarkAccess", review.anchors.primaryLandmarkAccess, "primaryLandmarkAccess");
  add("exit", review.anchors.exit, "exit");
  for (const [kind, role] of [["secondaryLandmarks", "secondaryLandmark"], ["exits", "exit"], ["activityZones", "activityZone"], ["quietZones", "quietZone"]]) {
    for (const anchor of review.anchors[kind] || []) add(anchor.id, anchor, role);
  }
  return anchors;
}

// Expand axis-aligned waypoint segments into the exact authored route cells.
export function routeCells(waypoints) {
  const cells = [];
  for (let index = 0; index < waypoints.length; index++) {
    const [x, y] = waypoints[index];
    if (index === 0) { cells.push({ x, y, axis: null }); continue; }
    const [px, py] = waypoints[index - 1];
    if (px !== x && py !== y) throw new Error(`route segment ${px},${py} -> ${x},${y} is not axis-aligned`);
    const axis = px !== x ? "x" : "y";
    const length = Math.abs(x - px) + Math.abs(y - py);
    const sx = Math.sign(x - px), sy = Math.sign(y - py);
    if (index === 1) cells[0].axis = axis;
    for (let step = 1; step <= length; step++) cells.push({ x: px + sx * step, y: py + sy * step, axis });
  }
  return cells;
}

export function analyzeReview(width, height, blockedAt, review) {
  const inBounds = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height;
  const components = passableComponents(width, height, blockedAt);
  const anchors = namedAnchors(review);
  const findings = [];
  const anchorRows = [];
  for (const [name, anchor] of anchors) {
    const bounded = inBounds(anchor.x, anchor.y);
    const passable = bounded && !blockedAt(anchor.x, anchor.y);
    const required = anchor.passableRequired !== false;
    const component = passable ? components.label[anchor.y * width + anchor.x] : -1;
    anchorRows.push({ name, role: anchor.role, x: anchor.x, y: anchor.y, inBounds: bounded, passable, passableRequired: required, inLargestComponent: component === components.largest });
    if (!bounded) findings.push(`anchor ${name} is out of bounds`);
    else if (required && !passable) findings.push(`anchor ${name} is not passable`);
  }
  const connections = [];
  for (const [from, to] of review.requiredConnections || []) {
    const a = anchors.get(from), b = anchors.get(to);
    const path = a && b ? shortestPath(width, height, blockedAt, a, b) : null;
    connections.push({ from, to, connected: Boolean(path), pathLength: path ? path.length - 1 : null });
    if (!path) findings.push(`required connection ${from} -> ${to} is broken`);
  }
  const routes = [];
  for (const route of review.protectedRoutes || []) {
    const cells = routeCells(route.waypoints);
    const blocked = cells.filter(cell => !inBounds(cell.x, cell.y) || blockedAt(cell.x, cell.y));
    const minWidth = route.minWidth || 1;
    const narrow = minWidth < 2 ? [] : cells.filter(cell => {
      const sides = cell.axis === "x" ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
      return !sides.some(([dx, dy]) => inBounds(cell.x + dx, cell.y + dy) && !blockedAt(cell.x + dx, cell.y + dy));
    });
    const start = cells[0], end = cells.at(-1);
    const endpoints = [anchors.get(route.from), anchors.get(route.to)];
    const endpointsMatch = Boolean(endpoints[0] && endpoints[1]
      && endpoints[0].x === start.x && endpoints[0].y === start.y && endpoints[1].x === end.x && endpoints[1].y === end.y);
    routes.push({ id: route.id, from: route.from, to: route.to, cells: cells.length, blockedCells: blocked.map(({ x, y }) => [x, y]), narrowCells: narrow.map(({ x, y }) => [x, y]), minWidth, endpointsMatch });
    if (blocked.length) findings.push(`protected route ${route.id} crosses ${blocked.length} blocked cell(s)`);
    if (narrow.length && !route.narrowIntent) findings.push(`protected route ${route.id} has ${narrow.length} cell(s) narrower than ${minWidth} without declared intent`);
    if (!endpointsMatch) findings.push(`protected route ${route.id} endpoints do not match anchors ${route.from}/${route.to}`);
  }
  const intended = new Set((review.intendedEnclosures || []).flatMap(zone => {
    const cells = [];
    for (let y = zone.y; y < zone.y + zone.height; y++) for (let x = zone.x; x < zone.x + zone.width; x++) cells.push(y * width + x);
    return cells;
  }));
  const stray = [];
  for (let cell = 0; cell < width * height; cell++) {
    const id = components.label[cell];
    if (id >= 0 && id !== components.largest && !intended.has(cell)) stray.push([cell % width, Math.floor(cell / width)]);
  }
  if (stray.length) findings.push(`${stray.length} passable cell(s) are outside the main component without declared intent`);
  return {
    components: components.sizes.length,
    largestComponentSize: components.largestSize,
    componentSizes: components.sizes,
    anchors: anchorRows,
    connections,
    routes,
    unintendedEnclosedCells: stray,
    findings,
    pass: findings.length === 0
  };
}

const COLORS = {
  wall: [38, 41, 52], floor: [214, 222, 206], blocking: [206, 72, 64], passableObject: [236, 190, 72],
  decoration: [120, 150, 200], route: [42, 160, 110], anchor: [140, 40, 200], enclosure: [255, 0, 255]
};

// Collision overlay: wall / passable floor / blocking footprint / passable
// object footprint / decoration anchor, with Protected Route cells and Review
// Anchors marked. It is evidence, not a runtime asset.
export function collisionOverlayPng({ width, height, blockedAt, terrainAt, objectAt, decorationAt }, review, { cell = 16 } = {}) {
  const png = new PNG({ width: width * cell, height: height * cell });
  const fill = (x0, y0, w, h, [r, g, b], alpha = 1) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const offset = (y * png.width + x) * 4;
      png.data[offset] = Math.round(png.data[offset] * (1 - alpha) + r * alpha);
      png.data[offset + 1] = Math.round(png.data[offset + 1] * (1 - alpha) + g * alpha);
      png.data[offset + 2] = Math.round(png.data[offset + 2] * (1 - alpha) + b * alpha);
      png.data[offset + 3] = 255;
    }
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const object = objectAt(x, y);
    const color = terrainAt(x, y) === "wall" ? COLORS.wall
      : object ? (object.collision === "blocking" ? COLORS.blocking : COLORS.passableObject)
        : COLORS.floor;
    fill(x * cell, y * cell, cell, cell, color);
    if (blockedAt(x, y) && terrainAt(x, y) !== "wall" && !object) fill(x * cell, y * cell, cell, cell, COLORS.enclosure);
    if (decorationAt(x, y)) fill(x * cell + cell * 3 / 8, y * cell + cell * 3 / 8, cell / 4, cell / 4, COLORS.decoration);
    fill(x * cell, y * cell, cell, 1, [0, 0, 0], .18);
    fill(x * cell, y * cell, 1, cell, [0, 0, 0], .18);
  }
  for (const route of review.protectedRoutes || []) {
    for (const { x, y } of routeCells(route.waypoints)) fill(x * cell + 3, y * cell + 3, cell - 6, cell - 6, COLORS.route, .55);
  }
  for (const [, anchor] of namedAnchors(review)) {
    fill(anchor.x * cell + 2, anchor.y * cell + 2, cell - 4, 2, COLORS.anchor);
    fill(anchor.x * cell + 2, anchor.y * cell + cell - 4, cell - 4, 2, COLORS.anchor);
    fill(anchor.x * cell + 2, anchor.y * cell + 2, 2, cell - 4, COLORS.anchor);
    fill(anchor.x * cell + cell - 4, anchor.y * cell + 2, 2, cell - 4, COLORS.anchor);
  }
  return PNG.sync.write(png);
}

export const COLLISION_OVERLAY_LEGEND = Object.freeze({
  wall: "dark slate", passableFloor: "pale green-grey", blockingObjectFootprint: "red", passableObjectFootprint: "amber",
  decorationAnchor: "small blue square", protectedRoute: "green inset", reviewAnchor: "purple outline", blockedWithoutVisibleCause: "magenta (must not appear)"
});
