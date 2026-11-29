import { combineSeed, createDeterministicRng } from "../mods3/hash.js";
import { createFantasyNaturalField } from "./fantasy-natural.js";

const FLOOR = 1;
const TRAIL = 2;
const LANDMARK = 3;
const TAU = Math.PI * 2;
const REGION_CACHE_SIZE = 96;
const cachedRegions = new Map();
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const number = (value, fallback, min, max) => clamp(Number.isFinite(value) ? value : fallback, min, max);
const integer = (...args) => Math.round(number(...args));
const interpolate = (a, b, t) => a + (b - a) * t;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cardinal = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function nearestPoint(points, position) {
  return points.reduce((nearest, point) => distance(point, position) < distance(nearest, position) ? point : nearest);
}

function grammarList(value) {
  const entries = Array.isArray(value) ? value : String(value ?? "").split("+").filter(Boolean);
  return [...new Set(entries)].slice(0, 12);
}

function regionProfile(params, seed, rx, ry) {
  const grammars = grammarList(params.grammars);
  if (!grammars.includes("Convergence")) return { ...params, grammars };
  const variants = (params.convergenceProfiles?.length ? params.convergenceProfiles : params.convergence ?? []).slice(0, 8);
  if (!variants.length) return { ...params, grammars: ["Organic Province", "Nested Rings"] };
  // Each nearby set of nine regions represents every member. Separate groups
  // of regions have independent seeded permutations, with no repeating bands.
  const blockX = Math.floor(rx / 3), blockY = Math.floor(ry / 3);
  const random = createDeterministicRng(combineSeed(seed, blockX, blockY, "confluence"));
  const order = Array.from({ length: 9 }, (_, index) => index % variants.length);
  for (let index = order.length - 1; index > 0; index--) {
    const pick = Math.floor(random() * (index + 1));
    [order[index], order[pick]] = [order[pick], order[index]];
  }
  const selected = variants[order[(ry - blockY * 3) * 3 + rx - blockX * 3]];
  const variant = Array.isArray(selected) || typeof selected === "string" ? { grammars: selected } : selected;
  return { ...params, ...variant, grammars: grammarList(variant.grammars) };
}

function makeRegion(size, random, center) {
  const cells = new Uint8Array(size * size);
  function set(x, y, value) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const index = y * size + x;
    cells[index] = Math.max(cells[index], value);
  }
  function paint(left, top, right, bottom, includes, value) {
    for (let y = Math.max(0, Math.ceil(top)); y <= Math.min(size - 1, Math.floor(bottom)); y++) {
      for (let x = Math.max(0, Math.ceil(left)); x <= Math.min(size - 1, Math.floor(right)); x++) {
        if (includes(x, y)) set(x, y, value);
      }
    }
  }
  function room([cx, cy], rx, ry = rx, { shape = "round", angle = 0, value = FLOOR } = {}) {
    const extent = Math.max(rx, ry);
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    paint(cx - extent * 1.42, cy - extent * 1.42, cx + extent * 1.42, cy + extent * 1.42, (x, y) => {
      const dx = x - cx, dy = y - cy;
      const u = (dx * cosine + dy * sine) / rx, v = (-dx * sine + dy * cosine) / ry;
      if (shape === "square") return Math.max(Math.abs(u), Math.abs(v)) <= 1;
      if (shape === "rough") return u * u + v * v <= 1 + Math.sin((x - y) * 1.6) * .13;
      return u * u + v * v <= 1;
    }, value);
  }
  function stroke(a, b, radius, value = TRAIL) {
    const [ax, ay] = a, [bx, by] = b, dx = bx - ax, dy = by - ay;
    const length2 = dx * dx + dy * dy;
    paint(Math.min(ax, bx) - radius, Math.min(ay, by) - radius,
      Math.max(ax, bx) + radius, Math.max(ay, by) + radius, (x, y) => {
        const t = length2 ? clamp(((x - ax) * dx + (y - ay) * dy) / length2, 0, 1) : 0;
        return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 <= radius * radius;
      }, value);
  }
  function path(points, radius, value = TRAIL) {
    for (let i = 1; i < points.length; i++) stroke(points[i - 1], points[i], radius, value);
  }
  // Bends keep the terrain's own orientation and stay within the region.
  function route(a, b, radius, bend = 0, value = TRAIL) {
    const mid = [(a[0] + b[0]) * .5, (a[1] + b[1]) * .5];
    const length = distance(a, b) || 1;
    mid[0] = clamp(mid[0] + (b[1] - a[1]) * bend / length, 1, size - 2);
    mid[1] = clamp(mid[1] - (b[0] - a[0]) * bend / length, 1, size - 2);
    path([a, mid, b], radius, value);
  }
  function landmark(point) {
    set(Math.round(point[0]), Math.round(point[1]), LANDMARK);
  }
  return { cells, size, center, random, room, stroke, path, route, landmark };
}

