// FM-25 Ancient Civilization & Ruins — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one family of lost civilizations: warm sandstone and
// pale limestone, black basalt and obsidian, gold leaf, lapis and turquoise
// inlay, verdigris bronze, sun-bleached sand, and the green that swallows
// stone (moss, vines, roots). Collapse is drawn on purpose — broken columns,
// fallen lintels, rubble banks, soil poured through a roof — never as noise.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core objects / decorations. The kit
// owns no game rules; every map still goes through the shared layout compiler,
// the production MOD 3.0 validator and the review analysis in build-fm25.mjs.
import { Canvas, curve, makeNoise, mulberry32, toSource as toBaseSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32 };

// FM-25 maps start the player at their authored entry anchor: the fixed-tile
// `spawn` is derived from review.anchors.entry, so the two can never disagree.
export function toSource(canvas, options) {
  const entry = options.review?.anchors?.entry;
  if (!entry) throw new Error(`${options.canonicalId}: review.anchors.entry is required to derive the spawn`);
  return toBaseSource(canvas, { ...options, spawn: { x: entry.x, y: entry.y } });
}

export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm25",
  name: "Fixed Map 200 FM25 — Ancient Civilization & Ruins",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-25 Ancient Civilization & Ruins theme pack: ten authored fixed-tile maps — the spiral corridors of a pyramid, a hill-top temple of white columns, a jungle-swallowed stone city, a collapsed arena, a plaza of colossal gods, a royal tomb, a forgotten library, a night-time observatory, a broken aqueduct and a city that sank into the earth.",
  features: ["core-procedural-assets-v1"]
});

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const palette = value => ({ palette: value });

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψωБГДЖЗИЛПФЦЧШЩЭЮЯбвгджзиклмнптфцчшщэюя"];
const takeChar = (pool, used) => {
  for (const ch of pool) if (!used.has(ch)) return ch;
  throw new Error("legend character pool exhausted");
};

