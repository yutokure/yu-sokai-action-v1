// FM-10 JRPG Towns design kit.
//
// A thin FM-10-owned layer on top of the shared FM-06 painter (imported, never
// modified). It adds lazy legend registration (a name is registered, and given
// a one-character key, the first time a map uses it), the Standard Tiles floor
// and wall vocabulary used by the town pack, polygon / ring / row helpers, and
// building helpers. Everything is deterministic: same script, same layout.
import { Canvas, clamp, curve, lerp, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";

export { clamp, curve, lerp, makeNoise, mulberry32, toSource };

export const STD = "yu-standard-tiles:standard-materials";
export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
const tint = color => ({ tint: color });
const palette = value => ({ palette: value });

// One-character legend keys, handed out in first-use order. "." is reserved.
const POOL = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+-/:;<=>?@^_~|!()[]{}αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩабвгдежзийклмнопрстуфхцчшщыэюяБГДЖЗИЛПФЦЧШЭЮЯ"];
const CJK_START = 0x4e00;

// ---------------------------------------------------------------- floors
// name -> [Standard Tiles material, optional appearance]
const FLOORS = {
  grass: ["surface-grass"],
  grassDeep: ["surface-grass", hsv(1.05, 0.78)],
  grassLush: ["surface-grass", hsv(1.12, 1.0)],
  grassDry: ["surface-grass", hsv(0.7, 1.12, 8)],
  meadow: ["surface-grass", hsv(0.9, 1.18, -6)],
  denseForest: ["surface-dense-forest"],
  forestFloor: ["surface-forest-floor"],
  moss: ["surface-moss"],
  mossDeep: ["surface-moss", hsv(1.05, 0.7)],
  dirt: ["surface-dirt"],
  dirtDry: ["surface-barren-ground"],
  dirtDark: ["surface-dirt", hsv(0.9, 0.7)],
  mud: ["surface-mud"],
  sand: ["surface-sand"],
  sandWet: ["surface-sand", hsv(0.9, 0.78)],
  gravel: ["surface-gravel"],
  trail: ["surface-trail"],
  roughRock: ["surface-rough-rock"],
  cliffFloor: ["surface-cliff"],
  ash: ["surface-ash"],
  snow: ["surface-snow"],
  cobble: ["surface-cobblestone"],
  cobbleWarm: ["surface-cobblestone", tint("#d9b98f")],
  cobbleCool: ["surface-cobblestone", tint("#a9b4c8")],
  cobbleDark: ["surface-cobblestone", hsv(0.9, 0.7)],
  paved: ["surface-paved-road"],
  pavedWarm: ["surface-paved-road", tint("#e0c49a")],
  brick: ["surface-brick"],
  brickWarm: ["surface-brick", hsv(0.85, 1.05)],
  brickDark: ["surface-brick", hsv(0.8, 0.72)],
  flag: ["surface-polished-stone", hsv(0.45, 0.7)],
  stoneFloor: ["surface-polished-stone"],
  stoneWarm: ["surface-polished-stone", tint("#e3cfae")],
  stoneDark: ["surface-polished-stone", hsv(0.6, 0.55)],
  stoneMoss: ["surface-polished-stone", tint("#9fb58a")],
  concrete: ["surface-concrete"],
  wood: ["surface-wood-floor"],
  woodHall: ["surface-wood-floor", hsv(0.95, 0.78)],
  woodWorn: ["surface-wood-floor", hsv(0.7, 0.66)],
  woodPale: ["surface-wood-floor", hsv(0.55, 0.9)],
  woodDark: ["surface-wood-floor", hsv(1, 0.55)],
  woodWeathered: ["surface-wood-floor", hsv(0.35, 0.78)],
  rugRed: ["surface-wood-floor", tint("#b9694f")],
  rugBlue: ["surface-wood-floor", tint("#7a8fd0")],
  rugGreen: ["surface-wood-floor", tint("#7fb08a")],
  rugGold: ["surface-wood-floor", tint("#d8b45a")],
  rugViolet: ["surface-wood-floor", tint("#8e6fc0")],
  carpetRed: ["surface-brick", tint("#c0505a")],
  farmland: ["surface-farmland"],
  farmlandWet: ["surface-farmland", hsv(1, 0.7)],
  riverbank: ["surface-riverbank"],
  shallow: ["surface-shallow-water"],
  shallowDeep: ["surface-shallow-water", hsv(1.1, 0.78)],
  river: ["surface-river"],
  metal: ["surface-metal-floor"],
  metalWarm: ["surface-metal-floor", tint("#d8a070")],
  emberFloor: ["surface-ash", tint("#d08060")],
  obsidian: ["surface-rough-rock", hsv(0.5, 0.45)],
  asphalt: ["surface-asphalt"],
  swamp: ["surface-swamp"]
};

// name -> [Standard Tiles material, optional appearance]
const WALLS = {
  wood: ["wall-wood"],
  woodDark: ["wall-wood", hsv(1, 0.7)],
  woodLight: ["wall-wood", hsv(0.7, 1.25)],
  woodRed: ["wall-wood", tint("#c4694f")],
  woodBlue: ["wall-wood", tint("#6f86b8")],
  stone: ["wall-stone"],
  stoneWarm: ["wall-stone", tint("#e0c9a4")],
  stoneDark: ["wall-stone", hsv(0.8, 0.62)],
  stoneMoss: ["wall-stone", tint("#9fb58a")],
  brick: ["wall-brick"],
  brickWarm: ["wall-brick", hsv(0.9, 1.15)],
  brickRed: ["wall-brick", tint("#d0705a")],
  plaster: ["wall-concrete", tint("#efe2c8")],
  plasterWhite: ["wall-concrete", tint("#fbf3e4")],
  plasterBlue: ["wall-concrete", tint("#9fb8d8")],
  concrete: ["wall-concrete"],
  root: ["wall-root", hsv(0.9, 0.82)],
  rootDeep: ["wall-root", hsv(1.1, 0.6)],
  rootWarm: ["wall-root", tint("#c9a070")],
  bark: ["wall-wood", tint("#8a6a48")],
  foliage: ["surface-moss-as-wall", hsv(1, 0.5)],
  foliageLight: ["surface-moss-as-wall", hsv(1.1, 0.78)],
  hedge: ["surface-dense-forest-as-wall", hsv(1.05, 0.9)],
  grassWall: ["surface-grass-as-wall", hsv(1.05, 0.7)],
  deep: ["surface-deep-water-as-wall"],
  shallowWall: ["surface-shallow-water-as-wall"],
  riverWall: ["surface-river-as-wall"],
  rock: ["surface-rough-rock-as-wall"],
  cliff: ["wall-cliff-rock"],
  cliffWarm: ["wall-cliff-rock", tint("#c9ad8a")],
  cave: ["wall-cave-rock"],
  earthBank: ["wall-earth-bank"],
  sandstone: ["wall-sandstone"],
  mine: ["wall-mine"],
  ore: ["wall-ore"],
  crystal: ["wall-crystal"],
  crystalBlue: ["wall-crystal", tint("#7fc6e8")],
  volcanic: ["wall-volcanic"],
  lava: ["surface-lava-as-wall"],
  canal: ["wall-canal"],
  metal: ["wall-metal"],
  snow: ["surface-snow-as-wall"],
  cobbleWall: ["surface-cobblestone-as-wall"],
  brickFloorWall: ["surface-brick-as-wall", hsv(0.85, 0.9)],
  woodFloorWall: ["surface-wood-floor-as-wall"],
  pavedWall: ["surface-paved-road-as-wall"]
};

// Named variants for objects whose appearance / attachments / orientation
// differ from the Core defaults. Any other name resolves to
// `core:obstacle-<name>` with default appearance.
const OBJECT_VARIANTS = {
  tree: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#4f8a40", leaf: "#4a8a3a", stem: "#5a4030" }) }],
  treeLight: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#7ab04a", leaf: "#78b048", stem: "#6a4a30" }) }],
  treeAutumn: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#a8a84a", leaf: "#c88a3a", stem: "#6a5a30" }) }],
  treeRed: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#b05a3a", leaf: "#c25a3a", stem: "#5a4030" }) }],
  treeBlossom: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#e8a0b8", leaf: "#f0b0c4", stem: "#6a4a3a" }) }],
  treeMoon: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#5f9a9a", leaf: "#6fb0a8", stem: "#4a5a50" }) }],
  conifer: ["core:obstacle-conifer-tree", { appearance: palette({ body: "#2f6a46", leaf: "#2f6a46", stem: "#4a3428" }) }],
  coniferBlue: ["core:obstacle-conifer-tree", { appearance: palette({ body: "#3a6a7a", leaf: "#3a6a7a", stem: "#4a3428" }) }],
  willow: ["core:obstacle-willow-tree", { appearance: palette({ body: "#6a9a4a", leaf: "#6a9a4a", stem: "#5a4030" }) }],
  willowGold: ["core:obstacle-willow-tree", { appearance: palette({ body: "#a8b04a", leaf: "#b0b04a", stem: "#5a4030" }) }],
  heartTree: ["core:obstacle-baobab-tree", { appearance: palette({ body: "#6fb06a", leaf: "#78c070", stem: "#6a5a3a" }) }],
  heartTreeGold: ["core:obstacle-baobab-tree", { appearance: palette({ body: "#c0b04a", leaf: "#d0c050", stem: "#6a5a3a" }) }],
  mushroomBlue: ["core:obstacle-giant-mushroom", { appearance: palette({ body: "#6fa8d8" }) }],
  mushroomPink: ["core:obstacle-giant-mushroom", { appearance: palette({ body: "#e08aa8" }) }],
  chairW: ["core:obstacle-chair", { orientation: 90 }],
  chairE: ["core:obstacle-chair", { orientation: 270 }],
  chairN: ["core:obstacle-chair", { orientation: 180 }],
  bedRed: ["core:obstacle-bed", { appearance: palette({ surface: "#e8dfc8", fabric: "#8f3b35" }) }],
  bedBlue: ["core:obstacle-bed", { appearance: palette({ surface: "#dfe6f2", fabric: "#3b5a8f" }) }],
  bedGreen: ["core:obstacle-bed", { appearance: palette({ surface: "#ece6cf", fabric: "#456f4a" }) }],
  bedRedV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#e8dfc8", fabric: "#8f3b35" }) }],
  bedBlueV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#dfe6f2", fabric: "#3b5a8f" }) }],
  bedGreenV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#ece6cf", fabric: "#456f4a" }) }],
  stallRed: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#c04a3a", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallBlue: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#3a6ab0", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallGreen: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#4a8a4a", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallYellow: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#d8a838", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallViolet: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#7a4aa8", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallWhite: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#ece4d0", trim: "#c04a3a", body: "#8a6038" }) }],
  kioskRed: ["core:obstacle-street-kiosk", { appearance: palette({ fabric: "#c04a3a" }) }],
  hearthWarm: ["core:obstacle-hearth", { appearance: palette({ body: "#5d554e", surface: "#7a6f65", trim: "#2e2620", emissive: "#ffb347" }) }],
  furnaceForge: ["core:obstacle-furnace", { appearance: palette({ body: "#4a3c36", surface: "#6a5648", emissive: "#ff7a2a" }) }],
  banquetCandle: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  banquetDish: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }],
  banquetBread: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] }],
  banquetFruit: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] }],
  longCup: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  longBottle: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] }],
  longBook: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] }],
  longCoin: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-coin-pile" }] }],
  longScale: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-weighing-scale" }] }],
  longPottery: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-pottery-set" }] }],
  longFish: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fish-basket" }] }],
  longFruit: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] }],
  longBread: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] }],
  longCloth: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fabric-roll" }] }],
  longTools: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-tool-set" }] }],
  longSmith: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-smith-tools" }] }],
  longSample: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-crossed-weapons" }] }],
  roundCup: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  roundCandle: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  roundBooks: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-book-stack" }] }],
  roundBottle: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] }],
  roundDish: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }],
  benchCup: ["core:obstacle-bench", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  lowTableTea: ["core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  crateTop: ["core:obstacle-crate-stack", { attachments: [{ slot: "top-small", asset: "core:decor-coin-pile" }] }],
  altarCandle: ["core:obstacle-altar", { attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }] }],
  pedestalBook: ["core:obstacle-spellbook-pedestal", { attachments: [{ slot: "top-small", asset: "core:decor-book" }] }]
};

