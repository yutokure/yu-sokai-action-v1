// FM14-08 城塞都市入口 — the Fortress City Gate under a storm sky.
//
// A tall map read from south to north as a chain of landmarks and a Reveal: a
// wayside milestone on the king's road, the moat and its drawbridge, the barbican
// (a narrow killing ground between two walls), the outer ward, then the great
// gatehouse with twin drum towers and a portcullised passage (the Primary
// Landmark), and finally the inner street opening into the city. Walls use the
// Fantasy Realms Crown masonry; torches and braziers are the only warm light
// under a heavy grey-green storm sky.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, makeScene, near, paintHouses, partitionHouses, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, toSource, westernKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 48, H = 66;
const CX = 23.5; // axis between cells 23 and 24
const mx = x => 47 - x;

export function designGate() {
  const c = new Canvas({ width: W, height: H, seed: 1408 });
  westernKit(c);
  const rectS = (x0, y0, x1, y1, name) => { c.rect(x0, y0, x1, y1, name); c.rect(mx(x1), y0, mx(x0), y1, name); };

  // ================================================================ terrain
  c.fillAll("foliage");
  // Open ground: wind-beaten grass, a rocky verge east and west.
  c.paint((x, y) => y >= 51 && x >= 3 && x <= 44, (x, y) => (c.noise(x, y, 4, 2) > 0.58 ? "grassDeep" : "grass"));
  c.paint((x, y) => y >= 51 && (x < 9 || x > 38) && c.noise(x, y, 3, 2) > 0.55, (x, y) => (c.noise(x + 4, y, 2, 1) > 0.5 ? "gravel" : "dirt"));
  // 1. The king's road comes from the south, 6 wide, with a milestone and a wayside shrine.
  rectS(21, 51, 23, 65, "paved");
  c.paint((x, y) => y >= 51 && x >= 21 && x <= 26 && c.noise(x, y, 2, 1) > 0.7, "dirt");
  // 2. The moat: water across the full width, interrupted by the drawbridge.
  c.rect(1, 44, 46, 50, "deepWater");
  c.rect(1, 44, 46, 44, "riverWall"); c.rect(1, 50, 46, 50, "riverWall");
  rectS(21, 44, 23, 50, "woodDark");                    // drawbridge deck 6 wide
  c.rect(20, 45, 20, 49, "timberDark"); c.rect(27, 45, 27, 49, "timberDark");
  c.rect(22, 45, 25, 49, "woodDark");
  // 3. The barbican: a narrow forecourt between two stone arms.
  c.rect(1, 36, 46, 43, "castleGrey");
  c.rect(14, 37, 33, 43, "crownCore");
  c.paint((x, y) => x >= 14 && x <= 33 && y >= 37 && y <= 43 && (x + y) % 3 === 0, "crownCoreB");
  c.rect(22, 36, 25, 36, "crownPale");                 // gate arch of the barbican
  c.rect(17, 36, 20, 36, "castleDark"); c.rect(27, 36, 30, 36, "castleDark");
  // Barbican towers (round drums) at the forecourt corners.
  c.disc(13, 40, 3.4, "castleAshlar"); c.disc(34, 40, 3.4, "castleAshlar");
  // 4. The outer ward: a wide cobbled court between barbican and gatehouse.
  c.rect(8, 28, 39, 35, "crownCore");
  c.paint((x, y) => x >= 8 && x <= 39 && y >= 28 && y <= 35 && c.noise(x, y, 2.4, 2) > 0.66, "crownCoreB");
  c.rect(21, 28, 26, 36, "crownPale");
  c.rect(8, 28, 8, 35, "castleGrey"); c.rect(39, 28, 39, 35, "castleGrey");
  // 5. The gatehouse: curtain wall, twin drum towers, the gate passage and its inner hall.
  c.rect(1, 17, 46, 27, "castleGrey");
  c.paint((x, y) => y >= 17 && y <= 27 && (x < 14 || x > 33) && c.noise(x, y, 2.2, 2) > 0.7, "castleDark");
  c.rect(14, 17, 33, 27, "castleAshlar");
  rectS(15, 18, 16, 26, "castleDark");
  c.disc(13.5, 22, 5.4, "castleAshlar"); c.disc(34.5, 22, 5.4, "castleAshlar");
  c.disc(13.5, 22, 3.8, "verdigris"); c.disc(34.5, 22, 3.8, "verdigris");
  c.disc(13.5, 22, 2.2, "verdigrisB"); c.disc(34.5, 22, 2.2, "verdigrisB");
  c.disc(13.5, 22, 0.9, "thatch"); c.disc(34.5, 22, 0.9, "thatch");
  // Gate passage: 6 wide, pale royal paving.
  rectS(21, 17, 23, 27, "crownPaleB");
  c.rect(21, 17, 26, 27, "crownPale");
  c.rect(22, 17, 25, 27, "carpet");
  // Arrow-slit windows in the gatehouse face and the towers.
  for (const [x, y] of [[17, 27], [19, 27], [28, 27], [30, 27], [13, 27], [34, 27], [17, 17], [30, 17]]) c.set(x, y, "windowDark");
  // 6. The inner street: houses on both sides, a small square at the end.
  c.rect(8, 6, 39, 16, "crownCore");
  c.paint((x, y) => x >= 8 && x <= 39 && y >= 6 && y <= 16 && c.noise(x, y, 2.4, 2) > 0.7, "crownCoreB");
  c.rect(20, 2, 27, 5, "crownCore");
  c.rect(21, 1, 26, 5, "cobbleWarm");
  c.rect(22, 6, 25, 16, "flag");
  c.disc(23.5, 11, 3.4, "flagBright"); c.disc(23.5, 11, 2.4, "shallow");
  // Houses fill the rest of the inner city.
  const solid = (x, y) => x > 0 && y > 0 && y <= 16 && x < W - 1 && c.get(x, y) === c.tok("foliage");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 36, spacing: 3.6, seed: 88 }), { windowRate: 0.4, doorRate: 0.2, seed: 880 });
  c.seal("castleDark");

  // ---------------------------------------------------------------- landmark
  // The gate: portcullis, banners and braziers; guard statues; barricades in the barbican.
  placeAll(c, [["portcullis", 22, 22], ["portcullis", 24, 22]]);
  placeAll(c, [["statueKnight", 20, 29], ["statueKnight", 27, 29], ["weaponRack", 17, 31], ["weaponRack", 29, 31], ["armorStand", 16, 33], ["armorStand", 31, 33], ["well", 12, 32], ["barrels", 35, 32], ["crates", 36, 33], ["handcart", 11, 34], ["hedgeBlock", 10, 30], ["hedgeBlock", 37, 30]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 23, 64), access = near(c, 23, 30), milestone = near(c, 24, 60), bridge = near(c, 23, 47), barbican = near(c, 23, 40), square = near(c, 23, 11), exit = near(c, 23, 3), ward = near(c, 12, 33);
  const routes = {
    roadToBridge: routeBetween(c, [entry.x, entry.y], [bridge.x, bridge.y]),
    bridgeToBarbican: routeBetween(c, [bridge.x, bridge.y], [barbican.x, barbican.y]),
    barbicanToGate: routeBetween(c, [barbican.x, barbican.y], [access.x, access.y]),
    gateToSquare: routeBetween(c, [access.x, access.y], [square.x, square.y]),
    squareToExit: routeBetween(c, [square.x, square.y], [exit.x, exit.y]),
    toWard: routeBetween(c, [access.x, access.y], [ward.x, ward.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Road: milestone, wayside shrine, hay cart, banners on poles (lamp posts).
  placeAll(c, [["standingStone", 25, 60], ["altar", 18, 58], ["handcart", 28, 56], ["lampPost", 20, 54], ["lampPost", 27, 54], ["lampPost", 20, 62], ["lampPost", 27, 62]]);
  for (const y of [52, 56, 60, 64]) placeAll(c, [["conifer", 12, y], ["treeBare", 33, y], ["conifer", 6, y + 1], ["tree", 39, y + 1]]);
  // Moat: reeds, the drawbridge chain posts.
  placeAll(c, [["lampPost", 20, 44], ["lampPost", 27, 44]]);
  // Barbican: sandbag-like barricades along the walls, braziers, racks.
  placeAll(c, [["barricade", 15, 38], ["barricade", 31, 38], ["weaponRack", 15, 42], ["weaponRack", 32, 42], ["barrels", 18, 42], ["crates", 29, 42], ["armorStand", 19, 38], ["armorStand", 28, 38]]);
  // Inner street: stalls, benches and lamp posts along the houses; the fountain basin.
  placeAll(c, [["lampPost", 21, 6], ["lampPost", 26, 6], ["lampPost", 21, 15], ["lampPost", 26, 15], ["bench", 19, 10], ["bench", 28, 10], ["stallRed", 17, 12], ["stallBlue", 29, 12], ["barrels", 18, 14], ["crates", 29, 14], ["handcart", 17, 8], ["stallYellow", 29, 8]]);
  const repair = c.ensureConnected(() => "castleDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Gate: banners on the tower faces (floor cells in front), braziers, crests, chains.
  placeDecos(c, [["banner", 20, 27], ["banner", 27, 27], ["crest", 22, 28], ["crest", 25, 28], ["brazier", 21, 28], ["brazier", 26, 28], ["shield", 18, 28], ["shield", 29, 28], ["weapons", 23, 28], ["weapons", 24, 28], ["chain", 21, 24], ["chain", 26, 24], ["candles", 22, 27], ["candles", 25, 27]]);
  // Barbican and ward: torches (braziers), rubble, rope, shields.
  placeDecos(c, [["brazier", 17, 37], ["brazier", 30, 37], ["brazier", 14, 41], ["brazier", 33, 41], ["shield", 16, 36], ["shield", 31, 36], ["rubble", 20, 40], ["rubble", 27, 39], ["rope", 12, 35], ["bucket", 12, 31], ["cracked", 10, 33], ["sack", 36, 34], ["weapons", 18, 31], ["weapons", 28, 31], ["brazier", 9, 29], ["brazier", 38, 29]]);
  // Road and moat: grass tufts, reeds, wayside flowers, pebbles.
  c.scatterDeco(["tuft", "tall", "clover", "wild", "pebbles", "leaves"], { region: (x, y) => y >= 51 && x >= 3 && x <= 44, count: 70, spacing: 1.9, allowOn: on("grass", "grassDeep", "paved", "dirt", "gravel") });
  c.scatterDeco(["reed", "cattail", "lilyPad", "foam"], { region: (x, y) => y >= 44 && y <= 50, count: 24, spacing: 2.2, allowOn: on("riverWall") });
  placeDecos(c, [["flowerbed", 17, 58], ["candle", 18, 59], ["offering", 19, 58], ["incense", 17, 57], ["sunSymbol", 24, 60]]);
  // Inner street: shop goods, lanterns, flower boxes, a little life.
  placeDecos(c, [["fruit", 17, 13], ["bread", 18, 13], ["cloth", 29, 13], ["pottery", 30, 13], ["goods", 18, 9], ["food", 29, 9], ["lantern", 21, 8], ["lantern", 26, 8], ["lantern", 21, 13], ["lantern", 26, 13], ["waterLily", 23, 11], ["lilyPad", 24, 10], ["flowerbed", 21, 11], ["flowerbed", 26, 11]]);
  c.scatterDeco(["potted", "flower", "tulip", "daisy", "tuft"], { region: (x, y) => y >= 2 && y <= 16, count: 30, spacing: 1.6, allowOn: on("crownCore", "crownCoreB", "flag", "cobbleWarm") });
  for (const y of [8, 11, 14]) { c.deco("lamp", 9, y); c.deco("lamp", 38, y); }

  // ================================================================ lights
  for (const [x, y] of [[21.5, 28.5], [26.5, 28.5], [9.5, 29.5], [38.5, 29.5]]) c.light(x, y, 5, "#ff9a3a", 0.85, { flicker: 0.12 });
  c.light(23.5, 25, 7.5, "#ffb860", 0.5, { flicker: 0.06 });
  for (const [x, y] of [[17.5, 37.5], [30.5, 37.5], [14.5, 41.5], [33.5, 41.5]]) c.light(x, y, 4.4, "#ff9a3a", 0.75, { flicker: 0.12 });
  for (const [x, y] of [[20.5, 54.5], [27.5, 54.5], [20.5, 62.5], [27.5, 62.5], [20.5, 44.5], [27.5, 44.5]]) c.light(x, y, 3.2, "#ffc880", 0.45, { flicker: 0.05 });
  for (const [x, y] of [[21.5, 6.5], [26.5, 6.5], [21.5, 15.5], [26.5, 15.5]]) c.light(x, y, 3.4, "#ffd89a", 0.4, { flicker: 0.04 });
  c.light(23.5, 11, 4.5, "#b4dcff", 0.3);
  c.light(18.5, 58.5, 3.2, "#ffd090", 0.45, { flicker: 0.07 });

  const scene = makeScene({
    id: "fm14-08-storm-gate",
    name: "城塞都市入口 — 嵐の城門",
    description: "A heavy grey-green storm sky over the fortress: cold ambient light, torches and braziers burning orange at the barbican, the gate and the shrine, wind-flattened grass on the road.",
    theme: "core:scene-medieval-castle",
    palette: { ...BASE_PALETTE, base: "#3a4048", secondary: "#6a7280", accent: "#e09040", fabric: "#7a2a2a", surface: "#b8bcc0", trim: "#3a3e46", metal: "#8a9098", emissive: "#ffb347", leaf: "#4a6a3a" },
    ambientColor: "#9ca8b0",
    ambientIntensity: 0.66,
    fog: { mode: "low-ground", color: "#8a9a98", opacity: 0.1, speed: 0.03, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#7a9a90", strength: 0.1 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.22, blur: 1.4 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "reveal", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "嵐の空の下、王の街道の里程標、跳ね橋、バービカン、外郭、二つの円塔を持つ城門、内側の通りと広場へと、縦長に一列に連なるランドマークを辿り、狭い門から都市が開く瞬間を味わう城塞都市の入口。",
    primaryLandmark: { description: "中央の城門（二つの円塔、落とし格子のある門道、松明と篝火、騎士像）", cells: [[22, 22], [24, 22]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の王の街道" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "外郭の北端、城門の前" },
      exit: { ...exit, passableRequired: true, note: "内側の通りの北の端（市街へ）" },
      exits: [],
      secondaryLandmarks: [{ id: "milestone", ...milestone, note: "街道の里程標と祠" }, { id: "drawbridge", ...bridge, note: "堀に架かる跳ね橋" }, { id: "barbican", ...barbican, note: "バービカンの殺戮地帯" }, { id: "ward", ...ward, note: "外郭の井戸" }, { id: "innerSquare", ...square, note: "内側の通りの噴水広場" }],
      activityZones: [{ id: "barbicanYard", ...near(c, 23, 40) }],
      quietZones: [{ id: "shrineRoad", ...near(c, 19, 60) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "milestone"], ["entry", "drawbridge"], ["drawbridge", "barbican"], ["primaryLandmarkAccess", "ward"], ["primaryLandmarkAccess", "innerSquare"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-drawbridge", from: "entry", to: "drawbridge", waypoints: routes.roadToBridge, purpose: "王の街道を北へ進み堀の跳ね橋へ" }),
      protectedRoute(c, { id: "drawbridge-to-barbican", from: "drawbridge", to: "barbican", waypoints: routes.bridgeToBarbican, purpose: "跳ね橋を渡りバービカンの門へ", narrowIntent: "バービカンの門は狭い開口を意図" }),
      protectedRoute(c, { id: "barbican-to-gate", from: "barbican", to: "primaryLandmarkAccess", waypoints: routes.barbicanToGate, purpose: "バービカンから外郭を抜けて城門の前へ", narrowIntent: "バービカンの門は狭い開口を意図" }),
      protectedRoute(c, { id: "gate-to-square", from: "primaryLandmarkAccess", to: "innerSquare", waypoints: routes.gateToSquare, purpose: "落とし格子の門道を抜けて内側の広場へ", narrowIntent: "門道は2マス幅の部分を意図" }),
      protectedRoute(c, { id: "square-to-exit", from: "innerSquare", to: "exit", waypoints: routes.squareToExit, purpose: "内側の広場から北の通りの端へ", narrowIntent: "北の通りは細い入口を意図" }),
      protectedRoute(c, { id: "gate-to-ward", from: "primaryLandmarkAccess", to: "ward", waypoints: routes.toWard, purpose: "城門の前から外郭の井戸へ", narrowIntent: "井戸の脇は狭い通路を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-08");
  return { c, scene, review, repair, routes };
}

export function gateSource() {
  const { c, scene, review } = designGate();
  return toSource(c, {
    canonicalId: "FM14-08",
    id: "fm14-08",
    name: "城塞都市入口",
    description: "嵐の空の下、王の街道の里程標から跳ね橋、バービカン、外郭を経て、二つの円塔と落とし格子の城門へ。門を抜けると内側の通りが噴水広場へ開く。松明と篝火が橙に燃える。",
    tags: ["fixed-map-200", "fm-14", "western-european", "fortress", "gate", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-ring-fortress",
    package: PACKAGE,
    scene,
    review
  });
}