function regionPortals(seed, rx, ry, size) {
  const edge = (x, y, axis) => Math.round(size * (.24 + .52 * (combineSeed(seed, x, y, axis) / 0x1_0000_0000)));
  return [
    [-1, edge(rx - 1, ry, "vertical-edge")],
    [size, edge(rx, ry, "vertical-edge")],
    [edge(rx, ry - 1, "horizontal-edge"), -1],
    [edge(rx, ry, "horizontal-edge"), size]
  ];
}

function connectPortals(region, portals, exits, width) {
  for (const portal of portals) region.stroke(portal, nearestPoint(exits, portal), width);
}

function zoneRoom(region, point, rx, ry, style, roomScale) {
  region.room(point, rx * roomScale, ry * roomScale, style);
}

function buildMaze(region, profile, has, district = null) {
  const { size, random } = region;
  const cells = integer(profile.cells, 6, 4, 8);
  const width = profile.passageWidth;
  const [left, top, right, bottom] = district ?? [5, 5, size - 6, size - 6];
  const spacingX = (right - left) / (cells - 1), spacingY = (bottom - top) / (cells - 1);
  const spacing = Math.min(spacingX, spacingY);
  const jitter = spacing * (profile.roughness ?? .25) * .26;
  const nodes = Array.from({ length: cells * cells }, (_, index) => {
    const x = index % cells, y = Math.floor(index / cells);
    return [left + x * spacingX + (random() * 2 - 1) * jitter, top + y * spacingY + (random() * 2 - 1) * jitter];
  });
  const neighbors = index => cardinal.map(([dx, dy]) => [index % cells + dx, Math.floor(index / cells) + dy])
    .filter(([x, y]) => x >= 0 && x < cells && y >= 0 && y < cells)
    .map(([x, y]) => y * cells + x);
  const active = [Math.floor(random() * nodes.length)];
  const visited = new Set(active);
  const passages = new Set();
  const key = (a, b) => nodes.length * Math.min(a, b) + Math.max(a, b);
  const paintConnection = (a, b) => {
    passages.add(key(a, b));
    const variableWidth = Math.min(width * (.83 + random() * .34), spacing * .32);
    region.route(nodes[a], nodes[b], Math.max(1, variableWidth), (random() * 2 - 1) * jitter * .7);
  };
  // Growing-tree maze. Choosing both recent and older frontier cells yields
  // branching and some longer corridors, then chosen cross-links add loops.
  while (active.length) {
    const position = random() < .60 ? active.length - 1 : Math.floor(random() * active.length);
    const index = active[position];
    const open = neighbors(index).filter(next => !visited.has(next));
    if (!open.length) active.splice(position, 1);
    else {
      const next = open[Math.floor(random() * open.length)];
      visited.add(next);
      active.push(next);
      paintConnection(index, next);
    }
  }
  for (let index = 0; index < nodes.length; index++) {
    for (const next of neighbors(index)) if (next > index && !passages.has(key(index, next))
      && random() < profile.loopChance) paintConnection(index, next);
  }
  const rough = has("Cellular Chambers") || has("Organic Province") || has("Fractured Strata");
  const hallCount = Math.ceil(profile.branches / 2);
  const halls = Array.from({ length: hallCount }, (_, index) =>
    Math.floor(nodes.length * (.05 + (index + .10 + random() * .72) / hallCount * .90)));
  for (let index = 0; index < nodes.length; index++) {
    const hall = halls.includes(index);
    const periodic = has("Periodic Pattern") && (index % cells + Math.floor(index / cells)) % 3 === 0;
    if (!hall && !periodic && random() > (rough ? .32 : .14)) continue;
    const radius = spacing * (hall ? .47 : .26 + random() * .16);
    zoneRoom(region, nodes[index], radius, radius * (.65 + random() * .35), { shape: rough ? "rough" : "square" }, profile.roomScale);
    if (hall) region.landmark(nodes[index]);
  }
  return nodes;
}

