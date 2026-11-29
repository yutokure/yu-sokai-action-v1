// FM-29 Experimental Otherworld — shared design vocabulary.
//
// The pack's rule is the opposite of the other nine-and-twenty packs: genres are
// COLLIDED ON PURPOSE. A circuit board is a continent, a library is a city, a toy
// box is a country, a painting is a place you can walk in. What keeps ten such
// different worlds one family is the way they are built: every world is made of the
// material of its own fiction (solder, book spines, building blocks, icing, brush
// strokes, light), every one has a single landmark you can walk up to, and every
// one is tied to the ordinary game by the same honest grammar of collision.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core floors / walls / objects /
// decorations. Core tokens are registered on first use so a map's legend holds
// exactly what the map uses. The kit owns no game rules; every map still goes through
// the shared layout compiler, the production MOD 3.0 validator and the review
// analysis in build-fm29.mjs.
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";
import { Canvas, curve, makeNoise, mulberry32, toSource as toBaseSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32 };

// FM-29 maps start the player at their authored entry anchor: the fixed-tile
// `spawn` is derived from review.anchors.entry, so the two can never disagree.
export function toSource(canvas, options) {
  const entry = options.review?.anchors?.entry;
  if (!entry) throw new Error(`${options.canonicalId}: review.anchors.entry is required to derive the spawn`);
  return toBaseSource(canvas, { ...options, spawn: { x: entry.x, y: entry.y } });
}

export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm29",
  name: "Fixed Map 200 FM29 — Experimental Otherworld",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-29 Experimental Otherworld theme pack: ten authored fixed-tile maps where genres collide on purpose — a circuit-board continent, a city of bookshelves, a giant toy box, a town of sweets, a walkable painting, an RGB grid, a broken game, a city of colliding eras, a JRPG inn drifting in space and a lobby of doors to every world.",
  features: ["core-procedural-assets-v1"]
});

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const look = (color, saturation = 1, value = 1) => ({ tint: color, ...hsv(saturation, value) });

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψωБГДЖЗИЛПФЦЧШЩЭЮЯбвгджзиклмнптфцчшщэюяĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķ"];
const takeChar = used => {
  for (const ch of POOL) if (!used.has(ch)) { used.add(ch); return ch; }
  throw new Error("legend character pool exhausted");
};

// Palette roles a map may name; a Core asset takes exactly the slots it declares, filled from these roles.
export const ROLE_DEFAULTS = Object.freeze({
  base: "#4a4458", secondary: "#6c6480", line: "#d8d2e4", accent: "#e8b030", emissive: "#fff4d0", outline: "#14121c",
  metal: "#7a7488", panel: "#9a94ac", light: "#fff0b8", warning: "#e86a3a",
  body: "#b8a888", surface: "#dccfae", trim: "#6a5c44", fabric: "#4a68c0", detail: "#e0d8c8",
  leaf: "#5a9a40", stem: "#4a3a2a", petal: "#e8586a"
});
const paletteFor = (assetId, roles = {}) => {
  const out = {};
  for (const slot of CORE_VISUAL_LIBRARY.asset(assetId).paletteSlots) out[slot] = roles[slot] ?? ROLE_DEFAULTS[slot];
  return out;
};

