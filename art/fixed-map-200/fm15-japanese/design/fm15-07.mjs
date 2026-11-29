// FM15-07 温泉旅館 — a hot-spring inn on a snowy night.
//
// A small, dense map built from interiors. From the lantern-lit snow yard (with a
// foot bath) the visitor enters the genkan and reception hall, then walks the
// corridor that rings the guest rooms (tatami rooms with futon, low tables and
// folding screens; a kitchen to the west; the indoor bath to the east) and out
// through the veranda to the open-air rock bath in the back garden — the Primary
// Landmark — a steaming turquoise pool ringed with boulders, snow-laden pines and
// glowing lanterns behind a bamboo fence. Corridor + Ring + Layered.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 40, H = 32;

export function designOnsenInn() {
  const c = new Canvas({ width: W, height: H, seed: 1507 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("snow");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.7, "ice");
  // --- the back garden with the open-air bath (north)
  c.rect(1, 1, W - 2, 10, "snow");
  c.ellipse(20, 6, 8.6, 3.8, "stoneMoss");
  c.ellipse(20, 6, 7.4, 3.0, "onsen");
  c.ellipse(20, 6.6, 4, 1.4, "shallowJade");
  c.rect(4, 3, 8, 7, "cedarDeep");        // a clump of cedar at the west edge
  c.rect(32, 3, 36, 7, "cedarDeep");
  c.paint((x, y) => y <= 10 && (x < 4 || x > 36) && c.get(x, y) !== c.tok("cedarDeep"), "cedar");
  c.rect(10, 1, 30, 1, "fence");          // bamboo fence along the back
  // paths: the veranda door to the pool edge
  c.rect(11, 10, 12, 11, "stoneWarm"); c.rect(28, 10, 29, 11, "stoneWarm");
  c.stroke([[11.5, 10], [13, 8.5], [14.5, 8.2]], 0.9, "stone", { seed: 2 });
  c.stroke([[28.5, 10], [27, 8.5], [25.5, 8.2]], 0.9, "stone", { seed: 3 });
  // --- the inn: outer wall ring
  c.rect(3, 11, 36, 28, "plaster");
  for (let x = 3; x <= 36; x++) { c.set(x, 11, x % 2 ? "shoji" : "lattice"); c.set(x, 28, x % 2 ? "shoji" : "lattice"); }
  for (let y = 11; y <= 28; y++) { c.set(3, y, y % 2 ? "shoji" : "lattice"); c.set(36, y, y % 2 ? "shoji" : "lattice"); }
  c.rect(4, 12, 35, 27, "wood");
  // veranda doors in the north wall (to the bath garden)
  c.rect(11, 11, 12, 11, "woodPale"); c.rect(28, 11, 29, 11, "woodPale");
  // guest rooms: partitions with tatami floors, open to both corridors
  c.rect(7, 14, 33, 20, "plaster");
  const rooms = [[8, 12], [15, 19], [22, 26], [29, 32]];
  for (const [x0, x1] of rooms) {
        for (let y = 15; y <= 19; y++) for (let x = x0; x <= x1; x++) c.set(x, y, (x + y) % 2 ? "tatami" : "tatamiB");
    const cx = Math.floor((x0 + x1) / 2);
    c.rect(cx, 14, cx + 1, 14, "woodPale");         // doorway to the veranda corridor
    c.rect(cx, 20, cx + 1, 20, "woodPale");         // doorway to the south corridor
  }
  for (const x of [7, 13, 14, 20, 21, 27, 28, 33]) for (let y = 14; y <= 20; y++) if (c.isWall(c.get(x, y))) c.set(x, y, y % 2 ? "shoji" : "lattice");
  // --- south wing: kitchen (west), reception (centre), indoor bath (east)
  c.rect(4, 23, 14, 27, "stone");                                    // kitchen floor
  c.rect(15, 21, 15, 27, "plaster"); c.rect(15, 25, 15, 26, "woodPale");   // wall with a wide door
  c.rect(24, 21, 24, 27, "plaster"); c.rect(24, 25, 24, 26, "woodPale");
  c.rect(16, 23, 23, 27, "woodPale");                                // reception hall
  c.rect(17, 26, 22, 27, "stoneDark"); c.rect(18, 26, 21, 27, "stone");    // genkan
  c.rect(25, 23, 35, 27, "stone");                                   // bath hall floor
  c.rect(27, 24, 33, 26, "stoneMoss"); c.rect(28, 25, 32, 25, "onsen"); c.rect(27, 25, 27, 25, "onsen"); c.rect(33, 25, 33, 25, "onsen"); c.rect(28, 24, 32, 24, "onsen"); c.rect(28, 26, 32, 26, "onsen");
  // the entrance wall and the door
  c.rect(19, 28, 21, 28, "stoneWarm"); c.rect(18, 28, 18, 28, "vermilion"); c.rect(22, 28, 22, 28, "vermilion");
  // --- the snow yard with the foot bath
  c.rect(1, 29, W - 2, H - 2, "snow");
  c.paint((x, y) => y >= 29 && c.noise(x + 5, y, 3, 2) > 0.72, "ice");
  c.rect(17, 29, 23, H - 2, "stone"); c.rect(19, 29, 21, H - 2, "stoneWarm");
  c.rect(5, 29, 11, 30, "stoneMoss"); c.rect(6, 29, 10, 30, "onsen");
  c.rect(29, 29, 35, 30, "stoneMoss"); c.rect(30, 29, 34, 30, "shallow");
  c.seal("fenceDark");
  c.paint((x, y) => y === 0, "cedarDeep");

  // ---------------------------------------------------------------- landmark first
  // the outdoor bath: rocks around the rim, a lantern at each end, a bamboo screen behind
  placeAll(c, [["gardenRock", 11, 5], ["gardenRockMoss", 12, 4], ["gardenRock", 14, 3], ["gardenRockMoss", 17, 2], ["gardenRock", 21, 2], ["gardenRockMoss", 25, 2], ["gardenRock", 28, 4], ["gardenRockMoss", 29, 6], ["gardenRock", 28, 8],
    ["tideRock", 13, 9], ["tideRock", 26, 9], ["lanternGlow", 10, 7], ["lanternGlow", 30, 7], ["bambooScreen", 17, 3], ["bambooScreen", 23, 3]]);
  // inside: the reception counter and the bath's wash corner
  placeAll(c, [["longTableDish", 18, 24], ["cupboard", 22, 23], ["bonsai", 16, 23], ["lowTableTea", 17, 22]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 20, 30), genkan = near(c, 20, 26), reception = near(c, 20, 24), corridor = near(c, 5, 17), bath = near(c, 29, 23), outdoor = near(c, 20, 9), kitchen = near(c, 9, 25), roomA = near(c, 10, 17), roomD = near(c, 31, 17), veranda = near(c, 11, 12), footBath = near(c, 8, 28);
  const routes = {
    toGenkan: routeBetween(c, [entry.x, entry.y], [genkan.x, genkan.y], { wide: 2 }),
    toReception: routeBetween(c, [genkan.x, genkan.y], [reception.x, reception.y], { wide: 1 }),
    toVeranda: routeBetween(c, [reception.x, reception.y], [veranda.x, veranda.y], { wide: 1 }),
    toOutdoor: routeBetween(c, [veranda.x, veranda.y], [outdoor.x, outdoor.y], { wide: 1 }),
    toBath: routeBetween(c, [reception.x, reception.y], [bath.x, bath.y], { wide: 1 }),
    toKitchen: routeBetween(c, [reception.x, reception.y], [kitchen.x, kitchen.y], { wide: 1 }),
    toRoomA: routeBetween(c, [veranda.x, veranda.y], [roomA.x, roomA.y], { wide: 1 }),
    toRoomD: routeBetween(c, [reception.x, reception.y], [roomD.x, roomD.y], { wide: 1 }),
    toFootBath: routeBetween(c, [entry.x, entry.y], [footBath.x, footBath.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // ---------------------------------------------------------------- dressing
  // guest rooms: futon (bed), low table, screen, bonsai
  placeAll(c, [["bed", 8, 15], ["lowTableTea", 11, 17], ["screen", 8, 18], ["bed", 15, 15], ["lowTableDish", 18, 17], ["screen", 16, 18], ["bed", 22, 15], ["lowTableTea", 25, 17], ["bonsai", 22, 19], ["screen", 24, 15], ["bed", 29, 15], ["lowTable", 32, 17], ["bonsai", 32, 19], ["bookshelf", 29, 19]]);
  // corridor: benches, stoves, a bonsai pedestal, hanging scrolls
  placeAll(c, [["bench", 5, 13], ["bonsai", 18, 12], ["bench", 33, 13], ["bonsai", 5, 21], ["hearth", 5, 18], ["bench", 33, 21], ["bonsai", 35, 17], ["lanternGlow", 15, 13], ["lanternGlow", 25, 13]]);
  // kitchen: hearth, barrels, tables, firewood
  placeAll(c, [["hearth", 5, 24], ["hearth", 7, 24], ["barrels", 12, 24], ["barrels", 13, 24], ["longTableFish", 9, 26], ["longTableFruit", 5, 27], ["cart", 12, 27], ["crates", 13, 26], ["cupboard", 10, 23]]);
  // bath hall: stools, buckets, a bench and a drying rack
  placeAll(c, [["bench", 26, 23], ["bench", 28, 23], ["longTable", 31, 23], ["bench", 34, 25], ["barrels", 35, 27], ["screen", 25, 27], ["bonsai", 26, 27]]);
  // the snow yard: pines, lanterns lining the way, a bench by the foot bath
  placeAll(c, [["pineSnow", 3, 3], ["pineSnow", 7, 9], ["pineSnow", 33, 9], ["pineSnow", 37, 4], ["pineSnow", 4, 8], ["pineSnow", 35, 2], ["pineSnow", 3, 30], ["pineSnow", 36, 30], ["pineSnow", 14, 30]]);
  placeAll(c, [["lanternGlow", 17, 30], ["lanternGlow", 23, 30], ["lanternGlow", 17, 29], ["lanternGlow", 23, 29], ["bench", 8, 29], ["benchRed", 32, 29], ["stump", 26, 30], ["gardenRock", 5, 29], ["gardenRock", 11, 30], ["gardenRock", 29, 30]]);
  const repair = c.ensureConnected(() => "fenceDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // steam rising from the pools, drifting through the garden
  c.scatterDeco(["steam", "steam", "cloudWisp", "steam"], { region: (x, y) => ((x - 20) / 8.6) ** 2 + ((y - 6) / 3.8) ** 2 <= 1.15, count: 26, spacing: 1.7, allowOn: on("onsen", "shallowJade", "stoneMoss") });
  c.scatterDeco(["steam", "cloudWisp"], { region: (x, y) => x >= 27 && x <= 33 && y >= 24 && y <= 26, count: 7, spacing: 1.7, allowOn: on("onsen", "stoneMoss") });
  c.scatterDeco(["steam", "cloudWisp"], { region: (x, y) => y >= 29 && ((x >= 6 && x <= 10) || (x >= 30 && x <= 34)), count: 7, spacing: 1.7, allowOn: on("onsen", "shallow") });
  // snow in the garden and yard
  c.scatterDeco(["snowDrift", "frost", "ice", "pebbles", "tuft"], { region: (x, y) => y <= 10 || y >= 29, count: 56, spacing: 2.2, allowOn: on("snow", "ice") });
  // lanterns glowing along the veranda eaves and the bath
  placeDecos(c, [["lantern", 12, 10], ["lantern", 28, 10], ["lantern", 16, 12], ["lantern", 24, 12], ["lantern", 8, 12], ["lantern", 32, 12], ["lantern", 17, 22], ["lantern", 23, 22], ["lantern", 20, 29], ["lantern", 19, 27], ["lantern", 21, 27]]);
  // rooms: cushions, tea sets, scrolls, books
  placeDecos(c, [["cushion", 10, 17], ["cushion", 12, 17], ["cup", 11, 16], ["scroll", 9, 19], ["futon", 8, 16], ["cushion", 17, 17], ["cushion", 19, 17], ["dish", 18, 18], ["candle", 16, 19], ["cushion", 24, 17], ["cushion", 26, 17], ["cup", 25, 18], ["book", 23, 16], ["rug", 31, 17], ["book", 30, 19], ["scroll", 33, 16], ["futon", 15, 16], ["futon", 22, 16], ["futon", 29, 16]]);
  // reception: ledger, keys, tea, banners
  placeDecos(c, [["book", 18, 24], ["scroll", 19, 24], ["cup", 17, 22], ["noren", 20, 27], ["sign", 21, 24], ["pot", 23, 24], ["rug", 20, 25]]);
  // kitchen: pots, baskets, a sack and bottles
  placeDecos(c, [["dish", 9, 25], ["bottle", 10, 26], ["basket", 6, 26], ["sack", 4, 27], ["firewood", 4, 23], ["bucket", 11, 25], ["fish", 8, 27], ["pottery", 12, 26], ["brazier", 6, 23]]);
  // bath hall: buckets, a towel roll, a sign
  placeDecos(c, [["bucket", 26, 24], ["bucket", 28, 22], ["cloth", 32, 22], ["sign", 25, 25], ["pot", 34, 23], ["bowl", 30, 22]]);
  // the corridors keep a few things: a cushion, a sign, the odd candle
  placeDecos(c, [["cushion", 6, 13], ["candle", 34, 13], ["cushion", 34, 22], ["incense", 6, 20], ["sign", 10, 12], ["sign", 30, 12]]);

  // ================================================================ lights
  c.light(20.5, 6.5, 9, "#a8f0e0", 0.8);                                       // the glowing bath
  c.light(20.5, 6.5, 4.5, "#e8fff8", 0.5);
  c.light(10.5, 7.5, 3.8, "#ffc070", 0.6, { flicker: 0.06 }); c.light(30.5, 7.5, 3.8, "#ffc070", 0.6, { flicker: 0.06 });
  for (const [x, y] of [[16, 12], [24, 12], [8, 12], [32, 12], [12, 10], [28, 10]]) c.light(x + 0.5, y + 0.5, 3.2, "#ffc878", 0.55, { flicker: 0.05 });
  for (const [x, y] of [[17, 30], [23, 30], [20, 28], [20, 24]]) c.light(x + 0.5, y + 0.5, 4, "#ffc070", 0.6, { flicker: 0.05 });
  for (const rx of [10, 17, 24, 31]) c.light(rx + 0.5, 17.5, 4.5, "#ffd890", 0.45);
  c.light(9.5, 24.5, 4.5, "#ff9a50", 0.6, { flicker: 0.07 });
  c.light(30.5, 25.5, 5, "#b8f4e8", 0.55);
  c.light(8.5, 29.5, 3.8, "#b8f4e8", 0.5);

  const scene = makeScene({
    id: "fm15-07-snow-night-onsen",
    name: "温泉旅館 — 雪夜の湯けむり",
    description: "A deep blue snowy night broken by warm lantern light and the turquoise glow of steaming pools; paper-screen rooms lit from within.",
    palette: { ...BASE_PALETTE, base: "#2a3a5a", secondary: "#6a82a8", accent: "#e0452c", surface: "#e8eef4", emissive: "#ffd890", light: "#ffe0a8", leaf: "#3a6a58", petal: "#f0c0cc" },
    ambientColor: "#8aa0d8",
    ambientIntensity: 0.58,
    fog: { mode: "low-ground", color: "#c8e8f0", opacity: 0.14, speed: 0.025, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#5a78d0", strength: 0.14 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.4, blur: 1.9 }, { type: "vignette", strength: 0.36 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["corridor", "ring", "layered"],
    densityClass: "high",
    themeStatement: "雪の夜の温泉旅館。灯りの点る雪の庭の玄関を入り、帳場、客室、台所、内湯と回廊が囲み、縁側から裏庭の露天風呂へ抜ける。湯けむりと提灯の暖かい光が青い雪夜に映える。",
    primaryLandmark: { description: "裏庭の露天風呂（岩に縁取られた翡翠色に光る湯船、湯けむり、両端の灯り、竹の衝立、雪をかぶった松）", cells: [[20, 6], [20, 7]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "雪の庭の南端、旅館の門前" },
      primaryLandmarkAccess: { ...outdoor, passableRequired: true, note: "露天風呂の手前の岸" },
      exits: [],
      secondaryLandmarks: [{ id: "genkan", ...genkan, note: "玄関" }, { id: "reception", ...reception, note: "帳場" }, { id: "veranda", ...veranda, note: "縁側の北口" }, { id: "indoorBath", ...bath, note: "内湯の入口" }, { id: "kitchen", ...kitchen, note: "台所" }, { id: "roomWest", ...roomA, note: "西の客室" }, { id: "roomEast", ...roomD, note: "東の客室" }, { id: "footBath", ...footBath, note: "足湯" }],
      activityZones: [{ id: "receptionHall", ...near(c, 20, 24) }],
      quietZones: [{ id: "eastRoom", ...near(c, 31, 17) }]
    },
    requiredConnections: [["entry", "genkan"], ["genkan", "reception"], ["reception", "veranda"], ["veranda", "primaryLandmarkAccess"], ["reception", "indoorBath"], ["reception", "kitchen"], ["veranda", "roomWest"], ["reception", "roomEast"], ["entry", "footBath"]],
    protectedRoutes: [
      protectedRoute(c, { id: "yard-to-genkan", from: "entry", to: "genkan", waypoints: routes.toGenkan, purpose: "雪の庭から石畳を進み玄関へ" }),
      protectedRoute(c, { id: "genkan-to-reception", from: "genkan", to: "reception", waypoints: routes.toReception, purpose: "玄関から帳場へ", narrowIntent: "帳場の周りは狭い通路を意図" }),
      protectedRoute(c, { id: "reception-to-veranda", from: "reception", to: "veranda", waypoints: routes.toVeranda, purpose: "帳場から回廊を通り縁側の北口へ", narrowIntent: "回廊は1〜2マス幅の廊下として意図" }),
      protectedRoute(c, { id: "veranda-to-open-air-bath", from: "veranda", to: "primaryLandmarkAccess", waypoints: routes.toOutdoor, purpose: "縁側から裏庭に出て露天風呂の岸へ", narrowIntent: "縁側の戸口は狭い開口を意図" }),
      protectedRoute(c, { id: "reception-to-indoor-bath", from: "reception", to: "indoorBath", waypoints: routes.toBath, purpose: "帳場から内湯の入口へ", narrowIntent: "回廊は1〜2マス幅の廊下として意図" }),
      protectedRoute(c, { id: "reception-to-kitchen", from: "reception", to: "kitchen", waypoints: routes.toKitchen, purpose: "帳場から台所へ", narrowIntent: "回廊は1〜2マス幅の廊下として意図" }),
      protectedRoute(c, { id: "veranda-to-west-room", from: "veranda", to: "roomWest", waypoints: routes.toRoomA, purpose: "縁側から西の客室へ", narrowIntent: "客室の入口は狭い開口を意図" }),
      protectedRoute(c, { id: "reception-to-east-room", from: "reception", to: "roomEast", waypoints: routes.toRoomD, purpose: "帳場から南の回廊を通り東の客室へ", narrowIntent: "回廊は1〜2マス幅の廊下として意図" }),
      protectedRoute(c, { id: "yard-to-foot-bath", from: "entry", to: "footBath", waypoints: routes.toFootBath, purpose: "雪の庭から西の足湯へ", narrowIntent: "雪の小道は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-07");
  return { c, scene, review, repair, routes };
}

export function onsenInnSource() {
  const { c, scene, review } = designOnsenInn();
  return toSource(c, {
    canonicalId: "FM15-07",
    id: "fm15-07",
    name: "温泉旅館",
    description: "雪の夜の湯けむりの宿。玄関と帳場、客室、台所、内湯が回廊で結ばれ、縁側を抜けた裏庭に岩造りの露天風呂が青く光る。",
    tags: ["fixed-map-200", "fm-15", "japanese", "onsen", "ryokan", "snow", "night"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-locale-heart",
    package: PACKAGE,
    scene,
    review
  });
}
