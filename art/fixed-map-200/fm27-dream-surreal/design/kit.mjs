// FM-27 Dream / Surreal — shared design vocabulary.
//
// Dream logic is built from a small, consistent kit: Core procedural floors / walls / objects /
// decorations (geometry-abstract-dream-toy, abstract-void, magic-crystal-celestial and the everyday
// families they collide with) and Standard Tiles materials, tinted. Each place owns one colour world
// (milk white, dusk peach, drowned teal, indigo night, meadow green, cloud lilac, brass amber, ink,
// door-wood, lunar grey) so ten very different dreams still read as one pack through the same haze:
// soft bloom, low-contrast fog bands and a handful of "wrong" objects per place.
//
// Everything refers to real asset IDs only. The kit owns no game rules; every map still goes through the
// shared layout compiler, the production MOD 3.0 validator and the review analysis in build.mjs.
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm27",
  name: "Fixed Map 200 FM27 — Dream / Surreal",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-27 Dream / Surreal theme pack: ten authored fixed-tile maps of everyday things in impossible places — an endless white corridor, a suburb adrift in the sky, a flooded school, a giant staircase under the night sky, a meadow of furniture, a station above the clouds, the inside of a giant clock, an upside-down city, a space of countless doors and an ordinary convenience store on the moon.",
  features: ["core-procedural-assets-v1", "semantic-material-bindings-v1"]
});

