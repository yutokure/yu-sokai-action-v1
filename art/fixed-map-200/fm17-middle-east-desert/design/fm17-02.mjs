// FM17-02 砂漠の隊商宿 — a caravanserai seen from the road to the heart of its court.
//
// The game spawns in the middle of the great entrance hall: a deep, shaded passage
// cut through a monumental gatehouse (the Primary Landmark: two towers with gold
// caps and a tile-framed portal, symmetrical about the road). Behind you the
// bright yard where the caravans wait — a camp with its fire, a watering place,
// wagons and a pen. Ahead the passage opens into the sun-filled court: a long
// pool between pavilion and gate, travellers' cells along the north wall, stores
// and stables in the wings and the host's open hall at the far end of the axis.
// Symmetry + Axis + Layered; the reveal is light after shade.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, dome, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 51, H = 52, AX = 25;

export function designCaravanserai() {
  const c = new Canvas({ width: W, height: H, seed: 1702 });
  desertKit(c);

  // ================================================================ terrain
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 7, 3) > 0.55, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y, 6, 2) > 0.66, "sandWarm");
  c.paint((x, y) => c.noise(x, y + 50, 5, 2) > 0.74, "sandRose");
  // the dunes that close the yard in the south and on both flanks
  c.paint((x, y) => y >= 30 && (y >= 47 || x <= 2 || x >= 48) && c.noise(x, y, 4, 3) > 0.44, "duneMid");
  c.paint((x, y) => y >= 30 && c.isWall(c.get(x, y)) && c.noise(x + 11, y, 3, 2) > 0.62, "duneLit");
  c.paint((x, y) => y >= 30 && c.isWall(c.get(x, y)) && c.noise(x + 30, y, 3, 2) > 0.74, "duneShade");
  // the khan: a thick wall around a paved court
  c.rect(3, 3, 47, 29, "sandstone");
  for (let x = 3; x <= 47; x++) c.set(x, 3, x % 2 ? "sandstonePale" : "sandstone");
  c.rect(5, 5, 45, 27, "sandPale");
  c.paint((x, y) => x >= 5 && x <= 45 && y >= 5 && y <= 27 && c.noise(x, y, 3, 2) > 0.62, "sand");
  c.rect(7, 10, 43, 16, "slabWarm");
  c.rect(23, 14, 27, 27, "cobble");
  // the long pool with a white rim, between the hall and the gate
  c.rect(19, 10, 31, 14, "tileWhite");
  c.rect(20, 11, 30, 13, "shallow");
  c.rect(23, 12, 27, 12, "shallowDeep");
  mosaic(c, { x0: 8, y0: 11, x1: 17, y1: 15, pattern: "diamond", a: "slabWarm", b: "turquoise", cell: 1.3 });
  mosaic(c, { x0: 33, y0: 11, x1: 42, y1: 15, pattern: "diamond", a: "slabWarm", b: "turquoise", cell: 1.3 });
  // the north range: six travellers' cells and the host's open hall (an iwan) in the middle
  for (const x0 of [5, 10, 15, 30, 35, 40]) {
    c.rect(x0, 5, x0 + 5, 9, "sandstoneWarm");
    for (let x = x0; x <= x0 + 5; x++) c.set(x, 5, "parapet");
    c.rect(x0 + 1, 6, x0 + 4, 8, "wood");
    c.rect(x0 + 2, 9, x0 + 3, 9, "slabShade");
    c.set(x0 + 2, 6, "rugBlue"); c.set(x0 + 3, 6, "rugBlue");
  }
  c.rect(20, 5, 30, 9, "sandstonePale");
  for (let x = 20; x <= 30; x++) c.set(x, 5, x % 2 ? "wTileBlue" : "wTileTurq");
  c.rect(21, 6, 29, 8, "rugRed");
  c.rect(23, 6, 27, 8, "rugSaffron");
  c.rect(22, 9, 28, 9, "slabShade");
  for (const x of [20, 30]) for (let y = 6; y <= 9; y++) c.set(x, y, "wTileTurq");
  // west wing: a shaded arcade of store bays; east wing: stables on trodden dirt
  c.rect(6, 17, 10, 27, "slabShade");
  c.rect(37, 17, 44, 27, "barren");
  c.paint((x, y) => x >= 37 && x <= 44 && y >= 17 && y <= 27 && c.noise(x, y, 2, 2) > 0.62, "dirt");
  c.rect(43, 18, 44, 19, "shallow"); c.rect(43, 22, 44, 23, "shallow"); c.rect(43, 26, 44, 27, "shallow");
  // ---- the gatehouse: two towers, a tile-framed portal, the cut of the road
  c.rect(12, 17, 38, 29, "sandstoneWarm");
  for (const [x0, x1] of [[12, 18], [32, 38]]) {
    c.rect(x0, 17, x1, 29, "sandstoneWarm");
    for (let x = x0; x <= x1; x++) { c.set(x, 17, (x + x0) % 2 ? "sandstonePale" : "sandstoneShade"); c.set(x, 18, "sandstone"); }
    for (const y of [20, 24, 27]) for (let x = x0 + 1; x <= x1 - 1; x += 2) c.set(x, y, y === 20 ? "windowLit" : "window");
    for (let x = x0; x <= x1; x++) { c.set(x, 22, "wTileTurq"); c.set(x, 23, "wTileBlue"); c.set(x, 29, "sandstoneShade"); }
    dome(c, { cx: Math.round((x0 + x1) / 2), yb: 16, radius: 2, tones: ["domeGold", "domeGoldB"], ribs: false, crown: "wTileWhite", drum: "sandstonePale", drumRows: 1, edge: "sandstoneShade" });
  }
  c.rect(19, 17, 31, 29, "sandstonePale");
  for (let x = 19; x <= 31; x++) { c.set(x, 17, x % 2 ? "wTileBlue" : "wTileTurq"); c.set(x, 18, "wTileWhite"); c.set(x, 19, x % 2 ? "wTileTurq" : "wTileBlue"); }
  for (let y = 20; y <= 29; y++) for (const x of [19, 31]) c.set(x, y, "wTileBlue");
  for (const y of [21, 24, 27]) for (const x of [20, 21, 29, 30]) c.set(x, y, y === 21 ? "windowLit" : "wTileTurq");
  c.rect(22, 17, 28, 30, "sandShadeDeep");                       // the cut: a cool, dark entrance hall
  c.rect(23, 17, 27, 30, "sandShade");
  c.rect(24, 17, 26, 30, "cobbleShade");
  c.rect(22, 30, 28, 31, "slab");
  // shade along the south face of the wall, where the sun never reaches
  c.rect(4, 30, 11, 31, "sandShade"); c.rect(39, 30, 46, 31, "sandShade");
  // ---- the yard: the road, the apron, a stone watering place
  c.stroke(curve([[AX, 51], [24, 45], [26, 39], [AX, 32]], 10), 3.4, "trail", { seed: 6 });
  c.rect(20, 30, 30, 33, "slab"); c.rect(21, 32, 29, 33, "slabWarm");
  c.ellipse(13, 40, 4.5, 3.2, "cobble"); c.ellipse(13, 40, 2.8, 1.8, "tileWhite");
  c.rect(9, 44, 13, 44, "shallow");
  c.rect(36, 34, 45, 46, "barren");
  c.paint((x, y) => x >= 36 && x <= 45 && y >= 34 && y <= 46 && c.noise(x, y, 2, 2) > 0.58, "dirt");
  c.seal("duneShade");

  // ---------------------------------------------------------------- landmark first
  // portals: a hitching column on either side of the mouth, lanterns, benches in the cool
  placeAll(c, [["guardian", 21, 31], ["guardian", 29, 31], ["benchStone", 23, 22], ["benchStone", 27, 22], ["benchStone", 23, 26], ["benchStone", 27, 26]]);
  // the fixed heart of each place before any route is drawn: the host's throne, the pool's fountains and palms, the wells, the camp's tents
  placeAll(c, [["throne", 25, 6], ["fountain", 19, 12], ["fountain", 31, 12], ["palmBright", 16, 11], ["palm", 33, 11], ["well", 13, 40], ["well", 12, 14], ["well", 38, 14], ["stallRed", 6, 34], ["stallIndigo", 9, 36], ["stallSaffron", 6, 39]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 49), mouth = near(c, AX, 29), hall = near(c, AX, 7), pool = near(c, 25, 15), well = near(c, 13, 40), camp = near(c, 8, 38), stable = near(c, 40, 22), store = near(c, 8, 22), cell = near(c, 12, 10);
  const routes = {
    toMouth: routeBetween(c, [entry.x, entry.y], [mouth.x, mouth.y], { wide: 3 }),
    toPool: routeBetween(c, [mouth.x, mouth.y], [pool.x, pool.y], { wide: 3 }),
    toHall: routeBetween(c, [pool.x, pool.y], [hall.x, hall.y], { wide: 3 }),
    toWell: routeBetween(c, [mouth.x, mouth.y], [well.x, well.y], { wide: 2 }),
    toCamp: routeBetween(c, [well.x, well.y], [camp.x, camp.y], { wide: 2 }),
    toStable: routeBetween(c, [pool.x, pool.y], [stable.x, stable.y], { wide: 2 }),
    toStore: routeBetween(c, [pool.x, pool.y], [store.x, store.y], { wide: 2 }),
    toCell: routeBetween(c, [pool.x, pool.y], [cell.x, cell.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the cells: a bed, a chest and a lamp each, the host's hall: low tables on the carpet
  for (const x0 of [5, 10, 15, 30, 35, 40]) placeAll(c, [[x0 % 2 ? "bed" : "bedBlue", x0 + 1, 7], ["crates", x0 + 4, 7]]);
  placeAll(c, [["lowTableTea", 22, 7], ["lowTableDish", 28, 7], ["lantern", 21, 8], ["lantern", 29, 8]]);
  // the court: palms at the pool corners, benches in the shade, fountains at the ends of the pool
  placeAll(c, [["benchStone", 14, 16], ["benchStone", 36, 16], ["lantern", 22, 15], ["lantern", 28, 15]]);
  rowPlace(c, ["column"], { x0: 9, y0: 18, x1: 9, y1: 27, step: 3 });
  placeAll(c, [["crates", 6, 18], ["barrels", 7, 18], ["barrels", 6, 22], ["crates", 7, 22], ["cart", 6, 25], ["crates", 8, 25], ["cupboard", 6, 20]]);
  // stables: rails of the stalls, a hay cart, a cart with wheels off
  placeAll(c, [["siegeBarricade", 39, 20], ["siegeBarricade", 41, 20], ["siegeBarricade", 39, 24], ["siegeBarricade", 41, 24], ["cart", 38, 26], ["crates", 42, 17], ["bench", 42, 21], ["bench", 42, 25]]);
  // the yard west: the camp (tents, rugs, a fire), the watering place
  placeAll(c, [["longTable", 10, 42], ["barrels", 16, 38], ["cart", 17, 45], ["crates", 5, 44], ["bench", 15, 42]]);
  // the yard east: wagons laid out in a row, pack bales, the pen
  placeAll(c, [["cart", 33, 36], ["crates", 34, 38], ["barrels", 33, 40], ["cart", 33, 44], ["cargo", 35, 42], ["siegeBarricade", 37, 35], ["siegeBarricade", 39, 35], ["siegeBarricade", 41, 35], ["siegeBarricade", 43, 35], ["siegeBarricade", 37, 45], ["siegeBarricade", 39, 45], ["siegeBarricade", 41, 45], ["siegeBarricade", 43, 45], ["scrub", 44, 40], ["bench", 38, 40]]);
  // the waymarks: a stele at the road's end, thorn and cactus, bleached bones
  placeAll(c, [["stele", 21, 47], ["stele", 29, 47], ["cactus", 17, 34], ["cactusRound", 30, 47], ["scrubDead", 16, 47], ["rockSpireRose", 6, 48], ["palmDead", 46, 32], ["ribcage", 19, 46]]);
  const repair = c.ensureConnected(() => "duneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the entrance hall: banners and lamps in the cool; the portal's gold
  placeDecos(c, [["banner", 22, 19], ["banner", 28, 19], ["lantern", 22, 21], ["lantern", 28, 21], ["lantern", 22, 25], ["lantern", 28, 25], ["crest", 22, 17], ["crest", 28, 17], ["lantern", 22, 29], ["lantern", 28, 29], ["inlay", 25, 31], ["inlay", 23, 32], ["inlay", 27, 32]]);
  // the cells and hall: rugs, cushions, books, a candle, the host's scales
  for (const x0 of [5, 10, 15, 30, 35, 40]) placeDecos(c, [["candle", x0 + 2, 8], ["cushion", x0 + 3, 7], ["bottle", x0 + 4, 8], ["bread", x0 + 2, 10]]);
  placeDecos(c, [["rug", 23, 8], ["cushion", 24, 7], ["cushion", 26, 7], ["scale", 25, 8], ["coin", 27, 8], ["book", 22, 6], ["incense", 28, 6], ["brazier", 21, 6], ["brazier", 29, 6]]);
  // the pool: lilies at one end only, the rest left bare so the water reads
  c.scatterDeco(["waterLily", "lilyPad", "lotus"], { region: (x, y) => x >= 20 && x <= 30 && y >= 11 && y <= 13, count: 8, spacing: 2, allowOn: on("shallow") });
  placeDecos(c, [["flowerbed", 19, 9], ["flowerbed", 31, 9], ["rose", 18, 10], ["rose", 32, 10], ["herb", 19, 15], ["herb", 31, 15]]);
  c.scatterDeco(["flower", "herbs", "tuft", "pot"], { region: (x, y) => x >= 6 && x <= 44 && y >= 10 && y <= 17, count: 14, spacing: 2.4, allowOn: on("slabWarm", "sandPale") });
  // stores and stables: sacks and rope in the bays, hay and tools in the stalls
  c.scatterDeco(["sack", "rope", "basket", "pottery", "cloth", "bottle"], { region: (x, y) => x >= 6 && x <= 10 && y >= 17 && y <= 27, count: 9, spacing: 1.8, allowOn: on("slabShade") });
  c.scatterDeco(["wheat", "firewood", "bucket", "rope", "tools"], { region: (x, y) => x >= 37 && x <= 44 && y >= 17 && y <= 27, count: 11, spacing: 1.8, allowOn: on("dirt", "barren") });
  // the camp: rugs and cushions around the fire, a pot, bedrolls; ashes and bones at the edge
  placeDecos(c, [["brazier", 8, 41], ["ash", 9, 41], ["rug", 7, 37], ["cushion", 8, 37], ["cushion", 7, 41], ["pot", 8, 42], ["blanket", 5, 35], ["blanket", 5, 40], ["dish", 11, 41], ["cup", 10, 41], ["firewood", 6, 42], ["rope", 12, 38]]);
  placeDecos(c, [["bucket", 12, 42], ["bucket", 14, 38], ["rope", 12, 44], ["foam", 10, 44]]);
  // the wagons and the pen: sacks, rope, hay, a signboard for the guild's toll
  placeDecos(c, [["sack", 34, 37], ["rope", 34, 41], ["wheat", 40, 37], ["wheat", 42, 38], ["wheat", 38, 43], ["sign", 31, 47], ["goods", 36, 39], ["firewood", 35, 44]]);
  // the open desert: tumbleweed, sprouts, bones, the salt of a dry pan
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles", "bones"], { region: (x, y) => y >= 34 && (x <= 5 || x >= 46 || y >= 46), count: 24, spacing: 2.4, allowOn: on("sand", "sandPale", "sandWarm", "sandRose", "trail") });

  // ================================================================ lights
  c.light(25.5, 24.5, 6.5, "#ffc878", 0.45);                              // the entrance hall, warm after the glare
  for (const [x, y] of [[22.5, 19.5], [28.5, 19.5], [22.5, 25.5], [28.5, 25.5], [22.5, 29.5], [28.5, 29.5]]) c.light(x, y, 3.4, "#ffd890", 0.55, { flicker: 0.05 });
  c.light(8.5, 41.5, 6, "#ff9a50", 0.75, { flicker: 0.12 });              // the camp fire
  c.light(25.5, 12.5, 8, "#b8f0e8", 0.55);                                // the pool in the court
  c.light(25.5, 7.5, 6.5, "#ffc060", 0.55, { flicker: 0.06 });            // the host's hall
  for (const x0 of [5, 10, 15, 30, 35, 40]) c.light(x0 + 3, 8.5, 2.6, "#ffcf80", 0.4, { flicker: 0.06 });
  c.light(15.5, 14.5, 4, "#ffe0b0", 0.4); c.light(35.5, 14.5, 4, "#ffe0b0", 0.4);
  c.light(13.5, 40.5, 4.5, "#dcf0ff", 0.4);

  const scene = makeScene({
    id: "fm17-02-caravan-dusk",
    name: "砂漠の隊商宿 — 夕暮れの門",
    description: "Low amber sun at the road's end: long shade in the gate hall, lamps and a camp fire in the yard, a bright turquoise pool waiting in the court beyond.",
    palette: { ...BASE_PALETTE, base: "#6a4a3a", secondary: "#c89a60", accent: "#2caea4", emissive: "#ffd890", surface: "#e8c890", leaf: "#6a9a48", light: "#ffd8a0" },
    ambientColor: "#ffd6a0",
    ambientIntensity: 0.84,
    fog: { mode: "layered-noise", color: "#f0c890", opacity: 0.1, speed: 0.025, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ff9f50", strength: 0.14 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.36, blur: 1.8 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["symmetry", "axis", "layered"],
    densityClass: "medium",
    themeStatement: "隊商路の終点に立つ隊商宿。中央の大門（二つの塔と金のドーム、青と青緑のタイルで縁取った門口）を貫く暗く涼しい玄関廊が軸で、背後には焚火の野営と井戸のある明るい前庭、前方には長い池を挟んで主人の広間へ続く陽光の中庭がある。日陰から日向へ抜ける体験を軸にした左右対称の構成。",
    primaryLandmark: { description: "中庭の南に立つ大門（二つの塔と金のドーム、タイルで縁取った門口、中央を貫く日陰の玄関廊）", cells: [[12, 12], [38, 29]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の隊商路の入口" },
      primaryLandmarkAccess: { ...mouth, passableRequired: true, note: "大門の玄関廊の入口" },
      exit: { ...hall, passableRequired: true, note: "中庭の北、主人の広間" },
      exits: [],
      secondaryLandmarks: [{ id: "court-pool", ...pool, note: "中庭の長い池" }, { id: "watering-place", ...well, note: "前庭の石囲いの井戸" }, { id: "camp", ...camp, note: "焚火の野営" }, { id: "stables", ...stable, note: "東翼の厩" }, { id: "store-bays", ...store, note: "西翼の倉庫の回廊" }, { id: "travellers-cell", ...cell, note: "旅人の個室" }],
      activityZones: [{ id: "camp-fire", ...near(c, 9, 41) }],
      quietZones: [{ id: "entrance-hall", ...near(c, AX, 23) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "court-pool"], ["court-pool", "exit"], ["primaryLandmarkAccess", "watering-place"], ["watering-place", "camp"], ["court-pool", "stables"], ["court-pool", "store-bays"], ["court-pool", "travellers-cell"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-gate", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toMouth, purpose: "隊商路から大門の玄関廊の入口へ" }),
      protectedRoute(c, { id: "gate-to-pool", from: "primaryLandmarkAccess", to: "court-pool", waypoints: routes.toPool, purpose: "日陰の玄関廊を通り中庭の池へ", narrowIntent: "玄関廊は7マス幅の石敷き" }),
      protectedRoute(c, { id: "pool-to-hall", from: "court-pool", to: "exit", waypoints: routes.toHall, purpose: "池の脇を回って主人の広間へ" }),
      protectedRoute(c, { id: "gate-to-well", from: "primaryLandmarkAccess", to: "watering-place", waypoints: routes.toWell, purpose: "前庭の井戸へ" }),
      protectedRoute(c, { id: "well-to-camp", from: "watering-place", to: "camp", waypoints: routes.toCamp, purpose: "井戸から野営の焚火へ" }),
      protectedRoute(c, { id: "pool-to-stables", from: "court-pool", to: "stables", waypoints: routes.toStable, purpose: "中庭から東翼の厩へ" }),
      protectedRoute(c, { id: "pool-to-stores", from: "court-pool", to: "store-bays", waypoints: routes.toStore, purpose: "中庭から西翼の倉庫の回廊へ" }),
      protectedRoute(c, { id: "pool-to-cell", from: "court-pool", to: "travellers-cell", waypoints: routes.toCell, purpose: "中庭から旅人の個室の戸口へ", narrowIntent: "個室の戸口は細い通路を意図" })
    ],
    visualSelfQa: SELF_QA["fm17-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-02");
  return { c, scene, review, repair, routes };
}

export function caravanseraiSource() {
  const { c, scene, review } = designCaravanserai();
  return toSource(c, {
    canonicalId: "FM17-02",
    id: "fm17-02",
    name: "砂漠の隊商宿",
    description: "隊商路の終点の隊商宿。二つの塔と金のドーム、タイルの門口を持つ大門の日陰の玄関廊を軸に、野営の焚火のある前庭、長い池の中庭、旅人の個室と主人の広間、厩と倉庫が左右対称に並ぶ。",
    tags: ["fixed-map-200", "fm-17", "desert", "caravanserai", "gatehouse", "courtyard", "shade"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-caravan-routes",
    package: PACKAGE,
    scene,
    review
  });
}
