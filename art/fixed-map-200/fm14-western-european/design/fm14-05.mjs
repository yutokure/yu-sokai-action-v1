// FM14-05 貴族邸宅 — the Noble Manor on a spring afternoon.
//
// The pack's most formal composition. A long gravel axis runs from the gate
// through a symmetrical parterre (a double fountain, four box-hedged flower
// beds, linden walks) to a pale-stone manor whose grand portico and double stair
// are the Primary Landmark. The great hall behind it can be entered: a red carpet
// runner, two banquet tables, hearths and knights, with a library to the west and
// a dining room to the east. The symmetry gives out only in the south-west
// corner, where a tiny hedge maze hides a bench (the quiet zone).
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, makeScene, mulberry32, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, steppedDisc, toSource, westernKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 62, H = 52;
const mx = x => 61 - x;

export function designManor() {
  const c = new Canvas({ width: W, height: H, seed: 1405 });
  westernKit(c);
  const rectS = (x0, y0, x1, y1, name) => { c.rect(x0, y0, x1, y1, name); c.rect(mx(x1), y0, mx(x0), y1, name); };
  const setS = (x, y, name) => { c.set(x, y, name); c.set(mx(x), y, name); };

  // ================================================================ terrain
  c.fillAll("stone");
  // Lawns and the drive.
  c.paint((x, y) => y >= 17 && y <= 50 && x >= 1 && x <= 60, (x, y) => (c.noise(x, y, 4, 2) > 0.62 ? "grassDeep" : "grass"));
  // Forecourt terrace in front of the stair.
  c.rect(1, 17, 60, 22, "flag");
  c.paint((x, y) => y >= 17 && y <= 22 && c.noise(x, y, 2.4, 2) > 0.72, "flagBright");
  // The axis: gravel avenue from the gate to the stair, flanked by flag kerbs.
  rectS(30, 23, 30, 49, "gravelWarm");
  c.rect(28, 23, 33, 49, "gravelWarm");
  rectS(27, 23, 27, 49, "flagDark");
  // Cross walks.
  c.rect(2, 31, 59, 32, "gravelWarm");
  c.rect(2, 41, 59, 42, "gravelWarm");
  c.rect(8, 23, 8, 40, "gravelWarm"); c.rect(53, 23, 53, 40, "gravelWarm");
  // The fountain: stone ring, water ring, two spouts on the axis.
  steppedDisc(c, 30.5, 31.5, [[6.4, "flagBright"], [5.4, "flagDark"], [4.6, "flag"], [3.6, "shallow"]]);
  c.rect(28, 31, 33, 32, "flagBright");
  // Four box-hedged parterres (hedge walls with open gates), each a flower bed.
  const parterre = (x0, y0, x1, y1) => {
    c.rect(x0, y0, x1, y1, "hedge");
    c.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, "grassPale");
    const midX = Math.floor((x0 + x1) / 2), midY = Math.floor((y0 + y1) / 2);
    c.rect(midX, y0, midX + 1, y0, "gravelWarm"); c.rect(midX, y1, midX + 1, y1, "gravelWarm");
    c.rect(x0, midY, x0, midY, "gravelWarm"); c.rect(x1, midY, x1, midY, "gravelWarm");
    c.rect(x0 + 2, y0 + 2, x1 - 2, y1 - 2, "farmland");
  };
  parterre(10, 24, 25, 29); parterre(36, 24, 51, 29);
  parterre(10, 34, 25, 39); parterre(36, 34, 51, 39);
  // Lawn kerb along the gate drive.
  rectS(26, 43, 26, 49, "flagDark");
  // Gate wall and gate.
  c.rect(1, 50, 60, 50, "stoneLight");
  c.rect(27, 50, 34, 50, "gravelWarm");
  // The south-west hedge maze (11 x 7), generated cell by cell.
  const random = mulberry32(5150);
  const mazeX = 4, mazeY = 43, mw = 5, mh = 3;
  c.rect(mazeX, mazeY, mazeX + mw * 2, mazeY + mh * 2, "hedge");
  const seen = Array.from({ length: mh }, () => Array(mw).fill(false));
  const carve = (cx, cy) => {
    seen[cy][cx] = true;
    c.set(mazeX + 1 + cx * 2, mazeY + 1 + cy * 2, "grassPale");
    const order = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => random() - 0.5);
    for (const [dx, dy] of order) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= mw || ny >= mh || seen[ny][nx]) continue;
      c.set(mazeX + 1 + cx * 2 + dx, mazeY + 1 + cy * 2 + dy, "grassPale");
      carve(nx, ny);
    }
  };
  carve(0, 0);
  c.set(mazeX + 2 * mw, mazeY + 1 + 2 * (mh - 1), "gravelWarm");       // maze entrance (east side)
  c.set(mazeX + 2 * mw, mazeY + 1, "hedge");
  c.rect(mazeX + 2 * mw, mazeY + 1 + 2 * (mh - 1), mazeX + 2 * mw + 6, mazeY + 1 + 2 * (mh - 1), "gravelWarm");

  // The manor: wings and a central block, slate roofs, pale stone facade.
  const roof = (x, y) => ((x + y) % 2 === 0 ? "slate" : "slateB");
  c.paint((x, y) => y >= 2 && y <= 16 && x >= 12 && x <= 49, roof);
  rectS(12, 2, 12, 16, "stoneLight"); c.rect(12, 2, 49, 2, "stoneLight");
  rectS(23, 3, 24, 5, "chimney");
  // Facade: two window rows with pilasters; the portico door opens in the middle.
  c.rect(12, 15, 49, 16, "plaster");
  for (let x = 13; x <= 48; x++) { c.set(x, 15, x % 2 === 0 ? "windowDay" : "plaster"); c.set(x, 16, x % 2 === 1 ? "windowDay" : "stoneLight"); }
  // Great hall interior and the two wing rooms (carved out of the roof mass).
  c.rect(25, 5, 36, 14, "woodWarm");
  c.rect(30, 6, 31, 16, "carpet");
  c.rect(28, 15, 33, 16, "woodWarm"); c.rect(30, 15, 31, 16, "carpet");
  c.rect(14, 5, 21, 13, "woodDark"); c.rect(40, 5, 47, 13, "woodWarm");
  c.rect(22, 9, 24, 10, "woodWarm"); c.rect(37, 9, 39, 10, "woodWarm");
  c.rect(14, 5, 21, 5, "woodDark");
  c.rect(14, 8, 21, 8, "carpet"); c.rect(40, 8, 47, 8, "carpet");
  // Portico and the double stair.
  rectS(22, 17, 29, 19, "flagBright");
  c.rect(28, 17, 33, 20, "carpet");
  rectS(21, 20, 27, 21, "flag");
  c.rect(28, 21, 33, 22, "carpet");
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["pillarWhite", 22, 18], ["pillarWhite", 24, 18], ["pillarWhite", 26, 18], ["pillarWhite", 35, 18], ["pillarWhite", 37, 18], ["pillarWhite", 39, 18], ["statueKnight", 27, 20], ["statueKnight", 34, 20]]);
  placeAll(c, [["fountainMana", 30, 31], ["fountainMana", 31, 32]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 30, 48), access = near(c, 30, 23), hall = near(c, 30, 9), library = near(c, 17, 10), dining = near(c, 44, 10), maze = near(c, 12, 47), fountainSide = near(c, 30, 36);
  const routes = {
    gateToStair: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    stairToHall: routeBetween(c, [access.x, access.y], [hall.x, hall.y]),
    hallToLibrary: routeBetween(c, [hall.x, hall.y], [library.x, library.y]),
    hallToDining: routeBetween(c, [hall.x, hall.y], [dining.x, dining.y]),
    toMaze: routeBetween(c, [fountainSide.x, fountainSide.y], [maze.x, maze.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Great hall.
  placeAll(c, [["banquetTable", 26, 8], ["banquetTable", 34, 8], ["chair", 26, 10], ["chair", 27, 10], ["chair", 34, 10], ["chair", 35, 10], ["hearth", 27, 5], ["hearth", 34, 5], ["statueKnight", 25, 12], ["statueKnight", 36, 12], ["armorStand", 25, 7], ["armorStand", 36, 7], ["weaponRack", 33, 13]]);
  // Library (west wing): shelves, desks and the spheres.
  placeAll(c, [["bookshelf", 14, 6], ["bookshelf", 15, 6], ["bookshelf", 16, 6], ["bookshelf", 17, 6], ["bookshelf", 18, 6], ["bookshelf", 19, 6], ["bookshelf", 20, 6], ["bookshelf", 21, 6], ["longTableBooks", 16, 10], ["desk", 19, 12], ["globe", 14, 12], ["astrolabe", 21, 12], ["chair", 17, 11], ["chair", 20, 11]]);
  // Dining room (east wing).
  placeAll(c, [["banquetTable", 42, 9], ["banquetTable", 42, 12], ["chair", 41, 11], ["chair", 46, 11], ["cupboard", 40, 6], ["cupboard", 41, 6], ["cupboard", 46, 6], ["cupboard", 47, 6], ["hearth", 44, 5], ["wardrobe", 47, 12]]);
  // Parterre topiary at the bed corners and linden walks along the lawns.
  for (const [x0, y0, x1, y1] of [[10, 24, 25, 29], [36, 24, 51, 29], [10, 34, 25, 39], [36, 34, 51, 39]]) placeAll(c, [["hedgeBlock", x0 + 2, y0 + 2], ["hedgeBlock", x1 - 2, y1 - 2], ["hedgeBlock", x1 - 2, y0 + 2], ["hedgeBlock", x0 + 2, y1 - 2]]);
  for (const y of [24, 28, 33, 38, 44]) placeAll(c, [["treeBlossom", 3, y], ["treeBlossom", mx(3) - 1, y]]);
  for (const x of [3, 57]) placeAll(c, [["tree", x, 19]]);
  placeAll(c, [["bench", 7, 27], ["bench", 54, 27], ["bench", 7, 36], ["bench", 54, 36], ["lampPost", 27, 24], ["lampPost", 34, 24], ["lampPost", 27, 40], ["lampPost", 34, 40], ["lampPost", 27, 48], ["lampPost", 34, 48]]);
  // Maze heart: a bench and a rose.
  placeAll(c, [["bench", mazeX + 1 + 4, mazeY + 1 + 2]]);
  const repair = c.ensureConnected(() => "hedge");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Beds: roses, tulips, daisies, herb knots.
  for (const [x0, y0, x1, y1] of [[10, 24, 25, 29], [36, 24, 51, 29], [10, 34, 25, 39], [36, 34, 51, 39]]) {
    c.scatterDeco(["rose", "tulip", "daisy", "flower", "herb", "sunflower"], { region: (x, y) => x >= x0 + 1 && x <= x1 - 1 && y >= y0 + 1 && y <= y1 - 1, count: 22, spacing: 1.15, allowOn: on("farmland", "grassPale") });
  }
  // Fountain: lily pads and flowerbeds round the rim.
  placeDecos(c, [["waterLily", 29, 30], ["lilyPad", 32, 33], ["lilyPad", 28, 33], ["waterLily", 33, 30], ["flowerbed", 24, 31], ["flowerbed", 37, 32], ["flowerbed", 30, 25], ["flowerbed", 31, 38]]);
  // Portico: banners, crests, urns, lanterns.
  placeDecos(c, [["banner", 25, 17], ["banner", 36, 17], ["crest", 29, 17], ["crest", 32, 17], ["potted", 21, 18], ["potted", 40, 18], ["potted", 23, 21], ["potted", 38, 21], ["lantern", 28, 18], ["lantern", 33, 18], ["flowerbed", 22, 22], ["flowerbed", 39, 22], ["rose", 23, 22], ["rose", 38, 22]]);
  // Great hall: tapestries, shields, candles, rugs and goblets.
  placeDecos(c, [["tapestry", 28, 5], ["tapestry", 33, 5], ["tapestry", 30, 5], ["tapestry", 31, 5], ["shield", 26, 5], ["shield", 35, 5], ["weapons", 29, 6], ["weapons", 32, 6], ["candles", 27, 13], ["candles", 34, 13], ["dish", 27, 9], ["cup", 28, 9], ["dish", 35, 9], ["cup", 34, 9], ["rug", 28, 11], ["rug", 33, 11], ["brazier", 25, 6], ["brazier", 36, 6]]);
  // Library and dining.
  placeDecos(c, [["bookStack", 15, 9], ["scroll", 17, 9], ["book", 18, 12], ["candle", 16, 11], ["bookStack", 20, 10], ["scroll", 15, 12], ["rug", 18, 7], ["rug", 16, 13]]);
  placeDecos(c, [["dish", 43, 9], ["cup", 42, 10], ["bottle", 43, 12], ["fruit", 44, 13], ["candles", 41, 12], ["rug", 44, 8], ["rug", 43, 7], ["bread", 45, 9]]);
  // The avenue: lanterns and the maze: roses.
  for (let y = 25; y <= 47; y += 4) { c.deco("lantern", 27, y); c.deco("lantern", 34, y); }
  c.scatterDeco(["rose", "flower", "tulip"], { region: (x, y) => x > mazeX && x < mazeX + 10 && y > mazeY && y < mazeY + 6, count: 10, spacing: 1.6, allowOn: on("grassPale") });
  c.scatterDeco(["tuft", "clover", "daisy", "wild"], { region: (x, y) => y >= 43 && y <= 49 && x > 14, count: 36, spacing: 1.7, allowOn: on("grass", "grassDeep") });
  c.scatterDeco(["tuft", "clover", "daisy", "wild", "tulip"], { region: (x, y) => x <= 7 || x >= 54, count: 36, spacing: 1.9, allowOn: on("grass", "grassDeep") });

  // ================================================================ lights
  c.light(30.5, 18.5, 8.5, "#fff0c8", 0.5);
  c.light(30.5, 31.5, 7, "#d8f0ff", 0.35);
  for (const [x, y] of [[30.5, 8], [27, 8], [34, 8], [17.5, 9], [44, 9]]) c.light(x, y, 5, "#ffe0a0", 0.5);
  for (const [x, y] of [[27.5, 5.5], [34.5, 5.5], [44.5, 5.5]]) c.light(x, y, 3.4, "#ff9a4a", 0.6, { flicker: 0.08 });
  for (const [x, y] of [[27.5, 24.5], [34.5, 24.5], [27.5, 40.5], [34.5, 40.5], [27.5, 48.5], [34.5, 48.5]]) c.light(x, y, 3.4, "#ffe6b0", 0.3);

  const scene = makeScene({
    id: "fm14-05-spring-afternoon",
    name: "貴族邸宅 — 春の午後",
    description: "A clear spring afternoon: pale stone, fresh lawns, clipped hedges and pastel flower beds; inside the great hall the hearths and candles glow warmly.",
    theme: "core:scene-medieval-castle",
    palette: { ...BASE_PALETTE, base: "#5a6070", secondary: "#9098a8", accent: "#d8b050", fabric: "#a02f3a", surface: "#ece6d6", trim: "#7a7266", metal: "#c0b080", leaf: "#5aa040", petal: "#f0a0c0" },
    ambientColor: "#fffbea",
    ambientIntensity: 1.0,
    fog: { mode: "low-ground", color: "#f4fbe8", opacity: 0.035, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#fff0b0", strength: 0.05 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.14 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["symmetry", "axis", "layered"],
    densityClass: "low",
    themeStatement: "春の午後の貴族邸宅。門から砂利の軸線が二つの泉と四つの花壇のパルテールを抜け、柱廊と二重階段を持つ邸宅へ。入れる大広間には赤い絨毯と暖炉、西に書斎、東に食堂。南西の隅の小さな生垣迷路が対称を崩す。",
    primaryLandmark: { description: "邸宅正面の柱廊と二重階段（赤い絨毯、白い柱、騎士像）", cells: [[30, 18], [31, 18]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の門を入った砂利道" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "階段の下、泉から見上げる位置" },
      exit: { ...hall, passableRequired: true, note: "大広間の奥" },
      exits: [],
      secondaryLandmarks: [{ id: "library", ...library, note: "西翼の書斎" }, { id: "dining", ...dining, note: "東翼の食堂" }, { id: "maze", ...maze, note: "南西の生垣迷路の入口" }, { id: "fountain", ...fountainSide, note: "二つの泉の南側" }],
      activityZones: [{ id: "parterre", ...near(c, 30, 28) }],
      quietZones: [{ id: "hedgeMaze", ...near(c, 8, 46) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["exit", "library"], ["exit", "dining"], ["fountain", "maze"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-stair", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToStair, purpose: "門から砂利の軸線を泉の脇を通り階段の下へ", narrowIntent: "泉の周りの通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "stair-to-hall", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.stairToHall, purpose: "二重階段を上り柱廊から大広間へ", narrowIntent: "柱廊の扉口は2マス幅を意図" }),
      protectedRoute(c, { id: "hall-to-library", from: "exit", to: "library", waypoints: routes.hallToLibrary, purpose: "大広間から西翼の書斎へ", narrowIntent: "翼への扉口は2マス幅を意図" }),
      protectedRoute(c, { id: "hall-to-dining", from: "exit", to: "dining", waypoints: routes.hallToDining, purpose: "大広間から東翼の食堂へ", narrowIntent: "翼への扉口は2マス幅を意図" }),
      protectedRoute(c, { id: "fountain-to-maze", from: "fountain", to: "maze", waypoints: routes.toMaze, purpose: "泉から南西の生垣迷路の入口へ", narrowIntent: "迷路への道は細い小径を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-05");
  return { c, scene, review, repair, routes };
}

export function manorSource() {
  const { c, scene, review } = designManor();
  return toSource(c, {
    canonicalId: "FM14-05",
    id: "fm14-05",
    name: "貴族邸宅",
    description: "春の午後の貴族邸宅。門から続く砂利の軸線が二つの泉と四つの花壇を抜け、柱廊と二重階段の邸宅へ。大広間には赤い絨毯と暖炉、西に書斎、東に食堂。南西には小さな生垣迷路が隠れる。",
    tags: ["fixed-map-200", "fm-14", "western-european", "manor", "garden", "symmetry"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-royal-capital",
    package: PACKAGE,
    scene,
    review
  });
}
