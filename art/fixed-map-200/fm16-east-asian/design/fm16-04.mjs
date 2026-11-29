// FM16-04 皇帝宮殿中庭 — the great court of an imperial palace, at noon.
//
// A strict north-south axis. The visitor enters a forecourt on the south, crosses
// the Golden Water stream by one of five white marble bridges, passes through the
// red Gate of Supreme Harmony and comes out into an enormous brick court framed by
// long yellow-roofed galleries. At the far end, on a three-tier white marble terrace,
// stands the Hall of Supreme Harmony (the Primary Landmark): two storeys of red
// pillars under double imperial-yellow eaves, a marble staircase running straight up
// to the throne in its door; the roof of a second hall shows behind it. Bronze lions,
// censers, a sundial and a grain measure stand in the empty court on purpose.
// Axis + Symmetry + Layered; the sparest, most formal map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, eastAsianKit, elevation, house, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 62, H = 70;
const AX = 31;                         // the imperial axis

// The Hall of Supreme Harmony. Returns the topmost row of the hall.
function throneHall(c, yb) {
  const rows = [
    ["base", 14], ["base", 13], ["base", 12],                  // the three marble terraces
    ["pillars", 10], ["pillars", 10], ["pillars", 10],         // the ground storey
    ["roof", 13], ["roof", 13],                                // lower eaves
    ["pillars", 9], ["pillars", 9],                            // the upper storey
    ["roof", 11], ["roof", 9], ["roof", 6], ["roof", 3]       // upper eaves up to the ridge
  ];
  const hall = elevation(c, { cx: AX, yb, roof: "gold", panel: "lit", rows });
  // the staircase and the throne room: marble steps through the terraces, red carpet inside
  for (let i = 0; i < 3; i++) for (let x = AX - 3; x <= AX + 3; x++) c.set(x, yb - i, "marble");
  for (let i = 3; i < 6; i++) for (let x = AX - 3; x <= AX + 3; x++) c.set(x, yb - i, "carpet");
  // marble balustrades either side of the stairs
  for (let i = 0; i < 3; i++) { c.set(AX - 4, yb - i, "marbleShade"); c.set(AX + 4, yb - i, "marbleShade"); }
  // gold fittings: door studs on the pillar row, ridge ornaments
  for (let x = AX - 10; x <= AX + 10; x += 2) if (c.get(x, yb - 4) === c.tok("pillar")) c.set(x, yb - 4, "goldTrim");
  c.set(AX, hall.top - 1, "goldTrim"); c.set(AX - 1, hall.top, "goldTrim"); c.set(AX + 1, hall.top, "goldTrim");
  for (let x = AX - 13; x <= AX + 13; x += 4) c.set(x, yb - 6, "goldTrim");
  return hall;
}

// The red Gate of Supreme Harmony: a wide gate hall pierced by a five-wide passage.
function gateHall(c, yb) {
  const rows = [["base", 9], ["base", 9], ["pillars", 8], ["pillars", 8], ["roof", 11], ["roof", 11], ["roof", 7], ["roof", 3]];
  const gate = elevation(c, { cx: AX, yb, roof: "gold", panel: "lit", rows, doorway: { half: 2, rows: rows.length, floor: "lacquerDark" } });
  for (let i = 0; i < 2; i++) for (let x = AX - 2; x <= AX + 2; x++) c.set(x, yb - i, "marble");
  for (const row of [2, 3]) for (let x = AX - 2; x <= AX + 2; x++) c.set(x, yb - row, "lacquer");
  for (let x = AX - 2; x <= AX + 2; x++) c.set(x, yb - 4, "goldFloor");                // the gilded lintel drawn over the passage
  for (let x = AX - 2; x <= AX + 2; x++) { c.set(x, yb - 5, "lacquer"); c.set(x, yb - 6, "lacquerDark"); c.set(x, yb - 7, "lacquerDark"); }
  return gate;
}

