// FM-21 Cyberpunk — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different places
// still read as one pack: blue-black asphalt and concrete that has soaked up the neon,
// facades whose lit windows are the only daylight, signage tubes in magenta / cyan /
// amber / acid green, cold server-room steel, clinical white for the corporation and
// wet street reflections. Light is painted as saturated floor pools next to every
// source and by scene lights; shade is painted as near-black blue.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and built-in Core procedural assets. The kit
// owns no game rules; every map still goes through the shared layout compiler, the
// production MOD 3.0 validator and the review analysis in build.mjs.
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm21",
  name: "Fixed Map 200 FM21 — Cyberpunk",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-21 Cyberpunk theme pack: ten authored fixed-tile maps — a neon entertainment avenue under a stacked-sign tower, a megacorporation's glass atrium, a slum alley of stacked containers, a night market around a giant cyber-eye, an underground club, a skyscraper rooftop above the city lights, a station plaza drowned in advertisements, a data centre around its mainframe, an android factory line and a rain-soaked street under a neon torii.",
  features: ["core-procedural-assets-v1", "semantic-material-bindings-v1"]
});

// ------------------------------------------------------------------ colour schemes
// A scheme is a set of roles; paletteFor() projects it onto whatever slots an asset declares.
export const SCHEMES = Object.freeze({
  cyan:    { base: "#0b1424", mid: "#13304a", line: "#2a7a9a", glow: "#1ee6ff", hot: "#ff2fb4", emissive: "#dcfbff", outline: "#04070e" },
  magenta: { base: "#1a0b1e", mid: "#3a1440", line: "#8a2a8a", glow: "#ff2fb4", hot: "#1ee6ff", emissive: "#ffe0f6", outline: "#08030a" },
  amber:   { base: "#1e1408", mid: "#3a2810", line: "#8a6420", glow: "#ffb02e", hot: "#ff3a4a", emissive: "#fff0d0", outline: "#0a0602" },
  green:   { base: "#0a1c12", mid: "#123a24", line: "#2a8a52", glow: "#7dff4a", hot: "#1ee6ff", emissive: "#eaffd8", outline: "#030a06" },
  violet:  { base: "#120c24", mid: "#261a4a", line: "#5a3aa8", glow: "#9a5cff", hot: "#ff2fb4", emissive: "#efe4ff", outline: "#05030c" },
  red:     { base: "#1e0a0e", mid: "#40141c", line: "#9a2a38", glow: "#ff3a4a", hot: "#ffb02e", emissive: "#ffe0e0", outline: "#0a0204" },
  white:   { base: "#e4eaf6", mid: "#b8c4dc", line: "#7c8aae", glow: "#6ad8ff", hot: "#ffffff", emissive: "#ffffff", outline: "#3a4260" },
  chrome:  { base: "#9aa6c4", mid: "#6a7898", line: "#3a4666", glow: "#b0f0ff", hot: "#ff8ad8", emissive: "#ffffff", outline: "#161c30" },
  steel:   { base: "#2b3350", mid: "#3a4568", line: "#6a78a0", glow: "#8ad8ff", hot: "#ffb02e", emissive: "#e0f4ff", outline: "#0c1020" },
  dark:    { base: "#0a0c18", mid: "#12162a", line: "#262d4e", glow: "#3a4a8a", hot: "#5a2a7a", emissive: "#6a7ab0", outline: "#030408" },
  rust:    { base: "#3a2a28", mid: "#5a3a30", line: "#8a5a40", glow: "#ffa040", hot: "#ff5030", emissive: "#ffd8a0", outline: "#120a08" },
  hazard:  { base: "#2a2410", mid: "#4a4018", line: "#a08a20", glow: "#ffd23a", hot: "#ff6a1a", emissive: "#fff4b0", outline: "#0e0c04" },
  glowMag:   { base: "#ff2fb4", mid: "#ff7ad0", line: "#ffd0f0", glow: "#ffffff", hot: "#1ee6ff", emissive: "#ffffff", outline: "#5a0a40" },
  glowCyan:  { base: "#1ee6ff", mid: "#7af0ff", line: "#d0fbff", glow: "#ffffff", hot: "#ff2fb4", emissive: "#ffffff", outline: "#04506a" },
  glowAmber: { base: "#ffb02e", mid: "#ffd070", line: "#fff0c8", glow: "#ffffff", hot: "#ff3a4a", emissive: "#ffffff", outline: "#6a3a04" },
  glowGreen: { base: "#7dff4a", mid: "#b4ff90", line: "#e8ffd8", glow: "#ffffff", hot: "#1ee6ff", emissive: "#ffffff", outline: "#1a5a0a" },
  glowViolet:{ base: "#9a5cff", mid: "#c4a0ff", line: "#eee0ff", glow: "#ffffff", hot: "#ff2fb4", emissive: "#ffffff", outline: "#2a0a6a" },
  rain:    { base: "#101830", mid: "#1c2c50", line: "#3a5a90", glow: "#ff5ca8", hot: "#50d8ff", emissive: "#ffe8f4", outline: "#04060e" }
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
// `cyberKit(c)` binds the vocabulary to a canvas. Tokens are registered on first use,
// so a map's legend holds exactly what the map uses. Every method returns the token name.
export function cyberKit(c) {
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

// ------------------------------------------------------------------ shared Standard Tiles looks
// Night-soaked street materials. `K` is a cyberKit; each helper registers on first use.
export function palette(K) {
  const F = (name, material, color, s = 1, v = 1) => () => K.sf(name, material, tint(color, s, v));
  const W = (name, material, color, s = 1, v = 1) => () => K.sw(name, material, tint(color, s, v));
  const table = {
    // street surfaces
    road: F("road", "surface-asphalt", "#2a2e46", 0.9, 0.8),
    roadDeep: F("roadDeep", "surface-asphalt", "#1a1d32", 0.9, 0.7),
    roadWarm: F("roadWarm", "surface-asphalt", "#4a2c4e", 1, 0.9),
    roadCool: F("roadCool", "surface-asphalt", "#1f4056", 1, 0.9),
    roadAmber: F("roadAmber", "surface-asphalt", "#52422c", 1, 0.9),
    roadMark: F("roadMark", "surface-concrete", "#9aa6cc", 0.7, 1),
    roadMarkY: F("roadMarkY", "surface-concrete", "#d8c060", 1, 1),
    walk: F("walk", "surface-concrete", "#4a5272", 0.9, 0.9),
    walkLight: F("walkLight", "surface-concrete", "#6a74a0", 0.8, 1),
    walkDark: F("walkDark", "surface-concrete", "#2c3250", 0.9, 0.8),
    walkMag: F("walkMag", "surface-concrete", "#8a3a86", 1, 0.95),
    walkCyan: F("walkCyan", "surface-concrete", "#2c7690", 1, 0.95),
    walkAmber: F("walkAmber", "surface-concrete", "#8a6430", 1, 0.95),
    walkGreen: F("walkGreen", "surface-concrete", "#38804a", 1, 0.9),
    walkRed: F("walkRed", "surface-concrete", "#8a3040", 1, 0.9),
    paved: F("paved", "surface-paved-road", "#4a5070", 0.9, 0.9),
    cobble: F("cobble", "surface-cobblestone", "#5a6288", 0.9, 0.95),
    cobbleWarm: F("cobbleWarm", "surface-cobblestone", "#7a5a6a", 1, 0.95),
    brick: F("brick", "surface-brick", "#4a2e44", 1, 0.9),
    brickWarm: F("brickWarm", "surface-brick", "#6a3a3a", 1, 0.9),
    metal: F("metal", "surface-metal-floor", "#5a6486", 0.9, 0.95),
    metalDark: F("metalDark", "surface-metal-floor", "#2c3350", 0.9, 0.8),
    metalWarm: F("metalWarm", "surface-metal-floor", "#7a5a4a", 1, 0.9),
    metalCyan: F("metalCyan", "surface-metal-floor", "#3a7a96", 1, 0.95),
    // clean corporate stone
    stoneWhite: F("stoneWhite", "surface-polished-stone", "#c4cde4", 0.5, 1.0),
    stoneWhiteHi: F("stoneWhiteHi", "surface-polished-stone", "#f0f4ff", 0.35, 1.25),
    stoneGrey: F("stoneGrey", "surface-polished-stone", "#98a2bc", 0.6, 0.95),
    stoneBlack: F("stoneBlack", "surface-polished-stone", "#161a2c", 0.8, 0.7),
    stoneBlue: F("stoneBlue", "surface-polished-stone", "#2a4a78", 1, 0.9),
    stoneGold: F("stoneGold", "surface-polished-stone", "#d8b060", 1, 1),
    // water
    puddle: F("puddle", "surface-shallow-water", "#2a3a5a", 1, 0.85),
    puddleMag: F("puddleMag", "surface-shallow-water", "#7a2e74", 1.1, 0.95),
    puddleCyan: F("puddleCyan", "surface-shallow-water", "#2a7a94", 1.1, 0.95),
    puddleAmber: F("puddleAmber", "surface-shallow-water", "#8a6a30", 1.1, 0.95),
    sludge: F("sludge", "surface-mud", "#2c3a30", 0.9, 0.8),
    wood: F("wood", "surface-wood-floor", "#4a3050", 1, 0.9),
    woodWarm: F("woodWarm", "surface-wood-floor", "#6a4a3a", 1, 0.9),
    // walls: building masses, outlined where they meet another wall material
    conc: W("conc", "wall-concrete", "#2a3050", 0.9, 0.9),
    concDark: W("concDark", "wall-concrete", "#161a2e", 0.9, 0.8),
    concLight: W("concLight", "wall-concrete", "#444c72", 0.9, 1),
    metalWall: W("metalWall", "wall-metal", "#3a4468", 0.9, 0.9),
    metalWallDark: W("metalWallDark", "wall-metal", "#1a1f36", 0.9, 0.8),
    brickWall: W("brickWall", "wall-brick", "#3e2a48", 1, 0.9),
    brickWallDark: W("brickWallDark", "wall-brick", "#22182c", 1, 0.8),
    void: W("void", "surface-polished-stone-as-wall", "#06070f", 0.5, 0.5),
    voidDeep: W("voidDeep", "surface-polished-stone-as-wall", "#020308", 0.4, 0.4),
    // facade colours: one wall material ("surface-polished-stone-as-wall") re-tinted, so the
    // renderer does not outline every window; roofs use the matching concrete-as-wall.
    roof: W("roof", "surface-polished-stone-as-wall", "#1e2238", 0.9, 0.85),
    roofB: W("roofB", "surface-polished-stone-as-wall", "#262b46", 0.9, 0.9),
    roofLight: W("roofLight", "surface-polished-stone-as-wall", "#3c4466", 0.9, 1),
    roofRust: W("roofRust", "surface-polished-stone-as-wall", "#3e2c30", 1, 0.9),
    face: W("face", "surface-polished-stone-as-wall", "#222844", 0.9, 0.9),
    faceB: W("faceB", "surface-polished-stone-as-wall", "#2c3454", 0.9, 0.95),
    faceDark: W("faceDark", "surface-polished-stone-as-wall", "#121528", 0.9, 0.8),
    faceLight: W("faceLight", "surface-polished-stone-as-wall", "#4a5478", 0.9, 1),
    faceWhite: W("faceWhite", "surface-polished-stone-as-wall", "#dfe6f6", 0.4, 1.1),
    faceGrey: W("faceGrey", "surface-polished-stone-as-wall", "#8a94b4", 0.5, 1),
    faceSteel: W("faceSteel", "surface-polished-stone-as-wall", "#58628a", 0.7, 1),
    glass: W("glass", "surface-polished-stone-as-wall", "#1c3e62", 1.1, 0.95),
    glassBright: W("glassBright", "surface-polished-stone-as-wall", "#3a82b8", 1.1, 1.1),
    glassDark: W("glassDark", "surface-polished-stone-as-wall", "#0c1a30", 1, 0.8),
    winAmber: W("winAmber", "surface-polished-stone-as-wall", "#ffc050", 1.2, 1.3),
    winWarm: W("winWarm", "surface-polished-stone-as-wall", "#ff9a40", 1.2, 1.25),
    winCyan: W("winCyan", "surface-polished-stone-as-wall", "#50e8ff", 1.2, 1.3),
    winMag: W("winMag", "surface-polished-stone-as-wall", "#ff60d0", 1.2, 1.3),
    winWhite: W("winWhite", "surface-polished-stone-as-wall", "#eef4ff", 0.5, 1.4),
    winGreen: W("winGreen", "surface-polished-stone-as-wall", "#80ff70", 1.2, 1.3),
    winDim: W("winDim", "surface-polished-stone-as-wall", "#28304e", 0.9, 0.9),
    canal: W("canal", "surface-deep-water-as-wall", "#16305a", 1.1, 0.85),
    canalLight: W("canalLight", "surface-deep-water-as-wall", "#2a5a96", 1.1, 0.95),
    clothMag: W("clothMag", "surface-polished-stone-as-wall", "#d0289a", 1.2, 1.0),
    clothCyan: W("clothCyan", "surface-polished-stone-as-wall", "#20b8d8", 1.2, 1.0),
    clothAmber: W("clothAmber", "surface-polished-stone-as-wall", "#e89a20", 1.2, 1.0),
    clothGreen: W("clothGreen", "surface-polished-stone-as-wall", "#58c040", 1.2, 0.95),
    clothViolet: W("clothViolet", "surface-polished-stone-as-wall", "#7a4ad8", 1.2, 1.0),
    clothRed: W("clothRed", "surface-polished-stone-as-wall", "#d03040", 1.2, 0.95),
    clothWhite: W("clothWhite", "surface-polished-stone-as-wall", "#d8e0f0", 0.5, 1.05),
    neonMag: W("neonMag", "surface-polished-stone-as-wall", "#ff2fb4", 1.5, 1.35),
    neonCyan: W("neonCyan", "surface-polished-stone-as-wall", "#1ee6ff", 1.5, 1.35),
    neonAmber: W("neonAmber", "surface-polished-stone-as-wall", "#ffb02e", 1.5, 1.35),
    neonGreen: W("neonGreen", "surface-polished-stone-as-wall", "#7dff4a", 1.5, 1.3),
    neonRed: W("neonRed", "surface-polished-stone-as-wall", "#ff3a4a", 1.5, 1.3),
    neonViolet: W("neonViolet", "surface-polished-stone-as-wall", "#9a5cff", 1.5, 1.3),
    neonWhite: W("neonWhite", "surface-polished-stone-as-wall", "#ffffff", 0.3, 1.5),
    neonPink: W("neonPink", "surface-polished-stone-as-wall", "#ff8ad0", 1.3, 1.4)
  };
  const cache = new Map();
  return new Proxy(table, { get: (target, key) => { if (typeof key !== "string" || !(key in target)) return undefined; if (!cache.has(key)) cache.set(key, target[key]()); return cache.get(key); } });
}

// ------------------------------------------------------------------ small helpers
export const hash2 = (x, y, seed = 0) => {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting. Cyberpunk scenes are night
// scenes; ambientIntensity cannot go below 0.25, so the dark comes from ambient colour + grading.
export function makeScene({ id, name, description, theme = "core:scene-neon-cyber", palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#0e1224", secondary: "#1e2a4a", line: "#2a7a9a", accent: "#ff2fb4", emissive: "#dcfbff", outline: "#04060e",
  body: "#1e2540", surface: "#2c3858", trim: "#4a5a88", metal: "#5a6486", fabric: "#9a2a8a", detail: "#3a4a7a",
  panel: "#2a3454", light: "#1ee6ff", warning: "#ffb02e"
});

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
    if (process.env.FM21_ASCII) console.log(c.ascii());
    throw new Error(`no route ${from} -> ${to}`);
  }
  const cells = [];
  for (let cell = goal; cell !== -1; cell = previous[cell]) cells.push([cell % c.width, Math.floor(cell / c.width)]);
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
  if (process.env.FM21_ASCII === id || process.env.FM21_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM21_STRAY) console.log(`${id} ${strayReport(c).join("\n")}`);
  if (process.env.FM21_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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

// ------------------------------------------------------------- architecture
// A building seen from the south: the roof (dark, with a parapet line) above and the
// lit face below it. `rows` of the footprint are face; the rest is roof. Windows are a
// lattice of lit panes with a seeded sprinkle of dark ones; `lit` is the lit fraction.
// Returns the front cells so the caller can add doors and signs.
export function tower(c, T, { x0, y0, x1, y1, face = 4, roof = ["roof", "roofB"], wall = "face", windows = ["winAmber", "winWarm", "winCyan"], dim = "winDim", lit = 0.55, seed = 1, parapet = "roofLight", pitch = 2 }) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, T[roof[(x + y) % roof.length === 0 && hash2(x, y, seed) < 0.5 ? 1 : 0]]);
  for (let x = x0; x <= x1; x++) c.set(x, y0, T[parapet]);
  for (let y = y0; y <= y1; y++) { c.set(x0, y, T[parapet]); c.set(x1, y, T[parapet]); }
  const fy0 = Math.max(y0 + 1, y1 - face + 1);
  const front = [];
  for (let y = fy0; y <= y1; y++) for (let x = x0 + 1; x <= x1 - 1; x++) {
    const windowRow = (y - fy0) % pitch === 0 && y < y1, windowCol = (x - x0) % 2 === 1;
    if (windowRow && windowCol) c.set(x, y, T[hash2(x, y, seed) < lit ? windows[Math.floor(hash2(x, y, seed + 7) * windows.length)] : dim]);
    else c.set(x, y, T[wall]);
    if (y === y1) front.push([x, y]);
  }
  for (let y = fy0; y <= y1; y++) { c.set(x0, y, T[parapet]); c.set(x1, y, T[parapet]); }
  return { front, faceTop: fy0 };
}

// A signboard: a horizontal band of neon tiles with an inset pattern (the pattern is a
// string of single characters mapped through `palette`, e.g. "ab" repeating).
export function sign(c, T, { x0, y, x1, color = "neonMag", alt = null, pattern = null, rows = 1 }) {
  for (let r = 0; r < rows; r++) for (let x = x0; x <= x1; x++) {
    const on = pattern ? pattern[(x - x0) % pattern.length] !== "." : true;
    c.set(x, y + r, T[on ? color : (alt || "faceDark")]);
  }
}

// Fill a rectangle with a repeating tile cycle (neon barrier, stripes, hazard bands).
export function band(c, { x0, y0, x1, y1, tokens, axis = "x", period = 1 }) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, tokens[Math.floor(((axis === "x" ? x - x0 : y - y0)) / period) % tokens.length]);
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
// `asset` is a Core wall (glitch-wall, code-rain-wall, data-wall ...), `scheme` its colour scheme.
export function screen(c, K, T, { x0, y0, x1, y1, asset = "glitch-wall", scheme = "magenta", frame = "neonWhite" }) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1 || y === y0 || y === y1;
    c.set(x, y, edge ? T[frame] : K.cw(asset, scheme));
  }
}

// The display walls the pack uses for advertising, each with its natural colour.
export const ADS = Object.freeze([
  ["glitch-wall", "magenta", "neonMag"], ["code-rain-wall", "green", "neonGreen"], ["data-wall", "cyan", "neonCyan"], ["neon-barrier", "amber", "neonAmber"],
  ["scanline-barrier", "white", "neonWhite"], ["firewall-grid", "red", "neonRed"], ["node-matrix-wall", "cyan", "neonCyan"], ["voxel-wall", "violet", "neonViolet"],
  ["circuit-trace-wall", "cyan", "neonCyan"], ["hologram-partition", "magenta", "neonPink"]
]);