function polar(center, radius, angle, shape = "circular") {
  const x = Math.cos(angle), y = Math.sin(angle);
  let scale = 1;
  if (shape === "square") scale = 1 / Math.max(Math.abs(x), Math.abs(y));
  if (shape === "octagonal") {
    const sector = Math.PI / 4;
    const offset = ((angle % sector) + sector) % sector;
    scale = Math.cos(Math.PI / 8) / Math.cos(offset - Math.PI / 8);
  }
  return [center[0] + radius * scale * x, center[1] + radius * scale * y];
}

function arc(center, radius, angle, length, shape) {
  const steps = Math.max(1, Math.ceil(Math.abs(length) * radius / 2));
  return Array.from({ length: steps + 1 }, (_, i) => polar(center, radius, angle + length * i / steps, shape));
}

function buildRings(region, profile, has, center, outerRadius) {
  const { random } = region;
  const shape = ["square", "octagonal"].includes(profile.ringShape) ? profile.ringShape : "circular";
  const width = Math.min(profile.passageWidth, outerRadius / (profile.ringCount * 3));
  const radiusAt = index => outerRadius * (index + 1) / profile.ringCount;
  const angle = random() * TAU;
  const rough = has("Fractured Strata");
  const gateCount = 1 + Math.ceil(profile.branches / 2);
  const directions = orbit => Array.from({ length: gateCount }, (_, side) =>
    angle + side * TAU / gateCount + orbit * .54 + (random() - .5) * (.24 + .37 * profile.roughness));
  const landmarks = [];
  for (let index = 0; index < profile.ringCount; index++) {
    const radius = radiusAt(index);
    const points = arc(center, radius, 0, TAU, shape);
    region.path(points, Math.max(1, width));
    const gates = directions(index);
    for (const bearing of gates) {
      const destination = polar(center, radius, bearing, shape);
      const start = polar(center, index ? radiusAt(index - 1) : 0, rough ? bearing - .26 : bearing, shape);
      region.stroke(start, destination, Math.max(1, width * .84));
      const plaza = polar(center, radius, bearing + Math.PI / 5, shape);
      zoneRoom(region, plaza, width * (has("Settlement Hierarchy") ? 2.25 : 1.66), width * 1.35,
        { shape: has("Settlement Hierarchy") ? "square" : "round", angle: bearing }, profile.roomScale);
      landmarks.push(plaza);
    }
  }
  region.room(center, radiusAt(0) * .60);
  region.landmark(center);
  region.landmark(landmarks[Math.floor(random() * landmarks.length)]);
  return arc(center, outerRadius, 0, TAU, shape);
}

function buildSpiral(region, profile, has, portals) {
  const { size, center, random } = region;
  const width = Math.min(profile.passageWidth, size / 31);
  const courtyard = Math.max(3, size * .077 * profile.roomScale);
  const radius = size * .33;
  const rotation = random() * TAU;
  const hand = random() < .5 ? -1 : 1;
  const turns = Math.min(profile.turns, (radius - courtyard) / (2 * width + 1.7));
  const shape = has("Nested Rings") ? profile.ringShape : "circular";
  const steps = Math.ceil(TAU * turns * radius / 2);
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    return polar(center, interpolate(radius, courtyard, t), rotation + hand * turns * TAU * t, shape);
  });
  region.path(points, width);
  region.stroke(points.at(-1), center, width);
  region.room(center, courtyard);
  region.landmark(center);
  const approachRadius = size * .41;
  const approach = polar(center, approachRadius, rotation, shape);
  region.stroke(points[0], approach, width);
  if (has("Nested Rings")) {
    const outerOffset = 2 * width + 1.65;
    const ringCount = Math.min(profile.ringCount, Math.floor((approachRadius - radius) / outerOffset));
    for (let index = 1; index < ringCount; index++) {
      region.path(arc(center, approachRadius - index * outerOffset, 0, TAU, shape), width);
    }
    const exits = arc(center, approachRadius, 0, TAU, shape);
    region.path(exits, width);
    connectPortals(region, portals, exits, width);
  } else for (const portal of portals) {
    const bearing = Math.atan2(portal[1] - center[1], portal[0] - center[0]);
    const gap = ((rotation - bearing + Math.PI * 3) % TAU) - Math.PI;
    region.stroke(portal, polar(center, approachRadius, bearing, shape), width);
    region.path(arc(center, approachRadius, bearing, gap, shape), width);
  }
  for (let branch = 0; branch < profile.branches; branch++) {
    const t = (branch + 1) / (profile.branches + 1);
    const anchor = points[Math.round(t * steps)];
    const adjacent = points[Math.min(points.length - 1, Math.round(t * steps) + 1)];
    const tangent = Math.atan2(adjacent[1] - anchor[1], adjacent[0] - anchor[0]);
    const depth = Math.max(width + 1, (radius - courtyard) / Math.max(2, turns) * .45);
    const side = polar(anchor, depth, tangent + (branch % 2 ? -1 : 1) * Math.PI / 2);
    region.stroke(anchor, side, Math.max(1, width * .71));
    region.room(side, Math.min(depth * .54, width + .8), width * .72,
      { shape: has("Fractured Strata") ? "rough" : "round", angle: tangent });
    if (branch === Math.floor(profile.branches / 2)) region.landmark(side);
  }
}

