// FM29-09 宇宙に浮かぶJRPG宿屋 — the JRPG inn adrift in space.
//
// A small rock turns slowly in a sea of stars, and on it stands exactly the inn every
// JRPG has: a common hall with a great hearth, round tables, a bar with barrels
// behind it, a corridor of three guest rooms with a bed each, a garden with a well and
// a signpost. You arrive by a glowing pier of glass from the west, in through the door;
// the hall's north door opens on a glass balcony with a telescope, and beyond the railing,
// filling the sky, there is a ringed planet. Everything outside the rock is wall — star
// field, nebula, planet — drawn to be looked at, never walked on.
// Axis + Reveal; the smallest map in the pack and its quietest.
import { PACKAGE, Canvas, blob, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 44, H = 36;
const INN = { x0: 12, y0: 11, x1: 31, y1: 26 };
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designInn() {
  const c = new Canvas({ width: W, height: H, seed: 2909 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  const GLASS = { base: "#12305a", secondary: "#2a6a9a", line: "#8ae0ff", accent: "#ffe8a0", emissive: "#e0fbff", outline: "#06142a" };
  K.pw("space", "#080b20"); K.pw("space2", "#0c1030"); K.pw("nebA", "#241a50"); K.pw("nebB", "#0e3a52"); K.pw("nebC", "#40204a");
  K.pw("star", "#e8ecff"); K.pw("starBlue", "#8ab4ff"); K.pw("starGold", "#ffe8a0");
  const PLANET = ["#1c58a8", "#2c78c8", "#4a98dc", "#78b6ea", "#c4dcf4", "#103a7c", "#3686d0"].map((color, i) => K.pw(`planet${i}`, color));
  K.pw("ring", "#f0cf8a"); K.pw("ringDark", "#9c7436"); K.pw("planetShade", "#0a2250");
  K.sf("rock", "surface-rough-rock", look("#7a6e8a", 0.6, 0.9)); K.sf("rockDark", "surface-rough-rock", look("#564c66", 0.6, 0.7)); K.sf("grass", "surface-grass", look("#58b890", 0.95, 1.05)); K.sf("grassDeep", "surface-grass", look("#3a9a78", 0.95, 0.92));
  K.sf("cobble", "surface-cobblestone", look("#b8aa98", 0.8, 1)); K.sf("cobbleDark", "surface-cobblestone", look("#8a7e6e", 0.8, 0.84)); K.sf("trail", "surface-trail", look("#d0b080", 0.9, 1));
  K.sf("wood", "surface-wood-floor", look("#c08a52", 0.9, 1)); K.sf("woodDark", "surface-wood-floor", look("#8a5a32", 0.9, 0.84)); K.sf("woodLight", "surface-wood-floor", look("#d8a470", 0.9, 1.06));
  K.pf("rug", "#a82a3a", 1.1, 0.94); K.pf("rugGold", "#e0b048", 1.1, 1.05); K.pf("rugBlue", "#2a4a98", 1.1, 0.9); K.pf("tile", "#e8dcc0", 0.6, 1.05); K.pf("tileDark", "#b8a888", 0.7, 0.9);
  K.pf("starPath", "#ffe8a0", 0.9, 1.25); K.pf("starPathBlue", "#8ae0ff", 0.8, 1.2);
  K.cf("glass", "glass-deck", GLASS); K.cf("orbital", "orbital-platform", GLASS);
  K.pw("timber", "#6a4426"); K.pw("timberLight", "#8a6038"); K.pw("plaster", "#e8d8b4"); K.pw("plasterDark", "#c8b68c"); K.pw("windowLit", "#ffe8a0"); K.pw("shutter", "#3a6a58"); K.pw("sign", "#c8503a"); K.pw("signGold", "#f0c850");
  K.pw("rail", "#8ae0ff"); K.pw("railDark", "#2a6a9a"); K.pw("hedge", "#2a7a58"); K.pw("hedgeLight", "#4aa078"); K.pw("mask", "#080b20");

  const mat = (body, surface, extra = {}) => ({ body, surface, trim: "#3a2616", metal: "#e8c458", fabric: surface, emissive: "#ffe8b0", outline: "#1e140c", ...extra });
  K.o("bed", "bed", mat("#a8784a", "#e8d8c0", { fabric: "#c8503a" })); K.o("bedBlue", "bed", mat("#a8784a", "#e8d8c0", { fabric: "#3a6ac0" })); K.o("wardrobe", "wardrobe", mat("#8a5a3a", "#c08a5a"));
  K.o("shelf", "bookshelf", mat("#7a5636", "#a8784a")); K.o("cupboard", "cupboard", mat("#8a5a3a", "#c08a5a")); K.o("hearth", "hearth", mat("#7a6a58", "#b4a48c", { emissive: "#ffb060" })); K.o("round", "round-table", mat("#a8784a", "#d0a070"));
  K.o("chair", "chair", mat("#8a5a3a", "#c08a5a")); K.o("bar", "long-table", mat("#7a5636", "#b88a58")); K.o("banquet", "banquet-table", mat("#a8784a", "#d0a070")); K.o("barrel", "barrel-stack", mat("#8a5a3a", "#c08a5a")); K.o("crate", "crate-stack", mat("#8a5a3a", "#c08a5a"));
  K.o("bench", "bench", mat("#8a5a3a", "#c08a5a")); K.o("teaStand", "tea-stand", mat("#a8784a", "#e8d8c0")); K.o("well", "well", mat("#8a8a98", "#c0c0cc")); K.o("lantern", "stone-lantern", mat("#c8b488", "#f0e4c0", { emissive: "#ffd890" }));
  K.o("globe", "celestial-globe", mat("#2a4a98", "#58a0e0", { metal: "#e8c458", emissive: "#a8e0ff" })); K.o("astrolabe", "astrolabe", mat("#c8962c", "#f0c850", { emissive: "#fff0b0" })); K.o("constellation", "constellation-device", mat("#2a4a98", "#58a0e0", { emissive: "#fff0b0" }));
  K.o("tree", "broadleaf-tree"); K.o("rock", "desert-rock-spire", { body: "#7a6e8a", surface: "#a89cb8", trim: "#3a3248", emissive: "#d8c8ff", outline: "#14101e" }); K.o("crystal", "crystal-cluster", { body: "#6aa8e8", surface: "#b8e0ff", trim: "#2a4a78", emissive: "#e0fbff", outline: "#0a1428" });
  K.o("airlock", "airlock-frame", { body: "#7a8aa8", surface: "#b4c4e0", trim: "#2a3a58", metal: "#c8d8f0", emissive: "#8ae0ff", outline: "#0a1428" }); K.o("cargo", "cargo-container", { body: "#c8503a", surface: "#f0a090", trim: "#4a2018", metal: "#c8d8f0", emissive: "#ffe8b0", outline: "#1e0e0a" });
  K.o("armor", "armor-stand", mat("#9a9aa8", "#c8c8d4")); K.o("rack", "weapon-rack", mat("#7a5a3a", "#a88858")); K.o("sofa", "sofa", mat("#a82a3a", "#d85a6a"));

  K.d("candle", "candle"); K.d("candles", "candle-cluster"); K.d("book", "book"); K.d("scroll", "scroll"); K.d("dish", "dish-set"); K.d("cup", "cup"); K.d("bottle", "bottle"); K.d("bread", "bread-tray"); K.d("food", "food-basket");
  K.d("rug", "rug"); K.d("cushion", "cushion"); K.d("blanket", "blanket"); K.d("plant", "potted-plant"); K.d("herb", "potted-herb"); K.d("sign", "signboard"); K.d("hanging", "hanging-lantern"); K.d("firewood", "firewood"); K.d("broom", "broom"); K.d("bucket", "bucket"); K.d("basket", "basket");
  K.d("stardust", "stardust"); K.d("starMap", "star-map"); K.d("rune", "floating-rune"); K.d("moon", "moon-symbol"); K.d("cloud", "cloud-wisp"); K.d("constellation", "constellation-mark"); K.d("gravity", "gravity-arrows"); K.d("lights", "control-lights"); K.d("aurora", "aurora-ribbon");
  K.d("tuft", "grass-tuft"); K.d("flower", "flower"); K.d("daisy", "daisy"); K.d("fern", "fern"); K.d("pebble", "pebble-cluster"); K.d("moss", "moss-patch"); K.d("potted", "potted-plant"); K.d("crest", "crest-plaque"); K.d("banner", "banner");

  // ================================================================ terrain: the sky first
  c.fillAll("space");
  c.paint((x, y) => c.noise(x, y, 9, 3) > 0.6, "space2");
  c.paint((x, y) => c.noise(x + 20, y + 3, 7, 3) > 0.68, "nebA");
  c.paint((x, y) => c.noise(x + 40, y + 9, 8, 3) > 0.7, "nebB");
  c.paint((x, y) => c.noise(x + 5, y + 31, 6, 3) > 0.76, "nebC");
  c.paint((x, y) => hash2(x, y, 5) > 0.955, (x, y) => (hash2(x, y, 6) > 0.7 ? "starGold" : hash2(x, y, 7) > 0.5 ? "starBlue" : "star"));
  // the ringed planet, composed for the balcony: its stand cell is (26, 8) beside the telescope and the camera there covers x 13..40, y 1..16, so the planet
  // (centre 32, 5, radius 4.2) and its ring (semi-axes 6.6 and 1.7, sloping down to the right) lie inside that frame, in the upper right, clear of the HUD card (top left) and with the ring's right tip below the minimap (top right),
  // above the glass of the balcony and the lamps of the hall. A lit limb to the north-west, a night side to the south-east, bands of blue and white;
  // the ring passes behind the planet in its upper half and in front of it in its lower half.
  const PCX = 32, PCY = 5, PR = 4.2, TILT = 0.2;
  const ringV = (x, y) => { const px = x + 0.5 - PCX, py = y + 0.5 - PCY; return { u: px * Math.cos(TILT) + py * Math.sin(TILT), v: -px * Math.sin(TILT) + py * Math.cos(TILT) }; };
  const ringAt = (x, y) => { const { u, v } = ringV(x, y); const q = (u / 6.6) ** 2 + (v / 1.7) ** 2; return q <= 1 && q >= 0.42 ? q : null; };
  const onPlanet = (x, y) => Math.hypot(x + 0.5 - PCX, y + 0.5 - PCY) <= PR;
  const ringTone = (x, y) => (Math.floor(ringAt(x, y) * 7) % 2 ? "ring" : "ringDark");
  c.paint((x, y) => ringAt(x, y) !== null && ringV(x, y).v < 0 && !onPlanet(x, y), ringTone);                       // the far half of the ring
  c.paint(onPlanet, (x, y) => {
    const dx = (x + 0.5 - PCX) / PR, dy = (y + 0.5 - PCY) / PR, d = Math.hypot(dx, dy), lit = -(dx * 0.62 + dy * 0.78);
    if (d > 0.84) return lit > -0.15 ? "planet3" : "planet5";
    if (lit < -0.42) return "planetShade";
    if (lit > 0.6) return "planet4";
    return `planet${[1, 1, 3, 0, 4, 2, 2, 0, 6][((Math.floor((dy + 1) * 4.2 + Math.sin(dx * 2.4) * 0.6)) % 9 + 9) % 9]}`;
  });
  c.paint((x, y) => ringAt(x, y) !== null && ringV(x, y).v >= 0, ringTone);                                          // the near half of the ring, in front of the planet
  c.paint((x, y) => Math.hypot(x + 0.5 - 14.5, y + 0.5 - 2.5) <= 1.1, "planet4"); c.paint((x, y) => Math.hypot(x + 0.5 - 12.5, y + 0.5 - 3.5) <= 0.9, "planet3");      // two small moons

  // --- the rock: an organic blob with a grassy top and a cobbled yard
  blob(c, 22, 20, 18.5, 12.5, "rock", { seed: 9, rough: 0.2, scale: 4 });
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x + 3, y, 3, 2) > 0.62, "rockDark");
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x, y + 7, 4, 2) > 0.5 && (y > 26 || y < 10 || x < 11 || x > 32), "grass");
  c.paint((x, y) => c.isFloorAt(x, y) && c.get(x, y) === c.tok("grass") && c.noise(x + 9, y, 3, 2) > 0.65, "grassDeep");
  // --- the pier of glass, west: a star road to the door
  box(1, 19, 11, 21, (x, y) => c.set(x, y, "glass"));
  box(1, 20, 11, 20, (x, y) => c.set(x, y, x % 2 ? "starPath" : "starPathBlue"));
  box(1, 18, 11, 18, (x, y) => c.set(x, y, "rail")); box(1, 22, 11, 22, (x, y) => c.set(x, y, "rail"));
  for (let x = 2; x <= 10; x += 4) { c.set(x, 18, "railDark"); c.set(x, 22, "railDark"); }
  c.stroke([[12, 20], [10, 20]], 1.4, "cobble");
  // the yard in front and round the inn
  c.paint((x, y) => c.isFloorAt(x, y) && x >= 9 && x <= 33 && y >= 7 && y <= 31, (x, y) => ((x + y) % 5 === 0 ? "cobbleDark" : "cobble"));
  // --- THE INN: timber and plaster outside; the hall in warm wood, the corridor, three rooms
  box(INN.x0, INN.y0, INN.x1, INN.y1, (x, y) => c.set(x, y, (x + y) % 3 === 0 ? "timber" : "plaster"));
  box(INN.x0 + 1, INN.y0 + 1, 22, INN.y1 - 1, (x, y) => c.set(x, y, (x + y) % 2 ? "wood" : "woodLight"));          // the hall: x 13..22
  box(23, INN.y0 + 1, 24, INN.y1 - 1, (x, y) => c.set(x, y, "tile"));                                              // the corridor
  box(23, INN.y0 + 1, 24, INN.y1 - 1, (x, y) => { if ((x + y) % 2) c.set(x, y, "tileDark"); });
  for (const [y0, y1] of [[12, 15], [17, 20], [22, 25]]) { box(26, y0, 30, y1, (x, y) => c.set(x, y, (x + y) % 2 ? "woodDark" : "wood")); box(25, y0, 25, y1, (x, y) => c.set(x, y, y === (y0 + y1 >> 1) ? "tile" : "timber")); }
  box(25, 16, 30, 16, (x, y) => c.set(x, y, "timber")); box(25, 21, 30, 21, (x, y) => c.set(x, y, "timber"));
  // windows (lit) on the walls, the great rug and the bar
  for (const x of [15, 18, 21]) { c.set(x, INN.y0, "windowLit"); c.set(x, INN.y1, "windowLit"); }
  for (const y of [13, 24]) c.set(INN.x1, y, "windowLit");
  box(15, 17, 20, 22, (x, y) => c.set(x, y, "rug")); box(16, 18, 19, 21, (x, y) => c.set(x, y, "rugBlue")); box(17, 19, 18, 20, (x, y) => c.set(x, y, "rugGold"));
  // doors: the front door (west) onto the pier, the north door onto the balcony, the south door onto the garden
  box(INN.x0, 19, INN.x0, 21, (x, y) => c.set(x, y, "cobble")); box(20, INN.y0, 21, INN.y0, (x, y) => c.set(x, y, "cobble")); box(18, INN.y1, 19, INN.y1, (x, y) => c.set(x, y, "cobble"));
  // the balcony: a glass terrace on the north, with a railing, looking at the planet
  box(15, 6, 28, 10, (x, y) => c.set(x, y, "glass")); box(15, 6, 28, 6, (x, y) => c.set(x, y, "rail")); box(15, 6, 15, 10, (x, y) => c.set(x, y, "rail")); box(28, 6, 28, 10, (x, y) => c.set(x, y, "rail"));
  box(16, 7, 27, 9, (x, y) => c.set(x, y, (x + y) % 2 ? "glass" : "orbital"));
  box(19, 10, 22, 10, (x, y) => c.set(x, y, "cobble"));
  for (let x = 16; x <= 27; x += 4) c.set(x, 6, "railDark");
  // --- the garden: a hedge line, a well, a signpost
  box(10, 28, 32, 28, (x, y) => { if (c.isFloorAt(x, y) && (x < 17 || x > 20)) c.set(x, y, hash2(x, y, 2) > 0.5 ? "hedge" : "hedgeLight"); });
  box(18, 26, 19, 31, (x, y) => { if (c.isFloorAt(x, y) || y <= 28) c.set(x, y, "cobble"); });
  c.seal("mask");
  // everything outside the rock is wall: pier ends at the map edge where the border is the sky
  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["hearth", 17, 12], ["round", 15, 14], ["round", 21, 14], ["round", 15, 24], ["round", 21, 24]], { snap: 0 });
  placeAll(c, [["globe", 25, 8], ["astrolabe", 24, 9], ["constellation", 17, 8]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 2, 20), pier = near(c, 8, 20), door = near(c, 13, 20), hall = near(c, 19, 19), access = near(c, 19, 16), balcony = near(c, 21, 9), exit = near(c, 26, 8);
  const corridor = near(c, 23, 19), roomB = near(c, 27, 14), roomC = near(c, 27, 23), garden = near(c, 19, 30), well = near(c, 14, 31), rockEdge = near(c, 6, 28);
  const routes = {
    toPier: routeBetween(c, [entry.x, entry.y], [pier.x, pier.y], { wide: 2 }),
    toDoor: routeBetween(c, [pier.x, pier.y], [door.x, door.y], { wide: 2 }),
    toHall: routeBetween(c, [door.x, door.y], [hall.x, hall.y], { wide: 3 }),
    toHearth: routeBetween(c, [hall.x, hall.y], [access.x, access.y], { wide: 3 }),
    toBalcony: routeBetween(c, [access.x, access.y], [balcony.x, balcony.y], { wide: 2 }),
    toTelescope: routeBetween(c, [balcony.x, balcony.y], [exit.x, exit.y], { wide: 1 }),
    toCorridor: routeBetween(c, [hall.x, hall.y], [corridor.x, corridor.y], { wide: 2 }),
    toRoomB: routeBetween(c, [corridor.x, corridor.y], [roomB.x, roomB.y], { wide: 1 }),
    toRoomC: routeBetween(c, [corridor.x, corridor.y], [roomC.x, roomC.y], { wide: 1 }),
    toGarden: routeBetween(c, [hall.x, hall.y], [garden.x, garden.y], { wide: 2 }),
    toWell: routeBetween(c, [garden.x, garden.y], [well.x, well.y], { wide: 2 }),
    toRock: routeBetween(c, [well.x, well.y], [rockEdge.x, rockEdge.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);
  c.reserve([entry, pier, door, hall, access, balcony, exit, corridor, roomB, roomC, garden, well, rockEdge].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // hall: bar and barrels in the south-west corner, shelves on the north-east, armour by the door, chairs round the tables
  placeAll(c, [["bar", 14, 23], ["barrel", 13, 24], ["barrel", 14, 25], ["crate", 16, 25], ["cupboard", 21, 25], ["shelf", 22, 12], ["shelf", 20, 12], ["armor", 13, 19], ["armor", 13, 21], ["chair", 15, 15], ["chair", 21, 15], ["chair", 14, 14], ["chair", 22, 14], ["teaStand", 22, 18], ["sofa", 22, 21]], { snap: 1 });
  // guest rooms: a bed, a wardrobe, a shelf, a lantern each
  placeAll(c, [["bed", 28, 13], ["wardrobe", 30, 12], ["bedBlue", 28, 18], ["shelf", 30, 17], ["bed", 28, 23], ["wardrobe", 30, 22], ["chair", 26, 13], ["chair", 26, 24]], { snap: 1 });
  // outside: lanterns by the door and on the pier, a well, benches, a tree, the sign, floating rocks in the sky, a cargo box on the pier
  placeAll(c, [["lantern", 11, 17], ["lantern", 11, 23], ["lantern", 17, 27], ["lantern", 20, 27], ["well", 14, 30], ["bench", 24, 29], ["tree", 28, 30], ["tree", 10, 25], ["tree", 33, 22], ["tree", 9, 14], ["cargo", 4, 16], ["airlock", 3, 22], ["bench", 17, 9], ["bench", 26, 9]], { snap: 1 });
  for (const [x, y, name] of [[40, 22, "rock"], [41, 31, "crystal"], [38, 28, "rock"], [4, 4, "crystal"], [2, 9, "rock"], [8, 2, "rock"], [43 - 2, 14, "crystal"], [12, 33, "rock"]]) { c.set(x, y, "rock"); c.put(name, x, y); }
  placeDecos(c, [["sign", 11, 19], ["hanging", 12, 18], ["hanging", 12, 22], ["candles", 15, 16], ["candles", 21, 16], ["candles", 20, 24], ["dish", 14, 22], ["cup", 15, 22], ["bottle", 16, 22], ["bread", 17, 24], ["food", 18, 24], ["firewood", 16, 13], ["firewood", 18, 13], ["book", 21, 13], ["scroll", 20, 13], ["blanket", 27, 13], ["cushion", 29, 13], ["blanket", 27, 18], ["blanket", 27, 23], ["plant", 13, 12], ["herb", 22, 24], ["broom", 14, 20], ["bucket", 14, 12], ["starMap", 24, 8], ["rune", 20, 8], ["stardust", 17, 8], ["stardust", 25, 8], ["moon", 22, 7], ["gravity", 19, 7], ["lights", 23, 7]]);
  c.scatterDeco(["stardust", "constellation", "rune"], { region: (x, y) => c.isFloorAt(x, y) && x < 12 && y > 16 && y < 24, count: 8, spacing: 2.4 });
  c.scatterDeco(["tuft", "flower", "daisy", "fern", "moss", "pebble"], { region: (x, y) => c.isFloorAt(x, y) && (c.get(x, y) === c.tok("grass") || c.get(x, y) === c.tok("grassDeep") || c.get(x, y) === c.tok("rock")), count: 40, spacing: 2 });
  c.scatterDeco(["stardust"], { region: (x, y) => c.isFloorAt(x, y) && (c.get(x, y) === c.tok("cobble") || c.get(x, y) === c.tok("rock")), count: 6, spacing: 4 });

  const repair = c.ensureConnected(() => "space");

  // ================================================================ lights
  c.light(17.5, 12.5, 7, "#ffb060", 0.6, { flicker: 0.1 });                               // the hearth
  c.light(18.5, 19.5, 9, "#ffd890", 0.45);                                                 // the hall
  for (const [x, y] of [[13, 17], [13, 23], [17, 27], [20, 27]]) c.light(x + 0.5, y + 0.5, 5, "#ffd890", 0.4, { flicker: 0.06 });
  for (const [x, y] of [[28, 14], [28, 19], [28, 24]]) c.light(x + 0.5, y + 0.5, 5, "#ffe0b0", 0.35);
  c.light(21.5, 8.5, 9, "#8ac8ff", 0.5);                                                   // the balcony in planet light
  c.light(32.5, 5.5, 8, "#9ac8ff", 0.28);                                                 // the planet lights its own side of the sky
  c.light(6.5, 20.5, 9, "#ffe8a0", 0.55);                                                  // the star road
  c.light(2.5, 20.5, 5, "#8ae0ff", 0.5);

  const scene = makeScene({
    id: "fm29-09-starlight-inn",
    name: "宙の宿屋 — 星明かりと暖炉",
    description: "Deep-blue starlight outside, a warm firelit amber inside; a small bloom on the lamps and nothing else.",
    theme: "core:scene-celestial-sky",
    palette: { base: "#080b20", secondary: "#241a50", line: "#8ae0ff", accent: "#ffe8a0", emissive: "#ffe8b0", outline: "#06142a", body: "#a8784a", surface: "#d0a070", trim: "#3a2616", metal: "#e8c458", fabric: "#3a6ac0", detail: "#e8d8b4", panel: "#2a6a9a", light: "#ffd890", leaf: "#58b890" },
    ambientColor: "#b8c8ff",
    ambientIntensity: 0.82,
    grading: [{ type: "color-tint", color: "#ffd8a0", strength: 0.06 }, { type: "light-bloom", strength: 0.32, blur: 1.6 }, { type: "vignette", strength: 0.1 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["axis", "reveal"],
    densityClass: "medium",
    themeStatement: "宇宙に浮かぶ小さな岩の上の、JRPGによくある宿屋。暖炉と丸テーブルの食堂、バーカウンターと樽、三つの客室、庭の井戸。ガラスの桟橋の星の道を東へ歩いて扉を入ると、食堂の北の扉は輪のある惑星に面したガラスのバルコニーに通じる。岩の外はすべて壁として描かれた星空と星雲と惑星。",
    primaryLandmark: { description: "宿屋の食堂の大きな暖炉と丸テーブル、北の扉の先の輪のある惑星に面したガラスのバルコニーと望遠鏡の天球儀", cells: [[INN.x0, 6], [INN.x1, INN.y1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西のガラスの桟橋の端、星の道の始まり" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "食堂の暖炉の前の絨毯" },
      exit: { ...exit, passableRequired: true, note: "バルコニーの望遠鏡の前、惑星を見上げる" },
      exits: [],
      secondaryLandmarks: [{ id: "pier", ...pier, note: "星の道の桟橋" }, { id: "frontDoor", ...door, note: "宿屋の正面の扉" }, { id: "hall", ...hall, note: "食堂の絨毯" }, { id: "balcony", ...balcony, note: "北のガラスのバルコニー" }, { id: "corridor", ...corridor, note: "客室への廊下" }, { id: "roomNorth", ...roomB, note: "北の客室" }, { id: "roomSouth", ...roomC, note: "南の客室" }, { id: "garden", ...garden, note: "南の庭" }, { id: "well", ...well, note: "庭の井戸" }],
      activityZones: [{ id: "tables", ...near(c, 21, 17) }],
      quietZones: [{ id: "rockEdge", ...rockEdge }]
    },
    requiredConnections: [["entry", "pier"], ["pier", "frontDoor"], ["frontDoor", "hall"], ["hall", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "balcony"], ["balcony", "exit"], ["hall", "corridor"], ["corridor", "roomNorth"], ["corridor", "roomSouth"], ["hall", "garden"], ["garden", "well"], ["well", "rockEdge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "pier-walk", from: "entry", to: "pier", waypoints: routes.toPier, purpose: "星の道を東へ桟橋の中ほどまで" }),
      protectedRoute(c, { id: "pier-to-door", from: "pier", to: "frontDoor", waypoints: routes.toDoor, purpose: "桟橋の先から宿屋の正面の扉へ" }),
      protectedRoute(c, { id: "door-to-hall", from: "frontDoor", to: "hall", waypoints: routes.toHall, purpose: "扉から食堂の絨毯へ" }),
      protectedRoute(c, { id: "hall-to-hearth", from: "hall", to: "primaryLandmarkAccess", waypoints: routes.toHearth, purpose: "絨毯から暖炉の前へ" }),
      protectedRoute(c, { id: "hearth-to-balcony", from: "primaryLandmarkAccess", to: "balcony", waypoints: routes.toBalcony, purpose: "北の扉を抜けてガラスのバルコニーへ" }),
      protectedRoute(c, { id: "balcony-to-telescope", from: "balcony", to: "exit", waypoints: routes.toTelescope, purpose: "バルコニーの望遠鏡の前へ", narrowIntent: "バルコニーの手すり際の細い通路" }),
      protectedRoute(c, { id: "hall-to-corridor", from: "hall", to: "corridor", waypoints: routes.toCorridor, purpose: "食堂から客室の廊下へ" }),
      protectedRoute(c, { id: "corridor-to-north-room", from: "corridor", to: "roomNorth", waypoints: routes.toRoomB, purpose: "廊下から北の客室へ", narrowIntent: "客室の戸口は1マス" }),
      protectedRoute(c, { id: "corridor-to-south-room", from: "corridor", to: "roomSouth", waypoints: routes.toRoomC, purpose: "廊下から南の客室へ", narrowIntent: "客室の戸口は1マス" }),
      protectedRoute(c, { id: "hall-to-garden", from: "hall", to: "garden", waypoints: routes.toGarden, purpose: "食堂の南の扉から庭へ" }),
      protectedRoute(c, { id: "garden-to-well", from: "garden", to: "well", waypoints: routes.toWell, purpose: "庭から井戸のそばへ" }),
      protectedRoute(c, { id: "well-to-rock-edge", from: "well", to: "rockEdge", waypoints: routes.toRock, purpose: "岩の縁の静かな場所へ" })
    ],
    visualSelfQa: SELF_QA["fm29-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-09");
  return { c, scene, review, repair, routes };
}

export function innSource() {
  const { c, scene, review } = designInn();
  return toSource(c, {
    canonicalId: "FM29-09",
    id: "fm29-09",
    name: "宇宙に浮かぶJRPG宿屋",
    description: "宇宙に浮かぶ小さな岩の上の宿屋。暖炉と丸テーブルの食堂、三つの客室、庭の井戸。北のバルコニーからは輪のある惑星が見える。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "jrpg-inn", "space", "axis", "reveal", "cozy"],
    visualScene: scene.id,
    audioScene: "fantasy-celestial:audio-pilgrim-road",
    package: PACKAGE,
    scene,
    review
  });
}
