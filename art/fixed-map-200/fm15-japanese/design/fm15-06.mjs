// FM15-06 日本庭園 — a stroll garden in spring.
//
// An hourglass pond of jade water is circled by a stepping-stone path (the Ring),
// and pinched at its waist where a vermilion arched bridge (the Primary Landmark)
// crosses it between bridge-end posts. Beyond the pond's east shore the veranda of
// a thatched tea house looks over a dry garden of raked white gravel with rock
// islands; moss, maples and a small waterfall fill the north-west; cherry blossom
// drifts on the water. Quiet and sparse: every object is placed to be looked at.
// Ring + Organic + Reveal.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 46, H = 40;
const PX = 20;                          // pond axis
const inPond = (c, x, y, grow = 0) => {
  const wob = (c.noise(x, y, 3.5, 2) - 0.5) * 1.6;
  const north = ((x + 0.5 - PX) / (8.2 + grow + wob)) ** 2 + ((y + 0.5 - 11) / (4.2 + grow + wob * 0.4)) ** 2 <= 1;
  const south = ((x + 0.5 - PX) / (9.2 + grow + wob)) ** 2 + ((y + 0.5 - 27) / (5.2 + grow + wob * 0.4)) ** 2 <= 1;
  const waist = x >= PX - 3 - grow && x <= PX + 2 + grow && y >= 14 && y <= 23;
  return north || south || waist;
};

