// FM14-02 中世市場広場 — the Market Square on a bright market morning.
//
// A lopsided, widening medieval square: tall terraced houses crowd the edges and
// the Town Hall (verdigris roof, arcaded steps) closes the north. In the middle a
// stepped Market Cross — a bronze knight among four white columns — is the Primary
// Landmark, ringed by a porous circle of striped stalls with four open spokes. A
// second, looser belt of stalls and handcarts fills the south and the arms of the
// square. The map is the busiest of the pack: a Hub with a Ring, bright and loud.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, dressFrontage, goodsBelow, makeScene, near, paintHouses, partitionHouses, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, steppedDisc, toSource, westernKit, windowLights } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 60, H = 46;
const CX = 30, CY = 24;

export function designMarket() {
  const c = new Canvas({ width: W, height: H, seed: 1402 });
  westernKit(c);
  const paving = (x, y) => (c.noise(x, y, 2.6, 2) > 0.7 ? "cobbleWarm" : "cobble");
  const ringDistance = (x, y) => Math.hypot((x + 0.5 - CX), (y + 0.5 - CY) / 0.82);

  // ================================================================ terrain
  c.fillAll("terracotta");
  // The square: a trapezoid that widens to the south, softened by noise.
  const inSquare = (x, y) => {
    if (y < 11 || y > 39) return false;
    const half = 13.5 + (y - 11) * 0.42 + (c.noise(x, y, 5, 2) - 0.5) * 2.4;
    return Math.abs(x + 0.5 - CX) <= half;
  };
  c.paint(inSquare, paving);
  // The wheel: a brick promenade ring and four brick spokes make the hub legible.
  c.paint((x, y) => inSquare(x, y) && ringDistance(x, y) >= 12.2 && ringDistance(x, y) < 13.9, (x, y) => ((x + y) % 5 === 0 ? "brickPale" : "brick"));
  // Hall forecourt and the Town Hall steps (north), the south gate street, west and east streets.
  c.rect(21, 9, 39, 10, "flagBright");
  c.rect(22, 11, 38, 11, "flag");
  c.rect(29, 11, 31, 18, "brick");
  c.stroke([[30, 30], [30, 45]], 2.0, "brick");
  c.rect(29, 31, 31, 40, "brick");
  c.rect(2, 23, 17, 25, "brick");
  c.rect(43, 23, 58, 25, "brick");
  c.rect(29, 31, 31, 45, "brick");
  // A quiet court in the south-east: a linden, a bench, a well.
  c.stroke(curve([[44, 36], [47, 37.5], [50, 37]], 6), 1.0, paving, { seed: 23 });
  c.disc(52, 37, 3.4, "grassPale");
  c.disc(52, 37, 2.4, "grass");
  // The Market Cross platform: three stone steps.
  steppedDisc(c, CX, CY, [[5.4, "flagDark"], [4.5, "flag"], [3.4, "flagBright"]]);
  // Town Hall: copper-roofed civic mass with a stone front.
  c.rect(21, 1, 39, 8, "verdigris");
  for (let y = 1; y <= 8; y++) for (let x = 21; x <= 39; x++) if ((y + x) % 2 === 0) c.set(x, y, "verdigrisB");
  c.rect(21, 8, 39, 8, "stoneLight");
  c.rect(28, 8, 32, 8, "door");
  for (const x of [23, 25, 35, 37]) c.set(x, 8, "windowWarm");
  c.rect(21, 1, 21, 8, "stoneLight"); c.rect(39, 1, 39, 8, "stoneLight");

  // Houses around the square.
  const solid = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.get(x, y) === c.tok("terracotta");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 105, spacing: 4.1, seed: 22 }), { windowRate: 0.35, doorRate: 0.22, seed: 220 });
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["statueKnightBronze", CX, CY], ["pillarWhite", CX - 2, CY - 2], ["pillarWhite", CX + 2, CY - 2], ["pillarWhite", CX - 2, CY + 2], ["pillarWhite", CX + 2, CY + 2]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 30, 43), access = near(c, CX, CY + 4), hall = near(c, 30, 10), west = near(c, 3, 24), east = near(c, 56, 24), court = near(c, 52, 37);
  const routes = {
    gateToCross: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    crossToHall: routeBetween(c, [access.x, access.y], [hall.x, hall.y]),
    crossToWest: routeBetween(c, [access.x, access.y], [west.x, west.y]),
    crossToEast: routeBetween(c, [access.x, access.y], [east.x, east.y]),
    crossToCourt: routeBetween(c, [access.x, access.y], [court.x, court.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Stalls: three loose rings between the spokes; the brick ring road stays open.
  const stalls = ["stallRed", "stallBlue", "stallYellow", "stallGreen", "stallWhite", "stallOrange", "stallPurple", "stallRed", "stallGreen", "stallBlue", "stallYellow", "stallPurple"];
  const notOnRoad = (angle, x, y) => c.get(x, y) === c.tok("brick") || c.get(x, y) === c.tok("brickPale") || y < 12 || y > 38;
  const inner = ringPlace(c, stalls, CX, CY, 8.6, 12, { phase: 15, squash: 0.82, skip: notOnRoad });
  const middle = ringPlace(c, [...stalls].reverse(), CX, CY, 16.2, 22, { phase: 8, squash: 0.82, skip: notOnRoad });
  const south = rowPlace(c, ["stallWhite", "stallRed", "stallBlue", "stallGreen", "stallYellow", "stallOrange"], { x0: 11, y0: 36, x1: 49, y1: 36, step: 4 });
  const hallRow = rowPlace(c, ["stallWhite", "stallRed", "stallBlue", "stallGreen", "stallYellow"], { x0: 12, y0: 12, x1: 48, y1: 12, step: 6 });
  // Market streets: stalls line both sides of the four spokes.
  const cycle = ["stallRed", "stallBlue", "stallGreen", "stallYellow", "stallWhite", "stallOrange", "stallPurple"];
  const lining = [
    ...rowPlace(c, cycle, { x0: 26, y0: 32, x1: 26, y1: 43, step: 3 }), ...rowPlace(c, [...cycle].reverse(), { x0: 33, y0: 31, x1: 33, y1: 43, step: 3 }),
    ...rowPlace(c, cycle, { x0: 26, y0: 13, x1: 26, y1: 18, step: 3 }), ...rowPlace(c, [...cycle].reverse(), { x0: 33, y0: 13, x1: 33, y1: 18, step: 3 }),
    ...rowPlace(c, cycle, { x0: 4, y0: 20, x1: 14, y1: 20, step: 3 }), ...rowPlace(c, [...cycle].reverse(), { x0: 4, y0: 26, x1: 14, y1: 26, step: 3 }),
    ...rowPlace(c, [...cycle].reverse(), { x0: 45, y0: 20, x1: 55, y1: 20, step: 3 }), ...rowPlace(c, cycle, { x0: 45, y0: 26, x1: 55, y1: 26, step: 3 })
  ];
  goodsBelow(c, [...inner, ...middle, ...south, ...hallRow, ...lining], ["fruit", "bread", "fish", "cloth", "pottery", "food", "goods", "basket", "herb", "bread", "fruit", "fish"]);
  // Crates, barrels and carts bunch up behind the stalls (removable scatter).
  c.scatter(["barrels", "crates", "handcart", "barrels"], { region: (x, y) => inSquare(x, y) && Math.hypot(x - CX, y - CY) > 7, count: 44, spacing: 2.6, removable: true, allowOn: s => [c.tok("cobble"), c.tok("cobbleWarm")].includes(s) });
  // Lamp posts at the corners of the square, benches by the court.
  placeAll(c, [["lampPost", 17, 14], ["lampPost", 43, 14], ["lampPost", 14, 34], ["lampPost", 46, 36], ["bench", 50, 40], ["bench", 54, 35], ["benchWood", 49, 35]]);
  placeAll(c, [["tree", 50, 32], ["treeBlossom", 54, 38], ["well", 52, 37]]);
  // The hall arcade: white columns in front of the steps.
  for (const x of [22, 24, 26, 34, 36, 38]) c.put("pillarWhite", x, 10);
  placeAll(c, [["statueKnight", 28, 9], ["statueKnight", 32, 9]]);
  // Trestle tables of loose goods, a kiosk for the market clerk and café seats by the court.
  placeAll(c, [["longTableFruit", 19, 30], ["longTableCloth", 40, 30], ["longTablePottery", 23, 36], ["longTableFish", 38, 36], ["kiosk", 14, 14], ["kiosk", 44, 16], ["roundTableCup", 46, 33], ["chair", 45, 33], ["chair", 47, 33], ["armorStand", 22, 13], ["weaponRack", 37, 13]]);
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  const onPaving = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Bunting and banners on the cross platform; goods and clutter in the market.
  placeDecos(c, [["banner", CX - 1, CY - 3], ["banner", CX + 1, CY - 3], ["crest", CX, CY + 3], ["candles", CX - 3, CY], ["candles", CX + 3, CY], ["flowerbed", CX - 1, CY + 1], ["flowerbed", CX + 1, CY + 1], ["flowerbed", CX - 1, CY - 1], ["flowerbed", CX + 1, CY - 1]]);
  c.scatterDeco(["sack", "basket", "bucket", "rope", "feathers"], { region: (x, y) => inSquare(x, y) && Math.hypot(x - CX, y - CY) > 6, count: 70, spacing: 1.8, allowOn: onPaving("cobble", "cobbleWarm", "flag") });
  c.scatterDeco(["lantern", "banner"], { region: (x, y) => inSquare(x, y) && ringDistance(x, y) >= 11.5 && ringDistance(x, y) < 14.6, count: 34, spacing: 2.2, allowOn: onPaving("brick", "brickPale", "cobble", "cobbleWarm") });
  dressFrontage(c, { names: ["lantern", "sign", "potted", "flowerbed", "goods", "tulip"], rate: 0.2, seed: 31, side: "s" });
  dressFrontage(c, { names: ["potted", "ivy", "bucket", "basket", "rose"], rate: 0.15, seed: 32, side: "n" });
  dressFrontage(c, { names: ["potted", "sack", "firewood", "ivy"], rate: 0.12, seed: 33, side: "e" });
  dressFrontage(c, { names: ["potted", "sack", "firewood", "ivy"], rate: 0.12, seed: 34, side: "w" });
  // Hall: banners and crest between the columns.
  placeDecos(c, [["banner", 23, 11], ["banner", 25, 11], ["banner", 35, 11], ["banner", 37, 11], ["crest", 30, 9], ["lantern", 27, 11], ["lantern", 33, 11]]);
  // Quiet court.
  c.scatterDeco(["flower", "daisy", "tulip", "herb", "wild", "tuft"], { region: (x, y) => Math.hypot(x + 0.5 - 52, y + 0.5 - 37) < 3.4, count: 22, spacing: 1.2, allowOn: onPaving("grass", "grassPale") });
  for (const [x, y] of [[20, 14], [40, 14], [10, 20], [50, 20], [14, 32], [46, 34], [24, 38], [36, 38], [28, 42]]) c.deco("lamp", x, y);

  // ================================================================ lights
  windowLights(c, { every: 4, radius: 2.2, color: "#ffe2a8", intensity: 0.22, cap: 22, seed: 12 });
  c.light(CX + 0.5, CY + 0.5, 7.5, "#fff2c8", 0.38);
  c.light(30.5, 10.5, 6, "#ffe8b8", 0.4);
  for (const [x, y] of [[17, 14], [43, 14], [14, 34], [46, 36]]) c.light(x + 0.5, y + 0.5, 3.6, "#ffe6b8", 0.3);

  const scene = makeScene({
    id: "fm14-02-market-morning",
    name: "中世市場広場 — 朝市",
    description: "Bright market morning: warm low sun, saturated awnings, a pale haze over the cobbles and the Town Hall roof glowing verdigris.",
    theme: "core:scene-medieval-castle",
    palette: { ...BASE_PALETTE, base: "#5a5560", secondary: "#8a8a94", accent: "#e0a030", fabric: "#c04a3a", surface: "#e0d4bc", metal: "#a8a8b0" },
    ambientColor: "#fff1d8",
    ambientIntensity: 1.0,
    fog: { mode: "low-ground", color: "#fff0d0", opacity: 0.04, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#ffd9a0", strength: 0.06 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.12, blur: 1.2 }, { type: "vignette", strength: 0.16 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "ring", "symmetry-lite"],
    densityClass: "high",
    themeStatement: "朝市の中世広場。階段状の市場十字架を縞模様の屋台の輪が囲み、四つの通りが放射状に開く。北に銅屋根の市庁舎、南東に静かな中庭が隠れる、最も賑やかなマップ。",
    primaryLandmark: { description: "広場中央の階段状の市場十字架（青銅の騎士像と4本の白い柱、屋台の輪に囲まれる）", cells: [[CX, CY]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南門通りから広場に入った所" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "市場十字架の南の段" },
      exit: { ...hall, passableRequired: true, note: "市庁舎の階段（北）" },
      exits: [{ id: "westGate", ...west, note: "西の通り" }, { id: "eastGate", ...east, note: "東の通り" }],
      secondaryLandmarks: [{ id: "hallSteps", ...hall, note: "市庁舎の階段と列柱" }, { id: "court", ...court, note: "南東の静かな中庭（菩提樹と井戸）" }],
      activityZones: [{ id: "stallRing", ...near(c, CX + 7, CY + 5) }],
      quietZones: [{ id: "courtGarden", ...near(c, 52, 36) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "westGate"], ["primaryLandmarkAccess", "eastGate"], ["primaryLandmarkAccess", "court"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-cross", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToCross, purpose: "南門通りから屋台の輪の南のスポークを抜けて市場十字架へ", narrowIntent: "屋台の間の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "cross-to-hall", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.crossToHall, purpose: "市場十字架の脇を通り北の市庁舎の階段へ", narrowIntent: "屋台の間の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "cross-to-west", from: "primaryLandmarkAccess", to: "westGate", waypoints: routes.crossToWest, purpose: "西のスポークから西の通りへ", narrowIntent: "屋台の間の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "cross-to-east", from: "primaryLandmarkAccess", to: "eastGate", waypoints: routes.crossToEast, purpose: "東のスポークから東の通りへ", narrowIntent: "屋台の間の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "cross-to-court", from: "primaryLandmarkAccess", to: "court", waypoints: routes.crossToCourt, purpose: "広場の南東から静かな中庭へ", narrowIntent: "中庭への入口は狭い路地を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-02");
  return { c, scene, review, repair, routes };
}

export function marketSource() {
  const { c, scene, review } = designMarket();
  return toSource(c, {
    canonicalId: "FM14-02",
    id: "fm14-02",
    name: "中世市場広場",
    description: "朝市の中世広場。階段状の市場十字架を縞模様の屋台の輪が囲み、広場は南へ広がって四つの通りに続く。北には銅屋根の市庁舎、南東には菩提樹の静かな中庭がある。",
    tags: ["fixed-map-200", "fm-14", "western-european", "market", "square", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-market-city",
    package: PACKAGE,
    scene,
    review
  });
}
