// FM17-06 岩山集落 — a village stacked on the terraces of a sandstone mesa.
//
// Six terraces climb a rose-and-ochre cliff, each a different little world joined to
// the next by a short stair on alternating sides: the dry wadi with its trickle of
// water and goat pens, the terraced gardens, the lower houses, the plaza of the well
// and the communal oven (where the game spawns), the cistern terrace, the granary
// garden, and at the very top a whitewashed tower with a turquoise cap (the Primary
// Landmark) standing against the sky. From the plaza the top is out of sight: the
// reveal comes only after the third stair. Layered + Organic + Reveal at golden hour.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, dome, makeScene, minaret, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, toSource, townBand } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 48, H = 68, CXV = 24;

// the half-width of a terrace blob at row y (for fitting house bands inside it)
const halfAt = (t, y) => { const d = (y + 0.5 - t.cy) / t.ry; return d * d >= 1 ? 0 : t.rx * Math.sqrt(1 - d * d); };

export function designRockVillage() {
  const c = new Canvas({ width: W, height: H, seed: 1706 });
  desertKit(c);
  const blob = (t, name, shrink = 0, seed = 5) => {
    const noise = c.noise;
    c.paint((x, y) => (((x + 0.5 - t.cx) / (t.rx - shrink)) ** 2 + ((y + 0.5 - t.cy) / (t.ry - shrink * 0.5)) ** 2) + (noise(x + seed * 11, y, 4, 2) - 0.5) * 0.35 < 1, name);
  };

  // ================================================================ terrain
  // the mesa: layered rock, rose and ochre strata with a deep shadow on the lee side
  c.fillAll("cliff");
  c.paint((x, y) => (Math.floor(y / 3) % 2 === 0 && c.noise(x, y, 5, 2) > 0.38) || c.noise(x + 20, y, 4, 3) > 0.62, "cliffRose");
  c.paint((x, y) => c.noise(x + 60, y, 3, 2) > 0.76, "cliffShade");
  const T = {
    valley: { cx: 24, cy: 61, rx: 24, ry: 6 },
    garden: { cx: 24, cy: 52, rx: 20, ry: 3.6 },
    lower: { cx: 24, cy: 44, rx: 19, ry: 4.4 },
    plaza: { cx: 24, cy: 34, rx: 20, ry: 5.6 },
    cistern: { cx: 24, cy: 24, rx: 17, ry: 3.9 },
    granary: { cx: 24, cy: 15.5, rx: 14, ry: 4.3 },
    summit: { cx: 24, cy: 7, rx: 9, ry: 3.8 }
  };
  // the wadi floor: dry sand, a thread of water, a bank of palms
  c.rect(1, 56, 46, 66, "sandWarm");
  c.paint((x, y) => y >= 56 && c.noise(x, y, 5, 3) > 0.5, "sand");
  c.paint((x, y) => y >= 56 && c.noise(x + 12, y, 4, 2) > 0.74, "sandPale");
  c.stroke(curve([[0, 63], [10, 62], [20, 64], [30, 62.5], [47, 63.5]], 12), 1.0, "shallow", { seed: 3 });
  c.stroke(curve([[0, 63], [10, 62], [20, 64], [30, 62.5], [47, 63.5]], 12), 2.2, "bank", { seed: 4 });
  c.stroke(curve([[0, 63], [10, 62], [20, 64], [30, 62.5], [47, 63.5]], 12), 1.0, "shallow", { seed: 5 });
  // the terraces, each with its own floor
  blob(T.garden, "barren", 0, 1); blob(T.garden, "garden", 3, 2);
  blob(T.lower, "sandWarm", 0, 3); blob(T.lower, "slabShade", 4, 4);
  blob(T.plaza, "slabWarm", 0, 5); blob(T.plaza, "slab", 2.5, 6);
  blob(T.cistern, "sandRose", 0, 7); blob(T.cistern, "slabRose", 3, 8);
  blob(T.granary, "grassDry", 0, 9); blob(T.granary, "sandPale", 3, 10);
  blob(T.summit, "slab", 0, 11); blob(T.summit, "tileWhite", 3, 12);
  // the stairs, alternating sides: two-cell bands of pale and shaded steps
  const stair = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) c.rect(x0, y, x1, y, (y - y0) % 2 ? "slabShade" : "slab"); c.rect(x0 - 1, y0, x0 - 1, y1, "slabDark"); c.rect(x1 + 1, y0, x1 + 1, y1, "slabDark"); };
  stair(10, 12, 47, 50);   // valley / garden -> lower houses (west)
  stair(35, 37, 39, 42);   // lower -> plaza (east)
  stair(13, 15, 27, 31);   // plaza -> cistern (west)
  stair(33, 35, 19, 22);   // cistern -> granary (east)
  stair(23, 25, 9, 13);   // granary -> summit (centre)
  stair(22, 24, 53, 57);   // the path in from the wadi
  // the plaza: a small mosaic round the well and the oven court to the east
  mosaic(c, { x0: 18, y0: 30, x1: 29, y1: 38, pattern: "rings", a: "tileWhite", b: "turquoise", cell: 1.5 });
  c.rect(34, 31, 41, 37, "brickPale");
  // the cistern: a long basin of water between the stair and the houses
  c.rect(18, 22, 29, 24, "tileWhite"); c.rect(19, 23, 28, 23, "shallowDeep"); c.rect(19, 22, 28, 22, "shallow"); c.rect(19, 24, 28, 24, "shallow");
  // houses: terraced bands fitted inside each blob, faces toward the street below
  const fit = (t, y0, y1, margin = 2) => { const half = Math.floor(Math.min(halfAt(t, y0), halfAt(t, y1)) - margin); return { x0: t.cx - half, x1: t.cx + half - 1 }; };
  const doors = [];
  const row = (t, y0, y1, seed, skip = [], opts = {}) => { const { x0, x1 } = fit(t, y0, y1); doors.push(...townBand(c, { x0, x1, y0, y1, seed, skip, minWidth: 4, maxWidth: 6, roofs: [["ochre", "parapet"], ["limeBlue", "limeShade"], ["roofRose", "roofB"], ["terracotta", "terracottaDeep"]], ...opts })); };
  row(T.lower, 40, 42, 61, [[35, 37]]);
  row(T.plaza, 29, 31, 62, [[13, 15], [20, 28]], { facing: "s" });
  row(T.plaza, 36, 38, 63, [[35, 37]], { facing: "n" });
  row(T.cistern, 21, 22, 64, [[18, 29], [33, 35]]);
  row(T.granary, 12, 14, 65, [[23, 25]]);
  // ---- the tower at the top: a whitewashed shaft with blue shutters, a stepped turquoise cap
  c.rect(21, 4, 27, 7, "lime");
  for (let y = 4; y <= 7; y++) { c.set(21, y, "sandstoneShade"); c.set(27, y, "sandstoneShade"); }
  for (let x = 21; x <= 27; x++) c.set(x, 7, x % 2 ? "sandstoneShade" : "sandstonePale");
  for (const x of [22, 24, 26]) { c.set(x, 5, "windowLit"); c.set(x, 6, "wTileBlue"); }
  c.rect(23, 7, 25, 7, "door");
  c.rect(21, 3, 27, 3, "domeTurqB"); c.rect(22, 2, 26, 2, "domeTurq"); c.rect(23, 1, 25, 1, "domeTurqLight"); c.set(24, 1, "domeGold");
  // ---- cave windows and doors carved into the cliff faces between terraces
  for (let x = 4; x < W - 4; x++) for (const y of [26, 33, 43, 51]) if (c.isWall(c.get(x, y)) && c.noise(x + y, y, 3, 2) > 0.58) c.set(x, y, c.noise(x, y + 40, 2, 2) > 0.5 ? "windowLit" : "window");
  c.seal("cliffShade");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["well", 24, 34], ["fig", 18, 36], ["hearth", 36, 33], ["hearth", 39, 33], ["sycamore", 21, 17], ["palm", 28, 16], ["altarGold", 24, 9], ["lantern", 21, 9], ["lantern", 27, 9], ["stele", 18, 6], ["stele", 30, 6]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 24, 66), wadi = near(c, 24, 62), gardenA = near(c, 11, 52), lowerA = near(c, 24, 46), plazaA = near(c, 24, 36), cisternA = near(c, 14, 24), granaryA = near(c, 34, 17), top = near(c, 24, 10), oven = near(c, 38, 36);
  const routes = {
    toWadi: routeBetween(c, [entry.x, entry.y], [wadi.x, wadi.y], { wide: 2 }),
    toGarden: routeBetween(c, [wadi.x, wadi.y], [gardenA.x, gardenA.y], { wide: 1 }),
    toLower: routeBetween(c, [gardenA.x, gardenA.y], [lowerA.x, lowerA.y], { wide: 1 }),
    toPlaza: routeBetween(c, [lowerA.x, lowerA.y], [plazaA.x, plazaA.y], { wide: 1 }),
    toCistern: routeBetween(c, [plazaA.x, plazaA.y], [cisternA.x, cisternA.y], { wide: 1 }),
    toGranary: routeBetween(c, [cisternA.x, cisternA.y], [granaryA.x, granaryA.y], { wide: 1 }),
    toTop: routeBetween(c, [granaryA.x, granaryA.y], [top.x, top.y], { wide: 1 }),
    toOven: routeBetween(c, [plazaA.x, plazaA.y], [oven.x, oven.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // wadi: palms on the bank, goat pens (rails), thorn scrub, a washed-up cart
  placeAll(c, [["palm", 4, 60], ["palmBright", 8, 59], ["palm", 38, 59], ["palmDry", 43, 60], ["scrub", 14, 65], ["scrubDead", 33, 65], ["cart", 40, 63], ["siegeBarricade", 3, 64], ["siegeBarricade", 5, 64], ["siegeBarricade", 3, 66], ["siegeBarricade", 5, 66], ["rockSpireRose", 20, 66], ["cactus", 44, 66], ["bench", 30, 59]]);
  // garden terrace: low fruit trees, water jars, crates
  placeAll(c, [["olive", 6, 51], ["olive", 36, 51], ["barrels", 18, 54], ["crates", 30, 54], ["well", 41, 52], ["cactusRound", 5, 54]]);
  // lower houses: carts and jars at the doors, an olive in the street
  placeAll(c, [["cart", 10, 45], ["barrels", 30, 45], ["olive", 17, 45], ["crates", 14, 47], ["benchStone", 27, 46], ["pedestal", 8, 44]]);
  // plaza: benches around the well, stalls, a communal oven court
  placeAll(c, [["benchStone", 21, 32], ["benchStone", 27, 32], ["benchStone", 21, 36], ["benchStone", 27, 36], ["stallRed", 31, 36], ["stallSaffron", 6, 35], ["longTableBread", 38, 35], ["barrels", 41, 31], ["crates", 41, 36], ["bench", 35, 32]]);
  // cistern terrace: jars, a low wall of crates, an olive and a bench in the shade
  placeAll(c, [["barrels", 16, 26], ["crates", 31, 26], ["olive", 10, 25], ["benchStone", 24, 26], ["cart", 36, 25], ["pedestal", 33, 23]]);
  // granary terrace: sacks, crates, a sycamore, standing steles at the summit stair
  placeAll(c, [["crates", 16, 17], ["barrels", 17, 18], ["cart", 33, 17], ["stele", 21, 11], ["stele", 27, 11], ["bench", 38, 17]]);
  const repair = c.ensureConnected(() => "cliffShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // plaza: bread at the oven, a pot by the well, rugs for the elders, cups
  placeDecos(c, [["bread", 37, 35], ["firewood", 40, 32], ["bucket", 23, 35], ["pot", 25, 35], ["rope", 24, 33], ["rug", 20, 34], ["cushion", 20, 35], ["cup", 27, 33], ["dish", 28, 35], ["lantern", 22, 30], ["lantern", 26, 30], ["goods", 32, 35]]);
  // doors: lanterns and jars before them
  doors.forEach(([x, y, facing], index) => { const dy = facing === "s" ? 1 : -1; c.deco(index % 2 ? "lantern" : "pot", x, y + dy); });
  // terraced gardens and the wadi: crops in rows, reeds at the water
  c.scatterDeco(["crop", "wheat", "melon", "herbs", "sprout"], { region: (x, y) => y >= 49 && y <= 55, count: 26, spacing: 1.8, allowOn: on("garden") });
  c.scatterDeco(["reed", "cattail", "foam", "duckweed"], { region: (x, y) => y >= 60 && y <= 66, count: 12, spacing: 2.4, allowOn: on("shallow", "bank") });
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles", "feather"], { region: (x, y) => y >= 56, count: 18, spacing: 2.6, allowOn: on("sand", "sandWarm", "sandPale") });
  // the cistern: lilies and a trickle of foam at the lip
  c.scatterDeco(["waterLily", "lilyPad", "lotus"], { region: (x, y) => y >= 22 && y <= 24 && x >= 19 && x <= 28, count: 4, spacing: 2.4, allowOn: on("shallowDeep", "shallow") });
  placeDecos(c, [["foam", 19, 22], ["foam", 28, 24], ["flower", 17, 25], ["herbs", 31, 25], ["pot", 14, 25]]);
  // granary: sacks and baskets by the doors, dry grass between; summit: candles, incense and a prayer carpet
  c.scatterDeco(["sack", "basket", "wheat", "rope", "desertGrass", "bucket"], { region: (x, y) => y >= 12 && y <= 19, count: 12, spacing: 2.4, allowOn: on("sandPale", "grassDry") });
  placeDecos(c, [["candles", 23, 9], ["candles", 25, 9], ["incense", 22, 10], ["incense", 26, 10], ["rug", 24, 10], ["crest", 24, 8], ["banner", 22, 8], ["banner", 26, 8], ["sun", 20, 6], ["moon", 28, 6], ["flower", 19, 8], ["herbs", 29, 8]]);
  // clothes lines and rugs hung out to dry on the terrace walls
  for (const [x, y] of [[8, 37], [12, 41], [30, 43], [42, 44], [10, 28], [38, 24], [14, 18], [36, 14]]) c.deco(x % 2 ? "cloth" : "tapestry", x, y);

  // ================================================================ lights
  c.light(24.5, 5.5, 8, "#ffe0a0", 0.85, { flicker: 0.04 });               // the tower lit by the last sun
  c.light(24.5, 3.5, 4, "#fff0c0", 0.6);
  c.light(24.5, 34.5, 8, "#ffcf8a", 0.65);                                   // the plaza
  c.light(38.5, 33.5, 5, "#ff9a50", 0.75, { flicker: 0.1 });               // the oven
  c.light(23.5, 23.5, 5.5, "#bff3ea", 0.5);                                  // the cistern
  for (const [x, y] of [[8, 41], [16, 42], [30, 41], [38, 41], [14, 30], [34, 30], [30, 22], [14, 22], [24, 13], [32, 13], [16, 13]]) c.light(x + 0.5, y + 0.5, 3.4, "#ffd48a", 0.5, { flicker: 0.06 });
  c.light(24.5, 55.5, 6, "#ffd8a0", 0.45); c.light(24.5, 62.5, 7, "#bff3ea", 0.4);

  const scene = makeScene({
    id: "fm17-06-golden-mesa",
    name: "岩山集落 — 黄金の刻の崖",
    description: "Low gold light raking up the mesa: rose and ochre strata, windows glowing in the cliff, blue shadow in the wadi and a white tower catching the last sun at the top.",
    palette: { ...BASE_PALETTE, base: "#6a3a3a", secondary: "#d89070", accent: "#2caea4", emissive: "#ffd070", surface: "#f0c8a0", leaf: "#6a8a48", light: "#ffe0a8", fabric: "#c0402e" },
    ambientColor: "#ffd2a8",
    ambientIntensity: 0.86,
    fog: { mode: "low-ground", color: "#e8b890", opacity: 0.1, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ff8a58", strength: 0.16 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.38, blur: 1.8 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["layered", "organic", "reveal"],
    densityClass: "high",
    themeStatement: "赤い砂岩の岩山の斜面に六段の段々を重ねた集落。ワジの小川と山羊の囲いから、段々畑、下の家並み、井戸とパン窯の広場（開始地点）、貯水池の段、穀倉の庭へと階段を上り、最上段で白い塔が青緑の屋根を夕陽に輝かせる。広場からは塔は見えず、三つ目の階段を越えて初めて現れる。",
    primaryLandmark: { description: "岩山の頂に立つ白漆喰の塔（青い鎧戸、灯る窓、青緑の段状の頂、足元の金の祭壇と二つの灯籠）", cells: [[21, 1], [27, 7]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "ワジ（涸れ谷）の入口" },
      primaryLandmarkAccess: { ...top, passableRequired: true, note: "頂の塔の足元の祭壇の前" },
      exit: { ...oven, passableRequired: true, note: "広場の東、パン窯の庭" },
      exits: [],
      secondaryLandmarks: [{ id: "wadi-stream", ...wadi, note: "ワジの小川" }, { id: "garden-terrace", ...gardenA, note: "段々畑の西の階段の下" }, { id: "plaza-well", ...plazaA, note: "広場の井戸のそば" }, { id: "cistern-terrace", ...cisternA, note: "貯水池の段の西の階段" }, { id: "granary-terrace", ...granaryA, note: "穀倉の庭" }],
      activityZones: [{ id: "village-plaza", ...near(c, 24, 36) }],
      quietZones: [{ id: "summit-court", ...near(c, 24, 7) }]
    },
    requiredConnections: [["entry", "wadi-stream"], ["wadi-stream", "garden-terrace"], ["garden-terrace", "plaza-well"], ["plaza-well", "cistern-terrace"], ["cistern-terrace", "granary-terrace"], ["granary-terrace", "primaryLandmarkAccess"], ["plaza-well", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "wadi-path", from: "entry", to: "wadi-stream", waypoints: routes.toWadi, purpose: "ワジの入口から小川の岸へ", narrowIntent: "ワジの小径は細い道として意図" }),
      protectedRoute(c, { id: "wadi-to-gardens", from: "wadi-stream", to: "garden-terrace", waypoints: routes.toGarden, purpose: "小川から段々畑の西の階段へ", narrowIntent: "段々畑の畝の間の細い道を意図" }),
      protectedRoute(c, { id: "gardens-to-lower", from: "garden-terrace", to: "plaza-well", waypoints: routes.toLower.concat(routes.toPlaza.slice(1)), purpose: "段々畑から下の家並みを経て広場の井戸へ", narrowIntent: "階段は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-cistern", from: "plaza-well", to: "cistern-terrace", waypoints: routes.toCistern, purpose: "広場から西の階段で貯水池の段へ", narrowIntent: "階段は細い道として意図" }),
      protectedRoute(c, { id: "cistern-to-granary", from: "cistern-terrace", to: "granary-terrace", waypoints: routes.toGranary, purpose: "貯水池の段から東の階段で穀倉の庭へ", narrowIntent: "階段は細い道として意図" }),
      protectedRoute(c, { id: "granary-to-tower", from: "granary-terrace", to: "primaryLandmarkAccess", waypoints: routes.toTop, purpose: "穀倉の庭から中央の階段で頂の塔へ", narrowIntent: "階段は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-oven", from: "plaza-well", to: "exit", waypoints: routes.toOven, purpose: "広場から東のパン窯の庭へ", narrowIntent: "路地は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm17-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-06");
  return { c, scene, review, repair, routes };
}

export function rockVillageSource() {
  const { c, scene, review } = designRockVillage();
  return toSource(c, {
    canonicalId: "FM17-06",
    id: "fm17-06",
    name: "岩山集落",
    description: "赤い砂岩の岩山の斜面に六段の段々を重ねた集落。ワジ、段々畑、家並み、井戸とパン窯の広場、貯水池の段、穀倉の庭を階段で結び、頂に白い塔が立つ。広場からは塔が見えず、上るほどに現れる。",
    tags: ["fixed-map-200", "fm-17", "desert", "cliff-village", "mesa", "terraces", "reveal"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-sandstone-canyon",
    package: PACKAGE,
    scene,
    review
  });
}
