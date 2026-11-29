// FM-17 Middle East / Desert — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one pack: sun-bleached sand in a dozen tones, buff and rose
// sandstone, lime-washed plaster, mud brick, turquoise / lapis / gold dome tiles,
// terracotta, carved wood lattice, striped bazaar cloth, date palms and the one
// colour that is never in the desert — turquoise water. Shade is painted as cool,
// dark sand so every map has a hot open side and a cool covered side.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core objects / decorations. The kit
// owns no game rules; every map still goes through the shared layout compiler,
// the production MOD 3.0 validator and the review analysis in build-fm17.mjs.
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm17",
  name: "Fixed Map 200 FM17 — Middle East / Desert",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-17 Middle East / Desert theme pack: ten authored fixed-tile maps — an oasis city around its lake, a caravanserai, a covered bazaar, a sandstone palace, a great prayer plaza, a cliff village, a ruined sun temple, an underground water channel, a single road over giant dunes and a royal tomb buried in the sand.",
  features: ["core-procedural-assets-v1"]
});

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const palette = value => ({ palette: value });

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþ"];
const takeChar = (pool, used) => {
  for (const ch of pool) if (!used.has(ch)) return ch;
  throw new Error("legend character pool exhausted");
};

// Register the shared vocabulary on a canvas and return the registration helpers.
// Legend characters are assigned automatically; maps address everything by name.
export function desertKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const names = new Set();
  const unique = name => { if (names.has(name)) throw new Error(`duplicate kit name ${name}`); names.add(name); return name; };
  const f = (name, material, appearance) => c.floor(unique(name), take(usedTerrain), STD, material, appearance);
  const w = (name, material, appearance) => c.wall(unique(name), take(usedTerrain), STD, material, appearance);
  const o = (name, asset, options) => c.object(name, take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(name, take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  // sand: five light tones for open sun, three cool tones for shade
  f("sand", "surface-sand", { tint: "#ecd49c", ...hsv(0.95, 1.02) });
  f("sandPale", "surface-sand", { tint: "#f4e6bc", ...hsv(0.8, 1.1) });
  f("sandWarm", "surface-sand", { tint: "#e2b878", ...hsv(1.0, 0.98) });
  f("sandRose", "surface-sand", { tint: "#dcaa8a", ...hsv(0.95, 0.96) });
  f("sandGold", "surface-sand", { tint: "#f0c868", ...hsv(1.1, 1.04) });
  f("sandShade", "surface-sand", { tint: "#b49a78", ...hsv(0.8, 0.78) });
  f("sandShadeDeep", "surface-sand", { tint: "#8a7660", ...hsv(0.75, 0.62) });
  f("sandNight", "surface-sand", { tint: "#7a86b0", ...hsv(0.7, 0.62) });
  f("barren", "surface-barren-ground", { tint: "#d4b080", ...hsv(0.9, 0.96) });
  f("gravel", "surface-gravel", { tint: "#d8c4a0", ...hsv(0.8, 0.98) });
  f("dirt", "surface-dirt", { tint: "#c49a68", ...hsv(0.95, 0.94) });
  f("trail", "surface-trail", { tint: "#dcb882", ...hsv(0.9, 1.0) });
  f("ash", "surface-ash", hsv(0.6, 0.8));
  // paving: pale limestone slabs, warm flagstone, brick, shaded flags
  f("slab", "surface-polished-stone", { tint: "#eadcbc", ...hsv(0.75, 1.04) });
  f("slabWarm", "surface-polished-stone", { tint: "#e2c898", ...hsv(0.85, 1.0) });
  f("slabRose", "surface-polished-stone", { tint: "#e0b8a0", ...hsv(0.8, 0.98) });
  f("slabShade", "surface-polished-stone", { tint: "#a8987c", ...hsv(0.7, 0.74) });
  f("slabDark", "surface-polished-stone", { tint: "#7a6c5c", ...hsv(0.7, 0.58) });
  f("cobble", "surface-cobblestone", { tint: "#d4bc94", ...hsv(0.85, 0.96) });
  f("cobbleShade", "surface-cobblestone", { tint: "#9a8668", ...hsv(0.8, 0.7) });
  f("brick", "surface-brick", { tint: "#d08a5c", ...hsv(0.95, 0.96) });
  f("brickPale", "surface-brick", { tint: "#e4b890", ...hsv(0.8, 1.0) });
  f("paved", "surface-paved-road", { tint: "#cdb890", ...hsv(0.7, 0.94) });
  // glazed tile: the pack's cold colours on warm ground
  f("turquoise", "surface-polished-stone", { tint: "#46c0b4", ...hsv(1.0, 1.04) });
  f("turquoiseDeep", "surface-polished-stone", { tint: "#2a8c88", ...hsv(1.0, 0.86) });
  f("lapis", "surface-polished-stone", { tint: "#3060b8", ...hsv(1.05, 0.96) });
  f("lapisDeep", "surface-polished-stone", { tint: "#223c80", ...hsv(1.0, 0.76) });
  f("tileWhite", "surface-polished-stone", { tint: "#f6f0e2", ...hsv(0.55, 1.14) });
  f("tileGold", "surface-polished-stone", { tint: "#e8be4c", ...hsv(1.1, 1.06) });
  f("tileRed", "surface-brick", { tint: "#c4503c", ...hsv(1.1, 0.98) });
  // interiors: planks, rugs (wood floor tinted like woven wool), mats
  f("wood", "surface-wood-floor", { tint: "#c8986a", ...hsv(0.9, 0.96) });
  f("woodDark", "surface-wood-floor", { tint: "#86603e", ...hsv(0.85, 0.74) });
  f("rugRed", "surface-wood-floor", { tint: "#b8402e", ...hsv(1.15, 0.9) });
  f("rugBlue", "surface-wood-floor", { tint: "#38549c", ...hsv(1.1, 0.84) });
  f("rugSaffron", "surface-wood-floor", { tint: "#e0a030", ...hsv(1.15, 1.0) });
  f("rugCream", "surface-wood-floor", { tint: "#ecdcb4", ...hsv(0.6, 1.06) });
  f("rugGreen", "surface-wood-floor", { tint: "#3c7c58", ...hsv(1.05, 0.84) });
  // water and green: the contrast the whole pack is about
  f("shallow", "surface-shallow-water", { tint: "#7ae0d4", ...hsv(0.95, 1.1) });
  f("shallowDeep", "surface-shallow-water", { tint: "#3cb0ac", ...hsv(1.0, 0.92) });
  f("shallowDark", "surface-shallow-water", { tint: "#2a7c84", ...hsv(0.95, 0.66) });
  f("canalWater", "surface-shallow-water", { tint: "#4ac0bc", ...hsv(0.9, 0.82) });
  f("bank", "surface-riverbank", { tint: "#b8a672", ...hsv(0.9, 0.92) });
  f("mud", "surface-mud", { tint: "#9a8460", ...hsv(0.85, 0.8) });
  f("grass", "surface-grass", { tint: "#8cc060", ...hsv(1.0, 0.98) });
  f("grassDeep", "surface-grass", { tint: "#5c9448", ...hsv(1.05, 0.78) });
  f("grassDry", "surface-grass", { tint: "#c8c070", ...hsv(0.8, 1.0) });
  f("moss", "surface-moss", { tint: "#7aa456", ...hsv(1.0, 0.86) });
  f("garden", "surface-farmland", { tint: "#b09068", ...hsv(0.9, 0.92) });
  // underground: cool stone, damp flags, black water
  f("slabCool", "surface-polished-stone", { tint: "#9aaabc", ...hsv(0.7, 0.8) });
  f("slabCoolDark", "surface-polished-stone", { tint: "#5e6c80", ...hsv(0.7, 0.6) });
  f("cobbleCool", "surface-cobblestone", { tint: "#8696a8", ...hsv(0.7, 0.72) });
  f("mossWet", "surface-moss", { tint: "#4e8c78", ...hsv(0.9, 0.62) });
  f("shallowBlack", "surface-shallow-water", { tint: "#2a6a78", ...hsv(0.9, 0.52) });

  // ------------------------------------------------------------------ walls
  // sandstone in four tones plus a shaded face for every one of them
  w("sandstone", "wall-sandstone", { tint: "#f2d8a4", ...hsv(0.95, 1.16) });
  w("sandstoneWarm", "wall-sandstone", { tint: "#e8bc84", ...hsv(1.0, 1.1) });
  w("sandstoneRose", "wall-sandstone", { tint: "#e4a890", ...hsv(0.95, 1.06) });
  w("sandstonePale", "wall-sandstone", { tint: "#fbeccb", ...hsv(0.7, 1.18) });
  w("sandstoneShade", "wall-sandstone", { tint: "#a8896a", ...hsv(0.85, 0.72) });
  w("sandstoneDeep", "wall-sandstone", { tint: "#7a604c", ...hsv(0.8, 0.54) });
  // face-paint tones of the same sandstone material (the renderer outlines every change of wall material, so one-cell features must not switch material)
  w("sandstoneInk", "wall-sandstone", { tint: "#2a1c18", ...hsv(0.6, 0.34) });
  w("sandstoneWhite", "wall-sandstone", { tint: "#fffaf0", ...hsv(0.35, 1.3) });
  w("sandstoneNight", "wall-sandstone", { tint: "#6a6a94", ...hsv(0.7, 0.5) });
  w("ruin", "wall-ruin", { tint: "#d4b88c", ...hsv(0.85, 0.94) });
  w("ruinDark", "wall-ruin", { tint: "#8c765c", ...hsv(0.8, 0.66) });
  w("stone", "wall-stone", { tint: "#d8c4a0", ...hsv(0.7, 1.0) });
  w("stoneDark", "wall-stone", { tint: "#8c7c68", ...hsv(0.7, 0.66) });
  w("cliff", "wall-cliff-rock", { tint: "#f2b878", ...hsv(1.05, 1.22) });
  w("cliffRose", "wall-cliff-rock", { tint: "#f0a28a", ...hsv(1.0, 1.18) });
  w("cliffShade", "wall-cliff-rock", { tint: "#b06c50", ...hsv(0.95, 0.8) });
  w("cave", "wall-cave-rock", { tint: "#7c6048", ...hsv(0.85, 0.58) });
  w("caveDeep", "wall-cave-rock", { tint: "#40342c", ...hsv(0.8, 0.4) });
  w("earth", "wall-earth-bank", { tint: "#c49462", ...hsv(1.0, 0.92) });
  w("earthDark", "wall-earth-bank", { tint: "#8a6444", ...hsv(0.95, 0.68) });
  // plaster and mud brick
  w("lime", "surface-concrete-as-wall", { tint: "#f6eedc", ...hsv(0.7, 1.04) });
  w("limeShade", "surface-concrete-as-wall", { tint: "#d6c8aa", ...hsv(0.7, 0.88) });
  w("limeBlue", "surface-concrete-as-wall", { tint: "#9ccad0", ...hsv(0.7, 1.0) });
  w("ochre", "surface-concrete-as-wall", { tint: "#e0b070", ...hsv(0.95, 0.96) });
  w("terracotta", "surface-brick-as-wall", { tint: "#d4784c", ...hsv(1.05, 0.96) });
  w("terracottaDeep", "surface-brick-as-wall", { tint: "#a8543a", ...hsv(1.0, 0.8) });
  w("mudbrick", "surface-brick-as-wall", { tint: "#c89868", ...hsv(0.9, 0.9) });
  w("mudbrickShade", "surface-brick-as-wall", { tint: "#8e6a4c", ...hsv(0.85, 0.66) });
  // flat roofs: pale packed clay with a darker parapet line
  w("roof", "surface-dirt-as-wall", { tint: "#e4c48c", ...hsv(0.85, 1.02) });
  w("roofB", "surface-dirt-as-wall", { tint: "#d4b07a", ...hsv(0.85, 0.94) });
  w("roofRose", "surface-dirt-as-wall", { tint: "#d8a888", ...hsv(0.85, 0.96) });
  w("parapet", "surface-dirt-as-wall", { tint: "#b08a60", ...hsv(0.85, 0.82) });
  // glazed domes and tile bands
  w("domeTurq", "surface-cobblestone-as-wall", { tint: "#40c0b4", ...hsv(1.05, 1.04) });
  w("domeTurqB", "surface-cobblestone-as-wall", { tint: "#2c9c98", ...hsv(1.05, 0.9) });
  w("domeTurqLight", "surface-cobblestone-as-wall", { tint: "#8ae4d8", ...hsv(0.9, 1.12) });
  w("domeLapis", "surface-cobblestone-as-wall", { tint: "#3466bc", ...hsv(1.1, 1.0) });
  w("domeLapisB", "surface-cobblestone-as-wall", { tint: "#26469a", ...hsv(1.1, 0.84) });
  w("domeGold", "surface-cobblestone-as-wall", { tint: "#f0c040", ...hsv(1.2, 1.08) });
  w("domeGoldB", "surface-cobblestone-as-wall", { tint: "#d49c28", ...hsv(1.2, 0.92) });
  w("domeWhite", "surface-cobblestone-as-wall", { tint: "#f4eedc", ...hsv(0.6, 1.1) });
  w("domeWhiteB", "surface-cobblestone-as-wall", { tint: "#dcd2b8", ...hsv(0.6, 0.96) });
  w("wTileBlue", "surface-polished-stone-as-wall", { tint: "#3a6cc0", ...hsv(1.1, 1.0) });
  w("wTileTurq", "surface-polished-stone-as-wall", { tint: "#40bcb0", ...hsv(1.1, 1.0) });
  w("wTileWhite", "surface-polished-stone-as-wall", { tint: "#f4eee0", ...hsv(0.6, 1.12) });
  w("wTileGold", "surface-polished-stone-as-wall", { tint: "#e8b838", ...hsv(1.2, 1.06) });
  w("lampWhite", "surface-polished-stone-as-wall", { tint: "#fffdf0", ...hsv(0.3, 1.5) });
  w("lampGlow", "surface-polished-stone-as-wall", { tint: "#ffd830", ...hsv(1.6, 1.35) });
  w("towerWhite", "surface-polished-stone-as-wall", { tint: "#ffffff", ...hsv(0.3, 1.3) });
  w("towerRed", "surface-polished-stone-as-wall", { tint: "#d4281a", ...hsv(1.5, 1.0) });
  w("wTileNavy", "surface-polished-stone-as-wall", { tint: "#1c34b8", ...hsv(1.4, 0.7) });
  w("wTileRed", "surface-brick-as-wall", { tint: "#c8503a", ...hsv(1.1, 0.96) });
  // wood: doors, lattice (mashrabiya), beams
  w("door", "surface-wood-floor-as-wall", { tint: "#7a4a2c", ...hsv(0.95, 0.66) });
  w("doorBlue", "surface-wood-floor-as-wall", { tint: "#2c5c8c", ...hsv(1.0, 0.72) });
  w("lattice", "surface-wood-floor-as-wall", { tint: "#a8744a", ...hsv(0.9, 0.7) });
  w("latticeLight", "surface-wood-floor-as-wall", { tint: "#d4a672", ...hsv(0.85, 0.86) });
  w("beam", "surface-wood-floor-as-wall", { tint: "#9a6a42", ...hsv(0.9, 0.8) });
  w("window", "surface-polished-stone-as-wall", { tint: "#3a3248", ...hsv(0.6, 0.46) });
  w("windowLit", "surface-polished-stone-as-wall", { tint: "#ffd478", ...hsv(1.0, 1.1) });
  // cloth awnings painted as the bands they look like from above
  w("clothRed", "surface-brick-as-wall", { tint: "#c4402e", ...hsv(1.2, 0.94) });
  w("clothSaffron", "surface-brick-as-wall", { tint: "#e8a02c", ...hsv(1.2, 1.02) });
  w("clothIndigo", "surface-brick-as-wall", { tint: "#34428c", ...hsv(1.1, 0.8) });
  w("clothTeal", "surface-brick-as-wall", { tint: "#2c9490", ...hsv(1.1, 0.86) });
  w("clothCream", "surface-concrete-as-wall", { tint: "#ece0c0", ...hsv(0.7, 1.04) });
  // dune faces: lit slope, shaded slip face, deep lee
  w("duneLit", "surface-sand-as-wall", { tint: "#f4d890", ...hsv(1.0, 1.1) });
  w("duneMid", "surface-sand-as-wall", { tint: "#e0b470", ...hsv(1.0, 0.96) });
  w("duneShade", "surface-sand-as-wall", { tint: "#b8845a", ...hsv(0.95, 0.76) });
  w("duneDeep", "surface-sand-as-wall", { tint: "#8a5c48", ...hsv(0.9, 0.6) });
  w("beamBright", "surface-sand-as-wall", { tint: "#fff0b8", ...hsv(1.1, 1.2) });
  w("beamWarm", "surface-sand-as-wall", { tint: "#ffd078", ...hsv(1.2, 1.1) });
  w("duneUmbra", "surface-sand-as-wall", { tint: "#42283a", ...hsv(0.5, 0.5) });
  w("duneRose", "surface-sand-as-wall", { tint: "#e0a888", ...hsv(0.95, 0.98) });
  w("duneNight", "surface-sand-as-wall", { tint: "#7a6c98", ...hsv(0.8, 0.58) });
  w("rockWall", "surface-rough-rock-as-wall", { tint: "#a08468", ...hsv(0.8, 0.74) });
  // water and growth as barriers
  w("deepWater", "surface-deep-water-as-wall", { tint: "#3aa8b4", ...hsv(1.0, 0.9) });
  w("deepWaterDark", "surface-deep-water-as-wall", { tint: "#1c6878", ...hsv(1.0, 0.64) });
  w("canal", "wall-canal", { tint: "#7a8c8c", ...hsv(0.8, 0.8) });
  w("hedge", "surface-grass-as-wall", { tint: "#5e9c48", ...hsv(1.05, 0.7) });
  w("hedgeDeep", "surface-grass-as-wall", { tint: "#3e7a3c", ...hsv(1.05, 0.56) });
  w("night", "surface-cliff-as-wall", hsv(0.4, 0.2));
  w("void", "wall-cave-rock", { tint: "#201c28", ...hsv(0.6, 0.3) });
  w("stoneCool", "wall-stone", { tint: "#8e9eb2", ...hsv(0.7, 0.78) });
  w("caveCool", "wall-cave-rock", { tint: "#4e5a6e", ...hsv(0.7, 0.55) });
  w("caveCoolDeep", "wall-cave-rock", { tint: "#2a3242", ...hsv(0.7, 0.4) });
  w("deepWaterBlack", "surface-deep-water-as-wall", { tint: "#16505e", ...hsv(0.95, 0.5) });

  // ---------------------------------------------------------------- objects
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("palm", "core:obstacle-palm-tree", { body: "#4a9a48", leaf: "#3e8c40", stem: "#8a6a44" });
  tree("palmBright", "core:obstacle-palm-tree", { body: "#6cba50", leaf: "#5aac44", stem: "#a07c50" });
  tree("palmDry", "core:obstacle-palm-tree", { body: "#a8a05a", leaf: "#9a9250", stem: "#7a5c3c" });
  tree("palmDead", "core:obstacle-palm-tree", { body: "#8a7a58", leaf: "#7a6a4c", stem: "#5e4a34" });
  tree("fig", "core:obstacle-baobab-tree", { body: "#3e7c3c", leaf: "#356f36", stem: "#7a5c40" });
  tree("sycamore", "core:obstacle-broadleaf-tree", { body: "#4c8c3e", leaf: "#427e36", stem: "#6a4c34" });
  tree("olive", "core:obstacle-willow-tree", { body: "#8a9c6a", leaf: "#8a9c6a", stem: "#6a5a40" });
  tree("cypress", "core:obstacle-conifer-tree", { body: "#2c5c3c", leaf: "#2c5c3c", stem: "#4a3a2a" });
  tree("scrub", "core:obstacle-thorn-thicket", { body: "#a89a5a", leaf: "#a89a5a", stem: "#7a6a44" });
  tree("scrubDead", "core:obstacle-thorn-thicket", { body: "#8a7a58", leaf: "#8a7a58", stem: "#5e4e38" });
  o("cactus", "core:obstacle-saguaro-cactus");
  o("cactusRound", "core:obstacle-round-cactus");
  o("sandPillar", "core:obstacle-sandstone-pillar");
  o("sandPillarRose", "core:obstacle-sandstone-pillar", { appearance: palette({ body: "#d8a088", surface: "#e8b8a0", trim: "#a87060" }) });
  o("rockSpire", "core:obstacle-desert-rock-spire");
  o("rockSpireRose", "core:obstacle-desert-rock-spire", { appearance: palette({ body: "#c88a70", surface: "#d8a088", trim: "#8a5a48" }) });
  o("rockSpireDark", "core:obstacle-desert-rock-spire", { appearance: palette({ body: "#7a6a60", surface: "#9a8a7c", trim: "#4a3e38" }) });
  o("ribcage", "core:obstacle-fossil-ribcage");
  o("standingStone", "core:obstacle-standing-stone");
  o("totem", "core:obstacle-tribal-totem", { appearance: palette({ body: "#b89060", surface: "#d0a874", trim: "#6a4a2c" }) });
  o("obelisk", "core:obstacle-magic-obelisk", { appearance: palette({ body: "#d8b888", surface: "#ecd0a0", trim: "#9a7a50", emissive: "#f0c868" }) });
  o("obeliskDark", "core:obstacle-magic-obelisk", { appearance: palette({ body: "#8a7a6c", surface: "#a49484", trim: "#5a4a3e", emissive: "#e8a838" }) });
  o("stele", "core:obstacle-rune-monolith", { appearance: palette({ body: "#c8a878", surface: "#e0c090", trim: "#8a6a40", emissive: "#f0c060" }) });
  o("steleDark", "core:obstacle-rune-monolith", { appearance: palette({ body: "#7a6a5c", surface: "#9a8a7a", trim: "#4a3e34", emissive: "#d89830" }) });
  o("column", "core:obstacle-stone-column", { appearance: palette({ body: "#dcc49c", surface: "#ecd8b4", trim: "#a88a64" }) });
  o("columnGold", "core:obstacle-stone-column", { appearance: palette({ body: "#e0b848", surface: "#f6d070", trim: "#a87820" }) });
  o("columnTurq", "core:obstacle-stone-column", { appearance: palette({ body: "#48b4a8", surface: "#74d0c4", trim: "#2a7c78" }) });
  o("columnDark", "core:obstacle-stone-column", { appearance: palette({ body: "#8a7a66", surface: "#a69680", trim: "#5a4c3e" }) });
  o("ruinedColumn", "core:obstacle-ruined-column", { appearance: palette({ body: "#d0b48a", surface: "#e4cca0", trim: "#9a7e58" }) });
  o("ruinedColumnDark", "core:obstacle-ruined-column", { appearance: palette({ body: "#8a7a66", surface: "#a69680", trim: "#5a4c3e" }) });
  o("brokenArch", "core:obstacle-broken-arch", { appearance: palette({ body: "#d0b48a", surface: "#e4cca0", trim: "#9a7e58" }) });
  o("brokenArchDark", "core:obstacle-broken-arch", { appearance: palette({ body: "#8a7a66", surface: "#a69680", trim: "#5a4c3e" }) });
  o("guardian", "core:obstacle-guardian-statue", { appearance: palette({ body: "#d0b080", surface: "#e4c898", trim: "#8a6a40" }) });
  o("guardianDark", "core:obstacle-guardian-statue", { appearance: palette({ body: "#7a6c5e", surface: "#96887a", trim: "#4a3e34" }) });
  o("knight", "core:obstacle-knight-statue", { appearance: palette({ body: "#c8a870", surface: "#e0c088", trim: "#7a5a30" }) });
  o("gargoyle", "core:obstacle-gargoyle-statue", { appearance: palette({ body: "#a89070", surface: "#c0a888", trim: "#6a5238" }) });
  o("sarcophagus", "core:obstacle-sarcophagus", { appearance: palette({ body: "#e8c050", surface: "#f4d878", trim: "#2c5c9c" }) });
  o("sarcophagusStone", "core:obstacle-sarcophagus", { appearance: palette({ body: "#b8a080", surface: "#d0b898", trim: "#6a5238" }) });
  o("coffin", "core:obstacle-coffin", { appearance: palette({ body: "#d8aa48", surface: "#ecc468", trim: "#2c5c9c" }) });
  o("throne", "core:obstacle-throne", { appearance: palette({ body: "#e0b848", surface: "#f4d070", trim: "#a42c2c", fabric: "#a42c2c" }) });
  o("boneThrone", "core:obstacle-bone-throne");
  o("altar", "core:obstacle-altar", { appearance: palette({ body: "#d8c098", surface: "#ecd8b4", trim: "#9a7a50" }) });
  o("altarGold", "core:obstacle-altar", { appearance: palette({ body: "#e0b840", surface: "#f4d468", trim: "#a87820" }) });
  o("occultAltar", "core:obstacle-occult-altar", { appearance: palette({ body: "#7a6a5c", surface: "#9a8a7a", trim: "#d89830", emissive: "#f0a830" }) });
  o("fountain", "core:obstacle-mana-fountain", { appearance: palette({ body: "#d8d0b8", surface: "#ece4cc", trim: "#46b8b0", emissive: "#7ae8dc" }) });
  o("astrolabe", "core:obstacle-astrolabe", { appearance: palette({ body: "#d8aa48", surface: "#f0c868", trim: "#8a5a20", emissive: "#f4e090" }) });
  o("globe", "core:obstacle-celestial-globe", { appearance: palette({ body: "#3a62b0", surface: "#5a84d0", trim: "#d8aa48", emissive: "#f4e090" }) });
  o("pedestal", "core:obstacle-spellbook-pedestal", { appearance: palette({ body: "#d8c098", surface: "#ecd8b4", trim: "#9a7a50" }) });
  o("crystal", "core:obstacle-crystal-cluster", { appearance: palette({ body: "#e8d8b0", surface: "#f8ecc8", trim: "#b89850", emissive: "#fff0b0" }) });
  o("well", "core:obstacle-well", { appearance: palette({ body: "#d8c49c", surface: "#e8d8b4", trim: "#8a6a44" }) });
  o("hearth", "core:obstacle-hearth", { appearance: palette({ body: "#a8643c", surface: "#c88050", trim: "#5a3420", emissive: "#ffb347" }) });
  o("bed", "core:obstacle-bed", { appearance: palette({ surface: "#f0e4c8", fabric: "#b8402e" }) });
  o("bedBlue", "core:obstacle-bed", { appearance: palette({ surface: "#f0e4c8", fabric: "#34509c" }) });
  o("wardrobe", "core:obstacle-wardrobe", { appearance: palette({ body: "#8a5a3a", surface: "#a87450", trim: "#4a2c1c" }) });
  o("cupboard", "core:obstacle-cupboard", { appearance: palette({ body: "#8a5a3a", surface: "#a87450", trim: "#4a2c1c" }) });
  o("bookshelf", "core:obstacle-bookshelf", { appearance: palette({ body: "#7a4c30", surface: "#9a6844", trim: "#3e2416" }) });
  o("lowTable", "core:obstacle-low-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }) });
  o("lowTableTea", "core:obstacle-low-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("lowTableDish", "core:obstacle-low-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("roundTable", "core:obstacle-round-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }) });
  o("longTable", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }) });
  o("longTableDish", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("longTableFruit", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] });
  o("longTableBread", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] });
  o("longTablePottery", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-pottery-set" }] });
  o("longTableCloth", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-fabric-roll" }] });
  o("longTableScale", "core:obstacle-long-table", { appearance: palette({ body: "#8a5a3a", surface: "#b08058", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-weighing-scale" }] });
  o("banquet", "core:obstacle-banquet-table", { appearance: palette({ body: "#8a5a3a", surface: "#c09060", trim: "#4a2c1c" }), attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] });
  o("bench", "core:obstacle-bench", { appearance: palette({ body: "#8a5a3a", surface: "#a87450", trim: "#4a2c1c" }) });
  o("benchStone", "core:obstacle-bench", { appearance: palette({ body: "#d0b890", surface: "#e4d0a8", trim: "#9a7e58" }) });
  o("chair", "core:obstacle-chair", { appearance: palette({ body: "#8a5a3a", surface: "#a87450", trim: "#4a2c1c" }) });
  o("teaStand", "core:obstacle-tea-stand");
  o("screen", "core:obstacle-folding-screen", { appearance: palette({ body: "#8a5a3a", surface: "#b88a58", trim: "#4a2c1c" }) });
  o("barrels", "core:obstacle-barrel-stack");
  o("crates", "core:obstacle-crate-stack");
  o("cargo", "core:obstacle-cargo-crate");
  o("cart", "core:obstacle-handcart");
  o("weaponRack", "core:obstacle-weapon-rack");
  o("armor", "core:obstacle-armor-stand", { appearance: palette({ body: "#c8a048", surface: "#e0be68", trim: "#6a4a20" }) });
  o("siegeBarricade", "core:obstacle-siege-barricade");
  o("portcullis", "core:obstacle-portcullis-section", { appearance: palette({ body: "#6a5a48", surface: "#8a7a64", trim: "#3e3226" }) });
  o("gravestone", "core:obstacle-gravestone", { appearance: palette({ body: "#c8b088", surface: "#dcc8a0", trim: "#8a6e48" }) });
  o("monument", "core:obstacle-grave-monument", { appearance: palette({ body: "#c8b088", surface: "#dcc8a0", trim: "#8a6e48" }) });
  o("giantShell", "core:obstacle-giant-shell", { appearance: palette({ body: "#e8d8c0", surface: "#f4e8d4", trim: "#b89c78" }) });
  o("stump", "core:obstacle-giant-stump", { appearance: palette({ body: "#9a7a52", stem: "#6a5034", leaf: "#a89a5a" }) });
  o("driftwood", "core:obstacle-driftwood-pile", { appearance: palette({ body: "#9a8a6c", surface: "#b4a488", trim: "#6a5a40" }) });
  o("vehicle", "core:obstacle-vehicle-wreck");
  o("windPump", "core:obstacle-wind-pump", { appearance: palette({ body: "#a89070", surface: "#c0a888", trim: "#6a5238", metal: "#8a8478" }) });
  o("lantern", "core:obstacle-stone-lantern", { appearance: palette({ body: "#c0a478", surface: "#d8be94", trim: "#7a5e3a", emissive: "#ffd070" }) });
  o("shrineAlt", "core:obstacle-shrine-altar", { appearance: palette({ body: "#d8c098", surface: "#ecd8b4", trim: "#9a7a50" }) });
  o("gate3", "core:obstacle-moon-gate", { appearance: palette({ body: "#d8c098", surface: "#ecd8b4", trim: "#9a7a50" }) });
  const stall = (name, fabric, surface = "#c8a070") => o(name, "core:obstacle-market-stall", { appearance: palette({ fabric, surface }) });
  stall("stallRed", "#c0402e"); stall("stallSaffron", "#e0982c", "#c8a468"); stall("stallIndigo", "#34428c", "#b08a5a");
  stall("stallTeal", "#2c9490"); stall("stallCream", "#ece0c0", "#b89a6a"); stall("stallGreen", "#4a8452");
  stall("stallStripe", "#d8582c", "#d0b078");

  // ------------------------------------------------------------ decorations
  const decos = {
    sprout: "cactus-sprout", desertGrass: "desert-grass", tumbleweed: "tumbleweed", bones: "bone-fragments", shellFossil: "shell-fossil", salt: "salt-crystals",
    pebbles: "pebble-cluster", ash: "ash-pile", glass: "obsidian-shards", rug: "rug", cushion: "cushion", blanket: "blanket", book: "book", books: "book-stack",
    scroll: "scroll", dish: "dish-set", cup: "cup", bottle: "bottle", basket: "basket", sack: "sack", firewood: "firewood", broom: "broom", bucket: "bucket",
    candle: "candle", candles: "candle-cluster", herb: "potted-herb", pot: "potted-plant", coin: "coin-pile", scale: "weighing-scale", tools: "tool-set",
    cloth: "fabric-roll", pottery: "pottery-set", food: "food-basket", fruit: "fruit-display", bread: "bread-tray", rope: "rope-coil", chain: "chain-coil",
    smith: "smith-tools", loom: "loom-cloth", sign: "signboard", noren: "canopy-trim", goods: "hanging-goods", banner: "banner", tapestry: "tapestry",
    brazier: "brazier-flame", incense: "incense-burner", offering: "offering-tray", bowl: "ritual-bowl", floorRune: "floor-rune", wallRune: "wall-rune",
    crest: "crest-plaque", lantern: "hanging-lantern", tribal: "tribal-mark", crossed: "crossed-weapons", shield: "shield-display",
    reed: "reed-clump", cattail: "cattail", lilyPad: "lily-pad", lotus: "lotus", waterLily: "water-lily", duckweed: "duckweed", foam: "tide-foam",
    flower: "flower", rose: "rose", sunflower: "sunflower", herbs: "herb-clump", crop: "crop-shoots", wheat: "wheat-sheaf", melon: "pumpkin-vine", berry: "berry-cluster",
    tuft: "grass-tuft", tall: "tall-grass", fern: "fern", mossPatch: "moss-patch", leaves: "leaf-litter", ivy: "ivy-sprig", vine: "vine-runner", hangVine: "hanging-vine",
    bush: "small-bush", sapling: "sapling", flowerbed: "flowerbed-border", daisy: "daisy", tulip: "tulip",
    rubble: "rubble", cracked: "cracked-plaster", torn: "torn-drape", cobweb: "cobweb", skull: "skull", bonePile: "bone-pile", scratches: "scratch-marks", brokenChain: "broken-chains",
    sun: "sun-symbol", moon: "moon-symbol", constellation: "constellation-mark", starMap: "star-map", glyph: "geometric-glyph", inlay: "tessellation-inlay",
    concentric: "concentric-mark", spiral: "spiral-mark", colorInlay: "color-block-inlay", rune: "rune-glyph", circle: "magic-circle", crystal: "small-crystal",
    spark: "mana-spark", stardust: "stardust", steam: "steam-puff", vent: "steam-vent", wisp: "ghost-wisp", ratHole: "rat-hole", feather: "feather-scatter", stain: "fluid-stain",
    gear: "small-gear", pipe: "pipe-segment", valve: "valve-wheel", blueprint: "blueprint", antenna: "small-antenna", sulfur: "sulfur-deposit", cloud: "cloud-wisp"
  };
  for (const [name, id] of Object.entries(decos)) d(name, `core:decor-${id}`);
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
  base: "#8a6a48", secondary: "#c8a470", line: "#f4e8c8", accent: "#2caea4", emissive: "#fff0b8", outline: "#2a2018",
  body: "#c8a878", surface: "#ecd8b0", trim: "#7a5a38", metal: "#b09468", fabric: "#c0402e", detail: "#e0c898",
  leaf: "#4a9a48", stem: "#7a5a3a", petal: "#e8a0a0", light: "#fff0c0"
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
    if (process.env.FM17_ASCII) console.log(c.ascii());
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
  return { id, from, to, waypoints, minWidth: narrow === 0 ? 2 : 1, ...(narrow ? { narrowIntent: narrowIntent || "細い小道として意図した幅" } : {}), purpose };
}

// ------------------------------------------------------------- debug helpers
export function placeAll(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.put(name, x, y)) c.misses.push(`${name}@${x},${y}: ${c.whyNot(name, x, y)}`);
}
export function placeDecos(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.deco(name, x, y)) c.misses.push(`deco ${name}@${x},${y}`);
}
export function debugDump(c, id) {
  if (process.env.FM17_ASCII === id || process.env.FM17_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM17_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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

// ------------------------------------------------------------ architecture
// A flat-roofed sandstone / mud-brick house seen from the south: a pale packed-clay
// roof with a darker parapet line, a plastered front with dark window slits and a
// door. `facing` is the side the front looks at. The doorway is a floor cell so
// the house can be entered by a path that ends at it. Returns the door cell.
export function house(c, { x0, y0, x1, y1, roof = ["roof", "roofB"], wall = "lime", facing = "s", windows = "window", door = "door", doorAt = null, seed = 1, parapet = true, openDoor = null }) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, (x + y) % 5 === 0 ? roof[1] : roof[0]);
  if (parapet) {
    for (let x = x0; x <= x1; x++) { c.set(x, y0, "parapet"); c.set(x, y1, "parapet"); }
    for (let y = y0; y <= y1; y++) { c.set(x0, y, "parapet"); c.set(x1, y, "parapet"); }
  }
  const front = [];
  if (facing === "s") for (let x = x0; x <= x1; x++) front.push([x, y1, x - x0]);
  else if (facing === "n") for (let x = x0; x <= x1; x++) front.push([x, y0, x - x0]);
  else if (facing === "e") for (let y = y0; y <= y1; y++) front.push([x1, y, y - y0]);
  else for (let y = y0; y <= y1; y++) front.push([x0, y, y - y0]);
  const doorIndex = doorAt ?? Math.floor(front.length / 2);
  for (const [x, y, i] of front) {
    if (i === doorIndex && door) c.set(x, y, openDoor || door);
    else if (i % 2 === 1 && windows && hash2(x, y, seed) < 0.85) c.set(x, y, windows);
    else c.set(x, y, wall);
  }
  return { front, doorCell: front[doorIndex] };
}

// Front-elevation dome: rows from the base up, each narrower than the last, in
// two alternating tile tones with a bright crown and a gold finial. Returns the top row.
export function dome(c, { cx, yb, radius, tones = ["domeTurq", "domeTurqB"], crown = "domeTurqLight", finial = "domeGold", drum = "lime", drumRows = 2, ribs = true, edge = null, tall = 1.05 }) {
  let y = yb;
  for (let r = 0; r < drumRows; r++, y--) for (let x = cx - radius; x <= cx + radius; x++) c.set(x, y, (x - cx) % 2 === 0 && r === 0 ? "window" : drum);
  const rowsCount = Math.max(2, Math.round(radius * tall));
  for (let k = 0; k < rowsCount; k++) {
    const t = (k + 0.5) / rowsCount;
    const h = Math.max(1, Math.round(radius * Math.sqrt(1 - t * t)));
    for (let x = cx - h; x <= cx + h; x++) c.set(x, y, k === rowsCount - 1 ? crown : (edge && Math.abs(x - cx) === h && h > 1 ? edge : (ribs ? ((x - cx) % 2 === 0 ? tones[0] : tones[1]) : tones[k % 2])));
    y--;
  }
  c.set(cx, y, finial); c.set(cx, y - 1, finial);
  return { top: y - 1 };
}

// Slender minaret / tower: a shaft with a balcony band, a lantern and a cap.
export function minaret(c, { cx, yb, height, shaft = "sandstonePale", band = "wTileTurq", cap = "domeTurq", capTop = "domeGold", width = 1 }) {
  const x0 = cx - Math.floor(width / 2), x1 = x0 + width - 1;
  let y = yb;
  for (let k = 0; k < height; k++, y--) {
    const token = k === Math.floor(height * 0.55) || k === Math.floor(height * 0.55) + 1 ? band : (k % 4 === 2 ? "window" : shaft);
    for (let x = x0; x <= x1; x++) c.set(x, y, token);
    if (k === Math.floor(height * 0.55)) { c.set(x0 - 1, y, "sandstoneShade"); c.set(x1 + 1, y, "sandstoneShade"); }
  }
  for (let x = x0; x <= x1; x++) c.set(x, y, cap);
  c.set(cx, y - 1, capTop);
  return { top: y - 1 };
}

// A tile-pattern floor: concentric diamond / checker / star motifs between two
// colours, used for plaza inlays and palace courts.
export function mosaic(c, { x0, y0, x1, y1, pattern = "diamond", a = "tileWhite", b = "turquoise", c2 = null, cell = 1 }) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let token;
    if (pattern === "checker") token = (Math.floor((x - x0) / cell) + Math.floor((y - y0) / cell)) % 2 ? a : b;
    else if (pattern === "diamond") { const d = Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy); token = Math.floor(d / cell) % 2 ? a : b; }
    else if (pattern === "rings") { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); token = Math.floor(d / cell) % 2 ? a : b; }
    else if (pattern === "stripes") token = Math.floor((x - x0) / cell) % 2 ? a : b;
    else if (pattern === "star") { const dx = Math.abs(x + 0.5 - cx), dy = Math.abs(y + 0.5 - cy); const d = Math.max(dx, dy) < Math.min(dx, dy) * 2.4 ? Math.hypot(dx, dy) : Math.abs(dx) + Math.abs(dy); token = Math.floor(d / cell) % (c2 ? 3 : 2) === 0 ? a : (Math.floor(d / cell) % 3 === 1 && c2 ? c2 : b); }
    else token = a;
    c.set(x, y, token);
  }
}

