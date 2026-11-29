// FM23-03 原生林 — a forest so old that its giants have fallen and made their own clearings.
//
// The only closed, dark, crowded map of the pack. Seen from above the forest is a mosaic of
// crowns — dark where the canopy is thick, bright where a crown catches the sun — and the
// hero walks the trails left between them. Five clearings are joined by trails into a web
// with two loops: a mushroom grove in the west (the start), a fern glade at the south edge, a
// fairy-ring glade with a pond in the north, a sun-struck meadow in the east, and in the
// middle the clearing a fallen giant made. That giant is the Primary Landmark: the HOLLOW
// GIANT, a trunk thirty cells long lying across its own clearing, its broken east end
// turned toward you as a face of growth rings with a hollow heart. You walk into the hollow
// and along it, under open gaps in the bark where shafts of light fall, to a golden chamber
// at the root plate. Hub + Organic + Ring; the densest and darkest place in the pack.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 80, H = 80;

export function designPrimevalForest() {
  const c = new Canvas({ width: W, height: H, seed: 2303 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ the canopy
  c.fillAll("canopyDeep");
  // crowns: discs of leaf, each lit a little more on its north-west side, thickest in the dark middle
  const crowns = [];
  for (let attempt = 0; attempt < 9000 && crowns.length < 330; attempt++) {
    const x = c.random() * W, y = c.random() * H, r = 2.6 + c.random() * c.random() * 4.6;
    if (crowns.some(crown => Math.hypot(crown.x - x, crown.y - y) < (crown.r + r) * 0.72)) continue;
    crowns.push({ x, y, r });
  }
  for (const crown of crowns) {
    const pick = c.random();
    const tone = pick < 0.42 ? "canopy" : pick < 0.68 ? "canopyDeep" : pick < 0.86 ? "canopyLight" : pick < 0.94 ? "canopyDark" : "canopyGold";
    c.paint((x, y) => (x + 0.5 - crown.x) ** 2 + (y + 0.5 - crown.y) ** 2 <= crown.r * crown.r, (x, y) => {
      const d = Math.hypot(x + 0.5 - (crown.x - crown.r * 0.25), y + 0.5 - (crown.y - crown.r * 0.25)) / crown.r;
      if (d < 0.42 && crown.r > 3.2) return tone === "canopyDark" ? "canopyDeep" : tone === "canopyDeep" ? "canopy" : tone === "canopy" ? "canopyLight" : tone === "canopyGold" ? "canopyBright" : "canopyBright";
      return tone;
    });
  }

  // ================================================================ clearings and trails
  const glade = (cx, cy, rx, ry, floor, extra) => {
    c.paint((x, y) => inEllipse(x, y, cx, cy, rx + (c.noise(x, y, 4, 2) - 0.5) * 2.2, ry + (c.noise(y, x, 4, 2) - 0.5) * 2.2), (x, y) => floor(x, y));
    if (extra) extra();
  };
  const trailFloor = (x, y) => { const n = c.noise(x, y, 4, 2); return n > 0.66 ? "litter" : n > 0.34 ? "forest" : n > 0.2 ? "forestDark" : "mossDeep"; };
  const mossFloor = (x, y) => { const n = c.noise(x, y, 5, 3); return n > 0.7 ? "grassLight" : n > 0.45 ? "moss" : n > 0.25 ? "mossDeep" : "grassDeep"; };

  const A = { x: 40, y: 72 }, B = { x: 14, y: 51 }, C = { x: 44, y: 41 }, D = { x: 40, y: 13 }, E = { x: 68, y: 25 };
  const trails = [
    [[40, 78], [40, 72], [40, 66], [37, 60], [41, 54], [44, 50]],                         // the south trail: glade -> hollow giant
    [[22, 41], [17, 44], [14, 50]],                                                      // west: hollow giant -> mushroom grove
    [[38, 32], [39, 24], [41, 18], [40, 13]],                                            // north: hollow giant -> fairy glade
    [[66, 40], [70, 33], [68, 25]],                                                      // east: hollow giant -> meadow
    [[48, 72], [58, 68], [66, 60], [70, 50], [66, 41]],                                  // south-east loop: glade -> hollow giant's east flank
    [[14, 50], [10, 38], [12, 26], [20, 17], [32, 13]],                                  // west loop: grove -> fairy glade
    [[40, 13], [48, 11], [58, 15], [66, 21], [68, 25]]                                   // north loop: fairy glade -> meadow
  ];
  for (const [i, points] of trails.entries()) c.stroke(curve(points, 12), 1.75, trailFloor, { jitter: 0.45, seed: 30 + i });
  glade(A.x, A.y, 9, 5.2, mossFloor);
  glade(B.x, B.y, 8, 6, (x, y) => (c.noise(x, y, 3, 2) > 0.55 ? "mossWet" : mossFloor(x, y)));
  glade(D.x, D.y, 9.5, 6.4, mossFloor);
  glade(E.x, E.y, 7.5, 7, (x, y) => (c.noise(x, y, 4, 2) > 0.5 ? "grassBright" : "grassLight"));
  glade(C.x, C.y, 25, 13.2, (x, y) => { const n = c.noise(x, y, 5, 3); return n > 0.72 ? "forestLit" : n > 0.5 ? "moss" : n > 0.3 ? "litter" : "forest"; });
  // the pond in the fairy glade, the pond's rim
  c.ellipse(D.x, D.y + 0.5, 4.3, 2.7, "shallowMurk");
  c.ellipse(D.x, D.y + 0.5, 2.4, 1.4, "shallowDeep");
  // a little stream through the east meadow
  c.stroke(curve([[74, 17], [70, 22], [67, 26], [71, 31]], 10), 1.1, "shallowClear", { jitter: 0.3, seed: 41 });

  // ================================================================ the Hollow Giant
  // body: bark ridges running along the trunk, shaded like a cylinder (lit and mossy on the north side, in
  // shadow on the south), all in warm bark browns so the trunk reads as one continuous piece of wood
  const LX0 = 29, LX1 = 57, LY = 41;                                                    // log length x 29..57, tunnel row y 41
  const barkRow = dy => (dy === -5 ? "barkMoss" : dy === -4 ? "bark" : dy === -3 ? "barkLight" : dy === -2 ? "barkLight" : dy === -1 ? "bark" : dy === 1 ? "barkDark" : dy === 2 ? "bark" : dy === 3 ? "bark" : dy === 4 ? "barkDark" : "barkDark");
  for (let x = LX0; x <= LX1; x++) {
    // the trunk tapers a little at both ends so it does not look like a ruled rectangle
    const taper = x < LX0 + 3 ? 1 : x > LX1 - 2 ? 0 : 0;
    for (let dy = -5; dy <= 5; dy++) {
      const y = LY + dy;
      if (dy === 0) continue;                                                           // the hollow
      if (Math.abs(dy) === 5 && taper) continue;
      const tone = barkRow(dy);
      c.set(x, y, tone === "barkMoss" && hash2(x, y, 3) > 0.62 ? "bark" : (Math.abs(dy) === 3 && hash2(x, y, 8) > 0.86 ? "barkDark" : tone));
    }
    c.set(x, LY, "forestDark");                                                         // hollow floor, the tunnel
  }
  // open gaps in the bark: shafts of light into the hollow (cells of floor in the wall rows)
  for (const gx of [35, 43, 50]) { c.set(gx, LY - 1, "forestLit"); c.set(gx, LY + 1, "forestLit"); c.set(gx, LY, "forestLit"); }
  // a three-wide hollow in the middle third
  for (let x = 38; x <= 50; x++) { c.set(x, LY - 1, "forestDark"); c.set(x, LY + 1, "forestDark"); }
  // broken east end: a flat disc of concentric growth rings (bands a cell or more wide, so they read as rings and not
  // as a checkerboard), its hollow heart open to the east
  const FCX = LX1 + 1, FRX = 5.6, FRY = 6.4;
  c.paint((x, y) => x >= LX1 - 1 && ((x - FCX) / FRX) ** 2 + ((y - LY) / FRY) ** 2 <= 1, (x, y) => {
    const u = Math.hypot((x - FCX) / FRX, (y - LY) / FRY) * FRY;                        // distance from the heart in cells
    return u > 5.4 ? "barkDark" : u > 4.3 ? "ringDark" : u > 3.1 ? "ringBirch" : u > 2.4 ? "ringMid" : "ringLight";
  });
  // the hollow heart: a dark round cavity, with a cleft opening east through the rings
  c.ellipse(FCX - 0.5, LY + 0.5, 3.3, 2.9, "forestDark");
  c.ellipse(FCX - 0.5, LY + 0.5, 2.1, 1.7, "forestLit");
  for (let x = LX1 - 1; x <= FCX + 6; x++) for (let dy = -1; dy <= 1; dy++) c.set(x, LY + dy, dy === 0 ? "forestLit" : "forestDark");
  // the root plate at the west end: an upended wall of roots; the chamber is carved into it
  c.paint((x, y) => x <= LX0 + 1 && ((x - (LX0 - 1)) / 5.4) ** 2 + ((y - LY) / 8.4) ** 2 <= 1, (x, y) => (hash2(x, y, 2) > 0.62 ? "barkDark" : hash2(x, y, 4) > 0.5 ? "bark" : "barkMoss"));
  for (const [rx, ry, len, dir] of [[26, 34, 5, -1], [25, 37, 6, -1], [26, 46, 6, 1], [25, 49, 5, 1], [23, 41, 4, 0]]) {
    for (let k = 0; k < len; k++) c.set(rx - (dir === 0 ? k : Math.floor(k / 2)), ry + (dir === 0 ? 0 : dir * k), hash2(rx, k, 5) > 0.5 ? "barkDark" : "bark");
  }
  c.ellipse(LX0 + 1.5, LY + 0.5, 3.4, 2.6, "forestLit");                                // the golden chamber
  c.ellipse(LX0 + 1.5, LY + 0.5, 1.6, 1.2, "litter");
  for (let x = LX0 + 3; x <= LX0 + 5; x++) c.set(x, LY, "forestLit");

  c.seal("canopyDark");

  // ================================================================ anchors and routes
  const entry = nearOn(c, B.x - 2, B.y + 3, ["moss", "mossDeep", "mossWet", "grassLight", "grassDeep"]);
  const clearingW = near(c, 24, 42), glade2 = near(c, 40, 66), mouth = near(c, LX1 + 7, LY), chamber = near(c, LX0 + 3, LY), mid = near(c, 44, LY);
  const fairy = near(c, D.x - 6, D.y + 2), meadow = near(c, E.x, E.y), eastFlank = near(c, 66, 41);
  const routes = {
    toClearing: routeBetween(c, [entry.x, entry.y], [clearingW.x, clearingW.y], { wide: 2 }),
    toMouth: routeBetween(c, [clearingW.x, clearingW.y], [mouth.x, mouth.y], { wide: 2 }),
    inside: routeBetween(c, [mouth.x, mouth.y], [chamber.x, chamber.y], { wide: 1 }),
    toGlade: routeBetween(c, [mouth.x, mouth.y], [glade2.x, glade2.y], { wide: 2 }),
    toFairy: routeBetween(c, [mouth.x, mouth.y], [fairy.x, fairy.y], { wide: 2 }),
    toMeadow: routeBetween(c, [mouth.x, mouth.y], [meadow.x, meadow.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, clearingW, glade2, mouth, chamber, mid, fairy, meadow, eastFlank]);

  // ================================================================ objects
  const floorOn = on("moss", "mossDeep", "grassLight", "grassDeep", "mossWet", "forest", "litter", "forestLit", "forestDark", "grassBright");
  // the giants standing in the hollow giant's clearing: five baobab-sized trees at its edge, mossy stumps, bracket mushrooms along the flank
  placeNear(c, [["baobabDeep", 30, 34], ["baobab", 56, 33], ["baobabDeep", 56, 49], ["baobab", 31, 49], ["baobabGold", 47, 33], ["stumpMoss", 38, 33], ["stumpDead", 40, 49], ["stumpMoss", 50, 49]], 4);
  placeNear(c, [["mushroom", 32, 34], ["mushroomPale", 45, 33], ["mushroom", 58, 34], ["mushroomPale", 38, 47], ["mushroom", 48, 47], ["mushroomPale", 56, 47]], 2);
  // the glades: A has ferns and one pale giant mushroom; B is a grove of mushrooms; D is ringed by baobabs; E has willows
  placeNear(c, [["mushroomPale", 33, 70], ["logMoss", 46, 74], ["roots", 34, 75], ["stumpMoss", 46, 70]], 2);
  placeNear(c, [["mushroom", 10, 48], ["mushroomPale", 14, 46], ["mushroom", 17, 53], ["mushroomPale", 9, 53], ["mushroom", 13, 55], ["mushroomPale", 19, 49], ["stumpDead", 7, 50]], 2);
  placeNear(c, [["baobabDeep", 33, 9], ["baobab", 47, 8], ["baobabDeep", 33, 17], ["baobabGold", 48, 17], ["logPale", 36, 15], ["roots", 45, 11]], 3);
  placeNear(c, [["willow", 63, 22], ["willowDeep", 72, 20], ["willow", 71, 30], ["boulderMoss", 65, 29], ["logMoss", 69, 19]], 3);
  // between the trails: giant trunks and undergrowth wherever the forest floor shows through
  c.scatter(["broadleaf", "broadleafDeep", "broadleafLight", "baobabDeep"], { region: (x, y) => !((x - C.x) ** 2 / 24 ** 2 + (y - C.y) ** 2 / 10 ** 2 < 1), count: 34, spacing: 4.2, allowOn: floorOn });
  c.scatter(["roots", "logMoss", "log", "boulderMoss", "mushroomPale", "stumpMoss"], { region: () => true, count: 40, spacing: 3.4, allowOn: floorOn });
  const repair = c.ensureConnected(() => "canopyDeep");

  // ================================================================ decoration
  // the floor of an old forest: ferns, litter, moss, lichen, small mushrooms, bramble; vines near the big trunks
  c.scatterDeco(["fern", "mossPatch", "leaves", "lichen", "shroom", "rootSprout", "seedling", "bramble", "ivy"], { region: () => true, count: 220, spacing: 2.1, allowOn: on("forest", "forestDark", "litter", "forestLit", "moss", "mossDeep", "mossWet") });
  c.scatterDeco(["fern", "tall", "clover", "wildflower", "flower", "berry", "daisy"], { region: (x, y) => Math.hypot(x - A.x, y - A.y) < 10 || Math.hypot(x - E.x, y - E.y) < 8, count: 54, spacing: 2, allowOn: on("moss", "grassLight", "grassBright", "mossDeep", "grassDeep") });
  c.scatterDeco(["hangVine", "vine"], { region: () => true, count: 26, spacing: 5, allowOn: on("forest", "litter", "moss", "forestLit") });
  c.scatterDeco(["reed", "cattail", "lilyPad", "duckweed"], { region: (x, y) => Math.hypot(x - D.x, y - D.y) < 6 || Math.hypot(x - E.x, y - E.y) < 8, count: 14, spacing: 2.4, allowOn: on("shallowMurk", "shallowDeep", "shallowClear") });
  // inside the hollow: the fairy ring of the heart glade, a ring of small mushrooms in the chamber
  placeDecos(c, [["fairyRing", D.x - 7, D.y + 1], ["fairyRing", D.x + 7, D.y + 2], ["shroom", LX0 + 2, LY - 1], ["shroom", LX0 + 3, LY + 1], ["mossPatch", LX0 + 1, LY], ["shroom", LX0 + 2, LY + 2], ["seedling", LX0 + 4, LY]]);

  // ================================================================ lights
  c.light(LX0 + 1.5 + 0.5, LY + 0.5, 6, "#ffd870", 0.7, { flicker: 0.04 });          // the golden chamber
  c.light(36.5, LY + 0.5, 4.5, "#fff0a8", 0.5);                                       // shafts of light through the bark gaps
  c.light(43.5, LY + 0.5, 4.5, "#fff0a8", 0.5);
  c.light(50.5, LY + 0.5, 4.5, "#fff0a8", 0.5);
  c.light(LX1 + 0.5, LY + 0.5, 6, "#ffd870", 0.55);                                   // the glowing heart of the broken end
  c.light(LX1 + 5.5, LY + 0.5, 8, "#ffe8a0", 0.5);                                    // the broken end in the sun
  c.light(D.x + 0.5, D.y + 0.5, 9, "#f0ffd0", 0.55);                                  // the heart glade
  c.light(E.x + 0.5, E.y + 0.5, 11, "#fff4b8", 0.6);                                  // the meadow
  c.light(A.x + 0.5, A.y + 0.5, 8, "#e4f8c0", 0.42);                                  // the start glade
  c.light(B.x + 0.5, B.y + 0.5, 7, "#d8f0e0", 0.4);                                   // the mushroom grove, where the hero starts
  c.light(44.5, 34.5, 5, "#fff0a8", 0.36);

  const scene = makeScene({
    id: "fm23-03-green-dusk",
    name: "原生林 — 緑の薄暮",
    description: "A cathedral of crowns in deep green shade, with shafts of warm light picking out the clearings and the golden hollow of the fallen giant.",
    theme: "core:scene-verdant-forest",
    palette: { ...BASE_PALETTE, base: "#24452e", secondary: "#6a9a4a", accent: "#e8c050", emissive: "#fff0a8", surface: "#cfe0a0", leaf: "#3e8a3c", light: "#fff4c0" },
    ambientColor: "#a8c4a0",
    ambientIntensity: 0.62,
    fog: { mode: "layered-noise", color: "#bcd8b0", opacity: 0.08, speed: 0.03, scale: 3 },
    grading: [{ type: "color-tint", color: "#9ad49a", strength: 0.06 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.1, blur: 1.0 }, { type: "vignette", strength: 0.36 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["hub", "organic", "ring"],
    densityClass: "high",
    themeStatement: "樹冠の海の中の小径と五つの空き地を歩く原生林。倒れた巨木が自分で開けた中央の空き地が「うろの巨木」で、折れた東の端は年輪の面を向け、中心の空洞から幹の内部へ入って、樹皮の隙間から光が射す長い洞を抜け、根の板の奥の黄金色の小部屋に至る。南のシダの広場、西のキノコの森、北の妖精の輪の広場、東の日向の草地が小径の輪で結ばれる。",
    primaryLandmark: { description: "倒れた巨木「うろの巨木」：全長約30マスの幹が空き地を横切り、折れた東端は年輪の同心円と空洞の中心を向け、内部は光の射す洞、西端の根の板に黄金色の小部屋がある", cells: [[23, 35], [62, 47]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西のキノコの森（開始地点）" },
      primaryLandmarkAccess: { ...mouth, passableRequired: true, note: "折れた東端の空洞の入口、年輪の面の正面" },
      exits: [],
      secondaryLandmarks: [{ id: "clearing-west", ...clearingW, note: "うろの巨木の空き地の西の入口、根の板が見える" }, { id: "hollow-heart", ...mid, note: "巨木の洞の中ほど、樹皮の隙間から光が射す" }, { id: "golden-chamber", ...chamber, note: "根の板の奥の黄金色の小部屋" }, { id: "fern-glade", ...glade2, note: "南のシダの広場" }, { id: "fairy-glade", ...fairy, note: "北の池と妖精の輪の広場" }, { id: "sun-meadow", ...meadow, note: "東の日向の草地と小川" }],
      activityZones: [{ id: "giant-clearing", ...near(c, 40, 44) }],
      quietZones: [{ id: "chamber-hush", ...near(c, 33, 41) }]
    },
    requiredConnections: [["entry", "clearing-west"], ["clearing-west", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "hollow-heart"], ["hollow-heart", "golden-chamber"], ["primaryLandmarkAccess", "fern-glade"], ["primaryLandmarkAccess", "fairy-glade"], ["primaryLandmarkAccess", "sun-meadow"], ["fairy-glade", "sun-meadow"]],
    protectedRoutes: [
      protectedRoute(c, { id: "grove-to-clearing", from: "entry", to: "clearing-west", waypoints: routes.toClearing, purpose: "西のキノコの森から小径をうろの巨木の空き地の西の入口へ", narrowIntent: "森の小径は幅の変わる自然の道" }),
      protectedRoute(c, { id: "clearing-to-mouth", from: "clearing-west", to: "primaryLandmarkAccess", waypoints: routes.toMouth, purpose: "巨木の長い幹に沿って空き地を横切り、折れた東端の空洞へ", narrowIntent: "倒木と切り株の間を縫う道" }),
      protectedRoute(c, { id: "through-the-hollow", from: "primaryLandmarkAccess", to: "golden-chamber", waypoints: routes.inside, purpose: "洞を西へ進み根の板の小部屋へ", narrowIntent: "洞は幅1〜3マスを意図" }),
      protectedRoute(c, { id: "to-fern-glade", from: "primaryLandmarkAccess", to: "fern-glade", waypoints: routes.toGlade, purpose: "空き地から南の小径をシダの広場へ", narrowIntent: "森の小径は幅の変わる自然の道" }),
      protectedRoute(c, { id: "to-fairy-glade", from: "primaryLandmarkAccess", to: "fairy-glade", waypoints: routes.toFairy, purpose: "北の小径を妖精の輪の広場へ", narrowIntent: "森の小径は幅の変わる自然の道" }),
      protectedRoute(c, { id: "to-sun-meadow", from: "primaryLandmarkAccess", to: "sun-meadow", waypoints: routes.toMeadow, purpose: "東の小径を日向の草地へ", narrowIntent: "森の小径は幅の変わる自然の道" })
    ],
    visualSelfQa: SELF_QA["fm23-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-03");
  return { c, scene, review, repair, routes, entry };
}

export function primevalForestSource() {
  const { c, scene, review, entry } = designPrimevalForest();
  return toSource(c, {
    canonicalId: "FM23-03",
    id: "fm23-03",
    name: "原生林",
    description: "樹冠が閉じた原生林。小径と五つの空き地を巡り、中央の空き地を作った倒れた巨木「うろの巨木」の洞を黄金色の小部屋まで歩く。",
    tags: ["fixed-map-200", "fm-23", "nature", "forest", "primeval", "hollow-giant"],
    visualScene: scene.id,
    audioScene: "fantasy-sylvan:audio-ancient-canopy",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
