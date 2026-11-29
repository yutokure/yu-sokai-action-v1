// FM25-07 忘れられた図書館 — a library that nobody has opened for a thousand years.
//
// A cross-shaped plan round a round reading hall. The visitor enters the south vestibule
// between two files of columns, walks into the rotunda — a mosaic compass, a ring of
// shelves, and in the middle a great celestial globe under a hole in the dome, standing
// in a pool of daylight in which moss and a few small trees have started to grow — and
// then chooses a wing: north, the scriptorium with its desks and windows; east, the
// stacks, four long files of shelves; west, the archive whose roof has fallen, the shelves
// toppled like dominoes, one corner flooded. Hub + Layered; the densest map of the pack
// after the jungle, but all of it books.
import { PACKAGE, Canvas, BASE_PALETTE, blob, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, rowPlace, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 60, H = 58;
const CX = 30, CY = 27, R = 11;                         // the rotunda
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
const dist = (x, y) => Math.hypot(x + 0.5 - CX - 0.5, y + 0.5 - CY - 0.5);

export function designLibrary() {
  const c = new Canvas({ width: W, height: H, seed: 2507 });
  ruinsKit(c);

  // ================================================================ terrain
  c.fillAll("pWoodDark");                                                                  // dark wood panelling: the mass of the building
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.62, "pObsidian");

  // --- the rotunda: a round hall, floor in rings
  c.disc(CX + 0.5, CY + 0.5, R + 0.5, "wood");
  c.paint((x, y) => dist(x, y) <= R + 0.5 && c.noise(x, y, 2, 2) > 0.62, "woodOld");
  c.disc(CX + 0.5, CY + 0.5, 9, "woodDark");
  c.disc(CX + 0.5, CY + 0.5, 8, "wood");
  c.paint((x, y) => dist(x, y) <= 8 && dist(x, y) > 6.2 && ((x + y) % 2 === 0), "woodOld");
  // the mosaic compass: marble, lapis and gold
  c.disc(CX + 0.5, CY + 0.5, 6, "marbleWarm");
  c.disc(CX + 0.5, CY + 0.5, 5, "lapis");
  c.disc(CX + 0.5, CY + 0.5, 4.2, "marbleWarm");
  c.disc(CX + 0.5, CY + 0.5, 3.4, "goldDark");
  c.disc(CX + 0.5, CY + 0.5, 2.5, "light");
  // the four points of the compass, in gold, reaching to the ring of wood
  for (let t = 0; t <= 9; t++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = CX + dx * t, y = CY + dy * t; if (dist(x, y) > 3.4) c.set(x, y, "gold"); }
  for (let t = 3; t <= 6; t++) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = CX + dx * t, y = CY + dy * t; c.set(x, y, "goldDark"); }
  // --- the dome is open at the centre: a pool of daylight with moss and a few small plants growing in it
  c.disc(CX + 0.5, CY + 0.5, 2.5, "light");
  c.paint((x, y) => dist(x, y) > 2.4 && dist(x, y) <= 4.4 && c.noise(x + 4, y, 2, 2) > 0.58, "mossBright");
  c.paint((x, y) => dist(x, y) > 2.4 && dist(x, y) <= 5 && c.noise(x, y + 9, 1.8, 2) > 0.72, "grassSun");

  // --- the wings: north scriptorium, east stacks, west archive, south vestibule
  const wing = (x0, y0, x1, y1, base) => box(x0, y0, x1, y1, (x, y) => c.set(x, y, typeof base === "function" ? base(x, y) : base));
  wing(25, 3, 35, 17, (x, y) => (x + y) % 3 === 0 ? "woodOld" : "wood");                    // north
  wing(40, 21, 56, 33, (x, y) => (x + y) % 3 === 0 ? "woodDark" : "wood");                   // east
  wing(4, 21, 20, 33, (x, y) => (x + y) % 3 === 0 ? "woodOld" : "wood");                     // west
  wing(25, 37, 35, 54, (x, y) => (Math.abs(x - CX) <= 1 ? "carpetDark" : (x + y) % 2 === 0 ? "marbleWarm" : "flagPale"));   // south vestibule
  box(27, 33, 33, 37, (x, y) => c.set(x, y, "marbleWarm"));                                    // the door into the rotunda
  box(27, 17, 33, 18, (x, y) => c.set(x, y, "woodOld"));                                       // the doors: north,
  box(36, 24, 40, 30, (x, y) => c.set(x, y, "woodOld")); box(20, 24, 24, 30, (x, y) => c.set(x, y, "woodOld"));   // east, west
  box(36, 25, 39, 29, (x, y) => c.set(x, y, "wood")); box(21, 25, 24, 29, (x, y) => c.set(x, y, "wood"));
  // --- the collapsed archive: the roof is down in the west wing's middle, a flooded corner
  const gap = (x, y) => x >= 8 && x <= 17 && y >= 22 && y <= 31 && c.noise(x + 8, y + 3, 3, 2) > 0.42;
  c.paint((x, y) => gap(x, y), (x, y) => c.noise(x + 20, y, 2, 2) > 0.72 ? "mossBright" : c.noise(x, y + 10, 1.8, 2) > 0.5 ? "rubble" : "grassSunDry");
  blob(c, 6, 31, 3.4, 2.4, "shallowMurk", { seed: 3 }); blob(c, 7, 31, 2.2, 1.5, "shallow", { seed: 4 });
  // --- paint the faces of the walls: parchment cream above, panelling below
  const isFloor = (x, y) => c.inside(x, y) && c.isFloorAt(x, y);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!c.isWall(c.get(x, y))) continue;
    const south = isFloor(x, y + 1), north = isFloor(x, y - 1), side = isFloor(x - 1, y) || isFloor(x + 1, y);
    if (south) c.set(x, y, (x % 4 === 0) ? "pOchre" : "pSand");                  // the top wall faces: warm plaster
    else if (north || side) c.set(x, y, (x + y) % 4 === 0 ? "pStoneDeep" : "pBrown");     // the others: dark wood
  }
  // windows in the scriptorium's north wall: sky blue in tall frames
  for (const x of [27, 28, 32, 33]) for (const y of [2, 3]) if (c.isWall(c.get(x, y))) c.set(x, y, "pSky");
  for (const x of [26, 29, 31, 34]) if (c.isWall(c.get(x, 2))) c.set(x, 2, "pGoldDark");
  // the rotunda's wall: a ring of shelves is drawn as dark wood; the oculus gives the dome a bright edge
  c.paint((x, y) => dist(x, y) > R + 0.5 && dist(x, y) <= R + 1.6 && c.isWall(c.get(x, y)), (x, y) => (Math.floor(Math.atan2(y - CY, x - CX) * 10) % 2 === 0) ? "pOchre" : "pSand");
  c.seal("pObsidian");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 50), vest = near(c, CX, 41), rot = near(c, CX, 35), access = near(c, CX, 31), exit = near(c, CX, 6), stacks = near(c, 50, 27), archive = near(c, 12, 27), desks = near(c, CX, 12), flooded = near(c, 6, 30), quiet = near(c, 53, 24);
  const side = near(c, CX - 5, CY - 2);
  const routes = {
    toVest: routeBetween(c, [entry.x, entry.y], [vest.x, vest.y], { wide: 3 }),
    toRotunda: routeBetween(c, [vest.x, vest.y], [rot.x, rot.y], { wide: 3 }),
    toGlobe: routeBetween(c, [rot.x, rot.y], [access.x, access.y], { wide: 3 }),
    north: [...routeBetween(c, [access.x, access.y], [side.x, side.y], { wide: 3 }), ...routeBetween(c, [side.x, side.y], [desks.x, desks.y], { wide: 3 }).slice(1)],      // round the Globe, never through it
    toExit: routeBetween(c, [desks.x, desks.y], [exit.x, exit.y], { wide: 3 }),
    east: routeBetween(c, [access.x, access.y], [stacks.x, stacks.y], { wide: 3 }),
    west: routeBetween(c, [access.x, access.y], [archive.x, archive.y], { wide: 3 }),
    toFlood: routeBetween(c, [archive.x, archive.y], [flooded.x, flooded.y], { wide: 2 }),
    toQuiet: routeBetween(c, [stacks.x, stacks.y], [quiet.x, quiet.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, vest, rot, access, exit, stacks, archive, desks, flooded, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the Great Globe on its plinth in the shaft of light, two guardian scholars and braziers of gold light
  placeAll(c, [["globe", CX, CY], ["astrolabe", CX - 3, CY], ["constellation", CX + 3, CY]], { snap: 0 });
  placeAll(c, [["guardianPale", CX + 3, CY - 3], ["knightPale", CX + 4, CY + 2], ["brazierGold", CX - 4, CY + 3]], { snap: 2 });
  // the ring of shelves along the rotunda's wall, broken at the four doors
  ringPlace(c, ["shelf", "shelfPale", "shelf", "shelf"], CX, CY, 9.8, 40, { phase: 0, skip: (angle, x, y) => [0, 90, 180, 270].some(a => Math.min(Math.abs(angle - a), 360 - Math.abs(angle - a)) < 15) || (x < 20 && y > 21 && y < 33 && x > 8 && gap(x, y)) });
  // reading tables in a ring, with chairs
  ringPlace(c, ["roundTable"], CX, CY, 7, 8, { phase: 22.5 });
  ringPlace(c, ["chair"], CX, CY, 7.9, 8, { phase: 22.5 });
  // north: scriptorium desks in two rows, lamps; shelves on the side walls
  placeAll(c, [["longTableScroll", 27, 6], ["longTableScroll", 32, 6], ["longTableBooks", 27, 10], ["longTable", 32, 10], ["chair", 27, 7], ["chair", 28, 7], ["chair", 32, 7], ["chair", 33, 7], ["chair", 28, 11], ["chair", 33, 11], ["brazierGold", 26, 4], ["brazierGold", 34, 4], ["knightPale", 26, 14], ["guardianPale", 34, 14]]);
  rowPlace(c, ["shelf", "shelfPale"], { x0: 25, y0: 4, x1: 25, y1: 16, step: 2 });
  rowPlace(c, ["shelfPale", "shelf"], { x0: 35, y0: 4, x1: 35, y1: 16, step: 2 });
  // east: the stacks — four long files of shelves with crossing aisles
  for (const x of [43, 46, 49, 52, 55]) for (let y = 22; y <= 32; y++) { if (y === 27 || y === 28 || y === 26) continue; c.put(hash2(x, y, 3) < 0.5 ? "shelf" : "shelfPale", x, y); }
  placeAll(c, [["lowTableScroll", 41, 24], ["lowTableBook", 41, 30], ["chair", 42, 24], ["brazierGold", 41, 22], ["brazierGold", 41, 32]]);
  // west: the collapsed archive — shelves tilted and fallen, tables broken, roots, a rubble heap
  for (const [x, y] of [[5, 22], [5, 24], [5, 26], [5, 28], [7, 22], [9, 22], [11, 22], [13, 22], [15, 22], [17, 22], [8, 32], [10, 32], [13, 32], [16, 32], [18, 26], [19, 29], [19, 23]]) c.put(hash2(x, y, 5) < 0.5 ? "shelf" : "shelfPale", x, y);
  placeAll(c, [["brokenPale", 12, 25], ["boulder", 14, 27], ["longTable", 10, 29], ["chair", 12, 30], ["willow", 13, 24], ["olive", 9, 26], ["roots", 15, 30], ["arch", 17, 26], ["bench", 7, 33], ["brokenPale", 16, 23]]);
  // the vestibule: two files of columns, scholar statues, the great door's braziers
  rowPlace(c, ["columnPale", "columnPale", "brokenPale"], { x0: 27, y0: 38, x1: 27, y1: 53, step: 3 });
  rowPlace(c, ["columnPale", "brokenPale", "columnPale"], { x0: 33, y0: 38, x1: 33, y1: 53, step: 3 });
  placeAll(c, [["knightPale", 26, 40], ["guardianPale", 34, 40], ["knightOvergrown", 26, 46], ["guardianPale", 34, 46], ["brazierGold", 26, 52], ["brazierGold", 34, 52]]);
  placeAll(c, [["longTable", 26, 50], ["shelf", 25, 43], ["shelfPale", 35, 43], ["shelf", 25, 49], ["shelfPale", 35, 49]]);

  // ================================================================ decoration
  placeDecos(c, [["goldSpark", CX - 2, CY - 1], ["goldSpark", CX + 2, CY + 1], ["goldSpark", CX + 1, CY - 2], ["goldSpark", CX - 1, CY + 2], ["goldGlyph", CX, CY - 5], ["goldRune", CX, CY + 5], ["goldRune", CX - 5, CY], ["goldRune", CX + 5, CY], ["fern", CX + 2, CY + 3], ["fern", CX - 2, CY + 3], ["flower", CX + 3, CY - 2], ["wild", CX - 3, CY + 2], ["ivy", CX - 1, CY - 3]]);
  placeDecos(c, [["scroll", 28, 6], ["books", 33, 6], ["book", 27, 10], ["scroll", 33, 10], ["candles", 28, 11], ["candle", 33, 11], ["ink", 28, 5], ["page", 30, 8], ["page", 31, 12], ["bowl", 29, 14]]);
  placeDecos(c, [["books", 42, 24], ["scroll", 42, 30], ["page", 44, 27], ["page", 47, 27], ["book", 51, 27], ["candles", 41, 23]]);
  placeDecos(c, [["book", 11, 27], ["books", 13, 28], ["page", 9, 25], ["page", 15, 25], ["scroll", 12, 23], ["scroll", 8, 29], ["books", 14, 31], ["torn", 7, 26], ["cobweb", 5, 21], ["cobweb", 19, 21]]);
  placeDecos(c, [["lilyPad", 6, 31], ["duckweed", 7, 31], ["reed", 5, 32], ["cattail", 8, 32], ["mudBubbles", 7, 30]]);
  c.scatterDeco(["book", "books", "scroll", "page", "cobweb"], { region: (x, y) => c.isFloorAt(x, y) && dist(x, y) > 3, count: 110, spacing: 2.2, allowOn: s => [c.tok("wood"), c.tok("woodOld"), c.tok("woodDark"), c.tok("marbleWarm"), c.tok("flagPale")].includes(s) });
  c.scatterDeco(["ivy", "mossPatch", "fern", "tuft", "vine", "leaves"], { region: (x, y) => x < 22 || dist(x, y) < 6, count: 50, spacing: 2, allowOn: s => [c.tok("rubble"), c.tok("mossBright"), c.tok("grassSunDry"), c.tok("grassSun"), c.tok("wood"), c.tok("woodOld")].includes(s) });
  c.scatterDeco(["cobweb", "stain", "rubble"], { region: (x, y) => c.isFloorAt(x, y), count: 14, spacing: 5, allowOn: s => [c.tok("wood"), c.tok("woodOld"), c.tok("woodDark")].includes(s) });

  const repair = c.ensureConnected(() => "pWoodDark");

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 12, "#fff6d0", 0.72);                                  // the shaft of daylight through the dome
  c.light(CX + 0.5, CY + 0.5, 5, "#ffffff", 0.35);
  for (const [x, y] of [[26, 4], [34, 4], [41, 22], [41, 32], [26, 52], [34, 52]]) c.light(x + 0.5, y + 0.5, 6, "#ffc870", 0.55, { flicker: 0.05 });
  c.light(CX + 0.5, 6.5, 9, "#ffe8b0", 0.5);                                         // the scriptorium windows
  c.light(48.5, 27.5, 12, "#ffcf80", 0.35);                                           // the stacks
  c.light(12.5, 26.5, 10, "#fff0c0", 0.55);                                           // daylight through the fallen roof
  c.light(CX + 0.5, 44.5, 9, "#ffd890", 0.4);                                         // the vestibule

  const scene = makeScene({
    id: "fm25-07-library-dust",
    name: "忘れられた図書館 — 塵の光",
    description: "Dusty amber: warm lamp light in the wings, a shaft of white daylight from the broken dome onto the globe, a greener, brighter west wing where the roof is down.",
    palette: { ...BASE_PALETTE, base: "#4a3a2a", secondary: "#b89868", accent: "#f0c850", surface: "#e8d8a8", emissive: "#ffd890", light: "#fff4d0", leaf: "#6a9a48", petal: "#e8586a" },
    theme: "core:scene-village-domestic",
    ambientColor: "#ffe2b8",
    ambientIntensity: 0.66,
    fog: { mode: "low-ground", color: "#f0d8a8", opacity: 0.1, speed: 0.015, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ffc880", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.34, blur: 1.8 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["hub", "layered"],
    densityClass: "high",
    themeStatement: "忘れられた図書館。十字形の平面の中心に丸い閲覧室があり、床には大理石・ラピス・金の羅針盤、書架の輪、中央の穴の開いたドームから光が降りる大きな天球儀。苔と小さな木が生え始めている。北は窓と机の写字室、東は四列の書架の書庫、西は屋根が崩れ書架が倒れ一角が水没した古文書庫、南は円柱の前室。",
    primaryLandmark: { description: "丸い閲覧室の中央、ドームの穴から降る光の中に立つ大きな天球儀（羅針盤の床、書架の輪、苔の生える光の溜まり）", cells: [[CX - 12, CY - 12], [CX + 12, CY + 12]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の前室の入口（大扉）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "閲覧室の南、天球儀の手前" },
      exit: { ...exit, passableRequired: true, note: "写字室の北の窓の下" },
      exits: [],
      secondaryLandmarks: [{ id: "vestibule", ...vest, note: "円柱の前室" }, { id: "scriptorium", ...desks, note: "北の写字室の机" }, { id: "stacks", ...stacks, note: "東の書庫の書架の間" }, { id: "archive", ...archive, note: "屋根の崩れた西の古文書庫" }, { id: "floodedCorner", ...flooded, note: "水没した角" }],
      activityZones: [{ id: "rotunda", ...near(c, CX + 5, CY + 5) }],
      quietZones: [{ id: "stacksEnd", ...quiet }]
    },
    requiredConnections: [["entry", "vestibule"], ["vestibule", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "scriptorium"], ["scriptorium", "exit"], ["primaryLandmarkAccess", "stacks"], ["primaryLandmarkAccess", "archive"], ["archive", "floodedCorner"], ["stacks", "stacksEnd"]],
    protectedRoutes: [
      protectedRoute(c, { id: "door-to-vestibule", from: "entry", to: "vestibule", waypoints: routes.toVest, purpose: "大扉から円柱の前室へ" }),
      protectedRoute(c, { id: "vestibule-to-globe", from: "vestibule", to: "primaryLandmarkAccess", waypoints: [...routes.toRotunda, ...routes.toGlobe.slice(1)], purpose: "前室から丸い閲覧室へ、天球儀の手前へ" }),
      protectedRoute(c, { id: "globe-to-scriptorium", from: "primaryLandmarkAccess", to: "scriptorium", waypoints: routes.north, purpose: "北の扉から写字室の机へ" }),
      protectedRoute(c, { id: "scriptorium-to-window", from: "scriptorium", to: "exit", waypoints: routes.toExit, purpose: "机の間を北の窓の下へ" }),
      protectedRoute(c, { id: "globe-to-stacks", from: "primaryLandmarkAccess", to: "stacks", waypoints: routes.east, purpose: "東の扉から書庫の書架の間へ" }),
      protectedRoute(c, { id: "globe-to-archive", from: "primaryLandmarkAccess", to: "archive", waypoints: routes.west, purpose: "西の扉から崩れた古文書庫へ" }),
      protectedRoute(c, { id: "archive-to-flood", from: "archive", to: "floodedCorner", waypoints: routes.toFlood, purpose: "古文書庫から水没した角へ" })
    ],
    visualSelfQa: SELF_QA["fm25-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-07");
  return { c, scene, review, repair, routes };
}

export function librarySource() {
  const { c, scene, review } = designLibrary();
  return toSource(c, {
    canonicalId: "FM25-07",
    id: "fm25-07",
    name: "忘れられた図書館",
    description: "忘れられた図書館。丸い閲覧室の中央、崩れたドームの穴から降る光の中に大きな天球儀が立ち、四方の翼に写字室、書庫、崩れた古文書庫、前室が続く。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "library", "globe", "rotunda", "hub", "books"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-lost-labyrinth",
    package: PACKAGE,
    scene,
    review
  });
}