function buildDistricts(region, profile, has, portals) {
  const { size, center, random } = region;
  const { passageWidth: width, roomScale, branches, roughness, loopChance } = profile;
  const axial = has("Axial Pilgrimage") || profile.layout === "axial";
  const braided = has("Braided Flow");
  const fractured = has("Fractured Strata");
  const urban = has("Grid City") || has("Settlement Hierarchy");
  const islands = has("Archipelago Bridges");
  const organic = has("Organic Province") || has("Voronoi Province");
  const cellular = has("Cellular Chambers");
  const network = has("Corridor Network");
  const majorAxis = random() < .5 ? 0 : 1;
  const armCount = urban ? Math.max(branches, profile.cells) : branches + (network || organic ? 2 : 1);
  const court = size * (urban ? .115 : islands ? .165 : axial ? .10 : .14);
  zoneRoom(region, center, court, court * (axial ? .7 : .82),
    { shape: urban ? "square" : cellular || organic || islands ? "rough" : "round" }, roomScale);
  region.landmark(center);
  const anchors = [];
  const grid = urban && has("Grid City");
  for (let index = 0; index < armCount; index++) {
    const sector = index * TAU / armCount + (random() - .5) * (.63 + roughness);
    const length = size * (.25 + random() * .12);
    let anchor = polar(center, length, sector);
    if (grid) {
      const block = size / (profile.cells + 2);
      anchor = anchor.map(value => Math.round(value / block) * block);
    } else if (axial) {
      const along = ((index + .6) / armCount - .5) * size * .76;
      anchor = [...center];
      anchor[majorAxis] += along;
      anchor[1 - majorAxis] += (index % 2 === 0 ? 1 : -1) * size * (.12 + random() * .12);
    }
    anchor = anchor.map(value => clamp(value, 6, size - 7));
    const room = size * (islands ? .10 : urban ? .077 : cellular ? .098 : fractured ? .093 : .106);
    const roomX = room * (.72 + random() * .62), roomY = room * (.56 + random() * .50);
    const style = { shape: urban ? "square" : cellular || organic || fractured || islands ? "rough" : "round", angle: urban ? 0 : sector };
    zoneRoom(region, anchor, roomX, roomY, style, roomScale);
    if (grid) region.path([center, [anchor[0], center[1]], anchor], width * .86);
    else if (axial) {
      const along = [...center];
      along[majorAxis] = anchor[majorAxis];
      const bend = (random() - .5) * size * (.08 + roughness * .14);
      region.route(center, along, width, bend * .72);
      region.route(along, anchor, Math.max(1, width * .74), bend);
    } else {
      const root = index > 1 && (network || cellular) && random() < .61 ? nearestPoint(anchors, anchor) : center;
      region.route(root, anchor, Math.max(1, width * (.73 + random() * .32)),
        (random() - .5) * size * (fractured ? .20 : .08 + roughness * .16));
    }
    if (index === 0 || index === Math.round(armCount * .55)) region.landmark(anchor);
    anchors.push(anchor);
  }
  for (let index = 1; index < anchors.length; index++) {
    const previous = anchors[index - 1], next = anchors[index];
    if (braided) {
      // Paired paths share bridgeable junctions but diverge through the flood
      // corridor. Reversed bend creates banks around the uncarved middle.
      const bend = size * (.09 + random() * .08);
      region.route(previous, next, Math.max(1, width * .86), bend);
      if (index % 2 || random() < .4) region.route(previous, next, Math.max(1, width * .73), -bend);
    } else if (random() < loopChance + (urban ? .28 : 0) && distance(previous, next) < size * .53) {
      if (grid) region.path([previous, [next[0], previous[1]], next], width * .83);
      else region.route(previous, next, Math.max(1, width * .84), (random() - .5) * size * .1);
    }
  }
  if (axial) {
    const centerline = portals.slice(majorAxis * 2, majorAxis * 2 + 2);
    for (const portal of centerline) {
      region.route(portal, center, width * 1.12, (random() - .5) * size * (.14 + roughness * .16));
    }
    connectPortals(region, portals.filter(portal => !centerline.includes(portal)), [center, ...anchors], Math.max(1, width * .75));
  } else connectPortals(region, portals, [center, ...anchors], width);
}