// ------------------------------------------------------------------ the kit
// `worldKit(c)` binds the vocabulary to a canvas. Every method registers its token on first
// use and returns the token name, so `c.set(x, y, K.sf("red", ...))` is the whole idiom.
export function worldKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const names = new Set();
  // terrain tokens (floors and walls) share one namespace; objects and decorations each have their own
  const once = (name, make, space = "terrain") => { const key = `${space}:${name}`; if (!names.has(key)) { names.add(key); make(); } return name; };
  // Standard Tiles materials (a declared manifest dependency)
  const sf = (name, material, appearance) => once(name, () => c.floor(name, takeChar(usedTerrain), STD, material, appearance));
  const sw = (name, material, appearance) => once(name, () => c.wall(name, takeChar(usedTerrain), STD, material, appearance));
  // flat colour: a tinted polished-stone floor / a tinted snow-as-wall paint wall (carries a tint almost exactly, draws no outline)
  const pf = (name, color, saturation = 1, value = 1) => sf(name, "surface-polished-stone", look(color, saturation, value));
  const pw = (name, color, saturation = 1, value = 1) => sw(name, "surface-snow-as-wall", look(color, saturation, value));
  // Core procedural floors / walls: written straight into the legend (the painter only knows material sets)
  const cf = (name, asset, roles = {}, extra = {}) => once(name, () => {
    const ch = takeChar(usedTerrain);
    c.floor(name, ch, "unused-authoring-token", "unused-authoring-token");
    c.legend.floor[ch] = { asset: `core:floor-${asset}`, appearance: { palette: paletteFor(`core:floor-${asset}`, roles), ...extra } };
  });
  const cw = (name, asset, roles = {}, extra = {}) => once(name, () => {
    const ch = takeChar(usedTerrain);
    c.wall(name, ch, "unused-authoring-token", "unused-authoring-token");
    c.legend.wall[ch] = { asset: `core:wall-${asset}`, appearance: { palette: paletteFor(`core:wall-${asset}`, roles), ...extra } };
  });
  const o = (name, asset, roles = null, { orientation = 0, attachments = null, state = null } = {}) => once(name, () => {
    const id = `core:obstacle-${asset}`;
    const appearance = { ...(roles ? { palette: paletteFor(id, roles) } : {}), ...(state ? { state } : {}) };
    c.object(name, takeChar(usedObject), id, { orientation, ...(Object.keys(appearance).length ? { appearance } : {}), ...(attachments ? { attachments } : {}) });
  }, "object");
  const d = (name, asset, roles = null, { state = null, orientation = 0 } = {}) => once(name, () => {
    const id = `core:decor-${asset}`;
    const appearance = { ...(roles ? { palette: paletteFor(id, roles) } : {}), ...(state ? { state } : {}), ...(orientation ? { orientation } : {}) };
    c.decoration(name, takeChar(usedDeco), id, Object.keys(appearance).length ? appearance : undefined);
  }, "decoration");
  return { sf, sw, pf, pw, cf, cw, o, d, c };
}


// -------------------------------------------------------------------- helpers
export const hash2 = (x, y, seed = 0) => {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting.
export function makeScene({ id, name, description, theme = "core:scene-geometry-neutral", palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette ?? { ...BASE_PALETTE } },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#4a4458", secondary: "#6c6480", line: "#d8d2e4", accent: "#e8b030", emissive: "#fff4d0", outline: "#14121c",
  body: "#b8a888", surface: "#dccfae", trim: "#6a5c44", metal: "#7a7488", fabric: "#4a68c0", detail: "#e0d8c8",
  leaf: "#5a9a40", stem: "#4a3a2a", petal: "#e8586a", light: "#fff0b8"
});

// ------------------------------------------------------------- route helpers
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function clearanceField(c, blocked) {
  const distance = new Int32Array(c.width * c.height).fill(-1);
  const queue = [];
  for (let i = 0; i < blocked.length; i++) if (blocked[i]) { distance[i] = 0; queue.push(i); }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const cell = queue[cursor];
    const x = cell % c.width, y = Math.floor(cell / c.width);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (!c.inside(nx, ny)) continue;
      const next = ny * c.width + nx;
      if (distance[next] >= 0) continue;
      distance[next] = distance[cell] + 1;
      queue.push(next);
    }
  }
  return distance;
}

// Collapse a 4-connected cell path into axis-aligned waypoints.
export function compressPath(cells) {
  const points = [cells[0]];
  for (let i = 1; i < cells.length - 1; i++) {
    const [px, py] = cells[i - 1], [x, y] = cells[i], [nx, ny] = cells[i + 1];
    if (x - px !== nx - x || y - py !== ny - y) points.push(cells[i]);
  }
  if (cells.length > 1) points.push(cells.at(-1));
  return points;
}

// Cheapest 4-connected path that prefers the middle of wide passages. Run it on
// the finished terrain and before placing objects, then reserve the result.
export function routeBetween(c, from, to, { wide = 3 } = {}) {
  const blocked = c.blockedGrid();
  const clearance = clearanceField(c, blocked);
  const start = from[1] * c.width + from[0], goal = to[1] * c.width + to[0];
  if (blocked[start] || blocked[goal]) throw new Error(`route endpoint is blocked: ${from} -> ${to}`);
  const cost = new Float64Array(c.width * c.height).fill(Infinity);
  const previous = new Int32Array(c.width * c.height).fill(-1);
  const open = [[0, start]];
  cost[start] = 0;
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[best][0]) best = i;
    const [value, cell] = open.splice(best, 1)[0];
    if (value > cost[cell]) continue;
    if (cell === goal) break;
    const x = cell % c.width, y = Math.floor(cell / c.width);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (!c.inside(nx, ny)) continue;
      const next = ny * c.width + nx;
      if (blocked[next]) continue;
      const step = 1 + Math.max(0, wide - Math.min(wide, clearance[next])) * 1.5;
      if (cost[cell] + step < cost[next]) { cost[next] = cost[cell] + step; previous[next] = cell; open.push([cost[next], next]); }
    }
  }
  if (previous[goal] === -1 && start !== goal) {
    if (process.env.FM29_ASCII) console.log(c.ascii());
    throw new Error(`no route ${from} -> ${to}`);
  }
  const cells = [];
  for (let cell = goal; cell !== -1; cell = previous[cell]) cells.push([cell % c.width, Math.floor(cell / c.width)]);
  cells.reverse();
  return compressPath(cells);
}

