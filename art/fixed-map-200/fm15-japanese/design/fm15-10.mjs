// FM15-10 妖異の夜の旧街道 — the old highway on the night the spirits walk.
//
// A disused stretch of the old post road under a violet sky. Black pines line the
// way; the ruined checkpoint gate of the barrier (the Primary Landmark) stands
// across the road with a ring of foxfire floating round it; a collapsed tea house
// on the west side keeps its cobwebs and a lamp that is still, somehow, lit; at
// the crossroads a circle of weathered Jizo statues watches a faded summoning ring;
// and to the north the road climbs through a tunnel of torii to a fox shrine where
// the blue lanterns burn. Landmark Chain + Reveal; the only blue-violet night map
// and the only one with a deliberately eerie, mismatched dressing: that is its theme.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 52;

// A torii on a vertical road at x = cx: two pillars and overhead beams (floor).
function toriiGate(c, cx, y0, half) {
  c.rect(cx - half - 1, y0, cx - half - 1, y0 + 2, "vermilion");
  c.rect(cx + half + 1, y0, cx + half + 1, y0 + 2, "vermilion");
  c.rect(cx - half - 2, y0, cx - half - 2, y0, "vermilionB"); c.rect(cx + half + 2, y0, cx + half + 2, y0, "vermilionB");
  c.rect(cx - half, y0, cx + half, y0, "lacquer");
  c.rect(cx - half, y0 + 1, cx + half, y0 + 1, "lacquer");
}

