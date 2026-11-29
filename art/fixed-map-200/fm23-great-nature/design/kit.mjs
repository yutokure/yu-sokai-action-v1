// FM-23 Great Nature — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one pack: rock that is stratified in horizontal bands,
// water in three temperatures (white falling water, clear shallows, deep blue),
// living green in a dozen tones, and light — every map is lit by something natural
// (spray, a shaft of sun, lava, a sunrise, a low sun on a lake).
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core objects / decorations. The kit
// owns no game rules; every map still goes through the shared layout compiler,
// the production MOD 3.0 validator and the review analysis in build-fm23.mjs.
//
// Authoring rules this kit relies on (learnt from the renderer):
//  * the renderer outlines every change of WALL material, so a large natural surface
//    (a cliff face, a waterfall, a canopy) keeps ONE material and varies only the tint;
//  * deep water, lava and canopy are walls (they block), shallow water and sand are floors;
//  * the camera shows about 27 x 15 cells, so a "giant" landmark is built as a mass of
//    wall tiles several cells thick and announced by a light before it is in view.
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";
import { MATERIAL_COLORS } from "./material-colors.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm23",
  name: "Fixed Map 200 FM23 — Great Nature",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-23 Great Nature theme pack: ten authored fixed-tile maps whose landmarks are nature itself — a colossal waterfall, a river gorge, a primeval forest, an alpine summit, a volcano crater, a lone tree on the grassland, a huge lake, a wetland, a red-rock canyon and a sea cliff.",
  features: ["core-procedural-assets-v1"]
});

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const palette = value => ({ palette: value });

// ------------------------------------------------------------------ colour
// The renderer multiplies the atlas tile by `tint` after scaling its saturation and value
// (src/core-visuals/appearance.js transformColor), and most Standard Tiles art is dark
// (wall-cliff-rock averages #534f49). A token therefore names the colour it should END UP as;
// `look` derives the tint / hsv pair that lands on it from the measured tile colour
// (material-colors.mjs), keeping `sat` of the tile's own saturation and as much of its
// texture as the brightness budget allows.
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function rgbToHsv([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255, max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max };
}
function hsvToRgb({ h, s, v }) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m].map(value => Math.round(value * 255));
}
export function look(material, target, { sat = 0.35, tex = 0.88, maxBoost = 2 } = {}) {
  const key = material.replace(/^(surface|wall)-/, (match, kind) => `${kind}:`);
  const row = MATERIAL_COLORS[key];
  if (!row) throw new Error(`no measured colour for ${material}`);
  const base = rgbToHsv(row.rgb);
  const boost = Math.min(maxBoost, Math.max(0.5, tex / Math.max(0.05, row.value)));
  const source = hsvToRgb({ h: base.h, s: base.s * sat, v: Math.min(1, row.value * boost) });
  const goal = hexToRgb(target);
  const tint = goal.map((channel, i) => Math.max(0, Math.min(255, Math.round(source[i] ? (channel * 255) / source[i] : 255))));
  return { tint: `#${tint.map(value => value.toString(16).padStart(2, "0")).join("")}`, hsv: { hue: 0, saturation: +sat.toFixed(3), value: +boost.toFixed(3) } };
}

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψωабвгдежзийклмнопрстуфхцчшщыэюя"];
const takeChar = (pool, used) => {
  for (const ch of pool) if (!used.has(ch)) return ch;
  throw new Error("legend character pool exhausted");
};

