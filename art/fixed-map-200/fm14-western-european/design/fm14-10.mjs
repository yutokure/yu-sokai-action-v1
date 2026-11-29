// FM14-10 雪の山岳都市 — the Snow Mountain City on a bright winter morning.
//
// A city stacked on a mountain in five terraces. Its Primary Landmark is a frozen
// cascade that falls through the middle of every terrace — an impassable band of
// blue ice that the paths cross only on four timber bridges — from the summit
// hospice down to a frozen pond at the foot. The climb is a switchback (Layered +
// Landmark Chain): stairs alternate left and right between terraces, so the
// player zigzags up past snow-roofed houses, a market, a viewpoint and finally
// into the warm hearth of the hospice. Cold blue-white light, warm windows.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, dressFrontage, makeScene, near, paintHouses, partitionHouses, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, westernKit, windowLights } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 74;
const TERRACES = [[56, 69], [44, 54], [32, 42], [20, 30], [6, 18]];   // bottom to top
const WALLS = [55, 43, 31, 19];
const STAIRS = [[8, 10], [52, 54], [8, 10], [52, 54]];                  // switchback: L, R, L, R
const BAND = [29, 34];                                                   // the frozen cascade
const BRIDGES = [60, 48, 36, 24];

export function designMountainCity() {
  const c = new Canvas({ width: W, height: H, seed: 1410 });
  westernKit(c);
  const roofs = [["snowRoof", "terracotta"], ["snowRoof", "slateB"], ["snowRoof", "thatch"], ["snowRoof", "roofDeep"]];
  const facades = ["plaster", "plasterYellow", "plasterRose", "plasterBlue", "timber"];
  const street = (x, y) => (c.noise(x, y, 2.4, 2) > 0.7 ? "snow" : "cobbleWet");

  // ================================================================ terrain
  c.fillAll("cliff");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.6, "rockWall");
  c.paint((x, y) => c.noise(x + 20, y, 5, 2) > 0.68, "snowRoof");
  // Terraces.
  TERRACES.forEach(([y0, y1]) => c.paint((x, y) => x >= 3 && x <= 60 && y >= y0 && y <= y1, street));
  // Retaining walls with their stair gaps.
  WALLS.forEach((y, i) => { c.rect(3, y, 60, y, "stoneLight"); c.rect(STAIRS[i][0], y, STAIRS[i][1], y, "flag"); });
  // The summit lodge terrace is narrower: rock either side.
  c.rect(3, 6, 12, 18, "cliff"); c.rect(51, 6, 60, 18, "cliff");
  c.paint((x, y) => y >= 6 && y <= 18 && (x < 13 || x > 50) && c.noise(x, y, 3, 2) > 0.5, "snowRoof");
  // Stairs landings: a few steps of flag on each side of every stair gap.
  WALLS.forEach((y, i) => { const [a, b] = STAIRS[i]; c.rect(a, y - 1, b, y - 1, "flagBright"); c.rect(a, y + 1, b, y + 1, "flagBright"); });
  // The frozen cascade: an ice band through every terrace and wall, with a frozen shore.
  c.rect(BAND[0] - 2, 19, BAND[0] - 1, 66, "ice"); c.rect(BAND[1] + 1, 19, BAND[1] + 2, 66, "ice");
  c.rect(BAND[0], 19, BAND[1], 64, "iceWall");
  c.paint((x, y) => x >= BAND[0] + 1 && x <= BAND[1] - 1 && y >= 19 && y <= 64 && c.noise(x, y, 3, 2) > 0.62, "riverWall");
  // The frozen pond at the foot of the cascade.
  c.disc(31.5, 66.5, 5.2, "ice"); c.disc(31.5, 66.5, 3.0, "shallow"); c.disc(31.5, 66.5, 1.6, "iceWall");
  // Bridges across the cascade.
  for (const y of BRIDGES) { c.rect(BAND[0] - 2, y, BAND[1] + 2, y + 2, "woodWarm"); c.rect(BAND[0], y, BAND[1], y, "timber"); c.rect(BAND[0], y + 2, BAND[1], y + 2, "timber"); c.rect(BAND[0] - 2, y + 1, BAND[1] + 2, y + 1, "wood"); }
  // Lanes: a cross street per terrace, two stair-side avenues.
  const lane = (x, y) => TERRACES.some(([y0, y1]) => { const m = Math.floor((y0 + y1) / 2); return Math.abs(y - m) <= 1; }) || (x >= 14 && x <= 16) || (x >= 47 && x <= 49);
  // The summit lodge: a stone hospice with a warm cutaway interior.
  c.rect(22, 5, 41, 15, "stoneLight");
  c.rect(23, 6, 40, 14, "woodWarm");
  c.rect(31, 6, 32, 14, "carpet");
  c.rect(30, 15, 33, 15, "woodWarm"); c.rect(31, 15, 32, 15, "carpet");
  c.rect(23, 6, 40, 6, "stone");
  // Houses on terraces: leftovers become snow-roofed terraced houses.
  TERRACES.slice(0, 4).forEach(([y0, y1], ti) => {
    c.paint((x, y) => x >= 4 && x <= 59 && y >= y0 + 1 && y <= y1 - 1 && !lane(x, y) && !(x >= BAND[0] - 3 && x <= BAND[1] + 3) && !(y >= BRIDGES[ti] - 1 && y <= BRIDGES[ti] + 3) && c.noise(x + ti * 9, y, 6, 2) > 0.32, "terracotta");
  });
  c.paint((x, y) => x >= 13 && x <= 21 && y >= 7 && y <= 17 && c.noise(x, y, 6, 2) > 0.3, "terracotta");
  c.paint((x, y) => x >= 42 && x <= 50 && y >= 7 && y <= 17 && c.noise(x, y, 6, 2) > 0.3, "terracotta");
  const solid = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.get(x, y) === c.tok("terracotta");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 80, spacing: 3.8, seed: 101, roofs, facades }), { windowRate: 0.45, doorRate: 0.2, chimneyRate: 0.06, seed: 1010 });
  // The entry trail: a snowy road out of the pines at the foot.
  c.rect(14, 70, 19, 72, "snow");
  c.paint((x, y) => y >= 69 && x >= 3 && x <= 60, "snow");
  c.rect(3, 70, 60, 72, "snow");
  c.paint((x, y) => y >= 70 && y <= 72 && c.noise(x, y, 3, 2) > 0.62, "cobbleWet");
  c.seal("cliff");

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["iceSpire", 27, 40], ["iceSpire", 36, 40], ["iceSpire", 27, 28], ["iceSpire", 36, 28], ["iceSpire", 27, 21], ["iceSpire", 36, 21], ["iceSpire", 27, 52], ["iceSpire", 36, 52], ["iceSpire", 27, 62], ["iceSpire", 36, 62], ["boulder", 26, 66], ["boulder", 37, 67]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 17, 71), access = near(c, 31, 37), exit = near(c, 31, 12), pond = near(c, 31, 69), market = near(c, 14, 49), viewpoint = near(c, 50, 25), bridgeLow = near(c, 31, 61);
  const routes = {
    trailToBridge: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    bridgeToLodge: routeBetween(c, [access.x, access.y], [exit.x, exit.y]),
    toPond: routeBetween(c, [entry.x, entry.y], [pond.x, pond.y]),
    toMarket: routeBetween(c, [entry.x, entry.y], [market.x, market.y]),
    toViewpoint: routeBetween(c, [access.x, access.y], [viewpoint.x, viewpoint.y]),
    toLowBridge: routeBetween(c, [entry.x, entry.y], [bridgeLow.x, bridgeLow.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // Lodge interior: hearth, bunks, tables, shelves.
  placeAll(c, [["hearth", 28, 7], ["hearth", 35, 7], ["longTableCup", 25, 10], ["longTableBread", 36, 10], ["benchWood", 25, 11], ["benchWood", 36, 11], ["bed", 24, 13], ["bedBlue", 26, 13], ["bed", 38, 13], ["bedBlue", 36, 13], ["bookshelf", 24, 7], ["bookshelf", 39, 7], ["cupboard", 24, 8], ["cupboard", 39, 8], ["barrels", 29, 13], ["crates", 34, 13]]);
  // Market on the second terrace; benches and lamps on every terrace; viewpoint monument.
  placeAll(c, [["stallBlue", 11, 47], ["stallRed", 17, 47], ["stallWhite", 11, 51], ["stallYellow", 17, 51], ["barrels", 20, 49], ["handcart", 8, 49]]);
  placeAll(c, [["statueKnight", 50, 24], ["bench", 48, 27], ["bench", 52, 27], ["lampPost", 47, 24], ["lampPost", 53, 24]]);
  TERRACES.forEach(([y0, y1], ti) => { const m = Math.floor((y0 + y1) / 2); for (const x of [20, 25, 38, 43]) c.put("lampPost", x, m - 2); c.put("bench", 24, m + 2); c.put("bench", 39, m + 2); });
  // Pines (snow-laden) on the mountain slopes and in the terraces' corners.
  c.scatter(["coniferSnow", "coniferSnow", "conifer", "treeBare"], { region: (x, y) => (x < 8 || x > 55) && y > 5, count: 34, spacing: 4.2, removable: true, allowOn: s => [c.tok("snow"), c.tok("cobbleWet")].includes(s) });
  c.scatter(["coniferSnow", "conifer"], { region: (x, y) => y >= 69, count: 16, spacing: 4, removable: true, allowOn: s => [c.tok("snow"), c.tok("cobbleWet")].includes(s) });
  c.scatter(["boulder", "crates", "barrels", "log"], { region: (x, y) => c.isFloorAt(x, y), count: 22, spacing: 5, removable: true, allowOn: s => [c.tok("snow"), c.tok("cobbleWet")].includes(s) });
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  c.scatterDeco(["snowDrift", "frost", "ice", "pebbles", "tuft"], { region: (x, y) => c.isFloorAt(x, y), count: 120, spacing: 1.8, allowOn: on("snow", "cobbleWet") });
  c.scatterDeco(["ice", "frost", "snowDrift"], { region: (x, y) => x >= BAND[0] - 2 && x <= BAND[1] + 2, count: 40, spacing: 1.4, allowOn: on("ice") });
  dressFrontage(c, { names: ["lantern", "firewood", "potted", "sign", "sack", "bucket"], rate: 0.18, seed: 61, side: "s" });
  dressFrontage(c, { names: ["firewood", "sack", "bucket", "broom"], rate: 0.14, seed: 62, side: "n" });
  for (const y of [15, 27, 39, 51, 65]) for (const x of [6, 12, 21, 42, 52, 58]) c.deco("lamp", x, y);
  // Lodge: tapestries, shields, rugs, candles, goblets, books.
  placeDecos(c, [["tapestry", 27, 7], ["tapestry", 33, 7], ["tapestry", 30, 7], ["shield", 29, 7], ["shield", 34, 7], ["weapons", 31, 7], ["candles", 28, 8], ["candles", 35, 8], ["brazier", 26, 7], ["brazier", 37, 7], ["rug", 26, 12], ["rug", 37, 12], ["cup", 26, 10], ["dish", 37, 10], ["bookStack", 25, 8], ["scroll", 38, 8], ["blanket", 24, 14], ["blanket", 38, 14], ["cushion", 27, 13]]);
  // Market goods.
  placeDecos(c, [["fruit", 11, 49], ["bread", 17, 49], ["cloth", 11, 53], ["pottery", 17, 53], ["goods", 13, 49], ["food", 19, 51], ["lantern", 14, 48], ["lantern", 14, 52]]);
  // Bridges: lanterns and snow on the rails; the stair landings: braziers.
  for (const y of BRIDGES) { c.deco("lantern", 28, y + 1); c.deco("lantern", 35, y + 1); }
  for (const [x, y] of [[9, 53], [53, 41], [9, 29], [53, 17]]) c.deco("brazier", x, y);
  placeDecos(c, [["banner", 49, 24], ["banner", 51, 24], ["crest", 50, 23], ["candles", 50, 26]]);
  placeDecos(c, [["sign", 17, 70], ["lantern", 15, 70], ["snowDrift", 18, 71], ["firewood", 13, 69]]);

  // ================================================================ lights
  c.light(31, 15, 8.5, "#ffb860", 0.7, { flicker: 0.06 });
  for (const [x, y] of [[28.5, 7.5], [35.5, 7.5]]) c.light(x, y, 4, "#ff9a3a", 0.8, { flicker: 0.1 });
  windowLights(c, { every: 3, radius: 2.1, color: "#ffd890", intensity: 0.3, cap: 46, seed: 17 });
  for (const y of BRIDGES) c.light(31.5, y + 1.5, 5, "#ffe0a8", 0.4, { flicker: 0.03 });
  c.light(31.5, 34, 12, "#cfe8ff", 0.35);
  c.light(31.5, 22, 11, "#cfe8ff", 0.3);
  c.light(31.5, 66.5, 7, "#d0ecff", 0.4);
  for (const [x, y] of [[9.5, 53.5], [53.5, 41.5], [9.5, 29.5], [53.5, 17.5]]) c.light(x, y, 4, "#ff9a3a", 0.7, { flicker: 0.1 });
  c.light(50.5, 25, 4.5, "#ffe0b0", 0.4);
  c.light(14, 49, 4.5, "#ffe0b0", 0.4);

  const scene = makeScene({
    id: "fm14-10-winter-morning",
    name: "雪の山岳都市 — 冬の朝",
    description: "Clear, bright winter morning at altitude: blue-white light on the snow roofs, the frozen cascade glittering through the city, smoke-warm windows and braziers at every stair.",
    theme: "core:scene-ice-snow",
    palette: { ...BASE_PALETTE, base: "#4a5c78", secondary: "#8aa0c0", accent: "#e8a850", fabric: "#a84a3a", surface: "#e4eefa", trim: "#5a6a84", metal: "#a8b8cc", emissive: "#fff0c0", leaf: "#3a6a58", light: "#fff2d0" },
    ambientColor: "#eef5ff",
    ambientIntensity: 1.0,
    fog: { mode: "low-ground", color: "#eef6ff", opacity: 0.07, speed: 0.025, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#b0d0ff", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.2, blur: 1.4 }, { type: "vignette", strength: 0.16 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["layered", "landmark-chain", "switchback"],
    densityClass: "medium",
    themeStatement: "冬の朝の雪の山岳都市。五段のテラスを貫いて山頂の山小屋から麓の凍った池まで落ちる凍結した滝の帯が街を二分し、4本の木橋だけが渡る。階段は左右交互のつづら折れで、雪屋根の家並み、市場、展望台を経て、山小屋の暖炉へ登る。",
    primaryLandmark: { description: "全テラスを貫く凍結した大滝（青い氷の帯、氷の尖塔、凍った池、4本の木橋）", cells: [[31, 30], [32, 30]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "麓の雪道から街の最下段へ" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "第三テラスの木橋の上、氷の滝を見上げる位置" },
      exit: { ...exit, passableRequired: true, note: "山頂の山小屋の入口" },
      exits: [],
      secondaryLandmarks: [{ id: "frozenPond", ...pond, note: "滝の麓の凍った池" }, { id: "market", ...market, note: "第二テラスの市場" }, { id: "viewpoint", ...viewpoint, note: "第四テラスの展望台と騎士像" }, { id: "lowBridge", ...bridgeLow, note: "最下段の木橋" }],
      activityZones: [{ id: "marketSquare", ...near(c, 14, 50) }],
      quietZones: [{ id: "summitLodge", ...near(c, 28, 11) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "frozenPond"], ["entry", "market"], ["primaryLandmarkAccess", "viewpoint"], ["entry", "lowBridge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "trail-to-bridge", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.trailToBridge, purpose: "麓から左右交互の階段を登り第三テラスの橋へ", narrowIntent: "雪の路地・階段は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "bridge-to-lodge", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.bridgeToLodge, purpose: "第三テラスから山頂の山小屋へ登る", narrowIntent: "雪の路地・階段は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "trail-to-pond", from: "entry", to: "frozenPond", waypoints: routes.toPond, purpose: "麓の道から凍った池へ", narrowIntent: "雪の路地は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "trail-to-market", from: "entry", to: "market", waypoints: routes.toMarket, purpose: "麓から第二テラスの市場へ", narrowIntent: "雪の路地・階段は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "bridge-to-viewpoint", from: "primaryLandmarkAccess", to: "viewpoint", waypoints: routes.toViewpoint, purpose: "第三テラスから第四テラスの展望台へ", narrowIntent: "雪の路地・階段は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "trail-to-lowbridge", from: "entry", to: "lowBridge", waypoints: routes.toLowBridge, purpose: "麓から最下段の木橋へ", narrowIntent: "雪の路地は2マス未満の箇所を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-10");
  return { c, scene, review, repair, routes };
}

export function mountainCitySource() {
  const { c, scene, review } = designMountainCity();
  return toSource(c, {
    canonicalId: "FM14-10",
    id: "fm14-10",
    name: "雪の山岳都市",
    description: "冬の朝の雪の山岳都市。五段のテラスを凍った大滝が貫き、4本の木橋だけが渡る。階段は左右交互のつづら折れで、雪屋根の家並み、市場、展望台を経て山頂の山小屋の暖炉へ。",
    tags: ["fixed-map-200", "fm-14", "western-european", "mountain", "snow", "terraces"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-ring-fortress",
    package: PACKAGE,
    scene,
    review
  });
}