export function designImperialCourt() {
  const c = new Canvas({ width: W, height: H, seed: 1604 });
  eastAsianKit(c);

  // ================================================================ terrain
  // outside the courts: the palace's other roofs in grey tile, a red wall band right round the courts
  c.fillAll("greyDark");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.58, "greyDarkB");
  c.paint((x, y) => c.noise(x + 20, y + 5, 7, 2) > 0.7, "grey");
  c.paint((x, y) => x < 3 || x > W - 4 || y < 4 || y > H - 5, "redWall");
  c.paint((x, y) => (x < 3 || x > W - 4 || y < 4 || y > H - 5) && c.noise(x, y, 4, 2) > 0.7, "redWallB");
  c.rect(15, 4, 47, 22, "redWall");                                                           // red plaster mass behind the hall
  // --- the great court
  c.rect(10, 23, 51, 47, "brickWarm");
  c.paint((x, y) => x >= 10 && x <= 51 && y >= 23 && y <= 47 && ((x - 10) % 6 === 0 || (y - 23) % 6 === 0), "brick");     // the grid of the imperial paving
  c.rect(AX - 4, 23, AX + 4, 47, "marbleGrey"); c.rect(AX - 3, 23, AX + 3, 47, "marbleWarm"); c.rect(AX - 1, 23, AX + 1, 47, "marble");   // the imperial way
  for (let y = 24; y <= 46; y += 4) c.rect(AX - 4, y, AX + 4, y, "marbleGrey");                                                              // joints of the paving
  // the hall and its terraces
  const hall = throneHall(c, 22);
  // the second hall's roof showing behind the first
  elevation(c, { cx: AX, yb: 9, roof: "gold", panel: "lit", rows: [["roof", 9], ["roof", 7], ["roof", 5], ["roof", 2]] });
  c.set(AX, 5, "goldTrim");
  c.rect(8, 0, 53, 3, "redWall");
  // --- galleries along both sides, with gold roofs and doors onto the court
  house(c, { x0: 3, y0: 22, x1: 9, y1: 46, roof: "gold", wall: "redWall", facing: "e", windows: "lit", door: "doorRed", doorAt: 12, seed: 4 });
  house(c, { x0: 52, y0: 22, x1: 58, y1: 46, roof: "gold", wall: "redWall", facing: "w", windows: "lit", door: "doorRed", doorAt: 12, seed: 5 });
  // gallery frontage: every other cell a pillar so the long facades read as colonnades
  for (let y = 22; y <= 46; y++) { if (y % 2 === 0) { c.set(9, y, "pillar"); c.set(52, y, "pillar"); } }
  // side halls: a pair of pavilions bulging out of the galleries at mid-court
  for (const [x0, x1, facing] of [[3, 12, "e"], [49, 58, "w"]]) house(c, { x0, y0: 30, x1, y1: 38, roof: "gold", wall: "redWall", facing, windows: "lit", door: "doorRed", doorAt: 4, seed: 7 });
  // --- the gate wall and the gate
  c.rect(3, 49, 58, 53, "redWall");
  tileRoof(c, 3, 47, 58, 48, "gold");
  c.rect(3, 54, 58, 54, "marbleGrey");
  const gate = gateHall(c, 53);
  // --- the Golden Water: a bow-shaped stream across the forecourt, five marble bridges
  const stream = curve([[1, 57], [14, 59], [AX, 60.5], [48, 59], [60, 57]], 14);
  c.rect(1, 55, 60, 66, "brickWarm");
  c.paint((x, y) => y >= 55 && y <= 66 && ((x - 1) % 6 === 0 || (y - 55) % 6 === 0), "brick");
  c.stroke(stream, 2.1, "marbleGrey"); c.stroke(stream, 1.5, "deepWaterWall");
  for (const x of [AX, AX - 9, AX + 9, AX - 19, AX + 19]) { const wide = x === AX ? 2 : 1; c.rect(x - wide, 56, x + wide, 63, "marble"); c.rect(x - wide, 56, x - wide, 63, "marbleGrey"); c.rect(x + wide, 56, x + wide, 63, "marbleGrey"); c.rect(x - wide + 1, 56, x + wide - 1, 63, "marbleWarm"); }
  // --- the south wall of the forecourt with its small shut gate
  for (let x = 0; x < W; x++) for (let y = 66; y < H; y++) c.set(x, y, (x + y) % 4 === 0 ? "redWallB" : "redWall");
  elevation(c, { cx: AX, yb: 69, roof: "gold", panel: "lit", rows: [["base", 6], ["pillars", 5], ["roof", 7], ["roof", 4]] });
  for (let x = AX - 2; x <= AX + 2; x++) c.set(x, 69, x === AX ? "goldTrim" : "doorRed");
  c.seal("redWall");

  // ---------------------------------------------------------------- landmark first
  // the throne and its guardians; bronze lions and censers on the terrace foot
  placeAll(c, [["throne", AX, 17], ["censer", AX - 5, 24], ["censer", AX + 5, 24], ["guardianGold", AX - 6, 25], ["guardianGold", AX + 6, 25], ["columnGold", AX - 3, 18], ["columnGold", AX + 3, 18]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 63), bridge = near(c, AX, 58), gatePassage = near(c, AX, 50), access = near(c, AX, 25), throne = near(c, AX, 19), sundial = near(c, 16, 33), measure = near(c, 46, 33), corner = near(c, 56, 62);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [bridge.x, bridge.y], { wide: 3 }),
    toGate: routeBetween(c, [bridge.x, bridge.y], [gatePassage.x, gatePassage.y], { wide: 3 }),
    toCourt: routeBetween(c, [gatePassage.x, gatePassage.y], [access.x, access.y], { wide: 3 }),
    toThrone: routeBetween(c, [access.x, access.y], [throne.x, throne.y], { wide: 3 }),
    toSundial: routeBetween(c, [access.x, access.y], [sundial.x, sundial.y], { wide: 2 }),
    toMeasure: routeBetween(c, [access.x, access.y], [measure.x, measure.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the court: bronze cranes and tortoises (guardians), censers, a sundial and a grain measure, in strict symmetry
  placeAll(c, [["astrolabe", 16, 33], ["astrolabe", 46, 33], ["censer", 21, 28], ["censer", 41, 28], ["censer", 21, 40], ["censer", 41, 40], ["guardianGold", 24, 36], ["guardianGold", 38, 36], ["guardianGold", 24, 26], ["guardianGold", 38, 26]]);
  // the gate: lions at the passage, banners of the court
  placeAll(c, [["guardian", AX - 5, 46], ["guardian", AX + 5, 46], ["columnRed", AX - 7, 46], ["columnRed", AX + 7, 46]]);
  // the forecourt: lions at the central bridge, trees along the walls, stone lanterns
  placeAll(c, [["guardianGold", AX - 4, 56], ["guardianGold", AX + 4, 56], ["guardianGold", AX - 4, 63], ["guardianGold", AX + 4, 63]]);
  rowPlace(c, ["pine", "ginkgo"], { x0: 4, y0: 61, x1: 4, y1: 65, step: 2 });
  rowPlace(c, ["ginkgo", "pine"], { x0: 57, y0: 61, x1: 57, y1: 65, step: 2 });
  rowPlace(c, ["pine", "ginkgo", "pine"], { x0: 10, y0: 56, x1: 10, y1: 56, step: 1 });
  rowPlace(c, ["lanternGlow"], { x0: 8, y0: 55, x1: 54, y1: 55, step: 6 });
  rowPlace(c, ["lanternGlow"], { x0: 10, y0: 65, x1: 52, y1: 65, step: 6 });
  // lined stone lanterns and bronze vessels along the galleries' feet
  rowPlace(c, ["censer"], { x0: 11, y0: 24, x1: 11, y1: 46, step: 11 });
  rowPlace(c, ["censer"], { x0: 50, y0: 24, x1: 50, y1: 46, step: 11 });
  rowPlace(c, ["columnMarble"], { x0: 13, y0: 23, x1: 48, y1: 23, step: 5 });
  placeAll(c, [["drumRed", AX - 9, 25], ["bell", AX + 9, 25], ["bonsai", 12, 27], ["bonsai", 49, 27], ["bonsai", 12, 44], ["bonsai", 49, 44], ["taihuPale", 8, 62], ["taihuPale", 53, 62], ["bench", 12, 62], ["bench", 49, 62]]);
  const repair = c.ensureConnected(() => "redWall");

  // ================================================================ decoration
  placeDecos(c, [["incense", AX - 5, 25], ["incense", AX + 5, 25], ["goldSpark", AX - 2, 24], ["goldSpark", AX + 2, 24], ["offering", AX, 23], ["goldCrest", AX, 18], ["bannerYellow", AX - 6, 23], ["bannerYellow", AX + 6, 23], ["lanternGold", AX - 3, 23], ["lanternGold", AX + 3, 23], ["candles", AX - 2, 19], ["candles", AX + 2, 19], ["rug", AX, 19]]);
  // banners along both galleries, regular as a drill
  for (let y = 25; y <= 45; y += 5) { c.deco("bannerYellow", 10, y); c.deco("bannerYellow", 51, y); }
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: 10, y0: 26, x1: 10, y1: 44, step: 6 });
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: 51, y0: 26, x1: 51, y1: 44, step: 6 });
  placeDecos(c, [["scroll", 15, 34], ["book", 17, 32], ["sun", 16, 34], ["moon", 46, 34], ["scale", 45, 32], ["coin", 47, 32]]);
  // the court's paving carries a few worn marks only: nothing is scattered over the imperial way
  c.scatterDeco(["pebbles", "leaves", "tuft"], { region: (x, y) => y >= 23 && y <= 47 && (x < 26 || x > 36), count: 14, spacing: 4, allowOn: s => [c.tok("brickWarm"), c.tok("brick")].includes(s) });
  // the forecourt: lilies in the stream's marble edge, flowers by the walls
  placeDecos(c, [["lotus", AX - 4, 60], ["waterLily", AX + 4, 60]]);
  c.scatterDeco(["flower", "tulip", "daisy", "herb", "bonsai"], { region: (x, y) => y >= 56 && y <= 65 && (x < 10 || x > 52), count: 18, spacing: 2.2, allowOn: s => [c.tok("brickWarm"), c.tok("marbleGrey")].includes(s) });

  // ================================================================ lights
  c.light(AX + 0.5, 16.5, 9, "#fff0b0", 0.7);                                     // the hall, lit by the sun
  c.light(AX + 0.5, 19.5, 4, "#ffd890", 0.6, { flicker: 0.03 });                 // the throne
  c.light(AX + 0.5, 33.5, 14, "#fff4d0", 0.4);                                    // sunlight in the court
  for (const [x, y] of [[21.5, 28.5], [41.5, 28.5], [21.5, 40.5], [41.5, 40.5], [AX - 4.5, 24.5], [AX + 5.5, 24.5]]) c.light(x, y, 4, "#ffd890", 0.5, { flicker: 0.03 });
  c.light(AX + 0.5, 50.5, 6, "#ffe0a0", 0.55);                                    // the gate
  c.light(AX + 0.5, 59.5, 8, "#dcf6ec", 0.5);                                     // the stream
  c.light(AX + 0.5, 64.5, 5, "#ffe0a0", 0.45);

  const scene = makeScene({
    id: "fm16-04-imperial-noon",
    name: "皇帝宮殿中庭 — 正午の大廷",
    description: "High clear noon on white marble and imperial yellow: the great court is bright and almost shadowless, the red walls and gold roofs saturated, a faint warm bloom on the throne hall.",
    palette: { ...BASE_PALETTE, base: "#6a4838", secondary: "#c8a070", accent: "#e8402a", surface: "#f0e8d8", emissive: "#ffe8a0", light: "#fff4d0", leaf: "#4f8a3a", petal: "#f4d8e0" },
    ambientColor: "#fff2d8",
    ambientIntensity: 1.0,
    fog: { mode: "low-ground", color: "#fff0d8", opacity: 0.04, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ffd890", strength: 0.08 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.3, blur: 1.6 }, { type: "vignette", strength: 0.26 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "layered"],
    densityClass: "low",
    themeStatement: "正午の皇帝宮殿の大庭。南の前庭から金水河の五つの白い橋を渡り、赤い門を抜けると、黄色い瑠璃瓦の回廊に囲まれた広大な煉瓦の庭が開ける。突き当たりの三段の白大理石の基壇の上に太和殿が立ち、階段が玉座まで一直線に伸びる。青銅の獅子、香炉、日晷と嘉量が左右対称に置かれる。",
    primaryLandmark: { description: "三段の白大理石の基壇に立つ太和殿（朱の柱、二重の黄金色の瑠璃瓦の庇、階段の先の玉座、背後に覗く中和殿の屋根、足元の青銅の獅子と香炉）", cells: [[17, 6], [45, 22]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の前庭、金水河の手前" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "太和殿の基壇の階段の下、大庭の北端" },
      exit: { ...throne, passableRequired: true, note: "玉座の間の戸口の赤い絨毯の上" },
      exits: [],
      secondaryLandmarks: [{ id: "goldenWaterBridge", ...bridge, note: "金水河の中央の白い橋" }, { id: "harmonyGate", ...gatePassage, note: "赤い太和門の通路" }, { id: "sundial", ...sundial, note: "日晷" }, { id: "grainMeasure", ...measure, note: "嘉量" }],
      activityZones: [{ id: "greatCourt", ...near(c, AX, 36) }],
      quietZones: [{ id: "forecourtCorner", ...corner }]
    },
    requiredConnections: [["entry", "goldenWaterBridge"], ["goldenWaterBridge", "harmonyGate"], ["harmonyGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "sundial"], ["primaryLandmarkAccess", "grainMeasure"]],
    protectedRoutes: [
      protectedRoute(c, { id: "forecourt-to-bridge", from: "entry", to: "goldenWaterBridge", waypoints: routes.toBridge, purpose: "前庭から金水河の中央の橋へ" }),
      protectedRoute(c, { id: "bridge-to-gate", from: "goldenWaterBridge", to: "harmonyGate", waypoints: routes.toGate, purpose: "橋を渡り太和門へ" }),
      protectedRoute(c, { id: "gate-to-court", from: "harmonyGate", to: "primaryLandmarkAccess", waypoints: routes.toCourt, purpose: "門の通路から大庭を北へ、太和殿の基壇の下へ" }),
      protectedRoute(c, { id: "court-to-throne", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toThrone, purpose: "白大理石の階段を上り玉座の間の戸口へ" }),
      protectedRoute(c, { id: "court-to-sundial", from: "primaryLandmarkAccess", to: "sundial", waypoints: routes.toSundial, purpose: "大庭の西の日晷へ" }),
      protectedRoute(c, { id: "court-to-measure", from: "primaryLandmarkAccess", to: "grainMeasure", waypoints: routes.toMeasure, purpose: "大庭の東の嘉量へ" })
    ],
    visualSelfQa: SELF_QA["fm16-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-04");
  return { c, scene, review, repair, routes };
}

export function imperialCourtSource() {
  const { c, scene, review } = designImperialCourt();
  return toSource(c, {
    canonicalId: "FM16-04",
    id: "fm16-04",
    name: "皇帝宮殿中庭",
    description: "正午の皇帝宮殿の大庭。金水河の五つの白い橋と赤い門を抜けると、黄色い瑠璃瓦の回廊に囲まれた広大な煉瓦の庭が開け、白大理石の基壇の上に太和殿が立つ。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "imperial-palace", "throne-hall", "marble-terrace", "symmetry"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-dragon-gate-court",
    package: PACKAGE,
    scene,
    review
  });
}
