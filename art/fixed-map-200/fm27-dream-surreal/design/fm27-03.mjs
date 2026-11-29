// FM27-03 水没した学校 — a school to the windowsills in clear water, with the pool as the only dry place.
//
// A U-shaped school stands in an endless lake. Its floors are under a hand of green-blue water that
// ripples between the desks; kelp grows out of the lockers, lily pads float in the classrooms and loose
// pages drift along the corridors. A causeway of shallow water runs from the shore to the front gate.
// In the courtyard a bell tower rises out of the flood with its clock stopped at nine o'clock -
// the Primary Landmark - and beside it the swimming pool is bone dry, tiled and empty, with its ladder
// and nothing else: the one joke the dream allows itself. Corridor + Layered + Hub: the player wades in
// along the causeway, crosses the courtyard and the corridors link four classrooms, a library, a music
// room and a gym round a central yard. Medium density, cool and silent, light in shafts through windows.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 60;
const SNOW = "surface-snow-as-wall";

export function designFloodedSchool() {
  const c = new Canvas({ width: W, height: H, seed: 2703 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- the lake outside: deep water, with paler streaks
  const lake = K.sw("lake", "surface-deep-water-as-wall", tint("#2a8f9a", 0.95, 1.1));
  const lakeLight = K.sw("lakeLight", "surface-deep-water-as-wall", tint("#58bcc0", 0.85, 1.2));
  const lakeDeep = K.sw("lakeDeep", "surface-deep-water-as-wall", tint("#1c5f78", 1, 0.95));
  // ---- the building
  const wall = K.sw("wall", SNOW, tint("#e4eadc", 0.35, 1.2));
  const wallShade = K.sw("wallShade", SNOW, tint("#c8d4c4", 0.4, 1.05));
  const wallStain = K.sw("wallStain", SNOW, tint("#a8c8b8", 0.55, 1.05));       // the water line
  const glass = K.sw("glass", SNOW, tint("#a8e4f0", 0.75, 1.25));
  const board = K.sw("board", SNOW, tint("#3c7a5c", 0.8, 0.75));
  const boardFrame = K.sw("boardFrame", SNOW, tint("#b89868", 0.6, 0.95));
  const roofRed = K.sw("roofRed", SNOW, tint("#c8584a", 0.8, 1.05));
  const roofRedHi = K.sw("roofRedHi", SNOW, tint("#e48870", 0.7, 1.2));
  const brick = K.sw("brick", SNOW, tint("#d8a888", 0.6, 1.05));
  const brickHi = K.sw("brickHi", SNOW, tint("#ecc8a8", 0.5, 1.2));
  const clockFace = K.sw("clockFace", SNOW, tint("#fff8e0", 0.25, 1.22));
  const clockTick = K.sw("clockTick", SNOW, tint("#7a5a28", 0.8, 0.8));
  const clockHour = K.sw("clockHour", SNOW, tint("#c43030", 1.0, 1.0));
  const clockHand = K.sw("clockHand", SNOW, tint("#0e1119", 0.4, 0.32));
  const clockRim = K.sw("clockRim", SNOW, tint("#d8b050", 0.8, 1.15));
  const lockerBlue = K.sw("lockerBlue", SNOW, tint("#5a8cc8", 0.7, 1.0));
  // floors
  const waterA = K.sf("waterA", "surface-shallow-water", tint("#5fc4c2", 0.8, 1.15));
  const waterB = K.sf("waterB", "surface-shallow-water", tint("#74d2cc", 0.75, 1.25));
  const waterDeep = K.sf("waterDeep", "surface-shallow-water", tint("#3a9ab0", 0.9, 1.0));
  const wood = K.sf("wood", "surface-wood-floor", tint("#c8a272", 0.55, 1.0));
  const woodWet = K.sf("woodWet", "surface-wood-floor", tint("#7a8c80", 0.6, 0.9));
  const tileFloor = K.sf("tileFloor", "surface-concrete", tint("#cfd8d0", 0.35, 1.1));
  const causeway = K.sf("causeway", "surface-cobblestone", tint("#a8c0b4", 0.45, 1.05));
  const yardGrass = K.sf("yardGrass", "surface-grass", tint("#7ac4a0", 0.6, 1.0));
  const sand = K.sf("sand", "surface-sand", tint("#e8d8a8", 0.55, 1.15));
  const poolTile = K.cf("checker", "aqua");
  const poolTileB = K.cf("hex-grid", "aqua");
  const poolEdge = K.sf("poolEdge", "surface-concrete", tint("#f0f4f0", 0.2, 1.3));
  const courtFloor = K.sf("courtFloor", "surface-polished-stone", tint("#b8c8b8", 0.35, 1.1));
  const lineWhite = K.sf("lineWhite", "surface-concrete", tint("#fffff4", 0.1, 1.35));
  const carpet = K.sf("carpet", "surface-polished-stone", tint("#7a98c8", 0.6, 1.0));
  const stageRed = K.sf("stageRed", "surface-polished-stone", tint("#c86a6a", 0.65, 1.0));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => { const v = c.noise(x, y, 4.5, 3); return v > 0.64 ? lakeLight : v < 0.34 ? lakeDeep : lake; });
  // ---- plan
  const N = { x0: 6, y0: 6, x1: 65, y1: 21 };           // north wing: classrooms + corridor
  const WW = { x0: 6, y0: 22, x1: 20, y1: 47 };         // west wing
  const EW = { x0: 51, y0: 22, x1: 65, y1: 47 };        // east wing
  const COURT = { x0: 21, y0: 22, x1: 50, y1: 46 };
  const rectOf = r => (x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
  const inN = rectOf(N), inW = rectOf(WW), inE = rectOf(EW), inCourt = rectOf(COURT);
  // outer walls: every building cell first, then carve
  c.rect(N.x0, N.y0, N.x1, N.y1, wall); c.rect(WW.x0, WW.y0, WW.x1, WW.y1, wall); c.rect(EW.x0, EW.y0, EW.x1, EW.y1, wall);
  // courtyard + the front wall with the gate
  c.rect(COURT.x0, COURT.y0, COURT.x1, COURT.y1, courtFloor);
  c.rect(COURT.x0, COURT.y1 + 1, COURT.x1, COURT.y1 + 2, wallShade);
  c.rect(34, COURT.y1 + 1, 37, COURT.y1 + 2, causeway);
  // flood the yard: patchy shallow water over the paving, deeper near the tower
  c.paint((x, y) => inCourt(x, y) && c.noise(x, y, 4, 3) > 0.34, (x, y) => (c.noise(x + 9, y, 3, 2) > 0.58 ? waterB : waterA));
  // the causeway from the south shore
  for (let y = COURT.y1 + 1; y < H - 1; y++) for (let x = 33; x <= 38; x++) c.set(x, y, x <= 34 || x >= 37 ? waterA : ((x + y) % 2 ? causeway : waterB));
  // north wing: four classrooms (each 13 wide, 8 deep) over a corridor
  const rooms = [[7, 19], [21, 33], [37, 49], [53, 64]];
  const roomY0 = 7, roomY1 = 14;
  const corridor = { y0: 16, y1: 20 };
  for (const [x0, x1] of rooms) {
    c.rect(x0, roomY0, x1, roomY1, wood);
    c.paint((x, y) => x >= x0 && x <= x1 && y >= roomY0 && y <= roomY1 && c.noise(x + 20, y, 3.4, 3) > 0.42, (x, y) => (c.noise(x, y + 3, 2.6, 2) > 0.55 ? waterB : waterA));
    c.rect(x0, 7, x1, 7, board);                  // the blackboard wall, framed
    c.set(x0, 7, boardFrame); c.set(x1, 7, boardFrame);
    for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, 8, (x - x0) % 6 === 3 ? wallStain : wood);
    c.rect(x0, 8, x1, 8, wood);
  }
  // room dividers and the corridor wall (y = 15) with a door gap in every room
  for (const x of [20, 36, 52]) c.rect(x, roomY0, x, corridor.y0 - 1, wall);
  c.rect(N.x0, 15, N.x1, 15, wall);
  for (const [x0, x1] of rooms) { const m = Math.floor((x0 + x1) / 2); c.rect(m, 15, m + 1, 15, woodWet); }
  // corridor: flooded planks, a darker water line along the walls
  c.rect(N.x0 + 1, corridor.y0, N.x1 - 1, corridor.y1, woodWet);
  c.paint((x, y) => y >= corridor.y0 && y <= corridor.y1 && x > N.x0 && x < N.x1 && c.noise(x, y, 3, 3) > 0.3, (x, y) => (c.noise(x + 4, y, 2.4, 2) > 0.6 ? waterB : waterA));
  // west and east corridors run south along the outer walls into the wings
  c.rect(7, 21, 10, 46, woodWet); c.rect(61, 21, 64, 46, woodWet);
  c.paint((x, y) => ((x >= 7 && x <= 10) || (x >= 61 && x <= 64)) && y >= 21 && y <= 46 && c.noise(x, y, 3, 3) > 0.3, (x, y) => (c.noise(x + 4, y, 2.4, 2) > 0.6 ? waterB : waterA));
  c.rect(11, 22, 11, 46, wall); c.rect(60, 22, 60, 46, wall);
  // the wings' rooms: library + music room (west), gym (east)
  c.rect(12, 22, 19, 33, carpet); c.rect(12, 34, 19, 34, wall); c.rect(12, 35, 19, 46, stageRed);
  c.rect(52, 22, 59, 46, wood);
  // doors from the courtyard into the wings and from the courtyard into the hall
  for (const y of [27, 28, 39, 40]) c.set(20, y, woodWet);
  for (const y of [33, 34]) c.set(51, y, woodWet);
  for (let x = 33; x <= 38; x++) c.set(x, 21, woodWet);
  for (const y of [28, 29]) { c.set(11, y, woodWet); c.set(11, y + 12, woodWet); }
  for (const y of [28, 29, 38, 39]) c.set(60, y, woodWet);
  // the gym's court: white lines on the boards
  for (let x = 52; x <= 58; x++) { c.set(x, 25, lineWhite); c.set(x, 43, lineWhite); }
  for (let y = 25; y <= 43; y++) { c.set(52, y, lineWhite); c.set(58, y, lineWhite); }
  c.disc(55, 34, 3.1, lineWhite); c.disc(55, 34, 2.1, wood);
  for (let x = 52; x <= 58; x++) c.set(x, 34, lineWhite);
  c.paint((x, y) => x >= 52 && x <= 59 && y >= 22 && y <= 46 && c.noise(x + 50, y, 3.6, 3) > 0.46, (x, y) => (c.noise(x, y, 2.6, 2) > 0.58 ? waterB : waterA));
  c.paint((x, y) => x >= 12 && x <= 19 && y >= 35 && y <= 46 && c.noise(x, y + 7, 3.4, 3) > 0.5, waterA);
  c.paint((x, y) => x >= 12 && x <= 19 && y >= 22 && y <= 33 && c.noise(x + 5, y, 3.4, 3) > 0.55, waterA);
  // windows: a lit pane every third cell of the outer walls
  for (let x = N.x0 + 2; x <= N.x1 - 2; x += 3) c.set(x, N.y0, glass);
  for (let y = 24; y <= 45; y += 3) { c.set(WW.x0, y, glass); c.set(EW.x1, y, glass); }
  for (let x = 8; x <= 62; x += 3) if (c.get(x, 21) && c.isWall(c.get(x, 21))) c.set(x, 21, glass);
  // roof lip along the north: a red cap (the building's top edge is seen from the south)
  for (let x = N.x0; x <= N.x1; x++) { c.set(x, N.y0 - 1, roofRed); if (x % 2) c.set(x, N.y0 - 1, roofRedHi); }
  // ---- the dry pool in the courtyard (east side): white rim, aqua tile, a ladder
  const POOL = { x0: 40, y0: 30, x1: 48, y1: 40 };
  c.rect(POOL.x0 - 1, POOL.y0 - 1, POOL.x1 + 1, POOL.y1 + 1, poolEdge);
  for (let y = POOL.y0; y <= POOL.y1; y++) for (let x = POOL.x0; x <= POOL.x1; x++) c.set(x, y, (x + y) % 2 ? poolTile : poolTileB);
  for (let y = POOL.y0; y <= POOL.y1; y++) c.set(POOL.x0 + 4, y, lineWhite);   // lane line
  // ---- the bell tower: brick shaft, a clock face, a red roof; stands in the middle of the yard
  const TW = { x0: 30, x1: 38, y0: 26, y1: 36 };
  for (let y = TW.y0; y <= TW.y1; y++) for (let x = TW.x0; x <= TW.x1; x++) c.set(x, y, (x + y) % 5 === 0 ? brickHi : brick);
  for (let x = TW.x0; x <= TW.x1; x++) { c.set(x, TW.y0, roofRed); c.set(x, TW.y0 + 1, roofRedHi); c.set(x, TW.y0 + 2, roofRed); }
  for (let x = TW.x0; x <= TW.x1; x++) c.set(x, TW.y0 - 1, roofRed);
  // the dial: a gold rim, a cream face and twelve-o'clock / three / six / nine marks, centred in the tower shaft
  const CLX = 34, CLY = 30;
  c.disc(CLX + 0.5, CLY + 0.5, 3.7, clockRim);
  c.disc(CLX + 0.5, CLY + 0.5, 3.2, clockFace);
  for (const [dx, dy] of [[0, -3], [3, 0], [0, 3], [-3, 0]]) c.set(CLX + dx, CLY + dy, clockTick);
  // Stopped at 9:00: both hands share the hub. The long dark minute hand points up,
  // the shorter red hour hand points left. The orthogonal silhouette survives tile sampling.
  c.set(CLX, CLY, clockHand);
  for (let i = 1; i <= 3; i++) c.set(CLX, CLY - i, clockHand);
  for (let i = 1; i <= 2; i++) c.set(CLX - i, CLY, clockHour);
  // water-line stain at the tower foot, a doorway at the base
  for (let x = TW.x0; x <= TW.x1; x++) c.set(x, TW.y1, x === 34 ? waterA : wallStain);
  c.set(34, TW.y1 - 1, waterA);
  // yard strips: a garden bed of reeds along the west of the yard
  c.rect(22, 38, 29, 44, yardGrass);
  c.paint((x, y) => inCourt(x, y) && y >= 38 && x <= 29 && c.noise(x, y, 3, 2) > 0.5, waterA);
  c.seal(lakeDeep);

  // ================================================================ anchors, routes
  const entry = { x: 35, y: H - 4 };
  const access = near(c, 29, 30);             // west-side viewing point: the dial stays below the HUD at natural zoom
  const stand = near(c, 34, TW.y1 + 1);
  const hall = near(c, 36, 18);
  const classA = near(c, 13, 11), classD = near(c, 59, 11), lib = near(c, 16, 28), music = near(c, 16, 40), gym = near(c, 55, 38), pool = near(c, 44, 28), lockers = hall;
  const routes = {
    toTower: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    toHall: routeBetween(c, [access.x, access.y], [hall.x, hall.y], { wide: 2 }),
    toClassA: routeBetween(c, [hall.x, hall.y], [classA.x, classA.y], { wide: 2 }),
    toClassD: routeBetween(c, [hall.x, hall.y], [classD.x, classD.y], { wide: 2 }),
    toLib: routeBetween(c, [classA.x, classA.y], [lib.x, lib.y], { wide: 2 }),
    toMusic: routeBetween(c, [lib.x, lib.y], [music.x, music.y], { wide: 2 }),
    toGym: routeBetween(c, [classD.x, classD.y], [gym.x, gym.y], { wide: 2 }),
    toPool: routeBetween(c, [access.x, access.y], [pool.x, pool.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, stand, hall, classA, classD, lib, music, gym, pool, lockers].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const rows = [];
  const place = list => placeAll(c, list);
  // classrooms: rows of desks and chairs, a teacher's desk, a locker, kelp coming up through the floor, a lily
  const classDress = (x0, x1, id) => {
    const rowsY = [10, 12];
    for (const y of rowsY) for (let x = x0 + 2; x <= x1 - 2; x += 3) { c.put(o("low-table", "wood"), x, y); c.put(o("chair", "wood", { orientation: (id + x) % 2 ? 0 : 180 }), x + 1, y); }
    c.put(o("office-desk", "wood"), Math.floor((x0 + x1) / 2), 9);
    c.put(o("locker-bank", "aqua"), x1 - 2, 8);
    rows.push([D("book", "paper"), x0 + 3, 11], [D("floating-card", "aqua"), x0 + 6, 13], [D("floating-card", "milk"), x1 - 3, 10]);
  };
  rooms.forEach(([x0, x1], i) => classDress(x0, x1, i));
  place([[o("kelp-trunk", "teal"), 8, 14], [o("giant-lily", "meadow"), 25, 11], [o("kelp-trunk", "teal"), 34, 8], [o("giant-anemone", "rose"), 44, 12], [o("kelp-trunk", "teal"), 40, 14], [o("giant-lily", "meadow"), 57, 12], [o("coral-boulder", "coral"), 62, 8], [o("kelp-trunk", "teal"), 22, 14]]);
  // corridor: lockers along the north wall, a bench, a shoe rack, drifting papers
  for (let x = 8; x <= 62; x += 4) { if ([34, 35, 36].includes(x)) continue; c.put(o("locker-bank", "aqua"), x, 16); }
  place([[o("bench", "wood"), 15, 19], [o("bench", "wood"), 47, 19], [o("drum-stand", "coral"), 30, 19], [o("cupboard", "wood"), 56, 19]]);
  for (let x = 12; x <= 60; x += 6) rows.push([D("floating-card", "milk"), x, 18 + (x % 2)]);
  rows.push([D("seaweed", "teal"), 9, 17], [D("seaweed", "teal"), 62, 17], [D("starfish", "coral"), 28, 18], [D("shell-fossil", "paper"), 45, 18], [D("mud-bubbles", "aqua"), 33, 19], [D("mud-bubbles", "aqua"), 39, 17]);
  // library: shelves in rows, a reading table; one shelf is drifting
  for (let y = 24; y <= 31; y += 3) for (let x = 13; x <= 19; x += 2) { if (x === 15 && y === 27) continue; c.put(o("bookshelf", "wood"), x, y); }
  place([[o("round-table", "wood"), 15, 28], [o("chair", "wood"), 16, 28], [o("spellbook-pedestal", "gold"), 18, 33]]);
  rows.push([D("book-stack", "paper"), 14, 28], [D("scroll", "paper"), 17, 28], [D("levitating-page", "milk"), 16, 25], [D("levitating-page", "milk"), 13, 32], [D("candle", "gold"), 15, 29]);
  // music room: an organ (a console) and a drum, chairs in an arc, a stage
  place([[o("brass-console", "gold"), 16, 37], [o("chair", "wood"), 16, 38], [o("drum-stand", "coral"), 13, 37], [o("drum-stand", "coral"), 19, 37], [o("chair", "wood"), 14, 41], [o("chair", "wood"), 16, 42], [o("chair", "wood"), 18, 42], [o("astrolabe", "gold"), 13, 44]]);
  rows.push([D("scroll", "paper"), 17, 38], [D("floating-rune", "aqua"), 16, 40], [D("spell-trail", "aqua"), 15, 41], [D("stardust", "glow"), 17, 40]);
  // gym: hoops (kinetic mobiles), a rack, bleachers (benches)
  place([[o("kinetic-mobile", "gold"), 55, 24], [o("kinetic-mobile", "gold"), 55, 44], [o("weapon-rack", "coral"), 53, 22], [o("bench", "wood"), 59, 28], [o("bench", "wood"), 59, 40], [o("bench", "wood"), 52, 46]]);
  rows.push([D("toy-brick", "candy"), 54, 36], [D("confetti", "candy"), 56, 30], [D("dream-star", "gold"), 57, 33]);
  // courtyard: the tower's foot, the pool, a drowned tree, a bench; aquatic plants
  place([[o("willow-tree", "meadow"), 24, 26], [o("broadleaf-tree", "meadow"), 25, 33], [o("bench", "wood"), 28, 41], [o("stone-lantern", "aqua"), 32, 38], [o("stone-lantern", "aqua"), 38, 38], [o("coral-column", "coral"), 29, 31], [o("hedge-block", "meadow"), 23, 44], [o("hedge-block", "meadow"), 24, 44], [o("giant-shell", "rose"), 43, 43], [o("kelp-trunk", "teal"), 30, 39], [o("kelp-trunk", "teal"), 45, 25], [o("kelp-trunk", "teal"), 22, 23], [o("giant-lily", "meadow"), 47, 44]]);
  rows.push([D("lily-pad", "meadow"), 31, 40], [D("lily-pad", "meadow"), 39, 40], [D("water-lily", "rose"), 33, 41], [D("water-lily", "rose"), 37, 42], [D("duckweed", "meadow"), 35, 44], [D("cattail", "meadow"), 22, 40], [D("reed-clump", "meadow"), 23, 42], [D("pearl-shell", "milk"), 44, 22], [D("tide-foam", "milk"), 26, 36], [D("tide-foam", "milk"), 48, 28], [D("paper-crane", "milk"), 41, 28], [D("paper-crane", "milk"), 35, 38]);
  rows.push([D("drain-grate", "steel"), 44, 41], [D("poster", "paper"), 39, 22], [D("potted-plant", "meadow"), 29, 23]);
  // the causeway: lamps and drifting cards
  for (let y = 49; y <= H - 4; y += 3) rows.push([D("street-lamp", "gold"), 33, y], [D("street-lamp", "gold"), 38, y]);
  rows.push([D("floating-card", "milk"), 35, 52], [D("floating-card", "aqua"), 36, 55], [D("lily-pad", "meadow"), 34, 54]);
  c.ensureConnected(() => wall);
  placeDecos(c, rows);

  // ---- lights: shafts through every window, the clock lit, cold green lamps on the causeway
  for (let x = N.x0 + 2; x <= N.x1 - 2; x += 6) c.light(x + 0.5, 9, 6.2, "#d8fff4", 0.55);
  for (let y = 26; y <= 44; y += 6) { c.light(9.5, y + 0.5, 5.4, "#d8fff4", 0.5); c.light(62.5, y + 0.5, 5.4, "#d8fff4", 0.5); }
  c.light(34.5, 43, 10, "#fff0c8", 0.4);
  c.light(44, 35, 7, "#bff4ff", 0.6); c.light(36, 18.5, 9, "#d8fff4", 0.4);
  for (let y = 49; y <= H - 4; y += 3) { c.light(33.5, y + 0.5, 3.6, "#e8fff0", 0.55); c.light(38.5, y + 0.5, 3.6, "#e8fff0", 0.55); }
  c.light(16, 28, 7, "#fff0c8", 0.55); c.light(16, 40, 6, "#ffd8c8", 0.55); c.light(55, 34, 9, "#fff4d8", 0.55);
  debugDump(c, "fm27-03");

  const scene = makeScene({
    id: "fm27-03-flood-light", name: "水没した学校 — 水底の光",
    description: "Green-blue water light and long pale shafts through the windows; a slow drifting haze.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#1c5f78", secondary: "#3a9ab0", accent: "#ffe0a0", light: "#d8fff4", emissive: "#f4fff8", outline: "#0c2c3a" },
    ambientColor: "#a8e4e0", ambientIntensity: 0.62,
    fog: { mode: "layered-noise", color: "#7ad0c8", opacity: 0.16, speed: 0.04, scale: 3.2 },
    grading: [{ type: "color-tint", color: "#58c8c0", strength: 0.1 }, { type: "contrast", strength: 0.06 }, { type: "light-bloom", strength: 0.5, blur: 1.6 }, { type: "vignette", strength: 0.3 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["corridor", "layered", "hub", "landmark-chain"], densityClass: "medium",
    themeStatement: "湖の真ん中に立つコの字の校舎が床上まで水に浸かっている。教室の机の間から昆布が生え、廊下に睡蓮が浮かび、紙が漂う。堤を渡って校門から入った中庭には、九時で止まった時計塔が水から立ち、その隣で水泳プールだけが空っぽのまま乾いている。",
    primaryLandmark: { description: "中庭の水から立つ煉瓦の時計塔（九時で止まった文字盤、赤い屋根）", cells: [[30, 25], [38, 36]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "校門へ続く堤の岸辺（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "時計塔の西側の鑑賞位置（通常倍率・HUD外の文字盤）" },
      exit: { ...stand, passableRequired: true, note: "塔の戸口の前（水に浸かった足元）" },
      exits: [],
      secondaryLandmarks: [{ id: "classroom1", ...classA, note: "一組の教室（昆布が生える）" }, { id: "classroom4", ...classD, note: "四組の教室（睡蓮）" }, { id: "library", ...lib, note: "図書室" }, { id: "musicRoom", ...music, note: "音楽室（オルガン）" }, { id: "gym", ...gym, note: "体育館（コートの線）" }, { id: "dryPool", ...pool, note: "空っぽの水泳プール" }, { id: "lockers", ...lockers, note: "廊下のロッカー" }],
      activityZones: [{ id: "hallZone", ...near(c, 28, 18) }],
      quietZones: [{ id: "causeway", ...near(c, 35, 53) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "dryPool"], ["primaryLandmarkAccess", "lockers"], ["lockers", "classroom1"], ["lockers", "classroom4"], ["classroom1", "library"], ["library", "musicRoom"], ["classroom4", "gym"]],
    protectedRoutes: [
      protectedRoute(c, { id: "causeway-to-tower", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toTower, purpose: "堤を渡り校門を抜けて時計塔へ" }),
      protectedRoute(c, { id: "tower-to-hall", from: "primaryLandmarkAccess", to: "lockers", waypoints: routes.toHall, purpose: "中庭から北の廊下へ" }),
      protectedRoute(c, { id: "hall-to-classroom1", from: "lockers", to: "classroom1", waypoints: routes.toClassA, purpose: "廊下から一組の教室へ" }),
      protectedRoute(c, { id: "hall-to-classroom4", from: "lockers", to: "classroom4", waypoints: routes.toClassD, purpose: "廊下から四組の教室へ" }),
      protectedRoute(c, { id: "classroom1-to-library", from: "classroom1", to: "library", waypoints: routes.toLib, purpose: "西の廊下を南へ図書室へ" }),
      protectedRoute(c, { id: "library-to-music-room", from: "library", to: "musicRoom", waypoints: routes.toMusic, purpose: "西の廊下を南へ音楽室へ" }),
      protectedRoute(c, { id: "classroom4-to-gym", from: "classroom4", to: "gym", waypoints: routes.toGym, purpose: "東の廊下を南へ体育館へ" }),
      protectedRoute(c, { id: "tower-to-pool", from: "primaryLandmarkAccess", to: "dryPool", waypoints: routes.toPool, purpose: "中庭の東の空のプールへ" })
    ],
    visualSelfQa: SELF_QA["fm27-03"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes };
}

export function floodedSchoolSource() {
  const { c, scene, review, entry } = designFloodedSchool();
  return toSource(c, {
    canonicalId: "FM27-03", id: "fm27-03", name: "水没した学校",
    description: "湖に立つコの字の校舎が水に浸かる。中庭の止まった時計塔と、乾いたままの空っぽのプール。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "school", "flooded", "clock-tower"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
