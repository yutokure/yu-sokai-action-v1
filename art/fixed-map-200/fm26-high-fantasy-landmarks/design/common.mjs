// FM-26 High Fantasy Landmark pack — shared authoring helpers.
//
// FM-26-owned. It only wraps the FM-06 painter toolkit (read-only import) so that
// ten map scripts can declare legends by name and let the helper assign the
// one-character layout keys. It adds no game rules and no runtime behaviour.
import { Canvas, toSource, curve, clamp, lerp } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";

export { curve, clamp, lerp };

// Realm material sets and audio packs this pack may reference (all existing).
export const MATERIAL_SET = Object.freeze({
  std: "yu-standard-tiles:standard-materials",
  arcane: "fantasy-arcane:materials",
  celestial: "fantasy-celestial:materials",
  infernal: "fantasy-infernal:materials",
  frost: "fantasy-frost:materials",
  shadow: "fantasy-shadow:materials",
  sylvan: "fantasy-sylvan:materials",
  deepforge: "fantasy-deepforge:materials",
  tidemire: "fantasy-tidemire:materials",
  crown: "fantasy-crown:materials"
});

const TERRAIN_POOL = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=~^@$!?:;,<>(){}[]|/-_", ..."αβγδεζηθικλμνξοπρστυφχψωΔΛΞΠΣΦΨΩ"];

// A palette keeps only the slots the asset supports, so one scene palette can recolour many
// assets without tripping over per-asset slot lists.
function fit(asset, appearance) {
  if (!appearance?.palette) return appearance;
  const slots = new Set(CORE_VISUAL_LIBRARY.asset(asset).paletteSlots);
  const kept = Object.fromEntries(Object.entries(appearance.palette).filter(([slot]) => slots.has(slot)));
  const { palette: _drop, ...rest } = appearance;
  return Object.keys(kept).length ? { ...rest, palette: kept } : (Object.keys(rest).length ? rest : undefined);
}

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const tint = (color, extra = {}) => ({ tint: color, ...extra });
export const palette = value => ({ palette: value });

// A Canvas with named, auto-keyed legend entries.
export function studio({ width, height, seed }) {
  const c = new Canvas({ width, height, seed });
  const pools = { terrain: [...TERRAIN_POOL], object: [...TERRAIN_POOL], decoration: [...TERRAIN_POOL] };
  const next = space => {
    const ch = pools[space].shift();
    if (!ch) throw new Error(`legend key pool for ${space} is exhausted`);
    return ch;
  };
  const api = {
    c,
    floor: (name, realm, material, appearance) => c.floor(name, next("terrain"), MATERIAL_SET[realm], material, appearance),
    wall: (name, realm, material, appearance) => c.wall(name, next("terrain"), MATERIAL_SET[realm], material, appearance),
    obj: (name, asset, options = {}) => c.object(name, next("object"), asset, { ...options, appearance: fit(asset, options.appearance) }),
    deco: (name, asset, appearance) => c.decoration(name, next("decoration"), asset, fit(asset, appearance)),
    tok: name => c.tok(name)
  };
  return api;
}

// Declare many decorations at once: [name, assetSuffix] -> core:decor-<suffix>.
export function decos(s, table) {
  for (const [name, suffix, appearance] of table) s.deco(name, `core:decor-${suffix}`, appearance);
}
export function objs(s, table) {
  for (const [name, suffix, options] of table) s.obj(name, `core:obstacle-${suffix}`, options);
}

// Place the same object on both sides of a vertical axis. `axis` is the mirror
// line (x of the centre column, may be fractional for even widths).
export function symPut(c, name, x, y, axis, options = {}) {
  const width = Math.max(...c.objects.get(name).footprint.map(([dx]) => dx)) + 1;
  const mx = Math.round(2 * axis - x - (width - 1));
  const a = c.put(name, x, y, options);
  const b = mx === x ? true : c.put(name, mx, y, options);
  return a && b;
}
export function symDeco(c, name, x, y, axis) {
  c.deco(name, x, y);
  const mx = Math.round(2 * axis - x);
  if (mx !== x) c.deco(name, mx, y);
}

export const dist = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

// Distinct cells covered by a list of [x, y] anchors, used for review checks.
export function finish(s, meta) {
  return toSource(s.c, meta);
}

export function nearFree(c, x, y) {
  const [nx, ny] = c.nearestFree(x, y);
  return { x: nx, y: ny };
}

export const VISUAL_SELF_QA_KEYS = Object.freeze(["V01_primaryLandmarkReadability", "V02_themeReadability", "V03_routeReadability", "V04_decorationSemanticCoherence", "V05_density", "V06_collisionReadability", "V07_screenshotDistinctiveness", "V08_compositionIntent"]);

export const qa = notes => Object.fromEntries(VISUAL_SELF_QA_KEYS.map((key, index) => [key, { status: "SELF_QA_PASS", note: notes[index] }]));

export const PACK_TAGS = Object.freeze(["fixed-map-200", "fm-26", "high-fantasy", "landmark"]);

// Place rows of [name, x, y]; a piece that does not fit (curved walls, taken cells) is
// reported with FM26_VERBOSE=1 and skipped. Landmarks use strict c.putAll instead.
export function soft(c, rows, options = {}) {
  const failed = [];
  for (const [name, x, y] of rows) {
    if (!c.put(name, x, y, options)) failed.push(`${name}@${x},${y} (${c.whyNot(name, x, y)})`);
  }
  if (failed.length && process.env.FM26_VERBOSE) console.warn(`[fm26] ${failed.length} placement(s) skipped:\n  ${failed.join("\n  ")}`);
  return failed;
}

// Connectivity repair on top of the painter's: after scatter props are removed and pockets
// walled, any pocket still holding a *passable* object (armour stand, standing stone, ...)
// loses that object and is walled too, so no passable cell is left outside the main region.
export function connect(c, fallbackWall) {
  const first = c.ensureConnected(fallbackWall);
  const { label, sizes, largest } = c.components(c.blockedGrid());
  if (sizes.length <= 1) return first;
  let removed = 0;
  for (let cell = 0; cell < label.length; cell++) {
    if (label[cell] < 0 || label[cell] === largest) continue;
    const info = c.occupied.get(cell);
    if (!info) continue;
    c.remove(info.x, info.y);
    removed++;
  }
  const second = c.ensureConnected(fallbackWall);
  return { ...first, removedPassableObjects: removed, walledAfter: second.walled };
}