// Register the shared vocabulary on a canvas and return the registration helpers.
// Legend characters are assigned automatically; maps address everything by name.
export function ruinsKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const f = (name, material, appearance) => c.floor(name, take(usedTerrain), STD, material, appearance);
  const w = (name, material, appearance) => c.wall(name, take(usedTerrain), STD, material, appearance);
  const o = (name, asset, options) => c.object(name, take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(name, take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  // sand and earth
  f("sand", "surface-sand", undefined);
  f("sandPale", "surface-sand", { tint: "#f0e4bc", ...hsv(0.7, 1.1) });
  f("sandGold", "surface-sand", { tint: "#e8c878", ...hsv(0.95, 1.02) });
  f("sandDark", "surface-sand", { tint: "#b89860", ...hsv(0.95, 0.84) });
  f("dirt", "surface-dirt", { tint: "#b8946a", ...hsv(0.9, 0.96) });
  f("dirtDark", "surface-dirt", { tint: "#7e6248", ...hsv(0.9, 0.78) });
  f("dirtWet", "surface-mud", { tint: "#6a5240", ...hsv(0.9, 0.74) });
  f("mud", "surface-mud", undefined);
  f("gravel", "surface-gravel", { tint: "#c8bca4", ...hsv(0.8, 0.98) });
  f("gravelDark", "surface-gravel", { tint: "#8a8274", ...hsv(0.8, 0.78) });
  f("trail", "surface-trail", { tint: "#d0b488", ...hsv(0.9, 1.0) });
  f("ash", "surface-ash", hsv(0.7, 0.8));
  f("rubble", "surface-rough-rock", { tint: "#a8a090", ...hsv(0.75, 0.9) });
  f("rubbleDark", "surface-rough-rock", { tint: "#6e685c", ...hsv(0.75, 0.72) });
  f("rock", "surface-rough-rock", undefined);
  f("barren", "surface-barren-ground", { tint: "#9a8a72", ...hsv(0.85, 0.88) });
  f("barrenDark", "surface-barren-ground", { tint: "#5e5448", ...hsv(0.85, 0.64) });
  // cut stone paving
  f("flag", "surface-polished-stone", { tint: "#d8c8a0", ...hsv(0.7, 1.0) });
  f("flagPale", "surface-polished-stone", { tint: "#ece0c0", ...hsv(0.55, 1.1) });
  f("flagWarm", "surface-polished-stone", { tint: "#d4a870", ...hsv(0.85, 0.98) });
  f("flagDark", "surface-polished-stone", { tint: "#a08860", ...hsv(0.8, 0.82) });
  f("flagGrey", "surface-polished-stone", { tint: "#a8a8a0", ...hsv(0.55, 0.94) });
  f("flagMoss", "surface-polished-stone", { tint: "#a8b080", ...hsv(0.85, 0.86) });
  f("flagBlack", "surface-polished-stone", { tint: "#3a3a44", ...hsv(0.6, 0.6) });
  f("flagRed", "surface-polished-stone", { tint: "#c4684a", ...hsv(0.95, 0.9) });
  f("marble", "surface-polished-stone", { tint: "#f4f0e6", ...hsv(0.4, 1.14) });
  f("marbleVein", "surface-polished-stone", { tint: "#d0d4d8", ...hsv(0.55, 1.0) });
  f("marbleWarm", "surface-polished-stone", { tint: "#ece0c8", ...hsv(0.6, 1.08) });
  f("marbleDark", "surface-polished-stone", { tint: "#8c9098", ...hsv(0.6, 0.86) });
  f("cobble", "surface-cobblestone", { tint: "#bcb094", ...hsv(0.85, 0.95) });
  f("cobbleDark", "surface-cobblestone", { tint: "#7c7464", ...hsv(0.85, 0.76) });
  f("cobbleMoss", "surface-cobblestone", { tint: "#a4b484", ...hsv(0.95, 0.88) });
  f("brick", "surface-brick", { tint: "#c49068", ...hsv(0.85, 0.96) });
  f("brickDark", "surface-brick", { tint: "#8a5e46", ...hsv(0.85, 0.76) });
  f("brickGrey", "surface-brick", { tint: "#a49c8c", ...hsv(0.7, 0.9) });
  f("road", "surface-paved-road", { tint: "#c4b898", ...hsv(0.75, 0.96) });
  f("roadDark", "surface-paved-road", { tint: "#8c8470", ...hsv(0.75, 0.78) });
  // precious inlay, cloth and wood
  f("gold", "surface-polished-stone", { tint: "#f0c850", ...hsv(1.1, 1.08) });
  f("goldDark", "surface-polished-stone", { tint: "#b08828", ...hsv(1.0, 0.86) });
  f("lapis", "surface-polished-stone", { tint: "#2c58b0", ...hsv(1.05, 0.88) });
  f("lapisDark", "surface-polished-stone", { tint: "#1e3a78", ...hsv(1.0, 0.7) });
  f("turquoise", "surface-polished-stone", { tint: "#38b0a4", ...hsv(1.0, 0.98) });
  f("carpet", "surface-wood-floor", { tint: "#a82a2a", ...hsv(1.15, 0.88) });
  f("carpetDark", "surface-wood-floor", { tint: "#6e1c20", ...hsv(1.1, 0.72) });
  f("carpetBlue", "surface-wood-floor", { tint: "#284c98", ...hsv(1.1, 0.84) });
  f("wood", "surface-wood-floor", { tint: "#b88e5c", ...hsv(0.85, 0.94) });
  f("woodDark", "surface-wood-floor", { tint: "#6e4c32", ...hsv(0.85, 0.74) });
  f("woodOld", "surface-wood-floor", { tint: "#9a8668", ...hsv(0.7, 0.82) });
  f("tomb", "surface-polished-stone", { tint: "#6a5e50", ...hsv(0.8, 0.76) });
  f("tombDark", "surface-polished-stone", { tint: "#463e36", ...hsv(0.8, 0.6) });
  f("obsidian", "surface-polished-stone", { tint: "#262432", ...hsv(0.7, 0.5) });
  // light pooled on the floor (shafts, windows, an oculus)
  f("light", "surface-polished-stone", { tint: "#fff4c8", ...hsv(0.55, 1.3) });
  f("lightWarm", "surface-polished-stone", { tint: "#ffe090", ...hsv(0.8, 1.22) });
  f("lightCool", "surface-polished-stone", { tint: "#d8ecff", ...hsv(0.5, 1.24) });
  // green that has taken the stone back
  f("grass", "surface-grass", { tint: "#9ac058", ...hsv(0.95, 0.96) });
  f("grassDry", "surface-grass", { tint: "#c8c070", ...hsv(0.8, 1.0) });
  f("grassDeep", "surface-grass", { tint: "#5e8e40", ...hsv(1.0, 0.76) });
  f("grassSun", "surface-grass", { tint: "#c4d878", ...hsv(0.9, 1.3) });                 // sunlit hillside grass (the plain tints render dark)
  f("grassSunDry", "surface-grass", { tint: "#e8e090", ...hsv(0.75, 1.4) });
  f("hillDirt", "surface-dirt", { tint: "#e8c890", ...hsv(0.8, 1.5) });
  f("hillStone", "surface-gravel", { tint: "#f0e4c4", ...hsv(0.6, 1.5) });
  f("moss", "surface-moss", { tint: "#7aa04e", ...hsv(1.0, 0.88) });
  f("mossDeep", "surface-moss", { tint: "#4a7a40", ...hsv(1.05, 0.7) });
  f("mossBright", "surface-moss", { tint: "#9ac84e", ...hsv(1.0, 1.0) });
  f("jungle", "surface-dense-forest", undefined);
  f("jungleDeep", "surface-dense-forest", hsv(0.95, 0.62));
  f("leaf", "surface-forest-floor", undefined);
  f("leafDark", "surface-forest-floor", hsv(0.9, 0.64));
  f("farmland", "surface-farmland", undefined);
  // water
  f("shallow", "surface-shallow-water", undefined);
  f("shallowTeal", "surface-shallow-water", { tint: "#8ad4c4", ...hsv(0.85, 1.06) });
  f("shallowMurk", "surface-shallow-water", { tint: "#7aa890", ...hsv(0.85, 0.84) });
  f("river", "surface-river", undefined);
  f("riverTeal", "surface-river", { tint: "#6cb8b0", ...hsv(0.9, 0.96) });
  f("deepWater", "surface-deep-water", undefined);
  f("bank", "surface-riverbank", undefined);
  f("swamp", "surface-swamp", undefined);
  f("cliffFloor", "surface-cliff", undefined);

  // ------------------------------------------------------------------ walls
  // Cut stone masonry (the renderer outlines a change of wall MATERIAL, so every
  // tone of one structure is a tint of one material; figures made of several
  // materials are outlined on purpose).
  w("sandstone", "wall-sandstone", { tint: "#d8b878", ...hsv(0.95, 1.0) });
  w("sandstoneLight", "wall-sandstone", { tint: "#ecd8a4", ...hsv(0.8, 1.1) });
  w("sandstonePale", "wall-sandstone", { tint: "#f6ecc8", ...hsv(0.6, 1.16) });
  w("sandstoneDark", "wall-sandstone", { tint: "#a8845a", ...hsv(0.95, 0.82) });
  w("sandstoneDeep", "wall-sandstone", { tint: "#6e5238", ...hsv(0.9, 0.62) });
  w("sandstoneRed", "wall-sandstone", { tint: "#c47a4e", ...hsv(1.0, 0.92) });
  w("sandstoneGold", "wall-sandstone", { tint: "#f0c858", ...hsv(1.15, 1.08) });
  w("sandstoneLapis", "wall-sandstone", { tint: "#2c58b0", ...hsv(1.1, 0.88) });
  w("sandstoneTurq", "wall-sandstone", { tint: "#38b0a4", ...hsv(1.0, 0.98) });
  w("sandstoneInk", "wall-sandstone", { tint: "#2c2430", ...hsv(0.7, 0.46) });
  w("ruin", "wall-ruin", { tint: "#bcb29a", ...hsv(0.7, 0.98) });
  w("ruinLight", "wall-ruin", { tint: "#d8d0b8", ...hsv(0.6, 1.08) });
  w("ruinDark", "wall-ruin", { tint: "#7e7662", ...hsv(0.75, 0.8) });
  w("ruinDeep", "wall-ruin", { tint: "#4c463c", ...hsv(0.75, 0.6) });
  w("ruinMoss", "wall-ruin", { tint: "#8a9c6c", ...hsv(0.9, 0.86) });
  w("ruinMossDeep", "wall-ruin", { tint: "#566e48", ...hsv(1.0, 0.7) });
  w("ruinWarm", "wall-ruin", { tint: "#c8a880", ...hsv(0.85, 0.96) });
  w("ruinGold", "wall-ruin", { tint: "#e8c860", ...hsv(1.1, 1.04) });
  w("ruinBlack", "wall-ruin", { tint: "#34303a", ...hsv(0.6, 0.5) });
  w("ruinLapis", "wall-ruin", { tint: "#3a5cb0", ...hsv(1.1, 0.9) });
  w("ruinTurq", "wall-ruin", { tint: "#38b0a4", ...hsv(1.0, 0.98) });
  w("ruinRed", "wall-ruin", { tint: "#c4684a", ...hsv(1.0, 0.92) });
  w("ruinWhite", "wall-ruin", { tint: "#f2ecdc", ...hsv(0.5, 1.14) });
  w("ruinSand", "wall-ruin", { tint: "#e0c890", ...hsv(0.9, 1.02) });
  w("stone", "wall-stone", { tint: "#b4ac98", ...hsv(0.7, 0.98) });
  w("stoneDark", "wall-stone", { tint: "#7a7466", ...hsv(0.7, 0.78) });
  w("stoneMoss", "wall-stone", { tint: "#8a9a70", ...hsv(0.85, 0.84) });
  w("brickWall", "wall-brick", { tint: "#c08a62", ...hsv(0.85, 0.96) });
  w("brickWallDark", "wall-brick", { tint: "#84583e", ...hsv(0.85, 0.76) });
  w("limestone", "surface-polished-stone-as-wall", { tint: "#f2eee2", ...hsv(0.45, 1.12) });
  w("limestoneShade", "surface-polished-stone-as-wall", { tint: "#cfcdc4", ...hsv(0.5, 0.96) });
  w("limestoneWarm", "surface-polished-stone-as-wall", { tint: "#e8dcc0", ...hsv(0.6, 1.04) });
  w("limestoneBlue", "surface-polished-stone-as-wall", { tint: "#aec4dc", ...hsv(0.6, 1.0) });
  w("basalt", "wall-volcanic", { tint: "#4a4652", ...hsv(0.7, 0.66) });
  w("basaltDark", "wall-volcanic", { tint: "#2a2832", ...hsv(0.7, 0.46) });
  w("obsidianWall", "surface-polished-stone-as-wall", { tint: "#262432", ...hsv(0.7, 0.5) });
  w("goldWall", "surface-snow-as-wall", { tint: "#f4c844", ...hsv(1.25, 1.06) });
  w("goldWallDark", "surface-snow-as-wall", { tint: "#c8962c", ...hsv(1.2, 0.9) });
  w("lapisWall", "surface-cobblestone-as-wall", { tint: "#2c5ab4", ...hsv(1.1, 0.9) });
  w("lapisWallDark", "surface-cobblestone-as-wall", { tint: "#1e3c80", ...hsv(1.1, 0.72) });
  w("turquoiseWall", "surface-cobblestone-as-wall", { tint: "#38b4a8", ...hsv(1.0, 0.98) });
  w("terracotta", "surface-brick-as-wall", { tint: "#c4684a", ...hsv(1.0, 0.92) });
  w("terracottaDark", "surface-brick-as-wall", { tint: "#8a4a38", ...hsv(1.0, 0.72) });
  w("bronze", "surface-brick-as-wall", { tint: "#5aa088", ...hsv(0.9, 0.82) });
  w("white", "surface-concrete-as-wall", { tint: "#f4eedc", ...hsv(0.7, 1.0) });
  w("whiteShade", "surface-concrete-as-wall", { tint: "#d0c8b4", ...hsv(0.75, 0.88) });
  w("glow", "surface-snow-as-wall", { tint: "#fff0b0", ...hsv(0.7, 1.12) });
  w("glowBlue", "surface-snow-as-wall", { tint: "#cfe6ff", ...hsv(0.5, 1.14) });
  w("starWall", "surface-snow-as-wall", { tint: "#e8eaff", ...hsv(0.4, 1.1) });
  // Paint: flat, bright colour blocks (snow-as-wall carries a tint almost exactly and draws no
  // outline). Figures, murals and sunlit architecture are painted with these; the outlined
  // wall-* materials above are dark and are used for heavy masonry and cut rock.
  const paints = {
    pStone: "#dcc898", pStoneLight: "#f2e6c6", pStoneDark: "#b09a68", pStoneDeep: "#80694a", pWhite: "#fcf8ec", pCream: "#f6ecd0",
    pGold: "#f4c42c", pGoldDark: "#c8962c", pLapis: "#2c5cd2", pLapisDark: "#1e3e96", pBlack: "#2a2430", pObsidian: "#38344a",
    pRed: "#d4583a", pRedDark: "#9a3a2a", pTerracotta: "#c8683e", pTurq: "#34c4b0", pTurqDark: "#1f8a80",
    pMoss: "#8cae5a", pMossDark: "#5c8040", pGreen: "#58a860", pSand: "#ecd28c", pSandDark: "#c4a468", pOchre: "#d49a4a", pBrown: "#8a6038", pWoodDark: "#4a3624",
    pGrey: "#b8b4a8", pGreyDark: "#807c74", pBlue: "#8ab4e8", pBlueDark: "#4a6ea8", pNight: "#2a3050", pStar: "#e8ecff", pRose: "#e8a8a0", pOrange: "#e88a3a",
    pMossStone: "#8aa078", pMossStoneLight: "#a8c090", pMossStoneDark: "#5a7058", pJade: "#78c8a0",
    pSea: "#2f86c8", pSeaLight: "#6cb6e8", pSeaDeep: "#1e5a98", pSky: "#a8d4f4"
  };
  for (const [name, tint] of Object.entries(paints)) w(name, "surface-snow-as-wall", { tint, ...hsv(1, 1) });
  // earth, cave, cliff and the plants that bury the stone
  w("cave", "wall-cave-rock", undefined);
  w("caveDark", "wall-cave-rock", hsv(0.9, 0.56));
  w("caveWarm", "wall-cave-rock", { tint: "#b09070", ...hsv(0.9, 0.84) });
  w("cliff", "wall-cliff-rock", undefined);
  w("cliffWarm", "wall-cliff-rock", { tint: "#c8a47c", ...hsv(0.95, 0.96) });
  w("cliffPale", "wall-cliff-rock", { tint: "#dccaa0", ...hsv(0.8, 1.06) });
  w("cliffDark", "wall-cliff-rock", { tint: "#6a5a4c", ...hsv(0.85, 0.7) });
  w("cliffMoss", "wall-cliff-rock", { tint: "#7e9468", ...hsv(0.9, 0.8) });
  w("earth", "wall-earth-bank", undefined);
  w("earthDark", "wall-earth-bank", hsv(0.9, 0.6));
  w("root", "wall-root", undefined);
  w("rootDark", "wall-root", hsv(0.9, 0.62));
  w("jungleWall", "surface-dense-forest-as-wall", undefined);
  w("jungleWallDeep", "surface-dense-forest-as-wall", hsv(0.95, 0.6));
  w("canopy", "surface-moss-as-wall", { tint: "#5e9446", ...hsv(1.05, 0.84) });
  w("canopyDeep", "surface-moss-as-wall", { tint: "#3a6a38", ...hsv(1.05, 0.62) });
  w("canopyBright", "surface-moss-as-wall", { tint: "#8ec448", ...hsv(1.05, 0.98) });
  w("vine", "surface-grass-as-wall", { tint: "#6a9c48", ...hsv(1.05, 0.7) });
  w("hedge", "surface-grass-as-wall", { tint: "#78a850", ...hsv(1.05, 0.62) });
  w("sandWall", "surface-sand-as-wall", undefined);
  w("duneWall", "surface-sand-as-wall", { tint: "#e0be78", ...hsv(0.95, 1.0) });
  w("duneShade", "surface-sand-as-wall", { tint: "#a88a54", ...hsv(0.95, 0.8) });
  w("deepWaterWall", "surface-deep-water-as-wall", undefined);
  w("deepWaterDark", "surface-deep-water-as-wall", hsv(0.9, 0.62));
  w("riverWall", "surface-river-as-wall", { tint: "#6cb8b0", ...hsv(0.9, 0.96) });
  w("riverWallDark", "surface-river-as-wall", { tint: "#3e8a8a", ...hsv(0.9, 0.78) });
  w("shallowWall", "surface-shallow-water-as-wall", { tint: "#8ad4c4", ...hsv(0.85, 1.06) });
  w("sinkWater", "surface-deep-water-as-wall", { tint: "#2c6a78", ...hsv(0.9, 0.66) });
  w("void", "surface-cliff-as-wall", { tint: "#1a1820", ...hsv(0.6, 0.3) });
  w("voidBlue", "surface-cliff-as-wall", { tint: "#141c34", ...hsv(0.6, 0.34) });
  w("night", "surface-cliff-as-wall", { tint: "#202038", ...hsv(0.5, 0.36) });
  // (defined last so that the legend characters of every earlier token stay where they were)
  // bright metal on a dark plinth: the armillary's hoops (FM25-08) have to stand out of the night, not glow into it
  f("ringGold", "surface-polished-stone", { tint: "#ffd23c", ...hsv(1.15, 1.3) });
  f("ringBlue", "surface-polished-stone", { tint: "#4a82ff", ...hsv(1.2, 1.15) });
  f("ringVoid", "surface-polished-stone", { tint: "#12121a", ...hsv(0.5, 0.4) });

  // ---------------------------------------------------------------- objects
  // `extra` carries the asset's own life-cycle state ("overgrown": moss and vines take the stone;
  // "damaged": chipped and cracked) and a variant, both real Core appearance fields.
  const stone = (name, asset, pal = {}, extra = {}) => o(name, asset, { appearance: { ...palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48", ...pal }), ...extra } });
  // columns and fragments of architecture
  stone("column", "core:obstacle-stone-column");
  stone("columnPale", "core:obstacle-stone-column", { body: "#ece4d0", surface: "#f8f2e4", trim: "#a8a08c" });
  stone("columnMoss", "core:obstacle-stone-column", { body: "#8a9a70", surface: "#a4b488", trim: "#4e5e3e" });
  stone("columnGrey", "core:obstacle-stone-column", { body: "#a8a8a0", surface: "#c4c4bc", trim: "#686860" });
  stone("columnGold", "core:obstacle-stone-column", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418" });
  stone("columnRed", "core:obstacle-stone-column", { body: "#b8643e", surface: "#d88458", trim: "#6e3420" });
  stone("columnBlack", "core:obstacle-stone-column", { body: "#3e3a46", surface: "#58526a", trim: "#1e1c26" });
  stone("columnTurq", "core:obstacle-stone-column", { body: "#2e9a90", surface: "#58c8bc", trim: "#185c56" });
  stone("broken", "core:obstacle-ruined-column");
  stone("brokenPale", "core:obstacle-ruined-column", { body: "#e0d8c4", surface: "#f4eedc", trim: "#a09884" });
  stone("brokenMoss", "core:obstacle-ruined-column", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("brokenGrey", "core:obstacle-ruined-column", { body: "#9c9c94", surface: "#b8b8b0", trim: "#5c5c54" });
  stone("arch", "core:obstacle-broken-arch");
  stone("archPale", "core:obstacle-broken-arch", { body: "#e0d8c4", surface: "#f4eedc", trim: "#a09884" });
  stone("archMoss", "core:obstacle-broken-arch", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("pillar", "core:obstacle-sandstone-pillar");
  stone("pillarDark", "core:obstacle-sandstone-pillar", { body: "#7e6448", surface: "#9a7e5c", trim: "#443420" });
  stone("pillarGold", "core:obstacle-sandstone-pillar", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418" });
  stone("pillarMoss", "core:obstacle-sandstone-pillar", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("spire", "core:obstacle-desert-rock-spire");
  stone("spireDark", "core:obstacle-desert-rock-spire", { body: "#7a6a58", surface: "#9a8a76", trim: "#483e32" });
  stone("megalith", "core:obstacle-standing-stone");
  stone("megalithMoss", "core:obstacle-standing-stone", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("megalithPale", "core:obstacle-standing-stone", { body: "#d8d2c0", surface: "#ece8d8", trim: "#988f7a" });
  stone("stele", "core:obstacle-grave-monument");
  stone("steleGold", "core:obstacle-grave-monument", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418" });
  stone("steleMoss", "core:obstacle-grave-monument", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("steleDark", "core:obstacle-grave-monument", { body: "#4a4652", surface: "#6a6478", trim: "#24222c" });
  stone("grave", "core:obstacle-gravestone");
  stone("columnOvergrown", "core:obstacle-stone-column", {}, { state: "overgrown" });
  stone("columnDamaged", "core:obstacle-stone-column", { body: "#d8c8a0", surface: "#ece0bc" }, { state: "damaged" });
  stone("columnPaleDamaged", "core:obstacle-stone-column", { body: "#ece4d0", surface: "#f8f2e4", trim: "#a8a08c" }, { state: "damaged" });
  stone("brokenOvergrown", "core:obstacle-ruined-column", {}, { state: "overgrown" });
  stone("archOvergrown", "core:obstacle-broken-arch", {}, { state: "overgrown" });
  stone("pillarOvergrown", "core:obstacle-sandstone-pillar", {}, { state: "overgrown" });
  stone("guardianOvergrown", "core:obstacle-guardian-statue", {}, { state: "overgrown" });
  stone("guardianDamaged", "core:obstacle-guardian-statue", {}, { state: "damaged" });
  stone("knightOvergrown", "core:obstacle-knight-statue", {}, { state: "overgrown" });
  stone("knightDamaged", "core:obstacle-knight-statue", {}, { state: "damaged" });
  stone("steleOvergrown", "core:obstacle-grave-monument", {}, { state: "overgrown" });
  stone("megalithOvergrown", "core:obstacle-standing-stone", {}, { state: "overgrown" });
  stone("altarOvergrown", "core:obstacle-altar", {}, { state: "overgrown" });
  stone("totemOvergrown", "core:obstacle-tribal-totem", {}, { state: "overgrown" });
  stone("sarcophagusDamaged", "core:obstacle-sarcophagus", { body: "#b8943a", surface: "#e0b848" }, { state: "damaged" });
  stone("gargoyleOvergrown", "core:obstacle-gargoyle-statue", {}, { state: "overgrown" });
  // statues, altars, relics
  stone("guardian", "core:obstacle-guardian-statue");
  stone("guardianPale", "core:obstacle-guardian-statue", { body: "#e8e0cc", surface: "#f8f2e2", trim: "#a8a08a" });
  stone("guardianGold", "core:obstacle-guardian-statue", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418", metal: "#e8c458" });
  stone("guardianMoss", "core:obstacle-guardian-statue", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("guardianBlack", "core:obstacle-guardian-statue", { body: "#3e3a46", surface: "#58526a", trim: "#1e1c26" });
  stone("guardianTurq", "core:obstacle-guardian-statue", { body: "#2e9a90", surface: "#58c8bc", trim: "#185c56" });
  stone("knight", "core:obstacle-knight-statue");
  stone("knightPale", "core:obstacle-knight-statue", { body: "#e8e0cc", surface: "#f8f2e2", trim: "#a8a08a" });
  stone("knightGold", "core:obstacle-knight-statue", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418", metal: "#e8c458" });
  stone("knightMoss", "core:obstacle-knight-statue", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("gargoyle", "core:obstacle-gargoyle-statue");
  stone("gargoyleBlack", "core:obstacle-gargoyle-statue", { body: "#3e3a46", surface: "#58526a", trim: "#1e1c26" });
  stone("altar", "core:obstacle-altar");
  stone("altarGold", "core:obstacle-altar", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#ffd070" });
  stone("altarPale", "core:obstacle-altar", { body: "#e8e0cc", surface: "#f8f2e2", trim: "#a8a08a" });
  stone("altarDark", "core:obstacle-occult-altar", { body: "#3e3a46", surface: "#58526a", trim: "#1e1c26", emissive: "#a8e0ff" });
  stone("shrine", "core:obstacle-shrine-altar");
  stone("sarcophagus", "core:obstacle-sarcophagus");
  stone("sarcophagusGold", "core:obstacle-sarcophagus", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418", metal: "#e8c458", emissive: "#ffd070" });
  stone("coffin", "core:obstacle-coffin");
  stone("coffinDark", "core:obstacle-coffin", { body: "#6a5e50", surface: "#8a7c6a", trim: "#3a3228" });
  stone("throne", "core:obstacle-throne", { body: "#b8943a", surface: "#f0c850", trim: "#6a4a18", metal: "#f0c850", fabric: "#2c58b0" });
  stone("totem", "core:obstacle-tribal-totem");
  stone("totemMoss", "core:obstacle-tribal-totem", { body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" });
  stone("ribcage", "core:obstacle-fossil-ribcage");
  stone("obsidian", "core:obstacle-obsidian-cluster");
  o("crystal", "core:obstacle-crystal-cluster", { appearance: palette({ body: "#38a8c8", surface: "#78d8f0", trim: "#1e6a88", emissive: "#a8eaff" }) });
  o("crystalGold", "core:obstacle-crystal-cluster", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#ffd878" }) });
  o("runeStone", "core:obstacle-rune-monolith", { appearance: palette({ body: "#6a6458", surface: "#8e8672", trim: "#3a362c", emissive: "#ffd070" }) });
  o("runeStoneBlue", "core:obstacle-rune-monolith", { appearance: palette({ body: "#4a5a78", surface: "#6a7ea4", trim: "#26304a", emissive: "#a8d8ff" }) });
  o("obelisk", "core:obstacle-magic-obelisk", { appearance: palette({ body: "#d8c498", surface: "#ecdcb4", trim: "#8a7a54", emissive: "#ffe090" }) });
  o("obeliskDark", "core:obstacle-magic-obelisk", { appearance: palette({ body: "#3e3a46", surface: "#58526a", trim: "#1e1c26", emissive: "#a8e0ff" }) });
  o("gate", "core:obstacle-portal-frame", { appearance: palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48", emissive: "#ffd070" }) });
  o("gateBlue", "core:obstacle-portal-frame", { appearance: palette({ body: "#4a5a78", surface: "#6a7ea4", trim: "#26304a", emissive: "#a8d8ff" }) });
  o("astrolabe", "core:obstacle-astrolabe", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#fff0a0" }) });
  o("globe", "core:obstacle-celestial-globe", { appearance: palette({ body: "#3a58a0", surface: "#6a8ad4", trim: "#c8962c", metal: "#e8c458", emissive: "#d8e8ff" }) });
  o("constellation", "core:obstacle-constellation-device", { appearance: palette({ body: "#3a58a0", surface: "#6a8ad4", trim: "#c8962c", metal: "#e8c458", emissive: "#d8e8ff" }) });
  o("moonGate", "core:obstacle-moon-gate", { appearance: palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48", metal: "#e8c458" }) });
  o("moonGateMoss", "core:obstacle-moon-gate", { appearance: palette({ body: "#8a9a70", surface: "#a4b488", trim: "#4e5e3e", metal: "#a8b888" }) });
  o("fountain", "core:obstacle-mana-fountain", { appearance: palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48", emissive: "#a8e8ff" }) });
  o("brazier", "core:obstacle-stone-lantern", { appearance: palette({ body: "#7a6a52", surface: "#a08a68", trim: "#463a28", emissive: "#ffa850" }) });
  o("brazierGold", "core:obstacle-stone-lantern", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#ffc860" }) });
  o("brazierBlue", "core:obstacle-stone-lantern", { appearance: palette({ body: "#4a5a78", surface: "#6a7ea4", trim: "#26304a", emissive: "#a8e0ff" }) });
  o("torii", "core:obstacle-torii", { appearance: palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48" }) });
  o("bell", "core:obstacle-temple-bell", { appearance: palette({ body: "#5aa088", surface: "#82c8ae", trim: "#2e6252", metal: "#82c8ae" }) });
  o("drum", "core:obstacle-drum-stand");
  // the learned and the lived-in
  o("shelf", "core:obstacle-bookshelf");
  o("shelfPale", "core:obstacle-bookshelf", { appearance: palette({ body: "#c8b48c", surface: "#e0d0a8", trim: "#7c6a48" }) });
  o("longTable", "core:obstacle-long-table");
  o("longTableScroll", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-scroll" }] });
  o("longTableBooks", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-book-stack" }] });
  o("lowTable", "core:obstacle-low-table");
  o("lowTableScroll", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-scroll" }] });
  o("lowTableBook", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] });
  o("lowTableCandle", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] });
  o("roundTable", "core:obstacle-round-table");
  o("chair", "core:obstacle-chair");
  o("bench", "core:obstacle-bench");
  o("amphora", "core:obstacle-barrel-stack", { appearance: palette({ body: "#b8643e", surface: "#d88458", trim: "#6e3420" }) });
  o("jar", "core:obstacle-barrel-stack", { appearance: palette({ body: "#9a8668", surface: "#baa688", trim: "#5a4c38" }) });
  o("crates", "core:obstacle-crate-stack");
  o("well", "core:obstacle-well", { appearance: palette({ body: "#a8a090", surface: "#c8c0ae", trim: "#625a4a" }) });
  o("cart", "core:obstacle-handcart");
  o("weapons", "core:obstacle-weapon-rack");
  o("armor", "core:obstacle-armor-stand");
  o("barricade", "core:obstacle-siege-barricade");
  o("portcullis", "core:obstacle-portcullis-section");
  o("cage", "core:obstacle-iron-cage");
  o("wreck", "core:obstacle-shipwreck-section");
  // nature
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("palm", "core:obstacle-palm-tree", { body: "#5a9a3a", leaf: "#4a8a34", stem: "#8a6a44" });
  tree("jungleTree", "core:obstacle-broadleaf-tree", { body: "#2e6a34", leaf: "#2a6030", stem: "#4a3626" });
  tree("jungleTreeBright", "core:obstacle-broadleaf-tree", { body: "#4a8e3c", leaf: "#468a38", stem: "#4a3626" });
  tree("jungleTreeFlower", "core:obstacle-broadleaf-tree", { body: "#3a7a38", leaf: "#368034", stem: "#4a3626", petal: "#e8586a", flowerCenter: "#f0d060" });
  tree("giantTree", "core:obstacle-baobab-tree", { body: "#2e6a34", leaf: "#2a6030", stem: "#6a5236" });
  tree("giantTreeDeep", "core:obstacle-baobab-tree", { body: "#244e2c", leaf: "#205028", stem: "#5a4630" });
  tree("giantTreeDry", "core:obstacle-baobab-tree", { body: "#8a8a40", leaf: "#7e7e38", stem: "#6a5236" });
  tree("olive", "core:obstacle-broadleaf-tree", { body: "#8a9c68", leaf: "#7e9060", stem: "#5a4a38" });
  o("cypress", "core:obstacle-cypress-cluster", { appearance: palette({ body: "#2e5a3a", surface: "#3a6e46", trim: "#1e3e28" }) });
  tree("pine", "core:obstacle-conifer-tree", { body: "#3a6a40", leaf: "#3a6a40", stem: "#5a4630" });
  tree("willow", "core:obstacle-willow-tree", { body: "#7aa456", leaf: "#7aa456", stem: "#5a4630" });
  tree("mangrove", "core:obstacle-mangrove-tree", { body: "#3a7040", leaf: "#386c3c", stem: "#5a4230" });
  tree("deadTree", "core:obstacle-broadleaf-tree", { body: "#7a6a5a", leaf: "#8a7a68", stem: "#3e3228" });
  tree("bamboo", "core:obstacle-bamboo-grove", { body: "#6aa84a", leaf: "#6aa84a", stem: "#5a8a3a" });
  o("stump", "core:obstacle-giant-stump");
  o("log", "core:obstacle-fallen-log");
  o("roots", "core:obstacle-root-cluster");
  o("thorns", "core:obstacle-thorn-thicket");
  o("hedgeBlock", "core:obstacle-hedge-block");
  tree("lily", "core:obstacle-giant-lily", { body: "#3a8a58", leaf: "#3f9a5e", stem: "#2e6a46", petal: "#f4b4c8", flowerCenter: "#f0d060" });
  tree("mushroom", "core:obstacle-giant-mushroom", { body: "#58c0b8", leaf: "#78e0d4", stem: "#d8f0e8", petal: "#a8f0e0" });
  tree("mushroomWarm", "core:obstacle-giant-mushroom", { body: "#d89a58", leaf: "#f0b878", stem: "#f0e0c0", petal: "#f8d098" });
  o("cactus", "core:obstacle-saguaro-cactus");
  o("boulder", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#a89c88", surface: "#c4b8a4", trim: "#6a604e" }) });
  o("boulderMoss", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#7e9066", surface: "#9aae80", trim: "#4a5a3a" }) });
  o("boulderDark", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#5a5446", surface: "#7a7464", trim: "#34302a" }) });
  o("tideRock", "core:obstacle-tide-pool-rock");
  o("basaltSpire", "core:obstacle-basalt-spire");
  o("driftwood", "core:obstacle-driftwood-pile");

  // ------------------------------------------------------------ decorations
  const decos = {
    banner: "banner", tapestry: "tapestry", crest: "crest-plaque", tribal: "tribal-mark", knot: "knot-charm",
    prayer: "prayer-paper", incense: "incense-burner", offering: "offering-tray", bowl: "ritual-bowl", candle: "candle", candles: "candle-cluster",
    brazier: "brazier-flame", rug: "rug", cushion: "cushion", book: "book", books: "book-stack", scroll: "scroll",
    dish: "dish-set", cup: "cup", bottle: "bottle", basket: "basket", sack: "sack", broom: "broom", bucket: "bucket", firewood: "firewood",
    pottery: "pottery-set", cloth: "fabric-roll", fruit: "fruit-display", food: "food-basket", coin: "coin-pile", scale: "weighing-scale", tools: "tool-set", loom: "loom-cloth",
    rope: "rope-coil", chain: "chain-coil", sign: "signboard", hanging: "hanging-goods", crossedWeapons: "crossed-weapons", shield: "shield-display",
    tuft: "grass-tuft", tall: "tall-grass", fern: "fern", mossPatch: "moss-patch", lichen: "lichen-patch", leaves: "leaf-litter", ivy: "ivy-sprig",
    vine: "vine-runner", sapling: "sapling", bush: "small-bush", seedling: "seedling", mushroomSmall: "small-mushroom", rootSprout: "root-sprout", hangingVine: "hanging-vine",
    flower: "flower", wild: "wildflower-cluster", daisy: "daisy", tulip: "tulip", rose: "rose", sunflower: "sunflower", herb: "herb-clump", bramble: "bramble-sprig", clover: "clover-patch", berry: "berry-cluster", border: "flowerbed-border", pot: "potted-plant",
    lotus: "lotus", waterLily: "water-lily", lilyPad: "lily-pad", reed: "reed-clump", cattail: "cattail", duckweed: "duckweed", mudBubbles: "mud-bubbles", beachgrass: "beachgrass", tideFoam: "tide-foam", seashell: "seashell-scatter", mangroveShoot: "mangrove-shoot",
    pebbles: "pebble-cluster", desertGrass: "desert-grass", cactusSprout: "cactus-sprout", tumbleweed: "tumbleweed", bone: "bone-fragments", fossil: "shell-fossil", salt: "salt-crystals", ashPile: "ash-pile", obsidianShards: "obsidian-shards", sulfur: "sulfur-deposit", steam: "steam-vent",
    rubble: "rubble", cracked: "cracked-plaster", cobweb: "cobweb", bonePile: "bone-pile", skull: "skull", chains: "broken-chains", scratch: "scratch-marks", torn: "torn-drape", graveCandle: "grave-candle", wisp: "ghost-wisp", eye: "eye-symbol", occult: "occult-circle", feather: "feather-scatter", ratHole: "rat-hole",
    crystal: "small-crystal", glyph: "rune-glyph", circle: "magic-circle", floating: "floating-rune", spark: "mana-spark", constellation: "constellation-mark", stardust: "stardust", moon: "moon-symbol", sun: "sun-symbol", prism: "prism-shard", page: "levitating-page", cloudWisp: "cloud-wisp",
    rune: "floor-rune", wallRune: "wall-rune", geometric: "geometric-glyph", concentric: "concentric-mark", spiral: "spiral-mark", inlay: "tessellation-inlay", blockInlay: "color-block-inlay", polygon: "polygon-fragments",
    rustPatch: "rust-patch", stain: "fluid-stain", sparkle: "stardust", ink: "ink-splash", wheat: "wheat-sheaf", shoots: "crop-shoots", pumpkin: "pumpkin-vine", starfish: "starfish", kelp: "kelp-sprig", coral: "coral-sprig", pearl: "pearl-shell", barnacles: "barnacles", sponge: "sponge", iceCrystal: "ice-crystals", chitin: "chitin-shards", pipe: "pipe-segment", sparkRune: "floating-rune"
  };
  for (const [name, id] of Object.entries(decos)) d(name, `core:decor-${id}`);
  const ink = (name, id, pal) => d(name, `core:decor-${id}`, palette(pal));
  ink("bannerGold", "banner", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#2c58b0", emissive: "#ffe090", outline: "#5a3e10" });
  ink("bannerLapis", "banner", { base: "#1e3c80", secondary: "#2c58b0", line: "#f0c850", accent: "#38b0a4", emissive: "#a8c8ff", outline: "#0e1e40" });
  ink("bannerRed", "banner", { base: "#9a2a22", secondary: "#c8503a", line: "#f0c458", accent: "#f0c850", emissive: "#ffb070", outline: "#40120e" });
  ink("tapestryGold", "tapestry", { base: "#7a5418", secondary: "#c8962c", line: "#f0c850", accent: "#2c58b0", emissive: "#ffe090", outline: "#2e1e08" });
  ink("goldCrest", "crest-plaque", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#2c58b0", emissive: "#ffe090", outline: "#5a3e10" });
  ink("goldGlyph", "rune-glyph", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("goldRune", "floor-rune", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("goldWallRune", "wall-rune", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("goldCircle", "magic-circle", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("goldSpark", "stardust", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("blueRune", "floor-rune", { base: "#2a4a88", secondary: "#58a0e0", line: "#d8ecff", accent: "#a8e0ff", emissive: "#a8e0ff", outline: "#0e2040" });
  ink("blueGlyph", "rune-glyph", { base: "#2a4a88", secondary: "#58a0e0", line: "#d8ecff", accent: "#a8e0ff", emissive: "#a8e0ff", outline: "#0e2040" });
  ink("blueCircle", "magic-circle", { base: "#2a4a88", secondary: "#58a0e0", line: "#d8ecff", accent: "#a8e0ff", emissive: "#a8e0ff", outline: "#0e2040" });
  ink("blueSpark", "mana-spark", { base: "#2a4a88", secondary: "#58a0e0", line: "#d8ecff", accent: "#a8e0ff", emissive: "#a8e0ff", outline: "#0e2040" });
  ink("starMark", "constellation-mark", { base: "#2a3a78", secondary: "#8aa8f0", line: "#f0f4ff", accent: "#fff0a0", emissive: "#e8f0ff", outline: "#0e1430" });
  ink("blueMoon", "moon-symbol", { base: "#2a3a78", secondary: "#8aa8f0", line: "#f0f4ff", accent: "#fff0a0", emissive: "#e8f0ff", outline: "#0e1430" });
  ink("embers", "brazier-flame", { base: "#a02a18", secondary: "#e8583a", line: "#ffd890", accent: "#ff7a30", emissive: "#ffb060", outline: "#40140c" });
  ink("torch", "brazier-flame", { base: "#8a3a18", secondary: "#e8883a", line: "#fff0b0", accent: "#ffc850", emissive: "#ffd890", outline: "#40200c" });
  ink("redCloth", "fabric-roll", { base: "#9a2a22", secondary: "#c8503a", line: "#f0c458", accent: "#f0c850", emissive: "#ffb070", outline: "#40120e" });
  ink("blueCloth", "fabric-roll", { base: "#1e3c80", secondary: "#2c58b0", line: "#f0c850", accent: "#38b0a4", emissive: "#a8c8ff", outline: "#0e1e40" });
  ink("redPottery", "pottery-set", { base: "#a8503a", secondary: "#d8784e", line: "#f0d0a0", accent: "#2a2420", emissive: "#ffb070", outline: "#40200e" });
  ink("goldCoin", "coin-pile", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("teal", "water-lily", { base: "#2e8a7a", secondary: "#58c8b4", line: "#e8fff8", accent: "#f4b4c8", emissive: "#d8fff0", outline: "#124a3c" });
  return { f, w, o, d };
}

// -------------------------------------------------------------------- helpers
export const hash2 = (x, y, seed = 0) => {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting.
export function makeScene({ id, name, description, theme = "core:scene-arid-frontier", palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#5a5040", secondary: "#8c7e66", line: "#ece4d0", accent: "#c8962c", emissive: "#fff0c0", outline: "#1c1a16",
  body: "#a89a7c", surface: "#d8caa4", trim: "#5a4e38", metal: "#c8a860", fabric: "#2c58b0", detail: "#d8d2c4",
  leaf: "#5a8a3a", stem: "#4a3a2a", petal: "#e8586a", light: "#ffe8b0"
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
    if (process.env.FM25_ASCII) console.log(c.ascii());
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
// nearby is dropped (and listed by FM25_VERBOSE=1).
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
  if (process.env.FM25_ASCII === id || process.env.FM25_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM25_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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
