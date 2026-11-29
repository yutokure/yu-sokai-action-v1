// FM27-06 雲の上の駅 — a small station on a cloud, and the train that is always about to leave.
//
// The player starts in the booking hall of a one-platform country station (benches, a timetable, two
// ticket gates) and walks out onto a long cream platform in a lilac evening. Along its south side stands
// the Cloud Express: a locomotive and five pastel carriages in a row, each cut open like a doll's house
// and each furnished with a different impossible thing (a library, a garden, an aquarium, a bedroom, a
// room of stars) - the train is a corridor of rooms the player can walk end to end. The rails go on
// past the last carriage across a plank-thin bridge into the sky. North of the platform a quiet cloud
// garden with a signal tower, a water tank and a second, empty track. Axis + Corridor + Reveal; the Cloud
// Express is the Primary Landmark. Medium density.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 44;
const SNOW = "surface-snow-as-wall";
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (r, g, b) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

export function designCloudStation() {
  const c = new Canvas({ width: W, height: H, seed: 2706 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- the sky: lilac at the top, rose at the horizon (bottom)
  const skyBand = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return K.sw(`sky${i}`, SNOW, tint(hex(lerp(236, 170, t), lerp(170, 160, t), lerp(200, 238, t)), 1.0, 1.35)); });
  const skyOf = y => skyBand[Math.max(0, Math.min(7, Math.floor((y / H) * 8)))];
  const cloudWall = K.sw("cloudWall", SNOW, tint("#fff8fc", 0.2, 1.4));
  const cloudWallB = K.sw("cloudWallB", SNOW, tint("#e8d8f0", 0.4, 1.25));
  // ---- ground: cloud, in three whites
  const cloudA = K.sf("cloudA", "surface-snow", tint("#f6eefc", 0.3, 1.35));
  const cloudB = K.sf("cloudB", "surface-snow", tint("#e8dcf4", 0.45, 1.25));
  const cloudC = K.sf("cloudC", "surface-snow", tint("#fdeaf0", 0.4, 1.35));
  // platform + hall
  const stone = K.sf("stone", "surface-polished-stone", tint("#f2e6cc", 0.45, 1.4));
  const stoneB = K.sf("stoneB", "surface-polished-stone", tint("#e6d8b8", 0.45, 1.3));
  const safety = K.sf("safety", "surface-concrete", tint("#ffd848", 0.9, 1.35));
  const hallFloor = K.sf("hallFloor", "surface-wood-floor", tint("#d8a870", 0.6, 1.1));
  const hallRug = K.sf("hallRug", "surface-polished-stone", tint("#c8586a", 0.7, 1.1));
  const ballast = K.sf("ballast", "surface-gravel", tint("#b8aac8", 0.4, 1.15));
  const sleeper = K.sf("sleeper", "surface-wood-floor", tint("#8a6a5a", 0.5, 0.95));
  const rail = K.cf("cargo-rail", "steel");
  const railB = K.cf("magnetic-track", "steel");
  const bridgeDeck = K.sf("bridgeDeck", "surface-wood-floor", tint("#b8a090", 0.5, 1.1));
  // building / train walls
  const hallWall = K.sw("hallWall", SNOW, tint("#fff0d0", 0.5, 1.3));
  const hallWallB = K.sw("hallWallB", SNOW, tint("#f0d8a8", 0.55, 1.2));
  const roofTile = K.sw("roofTile", SNOW, tint("#d8584a", 0.85, 1.15));
  const roofTileHi = K.sw("roofTileHi", SNOW, tint("#ec8070", 0.75, 1.25));
  const glass = K.sw("glass", SNOW, tint("#a8e0f4", 0.75, 1.3));
  const glassWarm = K.sw("glassWarm", SNOW, tint("#ffe090", 0.8, 1.5));
  const doorWood = K.sw("doorWood", SNOW, tint("#a8683c", 0.75, 1.0));
  const carTints = {
    loco: ["#5a6688", "#7a88aa", "#ffd070"], rose: ["#f4b0c4", "#fcd0dc", "#ffe090"], mint: ["#9adcc0", "#c4f0dc", "#ffe090"], lilac: ["#bca8e8", "#dccffa", "#ffe090"], butter: ["#f8e090", "#fcf0b8", "#c8e8ff"], sky: ["#98c8f4", "#c4e0fc", "#ffe090"]
  };
  const car = Object.fromEntries(Object.entries(carTints).map(([k, [a, b, w]]) => [k, { body: K.sw(`car-${k}`, SNOW, tint(a, 0.8, 1.15)), hi: K.sw(`car-${k}-hi`, SNOW, tint(b, 0.6, 1.3)), win: K.sw(`car-${k}-win`, SNOW, tint(w, 0.8, 1.45)) }]));
  const chimney = K.sw("chimney", SNOW, tint("#3a4260", 0.6, 0.8));
  const lamp = K.sw("lamp", SNOW, tint("#fff0a0", 0.8, 1.7));
  // car interiors
  const carpetRose = K.sf("carpetRose", "surface-polished-stone", tint("#e88ca4", 0.7, 1.2));
  const grassIn = K.sf("grassIn", "surface-grass", tint("#8ad068", 0.8, 1.2));
  const waterIn = K.sf("waterIn", "surface-shallow-water", tint("#68c8e8", 0.85, 1.25));
  const bedFloor = K.sf("bedFloor", "surface-wood-floor", tint("#e8c0a0", 0.5, 1.2));
  const starFloor = K.cf("probability-cloud", "indigo");
  const libraryFloor = K.sf("libraryFloor", "surface-wood-floor", tint("#b88858", 0.6, 1.0));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => skyOf(y));
  for (const [px, py, rx, ry] of [[10, 4, 6, 1.6], [34, 2, 7, 1.8], [64, 3, 8, 2], [82, 8, 4, 1.4], [4, 38, 5, 1.6], [48, 41, 8, 2], [78, 38, 6, 1.8], [24, 40, 6, 1.6]]) { c.ellipse(px, py + 0.6, rx, ry * 0.8, cloudWallB); c.ellipse(px, py, rx, ry, cloudWall); c.ellipse(px + rx * 0.4, py - ry * 0.4, rx * 0.5, ry * 0.8, cloudWall); }
  // the cloud plateau
  const plate = (x, y) => { const nx = (x + 0.5 - 44) / 41, ny = (y + 0.5 - 22) / 19.5; return nx * nx + ny * ny + (c.noise(x, y, 3.4, 2) - 0.5) * 0.3 <= 1; };
  c.paint((x, y) => plate(x, y), (x, y) => (c.noise(x, y, 3.2, 3) > 0.62 ? cloudC : c.noise(x + 9, y, 4, 2) > 0.5 ? cloudA : cloudB));
  // fluffy lip
  c.paint((x, y) => !plate(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => plate(x + dx, y + dy)), cloudWallB);

  // ---- the station building (west)
  const SB = { x0: 4, y0: 10, x1: 21, y1: 30 };
  c.rect(SB.x0, SB.y0, SB.x1, SB.y1, hallWall);
  for (let x = SB.x0; x <= SB.x1; x++) { c.set(x, SB.y0, roofTileHi); c.set(x, SB.y0 + 1, roofTile); c.set(x, SB.y0 + 2, roofTile); c.set(x, SB.y0 + 3, hallWallB); }
  c.rect(SB.x0 + 1, SB.y0 + 4, SB.x1 - 1, SB.y1 - 1, hallFloor);
  for (let x = SB.x0 + 1; x <= SB.x1 - 1; x++) c.set(x, SB.y0 + 3, x % 3 === 1 ? glass : hallWallB);
  for (let y = SB.y0 + 4; y <= SB.y1 - 1; y++) for (let x = 11; x <= 13; x++) c.set(x, y, hallRug);
  // the gates: a 5-wide opening in the east wall, a gate machine either side
  for (let y = 18; y <= 23; y++) { c.set(SB.x1, y, stone); c.set(SB.x1 - 1, y, hallFloor); }
  // front windows on the south wall and a door to the cloud forecourt
  for (let x = SB.x0 + 2; x <= SB.x1 - 2; x += 3) c.set(x, SB.y1, glassWarm);
  for (let x = 11; x <= 13; x++) c.set(x, SB.y1, hallFloor);
  c.rect(11, SB.y1 + 1, 13, SB.y1 + 3, stone);

  // ---- the platform (long, cream, with a yellow safety line on both edges)
  const PL = { x0: 22, y0: 16, x1: 80, y1: 25 };
  c.rect(PL.x0, PL.y0, PL.x1, PL.y1, stone);
  c.paint((x, y) => x >= PL.x0 && x <= PL.x1 && y >= PL.y0 && y <= PL.y1 && (x + y) % 2 === 0, stoneB);
  for (let x = PL.x0; x <= PL.x1; x++) { c.set(x, PL.y1, safety); c.set(x, PL.y0, safety); }
  // ---- tracks: north (empty) and south (the train), ballast bed, sleepers, two rails each
  const track = (y0, y1, x0, x1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, ballast); for (let x = x0; x <= x1; x++) { c.set(x, y0 + 1, rail); c.set(x, y1 - 1, rail); if (x % 2 === 0) for (let y = y0 + 2; y <= y1 - 2; y++) c.set(x, y, sleeper); } };
  track(26, 33, PL.x0 - 1, 83);        // south track (under the train)
  track(11, 15, PL.x0 - 1, 83);        // north track
  // the bridges: the rails leave the cloud on a deck of boards, east
  for (const [y0, y1] of [[11, 15], [26, 33]]) for (let y = y0; y <= y1; y++) for (let x = 79; x <= 85; x++) if (!plate(x, y)) c.set(x, y, y === y0 + 1 || y === y1 - 1 ? rail : (x % 2 ? bridgeDeck : sleeper));
  // railing on bridge decks: sky cells touching a deck cell
  const bridgeCells = [];
  for (let y = 1; y < H - 1; y++) for (let x = 79; x < W - 1; x++) { const t = c.get(x, y); if (t === bridgeDeck || t === sleeper) bridgeCells.push([x, y]); }

  // ---- the Cloud Express: locomotive (solid) + five carriages cut open as rooms
  const TR = { y0: 26, y1: 32 };
  const locoX0 = 24, locoX1 = 33;
  for (let y = TR.y0; y <= TR.y1; y++) for (let x = locoX0; x <= locoX1; x++) c.set(x, y, (y === TR.y0 || y === TR.y1) ? car.loco.hi : car.loco.body);
  for (let x = locoX0 + 1; x <= locoX1 - 1; x += 2) { c.set(x, TR.y0 + 1, car.loco.win); }
  for (const x of [locoX0 + 2, locoX0 + 3]) { c.set(x, TR.y0 - 1, chimney); }
  c.set(locoX0 + 2, TR.y0, chimney); c.set(locoX0 + 3, TR.y0, chimney);
  c.set(locoX0, TR.y1 - 2, lamp); c.set(locoX0, TR.y1 - 3, lamp);       // headlamp (west end, the train is bound for the sky... which is east; it has been waiting)
  const cars = [
    { id: "library", tone: "rose", x0: 35, floor: libraryFloor }, { id: "garden", tone: "mint", x0: 44, floor: grassIn }, { id: "aquarium", tone: "sky", x0: 53, floor: waterIn },
    { id: "bedroom", tone: "butter", x0: 62, floor: bedFloor }, { id: "stars", tone: "lilac", x0: 71, floor: starFloor }
  ];
  const CW = 8;
  for (const cr of cars) {
    const x0 = cr.x0, x1 = x0 + CW;                // car spans x0..x1 (9 wide incl. walls)
    const t = car[cr.tone];
    for (let y = TR.y0; y <= TR.y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, t.body);
    for (let x = x0; x <= x1; x++) { c.set(x, TR.y0, t.hi); c.set(x, TR.y1, t.hi); }
    for (let y = TR.y0 + 1; y <= TR.y1 - 1; y++) for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, y, cr.floor);
    for (let x = x0 + 1; x <= x1 - 1; x += 2) { c.set(x, TR.y0, t.win); c.set(x, TR.y1, t.win); }
    // doors on the platform side (two cells wide) and through the end walls
    const dm = x0 + Math.floor(CW / 2);
    c.set(dm, TR.y0, cr.floor); c.set(dm + 1, TR.y0, cr.floor);
    c.set(dm, TR.y0 - 0, cr.floor);
    cr.mid = dm;
  }
  // the connections between carriages: a 2-high opening through both end walls of each pair
  for (let k = 0; k + 1 < cars.length; k++) { const x1 = cars[k].x0 + CW; for (const y of [TR.y0 + 3, TR.y0 + 4]) { c.set(x1, y, bridgeDeck); c.set(x1 + 1, y, bridgeDeck); } }
  // the first car's west end opens onto the locomotive's tender step
  // ---- north cloud garden: a lawn of cloud, a signal tower, a water tank
  c.rect(8, 4, 18, 8, cloudB);
  c.seal(skyBand[7]);

  // ================================================================ anchors, routes
  const entry = { x: 12, y: 21 };
  const gate = near(c, 20, 20);
  const platformMid = near(c, 44, 22);
  const trainDoor = near(c, cars[2].mid, TR.y0 - 1);     // platform cell facing the aquarium car's door
  const access = near(c, cars[2].mid, 24);
  const inside = near(c, cars[2].mid, TR.y0 + 3);
  const carAnchors = cars.map(cr => ({ id: cr.id, ...near(c, cr.mid, TR.y0 + 3) }));
  const garden = near(c, 28, 8), signal = near(c, 70, 20), forecourt = near(c, 12, 34), bridgeEnd = near(c, 83, 29);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toTrain: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 3 }),
    intoTrain: routeBetween(c, [access.x, access.y], [inside.x, inside.y], { wide: 1 }),
    throughTrain: routeBetween(c, [carAnchors[0].x, carAnchors[0].y], [carAnchors[4].x, carAnchors[4].y], { wide: 1 }),
    toGarden: routeBetween(c, [platformMid.x, platformMid.y], [garden.x, garden.y], { wide: 2 }),
    toBridge: routeBetween(c, [signal.x, signal.y], [bridgeEnd.x, bridgeEnd.y], { wide: 1 }),
    toForecourt: routeBetween(c, [entry.x, entry.y], [forecourt.x, forecourt.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gate, access, inside, platformMid, garden, signal, forecourt, bridgeEnd, ...carAnchors].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  c.reserveRect(22, 18, 78, 24);

  // ================================================================ dressing
  const rows = [];
  const place = list => placeAll(c, list);
  // the booking hall: benches, a timetable board, ticket windows, a stove, luggage
  place([[o("bench", "wood"), 7, 17], [o("bench", "wood"), 7, 24], [o("bench", "wood"), 16, 26], [o("hearth", "coral"), 6, 13 + 4], [o("locker-bank", "steel"), 17, 14], [o("street-kiosk", "sky"), 15, 15], [o("bulkhead-console", "gold"), SB.x1 - 1, 17], [o("bulkhead-console", "gold"), SB.x1 - 1, 24], [o("crate-stack", "wood"), 6, 27], [o("handcart", "wood"), 9, 28], [o("stone-lantern", "gold"), 10, 26], [o("stone-lantern", "gold"), 14, 26]]);
  rows.push([D("poster", "paper"), 9, 14], [D("poster", "paper"), 12, 14], [D("signboard", "wood"), 14, 14], [D("monitor-screen", "aqua"), 10, 15], [D("newspaper", "paper"), 8, 18], [D("sack", "paper"), 7, 27], [D("cup", "paper"), 16, 25], [D("paper-crane", "milk"), 12, 24]);
  // the forecourt
  place([[o("bus-shelter", "milk"), 8, 33], [o("park-bench", "wood"), 16, 33], [o("hedge-block", "meadow"), 6, 31], [o("hedge-block", "meadow"), 18, 31]]);
  rows.push([D("street-lamp", "gold"), 10, 32], [D("street-lamp", "gold"), 14, 32], [D("mailbox", "coral"), 17, 32]);
  // the platform: lamp posts, benches, a kiosk, a luggage trolley, a signal to the east
  for (let x = 26; x <= 76; x += 8) place([[o("stone-column", "milk"), x, 17], [o("stone-lantern", "gold"), x + 4, 24]]);
  place([[o("bench", "wood"), 32, 18], [o("bench", "wood"), 56, 18], [o("bench", "wood"), 70, 18], [o("street-kiosk", "rose"), 40, 17], [o("handcart", "wood"), 62, 24], [o("signal-tower", "gold"), 79, 17], [o("vending-machine", "aqua"), 24, 17], [o("vending-machine", "rose"), 25, 17], [o("bucket" === 0 ? "x" : "barrel-stack", "wood"), 76, 24]]);
  for (let x = 28; x <= 74; x += 6) rows.push([D("floating-card", "lilac"), x, 20 + (x % 3)]);
  rows.push([D("poster", "paper"), 30, 18], [D("poster", "paper"), 50, 18], [D("sack", "paper"), 62, 23], [D("cup", "paper"), 33, 18], [D("newspaper", "paper"), 57, 19], [D("paper-crane", "milk"), 46, 20], [D("paper-crane", "milk"), 66, 22], [D("dream-star", "gold"), 52, 22], [D("dream-star", "gold"), 36, 21]);
  // the empty north track: a handcar, signal lamps, a buffer
  place([[o("improvised-workbench", "wood"), 36, 14], [o("handcart", "steel"), 48, 13], [o("traffic-barrier", "coral"), 22, 12], [o("storage-tank", "milk"), 70, 12]]);
  // the north garden
  place([[o("storage-tank", "milk"), 12, 6], [o("signal-tower", "gold"), 24, 7], [o("willow-tree", "meadow"), 36, 6], [o("broadleaf-tree", "meadow"), 60, 6], [o("hedge-block", "meadow"), 40, 8], [o("hedge-block", "meadow"), 41, 8], [o("hedge-block", "meadow"), 42, 8], [o("celestial-globe", "gold"), 52, 8], [o("park-bench", "wood"), 30, 9]]);
  for (let x = 6; x <= 80; x += 3) if (c.isFloorAt(x, 9)) rows.push([D("cloud-wisp", "milk"), x, 9 + (x % 2)]);
  rows.push([D("flower", "rose"), 20, 8], [D("daisy", "milk"), 22, 8], [D("tulip", "lilac"), 44, 9], [D("small-bush", "meadow"), 56, 9], [D("wildflower-cluster", "candy"), 64, 8]);
  // the carriages' rooms
  const mid = id => cars.find(cr => cr.id === id);
  { const x0 = mid("library").x0 + 1; for (let x = x0; x <= x0 + 6; x += 2) { c.put(o("bookshelf", "wood"), x, TR.y0 + 1); c.put(o("bookshelf", "wood"), x, TR.y1 - 1); } rows.push([D("book-stack", "paper"), x0 + 3, TR.y0 + 3], [D("scroll", "paper"), x0 + 4, TR.y0 + 4], [D("candle", "gold"), x0 + 2, TR.y0 + 3]); place([[o("round-table", "wood"), x0 + 3, TR.y0 + 3 + 1 - 1 + 0]]); }
  { const x0 = mid("garden").x0 + 1; place([[o("broadleaf-tree", "meadow"), x0 + 4, TR.y0 + 1], [o("park-bench", "wood"), x0, TR.y0 + 4], [o("hedge-block", "meadow"), x0 + 1, TR.y1 - 1]]); rows.push([D("flower", "rose"), x0 + 2, TR.y0 + 2], [D("daisy", "milk"), x0 + 6, TR.y1 - 1], [D("tulip", "coral"), x0 + 5, TR.y0 + 4], [D("lily-pad", "meadow"), x0 + 3, TR.y1 - 1]); }
  { const x0 = mid("aquarium").x0 + 1; place([[o("kelp-trunk", "teal"), x0 + 1, TR.y0 + 1], [o("giant-anemone", "rose"), x0 + 4, TR.y1 - 2], [o("coral-boulder", "coral"), x0 + 6, TR.y0 + 1], [o("kelp-trunk", "teal"), x0 + 5, TR.y1 - 1]]); rows.push([D("starfish", "coral"), x0 + 2, TR.y0 + 4], [D("seaweed", "teal"), x0 + 3, TR.y0 + 2], [D("pearl-shell", "milk"), x0 + 6, TR.y0 + 4], [D("mud-bubbles", "aqua"), x0 + 4, TR.y0 + 3]); }
  { const x0 = mid("bedroom").x0 + 1; place([[o("bed", "milk"), x0, TR.y0 + 1], [o("bed", "milk"), x0 + 2, TR.y0 + 1], [o("bed", "milk"), x0 + 4, TR.y0 + 1], [o("bed", "milk"), x0, TR.y1 - 1], [o("bed", "milk"), x0 + 2, TR.y1 - 1], [o("wardrobe", "wood"), x0 + 6, TR.y1 - 1]]); rows.push([D("blanket", "rose"), x0 + 1, TR.y0 + 2], [D("cushion", "rose"), x0 + 5, TR.y0 + 3], [D("candle", "gold"), x0 + 6, TR.y0 + 2]); }
  { const x0 = mid("stars").x0 + 1; place([[o("celestial-globe", "gold"), x0 + 3, TR.y0 + 2], [o("astrolabe", "gold"), x0 + 1, TR.y1 - 1], [o("constellation-device", "gold"), x0 + 5, TR.y1 - 1]]); for (let i = 0; i < 9; i++) rows.push([D(i % 2 ? "stardust" : "dream-star", i % 2 ? "glow" : "gold"), x0 + (i * 3) % 7, TR.y0 + 1 + (i * 2) % 5]); }
  c.ensureConnected(() => cloudWallB);
  placeDecos(c, rows);

  // ---- lights: lilac evening, warm windows, the platform lamps, the headlamp
  for (let x = 26; x <= 76; x += 8) c.light(x + 4.5, 24.5, 5.2, "#ffe4a0", 0.6);
  for (const cr of cars) { c.light(cr.x0 + 4.5, TR.y0 + 3.5, 6.4, "#fff0c8", 0.7); }
  c.light(26, TR.y0 + 3, 4, "#ffd890", 0.7); c.light(24.5, TR.y1 - 1.5, 5, "#fffbd0", 0.9);
  c.light(12, 21, 11, "#ffe8c0", 0.6); c.light(12, 33, 6, "#ffe4a0", 0.5);
  c.light(82, 29, 7, "#ffd0e8", 0.5); c.light(82, 13, 7, "#e8d0ff", 0.45); c.light(80, 17, 4, "#ffe090", 0.7);
  c.light(36, 8, 10, "#f0e0ff", 0.35); c.light(62, 8, 10, "#f0e0ff", 0.35);
  debugDump(c, "fm27-06");

  const scene = makeScene({
    id: "fm27-06-evening-above", name: "雲の上の駅 — 薄紫の夕べ",
    description: "Lilac evening light, a warm platform, cloud haze.",
    theme: "core:scene-celestial-sky",
    palette: { ...BASE_PALETTE, base: "#b8a8d8", secondary: "#e8c8e0", accent: "#ffd070", light: "#fff0c8", emissive: "#fffaf0", outline: "#4a3a6a" },
    ambientColor: "#e8d8f8", ambientIntensity: 0.74,
    fog: { mode: "low-ground", color: "#f0e0ff", opacity: 0.14, speed: 0.05, scale: 3 },
    grading: [{ type: "color-tint", color: "#d8b8f0", strength: 0.09 }, { type: "light-bloom", strength: 0.5, blur: 1.6 }, { type: "vignette", strength: 0.25 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["axis", "corridor", "reveal", "landmark-chain"], densityClass: "medium",
    themeStatement: "雲の上の小さな駅。切符売り場のホールから改札を抜けると、薄紫の夕べの中に長いクリーム色のホームが延び、その南側に雲の特急が停まっている。機関車と五両の客車は人形の家のように開かれ、図書室・庭・水族館・寝室・星の部屋と、それぞれ違う不可能な空間を端から端まで歩き通せる。線路は最後の車両の先で板の橋になって空へ続く。",
    primaryLandmark: { description: "ホームの南に停まる雲の特急（機関車と五両のパステルの客車、それぞれが異なる部屋）", cells: [[24, 24], [79, 33]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "駅舎の切符売り場ホール（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ホームの、水族館の車両の扉の前" },
      exit: { ...inside, passableRequired: true, note: "水族館の車両の中" },
      exits: [],
      secondaryLandmarks: [{ id: "gate", ...gate, note: "改札" }, ...carAnchors.map(a => ({ id: `car-${a.id}`, x: a.x, y: a.y, note: `${a.id}の車両` })), { id: "garden", ...garden, note: "北の雲の庭と信号塔" }, { id: "signal", ...signal, note: "東の信号塔" }, { id: "bridgeEnd", ...bridgeEnd, note: "空へ続く線路の橋" }, { id: "forecourt", ...forecourt, note: "駅前広場" }],
      activityZones: [{ id: "platform", ...platformMid }],
      quietZones: [{ id: "northTrack", ...near(c, 46, 13) }]
    },
    requiredConnections: [["entry", "gate"], ["gate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["car-library", "car-stars"], ["platform", "garden"], ["signal", "bridgeEnd"], ["entry", "forecourt"]],
    protectedRoutes: [
      protectedRoute(c, { id: "hall-to-gate", from: "entry", to: "gate", waypoints: routes.toGate, purpose: "切符売り場から改札へ" }),
      protectedRoute(c, { id: "gate-to-train", from: "gate", to: "primaryLandmarkAccess", waypoints: routes.toTrain, purpose: "ホームを東へ、特急の扉の前へ" }),
      protectedRoute(c, { id: "into-the-train", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.intoTrain, purpose: "扉から水族館の車両へ", narrowIntent: "車両の扉は細い道として意図" }),
      protectedRoute(c, { id: "through-the-train", from: "car-library", to: "car-stars", waypoints: routes.throughTrain, purpose: "図書室から星の部屋まで車両を歩き通す", narrowIntent: "連結部は細い道として意図" }),
      protectedRoute(c, { id: "platform-to-garden", from: "platform", to: "garden", waypoints: routes.toGarden, purpose: "ホームから北の雲の庭へ" }),
      protectedRoute(c, { id: "signal-to-bridge", from: "signal", to: "bridgeEnd", waypoints: routes.toBridge, purpose: "信号塔から線路の橋へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "hall-to-forecourt", from: "entry", to: "forecourt", waypoints: routes.toForecourt, purpose: "ホールから駅前広場へ" })
    ],
    visualSelfQa: SELF_QA["fm27-06"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, cars };
}

export function cloudStationSource() {
  const { c, scene, review, entry } = designCloudStation();
  return toSource(c, {
    canonicalId: "FM27-06", id: "fm27-06", name: "雲の上の駅",
    description: "薄紫の夕べの雲の上の駅。ホームに停まる雲の特急は、車両ごとに違う部屋になっている。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "station", "train", "clouds"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