// Register the shared vocabulary on a canvas and return the registration helpers.
// Legend characters are assigned automatically; maps address everything by name and may
// register their own extra tokens with the returned f / w / o / d.
export function natureKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const names = new Set();
  const unique = name => { if (names.has(name)) throw new Error(`duplicate kit name ${name}`); names.add(name); return name; };
  // appearance: { tint: "#target", sat?, tex? } is resolved with `look`; { raw: {...} } is passed through unchanged
  const resolve = (material, appearance) => (appearance?.raw ? appearance.raw : appearance?.tint ? look(material, appearance.tint, { sat: appearance.sat, tex: appearance.tex }) : appearance);
  const f = (name, material, appearance) => c.floor(unique(name), take(usedTerrain), STD, material, resolve(material, appearance));
  const w = (name, material, appearance) => c.wall(unique(name), take(usedTerrain), STD, material, resolve(material, appearance));
  const o = (name, asset, options) => c.object(unique(`o:${name}`).slice(2), take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(unique(`d:${name}`).slice(2), take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  // living green
  f("grass", "surface-grass", { tint: "#7cc04e" });
  f("grassLight", "surface-grass", { tint: "#a8dc6a" });
  f("grassBright", "surface-grass", { tint: "#c4e878" });
  f("grassDeep", "surface-grass", { tint: "#4c8c3a" });
  f("grassDry", "surface-grass", { tint: "#cdc46a" });
  f("grassGold", "surface-grass", { tint: "#e4c860" });
  f("meadow", "surface-grass", { tint: "#b0d060" });
  f("moss", "surface-moss", { tint: "#7aa456" });
  f("mossDeep", "surface-moss", { tint: "#4c7e44" });
  f("mossWet", "surface-moss", { tint: "#3c8a68" });
  f("forest", "surface-forest-floor", { tint: "#6a5a38" });
  f("forestDark", "surface-forest-floor", { tint: "#3a3020" });
  f("forestLit", "surface-forest-floor", { tint: "#d6b45c" });
  f("litter", "surface-forest-floor", { tint: "#a8742c" });
  f("denseFloor", "surface-dense-forest", { tint: "#46803a" });
  f("denseFloorDark", "surface-dense-forest", { tint: "#2c5c2c" });
  // earth
  f("dirt", "surface-dirt", { tint: "#a8845a" });
  f("dirtDark", "surface-dirt", { tint: "#6e5238" });
  f("dirtRed", "surface-dirt", { tint: "#b8603c" });
  f("trail", "surface-trail", { tint: "#c4a26c" });
  f("trailPale", "surface-trail", { tint: "#e0c890" });
  f("mud", "surface-mud", { tint: "#7a6244" });
  f("mudDark", "surface-mud", { tint: "#4a3c2c" });
  f("mudGreen", "surface-mud", { tint: "#5c6a3c" });
  f("gravel", "surface-gravel", { tint: "#b4ac9c" });
  f("gravelWarm", "surface-gravel", { tint: "#c8a888" });
  f("gravelRed", "surface-gravel", { tint: "#c88060" });
  f("barren", "surface-barren-ground", { tint: "#b09470" });
  f("barrenRed", "surface-barren-ground", { tint: "#c06a44" });
  f("barrenRedLight", "surface-barren-ground", { tint: "#e08a58" });
  f("barrenRedDeep", "surface-barren-ground", { tint: "#8a4430" });
  // rock
  f("rock", "surface-rough-rock", { tint: "#9a968e" });
  f("rockLight", "surface-rough-rock", { tint: "#c4c0b4" });
  f("rockWarm", "surface-rough-rock", { tint: "#b49a7a" });
  f("rockDark", "surface-rough-rock", { tint: "#5e5a58" });
  f("rockRed", "surface-rough-rock", { tint: "#b8664a" });
  f("ledge", "surface-cliff", { tint: "#b8a888" });
  f("ledgeLight", "surface-cliff", { tint: "#dcd0b4" });
  f("ledgeRed", "surface-cliff", { tint: "#d0805c" });
  f("ledgeDark", "surface-cliff", { tint: "#78706a" });
  f("wetRock", "surface-cliff", { tint: "#a4b4bc" });
  f("wetRockDark", "surface-cliff", { tint: "#7a8c98" });
  f("wetRockLight", "surface-cliff", { tint: "#ccd8dc" });
  // sand
  f("sand", "surface-sand", { tint: "#ecd49c" });
  f("sandPale", "surface-sand", { tint: "#f6e8c0" });
  f("sandWet", "surface-sand", { tint: "#b49a6e" });
  f("sandRed", "surface-sand", { tint: "#e0a070" });
  // water that can be waded
  f("shallow", "surface-shallow-water", { tint: "#78d8e0" });
  f("shallowClear", "surface-shallow-water", { tint: "#a8ecec" });
  f("shallowDeep", "surface-shallow-water", { tint: "#3cb0bc" });
  f("shallowBlue", "surface-shallow-water", { tint: "#58a8d8" });
  f("shallowMurk", "surface-shallow-water", { tint: "#6a9a7c" });
  f("shallowTea", "surface-shallow-water", { tint: "#8c8a58" });
  f("swamp", "surface-swamp", { tint: "#58704a" });
  f("swampDark", "surface-swamp", { tint: "#364c36" });
  f("bank", "surface-riverbank", { tint: "#8aa05e" });
  f("bankPale", "surface-riverbank", { tint: "#b4b88a" });
  f("riverFloor", "surface-river", { tint: "#5aa8d8" });
  // snow and ice
  f("snow", "surface-snow", { tint: "#f2f6fc" });
  f("snowBlue", "surface-snow", { tint: "#cdddf0" });
  f("snowShade", "surface-snow", { tint: "#9eb0cc" });
  f("ice", "surface-ice", { tint: "#aee4f0" });
  f("iceDeep", "surface-ice", { tint: "#6cb4d4" });
  // volcanic
  f("ash", "surface-ash", { tint: "#a49e9e" });
  f("ashDark", "surface-ash", { tint: "#6a6466" });
  f("ashPale", "surface-ash", { tint: "#d0c8c8" });
  f("basalt", "surface-rough-rock", { tint: "#6a5c62" });
  f("basaltWarm", "surface-rough-rock", { tint: "#9a5e4c" });
  f("ember", "surface-barren-ground", { tint: "#c86a3c" });
  f("sulfur", "surface-barren-ground", { tint: "#d4be3c" });
  f("obsidian", "surface-polished-stone", { tint: "#2c2a38" });

  // ------------------------------------------------------------------ walls
  // cliff rock, one material, many tints: strata are painted as bands of tint
  w("cliffTan", "wall-cliff-rock", { tint: "#c8b088" });
  w("cliffCream", "wall-cliff-rock", { tint: "#e4d6b0" });
  w("cliffWarm", "wall-cliff-rock", { tint: "#b88c64" });
  w("cliffShade", "wall-cliff-rock", { tint: "#7c6652" });
  w("cliffGrey", "wall-cliff-rock", { tint: "#9a9690" });
  w("cliffGreyLight", "wall-cliff-rock", { tint: "#c4c2ba" });
  w("cliffGreyDark", "wall-cliff-rock", { tint: "#5c5a5c" });
  w("cliffGreyDeep", "wall-cliff-rock", { tint: "#3a383c" });
  w("cliffMoss", "wall-cliff-rock", { tint: "#7c9a5c" });
  w("cliffRed", "wall-cliff-rock", { tint: "#c4603a" });
  w("cliffRedLight", "wall-cliff-rock", { tint: "#e48a5c" });
  w("cliffRedCream", "wall-cliff-rock", { tint: "#ecc49a" });
  w("cliffRedDark", "wall-cliff-rock", { tint: "#8a3e2c" });
  w("cliffRedDeep", "wall-cliff-rock", { tint: "#5e2a22" });
  w("cliffChalk", "wall-cliff-rock", { tint: "#f0eee4" });
  w("cliffSea", "wall-cliff-rock", { tint: "#a49c8c" });
  w("cliffSeaDark", "wall-cliff-rock", { tint: "#5e5a58" });
  w("cave", "wall-cave-rock", { tint: "#6a5a4a" });
  w("caveDeep", "wall-cave-rock", { tint: "#2e2824" });
  w("earth", "wall-earth-bank", { tint: "#8a6a46" });
  w("earthDark", "wall-earth-bank", { tint: "#5a4430" });
  w("earthRed", "wall-earth-bank", { tint: "#a8583a" });
  w("stone", "wall-stone", { tint: "#a8a49a" });
  w("stoneDark", "wall-stone", { tint: "#5a5650" });
  w("boulder", "surface-rough-rock-as-wall", { tint: "#9a968c" });
  w("boulderDark", "surface-rough-rock-as-wall", { tint: "#5c5854" });
  // mesa sandstone (red country)
  w("mesaRed", "wall-sandstone", { tint: "#c4603a" });
  w("mesaOrange", "wall-sandstone", { tint: "#e0883e" });
  w("mesaCream", "wall-sandstone", { tint: "#ecd0a0" });
  w("mesaRose", "wall-sandstone", { tint: "#d4806c" });
  w("mesaDeep", "wall-sandstone", { tint: "#92402c" });
  w("mesaShade", "wall-sandstone", { tint: "#64302a" });
  w("mesaViolet", "wall-sandstone", { tint: "#7a4a5a" });
  // bark and roots
  w("bark", "wall-root", { tint: "#8a6030" });
  w("barkLight", "wall-root", { tint: "#c8a062" });
  w("barkDark", "wall-root", { tint: "#3a2414" });
  w("barkMoss", "wall-root", { tint: "#6a7a3c" });
  w("barkGrey", "wall-root", { tint: "#8a7c6c" });
  w("barkBirch", "wall-root", { tint: "#f2ead4" });
  // the broken end of a great trunk: smooth earth-coloured bands so concentric growth rings read (the bark tiles are too busy for that)
  w("ringBirch", "surface-dirt-as-wall", { tint: "#e6cf9a", sat: 0.34 });
  w("ringLight", "surface-dirt-as-wall", { tint: "#d4a468", sat: 0.4 });
  w("ringMid", "surface-dirt-as-wall", { tint: "#a8743c", sat: 0.4 });
  w("ringDark", "surface-dirt-as-wall", { tint: "#4e2e16", sat: 0.4 });
  // canopy: dense forest as a wall, tinted from sunlit to nearly black
  w("canopy", "surface-dense-forest-as-wall", { tint: "#4a8a34" });
  w("canopyLight", "surface-dense-forest-as-wall", { tint: "#78b44a" });
  w("canopyBright", "surface-dense-forest-as-wall", { tint: "#a4d85c" });
  w("canopyDeep", "surface-dense-forest-as-wall", { tint: "#2c5c26" });
  w("canopyDark", "surface-dense-forest-as-wall", { tint: "#1c3c1c" });
  w("canopyGold", "surface-dense-forest-as-wall", { tint: "#b8b440" });
  w("canopyBlossom", "surface-dense-forest-as-wall", { tint: "#e49ab8" });
  w("hedge", "surface-grass-as-wall", { tint: "#5e9c48" });
  w("reedWall", "surface-moss-as-wall", { tint: "#8aa458" });
  w("reedWallDeep", "surface-moss-as-wall", { tint: "#58783c" });
  // water as barrier: one material per body, tint carries depth
  w("deep", "surface-deep-water-as-wall", { tint: "#2e72a4" });
  w("deeper", "surface-deep-water-as-wall", { tint: "#1c4a7c" });
  w("deepest", "surface-deep-water-as-wall", { tint: "#12305c" });
  w("deepTeal", "surface-deep-water-as-wall", { tint: "#2a8c9c" });
  w("deepGreen", "surface-deep-water-as-wall", { tint: "#2a7a6a" });
  w("deepSky", "surface-deep-water-as-wall", { tint: "#5aaede" });
  w("deepGlint", "surface-deep-water-as-wall", { tint: "#9adaf0" });
  w("deepMurk", "surface-deep-water-as-wall", { tint: "#4c6e52" });
  w("deepSea", "surface-deep-water-as-wall", { tint: "#1e5c8c" });
  w("deepSeaPale", "surface-deep-water-as-wall", { tint: "#3a9cc4" });
  w("deepSeaFoam", "surface-deep-water-as-wall", { tint: "#d4f0f8" });
  // falling water: white to blue, all one material so the curtain has no outlines inside it
  w("fall", "surface-river-as-wall", { tint: "#ecf8ff", sat: 0.12 });
  w("fallPale", "surface-river-as-wall", { tint: "#a4d2f4", sat: 0.4 });
  w("fallBlue", "surface-river-as-wall", { tint: "#4a98e2", sat: 0.6 });
  w("fallMid", "surface-river-as-wall", { tint: "#2266b6", sat: 0.6 });
  w("fallDeep", "surface-river-as-wall", { tint: "#1c54a0", sat: 0.6 });
  w("riverBlue", "surface-river-as-wall", { tint: "#3a88c8", sat: 0.6 });
  w("riverDeep", "surface-river-as-wall", { tint: "#1e5496", sat: 0.6 });
  w("swampWall", "surface-swamp-as-wall", { tint: "#4a6240" });
  w("swampWallDark", "surface-swamp-as-wall", { tint: "#2c3e2c" });
  // snow, ice, cloud
  w("snowWall", "surface-snow-as-wall", { tint: "#f4f8fe" });
  w("snowWallBlue", "surface-snow-as-wall", { tint: "#cddff2" });
  w("snowWallShade", "surface-snow-as-wall", { tint: "#8ea4c8" });
  w("snowWallDeep", "surface-snow-as-wall", { tint: "#5c74a0" });
  w("cloud", "surface-snow-as-wall", { tint: "#f8f0fa", sat: 0.4 });
  w("cloudPink", "surface-snow-as-wall", { tint: "#f2a8c4", sat: 0.5 });
  w("cloudRose", "surface-snow-as-wall", { tint: "#e890b4", sat: 0.5 });
  w("cloudGold", "surface-snow-as-wall", { tint: "#ffd690", sat: 0.5 });
  w("cloudLav", "surface-snow-as-wall", { tint: "#b4b0e6", sat: 0.5 });
  w("cloudShade", "surface-snow-as-wall", { tint: "#8c8cc8", sat: 0.5 });
  w("iceWall", "wall-ice", { tint: "#bfe6f4" });
  w("iceWallDeep", "wall-ice", { tint: "#6cb0d0" });
  // fire
  w("lava", "surface-lava-as-wall", { tint: "#e8581c" });
  w("lavaHot", "surface-lava-as-wall", { tint: "#ffb830" });
  w("lavaWhite", "surface-lava-as-wall", { tint: "#fff0a0" });
  w("lavaCrust", "surface-lava-as-wall", { tint: "#8a2c18" });
  w("lavaDark", "surface-lava-as-wall", { tint: "#4a1a14" });
  w("volcano", "wall-volcanic", { tint: "#5a4046" });
  w("volcanoRed", "wall-volcanic", { tint: "#8a4034" });
  w("volcanoDark", "wall-volcanic", { tint: "#2c2226" });
  w("volcanoAsh", "wall-volcanic", { tint: "#7a7276" });
  w("ashWall", "surface-ash-as-wall", { tint: "#8a8486" });
  w("ashWallDark", "surface-ash-as-wall", { tint: "#4a4446" });
  w("ashWallPale", "surface-ash-as-wall", { tint: "#c0b8b8" });
  w("steamWall", "surface-snow-as-wall", { tint: "#e6e2e4" });
  // far country seen as bands: sky, haze and rolling hills (one material per band family keeps their edges soft)
  w("skyBlue", "surface-snow-as-wall", { tint: "#b8daf4", sat: 0.3 });
  w("skyPale", "surface-snow-as-wall", { tint: "#e2f0fa", sat: 0.2 });
  w("skyGold", "surface-snow-as-wall", { tint: "#fbe8c0", sat: 0.3 });
  w("hillNear", "surface-grass-as-wall", { tint: "#5a9646", sat: 0.5 });
  w("hillMid", "surface-grass-as-wall", { tint: "#78ac5a", sat: 0.5 });
  w("hillFar", "surface-grass-as-wall", { tint: "#98c07c", sat: 0.45 });
  w("hillHaze", "surface-grass-as-wall", { tint: "#bcd4a8", sat: 0.4 });
  w("hillBlue", "surface-grass-as-wall", { tint: "#a8c4c0", sat: 0.35 });
  // the dark that frames a view
  w("night", "wall-cave-rock", { tint: "#201a22" });

  // ---------------------------------------------------------------- objects
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("broadleaf", "core:obstacle-broadleaf-tree", { body: "#4a8c3c", leaf: "#427e36", stem: "#6a4c34" });
  tree("broadleafLight", "core:obstacle-broadleaf-tree", { body: "#7cbc4a", leaf: "#6cb040", stem: "#7a5a3c" });
  tree("broadleafDeep", "core:obstacle-broadleaf-tree", { body: "#2e6a30", leaf: "#285e2c", stem: "#4e3828" });
  tree("broadleafGold", "core:obstacle-broadleaf-tree", { body: "#c4a43c", leaf: "#b89830", stem: "#6a4c34" });
  tree("broadleafRed", "core:obstacle-broadleaf-tree", { body: "#c2602e", leaf: "#b4562a", stem: "#6a4430" });
  tree("conifer", "core:obstacle-conifer-tree", { body: "#2c6040", leaf: "#2c6040", stem: "#4a3a2a" });
  tree("coniferDeep", "core:obstacle-conifer-tree", { body: "#1c4430", leaf: "#1c4430", stem: "#3a2c20" });
  tree("coniferSnow", "core:obstacle-conifer-tree", { body: "#c8d8e0", leaf: "#b4cad0", stem: "#4a3a2a" });
  tree("willow", "core:obstacle-willow-tree", { body: "#7ca464", leaf: "#7ca464", stem: "#5e4a34" });
  tree("willowDeep", "core:obstacle-willow-tree", { body: "#4e7a4c", leaf: "#4e7a4c", stem: "#4a3a2a" });
  tree("baobab", "core:obstacle-baobab-tree", { body: "#4a8040", leaf: "#427438", stem: "#7a5c40" });
  tree("baobabGold", "core:obstacle-baobab-tree", { body: "#d4b448", leaf: "#c8a83c", stem: "#8a6a44" });
  tree("baobabDeep", "core:obstacle-baobab-tree", { body: "#2e6034", leaf: "#285430", stem: "#5e4630" });
  tree("palm", "core:obstacle-palm-tree", { body: "#5aa048", leaf: "#4c9440", stem: "#8a6a44" });
  tree("bamboo", "core:obstacle-bamboo-grove", { body: "#7cb458", leaf: "#6ca84c", stem: "#b0c470" });
  tree("mangrove", "core:obstacle-mangrove-tree", { body: "#4a7a44", leaf: "#3e6c3c", stem: "#6a5036" });
  tree("mangroveDead", "core:obstacle-mangrove-tree", { body: "#8a8260", leaf: "#7a7258", stem: "#5a4630" });
  o("cypress", "core:obstacle-cypress-cluster", { appearance: palette({ body: "#4a6e4c", surface: "#6a8e60", trim: "#5a4630" }) });
  tree("thorn", "core:obstacle-thorn-thicket", { body: "#5c7a3c", leaf: "#5c7a3c", stem: "#5e4630" });
  tree("thornDry", "core:obstacle-thorn-thicket", { body: "#a89a5a", leaf: "#a89a5a", stem: "#7a6a44" });
  tree("stump", "core:obstacle-giant-stump", { body: "#8a6a44", stem: "#6a5034", leaf: "#5c8a3c" });
  tree("stumpMoss", "core:obstacle-giant-stump", { body: "#7a7040", stem: "#5a4a30", leaf: "#4c7e3c" });
  tree("stumpDead", "core:obstacle-giant-stump", { body: "#8a8272", stem: "#6a5e50", leaf: "#8a8272" });
  tree("log", "core:obstacle-fallen-log", { body: "#7a5a3a", stem: "#5a4430", leaf: "#5a8a3c" });
  tree("logMoss", "core:obstacle-fallen-log", { body: "#6a6a3c", stem: "#4a4a2c", leaf: "#4c7e3c" });
  tree("logPale", "core:obstacle-fallen-log", { body: "#b4a890", stem: "#8a7e68", leaf: "#8a8e5c" });
  tree("roots", "core:obstacle-root-cluster", { body: "#6a4c30", stem: "#4a3624", leaf: "#4c7a3c" });
  o("mushroom", "core:obstacle-giant-mushroom", { appearance: palette({ body: "#d4743c", leaf: "#c8502c", stem: "#f0e0c0", petal: "#f4b080", flowerCenter: "#f6e8c0" }) });
  o("mushroomPale", "core:obstacle-giant-mushroom", { appearance: palette({ body: "#d8c8a0", leaf: "#c8b480", stem: "#f6f0e0", petal: "#ece0bc", flowerCenter: "#fffaf0" }) });
  o("lily", "core:obstacle-giant-lily", { appearance: palette({ body: "#4a9c50", leaf: "#3e8c48", stem: "#6aa860", petal: "#f4b8d0", flowerCenter: "#f6e060" }) });
  o("lilyWhite", "core:obstacle-giant-lily", { appearance: palette({ body: "#5aa858", leaf: "#4a9850", stem: "#7ab868", petal: "#fcf4f0", flowerCenter: "#f6d860" }) });
  const rockPal = (body, surface, trim) => palette({ body, surface, trim });
  o("rockGrey", "core:obstacle-tide-pool-rock", { appearance: rockPal("#8a8780", "#a8a59c", "#5a5852") });
  o("rockWarmObj", "core:obstacle-tide-pool-rock", { appearance: rockPal("#a08868", "#bca482", "#6a563e") });
  o("rockRedObj", "core:obstacle-tide-pool-rock", { appearance: rockPal("#b4603e", "#d0825c", "#7a3c28") });
  o("rockDarkObj", "core:obstacle-tide-pool-rock", { appearance: rockPal("#4c484a", "#6a6668", "#2c2a2c") });
  o("rockSea", "core:obstacle-tide-pool-rock", { appearance: rockPal("#6a6860", "#8c8a80", "#42403a") });
  o("boulderGrey", "core:obstacle-glacier-boulder", { appearance: rockPal("#8e8c88", "#b0aea8", "#5a5856") });
  o("boulderSnow", "core:obstacle-glacier-boulder", { appearance: rockPal("#d4e2ee", "#f0f6fc", "#8ea4c0") });
  o("boulderRed", "core:obstacle-glacier-boulder", { appearance: rockPal("#b4603e", "#d0825c", "#7a3c28") });
  o("boulderMoss", "core:obstacle-glacier-boulder", { appearance: rockPal("#7a8a5c", "#98a876", "#4a5a3a") });
  o("spire", "core:obstacle-desert-rock-spire", { appearance: rockPal("#a89678", "#c4b296", "#6a5a44") });
  o("spireRed", "core:obstacle-desert-rock-spire", { appearance: rockPal("#c0623c", "#dc8458", "#7e3e2a") });
  o("spireRose", "core:obstacle-desert-rock-spire", { appearance: rockPal("#c88a70", "#dca288", "#8a5a48") });
  o("spireGrey", "core:obstacle-desert-rock-spire", { appearance: rockPal("#8a8884", "#aaa8a2", "#54524e") });
  o("pillarRed", "core:obstacle-sandstone-pillar", { appearance: rockPal("#c0623c", "#dc8458", "#7e3e2a") });
  o("pillarCream", "core:obstacle-sandstone-pillar", { appearance: rockPal("#e0c090", "#f0d6a8", "#9a7a50") });
  o("basalt", "core:obstacle-basalt-spire");
  o("basaltRed", "core:obstacle-basalt-spire", { appearance: rockPal("#6a3a34", "#8a4c42", "#3a201e") });
  o("lavaVent", "core:obstacle-lava-vent");
  o("obsidian", "core:obstacle-obsidian-cluster");
  o("iceSpire", "core:obstacle-ice-spire");
  o("crystal", "core:obstacle-crystal-cluster", { appearance: palette({ body: "#9ad8f0", surface: "#d0f0fc", trim: "#5a9cc0", emissive: "#e0fbff" }) });
  o("shell", "core:obstacle-giant-shell", { appearance: palette({ body: "#e8d8c0", surface: "#f4e8d4", trim: "#b89c78" }) });
  o("driftwood", "core:obstacle-driftwood-pile", { appearance: palette({ body: "#9a8a6c", surface: "#b4a488", trim: "#6a5a40" }) });
  o("cactus", "core:obstacle-saguaro-cactus");
  o("cactusRound", "core:obstacle-round-cactus");
  o("standingStone", "core:obstacle-standing-stone");
  o("hedgeBlock", "core:obstacle-hedge-block", { appearance: palette({ body: "#4a8a3c", leaf: "#3e7c34", stem: "#5e4a34" }) });
  o("ribcage", "core:obstacle-fossil-ribcage");

  // ------------------------------------------------------------ decorations
  const decos = {
    // green things
    tuft: "grass-tuft", tall: "tall-grass", clover: "clover-patch", fern: "fern", mossPatch: "moss-patch", ivy: "ivy-sprig", vine: "vine-runner", hangVine: "hanging-vine",
    leaves: "leaf-litter", sapling: "sapling", bush: "small-bush", wildflower: "wildflower-cluster", flower: "flower", daisy: "daisy", tulip: "tulip", sunflower: "sunflower",
    seedling: "seedling", rootSprout: "root-sprout", lichen: "lichen-patch", bramble: "bramble-sprig", berry: "berry-cluster", herbs: "herb-clump", shroom: "small-mushroom",
    slenderTree: "slender-tree", conifer: "tiered-conifer", fairyRing: "fairy-ring",
    // dry and rocky
    pebbles: "pebble-cluster", desertGrass: "desert-grass", sprout: "cactus-sprout", tumbleweed: "tumbleweed", bones: "bone-fragments", shellFossil: "shell-fossil", salt: "salt-crystals",
    ash: "ash-pile", ember: "ember-fissure", glass: "obsidian-shards", vent: "steam-vent", sulfur: "sulfur-deposit", bomb: "volcanic-bomb", feather: "feather-scatter",
    // snow and ice
    drift: "snow-drift", iceCrystal: "ice-crystals", rime: "frost-rime",
    // water
    reed: "reed-clump", cattail: "cattail", lilyPad: "lily-pad", duckweed: "duckweed", mudBubbles: "mud-bubbles", mangroveShoot: "mangrove-shoot", lotus: "lotus", waterLily: "water-lily",
    seashell: "seashell-scatter", starfish: "starfish", beachGrass: "beachgrass", seaweed: "seaweed", kelp: "kelp-sprig", coralSprig: "coral-sprig", sponge: "sponge", barnacles: "barnacles", pearl: "pearl-shell", foam: "tide-foam",
    // light and air
    crystal: "small-crystal", cloud: "cloud-wisp", aurora: "aurora-ribbon", prism: "prism-shard", spark: "mana-spark", wisp: "ghost-wisp", stardust: "stardust"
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

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(Math.round(x), Math.round(y), 14); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting.
export function makeScene({ id, name, description, theme = "core:scene-verdant-forest", palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#4a6a3a", secondary: "#8aa65a", line: "#f0f4d8", accent: "#3cb4c4", emissive: "#fff6c0", outline: "#1c2a18",
  body: "#8aa070", surface: "#d4dcb0", trim: "#5a4a30", metal: "#8e8c84", fabric: "#c0603c", detail: "#c8d8a0",
  leaf: "#4a9a48", stem: "#7a5a3a", petal: "#f0a8b8", light: "#fff4c8"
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
  // binary heap keeps long routes on 6000-cell maps fast
  const heap = [[0, start]];
  const push = item => { heap.push(item); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  cost[start] = 0;
  while (heap.length) {
    const [value, cell] = pop();
    if (value > cost[cell]) continue;
    if (cell === goal) break;
    const x = cell % c.width, y = Math.floor(cell / c.width);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (!c.inside(nx, ny)) continue;
      const next = ny * c.width + nx;
      if (blocked[next]) continue;
      const step = 1 + Math.max(0, wide - Math.min(wide, clearance[next])) * 1.5;
      if (cost[cell] + step < cost[next]) { cost[next] = cost[cell] + step; previous[next] = cell; push([cost[next], next]); }
    }
  }
  if (previous[goal] === -1 && start !== goal) {
    if (process.env.FM23_ASCII) console.log(c.ascii());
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
  if (process.env.FM23_ASCII === id || process.env.FM23_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM23_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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

// Elliptical test for painting and scattering regions.
export const inEllipse = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;

// Chebyshev-ish (8-neighbour, weight 1) distance of every cell to the nearest passable cell.
export function floorDistance(c) {
  const dist = new Int32Array(c.width * c.height).fill(-1);
  const queue = [];
  for (let i = 0; i < dist.length; i++) if (c.terrain[i] && !c.isWall(c.terrain[i])) { dist[i] = 0; queue.push(i); }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const cell = queue[cursor], x = cell % c.width, y = Math.floor(cell / c.width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((!dx && !dy) || !c.inside(nx, ny)) continue;
      const next = ny * c.width + nx;
      if (dist[next] >= 0) continue;
      dist[next] = dist[cell] + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Repaint every cell still holding the placeholder token `base` according to its distance
// from the nearest passable cell: `bands` is [[maxDistance, tokenOrFn], ...] in ascending order,
// with a noise wobble so strata are not ruler-straight. Used for cliffs seen in elevation.
export function bandWalls(c, base, bands, { wobble = 2.2, scale = 6, seed = 1, last = null } = {}) {
  const dist = floorDistance(c), baseChar = c.tok(base), noise = makeNoise(seed);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = y * c.width + x;
    if (c.terrain[i] !== baseChar) continue;
    const d = dist[i] + (noise(x, y, scale, 2) - 0.5) * 2 * wobble;
    let pick = last;
    for (const [limit, token] of bands) if (d <= limit) { pick = token; break; }
    if (pick) c.set(x, y, typeof pick === "function" ? pick(x, y, d) : pick);
  }
}

// Nearest free cell to (x, y) whose terrain is one of `names` (e.g. a start on grass, not in the stream).
export function nearOn(c, x, y, names, maxRadius = 16) {
  const chars = new Set(names.map(name => c.tok(name)));
  for (let radius = 0; radius <= maxRadius; radius++) for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
    const cx = Math.round(x) + dx, cy = Math.round(y) + dy;
    if (!c.interior(cx, cy) || !chars.has(c.get(cx, cy)) || c.occupied.has(c.index(cx, cy))) continue;
    return { x: cx, y: cy };
  }
  throw new Error(`no ${names.join("/")} cell near ${x},${y}`);
}

// Keep every review anchor (and the cell around it) free of blocking objects.
export function reserveAnchors(c, anchors, halfWidth = 1) {
  for (const anchor of anchors) c.reservePath([[anchor.x, anchor.y], [anchor.x, anchor.y]], halfWidth);
}

// Like placeAll, but a landmark-sized prop that does not fit exactly where it was wished is placed at the
// nearest legal cell within `radius` (deterministic ring search) instead of being dropped.
export function placeNear(c, rows, radius = 3) {
  c.misses ||= [];
  for (const [name, x, y] of rows) {
    let placed = false;
    for (let r = 0; r <= radius && !placed; r++) for (let dy = -r; dy <= r && !placed; dy++) for (let dx = -r; dx <= r && !placed; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      placed = c.put(name, Math.round(x) + dx, Math.round(y) + dy);
    }
    if (!placed) c.misses.push(`${name}@${x},${y}: no legal cell within ${radius}`);
  }
}