// ------------------------------------------------------------------ colour schemes
// A scheme is a set of roles; paletteFor() projects it onto whatever slots an asset declares.
export const SCHEMES = Object.freeze({
  milk:    { base: "#f3efe8", mid: "#ddd8d0", line: "#aaa6b8", glow: "#fff4d0", hot: "#f4b8c8", emissive: "#ffffff", outline: "#8a8696" },
  paper:   { base: "#e8e0cc", mid: "#cfc4aa", line: "#8a7e66", glow: "#fff0c0", hot: "#c46a5a", emissive: "#fffaf0", outline: "#5a5242" },
  peach:   { base: "#f6c8a8", mid: "#e8a088", line: "#b8606a", glow: "#ffe0a0", hot: "#ff7a8a", emissive: "#fff4e0", outline: "#6a3040" },
  rose:    { base: "#f2a6c0", mid: "#d8789c", line: "#a04a78", glow: "#ffe0f0", hot: "#ffd860", emissive: "#fff0f8", outline: "#5a2048" },
  lemon:   { base: "#f8ec9c", mid: "#e8d070", line: "#a8903a", glow: "#fffbd0", hot: "#ff9a6a", emissive: "#fffff0", outline: "#5a4a12" },
  coral:   { base: "#f08a78", mid: "#d06a60", line: "#8a3a40", glow: "#ffd0a0", hot: "#ffe070", emissive: "#fff0e0", outline: "#4a1a28" },
  amber:   { base: "#e8b050", mid: "#c08a30", line: "#7a5418", glow: "#fff0a0", hot: "#ff8a3a", emissive: "#fffbe0", outline: "#3a2808" },
  brass:   { base: "#c8a050", mid: "#a07a30", line: "#6a4c18", glow: "#ffe8a0", hot: "#e8643a", emissive: "#fff6d8", outline: "#2c1e08" },
  gold:    { base: "#ffd868", mid: "#e8b440", line: "#a07818", glow: "#ffffff", hot: "#ff9a4a", emissive: "#ffffff", outline: "#5a4008" },
  teal:    { base: "#4ab0b0", mid: "#2a8890", line: "#1a5a68", glow: "#b8fff0", hot: "#ffe8a0", emissive: "#e8fffc", outline: "#0c2c3a" },
  aqua:    { base: "#8adcd8", mid: "#5cb8c0", line: "#307c90", glow: "#e8ffff", hot: "#ffc0d8", emissive: "#ffffff", outline: "#124858" },
  sky:     { base: "#a8d4f4", mid: "#78b0e0", line: "#4a78b0", glow: "#ffffff", hot: "#ffc8d8", emissive: "#ffffff", outline: "#203c6a" },
  lilac:   { base: "#c8b4f0", mid: "#a08ad8", line: "#6a58a8", glow: "#fff0ff", hot: "#ffb0d0", emissive: "#ffffff", outline: "#2c2058" },
  indigo:  { base: "#2a2c6a", mid: "#3c3e8a", line: "#6a6cc0", glow: "#c8d0ff", hot: "#ffd878", emissive: "#f0f4ff", outline: "#0a0c28" },
  night:   { base: "#14163a", mid: "#22265a", line: "#4a50a0", glow: "#9aa8ff", hot: "#ffd070", emissive: "#e8ecff", outline: "#04051a" },
  void:    { base: "#0a0a1c", mid: "#14142c", line: "#2a2a58", glow: "#5a5aa8", hot: "#a05ac8", emissive: "#8a8ad0", outline: "#020208" },
  meadow:  { base: "#8ac870", mid: "#5aa458", line: "#2e7440", glow: "#e8ffc0", hot: "#ffb0c0", emissive: "#f4ffe0", outline: "#143a20" },
  mint:    { base: "#a8e8c8", mid: "#78c8a0", line: "#3a8868", glow: "#f0fff8", hot: "#ffc0d0", emissive: "#ffffff", outline: "#184a38" },
  wood:    { base: "#b88858", mid: "#8a6038", line: "#5a3a20", glow: "#ffe0a0", hot: "#e0643a", emissive: "#fff2d8", outline: "#2a180a" },
  ink:     { base: "#2a2a34", mid: "#46465a", line: "#7a7a94", glow: "#e8e8f8", hot: "#e8503a", emissive: "#ffffff", outline: "#08080c" },
  moon:    { base: "#b8b8c4", mid: "#8e8e9e", line: "#5e5e72", glow: "#ffffff", hot: "#ffd878", emissive: "#ffffff", outline: "#26262e" },
  steel:   { base: "#8a96a8", mid: "#66728a", line: "#3e4a62", glow: "#d8f0ff", hot: "#ffb04a", emissive: "#f0f8ff", outline: "#161c2a" },
  candy:   { base: "#ff9ad0", mid: "#8ae0d0", line: "#ffd860", glow: "#ffffff", hot: "#a88af0", emissive: "#ffffff", outline: "#5a2a58" },
  store:   { base: "#f7f9fd", mid: "#dfe5f0", line: "#c4ccde", glow: "#ffffff", hot: "#e8edf8", emissive: "#ffffff", outline: "#aab2c6" },
  glow:    { base: "#fff4c8", mid: "#ffe8a0", line: "#ffffff", glow: "#ffffff", hot: "#ffc890", emissive: "#ffffff", outline: "#c8a860" }
});
// Which scheme role feeds which asset slot (families disagree on slot names).
const SLOT_ROLE = Object.freeze({
  base: "base", body: "base", metal: "base", secondary: "mid", surface: "mid", panel: "line", line: "line", trim: "line",
  light: "glow", accent: "glow", fabric: "hot", warning: "hot", emissive: "emissive", outline: "outline", detail: "line", pipe: "mid",
  leaf: "glow", stem: "line", petal: "hot", flowerCenter: "emissive", thorn: "line", trunk: "mid", bark: "base", branch: "mid",
  tissue: "mid", membrane: "line", vein: "hot", fluid: "glow", eye: "emissive", bioluminescent: "glow", spine: "line", organic: "base"
});
export function paletteFor(assetId, scheme) {
  const source = typeof scheme === "string" ? SCHEMES[scheme] : scheme;
  if (!source) throw new Error(`unknown colour scheme ${scheme}`);
  const palette = {};
  for (const slot of CORE_VISUAL_LIBRARY.asset(assetId).paletteSlots) palette[slot] = source[SLOT_ROLE[slot] || "base"];
  return palette;
}

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const tint = (color, saturation = 1, value = 1) => ({ tint: color, ...hsv(saturation, value) });

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķ"];
const takeChar = used => {
  for (const ch of POOL) if (!used.has(ch)) { used.add(ch); return ch; }
  throw new Error("legend character pool exhausted");
};

