// FM16-01 中華城郭都市 — a walled Chinese city seen from its main crossing.
//
// A thick grey-brick wall closes the city on all four sides, with watchtowers at the
// corners and the south gate shut for the evening. From the gate a seven-wide
// avenue runs north to the crossing, where the Drum Tower (the Primary Landmark: a
// brick platform with a vaulted door, two storeys of red pillars and lit windows
// under green glazed double eaves and a gold ridge) rises over a ring road. Four
// quarters hang off the crossing: the yamen with its drum and stone lions (NW), a
// scholar's garden with a plum pond (NE), courtyard houses (SW) and a lantern market
// (SE). Hub + Axis + Layered, high density.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, eastAsianKit, elevation, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, shopRow, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 60, H = 50;
const AX = 29;                         // the main axis

// A corner watchtower: brick base, a lit pillared storey and blue triple eaves.
function watchtower(c, cx, yb, north) {
  const rows = north
    ? [["brick", 3], ["brick", 3], ["pillars", 2], ["roof", 4], ["roof", 3], ["roof", 1]]
    : [["brick", 3], ["brick", 3], ["pillars", 2], ["roof", 4], ["roof", 2]];
  elevation(c, { cx, yb, roof: "blue", panel: "lit", rows });
  c.set(cx, yb - rows.length, "goldTrim");
}

// The Drum Tower in front elevation. The vaulted door at the foot is a real passage.
function drumTower(c, cx, yb) {
  const rows = [["brick", 8], ["brick", 8], ["brick", 8], ["brick", 8], ["pillars", 7], ["pillars", 7], ["roof", 9], ["roof", 9], ["pillars", 5], ["pillars", 5], ["roof", 7], ["roof", 6], ["roof", 4], ["roof", 2]];
  const tower = elevation(c, { cx, yb, roof: "green", panel: "lit", rows, doorway: { half: 1, rows: 3, floor: "lacquerDark" } });
  // gold ridge ornaments and the eave beads
  c.set(cx, tower.top - 1, "goldTrim"); c.set(cx - 1, tower.top, "goldTrim"); c.set(cx + 1, tower.top, "goldTrim");
  for (let x = cx - 9; x <= cx + 9; x += 2) { if (c.get(x, yb - 6) === c.tok("greenB") || c.get(x, yb - 6) === c.tok("green")) c.set(x, yb - 6, "goldTrim"); }
  // the vault: a bright keystone row over the door
  for (let x = cx - 1; x <= cx + 1; x++) c.set(x, yb - 3, "lacquerBlack");
  c.set(cx, yb - 4, "goldTrim");
  return tower;
}

