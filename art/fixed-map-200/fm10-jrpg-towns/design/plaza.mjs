// FM10-01 城下町の中央広場 — the royal castle-town's festival plaza (L, 64x48).
//
// A circular plaza of concentric paving rings with a statue-in-the-pond
// fountain at its centre. A royal brick road runs as an axis from the town gate
// in the south, through the plaza, to the castle gate in the north; a street
// crosses it east-west. Church (NW), adventurers' guild (NE), shop row (SW) and
// tavern with terrace (SE) face the ring; a ring of festival stalls, benches and
// planters fills the paving. Bright late-afternoon festival light.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 64, H = 48;
const CX = 32.5, CY = 25.5;
const dist = (x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY);
const polar = (r, deg) => [CX + r * Math.cos(deg * Math.PI / 180), CY + r * Math.sin(deg * Math.PI / 180)];

export function designPlaza() {
  const c = new Town({ width: W, height: H, seed: 1001 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

  // ------------------------------------------------------------- ground
  const ground = (x, y) => {
    const d = dist(x, y);
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return "wStoneDark";
    if (y <= 5) {
      if (inR(x, y, 29, 2, 35, 5)) return x >= 31 && x <= 33 ? "brickWarm" : "cobbleWarm";
      return inR(x, y, 23, 0, 28, 8) || inR(x, y, 36, 0, 41, 8) ? "wStoneDark" : "wStoneWarm";
    }
    if (inR(x, y, 23, 6, 28, 8) || inR(x, y, 36, 6, 41, 8)) return "wStoneDark";
    if (y >= 43) {
      if (inR(x, y, 29, 43, 35, 46)) return x >= 31 && x <= 33 ? "brickWarm" : "cobbleWarm";
      return "wStoneWarm";
    }
    if (inR(x, y, 24, 40, 28, 42) || inR(x, y, 36, 40, 40, 42)) return "wStoneDark";
    if (x <= 3 || x >= 60) {
      if (y >= 22 && y <= 28) return "cobbleWarm";
      return y >= 19 && y <= 31 ? "wStoneDark" : "wStoneWarm";
    }
    if (d < 3.7) return "wShallowWall";
    if (d < 4.9) return "wStoneWarm";
    const onRoyal = x >= 31 && x <= 33;
    if (d < 7.9) {
      if (onRoyal) return "brickWarm";
      return Math.abs(y + 0.5 - CY) < 0.8 ? "stoneWarm" : "flag";
    }
    if (d < 13.6) {
      if (onRoyal) return "brickWarm";
      if (d < 8.6) return "brickDark";
      if (d < 12.9) return c.noise(x, y, 3, 1) > 0.66 ? "cobbleWarm" : "pavedWarm";
      return "brickDark";
    }
    if (onRoyal && y >= 6 && y <= 42) return "brickWarm";
    if (x >= 29 && x <= 35) return "cobbleWarm";
    if (y >= 22 && y <= 28) {
      if (y === 22 || y === 28) return "brickDark";                                 // curbs
      return y >= 24 && y <= 26 ? (c.noise(x, y, 2.5, 1) > 0.6 ? "cobbleWarm" : "pavedWarm") : "cobbleWarm";
    }
    if (y === 21 || y === 29) return "cobbleCool";
    return c.noise(x + 30, y, 4, 2) > 0.7 ? "meadow" : "grassLush";
  };
  c.paint(() => true, ground);
  c.set(32, 25, "flag");

  // ------------------------------------------------------------- buildings
  // Church of Dawn (NW): nave + transept + bell tower; doors onto the west street.
  c.hull([[9, 8, 15, 20], [5, 12, 19, 16], [5, 8, 8, 11]], { wall: "wStone", floor: "stoneDark", doors: [[11, 21], [12, 21], [13, 21]], doorFloor: "flag" });
  c.rect(11, 9, 13, 20, "carpetRed"); c.rect(11, 12, 13, 16, "carpetRed");
  c.rect(10, 8, 14, 8, "flag");
  c.rect(6, 9, 7, 10, "stoneMoss");
  // Adventurers' guild hall (NE): a hall with a round gatehouse tower to the north.
  c.hull([[41, 10, 58, 19], { disc: [49.5, 10.5, 4.6] }], { wall: "wBrickWarm", floor: "woodHall", doors: [[49, 20], [50, 20]], doorFloor: "stoneWarm" });
  c.rect(49, 10, 50, 19, "rugRed");
  c.rect(52, 13, 57, 18, "woodWorn");
  c.paint((x, y) => y <= 10 && Math.hypot(x + 0.5 - 49.5, y + 0.5 - 10.5) <= 3.2, "rugGold");
  // Shop row (SW): bakery and item shop; solid houses behind.
  c.hull([[5, 31, 12, 36]], { wall: "wPlasterWhite", floor: "woodPale", doors: [[8, 30], [9, 30]], doorFloor: "stoneWarm" });
  c.hull([[17, 31, 22, 36]], { wall: "wPlasterBlue", floor: "woodPale", doors: [[19, 30], [20, 30]], doorFloor: "stoneWarm" });
  c.rect(5, 39, 11, 42, "wBrickRed"); c.rect(17, 39, 24, 42, "wWoodRed");
  c.rect(14, 38, 15, 42, "dirt");
  // Tavern with a terrace (SE) and two houses beside the avenue.
  c.hull([[41, 31, 54, 36], [50, 37, 57, 38]], { wall: "wWoodDark", floor: "woodHall", doors: [[47, 30], [48, 30]], doorFloor: "stoneWarm" });
  c.rect(41, 39, 55, 42, "woodPale");
  c.rect(56, 30, 59, 42, "cobbleCool");
  c.rect(37, 31, 39, 36, "wPlasterWhite"); c.rect(37, 38, 39, 39, "wPlaster");
  c.rect(36, 37, 39, 37, "cobbleCool");
  // Tree pits along the royal road (grass under each tree).
  const treeSpots = [];
  for (const y of [9, 13, 17]) { treeSpots.push([29, y], [34, y]); }
  for (const y of [32, 36]) { treeSpots.push([29, y], [34, y]); }
  for (const [x, y] of treeSpots) c.rect(x, y, x + 1, y + 1, "grassLush");
  const planters = [45, 135, 225, 315].map(deg => polar(11.6, deg).map(Math.round));
  for (const [x, y] of planters) c.disc(x + 0.5, y + 0.5, 2.2, "grassLush");

  // ------------------------------------------------------------- reserve
  c.reserveRect(31, 6, 33, 20); c.reserveRect(31, 30, 33, 45);   // the royal road
  c.reserveRect(31, 3, 33, 6);                // the gate yard carpet
  c.reserveRect(2, 24, 18, 26);               // west street spine
  c.reserveRect(47, 24, 61, 26);              // east street spine
  c.reserveRect(11, 20, 13, 22);              // church doors
  c.reserveRect(49, 19, 50, 23);              // guild doors
  c.reserveRect(8, 29, 9, 29); c.reserveRect(19, 29, 20, 29); c.reserveRect(47, 29, 48, 29);
  c.reserveRect(49, 11, 50, 19);              // guild carpet
  c.reserveRect(11, 10, 13, 20);              // church aisle
  c.reserveRect(14, 29, 15, 42);              // alley
  c.reserveRect(56, 29, 59, 42);              // east lane
  c.reserveRect(36, 23, 46, 27); c.reserveRect(19, 23, 29, 27);

  // ------------------------------------------------------------- plaza
  c.put("knight-statue", 32, 25, { strict: true });
  // Benches on the promenade and lamps on the dark ring.
  for (const deg of [45, 135, 225, 315]) { const [x, y] = polar(6.3, deg); c.put("bench", Math.floor(x), Math.floor(y)); }
  for (const deg of [20, 70, 110, 160, 200, 250, 290, 340]) { const [x, y] = polar(8.2, deg); c.deco("street-lamp", Math.floor(x), Math.floor(y)); }
  // Festival stalls on the paving ring (2x2, awning colours), 30° / 60° off each axis.
  const awnings = ["stallRed", "stallBlue", "stallYellow", "stallGreen", "stallWhite", "stallViolet", "stallRed", "stallBlue"];
  let a = 0;
  for (const base of [0, 90, 180, 270]) for (const off of [30, 60]) {
    const [x, y] = polar(10.5, base + off);
    c.put(awnings[a++ % awnings.length], Math.round(x - 1), Math.round(y - 1));
  }
  // Trees in the corner planters.
  for (const [x, y] of planters) c.put("tree", x - 1, y - 1);
  // Boulevard trees along the royal road.
  for (const [x, y] of treeSpots) c.put(["tree", "treeLight"][(x + y) % 2 ? 1 : 0], x, y);

  // ------------------------------------------------------------- gates
  // Castle gate: guardians and a closed keep door.
  for (const y of [3, 5]) { c.put("knight-statue", 30, y); c.put("knight-statue", 34, y); }
  c.put("portcullis-section", 29, 2, { strict: true }); c.put("portcullis-section", 31, 2, { strict: true }); c.put("portcullis-section", 33, 2, { strict: true });
  c.put("knight-statue", 35, 2);
  c.put("stone-lantern", 29, 4); c.put("stone-lantern", 35, 4);
  // Town gate (south): guard posts.
  c.put("knight-statue", 29, 44); c.put("knight-statue", 35, 44);
  c.put("weapon-rack", 29, 42); c.put("barrel-stack", 35, 42); c.put("crate-stack", 36, 43);
  // West and east gate arches.
  for (const [x, y] of [[2, 22], [2, 28], [61, 22], [61, 28]]) c.put("stone-lantern", x, y);

  // ------------------------------------------------------------- streets
  const stallsW = [[5, 22, "stallGreen"], [8, 22, "stallYellow"], [15, 22, "stallRed"], [5, 27, "stallBlue"], [9, 27, "stallWhite"], [13, 27, "stallViolet"], [17, 27, "stallGreen"]];
  const stallsE = [[52, 22, "stallBlue"], [55, 22, "stallRed"], [58, 22, "stallYellow"], [49, 27, "stallGreen"], [53, 27, "stallViolet"], [57, 27, "stallRed"]];
  for (const [x, y, name] of [...stallsW, ...stallsE]) c.put(name, x, y);
  // Handcart, barrels and crates at the market edges.
  c.tryAll([["handcart", 20, 28], ["barrel-stack", 4, 24], ["crate-stack", 4, 28], ["handcart", 46, 28], ["barrel-stack", 59, 24], ["crate-stack", 60, 27]]);

  // ------------------------------------------------------------- church
  c.putAll([
    ["altarCandle", 12, 9], ["knight-statue", 10, 9], ["knight-statue", 14, 9], ["temple-bell", 6, 9], ["bookshelf", 7, 11],
    ["altar", 6, 14], ["altar", 18, 14], ["knight-statue", 8, 13], ["knight-statue", 16, 13], ["stone-lantern", 5, 13], ["stone-lantern", 19, 13]
  ]);
  for (const y of [10, 11, 18, 19]) for (const x of [9, 10, 14, 15]) c.put("bench", x, y);
  for (const x of [9, 15]) for (const y of [20]) c.put("stone-column", x, y);
  // ------------------------------------------------------------- guild hall
  c.putAll([
    ["longCoin", 43, 12], ["longBook", 45, 12], ["folding-screen", 42, 15], ["folding-screen", 44, 15],
    ["roundCup", 43, 17], ["chair", 42, 17], ["chair", 44, 17], ["roundCandle", 46, 18], ["chair", 45, 18],
    ["weapon-rack", 56, 11], ["weapon-rack", 54, 11], ["armor-stand", 55, 13], ["fossil-ribcage", 57, 12],
    ["banquetBread", 53, 15], ["banquetDish", 55, 15], ["chair", 53, 16], ["chair", 54, 16], ["chair", 55, 16], ["chair", 56, 16], ["chair", 53, 14], ["chair", 54, 14],
    ["knight-statue", 48, 18], ["knight-statue", 51, 18], ["crate-stack", 58 - 1, 18], ["barrel-stack", 42, 11]
  ]);
  c.tryAll([["bookshelf", 47, 8], ["bookshelf", 52, 8], ["longScale", 47, 10], ["chair", 48, 11]]);
  // ------------------------------------------------------------- bakery
  c.putAll([
    ["hearth", 6, 32], ["longBread", 8, 33], ["cupboard", 11, 32], ["barrel-stack", 11, 35], ["crate-stack", 6, 35], ["bench", 7, 35]
  ]);
  // ------------------------------------------------------------- item shop
  c.putAll([
    ["bookshelf", 17, 32], ["bookshelf", 18, 32], ["cupboard", 22, 32], ["longPottery", 19, 34], ["longScale", 21, 34],
    ["barrel-stack", 22, 36], ["crate-stack", 17, 36], ["wardrobe", 22, 35]
  ]);
  // ------------------------------------------------------------- tavern
  c.putAll([
    ["longBottle", 44, 32], ["cupboard", 42, 32], ["cupboard", 43, 32], ["barrel-stack", 51, 32], ["barrel-stack", 52, 32], ["hearth", 54, 33],
    ["roundCup", 44, 35], ["chair", 43, 35], ["chair", 45, 35], ["roundCup", 52, 36], ["chair", 51, 36], ["chair", 53, 36],
    ["chair", 51, 37], ["chair", 52, 37]
  ]);
  // Terrace: tables, chairs, hedges.
  c.putAll([
    ["roundCup", 43, 40], ["chair", 42, 40], ["chair", 44, 40], ["roundDish", 47, 41], ["chair", 46, 41], ["chair", 48, 41],
    ["roundCup", 51, 40], ["chair", 50, 40], ["chair", 52, 40], ["roundCandle", 54, 41], ["chair", 53, 41]
  ]);
  for (let x = 41; x <= 55; x += 2) c.put("hedge-block", x, 42);
  // ------------------------------------------------------------- yards
  c.tryAll([["well", 24, 32], ["bench", 26, 31], ["bench", 26, 35], ["well", 57, 35], ["handcart", 57, 32], ["barrel-stack", 59, 33], ["crate-stack", 59, 40]]);
  c.tryAll([["stone-lantern", 25, 38], ["tree", 25, 36], ["tree", 22, 38]]);
  // Churchyard (W of the avenue) and the guildside park (E).
  c.tryAll([["well", 24, 15], ["bench", 23, 12], ["bench", 26, 18], ["stone-lantern", 25, 10], ["grave-monument", 23, 9]]);
  c.tryAll([["tree", 22, 17], ["tree", 25, 12], ["tree", 23, 19], ["hedge-block", 22, 9], ["hedge-block", 22, 10], ["hedge-block", 22, 11], ["tree", 26, 8]]);
  c.tryAll([["tree", 37, 9], ["tree", 38, 13], ["tree", 37, 17], ["bench", 38, 11], ["bench", 38, 15], ["stone-lantern", 37, 19], ["stone-lantern", 38, 7]]);
  // Houses beside the avenue: planters and a mailbox on the sidewalk.
  c.tryAll([["handcart", 30, 38], ["barrel-stack", 36, 36]]);

  // ------------------------------------------------------------- repair
  const repair = c.ensureConnected(() => "wStone");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- decoration
  const edge = (x, y) => c.isFloorAt(x, y);
  // Festival banners down both flanks of the royal road, and across the gate yards.
  for (const y of [7, 10, 12, 15, 17, 19]) { c.deco("banner", 30, y); c.deco("banner", 34, y); }
  for (const y of [31, 34, 37, 40]) { c.deco("banner", 30, y); c.deco("banner", 34, y); }
  for (const x of [29, 30, 34, 35]) c.deco("banner", x, 6);
  c.decoAll([["crest-plaque", 32, 4], ["banner", 31, 5], ["banner", 33, 5], ["canopy-trim", 31, 3], ["canopy-trim", 33, 3], ["crest-plaque", 32, 44], ["banner", 31, 43], ["banner", 33, 43]]);
  c.decoAll([["signboard", 28, 29], ["signboard", 36, 21]]);
  // Fountain surround: flowers in the planters, coins in the pond's edge, spare lamps.
  for (const [x, y] of planters) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) c.deco(["flower", "tulip", "daisy", "rose", "wildflower-cluster"][(x + dy + dx + 9) % 5], x + dx, y + dy);
  for (const deg of [10, 80, 100, 170, 190, 260, 280, 350]) { const [x, y] = polar(5.7, deg); c.deco("flowerbed-border", Math.floor(x), Math.floor(y)); }
  // Festival confetti and paper cranes on the paving ring.
  c.scatterDeco(["confetti", "paper-crane", "confetti", "flower"], { region: (x, y) => dist(x, y) > 8.8 && dist(x, y) < 12.8 && !(x >= 31 && x <= 33) && Math.abs(y + 0.5 - CY) > 1.5, count: 34, spacing: 1.7, allowOn: s => s === c.tok("pavedWarm") || s === c.tok("cobbleWarm") });
  // Shopfronts.
  c.decoAll([["potted-plant", 7, 29], ["potted-plant", 10, 29], ["signboard", 6, 29], ["bread-tray", 8, 34], ["basket", 7, 33], ["wheat-sheaf", 6, 33], ["sack", 11, 34], ["flowerbed-border", 4, 29],
    ["potted-herb", 18, 29], ["potted-herb", 21, 29], ["signboard", 17, 29], ["pottery-set", 19, 35], ["weighing-scale", 21, 35], ["bottle", 20, 33], ["sample-vials", 18, 34], ["rug", 20, 32]]);
  c.decoAll([["candle", 44, 33], ["cup", 45, 33], ["bottle", 43, 33], ["candle-cluster", 53, 34], ["firewood", 53, 33], ["signboard", 46, 29], ["potted-plant", 47, 29], ["potted-plant", 49, 29], ["hanging-lantern", 44, 31], ["hanging-lantern", 51, 31],
    ["cushion", 45, 36], ["cup", 52, 35], ["dish-set", 47, 42], ["hanging-lantern", 49, 40]]);
  c.decoAll([["scroll", 43, 13], ["book", 45, 13], ["coin-pile", 43, 11], ["poster", 43, 14], ["poster", 45, 14], ["signboard", 41, 13], ["crest-plaque", 47, 9], ["crest-plaque", 52, 9], ["banner", 48, 12], ["banner", 51, 12],
    ["crossed-weapons", 54, 10], ["shield-display", 56, 10], ["shield-display", 55, 10], ["scroll", 46, 11], ["cup", 54, 17], ["dish-set", 54, 15], ["tapestry", 46, 18], ["rug", 56, 17], ["candle", 44, 16]]);
  c.decoAll([["candle-cluster", 11, 9], ["candle-cluster", 13, 9], ["sun-symbol", 12, 11], ["moon-symbol", 12, 14], ["banner", 9, 9], ["banner", 15, 9], ["incense-burner", 10, 13], ["incense-burner", 14, 13], ["candle", 6, 13], ["candle", 18, 13],
    ["prayer-paper", 7, 12], ["offering-tray", 12, 10], ["ritual-bowl", 6, 15], ["ritual-bowl", 18, 15], ["floor-rune", 12, 17], ["candle", 7, 10], ["scroll", 8, 10]]);
  // Churchyard and park: flowers, herbs, clover.
  c.scatterDeco(["flower", "daisy", "tulip", "wildflower-cluster", "herb-clump", "clover-patch"], { region: (x, y) => (inR(x, y, 22, 8, 27, 20) || inR(x, y, 37, 8, 39, 20)) && c.get(x, y) !== c.tok("cobbleWarm"), count: 34, spacing: 1.4, allowOn: s => [c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.scatterDeco(["grass-tuft", "tall-grass", "clover-patch"], { region: (x, y) => inR(x, y, 4, 6, 26, 7) || inR(x, y, 4, 38, 13, 38) || inR(x, y, 24, 33, 28, 39), count: 24, spacing: 1.5, allowOn: s => [c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter"], { region: (x, y) => inR(x, y, 14, 30, 15, 42) || inR(x, y, 56, 30, 59, 42), count: 12, spacing: 2 });
  // Tavern yard and well.
  c.decoAll([["bucket", 56, 35], ["rope-coil", 58, 35], ["sack", 58, 32], ["bottle", 59, 34], ["flowerbed-border", 59, 38], ["flowerbed-border", 56, 40], ["hanging-goods", 49, 38]]);
  c.decoAll([["bucket", 24, 33], ["rope-coil", 25, 33], ["flowerbed-border", 27, 33], ["flowerbed-border", 27, 37], ["bucket", 24, 16], ["rope-coil", 25, 16]]);
  // Market goods around the stalls (functional: fruit, fish, cloth, bread).
  c.decoAll([["fruit-display", 6, 24], ["fish-basket", 10, 24], ["fabric-roll", 16, 24], ["food-basket", 14, 29], ["basket", 54, 24], ["pottery-set", 57, 24], ["bread-tray", 50, 29], ["sack", 52, 29], ["fruit-display", 56, 29]]);

  // ------------------------------------------------------------- lights
  const sun = "#ffe2a8", lamp = "#ffd08a", water = "#9fd8ff", win = "#ffc27a";
  c.light(32.5, 25.5, 6.5, water, 0.4);
  c.light(32.5, 25.5, 3, "#ffffff", 0.22);
  for (const deg of [20, 70, 110, 160, 200, 250, 290, 340]) { const [x, y] = polar(8.2, deg); c.light(x, y, 3, lamp, 0.34, { flicker: 0.05 }); }
  for (const [x, y] of [[32, 3], [32, 44], [2.5, 25], [61.5, 25]]) c.light(x, y, 4, lamp, 0.4, { flicker: 0.05 });
  c.light(12.5, 21.5, 4, win, 0.5, { flicker: 0.05 }); c.light(12, 9.5, 4.5, "#ffd9a0", 0.55, { flicker: 0.07 });
  c.light(49.5, 21, 4.5, win, 0.5, { flicker: 0.05 }); c.light(49.5, 11.5, 6, "#ffcf80", 0.5, { flicker: 0.05 }); c.light(55, 15, 4, "#ffcf80", 0.34);
  c.light(8.5, 30, 3.4, win, 0.45); c.light(19.5, 30, 3.4, win, 0.45);
  c.light(47.5, 30, 3.6, win, 0.5); c.light(47, 34, 5, "#ffb867", 0.45, { flicker: 0.08 }); c.light(48, 40.5, 5, lamp, 0.3);
  c.light(8, 33, 3.4, "#ffb867", 0.38, { flicker: 0.08 }); c.light(19.5, 33.5, 3.4, "#ffd9a0", 0.34);
  for (const [x, y] of [[8, 24], [24, 24], [18, 27], [52, 24], [58, 27], [30, 8], [34, 12], [30, 18], [34, 33], [30, 38], [56, 33], [24, 33]]) c.light(x, y, 3, sun, 0.2);
  c.light(32, 28, 15, "#fff1cf", 0.18);

  const scene = {
    id: "fm10-01-festival",
    name: "城下町の中央広場 — 祭りの午後",
    description: "Late-afternoon festival light over the royal plaza: warm sun, lamps just lit around the ring, a cool glint on the fountain.",
    coreStyle: {
      theme: "core:scene-village-domestic",
      decorationDensity: 0,
      palette: { base: "#8a7a62", secondary: "#a89878", line: "#efe2c4", accent: "#c0503a", emissive: "#ffd9a0", outline: "#2a2218", body: "#a78a64", surface: "#d8c8a8", trim: "#6a5238", metal: "#9a9482", fabric: "#c0503a", detail: "#e8d8b8", light: "#fff0cc", leaf: "#5e9a44", stem: "#5a4030", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#ffe9c4", ambientIntensity: 0.92 },
    fog: { mode: "low-ground", color: "#ffe6b8", opacity: 0.04, speed: 0.02, scale: 1.5 },
    colorGrading: [{ type: "color-tint", color: "#ffc070", strength: 0.07 }, { type: "light-bloom", strength: 0.12, blur: 1.1 }, { type: "vignette", strength: 0.2 }]
  };
  // ------------------------------------------------------------- review
  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "hub", "axis", "symmetry"],
    densityClass: "medium",
    themeStatement: "王都の城門と町の正門を結ぶ煉瓦の王道が貫く、祭りの午後の中央広場。同心円に敷かれた石畳の中央に、騎士像が立つ噴水の池。東西の大通りと広場を囲む市と、北西の教会、北東の冒険者ギルド、南西の商店、南東の酒場が、王道の軸に向かって開く。",
    primaryLandmark: { type: "fountain-statue", description: "広場中央の噴水池と、その真ん中の台座に立つ騎士像（同心円の石畳、王道の軸、最も明るい水面の光が集まる）", cells: [[32, 25]], viewOnly: false },
    anchors: {
      entry: { x: 32, y: 45, passableRequired: true, note: "町の正門。煉瓦の王道がまっすぐ広場と城門へ伸びる" },
      primaryLandmarkAccess: { x: 32, y: 30, passableRequired: true, note: "噴水の南縁、王道の真正面" },
      exit: null,
      secondaryLandmarks: [
        { id: "castleGate", x: 32, y: 4, note: "王道の北端、閉ざされた城の正門の前庭" },
        { id: "churchAltar", x: 12, y: 10, note: "暁の教会の祭壇の前" },
        { id: "guildCounter", x: 49, y: 12, note: "冒険者ギルドの受付と掲示" },
        { id: "bakery", x: 8, y: 32, note: "パン屋のかまどの前" },
        { id: "itemShop", x: 19, y: 33, note: "道具屋のカウンター" },
        { id: "tavern", x: 47, y: 33, note: "酒場の広間" },
        { id: "westGate", x: 2, y: 25, note: "西門の通り" },
        { id: "eastGate", x: 61, y: 25, note: "東門の通り" },
        { id: "plazaNorth", x: 32, y: 20, note: "噴水の北縁、城門を望む" },
        { id: "streetWest", x: 18, y: 25, note: "西の大通りの広場側" },
        { id: "streetEast", x: 46, y: 25, note: "東の大通りの広場側" },
        { id: "guildDoor", x: 49, y: 22, note: "ギルドの扉の前" },
        { id: "churchDoor", x: 12, y: 22, note: "教会の扉の前" },
        { id: "bakeryDoor", x: 8, y: 29, note: "パン屋の扉の前" },
        { id: "churchyard", ...near(c, 24, 17), note: "教会の庭の井戸" },
        { id: "park", ...near(c, 38, 12), note: "並木の公園" },
        { id: "terrace", ...near(c, 48, 40), note: "酒場のテラス席" }
      ],
      activityZones: [{ id: "marketRing", x: 32, y: 36 }],
      quietZones: [{ id: "churchGarden", ...near(c, 25, 14) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "castleGate"], ["entry", "churchAltar"], ["entry", "guildCounter"], ["entry", "bakery"], ["entry", "itemShop"], ["entry", "tavern"],
      ["entry", "westGate"], ["entry", "eastGate"], ["entry", "churchyard"], ["entry", "park"], ["entry", "terrace"], ["primaryLandmarkAccess", "plazaNorth"], ["plazaNorth", "castleGate"]
    ],
    protectedRoutes: [
      { id: "gate-to-fountain", from: "entry", to: "primaryLandmarkAccess", waypoints: [[32, 45], [32, 30]], minWidth: 2, purpose: "町の正門から王道を通って噴水の南縁へ" },
      { id: "fountain-to-castle", from: "plazaNorth", to: "castleGate", waypoints: [[32, 20], [32, 4]], minWidth: 2, purpose: "噴水の北から王道を北へ、閉ざされた城門の前庭へ" },
      { id: "west-street", from: "westGate", to: "streetWest", waypoints: [[2, 25], [18, 25]], minWidth: 2, purpose: "西門から市の立つ大通りを通って広場へ" },
      { id: "east-street", from: "streetEast", to: "eastGate", waypoints: [[46, 25], [61, 25]], minWidth: 2, purpose: "広場から東の大通りを通って東門へ" },
      { id: "guild-door", from: "guildDoor", to: "guildCounter", waypoints: [[49, 22], [49, 12]], minWidth: 2, purpose: "大通りからギルドの扉と赤絨毯を通って受付へ" },
      { id: "church-door", from: "churchDoor", to: "churchAltar", waypoints: [[12, 22], [12, 10]], minWidth: 2, purpose: "大通りから教会の扉と身廊を通って祭壇へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 32.5, y: 27.5, zoom: 0.62, player: { x: 32.5, y: 31.5 }, note: "Primary Landmark: the statue-in-the-pond fountain at the centre of the concentric plaza, the royal road running north to the castle gate, festival stalls on the paving ring." },
      { name: "arrival", x: 32.5, y: 41.5, zoom: 0.9, note: "Entry: the town gate and the royal road leading straight to the fountain." },
      { name: "castle-gate", x: 32.5, y: 9.5, zoom: 0.9, note: "North end of the axis: the boulevard, banners and the closed castle gate." },
      { name: "church", x: 12.5, y: 14.5, zoom: 0.85, note: "Church of Dawn: nave with red aisle, transept chapels, bell tower." },
      { name: "guild", x: 49.5, y: 14.5, zoom: 0.85, note: "Adventurers' guild: round gatehouse tower, reception, trophy wall." },
      { name: "shops", x: 14.5, y: 33.5, zoom: 0.85, note: "Shop row: bakery, item shop, alley." },
      { name: "tavern", x: 49.5, y: 36.5, zoom: 0.85, note: "Tavern with terrace and the east lane well." },
      { name: "west-street", x: 12.5, y: 25.5, zoom: 0.8, note: "West street market stalls toward the west gate." },
      { name: "overview", x: 32, y: 24, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "広場中央の騎士像の噴水池は、同心円の石畳（暗い煉瓦の輪、石の遊歩道、噴水の縁）と王道の軸の収束点で、representative で最大の面（淡い青緑の水面）として中心に読める。周囲の屋台と花壇は縁に退き、主役を潰さない。",
      "城門、石の教会（赤い身廊と長椅子）、円い塔のあるギルド、パン屋と道具屋の店先、酒場とテラス、東西の大通りの屋台が揃い、祭りの午後の城下町の広場として読める。",
      "南門から煉瓦の王道がまっすぐ噴水の南縁へ、噴水の北から城門前庭へ。西・東の大通りと教会・ギルドの扉の前も blocking なし（protected route 6本）。",
      "旗は王道の両側と城門・町門、紙吹雪と折り鶴は広場の舗装リングに限定、花は花壇とプランターと庭、墓碑と井戸は教会の庭、卓上の食器・本・硬貨は attachment で卓上に載せ、商品は屋台の前に置いた。",
      "広場リングと建物の中は物が密、王道・大通り・噴水の遊歩道は広く空けて呼吸域にした。中密度。",
      "遮蔽は壁、家具、屋台、樹木、噴水の縁と池だけ。椅子と鎧掛けは通れる。collision overlay と screenshot に意味論ズレなし（browser mismatches 0）。",
      "明るい午後の祭り、同心円の石畳、赤い王道。夜の宿、夕闇の鍛冶場、藍の魔法店、霧の港、夕映えの湖、月夜のエルフの森とは光・素材・構図がすべて異なる（contact-sheet）。",
      "ring（広場）+ hub（四方の通り）+ axis（王道）+ symmetry（城門と町門）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function plazaSource() {
  const { c, scene, review } = designPlaza();
  return townSource(c, {
    canonicalId: "FM10-01",
    id: "fm10-01",
    name: "城下町の中央広場",
    description: "王都の城門と町の正門を結ぶ煉瓦の王道が貫く、祭りの午後の中央広場。同心円の石畳と騎士像の噴水を、市の屋台、教会、冒険者ギルド、商店、酒場が囲む。",
    tags: ["plaza", "castle-town", "festival", "ring", "axis"],
    scene,
    review
  });
}
