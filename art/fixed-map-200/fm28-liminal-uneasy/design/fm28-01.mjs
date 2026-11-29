// FM28-01 誰もいない深夜のショッピングモール — the atrium, with the fountain still running.
//
// Hub + Ring + Axis. The main entrance at the south opens on a long concourse whose walls are a different
// shuttered shop every six cells; at its end, a round atrium with a dry-moonlit fountain still running, eight
// columns and four benches facing it: the Primary Landmark, lit by a skylight of blue-white while everything
// else in the mall burns a low peach. A ring corridor goes round the whole centre. Off the concourses are four
// shops that were left lit (a bookshop, a toy shop, an electronics shop, a café), a cinema lobby in the north, a
// food court in the east and, in the west, a furniture department of staged rooms nobody lives in.
// Density: medium. The unease is that everything still works.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 104, H = 64;
const CX = 52, CY = 32;
const roundRect = (x, y, x0, y0, x1, y1, r) => {
  const px = x + 0.5, py = y + 0.5;
  if (px < x0 || px > x1 + 1 || py < y0 || py > y1 + 1) return false;
  const cx = Math.min(Math.max(px, x0 + r), x1 + 1 - r), cy = Math.min(Math.max(py, y0 + r), y1 + 1 - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
};

export function designMall() {
  const c = new Canvas({ width: W, height: H, seed: 2801 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const inRing = (x, y) => roundRect(x, y, 18, 8, 86, 56, 10) && !roundRect(x, y, 24, 14, 80, 50, 6);
  const concourseV = (x, y) => x >= 47 && x <= 56 && y >= 3 && y <= 61;
  const concourseH = (x, y) => y >= 27 && y <= 36 && x >= 2 && x <= 101;
  const atrium = (x, y) => (x + 0.5 - CX) ** 2 + (y + 0.5 - CY) ** 2 <= 11.6 ** 2;
  const lobbyN = (x, y) => x >= 40 && x <= 64 && y >= 2 && y <= 8;
  const hallS = (x, y) => x >= 40 && x <= 64 && y >= 51 && y <= 61;
  const dept = (x, y) => x >= 2 && x <= 17 && y >= 16 && y <= 47;
  const court = (x, y) => x >= 87 && x <= 101 && y >= 16 && y <= 47;
  const SHOPS = {
    books: [28, 17, 44, 25, 36, 38, 26],      // x0, y0, x1, y1, door x0, door x1, door row
    toys: [60, 17, 76, 25, 66, 68, 26],
    tech: [28, 38, 44, 46, 36, 38, 37],
    cafe: [60, 38, 76, 46, 66, 68, 37]
  };
  c.paint((x, y) => inRing(x, y) || concourseV(x, y) || concourseH(x, y) || atrium(x, y) || lobbyN(x, y) || hallS(x, y) || dept(x, y) || court(x, y), (x, y) => {
    // large 4x4 blocks of two creams in the concourses, a warmer pair in the ring: the pattern repeats and it is huge
    const block = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
    if (inRing(x, y) && !concourseV(x, y) && !concourseH(x, y)) return block ? "tileWarm" : "tileWarmB";
    return block ? "tileWhite" : "tileWarmB";
  });
  // the atrium: concentric rings of tile around the fountain
  c.paint((x, y) => atrium(x, y), (x, y) => {
    const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY);
    return r < 7 ? ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileCream" : "tileCreamB") : r < 9 ? "tileWarm" : r < 10.4 ? "tilePeach" : "tileWarmB";
  });
  // the fountain: a basin of deep water, lighter towards the jet
  c.disc(CX, CY, 5.5, "wFountainDeep"); c.disc(CX, CY, 4.1, "wFountain"); c.disc(CX, CY, 2.1, "wPoolLane"); c.disc(CX, CY, 1.0, "wPoolFloat");
  // a peach carpet runner marks the way from the entrance to the atrium
  c.rect(51, 40, 52, 61, "carpetRose");
  // the four shops: their floors and the door gaps in the blocks
  const shopFloor = { books: "carpetBrown", toys: "carpetTeal", tech: "tileGreyB", cafe: "woodHoney" };
  for (const [name, [x0, y0, x1, y1, d0, d1, dr]] of Object.entries(SHOPS)) {
    c.rect(x0, y0, x1, y1, shopFloor[name]);
    c.rect(d0, dr, d1, dr, shopFloor[name]);
  }
  c.paint((x, y) => x >= 29 && x <= 43 && y >= 38 && y <= 46 && (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0, "tileGrey");
  // cinema lobby carpet, food court tile, department showrooms
  c.paint((x, y) => lobbyN(x, y), (x, y) => ((Math.floor(x / 2) + y) % 2 ? "carpetPlum" : "carpetNavy"));
  c.paint((x, y) => court(x, y), (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? "tileRose" : "tilePeach"));
  c.paint((x, y) => dept(x, y), "woodHoney");
  c.rect(3, 17, 16, 24, "woodDark"); c.rect(3, 39, 16, 46, "woodDark");   // two of the staged rooms have a darker floor

  // ================================================================ walls: cream facade, then the shutter of a different shop every six cells
  bandWalls(c, "wVoid", [[1.2, "wCream"], [2.3, "wPink"]], { wobble: 0, last: "wVoid" });
  const floorish = (x, y) => c.inside(x, y) && c.isFloorAt(x, y);
  const shutterNames = ["wMetalGreen", "wMetalBlue", "wMetalRed", "wMetalYellow", "wMetal", "wMetalNavy"];
  for (let y = 15; y <= 49; y++) for (let x = 25; x <= 79; x++) {
    if (c.isFloorAt(x, y)) continue;
    const faces = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => floorish(x + dx, y + dy));
    if (!faces) continue;
    // only the faces that look onto the cross concourses carry shutters: rows 26 / 37 and the vertical faces next to the vertical arm
    const onArm = y === 26 || y === 37 || x === 46 || x === 57;
    if (!onArm) continue;
    const along = y === 26 || y === 37 ? x : y;
    c.set(x, y, shutterNames[Math.floor(along / 6) % shutterNames.length]);
  }

  // the staged rooms of the furniture department are divided by two wood partitions with a three-cell opening
  c.rect(3, 25, 16, 25, "wWood"); c.rect(3, 38, 16, 38, "wWood"); c.rect(9, 25, 11, 25, "woodHoney"); c.rect(9, 38, 11, 38, "woodHoney");

  // ================================================================ landmark objects before routes
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  const polar = (r, deg) => [Math.round(CX - 0.5 + r * Math.cos(deg * Math.PI / 180)), Math.round(CY - 0.5 + r * Math.sin(deg * Math.PI / 180))];
  for (let k = 0; k < 8; k++) { const [x, y] = polar(9.8, 22.5 + 45 * k); c.put("columnCream", x, y, { strict: false }); }
  for (const deg of [45, 135, 225, 315]) { const [x, y] = polar(7.6, deg); c.put("benchBlue", x, y, { strict: false }); }
  for (const deg of [0, 180]) { const [x, y] = polar(7.6, deg); c.put("planter", x, y, { strict: false }); }

  // ================================================================ anchors, routes
  const entry = near(c, 52, 59);
  const sConc = near(c, 52, 47), atriumFoot = near(c, 52, 39), bookDoor = near(c, 37, 27), toyDoor = near(c, 67, 27), techDoor = near(c, 37, 36), cafeDoor = near(c, 67, 36);
  const fountainSide = near(c, 59, 32), cinema = near(c, 52, 5), court2 = near(c, 94, 31), deptDoor = near(c, 10, 31), ringNW = near(c, 22, 12), info = near(c, 48, 52);
  const routes = {
    toConcourse: routeBetween(c, [entry.x, entry.y], [sConc.x, sConc.y], { wide: 3 }),
    toAtrium: routeBetween(c, [sConc.x, sConc.y], [atriumFoot.x, atriumFoot.y], { wide: 3 }),
    toBooks: routeBetween(c, [atriumFoot.x, atriumFoot.y], [bookDoor.x, bookDoor.y], { wide: 3 }),
    toToys: routeBetween(c, [atriumFoot.x, atriumFoot.y], [toyDoor.x, toyDoor.y], { wide: 3 }),
    toTech: routeBetween(c, [atriumFoot.x, atriumFoot.y], [techDoor.x, techDoor.y], { wide: 3 }),
    toCafe: routeBetween(c, [atriumFoot.x, atriumFoot.y], [cafeDoor.x, cafeDoor.y], { wide: 3 }),
    toSide: routeBetween(c, [atriumFoot.x, atriumFoot.y], [fountainSide.x, fountainSide.y], { wide: 3 }),
    toCinema: routeBetween(c, [atriumFoot.x, atriumFoot.y], [cinema.x, cinema.y], { wide: 3 }),
    toCourt: routeBetween(c, [atriumFoot.x, atriumFoot.y], [court2.x, court2.y], { wide: 3 }),
    toDept: routeBetween(c, [atriumFoot.x, atriumFoot.y], [deptDoor.x, deptDoor.y], { wide: 3 }),
    toRing: routeBetween(c, [deptDoor.x, deptDoor.y], [ringNW.x, ringNW.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, sConc, atriumFoot, fountainSide, bookDoor, toyDoor, techDoor, cafeDoor, cinema, court2, deptDoor, ringNW, info]);

  // ================================================================ the rest of the objects
  // the information desk in the entrance hall, a directory and lockers
  c.put("kioskBlue", 44, 53, { strict: false });
  c.put("lockerBlue", 41, 58, { strict: false }); c.put("lockerBlue", 43, 58, { strict: false });
  c.put("vendingBlue", 62, 58, { strict: false }); c.put("vendingRed", 63, 58, { strict: false });
  for (const [x, y] of [[41, 53], [63, 53], [41, 56], [63, 56]]) c.put("planter", x, y, { strict: false });
  // the concourses: a bench and a plant every twelve cells, a directory board between them
  for (let y = 41; y <= 49; y += 4) { c.put("benchBlue", 48, y, { strict: false }); c.put("benchBlue", 55, y, { strict: false }); }
  for (let y = 5; y <= 21; y += 4) { c.put("planter", 48, y, { strict: false }); c.put("planter", 55, y, { strict: false }); }
  for (let x = 5; x <= 41; x += 6) { c.put(x % 12 === 5 ? "planter" : "benchMetal", x, 28, { strict: false }); c.put(x % 12 === 5 ? "benchMetal" : "planter", x, 35, { strict: false }); }
  for (let x = 63; x <= 85; x += 6) { c.put(x % 12 === 3 ? "planter" : "benchMetal", x, 28, { strict: false }); c.put(x % 12 === 3 ? "benchMetal" : "planter", x, 35, { strict: false }); }
  // the ring: a plant in every corner and a few benches
  for (const [x, y] of [[20, 10], [84, 10], [20, 54], [84, 54]]) c.put("planter", x, y, { strict: false });
  for (const [x, y] of [[36, 9], [68, 9], [36, 55], [68, 55], [19, 22], [19, 42], [85, 22], [85, 42]]) c.put("benchMetal", x, y, { strict: false });
  // bookshop: shelves on the north wall and two islands
  for (let x = 29; x <= 43; x++) c.put("bookshelf", x, 17, { strict: false });
  for (const x of [30, 36, 42]) c.put("bookshelf", x, 21, { strict: false });
  c.put("tableLong", 33, 23, { strict: false }); c.put("tableLong", 38, 23, { strict: false }); c.put("sofaBrown", 29, 19, { strict: false });
  // toy shop: round tables with chairs, bright rugs, a counter
  for (const [x, y] of [[63, 20], [69, 20], [74, 20], [63, 23], [72, 23]]) c.put("tableRoundWhite", x, y, { strict: false });
  for (const [x, y] of [[62, 20], [70, 20], [75, 20]]) c.put("chairOrange", x, y, { strict: false });
  c.put("tableLongDark", 61, 17, { strict: false }); c.put("tableLongDark", 74, 17, { strict: false });
  // electronics: a wall of displays on stands and a counter
  for (let x = 29; x <= 43; x += 2) c.put("deskLit", x, 38, { strict: false });
  for (const [x, y] of [[32, 42], [36, 42], [40, 42]]) c.put("hologramBlock", x, y, { strict: false });
  c.put("tableLongWhite", 30, 45, { strict: false }); c.put("tableLongWhite", 40, 45, { strict: false });
  // café: round tables and chairs, a counter along the south wall
  for (const [x, y] of [[62, 41], [66, 43], [70, 41], [74, 43], [62, 45]]) { c.put("tableRound", x, y, { strict: false }); c.put("chairOrange", x - 1, y, { strict: false }); c.put("chairOrange", x + 1, y, { strict: false }); }
  c.put("tableLongDark", 70, 46, { strict: false }); c.put("tableLongDark", 73, 46, { strict: false });
  // cinema lobby: a long snack counter, a vending machine each side, chairs
  for (const x of [43, 47]) c.put("tableLongDark", x, 3, { strict: false });
  for (const x of [58, 60, 62]) c.put("chairBlue", x, 6, { strict: false });
  c.put("vendingRed", 41, 7, { strict: false }); c.put("vendingBlue", 63, 7, { strict: false });
  // food court: tables in rows, counters along the east wall
  for (let y = 18; y <= 44; y += 4) for (const x of [90, 95]) { if (y >= 25 && y <= 38) continue; c.put("tableRoundWhite", x, y, { strict: false }); c.put("chairGrey", x - 1, y, { strict: false }); c.put("chairGrey", x + 1, y, { strict: false }); }
  for (const y of [18, 21, 24, 39, 42, 45]) c.put("tableLongWhite", 100, y, { strict: false });
  // furniture department: three staged rooms in a row, walls between them
  c.put("bed", 4, 19, { strict: false }); c.put("bed", 7, 19, { strict: false }); c.put("wardrobe", 14, 17, { strict: false }); c.put("wardrobe", 15, 17, { strict: false }); c.put("door", 3, 22, { strict: false });
  c.put("sofaGrey", 5, 41, { strict: false }); c.put("sofaGrey", 7, 44, { strict: false }); c.put("bookshelf", 13, 40, { strict: false }); c.put("bookshelf", 14, 40, { strict: false }); c.put("tableRound", 10, 42, { strict: false });
  c.put("tableRoundWhite", 6, 29, { strict: false }); c.put("tableRoundWhite", 12, 34, { strict: false });
  const repair = c.ensureConnected(() => "wVoid");

  // ================================================================ decoration
  const deco = (name, x, y) => c.deco(name, x, y);
  // rugs in the staged rooms and the shops
  for (const [name, x, y] of [["rugRed", 5, 21], ["rugRed", 6, 21], ["rugGrey", 8, 43], ["rugGrey", 9, 43], ["rugTeal", 64, 22], ["rugGreen", 70, 22], ["rugBlue", 38, 20], ["rugRed", 32, 21]]) deco(name, x, y);
  // directory boards and signs on the floor at every shutter
  for (let x = 5; x <= 41; x += 6) { deco("signboard", x + 1, 28); deco("signboardGreen", x + 2, 35); }
  for (let x = 63; x <= 91; x += 6) { deco("signboard", x + 1, 28); deco("signboardGreen", x + 2, 35); }
  for (let y = 5; y <= 21; y += 4) { deco("poster", 49, y); deco("poster", 54, y); }
  for (let y = 41; y <= 49; y += 4) { deco("signboard", 49, y); }
  for (const [x, y] of [[43, 6], [47, 7], [57, 7], [51, 3], [53, 3]]) deco(x % 2 ? "posterRed" : "posterBlue", x, y);
  deco("exitSign", 46, 60); deco("exitSign", 58, 60); deco("exitSign", 20, 36); deco("exitSign", 84, 28);
  for (const [x, y] of [[47, 55], [57, 58], [45, 40], [60, 33], [30, 33], [75, 30], [20, 20], [82, 46], [36, 12], [66, 53]]) deco("trashBag", x, y);
  for (const [x, y] of [[50, 49], [53, 44], [34, 30], [70, 34], [24, 28], [90, 33], [14, 20], [60, 10]]) deco("newspaper", x, y);
  for (const [x, y] of [[44, 43], [60, 21], [42, 30], [62, 30], [30, 8]]) deco("camera", x, y);
  for (const [x, y] of [[49, 33], [55, 31], [50, 46], [53, 52], [38, 24]]) deco("puddleSheen", x, y);
  // the shops: stock and signs
  for (let x = 30; x <= 42; x += 2) deco("book", x, 18);
  deco("bookStack", 34, 22); deco("bookStack", 40, 22);
  for (const [x, y] of [[62, 22], [68, 22], [73, 22], [64, 18], [70, 18]]) deco(x % 2 ? "cushion" : "plantPot", x, y);
  for (const x of [29, 31, 33, 35, 37, 39, 41, 43]) deco("monitor", x, 39);
  for (const [x, y] of [[64, 44], [68, 42], [72, 44], [76, 42]]) deco("dishes", x, y);
  for (const [x, y] of [[61, 44], [65, 44], [75, 40]]) deco("cup", x, y);
  for (const x of [91, 96]) for (const y of [20, 24, 40, 44]) deco("dishes", x, y);
  for (const [x, y] of [[5, 18], [8, 22], [12, 20], [5, 40], [12, 45], [8, 29], [14, 32]]) deco(["cushion", "plantPot", "bookStack"][x % 3], x, y);
  // the atrium: potted plants at the foot of the columns, the jet's spray as pale ripples
  for (let k = 0; k < 8; k++) { const [x, y] = polar(8.6, 45 * k); if (!c.occupied.has(c.index(x, y))) deco("plantPot", x, y); }
  deco("hazard", 51, 36); deco("stripe", 52, 37);

  // ================================================================ lights: the skylight is blue-white, the concourses a saturated peach, the shop windows each their own
  c.light(CX + 0.5, CY + 0.5, 15, "#bcd4ff", 0.74);
  c.light(CX + 0.5, CY + 0.5, 7, "#e0ecff", 0.4);
  // the concourses: a tube every twelve cells, every third one out
  let n = 0;
  for (let y = 7; y <= 59; y += 12) { if (Math.abs(y - CY) < 12) continue; if ((n++ % 3) === 2) continue; c.light(CX + 0.5, y + 0.5, 9, "#ffbe84", 0.5); }
  n = 0;
  for (let x = 5; x <= 99; x += 12) { if (Math.abs(x - CX) < 12) continue; if ((n++ % 3) === 2) continue; c.light(x + 0.5, CY + 0.5, 9, "#ffbe84", 0.5); }
  // the ring: a light at each corner and at the middle of the long sides, one dead
  for (const [x, y] of [[21, 11], [83, 11], [21, 53], [52, 11], [52, 53], [21, 32], [83, 32]]) c.light(x + 0.5, y + 0.5, 9, "#ffc08a", 0.44);
  c.light(36.5, 21.5, 9, "#ffc878", 0.6); c.light(68.5, 21.5, 9, "#ffa0cc", 0.6); c.light(36.5, 42.5, 9, "#a8dcff", 0.6); c.light(68.5, 42.5, 9, "#ffa860", 0.6);
  c.light(52.5, 5, 9, "#ff6a8c", 0.55);                                           // the cinema lobby
  c.light(94.5, 32, 11, "#ffc0d8", 0.5); c.light(94.5, 21, 7, "#ffdc88", 0.4);   // the food court
  c.light(9.5, 21, 8, "#ffdca0", 0.5); c.light(9.5, 31, 8, "#ffe6c0", 0.46); c.light(9.5, 42, 8, "#ffdca0", 0.5);   // the staged rooms
  c.light(52.5, 58, 9, "#9cb8ff", 0.5);                                           // the main entrance: night outside the glass

  const scene = makeScene({
    id: "fm28-01-night-mall",
    name: "誰もいない深夜のショッピングモール — 噴水の夜",
    description: "A blue-white skylight over a fountain that is still running, peach light in the concourses with every third tube out, and four shops that were left lit for nobody.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#6a5a6a", secondary: "#c8a898", accent: "#bcd2ff", emissive: "#fff0d8", surface: "#e8dcc8", light: "#ffe8d0" },
    ambientColor: "#c8bcc8",
    ambientIntensity: 0.3,
    fog: { mode: "layered-noise", color: "#e8d8d8", opacity: 0.04, speed: 0.02, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffd8c8", strength: 0.05 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["hub", "ring", "axis"],
    densityClass: "medium",
    themeStatement: "深夜の無人のショッピングモール。南の正面入口から、六マスごとに別の店のシャッターが続く長いコンコースを進むと、円形のアトリウムに出る。天窓の青白い光の下で噴水だけがまだ動いていて、八本の柱と四つのベンチがそれを向いている。それ以外のモールは低い桃色の灯りで、三本に一本の蛍光灯が切れている。コンコースの先には灯りを点けたままの四つの店（書店、玩具店、家電店、カフェ）、北の映画館ロビー、東のフードコート、西の家具売場の模型の部屋があり、中心部を一周する環状の通路が全てをつなぐ。",
    primaryLandmark: { description: "円形のアトリウムの中央で動き続ける噴水。天窓の青白い光、八本の柱、噴水に向く四つのベンチが囲む", cells: [[41, 21], [63, 43]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の正面入口（開始地点）" },
      primaryLandmarkAccess: { ...atriumFoot, passableRequired: true, note: "アトリウムの南、噴水の盆の手前" },
      exits: [],
      secondaryLandmarks: [{ id: "south-concourse", ...sConc, note: "南のコンコース、六マスごとに別の店のシャッター" }, { id: "fountain-side", ...fountainSide, note: "噴水の盆の東、盆全体と柱の輪が一画面に収まる場所" }, { id: "bookshop-door", ...bookDoor, note: "書店の入口" }, { id: "toy-shop-door", ...toyDoor, note: "玩具店の入口" }, { id: "electronics-door", ...techDoor, note: "家電店の入口" }, { id: "cafe-door", ...cafeDoor, note: "カフェの入口" }, { id: "cinema-lobby", ...cinema, note: "北の映画館ロビー" }, { id: "food-court", ...court2, note: "東のフードコート" }, { id: "furniture-floor", ...deptDoor, note: "西の家具売場、模型の部屋の列" }, { id: "ring-corner", ...ringNW, note: "環状の通路の北西の角" }],
      activityZones: [{ id: "atrium", ...atriumFoot }],
      quietZones: [{ id: "ring-quiet", ...ringNW }]
    },
    requiredConnections: [["entry", "south-concourse"], ["south-concourse", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "fountain-side"], ["primaryLandmarkAccess", "bookshop-door"], ["primaryLandmarkAccess", "toy-shop-door"], ["primaryLandmarkAccess", "electronics-door"], ["primaryLandmarkAccess", "cafe-door"], ["primaryLandmarkAccess", "cinema-lobby"], ["primaryLandmarkAccess", "food-court"], ["primaryLandmarkAccess", "furniture-floor"], ["furniture-floor", "ring-corner"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entrance-to-concourse", from: "entry", to: "south-concourse", waypoints: routes.toConcourse, purpose: "入口からコンコースへ" }),
      protectedRoute(c, { id: "concourse-to-atrium", from: "south-concourse", to: "primaryLandmarkAccess", waypoints: routes.toAtrium, purpose: "コンコースを噴水のアトリウムへ" }),
      protectedRoute(c, { id: "atrium-to-fountain-side", from: "primaryLandmarkAccess", to: "fountain-side", waypoints: routes.toSide, purpose: "噴水の盆の東側へ回り込む" }),
      protectedRoute(c, { id: "atrium-to-bookshop", from: "primaryLandmarkAccess", to: "bookshop-door", waypoints: routes.toBooks, purpose: "書店へ" }),
      protectedRoute(c, { id: "atrium-to-toys", from: "primaryLandmarkAccess", to: "toy-shop-door", waypoints: routes.toToys, purpose: "玩具店へ" }),
      protectedRoute(c, { id: "atrium-to-electronics", from: "primaryLandmarkAccess", to: "electronics-door", waypoints: routes.toTech, purpose: "家電店へ" }),
      protectedRoute(c, { id: "atrium-to-cafe", from: "primaryLandmarkAccess", to: "cafe-door", waypoints: routes.toCafe, purpose: "カフェへ" }),
      protectedRoute(c, { id: "atrium-to-cinema", from: "primaryLandmarkAccess", to: "cinema-lobby", waypoints: routes.toCinema, purpose: "北の映画館ロビーへ" }),
      protectedRoute(c, { id: "atrium-to-food-court", from: "primaryLandmarkAccess", to: "food-court", waypoints: routes.toCourt, purpose: "東のフードコートへ" }),
      protectedRoute(c, { id: "atrium-to-furniture", from: "primaryLandmarkAccess", to: "furniture-floor", waypoints: routes.toDept, purpose: "西の家具売場へ" }),
      protectedRoute(c, { id: "furniture-to-ring", from: "furniture-floor", to: "ring-corner", waypoints: routes.toRing, purpose: "家具売場から環状の通路の北西の角へ" })
    ],
    visualSelfQa: SELF_QA["fm28-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-01");
  return { c, scene, review, repair, routes, entry };
}

export function mallSource() {
  const { c, scene, review, entry } = designMall();
  return toSource(c, {
    canonicalId: "FM28-01",
    id: "fm28-01",
    name: "誰もいない深夜のショッピングモール",
    description: "天窓の青白い光の下で噴水だけが動いている、深夜の無人のモール。シャッターの並ぶコンコースの先に、灯りを点けたままの店がある。",
    tags: ["fixed-map-200", "fm-28", "liminal", "mall", "atrium", "fountain", "night"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
