// FM11-04 城の中庭 — the castle's cloistered court at noon (L, 61x53).
//
// The quiet heart of the castle. A colonnaded cloister walks all the way round an
// open garden; two gravel axes cross at a round plaza where the Founders' Tree, an
// enormous old broadleaf planted with the dynasty, spreads over a ring of stone
// benches. The four quarters of the garden each keep their own character: a rose
// parterre round a knight, a walled herb garden with its well, a clipped-hedge
// labyrinth with a sundial at its heart, and a wildflower meadow round a reed pond.
// Open sky, hard noon light, almost nobody here.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 61, H = 53;
const mx = x => W - 1 - x;           // mirror about the centre column 30
const my = y => H - 1 - y;           // mirror about the centre row 26

export function designCourtyard() {
  const c = new Castle({ width: W, height: H, seed: 1104 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- shell
  c.fillAll("wAshlar");
  // The cloister ring (5 cells wide) and the garden inside the colonnade.
  c.rect(3, 3, 57, 49, "stoneWarm");
  c.paint((x, y) => inside(x, y, 3, 3, 57, 49) && (x + y) % 2 === 0, "marbleGrey");
  c.rect(10, 10, 50, 42, "lawn");
  c.paint((x, y) => inside(x, y, 10, 10, 50, 42) && c.noise(x, y, 6, 2) > 0.6, "grassLush");
  c.paint((x, y) => inside(x, y, 10, 10, 50, 42) && c.noise(x + 20, y, 5, 2) > 0.76, "meadow");
  // Alcoves in the outer wall (statues), three per side, and the four gates.
  for (const x of [12, 20, 40, 48]) { c.rect(x, 1, x + 2, 2, "stone"); c.rect(x, 50, x + 2, 51, "stone"); }
  for (const y of [12, 20, 32, 40]) { c.rect(1, y, 2, y + 2, "stone"); c.rect(58, y, 59, y + 2, "stone"); }
  c.rect(27, 1, 33, 2, "marbleGrey"); c.rect(28, 1, 32, 2, "marble");     // north: the keep's stoop
  c.rect(27, 50, 33, 51, "marbleGrey"); c.rect(28, 50, 32, 51, "marble"); // south: the ward arch
  c.rect(1, 23, 2, 29, "marbleGrey"); c.rect(1, 24, 2, 28, "marble");     // west: the kitchen door
  c.rect(58, 23, 59, 29, "marbleGrey"); c.rect(58, 24, 59, 28, "marble"); // east: the chapel door
  // Gravel axes with a brick edging, and the round plaza.
  c.rect(29, 9, 31, 43, "pavedWarm"); c.rect(9, 25, 51, 27, "pavedWarm");
  c.rect(28, 9, 28, 43, "brickWarm"); c.rect(32, 9, 32, 43, "brickWarm"); c.rect(9, 24, 51, 24, "brickWarm"); c.rect(9, 28, 51, 28, "brickWarm");
  c.rect(29, 3, 31, 9, "pavedWarm"); c.rect(29, 43, 31, 49, "pavedWarm");
  c.rect(3, 25, 9, 27, "pavedWarm"); c.rect(51, 25, 57, 27, "pavedWarm");
  c.disc(30.5, 26.5, 7.0, "pavedPale");
  c.ring(30.5, 26.5, 5.6, 6.5, "brickWarm");
  c.ring(30.5, 26.5, 2.4, 3.1, "cobbleWarm");
  c.disc(30.5, 26.5, 2.4, "mossDeep");
  // NW: rose parterre on a marble plinth.
  c.rect(15, 14, 21, 20, "pavedPale"); c.rect(17, 16, 19, 18, "marbleGrey");
  for (const k of [3, 5]) c.frame(18 - k, 17 - k, 18 + k, 17 + k, "dirtDark");
  // NE: herb garden — raised beds of tilled soil.
  for (const y of [12, 15, 18, 21]) for (const x0 of [35, 40, 45]) c.rect(x0, y, x0 + 3, y + 1, "farmland");
  // SW: the labyrinth floor, SE: the pond and its bank.
  c.rect(12, 31, 25, 40, "sand");
  c.rect(16, 35, 21, 36, "stoneWarm");
  c.disc(41.5, 35.5, 4.8, "riverbank");
  c.disc(41.5, 35.5, 3.2, "wShallowWall");
  c.paint((x, y) => inside(x, y, 35, 31, 49, 41) && d(x, y, 41.5, 35.5) > 4.8 && d(x, y, 41.5, 35.5) < 6.4 && c.noise(x, y, 2, 1) > 0.5, "mossDeep");

  // ------------------------------------------------------------- the Founders' Tree (placed before the axes are reserved)
  c.put("foundersTree", 29, 25, { strict: true });
  c.reserveRect(29, 3, 31, 24); c.reserveRect(29, 28, 31, 49);                // north and south axes
  c.reserveRect(3, 25, 28, 27); c.reserveRect(32, 25, 57, 27);                // west and east axes

  // ------------------------------------------------------------- plaza benches (diagonals only, the axes stay open)
  c.putAll([["benchStone", 25, 22], ["benchStone", 35, 22], ["benchStone", 25, 30], ["benchStone", 35, 30], ["benchStoneV", 26, 21], ["benchStoneV", 34, 21], ["benchStoneV", 26, 31], ["benchStoneV", 34, 31]]);

  // ------------------------------------------------------------- the cloister colonnade (arches open on the axes)
  const open = (v, a, b) => v >= a && v <= b;
  for (let x = 9; x <= 51; x += 3) {
    if (open(x, 28, 32)) continue;
    c.tryAll([["columnWarm", x, 9], ["columnWarm", x, 43]]);
  }
  for (let y = 9; y <= 43; y += 3) {
    if (open(y, 24, 28)) continue;
    c.tryAll([["columnWarm", 9, y], ["columnWarm", 51, y]]);
  }
  c.tryAll([["columnGold", 28, 9], ["columnGold", 32, 9], ["columnGold", 28, 43], ["columnGold", 32, 43], ["columnGold", 9, 24], ["columnGold", 9, 28], ["columnGold", 51, 24], ["columnGold", 51, 28]]);
  // Alcove statues, the four gates and the cloister's furniture.
  for (const x of [13, 21, 41, 49]) { c.put("knight", x, 1, { strict: true }); c.put("knight", x, 51, { strict: true }); }
  for (const y of [13, 21, 33, 41]) { c.put("knight", 1, y, { strict: true }); c.put("knight", 59, y, { strict: true }); }
  c.putAll([["guardianGold", 27, 1], ["guardianGold", 33, 1], ["guardianGold", 27, 51], ["guardianGold", 33, 51], ["shrineSide", 1, 22], ["font", 59, 22]]);
  c.tryAll([["benchStone", 5, 9], ["benchStone", 7, 9], ["benchStone", 53, 9], ["benchStone", 55, 9], ["benchStone", 5, 43], ["benchStone", 7, 43], ["benchStone", 53, 43], ["benchStone", 55, 43],
    ["benchStoneV", 5, 14], ["benchStoneV", 5, 38], ["benchStoneV", 55, 14], ["benchStoneV", 55, 38], ["lanternStone", 4, 4], ["lanternStone", 56, 4], ["lanternStone", 4, 48], ["lanternStone", 56, 48]]);

  // ------------------------------------------------------------- NW rose parterre
  c.put("knightGold", 18, 17, { strict: true });
  c.tryAll([["benchStone", 15, 15], ["benchStone", 21, 15], ["benchStone", 15, 19], ["benchStone", 21, 19]]);
  for (const [x0, y0, x1, y1] of [[12, 11, 24, 11], [12, 23, 24, 23], [12, 11, 12, 23], [24, 11, 24, 23]]) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      if ((x === 24 && y >= 16 && y <= 18) || (y === 23 && x >= 17 && x <= 19)) continue;      // the parterre opens onto both axes
      c.tryAll([["hedgeBloom", x, y]]);
    }
  }
  // ------------------------------------------------------------- NE herb garden
  c.tryAll([["wellStone", 41, 17], ["barrel-stack", 38, 23], ["crate-stack", 48, 23], ["handcart", 36, 23], ["benchStone", 34, 17]]);
  for (let x = 34; x <= 50; x++) c.tryAll([["hedgeBox", x, 11]]);
  for (let y = 12; y <= 23; y++) c.tryAll([["hedgeBox", 50, y]]);
  // ------------------------------------------------------------- SW labyrinth (a single spiral path)
  const ringHedge = (x0, y0, x1, y1, gaps) => {
    for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) if (!gaps.some(([gx, gy]) => gx === x && gy === y)) c.tryAll([["hedgeBox", x, y]]);
    for (let y = y0 + 1; y <= y1 - 1; y++) for (const x of [x0, x1]) if (!gaps.some(([gx, gy]) => gx === x && gy === y)) c.tryAll([["hedgeBox", x, y]]);
  };
  ringHedge(12, 31, 25, 40, [[13, 31], [14, 31]]);
  ringHedge(15, 33, 22, 38, [[21, 38], [22, 38]]);
  c.putAll([["astrolabe", 18, 36], ["benchStone", 17, 35], ["benchStone", 20, 35]]);
  // ------------------------------------------------------------- SE meadow and reed pond
  c.tryAll([["treeBlossom", 36, 31], ["treeBlossom", 47, 32], ["treeLight", 37, 40], ["treeBlossom", 47, 40], ["benchStone", 41, 41], ["benchStoneV", 36, 36], ["fallen-log", 44, 31]]);

  const repair = c.ensureConnected(() => "wAshlar");
  c.seal("wAshlar");

  // ------------------------------------------------------------- decoration
  // The plaza: a stone rosette, lanterns and the tree's fallen blossom.
  c.decoAll([["sun-symbol", 30, 29], ["crest-plaque", 30, 23], ["moon-symbol", 27, 26], ["crest-plaque", 33, 26]]);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; c.deco("candle", Math.round(30.5 + 4.5 * Math.cos(a) - 0.5), Math.round(26.5 + 4.5 * Math.sin(a) - 0.5)); }
  c.scatterDeco(["leaf-litter", "feather-scatter", "grass-tuft", "clover-patch"], { region: (x, y) => d(x, y, 30.5, 26.5) < 7, count: 12, spacing: 1.8, allowOn: s => [c.tok("pavedPale"), c.tok("mossDeep")].includes(s) });
  // Cloister: banners on the pillars' faces, lanterns, flowers in pots.
  for (let x = 12; x <= 48; x += 6) { if (open(x, 28, 32)) continue; c.deco("bannerBlue", x, 8); c.deco("bannerRed", x + 3, 8); c.deco("bannerBlue", x, 44); c.deco("bannerRed", x + 3, 44); }
  for (let y = 12; y <= 40; y += 6) { if (open(y, 24, 28)) continue; c.deco("bannerRed", 8, y); c.deco("bannerBlue", 8, y + 3); c.deco("bannerRed", 52, y); c.deco("bannerBlue", 52, y + 3); }
  for (const [x, y] of [[6, 6], [54, 6], [6, 46], [54, 46], [30, 5], [30, 47], [5, 26], [55, 26]]) c.deco("hanging-lantern", x, y);
  for (const x of [11, 17, 24, 36, 43, 49]) { c.deco("potted-plant", x, 6); c.deco("potted-plant", x, 46); }
  for (const y of [11, 17, 35, 41]) { c.deco("potted-plant", 6, y); c.deco("potted-plant", 54, y); }
  for (const x of [13, 21, 41, 49]) { c.deco("candle", x, 2); c.deco("candle", x, 50); c.deco("shieldBlue", x - 1, 2); c.deco("shieldBlue", x - 1, 50); }
  for (const y of [13, 21, 33, 41]) { c.deco("candle", 2, y + 1); c.deco("candle", 58, y + 1); c.deco("shieldRed", 2, y - 1); c.deco("shieldRed", 58, y - 1); }
  c.decoAll([["crestGold", 30, 2], ["bannerGold", 28, 2], ["bannerGold", 32, 2], ["crestGold", 30, 51], ["bannerGold", 28, 51], ["bannerGold", 32, 51], ["candle-cluster", 28, 1], ["candle-cluster", 32, 1],
    ["incense-burner", 1, 24], ["offering-tray", 1, 27], ["candle-cluster", 2, 23], ["ritual-bowl", 59, 27], ["candle-cluster", 58, 23], ["incense-burner", 59, 24],
    ["bucket", 1, 25], ["broom", 2, 28], ["firewood", 1, 28]]);
  // NW rose parterre: the beds are concentric rings of roses, tulips and daisies, not scatter.
  const ringCells = (cx, cy, r) => { const out = []; for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r) out.push([x, y]); return out; };
  ringCells(18, 17, 3).forEach(([x, y], i) => c.deco(["rose", "rose", "tulip"][i % 3], x, y));
  ringCells(18, 17, 5).forEach(([x, y], i) => c.deco(["daisy", "rose", "daisy", "flower"][i % 4], x, y));
  c.decoAll([["flowerbed-border", 14, 13], ["flowerbed-border", 22, 13], ["flowerbed-border", 14, 21], ["flowerbed-border", 22, 21], ["potted-plant", 17, 14], ["potted-plant", 19, 14], ["potted-plant", 17, 20], ["potted-plant", 19, 20]]);
  // NE herb garden: crops and herbs on the tilled beds.
  for (const y of [12, 15, 18, 21]) for (const x0 of [35, 40, 45]) for (let dx = 0; dx < 4; dx++) { c.deco(["herb-clump", "crop-shoots", "herb-clump", "pumpkin-vine"][(dx + y) % 4], x0 + dx, y); c.deco(["crop-shoots", "herb-clump", "wheat-sheaf", "herb-clump"][(dx + y) % 4], x0 + dx, y + 1); }
  c.decoAll([["bucket", 40, 17], ["rope-coil", 42, 18], ["sack", 38, 24], ["basket", 36, 24], ["food-basket", 48, 24], ["tool-set", 47, 24], ["broom", 49, 23]]);
  // SW labyrinth: gravel, fallen leaves and a sundial plate.
  c.decoAll([["moss-patch", 14, 33], ["moss-patch", 23, 39], ["sun-symbol", 18, 35], ["scroll", 19, 36], ["leaf-litter", 14, 38], ["leaf-litter", 23, 33], ["pebble-cluster", 17, 32], ["pebble-cluster", 20, 40], ["lichen-patch", 13, 39], ["lichen-patch", 24, 32]]);
  // SE meadow: wildflowers thicken toward the pond; reeds ring the water.
  c.scatterDeco(["wildflower-cluster", "daisy", "clover-patch", "tall-grass", "flower"], { region: (x, y) => inside(x, y, 34, 30, 50, 42) && d(x, y, 41.5, 35.5) > 4.8, count: 70, spacing: 1.6, allowOn: s => [c.tok("lawn"), c.tok("grassLush"), c.tok("meadow"), c.tok("mossDeep")].includes(s) });
  c.scatterDeco(["reed-clump", "cattail", "pebble-cluster"], { region: (x, y) => d(x, y, 41.5, 35.5) <= 4.8 && d(x, y, 41.5, 35.5) >= 3.2, count: 14, spacing: 1.4, allowOn: s => s === c.tok("riverbank") });
  // The lawn between: the quarter-gardens' fillers.
  c.scatterDeco(["clover-patch", "daisy", "grass-tuft", "wildflower-cluster"], { region: (x, y) => inside(x, y, 10, 10, 50, 42) && !inside(x, y, 28, 9, 32, 43) && !inside(x, y, 9, 24, 51, 28), count: 60, spacing: 2.2, allowOn: s => [c.tok("lawn"), c.tok("grassLush"), c.tok("meadow")].includes(s) });

  // ------------------------------------------------------------- lights
  const sun = "#fff2d0", lamp = "#ffd9a0", water = "#bfe8ff";
  c.light(30.5, 26.5, 15, sun, 0.3);
  c.light(30.5, 26.5, 6, "#fff8e0", 0.3);
  c.light(18.5, 17.5, 9, "#ffe6e8", 0.18); c.light(42.5, 17.5, 9, "#f0ffd8", 0.16); c.light(18.5, 35.5, 9, "#e8ffe0", 0.14); c.light(41.5, 35.5, 7, water, 0.3);
  for (const [x, y] of [[6.5, 6.5], [54.5, 6.5], [6.5, 46.5], [54.5, 46.5], [30.5, 5.5], [30.5, 47.5], [5.5, 26.5], [55.5, 26.5]]) c.light(x, y, 4.2, lamp, 0.24, { flicker: 0.03 });
  for (const x of [13.5, 21.5, 41.5, 49.5]) { c.light(x, 2, 3.2, lamp, 0.2); c.light(x, 50.5, 3.2, lamp, 0.2); }
  c.light(30.5, 1.5, 6, "#ffe6a8", 0.34); c.light(30.5, 51, 6, "#ffe6a8", 0.34);
  c.light(1.5, 25.5, 4.2, "#ffd9b0", 0.3, { flicker: 0.05 }); c.light(59, 25.5, 4.2, "#ffe8d0", 0.28);

  const scene = {
    id: "fm11-04-noon-court",
    name: "城の中庭 — 正午",
    description: "Hard bright noon over an open garden court: the cloister is a little cooler, the gravel axes glare and the Founders' Tree throws a deep green shade.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#8a8470", secondary: "#a8a088", line: "#f0ead0", accent: "#2c3f8c", emissive: "#fff2d0", outline: "#26231c", body: "#a89a7c", surface: "#d8d0b4", trim: "#8a7a50", metal: "#a0a0a4", fabric: "#2c3f8c", detail: "#e8e0c0", light: "#fffae8", leaf: "#5ea044", stem: "#5a4030", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#fff6e0", ambientIntensity: 1.0 },
    colorGrading: [{ type: "color-tint", color: "#fff0c8", strength: 0.04 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.12 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "ring", "symmetry"],
    densityClass: "sparse",
    themeStatement: "正午の光が降り注ぐ城の中庭。列柱の回廊がぐるりと庭を囲み、二本の砂利の軸線が交わる円い広場の中心に、王朝とともに植えられた創建の大樹が根を張って石のベンチの輪を覆う。庭の四つの区画はそれぞれ表情を変える：騎士像のある薔薇の花壇、井戸のある薬草園、中心に日時計のある生垣の迷路、葦の池を囲む野の花の草地。ほとんど誰もいない静かな場所。",
    primaryLandmark: { type: "founders-tree", description: "二本の軸線が交わる円い広場の中心に立つ創建の大樹（三マス四方の根張り、石のベンチの輪、苔の庭と石の薔薇窓の円。回廊のどの入口からも軸線の突き当たりに見える）", cells: [[30, 26]], viewOnly: false },
    anchors: {
      entry: { x: 30, y: 48, passableRequired: true, note: "南の回廊の中央、内郭へ通じる門の手前" },
      primaryLandmarkAccess: { x: 30, y: 28, passableRequired: true, note: "大樹の南、広場の縁" },
      exit: null,
      secondaryLandmarks: [
        { id: "northStoop", x: 30, y: 4, note: "北の回廊、王宮の間口の階段" },
        { id: "westDoor", x: 4, y: 26, note: "西の回廊、厨房の扉の前" },
        { id: "plazaWest", x: 27, y: 26, note: "広場の西の縁、西の軸線の突き当たり" },
        { id: "eastDoor", x: 56, y: 26, note: "東の回廊、礼拝堂の扉の前" },
        { id: "roseParterre", ...near(c, 18, 19), note: "騎士像のある薔薇の花壇" },
        { id: "herbGarden", ...near(c, 38, 20), note: "井戸のある薬草園" },
        { id: "labyrinthHeart", ...near(c, 18, 37), note: "生垣の迷路の中心の日時計" },
        { id: "reedPond", ...near(c, 41, 40), note: "葦の池の岸" },
        { id: "plazaBench", x: 27, y: 23, note: "広場の石のベンチ" },
        { id: "westCloister", x: 6, y: 20, note: "西の回廊" },
        { id: "eastCloister", x: 54, y: 32, note: "東の回廊" }
      ],
      activityZones: [{ id: "treePlaza", x: 30, y: 31 }],
      quietZones: [{ id: "labyrinth", ...near(c, 18, 37) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "northStoop"], ["entry", "westDoor"], ["entry", "plazaWest"], ["entry", "eastDoor"], ["entry", "roseParterre"], ["entry", "herbGarden"],
      ["entry", "labyrinthHeart"], ["entry", "reedPond"], ["entry", "plazaBench"], ["entry", "westCloister"], ["entry", "eastCloister"]
    ],
    protectedRoutes: [
      { id: "south-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: [[30, 48], [30, 28]], minWidth: 3, purpose: "南の門から砂利の軸線を通って大樹の広場まで" },
      { id: "west-axis", from: "westDoor", to: "plazaWest", waypoints: [[4, 26], [27, 26]], minWidth: 3, purpose: "西の扉の前から西の軸線を通って広場の縁まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 30.5, y: 25.5, zoom: 0.62, player: { x: 30.5, y: 30.5 }, note: "Primary Landmark: the Founders' Tree on the round plaza where the two gravel axes cross, benches and the cloister round it." },
      { name: "arrival", x: 30.5, y: 44.5, zoom: 0.85, player: { x: 30.5, y: 47.5 }, note: "Entry: the south cloister, the arch and the gravel axis running to the tree." },
      { name: "rose-parterre", x: 18.5, y: 17.5, zoom: 0.85, player: { x: 18.5, y: 20.5 }, note: "NW: the rose parterre in concentric rings round a gilded knight." },
      { name: "herb-garden", x: 42.5, y: 17.5, zoom: 0.8, player: { x: 38.5, y: 20.5 }, note: "NE: the herb garden with its stone well." },
      { name: "labyrinth", x: 18.5, y: 35.5, zoom: 0.85, player: { x: 18.5, y: 37.5 }, note: "SW: the clipped-hedge labyrinth and its sundial." },
      { name: "pond", x: 41.5, y: 36.5, zoom: 0.85, player: { x: 41.5, y: 41.5 }, note: "SE: the reed pond in its wildflower meadow." },
      { name: "cloister", x: 12.5, y: 7.5, zoom: 0.85, player: { x: 12.5, y: 6.5 }, note: "North-west cloister: columns, banners, benches and pots." },
      { name: "overview", x: 30.5, y: 26, zoom: 0.4, player: { x: 30.5, y: 30.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "二本の軸線が交わる円い広場の中心に創建の大樹（三マス四方）。苔の円と石の薔薇窓、ベンチの輪が周りにあり、representative の中心に最も大きな緑として読める。",
      "列柱の回廊、砂利と煉瓦の軸線、薔薇・薬草・迷路・池の四つの区画で、城の中庭の庭園として読める。",
      "南の門から軸線を一直線に広場へ。広場の縁と四方の軸線は幅3で、大樹の周りを回れる。",
      "薔薇は花壇の同心の輪、薬草は畝、井戸は薬草園、日時計は迷路の中心、葦は池の縁に限定し、芝生の草花だけを散布した。",
      "疎。回廊の石の広がりと芝の余白を意図して残し、静けさを出した。",
      "柱、ベンチ、像、生垣、大樹の根元は blocking。軸線、広場、庭の小径は床。見た目と一致する。",
      "正午の硬い光と緑。他の屋内主体のマップと対照的な唯一の明るい庭。",
      "hub（広場）+ ring（回廊）+ symmetry（四つの区画）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function courtyardSource() {
  const { c, scene, review } = designCourtyard();
  return castleSource(c, {
    canonicalId: "FM11-04", id: "fm11-04", name: "城の中庭",
    description: "列柱の回廊が囲む正午の庭。二本の砂利の軸線が交わる円い広場に創建の大樹が立ち、薔薇の花壇、薬草園、生垣の迷路、葦の池の四つの区画が静かに広がる。",
    tags: ["courtyard", "cloister", "garden", "founders-tree", "hub", "noon"], scene, review
  });
}
