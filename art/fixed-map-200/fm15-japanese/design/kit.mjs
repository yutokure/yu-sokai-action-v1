// FM-15 Japanese — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one Japanese pack: grey kawara roofs, straw thatch and
// cedar-bark shrine roofs over white plaster and dark-lattice facades, vermilion
// lacquer, raked white gravel, moss and stone, tatami and hinoki boards, paper
// lanterns, stone lanterns and torii.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials) and Core objects / decorations. The kit
// owns no game rules; every map still goes through the shared layout compiler,
// the production MOD 3.0 validator and the review analysis in build-fm15.mjs.
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm15",
  name: "Fixed Map 200 FM15 — Japanese",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-15 Japanese theme pack: ten authored fixed-tile maps — a post-town road, a shrine approach, a mountain shrine, a five-storey pagoda precinct, a castle town, a stroll garden, an onsen inn, a fishing village, a bamboo path and an old highway on a night of yokai.",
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
export function japaneseKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = used => { const ch = takeChar(POOL, used); used.add(ch); return ch; };
  const f = (name, material, appearance) => c.floor(name, take(usedTerrain), STD, material, appearance);
  const w = (name, material, appearance) => c.wall(name, take(usedTerrain), STD, material, appearance);
  const o = (name, asset, options) => c.object(name, take(usedObject), asset, options);
  const d = (name, asset, appearance) => c.decoration(name, take(usedDeco), asset, appearance);

  // ----------------------------------------------------------------- floors
  f("stone", "surface-polished-stone", { tint: "#d6d0c2", ...hsv(0.85, 0.98) });          // 石畳
  f("stoneWarm", "surface-polished-stone", { tint: "#e0d2b6", ...hsv(0.9, 1.0) });
  f("stoneDark", "surface-polished-stone", { tint: "#8c8f98", ...hsv(0.8, 0.78) });
  f("stoneMoss", "surface-polished-stone", { tint: "#b8c49a", ...hsv(0.9, 0.9) });
  f("cobble", "surface-cobblestone", { tint: "#c9c2b4", ...hsv(0.85, 0.95) });
  f("cobbleMoss", "surface-cobblestone", { tint: "#b4c496", ...hsv(0.95, 0.9) });
  f("shirasu", "surface-gravel", { tint: "#f4f0e4", ...hsv(0.45, 1.2) });                // 白砂
  f("shirasuB", "surface-gravel", { tint: "#e8e4d6", ...hsv(0.5, 1.12) });
  f("gravel", "surface-gravel", { tint: "#cfc7b6", ...hsv(0.8, 0.95) });                 // 玉砂利
  f("gravelDark", "surface-gravel", { tint: "#8f8a80", ...hsv(0.8, 0.78) });
  f("dirt", "surface-dirt", { tint: "#c8a878", ...hsv(0.9, 0.98) });                     // 土の道
  f("dirtDark", "surface-dirt", { tint: "#9a7a58", ...hsv(0.9, 0.82) });
  f("trail", "surface-trail", { tint: "#d4b88a", ...hsv(0.9, 1.0) });
  f("mud", "surface-mud", undefined);
  f("grass", "surface-grass", { tint: "#9ac860", ...hsv(0.95, 1.0) });
  f("grassDeep", "surface-grass", { tint: "#6a9a48", ...hsv(1.0, 0.8) });
  f("grassPale", "surface-grass", { tint: "#d4e090", ...hsv(0.85, 1.05) });
  f("moss", "surface-moss", { tint: "#8aac5a", ...hsv(1.0, 0.9) });
  f("mossDeep", "surface-moss", { tint: "#5e8a46", ...hsv(1.05, 0.72) });
  f("forest", "surface-forest-floor", undefined);
  f("forestDeep", "surface-forest-floor", hsv(0.9, 0.66));
  f("bambooLeaf", "surface-dirt", { tint: "#c6b472", ...hsv(0.85, 0.96) });       // 笹の落ち葉
  f("blossom", "surface-grass", { tint: "#f2c8d6", ...hsv(0.55, 1.12) });                 // 桜の花びら
  f("blossomB", "surface-grass", { tint: "#e8b0c4", ...hsv(0.6, 1.05) });
  f("maple", "surface-forest-floor", { tint: "#d88a5a", ...hsv(1.0, 1.0) });             // 紅葉の絨毯
  f("farmland", "surface-farmland", undefined);
  f("sand", "surface-sand", undefined);
  f("sandWet", "surface-sand", hsv(0.85, 0.72));
  f("rock", "surface-rough-rock", { tint: "#a8a8a4", ...hsv(0.7, 0.9) });
  f("shallow", "surface-shallow-water", undefined);
  f("shallowJade", "surface-shallow-water", { tint: "#9adcc8", ...hsv(0.8, 1.08) });
  f("river", "surface-river", undefined);
  f("deepWater", "surface-deep-water", undefined);
  f("bank", "surface-riverbank", undefined);
  f("onsen", "surface-shallow-water", { tint: "#b8e8e0", ...hsv(0.45, 1.25) });         // 湯
  f("wood", "surface-wood-floor", { tint: "#d8b484", ...hsv(0.9, 1.0) });                // 檜の板
  f("woodDark", "surface-wood-floor", { tint: "#9a7048", ...hsv(0.85, 0.8) });
  f("woodPale", "surface-wood-floor", { tint: "#ecd2a6", ...hsv(0.7, 1.12) });
  f("tatami", "surface-wood-floor", { tint: "#c8d08c", ...hsv(0.55, 1.05) });            // 畳
  f("tatamiB", "surface-wood-floor", { tint: "#b8c47c", ...hsv(0.6, 0.98) });
  f("lacquer", "surface-wood-floor", { tint: "#d8452c", ...hsv(1.1, 0.95) });            // 朱の板
  f("snow", "surface-snow", undefined);
  f("ice", "surface-ice", undefined);
  f("ash", "surface-ash", hsv(0.7, 0.85));

  // ------------------------------------------------------------------ walls
  // Roofs are bright "as-wall" floor textures in two alternating tones so a roof
  // reads as laid tiles; facades use the near-white concrete / snow texture.
  w("kawara", "surface-cobblestone-as-wall", { tint: "#8a96aa", ...hsv(0.7, 0.92) });     // 本瓦
  w("kawaraB", "surface-cobblestone-as-wall", { tint: "#78849a", ...hsv(0.7, 0.84) });
  w("kawaraDark", "surface-cobblestone-as-wall", { tint: "#5e6678", ...hsv(0.7, 0.75) });
  w("kawaraDarkB", "surface-cobblestone-as-wall", { tint: "#505868", ...hsv(0.7, 0.68) });
  w("thatch", "surface-wood-floor-as-wall", { tint: "#e8d28e", ...hsv(0.8, 1.02) });       // 茅葺
  w("thatchB", "surface-wood-floor-as-wall", { tint: "#d6bd78", ...hsv(0.8, 0.92) });
  w("bark", "surface-wood-floor-as-wall", { tint: "#9a7a58", ...hsv(0.75, 0.82) });        // 檜皮葺
  w("barkB", "surface-wood-floor-as-wall", { tint: "#8a6a4a", ...hsv(0.75, 0.74) });
  w("plank", "surface-wood-floor-as-wall", { tint: "#e6c08a", ...hsv(0.85, 1.08) });             // 甲板の板
  w("plankB", "surface-wood-floor-as-wall", { tint: "#d2a974", ...hsv(0.85, 0.98) });
  w("copper", "surface-cobblestone-as-wall", { tint: "#84c4a8", ...hsv(0.95, 1.0) });      // 緑青の銅屋根
  w("copperB", "surface-cobblestone-as-wall", { tint: "#70b098", ...hsv(0.95, 0.9) });
  w("plaster", "surface-concrete-as-wall", { tint: "#f6f0e0", ...hsv(0.8, 0.98) });        // 白漆喰
  w("plasterShade", "surface-concrete-as-wall", { tint: "#d8d2c2", ...hsv(0.8, 0.88) });
  w("plasterBlack", "surface-concrete-as-wall", { tint: "#4a4a54", ...hsv(0.6, 0.55) });   // 黒漆喰
  w("plasterEarth", "surface-concrete-as-wall", { tint: "#c8a47a", ...hsv(0.9, 0.9) });    // 土壁
  w("lattice", "surface-wood-floor-as-wall", hsv(0.78, 0.46));                              // 格子
  w("latticeLight", "surface-wood-floor-as-wall", { tint: "#b08a60", ...hsv(0.8, 0.7) });
  w("shoji", "surface-snow-as-wall", { tint: "#fff4d2", ...hsv(0.7, 1.0) });               // 障子（灯り）
  w("shojiDay", "surface-snow-as-wall", { tint: "#f4f2ea", ...hsv(0.5, 1.0) });
  w("door", "surface-wood-floor-as-wall", { tint: "#8a5a38", ...hsv(0.9, 0.72) });
  w("vermilion", "surface-brick-as-wall", { tint: "#ee5a38", ...hsv(1.15, 1.0) });         // 朱
  w("vermilionB", "surface-brick-as-wall", { tint: "#d44a2e", ...hsv(1.15, 0.9) });
  w("lacquerBlack", "surface-brick-as-wall", { tint: "#3a2c30", ...hsv(0.6, 0.5) });       // 黒漆
  w("gold", "surface-snow-as-wall", { tint: "#f0c850", ...hsv(1.2, 1.05) });               // 金具
  w("ishigaki", "wall-stone", { tint: "#b4ac9c", ...hsv(0.7, 0.9) });                      // 石垣
  w("ishigakiDark", "wall-stone", hsv(0.8, 0.62));
  w("stoneWall", "wall-stone", { tint: "#c8c2b2", ...hsv(0.7, 1.0) });
  w("fence", "wall-wood", undefined);                                                       // 板塀
  w("fenceDark", "wall-wood", hsv(0.8, 0.6));
  w("brickWall", "wall-brick", undefined);
  w("cliff", "wall-cliff-rock", undefined);
  w("cliffMoss", "wall-cliff-rock", { tint: "#98b080", ...hsv(0.9, 0.82) });
  w("rockWall", "surface-rough-rock-as-wall", { tint: "#78808c", ...hsv(0.7, 0.7) });
  w("earthBank", "wall-earth-bank", undefined);
  w("canal", "wall-canal", undefined);
  w("hedge", "surface-grass-as-wall", { tint: "#78a850", ...hsv(1.05, 0.62) });           // 生垣
  w("cedar", "surface-moss-as-wall", { tint: "#5e8e56", ...hsv(1.0, 0.82) });                              // 杉
  w("cedarDeep", "surface-moss-as-wall", { tint: "#456e48", ...hsv(1.0, 0.62) });
  w("bamboo", "surface-grass-as-wall", { tint: "#7cc058", ...hsv(1.1, 0.74) });           // 竹
  w("bambooDeep", "surface-grass-as-wall", { tint: "#5a9a44", ...hsv(1.1, 0.55) });
  w("bambooLight", "surface-grass-as-wall", { tint: "#98d860", ...hsv(1.1, 0.9) });          // 竹の幹（明）
  w("bambooNode", "surface-grass-as-wall", { tint: "#d0e87c", ...hsv(1.0, 1.0) });           // 竹の節
  w("bambooShade", "surface-grass-as-wall", { tint: "#3a7040", ...hsv(1.1, 0.42) });        // 幹の間の影
  w("mossWall", "surface-moss-as-wall", hsv(1, 0.55));
  w("deepWaterWall", "surface-deep-water-as-wall", undefined);
  w("riverWall", "surface-river-as-wall", undefined);
  w("snowRoof", "surface-snow-as-wall", undefined);
  w("iceWall", "wall-ice", undefined);
  w("night", "surface-cliff-as-wall", hsv(0.5, 0.22));

  // ---------------------------------------------------------------- objects
  o("torii", "core:obstacle-torii");
  o("toriiRed", "core:obstacle-torii", { appearance: palette({ body: "#d8402a", surface: "#e8583a", trim: "#2a2a30", metal: "#2a2a30" }) });
  o("lantern", "core:obstacle-stone-lantern");
  o("lanternMoss", "core:obstacle-stone-lantern", { appearance: palette({ body: "#7f8b72", surface: "#9aa688", trim: "#566048" }) });
  o("lanternGlow", "core:obstacle-stone-lantern", { appearance: palette({ emissive: "#ffd070" }) });
  o("lanternBlue", "core:obstacle-stone-lantern", { appearance: palette({ body: "#5a6a88", surface: "#7a8aa8", trim: "#3a4660", emissive: "#7ad8ff" }) });
  o("altar", "core:obstacle-shrine-altar");
  o("lowTable", "core:obstacle-low-table");
  o("lowTableTea", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("lowTableDish", "core:obstacle-low-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("screen", "core:obstacle-folding-screen");
  o("teaStand", "core:obstacle-tea-stand");
  o("bambooScreen", "core:obstacle-bamboo-screen");
  o("guardian", "core:obstacle-guardian-statue");
  o("guardianMoss", "core:obstacle-guardian-statue", { appearance: palette({ body: "#7f8b72", surface: "#9aa688", trim: "#566048" }) });
  o("bell", "core:obstacle-temple-bell");
  o("drum", "core:obstacle-drum-stand");
  o("bonsai", "core:obstacle-bonsai-pedestal");
  o("gate3", "core:obstacle-moon-gate");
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
  o("bed", "core:obstacle-bed", { appearance: palette({ surface: "#f0ead8", fabric: "#4a6a8a" }) });
  o("wardrobe", "core:obstacle-wardrobe");
  o("cupboard", "core:obstacle-cupboard");
  o("bookshelf", "core:obstacle-bookshelf");
  o("hearth", "core:obstacle-hearth", { appearance: palette({ body: "#5d554e", surface: "#7a6f65", trim: "#2e2620", emissive: "#ffb347" }) });
  o("barrels", "core:obstacle-barrel-stack");
  o("crates", "core:obstacle-crate-stack");
  o("cargo", "core:obstacle-cargo-crate");
  o("cart", "core:obstacle-handcart");
  o("well", "core:obstacle-well");
  o("column", "core:obstacle-stone-column", { appearance: palette({ body: "#7a4a30", surface: "#9a6240", trim: "#4a2c1c" }) });
  o("columnRed", "core:obstacle-stone-column", { appearance: palette({ body: "#d8402a", surface: "#e8583a", trim: "#7a2218" }) });
  o("columnStone", "core:obstacle-stone-column");
  o("armor", "core:obstacle-armor-stand");
  o("spearRack", "core:obstacle-weapon-rack");
  o("gravestone", "core:obstacle-gravestone");
  o("monument", "core:obstacle-grave-monument");
  o("standingStone", "core:obstacle-standing-stone");
  o("gardenRock", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#8a8c88", surface: "#a8aaa4", trim: "#5a5c58" }) });
  o("gardenRockMoss", "core:obstacle-glacier-boulder", { appearance: palette({ body: "#7a8a6a", surface: "#98aa84", trim: "#4e5c44" }) });
  o("tideRock", "core:obstacle-tide-pool-rock");
  o("driftwood", "core:obstacle-driftwood-pile");
  o("boat", "core:obstacle-shipwreck-section", { appearance: palette({ body: "#7a5632", surface: "#a07a4a", trim: "#3a2616", fabric: "#e8e0cc" }) });
  o("boatBlue", "core:obstacle-shipwreck-section", { appearance: palette({ body: "#3a5a7a", surface: "#6a8aa8", trim: "#20344a", fabric: "#e8e0cc" }) });
  o("brokenArch", "core:obstacle-broken-arch");
  o("ruinedColumn", "core:obstacle-ruined-column");
  o("stump", "core:obstacle-giant-stump");
  o("sacredTree", "core:obstacle-baobab-tree", { appearance: palette({ body: "#2f5a2c", leaf: "#2a5a2e", stem: "#4a3a2c" }) });
  o("log", "core:obstacle-fallen-log");
  o("root", "core:obstacle-root-cluster");
  o("hedgeBlock", "core:obstacle-hedge-block");
  o("mushroom", "core:obstacle-giant-mushroom");
  o("cypress", "core:obstacle-cypress-cluster");
  o("lily", "core:obstacle-giant-lily");
  o("cloudShrine", "core:obstacle-cloud-shrine");
  o("magicObelisk", "core:obstacle-magic-obelisk");
  const stall = (name, fabric, surface = "#c8a070") => o(name, "core:obstacle-market-stall", { appearance: palette({ fabric, surface }) });
  stall("stallIndigo", "#2e4a7a", "#b08a5a"); stall("stallRed", "#c0453a"); stall("stallWhite", "#ece6d6", "#b89a6a"); stall("stallGreen", "#4a7a52");
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("sakura", "core:obstacle-broadleaf-tree", { body: "#f0b4c8", leaf: "#f4c4d4", stem: "#5a4034", petal: "#f8d4e0", flowerCenter: "#e87a9a" });
  tree("sakuraDeep", "core:obstacle-broadleaf-tree", { body: "#e898b4", leaf: "#eca8c0", stem: "#5a4034", petal: "#f4c0d4", flowerCenter: "#d8587c" });
  tree("maple", "core:obstacle-broadleaf-tree", { body: "#d84a2e", leaf: "#e05a36", stem: "#4a3428" });
  tree("mapleGold", "core:obstacle-broadleaf-tree", { body: "#e0a030", leaf: "#e8b040", stem: "#4a3428" });
  tree("zelkova", "core:obstacle-broadleaf-tree", { body: "#5b9a48", leaf: "#4f8a3a", stem: "#5a4030" });
  tree("ginkgo", "core:obstacle-broadleaf-tree", { body: "#e8c838", leaf: "#f0d448", stem: "#5a4030" });
  tree("cedarTree", "core:obstacle-conifer-tree", { body: "#2a5a40", leaf: "#2a5a40", stem: "#4a3428" });
  tree("cedarDark", "core:obstacle-conifer-tree", { body: "#1e4434", leaf: "#1e4434", stem: "#3a2a20" });
  tree("pine", "core:obstacle-conifer-tree", { body: "#3a7048", leaf: "#3a7048", stem: "#6a4a32" });
  tree("pineSnow", "core:obstacle-conifer-tree", { body: "#d4e4ea", leaf: "#dcecf2", stem: "#4a3428" });
  tree("willow", "core:obstacle-willow-tree", { body: "#7aa456", leaf: "#7aa456", stem: "#5a4030" });
  tree("bamboo", "core:obstacle-bamboo-grove", { body: "#6aa84a", leaf: "#6aa84a", stem: "#5a8a3a" });
  tree("bambooPale", "core:obstacle-bamboo-grove", { body: "#8cc05c", leaf: "#8cc05c", stem: "#7aa84c" });
  tree("bambooNight", "core:obstacle-bamboo-grove", { body: "#3a6a60", leaf: "#3a6a60", stem: "#2a5048" });
  tree("bareTree", "core:obstacle-broadleaf-tree", { body: "#6a5a54", leaf: "#7a6a64", stem: "#3a2e28" });

  // ------------------------------------------------------------ decorations
  const decos = {
    lantern: "hanging-lantern", prayer: "prayer-paper", incense: "incense-burner", offering: "offering-tray", knot: "knot-charm",
    banner: "banner", noren: "canopy-trim", sign: "signboard", goods: "hanging-goods", crest: "crest-plaque",
    fruit: "fruit-display", food: "food-basket", dango: "bread-tray", fish: "fish-basket", pottery: "pottery-set", cloth: "fabric-roll",
    rope: "rope-coil", bucket: "bucket", firewood: "firewood", broom: "broom", sack: "sack", basket: "basket", dish: "dish-set", cup: "cup",
    bottle: "bottle", candle: "candle", candles: "candle-cluster", rug: "rug", cushion: "cushion", futon: "blanket", book: "book", scroll: "scroll",
    brazier: "brazier-flame", bowl: "ritual-bowl", coin: "coin-pile", scale: "weighing-scale", tools: "tool-set", loom: "loom-cloth",
    bonsai: "small-bonsai", pot: "potted-plant", herb: "potted-herb", lotus: "lotus", waterLily: "water-lily", lilyPad: "lily-pad",
    reed: "reed-clump", cattail: "cattail", duckweed: "duckweed", daisy: "daisy", tulip: "tulip", flower: "flower", wild: "wildflower-cluster",
    tuft: "grass-tuft", tall: "tall-grass", fern: "fern", mossPatch: "moss-patch", lichen: "lichen-patch", leaves: "leaf-litter", ivy: "ivy-sprig",
    vine: "vine-runner", sapling: "sapling", bush: "small-bush", seedling: "seedling", mushroom: "small-mushroom", rootSprout: "root-sprout",
    pebbles: "pebble-cluster", moon: "moon-symbol", sun: "sun-symbol", wisp: "ghost-wisp", eye: "eye-symbol", cobweb: "cobweb",
    feather: "feather-scatter", rubble: "rubble", cracked: "cracked-plaster", foam: "tide-foam", shells: "seashell-scatter", starfish: "starfish",
    seaweed: "seaweed", barnacles: "barnacles", beachgrass: "beachgrass", mudBubbles: "mud-bubbles", wheat: "wheat-sheaf", shoots: "crop-shoots",
    pumpkin: "pumpkin-vine", crane: "paper-crane", spark: "mana-spark", sparkle: "stardust", steam: "steam-puff", vent: "steam-vent",
    cloudWisp: "cloud-wisp", snowDrift: "snow-drift", frost: "frost-rime", ice: "ice-crystals", fairy: "fairy-ring", rune: "floor-rune",
    wallRune: "wall-rune", floating: "floating-rune", circle: "magic-circle", skull: "skull", bonePile: "bone-pile", graveCandle: "grave-candle",
    ectoplasm: "ectoplasm", tribal: "tribal-mark", petalsGlow: "portal-sparks", sulfur: "sulfur-deposit", salt: "salt-crystals", stain: "fluid-stain"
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
    if (process.env.FM15_ASCII) console.log(c.ascii());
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
  if (process.env.FM15_ASCII === id || process.env.FM15_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM15_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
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

// Paint a roofed building: two alternating roof tones, plaster / lattice front
// with shoji windows and a door. `facing` is the side the front looks at.
export function house(c, { x0, y0, x1, y1, roof = ["kawara", "kawaraB"], wall = "plaster", facing = "s", windows = "shoji", door = "door", doorAt = null, seed = 1, eaves = 0 }) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, y % 2 === 0 ? roof[0] : roof[1]);
  const front = [];
  if (facing === "s") for (let x = x0; x <= x1; x++) front.push([x, y1, x - x0]);
  else if (facing === "n") for (let x = x0; x <= x1; x++) front.push([x, y0, x - x0]);
  else if (facing === "e") for (let y = y0; y <= y1; y++) front.push([x1, y, y - y0]);
  else for (let y = y0; y <= y1; y++) front.push([x0, y, y - y0]);
  const span = front.length;
  const doorIndex = doorAt ?? Math.floor(span / 2);
  for (const [x, y, i] of front) {
    if (i === doorIndex && door) c.set(x, y, door);
    else if (i % 2 === 1 && windows && hash2(x, y, seed) < 0.9) c.set(x, y, windows);
    else c.set(x, y, wall);
  }
  return { front, doorCell: front[doorIndex] };
}

// ------------------------------------------------------------- machiya rows
export const ROOF_SETS = Object.freeze({
  kawara: ["kawara", "kawaraB"],
  kawaraDark: ["kawaraDark", "kawaraDarkB"],
  thatch: ["thatch", "thatchB"],
  bark: ["bark", "barkB"],
  copper: ["copper", "copperB"]
});

// A terrace of town houses along a straight frontage. `facing` is the side the
// facade looks at ("s" = front on the bottom row, "n" = top row). Every house
// gets a roof pair, a plaster tone, a lattice front with lit shoji and a door;
// `tall` adds a plaster upper-storey band above the front. Returns the doors so
// the caller can hang noren and lanterns where people actually enter.
export function townRow(c, { x0, x1, y0, y1, facing = "s", seed = 1, minWidth = 4, maxWidth = 7, roofs = ["kawara", "kawara", "kawaraDark", "thatch", "bark"], walls = ["plaster", "plaster", "plasterBlack", "plasterEarth"], skip = [], windows = "shoji", doorRate = 1 }) {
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
    const roof = ROOF_SETS[roofs[Math.floor(random() * roofs.length)]];
    const wall = walls[Math.floor(random() * walls.length)];
    const a0 = cursor, a1 = cursor + size - 1;
    const frontY = facing === "s" ? y1 : y0;
    const upperY = facing === "s" ? y1 - 1 : y0 + 1;
    for (let y = y0; y <= y1; y++) for (let x = a0; x <= a1; x++) c.set(x, y, (y + index) % 2 === 0 ? roof[0] : roof[1]);
    const doorOffset = 1 + Math.floor(random() * Math.max(1, size - 2));
    for (let x = a0; x <= a1; x++) {
      const local = x - a0;
      if (local === doorOffset && random() < doorRate) { c.set(x, frontY, "door"); doors.push([x, frontY, facing]); }
      else c.set(x, frontY, local % 2 === 1 ? (random() < 0.78 ? windows : "latticeLight") : "lattice");
      c.set(x, upperY, local % 2 === 1 && random() < 0.35 ? "shojiDay" : wall);
    }
    cursor = a1 + 1;
    index++;
  }
  return doors;
}
