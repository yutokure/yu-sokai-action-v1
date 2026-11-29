// FM-16 Chinese / East Asian — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one East Asian pack: imperial-yellow, jade-green and
// blue glazed tile roofs over red lacquer pillars and white or red plaster walls,
// grey city brick, white marble terraces, blue-grey flagstones, red lanterns,
// gold fittings and a mineral jade green for the fantasy palace.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core objects / decorations. The kit
// owns no game rules; every map still goes through the shared layout compiler,
// the production MOD 3.0 validator and the review analysis in build-fm16.mjs.
import { Canvas, curve, makeNoise, mulberry32, toSource as toBaseSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32 };

// FM-16 maps start the player at their authored entry anchor: the fixed-tile
// `spawn` is derived from review.anchors.entry, so the two can never disagree.
export function toSource(canvas, options) {
  const entry = options.review?.anchors?.entry;
  if (!entry) throw new Error(`${options.canonicalId}: review.anchors.entry is required to derive the spawn`);
  return toBaseSource(canvas, { ...options, spawn: { x: entry.x, y: entry.y } });
}
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm16",
  name: "Fixed Map 200 FM16 — Chinese / East Asian",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-16 Chinese / East Asian theme pack: ten authored fixed-tile maps — a walled city with its drum tower, a red-lantern night street, a Taoist temple on a sea of clouds, an imperial palace court, a canal town with an opera stage, an old village and its great stone bridge, a bamboo-hidden Buddhist temple, a mountain martial-arts monastery, a colossal city gate and a floating jade palace.",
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
export function eastAsianKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const f = (name, material, appearance) => c.floor(name, take(usedTerrain), STD, material, appearance);
  const w = (name, material, appearance) => c.wall(name, take(usedTerrain), STD, material, appearance);
  const o = (name, asset, options) => c.object(name, take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(name, take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  f("marble", "surface-polished-stone", { tint: "#f2f0e8", ...hsv(0.5, 1.12) });           // 白大理石
  f("marbleWarm", "surface-polished-stone", { tint: "#eee4cc", ...hsv(0.65, 1.08) });
  f("marbleGrey", "surface-polished-stone", { tint: "#c8ccd0", ...hsv(0.6, 0.98) });
  f("slab", "surface-polished-stone", { tint: "#aab4c2", ...hsv(0.8, 0.96) });             // 青石板
  f("slabDark", "surface-polished-stone", { tint: "#7e8898", ...hsv(0.8, 0.8) });
  f("slabMoss", "surface-polished-stone", { tint: "#a4b898", ...hsv(0.9, 0.9) });
  f("brick", "surface-brick", { tint: "#9098a4", ...hsv(0.7, 0.92) });                    // 青磚
  f("brickWarm", "surface-brick", { tint: "#b8a48e", ...hsv(0.8, 0.96) });
  f("brickRed", "surface-brick", { tint: "#b45a48", ...hsv(0.9, 0.92) });
  f("cobble", "surface-cobblestone", { tint: "#bdb8ac", ...hsv(0.85, 0.95) });
  f("cobbleMoss", "surface-cobblestone", { tint: "#aabf92", ...hsv(0.95, 0.9) });
  f("cobbleDark", "surface-cobblestone", { tint: "#7c8088", ...hsv(0.8, 0.78) });
  f("gravel", "surface-gravel", { tint: "#d4ccb8", ...hsv(0.8, 0.98) });
  f("gravelDark", "surface-gravel", { tint: "#8c8a84", ...hsv(0.8, 0.78) });
  f("sandPale", "surface-gravel", { tint: "#f0ecdc", ...hsv(0.45, 1.18) });
  f("dirt", "surface-dirt", { tint: "#c4a474", ...hsv(0.9, 0.98) });
  f("dirtDark", "surface-dirt", { tint: "#96765a", ...hsv(0.9, 0.82) });
  f("trail", "surface-trail", { tint: "#d0b488", ...hsv(0.9, 1.0) });
  f("mud", "surface-mud", undefined);
  f("grass", "surface-grass", { tint: "#9ac860", ...hsv(0.95, 1.0) });
  f("grassDeep", "surface-grass", { tint: "#6a9a48", ...hsv(1.0, 0.8) });
  f("grassPale", "surface-grass", { tint: "#d4e090", ...hsv(0.85, 1.05) });
  f("moss", "surface-moss", { tint: "#8aac5a", ...hsv(1.0, 0.9) });
  f("mossDeep", "surface-moss", { tint: "#5e8a46", ...hsv(1.05, 0.72) });
  f("forest", "surface-forest-floor", undefined);
  f("forestDeep", "surface-forest-floor", hsv(0.9, 0.66));
  f("bambooLeaf", "surface-dirt", { tint: "#c6b472", ...hsv(0.85, 0.96) });
  f("blossom", "surface-grass", { tint: "#f2c8d6", ...hsv(0.55, 1.12) });                  // 桃の花びら
  f("farmland", "surface-farmland", undefined);
  f("paddy", "surface-farmland", { tint: "#b8d070", ...hsv(0.9, 1.05) });                  // 棚田 (苗)
  f("paddyWater", "surface-shallow-water", { tint: "#b4d8a8", ...hsv(0.8, 1.1) });          // 水を張った田
  f("sand", "surface-sand", undefined);
  f("rock", "surface-rough-rock", { tint: "#a8aaa8", ...hsv(0.7, 0.9) });
  f("shallow", "surface-shallow-water", undefined);
  f("shallowJade", "surface-shallow-water", { tint: "#9adcc8", ...hsv(0.8, 1.08) });
  f("lotusWater", "surface-shallow-water", { tint: "#7cc4a8", ...hsv(0.9, 0.96) });
  f("river", "surface-river", undefined);
  f("canal", "surface-river", { tint: "#7aa8a0", ...hsv(0.85, 0.9) });                     // 運河の緑の水
  f("deepWater", "surface-deep-water", undefined);
  f("bank", "surface-riverbank", undefined);
  f("wood", "surface-wood-floor", { tint: "#d4a874", ...hsv(0.9, 1.0) });
  f("woodDark", "surface-wood-floor", { tint: "#8a5c3c", ...hsv(0.85, 0.78) });
  f("woodPale", "surface-wood-floor", { tint: "#e8cca0", ...hsv(0.7, 1.12) });
  f("lacquer", "surface-wood-floor", { tint: "#c4402c", ...hsv(1.1, 0.92) });              // 朱の漆
  f("lacquerDark", "surface-wood-floor", { tint: "#8a2a20", ...hsv(1.0, 0.76) });
  f("carpet", "surface-wood-floor", { tint: "#b82828", ...hsv(1.2, 0.9) });                // 赤い絨毯
  f("goldFloor", "surface-polished-stone", { tint: "#e8c458", ...hsv(1.1, 1.06) });
  f("ink", "surface-polished-stone", { tint: "#2a2e38", ...hsv(0.6, 0.56) });                // 墨 (太極図)
  f("ash", "surface-ash", hsv(0.7, 0.85));
  f("snow", "surface-snow", undefined);
  f("jade", "surface-polished-stone", { tint: "#7ed6b4", ...hsv(0.95, 1.04) });            // 翡翠の床
  f("jadeDark", "surface-polished-stone", { tint: "#3c9c84", ...hsv(1.0, 0.8) });
  f("jadePale", "surface-polished-stone", { tint: "#bcf0dc", ...hsv(0.6, 1.14) });
  f("jadeGlow", "surface-polished-stone", { tint: "#a4f4d0", ...hsv(0.8, 1.25) });
  f("tileGrey", "surface-cobblestone", { tint: "#7c8698", ...hsv(0.7, 0.92) });                  // 屋根色の床 (門を貫く通路の頭上の瓦)
  f("tileGreyB", "surface-cobblestone", { tint: "#6a7488", ...hsv(0.7, 0.84) });
  f("tileSlate", "surface-snow", { tint: "#aab4c8", ...hsv(0.8, 1.0) });
  f("tileSlateB", "surface-snow", { tint: "#8e9ab4", ...hsv(0.8, 0.92) });
  f("tileGreyDark", "surface-cobblestone", { tint: "#545c6c", ...hsv(0.7, 0.74) });
  f("tileGreyDarkB", "surface-cobblestone", { tint: "#464e5e", ...hsv(0.7, 0.66) });
  f("cloud", "surface-snow", { tint: "#e0f0f6", ...hsv(0.5, 1.1) });                       // 雲の床

  // ------------------------------------------------------------------ walls
  // Roofs are bright "as-wall" floor textures in two alternating tones so a roof
  // reads as laid glazed tiles; facades use the near-white concrete / snow texture.
  w("gold", "surface-snow-as-wall", { tint: "#f6c844", ...hsv(1.25, 1.08) });             // 黄の瑠璃瓦 (a bright base so the yellow does not sink to olive)
  w("goldB", "surface-snow-as-wall", { tint: "#e2ac30", ...hsv(1.25, 0.96) });
  w("green", "surface-cobblestone-as-wall", { tint: "#46b08c", ...hsv(1.0, 0.98) });       // 緑の瑠璃瓦
  w("greenB", "surface-cobblestone-as-wall", { tint: "#38987a", ...hsv(1.0, 0.88) });
  w("blue", "surface-cobblestone-as-wall", { tint: "#3a7cc0", ...hsv(1.0, 0.96) });        // 青の瑠璃瓦
  w("blueB", "surface-cobblestone-as-wall", { tint: "#2e68a8", ...hsv(1.0, 0.86) });
  w("grey", "surface-cobblestone-as-wall", { tint: "#7c8698", ...hsv(0.7, 0.92) });        // 青灰の瓦
  w("greyB", "surface-cobblestone-as-wall", { tint: "#6a7488", ...hsv(0.7, 0.84) });
  w("greyDark", "surface-cobblestone-as-wall", { tint: "#545c6c", ...hsv(0.7, 0.74) });
  w("greyDarkB", "surface-cobblestone-as-wall", { tint: "#464e5e", ...hsv(0.7, 0.66) });
  w("slate", "surface-snow-as-wall", { tint: "#aab4c8", ...hsv(0.8, 1.0) });                // 明るい石板瓦 (城門など大きな灰色の屋根用)
  w("slateB", "surface-snow-as-wall", { tint: "#8e9ab4", ...hsv(0.8, 0.92) });
  w("redTile", "surface-cobblestone-as-wall", { tint: "#c24a34", ...hsv(1.1, 0.96) });     // 朱の瓦
  w("redTileB", "surface-cobblestone-as-wall", { tint: "#a83c2a", ...hsv(1.1, 0.86) });
  w("thatch", "surface-wood-floor-as-wall", { tint: "#d8c07c", ...hsv(0.8, 1.0) });        // 茅
  w("thatchB", "surface-wood-floor-as-wall", { tint: "#c6ac68", ...hsv(0.8, 0.9) });
  w("white", "surface-concrete-as-wall", { tint: "#f6f2e6", ...hsv(0.8, 0.98) });          // 白壁
  w("whiteShade", "surface-concrete-as-wall", { tint: "#d8d4c6", ...hsv(0.8, 0.88) });
  w("yellowWall", "surface-concrete-as-wall", { tint: "#e8b448", ...hsv(1.0, 1.0) });      // 寺の黄壁
  w("redWall", "surface-concrete-as-wall", { tint: "#b8382c", ...hsv(1.1, 0.92) });        // 宮殿の紅墙
  w("redWallB", "surface-concrete-as-wall", { tint: "#a02e24", ...hsv(1.1, 0.82) });
  w("pillar", "surface-brick-as-wall", { tint: "#dc3c2a", ...hsv(1.2, 1.0) });             // 朱の柱
  w("pillarDark", "surface-brick-as-wall", { tint: "#a82a20", ...hsv(1.15, 0.84) });
  w("lacquerBlack", "surface-brick-as-wall", { tint: "#3a2c30", ...hsv(0.6, 0.5) });
  w("goldTrim", "surface-snow-as-wall", { tint: "#f0c850", ...hsv(1.2, 1.05) });           // 金具
  w("lattice", "surface-wood-floor-as-wall", { tint: "#7a3022", ...hsv(0.9, 0.6) });       // 紅い格子
  w("latticeLight", "surface-wood-floor-as-wall", { tint: "#b88a60", ...hsv(0.8, 0.72) });
  w("lit", "surface-snow-as-wall", { tint: "#ffe2a0", ...hsv(0.7, 1.0) });                 // 灯る窓
  w("windowDay", "surface-snow-as-wall", { tint: "#f4efe0", ...hsv(0.5, 1.0) });
  w("door", "surface-wood-floor-as-wall", { tint: "#8a3a26", ...hsv(0.9, 0.72) });
  w("doorRed", "surface-wood-floor-as-wall", { tint: "#c83a24", ...hsv(1.1, 0.9) });
  w("marbleWall", "surface-polished-stone-as-wall", { tint: "#f4f2ea", ...hsv(0.5, 1.1) });
  w("marbleShade", "surface-polished-stone-as-wall", { tint: "#d2d6da", ...hsv(0.6, 0.94) });
  w("cityWall", "wall-stone", { tint: "#a4a8b0", ...hsv(0.7, 0.96) });                   // 城壁
  w("cityWallDark", "wall-stone", { tint: "#7c8088", ...hsv(0.8, 0.72) });
  w("brickWall", "wall-brick", { tint: "#8c929c", ...hsv(0.7, 0.94) });
  w("brickWallWarm", "wall-brick", { tint: "#a89a8c", ...hsv(0.8, 0.94) });
  w("battlement", "surface-brick-as-wall", { tint: "#6c727c", ...hsv(0.7, 0.8) });        // 城壁の上
  w("stoneWall", "wall-stone", { tint: "#c8c2b2", ...hsv(0.7, 1.0) });
  w("fence", "wall-wood", undefined);
  w("fenceDark", "wall-wood", hsv(0.8, 0.6));
  w("cliff", "wall-cliff-rock", undefined);
  w("cliffMoss", "wall-cliff-rock", { tint: "#98b080", ...hsv(0.9, 0.82) });
  w("cliffPale", "wall-cliff-rock", { tint: "#b8bcc0", ...hsv(0.6, 1.05) });
  w("rockWall", "surface-rough-rock-as-wall", { tint: "#78808c", ...hsv(0.7, 0.7) });
  w("earthBank", "wall-earth-bank", undefined);
  w("canalWall", "wall-canal", undefined);
  w("hedge", "surface-grass-as-wall", { tint: "#78a850", ...hsv(1.05, 0.62) });
  w("pine", "surface-moss-as-wall", { tint: "#4e8456", ...hsv(1.0, 0.78) });
  w("pineDeep", "surface-moss-as-wall", { tint: "#38644a", ...hsv(1.0, 0.58) });
  w("bamboo", "surface-grass-as-wall", { tint: "#7cc058", ...hsv(1.1, 0.74) });
  w("bambooDeep", "surface-grass-as-wall", { tint: "#5a9a44", ...hsv(1.1, 0.55) });
  w("bambooLight", "surface-grass-as-wall", { tint: "#98d860", ...hsv(1.1, 0.9) });
  w("bambooNode", "surface-grass-as-wall", { tint: "#d0e87c", ...hsv(1.0, 1.0) });
  w("bambooShade", "surface-grass-as-wall", { tint: "#3a7040", ...hsv(1.1, 0.42) });
  w("mossWall", "surface-moss-as-wall", hsv(1, 0.55));
  w("deepWaterWall", "surface-deep-water-as-wall", undefined);
  w("riverWall", "surface-river-as-wall", undefined);
  w("waterWall", "surface-river-as-wall", { tint: "#6fa6a0", ...hsv(0.9, 0.95) });           // 運河の水 (渡れない)
  w("waterWallB", "surface-river-as-wall", { tint: "#5e9690", ...hsv(0.9, 0.86) });
  w("archDark", "surface-river-as-wall", { tint: "#2a4e56", ...hsv(0.9, 0.55) });               // 橋のアーチの暗い開口
  w("waterWallLight", "surface-shallow-water-as-wall", { tint: "#9acac0", ...hsv(0.8, 1.04) });
  w("night", "surface-cliff-as-wall", hsv(0.5, 0.22));
  w("jadeWall", "wall-crystal", { tint: "#58c8a8", ...hsv(1.0, 1.0) });                    // 翡翠の壁
  w("jadeWallB", "wall-crystal", { tint: "#40b090", ...hsv(1.0, 0.86) });
  w("jadeCarve", "surface-polished-stone-as-wall", { tint: "#7ad8b8", ...hsv(0.9, 1.04) });
  w("jadeDeep", "surface-polished-stone-as-wall", { tint: "#2c7c6a", ...hsv(1.0, 0.7) });
  w("jadeRoof", "surface-cobblestone-as-wall", { tint: "#5cd8b0", ...hsv(1.0, 1.1) });
  w("jadeRoofB", "surface-cobblestone-as-wall", { tint: "#46c09c", ...hsv(1.0, 0.98) });
  w("cloudWall", "surface-snow-as-wall", { tint: "#d4e8f0", ...hsv(0.6, 1.04) });          // 雲海
  w("cloudShade", "surface-snow-as-wall", { tint: "#aac4d8", ...hsv(0.7, 0.94) });
  w("voidWall", "surface-cliff-as-wall", { tint: "#1c3c46", ...hsv(0.7, 0.34) });

  // ---------------------------------------------------------------- objects
  o("lantern", "core:obstacle-stone-lantern");
  o("lanternGlow", "core:obstacle-stone-lantern", { appearance: palette({ emissive: "#ffd070" }) });
  o("lanternRed", "core:obstacle-stone-lantern", { appearance: palette({ body: "#b83a2c", surface: "#d8503a", trim: "#7a2218", emissive: "#ff9a58" }) });
  o("lanternJade", "core:obstacle-stone-lantern", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#24604f", emissive: "#a4f4d0" }) });
  o("altar", "core:obstacle-shrine-altar");
  o("altarGold", "core:obstacle-shrine-altar", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#ffd070" }) });
  o("censer", "core:obstacle-barrel-stack", { appearance: palette({ body: "#9a7438", surface: "#c8a04a", trim: "#5a3f18", metal: "#d8b458" }) });   // 青銅の香炉・水缸
  o("lowTable", "core:obstacle-low-table");
  o("lowTableTea", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("lowTableDish", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("screen", "core:obstacle-folding-screen");
  o("teaStand", "core:obstacle-tea-stand");
  o("bambooScreen", "core:obstacle-bamboo-screen");
  o("guardian", "core:obstacle-guardian-statue", { appearance: palette({ body: "#bcb8ac", surface: "#d8d4c8", trim: "#7a7668" }) });   // 石獅子
  o("guardianGold", "core:obstacle-guardian-statue", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", metal: "#e8c458" }) });
  o("guardianJade", "core:obstacle-guardian-statue", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#24604f", emissive: "#a4f4d0" }) });
  o("bell", "core:obstacle-temple-bell");
  o("drum", "core:obstacle-drum-stand");
  o("drumRed", "core:obstacle-drum-stand", { appearance: palette({ body: "#b83a2c", surface: "#d8503a", trim: "#7a2218" }) });
  o("bonsai", "core:obstacle-bonsai-pedestal");
  o("moonGate", "core:obstacle-moon-gate", { appearance: palette({ body: "#b8382c", surface: "#d8503a", trim: "#6a2018", metal: "#e8c458" }) });
  o("moonGateJade", "core:obstacle-moon-gate", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#24604f", metal: "#e8c458", emissive: "#a4f4d0" }) });
  o("bench", "core:obstacle-bench");
  o("benchRed", "core:obstacle-bench", { appearance: palette({ body: "#b83a2c", surface: "#d8503a", trim: "#7a2218" }) });
  o("chair", "core:obstacle-chair");
  o("longTable", "core:obstacle-long-table");
  o("longTableDish", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("longTableCup", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("longTableFish", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fish-basket" }] });
  o("longTableFruit", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] });
  o("longTablePottery", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-pottery-set" }] });
  o("longTableCloth", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fabric-roll" }] });
  o("roundTable", "core:obstacle-round-table");
  o("banquet", "core:obstacle-banquet-table");
  o("throne", "core:obstacle-throne", { appearance: palette({ body: "#b8382c", surface: "#e8c458", trim: "#6a2018", metal: "#f0c850", fabric: "#c83a24" }) });
  o("bed", "core:obstacle-bed", { appearance: palette({ surface: "#f0ead8", fabric: "#b83a2c" }) });
  o("wardrobe", "core:obstacle-wardrobe");
  o("cupboard", "core:obstacle-cupboard");
  o("bookshelf", "core:obstacle-bookshelf");
  o("hearth", "core:obstacle-hearth", { appearance: palette({ body: "#5d554e", surface: "#7a6f65", trim: "#2e2620", emissive: "#ffb347" }) });
  o("barrels", "core:obstacle-barrel-stack");
  o("crates", "core:obstacle-crate-stack");
  o("cargo", "core:obstacle-cargo-crate");
  o("cart", "core:obstacle-handcart");
  o("well", "core:obstacle-well");
  o("columnRed", "core:obstacle-stone-column", { appearance: palette({ body: "#d8402a", surface: "#e8583a", trim: "#7a2218" }) });
  o("columnMarble", "core:obstacle-stone-column", { appearance: palette({ body: "#e4e2da", surface: "#f4f2ea", trim: "#a8aaa8" }) });
  o("columnGold", "core:obstacle-stone-column", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418" }) });
  o("columnJade", "core:obstacle-stone-column", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#24604f", emissive: "#a4f4d0" }) });
  o("armor", "core:obstacle-armor-stand");
  o("weaponRack", "core:obstacle-weapon-rack");
  o("barricade", "core:obstacle-siege-barricade");
  o("portcullis", "core:obstacle-portcullis-section");
  o("gravestone", "core:obstacle-gravestone");
  o("monument", "core:obstacle-grave-monument");                                           // 石碑
  o("standingStone", "core:obstacle-standing-stone");
  o("taihu", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#7c8c94", surface: "#a4b4ba", trim: "#4c5a60" }) });       // 太湖石
  o("taihuPale", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#a8aca8", surface: "#cccfca", trim: "#6c706c" }) });
  o("rockMoss", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#7a8a6a", surface: "#98aa84", trim: "#4e5c44" }) });
  o("tideRock", "core:obstacle-tide-pool-rock");
  o("ruinedColumn", "core:obstacle-ruined-column");
  o("stump", "core:obstacle-giant-stump");
  o("log", "core:obstacle-fallen-log");
  o("root", "core:obstacle-root-cluster");
  o("hedgeBlock", "core:obstacle-hedge-block");
  o("cypress", "core:obstacle-cypress-cluster");
  o("lily", "core:obstacle-giant-lily", { appearance: palette({ body: "#3a8a58", leaf: "#3f9a5e", stem: "#2e6a46", petal: "#f4b4c8", flowerCenter: "#f0d060" }) });
  o("spireRock", "core:obstacle-desert-rock-spire", { appearance: palette({ body: "#8a949c", surface: "#aab4ba", trim: "#58626a" }) });
  o("cloudShrine", "core:obstacle-cloud-shrine");
  o("jadeCrystal", "core:obstacle-crystal-cluster", { appearance: palette({ body: "#3cb894", surface: "#7ee8c0", trim: "#1f6a58", emissive: "#a4f4d0" }) });
  o("jadePillar", "core:obstacle-prism-pillar", { appearance: palette({ body: "#3cb894", surface: "#7ee8c0", trim: "#1f6a58", emissive: "#a4f4d0" }) });
  o("jadeObelisk", "core:obstacle-magic-obelisk", { appearance: palette({ body: "#2f9c80", surface: "#6adcb4", trim: "#1a5a4a", emissive: "#a4f4d0" }) });
  o("jadeFountain", "core:obstacle-mana-fountain", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#24604f", emissive: "#b8fce0" }) });
  o("jadeGlobe", "core:obstacle-celestial-globe", { appearance: palette({ body: "#3cb894", surface: "#9af0d0", trim: "#c8962c", metal: "#e8c458", emissive: "#b8fce0" }) });
  o("jadePortal", "core:obstacle-portal-frame", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#c8962c", metal: "#e8c458", emissive: "#b8fce0" }) });
  o("astrolabe", "core:obstacle-astrolabe", { appearance: palette({ body: "#c8962c", surface: "#f0c850", trim: "#7a5418", emissive: "#fff0a0" }) });
  o("runeMonolith", "core:obstacle-rune-monolith", { appearance: palette({ body: "#2f9c80", surface: "#6adcb4", trim: "#1a5a4a", emissive: "#a4f4d0" }) });
  o("spellbook", "core:obstacle-spellbook-pedestal", { appearance: palette({ body: "#3c9c84", surface: "#7ed6b4", trim: "#c8962c", emissive: "#fff0a0" }) });
  const stall = (name, fabric, surface = "#c8a070") => o(name, "core:obstacle-market-stall", { appearance: palette({ fabric, surface }) });
  stall("stallRed", "#c83a2a", "#a87a48"); stall("stallGold", "#e0a830", "#b08a5a"); stall("stallGreen", "#3a9a70", "#b89868"); stall("stallBlue", "#3a6aa8", "#b08a5a"); stall("stallWhite", "#ece6d6", "#b89a6a");
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("plum", "core:obstacle-broadleaf-tree", { body: "#f4d8e0", leaf: "#f8e4ea", stem: "#3e2c26", petal: "#fcecf0", flowerCenter: "#e87a9a" });   // 梅
  tree("peach", "core:obstacle-broadleaf-tree", { body: "#f0a4b8", leaf: "#f4b4c6", stem: "#4a3430", petal: "#f8c8d6", flowerCenter: "#e8587c" });  // 桃
  tree("camphor", "core:obstacle-broadleaf-tree", { body: "#3e7a3e", leaf: "#386e38", stem: "#4a3628" });
  tree("osmanthus", "core:obstacle-broadleaf-tree", { body: "#5b9a48", leaf: "#4f8a3a", stem: "#5a4030", petal: "#e8b838", flowerCenter: "#d89a20" });
  tree("ginkgo", "core:obstacle-broadleaf-tree", { body: "#e8c838", leaf: "#f0d448", stem: "#5a4030" });
  tree("maple", "core:obstacle-broadleaf-tree", { body: "#d84a2e", leaf: "#e05a36", stem: "#4a3428" });
  tree("bareTree", "core:obstacle-broadleaf-tree", { body: "#6a5a54", leaf: "#7a6a64", stem: "#3a2e28" });
  o("elderTree", "core:obstacle-baobab-tree", { appearance: palette({ body: "#3a6a36", leaf: "#3a7a3c", stem: "#5a4030" }) });                   // 村の大樟
  tree("pine", "core:obstacle-conifer-tree", { body: "#3a7048", leaf: "#3a7048", stem: "#6a4a32" });
  tree("pineDark", "core:obstacle-conifer-tree", { body: "#26523a", leaf: "#26523a", stem: "#4a3428" });
  tree("willow", "core:obstacle-willow-tree", { body: "#86b45e", leaf: "#86b45e", stem: "#5a4030" });
  tree("willowDeep", "core:obstacle-willow-tree", { body: "#5e9448", leaf: "#5e9448", stem: "#4a3628" });
  tree("bamboo", "core:obstacle-bamboo-grove", { body: "#6aa84a", leaf: "#6aa84a", stem: "#5a8a3a" });
  tree("bambooPale", "core:obstacle-bamboo-grove", { body: "#8cc05c", leaf: "#8cc05c", stem: "#7aa84c" });
  tree("bambooGold", "core:obstacle-bamboo-grove", { body: "#c8b448", leaf: "#c8b448", stem: "#a89438" });

  // ------------------------------------------------------------ decorations
  const decos = {
    lantern: "hanging-lantern", prayer: "prayer-paper", incense: "incense-burner", offering: "offering-tray", knot: "knot-charm",
    banner: "banner", awning: "canopy-trim", sign: "signboard", goods: "hanging-goods", crest: "crest-plaque", tapestry: "tapestry",
    fruit: "fruit-display", food: "food-basket", bread: "bread-tray", fish: "fish-basket", pottery: "pottery-set", cloth: "fabric-roll",
    rope: "rope-coil", bucket: "bucket", firewood: "firewood", broom: "broom", sack: "sack", basket: "basket", dish: "dish-set", cup: "cup",
    bottle: "bottle", candle: "candle", candles: "candle-cluster", rug: "rug", cushion: "cushion", futon: "blanket", book: "book", books: "book-stack", scroll: "scroll",
    brazier: "brazier-flame", bowl: "ritual-bowl", coin: "coin-pile", scale: "weighing-scale", tools: "tool-set", loom: "loom-cloth",
    bonsai: "small-bonsai", pot: "potted-plant", herb: "potted-herb", lotus: "lotus", waterLily: "water-lily", lilyPad: "lily-pad",
    reed: "reed-clump", cattail: "cattail", duckweed: "duckweed", daisy: "daisy", tulip: "tulip", rose: "rose", flower: "flower", wild: "wildflower-cluster", border: "flowerbed-border",
    tuft: "grass-tuft", tall: "tall-grass", fern: "fern", mossPatch: "moss-patch", lichen: "lichen-patch", leaves: "leaf-litter", ivy: "ivy-sprig",
    vine: "vine-runner", sapling: "sapling", bush: "small-bush", seedling: "seedling", mushroom: "small-mushroom", rootSprout: "root-sprout", hangingVine: "hanging-vine",
    pebbles: "pebble-cluster", moon: "moon-symbol", sun: "sun-symbol", wisp: "ghost-wisp", cobweb: "cobweb", crossedWeapons: "crossed-weapons", shield: "shield-display",
    rubble: "rubble", cracked: "cracked-plaster", foam: "tide-foam", wheat: "wheat-sheaf", shoots: "crop-shoots", pumpkin: "pumpkin-vine", crane: "paper-crane",
    spark: "mana-spark", sparkle: "stardust", steam: "steam-puff", vent: "steam-vent", cloudWisp: "cloud-wisp", snowDrift: "snow-drift", frost: "frost-rime",
    fairy: "fairy-ring", rune: "floor-rune", wallRune: "wall-rune", floating: "floating-rune", circle: "magic-circle", constellation: "constellation-mark",
    prism: "prism-shard", portalSparks: "portal-sparks", aurora: "aurora-ribbon", crystal: "small-crystal", glyph: "rune-glyph", spell: "spell-trail", page: "levitating-page",
    ink: "ink-splash", slender: "slender-tree", tierConifer: "tiered-conifer", geometric: "geometric-glyph", concentric: "concentric-mark", spiral: "spiral-mark",
    streetLamp: "street-lamp", graffiti: "graffiti", poster: "poster", planter: "planter-box", drain: "drain-grate", trash: "trash-bag", cardboard: "cardboard-stack",
    mudBubbles: "mud-bubbles", seaweed: "seaweed", seashell: "seashell-scatter", ember: "ember-fissure", ashPile: "ash-pile"
  };
  for (const [name, id] of Object.entries(decos)) d(name, `core:decor-${id}`);
  const ink = (name, id, pal) => d(name, `core:decor-${id}`, palette(pal));
  ink("lanternRed", "hanging-lantern", { base: "#b8241a", secondary: "#e04a30", line: "#f0c458", accent: "#ff4a2a", emissive: "#ffa060", outline: "#4a1410" });      // 紅灯籠
  ink("lanternGold", "hanging-lantern", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffb830", emissive: "#ffe090", outline: "#5a3e10" });
  ink("lanternJade", "hanging-lantern", { base: "#2f9c80", secondary: "#7ed6b4", line: "#d8fff0", accent: "#4ae0b0", emissive: "#b8fce0", outline: "#124a3c" });
  ink("bannerRed", "banner", { base: "#b8241a", secondary: "#e04a30", line: "#f0c458", accent: "#ff6a3a", emissive: "#ffd070", outline: "#4a1410" });
  ink("bannerYellow", "banner", { base: "#d8a828", secondary: "#f4cc48", line: "#c0381e", accent: "#e8581e", emissive: "#fff0a0", outline: "#5a3e10" });
  ink("bannerBlue", "banner", { base: "#2c5a98", secondary: "#4a84c8", line: "#f0e8c8", accent: "#e8c458", emissive: "#fff0c0", outline: "#102848" });
  ink("signRed", "signboard", { base: "#a8261c", secondary: "#d8402a", line: "#f4d070", accent: "#ffb030", emissive: "#ffd890", outline: "#401410" });
  ink("couplet", "scroll", { base: "#b8241a", secondary: "#e04a30", line: "#f0c458", accent: "#e8c458", emissive: "#fff0b0", outline: "#4a1410" });
  ink("goldCrest", "crest-plaque", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#e8581e", emissive: "#ffe090", outline: "#5a3e10" });
  ink("jadeRune", "floor-rune", { base: "#2f9c80", secondary: "#7ed6b4", line: "#d8fff0", accent: "#4ae0b0", emissive: "#b8fce0", outline: "#124a3c" });
  ink("jadeCircle", "magic-circle", { base: "#2f9c80", secondary: "#7ed6b4", line: "#d8fff0", accent: "#4ae0b0", emissive: "#b8fce0", outline: "#124a3c" });
  ink("jadeSpark", "mana-spark", { base: "#2f9c80", secondary: "#7ed6b4", line: "#d8fff0", accent: "#4ae0b0", emissive: "#b8fce0", outline: "#124a3c" });
  ink("goldSpark", "stardust", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  ink("embers", "brazier-flame", { base: "#a02a18", secondary: "#e8583a", line: "#ffd890", accent: "#ff7a30", emissive: "#ffb060", outline: "#40140c" });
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
export function makeScene({ id, name, description, theme = "core:scene-east-asian-shrine", palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#4a4f5c", secondary: "#7a7f8c", line: "#e8e4da", accent: "#d8402a", emissive: "#fff0c0", outline: "#1c1f26",
  body: "#7a766c", surface: "#cfc8b8", trim: "#4a4a52", metal: "#9aa0a8", fabric: "#b8503f", detail: "#d8d2c4",
  leaf: "#4f8a3a", stem: "#4a3a2a", petal: "#f0a4be", light: "#ffe8b0"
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
    if (process.env.FM16_ASCII) console.log(c.ascii());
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
// Place hand-set props. A prop whose exact cell is taken (by a reserved route, a wall, another
// prop) is snapped to the nearest free cell within `snap` cells, in a fixed deterministic order,
// so that the dressing the design asks for is not silently lost; only a prop with no free cell
// nearby is dropped (and listed by FM16_VERBOSE=1).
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
export function placeDecos(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.deco(name, x, y)) c.misses.push(`deco ${name}@${x},${y}`);
}
export function debugDump(c, id) {
  if (process.env.FM16_ASCII === id || process.env.FM16_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM16_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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

// ------------------------------------------------------------ roofs and halls
export const ROOF_SETS = Object.freeze({
  gold: ["gold", "goldB"],
  green: ["green", "greenB"],
  blue: ["blue", "blueB"],
  grey: ["grey", "greyB"],
  slate: ["slate", "slateB"],
  greyDark: ["greyDark", "greyDarkB"],
  red: ["redTile", "redTileB"],
  jade: ["jadeRoof", "jadeRoofB"],
  thatch: ["thatch", "thatchB"]
});

// Laid glazed tiles: two tones in a checker so the roof reads as tiles.
export function tileRoof(c, x0, y0, x1, y1, set = "grey") {
  const pair = ROOF_SETS[set];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, (x + y) % 2 === 0 ? pair[0] : pair[1]);
}

// A hall in front elevation, bottom row first. Each row is [kind, halfWidth]:
//   base     white marble terrace face (solid)
//   brick    grey city brick (solid); red = red palace plaster
//   pillars  alternating red pillars and a panel (lit window, lattice, white wall)
//   roof     glazed tiles
//   trim     a one-row band (gold / black lacquer) under or over an eave
// `doorway` cuts a walkable passage through the lowest rows; `eave` darkens the
// lowest edge of every roof so the layers read.
export function elevation(c, { cx, yb, rows, roof = "gold", panel = "lit", pillar = "pillar", doorway = null, ridge = "gold" }) {
  let y = yb;
  const roofRows = [];
  rows.forEach(([kind, half, option], index) => {
    for (let x = cx - half; x <= cx + half; x++) {
      const local = x - cx;
      if (kind === "roof") c.set(x, y, (x + y) % 2 === 0 ? ROOF_SETS[option || roof][0] : ROOF_SETS[option || roof][1]);
      else if (kind === "base") c.set(x, y, (x + y) % 3 === 0 ? "marbleShade" : "marbleWall");
      else if (kind === "brick") c.set(x, y, (x + y) % 4 === 0 ? "cityWallDark" : "cityWall");
      else if (kind === "jadebase") c.set(x, y, (x + y) % 3 === 0 ? "jadeDeep" : "jadeCarve");
      else if (kind === "red") c.set(x, y, (x + y) % 4 === 0 ? "redWallB" : "redWall");
      else if (kind === "trim") c.set(x, y, option || "goldTrim");
      else c.set(x, y, local % 2 === 0 ? pillar : (option || panel));
    }
    if (kind === "roof") roofRows.push({ y, half, set: option || roof });
    y--;
  });
  // eaves: a darker line along the lowest edge of each roof
  for (const row of roofRows.filter((_, i) => i % 2 === 1 || roofRows.length === 1)) {
    for (let x = cx - row.half; x <= cx + row.half; x++) if (c.get(x, row.y + 1) !== c.tok(ROOF_SETS[row.set][0]) && c.get(x, row.y + 1) !== c.tok(ROOF_SETS[row.set][1])) c.set(x, row.y, `${ROOF_SETS[row.set][1]}`);
  }
  // the doorway is cut last so that neither roofs nor eaves close it
  if (doorway) for (let index = 0; index < doorway.rows; index++) for (let x = cx - doorway.half; x <= cx + doorway.half; x++) c.set(x, yb - index, doorway.floor || "lacquerDark");
  return { top: y + 1, ridge };
}

// A Chinese shop house: tiled roof, red-lacquer pillars with lit windows.
export function house(c, { x0, y0, x1, y1, roof = "grey", wall = "white", facing = "s", windows = "lit", door = "doorRed", doorAt = null, seed = 1 }) {
  tileRoof(c, x0, y0, x1, y1, roof);
  const front = [];
  if (facing === "s") for (let x = x0; x <= x1; x++) front.push([x, y1, x - x0]);
  else if (facing === "n") for (let x = x0; x <= x1; x++) front.push([x, y0, x - x0]);
  else if (facing === "e") for (let y = y0; y <= y1; y++) front.push([x1, y, y - y0]);
  else for (let y = y0; y <= y1; y++) front.push([x0, y, y - y0]);
  const doorIndex = doorAt ?? Math.floor(front.length / 2);
  for (const [x, y, i] of front) {
    if (i === doorIndex && door) c.set(x, y, door);
    else if (i % 2 === 1 && windows && hash2(x, y, seed) < 0.9) c.set(x, y, windows);
    else c.set(x, y, i % 2 === 0 ? "pillarDark" : wall);
  }
  return { front, doorCell: front[doorIndex] };
}

// A terrace of shop houses along a straight frontage (see FM-15's townRow for the idea:
// each house is a roof pair, a front row of pillars / lit windows / one door, and
// an upper-storey band). Returns the doors so the caller can hang lanterns there.
export function shopRow(c, { x0, x1, y0, y1, facing = "s", seed = 1, minWidth = 4, maxWidth = 7, roofs = ["grey", "grey", "greyDark", "blue", "green"], walls = ["white", "white", "whiteShade", "yellowWall"], skip = [], windows = "lit", doorRate = 1 }) {
  const random = mulberry32(seed * 7919 + 31);
  const doors = [];
  let cursor = x0, index = 0;
  while (cursor <= x1) {
    if (skip.some(([a, b]) => cursor >= a && cursor <= b)) { cursor++; continue; }
    let size = minWidth + Math.floor(random() * (maxWidth - minWidth + 1));
    const stop = skip.find(([a]) => a > cursor && a <= cursor + size);
    if (stop) size = stop[0] - cursor;
    if (x1 - (cursor + size) < minWidth - 1 && x1 - cursor + 1 <= maxWidth + 2) size = x1 - cursor + 1;
    if (size < 3) { cursor += Math.max(size, 1); continue; }
    const set = roofs[Math.floor(random() * roofs.length)];
    const pair = ROOF_SETS[set];
    const wall = walls[Math.floor(random() * walls.length)];
    const a0 = cursor, a1 = cursor + size - 1;
    const frontY = facing === "s" ? y1 : y0;
    const upperY = facing === "s" ? y1 - 1 : y0 + 1;
    for (let y = y0; y <= y1; y++) for (let x = a0; x <= a1; x++) c.set(x, y, (y + index) % 2 === 0 ? pair[0] : pair[1]);
    const doorOffset = 1 + Math.floor(random() * Math.max(1, size - 2));
    for (let x = a0; x <= a1; x++) {
      const local = x - a0;
      if (local === doorOffset && random() < doorRate) { c.set(x, frontY, "doorRed"); doors.push([x, frontY, facing]); }
      else c.set(x, frontY, local % 2 === 1 ? (random() < 0.78 ? windows : "latticeLight") : "pillarDark");
      c.set(x, upperY, local % 2 === 1 && random() < 0.35 ? "windowDay" : wall);
    }
    cursor = a1 + 1;
    index++;
  }
  return doors;
}

// A paifang (memorial archway) over a route: two red pillars with small glazed
// roofs on top, a red-and-gold beam drawn across as walkable overhead floor (the
// route stays open under it, as with FM-15's torii beams).
export function paifang(c, { cx, yb, half = 3, height = 4, roof = "blue" }) {
  for (const side of [-1, 1]) {
    const px = cx + side * half;
    for (let i = 0; i < height; i++) c.set(px, yb - i, i === height - 1 ? "goldTrim" : "pillar");
    tileRoof(c, px - 1, yb - height - 1, px + 1, yb - height, roof);
    c.set(px, yb - height - 2, "goldTrim");
  }
  for (let x = cx - half + 1; x <= cx + half - 1; x++) { c.set(x, yb - height + 1, "lacquer"); c.set(x, yb - height + 2, "goldFloor"); }
}

// Open a walkable passage through a drawn building: every cell in the box becomes
// floor, keeping the colour of what was drawn there (roof tiles stay roof-coloured
// floor, pillars become lacquered boards, brick becomes dark paving), so the roof
// seems to span the passage overhead while the route stays open.
export function openPassage(c, { x0, x1, y0, y1 }) {
  const floorFor = {
    grey: "tileGrey", greyB: "tileGreyB", slate: "tileSlate", slateB: "tileSlateB", greyDark: "tileGreyDark", greyDarkB: "tileGreyDarkB",
    cityWall: "slabDark", cityWallDark: "slabDark", battlement: "slabDark", marbleWall: "marbleGrey", marbleShade: "marbleGrey"
  };
  const names = new Map([...c.terrainNames.entries()].map(([name, ch]) => [ch, name]));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const name = names.get(c.get(x, y));
    if (name && c.isWall(c.get(x, y))) c.set(x, y, floorFor[name] || (/^pillar|lit|door|lattice|window/.test(name) ? "lacquerDark" : "slabDark"));
  }
}
