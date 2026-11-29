// Fixed Map 200 design painter (FM-06 redesign).
//
// A small, deterministic painting toolkit that produces the same
// "fixed-map-200-layout-v1" authoring sources the compiler reads. It exists so
// that organic shapes (clearings, rivers, ponds, tree lines, ruined walls) can
// be authored as intent (regions, curves, stamps) instead of hand-typed ASCII.
// Everything is seeded: the same design script always emits the same layout.
//
// The painter owns no game rules. Every result still goes through the layout
// compiler, the production MOD 3.0 validator and the review analysis in
// build-fm06.mjs.
import { CORE_VISUAL_LIBRARY } from "../../../src/core-visuals/catalog.js";
import { rotatedObjectFootprint } from "../../../src/core-visuals/bindings.js";

export const LAYOUT_FORMAT = "fixed-map-200-layout-v1";
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise in [0, 1) with optional octaves.
export function makeNoise(seed) {
  const hash = (x, y) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = t => t * t * (3 - 2 * t);
  const base = (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = smooth(x - x0), fy = smooth(y - y0);
    const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y, scale = 8, octaves = 2) => {
    let sum = 0, amplitude = 1, total = 0, frequency = 1 / scale;
    for (let octave = 0; octave < octaves; octave++) {
      sum += base(x * frequency + octave * 17.3, y * frequency - octave * 9.1) * amplitude;
      total += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return sum / total;
  };
}

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const lerp = (a, b, t) => a + (b - a) * t;

// Sample a Catmull-Rom-style smooth curve through control points.
export function curve(points, perSegment = 16) {
  if (points.length < 3) return points.slice();
  const out = [];
  const p = index => points[clamp(index, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let step = 0; step < perSegment; step++) {
      const t = step / perSegment, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(axis => 0.5 * ((2 * p1[axis]) + (-p0[axis] + p2[axis]) * t + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3)));
    }
  }
  out.push(points.at(-1));
  return out;
}

const libraryAsset = id => CORE_VISUAL_LIBRARY.asset(id);

export class Canvas {
  constructor({ width, height, seed = 1 }) {
    this.width = width;
    this.height = height;
    this.random = mulberry32(seed);
    this.noise = makeNoise(seed);
    this.legend = { floor: {}, wall: {}, object: {}, decoration: {} };
    this.chars = { terrain: new Map(), object: new Map(), decoration: new Map() };
    this.terrain = Array.from({ length: width * height }, () => null);
    this.objectAt = Array.from({ length: width * height }, () => null);
    this.decorationAt = Array.from({ length: width * height }, () => null);
    this.occupied = new Map();
    this.reserved = new Set();
    this.removable = new Set();
    this.objects = new Map();
    this.lights = [];
  }

  index(x, y) { return y * this.width + x; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  interior(x, y) { return x > 0 && y > 0 && x < this.width - 1 && y < this.height - 1; }

  // --- legend -------------------------------------------------------------
  floor(name, ch, materialSet, material, appearance) {
    this.#claim("terrain", ch, name);
    this.legend.floor[ch] = { materialSet, material, ...(appearance ? { appearance } : {}) };
    return name;
  }
  wall(name, ch, materialSet, material, appearance) {
    this.#claim("terrain", ch, name);
    this.legend.wall[ch] = { materialSet, material, ...(appearance ? { appearance } : {}) };
    return name;
  }
  object(name, ch, asset, { orientation = 0, appearance, attachments } = {}) {
    this.#claim("object", ch, name);
    const meta = libraryAsset(asset);
    const definition = { asset, collision: meta.recommendedCollision };
    if (orientation) definition.orientation = orientation;
    if (appearance) definition.appearance = appearance;
    if (attachments) definition.attachments = attachments;
    this.legend.object[ch] = definition;
    this.objects.set(name, { ch, asset, footprint: rotatedObjectFootprint(meta.footprint, orientation), collision: meta.recommendedCollision });
    return name;
  }
  decoration(name, ch, asset, appearance) {
    this.#claim("decoration", ch, name);
    libraryAsset(asset);
    this.legend.decoration[ch] = { asset, ...(appearance ? { appearance } : {}) };
    return name;
  }
  #claim(space, ch, name) {
    if ([...ch].length !== 1 || ch === ".") throw new Error(`legend key for ${name} must be one character other than ".": ${ch}`);
    const map = this.chars[space];
    if (map.has(ch)) throw new Error(`legend key ${ch} for ${name} is already used by ${map.get(ch)}`);
    map.set(ch, name);
    this[`${space}Names`] = this[`${space}Names`] || new Map();
    this[`${space}Names`].set(name, ch);
  }
  tok(name) {
    const ch = this.terrainNames?.get(name);
    if (!ch) throw new Error(`unknown terrain token ${name}`);
    return ch;
  }
  isWall(ch) { return Boolean(this.legend.wall[ch]); }