export function designWalledCity() {
  const c = new Canvas({ width: W, height: H, seed: 1601 });
  eastAsianKit(c);

  // ================================================================ terrain
  c.fillAll("brickWall");
  // the interior ground
  c.rect(3, 4, 56, 45, "slab");
  c.paint((x, y) => x >= 3 && x <= 56 && y >= 4 && y <= 45 && c.noise(x, y, 3, 2) > 0.74, "slabDark");
  c.paint((x, y) => x >= 3 && x <= 56 && y >= 4 && y <= 45 && c.noise(x + 40, y, 5, 2) > 0.8, "cobble");
  // the city wall: three rows of brick, a darker battlement row on the very edge
  for (let x = 0; x < W; x++) for (const y of [0, 1, 2, 3]) c.set(x, y, y === 0 ? "battlement" : (x + y) % 4 === 0 ? "cityWallDark" : "cityWall");
  for (let x = 0; x < W; x++) for (const y of [46, 47, 48, 49]) c.set(x, y, y === 49 ? "battlement" : (x + y) % 4 === 0 ? "cityWallDark" : "cityWall");
  for (let y = 0; y < H; y++) for (const x of [0, 1, 2, 57, 58, 59]) c.set(x, y, x === 0 || x === 59 ? "battlement" : (x + y) % 4 === 0 ? "cityWallDark" : "cityWall");
  // crenellations along the inner crest of the north wall
  for (let x = 4; x <= 55; x += 2) c.set(x, 3, "battlement");

  // --- avenues: the N-S axis, the E-W avenue, the ring road round the tower
  c.rect(AX - 3, 4, AX + 3, 45, "slab"); c.rect(AX - 1, 4, AX + 1, 45, "brickWarm");        // paved axis with a warm centre strip
  c.rect(3, 24, 56, 28, "slab"); c.rect(3, 26, 56, 26, "brickWarm");
  c.rect(16, 4, 42, 28, "slab");                                                              // the ring road and plaza
  // the ring: leave the tower platform footprint; it is painted over by the tower itself
  c.rect(20, 7, 38, 23, "slab");
  c.rect(AX - 5, 22, AX + 5, 23, "marble");                                                   // the marble forecourt in front of the tower
  c.rect(AX - 2, 22, AX + 2, 23, "marbleWarm");
  // ring road paving: brick border
  for (let x = 16; x <= 42; x++) { c.set(x, 4, "brickWarm"); c.set(x, 28, "brickWarm"); }
  // --- the tower
  const tower = drumTower(c, AX, 21);
  // marble steps in front of the door
  c.rect(AX - 3, 22, AX + 3, 22, "marble");

  // --- corner watchtowers (the wall rises into them)
  watchtower(c, 4, 8, true); watchtower(c, 55, 8, true);
  watchtower(c, 4, 49, false); watchtower(c, 55, 49, false);
  // --- the south gate: shut for the evening. Two towers and a red-lacquered double door.
  elevation(c, { cx: 21, yb: 49, roof: "grey", panel: "lit", rows: [["brick", 3], ["brick", 3], ["brick", 3], ["pillars", 2], ["roof", 4], ["roof", 3], ["roof", 1]] });
  elevation(c, { cx: 37, yb: 49, roof: "grey", panel: "lit", rows: [["brick", 3], ["brick", 3], ["brick", 3], ["pillars", 2], ["roof", 4], ["roof", 3], ["roof", 1]] });
    for (let y = 46; y <= 49; y++) for (let x = AX - 3; x <= AX + 3; x++) c.set(x, y, y === 46 ? "goldTrim" : (x - AX) % 2 === 0 ? "doorRed" : "pillarDark");
  for (let x = AX - 3; x <= AX + 3; x++) c.set(x, 46, "lacquerBlack");
  c.set(AX, 47, "goldTrim"); c.set(AX, 48, "goldTrim");

  // --- NW: the yamen. A red-walled yard, gate on the east face, hall at the back
  c.rect(4, 9, 15, 22, "redWall");
  c.rect(5, 10, 14, 21, "brick");
  elevation(c, { cx: 9, yb: 15, roof: "blue", panel: "lit", rows: [["base", 4], ["pillars", 4], ["roof", 5], ["roof", 4], ["roof", 2]], doorway: { half: 1, rows: 2, floor: "lacquerDark" } });
  c.rect(15, 14, 15, 16, "slab"); c.rect(15, 13, 15, 13, "doorRed"); c.rect(15, 17, 15, 17, "doorRed"); // the gate in the east wall
  c.rect(6, 16, 13, 20, "marbleGrey");
  c.rect(7, 17, 12, 20, "brick");
  // --- NE: the scholar's garden: white walls, a plum pond, a small pavilion
  c.rect(43, 9, 55, 22, "white");
  c.rect(44, 10, 54, 21, "grassPale");
  c.paint((x, y) => x >= 44 && x <= 54 && y >= 10 && y <= 21 && c.noise(x, y, 3, 2) > 0.55, "grass");
  c.ellipse(47, 17, 3.8, 3, "lotusWater"); c.ellipse(47, 17, 2.2, 1.6, "deepWater");
  c.stroke([[43, 14], [48, 14], [52, 15]], 0.8, "slab", { seed: 3 });
  c.rect(43, 13, 43, 15, "slab");                                                             // the garden gate (west)
  c.rect(43, 12, 43, 12, "doorRed"); c.rect(43, 16, 43, 16, "doorRed");
  tileRoof(c, 50, 10, 54, 12, "green");
  for (let x = 50; x <= 54; x++) c.set(x, 13, (x - 50) % 2 === 0 ? "pillar" : "lit");
  c.rect(51, 14, 53, 14, "wood");
  // --- SW: courtyard houses along two lanes
  const doorsSW = [
    ...shopRow(c, { x0: 4, x1: 24, y0: 29, y1: 33, facing: "n", seed: 1611, roofs: ["grey", "grey", "greyDark"], walls: ["white", "white", "whiteShade"] }),
    ...shopRow(c, { x0: 4, x1: 24, y0: 38, y1: 42, facing: "s", seed: 1612, roofs: ["grey", "greyDark", "grey"], walls: ["white", "whiteShade", "white"] })
  ];
  c.rect(4, 34, 24, 37, "slab"); c.rect(4, 35, 24, 36, "slabMoss");                          // the inner lane
  c.rect(4, 43, 24, 45, "slab");
  // --- SE: the lantern market. Shops on the north and east, stalls in a plaza
  const doorsSE = [
    ...shopRow(c, { x0: 34, x1: 55, y0: 29, y1: 33, facing: "n", seed: 1613, roofs: ["red", "grey", "blue", "red"], walls: ["yellowWall", "white", "white"] }),
    ...shopRow(c, { x0: 34, x1: 55, y0: 39, y1: 43, facing: "s", seed: 1614, roofs: ["green", "grey", "red", "blue"], walls: ["white", "yellowWall", "white"] })
  ];
  c.rect(34, 34, 55, 38, "brickWarm"); c.paint((x, y) => x >= 34 && x <= 55 && y >= 34 && y <= 38 && c.noise(x, y, 2, 2) > 0.7, "cobble");
  c.rect(34, 44, 55, 45, "slab");
  c.seal("cityWall");

  // ---------------------------------------------------------------- landmark first
  // stone lions and bronze vats at the foot of the tower
  placeAll(c, [["guardian", AX - 5, 24], ["guardian", AX + 5, 24], ["censer", AX - 3, 24], ["censer", AX + 3, 24], ["drumRed", AX - 8, 23], ["bell", AX + 8, 23]]);
  placeAll(c, [["columnMarble", AX - 5, 22], ["columnMarble", AX + 5, 22]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 44), access = near(c, AX, 23), door = near(c, AX, 19), yamen = near(c, 15, 15), garden = near(c, 43, 14), market = near(c, 35, 36), lane = near(c, 24, 35), pond = near(c, 47, 20);
  const routes = {
    toTower: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    toDoor: routeBetween(c, [access.x, access.y], [door.x, door.y], { wide: 2 }),
    toYamen: routeBetween(c, [access.x, access.y], [yamen.x, yamen.y], { wide: 2 }),
    toGarden: routeBetween(c, [access.x, access.y], [garden.x, garden.y], { wide: 2 }),
    toMarket: routeBetween(c, [entry.x, entry.y], [market.x, market.y], { wide: 2 }),
    toLane: routeBetween(c, [entry.x, entry.y], [lane.x, lane.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // avenue: red lanterns on stone posts both sides, a paifang-free axis
  rowPlace(c, ["lanternRed"], { x0: AX - 4, y0: 44, x1: AX - 4, y1: 30, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: AX + 4, y0: 44, x1: AX + 4, y1: 30, step: 3 });
  // the ring: willows and benches before the quarters
  placeAll(c, [["willow", 17, 5], ["willow", 40, 5], ["pine", 17, 8], ["pine", 40, 8], ["willow", 17, 21], ["willow", 40, 21], ["monument", 18, 12], ["monument", 41, 12], ["bench", 18, 18], ["bench", 41, 18], ["bonsai", 19, 24], ["bonsai", 39, 24], ["lanternRed", 19, 9], ["lanternRed", 39, 9], ["lanternRed", 19, 15], ["lanternRed", 39, 15], ["lanternRed", 19, 21], ["lanternRed", 39, 21]]);
  rowPlace(c, ["lanternRed"], { x0: 19, y0: 28, x1: 3, y1: 28, step: 4 });
  rowPlace(c, ["lanternRed"], { x0: 39, y0: 28, x1: 55, y1: 28, step: 4 });
  placeAll(c, [["standingStone", 22, 6], ["standingStone", 36, 6]]);
  // the yamen: lions at the gate, the great drum, flag poles, hall furniture
  placeAll(c, [["guardian", 16, 13], ["guardian", 16, 17], ["drumRed", 14, 15], ["columnRed", 6, 18], ["columnRed", 12, 18], ["weaponRack", 6, 20], ["weaponRack", 13, 20], ["throne", 9, 14], ["armor", 6, 16], ["armor", 12, 16]]);
  // the garden: plum trees, scholar rocks, a table for tea by the pond
  placeAll(c, [["plum", 45, 11], ["plum", 47, 12], ["plum", 45, 19], ["plum", 53, 19], ["taihu", 46, 14], ["taihuPale", 52, 17], ["taihu", 51, 20], ["lowTableTea", 52, 15], ["bonsai", 45, 16], ["bonsai", 53, 15], ["bench", 48, 21]]);
  // courtyard houses: wells, a persimmon in each yard, carts, barrels
  placeAll(c, [["well", 12, 36], ["camphor", 6, 35], ["osmanthus", 20, 36], ["cart", 9, 44], ["barrels", 16, 44], ["crates", 22, 44], ["benchRed", 14, 35]]);
  // the market: stalls in two rows with a teahouse table, tea stands and carts
  placeAll(c, [["stallRed", 36, 35], ["stallGold", 40, 35], ["stallGreen", 44, 35], ["stallBlue", 48, 35], ["stallRed", 52, 35], ["longTableFruit", 38, 37], ["longTablePottery", 42, 37], ["longTableCloth", 46, 37], ["longTableDish", 50, 37], ["cart", 54, 36], ["teaStand", 35, 44], ["barrels", 55, 44], ["bench", 45, 44]]);
  c.scatter(["barrels", "crates", "cart"], { region: (x, y) => (x < 25 || x > 33) && y >= 44 && y <= 45, count: 6, spacing: 4 });
  const repair = c.ensureConnected(() => "cityWall");

  // ================================================================ decoration
  // lanterns at every door, signs over shops, banners at the yamen and the tower
  const doors = [...doorsSW, ...doorsSE];
  for (const [x, y, facing] of doors) {
    const fy = facing === "s" ? y + 1 : y - 1;
    c.deco("lanternRed", x - 1, fy); c.deco("lanternRed", x + 1, fy);
  }
  placeDecos(c, [["bannerRed", 5, 17], ["bannerRed", 14, 20], ["signRed", 15, 15], ["crest", 9, 16], ["candles", 8, 15], ["scroll", 10, 15], ["books", 7, 17], ["bannerYellow", 6, 21]]);
  placeDecos(c, [["incense", AX - 3, 25], ["incense", AX + 3, 25], ["offering", AX, 24], ["bannerYellow", AX - 7, 22], ["bannerYellow", AX + 7, 22], ["lanternGold", AX - 2, 23], ["lanternGold", AX + 2, 23], ["crest", AX, 24]]);
  placeDecos(c, [["lotus", 46, 17], ["lotus", 48, 18], ["waterLily", 47, 17], ["lilyPad", 45, 17], ["lilyPad", 49, 17], ["flower", 46, 11], ["daisy", 54, 18], ["pot", 44, 12], ["book", 52, 14], ["cup", 53, 14], ["herb", 54, 15]]);
  placeDecos(c, [["fruit", 36, 36], ["food", 40, 36], ["pottery", 44, 36], ["cloth", 48, 36], ["goods", 52, 36], ["fish", 38, 38], ["bread", 42, 38], ["basket", 46, 38], ["sack", 50, 38], ["coin", 54, 38], ["scale", 40, 38], ["awning", 36, 34], ["awning", 44, 34], ["awning", 52, 34]]);
  placeDecos(c, [["pot", 6, 36], ["herb", 8, 35], ["bucket", 11, 36], ["broom", 18, 35], ["firewood", 22, 35], ["basket", 5, 36], ["tuft", 10, 36], ["futon", 20, 34], ["herb", 16, 36]]);
  c.scatterDeco(["tuft", "leaves", "pebbles", "tall", "mossPatch"], { region: (x, y) => (x >= 4 && x <= 15 && y >= 34 && y <= 36) || (x >= 44 && x <= 54 && y >= 10 && y <= 21), count: 40, spacing: 2, allowOn: (s) => [c.tok("slabMoss"), c.tok("grass"), c.tok("grassPale"), c.tok("slab")].includes(s) });
  c.scatterDeco(["leaves", "pebbles", "wild", "tuft"], { region: (x, y) => (x <= 18 || x >= 41) && y >= 24 && y <= 28, count: 14, spacing: 3 });

  // ================================================================ lights
  c.light(AX + 0.5, 17.5, 9, "#ffe0a0", 0.7);                                // the tower, windows lit
  c.light(AX + 0.5, 13.5, 6, "#ffd890", 0.6, { flicker: 0.04 });
  c.light(AX + 0.5, 24.5, 6, "#ffd8a0", 0.5);
  for (const [x, y] of [[AX - 3.5, 44.5], [AX + 4.5, 44.5], [AX - 3.5, 36.5], [AX + 4.5, 36.5], [AX - 3.5, 30.5], [AX + 4.5, 30.5]]) c.light(x, y, 3.4, "#ff9a58", 0.5, { flicker: 0.06 });
  c.light(15.5, 15.5, 4.2, "#ffc878", 0.55, { flicker: 0.05 }); c.light(9.5, 14.5, 3.4, "#ffd890", 0.45);                // the yamen gate
  c.light(47.5, 17.5, 5, "#c8f0e0", 0.45);                                      // the garden pond
  c.light(45.5, 35.5, 8, "#ff9a58", 0.6, { flicker: 0.06 });                    // the lantern market
  c.light(12.5, 35.5, 6, "#ffd890", 0.45);                                      // the courtyard lane
  c.light(21.5, 44.5, 3, "#ffd890", 0.4); c.light(37.5, 44.5, 3, "#ffd890", 0.4);
  c.light(4.5, 6.5, 3, "#ffd890", 0.4); c.light(55.5, 6.5, 3, "#ffd890", 0.4);

  const scene = makeScene({
    id: "fm16-01-city-afternoon",
    name: "中華城郭都市 — 午後の城内",
    description: "Warm late-afternoon light on grey brick and blue-grey flagstones; the Drum Tower's windows glow and the first red lanterns are lit along the axis.",
    palette: { ...BASE_PALETTE, base: "#4a5060", secondary: "#8a8f9e", accent: "#d8402a", surface: "#d0ccc0", emissive: "#ffd890", light: "#ffe8b0", leaf: "#4f8a3a", petal: "#f4c4d4" },
    ambientColor: "#ffe6c4",
    ambientIntensity: 0.94,
    fog: { mode: "low-ground", color: "#f0e0c0", opacity: 0.06, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#ffc88a", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.3, blur: 1.8 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "axis", "layered"],
    densityClass: "high",
    themeStatement: "午後の城郭都市。灰色の煉瓦の城壁が四方を囲み、四隅に角楼、南の城門は閉じている。城門から七マス幅の大路が北へ伸び、十字路にそびえる鼓楼へ至る。環状の道に面して、衙門、書院の庭、四合院の小路、紅灯籠の市が四つの街区を作る。",
    primaryLandmark: { description: "十字路の鼓楼（煉瓦の台座と穹窿の戸口、朱の柱と灯る窓の二層、緑の瑠璃瓦の重檐と金の棟飾り、足元の石獅子と青銅の香炉）", cells: [[21, 7], [37, 21]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の城門の内側、大路の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "鼓楼の前の大理石の前庭" },
      exit: { ...door, passableRequired: true, note: "鼓楼の穹窿の戸口" },
      exits: [],
      secondaryLandmarks: [{ id: "yamenGate", ...yamen, note: "衙門の門と石獅子" }, { id: "scholarGarden", ...garden, note: "書院の庭の門" }, { id: "lanternMarket", ...market, note: "紅灯籠の市" }, { id: "courtyardLane", ...lane, note: "四合院の小路と井戸" }],
      activityZones: [{ id: "crossing", ...near(c, 26, 26) }, { id: "pondSide", ...pond }],
      quietZones: [{ id: "innerLane", ...near(c, 8, 35) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "yamenGate"], ["primaryLandmarkAccess", "scholarGarden"], ["entry", "lanternMarket"], ["entry", "courtyardLane"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-tower", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toTower, purpose: "南門の内側から大路を北へ、鼓楼の前庭へ" }),
      protectedRoute(c, { id: "forecourt-to-door", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toDoor, purpose: "前庭から階段を上り鼓楼の戸口へ", narrowIntent: "戸口は三マス幅の狭い入口として意図" }),
      protectedRoute(c, { id: "forecourt-to-yamen", from: "primaryLandmarkAccess", to: "yamenGate", waypoints: routes.toYamen, purpose: "環状路から衙門の門へ" }),
      protectedRoute(c, { id: "forecourt-to-garden", from: "primaryLandmarkAccess", to: "scholarGarden", waypoints: routes.toGarden, purpose: "環状路から書院の庭の門へ" }),
      protectedRoute(c, { id: "gate-to-market", from: "entry", to: "lanternMarket", waypoints: routes.toMarket, purpose: "大路から紅灯籠の市へ" }),
      protectedRoute(c, { id: "gate-to-lane", from: "entry", to: "courtyardLane", waypoints: routes.toLane, purpose: "大路から四合院の小路へ" })
    ],
    visualSelfQa: SELF_QA["fm16-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-01");
  return { c, scene, review, repair, routes };
}

export function walledCitySource() {
  const { c, scene, review } = designWalledCity();
  return toSource(c, {
    canonicalId: "FM16-01",
    id: "fm16-01",
    name: "中華城郭都市",
    description: "灰色の煉瓦の城壁に囲まれた城郭都市。南門から大路が十字路の鼓楼へ伸び、衙門・書院の庭・四合院・紅灯籠の市が四つの街区を作る。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "walled-city", "drum-tower", "avenue", "lanterns"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-pavilion-rings",
    package: PACKAGE,
    scene,
    review
  });
}