// A row of arches / arcade seen as columns with shaded floor behind them.
export function arcade(c, { x0, y0, x1, y1, shade = "slabShade", columns = "columnDark", step = 3, vertical = false }) {
  if (shade) c.rect(x0, y0, x1, y1, shade);
  const placed = [];
  if (vertical) for (let y = y0; y <= y1; y += step) { if (c.put(columns, x0, y)) placed.push([x0, y]); }
  else for (let x = x0; x <= x1; x += step) { if (c.put(columns, x, y0)) placed.push([x, y0]); }
  return placed;
}

// A terrace of flat-roofed houses along a straight frontage. `facing` is the side
// the facade looks at ("s" = front on the bottom row, "n" = top row). Each house
// gets a roof pair, a plaster tone, window slits and one door; `skip` ranges leave
// alleys. Returns the doors so the caller can hang lanterns where people enter.
export function townBand(c, { x0, x1, y0, y1, facing = "s", seed = 1, minWidth = 4, maxWidth = 7, roofs = [["ochre", "parapet"], ["terracotta", "terracottaDeep"], ["limeBlue", "limeShade"], ["roofRose", "roofB"], ["ochre", "parapet"]], walls = ["lime", "lime", "limeShade", "sandstonePale", "lime"], skip = [], windows = "window", doorRate = 1, front = null, door = "door" }) {
  const random = mulberry32(seed * 7919 + 31);
  const doors = [];
  let cursor = x0;
  while (cursor <= x1) {
    if (skip.some(([a, b]) => cursor >= a && cursor <= b)) { cursor++; continue; }
    let size = minWidth + Math.floor(random() * (maxWidth - minWidth + 1));
    const stop = skip.find(([a]) => a > cursor && a <= cursor + size);
    if (stop) size = stop[0] - cursor;
    if (x1 - (cursor + size) < minWidth - 1 && x1 - cursor + 1 <= maxWidth + 2) size = x1 - cursor + 1;
    if (size < 3) { cursor += Math.max(size, 1); continue; }
    const roof = roofs[Math.floor(random() * roofs.length)];
    const wall = walls[Math.floor(random() * walls.length)];
    const a0 = cursor, a1 = cursor + size - 1;
    const frontY = facing === "s" ? y1 : y0;
    for (let y = y0; y <= y1; y++) for (let x = a0; x <= a1; x++) c.set(x, y, (x + y) % 5 === 0 ? roof[1] : roof[0]);
    for (let x = a0; x <= a1; x++) c.set(x, facing === "s" ? y0 : y1, "parapet");
    const doorOffset = 1 + Math.floor(random() * Math.max(1, size - 2));
    for (let x = a0; x <= a1; x++) {
      const local = x - a0;
      if (local === doorOffset && random() < doorRate) { c.set(x, frontY, door); doors.push([x, frontY, facing]); }
      else if (front) c.set(x, frontY, front[Math.floor(random() * front.length)]);
      else c.set(x, frontY, local % 2 === 1 && random() < 0.85 ? windows : wall);
    }
    cursor = a1 + 1;
  }
  return doors;
}
