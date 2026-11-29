// FM16-02 赤提灯の繁華街 — a night street under strings of red lanterns.
//
// A crowded east-west street enters from the west, widens into a lantern square and
// ends at a small earth-god shrine. The Primary Landmark is the Red Pavilion (紅楼), a
// three-storey restaurant tower of red lacquer, lit lattice and red tiles that closes
// the north side of the square. Shop terraces line the street; three narrow alleys
// cut south to a back lane of night stalls and a steaming noodle yard. Corridor +
// Fragmented + Landmark Chain, compact and very dense, deep violet night.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, eastAsianKit, elevation, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, shopRow, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 44, H = 36;

export function designLanternStreet() {
  const c = new Canvas({ width: W, height: H, seed: 1602 });
  eastAsianKit(c);

  // ================================================================ terrain
  c.fillAll("greyDark");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.6, "greyDarkB");
  // the main street and the square
  c.rect(1, 19, 42, 23, "slab");
  c.paint((x, y) => y >= 19 && y <= 23 && c.noise(x, y, 2, 2) > 0.72, "slabDark");
  c.rect(11, 16, 29, 23, "cobble"); c.rect(13, 17, 27, 22, "brickWarm"); c.rect(15, 18, 25, 21, "slab");
  c.rect(18, 16, 22, 18, "brickRed");                                         // the red carpet of paving up to the door
  // three alleys cut south from the street, a back lane joins them
  for (const x of [9, 20, 31]) c.rect(x, 24, x + 1, 31, "slab");
  c.rect(20, 24, 22, 28, "slab");
  c.rect(3, 29, 41, 33, "slab"); c.paint((x, y) => x >= 3 && x <= 41 && y >= 29 && y <= 33 && c.noise(x + 7, y, 2, 2) > 0.7, "slabDark");
  // the noodle yard (SE) and the shrine (E end of the street)
  c.rect(29, 29, 41, 33, "brickWarm");
  c.rect(37, 17, 42, 24, "cobble"); c.rect(38, 18, 41, 23, "brickRed");

  // --- the Red Pavilion
  const tower = elevation(c, {
    cx: 20, yb: 15, roof: "red", panel: "lit", pillar: "pillar",
    rows: [["pillars", 6], ["pillars", 6], ["roof", 7], ["pillars", 5], ["pillars", 5], ["roof", 6], ["pillars", 4], ["pillars", 4], ["roof", 5], ["roof", 3], ["roof", 1]],
    doorway: { half: 1, rows: 2, floor: "lacquerDark" }
  });
  c.set(20, tower.top - 1, "goldTrim"); c.set(19, tower.top, "goldTrim"); c.set(21, tower.top, "goldTrim");
  // balcony rails: a gold line under each eave
  for (let x = 14; x <= 26; x++) if (c.get(x, 13) === c.tok("pillar") || c.get(x, 13) === c.tok("lit")) c.set(x, 13, "goldTrim");
  // the back of the pavilion: shops fill the rest of the north side
  // --- the shrine: a niche of red wall at the east end of the street
  c.rect(37, 16, 42, 16, "redWall"); c.rect(37, 24, 42, 24, "redWall");
  elevation(c, { cx: 40, yb: 15, roof: "green", panel: "lit", rows: [["brick", 2], ["pillars", 2], ["roof", 3], ["roof", 1]], doorway: { half: 0, rows: 1, floor: "lacquerDark" } });
  // --- south of the street: shop terraces facing the street with alleys between
  const doors = [];
  const blocks = [[1, 8], [11, 18], [22, 30], [33, 42]];
  blocks.forEach(([x0, x1], index) => doors.push(...shopRow(c, { x0, x1, y0: 24, y1: 28, facing: "n", seed: 1623 + index, minWidth: 4, maxWidth: 6, roofs: ["grey", "red", "blue", "green", "greyDark"], walls: ["white", "yellowWall", "white", "whiteShade"] })));
  // restore the alleys that the blocks overwrote
  for (const x of [9, 20, 31]) c.rect(x, 24, x + 1, 28, "slab");
  c.rect(19, 24, 22, 24, "slab");
  // --- north of the street, beside the square: terraced houses facing south (street side)
  const northDoors = [];
  northDoors.push(...shopRow(c, { x0: 1, x1: 12, y0: 12, y1: 18, facing: "s", seed: 1627, minWidth: 5, maxWidth: 6, roofs: ["red", "grey", "blue"], walls: ["white", "yellowWall"] }));
  northDoors.push(...shopRow(c, { x0: 28, x1: 36, y0: 12, y1: 18, facing: "s", seed: 1628, minWidth: 4, maxWidth: 5, roofs: ["blue", "red", "grey"], walls: ["yellowWall", "white"] }));
  // the backstreet terraces behind them, seen as lit facades over the roofs
  shopRow(c, { x0: 1, x1: 12, y0: 4, y1: 11, facing: "s", seed: 1629, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "blue", "grey"], walls: ["whiteShade", "yellowWall"] });
  shopRow(c, { x0: 28, x1: 42, y0: 4, y1: 11, facing: "s", seed: 1630, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "red", "grey"], walls: ["whiteShade", "white"] });
  // the south back wall
  for (let x = 0; x < W; x++) for (let y = 34; y < H; y++) c.set(x, y, "greyDark");
  c.seal("greyDark");

  // ---------------------------------------------------------------- landmark first
  // stone lions and red lanterns frame the door; two red drums and censers on the paving
  placeAll(c, [["guardian", 17, 17], ["guardian", 23, 17], ["lanternRed", 16, 16], ["lanternRed", 24, 16], ["censer", 19, 20], ["censer", 21, 20]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 21), access = near(c, 20, 17), door = near(c, 20, 15), shrine = near(c, 40, 21), noodle = near(c, 36, 31), lane = near(c, 6, 31), square = near(c, 24, 21);
  const routes = {
    toSquare: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    toDoor: routeBetween(c, [access.x, access.y], [door.x, door.y], { wide: 2 }),
    toShrine: routeBetween(c, [access.x, access.y], [shrine.x, shrine.y], { wide: 3 }),
    toNoodle: routeBetween(c, [access.x, access.y], [noodle.x, noodle.y], { wide: 2 }),
    toLane: routeBetween(c, [entry.x, entry.y], [lane.x, lane.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // ---------------------------------------------------------------- dressing
  // the street: lantern posts and potted plants down both edges, stalls in the square
  rowPlace(c, ["lanternRed"], { x0: 3, y0: 19, x1: 10, y1: 19, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: 3, y0: 23, x1: 10, y1: 23, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: 30, y0: 19, x1: 36, y1: 19, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: 30, y0: 23, x1: 36, y1: 23, step: 3 });
  placeAll(c, [["stallRed", 13, 21], ["stallGold", 27, 21], ["stallGreen", 14, 18], ["stallBlue", 26, 18], ["roundTable", 16, 22], ["roundTable", 24, 22], ["bench", 12, 19], ["bench", 28, 19], ["drumRed", 15, 17], ["bell", 25, 17]]);
  // the shrine: altar, offering, two stone lanterns and a gate of stone lions
  placeAll(c, [["altarGold", 40, 18], ["lanternRed", 38, 17], ["lanternRed", 42, 17], ["guardian", 38, 22], ["guardian", 41, 22], ["censer", 40, 20]]);
  // the back lane: night stalls, barrels and carts
  placeAll(c, [["stallRed", 5, 31], ["stallGold", 12, 31], ["stallGreen", 17, 31], ["longTableFish", 25, 31], ["cart", 28, 31], ["barrels", 3, 33], ["crates", 41, 32]]);
  // the noodle yard: tables, hearths and benches
  placeAll(c, [["hearth", 31, 33], ["hearth", 34, 33], ["longTableDish", 33, 30], ["longTableCup", 37, 30], ["benchRed", 33, 31], ["benchRed", 37, 31], ["roundTable", 40, 31], ["chair", 39, 31], ["chair", 41, 31], ["barrels", 36, 33], ["well", 30, 31]]);
  c.scatter(["barrels", "crates", "cart"], { region: (x, y) => y >= 24 && y <= 28 && (x === 9 || x === 10 || x === 20 || x === 21 || x === 31 || x === 32), count: 4, spacing: 4 });
  const repair = c.ensureConnected(() => "greyDark");

  // ================================================================ decoration
  // strings of red lanterns across the street, every third column, and at every door
  for (let x = 2; x <= 42; x += 2) { c.deco("lanternRed", x, 19); c.deco("lanternRed", x, 23); }
  for (let x = 3; x <= 41; x += 3) if (x < 12 || x > 28) c.deco("lanternGold", x, 21);
  // the alleys and the back lane are lit too: a lantern every second row down each alley, posts along the lane
  for (const ax of [9, 20, 31]) for (let y = 25; y <= 30; y += 2) { c.deco("lanternRed", ax, y); c.deco("lanternRed", ax + 1, y + 1); }
  for (let x = 4; x <= 41; x += 3) c.deco("lanternRed", x, 29);
  for (const [x, y, facing] of [...doors, ...northDoors]) {
    const fy = facing === "s" ? y + 1 : y - 1;
    c.deco("lanternRed", x - 1, fy); c.deco("lanternRed", x + 1, fy);
    if ((x * 7 + y) % 3 === 0) c.deco("signRed", x, fy); else if ((x + y) % 2 === 0) c.deco("awning", x, fy);
  }
  placeDecos(c, [["incense", 19, 18], ["incense", 21, 18], ["offering", 20, 17], ["lanternGold", 18, 17], ["lanternGold", 22, 17], ["bannerRed", 16, 18], ["bannerRed", 24, 18], ["crest", 20, 16]]);
  placeDecos(c, [["fruit", 13, 22], ["food", 27, 22], ["pottery", 14, 19], ["cloth", 26, 19], ["dish", 16, 21], ["cup", 24, 21], ["scale", 12, 20], ["goods", 28, 20]]);
  placeDecos(c, [["incense", 40, 19], ["offering", 39, 18], ["candles", 41, 18], ["prayer", 40, 21], ["brazier", 39, 20], ["bowl", 41, 20], ["coin", 40, 19], ["bannerRed", 38, 20]]);
  placeDecos(c, [["steam", 31, 32], ["steam", 34, 32], ["steam", 33, 29], ["dish", 33, 29], ["cup", 37, 29], ["bowl", 38, 30], ["bread", 40, 32], ["food", 34, 31], ["fish", 25, 30], ["firewood", 32, 33], ["bucket", 35, 33], ["brazier", 31, 31]]);
  placeDecos(c, [["fish", 5, 30], ["fruit", 12, 30], ["goods", 17, 30], ["sack", 4, 32], ["basket", 7, 32], ["pot", 8, 30], ["herb", 14, 32], ["cobweb", 9, 25], ["poster", 10, 24], ["graffiti", 21, 25], ["trash", 32, 25]]);
  c.scatterDeco(["leaves", "pebbles", "poster", "drain", "tuft"], { region: (x, y) => y >= 19 && y <= 33, count: 24, spacing: 3, allowOn: s => [c.tok("slab"), c.tok("slabDark"), c.tok("cobble")].includes(s) });

  // ================================================================ lights
  c.light(20.5, 11.5, 9, "#ff9060", 0.85, { flicker: 0.05 });                   // the Red Pavilion
  c.light(20.5, 17.5, 7, "#ffb070", 0.7, { flicker: 0.05 });
  for (let x = 4; x <= 40; x += 6) c.light(x + 0.5, 21.5, 4.6, "#ff7a48", 0.6, { flicker: 0.06 });
  c.light(40.5, 20.5, 4.5, "#ffb060", 0.6, { flicker: 0.05 });                  // the shrine
  c.light(35.5, 31.5, 6, "#ffc070", 0.65, { flicker: 0.06 });                   // the noodle yard
  c.light(10.5, 31.5, 6, "#ff9058", 0.55, { flicker: 0.06 }); c.light(24.5, 31.5, 5, "#ff9058", 0.5, { flicker: 0.06 });
  c.light(9.5, 26.5, 3.4, "#ff8a50", 0.5); c.light(20.5, 26.5, 3.4, "#ff8a50", 0.5); c.light(31.5, 26.5, 3.4, "#ff8a50", 0.5);

  const scene = makeScene({
    id: "fm16-02-lantern-night",
    name: "赤提灯の繁華街 — 紅灯の夜",
    description: "Deep violet night broken by red and amber lantern light; steam, glowing shop fronts and a warm pool in front of the Red Pavilion.",
    palette: { ...BASE_PALETTE, base: "#3a2c3e", secondary: "#7a5a6a", accent: "#e8402a", surface: "#c8b8b0", emissive: "#ffb070", light: "#ffd8a0", leaf: "#4f7a3a", petal: "#f4b4c4" },
    ambientColor: "#8a6a9c",
    ambientIntensity: 0.62,
    fog: { mode: "low-ground", color: "#d8b0c0", opacity: 0.1, speed: 0.025, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#c07088", strength: 0.16 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.5, blur: 2 }, { type: "vignette", strength: 0.5 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "fragmented", "landmark-chain"],
    densityClass: "high",
    themeStatement: "紫の夜に赤提灯が連なる繁華街。西の入口から一本の通りが灯籠の広場へ広がり、北側に三層の紅楼がそびえる。通りの東の端には土地廟、南へ三本の路地が裏の小路と湯気の立つ麺の中庭へ続く。",
    primaryLandmark: { description: "広場の北に立つ三層の紅楼（朱の柱と灯る格子、朱の瓦の三重の庇、金の棟飾り、戸口の前の石獅子と赤い灯籠）", cells: [[14, 4], [26, 15]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "通りの西の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "紅楼の戸口の前、赤い石畳" },
      exit: { ...door, passableRequired: true, note: "紅楼の戸口" },
      exits: [],
      secondaryLandmarks: [{ id: "earthGodShrine", ...shrine, note: "通りの東の端の土地廟" }, { id: "noodleYard", ...noodle, note: "湯気の立つ麺の中庭" }, { id: "backLane", ...lane, note: "夜店の並ぶ裏の小路" }],
      activityZones: [{ id: "lanternSquare", ...square }],
      quietZones: [{ id: "shrineNiche", ...near(c, 41, 19) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "earthGodShrine"], ["primaryLandmarkAccess", "noodleYard"], ["entry", "backLane"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-pavilion", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toSquare, purpose: "西の入口から通りを進み紅楼の前へ" }),
      protectedRoute(c, { id: "pavilion-door", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toDoor, purpose: "赤い石畳を進み紅楼の戸口へ", narrowIntent: "戸口は狭い入口として意図" }),
      protectedRoute(c, { id: "square-to-shrine", from: "primaryLandmarkAccess", to: "earthGodShrine", waypoints: routes.toShrine, purpose: "広場から通りの東の端の土地廟へ" }),
      protectedRoute(c, { id: "square-to-noodles", from: "primaryLandmarkAccess", to: "noodleYard", waypoints: routes.toNoodle, purpose: "路地を南へ下り麺の中庭へ", narrowIntent: "路地は細い道として意図" }),
      protectedRoute(c, { id: "entry-to-lane", from: "entry", to: "backLane", waypoints: routes.toLane, purpose: "入口の近くの路地から裏の小路へ", narrowIntent: "路地は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm16-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-02");
  return { c, scene, review, repair, routes };
}

export function lanternStreetSource() {
  const { c, scene, review } = designLanternStreet();
  return toSource(c, {
    canonicalId: "FM16-02",
    id: "fm16-02",
    name: "赤提灯の繁華街",
    description: "紫の夜に赤提灯が連なる小さな繁華街。西の入口から通りが灯籠の広場に広がり、三層の紅楼がそびえる。三本の路地が夜店の小路と麺の中庭へ続く。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "night-market", "red-lanterns", "pavilion", "alleys"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-jade-canal-city",
    package: PACKAGE,
    scene,
    review
  });
}