// ------------------------------------------------------------------ the kit
// `dreamKit(c)` binds the vocabulary to a canvas. Tokens are registered on first use,
// so a map's legend holds exactly what the map uses. Every method returns the token name.
export function dreamKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const names = new Set();
  const once = (name, make) => { if (!names.has(name)) { names.add(name); make(); } return name; };

  // Standard Tiles materials (declared as a manifest dependency).
  const sf = (name, material, look) => once(`f:${name}`, () => c.floor(`f:${name}`, takeChar(usedTerrain), STD, material, look));
  const sw = (name, material, look) => once(`w:${name}`, () => c.wall(`w:${name}`, takeChar(usedTerrain), STD, material, look));
  // Core procedural floors / walls: legend entry written directly (the painter only knows materialSets).
  const cf = (asset, scheme = "cyan", extra = {}) => {
    const name = `cf:${asset}:${typeof scheme === "string" ? scheme : JSON.stringify(scheme)}`;
    return once(name, () => {
      const ch = takeChar(usedTerrain);
      c.floor(name, ch, "unused-authoring-token", "unused-authoring-token");
      c.legend.floor[ch] = { asset: `core:floor-${asset}`, appearance: { palette: paletteFor(`core:floor-${asset}`, scheme), ...extra } };
    });
  };
  const cw = (asset, scheme = "cyan", extra = {}) => {
    const name = `cw:${asset}:${typeof scheme === "string" ? scheme : JSON.stringify(scheme)}`;
    return once(name, () => {
      const ch = takeChar(usedTerrain);
      c.wall(name, ch, "unused-authoring-token", "unused-authoring-token");
      c.legend.wall[ch] = { asset: `core:wall-${asset}`, appearance: { palette: paletteFor(`core:wall-${asset}`, scheme), ...extra } };
    });
  };
  const o = (asset, scheme = null, { orientation = 0, attachments = null, state = null, tag = "" } = {}) => {
    const name = `o:${asset}:${scheme && typeof scheme === "object" ? JSON.stringify(scheme) : scheme}:${orientation}:${state || ""}:${attachments ? JSON.stringify(attachments) : ""}${tag}`;
    return once(name, () => {
      const id = `core:obstacle-${asset}`;
      const appearance = { ...(scheme ? { palette: paletteFor(id, scheme) } : {}), ...(state ? { state } : {}) };
      c.object(name, takeChar(usedObject), id, { orientation, ...(Object.keys(appearance).length ? { appearance } : {}), ...(attachments ? { attachments } : {}) });
    });
  };
  const d = (asset, scheme = null, { state = null, orientation = 0 } = {}) => {
    const name = `d:${asset}:${scheme && typeof scheme === "object" ? JSON.stringify(scheme) : scheme}:${state || ""}:${orientation}`;
    return once(name, () => {
      const id = `core:decor-${asset}`;
      const appearance = { ...(scheme ? { palette: paletteFor(id, scheme) } : {}), ...(state ? { state } : {}), ...(orientation ? { orientation } : {}) };
      c.decoration(name, takeChar(usedDeco), id, Object.keys(appearance).length ? appearance : undefined);
    });
  };
  return { sf, sw, cf, cw, o, d, c };
}


// ------------------------------------------------------------------ small helpers
export const hash2 = (x, y, seed = 0) => {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(Math.floor(x), Math.floor(y)); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting. Cyberpunk scenes are night
// scenes; ambientIntensity cannot go below 0.25, so the dark comes from ambient colour + grading.
export function makeScene({ id, name, description, theme = "core:scene-dream-festival", palette: scenePalette, ambientColor, ambientIntensity, fog, grading, overlay }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    ...(overlay ? { screenOverlay: overlay } : {}),
    colorGrading: grading
  };
}

// ------------------------------------------------------------------ route helpers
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

// Cheapest 4-connected path that prefers the middle of wide passages. Run it on the finished
// terrain and before placing objects, then reserve the result.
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
    if (process.env.FM27_ASCII) console.log(c.ascii());
    throw new Error(`no route ${from} -> ${to}`);
  }
  const cells = []; let guard = 0;
  for (let cell = goal; cell !== -1; cell = previous[cell]) { if (guard++ > 100000) throw new Error(`cycle ${from} -> ${to} start=${start} goal=${goal} prevStart=${previous[start]}`); cells.push([cell % c.width, Math.floor(cell / c.width)]); }
  cells.reverse();
  return compressPath(cells);
}

