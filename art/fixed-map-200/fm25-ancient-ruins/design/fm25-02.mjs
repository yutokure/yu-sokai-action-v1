// FM25-02 古代神殿 — a hill-top temple of white columns, noon, the sea behind.
//
// A Greek-style sanctuary climbed in three terraces. The visitor starts on the sacred
// way between stone youths and cypresses, passes the broken gate (propylon), crosses a
// middle terrace with the great altar, a spring and a long colonnade (stoa), climbs a
// broad stair and arrives at the Temple: a roofless peristyle of white columns on three
// marble steps round a walled cella, seen from above so that the whole front fits one
// screen. The north-east corner has fallen — columns lie as drums in the rubble, grass
// grows in the cella — and the sea shows beyond the cliff behind. Axis + Layered +
// Symmetry; the brightest map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, blob, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, rowPlace, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 70, H = 82;
const AX = 35;
const STY = { x0: 21, y0: 12, x1: 49, y1: 29 };                       // the three marble steps of the temple
const COLS_X = [24, 27, 30, 33, 37, 40, 43, 46];                       // front columns (a three-wide gap on the axis)
const FRONT_Y = 27, BACK_Y = 14;
const CELLA = { x0: 28, y0: 17, x1: 42, y1: 23 };

const masonry = (c, x0, y0, x1, y1, a = "limestone", b = "limestoneShade") => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, (Math.floor((x + (y % 2) * 2) / 4) + y) % 2 === 0 ? a : b); };

