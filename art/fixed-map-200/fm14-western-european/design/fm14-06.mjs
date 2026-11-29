// FM14-06 石造りの酒場 — the Stone Tavern, a vaulted cellar taproom at night.
//
// The smallest and densest map of the pack: a thick-walled stone tavern entered
// down a short vestibule. The taproom's red carpet runner leads to the great
// stone hearth — the Primary Landmark — flanked by settles, armour and the
// firelight that is the strongest light in the room. An L-shaped bar with a wall
// of casks, three curtained booths in the east wall, a bard's dais in the west, a
// kitchen annex and a barrel cellar make five distinct rooms (Corridor + Hub).
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, westernKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 38, H = 30;

export function designTavern() {
  const c = new Canvas({ width: W, height: H, seed: 1406 });
  westernKit(c);

  // ================================================================ terrain
  c.fillAll("stone");
  // Masonry texture: lighter stones laid in the thick walls.
  c.paint((x, y) => c.noise(x, y, 1.8, 1) > 0.62, "stoneWarm");
  // Taproom: an irregular plan with notched corners.
  c.rect(6, 8, 25, 20, "wood");
  c.rect(5, 10, 5, 18, "wood");
  c.rect(26, 11, 26, 18, "wood");
  for (const [x, y] of [[6, 8], [25, 8], [6, 20], [25, 20]]) c.set(x, y, "stone");
  c.paint((x, y) => x >= 6 && x <= 25 && y >= 8 && y <= 20 && c.noise(x, y, 2.2, 2) > 0.74, "woodDark");
  // Vestibule and the street door.
  c.rect(14, 21, 17, 27, "plasterFloor");
  c.rect(14, 21, 17, 22, "wood");
  c.rect(15, 28, 16, 28, "door");
  // The carpet runner from the door to the hearth.
  c.rect(15, 9, 16, 27, "carpet");
  // Hearth wall: a massive stone chimney breast and a red hearth rug.
  c.rect(12, 3, 21, 7, "stoneLight");
  c.rect(13, 4, 20, 6, "stoneDark");
  c.rect(11, 8, 22, 8, "stone");
  c.rect(13, 9, 18, 10, "carpet");
  c.rect(11, 9, 12, 10, "woodDark"); c.rect(19, 9, 20, 10, "woodDark");
  // The hearth bay is cut into the wall.
  c.rect(14, 8, 19, 8, "plasterFloor");
  // Kitchen annex (north-east): flagged floor, its own hearth.
  c.rect(27, 4, 35, 12, "plasterFloor");
  c.rect(26, 9, 26, 10, "wood");
  c.rect(28, 3, 34, 3, "stoneDark");
  // Barrel cellar (south-west): cold stone, lit by few candles.
  c.rect(2, 22, 13, 27, "cobbleDark");
  c.paint((x, y) => x >= 2 && x <= 13 && y >= 22 && y <= 27 && c.noise(x, y, 2, 2) > 0.66, "cobble");
  c.rect(9, 21, 10, 21, "cobbleDark");
  // Bard's dais (west) and three curtained booths (east).
  c.rect(3, 11, 5, 17, "woodWarm");
  c.rect(4, 11, 4, 17, "carpet");
  for (const y of [12, 15, 18]) { c.rect(27, y, 30, y + 1, "woodWarm"); }
  c.rect(26, 12, 26, 13, "woodWarm"); c.rect(26, 15, 26, 16, "woodWarm"); c.rect(26, 18, 26, 19, "woodWarm");
  // Stair nook to the guest rooms (north-west).
  c.rect(5, 4, 9, 7, "wood");
  c.rect(7, 8, 8, 8, "wood");
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["hearth", 15, 8], ["hearth", 18, 8], ["armorStand", 13, 9], ["armorStand", 20, 9], ["benchWood", 14, 10], ["benchWood", 18, 10]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 15, 27), access = near(c, 16, 11), kitchen = near(c, 31, 9), cellar = near(c, 7, 25), dais = near(c, 4, 14), booth = near(c, 28, 15), stair = near(c, 7, 5);
  const routes = {
    doorToHearth: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    toKitchen: routeBetween(c, [access.x, access.y], [kitchen.x, kitchen.y]),
    toCellar: routeBetween(c, [access.x, access.y], [cellar.x, cellar.y]),
    toDais: routeBetween(c, [access.x, access.y], [dais.x, dais.y]),
    toBooth: routeBetween(c, [access.x, access.y], [booth.x, booth.y]),
    toStair: routeBetween(c, [access.x, access.y], [stair.x, stair.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // The bar: an L of long tables with casks racked behind it.
  placeAll(c, [["longTableBottle", 19, 17], ["longTableCup", 21, 17], ["longTableBottle", 23, 17], ["chair", 19, 16], ["chair", 21, 16], ["chair", 23, 16], ["chair", 24, 16]]);
  placeAll(c, [["barrels", 19, 19], ["barrels", 21, 19], ["barrels", 23, 19], ["cupboard", 24, 19], ["cupboard", 25, 19], ["barrels", 18, 19]]);
  const bar = near(c, 21, 14);
  // Taproom: round tables with chairs, long tables with benches.
  placeAll(c, [
    ["roundTableCup", 9, 14], ["chair", 8, 14], ["chair", 10, 14], ["chair", 9, 13], ["chair", 9, 15],
    ["roundTableCandle", 9, 18], ["chair", 8, 18], ["chair", 10, 18], ["chair", 9, 17],
    ["roundTableBottle", 12, 13], ["chair", 11, 13], ["chair", 13, 13], ["chair", 12, 12],
    ["roundTableCup", 12, 17], ["chair", 11, 17], ["chair", 13, 17], ["chair", 12, 18],
    ["longTableDish", 19, 12], ["benchWood", 19, 11], ["benchWood", 19, 13], ["longTableCup", 22, 13], ["benchWood", 22, 12], ["benchWood", 22, 14],
    ["roundTableCandle", 7, 9], ["chair", 6, 9], ["chair", 8, 9]
  ]);
  // Booths: a table and two benches in each, curtained.
  for (const y of [12, 15, 18]) placeAll(c, [["roundTableCandle", 28, y], ["chair", 27, y], ["chair", 29, y]]);
  // Bard's dais: benches in an arc in front of it.
  placeAll(c, [["benchWood", 6, 12], ["benchWood", 6, 16], ["chair", 4, 13], ["longTable", 3, 18]]);
  // Kitchen: hearth, work tables, cupboards, casks and sacks.
  placeAll(c, [["hearth", 30, 4], ["hearth", 33, 4], ["longTableFish", 29, 7], ["longTableBread", 32, 7], ["cupboard", 28, 4], ["cupboard", 34, 4], ["barrels", 28, 11], ["barrels", 34, 11], ["crates", 31, 11], ["chair", 29, 8], ["workbench", 33, 10]]);
  // Cellar: casks stacked along every wall, crates and a wine rack.
  for (const x of [2, 4, 6, 8, 11, 13]) placeAll(c, [["barrels", x, 23]]);
  for (const x of [3, 5, 7]) placeAll(c, [["barrels", x, 26]]);
  placeAll(c, [["crates", 12, 26], ["crates", 13, 25], ["cupboard", 2, 25], ["cupboard", 2, 26], ["cupboard", 2, 27], ["handcart", 10, 26], ["barrels", 5, 24], ["barrels", 6, 24]]);
  // Entry: a coat rack, a bench and a lamp.
  placeAll(c, [["benchWood", 14, 25], ["armorStand", 17, 25], ["lampPost", 14, 22], ["lampPost", 17, 22]]);
  // Stair nook: a chest-like cupboard and a bench.
  placeAll(c, [["cupboard", 5, 4], ["cupboard", 6, 4], ["benchWood", 8, 6]]);
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  // Walls and beams: tapestries, shields and crossed arms around the hearth; casks have rope and lanterns.
  placeDecos(c, [["tapestry", 12, 9], ["tapestry", 21, 9], ["shield", 13, 8], ["shield", 20, 8], ["weapons", 16, 7], ["candles", 14, 9], ["candles", 19, 9], ["brazier", 15, 9], ["brazier", 18, 9], ["rug", 14, 10], ["rug", 17, 10], ["rug", 16, 10]]);
  // Bar goods.
  placeDecos(c, [["bottle", 19, 18], ["cup", 20, 18], ["dish", 21, 18], ["bottle", 22, 18], ["cup", 23, 18], ["scale", 24, 18], ["coin", 25, 17], ["bottle", 20, 20], ["bottle", 22, 20], ["bucket", 24, 20]]);
  // Tables: candles and dishes on the floor around them (spilled, gathered).
  placeDecos(c, [["cup", 10, 15], ["dish", 8, 16], ["bottle", 11, 15], ["cup", 13, 15], ["candle", 11, 19], ["dish", 10, 12], ["dish", 20, 14], ["cup", 21, 11], ["firewood", 23, 11]]);
  // Booths: curtains (tapestries) and cushions.
  for (const y of [12, 15, 18]) placeDecos(c, [["tapestry", 30, y], ["cushion", 27, y + 1], ["cushion", 29, y + 1], ["candle", 28, y + 1]]);
  // Dais: candles, a rug and a lute-like scatter of sheet music (scrolls).
  placeDecos(c, [["candles", 3, 12], ["candles", 3, 16], ["scroll", 5, 14], ["rug", 4, 12], ["rug", 4, 16], ["cushion", 5, 13], ["book", 3, 14]]);
  // Kitchen: hanging goods, pots, bread, fish, firewood.
  placeDecos(c, [["goods", 29, 5], ["goods", 32, 5], ["goods", 35, 5], ["bread", 28, 7], ["food", 30, 8], ["fish", 33, 8], ["firewood", 31, 5], ["firewood", 35, 8], ["bucket", 28, 10], ["sack", 27, 11], ["sack", 35, 12], ["herb", 34, 7], ["dish", 29, 9], ["cup", 32, 9]]);
  // Cellar: cobwebs, bottles, candles, rope.
  placeDecos(c, [["cobweb", 2, 22], ["cobweb", 13, 22], ["cobweb", 13, 27], ["bottle", 6, 25], ["bottle", 9, 24], ["candle", 4, 25], ["candle", 11, 24], ["rope", 8, 27], ["bucket", 12, 24], ["sack", 3, 27], ["rust", 9, 26], ["stain", 7, 25]]);
  // Entry and stair: lanterns, crest, mat.
  placeDecos(c, [["lantern", 15, 22], ["lantern", 16, 22], ["crest", 15, 27], ["crest", 16, 27], ["rug", 15, 26], ["rug", 16, 24], ["candle", 14, 26], ["scroll", 8, 5], ["candle", 7, 4], ["lantern", 6, 6]]);

  // ================================================================ lights
  c.light(16.5, 8.8, 9, "#ff9a3a", 0.95, { flicker: 0.1 });
  c.light(16.5, 9.5, 4, "#ffd9a0", 0.7, { flicker: 0.06 });
  c.light(31, 4.8, 6.5, "#ff9a4a", 0.8, { flicker: 0.1 });
  for (const [x, y] of [[9.5, 14.5], [9.5, 18.5], [12.5, 13.5], [12.5, 17.5], [19.5, 12.5], [22.5, 13.5], [7.5, 9.5]]) c.light(x, y, 2.8, "#ffcf8a", 0.5, { flicker: 0.07 });
  for (const y of [12.5, 15.5, 18.5]) c.light(28.5, y, 2.4, "#ffc070", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[21.5, 17.5], [19.5, 18], [23.5, 18]]) c.light(x, y, 3.4, "#ffe0a8", 0.5, { flicker: 0.05 });
  c.light(4, 14, 3.2, "#ffd28a", 0.55, { flicker: 0.05 });
  c.light(7.5, 25, 5, "#ffb060", 0.4, { flicker: 0.08 });
  c.light(15.5, 24, 4.5, "#ffe0a8", 0.45);
  c.light(7, 5, 3.4, "#ffe0a8", 0.4, { flicker: 0.04 });

  const scene = makeScene({
    id: "fm14-06-tavern-night",
    name: "石造りの酒場 — 夜",
    description: "Night in a vaulted stone tavern: the hearth is the strongest light, candles on every table, the cellar and the dais dim and warm.",
    theme: "core:scene-village-domestic",
    palette: { ...BASE_PALETTE, base: "#3a2a22", secondary: "#6a4a38", accent: "#f0a040", fabric: "#9a3a30", surface: "#d8c0a0", trim: "#4a3426", metal: "#a88a60", emissive: "#ffb347", light: "#ffd9a0" },
    ambientColor: "#8a6a58",
    ambientIntensity: 0.5,
    grading: [{ type: "color-tint", color: "#ff9a50", strength: 0.12 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.28, blur: 1.4 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["corridor", "hub", "layered"],
    densityClass: "high",
    themeStatement: "夜の石造りの酒場。赤い絨毯の先に大暖炉が燃え、L字のバーと樽の壁、東の幕付きの個室、西の吟遊詩人の壇、北東の厨房、南西の樽の貯蔵庫が、厚い石壁の中に詰まっている。",
    primaryLandmark: { description: "酒場の奥に燃える大暖炉（煙突の石積み、赤い炉前の絨毯、両脇の鎧と長椅子）", cells: [[15, 8], [18, 8]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "通りの扉を入った玄関" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "暖炉の前の絨毯" },
      exit: { ...entry, passableRequired: true, note: "玄関（入口＝出口）" },
      exits: [],
      secondaryLandmarks: [{ id: "bar", ...bar, note: "L字のバーの脇" }, { id: "kitchen", ...kitchen, note: "北東の厨房" }, { id: "cellar", ...cellar, note: "南西の樽の貯蔵庫" }, { id: "dais", ...dais, note: "西の吟遊詩人の壇" }, { id: "booth", ...booth, note: "東の幕付き個室" }, { id: "stair", ...stair, note: "北西の階段の間" }],
      activityZones: [{ id: "taproom", ...near(c, 12, 15) }],
      quietZones: [{ id: "cellarCorner", ...near(c, 5, 25) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "kitchen"], ["primaryLandmarkAccess", "cellar"], ["primaryLandmarkAccess", "dais"], ["primaryLandmarkAccess", "booth"], ["primaryLandmarkAccess", "stair"], ["entry", "bar"]],
    protectedRoutes: [
      protectedRoute(c, { id: "door-to-hearth", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.doorToHearth, purpose: "玄関から赤い絨毯を進み暖炉の前へ", narrowIntent: "酒場の通路は2マス幅の絨毯を基準に一部1マス幅を意図" }),
      protectedRoute(c, { id: "hearth-to-kitchen", from: "primaryLandmarkAccess", to: "kitchen", waypoints: routes.toKitchen, purpose: "暖炉の前から厨房へ", narrowIntent: "厨房の入口は2マス幅のアーチを意図" }),
      protectedRoute(c, { id: "hearth-to-cellar", from: "primaryLandmarkAccess", to: "cellar", waypoints: routes.toCellar, purpose: "酒場から貯蔵庫へ", narrowIntent: "貯蔵庫への入口は2マス幅を意図" }),
      protectedRoute(c, { id: "hearth-to-dais", from: "primaryLandmarkAccess", to: "dais", waypoints: routes.toDais, purpose: "暖炉の前から吟遊詩人の壇へ", narrowIntent: "卓の間は1〜2マス幅を意図" }),
      protectedRoute(c, { id: "hearth-to-booth", from: "primaryLandmarkAccess", to: "booth", waypoints: routes.toBooth, purpose: "暖炉の前から東の個室へ", narrowIntent: "バーの脇は1〜2マス幅を意図" }),
      protectedRoute(c, { id: "hearth-to-stair", from: "primaryLandmarkAccess", to: "stair", waypoints: routes.toStair, purpose: "暖炉の前から北西の階段の間へ", narrowIntent: "階段の間は狭い通路を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-06");
  return { c, scene, review, repair, routes };
}

export function tavernSource() {
  const { c, scene, review } = designTavern();
  return toSource(c, {
    canonicalId: "FM14-06",
    id: "fm14-06",
    name: "石造りの酒場",
    description: "夜の石造りの酒場。赤い絨毯の先に大暖炉が燃え、L字のバーと樽の壁、東の幕付きの個室、西の吟遊詩人の壇、北東の厨房、南西の樽の貯蔵庫が厚い石壁の中に詰まっている。",
    tags: ["fixed-map-200", "fm-14", "western-european", "tavern", "interior", "stone"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-border-hamlets",
    package: PACKAGE,
    scene,
    review
  });
}
