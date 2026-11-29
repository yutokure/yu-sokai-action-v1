// FM-11 JRPG Castle & Authority design kit.
//
// An FM-11-owned layer on top of the shared FM-06 painter (imported read-only,
// never modified). It adds lazy legend registration (a name is registered, and
// given a one-character key, the first time a map uses it), the Standard Tiles
// floor / wall vocabulary of the castle pack (marble, ashlar, carpet, flagstone,
// moat water, ruin stone), polygon / ring / row helpers and the castle object
// variants (gilded throne, marble columns, pews, round-table ring, ruined
// stone). Everything is deterministic: same script, same layout.
import { Canvas, clamp, curve, lerp, makeNoise, mulberry32, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";
import { CORE_VISUAL_LIBRARY } from "../../../../src/core-visuals/catalog.js";

export { clamp, curve, lerp, makeNoise, mulberry32, toSource };

export const STD = "yu-standard-tiles:standard-materials";
export const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
const tint = color => ({ tint: color });
const palette = value => ({ palette: value });
const state = (value, extra = {}) => ({ state: value, ...extra });

// One-character legend keys, handed out in first-use order. "." is reserved.
const POOL = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+-/:;<=>?@^_~|!()[]{}αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩабвгдежзийклмнопрстуфхцчшщыэюяБГДЖЗИЛПФЦЧШЭЮЯ"];
const CJK_START = 0x4e00;

// ---------------------------------------------------------------- floors
// name -> [Standard Tiles material, optional appearance]
const FLOORS = {
  // ground
  grass: ["surface-grass"],
  grassDeep: ["surface-grass", hsv(1.05, 0.78)],
  grassLush: ["surface-grass", hsv(1.12, 1.0)],
  grassDry: ["surface-grass", hsv(0.7, 1.12, 8)],
  lawn: ["surface-grass", hsv(1.18, 1.08, -4)],
  meadow: ["surface-grass", hsv(0.9, 1.18, -6)],
  grassPale: ["surface-grass", hsv(0.62, 1.0, 10)],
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
  gravelWarm: ["surface-gravel", tint("#e0c8a0")],
  gravelPale: ["surface-gravel", hsv(0.55, 1.12)],
  trail: ["surface-trail"],
  roughRock: ["surface-rough-rock"],
  cliffFloor: ["surface-cliff"],
  ash: ["surface-ash"],
  farmland: ["surface-farmland"],
  farmlandWet: ["surface-farmland", hsv(1, 0.7)],
  // water
  shallow: ["surface-shallow-water"],
  shallowDeep: ["surface-shallow-water", hsv(1.1, 0.78)],
  river: ["surface-river"],
  riverbank: ["surface-riverbank"],
  // street and court stone
  cobble: ["surface-cobblestone"],
  cobbleWarm: ["surface-cobblestone", tint("#d9b98f")],
  cobbleCool: ["surface-cobblestone", tint("#a9b4c8")],
  cobbleDark: ["surface-cobblestone", hsv(0.9, 0.7)],
  cobbleMoss: ["surface-cobblestone", tint("#9fb58a")],
  paved: ["surface-paved-road"],
  pavedWarm: ["surface-paved-road", tint("#e0c49a")],
  pavedPale: ["surface-paved-road", tint("#e8e2d2")],
  brick: ["surface-brick"],
  brickWarm: ["surface-brick", hsv(0.85, 1.05)],
  brickDark: ["surface-brick", hsv(0.8, 0.72)],
  brickGrey: ["surface-brick", hsv(0.25, 0.9)],
  // palace marble and flagstone
  flag: ["surface-polished-stone", hsv(0.45, 0.7)],
  stone: ["surface-polished-stone"],
  stoneWarm: ["surface-polished-stone", tint("#e3cfae")],
  stoneDark: ["surface-polished-stone", hsv(0.6, 0.55)],
  stoneDeep: ["surface-polished-stone", hsv(0.55, 0.38)],
  stoneMoss: ["surface-polished-stone", tint("#9fb58a")],
  stoneCool: ["surface-polished-stone", tint("#aab6d0")],
  marble: ["surface-polished-stone", tint("#f2eee4")],
  marbleWhite: ["surface-polished-stone", { tint: "#fbf8f0", hsv: { hue: 0, saturation: 0.5, value: 1.12 } }],
  marbleGrey: ["surface-polished-stone", tint("#c9ccd4")],
  marbleRose: ["surface-polished-stone", tint("#ecc9c4")],
  marbleBlue: ["surface-polished-stone", tint("#b9c8ec")],
  marbleGold: ["surface-polished-stone", tint("#f0d78c")],
  marbleDusk: ["surface-polished-stone", tint("#b8a9d0")],
  marbleRuin: ["surface-polished-stone", { tint: "#c4c4b4", hsv: { hue: 0, saturation: 0.55, value: 0.8 } }],
  concrete: ["surface-concrete"],
  // carpets and wood
  carpetRed: ["surface-brick", tint("#c0505a")],
  carpetCrimson: ["surface-brick", { tint: "#a8323c", hsv: { hue: 0, saturation: 1.1, value: 0.95 } }],
  carpetBlue: ["surface-polished-stone", { tint: "#3f5cc4", hsv: { hue: 0, saturation: 1.1, value: 0.95 } }],
  carpetRoyal: ["surface-polished-stone", { tint: "#2f48b0", hsv: { hue: 0, saturation: 1.1, value: 0.88 } }],
  carpetGold: ["surface-polished-stone", { tint: "#ecc450", hsv: { hue: 0, saturation: 1.15, value: 1.0 } }],
  carpetViolet: ["surface-polished-stone", { tint: "#7a52c0", hsv: { hue: 0, saturation: 1.1, value: 0.92 } }],
  carpetGreen: ["surface-polished-stone", { tint: "#3f9a58", hsv: { hue: 0, saturation: 1.1, value: 0.92 } }],
  carpetWorn: ["surface-brick", { tint: "#8a4a50", hsv: { hue: 0, saturation: 0.6, value: 0.7 } }],
  wood: ["surface-wood-floor"],
  woodHall: ["surface-wood-floor", hsv(0.95, 0.78)],
  woodWorn: ["surface-wood-floor", hsv(0.7, 0.66)],
  woodPale: ["surface-wood-floor", hsv(0.55, 0.9)],
  woodDark: ["surface-wood-floor", hsv(1, 0.55)],
  woodRot: ["surface-wood-floor", hsv(0.35, 0.62)],
  rugRed: ["surface-wood-floor", tint("#b9694f")],
  rugBlue: ["surface-wood-floor", tint("#7a8fd0")],
  rugGold: ["surface-wood-floor", tint("#d8b45a")],
  // dungeon and metal
  dungeon: ["surface-polished-stone", hsv(0.3, 0.46)],
  dungeonWet: ["surface-polished-stone", { tint: "#6f8c96", hsv: { hue: 0, saturation: 0.7, value: 0.5 } }],
  dungeonBrick: ["surface-brick", hsv(0.55, 0.52)],
  dungeonMoss: ["surface-moss", hsv(0.85, 0.5)],
  bonefloor: ["surface-sand", hsv(0.55, 0.7)],
  metal: ["surface-metal-floor"],
  metalDark: ["surface-metal-floor", hsv(0.7, 0.55)],
  obsidian: ["surface-rough-rock", hsv(0.5, 0.45)],
  ember: ["surface-ash", tint("#d08060")]
};

// name -> [Standard Tiles material, optional appearance]; written wName in scripts.
const WALLS = {
  stone: ["wall-stone"],
  stoneWarm: ["wall-stone", tint("#e0c9a4")],
  stoneDark: ["wall-stone", hsv(0.8, 0.62)],
  stoneDeep: ["wall-stone", hsv(0.7, 0.42)],
  stoneMoss: ["wall-stone", tint("#9fb58a")],
  stoneCool: ["wall-stone", tint("#aab6d0")],
  stonePale: ["wall-stone", { tint: "#f0eadc", hsv: { hue: 0, saturation: 0.6, value: 1.12 } }],
  brick: ["wall-brick"],
  brickWarm: ["wall-brick", hsv(0.9, 1.15)],
  brickRed: ["wall-brick", tint("#d0705a")],
  brickDark: ["wall-brick", hsv(0.8, 0.62)],
  ashlar: ["wall-stone", { tint: "#d8d2c2", hsv: { hue: 0, saturation: 0.7, value: 1.02 } }],
  plaster: ["wall-concrete", tint("#efe2c8")],
  plasterWhite: ["wall-concrete", tint("#fbf3e4")],
  plasterBlue: ["wall-concrete", tint("#9fb8d8")],
  concrete: ["wall-concrete"],
  wood: ["wall-wood"],
  woodDark: ["wall-wood", hsv(1, 0.7)],
  woodLight: ["wall-wood", hsv(0.7, 1.25)],
  woodRed: ["wall-wood", tint("#c4694f")],
  ruin: ["wall-ruin"],
  ruinDark: ["wall-ruin", hsv(0.8, 0.62)],
  ruinMoss: ["wall-ruin", tint("#9fb58a")],
  ruinPale: ["wall-ruin", { tint: "#d8d4c4", hsv: { hue: 0, saturation: 0.6, value: 0.95 } }],
  cliff: ["wall-cliff-rock"],
  cliffWarm: ["wall-cliff-rock", tint("#c9ad8a")],
  cliffDark: ["wall-cliff-rock", hsv(0.8, 0.55)],
  cave: ["wall-cave-rock"],
  caveDeep: ["wall-cave-rock", hsv(0.7, 0.4)],
  pit: ["wall-cave-rock", hsv(0.4, 0.18)],
  earthBank: ["wall-earth-bank"],
  mine: ["wall-mine"],
  deep: ["surface-deep-water-as-wall"],
  deepDark: ["surface-deep-water-as-wall", hsv(1.05, 0.62)],
  shallowWall: ["surface-shallow-water-as-wall"],
  riverWall: ["surface-river-as-wall"],
  canal: ["wall-canal"],
  hedge: ["surface-dense-forest-as-wall", hsv(1.05, 0.9)],
  hedgeLight: ["surface-dense-forest-as-wall", hsv(1.12, 1.1)],
  foliage: ["surface-moss-as-wall", hsv(1, 0.5)],
  foliageLight: ["surface-moss-as-wall", hsv(1.1, 0.78)],
  grassWall: ["surface-grass-as-wall", hsv(1.05, 0.7)],
  cobbleWall: ["surface-cobblestone-as-wall"],
  brickFloorWall: ["surface-brick-as-wall", hsv(0.85, 0.9)],
  stoneFloorWall: ["surface-polished-stone-as-wall"],
  rock: ["surface-rough-rock-as-wall"],
  metal: ["wall-metal"]
};

// Named variants for objects whose appearance / attachments / orientation
// differ from the Core defaults. Any other name resolves to
// `core:obstacle-<name>` with default appearance.
const GOLD = "#e0b850", GOLD_PALE = "#f2d88a", CRIMSON = "#9a2430", ROYAL = "#2c3f8c", MARBLE = "#e8e2d4", STONE = "#8c8a86", STONE_DARK = "#5a5854";
const OBJECT_VARIANTS = {
  // trees
  tree: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#4f8a40", leaf: "#4a8a3a", stem: "#5a4030" }) }],
  treeLight: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#7ab04a", leaf: "#78b048", stem: "#6a4a30" }) }],
  treeAutumn: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#a8a84a", leaf: "#c88a3a", stem: "#6a5a30" }) }],
  treeBlossom: ["core:obstacle-broadleaf-tree", { appearance: palette({ body: "#e8a0b8", leaf: "#f0b0c4", stem: "#6a4a3a" }) }],
  treeDead: ["core:obstacle-broadleaf-tree", { appearance: { state: "withered", palette: { stem: "#4a3a2e" } } }],
  conifer: ["core:obstacle-conifer-tree", { appearance: palette({ body: "#2f6a46", leaf: "#2f6a46", stem: "#4a3428" }) }],
  willow: ["core:obstacle-willow-tree", { appearance: palette({ body: "#6a9a4a", leaf: "#6a9a4a", stem: "#5a4030" }) }],
  foundersTree: ["core:obstacle-baobab-tree", { appearance: palette({ body: "#2f6a30", leaf: "#3f8a3a", stem: "#6a4a2c" }) }],
  foundersTreeGold: ["core:obstacle-baobab-tree", { appearance: palette({ body: "#b8b04a", leaf: "#d0c050", stem: "#7a5a3a" }) }],
  ruinTree: ["core:obstacle-baobab-tree", { appearance: palette({ body: "#5d8a5a", leaf: "#6a9a62", stem: "#4a4a40" }) }],
  hedgeBox: ["core:obstacle-hedge-block", { appearance: palette({ body: "#3f7a3a", leaf: "#3f7a3a", stem: "#4a3a2a" }) }],
  hedgeBloom: ["core:obstacle-hedge-block", { appearance: palette({ body: "#4a8a42", leaf: "#4a8a42", petal: "#e8a0b8" }) }],
  hedgeWild: ["core:obstacle-hedge-block", { appearance: state("withered", palette({ body: "#5a7a3a" })) }],
  // seating
  chairW: ["core:obstacle-chair", { orientation: 90 }],
  chairE: ["core:obstacle-chair", { orientation: 270 }],
  chairN: ["core:obstacle-chair", { orientation: 180 }],
  chairRoyal: ["core:obstacle-chair", { appearance: palette({ body: "#5a3a2a", fabric: CRIMSON, trim: GOLD }) }],
  chairRoyalW: ["core:obstacle-chair", { orientation: 90, appearance: palette({ body: "#5a3a2a", fabric: CRIMSON, trim: GOLD }) }],
  chairRoyalE: ["core:obstacle-chair", { orientation: 270, appearance: palette({ body: "#5a3a2a", fabric: CRIMSON, trim: GOLD }) }],
  chairRoyalN: ["core:obstacle-chair", { orientation: 180, appearance: palette({ body: "#5a3a2a", fabric: CRIMSON, trim: GOLD }) }],
  chairKnight: ["core:obstacle-chair", { appearance: palette({ body: "#4a3a30", fabric: ROYAL, trim: "#c8c8d0" }) }],
  chairKnightW: ["core:obstacle-chair", { orientation: 90, appearance: palette({ body: "#4a3a30", fabric: ROYAL, trim: "#c8c8d0" }) }],
  chairKnightE: ["core:obstacle-chair", { orientation: 270, appearance: palette({ body: "#4a3a30", fabric: ROYAL, trim: "#c8c8d0" }) }],
  chairKnightN: ["core:obstacle-chair", { orientation: 180, appearance: palette({ body: "#4a3a30", fabric: ROYAL, trim: "#c8c8d0" }) }],
  chairRuin: ["core:obstacle-chair", { appearance: state("damaged") }],
  pew: ["core:obstacle-bench", { appearance: palette({ body: "#6a4a32", surface: "#8a6244", trim: "#3a281c" }) }],
  pewV: ["core:obstacle-bench", { orientation: 90, appearance: palette({ body: "#6a4a32", surface: "#8a6244", trim: "#3a281c" }) }],
  pewPale: ["core:obstacle-bench", { appearance: palette({ body: "#9a7a58", surface: "#b8946a", trim: "#5a4028" }) }],
  pewRuin: ["core:obstacle-bench", { appearance: state("damaged", palette({ body: "#5a4636", surface: "#6a5644" })) }],
  benchStone: ["core:obstacle-bench", { appearance: palette({ body: STONE, surface: "#a8a49c", trim: STONE_DARK }) }],
  benchStoneV: ["core:obstacle-bench", { orientation: 90, appearance: palette({ body: STONE, surface: "#a8a49c", trim: STONE_DARK }) }],
  // thrones, statues, pillars
  throneRoyal: ["core:obstacle-throne", { appearance: palette({ body: "#6a4a28", surface: GOLD, trim: GOLD_PALE, metal: "#f0d070", fabric: CRIMSON, emissive: "#ffe9a0" }) }],
  throneQueen: ["core:obstacle-throne", { appearance: palette({ body: "#5a4660", surface: "#d8c8e0", trim: GOLD_PALE, metal: "#e8d08a", fabric: "#7a3a8a" }) }],
  throneRuin: ["core:obstacle-throne", { appearance: state("overgrown", palette({ body: "#5a4a34", surface: "#8a7a52", trim: "#a89a6a", fabric: "#5a2a30" })) }],
  throneFallen: ["core:obstacle-throne", { orientation: 90, appearance: state("damaged", palette({ body: "#5a4a34", surface: "#8a7a52", trim: "#a89a6a", fabric: "#5a2a30" })) }],
  kingsChair: ["core:obstacle-throne", { appearance: palette({ body: "#4a3a30", surface: "#8a6a3a", trim: "#d0b060", fabric: ROYAL }) }],
  knight: ["core:obstacle-knight-statue", { appearance: palette({ body: "#b0b2b8", surface: "#d0d2d6", trim: "#8a8c92", metal: "#c8cad0" }) }],
  knightGold: ["core:obstacle-knight-statue", { appearance: palette({ body: "#d8b850", surface: "#f0d880", trim: "#a8883a", metal: "#f0d070", fabric: CRIMSON }) }],
  knightDark: ["core:obstacle-knight-statue", { appearance: palette({ body: "#5a5c64", surface: "#7a7c84", trim: "#3a3c44", metal: "#6a6c74" }) }],
  knightRuin: ["core:obstacle-knight-statue", { appearance: state("overgrown", palette({ body: "#8a8c8a", surface: "#a0a29a" })) }],
  knightBroken: ["core:obstacle-knight-statue", { appearance: state("damaged", palette({ body: "#8a8a86", surface: "#a0a09a" })) }],
  guardian: ["core:obstacle-guardian-statue", { appearance: palette({ body: "#a8aab0", surface: "#c8cad0", trim: "#7a7c84", metal: "#b8bac0" }) }],
  guardianGold: ["core:obstacle-guardian-statue", { appearance: palette({ body: "#d0b050", surface: "#ecd078", trim: "#a08030", metal: "#ecd070" }) }],
  guardianRuin: ["core:obstacle-guardian-statue", { appearance: state("overgrown") }],
  gargoyle: ["core:obstacle-gargoyle-statue", { appearance: palette({ body: "#7a7c84", surface: "#9a9ca4", trim: "#4a4c54" }) }],
  gargoyleRuin: ["core:obstacle-gargoyle-statue", { appearance: state("overgrown") }],
  column: ["core:obstacle-stone-column", { appearance: palette({ body: "#b8b4a8", surface: "#d4d0c4", trim: "#8a867a" }) }],
  columnMarble: ["core:obstacle-stone-column", { appearance: palette({ body: MARBLE, surface: "#f4f0e6", trim: "#c4bfae" }) }],
  columnWarm: ["core:obstacle-stone-column", { appearance: palette({ body: "#cdb48a", surface: "#e4d0a8", trim: "#9a8460" }) }],
  columnDark: ["core:obstacle-stone-column", { appearance: palette({ body: "#7a7870", surface: "#94918a", trim: "#524f48" }) }],
  columnGold: ["core:obstacle-stone-column", { appearance: palette({ body: "#d8d0b8", surface: "#ece4cc", trim: GOLD }) }],
  columnBanner: ["core:obstacle-stone-column", { appearance: palette({ body: MARBLE, surface: "#f4f0e6", trim: "#c4bfae" }), attachments: [{ slot: "front", asset: "core:decor-banner" }] }],
  columnShield: ["core:obstacle-stone-column", { appearance: palette({ body: MARBLE, surface: "#f4f0e6", trim: "#c4bfae" }), attachments: [{ slot: "front", asset: "core:decor-shield-display" }] }],
  columnRuin: ["core:obstacle-stone-column", { appearance: state("overgrown", palette({ body: "#b0aca0", surface: "#c4c0b2" })) }],
  columnCracked: ["core:obstacle-stone-column", { appearance: state("damaged", palette({ body: "#b0aca0", surface: "#c4c0b2" })) }],
  ruinedColumn: ["core:obstacle-ruined-column", { appearance: palette({ body: "#b0aca0", surface: "#c4c0b2" }) }],
  ruinedColumnMoss: ["core:obstacle-ruined-column", { appearance: state("overgrown", palette({ body: "#aaa698", surface: "#bcb8aa" })) }],
  brokenArch: ["core:obstacle-broken-arch", { appearance: palette({ body: "#b8b4a8", surface: "#d0ccc0", trim: "#8a867a" }) }],
  brokenArchMoss: ["core:obstacle-broken-arch", { appearance: state("overgrown", palette({ body: "#b0ac9e", surface: "#c4c0b2" })) }],
  gateArch: ["core:obstacle-broken-arch", { appearance: palette({ body: "#c8c2b2", surface: "#e0dccc", trim: GOLD }) }],
  portcullis: ["core:obstacle-portcullis-section", { appearance: palette({ body: "#4a4c54", surface: "#6a6c74", metal: "#8a8c94", trim: "#2a2c34" }) }],
  portcullisRust: ["core:obstacle-portcullis-section", { appearance: state("damaged", palette({ metal: "#7a5a3a", body: "#5a4636" })) }],
  // altar, shrine, cathedral
  altarHigh: ["core:obstacle-altar", { appearance: palette({ body: "#e8e2d4", surface: "#f8f4ea", trim: GOLD, fabric: "#c8d0f0" }), attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }] }],
  altarGold: ["core:obstacle-altar", { appearance: palette({ body: "#d8d0b8", surface: GOLD_PALE, trim: GOLD }), attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }, { slot: "top-small", asset: "core:decor-book" }] }],
  altarSide: ["core:obstacle-altar", { appearance: palette({ body: "#d4cec0", surface: "#ece6d8", trim: "#b0a890" }), attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  altarSideBowl: ["core:obstacle-altar", { appearance: palette({ body: "#d4cec0", surface: "#ece6d8", trim: "#b0a890" }), attachments: [{ slot: "surface", asset: "core:decor-offering-tray" }] }],
  altarRuin: ["core:obstacle-altar", { appearance: state("damaged", palette({ body: "#b0aca0", surface: "#c4c0b2" })) }],
  lectern: ["core:obstacle-spellbook-pedestal", { appearance: palette({ body: "#6a4a32", surface: "#8a6244", trim: GOLD }), attachments: [{ slot: "top-small", asset: "core:decor-book" }] }],
  shrineSide: ["core:obstacle-shrine-altar", { appearance: palette({ body: "#d4cec0", surface: "#ece6d8", trim: GOLD }), attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }] }],
  shrineBare: ["core:obstacle-shrine-altar", { appearance: palette({ body: "#d4cec0", surface: "#ece6d8", trim: "#b0a890" }) }],
  font: ["core:obstacle-well", { appearance: palette({ body: "#d4cec0", surface: "#eceae0", trim: "#a8a290" }) }],
  wellStone: ["core:obstacle-well", { appearance: palette({ body: "#9a968c", surface: "#b4b0a4" }) }],
  wellRuin: ["core:obstacle-well", { appearance: state("overgrown") }],
  fountain: ["core:obstacle-mana-fountain", { appearance: palette({ body: "#d8d6cc", surface: "#e8e6dc", trim: "#a8a69a", emissive: "#9fd8ff" }) }],
  bell: ["core:obstacle-temple-bell", { appearance: palette({ body: "#a8742a", surface: "#c8944a", metal: "#d8a84a", trim: "#5a3a1a" }) }],
  bellOld: ["core:obstacle-temple-bell", { appearance: palette({ body: "#7a5a2a", surface: "#9a7a3a", metal: "#b09040", trim: "#4a3418" }) }],
  sarcophagusRoyal: ["core:obstacle-sarcophagus", { appearance: palette({ body: "#cfc8b4", surface: "#e4dec8", trim: GOLD }) }],
  sarcophagusRuin: ["core:obstacle-sarcophagus", { appearance: state("overgrown") }],
  graveRoyal: ["core:obstacle-grave-monument", { appearance: palette({ body: "#c0bcae", surface: "#d8d4c6", trim: GOLD }) }],
  // hall furniture and martial
  banquetCandle: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  banquetDish: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }],
  banquetBread: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] }],
  banquetFruit: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] }],
  banquetCup: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  banquetBottle: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] }],
  banquetMap: ["core:obstacle-banquet-table", { attachments: [{ slot: "surface", asset: "core:decor-scroll" }] }],
  banquetRuin: ["core:obstacle-banquet-table", { appearance: state("damaged") }],
  roundTable: ["core:obstacle-round-table", { appearance: palette({ body: "#6a4a30", surface: "#8a6040", trim: GOLD }) }],
  roundTableRuin: ["core:obstacle-round-table", { appearance: state("damaged") }],
  roundCup: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  roundCandle: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  roundBooks: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-book-stack" }] }],
  roundDish: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }],
  roundBottle: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] }],
  roundScroll: ["core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-scroll" }] }],
  longCup: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  longBook: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] }],
  longScroll: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-scroll" }] }],
  longBread: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] }],
  longDish: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }],
  longCandle: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-candle" }] }],
  longFruit: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-fruit-display" }] }],
  longTools: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-tool-set" }] }],
  longBottle: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bottle" }] }],
  longSmith: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-smith-tools" }] }],
  longSword: ["core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-crossed-weapons" }] }],
  benchCup: ["core:obstacle-bench", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] }],
  weaponRackBlade: ["core:obstacle-weapon-rack", { attachments: [{ slot: "front", asset: "core:decor-crossed-weapons" }] }],
  weaponRackShield: ["core:obstacle-weapon-rack", { attachments: [{ slot: "front", asset: "core:decor-shield-display" }] }],
  armorGold: ["core:obstacle-armor-stand", { appearance: palette({ body: "#d8b850", surface: "#f0d880", metal: "#f0d070", trim: "#a8883a", fabric: CRIMSON }) }],
  armorSteel: ["core:obstacle-armor-stand", { appearance: palette({ body: "#aab0b8", surface: "#ccd2da", metal: "#c8ced6", trim: "#7a8088", fabric: ROYAL }) }],
  armorRust: ["core:obstacle-armor-stand", { appearance: state("damaged", palette({ metal: "#8a6a4a", body: "#7a6046" })) }],
  bedRed: ["core:obstacle-bed", { appearance: palette({ surface: "#e8dfc8", fabric: "#8f3b35" }) }],
  bedBlue: ["core:obstacle-bed", { appearance: palette({ surface: "#dfe6f2", fabric: "#3b5a8f" }) }],
  bedGrey: ["core:obstacle-bed", { appearance: palette({ surface: "#d8d6ce", fabric: "#6a6a70" }) }],
  bedMonk: ["core:obstacle-bed", { appearance: palette({ surface: "#e0d8c4", fabric: "#6a5a42" }) }],
  bedMonkV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#e0d8c4", fabric: "#6a5a42" }) }],
  bedBlueV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#dfe6f2", fabric: "#3b5a8f" }) }],
  bedRedV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#e8dfc8", fabric: "#8f3b35" }) }],
  bedStraw: ["core:obstacle-bed", { appearance: palette({ surface: "#c8b078", fabric: "#8a7a50" }) }],
  bedStrawV: ["core:obstacle-bed", { orientation: 90, appearance: palette({ surface: "#c8b078", fabric: "#8a7a50" }) }],
  bedRuin: ["core:obstacle-bed", { appearance: state("damaged") }],
  stallRed: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#b8323c", trim: "#f0e0c0", body: "#7a5a38" }) }],
  stallBlue: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#2c4aa0", trim: "#f0e0c0", body: "#7a5a38" }) }],
  stallWhite: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#ece4d0", trim: "#c8a850", body: "#7a5a38" }) }],
  stallGold: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#d8b04a", trim: "#9a2430", body: "#7a5a38" }) }],
  stallGreen: ["core:obstacle-market-stall", { appearance: palette({ fabric: "#3a7a4a", trim: "#f0e0c0", body: "#7a5a38" }) }],
  hearthWarm: ["core:obstacle-hearth", { appearance: palette({ body: "#5d554e", surface: "#7a6f65", trim: "#2e2620", emissive: "#ffb347" }) }],
  hearthCold: ["core:obstacle-hearth", { appearance: state("damaged") }],
  shelfOld: ["core:obstacle-bookshelf", { appearance: palette({ body: "#5a4030", surface: "#7a5a40" }) }],
  shelfRuin: ["core:obstacle-bookshelf", { appearance: state("damaged") }],
  cageRust: ["core:obstacle-iron-cage", { appearance: palette({ metal: "#7a6a5a", body: "#5a4e44", trim: "#3a3028" }) }],
  rackRust: ["core:obstacle-torture-rack", { appearance: palette({ metal: "#7a6a5a", body: "#5a4636", trim: "#3a2a1e" }) }],
  rackIron: ["core:obstacle-torture-rack", { appearance: palette({ metal: "#6a6a72", body: "#4a3a30", trim: "#2a2a30" }) }],
  barricadeOld: ["core:obstacle-siege-barricade", { appearance: palette({ body: "#6a5a44", trim: "#3a2e22" }) }],
  barricadeRuin: ["core:obstacle-siege-barricade", { appearance: state("damaged") }],
  crateTop: ["core:obstacle-crate-stack", { attachments: [{ slot: "top-small", asset: "core:decor-coin-pile" }] }],
  crateRuin: ["core:obstacle-crate-stack", { appearance: state("damaged") }],
  barrelRuin: ["core:obstacle-barrel-stack", { appearance: state("damaged") }],
  coffinRuin: ["core:obstacle-coffin", { appearance: state("damaged") }],
  graveMoss: ["core:obstacle-gravestone", { appearance: state("overgrown") }],
  lanternStone: ["core:obstacle-stone-lantern", { appearance: palette({ body: "#a8a49c", surface: "#c4c0b4", emissive: "#ffd9a0" }) }],
  globe: ["core:obstacle-celestial-globe", { appearance: palette({ body: "#d8c890", metal: "#e8d8a0", trim: "#8a6a30" }) }],
  astrolabe: ["core:obstacle-astrolabe", { appearance: palette({ body: "#d8c890", metal: "#e8d8a0", trim: "#8a6a30" }) }],
  monolithRune: ["core:obstacle-rune-monolith", { appearance: state("overgrown") }]
};