const CORE = id => { try { return CORE_VISUAL_LIBRARY.asset(id); } catch { return null; } };

export class Town extends Canvas {
  constructor(options) {
    super(options);
    this.autoSeq = 0;
  }
  // ----------------------------------------------------------- legend keys
  #nextKey(space) {
    const used = this.chars[space];
    for (const ch of POOL) if (!used.has(ch)) return ch;
    for (let code = CJK_START; ; code++) {
      const ch = String.fromCodePoint(code);
      if (!used.has(ch)) return ch;
    }
  }
  ensureTerrain(name) {
    if (this.terrainNames?.has(name)) return;
    if (FLOORS[name]) { const [material, appearance] = FLOORS[name]; this.floor(name, this.#nextKey("terrain"), STD, material, appearance); return; }
    const wallKey = /^w[A-Z]/.test(name) ? name[1].toLowerCase() + name.slice(2) : null;
    if (wallKey && WALLS[wallKey]) { const [material, appearance] = WALLS[wallKey]; this.wall(name, this.#nextKey("terrain"), STD, material, appearance); return; }
    throw new Error(`unknown terrain "${name}" (walls are written wStone, wBrickWarm, ...)`);
  }
  ensureObject(name) {
    if (this.objects.has(name)) return;
    const variant = OBJECT_VARIANTS[name];
    if (variant) { this.object(name, this.#nextKey("object"), variant[0], variant[1]); return; }
    if (CORE(`core:obstacle-${name}`)) { this.object(name, this.#nextKey("object"), `core:obstacle-${name}`); return; }
    throw new Error(`unknown object "${name}"`);
  }
  ensureDeco(name) {
    if (this.decorationNames?.has(name)) return;
    if (CORE(`core:decor-${name}`)) { this.decoration(name, this.#nextKey("decoration"), `core:decor-${name}`); return; }
    throw new Error(`unknown decoration "${name}"`);
  }
  // Register a one-off object variant (palette / orientation / attachments).
  variant(name, asset, options) {
    if (this.objects.has(name)) throw new Error(`object ${name} already defined`);
    this.object(name, this.#nextKey("object"), asset, options);
    return name;
  }
  decoVariant(name, asset, appearance) {
    if (this.decorationNames?.has(name)) throw new Error(`decoration ${name} already defined`);
    this.decoration(name, this.#nextKey("decoration"), asset, appearance);
    return name;
  }
  floorVariant(name, material, appearance) {
    this.floor(name, this.#nextKey("terrain"), STD, material, appearance);
    return name;
  }
  wallVariant(name, material, appearance) {
    this.wall(name, this.#nextKey("terrain"), STD, material, appearance);
    return name;
  }

  // ------------------------------------------------ lazily-registering overrides
  tok(name) { this.ensureTerrain(name); return super.tok(name); }
  set(x, y, name) { if (name) super.set(x, y, name); }
  footprintCells(name, x, y) { this.ensureObject(name); return super.footprintCells(name, x, y); }
  canPlace(name, x, y, options) { this.ensureObject(name); return super.canPlace(name, x, y, options); }
  put(name, x, y, options) { this.ensureObject(name); return super.put(name, x, y, options); }
  deco(name, x, y, options) { this.ensureDeco(name); return super.deco(name, x, y, options); }
  scatter(names, options) { for (const name of Array.isArray(names) ? names : [names]) this.ensureObject(name); return super.scatter(names, options); }
  scatterDeco(names, options) { for (const name of Array.isArray(names) ? names : [names]) this.ensureDeco(name); return super.scatterDeco(names, options); }

  // ------------------------------------------------------------- geometry
  // Fill a polygon (even-odd) given as [[x, y], ...] in cell-edge coordinates.
  poly(points, name) {
    const inside = (px, py) => {
      let hit = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    this.paint((x, y) => inside(x + 0.5, y + 0.5), name);
  }
  // Annulus r0 <= distance < r1 around (cx, cy).
  ring(cx, cy, r0, r1, name) {
    this.paint((x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); return d >= r0 && d < r1; }, name);
  }
  // Straight stroke (thick line) between two points.
  line(x0, y0, x1, y1, radius, name, options) { this.stroke([[x0, y0], [x1, y1]], radius, name, options); }
  // Axis-aligned wall outline with a floor interior and optional door gaps.
  building(x0, y0, x1, y1, { wall, floor, doors = [], doorFloor } = {}) {
    this.rect(x0, y0, x1, y1, wall);
    this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor);
    for (const [x, y] of doors) this.set(x, y, doorFloor || floor);
  }
  // Free-form building: floor in every rect, a wall ring (8-neighbourhood) around the union.
  // `doors` are cells on the ring that stay floor. Returns the floor cell set (index keys).
  hull(rects, { wall, floor, doors = [], doorFloor, floors = null } = {}) {
    const cells = new Set();
    for (const rect of rects) {
      if (Array.isArray(rect)) { const [x0, y0, x1, y1] = rect; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.add(this.index(x, y)); }
      else { const [cx, cy, r] = rect.disc; for (let y = 1; y < this.height - 1; y++) for (let x = 1; x < this.width - 1; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) cells.add(this.index(x, y)); }
    }
    for (const key of cells) {
      const x = key % this.width, y = Math.floor(key / this.width);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && this.inside(x + dx, y + dy) && !cells.has(this.index(x + dx, y + dy))) this.set(x + dx, y + dy, wall);
      }
    }
    for (const key of cells) this.set(key % this.width, Math.floor(key / this.width), floors ? floors(key % this.width, Math.floor(key / this.width)) : floor);
    for (const [x, y] of doors) this.set(x, y, doorFloor || floor);
    return cells;
  }
  // Place an object along a line of `count` anchors starting at (x, y).
  row(name, x, y, dx, dy, count, options = {}) {
    let placed = 0;
    for (let i = 0; i < count; i++) if (this.put(name, x + dx * i, y + dy * i, options)) placed++;
    return placed;
  }
  decoRow(name, x, y, dx, dy, count) {
    for (let i = 0; i < count; i++) this.deco(name, x + dx * i, y + dy * i);
  }
  // Place a whole list, but skip (rather than throw on) cells that do not fit.
  tryAll(rows, options) {
    let placed = 0;
    for (const [name, x, y] of rows) {
      if (this.put(name, x, y, options)) placed++;
      else if (process.env.FM10_DEBUG) console.warn(`  skipped ${name}@${x},${y}: ${this.whyNot(name, x, y)}`);
    }
    return placed;
  }
  // Rectangle of floor tokens where `predicate` is true, blended by noise.
  patch(x0, y0, x1, y1, names, { scale = 4, seed = 5, only = null } = {}) {
    this.blend((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (!only || only(x, y)), names, { scale, seed });
  }
  // Reserve every cell painted with one of `names` (plus `margin` cells around it) so no
  // blocking object can be scattered onto a painted path.
  reserveTerrain(names, margin = 0) {
    const tokens = new Set(names.map(name => this.tok(name)));
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (!tokens.has(this.terrain[this.index(x, y)])) continue;
      for (let dy = -margin; dy <= margin; dy++) for (let dx = -margin; dx <= margin; dx++) if (this.inside(x + dx, y + dy)) this.reserved.add(this.index(x + dx, y + dy));
    }
  }
  // Same as the painter's repair, but loudly reports any cell it had to wall off (FM10_DEBUG=1):
  // a walled cell means a pocket that props or terrain had cut off.
  ensureConnected(fallbackWall) {
    if (process.env.FM10_NOREPAIR) return { passes: 0, walled: 0 };
    const before = this.terrain.slice();
    const result = super.ensureConnected(fallbackWall);
    if (process.env.FM10_DEBUG && (result.walled || result.passes)) {
      const walled = [];
      for (let i = 0; i < before.length; i++) if (before[i] !== this.terrain[i]) walled.push(`${i % this.width},${Math.floor(i / this.width)}`);
      console.warn(`  connectivity repair: ${result.passes} prop-removal pass(es), ${result.walled} cell(s) walled: ${walled.slice(0, 40).join(" ")}`);
    }
    return result;
  }
  warm(x, y, radius, intensity = 0.5, flicker = 0.06, color = "#ffcf80") { this.light(x, y, radius, color, intensity, flicker ? { flicker } : {}); }
  isFloorToken(name) { return Boolean(FLOORS[name]); }
}

export function townSource(canvas, { canonicalId, id, name, description, tags = [], scene, review }) {
  return toSource(canvas, {
    canonicalId, id, name, description,
    tags: ["fixed-map-200", "fm-10", "jrpg-town", ...tags],
    visualScene: scene.id,
    package: { id: "fixed-map-200-fm10" },
    scene,
    review
  });
}

// Visual self-QA record (V01-V08) from eight notes written against the captured screenshots.
export function selfQa(notes) {
  const keys = ["V01_primaryLandmarkReadability", "V02_themeReadability", "V03_routeReadability", "V04_decorationSemanticCoherence", "V05_density", "V06_collisionReadability", "V07_screenshotDistinctiveness", "V08_compositionIntent"];
  if (notes.length !== keys.length) throw new Error("selfQa needs eight notes");
  return Object.fromEntries(keys.map((key, index) => [key, { status: "SELF_QA_PASS", note: notes[index] }]));
}

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };

export const DISTANCE = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
