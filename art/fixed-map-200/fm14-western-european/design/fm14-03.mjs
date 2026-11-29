// FM14-03 運河沿いの町 — the Canal Town at golden hour.
//
// A long, gently S-curved canal cuts the whole map from west to east. Narrow,
// colourful gabled houses stand shoulder to shoulder along both promenades; the
// water is impassable except at three crossings, which form a Landmark Chain: a
// small wooden footbridge in the west, the Great Stone Bridge at the heart of the
// town (the Primary Landmark: parapets, lamp posts and a bronze monument at
// mid-span) and a timber lock walkway in the east. A café plaza opens on the
// south bank, a willow park on the north, boats sit in shallow berths.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, dressFrontage, goodsBelow, makeScene, near, paintHouses, partitionHouses, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, toSource, westernKit, windowLights } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 42;

export function designCanalTown() {
  const c = new Canvas({ width: W, height: H, seed: 1403 });
  westernKit(c);
  const quay = (x, y) => (c.noise(x, y, 2.2, 2) > 0.66 ? "cobbleWarm" : "flag");

  // ================================================================ terrain
  c.fillAll("terracotta");
  const canal = curve([[-2, 21.5], [10, 20], [22, 22], [36, 21], [48, 19.5], [60, 21.5], [74, 21]], 14);
  // Promenades on both banks, then the water itself.
  c.stroke(canal, 6.0, quay, { seed: 31 });
  c.stroke(canal, 3.3, "riverWall");
  c.stroke(canal, 2.2, "deepWater");

  // North bank: a willow park; south bank: the café plaza.
  c.ellipse(52, 12.5, 7.5, 4.2, (x, y) => (c.noise(x, y, 3, 2) > 0.6 ? "grassDeep" : "grass"));
  c.ellipse(41, 30.5, 9, 4.4, quay);
  c.ellipse(41, 30.5, 6, 2.9, "flagBright");
  // Back lanes: three cross streets run from the promenades to the town edge.
  for (const x of [8, 25, 60]) {
    c.rect(x, 4, x + 2, 15, "cobble");
    c.rect(x, 27, x + 2, 38, "cobble");
  }
  c.rect(8, 4, 62, 5, "cobble");
  c.rect(8, 37, 62, 38, "cobble");

  // The three crossings: decks replace water cells, parapets flank them over the water only.
  const isWater = (x, y) => c.get(x, y) === c.tok("riverWall") || c.get(x, y) === c.tok("deepWater");
  const crossing = (x0, x1, deck, parapet) => {
    for (let y = 12; y <= 30; y++) {
      for (let x = x0; x <= x1; x++) if (isWater(x, y)) c.set(x, y, deck);
      if (isWater(x0 - 1, y)) c.set(x0 - 1, y, parapet);
      if (isWater(x1 + 1, y)) c.set(x1 + 1, y, parapet);
    }
  };
  crossing(13, 15, "wood", "timber");
  crossing(32, 36, "flagBright", "stoneLight");
  crossing(55, 57, "woodDark", "timber");
  // A brick centre stripe on the Great Stone Bridge.
  for (let y = 12; y <= 30; y++) if (c.get(34, y) === c.tok("flagBright")) c.set(34, y, "brickPale");

  // Boat berths: shallow slips cut into the south quay.
  for (const bx of [44, 48, 52]) c.rect(bx, 24, bx + 3, 27, "shallow");

  // Houses: narrow, deep, shoulder to shoulder, in saturated plasters and brick.
  const canalFacades = ["plasterYellow", "plasterRose", "plasterBlue", "plasterGreen", "plaster", "brickFace", "plasterYellow", "brickFace", "plasterRose"];
  const solid = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.get(x, y) === c.tok("terracotta");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 190, spacing: 2.9, seed: 33, facades: canalFacades, metric: [1.25, 0.8] }), { windowRate: 0.5, doorRate: 0.24, chimneyRate: 0.06, seed: 330 });
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["statueKnightBronze", 34, 21], ["lampPost", 32, 15], ["lampPost", 36, 15], ["lampPost", 32, 27], ["lampPost", 36, 27], ["pillarWhite", 33, 19], ["pillarWhite", 35, 19], ["pillarWhite", 33, 23], ["pillarWhite", 35, 23]]);

  // Boats sit in the berths before routes are planned, so routes pass around them.
  placeAll(c, [["shipHull", 45, 25], ["shipHull", 49, 25], ["shipHull", 53, 25]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 4, 16), access = near(c, 34, 14), exit = near(c, 68, 26);
  const footbridge = near(c, 14, 21), cafe = near(c, 41, 30), park = near(c, 52, 12), lock = near(c, 56, 21), mill = near(c, 59, 33);
  const routes = {
    promenadeToBridge: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    bridgeToCafe: routeBetween(c, [access.x, access.y], [cafe.x, cafe.y]),
    cafeToExit: routeBetween(c, [cafe.x, cafe.y], [exit.x, exit.y]),
    bridgeToPark: routeBetween(c, [access.x, access.y], [park.x, park.y]),
    toFootbridge: routeBetween(c, [entry.x, entry.y], [footbridge.x, footbridge.y]),
    toLock: routeBetween(c, [cafe.x, cafe.y], [lock.x, lock.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Willow park.
  placeAll(c, [["willow", 47, 11], ["willowPale", 56, 10], ["willow", 52, 8], ["bench", 50, 14], ["bench", 54, 14], ["bench", 46, 13], ["tree", 58, 13]]);
  // Café plaza: tables, chairs and a stall.
  placeAll(c, [["roundTableCup", 36, 30], ["roundTableBottle", 39, 31], ["roundTableCup", 42, 30], ["roundTableBottle", 45, 31], ["chair", 35, 30], ["chair", 37, 30], ["chair", 38, 31], ["chair", 40, 31], ["chair", 41, 30], ["chair", 43, 30], ["chair", 44, 31], ["chair", 46, 31], ["stallYellow", 40, 33], ["stallRed", 43, 33]]);
  // Quay life: benches, barrels, crates and a hand cart waiting on the promenades.
  rowPlace(c, ["bench"], { x0: 4, y0: 17, x1: 66, y1: 17, step: 9 });
  rowPlace(c, ["bench"], { x0: 6, y0: 25, x1: 66, y1: 25, step: 11 });
  c.scatter(["barrels", "crates", "handcart", "barrels", "hedgeBlock"], { region: (x, y) => (y >= 14 && y <= 16) || (y >= 26 && y <= 28), count: 22, spacing: 4, removable: true, allowOn: s => [c.tok("flag"), c.tok("cobbleWarm")].includes(s) });
  c.scatter(["tree", "treeAutumn"], { region: (x, y) => (y === 15 || y === 27) && x > 3 && x < 68, count: 8, spacing: 6, removable: true, allowOn: s => [c.tok("flag"), c.tok("cobbleWarm")].includes(s) });
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  for (let x = 4; x <= 68; x += 5) { c.deco("lamp", x, 16); c.deco("lamp", x + 2, 26); }
  dressFrontage(c, { names: ["lantern", "potted", "flowerbed", "sign", "tulip", "goods"], rate: 0.2, seed: 41, side: "s" });
  dressFrontage(c, { names: ["potted", "ivy", "bucket", "rose", "basket"], rate: 0.16, seed: 42, side: "n" });
  // Water's edge: reeds and lilies in the shallow berths, rope and fish baskets on the quay.
  c.scatterDeco(["reed", "cattail", "lilyPad", "waterLily"], { region: (x, y) => y >= 24 && y <= 26 && x >= 44 && x <= 56, count: 14, spacing: 1.5, allowOn: on("shallow") });
  c.scatterDeco(["rope", "fish", "bucket", "basket", "sack", "foam"], { region: (x, y) => ((y >= 14 && y <= 16) || (y >= 26 && y <= 28)) && x > 3 && x < 68, count: 40, spacing: 2.4, allowOn: on("flag", "cobbleWarm") });
  // Park and plaza.
  c.scatterDeco(["flower", "daisy", "tulip", "tuft", "wild", "herb"], { region: (x, y) => Math.hypot((x + 0.5 - 52) / 7.5, (y + 0.5 - 12.5) / 4.2) < 1, count: 40, spacing: 1.3, allowOn: on("grass", "grassDeep") });
  placeDecos(c, [["banner", 33, 16], ["banner", 35, 16], ["banner", 33, 26], ["banner", 35, 26], ["crest", 34, 14], ["crest", 34, 28], ["candles", 33, 21], ["candles", 35, 21], ["flowerbed", 33, 17], ["flowerbed", 35, 17], ["flowerbed", 33, 25], ["flowerbed", 35, 25]]);
  placeDecos(c, [["bread", 40, 34], ["fruit", 43, 34], ["cup", 36, 31], ["dish", 45, 32]]);

  // ================================================================ lights
  windowLights(c, { every: 3, radius: 2.1, color: "#ffd89a", intensity: 0.3, cap: 36, seed: 13 });
  for (let x = 4; x <= 68; x += 5) { c.light(x + 0.5, 16.5, 3.2, "#ffd890", 0.34, { flicker: 0.03 }); c.light(x + 2.5, 26.5, 3.2, "#ffd890", 0.34, { flicker: 0.03 }); }
  c.light(34.5, 21.5, 6.5, "#ffe0a8", 0.55);
  for (const x of [8, 20, 46, 62]) c.light(x, 21, 5, "#ffb070", 0.28);
  c.light(0, 20, 16, "#ff9a50", 0.3);

  const scene = makeScene({
    id: "fm14-03-golden-canal",
    name: "運河沿いの町 — 夕映え",
    description: "Golden hour on the canal: low orange light along the water, lamps just lit, a warm haze over the quays and coloured gables mirrored in the canal.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#4a5160", secondary: "#8a8d98", accent: "#e8a040", fabric: "#c8503f", surface: "#e4d4b8", metal: "#a0a8b0" },
    ambientColor: "#ffd2a0",
    ambientIntensity: 0.92,
    fog: { mode: "low-ground", color: "#ffc890", opacity: 0.06, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ff9a50", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.18, blur: 1.2 }, { type: "vignette", strength: 0.22 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "layered", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "夕映えの運河沿いの町。西から東へS字に流れる運河と、色とりどりの切妻の家並み。小さな木橋、町の中心の大石橋、東の閘門を辿り、南岸のカフェ広場と北岸の柳の公園で足を休める。",
    primaryLandmark: { description: "町の中心に架かる大石橋（欄干、4本の街灯、4本の白柱、中央の青銅像）", cells: [[34, 21]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西端の北岸遊歩道" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "大石橋の北の袂" },
      exit: { ...exit, passableRequired: true, note: "東端の南岸遊歩道" },
      exits: [],
      secondaryLandmarks: [
        { id: "footbridge", ...footbridge, note: "西の小さな木橋" }, { id: "cafe", ...cafe, note: "南岸のカフェ広場" },
        { id: "park", ...park, note: "北岸の柳の公園" }, { id: "lock", ...lock, note: "東の閘門の木道" }
      ],
      activityZones: [{ id: "cafePlaza", ...near(c, 40, 30) }],
      quietZones: [{ id: "willowPark", ...near(c, 51, 11) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "footbridge"], ["primaryLandmarkAccess", "cafe"], ["primaryLandmarkAccess", "park"], ["cafe", "lock"]],
    protectedRoutes: [
      protectedRoute(c, { id: "promenade-to-bridge", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.promenadeToBridge, purpose: "北岸の遊歩道を東へ進み大石橋の袂へ", narrowIntent: "遊歩道の一部は2マス未満を意図" }),
      protectedRoute(c, { id: "bridge-to-cafe", from: "primaryLandmarkAccess", to: "cafe", waypoints: routes.bridgeToCafe, purpose: "大石橋を渡り南岸のカフェ広場へ", narrowIntent: "橋の中央の像の脇は1〜2マスを意図" }),
      protectedRoute(c, { id: "cafe-to-exit", from: "cafe", to: "exit", waypoints: routes.cafeToExit, purpose: "南岸の遊歩道を東の端へ", narrowIntent: "遊歩道の一部は2マス未満を意図" }),
      protectedRoute(c, { id: "bridge-to-park", from: "primaryLandmarkAccess", to: "park", waypoints: routes.bridgeToPark, purpose: "北岸の袂から柳の公園へ", narrowIntent: "遊歩道の一部は2マス未満を意図" }),
      protectedRoute(c, { id: "to-footbridge", from: "entry", to: "footbridge", waypoints: routes.toFootbridge, purpose: "西端から小さな木橋へ", narrowIntent: "木橋は3マス幅" }),
      protectedRoute(c, { id: "to-lock", from: "cafe", to: "lock", waypoints: routes.toLock, purpose: "カフェ広場から東の閘門の木道へ", narrowIntent: "遊歩道の一部は2マス未満を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-03");
  return { c, scene, review, repair, routes };
}

export function canalTownSource() {
  const { c, scene, review } = designCanalTown();
  return toSource(c, {
    canonicalId: "FM14-03",
    id: "fm14-03",
    name: "運河沿いの町",
    description: "夕映えの運河沿いの町。S字の運河の両岸に色とりどりの切妻の家が並び、小さな木橋、町の中心の大石橋、東の閘門が運河を渡る。南岸にはカフェ広場、北岸には柳の公園がある。",
    tags: ["fixed-map-200", "fm-14", "western-european", "canal", "bridge", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-castle-waterworks",
    package: PACKAGE,
    scene,
    review
  });
}