// Reserve a route (and a margin) so objects scattered later cannot block it.
export function reserveRoute(c, waypoints, halfWidth = 1) { c.reservePath(waypoints, halfWidth); }

// Protected Route record for the review metadata. minWidth is measured on the final collision
// so the record states what the map actually offers.
export function protectedRoute(c, { id, from, to, waypoints, purpose, narrowIntent }) {
  const blocked = c.blockedGrid();
  const free = (x, y) => c.inside(x, y) && !blocked[y * c.width + x];
  let narrow = 0;
  for (const cell of routeCells(waypoints)) {
    const sides = cell.axis === "x" ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    if (!sides.some(([dx, dy]) => free(cell.x + dx, cell.y + dy))) narrow++;
  }
  return { id, from, to, waypoints, minWidth: narrow === 0 ? 2 : 1, ...(narrow ? { narrowIntent: narrowIntent || "細い小道として意図した幅" } : {}), purpose };
}

// ------------------------------------------------------------- placement helpers
export function placeAll(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.put(name, x, y)) c.misses.push(`${name}@${x},${y}: ${c.whyNot(name, x, y)}`);
}
export function placeDecos(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.deco(name, x, y)) c.misses.push(`deco ${name}@${x},${y}`);
}
export function debugDump(c, id) {
  if (process.env.FM27_ASCII === id || process.env.FM27_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM27_STRAY) console.log(`${id} ${strayReport(c).join("\n")}`);
  if (process.env.FM27_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
}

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
  const list = Array.isArray(names) ? names : [names];
  const placed = [];
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let i = 0;
  for (let x = x0, y = y0; (dx >= 0 ? x <= x1 : x >= x1) && (dy >= 0 ? y <= y1 : y >= y1); x += dx * step || 0, y += dy * step || 0) {
    const name = list[i++ % list.length];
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

// ------------------------------------------------------------- lights
// A row of lights along a line (neon tubes, street lamps, shop fronts).
export function lightRow(c, { x0, y0, x1, y1, step = 4, radius = 4, color = "#ffb02e", intensity = 0.6, flicker = 0, colors = null }) {
  const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
  let i = 0;
  for (let x = x0, y = y0; (dx >= 0 ? x <= x1 : x >= x1) && (dy >= 0 ? y <= y1 : y >= y1); x += dx * step || 0, y += dy * step || 0) {
    c.light(x + 0.5, y + 0.5, radius, colors ? colors[i++ % colors.length] : color, intensity, flicker ? { flicker } : {});
    if (!dx && !dy) break;
  }
}

// Design aid: list the passable pockets outside the largest component (bounding boxes).
export function strayReport(c) {
  const { label, sizes, largest } = c.components();
  const boxes = new Map();
  for (let i = 0; i < label.length; i++) {
    const id = label[i];
    if (id < 0 || id === largest) continue;
    const x = i % c.width, y = Math.floor(i / c.width);
    const box = boxes.get(id) || { id, size: sizes[id], x0: x, y0: y, x1: x, y1: y };
    box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y);
    boxes.set(id, box);
  }
  return [...boxes.values()].map(b => `pocket ${b.size} cells at ${b.x0},${b.y0}..${b.x1},${b.y1}`);
}

// A lit advertising screen: a frame in a neon colour around a panel of Core display wall.

export const BASE_PALETTE = Object.freeze({
  base: "#2a2c5a", secondary: "#4a4c8a", line: "#8a8cc8", accent: "#ffb0d0", emissive: "#fff4d8", outline: "#0a0a24",
  body: "#3a3c70", surface: "#5a5c9a", trim: "#aaa8d8", metal: "#8a96a8", fabric: "#f4b8c8", detail: "#7a7cb8",
  panel: "#6a6caa", light: "#fff4d0", warning: "#ffd070"
});