// Reserve a route (and a margin) so objects scattered later cannot block it.
export function reserveRoute(c, waypoints, halfWidth = 1) { c.reservePath(waypoints, halfWidth); }

// Protected Route record for the review metadata. minWidth is measured on the
// final collision so the record states what the map actually offers.
export function protectedRoute(c, { id, from, to, waypoints, purpose, narrowIntent }) {
  const blocked = c.blockedGrid();
  const free = (x, y) => c.inside(x, y) && !blocked[y * c.width + x];
  let narrow = 0;
  for (const cell of routeCells(waypoints)) {
    const sides = cell.axis === "x" ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    if (!sides.some(([dx, dy]) => free(cell.x + dx, cell.y + dy))) narrow++;
  }
  return { id, from, to, waypoints, minWidth: narrow === 0 ? 2 : 1, ...(narrow ? { narrowIntent: narrowIntent || "細い通路として意図した幅" } : {}), purpose };
}

// ------------------------------------------------------------- debug helpers
// Place hand-set props. A prop whose exact cell is taken (by a reserved route, a wall, another
// prop) is snapped to the nearest free cell within `snap` cells, in a fixed deterministic order,
// so that the dressing the design asks for is not silently lost; only a prop with no free cell
// nearby is dropped (and listed by FM29_VERBOSE=1).
export function placeAll(c, rows, { snap = 2 } = {}) {
  c.misses ||= [];
  for (const [name, x, y] of rows) {
    if (c.put(name, x, y)) continue;
    const reason = c.whyNot(name, x, y);
    let placed = false;
    for (let radius = 1; radius <= snap && !placed; radius++) {
      const ring = [];
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === radius) ring.push([dx, dy]);
      ring.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]) || a[1] - b[1] || a[0] - b[0]);
      for (const [dx, dy] of ring) if (c.put(name, x + dx, y + dy)) { placed = true; break; }
    }
    if (!placed) c.misses.push(`${name}@${x},${y}: ${reason}`);
  }
}
// Strict placement for landmark pieces: the exact cell or an error (never snapped).
export function placeExact(c, rows) { for (const [name, x, y] of rows) c.put(name, x, y, { strict: true }); }
export function placeDecos(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.deco(name, x, y)) c.misses.push(`deco ${name}@${x},${y}`);
}
export function debugDump(c, id) {
  if (process.env.FM29_ASCII === id || process.env.FM29_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM29_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
}

// ------------------------------------------------------------ layout helpers
// Place `names` (cycled) on a ring of `count` positions around (cx, cy).
export function ringPlace(c, names, cx, cy, radius, count, { phase = 0, skip = null, squash = 1 } = {}) {
  c.misses ||= [];
  const placed = [];
  for (let i = 0; i < count; i++) {
    const angle = phase + (360 / count) * i;
    const x = Math.round(cx + Math.cos((angle * Math.PI) / 180) * radius), y = Math.round(cy + Math.sin((angle * Math.PI) / 180) * radius * squash);
    if (skip && skip(angle, x, y)) continue;
    const name = names[i % names.length];
    if (c.put(name, x, y)) placed.push([x, y, name]);
    else c.misses.push(`${name}@${x},${y}: ${c.whyNot(name, x, y)}`);
  }
  return placed;
}

// A straight run of objects every `step` cells from (x0,y0) to (x1,y1) (axis-aligned).
export function rowPlace(c, names, { x0, y0, x1, y1, step = 2 }) {
  c.misses ||= [];
  const placed = [];
  let i = 0;
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  for (let x = x0, y = y0; (dx >= 0 ? x <= x1 : x >= x1) && (dy >= 0 ? y <= y1 : y >= y1); x += dx * step || 0, y += dy * step || 0) {
    const name = names[i++ % names.length];
    if (c.put(name, x, y)) placed.push([x, y, name]);
    else c.misses.push(`${name}@${x},${y}: ${c.whyNot(name, x, y)}`);
    if (!dx && !dy) break;
  }
  return placed;
}

// Same as rowPlace but for decorations.
export function rowDeco(c, names, { x0, y0, x1, y1, step = 2 }) {
  const list = Array.isArray(names) ? names : [names];
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let i = 0;
  for (let x = x0, y = y0; (dx >= 0 ? x <= x1 : x >= x1) && (dy >= 0 ? y <= y1 : y >= y1); x += dx * step || 0, y += dy * step || 0) {
    c.deco(list[i++ % list.length], x, y);
    if (!dx && !dy) break;
  }
}

// ------------------------------------------------------------ masonry helpers
// Cut stone laid in alternating courses: two tints of one wall material in a
// brick-bond pattern so a mass of wall reads as blocks, not a flat colour.
export function masonry(c, x0, y0, x1, y1, [a, b], { course = 2, block = 3, seed = 1, jitter = 0 } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const row = Math.floor((y - y0) / course);
    const offset = (row % 2) * Math.floor(block / 2);
    const col = Math.floor((x - x0 + offset) / block);
    let pick = (col + row) % 2 === 0 ? a : b;
    if (jitter && hash2(x, y, seed) < jitter) pick = pick === a ? b : a;
    c.set(x, y, pick);
  }
}

