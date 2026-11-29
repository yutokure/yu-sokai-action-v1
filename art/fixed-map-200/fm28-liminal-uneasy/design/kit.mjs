// FM-28 Liminal / Uneasy — shared design vocabulary.
//
// One place defines the pack's language so that ten very different places still read as one pack:
// ordinary public architecture (polished tile, carpet, lino, concrete, asphalt) lit by ONE kind of
// institutional light per map, with nobody in it. Absence is built from three things only:
//   * repetition   — identical bays, doors, columns, desks, lamps, repeated with a deliberate small deviation;
//   * light        — the scene's light pools are the composition (a lit island in a dark hall, a yellow tunnel,
//                    a green-white ward, a blue moon on a school floor, a warm window in a rainy street);
//   * emptiness    — wide floors with almost nothing on them, and a few objects placed with intent.
// Nothing here is horror: no blood, no bodies, no monsters, no jump-scare props.
//
// Everything refers to real asset IDs only: Standard Tiles materials (yu-standard-tiles:standard-materials)
// and Core objects / decorations. The kit owns no game rules; every map still goes through the shared
// layout compiler, the production MOD 3.0 validator and the review analysis in build-fm28.mjs.
//
// Authoring rules this kit relies on (learnt from the renderer, see art/fixed-map-200/fm28-liminal-uneasy/README.md):
//  * the renderer outlines every change of WALL material, so one large surface keeps ONE material and varies only the tint;
//  * deep water is a wall (it blocks), shallow water and tile are floors;
//  * the camera shows about 27 x 15 cells, so a "huge" space is read through repetition and the edge of the light.
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";
import { MATERIAL_COLORS } from "./material-colors.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm28",
  name: "Fixed Map 200 FM28 — Liminal / Uneasy",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-28 Liminal / Uneasy theme pack: ten authored fixed-tile maps of everyday public places with the people taken out — a night mall, a yellow underground passage, an empty hotel, a closed hospital, a school at night, a subway platform with a waiting train, an old municipal pool, a vast car park, an endless office and a suburb where only the rain falls.",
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
export function liminalKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const names = new Set();
  const unique = name => { if (names.has(name)) throw new Error(`duplicate kit name ${name}`); names.add(name); return name; };
  // appearance: { tint: "#target", sat?, tex? } is resolved with `look`; { raw: {...} } is passed through unchanged
  const resolve = (material, appearance) => (appearance?.raw ? appearance.raw : appearance?.tint ? look(material, appearance.tint, { sat: appearance.sat, tex: appearance.tex }) : appearance);
  const f = (name, material, appearance) => c.floor(unique(name), take(usedTerrain), STD, material, resolve(material, typeof appearance === "string" ? { tint: appearance } : appearance));
  const w = (name, material, appearance) => c.wall(unique(name), take(usedTerrain), STD, material, resolve(material, typeof appearance === "string" ? { tint: appearance } : appearance));
  const o = (name, asset, options) => c.object(unique(`o:${name}`).slice(2), take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(unique(`d:${name}`).slice(2), take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  // polished tile: a checker is always a pair a / aB
  const T = "surface-polished-stone";
  f("tileCream", T, "#ddd3bc"); f("tileCreamB", T, "#cbc1a8"); f("tileWarm", T, "#d6b896"); f("tileWarmB", T, "#c4a684");
  f("tileWhite", T, "#ece9e0"); f("tileWhiteB", T, "#d8d5cb"); f("tileGrey", T, "#aaaaa8"); f("tileGreyB", T, "#989896");
  f("tileDark", T, { tint: "#4c4a54", tex: 0.5 }); f("tileBlack", T, { tint: "#2c2a32", tex: 0.4 });
  f("tileMint", T, "#c4dcd0"); f("tileMintB", T, "#b0cabc"); f("tileGreen", T, "#9ebea6"); f("tileGreenB", T, "#8cae96");
  f("tileBlue", T, "#a6cad6"); f("tileBlueB", T, "#8cb6c6"); f("tileTeal", T, "#8cd0d2"); f("tileTealB", T, "#74bcc2"); f("tileAqua", T, "#c4eaea");
  f("tileYellow", T, "#cfc064"); f("tileYellowB", T, "#bdae52"); f("tileOlive", T, "#a4a45c"); f("tileOliveB", T, "#92924c");
  f("tilePeach", T, "#e4c4b0"); f("tilePeachB", T, "#d4b09c"); f("tileRose", T, "#dcb4b4");
  f("tactile", T, { tint: "#e6c628", tex: 0.7 });
  // concrete: floors of garages and plant rooms, and the soft base of every carpet
  const C = "surface-concrete";
  f("concrete", C, "#9e9e9a"); f("concreteB", C, "#90908c"); f("concreteDark", C, "#6e6e70"); f("concreteDeep", C, "#4c4c54"); f("concreteStain", C, "#7e7a74");
  f("concreteWet", C, "#5e626c"); f("concreteWetDeep", C, "#464a56");
  f("zoneRed", C, "#a8665a"); f("zoneBlue", C, "#5e7ea4"); f("zoneGreen", C, "#5e966a"); f("zoneOrange", C, "#b4864c"); f("zoneYellow", C, "#b4a64c"); f("zonePurple", C, "#80608c");
  f("carpetRed", C, "#7e2e36"); f("carpetRedB", C, "#6c262e"); f("carpetBlue", C, "#46597e"); f("carpetBlueB", C, "#3c4e72"); f("carpetGrey", C, "#727a8a"); f("carpetGreyB", C, "#666e7e");
  f("carpetGreyDark", C, "#555c6a"); f("carpetGreen", C, "#3e6c56"); f("carpetBrown", C, "#6c4c3a"); f("carpetTeal", C, "#3e7e82"); f("carpetPlum", C, "#5e3e5e");
  f("carpetBeige", C, "#baa88a"); f("carpetGold", C, "#a98640"); f("carpetNavy", C, "#2e3a5c"); f("carpetRose", C, "#9a5a64");
  f("lino", C, "#a8b498"); f("linoB", C, "#98a488"); f("linoGrey", C, "#9c9ea0"); f("linoBlue", C, "#7c94b0");
  // wood
  const WF = "surface-wood-floor";
  f("woodHoney", WF, "#c08a54"); f("woodDark", WF, "#6c442a"); f("woodMaple", WF, "#ecc890"); f("woodMapleB", WF, "#dcb478"); f("woodGrey", WF, "#8c7c6c"); f("woodRed", WF, "#a85e3e");
  f("woodLine", WF, { tint: "#f4efe0", tex: 0.9 }); f("woodLineBlue", WF, "#6e90c8"); f("woodLineRed", WF, "#c85a4a");
  // asphalt / pavement / paths
  const A = "surface-asphalt";
  f("asphalt", A, "#5c5e64"); f("asphaltWet", A, "#4e5a70"); f("asphaltWetDeep", A, "#3e4860"); f("asphaltLine", A, { tint: "#d8d4a2", tex: 0.9 }); f("asphaltLineY", A, { tint: "#dcb83a", tex: 0.9 });
  const P = "surface-paved-road";
  f("pave", P, "#8c909a"); f("paveWet", P, "#78849c"); f("paveWetB", P, "#6c7890"); f("curb", P, "#a2a6ae"); f("paveWarm", P, "#aa9a8a");
  f("brickPath", "surface-brick", "#9c6c5a"); f("brickPathWet", "surface-brick", "#5e4c52");
  f("metalFloor", "surface-metal-floor", "#8c949e"); f("metalFloorDark", "surface-metal-floor", "#5c646e"); f("trainFloor", "surface-metal-floor", "#a4acb4"); f("trainFloorB", "surface-metal-floor", "#98a0a8"); f("trainWarm", "surface-metal-floor", "#dccaa2"); f("trainWarmB", "surface-metal-floor", "#cdbb92");
  // ground
  f("lawn", "surface-grass", "#4a7a42"); f("lawnWet", "surface-grass", "#3a6642"); f("lawnDeep", "surface-grass", "#2c5036"); f("lawnDry", "surface-grass", "#8a9a4c");
  f("dirt", "surface-dirt", "#8a6c4e"); f("dirtWet", "surface-dirt", "#5a4a42"); f("gravel", "surface-gravel", "#8e8a86"); f("gravelWet", "surface-gravel", "#5c606a");
  // water you can wade: puddles in the rain, the shallow end
  f("puddle", "surface-shallow-water", "#46587a"); f("puddleLight", "surface-shallow-water", "#6a82a8"); f("poolShallow", "surface-shallow-water", "#5ad2d6"); f("poolShallowPale", "surface-shallow-water", "#9ae6e6");

  // ------------------------------------------------------------------ walls
  const WC = "wall-concrete";
  w("wConcrete", WC, "#8e8e8a"); w("wConcreteLight", WC, "#b8b8b0"); w("wConcreteDark", WC, "#58585e"); w("wConcreteDeep", WC, "#30303a"); w("wVoid", WC, { tint: "#1c1c26", tex: 0.4 });
  w("wCream", WC, "#d8d1b6"); w("wMint", WC, "#aac8ba"); w("wPale", WC, "#d2d5cf"); w("wBlue", WC, "#7e94b2"); w("wYellow", WC, "#b4a646"); w("wGreen", WC, "#7ea28c");
  w("wPink", WC, "#d6b2a6"); w("wNavy", WC, "#303e5e"); w("wTeal", WC, "#7cbcc0"); w("wMustard", WC, "#a8982e"); w("wOlive", WC, "#8a8a4c"); w("wRose", WC, "#b08088");
  const WB = "wall-brick";
  w("wBrick", WB, "#a8664e"); w("wBrickDark", WB, "#6c403a"); w("wBrickCream", WB, "#d8c4a2"); w("wBrickGrey", WB, "#80807e"); w("wBrickWhite", WB, "#dad6ce"); w("wBrickRed", WB, "#8e4a40"); w("wBrickDeep", WB, "#4c3036");
  const WW = "wall-wood";
  w("wWood", WW, "#7c5232"); w("wWoodDark", WW, "#4c301e"); w("wWoodLight", WW, "#b68c5a"); w("wWoodPanel", WW, "#6e3e2e"); w("wWoodGrey", WW, "#7a6e64");
  const WM = "wall-metal";
  w("wMetal", WM, "#8c949e"); w("wMetalLight", WM, "#c2cad2"); w("wMetalDark", WM, "#4c525a"); w("wMetalBlue", WM, "#5c7ca2"); w("wMetalGreen", WM, "#4c7a66");
  w("wMetalRed", WM, "#a2524a"); w("wMetalYellow", WM, "#b2a23a"); w("wMetalWhite", WM, "#e2e6ea"); w("wMetalNavy", WM, "#34425e");
  w("wStone", "wall-stone", "#9c9c96"); w("wStoneDark", "wall-stone", "#5c5c60");
  // glass and water: deep water as a wall reads as dark glass, a window onto night, or a pool
  const DW = "surface-deep-water-as-wall";
  w("wNightGlass", DW, "#1c2a46"); w("wNightGlassB", DW, "#162038"); w("wSky", DW, "#0e1426"); w("wGlassTeal", DW, "#2e6a78");
  // the lighter waters need a brighter tile than deep water has: river and snow tiles carry the pool, its lane floats and the fountain's jet
  w("wPool", "surface-river-as-wall", { tint: "#3cc8d2", sat: 0.55 }); w("wPoolDeep", DW, "#2496ae"); w("wPoolLane", "surface-snow-as-wall", { tint: "#e0f6f8", sat: 0.3 });
  w("wPoolFloat", "surface-snow-as-wall", { tint: "#ffffff", sat: 0.1 }); w("wPoolRed", "surface-brick-as-wall", "#e0685c");
  w("wFountain", "surface-river-as-wall", { tint: "#5ab8dc", sat: 0.6 }); w("wFountainDeep", "surface-river-as-wall", { tint: "#2e78b2", sat: 0.6 });
  w("wTrackPit", "surface-asphalt-as-wall", "#28282e"); w("wTrackBed", "surface-gravel-as-wall", "#4c4a4a"); w("wRail", "surface-metal-floor-as-wall", "#a2a2ae");
  w("wRoofSlate", "surface-asphalt-as-wall", "#58627e"); w("wRoofBlue", "surface-asphalt-as-wall", "#7488b4"); w("wRoofRed", "surface-brick-as-wall", "#c4684a"); w("wRoofGreen", "surface-asphalt-as-wall", "#3e5c4c");
  w("wWindowLit", "surface-sand-as-wall", { tint: "#ffd078", tex: 0.95 }); w("wWindowLitB", "surface-sand-as-wall", { tint: "#fff0c0", tex: 0.95 }); w("wWindowDark", "surface-concrete-as-wall", "#3c4458");
  w("wHedge", "surface-grass-as-wall", "#3c6a42"); w("wHedgeDeep", "surface-grass-as-wall", "#2c4e34"); w("wFence", "surface-gravel-as-wall", "#6a707a");

  // ---------------------------------------------------------------- objects
  const mech = (metal, secondary, panel, light, warning = "#d8a832", emissive = light) => palette({ metal, secondary, panel, light, warning, emissive, outline: "#1c1c22" });
  const pal = (body, surface = body, trim = "#4a4a50", fabric = "#8a8a94", extra = {}) => palette({ body, surface, trim, fabric, ...extra });
  o("desk", "core:obstacle-office-desk", { appearance: pal("#9aa0a8", "#c8ccd0", "#5a606a", "#5a6a88") });
  o("deskWood", "core:obstacle-office-desk", { appearance: pal("#9a6c46", "#b88a5e", "#5a3c26", "#6a4a38") });
  o("deskLit", "core:obstacle-office-desk", { appearance: pal("#9aa0a8", "#e8f0f0", "#5a606a", "#5a6a88", { emissive: "#e6fbff" }) });
  o("cabinet", "core:obstacle-filing-cabinet", { appearance: pal("#8e949c", "#b4bac2", "#555b64", "#7a8088") });
  o("cabinetGreen", "core:obstacle-filing-cabinet", { appearance: pal("#5e8470", "#7aa090", "#3a5448", "#5e8470") });
  o("locker", "core:obstacle-locker-bank", { appearance: pal("#8a949e", "#aab4be", "#505860", "#8a949e") });
  o("lockerGreen", "core:obstacle-locker-bank", { appearance: pal("#5c8a6c", "#78a68a", "#3a5a48", "#5c8a6c") });
  o("lockerBlue", "core:obstacle-locker-bank", { appearance: pal("#5a78a4", "#7a98c2", "#364c6c", "#5a78a4") });
  o("lockerWood", "core:obstacle-locker-bank", { appearance: pal("#8a6a48", "#a8845e", "#5a4430", "#8a6a48") });
  o("sofa", "core:obstacle-sofa", { appearance: pal("#7a5a5e", "#9a7478", "#4a363a", "#8a4e5a") });
  o("sofaTeal", "core:obstacle-sofa", { appearance: pal("#3e7a80", "#5a9aa0", "#26484c", "#3e7a80") });
  o("sofaBrown", "core:obstacle-sofa", { appearance: pal("#7a5a3e", "#9a7654", "#4a3624", "#8a6444") });
  o("sofaGrey", "core:obstacle-sofa", { appearance: pal("#6a727e", "#8a929e", "#40464e", "#6a727e") });
  o("sofaBlue", "core:obstacle-sofa", { appearance: pal("#4a5c84", "#6a7ca4", "#2c3852", "#4a5c84") });
  o("bench", "core:obstacle-bench", { appearance: pal("#7a6a58", "#9a8a76", "#4a4036", "#7a6a58") });
  o("benchMetal", "core:obstacle-bench", { appearance: pal("#8a929c", "#aab2bc", "#4e545c", "#8a929c") });
  o("benchBlue", "core:obstacle-bench", { appearance: pal("#4e6e9a", "#6c8ebc", "#2e4260", "#4e6e9a") });
  o("benchOrange", "core:obstacle-bench", { appearance: pal("#b87a3a", "#d89a54", "#6a4622", "#b87a3a") });
  o("parkBench", "core:obstacle-park-bench", { appearance: pal("#6a5a46", "#8a7a64", "#3e3428", "#6a5a46") });
  o("chair", "core:obstacle-chair", { appearance: pal("#7a6a5a", "#9a8a78", "#4a4036", "#7a6a5a") });
  o("chairBlue", "core:obstacle-chair", { appearance: pal("#4e6e9a", "#6c8ebc", "#2e4260", "#4e6e9a") });
  o("chairOrange", "core:obstacle-chair", { appearance: pal("#c07a3a", "#e09a54", "#6a4622", "#c07a3a") });
  o("chairGrey", "core:obstacle-chair", { appearance: pal("#6a727e", "#8a929e", "#40464e", "#6a727e") });
  o("chairGreen", "core:obstacle-chair", { appearance: pal("#4e7e64", "#6c9e84", "#2e4e3c", "#4e7e64") });
  o("tableRound", "core:obstacle-round-table", { appearance: pal("#8a7a68", "#b4a48e", "#54483c", "#8a7a68") });
  o("tableRoundWhite", "core:obstacle-round-table", { appearance: pal("#cfcfc8", "#ecece6", "#8a8a84", "#cfcfc8") });
  o("tableLong", "core:obstacle-long-table", { appearance: pal("#8a7a68", "#b4a48e", "#54483c", "#8a7a68") });
  o("tableLongWhite", "core:obstacle-long-table", { appearance: pal("#cfcfc8", "#ecece6", "#8a8a84", "#cfcfc8") });
  o("tableLongDark", "core:obstacle-long-table", { appearance: pal("#5a3c2a", "#7a5640", "#34241a", "#5a3c2a") });
  o("bookshelf", "core:obstacle-bookshelf", { appearance: pal("#7a5a3e", "#9a7654", "#4a3624", "#8a6444") });
  o("door", "core:obstacle-cupboard", { appearance: pal("#7a4e34", "#9a6a48", "#c8a24a", "#7a4e34") });
  o("doorWhite", "core:obstacle-cupboard", { appearance: pal("#d8d6cc", "#eeece4", "#9a9a92", "#d8d6cc") });
  o("doorGrey", "core:obstacle-cupboard", { appearance: pal("#8a929c", "#aab2bc", "#4e545c", "#8a929c") });
  o("doorGreen", "core:obstacle-cupboard", { appearance: pal("#4e7e64", "#6c9e84", "#2e4e3c", "#4e7e64") });
  o("wardrobe", "core:obstacle-wardrobe", { appearance: pal("#7a5a3e", "#9a7654", "#4a3624", "#8a6444") });
  o("bed", "core:obstacle-bed", { appearance: pal("#8a6a52", "#d8d0c4", "#4a3a2e", "#e4dccc") });
  o("bedMedical", "core:obstacle-medical-bed", { appearance: pal("#dfe6e6", "#f2f6f6", "#7a8a8a", "#cfe0dc") });
  o("labBench", "core:obstacle-lab-bench", { appearance: pal("#cfd6d6", "#e8eeee", "#7a8686", "#aebcbc") });
  o("scanner", "core:obstacle-scanner", { appearance: pal("#dfe6e6", "#f2f6f6", "#7a8a8a", "#9ab4b4") });
  o("surgeryConsole", "core:obstacle-surgery-console", { appearance: pal("#cfd6d6", "#e8eeee", "#7a8686", "#8aa4a4") });
  o("cleanLocker", "core:obstacle-cleanroom-locker", { appearance: pal("#d4dcdc", "#eef2f2", "#7e8c8c", "#a4b8b8") });
  o("cryo", "core:obstacle-cryo-pod", { appearance: pal("#cfd6d6", "#e8eeee", "#7a8686", "#8cc4c4") });
  o("vending", "core:obstacle-vending-machine", { appearance: palette({ metal: "#c8d0d8", secondary: "#e2e8ee", panel: "#2c3440", light: "#fff6d0", warning: "#d86a52", emissive: "#fff6d0" }) });
  o("vendingBlue", "core:obstacle-vending-machine", { appearance: palette({ metal: "#5a82b8", secondary: "#7aa2d8", panel: "#1e2a40", light: "#e8f6ff", warning: "#f0e8b0", emissive: "#e8f6ff" }) });
  o("vendingRed", "core:obstacle-vending-machine", { appearance: palette({ metal: "#b8544a", secondary: "#d8746a", panel: "#2c2024", light: "#fff2d0", warning: "#f4e8c8", emissive: "#fff2d0" }) });
  o("vendingGreen", "core:obstacle-vending-machine", { appearance: palette({ metal: "#4e8a6a", secondary: "#6eaa8a", panel: "#1c2c28", light: "#f0ffe8", warning: "#f0f0c0", emissive: "#f0ffe8" }) });
  o("kiosk", "core:obstacle-street-kiosk", { appearance: palette({ body: "#7a8a96", surface: "#c0ccd4", trim: "#4c5660", metal: "#8a949e", fabric: "#c46a4a", leaf: "#4c7a5a", stem: "#5e4a36", petal: "#e4b0a0", flowerCenter: "#f0e0a0", thorn: "#5a5a5a", outline: "#1c1c24" }) });
  o("kioskYellow", "core:obstacle-street-kiosk", { appearance: palette({ body: "#a89a3c", surface: "#d4c660", trim: "#5c5420", metal: "#8a949e", fabric: "#a89a3c", leaf: "#4c7a5a", stem: "#5e4a36", petal: "#e4b0a0", flowerCenter: "#f0e0a0", thorn: "#5a5a5a", outline: "#1c1c24" }) });
  o("kioskBlue", "core:obstacle-street-kiosk", { appearance: palette({ body: "#5a7aa0", surface: "#9ab4d4", trim: "#34455e", metal: "#8a949e", fabric: "#5a7aa0", leaf: "#4c7a5a", stem: "#5e4a36", petal: "#e4b0a0", flowerCenter: "#f0e0a0", thorn: "#5a5a5a", outline: "#1c1c24" }) });
  o("busShelter", "core:obstacle-bus-shelter", { appearance: pal("#8aa0b4", "#c4d4e0", "#4a5a68", "#8aa0b4") });
  o("planter", "core:obstacle-hydroponic-planter", { appearance: palette({ body: "#7a7e84", leaf: "#4e8a50", stem: "#6a8e5a", petal: "#e4c0c8", flowerCenter: "#f0e4a0", thorn: "#4a5a46", outline: "#1c2018" }) });
  o("planterDry", "core:obstacle-hydroponic-planter", { appearance: palette({ body: "#7a7e84", leaf: "#8a8e52", stem: "#8a7e52", petal: "#b8a890", flowerCenter: "#d0c490", thorn: "#6a6a4a", outline: "#1c2018" }) });
  o("dumpster", "core:obstacle-dumpster", { appearance: pal("#4e6a58", "#6a8a74", "#2e4034", "#4e6a58") });
  o("barrier", "core:obstacle-traffic-barrier", { appearance: palette({ body: "#d8d8d0", surface: "#f0f0e8", trim: "#e0902a", metal: "#a0a0a0", fabric: "#d8d8d0", emissive: "#fff0c0", outline: "#1c1c22" }) });
  o("barricade", "core:obstacle-safety-barricade", { appearance: palette({ metal: "#8a8e94", secondary: "#c8ccd0", panel: "#d8d6c4", light: "#fff0c0", warning: "#e0902a", emissive: "#fff0c0", outline: "#1c1c22" }) });
  o("column", "core:obstacle-stone-column", { appearance: pal("#9a9a96", "#b4b4ae", "#6a6a68", "#9a9a96") });
  o("columnDark", "core:obstacle-stone-column", { appearance: pal("#6a6a70", "#82828a", "#46464c", "#6a6a70") });
  o("columnCream", "core:obstacle-stone-column", { appearance: pal("#d4ccb4", "#e8e0c8", "#9a9280", "#d4ccb4") });
  o("columnWhite", "core:obstacle-stone-column", { appearance: pal("#dcdcd6", "#f0f0ea", "#a0a09a", "#dcdcd6") });
  o("columnRed", "core:obstacle-stone-column", { appearance: pal("#b4665a", "#d08678", "#7a443c", "#b4665a") });
  o("columnBlue", "core:obstacle-stone-column", { appearance: pal("#5e82ae", "#7ea2ce", "#384e6c", "#5e82ae") });
  o("columnGreen", "core:obstacle-stone-column", { appearance: pal("#5e9a6e", "#7eba8e", "#386046", "#5e9a6e") });
  o("columnOrange", "core:obstacle-stone-column", { appearance: pal("#bc8a4c", "#dca868", "#7a5430", "#bc8a4c") });
  o("columnYellow", "core:obstacle-stone-column", { appearance: pal("#bcae4c", "#dccc68", "#7a7030", "#bcae4c") });
  o("columnPurple", "core:obstacle-stone-column", { appearance: pal("#80608c", "#a082ae", "#503e5a", "#80608c") });
  o("car", "core:obstacle-vehicle-wreck", { appearance: pal("#7a8a9e", "#a0b0c4", "#3e4858", "#5c6a7e") });
  o("carWhite", "core:obstacle-vehicle-wreck", { appearance: pal("#d4d8da", "#eef2f2", "#7e8486", "#9aa4a8") });
  o("carRed", "core:obstacle-vehicle-wreck", { appearance: pal("#a8483e", "#c8685c", "#5e2a24", "#7a342c") });
  o("carBlack", "core:obstacle-vehicle-wreck", { appearance: pal("#3a3c46", "#585c6a", "#1e2028", "#2c2e38") });
  o("carSilver", "core:obstacle-vehicle-wreck", { appearance: pal("#a4aab2", "#c6ccd4", "#5a6068", "#7e868e") });
  o("carBlue", "core:obstacle-vehicle-wreck", { appearance: pal("#3e5a8c", "#5e7cb0", "#223250", "#2e4468") });
  o("carLit", "core:obstacle-vehicle-wreck", { appearance: pal("#d4d8da", "#eef2f2", "#7e8486", "#9aa4a8", { emissive: "#fff6d8" }) });
  o("cargo", "core:obstacle-cargo-container", { appearance: pal("#5a7a9a", "#7a9aba", "#34485c", "#5a7a9a") });
  o("crate", "core:obstacle-crate-stack", { appearance: pal("#8a6a48", "#a8845e", "#5a4430", "#8a6a48") });
  o("cardboard", "core:obstacle-cargo-crate", { appearance: palette({ metal: "#a8885e", secondary: "#c4a47a", panel: "#8a6c48", light: "#e0c89c", warning: "#d8a832", emissive: "#e0c89c", outline: "#3a2c1c" }) });
  o("pallet", "core:obstacle-pallet-stack", { appearance: palette({ metal: "#9a7a52", secondary: "#b8966a", panel: "#7a6040", light: "#d8bc90", warning: "#d8a832", emissive: "#d8bc90", outline: "#3a2c1c" }) });
  o("rack", "core:obstacle-server-rack", { appearance: pal("#4a525c", "#6a727c", "#2a3038", "#3a424c") });
  o("canopy", "core:obstacle-solar-canopy", { appearance: pal("#8a929c", "#c0c8d0", "#4e545c", "#5a7aa0") });
  o("handcart", "core:obstacle-handcart", { appearance: pal("#8a929c", "#aab2bc", "#4e545c", "#8a929c") });
  o("fountainStone", "core:obstacle-mana-fountain", { appearance: palette({ body: "#b8b4aa", surface: "#d8d4ca", trim: "#7a766c", metal: "#a0a0a0", fabric: "#b8b4aa", emissive: "#bfeaf6", outline: "#2a2a30" }) });
  o("clockLit", "core:obstacle-celestial-globe", { appearance: palette({ body: "#cfcfc8", surface: "#ecece6", trim: "#7a7a74", metal: "#a0a0a0", fabric: "#cfcfc8", emissive: "#fff6d8", outline: "#2a2a30" }) });
  o("signTower", "core:obstacle-signal-tower", { appearance: mech("#8a929c", "#aab2bc", "#4e545c", "#fff2c0") });
  o("statue", "core:obstacle-guardian-statue", { appearance: pal("#b8b4aa", "#d8d4ca", "#7a766c", "#b8b4aa") });
  o("lampPost", "core:obstacle-stone-lantern", { appearance: pal("#6a6e76", "#8a8e96", "#3e4248", "#6a6e76", { emissive: "#ffe2a0" }) });
  o("broadleaf", "core:obstacle-broadleaf-tree", { appearance: palette({ body: "#3e6a40", leaf: "#386038", stem: "#4e3a2c" }) });
  o("broadleafDeep", "core:obstacle-broadleaf-tree", { appearance: palette({ body: "#2e5236", leaf: "#2a4a32", stem: "#40322a" }) });
  o("hedgeBlock", "core:obstacle-hedge-block", { appearance: palette({ body: "#3c6a42", leaf: "#345c3a", stem: "#4a3a2c" }) });
  o("stump", "core:obstacle-giant-stump", { appearance: palette({ body: "#6a5a46", stem: "#4e4234", leaf: "#4c6a46" }) });
  o("drumStack", "core:obstacle-barrel-stack", { appearance: pal("#4e6a8a", "#6e8aaa", "#2e4058", "#4e6a8a") });
  o("tank", "core:obstacle-storage-tank", { appearance: mech("#8a929c", "#aab2bc", "#4e545c", "#d8e0e8") });
  o("pipeJunction", "core:obstacle-pipe-junction", { appearance: mech("#6a727c", "#8a929c", "#3e444c", "#c0c8d0") });
  o("valveStation", "core:obstacle-valve-station", { appearance: mech("#6a727c", "#8a929c", "#3e444c", "#c0c8d0") });
  o("generator", "core:obstacle-generator", { appearance: mech("#7a828c", "#9aa2ac", "#444a52", "#c0c8d0") });
  o("hologramBlock", "core:obstacle-holo-table", { appearance: pal("#cfd6d6", "#e8eeee", "#7a8686", "#8aa4a4", { emissive: "#bff4ff" }) });

  // ------------------------------------------------------------ decorations
  const deco = (name, id, appearance) => d(name, `core:decor-${id}`, appearance);
  const tinted = (base, secondary, line, accent, emissive) => palette({ base, secondary, line, accent, ...(emissive ? { emissive } : {}) });
  deco("rugRed", "rug", tinted("#8a2c36", "#b8424e", "#e0c070", "#d8a040"));
  deco("rugBlue", "rug", tinted("#3c5a8a", "#5a7cb0", "#d8d4b0", "#a0b4d8"));
  deco("rugGreen", "rug", tinted("#3c6a54", "#5a8c74", "#e0d8b0", "#a8c4a0"));
  deco("rugGrey", "rug", tinted("#6a727e", "#8a929e", "#d0d4d8", "#b0b8c0"));
  deco("rugTeal", "rug", tinted("#2e7480", "#4a98a4", "#e0eadc", "#a4d4d0"));
  deco("cushion", "cushion", tinted("#8a4e5a", "#aa6a76", "#d8c0a0", "#e0b8a8"));
  deco("signboard", "signboard", tinted("#6a7a8a", "#8a9aaa", "#e8eef0", "#d0a040"));
  deco("signboardGreen", "signboard", tinted("#2e6a4c", "#4a8a6a", "#e8f4ec", "#a8e0b8", "#b8f4c8"));
  deco("roadSign", "road-sign", tinted("#4a6a8a", "#6a8aaa", "#f0f0e8", "#d8a838"));
  deco("exitSign", "escape-marker", tinted("#2c8a5c", "#46a878", "#f4fff8", "#b8f4cc", "#b8f4cc"));
  deco("arrow", "floor-guidance", tinted("#9aa4b0", "#bac4d0", "#f0f4f8", "#d0d8e0"));
  deco("arrowYellow", "floor-guidance", tinted("#d8b838", "#f0d458", "#fff4b8", "#e8c840"));
  deco("roadMark", "road-marking", tinted("#d8d4a2", "#f0ecc0", "#fffadc", "#e8e4b0"));
  deco("roadMarkYellow", "road-marking", tinted("#dcb83a", "#f0d458", "#fff0a8", "#e8c840"));
  deco("poster", "poster", tinted("#c8c0a8", "#e4dcc4", "#6a6a74", "#8a9ab0"));
  deco("posterRed", "poster", tinted("#b8584c", "#d8786a", "#f4ecd8", "#e8c0a0"));
  deco("posterBlue", "poster", tinted("#4a6a9a", "#6a8aba", "#f0f0e8", "#a8c0e0"));
  deco("newspaper", "newspaper", tinted("#c8c4b8", "#e4e0d4", "#5a5a60", "#9a9aa0"));
  deco("cardboard", "cardboard-stack", tinted("#a8885e", "#c4a47a", "#6a5238", "#d8bc90"));
  deco("trashBag", "trash-bag", tinted("#3a3c46", "#585c6a", "#1e2028", "#6a6e7a"));
  deco("camera", "security-camera", tinted("#6a727c", "#8a929c", "#2a3038", "#d84a3c", "#ff6a5a"));
  deco("monitor", "monitor-screen", tinted("#3a424c", "#5a626c", "#cfeaff", "#8ac4e8", "#bfe4ff"));
  deco("monitorOff", "monitor-screen", tinted("#2a2e36", "#3a424c", "#4a5260", "#5a626c"));
  deco("plantBox", "planter-box", palette({ body: "#7a7e84", leaf: "#4e8a50", stem: "#6a8e5a", petal: "#e4c0c8", flowerCenter: "#f0e4a0", thorn: "#4a5a46", outline: "#1c2018" }));
  deco("plantDry", "planter-box", palette({ body: "#7a7e84", leaf: "#8a8e52", stem: "#8a7e52", petal: "#b8a890", flowerCenter: "#d0c490", thorn: "#6a6a4a", outline: "#1c2018" }));
  deco("plantPot", "potted-plant", palette({ body: "#8a6a52", leaf: "#4e8a50", stem: "#6a8e5a", petal: "#e4c0c8", flowerCenter: "#f0e4a0", thorn: "#4a5a46", outline: "#1c2018" }));
  deco("drain", "drain-grate", tinted("#4a4e58", "#6a6e78", "#2a2e36", "#8a8e98"));
  deco("manhole", "manhole-cover", tinted("#5a5e68", "#7a7e88", "#2a2e36", "#9a9ea8"));
  deco("oilStain", "oil-stain", palette({ metal: "#2a2c34", secondary: "#3e424e", panel: "#1c1e26", light: "#6a7288", warning: "#4a4e5a", emissive: "#6a7288", outline: "#101218" }));
  deco("puddleSheen", "oil-stain", palette({ metal: "#3e5070", secondary: "#5a7094", panel: "#2c3a56", light: "#9ab4d8", warning: "#6a82a8", emissive: "#9ab4d8", outline: "#1c2638" }));
  deco("cone", "traffic-cone", tinted("#e0702a", "#f08a42", "#f4f0e0", "#f4a860"));
  deco("meter", "parking-meter", tinted("#6a727c", "#8a929c", "#2a3038", "#d8d4b8"));
  deco("mailbox", "mailbox", tinted("#4a6a9a", "#6a8aba", "#2a3a58", "#d8d4b8"));
  deco("hydrant", "fire-hydrant", tinted("#b8483c", "#d8685c", "#5e2a24", "#e8d070"));
  deco("streetLamp", "street-lamp", palette({ body: "#6a727c", leaf: "#8a929c", stem: "#4a525c", petal: "#fff0c0", flowerCenter: "#ffe2a0", thorn: "#3e444c", outline: "#1c1c24", metal: "#7a828c", light: "#ffe8b0" }));
  deco("medSupplies", "medical-supplies", tinted("#e8eeee", "#f6fafa", "#7a8a8a", "#d8584c"));
  deco("sterilizer", "sterilizer-light", tinted("#cfd6d6", "#e8eeee", "#7a8686", "#aef0ff", "#bff4ff"));
  deco("glassShards", "glass-shards", tinted("#9ac4d8", "#c4e4f0", "#5a8aa0", "#e8f6fc"));
  deco("dataSheet", "data-sheet", palette({ metal: "#cfd6dc", secondary: "#e8eef2", panel: "#8aa0b4", light: "#d8f0ff", warning: "#8a98a8", emissive: "#d8f0ff", outline: "#2a3038" }));
  deco("bookStack", "book-stack", tinted("#7a5a6a", "#9a7a8a", "#e8d8b8", "#d8b878"));
  deco("book", "book", tinted("#5a6a8a", "#7a8aaa", "#e8e0c8", "#c8d0e0"));
  deco("dishes", "dish-set", tinted("#d8d4c4", "#eeeadc", "#7a7a74", "#b8c4cc"));
  deco("cup", "cup", tinted("#d8d4c4", "#eeeadc", "#7a7a74", "#b8c4cc"));
  deco("bottle", "bottle", tinted("#4e8a6a", "#6eaa8a", "#c8d0d8", "#d86a52"));
  deco("candle", "candle", tinted("#e8dcc0", "#f6ecd4", "#7a7060", "#ffb050", "#ffd890"));
  deco("hazard", "hazard-symbol", palette({ metal: "#d8a832", secondary: "#f0c850", panel: "#2a2a30", light: "#fff0b0", warning: "#d8a832", emissive: "#fff0b0", outline: "#1c1c22" }));
  deco("stripe", "warning-stripe", palette({ metal: "#d8b832", secondary: "#f0d452", panel: "#2a2a30", light: "#fff0b0", warning: "#d8b832", emissive: "#fff0b0", outline: "#1c1c22" }));
  deco("cable", "floor-cable", tinted("#3a3c46", "#585c6a", "#1e2028", "#d86a52"));
  deco("cableBundle", "cable-bundle", mech("#3a3c46", "#585c6a", "#1e2028", "#8aa0b4"));
  deco("pipe", "pipe-segment", mech("#6a727c", "#8a929c", "#3e444c", "#aab2bc"));
  deco("valve", "valve-wheel", mech("#a84a3c", "#c8685a", "#5e2a24", "#e0a090"));
  deco("gauge", "pressure-gauge", mech("#6a727c", "#8a929c", "#2a3038", "#e8e4d0"));
  deco("rust", "rust-patch", palette({ metal: "#8a5a3e", secondary: "#a8744e", panel: "#4a3426", light: "#c8946a", warning: "#8a5a3e", emissive: "#c8946a", outline: "#2a1e16" }));
  deco("graffiti", "graffiti", tinted("#3a8aa8", "#5aaac8", "#1c4a5e", "#e8d44a"));
  deco("crack", "cracked-plaster", tinted("#3a3c46", "#585c6a", "#1e2028", "#8a8e98"));
  deco("rubble", "rubble", tinted("#6a6e78", "#8a8e98", "#2a2e36", "#aab0b8"));
  deco("tornDrape", "torn-drape", tinted("#7a2e3a", "#a04656", "#4a1a22", "#c07a86"));
  deco("banner", "banner", tinted("#3c5a8a", "#5a7cb0", "#d8d4b0", "#e0c070"));
  deco("tapestry", "tapestry", tinted("#7a2e3a", "#a04656", "#e0c070", "#d8a040"));
  deco("crest", "crest-plaque", tinted("#3e6a8a", "#5e8aaa", "#d8e4ec", "#e0c070"));
  deco("pebble", "pebble-cluster", tinted("#8a8e98", "#aab0b8", "#4a4e58", "#c8ccd4"));
  deco("leaf", "leaf-litter", palette({ body: "#7a6a3a", leaf: "#8a7a3e", stem: "#5a4a2c", petal: "#b8843a", flowerCenter: "#d8a850", thorn: "#4a3e24", outline: "#1c1810" }));
  deco("tuft", "grass-tuft", palette({ body: "#4a7a42", leaf: "#58904c", stem: "#3c6636", outline: "#1c2418" }));
  deco("tall", "tall-grass", palette({ body: "#6a8a4c", leaf: "#7aa05a", stem: "#4e6e3c", outline: "#1c2418" }));
  deco("sapling", "sapling", palette({ body: "#4a7a42", leaf: "#58904c", stem: "#5e4a36", outline: "#1c2418" }));
  deco("bush", "small-bush", palette({ body: "#3c6a42", leaf: "#487a50", stem: "#4a3a2c", outline: "#1c2418" }));
  deco("flower", "flower", palette({ body: "#4a7a42", leaf: "#58904c", stem: "#5a8a4a", petal: "#e0a8b8", flowerCenter: "#f0e4a0", outline: "#1c2418" }));
  deco("waterLily", "water-lily", palette({ body: "#4a8a6a", leaf: "#58a07a", stem: "#4a7a5a", petal: "#f4e4ec", flowerCenter: "#f0e4a0", outline: "#1c2418" }));
  deco("ripple", "latency-ripple", mech("#9ab4dc", "#c0d4f2", "#e8f2ff", "#dcecff", "#c8dcf8", "#dcecff"));
  deco("moon", "moon-symbol", tinted("#cfd8ec", "#eef2fa", "#6a7a9a", "#f4f8ff"));
  deco("controlLights", "control-lights", tinted("#4a525c", "#6a727c", "#2a3038", "#8af0b0", "#a8ffd0"));
  deco("holoScreen", "holo-screen", tinted("#3a424c", "#5a626c", "#bfeaff", "#8ac4e8", "#bff4ff"));
  deco("tools", "tool-case", tinted("#6a727c", "#8a929c", "#2a3038", "#d8a832"));
  deco("sack", "sack", tinted("#a89a7a", "#c4b898", "#6a5e44", "#d8ccae"));
  deco("bucket", "bucket", tinted("#6a727c", "#8a929c", "#2a3038", "#4a8ac8"));
  deco("broom", "broom", tinted("#a88a5a", "#c4a878", "#6a5238", "#6a727c"));
  deco("basket", "basket", tinted("#a88a5a", "#c4a878", "#6a5238", "#d8c8a0"));
  deco("fruit", "fruit-display", tinted("#a84a3c", "#c8685a", "#4a6a3c", "#e8c050"));
  deco("hangingGoods", "hanging-goods", tinted("#7a5a6a", "#9a7a8a", "#3a2a34", "#e0b0a0"));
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
export function makeScene({ id, name, description, theme = "core:scene-modern-metropolis", palette: scenePalette, ambientColor, ambientIntensity, fog, grading, overlay, particleEmitters }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    ...(overlay ? { screenOverlay: overlay } : {}),
    ...(particleEmitters ? { particleEmitters } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#5a6070", secondary: "#8a92a2", line: "#e8ecf0", accent: "#d8c868", emissive: "#fff6d0", outline: "#16161e",
  body: "#8a8e98", surface: "#c8ccd2", trim: "#4a4e58", metal: "#8e949c", fabric: "#7a8090", detail: "#b8bec8",
  leaf: "#4a7a4c", stem: "#6a5a42", petal: "#e0b8b8", light: "#fff2c8"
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
    if (process.env.FM28_ASCII) console.log(c.ascii());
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
  if (process.env.FM28_ASCII === id || process.env.FM28_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM28_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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
