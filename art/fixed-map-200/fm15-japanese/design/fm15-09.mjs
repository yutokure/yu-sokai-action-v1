// FM15-09 竹林の小道 — a winding stone path through a bamboo grove.
//
// The path is a corridor of green: walls of tall bamboo close in on both sides,
// the narrow stone path swings left and right, crosses a stream on a plank bridge
// and passes a little clearing of weathered Jizo statues. Shafts of light fall
// through the canopy along the way (the lights), and the last bend opens on a tiny
// moss clearing with a thatched hermitage behind a bamboo fence, a stone lantern
// and a water basin — the Primary Landmark, hidden until the final turn.
// Corridor + Reveal + Organic. The only map in the pack that is nearly all green.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 52, H = 36;

export function designBambooPath() {
  const c = new Canvas({ width: W, height: H, seed: 1509 });
  japaneseKit(c);

  // ================================================================ terrain
  // The grove is a field of bamboo clumps standing on straw-coloured leaf litter, not a
  // flat green mass: the Core bamboo-grove object (three jointed culms with leaf tufts)
  // is repeated at close, slightly staggered intervals on both sides of the path, and
  // single-cell stalk-and-shade stripes with pale node bands close the far edges.
  c.fillAll("bambooLeaf");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.66, "moss");
  // the path: leaf-litter flank, a dirt bed and stepping slabs
  const spine = curve([[3, 30], [9, 29], [15, 25], [14.5, 18.5], [19, 12.5], [27, 10.5], [33, 14.5], [34, 21], [39, 25], [45, 21.5], [45.5, 14], [43, 9.5]], 12);
  c.stroke(spine, 4.6, "bambooLeaf", { jitter: 1.1, seed: 31 });
  c.stroke(spine, 2.1, "trail", { jitter: 0.3, seed: 32 });
  c.stroke(spine, 1.2, (x, y) => (c.noise(x, y, 1.6, 2) > 0.5 ? "stoneMoss" : "stone"), { seed: 33 });
  // the stream and its plank bridge
  const stream = [[24, 1], [25.5, 6], [26.5, 11], [24.5, 16], [26, 22], [25, 28], [26.5, 34]];
  c.stroke(curve(stream, 10), 2.3, "bank", { seed: 41 });
  c.stroke(curve(stream, 10), 1.2, "shallowJade", { seed: 42 });
  c.rect(24, 9, 29, 12, "woodDark"); c.rect(24, 10, 29, 11, "wood");
  // the Jizo clearing (west) and a moss resting place (south)
  c.ellipse(8.5, 17.5, 4.3, 3.6, "bambooLeaf"); c.ellipse(8.5, 17.5, 3, 2.4, "moss");
  c.stroke([[12.5, 20], [10.5, 18.8]], 1.3, "trail", { seed: 44 });
  c.ellipse(33, 29.5, 4.4, 3.2, "bambooLeaf"); c.ellipse(33, 29.8, 3, 2, "moss");
  c.stroke([[34, 22], [33.5, 26.5]], 1.3, "trail", { seed: 45 });
  // the hermitage clearing at the end of the path
  c.ellipse(43.5, 8, 7, 5.6, "bambooLeaf"); c.ellipse(43.5, 8.4, 5.6, 4.2, "moss"); c.ellipse(43.5, 9.2, 3.8, 2.6, "gravel");
  // hermitage: thatched roof, wooden front, a small engawa
  c.rect(40, 2, 47, 3, "thatch");
  for (let y = 2; y <= 4; y++) for (let x = 39; x <= 48; x++) c.set(x, y, (x + y) % 2 ? "thatch" : "thatchB");
  for (let x = 39; x <= 48; x++) c.set(x, 5, x % 2 ? "shojiDay" : "latticeLight");
  c.rect(42, 5, 45, 5, "door"); c.rect(43, 5, 44, 5, "woodDark");
  c.rect(41, 6, 46, 6, "woodPale");
  // bamboo fence around the yard
  for (const x of [37, 38, 49, 50]) for (let y = 5; y <= 11; y++) if (c.isFloorAt(x, y) && (x === 38 || x === 49)) c.set(x, y, "fence");
  // the far edge of the grove: stalks, node bands and shade, slipping sideways every few rows
  c.paint((x, y) => x < 3 || y < 2 || x > W - 4 || y > H - 3, (x, y) => {
    const phase = Math.floor(hash2(Math.floor(y / 6), 3, 11) * 2);
    const u = (x + phase) % 2;
    if (u === 1) return "bambooShade";
    if ((y + x * 3) % 4 === 0) return "bambooNode";
    return (x + phase) % 4 === 0 ? "bamboo" : "bambooLight";
  });
  c.seal("bambooShade");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["lanternMoss", 41, 8], ["lanternMoss", 46, 8], ["bonsai", 40, 6], ["lowTableTea", 47, 7], ["teaStand", 42, 10], ["gardenRockMoss", 44, 10], ["gardenRock", 39, 10]]);
  // the Jizo row: weathered stone figures in the clearing
  placeAll(c, [["guardianMoss", 6, 16], ["guardianMoss", 8, 15], ["guardianMoss", 10, 16], ["guardianMoss", 6, 19], ["guardianMoss", 10, 19], ["gravestone", 8, 19], ["lanternMoss", 8, 17]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 30), crossing = near(c, 26, 11), fork = near(c, 34, 21), jizo = near(c, 8, 18), rest = near(c, 33, 29), access = near(c, 43, 8), basin = near(c, 41, 10), turn = near(c, 15, 24);
  const routes = {
    toTurn: routeBetween(c, [entry.x, entry.y], [turn.x, turn.y], { wide: 2 }),
    toJizo: routeBetween(c, [turn.x, turn.y], [jizo.x, jizo.y], { wide: 1 }),
    toBridge: routeBetween(c, [turn.x, turn.y], [crossing.x, crossing.y], { wide: 2 }),
    toFork: routeBetween(c, [crossing.x, crossing.y], [fork.x, fork.y], { wide: 2 }),
    toRest: routeBetween(c, [fork.x, fork.y], [rest.x, rest.y], { wide: 1 }),
    toHermitage: routeBetween(c, [fork.x, fork.y], [access.x, access.y], { wide: 2 }),
    toBasin: routeBetween(c, [access.x, access.y], [basin.x, basin.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // standing bamboo clumps: a staggered field that walls the path on both sides (blocking,
  // never on the path bed, the clearings or the reserved routes); gaps are left on purpose
  const nearPath = (x, y) => spine.some(([sx, sy]) => Math.hypot(sx - (x + 1), sy - (y + 1)) < 2.3);
  const floorOk = new Set([c.tok("bambooLeaf"), c.tok("moss")]);
  let clumps = 0;
  const plant = (gx, gy, seed, skip) => {
    if (hash2(gx, gy, seed) < skip || nearPath(gx, gy)) return;
    if (c.put(hash2(gx, gy, 17) < 0.7 ? "bamboo" : "bambooPale", gx, gy, { removable: true, allowOn: tok => floorOk.has(tok) })) clumps++;
  };
  // triples of touching clump columns with a one-cell alley between them (period 7), so every
  // gap stays connected to open ground; each band of rows slides sideways so the alleys wander
  for (let gy = 2; gy < H - 4; gy += 2) {
    const slide = Math.floor(hash2(Math.floor(gy / 6), 7, 3) * 7);
    for (let gx = 3 + slide - 7; gx < W - 5; gx += 7) for (const off of [0, 2, 4]) if (gx + off >= 3) plant(gx + off, gy, 13, 0.06);
  }
  // bamboo fences (takegaki) edge the clearings and the last stretch to the hermitage
  placeAll(c, [["bambooScreen", 40, 12], ["bambooScreen", 46, 12], ["bambooScreen", 36, 17], ["bambooScreen", 38, 27], ["bambooScreen", 30, 26], ["bambooScreen", 5, 21], ["bambooScreen", 11, 14]]);
  // lanterns at the turns, a stone marker, a few stepping rocks and fallen culms
  placeAll(c, [["lanternMoss", 10, 28], ["lanternMoss", 17, 20], ["lanternMoss", 21, 12], ["lanternMoss", 30, 12], ["lanternMoss", 36, 19], ["lanternMoss", 41, 24], ["lantern", 46, 19]]);
  placeAll(c, [["standingStone", 5, 28], ["gardenRockMoss", 18, 27], ["gardenRockMoss", 31, 8], ["log", 14, 14], ["log", 30, 24], ["tideRock", 25, 22], ["tideRock", 27, 18], ["root", 22, 25], ["gardenRockMoss", 40, 18]]);
  // the rest spot: a bench and a tea stand
  placeAll(c, [["bench", 32, 29], ["teaStand", 34, 31], ["hearth", 31, 31]]);
  const repair = c.ensureConnected(() => "bambooDeep");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the Jizo clearing: offerings, candles, prayer papers
  placeDecos(c, [["offering", 7, 17], ["offering", 9, 17], ["candle", 7, 18], ["candle", 9, 18], ["prayer", 6, 17], ["prayer", 10, 17], ["incense", 8, 16], ["cloth", 5, 17], ["mossPatch", 7, 15], ["flower", 9, 20]]);
  // the hermitage: firewood, broom, a washed cup and bowl, drying herbs
  placeDecos(c, [["firewood", 40, 5], ["broom", 41, 7], ["bucket", 47, 6], ["cup", 47, 8], ["bowl", 41, 10], ["herb", 45, 7], ["pot", 46, 6], ["lantern", 42, 6], ["lantern", 45, 6], ["scroll", 48, 6], ["rope", 40, 7]]);
  // the rest spot
  placeDecos(c, [["cup", 33, 29], ["dango", 34, 30], ["firewood", 30, 30], ["cushion", 32, 28], ["leaves", 35, 29]]);
  // the stream: lily pads and reeds
  c.scatterDeco(["lilyPad", "reed", "cattail", "duckweed", "fern"], { region: (x, y) => x >= 22 && x <= 29, count: 20, spacing: 2.2, allowOn: on("shallowJade", "bank") });
  // the grove floor: bamboo leaves, fern, moss, shoots, small mushrooms
  c.scatterDeco(["leaves", "leaves", "fern", "mossPatch", "tall", "tuft", "sapling", "mushroom", "rootSprout"], { region: (x, y) => true, count: 130, spacing: 1.9, allowOn: on("bambooLeaf", "moss", "trail") });
  c.scatterDeco(["pebbles", "leaves"], { region: (x, y) => true, count: 22, spacing: 3, allowOn: on("stone", "stoneMoss") });
  placeDecos(c, [["cloudWisp", 20, 12], ["cloudWisp", 35, 18], ["cloudWisp", 13, 22], ["cloudWisp", 44, 12]]);

  // ================================================================ lights
  // shafts of daylight falling through the grove, one every few paces along the path
  const shafts = [[8, 29.5], [14, 25.5], [14.5, 19], [20, 12.5], [27, 11], [31.5, 13], [34, 20], [38, 24.5], [44, 22], [45.5, 14.5], [8.5, 17.5], [33, 29.5]];
  shafts.forEach(([x, y], i) => c.light(x, y, 3.8 + (i % 3) * 0.6, i % 2 ? "#f4fcc8" : "#e6fbd8", 0.7 - (i % 3) * 0.06));
  c.light(43.5, 7.5, 7, "#fff4c8", 0.85);
  c.light(44.5, 6.5, 3.2, "#ffc878", 0.55, { flicker: 0.05 });

  const scene = makeScene({
    id: "fm15-09-green-grove",
    name: "竹林の小道 — 木漏れ日",
    description: "Green light through a bamboo canopy: a narrow path of stone and leaves, shafts of pale gold falling on it every few paces, a faint mist between the stems.",
    palette: { ...BASE_PALETTE, base: "#3a6a42", secondary: "#8ac078", accent: "#d8b84a", surface: "#d8e8c0", emissive: "#f4fcc8", light: "#f0fcd0", leaf: "#6ab04a", stem: "#8ab45a" },
    ambientColor: "#a8d89a",
    ambientIntensity: 0.84,
    fog: { mode: "low-ground", color: "#d8f0cc", opacity: 0.15, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#8ee08a", strength: 0.12 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.34, blur: 1.7 }, { type: "vignette", strength: 0.38 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "reveal", "organic"],
    densityClass: "medium",
    themeStatement: "竹林を抜ける細い石の小道。両側を竹の壁が迫り、道は左右に曲がり、板橋で小川を渡り、苔むした地蔵の空き地を過ぎる。木漏れ日が数歩ごとに道を照らし、最後の曲がり角で竹垣の奥の草庵が開ける。",
    primaryLandmark: { description: "小道の終点の草庵（茅葺の屋根、縁側と戸、竹垣、苔の石灯籠、手水の石、苔の小さな空き地）", cells: [[43, 4], [44, 5]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "竹林の入口、小道の西端" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "草庵の庭の中央" },
      exit: { ...basin, passableRequired: true, note: "手水の石の前" },
      exits: [],
      secondaryLandmarks: [{ id: "firstTurn", ...turn, note: "最初の大きな曲がり" }, { id: "jizoClearing", ...jizo, note: "地蔵の空き地" }, { id: "plankBridge", ...crossing, note: "小川の板橋" }, { id: "fork", ...fork, note: "分かれ道" }, { id: "restSpot", ...rest, note: "休み処" }],
      activityZones: [{ id: "hermitageYard", ...near(c, 43, 9) }],
      quietZones: [{ id: "lowerGrove", ...near(c, 20, 29) }]
    },
    requiredConnections: [["entry", "firstTurn"], ["firstTurn", "jizoClearing"], ["firstTurn", "plankBridge"], ["plankBridge", "fork"], ["fork", "restSpot"], ["fork", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-first-turn", from: "entry", to: "firstTurn", waypoints: routes.toTurn, purpose: "竹林の入口から最初の曲がりへ", narrowIntent: "竹の壁に挟まれた小道は細い道として意図" }),
      protectedRoute(c, { id: "turn-to-jizo", from: "firstTurn", to: "jizoClearing", waypoints: routes.toJizo, purpose: "最初の曲がりから西の地蔵の空き地へ", narrowIntent: "竹林の脇道は細い道として意図" }),
      protectedRoute(c, { id: "turn-to-bridge", from: "firstTurn", to: "plankBridge", waypoints: routes.toBridge, purpose: "曲がりを抜けて小川の板橋へ", narrowIntent: "竹の壁に挟まれた小道は細い道として意図" }),
      protectedRoute(c, { id: "bridge-to-fork", from: "plankBridge", to: "fork", waypoints: routes.toFork, purpose: "板橋を渡り分かれ道へ", narrowIntent: "竹の壁に挟まれた小道は細い道として意図" }),
      protectedRoute(c, { id: "fork-to-rest", from: "fork", to: "restSpot", waypoints: routes.toRest, purpose: "分かれ道から南の休み処へ", narrowIntent: "竹林の脇道は細い道として意図" }),
      protectedRoute(c, { id: "fork-to-hermitage", from: "fork", to: "primaryLandmarkAccess", waypoints: routes.toHermitage, purpose: "分かれ道から最後の曲がりを抜け草庵の庭へ", narrowIntent: "竹の壁に挟まれた小道は細い道として意図" }),
      protectedRoute(c, { id: "yard-to-basin", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toBasin, purpose: "草庵の庭から手水の石へ", narrowIntent: "庭の石の間は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-09");
  return { c, scene, review, repair, routes };
}

export function bambooPathSource() {
  const { c, scene, review } = designBambooPath();
  return toSource(c, {
    canonicalId: "FM15-09",
    id: "fm15-09",
    name: "竹林の小道",
    description: "竹の壁に挟まれた細い石の小道。板橋で小川を渡り、地蔵の空き地を過ぎ、木漏れ日の中を最後の曲がり角まで行くと草庵が現れる。",
    tags: ["fixed-map-200", "fm-15", "japanese", "bamboo", "path", "hermitage", "komorebi"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-bamboo-path",
    package: PACKAGE,
    scene,
    review
  });
}