  // --- terrain ------------------------------------------------------------
  set(x, y, name) {
    if (this.inside(x, y)) this.terrain[this.index(x, y)] = this.tok(name);
  }
  get(x, y) { return this.inside(x, y) ? this.terrain[this.index(x, y)] : null; }
  isFloorAt(x, y) {
    const ch = this.get(x, y);
    return Boolean(ch && this.legend.floor[ch]);
  }
  fillAll(name) { this.terrain.fill(this.tok(name)); }
  rect(x0, y0, x1, y1, name) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, name);
  }
  // Paint every cell for which `predicate` is true. `name` may be a function.
  paint(predicate, name) {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (!predicate(x, y)) continue;
      const value = typeof name === "function" ? name(x, y) : name;
      if (value) this.set(x, y, value);
    }
  }
  disc(cx, cy, r, name) { this.paint((x, y) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r, name); }
  ellipse(cx, cy, rx, ry, name) { this.paint((x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1, name); }
  // Round brush stroked along a polyline (use `curve` first for smooth paths).
  stroke(points, radius, name, { jitter = 0, seed = 7 } = {}) {
    const noise = makeNoise(seed);
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1];
      const length = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let step = 0; step <= length; step++) {
        const t = step / length;
        const cx = lerp(ax, bx, t), cy = lerp(ay, by, t);
        const r = radius + (jitter ? (noise(cx, cy, 5) - 0.5) * 2 * jitter : 0);
        const reach = Math.ceil(r + 1);
        for (let y = Math.floor(cy) - reach; y <= Math.floor(cy) + reach; y++) for (let x = Math.floor(cx) - reach; x <= Math.floor(cx) + reach; x++) {
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, typeof name === "function" ? name(x, y) : name);
        }
      }
    }
  }
  // Wall box outline with a floor interior.
  room(x0, y0, x1, y1, floorName, wallName) {
    this.rect(x0, y0, x1, y1, wallName);
    this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floorName);
  }
  // Floor tokens only: used to blend a second material into a region.
  blend(predicate, names, { scale = 6, seed = 3, octaves = 2, thresholds } = {}) {
    const noise = makeNoise(seed);
    const cuts = thresholds || names.slice(1).map((_, index) => (index + 1) / names.length);
    this.paint(predicate, (x, y) => {
      const value = noise(x, y, scale, octaves);
      let pick = 0;
      for (const cut of cuts) if (value >= cut) pick++;
      return names[pick];
    });
  }

  // --- objects ------------------------------------------------------------
  footprintCells(name, x, y) {
    return this.objects.get(name).footprint.map(([dx, dy]) => [x + dx, y + dy]);
  }
  canPlace(name, x, y, { allowOn = null } = {}) {
    const definition = this.objects.get(name);
    if (!definition) throw new Error(`unknown object ${name}`);
    for (const [cx, cy] of this.footprintCells(name, x, y)) {
      if (!this.interior(cx, cy) || !this.isFloorAt(cx, cy)) return false;
      if (this.occupied.has(this.index(cx, cy))) return false;
      if (this.decorationAt[this.index(cx, cy)]) return false;
      if (allowOn && !allowOn(this.get(cx, cy), cx, cy)) return false;
    }
    return true;
  }
  whyNot(name, x, y) {
    for (const [cx, cy] of this.footprintCells(name, x, y)) {
      if (!this.interior(cx, cy)) return `${cx},${cy} outside`;
      if (!this.isFloorAt(cx, cy)) return `${cx},${cy} is wall`;
      const info = this.occupied.get(this.index(cx, cy));
      if (info) return `${cx},${cy} taken by ${info.name}@${info.x},${info.y}`;
      if (this.decorationAt[this.index(cx, cy)]) return `${cx},${cy} has decoration`;
    }
    return "allowOn rejected";
  }
  // Place an object; returns true when placed. `removable` marks scatter props
  // that the connectivity pass may delete.
  put(name, x, y, { removable = false, strict = false, allowOn = null } = {}) {
    if (!this.canPlace(name, x, y, { allowOn })) {
      if (strict) throw new Error(`cannot place ${name} at ${x},${y} (${this.whyNot(name, x, y)})`);
      return false;
    }
    const definition = this.objects.get(name);
    if (definition.collision === "blocking" && this.footprintCells(name, x, y).some(([cx, cy]) => this.reserved.has(this.index(cx, cy)))) {
      if (strict) throw new Error(`${name} at ${x},${y} blocks a reserved cell`);
      return false;
    }
    for (const [cx, cy] of this.footprintCells(name, x, y)) this.occupied.set(this.index(cx, cy), { name, x, y });
    this.objectAt[this.index(x, y)] = name;
    if (removable) this.removable.add(this.index(x, y));
    return true;
  }
  remove(x, y) {
    const name = this.objectAt[this.index(x, y)];
    if (!name) return;
    for (const [cx, cy] of this.footprintCells(name, x, y)) this.occupied.delete(this.index(cx, cy));
    this.objectAt[this.index(x, y)] = null;
    this.removable.delete(this.index(x, y));
  }
  putAll(rows, options) { for (const [name, x, y] of rows) this.put(name, x, y, { strict: true, ...options }); }
  deco(name, x, y, { force = false } = {}) {
    if (!this.interior(x, y) || !this.isFloorAt(x, y)) return false;
    if (!this.decorationNames?.has(name)) throw new Error(`unknown decoration ${name}`);
    if (this.occupied.has(this.index(x, y)) && !force) return false;
    this.decorationAt[this.index(x, y)] = name;
    return true;
  }
  decoAll(rows) { for (const [name, x, y] of rows) this.deco(name, x, y); }
  reserve(cells) { for (const [x, y] of cells) if (this.inside(x, y)) this.reserved.add(this.index(x, y)); }
  reserveRect(x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.reserved.add(this.index(x, y)); }
  reservePath(waypoints, halfWidth = 1) {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const [ax, ay] = waypoints[i], [bx, by] = waypoints[i + 1];
      for (let y = Math.min(ay, by) - halfWidth; y <= Math.max(ay, by) + halfWidth; y++) for (let x = Math.min(ax, bx) - halfWidth; x <= Math.max(ax, bx) + halfWidth; x++) this.reserved.add(this.index(x, y));
    }
  }

  // Scatter props by seeded random attempts with a minimum spacing.
  scatter(names, { region, count, spacing = 2, allowOn = null, attempts = 4000, removable = true, weights = null, avoid = null }) {
    const placed = [];
    const list = Array.isArray(names) ? names : [names];
    const total = weights ? weights.reduce((a, b) => a + b, 0) : list.length;
    const pick = () => {
      if (!weights) return list[Math.floor(this.random() * list.length)];
      let roll = this.random() * total;
      for (let i = 0; i < list.length; i++) { roll -= weights[i]; if (roll <= 0) return list[i]; }
      return list.at(-1);
    };
    for (let attempt = 0; attempt < attempts && placed.length < count; attempt++) {
      const x = 1 + Math.floor(this.random() * (this.width - 2)), y = 1 + Math.floor(this.random() * (this.height - 2));
      if (region && !region(x, y)) continue;
      if (avoid && avoid(x, y)) continue;
      if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < spacing)) continue;
      const name = pick();
      if (this.put(name, x, y, { removable, allowOn })) placed.push([x, y, name]);
    }
    return placed;
  }
  scatterDeco(names, { region, count, spacing = 1.5, allowOn = null, attempts = 4000 }) {
    const placed = [];
    const list = Array.isArray(names) ? names : [names];
    for (let attempt = 0; attempt < attempts && placed.length < count; attempt++) {
      const x = 1 + Math.floor(this.random() * (this.width - 2)), y = 1 + Math.floor(this.random() * (this.height - 2));
      if (region && !region(x, y)) continue;
      if (!this.isFloorAt(x, y) || this.occupied.has(this.index(x, y)) || this.decorationAt[this.index(x, y)]) continue;
      if (allowOn && !allowOn(this.get(x, y), x, y)) continue;
      if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < spacing)) continue;
      const name = list[Math.floor(this.random() * list.length)];
      if (this.deco(name, x, y)) placed.push([x, y, name]);
    }
    return placed;
  }

  // --- lights -------------------------------------------------------------
  light(x, y, radius, color, intensity, { flicker, falloff = "smooth" } = {}) {
    this.lights.push({ x, y, radius, color, intensity, falloff, ...(flicker ? { flicker } : {}) });
  }

  // --- analysis -----------------------------------------------------------
  blockedGrid() {
    const blocked = new Uint8Array(this.width * this.height);
    for (let i = 0; i < blocked.length; i++) {
      const ch = this.terrain[i];
      if (!ch || this.legend.wall[ch]) blocked[i] = 1;
    }
    for (const [cell, info] of this.occupied) {
      if (this.objects.get(info.name).collision === "blocking") blocked[cell] = 1;
    }
    return blocked;
  }
  // Nearest passable, object-free cell to a wished anchor (deterministic ring search).
  nearestFree(x, y, maxRadius = 8) {
    const blocked = this.blockedGrid();
    for (let radius = 0; radius <= maxRadius; radius++) {
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const cx = x + dx, cy = y + dy;
        if (!this.interior(cx, cy) || blocked[this.index(cx, cy)] || this.occupied.has(this.index(cx, cy))) continue;
        return [cx, cy];
      }
    }
    throw new Error(`no free cell near ${x},${y}`);
  }
  components(blocked = this.blockedGrid()) {
    const label = new Int32Array(this.width * this.height).fill(-1);
    const sizes = [];
    for (let start = 0; start < label.length; start++) {
      if (label[start] >= 0 || blocked[start]) continue;
      const id = sizes.length;
      const queue = [start];
      label[start] = id;
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const cell = queue[cursor];
        const x = cell % this.width, y = Math.floor(cell / this.width);
        for (const [dx, dy] of STEPS) {
          const nx = x + dx, ny = y + dy;
          if (!this.inside(nx, ny)) continue;
          const next = ny * this.width + nx;
          if (label[next] >= 0 || blocked[next]) continue;
          label[next] = id;
          queue.push(next);
        }
      }
      sizes.push(queue.length);
    }
    return { label, sizes, largest: sizes.length ? sizes.indexOf(Math.max(...sizes)) : -1 };
  }
  // Remove scatter props that wall off a pocket; wall off any pocket left.
  ensureConnected(fallbackWall) {
    for (let pass = 0; pass < 40; pass++) {
      const blocked = this.blockedGrid();
      const { label, sizes, largest } = this.components(blocked);
      if (sizes.length <= 1) return { passes: pass, walled: 0 };
      const strays = [];
      for (let i = 0; i < label.length; i++) if (label[i] >= 0 && label[i] !== largest) strays.push(i);
      const doomed = new Set();
      for (const cell of strays) {
        const x = cell % this.width, y = Math.floor(cell / this.width);
        for (const [dx, dy] of STEPS) {
          const info = this.occupied.get((y + dy) * this.width + x + dx);
          if (info && this.removable.has(this.index(info.x, info.y))) doomed.add(`${info.x},${info.y}`);
        }
      }
      if (doomed.size) {
        for (const key of doomed) { const [x, y] = key.split(",").map(Number); this.remove(x, y); }
        continue;
      }
      let walled = 0;
      for (const cell of strays) {
        const x = cell % this.width, y = Math.floor(cell / this.width);
        if (this.occupied.has(cell)) continue;
        this.set(x, y, typeof fallbackWall === "function" ? fallbackWall(x, y) : fallbackWall);
        this.decorationAt[cell] = null;
        walled++;
      }
      return { passes: pass, walled };
    }
    throw new Error("connectivity repair did not converge");
  }

  // --- output -------------------------------------------------------------
  rows(kind) {
    const rows = [];
    for (let y = 0; y < this.height; y++) {
      let line = "";
      for (let x = 0; x < this.width; x++) {
        const cell = this.index(x, y);
        if (kind === "terrain") {
          const ch = this.terrain[cell];
          if (!ch) throw new Error(`unpainted terrain at ${x},${y}`);
          line += ch;
        } else if (kind === "objects") line += this.objectAt[cell] ? this.objects.get(this.objectAt[cell]).ch : ".";
        else line += this.decorationAt[cell] ? this.decorationNames.get(this.decorationAt[cell]) : ".";
      }
      rows.push(line);
    }
    return rows;
  }
  usedLegend() {
    const terrain = new Set(this.terrain);
    const objects = new Set(this.objectAt.filter(Boolean).map(name => this.objects.get(name).ch));
    const decorations = new Set(this.decorationAt.filter(Boolean).map(name => this.decorationNames.get(name)));
    const pick = (table, used) => Object.fromEntries(Object.entries(table).filter(([ch]) => used.has(ch)));
    return { floor: pick(this.legend.floor, terrain), wall: pick(this.legend.wall, terrain), object: pick(this.legend.object, objects), decoration: pick(this.legend.decoration, decorations) };
  }
  // Enclose the map: the outermost ring is always wall.
  seal(wallName) {
    for (let x = 0; x < this.width; x++) { this.set(x, 0, wallName); this.set(x, this.height - 1, wallName); }
    for (let y = 0; y < this.height; y++) { this.set(0, y, wallName); this.set(this.width - 1, y, wallName); }
  }
  // Fill every still-unpainted cell.
  paintMissing(name) { for (let i = 0; i < this.terrain.length; i++) if (!this.terrain[i]) this.terrain[i] = this.tok(name); }

  // Cheap preview: wall / floor / object / decoration as characters.
  ascii() {
    const out = [];
    for (let y = 0; y < this.height; y++) {
      let line = "";
      for (let x = 0; x < this.width; x++) {
        const cell = this.index(x, y);
        const info = this.occupied.get(cell);
        if (this.isWall(this.terrain[cell])) line += "#";
        else if (info) line += this.objects.get(info.name).collision === "blocking" ? "O" : "o";
        else if (this.decorationAt[cell]) line += "'";
        else line += " ";
      }
      out.push(line);
    }
    return out.join("\n");
  }
}

// Assemble the authoring source consumed by layout-compiler / build-fm06.
export function toSource(canvas, { canonicalId, id, name, description, tags, visualScene, audioScene, package: pkg, scene, review, spawn }) {
  scene.lighting = { ...scene.lighting, lights: canvas.lights };
  return {
    format: LAYOUT_FORMAT,
    canonicalId,
    id,
    name,
    description,
    tags,
    visualScene,
    ...(audioScene ? { audioScene } : {}),
    ...(spawn ? { spawn: { x: spawn.x, y: spawn.y } } : {}),
    legend: canvas.usedLegend(),
    package: pkg,
    scene,
    review,
    terrain: canvas.rows("terrain"),
    objects: canvas.rows("objects"),
    decorations: canvas.rows("decorations")
  };
}
