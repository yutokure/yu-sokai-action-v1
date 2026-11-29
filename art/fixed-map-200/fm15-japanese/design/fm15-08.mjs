// FM15-08 漁村 — a fishing village on a curved bay at first light.
//
// Thatched huts follow the shore road in three loose hamlets: the western nets and
// well, the headman's tiled house and Ebisu shrine in the middle, the fish market
// and drying racks to the east, a rocky point with a stone beacon beyond. On the
// sand in front of the western hamlet a great wooden fishing boat has been hauled
// out on rollers — hull, mast and furled sail, ringed by nets and a drying rack
// (the Primary Landmark) — while a plank pier runs out into the bay between moored
// boats. Fragmented + Organic + Landmark Chain; the sky is pink and gold.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, toSource, townRow } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 48;
const wl = (c, x) => 31 + 2.6 * Math.sin(x * 0.17) + (c.noise(x, 3, 7, 2) - 0.5) * 4;

// A boat seen from above, like the rest of the ground tiles: a lens-shaped hull with
// a squared stern on the left and a pointed bow on the right, a dark outer rim, a
// brown gunwale, pale deck planks crossed by dark thwarts and a mast step. Boats that
// carry a mast also stand a white sail (with a red band) and a red ensign on it just
// above the hull. The hull is solid; that is what the collision shows too.
function hull(c, x0, y0, len, { mast = true, sail = true, rows = 5 } = {}) {
  const half = (rows - 1) / 2, cy = y0 + half;
  const bowLen = Math.max(3, Math.round(len * 0.42));
  for (let i = 0; i < len; i++) {
    const t = i > len - 1 - bowLen ? (i - (len - 1 - bowLen)) / bowLen : 0;
    let h = Math.round(half * (1 - t ** 1.4));
    if (i < 2) h = Math.max(half - (2 - i), 0);                // rounded stern
    if (i === len - 1) h = 0;
    for (let dy = -h; dy <= h; dy++) {
      const edge = Math.abs(dy) === h || i === 0 || i === len - 1;
      const token = rows < 5 ? (edge ? "bark" : i % 3 === 1 ? "plankB" : "plank") : edge ? "lacquerBlack" : Math.abs(dy) === h - 1 ? "vermilionB" : i % 3 === 1 ? "bark" : (cy + dy) % 2 ? "plank" : "plankB";
      c.set(x0 + i, cy + dy, token);
    }
  }
  if (!mast) return { mast: null };
  const mx = x0 + Math.floor(len * 0.42);
  c.set(mx, cy, "lacquerBlack");
  for (let dy = 1; dy <= 4; dy++) c.set(mx, y0 - dy, "lattice");
  if (sail) for (let dy = 1; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx !== 0) c.set(mx + dx, y0 - dy, dy === 2 ? "vermilion" : "shojiDay");
  c.set(mx, y0 - 5, "vermilion"); c.set(mx + 1, y0 - 5, "vermilion");
  return { mast: mx };
}

