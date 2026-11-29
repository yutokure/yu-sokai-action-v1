// FM17-07 砂漠遺跡 — the ruins of a sun temple, half drowned in drifting sand.
//
// A harsh white noon over a precinct that nobody visits. The map centre — where the game
// spawns — lies in the cool shadow just east of the thing everyone remembers: the fallen
// colossus, a giant royal head lying face-up in the sand (the Primary Landmark). Seen
// from the spawn, in the normal game camera, the whole face fills the left of the screen:
// a striped gold-and-lapis headdress flaring over a rose-stone face, white eyes with dark
// pupils under heavy brows, a nose ridge, a dark mouth, a chin and a false beard. Its
// right cheek, lappet and shoulder are drowned by a dune, its left arm is broken off, and
// the other hand lies open in the sand to the south. A chain of fragments leads away from
// it: the avenue of guardian statues from the east, the pylon with one standing tower and
// one collapsed, an obelisk, the field of broken pillars in the west and, at its end, a
// stair that goes down into the sand. Wind-built dunes cut the ruin into islands.
// Fragmented + Landmark Chain; sparse, bright and dry.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 48;
const HX = 24, HY = 19;           // the colossus head: centre column and top row (the map centre, 32,24, is the spawn court east of it)

// The colossus's face, front elevation, 15 x 11 tiles, drawn so that it reads at the normal game
// zoom: a rose-stone face (the only rose in a yellow world) framed by a bold gold and lapis
// headdress, white eyes with dark pupils under heavy brows, a lit nose ridge, a dark mouth and a
// striped false beard. Every facial feature is the same sandstone material as the skin, only
// re-tinted: the renderer outlines each change of wall material, and a one-cell feature in
// another material turns into a cross. (cx, y0) is the top centre; the face spans cx-7..cx+7.
function colossusHead(c, cx, y0) {
  const G = "wTileGold", B = "wTileBlue";
  const skin = "sandstoneRose", light = "sandstonePale", shade = "sandstoneShade", deep = "sandstoneDeep", ink = "sandstoneInk", white = "sandstoneWhite";
  const stripe = (x, r) => ((x + r) % 2 ? B : G);
  const put = (r, x0, x1, token) => { for (let x = cx + x0; x <= cx + x1; x++) c.set(x, y0 + r, typeof token === "function" ? token(x) : token); };
  // the headdress: crown, band and the two lappets that flare to the shoulders
  put(0, -4, 4, G);
  put(1, -6, 6, x => stripe(x, 1));
  put(2, -7, 7, x => stripe(x, 0));
  for (let r = 3; r <= 9; r++) for (const side of [-1, 1]) for (let d = 5; d <= (r <= 6 ? 6 : 7); d++) c.set(cx + side * d, y0 + r, stripe(cx + side * d, r));
  // the face: forehead and heavy brows
  put(3, -4, 4, skin); put(3, -1, 1, light);
  for (const d of [-4, -3, -2, 2, 3, 4]) c.set(cx + d, y0 + 3, deep);
  // the eyes: 3 x 2 whites with the pupil in the lower row, below the brow so that the two never merge into one dark shape
  put(4, -4, 4, skin); put(5, -4, 4, skin);
  for (const side of [-1, 1]) for (const d of [2, 3, 4]) { c.set(cx + side * d, y0 + 4, white); c.set(cx + side * d, y0 + 5, d === 3 ? ink : white); }
  c.set(cx, y0 + 4, shade); c.set(cx, y0 + 5, shade);                                  // the root of the nose between the eyes
  // the nose: a lit ridge between two shaded flanks, dark nostrils
  for (const r of [6, 7]) { put(r, -4, 4, skin); c.set(cx - 1, y0 + r, shade); c.set(cx + 1, y0 + r, shade); c.set(cx, y0 + r, light); }
  c.set(cx - 1, y0 + 8, ink); c.set(cx + 1, y0 + 8, ink); put(8, -4, 4, skin); c.set(cx - 1, y0 + 8, ink); c.set(cx + 1, y0 + 8, ink); c.set(cx, y0 + 8, light);
  // the mouth: a dark line with deep lips, then the chin and the false beard
  put(9, -3, 3, deep); put(9, -1, 1, ink);
  put(10, -3, 3, skin); c.set(cx - 3, y0 + 10, shade); c.set(cx + 3, y0 + 10, shade);
  put(11, -1, 1, x => (x === cx ? G : B)); put(12, -1, 1, x => (x === cx ? B : G));
  // age: a crack from the crown to the right cheek, the chipped left lappet
  for (const [dx, r] of [[3, 1], [3, 2], [4, 4], [4, 5]]) c.set(cx + dx, y0 + r, deep);
  for (const r of [8, 9]) c.set(cx - 7, y0 + r, "sandPale");
  c.set(cx - 6, y0 + 9, "sandPale");
  // the dune that has drowned the lower right: a stepped slope over cheek, lappet and jaw (a different material, so it is outlined and reads as sand, not stone)
  for (const [r, from] of [[7, 7], [8, 6], [9, 5], [10, 4], [11, 2]]) for (let d = from; d <= 7; d++) c.set(cx + d, y0 + r, (d + r) % 2 ? "duneLit" : "duneMid");
  c.set(cx + 5, y0 + 6, "duneMid"); c.set(cx + 6, y0 + 6, "duneLit");
  // the body: collar, shoulders, the chest drowned in sand, the broken left arm, the right arm and open hand
  const body = y0 + 13;
  for (let x = cx - 9; x <= cx + 9; x++) c.set(x, body - 1 + 0, stripe(x, 0));
  for (let x = cx - 12; x <= cx + 12; x++) c.set(x, body, x % 2 ? skin : light);
  for (let x = cx - 13; x <= cx + 13; x++) c.set(x, body + 1, skin);
  for (const [r, half, token] of [[2, 10, "duneMid"], [3, 8, "duneLit"], [4, 6, "duneMid"], [5, 4, "duneLit"]]) for (let x = cx - half; x <= cx + half; x++) c.set(x, body + r, (x + r) % 3 ? token : "duneLit");
  for (let r = 0; r <= 5; r++) for (const d of [-14, -13, -12]) c.set(cx + d, body + r, r < 5 ? skin : "duneMid");        // the left arm, snapped at the elbow
  c.set(cx - 14, body + 5, "sandPale"); c.set(cx - 12, body + 6, "duneMid");
  for (let r = 0; r <= 7; r++) for (const d of [13, 14]) c.set(cx + d, body + r, r < 4 ? skin : (r < 7 ? "duneLit" : skin));  // the right arm, going down into the court
  // the open hand: a palm and four fingers (dark lines between them), half under the dune
  for (let r = 8; r <= 11; r++) for (let d = 11; d <= 16; d++) c.set(cx + d, body + r, r === 8 ? skin : (d % 2 ? skin : deep));
  for (let d = 11; d <= 16; d++) c.set(cx + d, body + 11, "duneMid");
}

