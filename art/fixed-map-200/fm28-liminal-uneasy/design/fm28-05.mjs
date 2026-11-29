// FM28-05 深夜の学校 — the gym floor under the moon, and the court lines still freshly painted.
//
// Ring + Landmark Chain. A school built round a courtyard: classrooms on the west and east, a gym on the north,
// a corridor on the south, and the four corridors form a ring that you can walk end to end. You come in from the west by
// the staff door among rows of wooden shoe lockers, walk the long west corridor (blue moonlight laid on the floor in
// rectangles where the windows are, a green exit sign at each corner, a classroom every nine cells with its desks all
// facing the blackboard) and through a pair of double doors into the gymnasium: fifty cells of maple floor, court
// lines, two hoops, a stage with its curtain, bleachers, and high windows laying pale light bars along the floor.
// The Primary Landmark. The courtyard in the middle is the only place under the open sky: grass, a pond, four trees, a clock on a
// pole, the moon. Density: medium.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 60;

export function designSchool() {
  const c = new Canvas({ width: W, height: H, seed: 2805 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const GYM = [19, 3, 68, 16], YARD = [19, 19, 68, 41];
  const WEST = [13, 3, 17, 47], EAST = [70, 3, 74, 47], SOUTH = [13, 44, 74, 47];
  const checker = (rect, a, b, size = 2) => { const [x0, y0, x1, y1] = rect; c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => ((Math.floor(x / size) + Math.floor(y / size)) % 2 ? a : b)); };
  checker(GYM, "woodMaple", "woodMapleB", 2);
  c.paint((x, y) => x >= YARD[0] && x <= YARD[2] && y >= YARD[1] && y <= YARD[3], (x, y) => (c.noise(x, y, 4, 2) > 0.58 ? "lawnWet" : c.noise(x + 30, y, 6, 2) > 0.7 ? "lawnDeep" : "lawn"));
  for (const rect of [WEST, EAST, SOUTH]) checker(rect, "lino", "linoB", 2);
  // doors: the gym to the corridors, the gym to the courtyard, the corridors to the courtyard
  c.rect(18, 8, 18, 10, "lino"); c.rect(69, 8, 69, 10, "lino");                    // double doors to the gym
  c.rect(42, 17, 45, 18, "woodMaple");                                            // gym to courtyard
  c.rect(18, 28, 18, 31, "lino"); c.rect(69, 28, 69, 31, "lino");                  // corridors to courtyard
  c.rect(41, 42, 46, 43, "lino");                                                 // south corridor to courtyard
  // the gym: painted court lines, a centre circle, two key areas
  for (let x = 22; x <= 65; x++) { c.set(x, 6, "woodLine"); c.set(x, 13, "woodLine"); }
  for (let y = 6; y <= 13; y++) { c.set(22, y, "woodLine"); c.set(65, y, "woodLine"); c.set(43, y, "woodLineBlue"); c.set(44, y, "woodLineBlue"); }
  c.paint((x, y) => { const r = Math.hypot(x + 0.5 - 44, y + 0.5 - 9.5); return r >= 2.6 && r <= 3.6; }, "woodLineBlue");
  for (const [x0, x1] of [[22, 27], [60, 65]]) { for (let y = 8; y <= 11; y++) { c.set(x0 === 22 ? x1 : x0, y, "woodLineRed"); } for (const y of [8, 11]) for (let x = x0; x <= x1; x++) c.set(x, y, "woodLineRed"); }
  // the court is the light maple; the apron round it (and under the bleachers) is a darker, redder boards, so the court reads as a court
  c.paint((x, y) => x >= 19 && x <= 68 && y >= 3 && y <= 16 && !(x >= 22 && x <= 65 && y >= 6 && y <= 13) && c.get(x, y) !== c.tok("woodLine"), (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "woodHoney" : "woodRed"));
  for (const [x0, x1] of [[23, 26], [61, 64]]) c.rect(x0, 9, x1, 10, "woodHoney");   // the painted keys
  c.rect(32, 3, 55, 4, "woodDark");                                              // the stage
  // the classrooms west and east: five rooms each side, 9 x 9, a three-cell door in the corridor wall
  const ROOMS_W = [[2, 3, 11, 11], [2, 13, 11, 21], [2, 23, 11, 31], [2, 33, 11, 41], [2, 43, 11, 49]];
  const ROOMS_E = [[76, 3, 85, 11], [76, 13, 85, 21], [76, 23, 85, 31], [76, 33, 85, 41], [76, 43, 85, 49]];
  for (const [x0, y0, x1, y1] of ROOMS_W) { c.rect(x0, y0, x1, y1, "woodHoney"); c.rect(12, y0 + 3, 12, y0 + 5, "woodHoney"); }
  for (const [x0, y0, x1, y1] of ROOMS_E) { c.rect(x0, y0, x1, y1, "woodHoney"); c.rect(75, y0 + 3, 75, y0 + 5, "woodHoney"); }
  c.rect(2, 43, 11, 49, "tileGreyB");                                            // the staff door's lobby is tile, not wood
  c.paint((x, y) => x >= 2 && x <= 11 && y >= 43 && y <= 49, (x, y) => ((Math.floor(x / 2) + y) % 2 ? "tileGrey" : "tileGreyB"));
  c.rect(76, 33, 85, 41, "tileMint");                                            // the nurse's room is mint tile
  // south of the south corridor: the main entrance, the canteen and the principal's office
  const GENKAN = [36, 48, 51, 57], CANTEEN = [14, 49, 33, 57], OFFICE = [54, 49, 73, 57];
  c.rect(...GENKAN, "tileGrey"); c.rect(...CANTEEN, "lino"); c.rect(...OFFICE, "carpetGreen");
  c.paint((x, y) => x >= 36 && x <= 51 && y >= 48 && y <= 57, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileGrey" : "tileGreyB"));
  c.paint((x, y) => x >= 14 && x <= 33 && y >= 49 && y <= 57, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "lino" : "linoB"));
  c.rect(24, 48, 27, 48, "lino"); c.rect(62, 48, 65, 48, "lino");               // doors to canteen and office
  c.rect(40, 48, 47, 48, "tileGrey");
  // the courtyard's pond and paths
  c.ellipse(30, 30, 5.5, 3.4, "puddleLight"); c.ellipse(30, 30, 3.6, 2.0, "puddle");
  c.rect(43, 19, 44, 41, "pave"); c.rect(20, 29, 67, 30, "pave");
  c.disc(43.5, 29.5, 3.2, "pave"); c.disc(43.5, 29.5, 1.6, "curb");

  bandWalls(c, "wVoid", [[1.2, "wCream"], [2.3, "wGreen"]], { wobble: 0, last: "wVoid" });
  // blackboards: the west wall of every room carries a green board (west rooms) / the east wall (east rooms)
  for (const [x0, y0, , y1] of ROOMS_W) for (let y = y0 + 2; y <= y1 - 2; y++) c.set(x0 - 1, y, "wGreen");
  for (const [, y0, x1, y1] of ROOMS_E) for (let y = y0 + 2; y <= y1 - 2; y++) c.set(x1 + 1, y, "wGreen");
  // windows onto the courtyard: pale glass in the corridor walls facing it
  for (let y = 5; y <= 45; y += 3) { if (y >= 27 && y <= 32) continue; c.set(18, y, "wNightGlassB"); c.set(69, y, "wNightGlassB"); }
  for (let x = 20; x <= 67; x += 3) { if (x >= 40 && x <= 47) continue; c.set(x, 43, "wNightGlassB"); c.set(x, 17, "wNightGlassB"); }
  for (let x = 20; x <= 66; x += 4) c.set(x, 2, "wNightGlassB");                  // high windows of the gym

  // ================================================================ landmark first: hoops, bleachers, the clock
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  put("tableLongWhite", 20, 9); put("columnWhite", 19, 9);                        // a hoop: white backboard on its post
  put("tableLongWhite", 66, 9); put("columnWhite", 68, 9);
  for (let x = 22; x <= 40; x += 2) c.put("benchOrange", x, 15, { strict: false });
  for (let x = 48; x <= 65; x += 2) c.put("benchOrange", x, 15, { strict: false });
  c.put("handcart", 21, 4, { strict: false }); c.put("handcart", 66, 4, { strict: false });
  put("clockLit", 43, 29);
  for (const [x, y] of [[24, 22], [62, 22], [26, 38], [60, 38]]) put("broadleaf", x, y);
  for (const [x, y] of [[38, 24], [49, 24], [38, 34], [49, 34]]) put("parkBench", x, y);
  for (const x of [22, 25, 28]) c.put("hedgeBlock", x, 41, { strict: false });
  for (const x of [59, 62, 65]) c.put("hedgeBlock", x, 41, { strict: false });

  // ================================================================ classrooms (before routes: doors are fixed)
  const classroom = ([x0, y0, x1, y1], west, { rows = 3, cols = 3 } = {}) => {
    const dir = west ? 1 : -1;                                                    // students face the blackboard
    const deskX = i => (west ? x0 + 3 : x1 - 3) + dir * 2 * i;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const y = y0 + 2 + r * 2;
      if (y > y1 - 1) continue;
      c.put("deskWood", deskX(i), y, { strict: false });
      c.put("chairGrey", deskX(i) + dir, y, { strict: false });
    }
    c.put("deskWood", west ? x0 + 1 : x1 - 1, y0 + 4, { strict: false });          // the teacher's desk by the board
  };
  classroom(ROOMS_W[0], true); classroom(ROOMS_W[1], true, { rows: 3, cols: 2 });
  classroom(ROOMS_E[0], false); classroom(ROOMS_E[1], false, { rows: 3, cols: 2 });   // 2-A: two columns
  // science room, music room, staff room, nurse, computer room
  for (const [x, y] of [[4, 25], [4, 28], [7, 25], [7, 28], [10, 25], [10, 28]]) c.put("labBench", x, y, { strict: false });
  c.put("cleanLocker", 3, 30, { strict: false }); c.put("cleanLocker", 4, 30, { strict: false });
  for (const [x, y] of [[4, 35], [7, 35], [10, 35]]) c.put("tableLongDark", x, y, { strict: false });
  c.put("sofaBrown", 3, 39, { strict: false }); c.put("sofaBrown", 9, 39, { strict: false }); c.put("bookshelf", 10, 34, { strict: false }); c.put("bookshelf", 11, 34, { strict: false });
  for (const [x, y] of [[78, 25], [81, 25], [84, 25], [78, 28], [81, 28], [84, 28]]) { c.put("deskWood", x, y, { strict: false }); c.put("chairGrey", x, y + 1, { strict: false }); }
  c.put("sofaBrown", 77, 30, { strict: false }); c.put("cabinet", 85, 24, { strict: false }); c.put("cabinet", 85, 30, { strict: false });
  c.put("bedMedical", 78, 35, { strict: false }); c.put("bedMedical", 81, 35, { strict: false }); c.put("cleanLocker", 85, 34, { strict: false }); c.put("scanner", 84, 39, { strict: false });
  for (const x of [78, 80, 82, 84]) { c.put("desk", x, 45, { strict: false }); c.put("rack", x, 48, { strict: false }); }
  // the staff-door lobby: rows of wooden shoe lockers
  for (let x = 3; x <= 10; x += 2) { c.put("lockerWood", x, 44, { strict: false }); c.put("lockerWood", x, 48, { strict: false }); }
  c.put("benchMetal", 6, 46, { strict: false });
  // the main genkan: shoe lockers in four ranks, a trophy case (statue), a bench
  for (let x = 37; x <= 50; x += 2) { c.put("lockerWood", x, 51, { strict: false }); c.put("lockerWood", x, 54, { strict: false }); }
  c.put("statue", 37, 49, { strict: false }); c.put("statue", 50, 49, { strict: false });
  // the canteen: long tables in rows, chairs along them
  for (const y of [51, 54]) for (let x = 16; x <= 30; x += 5) { c.put("tableLongWhite", x, y, { strict: false }); c.put("chairGrey", x, y + 1, { strict: false }); c.put("chairGrey", x + 1, y + 1, { strict: false }); }
  c.put("vendingRed", 15, 49, { strict: false }); c.put("vendingBlue", 16, 49, { strict: false });
  // the principal's office: a big desk, a sofa, shelves
  c.put("deskWood", 62, 53, { strict: false }); c.put("tableLongDark", 60, 53, { strict: false }); c.put("sofaGrey", 56, 55, { strict: false }); c.put("sofaGrey", 70, 55, { strict: false });
  for (const x of [56, 57, 58, 70, 71, 72]) c.put("bookshelf", x, 50, { strict: false });

  // ================================================================ anchors, routes
  const entry = near(c, 5, 46);
  const westCorr = near(c, 15, 44), gymDoorW = near(c, 17, 9), gymCentre = near(c, 44, 12), yardGap = near(c, 43, 18), yard = near(c, 36, 29), clock = near(c, 43, 27), pond = near(c, 30, 34), southGap = near(c, 43, 43), genkan = near(c, 43, 46), eastCorr = near(c, 72, 40), scienceDoor = near(c, 13, 27), eastRoom = near(c, 77, 28), canteen = near(c, 24, 50), office = near(c, 63, 51), nurse = near(c, 80, 37);
  const routes = {
    toCorr: routeBetween(c, [entry.x, entry.y], [westCorr.x, westCorr.y], { wide: 2 }),
    toGymDoor: routeBetween(c, [westCorr.x, westCorr.y], [gymDoorW.x, gymDoorW.y], { wide: 3 }),
    toGym: routeBetween(c, [gymDoorW.x, gymDoorW.y], [gymCentre.x, gymCentre.y], { wide: 3 }),
    toYardGap: routeBetween(c, [gymCentre.x, gymCentre.y], [yardGap.x, yardGap.y], { wide: 3 }),
    toYard: routeBetween(c, [yardGap.x, yardGap.y], [clock.x, clock.y], { wide: 3 }),
    toPond: routeBetween(c, [clock.x, clock.y], [pond.x, pond.y], { wide: 3 }),
    toSouthGap: routeBetween(c, [clock.x, clock.y], [southGap.x, southGap.y], { wide: 3 }),
    toGenkan: routeBetween(c, [southGap.x, southGap.y], [genkan.x, genkan.y], { wide: 3 }),
    toScience: routeBetween(c, [westCorr.x, westCorr.y], [scienceDoor.x, scienceDoor.y], { wide: 3 }),
    toEastCorr: routeBetween(c, [genkan.x, genkan.y], [eastCorr.x, eastCorr.y], { wide: 3 }),
    toEastRoom: routeBetween(c, [eastCorr.x, eastCorr.y], [eastRoom.x, eastRoom.y], { wide: 2 }),
    toNurse: routeBetween(c, [eastCorr.x, eastCorr.y], [nurse.x, nurse.y], { wide: 2 }),
    toCanteen: routeBetween(c, [genkan.x, genkan.y], [canteen.x, canteen.y], { wide: 2 }),
    toOffice: routeBetween(c, [genkan.x, genkan.y], [office.x, office.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, westCorr, gymDoorW, gymCentre, yardGap, yard, clock, pond, southGap, genkan, eastCorr, scienceDoor, eastRoom, canteen, office, nurse]);
  const repair = c.ensureConnected(() => "wCream");

  // ================================================================ decoration
  const deco = (name, x, y) => c.deco(name, x, y);
  // gym: stage curtains, banners, ball bags, a dropped whistle (cup), chalk
  for (let x = 33; x <= 54; x += 3) deco("tapestry", x, 3);
  deco("banner", 36, 4); deco("banner", 51, 4); deco("crest", 43, 4); deco("crest", 44, 4);
  for (const [x, y] of [[26, 11], [60, 8], [35, 14], [52, 14], [23, 5], [64, 5]]) deco(["sack", "cup", "basket"][x % 3], x, y);
  for (const x of [21, 66]) { deco("exitSign", x, 14); deco("exitSign", x, 5); }
  for (const [x, y] of [[30, 9], [57, 10], [40, 7], [47, 12]]) deco("puddleSheen", x, y);
  // corridors: a locker's worth of posters and notices, exit signs at the corners, rows of moonlit floor
  for (let y = 6; y <= 44; y += 6) { deco("poster", 14, y); deco("poster", 73, y); deco("signboard", 16, y + 2); deco("signboard", 71, y + 2); }
  for (const [x, y] of [[14, 3 + 1], [14, 46], [73, 4], [73, 46]]) deco("exitSign", x, y);
  for (let x = 22; x <= 66; x += 8) deco("poster", x, 45);
  for (const [x, y] of [[15, 20], [72, 14], [15, 38], [72, 36], [30, 45], [58, 46]]) deco("newspaper", x, y);
  for (const [x, y] of [[16, 10], [71, 22], [16, 30], [71, 44]]) deco("camera", x, y);
  // classrooms: a book, a cup, chalk on every desk row
  for (const rooms of [ROOMS_W.slice(0, 2), ROOMS_E.slice(0, 2)]) for (const [x0, y0, x1, y1] of rooms) for (let r = 0; r < 3; r++) deco(["book", "cup", "bookStack"][r], x0 + 2 + r * 3, y0 + 7);
  deco("poster", 3, 12); deco("crest", 3, 22); deco("flower", 5, 39); deco("hazard", 3, 27); deco("dataSheet", 6, 32);
  deco("monitor", 79, 44); deco("monitor", 83, 44); deco("medSupplies", 80, 38); deco("medSupplies", 84, 36); deco("cushion", 78, 31); deco("cup", 80, 26);
  // genkan, canteen, office
  for (let x = 38; x <= 50; x += 2) { deco("sack", x, 52); deco("sack", x, 55); }
  deco("exitSign", 43, 49); deco("signboardGreen", 40, 49); deco("signboardGreen", 47, 49);
  for (const [x, y] of [[20, 55], [26, 55], [17, 52], [29, 52]]) deco(["dishes", "cup", "bottle", "dishes"][x % 4], x, y);
  for (const [x, y] of [[64, 52], [66, 54], [60, 51], [58, 56]]) deco(["bookStack", "dataSheet", "cup", "plantPot"][x % 4], x, y);
  deco("rugGreen", 62, 55); deco("rugGreen", 63, 55); deco("rugGreen", 64, 55);
  // courtyard: leaves, flowers by the pond, grass tufts, a bicycle's worth of nothing
  for (const [x, y] of [[26, 24], [60, 36], [32, 36], [52, 22], [22, 34], [66, 26]]) deco("leaf", x, y);
  for (const [x, y] of [[27, 27], [33, 27], [28, 33], [33, 33]]) deco(x % 2 ? "tall" : "flower", x, y);
  for (let k = 0; k < 40; k++) { const x = 20 + (k * 17) % 48, y = 20 + (k * 11) % 21; if (c.isFloorAt(x, y) && !c.occupied.has(c.index(x, y))) deco(k % 3 ? "tuft" : "tall", x, y); }
  deco("bush", 21, 21); deco("bush", 66, 21); deco("bush", 21, 40); deco("bush", 66, 40);

  // ================================================================ lights: moon-blue on the floor, one green exit, one warm lamp
  c.light(43.5, 30.5, 16, "#c0d4ff", 0.62);                                           // the moon over the courtyard
  c.light(30.5, 30.5, 6, "#e0ecff", 0.34);
  // the gym: moonlight comes through the high windows in shafts, so the floor is lit in bars and left dark between them
  for (let x = 26; x <= 60; x += 8) { c.light(x + 0.5, 6.5, 4.6, "#bcd0ff", 0.6); c.light(x + 0.5, 12.5, 4.6, "#bcd0ff", 0.52); }
  c.light(43.5, 4, 6, "#ffd8a0", 0.34);                                               // the stage
  for (let y = 7; y <= 43; y += 6) { c.light(16.5, y + 0.5, 5, "#8fb0ff", 0.4); c.light(71.5, y + 0.5, 5, "#8fb0ff", 0.4); }
  for (let x = 22; x <= 64; x += 10) c.light(x + 0.5, 45.5, 5, "#8fb0ff", 0.38);
  for (const [x, y] of [[14, 4], [14, 46], [73, 4], [73, 46], [43, 49]]) c.light(x + 0.5, y + 0.5, 4, "#80ffb0", 0.38);   // exit signs
  c.light(6.5, 46.5, 7, "#d8e4ff", 0.4);                                              // the staff door
  c.light(43.5, 53, 9, "#c8d4f0", 0.36); c.light(24.5, 53, 8, "#cfe0e0", 0.3);
  c.light(63.5, 53, 7, "#ffd8a0", 0.5);                                               // the principal's desk lamp: the only warm light
  c.light(80.5, 37, 6, "#d8fff0", 0.4);

  const scene = makeScene({
    id: "fm28-05-moon-floor",
    name: "深夜の学校 — 床の月明かり",
    description: "Blue moonlight laid on the floor in the shapes of windows, a gym with its court lines freshly painted, a courtyard under the open sky, and one warm lamp in the principal's office.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#4a5a7a", secondary: "#a8b8d8", accent: "#a8c0ff", emissive: "#e8f0ff", surface: "#d8e0f0", light: "#e8f0ff" },
    ambientColor: "#a0b0d8",
    ambientIntensity: 0.34,
    fog: { mode: "layered-noise", color: "#c8d4f0", opacity: 0.035, speed: 0.015, scale: 3 },
    grading: [{ type: "color-tint", color: "#a8c0ff", strength: 0.08 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "landmark-chain", "axis"],
    densityClass: "medium",
    themeStatement: "中庭を囲んで建てられた学校の深夜。西の職員用の入口で木の下駄箱の列から始まり、窓の形に青い月明かりが床に落ちる長い西の廊下（九マスごとに教室、机は全て黒板を向く、角ごとに緑の非常口）を歩いて、両開きの扉から体育館に入る。メープルの床にコートのラインが引かれたまま、二つのゴール、幕の降りた舞台、観覧席、高窓から落ちる青い月明かりが床を覆う。中央の中庭は唯一の屋外で、芝、池、四本の木、ポールの時計、そして月。四つの廊下は輪になっている。",
    primaryLandmark: { description: "体育館：青い月明かりに覆われた床に引かれたままのコートライン、センターサークル、二つのゴール、幕の降りた舞台、観覧席", cells: [[19, 3], [68, 16]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の職員用入口、下駄箱のロビー（開始地点）" },
      primaryLandmarkAccess: { ...gymCentre, passableRequired: true, note: "体育館のセンターサークルの南" },
      exits: [],
      secondaryLandmarks: [{ id: "west-corridor", ...westCorr, note: "西の廊下の南端、月明かりが床に落ちる" }, { id: "gym-door", ...gymDoorW, note: "体育館への両開きの扉（西）" }, { id: "courtyard-gap", ...yardGap, note: "体育館から中庭へ出る扉" }, { id: "courtyard-clock", ...clock, note: "中庭の時計のポール" }, { id: "pond", ...pond, note: "中庭の池" }, { id: "south-gap", ...southGap, note: "中庭から南の廊下への入口" }, { id: "main-genkan", ...genkan, note: "正面の昇降口、下駄箱の列" }, { id: "east-corridor", ...eastCorr, note: "東の廊下" }, { id: "science-door", ...scienceDoor, note: "理科室の入口" }, { id: "east-room", ...eastRoom, note: "職員室" }, { id: "canteen", ...canteen, note: "食堂" }, { id: "principal-office", ...office, note: "校長室、暖かいランプの灯り" }, { id: "nurse", ...nurse, note: "保健室" }],
      activityZones: [{ id: "gym-centre", ...gymCentre }],
      quietZones: [{ id: "pond-quiet", ...pond }]
    },
    requiredConnections: [["entry", "west-corridor"], ["west-corridor", "gym-door"], ["gym-door", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "courtyard-gap"], ["courtyard-gap", "courtyard-clock"], ["courtyard-clock", "pond"], ["courtyard-clock", "south-gap"], ["south-gap", "main-genkan"], ["west-corridor", "science-door"], ["main-genkan", "east-corridor"], ["east-corridor", "east-room"], ["east-corridor", "nurse"], ["main-genkan", "canteen"], ["main-genkan", "principal-office"]],
    protectedRoutes: [
      protectedRoute(c, { id: "staff-door-to-corridor", from: "entry", to: "west-corridor", waypoints: routes.toCorr, purpose: "職員用入口から西の廊下へ", narrowIntent: "教室の出入口" }),
      protectedRoute(c, { id: "corridor-to-gym-door", from: "west-corridor", to: "gym-door", waypoints: routes.toGymDoor, purpose: "西の廊下を北へ、体育館の扉まで" }),
      protectedRoute(c, { id: "gym-door-to-centre", from: "gym-door", to: "primaryLandmarkAccess", waypoints: routes.toGym, purpose: "体育館の中央へ", narrowIntent: "両開きの扉" }),
      protectedRoute(c, { id: "gym-to-courtyard", from: "primaryLandmarkAccess", to: "courtyard-gap", waypoints: routes.toYardGap, purpose: "体育館から中庭への扉へ" }),
      protectedRoute(c, { id: "gap-to-clock", from: "courtyard-gap", to: "courtyard-clock", waypoints: routes.toYard, purpose: "中庭を時計まで", narrowIntent: "扉の幅" }),
      protectedRoute(c, { id: "clock-to-pond", from: "courtyard-clock", to: "pond", waypoints: routes.toPond, purpose: "池へ" }),
      protectedRoute(c, { id: "clock-to-south", from: "courtyard-clock", to: "south-gap", waypoints: routes.toSouthGap, purpose: "南の廊下への入口へ" }),
      protectedRoute(c, { id: "south-to-genkan", from: "south-gap", to: "main-genkan", waypoints: routes.toGenkan, purpose: "正面の昇降口へ" }),
      protectedRoute(c, { id: "corridor-to-science", from: "west-corridor", to: "science-door", waypoints: routes.toScience, purpose: "理科室へ", narrowIntent: "教室の出入口" }),
      protectedRoute(c, { id: "genkan-to-east", from: "main-genkan", to: "east-corridor", waypoints: routes.toEastCorr, purpose: "東の廊下へ" }),
      protectedRoute(c, { id: "east-to-staff-room", from: "east-corridor", to: "east-room", waypoints: routes.toEastRoom, purpose: "職員室へ", narrowIntent: "教室の出入口" }),
      protectedRoute(c, { id: "east-to-nurse", from: "east-corridor", to: "nurse", waypoints: routes.toNurse, purpose: "保健室へ", narrowIntent: "教室の出入口" }),
      protectedRoute(c, { id: "genkan-to-canteen", from: "main-genkan", to: "canteen", waypoints: routes.toCanteen, purpose: "食堂へ", narrowIntent: "食堂の扉" }),
      protectedRoute(c, { id: "genkan-to-office", from: "main-genkan", to: "principal-office", waypoints: routes.toOffice, purpose: "校長室へ", narrowIntent: "校長室の扉" })
    ],
    visualSelfQa: SELF_QA["fm28-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-05");
  return { c, scene, review, repair, routes, entry };
}

export function schoolSource() {
  const { c, scene, review, entry } = designSchool();
  return toSource(c, {
    canonicalId: "FM28-05",
    id: "fm28-05",
    name: "深夜の学校",
    description: "窓の形の月明かりが床に落ちる廊下、コートラインの引かれたままの体育館、月の下の中庭。机は全て黒板を向いている。",
    tags: ["fixed-map-200", "fm-28", "liminal", "school", "gym", "moonlight", "courtyard"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
