// FM-13 JRPG Fields design kit.
//
// A thin FM-13-owned layer on top of the shared FM-06 painter (imported, never
// modified). It adds lazy legend registration (a name is registered, and given
// a one-character key, the first time a map uses it), the Standard Tiles floor
// and wall vocabulary used by the field pack, curve / blob / distance-field
// helpers for natural shapes, and tree-mass helpers. Everything is
// deterministic: same script, same layout.
import { Canvas, clamp, curve, lerp, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { clamp, curve, lerp, makeNoise, mulberry32, toSource };

export const STD = "yu-standard-tiles:standard-materials";
export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
const tint = color => ({ tint: color });
const palette = value => ({ palette: value });
const state = value => ({ state: value });

// One-character legend keys, handed out in first-use order. "." is reserved.
const POOL = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+-/:;<=>?@^_~|!()[]{}αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩабвгдежзийклмнопрстуфхцчшщыэюяБГДЖЗИЛПФЦЧШЭЮЯ"];
const CJK_START = 0x4e00;

// ---------------------------------------------------------------- floors
// name -> [Standard Tiles material, optional appearance]
const FLOORS = {
  grass: ["surface-grass"],
  grassDeep: ["surface-grass", hsv(1.05, 0.78)],
  grassLush: ["surface-grass", hsv(1.12, 1.0)],
  grassBright: ["surface-grass", hsv(1.0, 1.18, -6)],
  grassDry: ["surface-grass", hsv(0.7, 1.12, 8)],
  grassGold: ["surface-grass", hsv(0.85, 1.16, 18)],
  grassCool: ["surface-grass", hsv(0.9, 0.95, -14)],
  grassShade: ["surface-grass", hsv(0.95, 0.62, -8)],
  meadow: ["surface-grass", hsv(0.9, 1.18, -6)],
  forestFloor: ["surface-forest-floor"],
  forestDeep: ["surface-forest-floor", hsv(1.05, 0.7)],
  denseForest: ["surface-dense-forest"],
  denseDeep: ["surface-dense-forest", hsv(1.05, 0.72)],
  moss: ["surface-moss"],
  mossDeep: ["surface-moss", hsv(1.05, 0.7)],
  mossGold: ["surface-moss", hsv(0.9, 1.1, 14)],
  dirt: ["surface-dirt"],
  dirtDark: ["surface-dirt", hsv(0.9, 0.7)],
  dirtLight: ["surface-dirt", hsv(0.8, 1.15)],
  dirtRed: ["surface-dirt", tint("#c98a5e")],
  barren: ["surface-barren-ground"],
  barrenDark: ["surface-barren-ground", hsv(0.85, 0.72)],
  barrenRed: ["surface-barren-ground", tint("#c9825a")],
  mud: ["surface-mud"],
  sand: ["surface-sand"],
  sandWet: ["surface-sand", hsv(0.9, 0.78)],
  sandPale: ["surface-sand", hsv(0.62, 1.16)],
  sandRed: ["surface-sand", tint("#d99a70")],
  sandGold: ["surface-sand", hsv(1.05, 1.0, 6)],
  gravel: ["surface-gravel"],
  gravelDark: ["surface-gravel", hsv(0.9, 0.66)],
  gravelWarm: ["surface-gravel", tint("#d6b896")],
  trail: ["surface-trail"],
  trailDark: ["surface-trail", hsv(0.95, 0.74)],
  roughRock: ["surface-rough-rock"],
  roughDark: ["surface-rough-rock", hsv(0.8, 0.62)],
  roughWarm: ["surface-rough-rock", tint("#d1a37e")],
  roughRed: ["surface-rough-rock", tint("#c27a56")],
  cliffFloor: ["surface-cliff"],
  cliffFloorWarm: ["surface-cliff", tint("#d3a77c")],
  ash: ["surface-ash"],
  ashDark: ["surface-ash", hsv(0.8, 0.6)],
  ashWarm: ["surface-ash", tint("#d08060")],
  ember: ["surface-ash", tint("#e0703a")],
  obsidian: ["surface-rough-rock", hsv(0.5, 0.4)],
  snow: ["surface-snow"],
  snowBlue: ["surface-snow", tint("#c4d8ee")],
  ice: ["surface-ice"],
  cobble: ["surface-cobblestone"],
  cobbleWarm: ["surface-cobblestone", tint("#d9b98f")],
  cobbleCool: ["surface-cobblestone", tint("#a9b4c8")],
  cobbleDark: ["surface-cobblestone", hsv(0.9, 0.7)],
  cobbleMoss: ["surface-cobblestone", tint("#9fb58a")],
  paved: ["surface-paved-road"],
  pavedWarm: ["surface-paved-road", tint("#e0c49a")],
  pavedRoyal: ["surface-paved-road", tint("#f0dcae")],
  pavedDark: ["surface-paved-road", hsv(0.8, 0.66)],
  brick: ["surface-brick"],
  brickWarm: ["surface-brick", hsv(0.85, 1.05)],
  brickDark: ["surface-brick", hsv(0.8, 0.72)],
  stoneFloor: ["surface-polished-stone"],
  stoneWarm: ["surface-polished-stone", tint("#e3cfae")],
  stoneDark: ["surface-polished-stone", hsv(0.6, 0.55)],
  stoneMoss: ["surface-polished-stone", tint("#9fb58a")],
  stoneSand: ["surface-polished-stone", tint("#dcc49a")],
  wood: ["surface-wood-floor"],
  woodWorn: ["surface-wood-floor", hsv(0.7, 0.66)],
  woodWeathered: ["surface-wood-floor", hsv(0.35, 0.78)],
  woodPale: ["surface-wood-floor", hsv(0.55, 0.9)],
  woodDark: ["surface-wood-floor", hsv(1, 0.55)],
  farmland: ["surface-farmland"],
  farmlandWet: ["surface-farmland", hsv(1, 0.7)],
  riverbank: ["surface-riverbank"],
  riverbankWarm: ["surface-riverbank", tint("#d4b88c")],
  shallow: ["surface-shallow-water"],
  shallowDeep: ["surface-shallow-water", hsv(1.1, 0.78)],
  shallowTeal: ["surface-shallow-water", tint("#7ad0c8")],
  river: ["surface-river"],
  swamp: ["surface-swamp"],
  metal: ["surface-metal-floor"]
};

// name -> [Standard Tiles material, optional appearance]
const WALLS = {
  wood: ["wall-wood"],
  woodDark: ["wall-wood", hsv(1, 0.7)],
  woodWeathered: ["wall-wood", hsv(0.4, 0.85)],
  stone: ["wall-stone"],
  stoneWarm: ["wall-stone", tint("#e0c9a4")],
  stoneDark: ["wall-stone", hsv(0.8, 0.62)],
  stoneMoss: ["wall-stone", tint("#9fb58a")],
  stoneSand: ["wall-stone", tint("#dcc49a")],
  stoneRoyal: ["wall-stone", tint("#e8dcc4")],
  brick: ["wall-brick"],
  brickWarm: ["wall-brick", hsv(0.9, 1.15)],
  brickRed: ["wall-brick", tint("#d0705a")],
  plaster: ["wall-concrete", tint("#efe2c8")],
  plasterWhite: ["wall-concrete", tint("#fbf3e4")],
  root: ["wall-root", hsv(0.9, 0.82)],
  rootDeep: ["wall-root", hsv(1.1, 0.6)],
  rootWarm: ["wall-root", tint("#c9a070")],
  rootGold: ["wall-root", { tint: "#f2e2a0", hsv: { hue: 0, saturation: 0.8, value: 1.7 } }],
  rootPale: ["wall-root", { tint: "#f6ecc4", hsv: { hue: 0, saturation: 0.6, value: 1.9 } }],
  bark: ["wall-wood", tint("#8a6a48")],
  barkDeep: ["wall-wood", tint("#5a4630")],
  trunk: ["wall-root", { tint: "#d8b080", hsv: { hue: 0, saturation: 1, value: 1.45 } }],
  trunkDeep: ["wall-root", { tint: "#b08a58", hsv: { hue: 0, saturation: 1, value: 1.1 } }],
  canopy: ["surface-dense-forest-as-wall", hsv(1.05, 0.9)],
  canopyDeep: ["surface-dense-forest-as-wall", hsv(1.1, 0.62)],
  canopyLight: ["surface-dense-forest-as-wall", hsv(1.05, 1.2)],
  canopyGold: ["surface-dense-forest-as-wall", hsv(0.95, 1.1, 22)],
  mossWall: ["surface-moss-as-wall", hsv(1, 0.5)],
  mossWallLight: ["surface-moss-as-wall", hsv(1.1, 0.78)],
  hedge: ["surface-dense-forest-as-wall", hsv(1.05, 0.9)],
  grassWall: ["surface-grass-as-wall", hsv(1.05, 0.7)],
  grassHill: ["surface-grass-as-wall", hsv(1.0, 0.95)],
  deep: ["surface-deep-water-as-wall"],
  deepDark: ["surface-deep-water-as-wall", hsv(1, 0.62)],
  deepTeal: ["surface-deep-water-as-wall", tint("#3a90a8")],
  shallowWall: ["surface-shallow-water-as-wall"],
  riverWall: ["surface-river-as-wall"],
  riverDark: ["surface-river-as-wall", hsv(1, 0.72)],
  rock: ["surface-rough-rock-as-wall"],
  rockDark: ["surface-rough-rock-as-wall", hsv(0.8, 0.6)],
  cliff: ["wall-cliff-rock"],
  cliffWarm: ["wall-cliff-rock", tint("#c9ad8a")],
  cliffRed: ["wall-cliff-rock", tint("#c98a62")],
  cliffDark: ["wall-cliff-rock", hsv(0.8, 0.62)],
  cliffSnow: ["wall-cliff-rock", tint("#d4dee8")],
  cave: ["wall-cave-rock"],
  caveDeep: ["wall-cave-rock", hsv(0.9, 0.5)],
  earthBank: ["wall-earth-bank"],
  earthRed: ["wall-earth-bank", tint("#c98a62")],
  sandstone: ["wall-sandstone"],
  sandstoneRed: ["wall-sandstone", tint("#d98a62")],
  sandstoneDeep: ["wall-sandstone", hsv(1.05, 0.7)],
  sandstonePale: ["wall-sandstone", hsv(0.7, 1.15)],
  volcanic: ["wall-volcanic"],
  volcanicDeep: ["wall-volcanic", hsv(0.9, 0.62)],
  lava: ["surface-lava-as-wall", hsv(1.3, 1.35)],
  snowWall: ["surface-snow-as-wall"],
  iceWall: ["wall-ice"],
  sandWall: ["surface-sand-as-wall"],
  coral: ["wall-coral"],
  ruin: ["wall-ruin"],
  ruinMoss: ["wall-ruin", tint("#9fb58a")],
  canal: ["wall-canal"],
  // Flat "floor-as-wall" surfaces: light, bright masses (castle masonry, roofs, glassy water) that the dedicated
  // dark wall textures cannot give.
  stoneLight: ["surface-polished-stone-as-wall", tint("#f1e6c9")],
  stoneLightCool: ["surface-polished-stone-as-wall", tint("#dfe6ee")],
  stoneLightShade: ["surface-polished-stone-as-wall", hsv(0.9, 0.78)],
  concreteLight: ["surface-concrete-as-wall", tint("#efe4cc")],
  roofRed: ["surface-brick-as-wall", hsv(1.25, 1.15)],
  roofDark: ["surface-brick-as-wall", hsv(0.8, 0.7)],
  roofBlue: ["surface-brick-as-wall", tint("#7a8cc8")],
  roofTimber: ["surface-wood-floor-as-wall", hsv(0.9, 0.8)],
  moat: ["surface-river-as-wall", hsv(0.95, 0.88)],
  lake: ["surface-river-as-wall", hsv(1.0, 0.8)],
  lakeDeep: ["surface-deep-water-as-wall", hsv(1.15, 1.15)],
  sandBank: ["surface-sand-as-wall"],
  paveWall: ["surface-paved-road-as-wall", tint("#e6d6b4")]
};

// Named variants for objects whose appearance / state / orientation differ
// from the Core defaults. Any other name resolves to `core:obstacle-<name>`
// with default appearance.
const tree = (asset, body, leaf, stem, extra = {}) => [asset, { appearance: { ...palette({ body, leaf, stem }), ...extra } }];
const OBJECT_VARIANTS = {
  tree: tree("core:obstacle-broadleaf-tree", "#4f8a40", "#4a8a3a", "#5a4030"),
  treeDeep: tree("core:obstacle-broadleaf-tree", "#2f6a34", "#2f6a3a", "#4a3a28"),
  treeLight: tree("core:obstacle-broadleaf-tree", "#7ab04a", "#78b048", "#6a4a30"),
  treeGold: tree("core:obstacle-broadleaf-tree", "#a8b04a", "#b8b04a", "#6a5030"),
  treeAutumn: tree("core:obstacle-broadleaf-tree", "#a8a84a", "#c88a3a", "#6a5a30"),
  treeRed: tree("core:obstacle-broadleaf-tree", "#b05a3a", "#c25a3a", "#5a4030"),
  treeBlossom: tree("core:obstacle-broadleaf-tree", "#e8a0b8", "#f0b0c4", "#6a4a3a"),
  treeWhiteBlossom: tree("core:obstacle-broadleaf-tree", "#efe6e0", "#f6eee8", "#6a4a3a"),
  treeWither: ["core:obstacle-broadleaf-tree", { appearance: state("withered") }],
  treeBurnt: ["core:obstacle-broadleaf-tree", { appearance: state("burnt") }],
  conifer: tree("core:obstacle-conifer-tree", "#2f6a46", "#2f6a46", "#4a3428"),
  coniferDeep: tree("core:obstacle-conifer-tree", "#1f4a38", "#1f4e3c", "#3a2a20"),
  coniferBlue: tree("core:obstacle-conifer-tree", "#3a6a7a", "#3a6a7a", "#4a3428"),
  coniferFrost: ["core:obstacle-conifer-tree", { appearance: state("frozen") }],
  coniferWither: ["core:obstacle-conifer-tree", { appearance: state("withered") }],
  willow: tree("core:obstacle-willow-tree", "#6a9a4a", "#6a9a4a", "#5a4030"),
  willowGold: tree("core:obstacle-willow-tree", "#a8b04a", "#b0b04a", "#5a4030"),
  baobabGreen: tree("core:obstacle-baobab-tree", "#4f8a46", "#58964e", "#6a5a3a"),
  baobabDeep: tree("core:obstacle-baobab-tree", "#2f6a3a", "#357a42", "#5a4a30"),
  baobabGold: tree("core:obstacle-baobab-tree", "#c0b04a", "#d0c050", "#6a5a3a"),
  baobabPale: tree("core:obstacle-baobab-tree", "#9fc89a", "#b4dcb0", "#8a7a58"),
  stumpMoss: tree("core:obstacle-giant-stump", "#7a6a48", "#5f8a4a", "#6a5a3a"),
  stumpGold: tree("core:obstacle-giant-stump", "#a89060", "#c0b050", "#6a5a3a"),
  mushroomBlue: ["core:obstacle-giant-mushroom", { appearance: palette({ body: "#6fa8d8" }) }],
  mushroomPink: ["core:obstacle-giant-mushroom", { appearance: palette({ body: "#e08aa8" }) }],
  hedgeLight: tree("core:obstacle-hedge-block", "#6aa44a", "#6aa44a", "#5a4030"),
  hedgeDeep: tree("core:obstacle-hedge-block", "#2f6a34", "#2f6a3a", "#4a3a28"),
  thicketDry: ["core:obstacle-thorn-thicket", { appearance: state("withered") }],
  cactusDry: ["core:obstacle-saguaro-cactus", { appearance: state("withered") }],
  stoneMoss: ["core:obstacle-standing-stone", { appearance: state("overgrown") }],
  columnMoss: ["core:obstacle-stone-column", { appearance: state("overgrown") }],
  columnBroken: ["core:obstacle-ruined-column", { appearance: state("overgrown") }],
  archMoss: ["core:obstacle-broken-arch", { appearance: state("overgrown") }],
  statueMoss: ["core:obstacle-knight-statue", { appearance: state("overgrown") }],
  guardianMoss: ["core:obstacle-guardian-statue", { appearance: state("overgrown") }],
  spireBurnt: ["core:obstacle-basalt-spire", { appearance: state("burnt") }],
  stallRed: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#c04a3a", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallBlue: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#3a6ab0", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallSand: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#d8b878", trim: "#f0e0c0", body: "#8a6038" }) }],
  stallOchre: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#c88a3a", trim: "#f0e0c0", body: "#7a5632" }) }],
  barricade: ["core:obstacle-siege-barricade", { appearance: palette({ body: "#7a5a3a", surface: "#9a7a52", trim: "#3a2a20" }) }],
  pillarWarm: ["core:obstacle-sandstone-pillar", { appearance: palette({ body: "#c9a070", surface: "#e0bd8c", trim: "#7a5a38" }) }],
  vent: ["core:obstacle-lava-vent", { appearance: palette({ emissive: "#ff8a30" }) }],
  obeliskGold: ["core:obstacle-magic-obelisk", { appearance: palette({ body: "#d8c88a", surface: "#f2e6b0", trim: "#7a6a40", emissive: "#fff0a8" }) }],
  monolithGreen: ["core:obstacle-rune-monolith", { appearance: palette({ body: "#6a8a6a", surface: "#a0c8a0", trim: "#2a3a2a", emissive: "#9cf0b0" }) }],
  fountainGold: ["core:obstacle-mana-fountain", { appearance: palette({ body: "#d8c88a", surface: "#fff0b8", trim: "#7a6a40", emissive: "#ffe9a0" }) }],
  benchWood: ["core:obstacle-bench", { appearance: palette({ body: "#8a6a48", surface: "#a88458", trim: "#4a3828" }) }]
};

const CORE = id => { try { return CORE_VISUAL_LIBRARY.asset(id); } catch { return null; } };

export class Field extends Canvas {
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
    throw new Error(`unknown terrain "${name}" (walls are written wCliff, wDeep, wCanopy, ...)`);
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
  put(name, x, y, options) {
    this.ensureObject(name);
    // FM13_LENIENT=1 (design iteration only): report an impossible strict placement instead of throwing.
    if (process.env.FM13_LENIENT && options?.strict) {
      const placed = super.put(name, x, y, { ...options, strict: false });
      if (!placed) console.warn(`  STRICT PLACEMENT FAILED ${name}@${x},${y}: ${this.whyNot(name, x, y)}`);
      return placed;
    }
    return super.put(name, x, y, options);
  }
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
  // Smooth stroke through control points (Catmull-Rom). Optional radius wobble (jitter) for natural edges.
  trail(points, radius, name, options = {}) { this.stroke(curve(points, options.perSegment || 14), radius, name, options); }
  // Smooth centre-line samples (for placing things along a curve, reserving it, measuring it).
  samples(points, perSegment = 14) { return curve(points, perSegment); }
  // Irregular blob: an ellipse whose radius is modulated by value noise.
  blob(cx, cy, rx, ry, name, { rough = 0.25, scale = 5, seed = 1, when = null } = {}) {
    const noise = makeNoise(seed);
    this.paint((x, y) => {
      if (when && !when(x, y)) return false;
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const angle = Math.atan2(dy, dx);
      const wobble = 1 + (noise(cx + Math.cos(angle) * 3 + 40, cy + Math.sin(angle) * 3 + 40, scale, 2) - 0.5) * 2 * rough;
      return Math.hypot(dx, dy) <= wobble;
    }, name);
  }
  // Axis-aligned wall outline with a floor interior and optional door gaps.
  building(x0, y0, x1, y1, { wall, floor, doors = [], doorFloor } = {}) {
    this.rect(x0, y0, x1, y1, wall);
    this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor);
    for (const [x, y] of doors) this.set(x, y, doorFloor || floor);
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
      else if (process.env.FM13_DEBUG) console.warn(`  skipped ${name}@${x},${y}: ${this.whyNot(name, x, y)}`);
    }
    return placed;
  }
  // Floor tokens only: blended by noise inside a rectangle (optionally restricted).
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
  // Reserve a smooth curve (control points) with the given half-width.
  reserveCurve(points, halfWidth = 1.5, perSegment = 14) {
    // Two control points are a straight segment (the painter's curve() returns them unsampled): densify it.
    const steps = points.length < 3 ? Math.max(2, Math.ceil(Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]) * 2)) : 0;
    const sampled = points.length < 3
      ? Array.from({ length: steps + 1 }, (_, i) => [lerp(points[0][0], points[1][0], i / steps), lerp(points[0][1], points[1][1], i / steps)])
      : curve(points, perSegment);
    for (const [px, py] of sampled) {
      for (let y = Math.floor(py - halfWidth); y <= Math.ceil(py + halfWidth); y++) for (let x = Math.floor(px - halfWidth); x <= Math.ceil(px + halfWidth); x++) {
        if (this.inside(x, y) && (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= (halfWidth + 0.5) ** 2) this.reserved.add(this.index(x, y));
      }
    }
  }
  // Distance (in cells, 8-neighbour chamfer) from every cell to the nearest cell satisfying `predicate`.
  distanceField(predicate) {
    const { width, height } = this;
    const field = new Float32Array(width * height).fill(1e9);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (predicate(x, y)) field[y * width + x] = 0;
    const relax = (x, y, nx, ny, cost) => {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
      const candidate = field[ny * width + nx] + cost;
      if (candidate < field[y * width + x]) field[y * width + x] = candidate;
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { relax(x, y, x - 1, y, 1); relax(x, y, x, y - 1, 1); relax(x, y, x - 1, y - 1, 1.414); relax(x, y, x + 1, y - 1, 1.414); }
    for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) { relax(x, y, x + 1, y, 1); relax(x, y, x, y + 1, 1); relax(x, y, x + 1, y + 1, 1.414); relax(x, y, x - 1, y + 1, 1.414); }
    return { at: (x, y) => field[y * width + x], field };
  }
  isWallAt(x, y) { return !this.inside(x, y) || this.isWall(this.terrain[this.index(x, y)]); }
  // Distance to the nearest wall cell (borders count).
  wallDistance() { return this.distanceField((x, y) => this.isWallAt(x, y)); }
  // Same as the painter's repair, but loudly reports any cell it had to wall off (FM13_DEBUG=1):
  // a walled cell means a pocket that props or terrain had cut off.
  ensureConnected(fallbackWall) {
    if (process.env.FM13_NOREPAIR) return { passes: 0, walled: 0 };
    const before = this.terrain.slice();
    let result = { passes: 0, walled: 0 };
    for (let round = 0; round < 8; round++) {
      const step = super.ensureConnected(fallbackWall);
      result = { passes: result.passes + step.passes, walled: result.walled + step.walled };
      // The painter leaves passable props standing inside a cut-off pocket; take them out and wall the pocket.
      const { label, sizes, largest } = this.components();
      if (sizes.length <= 1) break;
      for (let cell = 0; cell < label.length; cell++) {
        if (label[cell] < 0 || label[cell] === largest) continue;
        const info = this.occupied.get(cell);
        if (info) this.remove(info.x, info.y);
        this.set(cell % this.width, Math.floor(cell / this.width), typeof fallbackWall === "function" ? fallbackWall(cell % this.width, Math.floor(cell / this.width)) : fallbackWall);
        this.decorationAt[cell] = null;
        result.walled++;
      }
    }
    if (process.env.FM13_DEBUG && (result.walled || result.passes)) {
      const walled = [];
      for (let i = 0; i < before.length; i++) if (before[i] !== this.terrain[i]) walled.push(`${i % this.width},${Math.floor(i / this.width)}`);
      console.warn(`  connectivity repair: ${result.passes} prop-removal pass(es), ${result.walled} cell(s) walled: ${walled.slice(0, 24).join(" ")}${walled.length > 24 ? " ..." : ""}`);
    }
    return result;
  }
  glow(x, y, radius, color, intensity = 0.4, flicker = 0) { this.light(x, y, radius, color, intensity, flicker ? { flicker } : {}); }
}