// Weather a wall mass: scatter patches of a second tint (moss, soot, damage).
export function weather(c, x0, y0, x1, y1, tint, { chance = 0.15, seed = 1, only = null } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!c.isWall(c.get(x, y))) continue;
    if (only && !only.includes(c.get(x, y))) continue;
    if (hash2(x, y, seed) < chance) c.set(x, y, tint);
  }
}

// A broken edge: erode the cells along a rectangle's border into rubble floor.
export function erode(c, x0, y0, x1, y1, { depth = 2, seed = 1, floor = "rubble", chance = 0.5, wall = null } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
    if (edge >= depth) continue;
    if (hash2(x, y, seed) < chance * (1 - edge / depth)) {
      if (c.isWall(c.get(x, y))) c.set(x, y, wall && hash2(x + 3, y, seed) < 0.3 ? wall : floor);
    }
  }
}

// A column of cells shaped like stairs: alternate tread / riser tints so a flight
// of steps reads as steps. `dir` is the direction of ASCENT on screen.
export function stairs(c, x0, y0, x1, y1, [tread, riser], { dir = "n" } = {}) {
  const vertical = dir === "n" || dir === "s";
  const steps = vertical ? y1 - y0 + 1 : x1 - x0 + 1;
  for (let i = 0; i < steps; i++) {
    const tone = i % 2 === 0 ? tread : riser;
    if (vertical) for (let x = x0; x <= x1; x++) c.set(x, y0 + i, tone);
    else for (let y = y0; y <= y1; y++) c.set(x0 + i, y, tone);
  }
}

// Fill an irregular blob with a token (used for dunes, rubble banks, patches of moss).
export function blob(c, cx, cy, rx, ry, token, { seed = 1, rough = 0.28, scale = 3.5 } = {}) {
  const noise = makeNoise(seed);
  c.paint((x, y) => {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    return d <= 1 + (noise(x, y, scale, 2) - 0.5) * 2 * rough && d <= 1.6;
  }, token);
}

// Draw pixel art: `rows` are strings of one character per cell, `key` maps a character to a
// terrain token name ("." and any unmapped character leave the cell alone). `anchor` is the
// top-left cell, or with `centerX` the row is centred on that column.
export function stamp(c, x0, y0, rows, key, { centerX = null } = {}) {
  rows.forEach((row, dy) => {
    const chars = [...row];
    const start = centerX === null ? x0 : centerX - Math.floor(chars.length / 2);
    chars.forEach((ch, dx) => { if (ch !== "." && key[ch]) c.set(start + dx, y0 + dy, key[ch]); });
  });
}

// A mirror-symmetric row: the left half is given, the right is its reflection (odd lengths share the middle).
export const mirror = (half, { shared = false } = {}) => {
  const chars = [...half];
  return chars.join("") + [...chars].slice(0, shared ? -1 : undefined).reverse().join("");
};