// Heraldic / textile decorations: named recolours of Core decorations (palette roles base,
// secondary, line, accent, emissive, outline). Any other name resolves to `core:decor-<name>`.
const heraldry = (base, secondary, accent, line = "#f2e6c4") => palette({ base, secondary, accent, line });
const DECO_VARIANTS = {
  bannerRed: ["core:decor-banner", heraldry("#9a2430", "#c8424e", "#e0b850")],
  bannerBlue: ["core:decor-banner", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  bannerGold: ["core:decor-banner", heraldry("#d8b04a", "#f0d070", "#9a2430")],
  bannerWhite: ["core:decor-banner", heraldry("#ece6d8", "#c8c2b2", "#c8a850")],
  bannerGreen: ["core:decor-banner", heraldry("#2f6a46", "#4c8a58", "#e0b850")],
  bannerViolet: ["core:decor-banner", heraldry("#5a3a8a", "#7a52b0", "#e0b850")],
  bannerBlack: ["core:decor-banner", heraldry("#262630", "#44444e", "#c8c8d0", "#d8d8e0")],
  bannerFaded: ["core:decor-banner", heraldry("#6a5a5a", "#7a6a68", "#8a7a5a", "#a89a80")],
  tapestryRed: ["core:decor-tapestry", heraldry("#8a2a34", "#b8404a", "#e0b850")],
  tapestryBlue: ["core:decor-tapestry", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  tapestryGold: ["core:decor-tapestry", heraldry("#c8a04a", "#e8c870", "#8a2a34")],
  tapestryFaded: ["core:decor-tapestry", heraldry("#6a5a5a", "#7a6a68", "#8a7a5a", "#a89a80")],
  shieldRed: ["core:decor-shield-display", heraldry("#9a2430", "#c8424e", "#e0b850")],
  shieldBlue: ["core:decor-shield-display", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  shieldSteel: ["core:decor-shield-display", heraldry("#9aa0aa", "#c0c6d0", "#e0b850")],
  shieldFaded: ["core:decor-shield-display", heraldry("#6a6460", "#7a746e", "#8a7a5a", "#a89a80")],
  crestGold: ["core:decor-crest-plaque", heraldry("#d8b04a", "#f0d070", "#9a2430")],
  crestBlue: ["core:decor-crest-plaque", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  crestFaded: ["core:decor-crest-plaque", heraldry("#7a7468", "#8a8478", "#8a7a5a", "#a89a80")],
  rugCrimson: ["core:decor-rug", heraldry("#9a2430", "#c8424e", "#e0b850")],
  rugBlue: ["core:decor-rug", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  rugFaded: ["core:decor-rug", heraldry("#6a5a5a", "#7a6a68", "#8a7a5a", "#a89a80")],
  cushionRed: ["core:decor-cushion", heraldry("#9a2430", "#c8424e", "#e0b850")],
  cushionBlue: ["core:decor-cushion", heraldry("#2c3f8c", "#4a62b8", "#e0b850")],
  drapeRed: ["core:decor-torn-drape", heraldry("#8a2a34", "#b8404a", "#e0b850")],
  drapeFaded: ["core:decor-torn-drape", heraldry("#6a5a5a", "#7a6a68", "#8a7a5a", "#a89a80")],
  flameBlue: ["core:decor-brazier-flame", palette({ emissive: "#8fb4ff", accent: "#5a82e8" })],
  candleWhite: ["core:decor-candle", palette({ base: "#f4efe0", accent: "#ffd98a", emissive: "#ffe6a0" })]
};

const CORE = id => { try { return CORE_VISUAL_LIBRARY.asset(id); } catch { return null; } };

export class Castle extends Canvas {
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
    throw new Error(`unknown terrain "${name}" (walls are written wStone, wAshlar, ...)`);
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
    const variant = DECO_VARIANTS[name];
    if (variant) { this.decoration(name, this.#nextKey("decoration"), variant[0], variant[1].palette ? { palette: variant[1].palette } : variant[1]); return; }
    if (CORE(`core:decor-${name}`)) { this.decoration(name, this.#nextKey("decoration"), `core:decor-${name}`); return; }
    throw new Error(`unknown decoration "${name}"`);
  }
  // Register a one-off decoration with its own palette / state (e.g. a gold banner).
  decoVariant(name, asset, appearance) {
    if (this.decorationNames?.has(name)) throw new Error(`decoration ${name} already defined`);
    this.decoration(name, this.#nextKey("decoration"), asset, appearance);
    return name;
  }

  // ------------------------------------------------ lazily-registering overrides
  tok(name) { this.ensureTerrain(name); return super.tok(name); }
  set(x, y, name) { if (name) super.set(x, y, name); }
  // Bulk predicate paints never touch the outer ring: it is wall, written once by seal().
  paint(predicate, name) { super.paint((x, y) => this.interior(x, y) && predicate(x, y), name); }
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
  line(x0, y0, x1, y1, radius, name, options) { this.stroke([[x0, y0], [x1, y1]], radius, name, options); }
  // Rectangle outline (hollow frame) of `name`, `t` cells thick.
  frame(x0, y0, x1, y1, name, t = 1) {
    for (let k = 0; k < t; k++) {
      for (let x = x0 + k; x <= x1 - k; x++) { this.set(x, y0 + k, name); this.set(x, y1 - k, name); }
      for (let y = y0 + k; y <= y1 - k; y++) { this.set(x0 + k, y, name); this.set(x1 - k, y, name); }
    }
  }
  // Axis-aligned wall outline with a floor interior and optional door gaps.
  building(x0, y0, x1, y1, { wall, floor, doors = [], doorFloor } = {}) {
    this.rect(x0, y0, x1, y1, wall);
    this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor);
    for (const [x, y] of doors) this.set(x, y, doorFloor || floor);
  }
  // Free-form building: floor in every rect, a wall ring (8-neighbourhood) around the union.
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
  // Mirror helpers for symmetric maps (axis x = cx, i.e. cell x <-> 2*cx-1-x for integer cx).
  mirrorX(x) { return this.width - 1 - x; }
  // Place a whole list, but skip (rather than throw on) cells that do not fit.
  tryAll(rows, options) {
    let placed = 0;
    for (const [name, x, y] of rows) {
      if (this.put(name, x, y, options)) placed++;
      else if (process.env.FM11_DEBUG) console.warn(`  skipped ${name}@${x},${y}: ${this.whyNot(name, x, y)}`);
    }
    return placed;
  }
  // Rectangle of floor tokens blended by noise.
  patch(x0, y0, x1, y1, names, { scale = 4, seed = 5, only = null } = {}) {
    this.blend((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (!only || only(x, y)), names, { scale, seed });
  }
  // Reserve every cell painted with one of `names` (plus `margin` cells around it).
  reserveTerrain(names, margin = 0) {
    const tokens = new Set(names.map(name => this.tok(name)));
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (!tokens.has(this.terrain[this.index(x, y)])) continue;
      for (let dy = -margin; dy <= margin; dy++) for (let dx = -margin; dx <= margin; dx++) if (this.inside(x + dx, y + dy)) this.reserved.add(this.index(x + dx, y + dy));
    }
  }
  // The painter's repair, repeated until one region is left (a walled pocket can cut off
  // props that were removable only on a later pass), and loud about every cell it had to
  // wall off (FM11_DEBUG=1): a walled cell means a pocket that props or terrain had cut off.
  ensureConnected(fallbackWall) {
    if (process.env.FM11_NOREPAIR) return { passes: 0, walled: 0 };
    const before = this.terrain.slice();
    const result = { passes: 0, walled: 0 };
    for (let round = 0; round < 12; round++) {
      const step = super.ensureConnected(fallbackWall);
      result.passes += step.passes; result.walled += step.walled;
      if (this.components().sizes.length <= 1) break;
    }
    if (process.env.FM11_DEBUG && (result.walled || result.passes)) {
      const walled = [];
      for (let i = 0; i < before.length; i++) if (before[i] !== this.terrain[i]) walled.push(`${i % this.width},${Math.floor(i / this.width)}`);
      console.warn(`  connectivity repair: ${result.passes} prop-removal pass(es), ${result.walled} cell(s) walled: ${walled.slice(0, 40).join(" ")}`);
    }
    return result;
  }
  // The scene validator allows radius <= 16 and flicker <= 0.15; the kit clamps instead of failing late.
  light(x, y, radius, color, intensity, { flicker, falloff } = {}) {
    super.light(x, y, Math.min(16, radius), color, intensity, { ...(flicker ? { flicker: Math.min(0.15, flicker) } : {}), ...(falloff ? { falloff } : {}) });
  }
  warm(x, y, radius, intensity = 0.5, flicker = 0.06, color = "#ffcf80") { this.light(x, y, radius, color, intensity, flicker ? { flicker } : {}); }
}

export function castleSource(canvas, { canonicalId, id, name, description, tags = [], scene, review }) {
  return toSource(canvas, {
    canonicalId, id, name, description,
    tags: ["fixed-map-200", "fm-11", "jrpg-castle-authority", ...tags],
    visualScene: scene.id,
    package: { id: "fixed-map-200-fm11" },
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
