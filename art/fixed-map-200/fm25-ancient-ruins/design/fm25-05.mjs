// FM25-05 巨大神像広場 — the plaza of the seated colossus, at first light.
//
// One axis, north. The visitor starts at the ruined pylons at the south end of an
// avenue lined with pairs of stone guardians, crosses a wide, deliberately empty
// plaza (a great sun disc inlaid in the flags, a toppled giant's face half drowned in
// sand) and climbs a long stair straight into the lap of the god: a seated king, a
// head-dress of gold and lapis, whose legs frame the stair. The figure is taller than
// the screen — it is revealed knees, then chest, then face as the stair is climbed.
// The stair ends under his chest at an altar. Axis + Hub + Reveal; the quietest, most
// open map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, blob, debugDump, hash2, makeScene, mirror, near, placeAll, placeDecos, protectedRoute, reserveRoute, rowPlace, routeBetween, ruinsKit, stamp, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 90;
const AX = 32;                                           // the axis of the whole map
const TOP = 4;                                           // first row of the colossus (crown)
const STAIR_TOP = TOP + 9;                               // the altar under his chest

// "l3 s4 g1" -> "lllssssg": a run-length string for pixel art rows
const seg = spec => spec.split(/\s+/).map(part => part[0].repeat(Number(part.slice(1)))).join("");

// The colossus: a seated king seen from the front. Every cell is a flat painted block
// (snow-as-wall tints), so the renderer draws no outlines inside the figure.
const KEY = { g: "pGold", t: "pLapis", s: "pStone", l: "pStoneLight", d: "pStoneDark", k: "pBlack", w: "pWhite", o: "pTerracotta", e: "pStoneDeep", m: "pMoss", r: "pRed" };
const HEAD = [
  mirror("ggg", { shared: true }),
  mirror("gtggg", { shared: true }),
  mirror("gtgtggg", { shared: true }),
  seg("t1 g1 d1 l1 k1 l3 k1 l1 d1 g1 t1"),                       // brow and eyes
  seg("t1 g1 d1 l3 d1 l3 d1 g1 t1"),                              // the nose
  seg("t1 g1 d1 l1 k5 l1 d1 g1 t1"),                              // the mouth
  seg("t1 g1 d1 l5 d1 g1 t1"),                                    // the chin
  seg("l2 s2 t1 g1 l1 s5 l1 g1 t1 s2 d2"),                        // neck between the head-dress pleats
  seg("l3 s3 t1 g1 t1 g1 s3 g1 s3 g1 t1 g1 t1 s3 d3")             // chest, pectoral of gold and lapis: the lintel over the stair
];
// legs: stamped either side of the five-wide stair; hands on the knees
const LEFT_LEG = [seg("l1 o4 l2 s2 d2"), seg("l1 o4 l2 s2 d2"), seg("l2 l1 d1 l1 d1 l1 s2 d2"), seg("l2 s1 d1 s1 d1 s1 s2 d2"), seg("l2 s1 d1 s1 d1 s1 s2 d2"), seg("l2 s1 d1 s1 d1 s1 s2 d2"), seg("d1 g1 s8 d1"), seg("d1 g1 g1 s7 d1")];
const RIGHT_LEG = [seg("d2 s2 l2 o4 d1"), seg("d2 s2 l2 o4 d1"), seg("d2 s2 l1 d1 l1 d1 l1 l1"), seg("d2 s2 s1 d1 s1 d1 s1 s1"), seg("d2 s2 s1 d1 s1 d1 s1 s1"), seg("d2 s2 s1 d1 s1 d1 s1 s1"), seg("d1 s8 g1 d1"), seg("d1 s7 g1 g1 d1")];

function colossus(c) {
  const rows = [...HEAD];
  rows.forEach((row, index) => { if ([...row].length % 2 === 0) throw new Error(`colossus row ${index} has an even width`); });
  stamp(c, 0, TOP, rows, KEY, { centerX: AX });
  // legs, either side of the stair (x 30..34 stays open)
  stamp(c, AX - 2 - 11, TOP + 9, LEFT_LEG, KEY);
  stamp(c, AX + 3, TOP + 9, RIGHT_LEG, KEY);
}

