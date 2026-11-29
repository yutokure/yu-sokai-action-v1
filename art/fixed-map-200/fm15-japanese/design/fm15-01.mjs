// FM15-01 江戸風宿場町 — a post town on the highway at dusk.
//
// One long east-west 街道 runs between two wooden gates (the 木戸). Terraced
// machiya with lattice fronts, lit shoji and noren face the road. In the middle
// the road swells into the 札の辻: a notice-board shed and a well in front of the
// 本陣, whose 長屋門 (long gatehouse with red-lacquered jambs) opens onto a gravel
// courtyard with a pine and the 玄関 hall behind it (the Primary Landmark). A
// tea house with an open porch sits to the east, narrow alleys slip between the
// houses to back yards, an Inari shrine hides in the north-east fields and a
// stream with two plank bridges closes the south. Axis + Landmark Chain.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, toSource, townRow } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 58, H = 40;

export function designPostTown() {
  const c = new Canvas({ width: W, height: H, seed: 1501 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("grassDeep");
  // back fields north, yards and river south
  c.paint((x, y) => y <= 9, "grass");
  c.paint((x, y) => y <= 9 && c.noise(x, y, 5, 2) > 0.62, "farmland");
  c.paint((x, y) => y >= 30 && c.noise(x + 20, y, 4, 2) > 0.66, "grassPale");
  // the highway: dirt with a worn trail and stone gutters at the eaves
  c.rect(1, 16, W - 2, 23, "dirt");
  c.paint((x, y) => y >= 17 && y <= 22 && c.noise(x, y, 3, 2) > 0.66, "trail");
  c.paint((x, y) => y >= 17 && y <= 22 && c.noise(x + 40, y, 2.5, 2) > 0.8, "dirtDark");
  c.rect(1, 16, W - 2, 16, "gravel");
  c.rect(1, 23, W - 2, 23, "gravel");
  // 札の辻: paved crossing in front of the honjin
  c.rect(24, 16, 34, 23, "stoneWarm");
  c.paint((x, y) => x >= 24 && x <= 34 && y >= 16 && y <= 23 && c.noise(x, y, 2.5, 2) > 0.68, "stone");
  // alleys between the houses and the back yards
  for (const [a, b, y0, y1] of [[11, 13, 8, 16], [46, 48, 8, 16], [17, 19, 23, 33], [38, 40, 23, 33]]) c.rect(a, y0, b, y1, "dirtDark");
  c.rect(1, 8, W - 2, 8, "grass");
  c.paint((x, y) => y === 8 && (x < 11 || x > 13) && (x < 46 || x > 48) && c.noise(x, y, 3, 2) > 0.55, "dirt");
  // north fields: a lane to the shrine
  c.stroke([[12, 9], [14, 6], [24, 5], [38, 5], [49, 5]], 1, "trail", { jitter: 0.15, seed: 3 });
  // the stream and its banks
  c.rect(1, 33, W - 2, 33, "bank");
  c.rect(1, 35, W - 2, 35, "bank");
  c.rect(1, 34, W - 2, 34, "deepWaterWall");
  c.rect(1, 36, W - 2, H - 2, "grass");
  c.paint((x, y) => y >= 36 && c.noise(x + 5, y, 4, 2) > 0.6, "farmland");
  for (const [a, b] of [[14, 16], [43, 45]]) { c.rect(a, 33, b, 35, "woodDark"); }
  c.rect(15, 36, 16, 37, "dirt"); c.rect(44, 36, 45, 37, "dirt");

  // --- the terraces facing the road
  const doorsN = [
    ...townRow(c, { x0: 2, x1: 19, y0: 10, y1: 15, facing: "s", seed: 11, skip: [[11, 13]] }),
    ...townRow(c, { x0: 39, x1: 55, y0: 10, y1: 15, facing: "s", seed: 12, skip: [[46, 48]] })
  ];
  const doorsS = [
    ...townRow(c, { x0: 2, x1: 38, y0: 24, y1: 29, facing: "n", seed: 13, skip: [[17, 19], [38, 40]] }),
    ...townRow(c, { x0: 41, x1: 55, y0: 24, y1: 29, facing: "n", seed: 14, skip: [] })
  ];

  // --- the honjin: 長屋門, courtyard, 玄関 hall, storehouse and stable
  c.rect(20, 2, 38, 15, "plaster");
  c.rect(22, 6, 36, 12, "gravel");
  c.paint((x, y) => x >= 22 && x <= 36 && y >= 6 && y <= 12 && c.noise(x, y, 2, 2) > 0.7, "shirasu");
  // 玄関 hall: a large cedar-bark roof, shoji front, open entrance porch
  c.rect(22, 2, 36, 5, "bark");
  for (let y = 2; y <= 5; y++) for (let x = 22; x <= 36; x++) c.set(x, y, (y + x) % 2 === 0 ? "bark" : "barkB");
  for (let x = 22; x <= 36; x++) c.set(x, 5, x % 2 === 0 ? "shoji" : "lattice");
  c.rect(28, 5, 31, 5, "woodDark");
  c.rect(29, 4, 30, 4, "wood");
  // storehouse (black plaster, tiled roof) east, stable west
  c.rect(34, 7, 36, 11, "plasterBlack");
  c.rect(34, 7, 36, 8, "kawaraDark");
  c.set(34, 10, "door");
  c.rect(22, 7, 24, 11, "bark");
  for (let y = 7; y <= 11; y++) for (let x = 22; x <= 24; x++) c.set(x, y, (y + x) % 2 === 0 ? "bark" : "barkB");
  c.set(24, 10, "lattice"); c.set(24, 9, "shojiDay");
  // 長屋門: long gatehouse with a red-lacquered gate passage
  c.rect(20, 13, 38, 15, "plaster");
  for (let y = 12; y <= 14; y++) for (let x = 20; x <= 38; x++) c.set(x, y, (y + x) % 2 === 0 ? "kawaraDark" : "kawaraDarkB");
  for (let x = 20; x <= 38; x++) c.set(x, 15, x % 2 === 0 ? "lattice" : x % 4 === 1 ? "shoji" : "plaster");
  c.rect(28, 12, 31, 15, "stone");
  c.rect(26, 12, 27, 15, "vermilion"); c.rect(32, 12, 33, 15, "vermilion");
  c.rect(26, 11, 33, 11, "kawaraDark");
  c.rect(28, 11, 31, 11, "kawaraDarkB");
  c.set(28, 11, "gold"); c.set(31, 11, "gold");
  c.rect(28, 6, 31, 12, "stone");
  c.rect(29, 6, 30, 6, "stoneWarm");
  // 高札場 beside the crossing: a small roofed notice shed
  c.rect(35, 19, 38, 21, "bark");
  c.rect(35, 21, 38, 21, "latticeLight");
  c.set(36, 21, "shojiDay"); c.set(37, 21, "shojiDay");
  // 木戸: guard huts at both ends of the street
  for (const [x0, x1] of [[1, 3], [54, 56]]) {
    c.rect(x0, 13, x1, 15, "kawaraDark"); c.rect(x0, 24, x1, 26, "kawaraDark");
    c.rect(x0, 15, x1, 15, "plaster"); c.rect(x0, 24, x1, 24, "plaster");
  }
  c.seal("fenceDark");
  // bamboo hedge and cedars close the fields
  c.paint((x, y) => y >= 1 && y <= 2 && (x < 20 || x > 38), "cedar");
  c.paint((x, y) => y >= 37 && y <= 38 && c.noise(x, y, 3, 2) > 0.5, "hedge");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 20), access = near(c, 29, 16), yard = near(c, 29, 8), board = near(c, 36, 18), teahouse = near(c, 44, 22), inari = near(c, 50, 5), exit = near(c, 54, 20), bridge = near(c, 15, 34);
  const routes = {
    gateToHonjin: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    honjinToYard: routeBetween(c, [access.x, access.y], [yard.x, yard.y]),
    toExit: routeBetween(c, [access.x, access.y], [exit.x, exit.y]),
    toTeahouse: routeBetween(c, [access.x, access.y], [teahouse.x, teahouse.y]),
    toBoard: routeBetween(c, [access.x, access.y], [board.x, board.y]),
    toInari: routeBetween(c, [exit.x, exit.y], [inari.x, inari.y]),
    toBridge: routeBetween(c, [entry.x, entry.y], [bridge.x, bridge.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["columnRed", 28, 15], ["columnRed", 31, 15], ["lantern", 27, 16], ["lantern", 32, 16], ["pine", 25, 9], ["lantern", 26, 7], ["lantern", 33, 7], ["bonsai", 27, 6], ["bonsai", 32, 6],
    ["barrels", 23, 6], ["cart", 35, 9]]);
  // 札の辻: the well, the notice board and travellers' benches
  placeAll(c, [["well", 25, 19], ["benchRed", 33, 22], ["cart", 26, 22], ["barrels", 24, 17]]);
  // 木戸: heavy gate posts
  placeAll(c, [["column", 3, 18], ["column", 3, 22], ["column", 54, 18], ["column", 54, 22]]);
  // tea house: red benches, a parasol-stall and tea
  placeAll(c, [["stallRed", 42, 20], ["benchRed", 45, 21], ["benchRed", 48, 21], ["longTableCup", 44, 19], ["teaStand", 46, 19]]);
  // street life: stalls, carts, benches and goods under the eaves, kept off the walking lane
  placeAll(c, [["stallIndigo", 8, 17], ["stallWhite", 14, 22], ["stallRed", 20, 17], ["stallGreen", 37, 22], ["stallIndigo", 50, 17], ["stallWhite", 12, 17], ["stallRed", 52, 22],
    ["longTableFruit", 6, 22], ["longTablePottery", 22, 22], ["longTableCloth", 40, 17], ["longTableFish", 46, 22], ["benchRed", 16, 17], ["benchRed", 33, 17], ["lanternGlow", 24, 22], ["lanternGlow", 34, 22]]);
  // street furniture: sake barrels, carts and benches under the eaves
  placeAll(c, [["barrels", 9, 17], ["barrels", 10, 17], ["cart", 18, 22], ["benchRed", 7, 22], ["crates", 14, 17], ["barrels", 38, 17], ["cargo", 52, 22], ["cart", 50, 17]]);
  // inari shrine: two small torii, fox guardians and a tiny altar in the north-east field
  placeAll(c, [["toriiRed", 48, 4], ["toriiRed", 48, 6], ["guardianMoss", 50, 3], ["guardianMoss", 50, 7], ["altar", 52, 5], ["lantern", 51, 4], ["lantern", 51, 6]]);
  // river bank: willows and a ford of stepping stones
  ringPlace(c, ["willow"], 30, 31, 22, 9, { phase: 8, squash: 0.18 });
  placeAll(c, [["tideRock", 24, 35], ["tideRock", 31, 35], ["driftwood", 28, 33], ["sakura", 6, 36], ["zelkova", 52, 36], ["gardenRockMoss", 36, 36]]);
  // north fields: scarecrow-like stones, trees
  placeAll(c, [["sakura", 6, 3], ["sakura", 9, 5], ["zelkova", 41, 3], ["pine", 44, 5], ["gardenRock", 17, 4], ["log", 14, 3], ["standingStone", 53, 7]]);
  c.scatter(["gravestone"], { region: (x, y) => y >= 2 && y <= 6 && x >= 3 && x <= 16, count: 0, spacing: 3 });
  const repair = c.ensureConnected(() => "mossWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // noren and lanterns where people actually enter; signs and goods on the lattice fronts
  for (const [x, y] of doorsN) { const fy = y + 1; c.deco("noren", x, fy); c.deco("lantern", x + 1, fy); }
  for (const [x, y] of doorsS) { const fy = y - 1; c.deco("noren", x, fy); c.deco("lantern", x - 1, fy); }
  const frontsN = [], frontsS = [];
  for (let x = 2; x <= 55; x++) { if (c.isFloorAt(x, 16) && c.isWall(c.get(x, 15))) frontsN.push(x); if (c.isFloorAt(x, 23) && c.isWall(c.get(x, 24))) frontsS.push(x); }
  frontsN.forEach((x, i) => { if (!c.decorationAt[c.index(x, 16)] && i % 3 === 1) c.deco(["goods", "sign", "bucket", "basket", "pot", "firewood"][i % 6], x, 16); });
  frontsS.forEach((x, i) => { if (!c.decorationAt[c.index(x, 23)] && i % 3 === 0) c.deco(["goods", "sign", "bucket", "pottery", "fruit", "broom"][i % 6], x, 23); });
  // honjin: crests and banners at the gate, a swept courtyard
  placeDecos(c, [["crest", 29, 16], ["crest", 30, 16], ["banner", 26, 16], ["banner", 33, 16], ["lantern", 28, 16], ["lantern", 31, 16], ["rope", 24, 8], ["sack", 36, 9], ["firewood", 35, 12], ["bucket", 23, 12]]);
  placeDecos(c, [["cushion", 29, 4], ["incense", 28, 5], ["pot", 31, 5], ["lantern", 28, 4], ["lantern", 31, 4]]);
  // notice board shed
  placeDecos(c, [["sign", 36, 22], ["sign", 37, 22], ["scroll", 38, 22], ["leaves", 35, 22]]);
  // tea house: noren, tea things, dango
  placeDecos(c, [["noren", 44, 23], ["noren", 46, 23], ["cup", 45, 20], ["dango", 48, 20], ["bottle", 43, 21], ["lantern", 42, 22], ["lantern", 49, 22], ["banner", 41, 19]]);
  // alley dressing and back yards
  c.scatterDeco(["bucket", "broom", "firewood", "basket", "pot", "sack"], { region: (x, y) => (x >= 11 && x <= 13 && y >= 9 && y <= 15) || (x >= 46 && x <= 48 && y >= 9 && y <= 15) || (x >= 17 && x <= 19 && y >= 24 && y <= 32) || (x >= 38 && x <= 40 && y >= 24 && y <= 32), count: 14, spacing: 2.2, allowOn: on("dirtDark") });
  c.scatterDeco(["shoots", "wheat", "pumpkin", "seedling", "wild", "tall"], { region: (x, y) => y >= 2 && y <= 8 && c.get(x, y) === c.tok("farmland"), count: 26, spacing: 2, allowOn: on("farmland") });
  c.scatterDeco(["flower", "daisy", "tuft", "wild", "tall"], { region: (x, y) => (y <= 9 || y >= 30) && !(x > 19 && x < 39 && y < 16), count: 40, spacing: 2.3, allowOn: on("grass", "grassPale", "grassDeep") });
  // stream: reeds, lily pads and cattails
  c.scatterDeco(["reed", "cattail", "lilyPad", "duckweed"], { region: (x, y) => y === 33 || y === 35, count: 18, spacing: 2.3, allowOn: on("bank") });
  // inari shrine: prayer papers, offering, knots
  placeDecos(c, [["prayer", 49, 4], ["prayer", 49, 6], ["offering", 52, 6], ["knot", 51, 5], ["candle", 53, 4], ["incense", 53, 6], ["mossPatch", 50, 5]]);
  // road: worn leaves and pebbles, the odd flower tuft at the gutter
  c.scatterDeco(["pebbles", "leaves", "tuft"], { region: (x, y) => y >= 16 && y <= 23 && !(x >= 24 && x <= 34), count: 22, spacing: 3, allowOn: on("dirt", "gravel", "trail") });

  // ================================================================ lights
  const lamps = [[6.5, 16.5], [16.5, 16.5], [22.5, 16.5], [36.5, 16.5], [42.5, 16.5], [52.5, 16.5], [8.5, 23.5], [21.5, 23.5], [35.5, 23.5], [43.5, 23.5], [50.5, 23.5]];
  for (const [x, y] of lamps) c.light(x, y, 4.2, "#ffc878", 0.55, { flicker: 0.05 });
  c.light(29.5, 14.5, 6, "#ffb860", 0.7, { flicker: 0.04 });
  c.light(29.5, 5.5, 4.4, "#ffd090", 0.55, { flicker: 0.04 });
  c.light(3.5, 18.5, 3.4, "#ffc070", 0.5, { flicker: 0.06 }); c.light(54.5, 18.5, 3.4, "#ffc070", 0.5, { flicker: 0.06 });
  c.light(49.5, 5.5, 3.6, "#ff9a58", 0.55, { flicker: 0.07 });
  c.light(44.5, 21.5, 3.8, "#ffc878", 0.5);

  const scene = makeScene({
    id: "fm15-01-dusk-highway",
    name: "江戸風宿場町 — 夕暮れの街道",
    description: "A road-town in the last warm light: lattice fronts glow with shoji, lanterns are lit under the eaves and the honjin gatehouse stands dark against a rose sky.",
    palette: { ...BASE_PALETTE, base: "#6a5848", secondary: "#a08868", accent: "#d8402a", surface: "#d8c8a8", emissive: "#ffd890", light: "#ffd8a0" },
    ambientColor: "#f6cfa4",
    ambientIntensity: 0.95,
    fog: { mode: "low-ground", color: "#e8c0a0", opacity: 0.06, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#f0a060", strength: 0.07 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.26, blur: 1.4 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "landmark-chain", "layered"],
    densityClass: "high",
    themeStatement: "夕暮れの宿場町。両端の木戸の間を一本の街道が貫き、町家の格子と障子の灯り、軒の提灯とのれんが連なる。中央の札の辻に面して本陣の長屋門が構え、奥の中庭と玄関へ導く。",
    primaryLandmark: { description: "本陣の長屋門と玄関（朱塗りの門柱、黒瓦の長屋、白壁、奥の砂利の中庭と檜皮葺の玄関）", cells: [[29, 13], [30, 13]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の木戸（江戸口）の内側" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "本陣の長屋門の正面、札の辻の北縁" },
      exit: { ...exit, passableRequired: true, note: "東の木戸（京口）の内側" },
      exits: [],
      secondaryLandmarks: [{ id: "honjinYard", ...yard, note: "本陣の中庭" }, { id: "noticeBoard", ...board, note: "高札場" }, { id: "teahouse", ...teahouse, note: "茶屋の縁台" }, { id: "inariShrine", ...inari, note: "北東の稲荷" }, { id: "plankBridge", ...bridge, note: "南の小川の板橋" }],
      activityZones: [{ id: "crossing", ...near(c, 29, 20) }],
      quietZones: [{ id: "northFields", ...near(c, 30, 3) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "honjinYard"], ["primaryLandmarkAccess", "noticeBoard"], ["primaryLandmarkAccess", "teahouse"], ["exit", "inariShrine"], ["entry", "plankBridge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "kido-to-honjin", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToHonjin, purpose: "江戸口の木戸から街道を進み本陣の門前へ" }),
      protectedRoute(c, { id: "honjin-to-courtyard", from: "primaryLandmarkAccess", to: "honjinYard", waypoints: routes.honjinToYard, purpose: "長屋門の通路をくぐり砂利の中庭へ", narrowIntent: "門の通路は4マス幅の門として意図" }),
      protectedRoute(c, { id: "honjin-to-kyoguchi", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toExit, purpose: "札の辻から京口の木戸へ" }),
      protectedRoute(c, { id: "honjin-to-teahouse", from: "primaryLandmarkAccess", to: "teahouse", waypoints: routes.toTeahouse, purpose: "札の辻から茶屋の縁台へ" }),
      protectedRoute(c, { id: "honjin-to-board", from: "primaryLandmarkAccess", to: "noticeBoard", waypoints: routes.toBoard, purpose: "札の辻から高札場へ" }),
      protectedRoute(c, { id: "kyoguchi-to-inari", from: "exit", to: "inariShrine", waypoints: routes.toInari, purpose: "京口手前の路地から北の畑道を稲荷へ", narrowIntent: "路地は細い路として意図" }),
      protectedRoute(c, { id: "kido-to-bridge", from: "entry", to: "plankBridge", waypoints: routes.toBridge, purpose: "江戸口から路地を抜けて小川の板橋へ", narrowIntent: "路地は細い路として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-01");
  return { c, scene, review, repair, routes };
}

export function postTownSource() {
  const { c, scene, review } = designPostTown();
  return toSource(c, {
    canonicalId: "FM15-01",
    id: "fm15-01",
    name: "江戸風宿場町",
    description: "夕暮れの街道に面して町家が並ぶ宿場町。両端に木戸、中央の札の辻に高札場と井戸、本陣の長屋門が奥の中庭へ開く。茶屋、細い路地、北の稲荷、南の小川の板橋が広がる。",
    tags: ["fixed-map-200", "fm-15", "japanese", "post-town", "edo", "highway", "dusk"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-jade-canal-city",
    package: PACKAGE,
    scene,
    review
  });
}