export function designDesertRuins() {
  const c = new Canvas({ width: W, height: H, seed: 1707 });
  desertKit(c);

  // ================================================================ terrain
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 8, 3) > 0.54, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y, 6, 2) > 0.66, "sandWarm");
  c.paint((x, y) => c.noise(x, y + 50, 4, 2) > 0.76, "sandGold");
  // flagstones rising out of the sand around the places that were once built
  const flags = (cx, cy, rx, ry, seed) => c.paint((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (c.noise(x + seed, y, 3, 2) - 0.5) * 0.7 < 1, (x, y) => (c.noise(x, y + seed, 2, 2) > 0.5 ? "slabWarm" : "slab"));
  flags(8, 24, 8, 10, 8);       // the field of pillars (the colossus sits on bare sand, not on paving)
  flags(52, 22, 11, 6, 13);      // the avenue
  flags(54, 7, 7, 4, 17);        // the north-east shrine
  flags(10, 41, 7, 4, 21);       // the south-west houses
  c.paint((x, y) => c.noise(x + 5, y, 3, 2) > 0.7 && c.get(x, y) === c.tok("slab"), "slabShade");
  // wind-built dunes: long shapes that cut the ruin into islands (they are the only walls the wind made)
  const dune = (points, r, seed) => { const spine = curve(points, 10); c.stroke(spine, r, "duneMid", { jitter: 0.8, seed }); c.stroke(spine, r * 0.55, "duneLit", { jitter: 0.5, seed: seed + 1 }); };
  dune([[0, 6], [10, 9], [20, 7], [26, 10]], 2.6, 3);
  dune([[40, 3], [46, 9], [44, 14]], 2.2, 5);
  dune([[22, 36], [30, 40], [40, 38], [50, 42]], 3.0, 7);
  dune([[0, 35], [1, 40]], 1.6, 9);
  dune([[58, 30], [60, 36], [56, 44]], 2.4, 11);
  dune([[36, 6], [31, 3]], 1.6, 13);
  c.paint((x, y) => c.isWall(c.get(x, y)) && c.noise(x + 77, y, 2.6, 2) > 0.7, "duneShade");
  // ---- the avenue's paving runs from the east gate to the spawn court, then gives way to clean sand
  c.rect(34, 21, 60, 26, "slabWarm");
  c.paint((x, y) => x >= 34 && x <= 60 && y >= 21 && y <= 26 && c.noise(x + 8, y, 2.4, 2) > 0.66, "slab");
  // ---- the colossus sits in a halo of pale, clean sand so that its silhouette is the only strong shape
  c.ellipse(HX + 4, 27, 22, 13, "sandPale");
  // ---- the colossus: the head and the sinking body
  colossusHead(c, HX, HY);
  // ---- the pylon: a standing tower north of the gate, a collapsed one south
  const tower = (x0, x1, y0, y1, broken) => {
    c.rect(x0, y0, x1, y1, "sandstoneWarm");
    for (let y = y0; y <= y1; y++) { c.set(x0, y, "sandstoneShade"); c.set(x1, y, "sandstonePale"); }
    for (let x = x0; x <= x1; x++) { c.set(x, y0, x % 2 ? "sandstonePale" : "sandstoneShade"); c.set(x, y0 + 2, "wTileTurq"); c.set(x, y0 + 3, "wTileBlue"); }
    for (const y of [y0 + 1, y0 + 5]) for (let x = x0 + 1; x <= x1 - 1; x += 2) c.set(x, y, "window");
    if (broken) for (let y = y1 - 3; y <= y1; y++) for (let x = x0; x <= x1; x++) if (c.noise(x, y + 30, 1.8, 2) > 0.38 + (y1 - y) * 0.1) c.set(x, y, "sandPale");
  };
  tower(48, 52, 12, 19, false);
  tower(48, 52, 25, 33, true);
  for (const [x, y] of [[47, 21], [47, 23], [53, 21], [53, 23]]) c.set(x, y, "slabShade");
  // ---- the field of broken pillars (west): a grid of bases, a low terrace wall, the sealed stair
  c.rect(1, 14, 14, 14, "ruin"); c.rect(1, 33, 10, 33, "ruin"); c.rect(6, 33, 8, 33, "sandPale");     // a three-cell breach in the terrace wall
  c.paint((x, y) => (y === 14 || y === 33) && x >= 1 && x <= 14 && c.noise(x + y, y, 2, 2) > 0.62, "sandPale");
  c.rect(2, 20, 6, 28, "ruinDark");
  c.rect(3, 21, 6, 27, "slabShade"); c.rect(4, 22, 6, 26, "slabDark");   // the stair going down
  c.rect(2, 22, 2, 26, "void");
  for (let y = 21; y <= 27; y++) c.set(3, y, y % 2 ? "slabDark" : "caveDeep");
  c.rect(1, 20, 1, 28, "ruinDark");
  // ---- the north-east shrine and the south-west houses: low walls of fitted stone, broken often
  const ruinWalls = (x0, y0, x1, y1, seed) => { for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) if (c.noise(x + seed, y, 1.6, 2) > 0.28) c.set(x, y, c.noise(x, y, 2, 2) > 0.5 ? "ruin" : "ruinDark"); for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) if (c.noise(x + seed, y + 20, 1.6, 2) > 0.28) c.set(x, y, c.noise(x, y, 2, 2) > 0.5 ? "ruin" : "ruinDark"); };
  ruinWalls(48, 3, 59, 11, 3);
  ruinWalls(3, 37, 9, 43, 9); ruinWalls(11, 40, 17, 46, 5); ruinWalls(3, 44, 9, 46, 7);
  c.rect(5, 37, 7, 37, "sandPale");     // the way in: a breach in the north wall of the houses
  // ---- outside: the east road in, a way-marker
  c.rect(59, 21, 62, 23, "sandWarm");
  c.seal("duneShade");

  // ---------------------------------------------------------------- landmark first
  // the avenue's guardians (they have lost their noses), the obelisks and the colossus court's stones
  for (let x = 56; x >= 41; x -= 3) { c.put(x % 2 ? "guardianDark" : "guardian", x, 19); c.put(x % 2 ? "guardian" : "guardianDark", x, 25); }
  placeAll(c, [["obelisk", 43, 23]]);
  // the pillar field: a grid of columns, standing, broken, or gone
  for (let y = 17; y <= 30; y += 4) for (let x = 6; x <= 14; x += 4) {
    const k = (x * 7 + y * 13) % 5;
    c.put(k === 0 ? "ruinedColumn" : k === 1 ? "ruinedColumnDark" : k === 2 ? "column" : k === 3 ? "columnDark" : "sandPillar", x, y);
  }
  placeAll(c, [["brokenArch", 12, 15], ["brokenArchDark", 12, 32], ["occultAltar", 5, 24], ["sandPillar", 6, 20], ["sandPillar", 6, 28]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 61, 22), pylon = near(c, 50, 22), avenue = near(c, 45, 22), spawn = near(c, 33, 27), face = near(c, 32, 24), pillars = near(c, 10, 22), stairTop = near(c, 7, 24), shrine = near(c, 54, 7), houses = near(c, 8, 40);
  const routes = {
    toPylon: routeBetween(c, [entry.x, entry.y], [pylon.x, pylon.y], { wide: 3 }),
    toAvenue: routeBetween(c, [pylon.x, pylon.y], [avenue.x, avenue.y], { wide: 3 }),
    toFace: routeBetween(c, [avenue.x, avenue.y], [face.x, face.y], { wide: 2 }),
    toPillars: routeBetween(c, [face.x, face.y], [pillars.x, pillars.y], { wide: 2 }),
    toStair: routeBetween(c, [pillars.x, pillars.y], [stairTop.x, stairTop.y], { wide: 2 }),
    toShrine: routeBetween(c, [avenue.x, avenue.y], [shrine.x, shrine.y], { wide: 1 }),
    toHouses: routeBetween(c, [pillars.x, pillars.y], [houses.x, houses.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the shrine: an altar and what is left of its columns; the houses: a dry well and a toppled jar
  placeAll(c, [["altar", 54, 7], ["ruinedColumn", 51, 5], ["ruinedColumn", 57, 5], ["standingStone", 55, 9], ["monument", 50, 9]]);
  placeAll(c, [["well", 9, 40], ["barrels", 6, 38], ["crates", 14, 42], ["driftwood", 16, 40], ["gravestone", 8, 44], ["cart", 12, 44]]);
  // thorn scrub, a dead palm and the bones of whatever followed the caravans
  placeAll(c, [["scrubDead", 28, 42], ["scrub", 38, 43], ["palmDead", 46, 36], ["cactus", 56, 40], ["cactusRound", 30, 6], ["ribcage", 24, 45], ["ribcage", 40, 8], ["rockSpireRose", 18, 3], ["rockSpire", 60, 44], ["stele", 60, 25], ["stele", 60, 19]]);
  const repair = c.ensureConnected(() => "duneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // rubble where stone fell, cracked plaster in the shrine, a floor rune before the altar
  c.scatterDeco(["rubble", "rubble", "cracked", "pebbles"], { region: (x, y) => (Math.abs(x - 50) < 5 && y >= 12 && y <= 32) || (x >= 2 && x <= 15 && y >= 15 && y <= 32), count: 38, spacing: 2.2, allowOn: on("slab", "slabWarm", "slabShade", "sandPale", "sand") });
  // a few fallen fragments at the colossus's base, nothing more: the silhouette must stay clean
  placeDecos(c, [["rubble", 16, 24], ["rubble", 15, 27], ["rubble", 32, 18], ["cracked", 20, 18], ["rubble", 36, 28], ["bones", 33, 21]]);
  placeDecos(c, [["floorRune", 54, 8], ["glyph", 53, 8], ["glyph", 55, 8], ["candle", 53, 6], ["bowl", 55, 6], ["incense", 54, 9], ["sun", 54, 5], ["rune", 38, 23], ["rune", 41, 24], ["floorRune", 5, 25], ["floorRune", 5, 23], ["glyph", 4, 24]]);
  placeDecos(c, [["bonePile", 12, 22], ["skull", 11, 28], ["scratches", 8, 26], ["cobweb", 5, 22], ["torn", 5, 26]]);
  // houses: a pot, a broken millstone, ash from a long dead hearth, a bowl
  placeDecos(c, [["pottery", 7, 38], ["ash", 15, 40], ["bowl", 10, 40], ["pot", 5, 40], ["basket", 13, 43], ["bucket", 9, 41]]);
  // the sand: wind-ripples are the floor itself; drifts of tumbleweed, thistle and a very few hardy things
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles", "feather"], { region: () => true, count: 40, spacing: 3, allowOn: on("sand", "sandPale", "sandWarm", "sandGold") });

  // ================================================================ lights
  // there is nothing to light at noon: sun shafts pick out the face, the obelisk and the stair mouth
  c.light(HX + 0.5, HY + 5.5, 12, "#fff4c8", 0.55);                        // the noon sun on the face
  c.light(43.5, 23.5, 6, "#ffe9a8", 0.55);
  c.light(50.5, 22.5, 7, "#fff0c0", 0.5);
  c.light(5.5, 24.5, 5, "#9fe0ff", 0.5);                                // cool air out of the sealed stair
  c.light(54.5, 7.5, 6, "#ffe0a0", 0.5);
  c.light(9.5, 24.5, 8, "#fff4cc", 0.4);

  const scene = makeScene({
    id: "fm17-07-white-noon-ruins",
    name: "砂漠遺跡 — 白い正午",
    description: "A white, hard noon: bleached stone, a faint haze of blown sand, almost no shadow, and a single cool breath from the sealed stair in the west.",
    palette: { ...BASE_PALETTE, base: "#9a8a6a", secondary: "#e0d0a0", accent: "#e8b838", emissive: "#fff0b0", surface: "#f4ecd0", leaf: "#a8a060", light: "#fffae0", fabric: "#c8a860" },
    ambientColor: "#fff6d8",
    ambientIntensity: 0.9,
    fog: { mode: "layered-noise", color: "#f6e8b8", opacity: 0.2, speed: 0.05, scale: 1.7 },
    grading: [{ type: "color-tint", color: "#ffe9a0", strength: 0.06 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.16, blur: 1.6 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["fragmented", "landmark-chain"],
    densityClass: "low",
    themeStatement: "誰も訪れない太陽神殿の廃墟を、白い正午の風が砂に沈めていく。倒れた巨像の顔（薔薇色の石、金と群青の縞のかぶりもの、白い目）のすぐ東から開始し、東の守護像の参道、片方が崩れた塔門、方尖柱、西の折れた柱の野、その奥の砂に下る封じられた階段へと、砂丘に分断された断片が連なる。",
    primaryLandmark: { description: "砂の上に仰向けに倒れた巨大な王の顔の像（金と群青の縞のかぶりもの、薔薇色の石の顔、白い目と黒い瞳、太い眉、鼻筋、黒い口、顎と縞の付け髭、砂に埋もれる右の頬と肩、折れた左腕、砂に開いた右手）", cells: [[HX - 14, HY], [HX + 16, HY + 25]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "東の入口、砂丘の切れ目" },
      primaryLandmarkAccess: { ...face, passableRequired: true, note: "巨像の顔のすぐ東、開始地点（地図中央）に最も近い砂の上" },
      exit: { ...stairTop, passableRequired: true, note: "西の封じられた階段の上" },
      exits: [],
      secondaryLandmarks: [{ id: "pylon", ...pylon, note: "塔門の通路（北の塔は立ち、南の塔は崩れている）" }, { id: "obelisks", ...avenue, note: "立つ方尖柱と倒れた方尖柱" }, { id: "pillar-field", ...pillars, note: "折れた柱の野" }, { id: "north-east-shrine", ...shrine, note: "北東の小祠" }, { id: "south-west-houses", ...houses, note: "南西の家の跡と枯れ井戸" }, { id: "spawn-court", ...spawn, note: "巨像の顔の東の砂の庭（開始地点の隣）" }],
      activityZones: [{ id: "colossus-court", ...near(c, 33, 25) }],
      quietZones: [{ id: "south-dunes", ...near(c, 34, 44) }]
    },
    requiredConnections: [["entry", "pylon"], ["pylon", "obelisks"], ["obelisks", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "pillar-field"], ["pillar-field", "exit"], ["obelisks", "north-east-shrine"], ["pillar-field", "south-west-houses"], ["primaryLandmarkAccess", "spawn-court"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-pylon", from: "entry", to: "pylon", waypoints: routes.toPylon, purpose: "入口から塔門の通路へ" }),
      protectedRoute(c, { id: "pylon-to-obelisks", from: "pylon", to: "obelisks", waypoints: routes.toAvenue, purpose: "塔門から守護像の参道を方尖柱へ" }),
      protectedRoute(c, { id: "obelisks-to-colossus", from: "obelisks", to: "primaryLandmarkAccess", waypoints: routes.toFace, purpose: "方尖柱から巨像の顔の東へ（開始地点の砂の庭）", narrowIntent: "砂丘と像の間の道は細くなることを意図" }),
      protectedRoute(c, { id: "colossus-to-pillars", from: "primaryLandmarkAccess", to: "pillar-field", waypoints: routes.toPillars, purpose: "巨像の北側を回って折れた柱の野へ", narrowIntent: "砂丘の切れ目は細くなることを意図" }),
      protectedRoute(c, { id: "pillars-to-stair", from: "pillar-field", to: "exit", waypoints: routes.toStair, purpose: "柱の野を抜けて封じられた階段へ", narrowIntent: "柱の間の道を意図" }),
      protectedRoute(c, { id: "obelisks-to-shrine", from: "obelisks", to: "north-east-shrine", waypoints: routes.toShrine, purpose: "参道から北東の小祠へ", narrowIntent: "砂丘の切れ目を意図" }),
      protectedRoute(c, { id: "pillars-to-houses", from: "pillar-field", to: "south-west-houses", waypoints: routes.toHouses, purpose: "柱の野から南西の家の跡へ", narrowIntent: "砂丘の切れ目を意図" })
    ],
    visualSelfQa: SELF_QA["fm17-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-07");
  return { c, scene, review, repair, routes };
}

export function desertRuinsSource() {
  const { c, scene, review } = designDesertRuins();
  return toSource(c, {
    canonicalId: "FM17-07",
    id: "fm17-07",
    name: "砂漠遺跡",
    description: "白い正午の風が砂に沈めていく太陽神殿の廃墟。倒れた巨像の顔を中心に、守護像の参道、片方が崩れた塔門、方尖柱、折れた柱の野、封じられた階段が砂丘に分断されて連なる。",
    tags: ["fixed-map-200", "fm-17", "desert", "ruins", "colossus", "obelisk", "fragmented"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-sun-pyramid-maze",
    package: PACKAGE,
    scene,
    review
  });
}