// A map-local helper to place trees as a natural stand: Poisson-ish jitter on a grid, density driven by
// a 0..1 field, trunks never on reserved cells (the painter refuses blocking objects there).
export function treeStand(c, { region, density, names, weights = null, spacing = 2, seed = 1, cell = 2, allowOn = null }) {
  const random = mulberry32(seed);
  const placed = [];
  const list = Array.isArray(names) ? names : [names];
  const pick = () => {
    if (!weights) return list[Math.floor(random() * list.length)];
    let roll = random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { roll -= weights[i]; if (roll <= 0) return list[i]; }
    return list.at(-1);
  };
  for (let gy = 1; gy < c.height - 1; gy += cell) for (let gx = 1; gx < c.width - 1; gx += cell) {
    const x = gx + Math.floor(random() * cell), y = gy + Math.floor(random() * cell);
    if (region && !region(x, y)) continue;
    const d = typeof density === "function" ? density(x, y) : density;
    if (random() > d) continue;
    if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < spacing)) continue;
    const name = pick();
    if (c.put(name, x, y, { allowOn, removable: true })) placed.push([x, y, name]);
  }
  return placed;
}

// A brick-pattern fill of 2x2 trees: rows two cells apart, every other row offset by one cell, so the trunks form a
// continuous stand without a visible grid. `skip` leaves a share of the sites open (gaps become glades).
// Trunks are permanent by default: floor pockets the stand cuts off are walled (undergrowth), never un-planted.
export function treeFill(c, { region, names, weights = null, seed = 1, skip = 0, rowStep = 2, removable = false }) {
  const random = mulberry32(seed);
  const placed = [];
  const list = Array.isArray(names) ? names : [names];
  const pick = () => {
    if (!weights) return list[Math.floor(random() * list.length)];
    let roll = random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { roll -= weights[i]; if (roll <= 0) return list[i]; }
    return list.at(-1);
  };
  for (let y = 1; y < c.height - 1; y += rowStep) {
    const offset = Math.floor(y / rowStep) % 2;
    for (let x = 1 + offset; x < c.width - 1; x += 2) {
      if (region && !region(x, y)) continue;
      if (skip && random() < skip) continue;
      const name = pick();
      if (c.put(name, x, y, { removable })) placed.push([x, y, name]);
    }
  }
  return placed;
}