export function designFishingVillage() {
  const c = new Canvas({ width: W, height: H, seed: 1508 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("grassDeep");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.62, "grass");
  c.paint((x, y) => y <= 9 && c.noise(x + 40, y, 4, 2) > 0.45, "cedarDeep");
  c.paint((x, y) => y <= 7, "cedar");
  c.paint((x, y) => y >= 8 && y <= 15 && c.noise(x + 90, y, 6, 2) > 0.7, "farmland");
  // the sea and the sand
  c.paint((x, y) => y > wl(c, x), (x, y) => {
    const d = y - wl(c, x);
    return d < 1.6 ? "sand" : d < 3.2 ? "sandWet" : d < 5.4 ? "shallow" : "deepWaterWall";
  });
  // the slipway: the shore is flattened into a sandy apron where the big boat is hauled out
  c.paint((x, y) => ((x - 20) / 14.5) ** 2 + ((y - 33.5) / 6.4) ** 2 <= 1 && y >= 27, (x, y) => (((x - 20) / 14.5) ** 2 + ((y - 33.5) / 6.4) ** 2 > 0.72 ? "sandWet" : "sand"));
  // the shore road
  c.rect(1, 22, W - 2, 24, "dirt");
  c.paint((x, y) => y >= 22 && y <= 24 && c.noise(x, y, 3, 2) > 0.66, "trail");
  c.paint((x, y) => y >= 22 && y <= 24 && c.noise(x + 30, y, 2.4, 2) > 0.78, "dirtDark");
  // lanes down to the beach and up to the hills
  c.rect(33, 25, 38, 31, "trail"); c.rect(10, 25, 12, 30, "dirtDark"); c.rect(47, 25, 49, 30, "dirtDark");
  c.stroke([[24, 21], [26, 15], [24, 10]], 1.2, "trail", { seed: 9 });
  c.stroke([[52, 21], [54, 17]], 1.2, "trail", { seed: 10 });
  // --- the pier and moored boats
  c.rect(34, 30, 37, 44, "woodDark"); c.rect(35, 30, 36, 44, "wood");
  for (let y = 31; y <= 44; y += 3) c.rect(34, y, 37, y, "woodDark");
  c.rect(33, 44, 38, 44, "woodDark"); c.rect(34, 45, 37, 45, "woodDark");
  hull(c, 27, 38, 8, { mast: false, rows: 3 }); hull(c, 39, 36, 8, { mast: false, rows: 3 });
  hull(c, 39, 41, 7, { mast: false, rows: 3 });
  // --- the hauled-out boat in front of the western hamlet (Primary Landmark)
  hull(c, 12, 30, 17, { rows: 7 });
  // --- hamlet A (west): huts north and south of the road
  const doors = [
    ...townRow(c, { x0: 3, x1: 24, y0: 16, y1: 20, facing: "s", seed: 81, minWidth: 4, maxWidth: 5, roofs: ["thatch", "thatch", "bark"], walls: ["plasterEarth", "plasterShade", "plasterEarth"], skip: [[9, 11]], windows: "shojiDay" }),
    ...townRow(c, { x0: 3, x1: 9, y0: 26, y1: 28, facing: "n", seed: 82, minWidth: 4, maxWidth: 5, roofs: ["thatch", "bark"], walls: ["plasterEarth"], windows: "shojiDay" }),
    ...townRow(c, { x0: 28, x1: 31, y0: 26, y1: 28, facing: "n", seed: 83, minWidth: 4, maxWidth: 4, roofs: ["thatch"], walls: ["plasterEarth"], windows: "shojiDay" })
  ];
  // --- the headman's house (tiled, with a gravel yard) and the Ebisu shrine
  c.rect(29, 9, 43, 21, "plaster");
  for (let y = 9; y <= 14; y++) for (let x = 29; x <= 43; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
  for (let x = 29; x <= 43; x++) c.set(x, 15, x % 2 ? "shoji" : "lattice");
  c.rect(30, 16, 42, 20, "gravel"); c.paint((x, y) => x >= 30 && x <= 42 && y >= 16 && y <= 20 && c.noise(x, y, 2, 2) > 0.7, "moss");
  c.rect(35, 21, 38, 21, "stone");                                       // the gate gap
  c.rect(35, 15, 37, 15, "woodDark");
  c.rect(51, 9, 58, 17, "mossDeep"); c.ellipse(54.5, 13, 3.8, 3.2, "moss"); c.ellipse(54.5, 13.4, 2.2, 1.8, "stoneMoss");
  // --- hamlet C: the market shed and the drying racks on the sand
  c.rect(43, 26, 54, 28, "bark"); for (let y = 26; y <= 27; y++) for (let x = 43; x <= 54; x++) c.set(x, y, (x + y) % 2 ? "bark" : "barkB");
  for (let x = 43; x <= 54; x++) c.set(x, 28, x % 3 === 0 ? "vermilion" : "plaster");
  // --- the rocky point and beacon
  c.paint((x, y) => x >= 59 && y >= 24 && y <= 40 && ((x - 66) / 7) ** 2 + ((y - 31) / 8) ** 2 <= 1, "rockWall");
  c.paint((x, y) => x >= 59 && y >= 24 && y <= 40 && ((x - 66) / 5) ** 2 + ((y - 30) / 6) ** 2 <= 1, "stoneMoss");
  c.rect(59, 25, 66, 26, "stone");
  c.stroke([[60, 25.5], [64, 27], [66, 29]], 1, "stone", { seed: 11 });
  c.rect(66, 26, 67, 29, "stoneDark"); c.rect(66, 25, 67, 25, "gold"); c.rect(66, 24, 67, 24, "lacquerBlack"); c.rect(65, 25, 65, 25, "stoneDark"); c.rect(68, 25, 68, 25, "stoneDark");
  c.seal("cedarDeep");

  // ---------------------------------------------------------------- landmark first
  // nets, rack and gear around the hauled-out boat
  placeAll(c, [["log", 14, 38], ["log", 17, 38], ["log", 20, 38], ["log", 23, 38], ["barrels", 10, 31], ["crates", 11, 33], ["cart", 8, 31], ["bambooScreen", 28, 34], ["bambooScreen", 30, 34], ["tideRock", 4, 32], ["driftwood", 30, 31]]);
  // the pier head and its lantern
  placeAll(c, [["lanternGlow", 34, 44], ["lanternGlow", 37, 44], ["barrels", 36, 40], ["crates", 35, 36]]);
  // the beacon on the point
  placeAll(c, [["lanternGlow", 64, 27], ["guardianMoss", 61, 26], ["tideRock", 70, 30]]);
  // the Ebisu shrine
  placeAll(c, [["pine", 52, 10], ["altar", 54, 12], ["toriiRed", 53, 15], ["toriiRed", 56, 15], ["lanternMoss", 52, 14], ["lanternMoss", 57, 14], ["guardianMoss", 57, 12]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 23), access = near(c, 29, 31), village = near(c, 30, 23), headman = near(c, 36, 19), pier = near(c, 35, 42), ebisu = near(c, 54, 16), market = near(c, 48, 25), racks = near(c, 54, 30), beacon = near(c, 64, 28), well = near(c, 8, 23);
  const routes = {
    toBoat: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 2 }),
    toVillage: routeBetween(c, [access.x, access.y], [village.x, village.y], { wide: 2 }),
    toPier: routeBetween(c, [village.x, village.y], [pier.x, pier.y], { wide: 2 }),
    toHeadman: routeBetween(c, [village.x, village.y], [headman.x, headman.y], { wide: 2 }),
    toMarket: routeBetween(c, [village.x, village.y], [market.x, market.y], { wide: 2 }),
    toEbisu: routeBetween(c, [market.x, market.y], [ebisu.x, ebisu.y], { wide: 1 }),
    toRacks: routeBetween(c, [market.x, market.y], [racks.x, racks.y], { wide: 2 }),
    toBeacon: routeBetween(c, [racks.x, racks.y], [beacon.x, beacon.y], { wide: 1 }),
    toWell: routeBetween(c, [entry.x, entry.y], [well.x, well.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // moored boats' neighbours: more gear along the beach, floats and baskets
  placeAll(c, [["barrels", 43, 31], ["crates", 45, 32], ["cart", 41, 30], ["driftwood", 48, 33], ["tideRock", 55, 34], ["tideRock", 22, 36], ["gardenRockMoss", 60, 34], ["driftwood", 7, 35]]);
  // the market: stalls and tables of fish and goods
  placeAll(c, [["longTableFish", 44, 25], ["longTableFish", 50, 25], ["stallWhite", 46, 29], ["stallIndigo", 52, 29], ["longTableFruit", 48, 29], ["benchRed", 55, 25], ["barrels", 56, 26]]);
  // the headman's yard
  placeAll(c, [["pine", 32, 17], ["pine", 41, 19], ["lantern", 34, 17], ["lantern", 38, 17], ["gardenRock", 31, 19], ["bonsai", 40, 17], ["well", 30, 18]]);
  // road: the well, a bench and a cart; trees on the hills and the back fields
  placeAll(c, [["well", 8, 21], ["benchRed", 14, 21], ["cart", 40, 22], ["benchRed", 60, 22], ["stump", 17, 25], ["pine", 4, 12], ["pine", 9, 6], ["cedarTree", 28, 4], ["cedarDark", 46, 5], ["pine", 62, 10], ["zelkova", 6, 8], ["zelkova", 62, 17], ["sakura", 26, 14], ["sakura", 47, 14]]);
  c.scatter(["cedarTree", "cedarDark", "pine"], { region: (x, y) => y <= 8 && x > 3 && x < W - 4, count: 22, spacing: 3.4, allowOn: s => [c.tok("grassDeep"), c.tok("grass")].includes(s) });
  const repair = c.ensureConnected(() => "rockWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  for (const [x, y, facing] of doors) { const fy = facing === "s" ? y + 1 : y - 1; c.deco("fish", x, fy); c.deco("bucket", x + 1, fy); }
  // nets and drying fish at the boat and on the racks, rope coils, baskets
  placeDecos(c, [["rope", 12, 38], ["rope", 24, 38], ["cloth", 13, 38], ["cloth", 18, 38], ["fish", 15, 38], ["fish", 21, 38], ["basket", 11, 37], ["bucket", 26, 38], ["goods", 28, 37], ["goods", 29, 37], ["fish", 27, 37], ["fish", 29, 38], ["fish", 28, 38], ["sign", 20, 38]]);
  placeDecos(c, [["fish", 53, 29], ["fish", 54, 29], ["fish", 55, 29], ["goods", 52, 30], ["goods", 53, 30], ["fish", 56, 29], ["cloth", 55, 30], ["rope", 56, 31], ["sack", 57, 28]]);
  placeDecos(c, [["fish", 44, 24], ["fish", 45, 24], ["fruit", 48, 28], ["basket", 50, 24], ["food", 51, 24], ["noren", 46, 28], ["noren", 52, 28], ["lantern", 43, 25], ["lantern", 55, 28], ["scale", 47, 25]]);
  // the Ebisu shrine
  placeDecos(c, [["offering", 54, 13], ["incense", 55, 13], ["prayer", 53, 14], ["prayer", 56, 14], ["knot", 54, 15], ["fish", 52, 13], ["candle", 56, 12], ["lantern", 53, 10]]);
  // the pier: lanterns, ropes, nets
  placeDecos(c, [["lantern", 34, 33], ["lantern", 37, 33], ["lantern", 34, 39], ["lantern", 37, 39], ["rope", 35, 42], ["rope", 36, 38], ["bucket", 34, 36], ["fish", 36, 35], ["cloth", 35, 31]]);
  // beach: shells, starfish, foam and seaweed at the water's edge
  c.scatterDeco(["shells", "starfish", "seaweed", "beachgrass", "pebbles", "barnacles"], { region: (x, y) => y >= 28, count: 60, spacing: 2.2, allowOn: on("sand", "sandWet") });
  c.scatterDeco(["foam", "seaweed", "shells", "mudBubbles"], { region: (x, y) => y >= 28, count: 40, spacing: 2, allowOn: on("shallow", "sandWet") });
  // the point: weeds and a few offerings at the beacon
  placeDecos(c, [["candle", 65, 28], ["offering", 63, 27], ["prayer", 62, 26], ["incense", 64, 26], ["knot", 61, 27]]);
  // land: tufts, flowers, drying grass, field crops
  c.scatterDeco(["tuft", "tall", "wild", "daisy", "flower", "shoots", "wheat", "seedling"], { region: (x, y) => y <= 21 && !(x >= 29 && x <= 43 && y >= 9), count: 70, spacing: 2.1, allowOn: on("grass", "grassDeep", "farmland") });
  c.scatterDeco(["pebbles", "leaves", "tuft", "bucket"], { region: (x, y) => y >= 22 && y <= 24, count: 18, spacing: 3, allowOn: on("dirt", "trail", "dirtDark") });

  // ================================================================ lights
  c.light(20.5, 29.5, 9, "#ffd0a0", 0.65);                                      // dawn light on the boat
  c.light(36.5, 44.5, 5, "#ffb860", 0.6, { flicker: 0.06 });
  c.light(64.5, 26.5, 6, "#ffb860", 0.65, { flicker: 0.05 });
  c.light(54.5, 12.5, 4.5, "#ffc080", 0.55, { flicker: 0.06 });
  c.light(48.5, 27.5, 5.5, "#ffd090", 0.5);
  for (const [x, y] of [[8.5, 21.5], [34.5, 17.5], [38.5, 17.5], [34.5, 33.5], [37.5, 33.5], [43.5, 25.5], [55.5, 28.5], [16.5, 18.5], [48.5, 21.5]]) c.light(x, y, 3.4, "#ffc070", 0.5, { flicker: 0.05 });

  const scene = makeScene({
    id: "fm15-08-dawn-bay",
    name: "漁村 — 夜明けの入江",
    description: "First light over a curved bay: pink and gold sky on turquoise water, boats waiting on the sand and at the pier, lanterns still lit at the beacon and the market.",
    palette: { ...BASE_PALETTE, base: "#4a6a7a", secondary: "#8ab4b8", accent: "#e0603a", surface: "#f0e0cc", emissive: "#ffd0a0", light: "#ffe0b8", leaf: "#4a8a5a", petal: "#f0b0b8" },
    ambientColor: "#ffd8c0",
    ambientIntensity: 0.92,
    fog: { mode: "low-ground", color: "#fcd8c8", opacity: 0.11, speed: 0.03, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#ffb090", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.34, blur: 1.6 }, { type: "vignette", strength: 0.26 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "organic", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "夜明けの入江に面した漁村。浜に引き上げた大きな和船、網と干物の棚、板の桟橋と係留された舟、網元の瓦屋根と恵比寿の祠、魚市場、岩の岬の灯明台。海沿いの道に三つの集落が連なる。",
    primaryLandmark: { description: "西の集落の前の浜に引き上げられた大きな漁船（15マスの船体、帆と帆柱、船底のころ、周りの網・樽・竹の干し棚）", cells: [[19, 31], [19, 27]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "海沿いの道の西端、村の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "浜の漁船の舳先側の砂浜" },
      exit: { ...beacon, passableRequired: true, note: "岩の岬の灯明台の前" },
      exits: [],
      secondaryLandmarks: [{ id: "well", ...well, note: "村の井戸" }, { id: "village", ...village, note: "村の中央、浜への辻" }, { id: "headman", ...headman, note: "網元の屋敷の庭" }, { id: "pier", ...pier, note: "桟橋の先" }, { id: "market", ...market, note: "魚市場" }, { id: "ebisu", ...ebisu, note: "恵比寿の祠" }, { id: "dryingRacks", ...racks, note: "干し棚の浜" }],
      activityZones: [{ id: "marketActivity", ...near(c, 49, 26) }],
      quietZones: [{ id: "northHills", ...near(c, 20, 12) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "village"], ["village", "pier"], ["village", "headman"], ["village", "market"], ["market", "ebisu"], ["market", "dryingRacks"], ["dryingRacks", "exit"], ["entry", "well"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-boat", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toBoat, purpose: "海沿いの道から浜へ下りて大きな漁船の前へ" }),
      protectedRoute(c, { id: "boat-to-village", from: "primaryLandmarkAccess", to: "village", waypoints: routes.toVillage, purpose: "浜から村の中央の辻へ" }),
      protectedRoute(c, { id: "village-to-pier", from: "village", to: "pier", waypoints: routes.toPier, purpose: "村の辻から浜を下り桟橋の先へ" }),
      protectedRoute(c, { id: "village-to-headman", from: "village", to: "headman", waypoints: routes.toHeadman, purpose: "村の辻から網元の屋敷の門をくぐり庭へ", narrowIntent: "屋敷の門は4マス幅の門として意図" }),
      protectedRoute(c, { id: "village-to-market", from: "village", to: "market", waypoints: routes.toMarket, purpose: "村の辻から魚市場へ" }),
      protectedRoute(c, { id: "market-to-ebisu", from: "market", to: "ebisu", waypoints: routes.toEbisu, purpose: "魚市場から北の小道を恵比寿の祠へ", narrowIntent: "山の小道は細い道として意図" }),
      protectedRoute(c, { id: "market-to-racks", from: "market", to: "dryingRacks", waypoints: routes.toRacks, purpose: "魚市場から干し棚の浜へ" }),
      protectedRoute(c, { id: "racks-to-beacon", from: "dryingRacks", to: "exit", waypoints: routes.toBeacon, purpose: "干し棚の浜から岩の岬の石段を灯明台へ", narrowIntent: "岩場の石段は細い道として意図" }),
      protectedRoute(c, { id: "entry-to-well", from: "entry", to: "well", waypoints: routes.toWell, purpose: "村の入口から井戸へ" })
    ],
    visualSelfQa: SELF_QA["fm15-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-08");
  return { c, scene, review, repair, routes };
}

export function fishingVillageSource() {
  const { c, scene, review } = designFishingVillage();
  return toSource(c, {
    canonicalId: "FM15-08",
    id: "fm15-08",
    name: "漁村",
    description: "夜明けの入江の漁村。浜に引き上げられた大きな漁船と網、板の桟橋と舟、網元の屋敷と恵比寿の祠、魚市場と干し棚、岩の岬の灯明台。",
    tags: ["fixed-map-200", "fm-15", "japanese", "fishing-village", "boat", "pier", "dawn"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-locale-fringe",
    package: PACKAGE,
    scene,
    review
  });
}