export function designTemple() {
  const c = new Canvas({ width: W, height: H, seed: 2502 });
  ruinsKit(c);

  // ================================================================ terrain
  // the hillside: sunlit grass and bare stone, rock on both sides
  c.fillAll("sandstoneLight");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.6, "sandstonePale");
  c.paint((x, y) => c.noise(x + 8, y, 5, 2) > 0.7, "sandstone");
  // --- the sea and the cliff behind the sanctuary
  c.rect(0, 0, W - 1, 5, "pSea");
  c.paint((x, y) => y <= 5 && c.noise(x, y, 2.5, 2) > 0.6, "pSeaLight");
  c.paint((x, y) => y <= 5 && hash2(x, y, 7) < 0.05, "pSky");
  c.paint((x, y) => y <= 1 || (y <= 2 && c.noise(x, y, 6, 2) > 0.5), "pSeaDeep");
  c.rect(0, 6, W - 1, 8, "sandstonePale");
  c.paint((x, y) => y >= 6 && y <= 8 && c.noise(x + 3, y, 3, 2) > 0.55, "sandstoneLight");
  // --- the three terraces: sunlit grass with a worn dirt paving
  const grass = (x0, y0, x1, y1) => c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => c.noise(x, y, 5, 2) > 0.55 ? "grassSunDry" : "grassSun");
  grass(6, 9, 63, 33); grass(6, 40, 63, 58); grass(8, 61, 61, 80);
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x + 20, y + 8, 3, 2) > 0.74, "hillDirt");
  // --- the upper terrace: a paved forecourt, rear walk
  c.rect(27, 30, 43, 33, "marbleVein"); c.rect(31, 28, 39, 33, "flagPale");
  c.rect(17, 9, 53, 11, "hillStone");                                           // the walk behind the temple
  c.rect(17, 9, 20, 33, "hillStone"); c.rect(50, 9, 53, 33, "hillStone");       // and down both flanks
  // --- the Temple: steps, platform, peristyle floor, cella
  c.rect(STY.x0, STY.y0, STY.x1, STY.y1, "flag");
  c.rect(STY.x0 + 1, STY.y0 + 1, STY.x1 - 1, STY.y1 - 1, "flagPale");
  c.rect(STY.x0 + 2, STY.y0 + 2, STY.x1 - 2, STY.y1 - 2, "marble");
  c.paint((x, y) => x >= STY.x0 + 2 && x <= STY.x1 - 2 && y >= STY.y0 + 2 && y <= STY.y1 - 2 && ((x - STY.x0) % 3 === 0 && (y - STY.y0) % 3 === 0), "marbleVein");
  // the stair up the front (three steps, nine wide)
  for (let y = 28; y <= 31; y++) for (let x = 31; x <= 39; x++) c.set(x, y, y % 2 === 0 ? "flagPale" : "marble");
  // the cella: a walled room with a door on the south axis
  for (let x = CELLA.x0; x <= CELLA.x1; x++) for (let y = CELLA.y0; y <= CELLA.y1; y++) {
    const edge = x === CELLA.x0 || x === CELLA.x1 || y === CELLA.y0 || y === CELLA.y1;
    c.set(x, y, edge ? ((x + y) % 2 === 0 ? "limestone" : "limestoneWarm") : "marble");
  }
  for (let x = AX - 1; x <= AX + 1; x++) c.set(x, CELLA.y1, "marbleWarm");              // the door
  // the cella floor: a lapis meander round a gold square, a pedestal at the north end
  for (let x = CELLA.x0 + 1; x <= CELLA.x1 - 1; x++) for (let y = CELLA.y0 + 1; y <= CELLA.y1 - 1; y++) {
    const dx = Math.abs(x - AX), dy = Math.abs(y - 20);
    c.set(x, y, dx >= 5 || dy >= 2 ? (((x + y) % 2 === 0) ? "lapis" : "marble") : "marbleWarm");
  }
  c.rect(AX - 2, 18, AX + 2, 19, "gold");                                               // the pedestal of the goddess
  c.rect(AX - 1, 18, AX + 1, 18, "goldDark");
  c.rect(AX - 1, 21, AX + 1, 22, "gold");                                               // offering square before the altar

  // --- the fallen north-east corner: the cella wall and the corner columns are down, rubble and grass
  const fallen = (x, y) => x >= 38 && x <= 49 && y >= 12 && y <= 22 && (x - 38) + (22 - y) * 0.6 > 4.5 - c.noise(x, y, 2.5, 2) * 3;
  c.paint((x, y) => fallen(x, y), (x, y) => c.noise(x + 5, y + 5, 2, 2) > 0.7 ? "grassSunDry" : c.noise(x, y, 1.8, 2) > 0.45 ? "rubble" : "hillStone");
  // the architrave beam that fell across the platform (blocks, an obstacle with a gap)
  for (let x = 42; x <= 45; x++) c.set(x, 24, "pStoneLight");
  for (let x = 43; x <= 45; x++) c.set(x, 25, "pStone");

  // --- the retaining walls between the terraces, with the great stair and the gate
  masonry(c, 6, 34, 63, 35);                                                              // up the cliff to the temple terrace
  for (let y = 34; y <= 39; y++) for (let x = AX - 6; x <= AX + 6; x++) c.set(x, y, y % 2 === 0 ? "flagPale" : "marble");
  for (let y = 34; y <= 39; y++) { c.set(AX - 7, y, "limestoneShade"); c.set(AX + 7, y, "limestoneShade"); }
  masonry(c, 6, 36, 28, 38, "limestoneWarm", "limestone"); masonry(c, 42, 36, 63, 38, "limestoneWarm", "limestone");
  masonry(c, 6, 59, 63, 60);                                                              // the gate wall of the sanctuary
  // the propylon: two heavy pylons and a paved gate between
  for (const [x0, x1] of [[24, 29], [41, 46]]) { c.rect(x0, 58, x1, 62, "pStone"); c.paint((x, y) => x >= x0 && x <= x1 && y >= 58 && y <= 62 && (x + y) % 3 === 0, "pStoneLight"); c.rect(x0, 58, x1, 58, "pStoneDark"); c.rect(x0 + 1, 59, x1 - 1, 59, "pLapis"); }
  for (let y = 58; y <= 62; y++) for (let x = AX - 5; x <= AX + 5; x++) c.set(x, y, y % 2 === 0 ? "flagPale" : "marble");
  // --- the middle terrace: the altar platform
  c.rect(28, 45, 42, 55, "flagPale"); c.rect(29, 46, 41, 54, "marbleWarm"); c.rect(30, 47, 40, 53, "marble"); c.rect(33, 49, 37, 51, "flagPale");
  c.rect(AX - 2, 56, AX + 2, 58, "marble"); c.rect(AX - 2, 40, AX + 2, 45, "marbleVein");        // approach and exit of the platform
  // the sacred way: a paved road down the lower terrace
  c.rect(AX - 4, 61, AX + 4, 80, "road");
  c.paint((x, y) => x >= AX - 4 && x <= AX + 4 && y >= 61 && y <= 80 && (y % 5 === 0), "roadDark");
  c.paint((x, y) => x >= AX - 4 && x <= AX + 4 && y >= 61 && y <= 80 && hash2(x, y, 3) < 0.12, "flagWarm");
  c.rect(AX - 6, 62, AX - 5, 79, "hillStone"); c.rect(AX + 5, 62, AX + 6, 79, "hillStone");  // plinth strips for the statues

  // --- the spring: a marble-rimmed pool on the middle terrace, east side
  c.rect(51, 44, 60, 50, "marble"); c.rect(52, 45, 59, 49, "shallowTeal"); c.rect(54, 46, 57, 48, "shallow");
  // --- the stoa on the west: a long colonnade facing the altar, back wall to the west
  c.rect(8, 44, 22, 56, "flagPale"); c.rect(9, 45, 21, 55, "marbleWarm");
  c.rect(7, 44, 7, 56, "limestone"); c.rect(8, 43, 22, 43, "limestoneShade"); c.rect(8, 57, 22, 57, "limestoneShade");
  for (let y = 44; y <= 56; y++) c.set(8, y, "limestoneWarm");
  // --- the Treasury: a small ruined temple in antis on the upper terrace, west
  for (let x = 8; x <= 17; x++) for (let y = 15; y <= 24; y++) {
    const edge = x === 8 || x === 17 || y === 15 || y === 24;
    c.set(x, y, edge ? "limestone" : "marble");
  }
  c.rect(11, 24, 14, 24, "marbleWarm");                                                  // the door (south)
  c.rect(9, 25, 16, 26, "flagPale");                                                     // the porch step
  c.paint((x, y) => x >= 9 && x <= 11 && y >= 15 && y <= 17, "rubble");                  // its roof has come down at the corner
  // --- the tholos: a round shrine on the upper terrace, east (a ring of eight columns)
  const TX = 58, TY = 24;
  c.disc(TX + 0.5, TY + 0.5, 5.5, "flagPale"); c.disc(TX + 0.5, TY + 0.5, 4.5, "marbleWarm"); c.disc(TX + 0.5, TY + 0.5, 2.6, "marble"); c.disc(TX + 0.5, TY + 0.5, 1.2, "gold");
  c.seal("sandstoneDeep");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 73), gate = near(c, AX, 62), altar = near(c, AX, 57), stairFoot = near(c, AX, 41), stairTop = near(c, AX, 33), access = near(c, AX, 25), exit = near(c, AX, 21), treasury = near(c, 12, 22), tholos = near(c, TX, TY + 1), spring = near(c, 55, 51), stoa = near(c, 16, 50), quiet = near(c, 11, 74), breach = near(c, 44, 18);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toAltar: routeBetween(c, [gate.x, gate.y], [altar.x, altar.y], { wide: 3 }),
    toStair: routeBetween(c, [altar.x, altar.y], [stairFoot.x, stairFoot.y], { wide: 3 }),
    up: routeBetween(c, [stairFoot.x, stairFoot.y], [stairTop.x, stairTop.y], { wide: 3 }),
    toTemple: routeBetween(c, [stairTop.x, stairTop.y], [access.x, access.y], { wide: 3 }),
    toCella: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 2 }),
    toTreasury: routeBetween(c, [stairTop.x, stairTop.y], [treasury.x, treasury.y], { wide: 2 }),
    toTholos: routeBetween(c, [stairTop.x, stairTop.y], [tholos.x, tholos.y], { wide: 2 }),
    toSpring: routeBetween(c, [altar.x, altar.y], [spring.x, spring.y], { wide: 2 }),
    toStoa: routeBetween(c, [altar.x, altar.y], [stoa.x, stoa.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gate, altar, stairFoot, stairTop, access, exit, treasury, tholos, spring, stoa, quiet, breach].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the temple colonnade: standing white columns, broken ones at the fallen corner
  const front = COLS_X.map(x => [x, FRONT_Y]);
  const back = [...COLS_X, AX].map(x => [x, BACK_Y]);
  const sides = [17, 20, 23].flatMap(y => [[24, y], [46, y]]);
  const names = new Map();
  for (const [x, y] of [...front, ...back, ...sides]) {
    const down = fallen(x, y) || (x === 46 && y >= 17);
    const broken = !down && hash2(x, y, 3) < 0.11;
    c.put(down ? "brokenPale" : broken ? "columnPaleDamaged" : "columnPale", x, y);
  }
  // goddess, altar, braziers in the cella
  placeAll(c, [["guardianGold", AX, 19], ["altarGold", AX, 21], ["brazierGold", 30, 18], ["brazierGold", 40, 18], ["knightPale", 30, 22], ["guardianPale", 40, 22]]);
  // fallen drums and broken blocks lie where the north-east corner went down
  placeAll(c, [["brokenPale", 41, 16], ["brokenPale", 44, 20], ["boulder", 45, 15], ["brokenPale", 47, 24], ["columnPaleDamaged", 49, 18], ["archPale", 43, 13]]);
  // the stair top: two pale guardians; the forecourt: bronze-green braziers and a sundial
  placeAll(c, [["guardianPale", AX - 4, 31], ["guardianPale", AX + 4, 31], ["brazierGold", AX - 6, 29], ["brazierGold", AX + 6, 29], ["astrolabe", 24, 32]]);
  // the great altar on the middle terrace
  placeAll(c, [["altarPale", AX, 50], ["brazierGold", 31, 48], ["brazierGold", 39, 48], ["brazierGold", 31, 52], ["brazierGold", 39, 52]]);
  // the gate: columns of the propylon, a broken lintel
  placeAll(c, [["columnPale", AX - 4, 60], ["columnPale", AX - 2, 60], ["brokenPale", AX + 2, 60], ["columnPale", AX + 4, 60], ["archPale", AX - 1, 59], ["guardianPale", AX - 5, 63], ["guardianPale", AX + 5, 63]]);
  // the sacred way: stone youths in pairs along the plinths, cypresses behind
  for (let y = 64; y <= 76; y += 4) placeAll(c, [[y % 8 === 0 ? "knightPale" : "guardianPale", AX - 6, y], [y % 8 === 0 ? "guardianPale" : "knightPale", AX + 5, y]], { snap: 0 });
  placeAll(c, [["knightOvergrown", AX - 6, 72], ["guardianDamaged", AX + 5, 68]], { snap: 0 });
  rowPlace(c, ["cypress", "olive"], { x0: 12, y0: 63, x1: 12, y1: 78, step: 4 });
  rowPlace(c, ["cypress", "olive"], { x0: 58, y0: 63, x1: 58, y1: 78, step: 4 });
  placeAll(c, [["olive", 20, 68], ["olive", 50, 70], ["olive", 22, 76], ["olive", 48, 77], ["steleOvergrown", 28, 70], ["stele", 42, 74], ["brokenPale", 18, 64]]);
  // the stoa: a colonnade on its east face, jars and benches inside
  rowPlace(c, ["columnPale", "columnPale", "columnPale", "brokenPale"], { x0: 22, y0: 45, x1: 22, y1: 55, step: 2 });
  placeAll(c, [["bench", 11, 46], ["bench", 11, 54], ["amphora", 10, 50], ["amphora", 10, 52], ["jar", 9, 46], ["stele", 14, 50]]);
  // the spring: a fountain basin, plane trees, a bench
  placeAll(c, [["fountain", 55, 47], ["willow", 62, 47], ["olive", 50, 53], ["olive", 60, 55], ["bench", 52, 51], ["bench", 58, 51], ["amphora", 61, 51]]);
  // the Treasury: two columns of the porch, an altar inside
  placeAll(c, [["columnPale", 10, 25], ["columnPale", 15, 25], ["altarPale", 12, 18], ["jar", 15, 17], ["brokenPale", 9, 16]]);
  // the tholos: a ring of eight columns, two fallen
  for (let a = 0; a < 360; a += 45) { const x = Math.round(TX + Math.cos(a * Math.PI / 180) * 4.2), y = Math.round(TY + Math.sin(a * Math.PI / 180) * 4.2); c.put(a === 135 || a === 270 ? "brokenPale" : "columnPale", x, y); }
  c.put("altarPale", TX, TY);
  // the upper terrace's trees: an olive grove west, cypresses at the walk
  placeAll(c, [["olive", 12, 30], ["olive", 16, 32], ["olive", 9, 29], ["olive", 14, 12], ["cypress", 18, 12], ["cypress", 52, 12], ["cypress", 62, 14], ["olive", 60, 32], ["cypress", 8, 11], ["cypress", 62, 11]]);
  placeAll(c, [["olive", 10, 41], ["olive", 14, 42], ["cypress", 62, 41], ["olive", 56, 42], ["brokenPale", 24, 42], ["columnPale", 46, 42]]);

  // ================================================================ decoration
  placeDecos(c, [["offering", AX - 1, 52], ["offering", AX + 1, 52], ["incense", AX - 2, 50], ["incense", AX + 2, 50], ["goldRune", AX, 53], ["goldCircle", AX, 22], ["goldSpark", AX - 2, 20], ["goldSpark", AX + 2, 20], ["candles", AX - 3, 19], ["candles", AX + 3, 19], ["bowl", 31, 21]]);
  placeDecos(c, [["scroll", 11, 20], ["candles", 13, 20], ["coin", 14, 21], ["pottery", 10, 22]]);
  placeDecos(c, [["lotus", 54, 46], ["lotus", 58, 48], ["waterLily", 56, 45], ["lilyPad", 53, 48], ["reed", 52, 45]]);
  placeDecos(c, [["banner", 27, 30], ["banner", 43, 30], ["bannerLapis", AX - 5, 32], ["bannerLapis", AX + 5, 32]]);
  c.scatterDeco(["tuft", "wild", "daisy", "tall", "clover", "flower"], { region: (x, y) => y > 8, count: 110, spacing: 2.2, allowOn: s => [c.tok("grassSun"), c.tok("grassSunDry"), c.tok("hillDirt")].includes(s) });
  c.scatterDeco(["rubble", "cracked", "pebbles", "leaves"], { region: (x, y) => x >= 38 && x <= 49 && y >= 12 && y <= 22, count: 14, spacing: 2, allowOn: s => [c.tok("rubble"), c.tok("hillStone"), c.tok("marble"), c.tok("marbleWarm")].includes(s) });
  c.scatterDeco(["ivy", "mossPatch", "tuft", "fern"], { region: (x, y) => x >= STY.x0 && x <= STY.x1 && y >= STY.y0 && y <= STY.y1 && x > 36, count: 10, spacing: 3, allowOn: s => [c.tok("marble"), c.tok("marbleWarm"), c.tok("flagPale"), c.tok("grassSunDry"), c.tok("rubble")].includes(s) });

  const repair = c.ensureConnected(() => "sandstoneLight");

  // ================================================================ lights
  c.light(AX + 0.5, 20.5, 12, "#fff6d8", 0.4);                                    // sun in the open cella
  c.light(AX + 0.5, 50.5, 9, "#fff0c0", 0.3);
  for (const [x, y] of [[30, 18], [40, 18], [31, 48], [39, 48], [31, 52], [39, 52]]) c.light(x + 0.5, y + 0.5, 4, "#ffd890", 0.4, { flicker: 0.04 });
  c.light(55.5, 47.5, 7, "#bff0e4", 0.35);                                         // the spring

  const scene = makeScene({
    id: "fm25-02-temple-noon",
    name: "古代神殿 — 正午の白い柱",
    description: "High Mediterranean noon: white marble, hard shadows, deep blue sea and sky behind the cliff, sun-bleached grass; a touch of warmth on the columns.",
    palette: { ...BASE_PALETTE, base: "#8a8470", secondary: "#d8d0b4", accent: "#2f86c8", surface: "#fffaf0", emissive: "#ffe8a0", light: "#fffbe8", leaf: "#7a9a50", petal: "#e8586a" },
    theme: "core:scene-arid-frontier",
    ambientColor: "#fffaf0",
    ambientIntensity: 1,
    fog: { mode: "low-ground", color: "#e8f2ff", opacity: 0.04, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#fff0c8", strength: 0.06 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.22, blur: 1.4 }, { type: "vignette", strength: 0.2 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "layered", "symmetry"],
    densityClass: "medium",
    themeStatement: "正午の古代神殿。聖なる道の石像の列から崩れた塔門、祭壇と泉と列柱廊の中段のテラス、広い階段を上って、三段の大理石の基壇に白い列柱が並ぶ屋根のない神殿へ。壁に囲まれた内陣の金の台座に女神像、北東の隅は崩れ、柱の円筒が瓦礫の中に転がる。背後の崖の向こうに青い海。",
    primaryLandmark: { description: "三段の大理石の基壇に立つ屋根のない神殿（前面八本、側面と背面の白い列柱、壁に囲まれた内陣と金の台座の女神像、北東の隅の崩落）", cells: [[STY.x0, STY.y0], [STY.x1, STY.y1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "聖なる道の起点（南）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "神殿の正面、前列の列柱の間の前廊" },
      exit: { ...exit, passableRequired: true, note: "内陣、女神像の前" },
      exits: [],
      secondaryLandmarks: [{ id: "propylon", ...gate, note: "崩れた塔門（二つの塔の間）" }, { id: "greatAltar", ...altar, note: "中段のテラスの大祭壇" }, { id: "spring", ...spring, note: "大理石の縁の泉" }, { id: "stoa", ...stoa, note: "列柱廊（ストア）" }, { id: "treasury", ...treasury, note: "小さな宝庫の神殿" }, { id: "tholos", ...tholos, note: "円形の祠（トロス）" }, { id: "fallenCorner", ...breach, note: "神殿の北東の崩落" }],
      activityZones: [{ id: "middleTerrace", ...near(c, AX, 44) }],
      quietZones: [{ id: "sacredWayCorner", ...quiet }]
    },
    requiredConnections: [["entry", "propylon"], ["propylon", "greatAltar"], ["greatAltar", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "treasury"], ["primaryLandmarkAccess", "tholos"], ["greatAltar", "spring"], ["greatAltar", "stoa"], ["primaryLandmarkAccess", "fallenCorner"]],
    protectedRoutes: [
      protectedRoute(c, { id: "way-to-propylon", from: "entry", to: "propylon", waypoints: routes.toGate, purpose: "聖なる道を北へ、崩れた塔門へ" }),
      protectedRoute(c, { id: "propylon-to-altar", from: "propylon", to: "greatAltar", waypoints: routes.toAltar, purpose: "門から中段のテラスの大祭壇へ" }),
      protectedRoute(c, { id: "altar-to-stair", from: "greatAltar", to: "primaryLandmarkAccess", waypoints: [...routes.toStair, ...routes.up.slice(1), ...routes.toTemple.slice(1)], purpose: "祭壇から広い階段を上り、神殿の前廊へ" }),
      protectedRoute(c, { id: "porch-to-cella", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toCella, purpose: "前廊から扉を抜けて内陣へ" }),
      protectedRoute(c, { id: "terrace-to-spring", from: "greatAltar", to: "spring", waypoints: routes.toSpring, purpose: "祭壇から東の泉へ" }),
      protectedRoute(c, { id: "terrace-to-stoa", from: "greatAltar", to: "stoa", waypoints: routes.toStoa, purpose: "祭壇から西の列柱廊へ" })
    ],
    visualSelfQa: SELF_QA["fm25-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-02");
  return { c, scene, review, repair, routes, TX, TY, fallen };
}

export function templeSource() {
  const { c, scene, review } = designTemple();
  return toSource(c, {
    canonicalId: "FM25-02",
    id: "fm25-02",
    name: "古代神殿",
    description: "正午の古代神殿。聖なる道と崩れた塔門、大祭壇のテラス、広い階段を上った先の、三段の大理石の基壇に白い列柱が並ぶ屋根のない神殿。背後に青い海。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "temple", "colonnade", "terraces", "axis"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-field-of-pillars",
    package: PACKAGE,
    scene,
    review
  });
}