// Protected-route waypoints between two passable cells: the cheapest 4-connected path where cells for
// which `prefer(x, y)` is true (the painted road) cost 1 and everything else costs `offRoad`, and cells
// beside a blocking cell cost a little more so the route keeps to open ground. Returns the turning
// points ([[x, y], ...], axis-aligned segments) in the form the review analysis expects.
export function routeWaypoints(c, from, to, { prefer = null, offRoad = 4, blocked = c.blockedGrid() } = {}) {
  const { width, height } = c;
  const open = (x, y) => x >= 0 && y >= 0 && x < width && y < height && !blocked[y * width + x];
  const start = from[1] * width + from[0], goal = to[1] * width + to[0];
  if (!open(...from) || !open(...to)) throw new Error(`route endpoint blocked: ${from} -> ${to}`);
  const cost = new Float64Array(width * height).fill(Infinity);
  const previous = new Int32Array(width * height).fill(-1);
  const done = new Uint8Array(width * height);
  cost[start] = 0;
  for (;;) {
    let best = -1, bestCost = Infinity;
    for (let i = 0; i < cost.length; i++) if (!done[i] && cost[i] < bestCost) { best = i; bestCost = cost[i]; }
    if (best < 0) throw new Error(`no route ${from} -> ${to}`);
    if (best === goal) break;
    done[best] = 1;
    const x = best % width, y = Math.floor(best / width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!open(nx, ny)) continue;
      const crowded = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ax, ay]) => !open(nx + ax, ny + ay)).length;
      const step = (!prefer || prefer(nx, ny) ? 1 : offRoad) + crowded * 0.35;
      const next = ny * width + nx;
      if (cost[best] + step < cost[next]) { cost[next] = cost[best] + step; previous[next] = best; }
    }
  }
  const cells = [];
  for (let i = goal; i !== -1; i = previous[i]) cells.push([i % width, Math.floor(i / width)]);
  cells.reverse();
  return cells.filter((cell, i) => i === 0 || i === cells.length - 1 || cell[0] - cells[i - 1][0] !== cells[i + 1][0] - cell[0] || cell[1] - cells[i - 1][1] !== cells[i + 1][1] - cell[1]);
}

export function fieldSource(canvas, { canonicalId, id, name, description, tags = [], scene, review }) {
  // Route readability (QA V03): no decoration is left on a protected-route cell, so the way forward is never
  // painted over. Authoring happens before this point; this is the last pass over the finished canvas.
  for (const route of review.protectedRoutes || []) for (const { x, y } of routeCells(route.waypoints)) canvas.decorationAt[canvas.index(x, y)] = null;
  return toSource(canvas, {
    canonicalId, id, name, description,
    tags: ["fixed-map-200", "fm-13", "jrpg-field", ...tags],
    visualScene: scene.id,
    package: { id: "fixed-map-200-fm13" },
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

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(Math.round(x), Math.round(y)); return { x: nx, y: ny }; };
export const DISTANCE = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
