// FM14-04 ゴシック教会前 — the Gothic church forecourt at dusk.
//
// The sparest, most monumental map of the pack. A twin-towered Gothic façade
// closes the north end of a long symmetrical axis: gate, linden avenue, a
// labyrinth medallion in the pavement, the steps and the triple portal under a
// stained-glass rose window. The symmetry is deliberately broken by what lies
// beside the axis: an overgrown graveyard behind a hedge to the east, a quiet
// herb cloister to the west. Violet dusk, warm candle and window light.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, steppedDisc, toSource, westernKit, paintHouses, partitionHouses } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 46, H = 58;
const mirror = x => 45 - x;

export function designChurch() {
  const c = new Canvas({ width: W, height: H, seed: 1404 });
  westernKit(c);
  const forecourt = (x, y) => (c.noise(x, y, 2.6, 2) > 0.68 ? "flag" : "cobble");

  // ================================================================ terrain
  c.fillAll("stone");
  // Forecourt: a long open yard from the steps down to the gate wall.
  c.rect(1, 15, 44, 46, "cobble");
  c.paint((x, y) => y >= 15 && y <= 46 && c.noise(x, y, 2.6, 2) > 0.7, "flag");
  // Processional axis: a bright paved path 6 wide with flag edges.
  c.rect(20, 14, 25, 47, "flagBright");
  c.rect(19, 15, 19, 46, "flagDark"); c.rect(26, 15, 26, 46, "flagDark");
  // The steps.
  c.rect(17, 14, 28, 15, "flagBright");
  c.rect(18, 16, 27, 16, "flag");
  // The labyrinth medallion in the pavement.
  steppedDisc(c, 22.5, 31, [[6.6, "flagDark"], [5.7, "flag"], [4.6, "flagDark"], [3.6, "flagBright"], [2.4, "brickPale"]]);
  c.rect(20, 29, 25, 33, "flagBright");
  c.rect(22, 25, 23, 37, "brickPale"); c.rect(16, 30, 29, 31, "brickPale");
  c.disc(22.5, 31, 1.4, "flagDark");

  // The church: twin towers, a long slate nave and a stone façade row.
  const slate = (x, y) => ((y + x) % 2 === 0 ? "slate" : "slateB");
  c.paint((x, y) => y >= 1 && y <= 9 && x >= 7 && x <= 38, slate);
  c.paint((x, y) => y >= 1 && y <= 9 && x >= 15 && x <= 30, (x, y) => (y % 2 === 0 ? "slate" : "slateB"));
  c.rect(22, 1, 23, 9, "stoneLight");                    // nave ridge
  for (const [x0, x1] of [[7, 14], [31, 38]]) {        // towers: verdigris spire roofs with a gilded finial
    c.rect(x0, 1, x1, 9, "verdigris");
    c.paint((x, y) => x >= x0 && x <= x1 && y >= 1 && y <= 9 && (x + y) % 2 === 0, "verdigrisB");
    c.rect(x0, 1, x1, 1, "stoneLight"); c.rect(x0, 1, x0, 9, "stoneLight"); c.rect(x1, 1, x1, 9, "stoneLight");
    c.rect(x0 + 1, 2, x1 - 1, 2, "stoneLight");
    c.rect(x0 + 3, 4, x1 - 3, 7, "verdigrisB");
    c.rect(x0 + 3, 4, x1 - 3, 4, "stoneLight"); c.rect(x0 + 3, 7, x1 - 3, 7, "stoneLight");
    c.rect(x0 + 3, 4, x0 + 3, 7, "stoneLight"); c.rect(x1 - 3, 4, x1 - 3, 7, "stoneLight");
    c.rect(x0 + 4, 5, x1 - 4, 6, "thatch");
  }
  c.rect(7, 10, 38, 10, "stoneLight");                 // gallery
  c.rect(7, 11, 38, 13, "stoneLight");                 // façade
  const glass = { r: "glassRed", b: "glassBlue", g: "glassGold", n: "glassGreen", v: "glassViolet" };
  const put = (y, text, x0) => [...text].forEach((ch, i) => { if (glass[ch]) c.set(x0 + i, y, glass[ch]); });
  put(11, "  vggv  ", 19);
  put(12, " bgrrgb ", 19);
  put(12, "bn", 9); put(12, "nb", 12); put(11, "nn", 9); put(11, "bb", 12);
  put(12, "nb", 33); put(12, "bn", 36); put(11, "bb", 33); put(11, "nn", 36);
  put(12, "gb", 16); put(12, "bg", 28);
  c.rect(20, 13, 25, 13, "door");                       // triple portal
  c.set(21, 13, "doorRed"); c.set(24, 13, "doorRed");
  c.rect(17, 11, 17, 13, "stoneDark"); c.rect(28, 11, 28, 13, "stoneDark");
  c.rect(15, 13, 16, 13, "stoneLight"); c.rect(29, 13, 30, 13, "stoneLight");

  // South gate wall and the street beyond.
  c.rect(1, 47, 44, 48, "stoneLight");
  c.rect(19, 47, 26, 48, "cobbleWarm");
  c.rect(1, 49, 44, 56, "stone");
  c.rect(18, 49, 27, 56, "cobbleWarm");
  c.rect(20, 49, 25, 56, "flag");
  const solid = (x, y) => x > 0 && y >= 49 && y < H - 1 && x < W - 1 && c.get(x, y) === c.tok("stone");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 14, spacing: 3.2, seed: 44 }), { windowRate: 0.4, doorRate: 0.2, seed: 440 });

  // East: the graveyard behind a hedge.
  c.rect(32, 20, 43, 44, "grassDeep");
  c.paint((x, y) => x >= 32 && x <= 43 && y >= 20 && y <= 44 && c.noise(x, y, 3, 2) > 0.62, "moss");
  c.rect(31, 20, 31, 44, "hedge"); c.rect(32, 20, 43, 20, "hedge"); c.rect(32, 44, 43, 44, "hedge"); c.rect(44, 20, 44, 44, "hedge");
  c.rect(31, 31, 31, 33, "dirt");                       // the graveyard gate
  c.rect(32, 31, 43, 33, "dirt");
  // West: the cloister garden.
  c.rect(3, 20, 14, 44, "grass");
  c.rect(2, 20, 2, 44, "stoneLight"); c.rect(3, 20, 14, 20, "stoneLight"); c.rect(3, 44, 14, 44, "stoneLight"); c.rect(15, 20, 15, 44, "stoneLight");
  c.rect(15, 31, 15, 33, "flag");                       // the cloister door
  c.rect(4, 31, 13, 33, "gravelWarm");
  c.rect(8, 22, 9, 43, "gravelWarm");
  for (const [x0, y0, x1, y1] of [[4, 22, 7, 29], [10, 22, 13, 29], [4, 35, 7, 42], [10, 35, 13, 42]]) c.rect(x0, y0, x1, y1, "farmland");
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  // Buttress pillars flank the portal; gargoyles guard the steps.
  placeAll(c, [["pillarWhite", 18, 17], ["pillarWhite", 27, 17], ["gargoyle", 17, 16], ["gargoyle", 28, 16], ["lampPost", 19, 21], ["lampPost", 26, 21], ["lampPost", 19, 41], ["lampPost", 26, 41]]);
  // The linden avenue.
  for (const y of [19, 24, 37, 42]) placeAll(c, [["treeAutumn", 16, y], ["treeAutumn", mirror(16) - 1, y]]);
  // Benches round the medallion.
  placeAll(c, [["bench", 16, 28], ["bench", 29, 28], ["bench", 16, 34], ["bench", 29, 34]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 22, 54), access = near(c, 22, 18), medallion = near(c, 22, 31), grave = near(c, 38, 32), cloister = near(c, 6, 32), gate = near(c, 22, 46);
  const routes = {
    gateToSteps: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    toGraveyard: routeBetween(c, [medallion.x, medallion.y], [grave.x, grave.y]),
    toCloister: routeBetween(c, [medallion.x, medallion.y], [cloister.x, cloister.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  // Graveyard: yews and a tomb first, then leaning stones in loose rows.
  placeAll(c, [["conifer", 41, 21], ["conifer", 33, 42], ["treeBare", 38, 36], ["treeBare", 35, 25], ["gargoyle", 42, 31], ["sarcophagus", 36, 27]]);
  for (let y = 22; y <= 42; y += 2) for (let x = 33; x <= 42; x += 2) {
    if (y >= 30 && y <= 34) continue;
    if (c.noise(x, y, 2) > 0.3) c.put(c.noise(x + 9, y, 3) > 0.82 ? "graveMonument" : "gravestone", x + (c.noise(x, y, 5) > 0.5 ? 1 : 0), y, { removable: true });
  }
  // Cloister: a well, benches and fruit trees between the herb beds.
  placeAll(c, [["well", 8, 43], ["benchWood", 5, 34], ["benchWood", 12, 34], ["treeBlossom", 5, 36], ["tree", 12, 24], ["benchWood", 5, 30], ["benchWood", 12, 30]]);
  // The gate: pillar posts and lamps.
  placeAll(c, [["lampPost", 19, 45], ["lampPost", 26, 45], ["lampPost", 19, 50], ["lampPost", 26, 50]]);
  const repair = c.ensureConnected(() => "hedge");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Portal: candles, banners, crest, offering bowls and flowers on the steps.
  placeDecos(c, [["candles", 20, 15], ["candles", 25, 15], ["banner", 18, 15], ["banner", 27, 15], ["crest", 22, 14], ["crest", 23, 14], ["flowerbed", 21, 16], ["flowerbed", 24, 16], ["rose", 20, 16], ["rose", 25, 16], ["ritualBowl", 22, 15], ["incense", 23, 15], ["graveCandle", 17, 15], ["graveCandle", 28, 15]]);
  // Avenue: lanterns along the axis edges.
  for (let y = 20; y <= 44; y += 4) { c.deco("lantern", 20, y); c.deco("lantern", 25, y); }
  placeDecos(c, [["sunSymbol", 22, 30], ["moonSymbol", 23, 30], ["candles", 22, 25], ["candles", 23, 37]]);
  c.scatterDeco(["leaves", "pebbles", "tuft"], { region: (x, y) => y >= 17 && y <= 45 && (x < 20 || x > 25) && x < 31 && x > 15, count: 36, spacing: 2.2, allowOn: on("cobble", "flag") });
  // Graveyard: candles, ivy, bones of the old yard, mist.
  c.scatterDeco(["graveCandle", "ivy", "leaves", "tall", "fern", "bones"], { region: (x, y) => x >= 32 && x <= 43 && y >= 21 && y <= 43, count: 56, spacing: 1.5, allowOn: on("grassDeep", "moss", "dirt") });
  // Cloister: herb beds, potted plants, a path of pebbles.
  c.scatterDeco(["herb", "herb", "flower", "daisy", "tulip", "cropShoots"], { region: (x, y) => x >= 4 && x <= 13 && y >= 22 && y <= 42, count: 46, spacing: 1.3, allowOn: on("farmland", "grass") });
  placeDecos(c, [["potted", 4, 31], ["potted", 13, 31], ["lantern", 7, 30], ["lantern", 10, 34], ["bookStack", 12, 32]]);
  // The gate street: lanterns and crests.
  placeDecos(c, [["lantern", 21, 47], ["lantern", 24, 47], ["crest", 20, 48], ["crest", 25, 48], ["lamp", 19, 52], ["lamp", 26, 52], ["lamp", 19, 55], ["lamp", 26, 55]]);

  // ================================================================ lights
  // The façade glows: stained glass and candlelight against the violet dusk.
  c.light(22.5, 12.5, 9.5, "#ffe0a0", 0.85);
  c.light(22.5, 12.5, 5.5, "#c88cff", 0.55);
  c.light(10.5, 5.5, 6.5, "#9fe8d0", 0.5); c.light(34.5, 5.5, 6.5, "#9fe8d0", 0.5); c.light(22.5, 4.5, 7, "#ffd9a0", 0.45);
  for (const [x, y, color] of [[10, 12.5, "#6f9aff"], [13, 12.5, "#6fe0a8"], [35, 12.5, "#6fe0a8"], [32, 12.5, "#6f9aff"], [16.5, 12.5, "#ffc860"], [28.5, 12.5, "#ffc860"]]) c.light(x, y, 3.4, color, 0.45);
  for (const [x, y] of [[20.5, 15.5], [25.5, 15.5], [17.5, 15.5], [28.5, 15.5]]) c.light(x, y, 2.8, "#ffb35a", 0.6, { flicker: 0.08 });
  for (const [x, y] of [[19, 21], [26, 21], [19, 41], [26, 41], [19, 49], [26, 49]]) c.light(x + 0.5, y + 0.5, 3.4, "#ffd89a", 0.4, { flicker: 0.03 });
  c.light(22.5, 31, 5.5, "#ffe8b8", 0.3);
  c.light(38, 32, 6, "#8ca8ff", 0.22);
  c.light(8, 32, 4.4, "#ffd89a", 0.3);

  const scene = makeScene({
    id: "fm14-04-dusk-bells",
    name: "ゴシック教会前 — 晩鐘の黄昏",
    description: "Violet dusk as the evening bells ring: the stained glass and the portal candles glow against a darkening forecourt, mist lies over the graveyard.",
    theme: "core:scene-gothic-horror",
    palette: { ...BASE_PALETTE, base: "#3a3550", secondary: "#6a6488", accent: "#d8a860", fabric: "#8a3a4a", surface: "#c8c0d4", trim: "#4a4660", metal: "#9a98ac", emissive: "#ffe8b8" },
    ambientColor: "#c8b4e8",
    ambientIntensity: 0.78,
    fog: { mode: "low-ground", color: "#a890d0", opacity: 0.1, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#8a6ad8", strength: 0.12 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.26, blur: 1.5 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["symmetry", "axis", "layered"],
    densityClass: "low",
    themeStatement: "晩鐘の黄昏。双塔のゴシック教会の正面が長い対称軸の北端に立ち、ステンドグラスのバラ窓と三連の扉が光る。石畳の迷宮紋章と菩提樹の並木、東の墓地と西の回廊庭園が、対称を静かに崩す。",
    primaryLandmark: { description: "双塔のゴシック教会正面（バラ窓、三連の扉、石段、ガーゴイル）", cells: [[22, 13], [23, 13]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の門通りの奥から参道へ" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "石段の下から教会正面を見上げる位置" },
      exit: { ...gate, passableRequired: true, note: "参道の南端、門の内側" },
      exits: [],
      secondaryLandmarks: [{ id: "medallion", ...medallion, note: "参道中央の迷宮紋章" }, { id: "graveyard", ...grave, note: "東の墓地" }, { id: "cloister", ...cloister, note: "西の回廊庭園の井戸" }],
      activityZones: [{ id: "forecourt", ...near(c, 22, 24) }],
      quietZones: [{ id: "graveyardMist", ...near(c, 38, 24) }, { id: "cloisterGarden", ...near(c, 8, 26) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["medallion", "graveyard"], ["medallion", "cloister"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-steps", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToSteps, purpose: "門から参道を北へ進み教会の石段へ" }),
      protectedRoute(c, { id: "medallion-to-graveyard", from: "medallion", to: "graveyard", waypoints: routes.toGraveyard, purpose: "迷宮紋章から東の墓地の門を抜けて墓地の奥へ", narrowIntent: "墓地の門は3マス幅の入口を意図" }),
      protectedRoute(c, { id: "medallion-to-cloister", from: "medallion", to: "cloister", waypoints: routes.toCloister, purpose: "迷宮紋章から西の回廊庭園の井戸へ", narrowIntent: "回廊の扉は3マス幅の入口を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-04");
  return { c, scene, review, repair, routes };
}

export function churchSource() {
  const { c, scene, review } = designChurch();
  return toSource(c, {
    canonicalId: "FM14-04",
    id: "fm14-04",
    name: "ゴシック教会前",
    description: "晩鐘の黄昏。双塔のゴシック教会が長い参道の北端に立ち、バラ窓と三連の扉が灯る。参道の迷宮紋章、菩提樹の並木、東の霧の墓地、西の静かな回廊庭園。",
    tags: ["fixed-map-200", "fm-14", "western-european", "church", "gothic", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-throne-forecourt",
    package: PACKAGE,
    scene,
    review
  });
}
