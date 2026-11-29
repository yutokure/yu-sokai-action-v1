// FM11-09 修道院 — the hillside abbey in a morning mist (M, 56x50).
//
// An organic, layered climb. The pilgrim comes in at the lower gate and follows a
// switchback path up four terraces held by mossy retaining walls: the orchard, the
// herb and vegetable gardens, the abbey terrace with its chapel, small cloister,
// scriptorium and refectory, and the top terrace where the monks' graves lie round
// the open belfry whose great bell is the first thing you hear and the last you
// reach. Green-gold, damp, nearly silent.
import { Castle, curve, near, castleSource, selfQa } from "./kit.mjs";

const W = 56, H = 50;

export function designMonastery() {
  const c = new Castle({ width: W, height: H, seed: 1109 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- the hill: retaining walls and terraces
  c.fillAll("wCliff");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.64, "wCliffDark"); c.paint((x, y) => c.noise(x + 17, y, 5, 2) > 0.74, "wEarthBank");
  const grass = (x, y) => (c.noise(x, y, 6, 2) > 0.62 ? "grassLush" : c.noise(x + 8, y, 4, 2) > 0.78 ? "meadow" : "grass");
  // T1 orchard (y 38..48), T2 gardens (26..36), T3 abbey (12..24), T4 graves (2..10).
  c.rect(2, 38, 53, 48, "grass"); c.paint((x, y) => inside(x, y, 2, 38, 53, 48), grass);
  c.rect(2, 26, 53, 36, "lawn"); c.paint((x, y) => inside(x, y, 2, 26, 53, 36), grass);
  c.rect(2, 12, 53, 24, "grassDeep"); c.paint((x, y) => inside(x, y, 2, 12, 53, 24), grass);
  c.rect(2, 2, 53, 10, "grassPale"); c.paint((x, y) => inside(x, y, 2, 2, 53, 10), grass);
  for (const y of [11, 25, 37]) { c.rect(1, y, 54, y, "wStoneMoss"); c.paint((x, yy) => yy === y && c.noise(x, yy, 2, 1) > 0.6, "wStone"); }
  // The switchback path (packed earth), and the stairs through each wall.
  const path = (x0, y0, x1, y1) => c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), "trail");
  // The lower paths wander like a worn pilgrims' track (the protected route is the straight corridor inside them).
  c.stroke(curve([[3, 44], [10, 41.5], [18, 44.5], [27, 41.5], [36, 44.5], [45, 42.5]], 10), 1.7, "trail", { jitter: 0.5, seed: 11 });
  c.stroke(curve([[45, 42.5], [45.5, 38], [44.5, 34], [40, 31.5], [32, 30], [24, 31.5], [16, 30], [10, 29], [10, 26]], 10), 1.7, "trail", { jitter: 0.5, seed: 12 });
  c.reserveTerrain(["trail"], 0);
  path(9, 23, 43, 24); path(41, 10, 43, 24); path(33, 9, 43, 10);
  const stairs = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) c.rect(x0, y, x1, y, y % 2 === 0 ? "stoneDark" : "stone"); };
  stairs(44, 36, 46, 38); stairs(9, 24, 11, 26); stairs(41, 10, 43, 12);
  c.rect(44, 37, 46, 37, "stone"); c.rect(9, 25, 11, 25, "stone"); c.rect(41, 11, 43, 11, "stone");
  // The lower gate (south-west): a stone frame and the way in.
  c.rect(2, 46, 5, 48, "cobbleMoss"); c.rect(3, 47, 4, 48, "cobbleWarm");

  // ------------------------------------------------------------- T3: chapel, small cloister, scriptorium, refectory
  c.building(3, 12, 16, 22, { wall: "wStonePale", floor: "stoneWarm", doors: [[16, 17], [16, 18]], doorFloor: "marbleGold" });
  c.paint((x, y) => inside(x, y, 4, 13, 15, 21) && (x + y) % 2 === 0, "marbleGrey");
  c.rect(8, 17, 11, 18, "carpetViolet"); c.rect(9, 13, 10, 21, "carpetViolet");
  // Cloister: a covered walk of three cells round a grassy garth, open to the road at the south.
  c.rect(17, 13, 39, 23, "stoneWarm"); c.paint((x, y) => inside(x, y, 17, 13, 39, 23) && (x + y) % 2 === 0, "marbleGrey");
  c.rect(17, 12, 39, 12, "wStonePale"); c.rect(40, 12, 40, 22, "wStonePale"); c.rect(40, 17, 40, 18, "stoneWarm");
  c.rect(20, 16, 36, 19, "lawn"); c.paint((x, y) => inside(x, y, 20, 16, 36, 19) && c.noise(x, y, 3, 2) > 0.6, "grassLush");
  c.rect(27, 16, 29, 19, "pavedPale"); c.rect(20, 17, 36, 18, "pavedPale"); c.disc(28.5, 18, 2.6, "pavedPale");
  // East range: scriptorium (north) and refectory (south).
  c.building(44, 12, 53, 16, { wall: "wBrickWarm", floor: "woodHall", doors: [[44, 14], [44, 15]], doorFloor: "stoneWarm" });
  c.building(44, 17, 53, 22, { wall: "wBrickWarm", floor: "woodWorn", doors: [[44, 19], [44, 20]], doorFloor: "stoneWarm" });
  c.rect(43, 14, 43, 15, "trail"); c.rect(43, 19, 43, 20, "trail");
  // ------------------------------------------------------------- T4: the belfry and the graves
  c.hull([[31, 3, 37, 7]], { wall: "wStonePale", floor: "stoneWarm", doors: [[33, 8], [34, 8], [35, 8]], doorFloor: "stoneWarm" });
  c.paint((x, y) => inside(x, y, 31, 3, 37, 7) && (x + y) % 2 === 0, "marbleGrey"); c.rect(32, 4, 36, 6, "marbleWhite"); c.rect(34, 3, 34, 9, "stoneWarm");
  c.rect(4, 3, 26, 9, "grassPale"); c.paint((x, y) => inside(x, y, 4, 3, 26, 9) && c.noise(x, y, 3, 2) > 0.66, "mossDeep");
  c.rect(5, 6, 25, 6, "gravelPale");
  // T2: garden beds, a well and a shed.
  for (const y of [27, 28]) { c.rect(4, y, 13, y, "farmland"); c.rect(16, y, 25, y, "farmland"); }
  for (const y of [34, 35]) { c.rect(4, y, 13, y, "farmlandWet"); c.rect(16, y, 25, y, "farmlandWet"); c.rect(30, y, 38, y, "farmlandWet"); }
  c.rect(28, 27, 40, 28, "farmland"); c.rect(46, 27, 51, 29, "dirtDark");
  c.building(48, 33, 53, 36, { wall: "wWoodDark", floor: "woodWorn", doors: [[48, 35]], doorFloor: "dirtDark" });
  c.rect(47, 35, 47, 35, "trail");

  // ------------------------------------------------------------- reserve
  c.reserveRect(3, 43, 46, 45); c.reserveRect(44, 31, 46, 44); c.reserveRect(9, 30, 46, 32); c.reserveRect(9, 24, 11, 32); c.reserveRect(9, 23, 43, 24); c.reserveRect(41, 10, 43, 24); c.reserveRect(33, 9, 43, 10);
  c.reserveRect(34, 6, 34, 9);

  // ------------------------------------------------------------- the bell tower
  c.put("bell", 34, 4, { strict: true });
  c.tryAll([["columnWarm", 32, 4], ["columnWarm", 36, 4], ["columnWarm", 32, 6], ["columnWarm", 36, 6], ["lectern", 32, 7], ["benchStone", 36, 7], ["gargoyle", 31, 3], ["gargoyle", 37, 3]]);
  // Graves: neat rows and an old yew.
  for (let x = 6; x <= 24; x += 3) { c.tryAll([["gravestone", x, 4], ["graveMoss", x + 1, 8], ["gravestone", x + 2, 8]]); }
  for (const x of [7, 13, 19]) c.tryAll([["gravestone", x, 8]]);
  c.tryAll([["graveRoyal", 14, 3], ["graveRoyal", 20, 3], ["conifer", 3, 3], ["conifer", 27, 3], ["conifer", 28, 8], ["conifer", 3, 9], ["benchStone", 11, 7], ["benchStone", 17, 7], ["lanternStone", 9, 5], ["lanternStone", 22, 5]]);
  // ------------------------------------------------------------- T3: the chapel
  c.tryAll([["altarGold", 9, 13], ["lectern", 7, 13], ["lectern", 12, 13], ["columnWarm", 6, 14], ["columnWarm", 13, 14], ["columnWarm", 6, 20], ["columnWarm", 13, 20], ["shrineSide", 4, 14], ["shrineSide", 15, 14], ["font", 5, 21], ["font", 14, 21]]);
  for (const y of [16, 18, 20]) { c.tryAll([["pew", 5, y], ["pew", 6, y], ["pew", 7, y], ["pew", 12, y], ["pew", 13, y], ["pew", 14, y]]); }
  // Cloister arcade round the garth, a well and a sundial.
  for (let x = 20; x <= 36; x += 2) { if (x >= 27 && x <= 29) continue; c.tryAll([["columnWarm", x, 16], ["columnWarm", x, 20]]); }
  for (let y = 17; y <= 19; y += 2) { c.tryAll([["columnWarm", 20, y], ["columnWarm", 36, y]]); }
  c.tryAll([["wellStone", 28, 18], ["astrolabe", 24, 18], ["benchStone", 24, 17], ["benchStone", 32, 17], ["benchStone", 32, 19], ["treeBlossom", 22, 17], ["benchStoneV", 18, 15], ["benchStoneV", 38, 21]]);
  for (let x = 17; x <= 39; x += 4) c.tryAll([["columnWarm", x, 23]]);
  // Scriptorium and refectory.
  c.tryAll([["longBook", 45, 13], ["longScroll", 48, 13], ["longBook", 51, 13], ["shelfOld", 47, 12], ["shelfOld", 46, 12], ["shelfOld", 51, 12], ["shelfOld", 52, 12], ["lectern", 47, 15], ["lectern", 50, 15], ["chairKnight", 45, 14], ["chairKnight", 48, 14], ["chairKnight", 51, 14]]);
  for (const y of [18, 20]) { c.tryAll([["longBread", 46, y], ["longCup", 49, y], ["chairKnightN", 46, y - 1], ["chairKnight", 46, y + 1], ["chairKnightN", 49, y - 1], ["chairKnight", 49, y + 1]]); }
  c.tryAll([["hearthWarm", 53, 19], ["cupboard", 52, 17], ["barrel-stack", 52, 22], ["crate-stack", 45, 22], ["bedMonk", 51, 21]]);
  // The apiary meadow (top terrace, east of the belfry): hedged, with straw-skep hives, blossom and a wayside bench.
  for (let x = 45; x <= 52; x++) c.tryAll([["hedgeBloom", x, 3], ["hedgeBloom", x, 8]]);
  for (let y = 4; y <= 7; y++) { if (y !== 5 && y !== 6) c.tryAll([["hedgeBloom", 45, y]]); c.tryAll([["hedgeBloom", 52, y]]); }   // the gate is the two open cells at (45, 5..6)
  c.tryAll([["barrel-stack", 47, 5], ["barrel-stack", 49, 5], ["barrel-stack", 50, 6], ["barrel-stack", 47, 7], ["treeBlossom", 46, 4], ["treeBlossom", 51, 4], ["benchStone", 48, 6], ["shrineBare", 41, 4], ["lanternStone", 42, 4]]);
  c.rect(44, 5, 44, 6, "trail");
  // ------------------------------------------------------------- T2: gardens and the shed
  c.tryAll([["wellStone", 28, 33], ["benchStone", 26, 33], ["benchStone", 30, 33], ["armorRust", 20, 29], ["armorRust", 34, 29], ["barrel-stack", 12, 29], ["handcart", 22, 33], ["crate-stack", 4, 29], ["hedgeBox", 14, 27], ["hedgeBox", 14, 28], ["hedgeBox", 26, 27], ["hedgeBox", 26, 28], ["hedgeBox", 27, 34], ["hedgeBox", 27, 35]]);
  c.tryAll([["barrel-stack", 49, 34], ["crate-stack", 52, 34], ["scrap-heap", 47, 28], ["barrelRuin", 51, 27]]);
  // ------------------------------------------------------------- T1: the orchard
  for (let row = 0; row < 2; row++) for (let x = 5 + row * 3; x <= 52; x += 6) c.tryAll([[["tree", "treeLight", "treeAutumn"][(x + row) % 3], x, 39 + row * 3]]);
  for (let x = 8; x <= 50; x += 6) c.tryAll([[["treeLight", "tree", "treeBlossom"][x % 3], x, 46]]);
  c.tryAll([["barrel-stack", 12, 41], ["barrel-stack", 13, 41], ["handcart", 36, 41], ["crate-stack", 26, 41], ["benchStone", 20, 41], ["stallWhite", 40, 47], ["wellStone", 50, 41], ["lanternStone", 4, 45]]);
  c.scatter(["tree", "treeLight", "hedgeWild"], { region: (x, y) => (x <= 2 || x >= 52) && y >= 26, count: 8, spacing: 3 });

  const repair = c.ensureConnected(() => "wCliff");
  c.seal("wCliff");

  // ------------------------------------------------------------- decoration
  // The belfry: ropes, offerings, the bellringer's cup.
  c.decoAll([["rope-coil", 34, 5], ["candle", 33, 5], ["candle", 35, 5], ["incense-burner", 32, 3], ["offering-tray", 36, 3], ["bannerWhite", 31, 5], ["bannerWhite", 37, 5], ["book", 33, 6], ["cup", 35, 6], ["hanging-lantern", 32, 7], ["hanging-lantern", 36, 7], ["moon-symbol", 33, 4], ["sun-symbol", 35, 4]]);
  // Graveyard: flowers laid, candles lit, mist-wet moss.
  for (let x = 6; x <= 24; x += 3) { c.deco(["flower", "daisy", "tulip"][(x / 3) % 3], x, 5); c.deco("moss-patch", x + 1, 9); }
  c.decoAll([["grave-candle", 7, 5], ["grave-candle", 13, 5], ["grave-candle", 19, 5], ["grave-candle", 24, 5], ["fern", 5, 4], ["fern", 25, 4], ["lichen-patch", 12, 8], ["lichen-patch", 22, 8], ["leaf-litter", 10, 9], ["leaf-litter", 18, 4], ["ivy-sprig", 4, 4], ["ivy-sprig", 26, 9], ["pebble-cluster", 16, 7]]);
  c.scatterDeco(["fern", "moss-patch", "clover-patch", "leaf-litter", "wildflower-cluster"], { region: (x, y) => inside(x, y, 3, 2, 30, 10), count: 30, spacing: 2, allowOn: s => [c.tok("grassPale"), c.tok("mossDeep"), c.tok("grass"), c.tok("grassLush")].includes(s) });
  // The apiary meadow: flowers for the bees, wax and honey jars by the hives.
  c.scatterDeco(["wildflower-cluster", "daisy", "clover-patch", "flower", "tulip", "herb-clump"], { region: (x, y) => inside(x, y, 46, 4, 51, 7), count: 14, spacing: 1.4, allowOn: s => [c.tok("grassPale"), c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.decoAll([["basket", 48, 5], ["bottle", 49, 7], ["candle", 46, 6], ["cup", 51, 7]]);
  // Chapel.
  c.decoAll([["candle-cluster", 8, 13], ["candle-cluster", 11, 13], ["sun-symbol", 9, 14], ["offering-tray", 10, 14], ["bannerWhite", 6, 13], ["bannerWhite", 13, 13], ["incense-burner", 5, 14], ["incense-burner", 14, 14], ["book", 7, 14], ["book", 12, 14], ["flower", 4, 15], ["daisy", 15, 15],
    ["candle", 6, 17], ["candle", 13, 17], ["candle", 6, 19], ["candle", 13, 19], ["hanging-lantern", 8, 16], ["hanging-lantern", 11, 16], ["hanging-lantern", 8, 20], ["hanging-lantern", 11, 20], ["ritual-bowl", 5, 20], ["ritual-bowl", 14, 20]]);
  // Cloister: herbs in the garth, vines on the arcade, a shaded bench where the monks read.
  c.scatterDeco(["herb-clump", "daisy", "clover-patch", "flower", "tall-grass"], { region: (x, y) => inside(x, y, 20, 16, 36, 19), count: 24, spacing: 1.8, allowOn: s => [c.tok("lawn"), c.tok("grassLush")].includes(s) });
  for (let x = 18; x <= 38; x += 4) { c.deco("ivy-sprig", x, 22); c.deco("hanging-lantern", x, 14); c.deco("potted-plant", x + 2, 22); }
  for (const y of [14, 22]) { c.deco("bannerWhite", 17, y); c.deco("bannerWhite", 39, y); }
  c.decoAll([["scroll", 24, 19], ["book", 32, 18], ["cup", 33, 17], ["bread-tray", 32, 20], ["hanging-vine", 20, 15], ["hanging-vine", 36, 15], ["vine-runner", 18, 21], ["vine-runner", 38, 14]]);
  // Scriptorium and refectory: working clutter in the right rooms only.
  c.decoAll([["scroll", 45, 14], ["book", 48, 14], ["book-stack", 51, 14], ["candle", 46, 13], ["candle", 50, 13], ["candle", 49, 15], ["cup", 45, 15], ["blueprint", 47, 16], ["hanging-lantern", 47, 14], ["hanging-lantern", 51, 15], ["bannerWhite", 53, 13], ["rug", 48, 15]]);
  c.decoAll([["bread-tray", 47, 18], ["cup", 50, 18], ["fruit-display", 47, 20], ["dish-set", 50, 20], ["candle", 48, 19], ["firewood", 52, 19], ["firewood", 52, 20], ["bucket", 53, 21], ["sack", 45, 21], ["blanket", 51, 22], ["hanging-lantern", 48, 17], ["hanging-lantern", 51, 21], ["food-basket", 45, 18], ["herb-clump", 52, 18]]);
  // Gardens: beds are readable rows of herbs, crops and flowers.
  for (const y of [27, 28]) for (const [x0, x1] of [[4, 13], [16, 25], [28, 40]]) for (let x = x0; x <= x1; x++) c.deco([["herb-clump", "crop-shoots", "pumpkin-vine"], ["wheat-sheaf", "herb-clump", "crop-shoots"]][y - 27][(x + y) % 3], x, y);
  for (const y of [34, 35]) for (const [x0, x1] of [[4, 13], [16, 25], [30, 38]]) for (let x = x0; x <= x1; x++) c.deco([["crop-shoots", "sunflower", "herb-clump"], ["herb-clump", "crop-shoots", "pumpkin-vine"]][y - 34][(x * 2 + y) % 3], x, y);
  c.decoAll([["bucket", 29, 33], ["bucket", 27, 33], ["rope-coil", 29, 34], ["tool-set", 21, 33], ["broom", 23, 33], ["sack", 12, 30], ["basket", 13, 29], ["food-basket", 15, 33], ["scratch-marks", 40, 31]]);
  c.decoAll([["bucket", 48, 34], ["firewood", 49, 34], ["rope-coil", 52, 33], ["sack", 50, 36], ["tool-set", 51, 35], ["hanging-lantern", 50, 33]]);
  c.scatterDeco(["clover-patch", "daisy", "tall-grass", "wildflower-cluster", "grass-tuft", "small-mushroom"], { region: (x, y) => y >= 26 && y <= 36 && !inside(x, y, 9, 24, 46, 32), count: 40, spacing: 2, allowOn: s => [c.tok("lawn"), c.tok("grassLush"), c.tok("grass"), c.tok("meadow")].includes(s) });
  // Orchard: windfall, wildflowers, beehives (barrels) and the long grass.
  c.scatterDeco(["leaf-litter", "berry-cluster", "grass-tuft", "clover-patch", "wildflower-cluster", "fern", "small-mushroom"], { region: (x, y) => y >= 38 && y <= 48 && !inside(x, y, 3, 43, 46, 45), count: 70, spacing: 1.7, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.decoAll([["signboard", 6, 44], ["bannerWhite", 3, 46], ["bannerWhite", 5, 46], ["rope-coil", 4, 47], ["bucket", 3, 47], ["hanging-lantern", 2, 45], ["hanging-lantern", 6, 47]]);

  // ------------------------------------------------------------- lights
  const mist = "#e6f4e6", gold = "#ffe9b0", lamp = "#ffd08a", candle = "#ffc27a";
  c.light(27.5, 24, 16, "#fff4d0", 0.2); c.light(14, 40, 14, mist, 0.2); c.light(40, 8, 12, "#fff0c8", 0.24);
  c.light(34.5, 4.5, 7, gold, 0.5, { flicker: 0.03 }); c.light(34.5, 4.5, 2.6, "#fff8e0", 0.36);
  c.light(9.5, 15.5, 7, candle, 0.42, { flicker: 0.07 }); c.light(9.5, 19, 4, candle, 0.3, { flicker: 0.06 });
  for (const x of [18.5, 22.5, 26.5, 30.5, 34.5, 38.5]) c.light(x, 14.5, 3.2, lamp, 0.26, { flicker: 0.05 });
  c.light(28.5, 18, 7, "#fffae0", 0.22); c.light(48.5, 14, 6, lamp, 0.4, { flicker: 0.05 }); c.light(48.5, 19.5, 6, candle, 0.4, { flicker: 0.07 }); c.light(53, 19.5, 3, "#ff9a4a", 0.4, { flicker: 0.1 });
  c.light(50.5, 34.5, 3.6, lamp, 0.32, { flicker: 0.05 }); c.light(28.5, 33.5, 5, "#e8fff0", 0.18);
  for (const [x, y] of [[9.5, 5.5], [22.5, 5.5], [20.5, 41.5], [3, 46]]) c.light(x, y, 3, lamp, 0.26, { flicker: 0.04 });
  c.light(4, 46, 5, "#ffe9c8", 0.26);

  const scene = {
    id: "fm11-09-morning-mist",
    name: "修道院 — 朝霧",
    description: "A damp green-gold dawn: mist lying in the orchard, a pale gold sun on the cloister and a warm candle glow in the chapel and belfry.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#7a8a6a", secondary: "#98a888", line: "#e8f0d8", accent: "#6a8a3a", emissive: "#fff0c0", outline: "#1e2a1a", body: "#9a9a7c", surface: "#cfd2b4", trim: "#7a6a48", metal: "#9a9a90", fabric: "#6a5a42", detail: "#e0e6c8", light: "#f4fae8", leaf: "#5a9a48", stem: "#5a4a34", petal: "#f4b8c8" }
    },
    lighting: { ambientColor: "#d4e6d0", ambientIntensity: 0.88 },
    fog: { mode: "low-ground", color: "#e8f4e8", opacity: 0.16, speed: 0.025, scale: 1.7 },
    colorGrading: [{ type: "color-tint", color: "#b8e0a0", strength: 0.06 }, { type: "light-bloom", strength: 0.16, blur: 1.4 }, { type: "vignette", strength: 0.22 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["organic", "landmark-chain", "layered"],
    densityClass: "sparse",
    themeStatement: "朝霧の丘の修道院。下の門から入った巡礼者は、苔むした擁壁が支える四段の段々を、之字に折れる土の道で登る：果樹園、薬草と野菜の菜園、礼拝堂と小さな回廊と写字室と食堂のある修道院の段、そして修道士たちの墓が囲む最上段。最上段の開放の鐘楼の大鐘が、最初に聞こえ、最後にたどりつく場所。緑と金、湿って、ほとんど音のない朝。",
    primaryLandmark: { type: "bell-tower", description: "最上段の開放の鐘楼の大鐘（石の列柱に囲まれて吊られ、墓地を見下ろす。四段の之字の道の終点で、霧の中でも一番高い所に見える）", cells: [[34, 4]], viewOnly: false },
    anchors: {
      entry: { x: 6, y: 44, passableRequired: true, note: "下の門を入った果樹園の道の端" },
      primaryLandmarkAccess: { x: 34, y: 6, passableRequired: true, note: "鐘楼の中、大鐘の下" },
      exit: null,
      secondaryLandmarks: [
        { id: "orchard", ...near(c, 24, 42), note: "果樹園の中ほど" },
        { id: "gardenStairs", x: 45, y: 37, note: "果樹園から菜園へ登る階段" },
        { id: "herbGarden", ...near(c, 20, 31), note: "菜園の道、薬草と野菜の畝の間" },
        { id: "well", ...near(c, 28, 32), note: "菜園の井戸" },
        { id: "abbeyStairs", x: 10, y: 25, note: "菜園から修道院の段へ登る階段" },
        { id: "chapel", ...near(c, 9, 19), note: "礼拝堂の身廊の祭壇の前" },
        { id: "cloisterGarth", ...near(c, 24, 18), note: "回廊に囲まれた庭の日時計" },
        { id: "scriptorium", ...near(c, 48, 14), note: "写字室の机の間" },
        { id: "refectory", ...near(c, 47, 19), note: "食堂の長い食卓の間" },
        { id: "graveyard", ...near(c, 14, 6), note: "修道士たちの墓地" },
        { id: "topStairs", x: 42, y: 11, note: "修道院の段から最上段へ登る階段" }
      ],
      activityZones: [{ id: "abbeyTerrace", x: 28, y: 23 }],
      quietZones: [{ id: "graves", ...near(c, 14, 6) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "orchard"], ["entry", "gardenStairs"], ["entry", "herbGarden"], ["entry", "well"], ["entry", "abbeyStairs"], ["entry", "chapel"],
      ["entry", "cloisterGarth"], ["entry", "scriptorium"], ["entry", "refectory"], ["entry", "graveyard"], ["entry", "topStairs"]
    ],
    protectedRoutes: [
      { id: "pilgrim-switchback", from: "entry", to: "primaryLandmarkAccess", waypoints: [[6, 44], [45, 44], [45, 31], [10, 31], [10, 24], [42, 24], [42, 10], [34, 10], [34, 6]], minWidth: 2, purpose: "下の門から果樹園、菜園、修道院の段の道を之字に登り、最上段の鐘楼の大鐘の下まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 34.5, y: 7.5, zoom: 0.7, player: { x: 34.5, y: 11.5 }, note: "Primary Landmark: the open belfry and its great bell above the monks' graves, at the top of the switchback." },
      { name: "arrival", x: 8.5, y: 43.5, zoom: 0.85, player: { x: 6.5, y: 44.5 }, note: "Entry: the lower gate and the orchard path in the morning mist." },
      { name: "gardens", x: 24.5, y: 30.5, zoom: 0.7, player: { x: 24.5, y: 31.5 }, note: "The terraced herb and vegetable gardens with their well." },
      { name: "chapel", x: 9.5, y: 17.5, zoom: 0.85, player: { x: 9.5, y: 19.5 }, note: "The abbey chapel: violet runner, pews and the small altar." },
      { name: "cloister", x: 28.5, y: 18.5, zoom: 0.75, player: { x: 28.5, y: 22.5 }, note: "The small cloister round its herb garth, well and sundial." },
      { name: "scriptorium", x: 48.5, y: 16.5, zoom: 0.8, player: { x: 48.5, y: 17.5 }, note: "Scriptorium (north) and refectory (south) of the east range." },
      { name: "overview", x: 28, y: 25, zoom: 0.4, player: { x: 28.5, y: 31.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "最上段の開放の鐘楼の大鐘。石の列柱に囲まれ、墓地を見下ろす。四段の之字の道の終点で、representative に金の光で読める。",
      "苔むした擁壁の段、果樹園、菜園、礼拝堂、小さな回廊、写字室、食堂、墓地、鐘楼で、丘の修道院として読める。",
      "下の門から果樹園、菜園、修道院の段、最上段まで之字の土の道。幅2以上で、階段が各擁壁を貫く。",
      "畝の薬草と野菜は菜園、本と巻物は写字室、パンと杯は食堂、墓の花と蝋燭は墓地、縄は鐘楼に限定した。",
      "疎。段の草地と霧の余白を意図して残した。",
      "擁壁と建物の壁、柱、墓石、木は blocking。道と階段と畝の間は床。見た目と一致する。",
      "朝霧の緑と金。細かい段の積み重ねで、他の9マップの軸線構図とは異なる。",
      "organic（曲がる道と果樹園）+ landmark-chain（果樹園→菜園→礼拝堂→回廊→鐘楼）+ layered（四つの段）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function monasterySource() {
  const { c, scene, review } = designMonastery();
  return castleSource(c, {
    canonicalId: "FM11-09", id: "fm11-09", name: "修道院",
    description: "朝霧の丘の修道院。苔むした擁壁の四つの段を之字の土の道が登り、果樹園、菜園、礼拝堂と小さな回廊、墓地を経て、最上段の開放の鐘楼の大鐘に至る。",
    tags: ["monastery", "abbey", "terraces", "bell-tower", "organic", "mist"], scene, review
  });
}
