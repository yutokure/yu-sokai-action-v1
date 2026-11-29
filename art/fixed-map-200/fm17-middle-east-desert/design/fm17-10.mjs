// FM17-10 砂漠に埋もれた王墓 — a royal tomb found at the bottom of a pit in the sand.
//
// The most vertical and the most private place of the pack, built strictly on one axis
// and mirrored about it. At night the dune breaks into a funnel of sand between two
// half-buried pylons; the slope drops into a stepped ramp, a portcullis stuck half open
// (the only one-cell squeeze on the whole road, on purpose), and then the hall of
// pillars where the game spawns — painted walls, braziers, sarcophagi in the niches,
// sand spilled across the floor from the door. South of it the star-ceilinged
// antechamber with the treasury and the archive on its flanks, and at the end of the
// axis the burial chamber: four pillars round a golden dais and the royal sarcophagus
// (the Primary Landmark), the warmest light in the pack. Axis + Reveal + Layered.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 37, H = 60, AX = 18;
const mx = x => W - 1 - x;

export function designRoyalTomb() {
  const c = new Canvas({ width: W, height: H, seed: 1710 });
  desertKit(c);
  const mirror = () => { for (let y = 0; y < H; y++) for (let x = 0; x < AX; x++) c.terrain[y * W + mx(x)] = c.terrain[y * W + x]; };
  const pair = (name, x, y, w = 1) => { c.put(name, x, y); if (mx(x) - (w - 1) !== x) c.put(name, mx(x) - (w - 1), y); };
  const pairDeco = (name, x, y) => { c.deco(name, x, y); c.deco(name, mx(x), y); };
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);

  // ================================================================ terrain
  // the rock and the sand: a solid mass of dune, the tomb dug into it
  c.fillAll("duneNight");
  c.paint((x, y) => c.noise(x * 1.4, y * 0.9, 6, 3) > 0.5, "duneDeep");
  c.paint((x, y) => y < 14 && c.noise(x + 5, y, 3, 2) > 0.7, "duneShade");
  // ---- outside: a funnel of moonlit sand between two half-buried pylons, a stepped ramp below
  c.paint((x, y) => y >= 1 && y <= 12 && Math.abs(x - AX) < 2 + (12 - y) * 0.72 + (c.noise(x, y, 3, 2) - 0.5) * 2, (x, y) => (c.noise(x + 20, y, 2.4, 2) > 0.62 ? "sandNight" : "sand"));
  c.paint((x, y) => y >= 1 && y <= 12 && Math.abs(x - AX) < 2 + (12 - y) * 0.72 - 3, "sandPale");
  for (const [x0, x1] of [[10, 14]]) {
    c.rect(x0, 7, x1, 13, "sandstoneNight");
    for (let y = 7; y <= 13; y++) { c.set(x0, y, "sandstoneDeep"); c.set(x1, y, "sandstoneShade"); }
    for (let x = x0; x <= x1; x++) { c.set(x, 7, x % 2 ? "sandstoneShade" : "sandstoneNight"); c.set(x, 9, "wTileTurq"); c.set(x, 10, "wTileGold"); }
    c.set(x0 + 2, 8, "windowLit"); c.set(x0 + 2, 12, "window");
    for (let x = x0; x <= x1; x++) if (c.noise(x, 3, 2, 2) > 0.45) c.set(x, 7, "duneNight");       // half buried: the top row dissolves into sand
  }
  mirror();
  // the ramp: steps of pale and shaded slab going down into the dark, five wide
  for (let y = 13; y <= 20; y++) { c.rect(AX - 2, y, AX + 2, y, (y % 2) ? "slabShade" : "slab"); c.set(AX - 3, y, "sandstoneDeep"); c.set(AX + 3, y, "sandstoneDeep"); }
  c.rect(AX - 3, 13, AX + 3, 13, "sandPale");
  // the gate: a portcullis stuck half open between two guardian niches; an arch of tile
  c.rect(AX - 6, 21, AX + 6, 22, "sandstoneWarm");
  for (let x = AX - 6; x <= AX + 6; x++) { c.set(x, 21, x % 2 ? "wTileTurq" : "wTileBlue"); c.set(x, 22, "sandstoneShade"); }
  c.rect(AX - 2, 21, AX + 2, 22, "slabShade");
  // ---- the hall of pillars: painted walls, a red carpet, niches along both sides
  c.rect(2, 23, 34, 38, "sandstoneWarm");
  c.rect(4, 24, 32, 37, "slabWarm");
  c.paint((x, y) => x >= 4 && x <= 32 && y >= 24 && y <= 37 && c.noise(x, y, 3, 2) > 0.62, "slab");
  mosaic(c, { x0: 5, y0: 25, x1: 11, y1: 36, pattern: "stripes", a: "slabWarm", b: "slabRose", cell: 1 });
  c.rect(AX - 1, 23, AX + 1, 38, "rugRed"); c.rect(AX, 23, AX, 38, "rugSaffron");
  for (let x = 2; x <= 34; x++) { if (Math.abs(x - AX) <= 1) continue; c.set(x, 23, x % 3 === 1 ? "windowLit" : (x % 2 ? "wTileBlue" : "wTileTurq")); c.set(x, 38, "sandstoneShade"); }
  for (let y = 24; y <= 37; y++) { c.set(2, y, y % 3 === 0 ? "wTileGold" : "sandstoneShade"); c.set(34, y, y % 3 === 0 ? "wTileGold" : "sandstoneShade"); c.set(3, y, "sandstoneWarm"); c.set(33, y, "sandstoneWarm"); }
  for (const y of [26, 31, 36]) { c.rect(3, y, 3, y, "slabShade"); c.rect(33, y, 33, y, "slabShade"); }       // the niches of the sarcophagi
  // the sand that followed the door in: a spill of pale dune across the north end of the hall
  c.paint((x, y) => y >= 24 && y <= 29 && Math.abs(x - AX) <= 7 - (y - 24) * 1.2 && c.noise(x + 8, y, 2.4, 2) > 0.45, "sandPale");
  c.paint((x, y) => y >= 24 && y <= 27 && Math.abs(x - AX) <= 4 - (y - 24) && c.noise(x, y + 4, 2, 2) > 0.5, "sandNight");
  // ---- the antechamber: the star ceiling on the floor, with a treasury to the west, an archive to the east
  c.rect(6, 39, 30, 47, "sandstoneWarm");
  c.rect(7, 40, 29, 46, "tileWhite");
  mosaic(c, { x0: 7, y0: 40, x1: 29, y1: 46, pattern: "star", a: "tileWhite", b: "lapis", c2: "tileGold", cell: 1.4 });
  c.rect(AX - 1, 38, AX + 1, 48, "rugRed"); c.rect(AX, 38, AX, 48, "rugSaffron");
  for (let x = 6; x <= 30; x++) { if (Math.abs(x - AX) <= 1) continue; c.set(x, 39, x % 2 ? "wTileBlue" : "wTileGold"); c.set(x, 47, "sandstoneShade"); }
  c.rect(1, 40, 5, 46, "sandstoneShade"); c.rect(2, 41, 4, 45, "wood"); c.rect(5, 42, 6, 44, "slabShade");      // treasury (west) with a door
  c.rect(31, 40, 35, 46, "sandstoneShade"); c.rect(32, 41, 34, 45, "rugBlue"); c.rect(30, 42, 31, 44, "slabShade"); // archive (east)
  // ---- the burial chamber: gold under a dais, four pillars, the guardians at the door
  c.rect(9, 48, 27, 57, "sandstoneWarm");
  c.rect(10, 49, 26, 56, "slabWarm");
  c.rect(11, 50, 25, 55, "tileGold"); c.rect(12, 51, 24, 54, "rugRed"); c.rect(14, 51, 22, 54, "rugSaffron");
  for (let x = 9; x <= 27; x++) { if (Math.abs(x - AX) > 1) c.set(x, 48, x % 2 ? "wTileTurq" : "wTileGold"); c.set(x, 57, "sandstoneShade"); }
  c.rect(AX - 1, 47, AX + 1, 48, "slabWarm");
  c.rect(AX - 3, 52, AX + 3, 54, "tileWhite"); c.rect(AX - 2, 52, AX + 2, 53, "tileGold");        // the plinth under the sarcophagus
  mirror();
  c.seal("sandstoneDeep");

  // ---------------------------------------------------------------- landmark first
  // the sarcophagus on its dais, the four pillars of the burial chamber, the guardians
  placeAll(c, [["sarcophagus", AX, 53], ["coffin", AX - 2, 53], ["coffin", AX + 2, 53], ["columnTurq", 12, 50], ["columnTurq", 24, 50], ["columnTurq", 12, 55], ["columnTurq", 24, 55], ["altarGold", AX, 51], ["guardian", AX - 2, 49], ["guardian", AX + 2, 49]]);
  placeAll(c, [["portcullis", AX - 2, 21], ["portcullis", AX + 1, 21], ["guardianDark", AX - 4, 20], ["guardianDark", AX + 4, 20]]);
  // the pillars of the great hall in a grid, the aisle kept free
  for (const y of [26, 30, 34]) for (const x of [7, 11, 15]) pair(((x + y) % 3 === 0) ? "columnDark" : "column", x, y);
  for (const y of [26, 31, 36]) { pair("sarcophagusStone", 3, y); }

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 3), gap = near(c, AX, 21), hall = near(c, AX, 30), ante = near(c, AX, 43), tomb = near(c, AX, 49), treasury = near(c, 3, 43), archive = near(c, 33, 43), pit = near(c, AX, 10);
  const access = near(c, AX, 51);
  const routes = {
    toGap: routeBetween(c, [entry.x, entry.y], [gap.x, gap.y], { wide: 1 }),
    toHall: routeBetween(c, [gap.x, gap.y], [hall.x, hall.y], { wide: 2 }),
    toAnte: routeBetween(c, [hall.x, hall.y], [ante.x, ante.y], { wide: 2 }),
    toTomb: routeBetween(c, [ante.x, ante.y], [access.x, access.y], { wide: 1 }),
    toTreasury: routeBetween(c, [ante.x, ante.y], [treasury.x, treasury.y], { wide: 1 }),
    toArchive: routeBetween(c, [ante.x, ante.y], [archive.x, archive.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the hall: braziers' stands between the pillars, braziers at the door, the walls' sconces
  pair("lantern", 6, 24); pair("lantern", 6, 37); pair("lantern", 14, 24); pair("armor", 5, 28); pair("weaponRack", 5, 33);
  // antechamber: a lamp at each point of the star, benches for the dead's guests
  pair("lantern", 8, 41); pair("lantern", 8, 45); pair("lantern", 13, 41); pair("lantern", 13, 45); pair("pedestal", 10, 43);
  // treasury: crates and chests (cargo), armour on stands, a weapon rack; archive: shelves, scrolls, an astrolabe and a globe
  placeAll(c, [["cargo", 2, 41], ["cargo", 3, 41], ["crates", 2, 45], ["armor", 4, 41], ["weaponRack", 4, 45], ["barrels", 3, 45], ["altarGold", 3, 43]]);
  placeAll(c, [["bookshelf", 32, 41], ["bookshelf", 34, 41], ["bookshelf", 33, 45], ["astrolabe", 32, 43], ["globe", 34, 43], ["lowTable", 33, 44]]);
  // outside: half-buried steles, a dead palm
  placeAll(c, [["stele", 14, 3], ["stele", 22, 3], ["palmDead", 5, 5], ["rockSpireDark", 30, 5], ["cactus", 4, 10], ["ribcage", 28, 12]]);
  const repair = c.ensureConnected(() => "sandstoneDeep");

  // ================================================================ decoration
  // the burial chamber: a golden clutter around the sarcophagus — coins, offerings, candles, masks (crests), runes on the floor
  placeDecos(c, [["coin", AX - 4, 52], ["coin", AX + 4, 52], ["coin", AX - 3, 55], ["coin", AX + 3, 55], ["coin", AX - 4, 54], ["coin", AX + 4, 54], ["crest", AX, 50], ["offering", AX - 1, 55], ["offering", AX + 1, 55], ["incense", AX - 3, 51], ["incense", AX + 3, 51], ["candles", AX - 5, 53], ["candles", AX + 5, 53], ["brazier", AX - 6, 50], ["brazier", AX + 6, 50], ["brazier", AX - 6, 55], ["brazier", AX + 6, 55], ["floorRune", AX, 55], ["glyph", AX - 2, 55], ["glyph", AX + 2, 55], ["sun", AX, 56], ["banner", AX - 3, 49], ["banner", AX + 3, 49]]);
  // the great hall: candles on the carpet, a runner of glyphs, offerings left at the niches, the cobwebs of a thousand years
  for (const y of [25, 29, 33, 37]) pairDeco("brazier", 5, y);
  for (const y of [26, 31, 36]) { pairDeco("candles", 4, y); pairDeco("offering", 4, y + 1); }
  for (let y = 24; y <= 37; y += 3) { c.deco("glyph", AX - 2, y); c.deco("glyph", AX + 2, y); }
  c.scatterDeco(["cobweb", "bones", "skull", "rubble", "cracked", "scratches", "feather"], { region: (x, y) => y >= 24 && y <= 37, count: 20, spacing: 3, allowOn: on("slabWarm", "slab", "sandPale", "sandNight") });
  pairDeco("cobweb", 4, 24); pairDeco("cobweb", 4, 37);
  // the antechamber: the stars' marks, the treasury's coin piles and the archive's scrolls
  for (const [x, y] of [[AX, 41], [AX, 45], [12, 43], [24, 43]]) c.deco("constellation", x, y);
  placeDecos(c, [["coin", 2, 43], ["coin", 4, 43], ["coin", 3, 42], ["coin", 3, 44], ["chain", 2, 44], ["shield", 4, 42], ["crossed", 2, 42], ["scroll", 32, 42], ["scroll", 34, 42], ["books", 32, 44], ["book", 34, 44], ["starMap", 33, 43], ["candle", 33, 42], ["inlay", AX, 43]]);
  // the ramp and the funnel: sand ripples, a dropped lantern, bones, tumbleweed that rolled in; nothing else
  placeDecos(c, [["lantern", AX - 2, 15], ["lantern", AX + 2, 17], ["bones", AX + 1, 19], ["feather", AX - 1, 16], ["pebbles", AX, 14]]);
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles"], { region: (x, y) => y <= 12, count: 12, spacing: 3, allowOn: on("sand", "sandPale", "sandNight") });
  placeDecos(c, [["moon", AX - 3, 3], ["moon", AX + 3, 3], ["constellation", AX, 2]]);

  // ================================================================ lights
  c.light(AX + 0.5, 53.5, 9, "#ffd070", 0.95, { flicker: 0.04 });          // the burial chamber: the warmest light of the pack
  c.light(AX + 0.5, 53.5, 4, "#fff0c0", 0.7);
  for (const [x, y] of [[AX - 6, 50], [AX + 6, 50], [AX - 6, 55], [AX + 6, 55]]) c.light(x + 0.5, y + 0.5, 4, "#ffb050", 0.6, { flicker: 0.1 });
  for (const y of [25, 29, 33, 37]) { c.light(5.5, y + 0.5, 4, "#ff9a48", 0.55, { flicker: 0.1 }); c.light(mx(5) + 0.5, y + 0.5, 4, "#ff9a48", 0.55, { flicker: 0.1 }); }
  c.light(AX + 0.5, 30.5, 8, "#ffcf80", 0.4);
  c.light(AX + 0.5, 43.5, 8, "#a8c8ff", 0.5);                                // the star floor, cold blue-white
  c.light(3.5, 43.5, 4, "#ffd070", 0.6); c.light(33.5, 43.5, 4, "#f0e0b0", 0.5);
  c.light(AX + 0.5, 6.5, 9, "#9fb8ff", 0.55);                                // moonlight in the funnel
  c.light(AX + 0.5, 16.5, 4, "#ffcf80", 0.4);

  const scene = makeScene({
    id: "fm17-10-tomb-gold",
    name: "砂漠に埋もれた王墓 — 金の寝室",
    description: "A cold blue moon on the sand funnel above, then lamp-gold in the painted halls, and at the bottom of the axis the heaviest, warmest light of the pack on the royal sarcophagus.",
    palette: { ...BASE_PALETTE, base: "#2a2038", secondary: "#9a7a5a", accent: "#e8b838", emissive: "#ffd070", surface: "#d8b888", leaf: "#4a6a58", light: "#ffe8b0", fabric: "#a42c2c", metal: "#d8aa48" },
    ambientColor: "#8a82b0",
    ambientIntensity: 0.6,
    fog: { mode: "low-ground", color: "#8a7ab0", opacity: 0.14, speed: 0.015, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#8a6ad0", strength: 0.12 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.5, blur: 2 }, { type: "vignette", strength: 0.5 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["axis", "reveal", "layered"],
    densityClass: "medium",
    themeStatement: "夜の砂の漏斗の底に口を開けた王墓。月明かりの砂の坂、半ば埋もれた塔門、段になった斜路、半開きで止まった落とし格子（意図した一マスの隙間）、絵の描かれた柱の大広間（開始地点）、星の床の前室と左右の宝物庫・文書庫を経て、軸の果ての玄室で黄金の壇の上の王の石棺が最も暖かい光に包まれる。軸対称。",
    primaryLandmark: { description: "玄室の黄金の壇の上の王の石棺（四本の青緑の円柱、両脇の棺、守護像、金の祭壇、周りの金貨と供物と蝋燭、玄室全体を満たす最も暖かい光）", cells: [[9, 47], [27, 57]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "夜の砂の漏斗の上端" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "玄室の石棺の手前" },
      exits: [],
      secondaryLandmarks: [{ id: "buried-pylons", ...pit, note: "半ば埋もれた塔門の間の砂の坂" }, { id: "portcullis-gap", ...gap, note: "半開きの落とし格子の隙間" }, { id: "hall-of-pillars", ...hall, note: "柱の大広間の絨毯" }, { id: "antechamber", ...ante, note: "星の床の前室" }, { id: "treasury", ...treasury, note: "西の宝物庫" }, { id: "archive", ...archive, note: "東の文書庫" }],
      activityZones: [{ id: "hall-aisle", ...near(c, AX, 32) }],
      quietZones: [{ id: "moonlit-funnel", ...near(c, AX, 5) }]
    },
    requiredConnections: [["entry", "buried-pylons"], ["buried-pylons", "portcullis-gap"], ["portcullis-gap", "hall-of-pillars"], ["hall-of-pillars", "antechamber"], ["antechamber", "primaryLandmarkAccess"], ["antechamber", "treasury"], ["antechamber", "archive"]],
    protectedRoutes: [
      protectedRoute(c, { id: "funnel-to-portcullis", from: "entry", to: "portcullis-gap", waypoints: routes.toGap, purpose: "砂の漏斗から斜路を降り落とし格子の隙間へ", narrowIntent: "落とし格子の隙間は意図した一マス幅の絞り" }),
      protectedRoute(c, { id: "portcullis-to-hall", from: "portcullis-gap", to: "hall-of-pillars", waypoints: routes.toHall, purpose: "隙間から柱の大広間の絨毯へ", narrowIntent: "隙間は意図した一マス幅の絞り" }),
      protectedRoute(c, { id: "hall-to-antechamber", from: "hall-of-pillars", to: "antechamber", waypoints: routes.toAnte, purpose: "絨毯を南へ前室へ" }),
      protectedRoute(c, { id: "antechamber-to-tomb", from: "antechamber", to: "primaryLandmarkAccess", waypoints: routes.toTomb, purpose: "前室から玄室の石棺へ", narrowIntent: "玄室の戸口は三マス幅" }),
      protectedRoute(c, { id: "antechamber-to-treasury", from: "antechamber", to: "treasury", waypoints: routes.toTreasury, purpose: "前室から西の宝物庫へ", narrowIntent: "宝物庫の戸口は細い通路を意図" }),
      protectedRoute(c, { id: "antechamber-to-archive", from: "antechamber", to: "archive", waypoints: routes.toArchive, purpose: "前室から東の文書庫へ", narrowIntent: "文書庫の戸口は細い通路を意図" })
    ],
    visualSelfQa: SELF_QA["fm17-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-10");
  return { c, scene, review, repair, routes };
}

export function royalTombSource() {
  const { c, scene, review } = designRoyalTomb();
  return toSource(c, {
    canonicalId: "FM17-10",
    id: "fm17-10",
    name: "砂漠に埋もれた王墓",
    description: "夜の砂の漏斗の底に口を開けた王墓。半ば埋もれた塔門、斜路、半開きの落とし格子、絵の描かれた柱の大広間、星の床の前室を経て、軸の果ての玄室に黄金の壇の上の王の石棺がある。",
    tags: ["fixed-map-200", "fm-17", "desert", "royal-tomb", "sarcophagus", "buried", "axis"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-buried-necropolis",
    package: PACKAGE,
    scene,
    review
  });
}