function removeDetachedRasterTips(region, portal) {
  const { size, cells } = region;
  const queue = new Uint16Array(cells.length);
  const visited = new Uint8Array(cells.length);
  const start = portal[1] * size; // Inside edge of the western crossing.
  queue[0] = start;
  visited[start] = 1;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const index = queue[head], x = index % size, y = Math.floor(index / size);
    for (const [dx, dy] of cardinal) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const target = ny * size + nx;
      if (!visited[target] && cells[target]) {
        visited[target] = 1;
        queue[tail++] = target;
      }
    }
  }
  for (let index = 0; index < cells.length; index++) if (!visited[index]) cells[index] = 0;
}

function extendConnectedTerrain(region, sampler, baseX, baseY, profile, has) {
  const { size, cells } = region;
  const circuit = has("Spiral") || has("Nested Rings");
  const constrained = circuit || has("Archipelago Bridges") || has("Maze") || has("Grid City")
    || has("Settlement Hierarchy") || has("Cellular Chambers") || has("Fractured Strata");
  const island = has("Archipelago Bridges");
  const limit = circuit ? Math.max(1, Math.floor(profile.passageWidth))
    : constrained ? Math.round(size * (island ? .13 : has("Maze") ? .034 : .074)) : size;
  const edgeThreshold = circuit ? .20 : island ? .02 : (has("Maze") ? .17 : .10) + profile.roughness * .04;
  const visited = new Uint8Array(cells.length);
  const queue = new Uint16Array(cells.length);
  const steps = new Uint8Array(cells.length);
  let tail = 0;
  for (let index = 0; index < cells.length; index++) if (cells[index]) {
    visited[index] = 1;
    queue[tail++] = index;
  }
  for (let head = 0; head < tail; head++) {
    const index = queue[head], x = index % size, y = Math.floor(index / size);
    if (steps[index] >= limit) continue;
    for (const [dx, dy] of cardinal) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const target = ny * size + nx;
      if (visited[target]) continue;
      visited[target] = 1;
      // Keep the seams on reciprocal portals for sculpted districts. Pure
      // provinces blend broad openings across planning boundaries.
      if (constrained && (nx < 2 || nx >= size - 2 || ny < 2 || ny >= size - 2)) continue;
      const { open, field, landmark } = sampler(baseX + nx, baseY + ny);
      if (!open || (constrained && field < edgeThreshold)) continue;
      cells[target] = landmark ? LANDMARK : FLOOR;
      steps[target] = steps[index] + 1;
      queue[tail++] = target;
    }
  }
}

function normalizeProfile(params) {
  return {
    ...params,
    passageWidth: number(params.passageWidth, 1.65, 1, 3.5),
    roomScale: number(params.roomScale, 1, .65, 1.6),
    loopChance: number(params.loopChance, .18, 0, .40),
    roughness: number(params.roughness, .45, 0, 1),
    ringCount: integer(params.ringCount, 3, 2, 4),
    turns: number(params.turns, 2, 1.3, 2.8),
    branches: integer(params.branches, 4, 1, 5),
    cells: integer(params.cells, 6, 4, 8)
  };
}

