// FM25-06 地下王墓 — the royal tomb: a cold descent and one warm room at the end.
//
// A single straight axis, north. The visitor goes down a stair into a sunken court, along
// a five-wide corridor with side crypts and a row of open pits, through the Hall of
// Judgement (two files of black columns, a scale on its dais), across the long chamber of
// the Burial Boat — a boat of gold inlaid in the floor — and between the two vaults of the
// royal treasure, and then a three-wide gate opens on the Burial Chamber: gold on lapis,
// the warmest light in a cold place, a golden sarcophagus on three steps. The whole route
// is blue-black stone and blue flame until that last room. Axis + Corridor + Reveal.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, rowPlace, routeBetween, ruinsKit, stamp, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 56, H = 84;
const AX = 28;

const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designTomb() {
  const c = new Canvas({ width: W, height: H, seed: 2506 });
  ruinsKit(c);

  // ================================================================ terrain
  c.fillAll("basalt");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.6, "basaltDark");
  c.paint((x, y) => c.noise(x + 9, y + 4, 4, 2) > 0.74, "ruinDeep");

  // --- rooms (floors) from the entrance in the south to the burial chamber in the north
  const tombFloor = (x, y) => (hash2(x, y, 2) < 0.28 ? "tombDark" : "tomb");
  box(24, 78, 32, 79, (x, y) => c.set(x, y, "flagBlack"));                               // the sunken court
  box(23, 76, 33, 77, (x, y) => c.set(x, y, "tombDark"));
  box(25, 65, 31, 75, (x, y) => c.set(x, y, y % 2 ? "tombDark" : "tomb"));              // the entrance stair, seven wide
  box(26, 51, 30, 64, (x, y) => c.set(x, y, tombFloor(x, y)));                          // the descending corridor, five wide
  box(27, 48, 29, 50, (x, y) => c.set(x, y, "tomb"));                                    // a short gate before the hall
  box(17, 36, 39, 47, (x, y) => c.set(x, y, (Math.abs(x - AX) <= 1 ? "lapis" : (hash2(x, y, 6) < 0.34 ? "tombDark" : "tomb"))));   // the Hall of Judgement
  box(27, 34, 29, 35, (x, y) => c.set(x, y, "tomb"));                                    // the gate into the boat chamber
  box(10, 24, 46, 33, (x, y) => c.set(x, y, (hash2(x, y, 8) < 0.3 ? "tombDark" : "tomb"))); // the Chamber of the Burial Boat
  box(26, 21, 30, 23, (x, y) => c.set(x, y, "goldDark"));                                // the three... five-wide gate to the burial chamber
  box(15, 3, 41, 20, (x, y) => c.set(x, y, "lapisDark"));                                // the Burial Chamber
  // --- the two vaults of the royal treasure, and their doors
  box(2, 25, 9, 34, (x, y) => c.set(x, y, (x + y) % 2 ? "goldDark" : "tomb")); box(47, 25, 54, 34, (x, y) => c.set(x, y, (x + y) % 2 ? "goldDark" : "tomb"));
  box(8, 28, 11, 30, (x, y) => c.set(x, y, "tomb")); box(45, 28, 48, 30, (x, y) => c.set(x, y, "tomb"));
  // --- side crypts off the descending corridor: four small rooms, one-wide doors
  for (const [side, y0] of [[-1, 54], [1, 54], [-1, 60], [1, 60]]) {
    const x0 = side < 0 ? 20 : 32;
    box(x0, y0, x0 + 4, y0 + 2, (x, y) => c.set(x, y, "tombDark"));
    c.set(side < 0 ? 25 : 31, y0 + 1, "tomb");
  }
  // --- the pits: three open pits down each side of the corridor, a two-wide path between (blocking void)
  for (const y of [57, 58, 62, 63]) { c.set(26, y, "void"); c.set(30, y, "void"); }
  for (const y of [53, 54]) { c.set(26, y, "void"); c.set(30, y, "void"); }
  // --- niches (guardians) down both walls of the corridor

  // --- the Hall of Judgement: a dais with the scale, steps, and a mosaic path
  box(24, 40, 32, 44, (x, y) => c.set(x, y, "flagWarm"));
  box(25, 41, 31, 43, (x, y) => c.set(x, y, "goldDark"));
  box(26, 42, 30, 42, (x, y) => c.set(x, y, "gold"));
  // lapis path through the hall's middle with a gold strip
  for (let y = 36; y <= 47; y++) { c.set(AX, y, y % 2 ? "gold" : "lapis"); }
  // --- the Burial Boat: a boat of gold inlaid in the floor of the long chamber
  const boat = [
    "......ggggggggggggggggggg.....",
    "....ggGGGGGGGGGGGGGGGGGGGgg...",
    "..ggGGGGGGGGGGGGGGGGGGGGGGGgg.",
    "gggGGGGGGGGGGGGGGGGGGGGGGGGGGg",
    "..ggGGGGGGGGGGGGGGGGGGGGGGGgg.",
    "....ggGGGGGGGGGGGGGGGGGGGgg...",
    "......ggggggggggggggggggg....."
  ];
  stamp(c, 13, 25, boat, { g: "gold", G: "goldDark" });
  // the cabin amidships and the steering oar
  box(26, 27, 30, 29, (x, y) => c.set(x, y, "lapis")); box(27, 28, 29, 28, (x, y) => c.set(x, y, "gold"));
  // the corridor between boat chamber and gate remains open down the axis (path of lapis)
  for (let y = 24; y <= 33; y++) { c.set(AX - 1, y, "lapis"); c.set(AX + 1, y, "lapis"); }
  // --- the Burial Chamber: gold on lapis, three steps to the sarcophagus, columns, a false door
  box(15, 3, 41, 20, (x, y) => c.set(x, y, hash2(x, y, 9) < 0.45 ? "lapisDark" : "lapis"));
  box(18, 6, 38, 18, (x, y) => c.set(x, y, "goldDark"));
  box(20, 7, 36, 17, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "goldDark" : "flagWarm"));
  box(23, 8, 33, 15, (x, y) => c.set(x, y, "flagWarm"));
  box(24, 9, 32, 14, (x, y) => c.set(x, y, "gold"));
  box(25, 10, 31, 13, (x, y) => c.set(x, y, "light"));
  box(26, 11, 30, 12, (x, y) => c.set(x, y, "lightWarm"));
  // the stair of the dais from the gate (south) and the carpet to it
  box(26, 15, 30, 20, (x, y) => c.set(x, y, y % 2 ? "carpetBlue" : "carpetDark"));
  box(27, 15, 29, 20, (x, y) => c.set(x, y, y % 2 ? "carpet" : "carpetDark"));
  // the false door on the north wall: a great painted door of gold and red
  for (let y = 3; y <= 5; y++) for (let x = 23; x <= 33; x++) c.set(x, y, "pGold");
  box(25, 3, 31, 5, (x, y) => c.set(x, y, (x + y) % 2 ? "pRed" : "pRedDark"));
  box(27, 3, 29, 5, (x, y) => c.set(x, y, "pGold"));
  c.set(28, 4, "pTurq");
  // the frieze: murals of gold, lapis and turquoise on the faces of the walls
  const band = ["pGold", "pLapis", "pTurqDark", "pLapis"];
  const frieze = (x0, y0, x1, y1) => box(x0, y0, x1, y1, (x, y) => { if (c.isWall(c.get(x, y)) && ![c.tok("pGold"), c.tok("pRed"), c.tok("pRedDark"), c.tok("pTurq")].includes(c.get(x, y))) c.set(x, y, band[(x + y * 2) % 4]); });
  // wall faces: the cells directly beside the floors of the corridor, hall, boat chamber and burial chamber
  const faceCells = [];
  const isFloor = (x, y) => c.inside(x, y) && c.isFloorAt(x, y);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!c.isWall(c.get(x, y))) continue;
    const ground = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isFloor(x + dx, y + dy));
    if (ground && y <= 76 && y >= 3) faceCells.push([x, y]);
  }
  for (const [x, y] of faceCells) {
    const tone = band[(x * 3 + y) % 4];
    if (y >= 3 && y <= 20 && x >= 14 && x <= 42) c.set(x, y, (x + y) % 3 === 0 ? "pGold" : (x % 2 ? "pLapis" : "pLapisDark"));     // the burial chamber: gold and lapis
    else if (y >= 22 && y <= 35) c.set(x, y, (x * 5 + y) % 4 === 0 ? "pGoldDark" : (x % 2 ? "pTurqDark" : "pLapisDark"));          // the boat chamber
    else c.set(x, y, hash2(x, y, 4) < 0.5 ? "pObsidian" : (hash2(x, y, 5) < 0.4 ? "pTurqDark" : "pLapisDark"));                     // elsewhere: dark painted stone
  }
  // niches: the corridor's wall stones hold guardians (cut into the faces)
  for (const y of [52, 56, 60, 64]) for (const x of [25, 31]) c.set(x, y, "tombDark");
  c.seal("basaltDark");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 73), court = near(c, AX, 78), stairTop = near(c, AX, 65), crypt = near(c, 21, 55), hall = near(c, AX, 45), scale = near(c, AX, 39), boatRoom = near(c, AX, 31), vault = near(c, 5, 29), vaultE = near(c, 51, 29), gate = near(c, AX, 22), access = near(c, AX, 19), exit = near(c, AX, 15), quiet = near(c, 52, 33);
  const routes = {
    descent: routeBetween(c, [entry.x, entry.y], [stairTop.x, stairTop.y], { wide: 3 }),
    corridor: routeBetween(c, [stairTop.x, stairTop.y], [hall.x, hall.y], { wide: 2 }),
    judgement: routeBetween(c, [hall.x, hall.y], [scale.x, scale.y], { wide: 2 }),
    boat: routeBetween(c, [scale.x, scale.y], [boatRoom.x, boatRoom.y], { wide: 2 }),
    toGate: routeBetween(c, [boatRoom.x, boatRoom.y], [gate.x, gate.y], { wide: 3 }),
    toDais: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 3 }),
    toSarcophagus: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    toVault: routeBetween(c, [boatRoom.x, boatRoom.y], [vault.x, vault.y], { wide: 2 }),
    toVaultE: routeBetween(c, [boatRoom.x, boatRoom.y], [vaultE.x, vaultE.y], { wide: 2 }),
    toCrypt: routeBetween(c, [stairTop.x, stairTop.y], [crypt.x, crypt.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, court, stairTop, crypt, hall, scale, boatRoom, vault, vaultE, gate, access, exit, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the Burial Chamber: sarcophagus, four canopic jars, four gold columns, braziers, guardians
  placeAll(c, [["sarcophagusGold", AX, 11], ["amphora", AX - 3, 9], ["amphora", AX + 3, 9], ["amphora", AX - 3, 13], ["amphora", AX + 3, 13], ["columnGold", AX - 8, 8], ["columnGold", AX + 8, 8], ["columnGold", AX - 8, 16], ["columnGold", AX + 8, 16], ["brazierGold", AX - 5, 8], ["brazierGold", AX + 5, 8], ["guardianGold", AX - 7, 12], ["guardianGold", AX + 7, 12], ["guardianBlack", AX - 4, 18], ["guardianBlack", AX + 4, 18], ["crystalGold", AX, 5]]);
  // the gate to the chamber: gold columns either side
  placeAll(c, [["columnGold", AX - 3, 22], ["columnGold", AX + 3, 22]]);
  // the Boat Chamber: the boat's prow and stern and the cabin posts
  placeAll(c, [["wreck", 14, 27], ["wreck", 40, 27], ["pillar", 22, 25], ["pillar", 34, 25], ["pillar", 22, 31], ["pillar", 34, 31], ["brazierBlue", 11, 25], ["brazierBlue", 45, 25], ["brazierBlue", 11, 32], ["brazierBlue", 45, 32]]);
  // the vaults: a hoard in each
  placeAll(c, [["guardianGold", 5, 27], ["crates", 3, 26], ["crates", 7, 26], ["amphora", 3, 33], ["amphora", 7, 33], ["throne", 5, 33], ["jar", 8, 31], ["knightPale", 5, 30]]);
  placeAll(c, [["guardianGold", 51, 27], ["crates", 49, 26], ["crates", 53, 26], ["amphora", 49, 33], ["amphora", 53, 33], ["sarcophagusDamaged", 51, 32], ["jar", 48, 31], ["knightPale", 51, 30]]);
  // the Hall of Judgement: two files of black columns, the scale's attendants, judges on the walls
  rowPlace(c, ["columnBlack", "columnTurq"], { x0: 20, y0: 37, x1: 20, y1: 46, step: 3 });
  rowPlace(c, ["columnBlack", "columnTurq"], { x0: 36, y0: 37, x1: 36, y1: 46, step: 3 });
  rowPlace(c, ["columnBlack"], { x0: 23, y0: 37, x1: 23, y1: 46, step: 3 });
  rowPlace(c, ["columnBlack"], { x0: 33, y0: 37, x1: 33, y1: 46, step: 3 });
  placeAll(c, [["guardianBlack", 18, 41], ["guardianBlack", 38, 41], ["gargoyleBlack", AX, 41], ["altarDark", AX - 3, 42], ["altarDark", AX + 3, 42], ["brazierBlue", 18, 37], ["brazierBlue", 38, 37], ["brazierBlue", 18, 46], ["brazierBlue", 38, 46]]);
  // the corridor: guardians in niches, blue flames, a fallen portcullis, jars
  for (const y of [52, 56, 60, 64]) placeAll(c, [["guardianBlack", 25, y], ["gargoyleBlack", 31, y]], { snap: 0 });
  placeAll(c, [["portcullis", 26, 49], ["portcullis", 29, 49], ["brazierBlue", 26, 66], ["brazierBlue", 30, 66], ["brazierBlue", 24, 76], ["brazierBlue", 32, 76]]);
  // the crypts: coffins and a gleam
  placeAll(c, [["coffinDark", 21, 55], ["coffinDark", 23, 54], ["coffin", 34, 55], ["coffinDark", 36, 54], ["coffinDark", 21, 61], ["coffin", 23, 62], ["coffinDark", 34, 61], ["jar", 36, 62], ["ribcage", 22, 62]]);
  // the sunken court: a stele, two sentinels, an offering
  placeAll(c, [["stele", AX, 79], ["guardianBlack", 25, 77], ["guardianBlack", 31, 77], ["amphora", 24, 79], ["amphora", 32, 79]]);

  // ================================================================ decoration
  placeDecos(c, [["goldCoin", 3, 28], ["goldCoin", 6, 28], ["goldCoin", 4, 31], ["goldCoin", 7, 29], ["goldCoin", 5, 25], ["goldSpark", 4, 29], ["goldSpark", 6, 31], ["goldCoin", 50, 28], ["goldCoin", 53, 28], ["goldCoin", 49, 31], ["goldCoin", 52, 29], ["goldCoin", 51, 25], ["goldSpark", 50, 29], ["goldSpark", 52, 31], ["redPottery", 8, 27], ["redPottery", 47, 27]]);
  placeDecos(c, [["goldSpark", AX - 1, 11], ["goldSpark", AX + 1, 11], ["goldSpark", AX, 10], ["goldSpark", AX, 12], ["offering", AX - 1, 13], ["offering", AX + 1, 13], ["goldRune", AX, 17], ["goldCircle", AX, 19], ["incense", AX - 2, 10], ["incense", AX + 2, 10], ["goldCoin", AX - 2, 13], ["goldCoin", AX + 2, 12]]);
  placeDecos(c, [["scale", AX, 43], ["goldGlyph", AX, 38], ["goldCircle", AX, 46], ["blueRune", AX - 4, 44], ["blueRune", AX + 4, 44], ["blueGlyph", 22, 40], ["blueGlyph", 34, 40], ["candles", AX - 2, 41], ["candles", AX + 2, 41]]);
  placeDecos(c, [["blueRune", AX, 51], ["blueGlyph", AX, 55], ["blueRune", AX, 59], ["blueGlyph", AX, 63], ["goldRune", AX, 68], ["blueRune", AX, 72]]);
  placeDecos(c, [["cobweb", 27, 52], ["cobweb", 29, 65], ["cobweb", 20, 60], ["cobweb", 36, 60], ["bonePile", 29, 57], ["skull", 27, 62], ["bone", 29, 53], ["chains", 28, 74], ["rubble", 26, 70], ["rubble", 30, 69], ["scratch", 28, 66]]);
  c.scatterDeco(["cobweb", "rubble", "pebbles", "scratch", "bone", "bonePile"], { region: (x, y) => y > 36 && c.isFloorAt(x, y), count: 28, spacing: 5, allowOn: s => [c.tok("tomb"), c.tok("tombDark"), c.tok("flagBlack")].includes(s) });
  c.scatterDeco(["goldCoin", "pottery", "cloth", "scroll"], { region: (x, y) => (x < 10 || x > 46) && y >= 25 && y <= 34, count: 12, spacing: 2, allowOn: s => [c.tok("goldDark"), c.tok("tomb")].includes(s) });

  const repair = c.ensureConnected(() => "basalt");

  // ================================================================ lights
  c.light(AX + 0.5, 11.5, 13, "#ffd070", 0.85);                                      // the burial chamber: the warmest place of the map
  c.light(AX + 0.5, 11.5, 6, "#fff4c8", 0.5);
  for (const x of [AX - 5, AX + 5]) c.light(x + 0.5, 8.5, 4, "#ffc860", 0.6, { flicker: 0.04 });
  for (const [x, y] of [[11, 25], [45, 25], [11, 32], [45, 32]]) c.light(x + 0.5, y + 0.5, 6, "#6ab8ff", 0.6, { flicker: 0.05 });
  for (const [x, y] of [[18, 37], [38, 37], [18, 46], [38, 46]]) c.light(x + 0.5, y + 0.5, 6, "#6ab8ff", 0.6, { flicker: 0.05 });
  for (const y of [49, 66]) { c.light(26.5, y + 0.5, 5, "#6ab8ff", 0.55, { flicker: 0.05 }); c.light(30.5, y + 0.5, 5, "#6ab8ff", 0.55, { flicker: 0.05 }); }
  c.light(24.5, 76.5, 5, "#6ab8ff", 0.55, { flicker: 0.05 }); c.light(32.5, 76.5, 5, "#6ab8ff", 0.55, { flicker: 0.05 });
  c.light(5.5, 29.5, 8, "#ffcc60", 0.6); c.light(51.5, 29.5, 8, "#ffcc60", 0.6);       // the treasure glows
  c.light(AX + 0.5, 29.5, 10, "#ffd890", 0.4);                                         // the golden boat
  c.light(AX + 0.5, 42.5, 6, "#d8e8ff", 0.5);                                           // the scale
  for (const y of [54, 58, 62, 70]) c.light(AX + 0.5, y + 0.5, 4, "#4a90ff", 0.4);

  const scene = makeScene({
    id: "fm25-06-tomb-cold-gold",
    name: "地下王墓 — 青い炎と黄金の玄室",
    description: "A cold, almost black descent lit only by blue flame and a few gold glints; the chambers warm room by room until the burial chamber blazes gold on lapis.",
    palette: { ...BASE_PALETTE, base: "#141c34", secondary: "#3a5a8a", accent: "#f0c850", surface: "#6a8ab8", emissive: "#6ab8ff", light: "#fff4c8", leaf: "#3a5a4a", petal: "#e8586a" },
    theme: "core:scene-gothic-horror",
    ambientColor: "#4a5a88",
    ambientIntensity: 0.46,
    fog: { mode: "low-ground", color: "#1a2848", opacity: 0.1, speed: 0.01, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#4a70c0", strength: 0.1 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.4, blur: 1.8 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "corridor", "reveal"],
    densityClass: "medium",
    themeStatement: "地下の王墓。階段を降りて沈んだ前庭へ、五マス幅の下り廊下（穴と脇の墓室）、黒い柱の裁きの広間、黄金の船を床に象嵌した埋葬船の間と左右の財宝庫、そして三段の台座に黄金の石棺が置かれた玄室へ。それまでは青黒い石と青い炎だけで、最後の部屋だけが金とラピスの暖かい光。",
    primaryLandmark: { description: "玄室の黄金の石棺（三段の金と大理石の台座、四本の金の柱、四つのカノプス壺、北壁の赤と金の偽扉、ラピスと金の壁画）", cells: [[15, 3], [41, 20]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "地上からの階段の中ほど" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "玄室の南、台座の階段の下" },
      exit: { ...exit, passableRequired: true, note: "黄金の石棺の前" },
      exits: [],
      secondaryLandmarks: [{ id: "hallOfJudgement", ...hall, note: "裁きの広間" }, { id: "scaleDais", ...scale, note: "天秤の台座" }, { id: "boatChamber", ...boatRoom, note: "黄金の船の間" }, { id: "westVault", ...vault, note: "西の財宝庫" }, { id: "eastVault", ...vaultE, note: "東の財宝庫" }, { id: "sideCrypt", ...crypt, note: "廊下の脇の墓室" }, { id: "gate", ...gate, note: "玄室の大扉" }],
      activityZones: [{ id: "burialChamber", ...near(c, AX, 17) }],
      quietZones: [{ id: "eastVaultCorner", ...quiet }]
    },
    requiredConnections: [["entry", "hallOfJudgement"], ["hallOfJudgement", "scaleDais"], ["scaleDais", "boatChamber"], ["boatChamber", "gate"], ["gate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["boatChamber", "westVault"], ["boatChamber", "eastVault"], ["entry", "sideCrypt"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stair-to-hall", from: "entry", to: "hallOfJudgement", waypoints: [...routes.descent, ...routes.corridor.slice(1)], purpose: "階段を降り、穴の脇の通路を抜けて裁きの広間へ", narrowIntent: "穴の間の二マス幅の通路（意図した絞り）" }),
      protectedRoute(c, { id: "hall-to-scale", from: "hallOfJudgement", to: "scaleDais", waypoints: routes.judgement, purpose: "黒い柱の列の間を天秤の台座へ" }),
      protectedRoute(c, { id: "scale-to-boat", from: "scaleDais", to: "boatChamber", waypoints: routes.boat, purpose: "広間の北の門を抜け、黄金の船の間へ" }),
      protectedRoute(c, { id: "boat-to-gate", from: "boatChamber", to: "gate", waypoints: routes.toGate, purpose: "船の間から玄室の大扉へ" }),
      protectedRoute(c, { id: "gate-to-dais", from: "gate", to: "primaryLandmarkAccess", waypoints: routes.toDais, purpose: "大扉を抜けて玄室へ、台座の階段の下へ" }),
      protectedRoute(c, { id: "dais-to-sarcophagus", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toSarcophagus, purpose: "台座を上り黄金の石棺の前へ" }),
      protectedRoute(c, { id: "boat-to-west-vault", from: "boatChamber", to: "westVault", waypoints: routes.toVault, purpose: "船の間から西の財宝庫へ" }),
      protectedRoute(c, { id: "boat-to-east-vault", from: "boatChamber", to: "eastVault", waypoints: routes.toVaultE, purpose: "船の間から東の財宝庫へ" })
    ],
    visualSelfQa: SELF_QA["fm25-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-06");
  return { c, scene, review, repair, routes };
}

export function tombSource() {
  const { c, scene, review } = designTomb();
  return toSource(c, {
    canonicalId: "FM25-06",
    id: "fm25-06",
    name: "地下王墓",
    description: "冷たい青い炎の地下王墓。下り廊下と裁きの広間、黄金の船の間と財宝庫を抜けると、金とラピスの玄室に黄金の石棺が置かれている。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "tomb", "sarcophagus", "royal-burial", "corridor", "axis"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-buried-necropolis",
    package: PACKAGE,
    scene,
    review
  });
}
