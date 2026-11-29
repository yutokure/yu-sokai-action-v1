// FM21-06 高層ビル屋上 — the roof of a tower, a long way above the neon.
//
// The only quiet place in the pack, and the highest. The player steps out of the roof-access hut
// into a field of machinery — generators, tanks, pipes, a dish — and the roof opens up toward a
// dark edge beyond which the city glitters a very long way down. Three islands: the main roof, a
// small lower roof to the west and an antenna farm to the east, joined by narrow sky bridges. On the
// main roof a garden terrace of planters and hanging lights faces the south edge; a raised deck at
// the north carries the Primary Landmark — a helipad whose yellow ring and white H glow under the
// back of a giant billboard, a white hover-craft parked at its edge — and an antenna mast with a red
// beacon marks the north-west corner. Reveal + Fragmented + Layered; wide, low density, all sky.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tower, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 66, H = 50;

export function designRooftop() {
  const c = new Canvas({ width: W, height: H, seed: 2106 });
  const K = cyberKit(c);
  const T = palette(K);
  const grass = K.sf("grass", "surface-grass", { tint: "#2a5a46", hsv: { hue: 0, saturation: 1, value: 0.85 } });
  const moss = K.sf("moss", "surface-moss", { tint: "#254a3c", hsv: { hue: 0, saturation: 1, value: 0.8 } });

  // ================================================================ terrain
  // ---- the drop: near-black with the distant city as sparse lit cells, brighter toward the horizon
  c.fillAll(T.voidDeep);
  const sky = ["winCyan", "winMag", "winAmber", "winWhite", "neonMag", "neonCyan"];
  c.paint((x, y) => hash2(x, y, 5) > 0.9 - (y > 38 ? 0.02 : 0), (x, y) => T[sky[Math.floor(hash2(x, y, 6) * sky.length)]]);
  c.paint((x, y) => hash2(x + 3, y, 8) > 0.985, T.neonWhite);
  // ---- the main roof
  const mainRoof = (x, y) => x >= 12 && x <= 47 && y >= 8 && y <= 41 && !(x >= 41 && y <= 11) && !(x <= 15 && y >= 38);
  c.paint(mainRoof, T.walkDark);
  c.paint((x, y) => mainRoof(x, y) && c.noise(x, y, 5, 2) > 0.6, T.walk);
  c.paint((x, y) => mainRoof(x, y) && c.noise(x + 9, y, 4, 2) > 0.74, T.walkLight);
  // the parapet: a lit lip all round the roof, set back one cell from the drop
  const lip = (x, y) => mainRoof(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !mainRoof(x + dx, y + dy));
  c.paint(lip, (x, y) => T[(x + y) % 4 < 2 ? "neonCyan" : "faceSteel"]);
  // ---- service deck (south-west): dark steel plates
  c.rect(15, 28, 27, 38, T.metalDark);
  c.paint((x, y) => x >= 15 && x <= 27 && y >= 28 && y <= 38 && (x + y) % 5 === 0, T.metal);
  // ---- garden terrace (south-east): moss and grass under light
  c.rect(29, 32, 44, 39, moss);
  c.paint((x, y) => x >= 29 && x <= 44 && y >= 32 && y <= 39 && c.noise(x, y, 3, 2) > 0.5, grass);
  c.rect(33, 32, 40, 39, T.walkLight);                                  // a paved path through the garden
  for (let y = 32; y <= 39; y++) c.set(36, y, T.walkAmber);
  // ---- the raised deck (north) and its stairs
  c.rect(24, 8, 45, 17, T.metalDark);
  c.rect(24, 17, 45, 17, K.cw("neon-barrier", "cyan"));
  for (let x = 30; x <= 33; x++) { c.set(x, 17, K.cf("hangar-guideline", "hazard")); c.set(x, 18, K.cf("hangar-guideline", "hazard")); }
  // the helipad: a black disc, a yellow ring, a white H
  const hc = [35, 12.5];
  c.paint((x, y) => Math.hypot(x + 0.5 - hc[0] - 0.5, y + 0.5 - hc[1] - 0.5) <= 5.3, T.stoneBlack);
  c.paint((x, y) => { const d = Math.hypot(x + 0.5 - hc[0] - 0.5, y + 0.5 - hc[1] - 0.5); return d <= 5.3 && d > 4.2; }, T.roadMarkY);
  for (let y = 10; y <= 15; y++) { c.set(33, y, T.roadMark); c.set(37, y, T.roadMark); }
  for (let x = 33; x <= 37; x++) c.set(x, 12, T.roadMark);
  // ---- the roof-access hut (south-west): a small building with a lit door
  tower(c, T, { x0: 8, y0: 33, x1: 15, y1: 40, face: 3, seed: 61, lit: 0.6, windows: ["winAmber", "winCyan"], wall: "faceGrey" });
  c.set(15, 38, T.walkDark); c.set(15, 37, T.walkDark); c.set(15, 36, T.walkDark);
  for (let y = 36; y <= 38; y++) c.set(14, y, T.walkDark);
  c.rect(15, 36, 15, 38, T.walkDark);
  // ---- the billboard's back: a long steel frame above the north edge, glowing at its seams
  for (let x = 18; x <= 44; x++) for (let y = 3; y <= 6; y++) c.set(x, y, K.cw(y % 2 ? "cable-rack-wall" : "utility-pipe-wall", "steel"));
  for (let x = 18; x <= 44; x++) c.set(x, 7, T[x % 3 === 0 ? "neonMag" : "neonViolet"]);
  for (const x of [18, 24, 31, 38, 44]) for (let y = 3; y <= 6; y++) c.set(x, y, T.faceSteel);
  // ---- the antenna mast (north-west corner): base, shaft, arms and a red beacon
  for (let y = 9; y <= 11; y++) for (let x = 13; x <= 16; x++) c.set(x, y, T.faceSteel);
  for (let y = 2; y <= 8; y++) c.set(15, y, T.faceSteel);
  for (let x = 12; x <= 18; x++) c.set(x, 5, T.faceSteel);
  for (let x = 13; x <= 17; x++) c.set(x, 3, T.faceSteel);
  c.set(15, 1, T.neonRed); c.set(15, 2, T.neonRed);
  // ---- the hover-craft on its pad: canopy, body, a magenta stripe, cyan underglow
  const craft = (x, y) => {
    for (let dx = 1; dx <= 3; dx++) c.set(x + dx, y, T[dx === 2 ? "glassBright" : "faceWhite"]);
    for (let dx = 0; dx <= 4; dx++) c.set(x + dx, y + 1, T[dx === 2 ? "neonMag" : "faceWhite"]);
    for (let dx = 1; dx <= 3; dx++) c.set(x + dx, y + 2, T.neonCyan);
  };
  c.rect(39, 11, 45, 16, T.metal);
  craft(41, 12);
  // ---- the west island: a lower roof with a bridge; the east island: the antenna farm with a longer one
  c.rect(2, 20, 8, 32, T.walkDark); c.rect(2, 20, 8, 20, T.neonCyan); c.rect(2, 32, 8, 32, T.neonCyan); c.rect(2, 20, 2, 32, T.neonCyan);
  c.rect(9, 25, 11, 27, T.metalDark); c.rect(9, 24, 11, 24, K.cw("neon-barrier", "cyan")); c.rect(9, 28, 11, 28, K.cw("neon-barrier", "cyan"));
  c.rect(52, 14, 63, 36, T.walkDark); c.rect(52, 14, 63, 14, T.neonCyan); c.rect(52, 36, 63, 36, T.neonCyan); c.rect(63, 14, 63, 36, T.neonCyan);
  c.rect(48, 23, 51, 26, T.metalDark); c.rect(48, 22, 51, 22, K.cw("neon-barrier", "magenta")); c.rect(48, 27, 51, 27, K.cw("neon-barrier", "magenta"));
  // a doorway through the main roof's east lip and west lip to the bridges
  for (const y of [25, 26, 27]) { c.set(12, y, T.metalDark); }
  for (const y of [23, 24, 25, 26]) c.set(47, y, T.metalDark);
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: 16, y: 37 };
  const field = near(c, 24, 30), access = near(c, 31, 15), stairTop = access, garden = near(c, 36, 36), westIsland = near(c, 5, 26), eastIsland = near(c, 58, 25), mast = near(c, 16, 13);
  const routes = {
    toField: routeBetween(c, [entry.x, entry.y], [field.x, field.y], { wide: 2 }),
    toStair: routeBetween(c, [field.x, field.y], [access.x, access.y], { wide: 3 }),
    toMast: routeBetween(c, [access.x, access.y], [mast.x, mast.y], { wide: 3 }),
    toGarden: routeBetween(c, [field.x, field.y], [garden.x, garden.y], { wide: 3 }),
    toWest: routeBetween(c, [field.x, field.y], [westIsland.x, westIsland.y], { wide: 2 }),
    toEast: routeBetween(c, [garden.x, garden.y], [eastIsland.x, eastIsland.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, field, access, stairTop, garden, westIsland, eastIsland, mast].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // service deck: generators, tanks, pipes, a dish, vents
  placeAll(c, [[o("generator", "steel"), 17, 30], [o("generator", "steel"), 19, 30], [o("storage-tank", "steel"), 22, 29], [o("storage-tank", "steel"), 25, 29], [o("pipe-junction", "steel"), 20, 33], [o("valve-station", "steel"), 24, 34], [o("boiler", "rust"), 17, 35], [o("satellite-dish", "steel"), 26, 36], [o("turbine", "steel"), 22, 37], [o("fuel-drum-stack"), 27, 31], [o("pallet-stack"), 15, 31], [o("cargo-crate"), 21, 36]]);
  // the middle deck: AC units, a solar canopy and a vent stack scattered between the zones
  c.scatter([o("generator", "steel"), o("storage-tank", "steel"), o("pipe-junction", "steel"), o("solar-canopy"), o("satellite-dish", "steel")], { region: (x, y) => x >= 14 && x <= 46 && y >= 19 && y <= 31 && mainRoofCell(x, y), count: 9, spacing: 5 });
  function mainRoofCell(x, y) { return c.isFloorAt(x, y); }
  // the helipad: edge lights, a windsock mast, a drone dock and fuel
  for (const [x, y] of [[26, 9], [26, 16], [44, 9], [44, 16], [35, 8], [30, 9], [40, 9]]) placeAll(c, [[o("signal-tower", "amber"), x, y]]);
  placeAll(c, [[o("drone-dock", "steel"), 42, 15], [o("fuel-drum-stack"), 25, 14], [o("scanner", "steel"), 31, 12]]);
  // the garden: planters in rows, benches, a pavilion of lanterns, a drinks kiosk
  for (let x = 30; x <= 43; x += 3) { placeAll(c, [[o("hydroponic-planter"), x, 33], [o("hydroponic-planter"), x, 38]]); }
  placeAll(c, [[o("park-bench"), 34, 35], [o("park-bench"), 38, 35], [o("round-table"), 36, 34], [o("street-kiosk"), 42, 36], [o("park-bench"), 31, 36], [o("stone-lantern"), 33, 32], [o("stone-lantern"), 40, 32]]);
  // the antenna: dishes and signal masts at its foot
  placeAll(c, [[o("satellite-dish", "steel"), 17, 12], [o("signal-tower", "red"), 13, 12], [o("signal-tower", "red"), 17, 9], [o("data-pillar", "cyan"), 18, 14]]);
  // the islands: a dish array to the east, a lone bench and planters on the small roof to the west
  for (const [x, y] of [[54, 17], [58, 17], [61, 17], [54, 21], [60, 22], [55, 28], [60, 29], [54, 33], [59, 33]]) placeAll(c, [[o("satellite-dish", "steel"), x, y]]);
  placeAll(c, [[o("signal-tower", "cyan"), 56, 25], [o("signal-tower", "cyan"), 61, 25], [o("generator", "steel"), 62, 20], [o("signal-tower", "magenta"), 6, 22], [o("park-bench"), 4, 26], [o("hydroponic-planter"), 3, 30], [o("hydroponic-planter"), 7, 30]]);
  const drows = [];
  // helipad markings and wind-blown things; a warm light on the garden; condensation on the machines
  for (const x of [31, 32]) drows.push([D("hazard-symbol"), x, 16]);
  for (const [x, y] of [[28, 11], [28, 14], [43, 13], [37, 9]]) drows.push([D("warning-stripe"), x, y]);
  for (const [x, y] of [[30, 34], [32, 37], [35, 37], [38, 33], [41, 38], [43, 34]]) drows.push([D(["flower", "tulip", "daisy", "potted-plant", "small-bush", "herb-clump"][Math.floor(hash2(x, y, 3) * 6)]), x, y]);
  for (const [x, y] of [[18, 32], [21, 33], [24, 31], [16, 34]]) drows.push([D("steam-vent"), x, y], [D("pipe-segment"), x + 1, y + 2]);
  for (const [x, y] of [[20, 24], [27, 22], [33, 26], [38, 22], [41, 27], [23, 27]]) drows.push([D(["oil-stain", "rust-patch", "loose-cable", "cable-bundle", "pressure-gauge", "cardboard-stack"][Math.floor(hash2(x, y, 4) * 6)]), x, y]);
  for (const [x, y] of [[16, 36], [16, 35]]) drows.push([D("neon-arrow", "glowCyan", { orientation: 0 }), x + 1, y]);
  for (const [x, y] of [[48, 24], [50, 25], [10, 25], [11, 26]]) drows.push([D("warning-hologram", "cyan"), x, y]);
  drows.push([D("small-antenna"), 14, 14], [D("small-antenna"), 20, 11], [D("small-antenna"), 56, 20], [D("small-antenna"), 61, 31]);
  placeDecos(c, drows);

  // ---- lights: the roof is lit by a few colours — edge cyan, helipad amber, billboard magenta, a red beacon
  c.light(15.5, 2, 9, "#ff2a3a", 0.9, { flicker: 0.14 });
  for (let x = 20; x <= 42; x += 4) c.light(x + 0.5, 8, 7, x % 8 === 0 ? "#ff2fb4" : "#9a5cff", 0.8);
  for (const [x, y] of [[26, 9], [26, 16], [44, 9], [44, 16], [35, 8], [30, 9], [40, 9]]) c.light(x + 0.5, y + 0.5, 3.6, "#ffb02e", 0.7, { flicker: 0.04 });
  c.light(35.5, 13, 8, "#ffe9a0", 0.5);
  c.light(43.5, 14, 6, "#1ee6ff", 0.8);
  for (let x = 30; x <= 44; x += 3) c.light(x + 0.5, 35.5, 4.4, "#ffb86a", 0.55, { flicker: 0.04 });
  for (const [x, y, color] of [[13, 24, "#1ee6ff"], [20, 40, "#ff2fb4"], [30, 41, "#1ee6ff"], [46, 14, "#ff2fb4"], [46, 36, "#1ee6ff"], [26, 8, "#ff2fb4"], [3, 26, "#ff2fb4"], [58, 15, "#1ee6ff"], [58, 35, "#ff2fb4"]]) c.light(x + 0.5, y + 0.5, 7, color, 0.5);
  for (const [x, y] of [[56, 25], [61, 25], [54, 17], [60, 29]]) c.light(x + 0.5, y + 0.5, 3.4, "#ff2a3a", 0.6, { flicker: 0.13 });
  c.light(9.5, 38, 4.5, "#ffd070", 0.8); c.light(16, 37, 5, "#ffd070", 0.55);
  debugDump(c, "fm21-06");

  const scene = makeScene({
    id: "fm21-06-atmosphere", name: "高層ビル屋上 — 雲の上の夜",
    description: "A tower roof at night: cyan lips along the edges, a magenta billboard glow above the helipad, a red beacon, warm lanterns in the garden, and the whole city glittering a very long way below.",
    palette: { ...BASE_PALETTE, base: "#0e1430", secondary: "#1c2850", accent: "#1ee6ff", light: "#ff2fb4" },
    ambientColor: "#7a8ad8", ambientIntensity: 0.7,
    fog: { mode: "low-ground", color: "#4a5a9a", opacity: 0.2, speed: 0.05, scale: 3 },
    grading: [{ type: "color-tint", color: "#7a90ff", strength: 0.09 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.4, blur: 1.8 }, { type: "vignette", strength: 0.34 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["reveal", "fragmented", "layered"], densityClass: "low",
    themeStatement: "超高層ビルの屋上の夜。屋上は縁をシアンの光で縁取られ、その先は遥か下の街の灯りが広がる。機械室の小屋から出ると機械の野が開け、南には庭園のテラス、北の一段高いデッキにヘリパッドとホバークラフト、背後に巨大な広告板の裏の骨組みが立つ。三つの島を細い空中橋が結ぶ。",
    primaryLandmark: { description: "北の一段高いデッキのヘリパッド（黒い円盤、黄色い輪、白いH、縁に停まる白いホバークラフト、背後の巨大広告板の裏側の骨組みとマゼンタの光）", cells: [[24, 3], [45, 17]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "機械室の小屋の出口（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ヘリパッドの階段の上" },
      exit: { ...mast, passableRequired: true, note: "北西のアンテナの根元" },
      exits: [],
      secondaryLandmarks: [{ id: "machineField", ...field, note: "機械の野" }, { id: "gardenTerrace", ...garden, note: "南の庭園テラス" }, { id: "westIsland", ...westIsland, note: "西の低い屋上" }, { id: "antennaFarm", ...eastIsland, note: "東のアンテナ群の島" }, { id: "antennaMast", ...mast, note: "赤い灯りを頂くアンテナ" }],
      activityZones: [{ id: "middleDeck", ...near(c, 30, 24) }],
      quietZones: [{ id: "garden", ...near(c, 38, 36) }]
    },
    requiredConnections: [["entry", "machineField"], ["machineField", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["machineField", "gardenTerrace"], ["machineField", "westIsland"], ["gardenTerrace", "antennaFarm"]],
    protectedRoutes: [
      protectedRoute(c, { id: "hut-to-field", from: "entry", to: "machineField", waypoints: routes.toField, purpose: "小屋から機械の野へ", narrowIntent: "機械の間の通路は細い道として意図" }),
      protectedRoute(c, { id: "field-to-helipad", from: "machineField", to: "primaryLandmarkAccess", waypoints: routes.toStair, purpose: "機械の野から中央デッキを抜けてヘリパッドの階段へ" }),
      protectedRoute(c, { id: "helipad-to-mast", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toMast, purpose: "ヘリパッドから北西のアンテナへ" }),
      protectedRoute(c, { id: "field-to-garden", from: "machineField", to: "gardenTerrace", waypoints: routes.toGarden, purpose: "機械の野から南の庭園へ" }),
      protectedRoute(c, { id: "to-west-island", from: "machineField", to: "westIsland", waypoints: routes.toWest, purpose: "西の空中橋を渡って低い屋上へ", narrowIntent: "空中橋は三マス幅の細い橋として意図" }),
      protectedRoute(c, { id: "to-antenna-farm", from: "gardenTerrace", to: "antennaFarm", waypoints: routes.toEast, purpose: "東の空中橋を渡ってアンテナ群の島へ", narrowIntent: "空中橋は四マス幅の細い橋として意図" })
    ],
    visualSelfQa: SELF_QA["fm21-06"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes: { ...routes, stairTop } };
}

export function rooftopSource() {
  const { c, scene, review, entry } = designRooftop();
  return toSource(c, {
    canonicalId: "FM21-06", id: "fm21-06", name: "高層ビル屋上",
    description: "超高層ビルの屋上。機械の野、庭園、ヘリパッド、アンテナ、空中橋で結ばれた三つの島、遥か下に広がる街の灯り。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "rooftop", "helipad", "skyline"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