function generateRegion(seed, params, rx, ry, size) {
  const profile = normalizeProfile(regionProfile(params, seed, rx, ry));
  const has = grammar => profile.grammars.includes(grammar);
  const random = createDeterministicRng(combineSeed(seed, rx, ry, "fantasy-exploration-v2"));
  const offset = Math.floor(size / 2);
  const baseX = rx * size - offset, baseY = ry * size - offset;
  const center = rx === 0 && ry === 0
    ? [offset, offset] : [offset + (random() - .5) * size * .14, offset + (random() - .5) * size * .14];
  const region = makeRegion(size, random, center);
  const portals = regionPortals(seed, rx, ry, size);
  if (has("Spiral")) {
    buildSpiral(region, profile, has, portals);
  } else if (has("Maze")) {
    if (has("Nested Rings")) {
      const anchors = buildMaze(region, profile, has, [4, 6, size * .46, size - 7]);
      const exits = buildRings(region, profile, has, [size * .73, center[1]], size * .21);
      const join = nearestPoint(exits, [0, center[1]]);
      region.stroke(join, nearestPoint(anchors, join), profile.passageWidth);
      connectPortals(region, portals, [...anchors, ...exits], profile.passageWidth);
    } else {
      const anchors = buildMaze(region, profile, has);
      connectPortals(region, portals, anchors, profile.passageWidth);
    }
  } else if (has("Nested Rings")) {
    const exits = buildRings(region, profile, has, center, size * .38);
    connectPortals(region, portals, exits, profile.passageWidth);
  } else buildDistricts(region, profile, has, portals);
  removeDetachedRasterTips(region, portals[0]);
  if (profile.naturalProfile) {
    extendConnectedTerrain(region, createFantasyNaturalField(seed, profile.naturalProfile), baseX, baseY, profile, has);
  }
  // The existing Fantasy Realms authored origin gate remains reachable even
  // when the core grammar places its own rooms just off the origin.
  if (rx === 0 && ry === 0 && !region.cells[offset * size + offset]) {
    const entries = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (region.cells[y * size + x]) entries.push([x, y]);
    }
    region.stroke(center, nearestPoint(entries, center), Math.max(1, profile.passageWidth));
  }
  return region.cells;
}

function regionFor(key, create) {
  const hit = cachedRegions.get(key);
  if (hit) {
    cachedRegions.delete(key);
    cachedRegions.set(key, hit);
    return hit;
  }
  const value = create();
  if (cachedRegions.size === REGION_CACHE_SIZE) cachedRegions.delete(cachedRegions.keys().next().value);
  cachedRegions.set(key, value);
  return value;
}

// Only the Fantasy Realms v2 graph routes here. A tile depends on its world
// coordinates, profile and seed, with neighboring plans sharing portals.
export function createFantasyExplorationField(context, params) {
  const { bounds, seed } = context;
  const { x: left, y: top, width, height } = bounds;
  const size = integer(params.regionSize, 64, 48, 100);
  const center = Math.floor(size / 2);
  const data = new Float32Array(width * height);
  const profileKey = JSON.stringify(params);
  const lastY = top + height - 1, lastX = left + width - 1;
  const regionX = x => Math.floor((x + center) / size);
  const regionY = y => Math.floor((y + center) / size);
  for (let ry = regionY(top); ry <= regionY(lastY); ry++) for (let rx = regionX(left); rx <= regionX(lastX); rx++) {
    const baseX = rx * size - center, baseY = ry * size - center;
    const cells = regionFor(`${seed}:${rx}:${ry}:${profileKey}`, () => generateRegion(seed, params, rx, ry, size));
    const columnLeft = Math.max(left, baseX), columnRight = Math.min(lastX, baseX + size - 1);
    const span = columnRight - columnLeft + 1;
    for (let y = Math.max(top, baseY); y <= Math.min(lastY, baseY + size - 1); y++) {
      const start = (y - baseY) * size + columnLeft - baseX;
      data.set(cells.subarray(start, start + span), (y - top) * width + columnLeft - left);
    }
  }
  return { kind: "scalar", bounds, width, height, data };
}