export function designStrollGarden() {
  const c = new Canvas({ width: W, height: H, seed: 1506 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("moss");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.62, "mossDeep");
  c.paint((x, y) => c.noise(x + 40, y, 3, 2) > 0.74, "grass");
  // petals drifting over the lawns
  c.paint((x, y) => c.noise(x + 70, y, 3.5, 2) > 0.76, "blossom");
  // --- the pond: shallow rim around deep water
  c.paint((x, y) => inPond(c, x, y, 1.1), "shallowJade");
  c.paint((x, y) => inPond(c, x, y, -0.2), "deepWaterWall");
  // islet in the south lobe, reached by stepping stones
  c.ellipse(20, 28, 2.4, 1.7, "mossDeep"); c.ellipse(20, 28, 1.3, 1, "moss");
  c.rect(20, 29, 20, 33, "stoneMoss"); c.rect(21, 30, 21, 30, "stone"); c.rect(19, 32, 19, 32, "stone");   // stepping stones to the islet
  // --- the ring path of stepping stones around the pond
  const ring = curve([[20, 35.5], [12.5, 33.5], [8.5, 27], [8.5, 19.5], [9, 12.5], [13, 6.5], [20, 4.8], [27, 6.5], [31.5, 12.5], [32.5, 19.5], [31.5, 27], [28, 33.5], [20, 35.5]], 12);
  c.stroke(ring, 1.35, "stoneMoss", { jitter: 0.2, seed: 21 });
  c.stroke(ring, 0.85, (x, y) => (c.noise(x, y, 1.8, 2) > 0.5 ? "stone" : "stoneWarm"), { seed: 22 });
  // from the gate in the south wall to the ring
  c.rect(19, 36, 21, 38, "stone"); c.rect(20, 36, 20, 38, "stoneWarm");
  // --- the vermilion arched bridge across the waist
  c.rect(15, 18, 25, 20, "woodDark");
  c.rect(16, 19, 24, 19, "lacquer");
  c.rect(17, 17, 23, 17, "vermilion"); c.rect(17, 21, 23, 21, "vermilion");     // railings over the water
  c.rect(14, 18, 14, 20, "stone"); c.rect(26, 18, 26, 20, "stone");
  // arch shading: the crown of the bridge is brighter
  c.rect(19, 18, 21, 20, "lacquer"); c.rect(19, 19, 21, 19, "vermilionB");
  // --- the tea house on the north-east: thatched roof, tatami room, engawa veranda
  c.rect(33, 2, 43, 10, "plaster");
  for (let y = 2; y <= 5; y++) for (let x = 33; x <= 43; x++) c.set(x, y, (x + y) % 2 ? "thatch" : "thatchB");
  c.rect(35, 6, 41, 9, "tatami"); c.rect(36, 7, 40, 8, "tatamiB");
  for (let x = 33; x <= 43; x++) c.set(x, 6, x % 2 ? "latticeLight" : "shojiDay");
  c.rect(33, 6, 34, 9, "plaster"); c.rect(42, 6, 43, 9, "plaster");
  c.rect(34, 10, 42, 11, "woodPale");                                         // engawa
  c.rect(35, 6, 41, 6, "shoji"); c.rect(37, 6, 39, 6, "tatami");              // the sliding doors stand open
  // --- the dry garden east of the pond: raked gravel with rock islands
  c.rect(33, 12, 43, 24, "shirasu");
  const islands = [[37.5, 15.5, 1.8], [40.5, 20.5, 2.3], [35.5, 21.5, 1.4]];
  c.paint((x, y) => x >= 33 && x <= 43 && y >= 12 && y <= 24, (x, y) => {
    let best = Infinity;
    for (const [ix, iy, r] of islands) best = Math.min(best, Math.hypot(x + 0.5 - ix, y + 0.5 - iy) - r);
    if (best < 0) return "mossDeep";
    return Math.floor(best * 1.2) % 2 === 0 ? "shirasu" : "shirasuB";
  });
  // raked stripes in the open south of the dry garden, border of rounded stones
  c.paint((x, y) => x >= 33 && x <= 43 && y >= 23 && y <= 24, (x, y) => (y % 2 ? "shirasuB" : "shirasu"));
  c.rect(32, 12, 32, 24, "stoneDark"); c.rect(44, 12, 44, 24, "stoneDark");
  c.rect(32, 25, 44, 25, "stoneDark");
  // --- the moss garden and waterfall in the north-west
  c.rect(12, 2, 14, 4, "riverWall");
  c.rect(12, 5, 14, 5, "shallowJade");
  c.stroke([[13, 5.5], [14, 8], [16, 10]], 1, "shallowJade", { seed: 5 });
  c.ellipse(7, 8, 4.2, 3.4, "mossDeep");
  // --- the garden wall and its gate
  c.seal("plaster");
  for (let x = 0; x < W; x++) { c.set(x, 0, x % 2 ? "kawaraDark" : "kawaraDarkB"); c.set(x, H - 1, x % 2 ? "kawaraDark" : "kawaraDarkB"); }
  for (let y = 0; y < H; y++) { c.set(0, y, y % 2 ? "kawaraDark" : "kawaraDarkB"); c.set(W - 1, y, y % 2 ? "kawaraDark" : "kawaraDarkB"); }
  c.rect(1, 1, W - 2, 1, "plaster"); c.rect(1, H - 2, W - 2, H - 2, "plaster"); c.rect(1, 1, 1, H - 2, "plaster"); c.rect(W - 2, 1, W - 2, H - 2, "plaster");
  c.rect(18, H - 2, 22, H - 2, "stoneWarm");                                  // the gate opening
  for (let y = H - 2; y < H; y++) for (const x of [17, 23]) c.set(x, y, "vermilion");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["columnRed", 14, 17], ["columnRed", 14, 21], ["columnRed", 26, 17], ["columnRed", 26, 21], ["lanternMoss", 13, 19], ["lanternMoss", 27, 19]]);
  // rocks of the dry garden
  placeAll(c, [["gardenRock", 37, 15], ["gardenRockMoss", 38, 16], ["gardenRock", 40, 20], ["gardenRockMoss", 41, 21], ["gardenRock", 40, 21], ["gardenRockMoss", 35, 21], ["gardenRock", 36, 21]]);
  // tea house contents
  placeAll(c, [["lowTableTea", 37, 8], ["screen", 40, 8], ["bonsai", 35, 7], ["lantern", 33, 12], ["lanternMoss", 43, 11]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 20, 37), bridgeWest = near(c, 14, 19), bridgeEast = near(c, 26, 19), access = near(c, 20, 19), teahouse = near(c, 38, 10), dry = near(c, 38, 23), moss = near(c, 7, 13), fall = near(c, 13, 6), islet = near(c, 20, 28), gardenGate = near(c, 20, 36);
  const routes = {
    toRing: routeBetween(c, [entry.x, entry.y], [bridgeWest.x, bridgeWest.y], { wide: 1 }),
    toBridge: routeBetween(c, [bridgeWest.x, bridgeWest.y], [access.x, access.y], { wide: 1 }),
    overBridge: routeBetween(c, [access.x, access.y], [bridgeEast.x, bridgeEast.y], { wide: 1 }),
    toTeahouse: routeBetween(c, [bridgeEast.x, bridgeEast.y], [teahouse.x, teahouse.y], { wide: 1 }),
    toDry: routeBetween(c, [bridgeEast.x, bridgeEast.y], [dry.x, dry.y], { wide: 1 }),
    toMoss: routeBetween(c, [bridgeWest.x, bridgeWest.y], [moss.x, moss.y], { wide: 1 }),
    toFall: routeBetween(c, [moss.x, moss.y], [fall.x, fall.y], { wide: 1 }),
    toIslet: routeBetween(c, [entry.x, entry.y], [islet.x, islet.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // ---------------------------------------------------------------- dressing
  // cherry trees at the pond edges, pines on promontories, maples at the fall
  placeAll(c, [["sakura", 10, 11], ["sakura", 30, 10], ["sakuraDeep", 11, 30], ["sakura", 30, 30], ["sakuraDeep", 6, 20], ["sakura", 3, 33], ["pine", 4, 24], ["pine", 16, 33], ["pine", 36, 29], ["pine", 28, 4], ["maple", 8, 4], ["mapleGold", 4, 12], ["maple", 10, 8], ["willow", 31, 20], ["willow", 13, 24]]);
  placeAll(c, [["lanternMoss", 11, 22], ["lanternMoss", 29, 28], ["lantern", 21, 33], ["lanternMoss", 7, 5], ["lantern", 24, 5]]);
  placeAll(c, [["gardenRockMoss", 15, 12], ["gardenRock", 24, 13], ["gardenRockMoss", 17, 8], ["gardenRock", 25, 31], ["gardenRockMoss", 14, 29], ["tideRock", 22, 26], ["tideRock", 18, 25], ["gardenRockMoss", 8, 8], ["gardenRock", 6, 10]]);
  placeAll(c, [["benchRed", 29, 15], ["bench", 11, 15], ["benchRed", 33, 33], ["teaStand", 39, 12], ["bonsai", 7, 30], ["bonsai", 5, 35], ["hedgeBlock", 3, 3], ["hedgeBlock", 3, 4], ["hedgeBlock", 40, 34], ["hedgeBlock", 41, 34]]);
  const repair = c.ensureConnected(() => "mossWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // water: lotus, lilies and floating blossom
  c.scatterDeco(["waterLily", "lilyPad", "lotus", "duckweed", "petalsGlow"], { region: (x, y) => inPond(c, x, y, 1.1), count: 28, spacing: 1.9, allowOn: on("shallowJade") });
  c.scatterDeco(["reed", "cattail", "fern", "mossPatch", "pebbles"], { region: (x, y) => inPond(c, x, y, 3), count: 26, spacing: 2, allowOn: on("moss", "mossDeep", "grass") });
  // bridge: lanterns on the railing posts and a candle
  placeDecos(c, [["lantern", 15, 17], ["lantern", 25, 17], ["lantern", 15, 21], ["lantern", 25, 21], ["knot", 14, 19], ["knot", 26, 19]]);
  // tea house: tea things, cushions, sliding-door light, flowers
  placeDecos(c, [["cup", 36, 8], ["dish", 38, 8], ["cushion", 36, 7], ["cushion", 39, 7], ["scroll", 41, 8], ["pot", 35, 11], ["bonsai", 42, 11], ["lantern", 37, 6], ["lantern", 39, 6], ["bowl", 40, 11]]);
  // the dry garden: nothing but a few leaves, kept empty on purpose
  c.scatterDeco(["leaves", "pebbles"], { region: (x, y) => x >= 33 && x <= 43 && y >= 12 && y <= 24, count: 5, spacing: 5, allowOn: on("shirasu", "shirasuB") });
  placeDecos(c, [["mossPatch", 37, 17], ["mossPatch", 40, 19], ["fern", 38, 17], ["tuft", 35, 20], ["mossPatch", 41, 22]]);
  // moss garden: ferns, mushrooms, a tsukubai basin by the fall
  placeDecos(c, [["bowl", 11, 7], ["fern", 6, 8], ["mushroom", 8, 9], ["mossPatch", 7, 7], ["fern", 9, 7], ["flower", 6, 6], ["foam", 13, 6], ["cloudWisp", 13, 5]]);
  c.scatterDeco(["mossPatch", "fern", "leaves", "tuft", "wild", "flower", "daisy"], { region: (x, y) => !inPond(c, x, y, 2) && !(x >= 32 && y >= 11 && y <= 25), count: 90, spacing: 2.1, allowOn: on("moss", "mossDeep", "grass", "blossom") });
  // petals on the stepping stones
  c.scatterDeco(["leaves", "pebbles"], { region: (x, y) => true, count: 20, spacing: 2.4, allowOn: on("stoneMoss", "stone", "stoneWarm") });

  // ================================================================ lights
  c.light(20.5, 19.5, 6, "#ffe8e0", 0.7);                                      // morning on the bridge
  c.light(20.5, 11.5, 6.5, "#d8f4ec", 0.5); c.light(20.5, 27.5, 7, "#d8f4ec", 0.5);
  c.light(38.5, 9.5, 4.8, "#ffe0b0", 0.55);
  c.light(38.5, 18.5, 6, "#fff4e8", 0.5);
  c.light(13.5, 4.5, 4, "#d8f4ec", 0.5);
  for (const [x, y] of [[13.5, 19.5], [27.5, 19.5], [11.5, 22.5], [29.5, 28.5], [21.5, 33.5], [7.5, 5.5], [24.5, 5.5]]) c.light(x, y, 3.2, "#ffe0b0", 0.4, { flicker: 0.04 });

  const scene = makeScene({
    id: "fm15-06-spring-garden",
    name: "日本庭園 — 桜の池泉",
    description: "A bright spring morning: pale pink petals on jade water, the arched vermilion bridge glowing at the waist of the pond, white raked gravel glaring beyond the tea house.",
    palette: { ...BASE_PALETTE, base: "#5a8a68", secondary: "#a8d0b0", accent: "#e0452c", surface: "#f0ece0", emissive: "#ffeaf0", light: "#fff4f0", leaf: "#5aa05a", petal: "#f4b8cc" },
    ambientColor: "#fff2f4",
    ambientIntensity: 1,
    fog: { mode: "low-ground", color: "#fce8ee", opacity: 0.08, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#ffd0e0", strength: 0.06 }, { type: "contrast", strength: 0.08 }, { type: "light-bloom", strength: 0.3, blur: 1.6 }, { type: "vignette", strength: 0.2 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "organic", "reveal"],
    densityClass: "low",
    themeStatement: "桜の舞う春の朝の回遊式庭園。砂時計形の池を飛び石の園路が一周し、池のくびれに朱の太鼓橋が架かる。東岸の茶室の縁側からは白砂の枯山水を眺め、北西には苔と小さな滝がある。",
    primaryLandmark: { description: "池のくびれに架かる朱塗りの太鼓橋（朱の欄干、高い橋頂、両端の朱の柱と苔の石灯籠、翡翠色の水面と桜）", cells: [[20, 19], [20, 18]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の庭門の内側" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "太鼓橋の頂上" },
      exit: { ...teahouse, passableRequired: true, note: "茶室の縁側" },
      exits: [],
      secondaryLandmarks: [{ id: "bridgeWest", ...bridgeWest, note: "太鼓橋の西詰" }, { id: "bridgeEast", ...bridgeEast, note: "太鼓橋の東詰" }, { id: "dryGarden", ...dry, note: "枯山水の縁" }, { id: "mossGarden", ...moss, note: "苔庭" }, { id: "waterfall", ...fall, note: "小さな滝" }, { id: "islet", ...islet, note: "池の中島" }],
      activityZones: [{ id: "bridgeArea", ...near(c, 20, 19) }],
      quietZones: [{ id: "dryGardenQuiet", ...near(c, 39, 18) }]
    },
    requiredConnections: [["entry", "bridgeWest"], ["bridgeWest", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "bridgeEast"], ["bridgeEast", "exit"], ["bridgeEast", "dryGarden"], ["bridgeWest", "mossGarden"], ["mossGarden", "waterfall"], ["entry", "islet"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-ring", from: "entry", to: "bridgeWest", waypoints: routes.toRing, purpose: "庭門から飛び石の園路を西回りで太鼓橋の西詰へ", narrowIntent: "飛び石の園路は1マス幅の細い道として意図" }),
      protectedRoute(c, { id: "west-to-crown", from: "bridgeWest", to: "primaryLandmarkAccess", waypoints: routes.toBridge, purpose: "橋の西詰から橋の頂上へ", narrowIntent: "橋の路面は3マス幅の中央のみ歩く細い橋として意図" }),
      protectedRoute(c, { id: "crown-to-east", from: "primaryLandmarkAccess", to: "bridgeEast", waypoints: routes.overBridge, purpose: "橋の頂上から東詰へ渡る", narrowIntent: "橋の路面は細い橋として意図" }),
      protectedRoute(c, { id: "east-to-teahouse", from: "bridgeEast", to: "exit", waypoints: routes.toTeahouse, purpose: "橋の東詰から東岸の園路を茶室の縁側へ", narrowIntent: "飛び石の園路は細い道として意図" }),
      protectedRoute(c, { id: "east-to-dry-garden", from: "bridgeEast", to: "dryGarden", waypoints: routes.toDry, purpose: "橋の東詰から枯山水の縁へ", narrowIntent: "飛び石の園路は細い道として意図" }),
      protectedRoute(c, { id: "west-to-moss", from: "bridgeWest", to: "mossGarden", waypoints: routes.toMoss, purpose: "橋の西詰から苔庭へ", narrowIntent: "飛び石の園路は細い道として意図" }),
      protectedRoute(c, { id: "moss-to-fall", from: "mossGarden", to: "waterfall", waypoints: routes.toFall, purpose: "苔庭から小さな滝の滝壺へ", narrowIntent: "苔庭の小道は細い道として意図" }),
      protectedRoute(c, { id: "gate-to-islet", from: "entry", to: "islet", waypoints: routes.toIslet, purpose: "庭門から南の池の中島へ", narrowIntent: "浅い水を渡る飛び石は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-06");
  return { c, scene, review, repair, routes };
}

export function strollGardenSource() {
  const { c, scene, review } = designStrollGarden();
  return toSource(c, {
    canonicalId: "FM15-06",
    id: "fm15-06",
    name: "日本庭園",
    description: "桜の舞う春の朝の回遊式庭園。砂時計形の池を飛び石の園路が一周し、くびれに朱の太鼓橋が架かる。茶室の縁側から白砂の枯山水を望み、北西の苔庭には小さな滝がある。",
    tags: ["fixed-map-200", "fm-15", "japanese", "garden", "stroll-garden", "arched-bridge", "karesansui", "spring"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-spirit-river-valley",
    package: PACKAGE,
    scene,
    review
  });
}
