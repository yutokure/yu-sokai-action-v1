// FM11-01 王城正門 — the royal castle's main gate at dawn (L, 64x48).
//
// A layered, symmetrical approach on one axis. From the town road in the south a
// gravel-and-brick avenue, lined with stone knights and lamps, runs to a round
// forecourt at the moat. A wooden drawbridge on chains spans the mist-covered
// moat to the gatehouse: two round guard towers either side of a six-cell vaulted
// passage that opens (reveal) on the inner ward, where tiered steps climb to the
// sealed keep doors. West of the avenue the knights' tilting yard; east, the
// royal parterre garden; a gatekeeper's lodge by each end of the bridge.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 64, H = 48;
const mx = x => W - 1 - x;           // mirror about the axis between cells 31 and 32

export function designGate() {
  const c = new Castle({ width: W, height: H, seed: 1101 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- ground
  c.fillAll("wAshlar");
  // South lawns, moat bank, drainage.
  c.rect(1, 25, 62, 46, "lawn");
  c.paint((x, y) => y >= 25 && c.noise(x, y, 5, 2) > 0.6, "grassLush");
  c.paint((x, y) => y >= 25 && c.noise(x + 30, y, 4, 2) > 0.74, "meadow");
  c.rect(1, 25, 62, 25, "riverbank");
  c.paint((x, y) => y === 25 && c.noise(x, y, 3, 1) > 0.6, "gravel");
  // The moat: deep water (impassable) across the whole width, with a curtain wall behind.
  c.rect(1, 20, 62, 24, "wDeep");
  c.paint((x, y) => inside(x, y, 1, 20, 62, 20) || inside(x, y, 1, 24, 62, 24), "wDeep");
  c.rect(1, 10, 62, 19, "wStone");
  c.rect(1, 19, 62, 19, "wStoneDark");
  // Avenue: warm paving with a brick centre line, from the road to the bridge head.
  c.rect(28, 26, 35, 46, "pavedWarm");
  c.rect(31, 26, 32, 46, "brickWarm");
  c.rect(28, 26, 28, 46, "cobbleWarm"); c.rect(35, 26, 35, 46, "cobbleWarm");
  // The round forecourt in front of the bridge.
  c.disc(31.5, 29.5, 9.2, "pavedPale");
  c.ring(31.5, 29.5, 7.0, 7.9, "brickWarm");
  c.ring(31.5, 29.5, 3.6, 4.3, "cobbleWarm");
  c.disc(31.5, 29.5, 2.2, "stoneWarm");
  c.rect(28, 26, 35, 28, "pavedPale");
  c.rect(31, 26, 32, 29, "brickWarm");
  // Bridge head and the drawbridge on its chains.
  c.rect(29, 25, 34, 25, "stoneDark");
  c.rect(29, 20, 34, 24, "woodDark");
  c.paint((x, y) => inside(x, y, 29, 20, 34, 24) && ((x + y) % 2 === 0), "woodWorn");
  c.rect(31, 20, 32, 24, "woodHall");
  // Gate passage (six cells wide) and the two round towers.
  c.rect(29, 10, 34, 19, "brickDark");
  c.rect(31, 10, 32, 19, "carpetCrimson");
  c.rect(29, 10, 29, 19, "stoneDark"); c.rect(34, 10, 34, 19, "stoneDark");
  for (const tx of [23.5, 40.5]) {
    c.disc(tx, 15.5, 5.4, "wStonePale");
    c.ring(tx, 15.5, 4.6, 5.4, "wStoneDark");
    c.disc(tx, 15.5, 3.9, "stoneDark");
    c.paint((x, y) => d(x, y, tx, 15.5) < 3.9 && (x + y) % 2 === 0, "flag");
  }
  // Doors from the passage into each tower's guardroom.
  c.rect(27, 15, 28, 16, "stoneDark"); c.rect(35, 15, 36, 16, "stoneDark");
  // The inner ward behind the gatehouse.
  c.rect(21, 3, 42, 9, "stone");
  c.paint((x, y) => inside(x, y, 21, 3, 42, 9) && (x + y) % 2 === 0, "stoneWarm");
  c.rect(29, 3, 34, 9, "carpetRoyal");
  c.rect(28, 3, 28, 9, "carpetGold"); c.rect(35, 3, 35, 9, "carpetGold");
  c.rect(22, 3, 41, 3, "marbleGrey"); c.rect(24, 2, 39, 2, "marbleGrey");
  c.rect(26, 3, 37, 3, "marble"); c.rect(28, 2, 35, 2, "marble");
  c.rect(29, 2, 34, 2, "carpetGold");
  c.rect(21, 9, 22, 9, "stoneDark"); c.rect(41, 9, 42, 9, "stoneDark");
  // The wider ward: armoury yard (west) and chapel garden (east), each behind a three-cell archway.
  c.rect(3, 3, 19, 9, "gravelWarm");
  c.paint((x, y) => inside(x, y, 3, 3, 19, 9) && c.noise(x, y, 3, 2) > 0.6, "cobbleWarm");
  c.rect(44, 3, 60, 9, "lawn");
  c.paint((x, y) => inside(x, y, 44, 3, 60, 9) && c.noise(x + 3, y, 4, 2) > 0.58, "grassLush");
  c.rect(20, 3, 20, 9, "wStoneWarm"); c.rect(43, 3, 43, 9, "wStoneWarm");
  c.rect(20, 5, 20, 7, "stoneWarm"); c.rect(43, 5, 43, 7, "stoneWarm");
  c.rect(44, 5, 46, 7, "gravelPale");
  // Gatekeepers' lodges at the bridge head.
  for (const [x0, x1, doorX] of [[11, 19, 19], [mx(19), mx(11), mx(19)]]) {
    c.hull([[x0 + 1, 27, x1 - 1, 31]], { wall: "wBrickWarm", floor: "woodHall", doors: [[doorX, 29], [doorX, 30]], doorFloor: "stoneWarm" });
    c.rect(x0 + 1, 31, x1 - 1, 31, "woodDark");
  }
  c.rect(20, 29, 21, 30, "pavedPale"); c.rect(mx(21), 29, mx(20), 30, "pavedPale");
  // West: the tilting yard. East: the royal parterre.
  c.frame(4, 33, 23, 45, "wWoodDark");
  c.rect(23, 38, 23, 39, "pavedWarm");
  c.rect(5, 34, 22, 44, "sand");
  c.paint((x, y) => inside(x, y, 5, 34, 22, 44) && c.noise(x, y, 3, 2) > 0.62, "gravelWarm");
  c.rect(13, 34, 14, 44, "sand");
  c.rect(23, 38, 27, 39, "pavedWarm");
  c.rect(41, 34, 58, 44, "grassLush");
  c.paint((x, y) => inside(x, y, 41, 34, 58, 44) && c.noise(x + 9, y, 4, 2) > 0.58, "lawn");
  c.rect(49, 34, 50, 44, "gravelPale"); c.rect(41, 39, 58, 40, "gravelPale");
  c.disc(49.5, 39.5, 3.2, "pavedPale"); c.disc(49.5, 39.5, 1.6, "shallowDeep");
  c.rect(36, 38, 40, 39, "pavedWarm");
  // Orchard floor beyond the lodges.
  c.paint((x, y) => (inside(x, y, 1, 26, 10, 33) || inside(x, y, mx(10), 26, mx(1), 33)), "grassDeep");

  // ------------------------------------------------------------- reserve
  c.reserveRect(28, 3, 35, 46);                       // the whole axis: avenue, bridge, passage, ward
  c.reserveRect(20, 26, 22, 31); c.reserveRect(mx(22), 26, mx(20), 31);
  c.reserveRect(23, 37, 27, 40); c.reserveRect(36, 37, 40, 40);

  // ------------------------------------------------------------- gatehouse furniture
  // Guardrooms inside the towers (the east tower mirrors the west one).
  const west = [["bedBlue", 21, 13, 1], ["bedBlue", 21, 17, 1], ["weaponRackShield", 25, 12, 1], ["longCup", 22, 15, 2], ["chairE", 21, 15, 1], ["hearthWarm", 23, 18, 1], ["barrel-stack", 25, 18, 1], ["armorSteel", 26, 13, 1]];
  for (const [name, x, y, w] of west) {
    c.put(name, x, y, { strict: true });
    c.put(name === "chairE" ? "chairW" : name, mx(x) - (w - 1), y, { strict: true });
  }
  // Gate passage: banner-hung columns at the mouth would narrow the route, so the passage keeps only fire.
  // Inner ward: knights of the realm on the tiers, sealed keep doors, braziers.
  c.putAll([
    ["portcullis", 29, 2], ["portcullis", 31, 2], ["portcullis", 33, 2],
    ["knightGold", 27, 3], ["knightGold", 36, 3], ["knight", 24, 4], ["knight", 39, 4],
    ["columnBanner", 26, 5], ["columnBanner", 37, 5], ["column", 23, 7], ["column", 40, 7],
    ["guardianGold", 22, 4], ["guardianGold", 41, 4]
  ]);
  c.tryAll([["benchStone", 24, 8], ["benchStone", 38, 8], ["armorGold", 26, 8], ["armorGold", 37, 8]]);
  // West armoury yard: racks, a field forge and the quartermaster's bench.
  c.tryAll([["weaponRackBlade", 4, 3], ["weaponRackShield", 6, 3], ["weaponRackBlade", 8, 3], ["weaponRackShield", 10, 3], ["armorSteel", 12, 4], ["armorSteel", 14, 4], ["armorSteel", 16, 4],
    ["furnace", 4, 7], ["longSmith", 6, 7], ["crate-stack", 9, 8], ["barrel-stack", 10, 8], ["handcart", 12, 8], ["wellStone", 16, 7], ["benchStone", 14, 8], ["longTools", 17, 5], ["crate-stack", 4, 5]]);
  // East chapel garden: hedged beds, blossom trees and a wayside shrine.
  c.tryAll([["shrineSide", 52, 3], ["benchStone", 50, 5], ["benchStone", 54, 5], ["treeBlossom", 47, 4], ["treeBlossom", 58, 4], ["treeBlossom", 47, 8], ["treeBlossom", 58, 8], ["lanternStone", 49, 3], ["lanternStone", 55, 3], ["hedgeBloom", 50, 8], ["hedgeBloom", 51, 8], ["hedgeBloom", 52, 8], ["hedgeBloom", 53, 8], ["hedgeBloom", 54, 8], ["font", 52, 6]]);
  // Bridge head: giant sentinels either side of the drawbridge.
  c.putAll([["knightGold", 27, 26], ["knightGold", 36, 26], ["guardianGold", 27, 25], ["guardianGold", 36, 25]]);

  // ------------------------------------------------------------- avenue
  for (const y of [30, 34, 38, 42]) { c.tryAll([["knight", 27, y], ["knight", 36, y]]); }
  for (const y of [32, 36, 40, 44]) { c.tryAll([["hedgeBox", 27, y], ["hedgeBox", 36, y], ["hedgeBox", 27, y + 1], ["hedgeBox", 36, y + 1]]); }
  // A pair of great trees where the avenue meets the town road.
  c.tryAll([["tree", 25, 45], ["tree", 37, 45], ["tree", 23, 43], ["tree", 39, 43]]);

  // ------------------------------------------------------------- lodges (west; the east lodge mirrors it)
  for (const [name, x, y, w] of [["hearthWarm", 13, 28, 1], ["bedRed", 12, 30, 1], ["bedRed", 14, 30, 1], ["weaponRackBlade", 17, 28, 1], ["longCup", 15, 29, 2], ["chairE", 17, 30, 1], ["barrel-stack", 12, 28, 1], ["crate-stack", 18, 31, 1], ["wardrobe", 15, 28, 1]]) {
    c.tryAll([[name, x, y], [name === "chairE" ? "chairW" : name, mx(x) - (w - 1), y]]);
  }

  // ------------------------------------------------------------- tilting yard
  c.tryAll([["stallRed", 6, 36], ["stallBlue", 19, 36], ["weaponRackBlade", 8, 35], ["weaponRackShield", 10, 35], ["weaponRackBlade", 16, 35],
    ["armorSteel", 12, 36], ["armorSteel", 15, 36], ["knightDark", 9, 40], ["knightDark", 18, 40], ["benchStone", 7, 43], ["benchStone", 9, 43], ["benchStone", 17, 43], ["benchStone", 19, 43],
    ["crate-stack", 6, 42], ["barrel-stack", 20, 42], ["armorSteel", 11, 42], ["armorSteel", 16, 42]]);

  // ------------------------------------------------------------- royal parterre
  for (let x = 41; x <= 58; x++) { if (x < 49 || x > 50) c.tryAll([["hedgeBloom", x, 34], ["hedgeBloom", x, 44]]); }
  for (const y of [35, 36, 37, 38, 41, 42, 43]) c.tryAll([["hedgeBloom", 41, y], ["hedgeBloom", 58, y]]);
  c.tryAll([["fountain", 49, 39], ["benchStone", 46, 39], ["benchStone", 53, 39], ["benchStoneV", 49, 36], ["benchStoneV", 49, 43],
    ["treeBlossom", 44, 36], ["treeBlossom", 55, 36], ["treeBlossom", 44, 42], ["treeBlossom", 55, 42], ["lanternStone", 47, 37], ["lanternStone", 52, 37], ["lanternStone", 47, 42], ["lanternStone", 52, 42]]);

  // ------------------------------------------------------------- the greens: orchard and verge
  c.tryAll([["tree", 3, 28], ["treeLight", 6, 30], ["tree", 8, 27], ["tree", 2, 32], ["treeLight", 9, 32], ["tree", 60, 28], ["treeLight", 57, 30], ["tree", 55, 27], ["tree", 61, 32], ["treeLight", 54, 32]]);
  c.scatter(["tree", "treeLight", "hedgeWild"], { region: (x, y) => (x <= 3 || x >= 60) && y >= 34, count: 12, spacing: 3, attempts: 800 });
  c.scatter(["tree", "treeLight", "treeAutumn"], { region: (x, y) => y >= 45 && (x <= 24 || x >= 39), count: 10, spacing: 3.4, attempts: 800 });
  const repair = c.ensureConnected(() => "wStone");
  c.seal("wAshlar");

  // ------------------------------------------------------------- decoration
  // Heraldry and lamps along the avenue.
  for (const y of [31, 35, 39, 43]) { c.deco("street-lamp", 28, y); c.deco("street-lamp", 35, y); }
  for (const y of [29, 33, 37, 41, 45]) { c.deco("bannerBlue", 29, y); c.deco("bannerBlue", 34, y); }
  c.decoAll([["crestGold", 31, 27], ["crestGold", 32, 27], ["signboard", 30, 45], ["bannerRed", 33, 45]]);
  // The bridge: chains and lanterns on the posts.
  c.decoAll([["chain-coil", 29, 20], ["chain-coil", 34, 20], ["chain-coil", 29, 24], ["chain-coil", 34, 24], ["hanging-lantern", 29, 22], ["hanging-lantern", 34, 22], ["rope-coil", 30, 23], ["sack", 33, 21]]);
  // Moat bank: reeds, cattails and a fisherman's gear.
  c.scatterDeco(["reed-clump", "cattail", "pebble-cluster", "tall-grass"], { region: (x, y) => y === 25, count: 26, spacing: 1.7, allowOn: s => s === c.tok("riverbank") || s === c.tok("gravel") });
  c.decoAll([["bucket", 24, 25], ["basket", 39, 25], ["rope-coil", 22, 25]]);
  // Gate passage: banners, lanterns and the royal runner.
  for (const y of [11, 13, 15, 17]) { c.deco("bannerGold", 29, y); c.deco("bannerGold", 34, y); }
  c.decoAll([["hanging-lantern", 30, 12], ["hanging-lantern", 33, 12], ["hanging-lantern", 30, 17], ["hanging-lantern", 33, 17], ["brazier-flame", 29, 19], ["brazier-flame", 34, 19], ["crestGold", 31, 11], ["crestGold", 32, 11], ["scratch-marks", 30, 15], ["cracked-plaster", 33, 14]]);
  // Towers: lived-in guardrooms.
  for (const [name, x, y] of [["shieldBlue", 20, 15], ["crossed-weapons", 22, 12], ["cup", 23, 16], ["bread-tray", 24, 15], ["candle", 23, 14], ["rug", 23, 17], ["blanket", 22, 13], ["blanket", 22, 17], ["firewood", 23, 19], ["broom", 26, 17]]) {
    c.deco(name, x, y); c.deco(name, mx(x), y);
  }
  // Inner ward: heraldry on the stairs, fire, offerings to the realm.
  for (const x of [22, 24, 26, 37, 39, 41]) c.deco(x % 2 === 0 ? "bannerRed" : "bannerBlue", x, 9);
  c.decoAll([["crestGold", 31, 3], ["crestGold", 32, 3], ["brazier-flame", 27, 4], ["brazier-flame", 36, 4], ["brazier-flame", 25, 7], ["brazier-flame", 38, 7],
    ["tapestryRed", 25, 3], ["tapestryRed", 38, 3], ["shieldBlue", 23, 3], ["shieldBlue", 40, 3], ["crossed-weapons", 21, 5], ["crossed-weapons", 42, 5], ["potted-plant", 21, 8], ["potted-plant", 42, 8],
    ["hanging-lantern", 28, 6], ["hanging-lantern", 35, 6], ["scroll", 24, 9], ["book", 39, 9]]);
  // Forecourt: stone rosette.
  c.decoAll([["sun-symbol", 31, 29], ["crest-plaque", 32, 29]]);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; c.deco("candle", Math.round(31.5 + 5.7 * Math.cos(a) - 0.5), Math.round(29.5 + 5.7 * Math.sin(a) - 0.5)); }
  // Lodges.
  for (const [name, x, y] of [["rug", 15, 30], ["cup", 15, 28], ["shieldBlue", 16, 27], ["crossed-weapons", 17, 27], ["blanket", 12, 29], ["blanket", 14, 29], ["firewood", 14, 28], ["candle", 13, 29], ["bucket", 18, 28]]) {
    c.deco(name, x, y); c.deco(name, mx(x), y);
  }
  // Tilting yard.
  c.decoAll([["bannerRed", 6, 35], ["bannerBlue", 10, 34 + 1], ["bannerRed", 14, 35], ["bannerBlue", 18, 35], ["wheat-sheaf", 9, 41], ["wheat-sheaf", 18, 41], ["shieldRed", 12, 38], ["shieldBlue", 15, 38], ["crossed-weapons", 12, 42], ["crossed-weapons", 15, 42],
    ["bucket", 8, 43], ["rope-coil", 20, 43], ["firewood", 6, 41], ["cup", 8, 42], ["bottle", 19, 42], ["pebble-cluster", 10, 39], ["pebble-cluster", 17, 38], ["scratch-marks", 11, 39], ["scratch-marks", 16, 40]]);
  c.scatterDeco(["pebble-cluster", "scratch-marks", "leaf-litter"], { region: (x, y) => inside(x, y, 5, 34, 22, 44), count: 14, spacing: 2.4, allowOn: s => [c.tok("sand"), c.tok("gravelWarm")].includes(s) });
  // Parterre: flower beds read as designed squares, not scatter.
  const beds = [[43, 36], [46, 36], [52, 36], [55, 36], [43, 42], [46, 42], [52, 42], [55, 42]];
  const flowers = ["rose", "tulip", "daisy", "flower", "rose", "daisy", "tulip", "flower"];
  beds.forEach(([x, y], i) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) c.deco(flowers[i], x + dx, y + dy); });
  c.decoAll([["flowerbed-border", 43, 35], ["flowerbed-border", 46, 35], ["flowerbed-border", 52, 35], ["flowerbed-border", 55, 35], ["flowerbed-border", 43, 38], ["flowerbed-border", 46, 38], ["flowerbed-border", 52, 38], ["flowerbed-border", 55, 38],
    ["potted-plant", 48, 37], ["potted-plant", 51, 37], ["potted-plant", 48, 42], ["potted-plant", 51, 42], ["moss-patch", 45, 40], ["moss-patch", 54, 40]]);
  c.scatterDeco(["daisy", "clover-patch", "wildflower-cluster", "tall-grass"], { region: (x, y) => y >= 26 && !inside(x, y, 28, 26, 35, 46), count: 90, spacing: 2.0, allowOn: s => [c.tok("lawn"), c.tok("grassLush"), c.tok("meadow"), c.tok("grassDeep")].includes(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter", "grass-tuft"], { region: (x, y) => y >= 26 && y <= 33 && (x < 11 || x > 52), count: 12, spacing: 2.6 });

  // ------------------------------------------------------------- lights
  const dawn = "#ffb27a", lamp = "#ffd08a", torch = "#ff9a4a", mist = "#cfe2ff", window = "#ffcf90";
  c.light(58, 8, 16, "#ffc89a", 0.34);                               // low sun in the east
  c.light(2, 40, 12, "#ffe0d0", 0.1);
  c.light(31.5, 15, 8, torch, 0.5, { flicker: 0.08 });               // the lit passage
  c.light(29.5, 19.5, 3.6, torch, 0.7, { flicker: 0.14 }); c.light(34.5, 19.5, 3.6, torch, 0.7, { flicker: 0.14 });
  for (const y of [12.5, 17.5]) { c.light(30.5, y, 3, lamp, 0.34, { flicker: 0.05 }); c.light(33.5, y, 3, lamp, 0.34, { flicker: 0.05 }); }
  for (const x of [23.5, 40.5]) c.light(x, 15.5, 5.5, window, 0.46, { flicker: 0.05 });
  c.light(31.5, 6, 9, "#ffd9a0", 0.34); 
  for (const [x, y] of [[27.5, 4.5], [36.5, 4.5], [25.5, 7.5], [38.5, 7.5]]) c.light(x, y, 3.2, torch, 0.5, { flicker: 0.12 });
  c.light(31.5, 2.5, 5, "#ffe6a8", 0.32);
  for (const x of [8, 16, 24, 40, 48, 56]) c.light(x, 22.5, 6, mist, 0.16);   // glint on the moat
  c.light(31.5, 22.5, 5, "#ffd9b0", 0.22);
  c.light(31.5, 29.5, 8, "#ffe6c8", 0.34);
  for (const y of [31.5, 35.5, 39.5, 43.5]) { c.light(28.5, y, 3.2, lamp, 0.3, { flicker: 0.04 }); c.light(35.5, y, 3.2, lamp, 0.3, { flicker: 0.04 }); }
  for (const x of [15.5, 48.5]) c.light(x, 29.5, 4.6, window, 0.44, { flicker: 0.06 });
  c.light(13.5, 40, 7, "#ffd9b0", 0.2); c.light(49.5, 39.5, 6, "#bfe3ff", 0.26); c.light(49.5, 39.5, 10, "#ffe3c8", 0.14);

  const scene = {
    id: "fm11-01-dawn-gate",
    name: "王城正門 — 夜明けの跳ね橋",
    description: "Dawn mist on the moat, a low peach sun over the east wall, torches still burning in the vaulted passage and lamps along the avenue.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#8a7f70", secondary: "#a89a86", line: "#f0e2c8", accent: "#2c3f8c", emissive: "#ffd9a0", outline: "#2a2420", body: "#a89a84", surface: "#d8cdb6", trim: "#8a7248", metal: "#9a98a0", fabric: "#2c3f8c", detail: "#e8dcc0", light: "#ffe6d0", leaf: "#5e9a44", stem: "#5a4030", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#ffd8c4", ambientIntensity: 0.9 },
    fog: { mode: "low-ground", color: "#ffe8e0", opacity: 0.11, speed: 0.03, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ffb890", strength: 0.07 }, { type: "light-bloom", strength: 0.16, blur: 1.2 }, { type: "vignette", strength: 0.22 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "layered", "reveal"],
    densityClass: "medium",
    themeStatement: "夜明けの王城の正門。街道から続く並木と騎士像の大通りが円形の前庭に開き、霧の立つ堀を渡る鎖つきの跳ね橋の先に、二基の丸い塔が挟む六マス幅の城門が立つ。門を抜けると内郭の階段が開け、王宮の封じた扉に突き当たる。西は騎士の馬上槍試合場、東は王家の花壇、橋のたもとには番人の詰め所。",
    primaryLandmark: { type: "gatehouse", description: "堀に架かる跳ね橋の正面に立つ双塔の城門（二基の丸い塔と六マスの穹窿の通路。大通りと橋の軸線、最も強い松明の灯りが集まる）", cells: [[31, 15], [32, 15]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 45, passableRequired: true, note: "街道から大通りへ入る所" },
      primaryLandmarkAccess: { x: 31, y: 19, passableRequired: true, note: "城門の通路の口、二つの松明の間" },
      exit: null,
      secondaryLandmarks: [
        { id: "bridgeHead", x: 31, y: 26, note: "跳ね橋のたもと、二体の巨大な番兵像の間" },
        { id: "drawbridge", x: 31, y: 22, note: "鎖で吊られた跳ね橋の上" },
        { id: "innerWard", x: 31, y: 6, note: "門の先の内郭、階段の下" },
        { id: "keepSteps", x: 31, y: 4, note: "封じた王宮の扉の前の三段の階段" },
        { id: "westTower", ...near(c, 24, 16), note: "西塔の衛兵の間" },
        { id: "eastTower", ...near(c, 39, 16), note: "東塔の衛兵の間" },
        { id: "westLodge", ...near(c, 15, 31), note: "西の番人の詰め所" },
        { id: "eastLodge", ...near(c, 48, 31), note: "東の番人の詰め所" },
        { id: "tiltYard", ...near(c, 13, 39), note: "騎士の馬上槍試合場の中央" },
        { id: "parterre", ...near(c, 49, 39), note: "王家の花壇の噴水" },
        { id: "forecourt", x: 31, y: 29, note: "前庭の石の薔薇窓の中心" }
      ],
      activityZones: [{ id: "forecourtGathering", x: 31, y: 31 }],
      quietZones: [{ id: "royalParterre", ...near(c, 47, 41) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "bridgeHead"], ["entry", "drawbridge"], ["entry", "innerWard"], ["entry", "keepSteps"], ["entry", "westTower"], ["entry", "eastTower"],
      ["entry", "westLodge"], ["entry", "eastLodge"], ["entry", "tiltYard"], ["entry", "parterre"], ["entry", "forecourt"]
    ],
    protectedRoutes: [
      { id: "avenue-to-gate", from: "entry", to: "primaryLandmarkAccess", waypoints: [[31, 45], [31, 19]], minWidth: 3, purpose: "街道から大通り、前庭、跳ね橋を通って城門の口まで一直線の正門の道" },
      { id: "gate-to-keep", from: "primaryLandmarkAccess", to: "keepSteps", waypoints: [[31, 19], [31, 4]], minWidth: 3, purpose: "城門の通路を抜けて内郭の階段を王宮の扉まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 31.5, y: 15.5, zoom: 0.6, player: { x: 31.5, y: 23.5 }, note: "Primary Landmark: the twin-towered gatehouse across the moat, the chained drawbridge, the forecourt rosette and the avenue." },
      { name: "arrival", x: 31.5, y: 41.5, zoom: 0.8, player: { x: 31.5, y: 44.5 }, note: "Entry: the avenue of stone knights, lamps and banners running straight at the gate." },
      { name: "gate-passage", x: 31.5, y: 14.5, zoom: 0.85, player: { x: 31.5, y: 17.5 }, note: "The vaulted gate passage with its banners, lanterns and royal runner, the inner ward visible beyond." },
      { name: "inner-ward", x: 31.5, y: 6.5, zoom: 0.8, player: { x: 31.5, y: 8.5 }, note: "Inner ward: tiered steps, knights of the realm and the sealed keep doors." },
      { name: "tilting-yard", x: 13.5, y: 39.5, zoom: 0.7, player: { x: 13.5, y: 41.5 }, note: "West: the knights' tilting yard with pavilions, racks and benches." },
      { name: "parterre", x: 50.5, y: 39.5, zoom: 0.75, player: { x: 49.5, y: 42.5 }, note: "East: the royal parterre garden around its fountain." },
      { name: "overview", x: 32, y: 24, zoom: 0.4, player: { x: 31.5, y: 34.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "堀に架かる鎖つきの跳ね橋の正面に、二基の石の塔が六マス幅の深紅の通路を挟んで立つ。representative の中央に橋・門・内郭の青い絨毯が一直線に重なり、松明の橙が最も強い光として主役になる。",
      "石の塔、跳ね橋、堀、内郭の階段、騎士像と紋章旗の大通りで、王城の正門として読める。西の槍試合場と東の花壇は脇役で、正門の主題と矛盾しない。",
      "街道の入口から大通り、前庭、橋、門の通路、内郭の階段まで幅3以上の一本の軸線。道の上に blocking は置いていない（騎士像と生垣は道の外）。",
      "旗と街灯は大通りの縁、鎖と灯りは橋、藁の的と槍は試合場、花壇は庭の噴水の周り、寝台と暖炉は番人の詰め所と塔の中だけ。散布は芝生の草花と岸の葦に限った。",
      "大通りと前庭は開け、塔の中と詰め所は家具で密。主景（橋と門）の周りには空きを残した。中密度。",
      "堀の水と城壁は壁、橋と通路は床。塔の壁の輪、柵の壁、生垣と像の足元は collision overlay と一致し、見た目だけの壁や透明な壁はない。",
      "夜明けの桃色の霧と橙の松明、堀の水面。玉座の間の金、大広間の蝋燭、地下牢の青緑とは明確に違う、唯一の屋外の軸線の絵。",
      "axis（大通りと橋と門）+ symmetry（左右の塔と詰め所）+ layered（前庭→堀→門→内郭）+ reveal（細い通路から内郭が開く）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function gateSource() {
  const { c, scene, review } = designGate();
  return castleSource(c, {
    canonicalId: "FM11-01", id: "fm11-01", name: "王城正門",
    description: "夜明けの霧が立つ堀に鎖の跳ね橋が架かり、二基の丸い塔が六マス幅の城門を挟む。並木と騎士像の大通りが前庭に開き、門の先の内郭では階段が王宮の封じた扉へ導く。",
    tags: ["gate", "castle", "moat", "drawbridge", "axis", "dawn"], scene, review
  });
}
