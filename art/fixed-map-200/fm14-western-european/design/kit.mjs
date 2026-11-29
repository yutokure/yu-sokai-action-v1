// FM-14 Western / European — shared design vocabulary.
//
// One place defines the pack's material language so that ten very different
// places still read as one European pack: terracotta / slate / thatch / verdigris
// roofs, cream, ochre, rose and blue plaster facades with lit windows, cobbled
// lanes, flagged squares and pale polished stone for civic buildings.
//
// Everything refers to real asset IDs only: Standard Tiles materials
// (yu-standard-tiles:standard-materials), Fantasy Realms Crown materials
// (fantasy-crown:materials) and Core objects / decorations. The kit owns no game
// rules; every map still goes through the shared layout compiler, the production
// MOD 3.0 validator and the review analysis in build-fm14.mjs.
import { Canvas, curve, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { routeCells } from "../../../../tools/fixed-map-200/map-qa.mjs";

export { Canvas, curve, makeNoise, mulberry32, toSource };
export const STD = "yu-standard-tiles:standard-materials";
export const CROWN = "fantasy-crown:materials";
export const PACKAGE = Object.freeze({
  id: "fixed-map-200-fm14",
  name: "Fixed Map 200 FM14 — Western / European",
  version: "1.0.0",
  author: "Yu Sokai Action Project",
  description: "FM-14 Western / European theme pack: ten authored fixed-tile maps — cobbled old town, market square, canal town, Gothic church, noble manor, stone tavern, clock tower plaza, fortress gate, harbour warehouses and a snow mountain city.",
  features: ["core-procedural-assets-v1"]
});

export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
export const palette = value => ({ palette: value });

const POOL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&*+-/:;<=>?@^_`{|}~ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþ"];
const takeChar = (pool, used) => {
  for (const ch of pool) if (!used.has(ch)) return ch;
  throw new Error("legend character pool exhausted");
};

// Register the shared vocabulary on a canvas and return the registration helpers
// plus the named token tables the map scripts use.
export function westernKit(c) {
  const usedTerrain = new Set(), usedObject = new Set(), usedDeco = new Set();
  const take = (used, wanted) => {
    const ch = wanted && !used.has(wanted) ? wanted : takeChar(POOL, used);
    used.add(ch);
    return ch;
  };
  const f = (name, material, appearance, ch, set = STD) => c.floor(name, take(usedTerrain, ch), set, material, appearance);
  const w = (name, material, appearance, ch, set = STD) => c.wall(name, take(usedTerrain, ch), set, material, appearance);
  const o = (name, asset, options, ch) => c.object(name, take(usedObject, ch), asset, options);
  const d = (name, asset, appearance, ch) => c.decoration(name, take(usedDeco, ch), asset, appearance);

  // ----------------------------------------------------------------- floors
  f("cobble", "surface-cobblestone", undefined, "c");
  f("cobbleWarm", "surface-cobblestone", { tint: "#f2e4c8", ...hsv(0.9, 1.08) }, "C");
  f("cobbleWet", "surface-cobblestone", { tint: "#bccbdb", ...hsv(0.85, 0.94) }, "w");
  f("cobbleDark", "surface-cobblestone", hsv(0.8, 0.7), "D");
  f("cobbleMoss", "surface-cobblestone", { tint: "#c4d4a8", ...hsv(0.95, 0.95) }, "_");
  f("paved", "surface-paved-road", undefined, "p");
  f("flag", "surface-polished-stone", { tint: "#d9d0c2", ...hsv(0.9, 0.95) }, "f");
  f("flagBright", "surface-polished-stone", hsv(0.7, 1.12), "F");
  f("flagDark", "surface-polished-stone", { tint: "#9c9ca8", ...hsv(0.8, 0.8) }, "a");
  f("flagRose", "surface-polished-stone", { tint: "#e3c3b8", ...hsv(0.9, 0.98) }, "x");
  f("brick", "surface-brick", undefined, "b");
  f("brickPale", "surface-brick", hsv(0.55, 1.12), "B");
  f("brickDeep", "surface-brick", hsv(1.1, 0.8), "X");
  f("gravel", "surface-gravel", undefined, "v");
  f("gravelWarm", "surface-gravel", { tint: "#e8d8b8" }, "V");
  f("dirt", "surface-dirt", undefined, "d");
  f("trail", "surface-trail", undefined, "t");
  f("grass", "surface-grass", undefined, "g");
  f("grassDeep", "surface-grass", hsv(1.05, 0.8), "G");
  f("grassPale", "surface-grass", { tint: "#d8e8a8", ...hsv(0.85, 1.05) }, "h");
  f("moss", "surface-moss", hsv(0.9, 0.82), "m");
  f("forestFloor", "surface-forest-floor", undefined, "e");
  f("farmland", "surface-farmland", undefined, "y");
  f("sand", "surface-sand", undefined, "n");
  f("bank", "surface-riverbank", undefined, "r");
  f("shallow", "surface-shallow-water", undefined, "s");
  f("river", "surface-river", undefined, "R");
  f("wood", "surface-wood-floor", undefined, "k");
  f("woodDark", "surface-wood-floor", hsv(0.72, 0.7), "K");
  f("woodWarm", "surface-wood-floor", { tint: "#d9a066", ...hsv(0.9, 0.95) }, "u");
  f("plasterFloor", "surface-concrete", { tint: "#e8dcc4" }, "z");
  f("snow", "surface-snow", undefined, "o");
  f("ice", "surface-ice", undefined, "i");
  f("rock", "surface-rough-rock", undefined, "q");
  f("carpet", "surface-wood-floor", { tint: "#a8343a", ...hsv(1.1, 0.9) }, "E");

  // ------------------------------------------------------------------ walls
  w("stone", "wall-stone", undefined, "#");
  w("stoneLight", "wall-stone", { tint: "#d2cabc", ...hsv(0.7, 1.08) }, "Q");
  w("stoneDark", "wall-stone", hsv(0.8, 0.66), "O");
  w("stoneWarm", "wall-stone", { tint: "#d8c4a0" }, "$");
  // Roofs are bright "as-wall" floor textures (no beveled blob edge), in two
  // alternating tones so a roof reads as laid tiles; plaster uses the near-white snow
  // texture so a tint is the plaster colour; windows and doors are small bright cells.
  w("terracotta", "surface-brick-as-wall", { tint: "#f0a583", ...hsv(1.05, 1.05) }, "H");
  w("terracottaB", "surface-brick-as-wall", { tint: "#e4906e", ...hsv(1.1, 0.96) }, "h");
  w("roofDeep", "surface-brick-as-wall", { tint: "#c4745a", ...hsv(1.1, 0.95) }, "J");
  w("roofDeepB", "surface-brick-as-wall", { tint: "#b4644c", ...hsv(1.1, 0.9) }, "j");
  w("slate", "surface-cobblestone-as-wall", { tint: "#96aacc", ...hsv(1.0, 1.0) }, "S");
  w("slateB", "surface-cobblestone-as-wall", { tint: "#8499bd", ...hsv(1.0, 0.92) }, "s");
  w("slateBlue", "surface-brick-as-wall", { hsv: { hue: 200, saturation: 0.42, value: 1.12 } }, "Z");
  w("slateBlueB", "surface-brick-as-wall", { hsv: { hue: 200, saturation: 0.42, value: 1.0 } }, "z");
  w("thatch", "surface-wood-floor-as-wall", { tint: "#eed48c", ...hsv(0.85, 1.05) }, "T");
  w("thatchB", "surface-wood-floor-as-wall", { tint: "#dcc078", ...hsv(0.85, 0.95) }, "t");
  w("verdigris", "surface-cobblestone-as-wall", { tint: "#84d2ba", ...hsv(1.0, 1.0) }, "E");
  w("verdigrisB", "surface-cobblestone-as-wall", { tint: "#70bca6", ...hsv(1.0, 0.92) }, "e");
  w("stone", "wall-stone", undefined, "#");
  w("stoneLight", "wall-stone", { tint: "#d2cabc", ...hsv(0.7, 1.08) }, "Q");
  w("stoneDark", "wall-stone", hsv(0.8, 0.66), "O");
  w("stoneWarm", "wall-stone", { tint: "#d8c4a0" }, "$");
  w("brickWall", "wall-brick", undefined, "%");
  w("plaster", "surface-concrete-as-wall", { tint: "#f2e6c8", ...hsv(0.9, 0.94) }, "P");
  w("plasterYellow", "surface-concrete-as-wall", { tint: "#f0d68c", ...hsv(0.9, 0.96) }, "Y");
  w("plasterRose", "surface-concrete-as-wall", { tint: "#eebcab", ...hsv(0.9, 0.96) }, "M");
  w("plasterBlue", "surface-concrete-as-wall", { tint: "#b8cfe8", ...hsv(0.9, 0.96) }, "U");
  w("plasterGreen", "surface-concrete-as-wall", { tint: "#c4dcae", ...hsv(0.9, 0.96) }, "&");
  w("timber", "surface-wood-floor-as-wall", hsv(0.8, 0.5), "W");
  w("timberDark", "surface-wood-floor-as-wall", hsv(0.8, 0.4), "X");
  w("windowWarm", "surface-snow-as-wall", { tint: "#ffe9a0", ...hsv(0.85, 1.0) }, "l");
  w("windowDay", "surface-shallow-water-as-wall", { ...hsv(0.7, 1.05) }, "L");
  w("windowDark", "surface-deep-water-as-wall", hsv(0.6, 0.9), "N");
  w("door", "surface-wood-floor-as-wall", { tint: "#b0743f", ...hsv(0.95, 0.78) }, "1");
  w("doorRed", "surface-wood-floor-as-wall", { tint: "#c4553f", ...hsv(1.1, 0.82) }, "2");
  w("chimney", "surface-brick-as-wall", hsv(0.9, 0.5), "3");
  // Stained glass: near-white texture with a strong tint reads as coloured glass.
  w("glassRed", "surface-snow-as-wall", { tint: "#e24a4a", ...hsv(1.2, 1.0) }, "\u00a1");
  w("glassBlue", "surface-snow-as-wall", { tint: "#4a78e0", ...hsv(1.2, 1.0) }, "\u00a2");
  w("glassGold", "surface-snow-as-wall", { tint: "#f0c040", ...hsv(1.2, 1.05) }, "\u00a3");
  w("glassGreen", "surface-snow-as-wall", { tint: "#40b070", ...hsv(1.2, 1.0) }, "\u00a4");
  w("glassViolet", "surface-snow-as-wall", { tint: "#9a58d8", ...hsv(1.2, 1.0) }, "\u00a5");
  // Warehouse roofs: corrugated metal in rust and verdigris.
  w("roofRust", "surface-metal-floor-as-wall", { tint: "#d8946a", ...hsv(1.0, 1.1) }, "\u00c0");
  w("roofRustB", "surface-metal-floor-as-wall", { tint: "#c4825a", ...hsv(1.0, 1.0) }, "\u00c1");
  w("roofTeal", "surface-metal-floor-as-wall", { tint: "#78b8b0", ...hsv(1.0, 1.1) }, "\u00c2");
  w("roofTealB", "surface-metal-floor-as-wall", { tint: "#68a8a0", ...hsv(1.0, 1.0) }, "\u00c3");
  w("steel", "wall-metal", undefined, "\u00c4");
  w("brickFace", "surface-brick-as-wall", hsv(1.0, 0.82), "4");
  w("brickFaceDark", "surface-brick-as-wall", hsv(1.05, 0.62), "5");
  w("deepWater", "surface-deep-water-as-wall", undefined, "~");
  w("riverWall", "surface-river-as-wall", undefined, "7");
  w("canalStone", "wall-canal", undefined, "A");
  w("snowRoof", "surface-snow-as-wall", undefined, "3");
  w("iceWall", "wall-ice", undefined, "I");
  w("cliff", "wall-cliff-rock", undefined, "°");
  w("rockWall", "surface-rough-rock-as-wall", undefined, "±");
  w("hedge", "surface-grass-as-wall", hsv(1.05, 0.62), "6");
  w("foliage", "surface-moss-as-wall", hsv(1, 0.5), "8");
  w("ruin", "wall-ruin", undefined, "9");

  // Fantasy Realms Crown (royal-city) masonry for the fortress map: pale gate paving,
  // grey city flags, ashlar and rubble walls. Only FM14-08 uses these.
  f("crownPale", "floor-17", undefined, "\u00b5", CROWN);
  f("crownPaleB", "floor-19", undefined, "\u00b6", CROWN);
  f("crownCore", "floor-12", undefined, "\u00b7", CROWN);
  f("crownCoreB", "floor-13", undefined, "\u00b8", CROWN);
  f("crownAged", "floor-20", undefined, "\u00b9", CROWN);
  w("castleAshlar", "wall-12", undefined, "\u00ba", CROWN);
  w("castleGrey", "wall-09", undefined, "\u00bb", CROWN);
  w("castleDark", "wall-10", undefined, "\u00bc", CROWN);
  w("castleRed", "wall-06", undefined, "\u00bd", CROWN);

  // ---------------------------------------------------------------- objects
  const stall = (name, fabric, surface = "#c8a070") => o(name, "core:obstacle-market-stall", { appearance: palette({ fabric, surface }) });
  stall("stallRed", "#c0453a"); stall("stallBlue", "#3b6fa8"); stall("stallGreen", "#4a8a5a"); stall("stallYellow", "#d8a62a");
  stall("stallWhite", "#e8e2d4"); stall("stallPurple", "#7a4a8a"); stall("stallOrange", "#d8782a");
  o("well", "core:obstacle-well");
  o("column", "core:obstacle-stone-column");
  o("lampPost", "core:obstacle-stone-column", { appearance: palette({ body: "#3f444c", surface: "#5a606a", trim: "#2c3036" }) });
  o("pillarWhite", "core:obstacle-stone-column", { appearance: palette({ body: "#e0dccf", surface: "#f2efe4", trim: "#b8b2a2" }) });
  o("statueKnight", "core:obstacle-knight-statue");
  o("statueKnightBronze", "core:obstacle-knight-statue", { appearance: palette({ body: "#7a5a3a", surface: "#a07a4a", trim: "#4a3220", metal: "#b88a4a" }) });
  o("gargoyle", "core:obstacle-gargoyle-statue");
  o("guardian", "core:obstacle-guardian-statue");
  o("altar", "core:obstacle-altar");
  o("gravestone", "core:obstacle-gravestone");
  o("graveMonument", "core:obstacle-grave-monument");
  o("sarcophagus", "core:obstacle-sarcophagus");
  o("brokenArch", "core:obstacle-broken-arch");
  o("ruinedColumn", "core:obstacle-ruined-column");
  o("portcullis", "core:obstacle-portcullis-section");
  o("barricade", "core:obstacle-siege-barricade");
  o("weaponRack", "core:obstacle-weapon-rack");
  o("armorStand", "core:obstacle-armor-stand");
  o("throne", "core:obstacle-throne", { appearance: palette({ body: "#6b4a2a", fabric: "#8a2f3a", metal: "#c8a040", trim: "#c8a040" }) });
  o("bench", "core:obstacle-park-bench");
  o("benchWood", "core:obstacle-bench");
  o("benchPew", "core:obstacle-bench", { appearance: palette({ body: "#5a3a22", surface: "#7a5232", trim: "#3a2616" }) });
  o("chair", "core:obstacle-chair");
  o("hedgeBlock", "core:obstacle-hedge-block");
  o("barrels", "core:obstacle-barrel-stack");
  o("crates", "core:obstacle-crate-stack");
  o("cargoCrate", "core:obstacle-cargo-crate");
  o("pallet", "core:obstacle-pallet-stack");
  o("handcart", "core:obstacle-handcart");
  o("bed", "core:obstacle-bed", { appearance: palette({ surface: "#ece3cf", fabric: "#8f3b35" }) });
  o("bedBlue", "core:obstacle-bed", { appearance: palette({ surface: "#dfe6f2", fabric: "#3b5a8f" }) });
  o("wardrobe", "core:obstacle-wardrobe");
  o("bookshelf", "core:obstacle-bookshelf");
  o("cupboard", "core:obstacle-cupboard");
  o("hearth", "core:obstacle-hearth", { appearance: palette({ body: "#5d554e", surface: "#7a6f65", trim: "#2e2620", emissive: "#ffb347" }) });
  o("roundTable", "core:obstacle-round-table");
  o("roundTableCup", "core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("roundTableCandle", "core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] });
  o("roundTableBottle", "core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] });
  o("longTable", "core:obstacle-long-table");
  o("longTableCup", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("longTableDish", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("longTableBread", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] });
  o("longTableBottle", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] });
  o("longTableFruit", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] });
  o("longTableFish", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fish-basket" }] });
  o("longTableCloth", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fabric-roll" }] });
  o("longTablePottery", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-pottery-set" }] });
  o("longTableBooks", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-book-stack" }] });
  o("banquetTable", "core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] });
  o("banquetCandle", "core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }] });
  o("desk", "core:obstacle-office-desk");
  o("workbench", "core:obstacle-improvised-workbench");
  o("kiosk", "core:obstacle-street-kiosk");
  o("clockwork", "core:obstacle-clockwork-engine");
  o("gears", "core:obstacle-gear-stack");
  o("globe", "core:obstacle-celestial-globe");
  o("astrolabe", "core:obstacle-astrolabe");
  o("crane", "core:obstacle-crane-base");
  o("shipHull", "core:obstacle-shipwreck-section");
  o("driftwood", "core:obstacle-driftwood-pile");
  o("tidePoolRock", "core:obstacle-tide-pool-rock");
  o("boulder", "core:obstacle-glacier-boulder");
  o("iceSpire", "core:obstacle-ice-spire");
  o("standingStone", "core:obstacle-standing-stone");
  o("log", "core:obstacle-fallen-log");
  o("boiler", "core:obstacle-boiler");
  o("furnace", "core:obstacle-furnace");
  o("steamPump", "core:obstacle-steam-pump");
  o("windPump", "core:obstacle-wind-pump");
  o("fountainMana", "core:obstacle-mana-fountain", { appearance: palette({ body: "#8a9096", surface: "#c8d0d8", trim: "#5a6068", emissive: "#bfe4f0" }) });
  const tree = (name, asset, pal) => o(name, asset, { appearance: palette(pal) });
  tree("tree", "core:obstacle-broadleaf-tree", { body: "#5b9a48", leaf: "#4f8a3a", stem: "#5a4030" });
  tree("treeAutumn", "core:obstacle-broadleaf-tree", { body: "#d08a3a", leaf: "#c8772e", stem: "#5a4030" });
  tree("treeBlossom", "core:obstacle-broadleaf-tree", { body: "#e9a0b8", leaf: "#f0b2c6", stem: "#6a4a3a", petal: "#f7c9d6", flowerCenter: "#e8789a" });
  tree("treeBare", "core:obstacle-broadleaf-tree", { body: "#7a6a58", leaf: "#8a7a68", stem: "#4a3a2e" });
  tree("conifer", "core:obstacle-conifer-tree", { body: "#2f6a4a", leaf: "#2f6a4a", stem: "#4a3428" });
  tree("coniferSnow", "core:obstacle-conifer-tree", { body: "#cfe0e6", leaf: "#d8e8ee", stem: "#4a3428" });
  tree("willow", "core:obstacle-willow-tree", { body: "#6a9a4a", leaf: "#6a9a4a", stem: "#5a4030" });
  tree("willowPale", "core:obstacle-willow-tree", { body: "#a8c07a", leaf: "#a8c07a", stem: "#5a4030" });
  o("thicket", "core:obstacle-thorn-thicket");

  // ------------------------------------------------------------ decorations
  const decos = {
    lamp: "street-lamp", banner: "banner", tapestry: "tapestry", sign: "signboard", trim: "canopy-trim", goods: "hanging-goods",
    lantern: "hanging-lantern", flowerbed: "flowerbed-border", potted: "potted-plant", flower: "flower", rose: "rose", tulip: "tulip",
    daisy: "daisy", sunflower: "sunflower", herb: "herb-clump", wild: "wildflower-cluster", book: "book", bookStack: "book-stack",
    scroll: "scroll", candle: "candle", candles: "candle-cluster", brazier: "brazier-flame", bread: "bread-tray", fruit: "fruit-display",
    fish: "fish-basket", food: "food-basket", pottery: "pottery-set", cloth: "fabric-roll", coin: "coin-pile", scale: "weighing-scale",
    basket: "basket", sack: "sack", firewood: "firewood", broom: "broom", bucket: "bucket", dish: "dish-set", cup: "cup", bottle: "bottle",
    rug: "rug", cushion: "cushion", blanket: "blanket", shield: "shield-display", weapons: "crossed-weapons", crest: "crest-plaque",
    rope: "rope-coil", chain: "chain-coil", smith: "smith-tools", tools: "tool-set", cobweb: "cobweb", tuft: "grass-tuft", tall: "tall-grass",
    clover: "clover-patch", fern: "fern", ivy: "ivy-sprig", vine: "vine-runner", mossPatch: "moss-patch", leaves: "leaf-litter",
    sapling: "sapling", bush: "small-bush", pebbles: "pebble-cluster", snowDrift: "snow-drift", ice: "ice-crystals", frost: "frost-rime",
    reed: "reed-clump", cattail: "cattail", lilyPad: "lily-pad", waterLily: "water-lily", seaweed: "seaweed", barnacles: "barnacles",
    foam: "tide-foam", shells: "seashell-scatter", starfish: "starfish", feathers: "feather-scatter", ritualBowl: "ritual-bowl",
    incense: "incense-burner", offering: "offering-tray", graveCandle: "grave-candle", bones: "bone-fragments", rubble: "rubble",
    cracked: "cracked-plaster", gear: "small-gear", gearTrain: "gear-train", steam: "steam-puff", pipe: "pipe-segment", valve: "valve-wheel",
    gauge: "pressure-gauge", blueprint: "blueprint", scrap: "scrap-parts", rust: "rust-patch", starMap: "star-map", cargoLabel: "cargo-label",
    stain: "oil-stain", smallMushroom: "small-mushroom", seedling: "seedling", bonsai: "small-bonsai", pumpkin: "pumpkin-vine",
    wheat: "wheat-sheaf", cropShoots: "crop-shoots", hangingVine: "hanging-vine", berries: "berry-cluster", glass: "glass-shards",
    sunSymbol: "sun-symbol", moonSymbol: "moon-symbol", fairy: "fairy-ring"
  };
  for (const [name, id] of Object.entries(decos)) d(name, `core:decor-${id}`);
  return { f, w, o, d };
}

// -------------------------------------------------------------------- helpers
const hash2 = (x, y, seed = 0) => {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export { hash2 };

export const FACADES = Object.freeze(["plaster", "plasterYellow", "plasterRose", "plasterBlue", "plasterGreen", "plaster", "plasterYellow"]);
// Each roof is a pair of tones laid in alternating rows.
export const ROOFS = Object.freeze([["terracotta", "terracottaB"], ["slate", "slateB"], ["thatch", "thatchB"], ["roofDeep", "roofDeepB"], ["slateBlue", "slateBlueB"], ["terracotta", "terracottaB"], ["slate", "slateB"]]);

// Voronoi-like partition of a region into houses. Each house gets a roof, a
// facade token and a stable id; returns the id table so facades can be skinned.
export function partitionHouses(c, { region, seeds, spacing = 3.6, attempts = 4000, seed = 1, roofs = ROOFS, facades = FACADES, metric = [0.82, 1.12] }) {
  const random = mulberry32(seed * 7919 + 13);
  const points = [];
  for (let attempt = 0; attempt < attempts && points.length < seeds; attempt++) {
    const x = 1 + random() * (c.width - 2), y = 1 + random() * (c.height - 2);
    if (!region(Math.floor(x), Math.floor(y))) continue;
    if (points.some(([px, py]) => Math.hypot(px - x, py - y) < spacing)) continue;
    points.push([x, y]);
  }
  const houses = points.map(([x, y], id) => ({ id, x, y, roof: roofs[Math.floor(random() * roofs.length)], facade: facades[Math.floor(random() * facades.length)], timbered: random() < 0.35 }));
  const ids = new Int32Array(c.width * c.height).fill(-1);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (!region(x, y)) continue;
    let best = -1, bestDistance = Infinity;
    for (const house of houses) {
      // slightly squashed metric makes houses wider than deep, like terraces
      const distance = Math.hypot((x + 0.5 - house.x) * metric[0], (y + 0.5 - house.y) * metric[1]);
      if (distance < bestDistance) { bestDistance = distance; best = house.id; }
    }
    ids[y * c.width + x] = best;
  }
  return { houses, ids };
}

// Paint partitioned houses as striped roofs with chimneys, then skin every roof
// cell that touches open floor with its house's facade: plaster (or half-timber)
// with lit windows and the occasional door.
export function paintHouses(c, partition, { windows = ["windowWarm", "windowDay"], windowRate = 0.5, doorRate = 0.16, chimneyRate = 0.05, seed = 5 } = {}) {
  const { houses, ids } = partition;
  const open = (x, y) => c.inside(x, y) && c.isFloorAt(x, y);
  const idAt = (x, y) => (c.inside(x, y) ? ids[y * c.width + x] : -2);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const id = ids[y * c.width + x];
    if (id < 0) continue;
    const house = houses[id];
    c.set(x, y, (y + id) % 2 === 0 ? house.roof[0] : house.roof[1]);
  }
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const id = ids[y * c.width + x];
    if (id < 0) continue;
    const house = houses[id];
    const south = open(x, y + 1), north = open(x, y - 1), east = open(x + 1, y), west = open(x - 1, y);
    if (!(south || north || east || west)) {
      let inner = true;
      for (let dy = -1; dy <= 1 && inner; dy++) for (let dx = -1; dx <= 1; dx++) if (idAt(x + dx, y + dy) !== id) { inner = false; break; }
      if (inner && hash2(x, y, seed + 3) < chimneyRate) c.set(x, y, "chimney");
      continue;
    }
    const key = hash2(x, y, seed + id);
    // Frontage: windows between pilasters (plaster or half-timber), an occasional door.
    // The facade faces the open side: south, north, east, then west.
    const along = south || north ? x : y;
    const column = (along + id) % 2 === 0;
    if (south || north) {
      if (column && key < doorRate) c.set(x, y, key < doorRate / 2 ? "door" : "doorRed");
      else if (column && hash2(x, y, seed + 31) < windowRate + 0.3) c.set(x, y, windows[Math.floor(hash2(x, y, seed + 71) * windows.length)]);
      else c.set(x, y, house.timbered && !column ? "timber" : house.facade);
    } else {
      c.set(x, y, column && hash2(x, y, seed + 9) < windowRate ? windows[0] : house.facade);
    }
  }
}

// Rows of terraced houses along a straight frontage. `facing` is the side the
// facade looks at: "s" (facade on the bottom row), "n", "e" or "w".
export function terrace(c, { x0, y0, x1, y1, facing = "s", seed = 1, minWidth = 4, maxWidth = 7, roofs = ROOFS, facades = FACADES, windows = ["windowWarm", "windowDay"], doorRate = 0.34, tall = false }) {
  const random = mulberry32(seed * 104729 + 7);
  const horizontal = facing === "s" || facing === "n";
  const span0 = horizontal ? x0 : y0, span1 = horizontal ? x1 : y1;
  let cursor = span0;
  let index = 0;
  while (cursor <= span1) {
    let size = minWidth + Math.floor(random() * (maxWidth - minWidth + 1));
    if (span1 - (cursor + size) < minWidth) size = span1 - cursor + 1;
    const roof = roofs[Math.floor(random() * roofs.length)];
    const facade = facades[Math.floor(random() * facades.length)];
    const doorOffset = 1 + Math.floor(random() * Math.max(1, size - 2));
    const a0 = cursor, a1 = cursor + size - 1;
    const hx0 = horizontal ? a0 : x0, hx1 = horizontal ? a1 : x1;
    const hy0 = horizontal ? y0 : a0, hy1 = horizontal ? y1 : a1;
    for (let yy = hy0; yy <= hy1; yy++) for (let xx = hx0; xx <= hx1; xx++) c.set(xx, yy, (yy + index) % 2 === 0 ? roof[0] : roof[1]);
    // frontage row/column
    for (let a = a0; a <= a1; a++) {
      const [fx, fy] = facing === "s" ? [a, y1] : facing === "n" ? [a, y0] : facing === "e" ? [x1, a] : [x0, a];
      const local = a - a0;
      let token = facade;
      if (local === doorOffset && random() < 0.9) token = random() < 0.5 ? "door" : "doorRed";
      else if (local !== doorOffset && local % 2 === (a0 % 2)) token = windows[(a + index) % windows.length];
      c.set(fx, fy, token);
      if (tall) {
        const [ux, uy] = facing === "s" ? [a, y1 - 1] : facing === "n" ? [a, y0 + 1] : facing === "e" ? [x1 - 1, a] : [x0 + 1, a];
        c.set(ux, uy, local % 2 === (a0 % 2) ? windows[(a + index + 1) % windows.length] : facade);
      }
    }
    cursor += size;
    index++;
  }
}

// Place `names` along the open floor cells that touch a building (frontage dressing).
export function dressFrontage(c, { names, rate = 0.2, seed = 3, side = "s", only = null, avoid = null }) {
  const list = Array.isArray(names) ? names : [names];
  for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < c.width - 1; x++) {
    if (!c.isFloorAt(x, y) || c.occupied.has(c.index(x, y)) || c.decorationAt[c.index(x, y)]) continue;
    if (only && !only(x, y)) continue;
    if (avoid && avoid(x, y)) continue;
    const dy = side === "s" ? -1 : side === "n" ? 1 : 0, dx = side === "e" ? -1 : side === "w" ? 1 : 0;
    const wall = c.get(x + dx, y + dy);
    if (!wall || !c.isWall(wall)) continue;
    if (hash2(x, y, seed) < rate) c.deco(list[Math.floor(hash2(x, y, seed + 17) * list.length)], x, y);
  }
}

export const near = (c, x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };

// Scene helper: shared structure with per-map palette / lighting.
export function makeScene({ id, name, description, theme, palette: scenePalette, ambientColor, ambientIntensity, fog, grading }) {
  return {
    id, name, description,
    coreStyle: { theme, decorationDensity: 0, palette: scenePalette },
    lighting: { ambientColor, ambientIntensity },
    ...(fog ? { fog } : {}),
    colorGrading: grading
  };
}

export const BASE_PALETTE = Object.freeze({
  base: "#4a4f5c", secondary: "#7a7f8c", line: "#e8e4da", accent: "#d8a84a", emissive: "#fff0c0", outline: "#1c1f26",
  body: "#7a766c", surface: "#cfc8b8", trim: "#4a4a52", metal: "#9aa0a8", fabric: "#b8503f", detail: "#d8d2c4",
  leaf: "#4f8a3a", stem: "#4a3a2a", petal: "#e86f7f", light: "#ffe8b0"
});

// ------------------------------------------------------------- route helpers
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Distance (4-neighbour) from every cell to the nearest blocked cell.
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
    if (process.env.FM14_ASCII) console.log(c.ascii());
    throw new Error(`no route ${from} -> ${to}`);
  }
  const cells = [];
  for (let cell = goal; cell !== -1; cell = previous[cell]) cells.push([cell % c.width, Math.floor(cell / c.width)]);
  cells.reverse();
  return compressPath(cells);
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
  return { id, from, to, waypoints, minWidth: narrow === 0 ? 2 : 1, ...(narrow ? { narrowIntent: narrowIntent || "細い路地として意図した幅" } : {}), purpose };
}

// Warm window lights along facades: one light for every `every`-th lit window that
// touches open floor, capped so scenes stay light.
export function windowLights(c, { every = 3, radius = 2.2, color = "#ffd9a0", intensity = 0.3, cap = 40, seed = 9 }) {
  const lit = [c.tok("windowWarm")];
  let count = 0;
  for (let y = 1; y < c.height - 1 && count < cap; y++) for (let x = 1; x < c.width - 1 && count < cap; x++) {
    if (!lit.includes(c.get(x, y)) || hash2(x, y, seed) > 1 / every) continue;
    const open = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dy]) => c.isFloorAt(x + dx, y + dy));
    if (!open) continue;
    c.light(x + 0.5 + open[0] * 0.8, y + 0.5 + open[1] * 0.8, radius, color, intensity, { flicker: 0.03 });
    count++;
  }
  return count;
}

// ------------------------------------------------------------- debug helpers
// Dressing that may legitimately miss (the terrain decided otherwise) is placed
// softly and the misses are reported when FM14_VERBOSE is set.
export function placeAll(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.put(name, x, y)) c.misses.push(`${name}@${x},${y}: ${c.whyNot(name, x, y)}`);
}
export function placeDecos(c, rows) {
  c.misses ||= [];
  for (const [name, x, y] of rows) if (!c.deco(name, x, y)) c.misses.push(`deco ${name}@${x},${y}`);
}
export function debugDump(c, id) {
  if (process.env.FM14_ASCII === id || process.env.FM14_ASCII === "all") console.log(`${id}\n${c.ascii()}`);
  if (process.env.FM14_VERBOSE && c.misses?.length) console.log(`${id} misses (${c.misses.length}):\n${c.misses.join("\n")}`);
}

// ------------------------------------------------------------ layout helpers
// Place `names` (cycled) on a ring of `count` positions around (cx, cy). `skip`
// receives the angle in degrees and the cell and returns true to leave a gap.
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

// Concentric stepped platform (outermost first); each step is [radius, floorName].
export function steppedDisc(c, cx, cy, steps) { for (const [radius, name] of steps) c.disc(cx, cy, radius, name); }

// A straight run of objects every `step` cells along y (or x with vertical = true).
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

// Decorate the cell below (south of) each placed 2-cell-tall object with goods.
export function goodsBelow(c, placed, goods, { dy = 2, dx = 0, skipEvery = 0 } = {}) {
  placed.forEach(([x, y], index) => {
    if (skipEvery && index % skipEvery === skipEvery - 1) return;
    const name = goods[index % goods.length];
    for (const [ox, oy] of [[dx, dy], [dx + 1, dy]]) if (c.deco(name, x + ox, y + oy)) break;
  });
}