export function designColossus() {
  const c = new Canvas({ width: W, height: H, seed: 2505 });
  ruinsKit(c);

  // ================================================================ terrain
  // desert all round: dunes of sand, drifting over the old plaza
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 6, 2) > 0.58, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y + 7, 9, 2) > 0.66, "sandGold");
  c.paint((x, y) => c.noise(x + 12, y + 30, 5, 2) > 0.74, "sandDark");

  // --- the cliff the god was carved against, with a pylon wall either side
  c.rect(0, 0, W - 1, TOP + 1, "cliffDark");
  c.paint((x, y) => y <= TOP + 12 && (x < AX - 15 || x > AX + 15), (x, y) => c.noise(x, y, 3, 2) > 0.55 ? "cliffWarm" : "cliff");
  c.paint((x, y) => y <= TOP + 5 && c.noise(x + 5, y, 2.5, 2) > 0.7, "cliffPale");
  // the god's throne-block: a mass of pale stone around the figure
  // (a deep blue field with a few stars, so the pale figure stands out against it)
  c.rect(AX - 16, TOP - 1, AX + 16, TOP + 17, "pNight");
  c.paint((x, y) => x >= AX - 16 && x <= AX + 16 && y >= TOP - 1 && y <= TOP + 17 && c.noise(x, y, 4, 2) > 0.62, "pLapisDark");
  c.paint((x, y) => x >= AX - 16 && x <= AX + 16 && y >= TOP - 1 && y <= TOP + 17 && hash2(x, y, 3) < 0.05, "pStar");
  c.rect(AX - 17, TOP - 1, AX - 17, TOP + 17, "pGoldDark"); c.rect(AX + 17, TOP - 1, AX + 17, TOP + 17, "pGoldDark");   // gilded jambs of the niche
  c.rect(AX - 17, TOP - 2, AX + 17, TOP - 2, "pGoldDark");
  // the sky-blue cartouche behind the head: the figure stands out against lapis
  c.rect(AX - 8, TOP, AX + 8, TOP + 8, "pLapisDark");
  c.paint((x, y) => x >= AX - 8 && x <= AX + 8 && y >= TOP && y <= TOP + 8 && Math.hypot(x - AX, y - (TOP + 3)) > 6.2, "pNight");   // a darker corona behind the head

  colossus(c);

  // damage: the king's right arm and a piece of his crown have fallen, cracks run across the chest
  c.paint((x, y) => x >= AX + 7 && x <= AX + 13 && y >= TOP + 7 && y <= TOP + 8 && hash2(x, y, 5) < 0.55, "pStoneDeep");
  for (const [x, y] of [[AX - 6, TOP + 8], [AX - 5, TOP + 8], [AX + 6, TOP + 8], [AX + 7, TOP + 8], [AX + 8, TOP + 8]]) c.set(x, y, "pStoneDeep");
  // the right arm lies where it fell, beside the stair: a slab of pale stone with a gold bracelet
  c.rect(AX + 9, TOP + 19, AX + 14, TOP + 20, "pStoneLight");
  c.rect(AX + 14, TOP + 19, AX + 14, TOP + 20, "pGold");
  c.rect(AX + 8, TOP + 21, AX + 10, TOP + 21, "pStoneDeep");
  c.paint((x, y) => x >= AX + 3 && x <= AX + 5 && y <= TOP + 1 && y >= TOP, "pStoneDeep");                                                   // a bite out of the crown
  c.paint((x, y) => y >= TOP + 3 && y <= TOP + 12 && c.noise(x + 77, y, 3, 2) > 0.76 && c.isWall(c.get(x, y)) && [c.tok("pStoneLight"), c.tok("pStone"), c.tok("pStoneDark")].includes(c.get(x, y)), "pMoss");

  // --- the stair: five wide between the legs, then seven wide down to the plaza, walls of dark stone either side
  c.rect(AX - 2, STAIR_TOP, AX + 2, TOP + 17, "flagBlack");                                // under the king's lap
  for (let y = STAIR_TOP; y <= TOP + 17; y++) for (let x = AX - 2; x <= AX + 2; x++) c.set(x, y, y % 2 === 0 ? "flagBlack" : "tombDark");
  for (let y = TOP + 18; y <= 36; y++) { for (let x = AX - 3; x <= AX + 3; x++) c.set(x, y, y % 2 === 0 ? "flagPale" : "flag"); c.set(AX - 4, y, "pStoneLight"); c.set(AX + 4, y, "pStoneLight"); }
  // balustrades of the stair (blocking, with gaps): ruin blocks
  for (let y = TOP + 18; y <= 36; y++) { c.set(AX - 5, y, y % 3 === 0 ? "pStoneDark" : "pStoneLight"); c.set(AX + 5, y, y % 3 === 0 ? "pStoneDark" : "pStoneLight"); }
  // landing at the top: gold floor in front of the altar
  c.rect(AX - 2, STAIR_TOP, AX + 2, STAIR_TOP + 1, "goldDark");
  c.rect(AX - 1, STAIR_TOP, AX + 1, STAIR_TOP, "gold");

  // --- the plaza: a square of pale flags, ringed by columns, with a great sun disc inlaid
  const PY0 = 37, PY1 = 59, PX0 = 6, PX1 = 57;
  c.rect(PX0, PY0, PX1, PY1, "flag");
  c.paint((x, y) => x >= PX0 && x <= PX1 && y >= PY0 && y <= PY1 && ((x - PX0) % 6 === 0 || (y - PY0) % 6 === 0), "flagPale");
  c.paint((x, y) => x >= PX0 && x <= PX1 && y >= PY0 && y <= PY1 && hash2(x, y, 21) < 0.08, "flagDark");
  const DY = 48, DR = 9;                                                                   // the sun disc
  c.disc(AX + 0.5, DY + 0.5, DR, "flagWarm");
  c.disc(AX + 0.5, DY + 0.5, DR - 1.5, "marbleWarm");
  c.disc(AX + 0.5, DY + 0.5, DR - 3, "flagWarm");
  c.disc(AX + 0.5, DY + 0.5, DR - 4.5, "gold");
  c.disc(AX + 0.5, DY + 0.5, DR - 6.5, "marble");
  for (let a = 0; a < 360; a += 30) for (let r = DR - 6.2; r < DR - 1.4; r += 0.5) c.set(Math.round(AX + Math.cos(a * Math.PI / 180) * r), Math.round(DY + Math.sin(a * Math.PI / 180) * r), "goldDark");   // twelve rays
  // the way from disc to stair and from disc to avenue: a strip of dark flags
  c.rect(AX - 1, PY0, AX + 1, DY - DR - 1, "flagDark");
  c.rect(AX - 1, DY + DR + 1, AX + 1, PY1, "flagDark");
  // the plaza has lost its edges to the dunes: sand creeps in
  c.paint((x, y) => x >= PX0 && x <= PX1 && y >= PY0 && y <= PY1 && c.noise(x, y, 3.5, 2) > 0.73 + (Math.abs(x - AX) < 12 ? 0.18 : 0), (x, y) => c.noise(x + 3, y, 2, 2) > 0.5 ? "sandPale" : "sandGold");

  // --- the fallen giant's face, half drowned in sand (west of the plaza)
  const HX = 12, HY = 41;
  stamp(c, HX, HY, [
    "..gggggggg..",
    ".gtllllllgt.",
    "gtdlklllkldg",
    "gtdllldllldg",
    ".gdlkkkklsg.",
    "..gdllllsg..",
    "...ddlssd..."
  ], KEY);
  blob(c, HX + 8, HY + 7, 5.5, 2.6, "sandPale", { seed: 4, rough: 0.35 });
  blob(c, HX + 2, HY + 6, 3.5, 2.2, "sandGold", { seed: 8, rough: 0.35 });
  // its crown lies cracked in two beside it
  stamp(c, HX + 13, HY + 1, ["gtg", "gtg", ".gg"], KEY);

  // --- the avenue: eleven wide, paved, with a low dune bank either side
  const AY0 = 60, AY1 = 85;
  c.rect(AX - 5, AY0, AX + 5, AY1, "road");
  c.paint((x, y) => x >= AX - 5 && x <= AX + 5 && y >= AY0 && y <= AY1 && (y - AY0) % 4 === 0, "roadDark");
  c.paint((x, y) => x >= AX - 5 && x <= AX + 5 && y >= AY0 && y <= AY1 && c.noise(x, y, 3, 2) > 0.7, "sandPale");
  // plinths for the guardians along both sides (flag strips)
  c.rect(AX - 7, AY0, AX - 6, AY1, "flagPale");
  c.rect(AX + 6, AY0, AX + 7, AY1, "flagPale");
  // dune banks beyond the plinths: low walls of sand
  c.paint((x, y) => y >= AY0 + 2 && y <= H - 2 && (x < AX - 12 || x > AX + 12) && c.noise(x + 90, y, 7, 2) > 0.52, "sandWall");
  c.paint((x, y) => y >= AY0 + 2 && y <= H - 2 && (x < AX - 12 || x > AX + 12) && c.isWall(c.get(x, y)) && c.noise(x, y, 4, 2) > 0.7, "duneWall");

  // --- the ruined pylons at the south end: two towers and a broken lintel
  for (const [x0, x1] of [[AX - 12, AX - 7], [AX + 7, AX + 12]]) {
    c.rect(x0, 82, x1, 87, "pSand");
    c.paint((x, y) => x >= x0 && x <= x1 && y >= 82 && y <= 87 && (x + y) % 3 === 0, "pStoneLight");
    c.rect(x0, 82, x1, 82, "pStoneDark");
    c.rect(x0 + 1, 83, x1 - 1, 83, "pLapis");
    c.set(x0, 87, "pStoneDeep"); c.set(x1, 87, "pStoneDeep");
  }
  c.rect(AX - 6, 82, AX + 6, 87, "road");
  c.paint((x, y) => y >= 82 && y <= 87 && x >= AX - 6 && x <= AX + 6 && (x + y) % 5 === 0, "roadDark");
  // the sand drift that has buried one pylon's foot
  blob(c, AX - 10, 88, 6, 2.4, "sandPale", { seed: 7 });
  // plaza walls: low ruined enclosure on the east and west sides, columns stand in front
  c.paint((x, y) => y >= PY0 && y <= PY1 && (x === PX0 - 1 || x === PX1 + 1), (x, y) => hash2(x, y, 41) < 0.35 ? "pStoneDark" : "pStoneLight");
  c.seal("cliffDark");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 81), avenueMid = near(c, AX, 66), plazaEdge = near(c, AX, PY1 - 1), disc = near(c, AX + 3, DY - 4), stairFoot = near(c, AX, 36), access = near(c, AX, TOP + 16), exit = near(c, AX, STAIR_TOP + 2), head = near(c, HX + 5, HY + 9), obeliskW = near(c, AX - 9, 40), quiet = near(c, 56, 70);
  const routes = {
    toAvenue: routeBetween(c, [entry.x, entry.y], [avenueMid.x, avenueMid.y], { wide: 3 }),
    toPlaza: routeBetween(c, [avenueMid.x, avenueMid.y], [plazaEdge.x, plazaEdge.y], { wide: 3 }),
    toDisc: routeBetween(c, [plazaEdge.x, plazaEdge.y], [disc.x, disc.y], { wide: 3 }),
    toStair: routeBetween(c, [disc.x, disc.y], [stairFoot.x, stairFoot.y], { wide: 3 }),
    up: routeBetween(c, [stairFoot.x, stairFoot.y], [access.x, access.y], { wide: 3 }),
    toAltar: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    toHead: routeBetween(c, [disc.x, disc.y], [head.x, head.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- landmark dressing
  // the altar under his chest: a gold altar and bowls, two braziers lit blue-white against the dark stair
  placeAll(c, [["altarGold", AX, STAIR_TOP], ["brazierGold", AX - 2, STAIR_TOP + 1], ["brazierGold", AX + 2, STAIR_TOP + 1]], { snap: 0 });
  // guardians in pairs down the avenue (every four rows), the pylons' lions, and obelisks at the stair's foot
  for (let y = AY0 + 1; y <= AY1 - 2; y += 4) placeAll(c, [["guardianPale", AX - 7, y], ["guardianPale", AX + 6, y]], { snap: 0 });
  placeAll(c, [["guardianOvergrown", AX - 7, 77], ["guardianDamaged", AX + 6, 69], ["knightDamaged", AX - 7, 61], ["guardianDamaged", AX + 6, 85]], { snap: 0 });
  placeAll(c, [["obelisk", AX - 8, 38], ["obelisk", AX + 8, 38], ["guardianPale", AX - 6, 36], ["guardianPale", AX + 6, 36]]);
  // columns along the plaza's two long sides, standing and fallen in turn
  for (let y = PY0 + 2; y <= PY1 - 1; y += 4) {
    c.put(hash2(y, 1, 5) < 0.45 ? "columnPale" : "brokenPale", PX0 + 1, y);
    c.put(hash2(y, 2, 5) < 0.45 ? "columnPale" : "brokenPale", PX1 - 1, y);
  }
  // the fallen face: boulders where his crown's fragments landed; a lone megalith leaning
  placeAll(c, [["boulder", HX + 11, HY + 6], ["boulderDark", HX + 15, HY + 4], ["brokenPale", HX - 2, HY + 4]]);
  // a few columns still stand in the sand outside the plaza, and dead trees
  placeAll(c, [["brokenPale", 3, 55], ["columnPale", 60, 50], ["deadTree", 4, 75], ["deadTree", 59, 78], ["spire", 3, 66], ["spireDark", 60, 62], ["cactus", 5, 46], ["cactus", 58, 41], ["boulderDark", 14, 71], ["boulderDark", 50, 74]]);
  // the sun disc's dressing: nothing stands on the disc itself

  // ================================================================ decoration
  placeDecos(c, [["offering", AX - 1, STAIR_TOP + 1], ["offering", AX + 1, STAIR_TOP + 1], ["incense", AX - 3, STAIR_TOP + 2], ["incense", AX + 3, STAIR_TOP + 2], ["goldGlyph", AX, STAIR_TOP + 2], ["goldRune", AX, STAIR_TOP + 4], ["goldRune", AX, STAIR_TOP + 7], ["goldRune", AX, STAIR_TOP + 10]]);
  placeDecos(c, [["sun", AX, DY], ["goldCircle", AX, DY - 4], ["goldCircle", AX, DY + 4], ["goldGlyph", AX - 4, DY], ["goldGlyph", AX + 4, DY]]);
  // the face half buried: pottery shards, a rope, bones of the diggers who came for the gold
  placeDecos(c, [["rope", HX + 9, HY + 9], ["pottery", HX + 4, HY + 10], ["bone", HX + 7, HY + 10], ["tools", HX + 3, HY + 8], ["broom", HX + 12, HY + 9], ["sack", HX + 1, HY + 9]]);
  // torn banners at the pylons, offerings left at the plinths
  placeDecos(c, [["torn", AX - 9, 84], ["torn", AX + 9, 84], ["bannerLapis", AX - 6, 83], ["bannerGold", AX + 6, 83], ["offering", AX - 3, 80], ["offering", AX + 3, 82]]);
  c.scatterDeco(["desertGrass", "tumbleweed", "bone", "pebbles", "rubble"], { region: (x, y) => y > 60, count: 40, spacing: 3.4, allowOn: s => [c.tok("sand"), c.tok("sandPale"), c.tok("sandGold"), c.tok("sandDark")].includes(s) });
  c.scatterDeco(["pebbles", "rubble", "tuft", "scratch"], { region: (x, y) => y >= PY0 && y <= PY1, count: 18, spacing: 4, allowOn: s => [c.tok("flag"), c.tok("flagPale"), c.tok("sandPale"), c.tok("sandGold")].includes(s) });

  const repair = c.ensureConnected(() => "sandWall");

  // ================================================================ lights
  c.light(AX + 0.5, TOP + 3.5, 16, "#ffb878", 0.62);                               // first light behind and on the face
  c.light(AX + 0.5, TOP + 8.5, 14, "#ffd0a0", 0.4);
  for (const x of [AX - 2, AX + 2]) c.light(x + 0.5, STAIR_TOP + 1.5, 4, "#ffe090", 0.5, { flicker: 0.04 });   // the altar's braziers
  c.light(AX + 0.5, STAIR_TOP + 0.5, 5, "#fff0c0", 0.4);
  c.light(AX + 0.5, 28.5, 14, "#ffc890", 0.36);                                    // the long stair
  c.light(AX + 0.5, DY + 0.5, 13, "#ffe6c0", 0.3);                                 // the sun disc takes the first rays
  c.light(HX + 5.5, HY + 3.5, 8, "#ffd0a0", 0.4);

  const scene = makeScene({
    id: "fm25-05-colossus-dawn",
    name: "巨大神像広場 — 夜明けの光",
    description: "Blue hour giving way to dawn: the plaza lies in cool shadow, first orange light picks out the colossus' face, crown and chest; mist hangs low in the sand.",
    palette: { ...BASE_PALETTE, base: "#4a4a62", secondary: "#8a8aa8", accent: "#e8a050", surface: "#d8d0e0", emissive: "#ffc890", light: "#ffd8b0", leaf: "#6a8a58", petal: "#e8586a" },
    ambientColor: "#c4ccf0",
    ambientIntensity: 0.7,
    fog: { mode: "low-ground", color: "#d8d4f0", opacity: 0.1, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#c0a8e8", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.3, blur: 1.8 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "hub", "reveal"],
    densityClass: "low",
    themeStatement: "夜明けの巨大神像広場。崩れた塔門から守護像の並ぶ参道を北へ、砂に半ば沈んだ巨人の顔と太陽の円盤の象嵌を横目に広場を渡り、長い階段を上ると、金とラピスの冠を戴く座像の王の膝の間から胸の下の祭壇に着く。像は画面より大きく、膝、胸、顔の順に現れる。",
    primaryLandmark: { description: "金とラピスの頭飾りを戴く座像の巨大な王（足元から胸の下の祭壇まで五マス幅の階段が脚の間を貫く。右腕と冠が崩れ、胸にひび）", cells: [[AX - 16, TOP - 1], [AX + 16, TOP + 17]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の崩れた塔門、参道の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "巨像の脚の間、階段の途中（膝の高さ）" },
      exit: { ...exit, passableRequired: true, note: "胸の下の祭壇の前（階段の頂）" },
      exits: [],
      secondaryLandmarks: [{ id: "avenue", ...avenueMid, note: "守護像の並ぶ参道" }, { id: "sunDisc", ...disc, note: "広場の太陽の円盤の象嵌" }, { id: "fallenFace", ...head, note: "砂に沈んだ巨人の顔" }, { id: "stairFoot", ...stairFoot, note: "階段の下、二本のオベリスク" }],
      activityZones: [{ id: "plaza", ...near(c, AX + 12, 48) }],
      quietZones: [{ id: "duneCorner", ...quiet }]
    },
    requiredConnections: [["entry", "avenue"], ["avenue", "sunDisc"], ["sunDisc", "stairFoot"], ["stairFoot", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["sunDisc", "fallenFace"]],
    protectedRoutes: [
      protectedRoute(c, { id: "pylons-to-avenue", from: "entry", to: "avenue", waypoints: routes.toAvenue, purpose: "崩れた塔門から参道を北へ" }),
      protectedRoute(c, { id: "avenue-to-plaza", from: "avenue", to: "sunDisc", waypoints: [...routes.toPlaza, ...routes.toDisc.slice(1)], purpose: "参道の北端から広場へ、太陽の円盤のそばへ" }),
      protectedRoute(c, { id: "disc-to-stair", from: "sunDisc", to: "stairFoot", waypoints: routes.toStair, purpose: "円盤から階段の下へ" }),
      protectedRoute(c, { id: "stair-up", from: "stairFoot", to: "primaryLandmarkAccess", waypoints: routes.up, purpose: "階段を上り、巨像の脚の間へ" }),
      protectedRoute(c, { id: "to-altar", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toAltar, purpose: "胸の下の祭壇へ" }),
      protectedRoute(c, { id: "disc-to-face", from: "sunDisc", to: "fallenFace", waypoints: routes.toHead, purpose: "円盤から砂に沈んだ顔へ" })
    ],
    visualSelfQa: SELF_QA["fm25-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-05");
  return { c, scene, review, repair, routes };
}

export function colossusSource() {
  const { c, scene, review } = designColossus();
  return toSource(c, {
    canonicalId: "FM25-05",
    id: "fm25-05",
    name: "巨大神像広場",
    description: "夜明けの巨大神像広場。守護像の並ぶ参道と太陽の円盤の広場を抜け、金とラピスの冠の座像の王の膝の間の階段を、胸の下の祭壇まで上る。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "colossus", "statue", "plaza", "axis", "reveal"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-megalith-city",
    package: PACKAGE,
    scene,
    review
  });
}