export function designYokaiHighway() {
  const c = new Canvas({ width: W, height: H, seed: 1510 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("grassDeep");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.58, "forestDeep");
  c.paint((x, y) => c.noise(x + 20, y, 3, 2) > 0.7, "mossDeep");
  c.paint((x, y) => c.noise(x + 80, y, 6, 3) > 0.62, "cedarDeep");
  c.paint((x, y) => c.noise(x + 130, y, 2.5, 2) > 0.78, "night");
  // the road: gravel flank, dark dirt bed
  const road = curve([[2, 41], [10, 42.5], [18, 38.5], [26, 33.5], [32, 29], [38, 27.5], [46, 28.5], [52, 25], [56, 21], [56, 12], [56, 8]], 12);
  c.stroke(road, 3.6, "gravel", { jitter: 0.6, seed: 71 });
  c.stroke(road, 2.4, "dirt", { jitter: 0.25, seed: 72 });
  c.stroke(road, 1.1, (x, y) => (c.noise(x, y, 2, 2) > 0.62 ? "stone" : "trail"), { seed: 73 });
  // the barrier: a paved apron round the ruined gate
  c.disc(33, 29.5, 6.2, "gravel"); c.disc(33, 29.5, 4.6, "stone");
  // the crossroads and the summoning ring
  c.disc(49, 26.5, 6, "gravel"); c.disc(49, 26.5, 4.2, "stone"); c.disc(49, 26.5, 3.2, "stoneWarm"); c.disc(49, 26.5, 2.2, "stone");
  // side lanes: to the tea house (west) and to the pond (north-west)
  c.stroke([[18, 38.5], [17, 34.5]], 1.4, "dirt", { seed: 74 });
  c.stroke([[26, 33.5], [24, 28], [19, 22], [15, 16]], 1.3, "dirt", { seed: 75 });
  // the collapsed tea house (west): broken tiled roof, rotten floor inside
  c.rect(12, 30, 22, 37, "plasterShade");
  for (let y = 30; y <= 33; y++) for (let x = 12; x <= 22; x++) c.set(x, y, (x + y) % 2 ? "kawaraDark" : "kawaraDarkB");
  for (let x = 12; x <= 22; x++) c.set(x, 34, x % 2 ? "lattice" : "shojiDay");
  c.rect(14, 31, 17, 33, "woodDark"); c.rect(19, 32, 20, 33, "woodDark");           // holes in the roof show the floor
  c.rect(13, 35, 21, 36, "woodDark"); c.rect(14, 35, 20, 35, "wood");
  c.rect(16, 34, 18, 34, "woodPale");                                                // the way in
  c.rect(16, 37, 18, 37, "gravelDark");
  // the pond of foxfire (north-west)
  c.ellipse(11, 14, 6.6, 4.6, "shallowJade"); c.ellipse(11, 14, 4.6, 3, "deepWaterWall");
  c.ellipse(15.5, 17.5, 2.2, 1.6, "moss");
  // the torii tunnel on the north road
  for (const y0 of [21, 16, 11]) toriiGate(c, 56, y0, 2);
  // the fox shrine at the head of the road
  c.rect(49, 1, 63, 7, "plasterShade");
  for (let y = 1; y <= 4; y++) for (let x = 50; x <= 62; x++) c.set(x, y, (x + y) % 2 ? "copper" : "copperB");
  for (let x = 50; x <= 62; x++) c.set(x, 5, x % 3 === 0 ? "vermilion" : x % 3 === 1 ? "shoji" : "lattice");
  c.rect(54, 5, 58, 5, "woodDark"); c.rect(55, 5, 57, 5, "stoneDark");
  c.rect(52, 6, 60, 7, "stone"); c.rect(53, 7, 59, 7, "gravel");
  // the barrier gate (Primary Landmark): ruined pillars, broken beam and fallen fence
  c.rect(28, 25, 29, 28, "vermilionB"); c.rect(37, 26, 38, 28, "vermilionB");        // the right pillar broken short
  c.rect(26, 24, 29, 24, "lacquerBlack"); c.rect(30, 24, 33, 24, "lacquer");          // beam: the left half survives over the road
  c.rect(29, 25, 29, 25, "lacquerBlack");
  c.rect(30, 24, 31, 24, "lacquer");
  c.rect(24, 27, 27, 28, "fenceDark"); c.rect(39, 27, 42, 28, "fenceDark"); c.rect(25, 31, 27, 31, "fenceDark"); c.rect(40, 31, 42, 31, "fenceDark");
  c.seal("cedarDeep");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["brokenArch", 31, 26], ["ruinedColumn", 36, 26], ["ruinedColumn", 27, 29], ["columnRed", 28, 29], ["guardianMoss", 30, 32], ["guardianMoss", 36, 31], ["lanternGlow", 33, 32], ["gravestone", 39, 30], ["bareTree", 35, 24]]);
  // the Jizo circle around the crossroads
  ringPlaceCircle(c, ["guardianMoss", "guardian", "guardianMoss"], 49, 26, 4.6, 8);
  placeAll(c, [["monument", 48, 26]]);
  // the tea house: low tables, a toppled screen, a hearth with a glow
  placeAll(c, [["lowTableTea", 14, 36], ["screen", 20, 35], ["hearth", 13, 35], ["bench", 17, 36], ["lowTableDish", 19, 36]]);
  // the fox shrine
  placeAll(c, [["altar", 56, 6], ["guardianMoss", 52, 8], ["guardianMoss", 60, 8], ["lanternGlow", 54, 8], ["lanternGlow", 58, 8], ["bell", 61, 6]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 41), teaHouse = near(c, 17, 35), approach = near(c, 33, 31), gatePass = near(c, 33, 27), cross = near(c, 47, 28), tunnel = near(c, 56, 20), shrine = near(c, 56, 8), pond = near(c, 15, 18), willow = near(c, 11, 18);
  const routes = {
    toTea: routeBetween(c, [entry.x, entry.y], [teaHouse.x, teaHouse.y], { wide: 2 }),
    toGate: routeBetween(c, [teaHouse.x, teaHouse.y], [approach.x, approach.y], { wide: 2 }),
    throughGate: routeBetween(c, [approach.x, approach.y], [gatePass.x, gatePass.y], { wide: 2 }),
    toCross: routeBetween(c, [gatePass.x, gatePass.y], [cross.x, cross.y], { wide: 2 }),
    toTunnel: routeBetween(c, [cross.x, cross.y], [tunnel.x, tunnel.y], { wide: 2 }),
    toShrine: routeBetween(c, [tunnel.x, tunnel.y], [shrine.x, shrine.y], { wide: 2 }),
    toPond: routeBetween(c, [approach.x, approach.y], [pond.x, pond.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the pine avenue: black pines on both shoulders of the road, and lone dead trees
  placeAll(c, [["bareTree", 6, 38], ["bareTree", 22, 40], ["bareTree", 43, 31], ["bareTree", 9, 8], ["bareTree", 4, 20], ["willow", 8, 19], ["willow", 13, 19]]);
  c.scatter(["cedarDark", "pine", "cedarDark", "cedarTree"], { region: (x, y) => [c.tok("grassDeep"), c.tok("forestDeep"), c.tok("mossDeep")].includes(c.get(x, y)), count: 70, spacing: 3.2, allowOn: s => [c.tok("grassDeep"), c.tok("forestDeep"), c.tok("mossDeep"), c.tok("gravel")].includes(s) });
  // blue lanterns through the torii tunnel; stone lanterns dark along the road
  placeAll(c, [["lanternBlue", 53, 19], ["lanternBlue", 59, 19], ["lanternBlue", 53, 14], ["lanternBlue", 59, 14], ["lanternBlue", 53, 9], ["lanternBlue", 59, 9], ["lanternBlue", 53, 24], ["lanternBlue", 59, 24]]);
  placeAll(c, [["lanternMoss", 10, 40], ["lantern", 26, 36], ["lanternMoss", 40, 29], ["lantern", 45, 31], ["guardianMoss", 55, 25], ["guardianMoss", 58, 25], ["gardenRockMoss", 6, 44], ["tideRock", 6, 16], ["tideRock", 16, 12], ["root", 20, 24], ["log", 41, 34]]);
  const repair = c.ensureConnected(() => "cedarDeep");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the foxfire ring around the barrier gate
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.deco(i % 3 === 0 ? "sparkle" : "wisp", Math.round(33 + Math.cos(a) * 5.4), Math.round(29.5 + Math.sin(a) * 4.4)); }
  placeDecos(c, [["rubble", 27, 30], ["rubble", 29, 30], ["cracked", 37, 30], ["bonePile", 31, 30], ["skull", 35, 29], ["cobweb", 29, 27], ["eye", 33, 29], ["spark", 32, 28], ["spark", 34, 28], ["feather", 30, 28], ["graveCandle", 31, 31], ["graveCandle", 35, 31]]);
  // the Jizo circle: the faded ring on the ground, candles, offerings
  c.scatterDeco(["circle", "rune", "floating", "eye"], { region: (x, y) => Math.hypot(x + 0.5 - 49, y + 0.5 - 26.5) <= 3.4, count: 8, spacing: 1.6, allowOn: on("stone", "stoneWarm") });
  placeDecos(c, [["graveCandle", 45, 25], ["graveCandle", 53, 28], ["offering", 47, 26], ["prayer", 51, 26], ["prayer", 49, 29], ["wisp", 49, 24], ["wisp", 46, 27], ["wisp", 52, 27], ["cloth", 45, 28]]);
  // the tea house: cobwebs, bones, a dark lamp that is still lit
  placeDecos(c, [["cobweb", 13, 36], ["cobweb", 21, 35], ["bonePile", 18, 36], ["skull", 15, 36], ["lantern", 16, 35], ["lantern", 18, 35], ["cup", 14, 35], ["cushion", 17, 35], ["wisp", 19, 35], ["wisp", 15, 37], ["eye", 20, 36], ["rubble", 13, 34], ["rubble", 21, 34]]);
  // the torii tunnel: fox statues' offerings, knots, wisps drifting between the gates
  placeDecos(c, [["knot", 54, 19], ["knot", 58, 19], ["knot", 54, 12], ["knot", 58, 12], ["offering", 55, 25], ["offering", 57, 25], ["prayer", 54, 15], ["prayer", 58, 15]]);
  c.scatterDeco(["wisp", "wisp", "spark", "wallRune"], { region: (x, y) => x >= 52 && x <= 60 && y >= 9 && y <= 24, count: 14, spacing: 2.4, allowOn: on("dirt", "gravel", "stone", "trail") });
  // the fox shrine
  placeDecos(c, [["offering", 56, 7], ["incense", 55, 7], ["candle", 57, 7], ["knot", 56, 5], ["crest", 56, 4], ["prayer", 53, 8], ["prayer", 59, 8], ["wisp", 55, 9], ["wisp", 58, 9], ["fairy", 56, 9]]);
  // the foxfire pond: wisps over the water and lily pads
  c.scatterDeco(["wisp", "wisp", "lilyPad", "waterLily", "cloudWisp"], { region: (x, y) => ((x - 11) / 7) ** 2 + ((y - 14) / 5) ** 2 <= 1, count: 14, spacing: 2, allowOn: on("shallowJade") });
  placeDecos(c, [["eye", 12, 19], ["wisp", 10, 18], ["wisp", 14, 19], ["feather", 9, 19]]);
  // the road itself: scattered lantern wisps, bones, torn paper, a stray comb
  c.scatterDeco(["wisp", "leaves", "pebbles", "feather", "bonePile", "mushroom", "ectoplasm", "tuft"], { region: (x, y) => true, count: 100, spacing: 2.3, allowOn: on("gravel", "dirt", "trail", "forestDeep", "mossDeep", "grassDeep", "stone") });
  c.scatterDeco(["cloudWisp"], { region: (x, y) => true, count: 16, spacing: 6, allowOn: on("grassDeep", "forestDeep", "gravel") });

  // ================================================================ lights
  // foxfire: blue-violet pools of light around the gate, the crossroads, the tunnel, the pond
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.light(33.5 + Math.cos(a) * 5.4, 30 + Math.sin(a) * 4.4, 2.6, i % 2 ? "#7ad8ff" : "#a88aff", 0.62, { flicker: 0.1 }); }
  c.light(33.5, 29.5, 8, "#8a7cff", 0.55);
  c.light(49.5, 27, 7.5, "#a07aff", 0.6, { flicker: 0.06 });
  for (const y of [24, 19, 14, 9]) c.light(56.5, y + 0.5, 4.6, "#7ad8ff", 0.55, { flicker: 0.08 });
  c.light(56.5, 6.5, 6, "#9ae8ff", 0.7, { flicker: 0.06 });
  c.light(17.5, 35.5, 4.5, "#ffb868", 0.6, { flicker: 0.12 });
  c.light(11.5, 14.5, 7, "#7ad8ff", 0.55, { flicker: 0.08 });
  for (const [x, y] of [[10, 40], [26, 36], [40, 29], [45, 31]]) c.light(x + 0.5, y + 0.5, 3, "#8a9cff", 0.4, { flicker: 0.09 });

  const scene = makeScene({
    id: "fm15-10-yokai-night",
    name: "妖異の夜の旧街道 — 百鬼夜行",
    description: "Indigo night with blue-white foxfire: pools of eerie light drift around the broken barrier, the Jizo circle and the torii tunnel while the road itself sinks into black pine shadow.",
    palette: { ...BASE_PALETTE, base: "#1e2040", secondary: "#5a5a98", accent: "#7ad8ff", surface: "#a8a8d8", emissive: "#9ae8ff", light: "#c8e8ff", leaf: "#2a4a5a", petal: "#a88aff", metal: "#8aa0c8" },
    ambientColor: "#8f92e4",
    ambientIntensity: 0.72,
    fog: { mode: "low-ground", color: "#8a7ad8", opacity: 0.12, speed: 0.03, scale: 1.7 },
    grading: [{ type: "color-tint", color: "#6a50e0", strength: 0.12 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.4, blur: 1.8 }, { type: "vignette", strength: 0.42 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["landmark-chain", "reveal", "organic"],
    densityClass: "medium",
    themeStatement: "百鬼夜行の夜の旧街道。黒い松並木の道に、狐火の輪をまとう崩れた関所門、蜘蛛の巣の荒れ茶屋、地蔵の円陣と薄れた魔法陣の辻、北へ続く鳥居の連なり、青い灯の狐の社が連なる。",
    primaryLandmark: { description: "街道をまたぐ崩れた関所門（朱の柱の片方は折れ、梁は半分だけ残り、倒れた柵と苔の地蔵、その周りを輪になって漂う狐火）", cells: [[30, 25], [36, 27]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "旧街道の西端" },
      primaryLandmarkAccess: { ...gatePass, passableRequired: true, note: "崩れた関所門の下、狐火の輪の中" },
      exit: { ...shrine, passableRequired: true, note: "狐の社の前" },
      exits: [],
      secondaryLandmarks: [{ id: "teaHouse", ...teaHouse, note: "荒れ茶屋の戸口" }, { id: "gateApproach", ...approach, note: "関所の手前" }, { id: "crossroads", ...cross, note: "地蔵の円陣の辻" }, { id: "toriiTunnel", ...tunnel, note: "鳥居の連なりの入口" }, { id: "foxfirePond", ...pond, note: "狐火の池の岸" }],
      activityZones: [{ id: "barrierRing", ...near(c, 33, 30) }],
      quietZones: [{ id: "westRoad", ...near(c, 8, 41) }]
    },
    requiredConnections: [["entry", "teaHouse"], ["teaHouse", "gateApproach"], ["gateApproach", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "crossroads"], ["crossroads", "toriiTunnel"], ["toriiTunnel", "exit"], ["gateApproach", "foxfirePond"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-tea-house", from: "entry", to: "teaHouse", waypoints: routes.toTea, purpose: "旧街道の西端から荒れ茶屋の戸口へ" }),
      protectedRoute(c, { id: "tea-house-to-barrier", from: "teaHouse", to: "gateApproach", waypoints: routes.toGate, purpose: "荒れ茶屋から街道を関所の手前へ" }),
      protectedRoute(c, { id: "approach-to-gate", from: "gateApproach", to: "primaryLandmarkAccess", waypoints: routes.throughGate, purpose: "狐火の輪をくぐり崩れた関所門の下へ" }),
      protectedRoute(c, { id: "gate-to-crossroads", from: "primaryLandmarkAccess", to: "crossroads", waypoints: routes.toCross, purpose: "関所門から東へ地蔵の辻へ" }),
      protectedRoute(c, { id: "crossroads-to-tunnel", from: "crossroads", to: "toriiTunnel", waypoints: routes.toTunnel, purpose: "辻から北へ鳥居の連なりの入口へ" }),
      protectedRoute(c, { id: "tunnel-to-shrine", from: "toriiTunnel", to: "exit", waypoints: routes.toShrine, purpose: "鳥居の連なりを抜け狐の社の前へ" }),
      protectedRoute(c, { id: "approach-to-pond", from: "gateApproach", to: "foxfirePond", waypoints: routes.toPond, purpose: "関所の手前から北西の脇道を狐火の池の岸へ", narrowIntent: "脇道は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-10");
  return { c, scene, review, repair, routes };
}

// Statues (or any object) evenly spaced on a circle, skipping cells that are blocked.
function ringPlaceCircle(c, names, cx, cy, radius, count) {
  c.misses ||= [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const x = Math.round(cx + Math.cos(a) * radius), y = Math.round(cy + Math.sin(a) * radius);
    if (!c.put(names[i % names.length], x, y)) c.misses.push(`${names[i % names.length]}@${x},${y}`);
  }
}

export function yokaiHighwaySource() {
  const { c, scene, review } = designYokaiHighway();
  return toSource(c, {
    canonicalId: "FM15-10",
    id: "fm15-10",
    name: "妖異の夜の旧街道",
    description: "百鬼夜行の夜の旧街道。黒い松並木、狐火の輪をまとう崩れた関所門、荒れ茶屋、地蔵の辻、鳥居の連なりを抜けて青い灯の狐の社へ。",
    tags: ["fixed-map-200", "fm-15", "japanese", "yokai", "old-highway", "foxfire", "night"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-foxfire-forest",
    package: PACKAGE,
    scene,
    review
  });
}
