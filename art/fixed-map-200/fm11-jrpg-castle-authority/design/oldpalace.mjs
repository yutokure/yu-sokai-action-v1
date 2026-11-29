// FM11-10 廃れた旧王宮 — the abandoned old palace under the moon (L, 64x56).
//
// A broken building that keeps its geometry. A processional avenue of fallen
// columns climbs from the ruined gate to the Great Rotunda, whose dome has
// collapsed: the royal crest, a gold sun inside blue and white rings with a
// sunburst of rays, still lies in the floor under a shaft of moonlight, cracked and
// overgrown. North, through the breached wall, the old throne alcove with one
// throne upright under moss and one on its side and the barred door of the crypt;
// west the burnt library; east the banquet hall with a hole in its floor. Sparse,
// silver-violet, with pale wisps drifting where people used to be.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 64, H = 56;
const CX = 32, CY = 26;              // the rotunda's centre (between cells 31/32 and 25/26)
const mx = x => W - 1 - x;

export function designOldPalace() {
  const c = new Castle({ width: W, height: H, seed: 1110 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx = CX, cy = CY) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  const ang = (x, y) => Math.atan2(y + 0.5 - CY, x + 0.5 - CX);
  const decay = (x, y, seed, amount) => c.noise(x + seed, y - seed, 2.2, 2) < amount;

  // ------------------------------------------------------------- the grounds
  c.fillAll("wRuin");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.72, "wRuinMoss");
  c.paint((x, y) => c.noise(x + 12, y, 5, 2) > 0.8, "wRuinDark");
  const ground = (x, y) => (c.noise(x, y, 5, 2) > 0.58 ? "mossDeep" : c.noise(x + 20, y, 3, 2) > 0.7 ? "marbleRuin" : c.noise(x, y + 11, 4, 2) > 0.64 ? "grassDeep" : "cobbleMoss");
  // Pale ashlar outlines of the surviving buildings, with breaches where the stone has fallen.
  c.ring(CX, CY, 12.6, 14.8, "wRuinPale");
  for (const [x0, y0, x1, y1] of [[22, 2, 41, 13], [2, 13, 16, 37], [47, 13, 61, 37], [2, 39, 16, 54], [48, 39, 62, 54]]) {
    c.frame(x0, y0, x1, y1, "wRuinPale", 2);
    c.paint((x, y) => inside(x, y, x0, y0, x1, y1) && !inside(x, y, x0 + 2, y0 + 2, x1 - 2, y1 - 2) && decay(x, y, 71, 0.2), "wRuinMoss");
  }
  // The forecourt and its avenue.
  c.rect(18, 40, 46, 53, "moss"); c.paint((x, y) => inside(x, y, 18, 40, 46, 53), ground);
  c.rect(29, 36, 34, 53, "marbleRuin"); c.paint((x, y) => inside(x, y, 29, 36, 34, 53) && decay(x, y, 3, 0.34), (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "mossDeep" : "cobbleMoss"));
  c.rect(31, 36, 32, 53, "marbleDusk"); c.paint((x, y) => inside(x, y, 31, 36, 32, 53) && decay(x, y, 9, 0.3), "cobbleMoss");
  // The Great Rotunda: the crest in the floor.
  c.disc(CX, CY, 12.6, "marbleRuin");
  c.ring(CX, CY, 9.0, 12.6, "marbleRuin");
  c.ring(CX, CY, 5.8, 9.0, "marbleDusk");
  c.paint((x, y) => { const r = d(x, y); return r >= 5.8 && r < 9.0 && Math.floor(((ang(x, y) + Math.PI) / (Math.PI * 2)) * 16) % 2 === 0; }, "marbleGold");   // sunburst rays
  c.ring(CX, CY, 4.4, 5.8, "marbleWhite");
  c.ring(CX, CY, 3.0, 4.4, "marbleBlue");
  c.disc(CX, CY, 3.0, "marbleGold");
  c.disc(CX, CY, 1.4, "marbleRose");
  // The floor is cracked and overgrown, more so towards the wall.
  c.paint((x, y) => { const r = d(x, y); return r < 12.6 && decay(x, y, 5, 0.1 + 0.34 * (r / 12.6) ** 2); }, (x, y) => (c.noise(x, y, 1.6, 1) > 0.5 ? "mossDeep" : "stoneMoss"));
  c.paint((x, y) => { const r = d(x, y); return r < 12.6 && r > 10.5 && decay(x, y, 15, 0.3); }, "grassDeep");
  // Doors and breaches in the rotunda's wall.
  c.rect(30, 36, 33, 40, "marbleRuin"); c.rect(30, 11, 33, 15, "marbleRuin"); c.rect(17, 24, 22, 27, "marbleRuin"); c.rect(42, 24, 47, 27, "marbleRuin");
  for (const [a, w] of [[0.62, 3], [2.6, 3], [3.75, 2], [5.6, 3]]) {
    for (let r = 11.5; r <= 14.8; r += 0.4) for (let k = -w / 2; k <= w / 2; k += 0.5) {
      const x = Math.floor(CX + r * Math.cos(a) - k * Math.sin(a)), y = Math.floor(CY + r * Math.sin(a) + k * Math.cos(a));
      if (c.interior(x, y)) c.set(x, y, c.noise(x, y, 1.5, 1) > 0.5 ? "mossDeep" : "marbleRuin");
    }
  }
  // North: the throne alcove with a dais gone to moss, and the barred crypt door.
  c.rect(23, 3, 40, 12, "marbleRuin"); c.paint((x, y) => inside(x, y, 23, 3, 40, 12) && decay(x, y, 21, 0.3), ground);
  c.paint((x, y) => inside(x, y, 26, 3, 37, 8) && d(x, y, 32, 5) < 5.2, "marbleGrey");
  c.paint((x, y) => inside(x, y, 26, 3, 37, 8) && d(x, y, 32, 5) < 3.6, "marbleDusk");
  c.paint((x, y) => inside(x, y, 26, 3, 37, 8) && d(x, y, 32, 5) < 2.0, "marbleGold");
  c.paint((x, y) => inside(x, y, 26, 3, 37, 8) && decay(x, y, 31, 0.22), "mossDeep");
  c.rect(30, 12, 33, 15, "marbleRuin");
  // West: the burnt library in three rooms.
  c.rect(3, 14, 15, 36, "woodRot"); c.paint((x, y) => inside(x, y, 3, 14, 15, 36), (x, y) => (decay(x, y, 41, 0.32) ? "mossDeep" : (x + y) % 2 === 0 ? "woodDark" : "woodWorn"));
  for (const y of [21, 29]) { c.rect(2, y, 16, y, "wRuinDark"); c.rect(5, y, 6, y, "woodRot"); c.rect(12, y, 13, y, "woodRot"); c.rect(9, y, 9, y, "woodRot"); }
  c.rect(16, 24, 16, 27, "marbleRuin"); c.rect(16, 24, 22, 27, "marbleRuin");
  // East: the banquet hall, with a hole in its floor.
  c.rect(48, 14, 60, 36, "marbleRuin"); c.paint((x, y) => inside(x, y, 48, 14, 60, 36), (x, y) => (decay(x, y, 51, 0.32) ? "mossDeep" : (x + y) % 2 === 0 ? "marbleGrey" : "marbleRuin"));
  c.rect(42, 24, 47, 27, "marbleRuin");
  c.rect(52, 24, 55, 27, "wPit"); c.ring(53.5, 26, 2.0, 3.2, "mossDeep");
  c.rect(52, 24, 55, 27, "wPit");
  // Gardens: the dry fountain (south-west) and the roofless chapel (south-east).
  c.rect(3, 40, 15, 53, "grassDeep"); c.paint((x, y) => inside(x, y, 3, 40, 15, 53), ground);
  c.disc(9, 46.5, 3.6, "stoneMoss"); c.disc(9, 46.5, 2.0, "dirtDark");
  c.rect(49, 40, 61, 53, "mossDeep"); c.paint((x, y) => inside(x, y, 49, 40, 61, 53), ground);
  c.rect(52, 42, 58, 48, "marbleRuin"); c.paint((x, y) => inside(x, y, 52, 42, 58, 48) && decay(x, y, 61, 0.34), "mossDeep");
  c.rect(15, 46, 18, 47, "cobbleMoss"); c.rect(46, 46, 49, 47, "cobbleMoss");
  c.rect(15, 24, 15, 27, "marbleRuin");

  // ------------------------------------------------------------- reserve
  c.reserveRect(29, 36, 34, 53); c.reserveRect(30, 11, 33, 40); c.reserveRect(17, 24, 47, 27); c.reserveRect(30, 28, 33, 35);
  c.reserveRect(30, 17, 33, 25);

  // ------------------------------------------------------------- the rotunda's ruins
  c.tryAll([["ruinedColumnMoss", 22, 20], ["columnCracked", 20, 30], ["ruinedColumn", 25, 14], ["ruinedColumnMoss", 39, 16], ["columnRuin", 43, 30], ["ruinedColumn", 36, 38], ["ruinedColumnMoss", 26, 38], ["ruinedColumn", 21, 32],
    ["columnRuin", 41, 20], ["knightBroken", 24, 18], ["knightRuin", 40, 32], ["guardianRuin", 27, 12], ["guardianRuin", 36, 12], ["brokenArchMoss", 29, 36], ["brokenArchMoss", 34, 36], ["brokenArchMoss", 29, 12], ["brokenArchMoss", 34, 12],
    ["ruinedColumn", 38, 22], ["ruinedColumnMoss", 24, 34], ["fallen-log", 22, 22]]);
  // ------------------------------------------------------------- the throne alcove
  c.putAll([["throneRuin", 31, 5], ["throneFallen", 34, 6]]);
  c.tryAll([["columnRuin", 24, 4], ["columnRuin", 39, 4], ["columnCracked", 24, 9], ["columnRuin", 39, 9], ["knightBroken", 27, 4], ["knightRuin", 36, 4], ["sarcophagusRuin", 27, 9], ["sarcophagusRuin", 36, 9], ["portcullisRust", 30, 3], ["portcullisRust", 32, 3],
    ["altarRuin", 29, 8], ["gargoyleRuin", 25, 11], ["gargoyleRuin", 38, 11], ["treeDead", 25, 6]]);
  // ------------------------------------------------------------- the burnt library
  for (const [y0] of [[14], [22], [30]]) { for (const x of [3, 5, 7, 10, 12, 14]) c.tryAll([["shelfRuin", x, y0]]); }
  c.tryAll([["banquetRuin", 5, 17], ["banquetRuin", 11, 17], ["chairRuin", 4, 17], ["chairRuin", 7, 18], ["chairRuin", 10, 17], ["banquetRuin", 4, 25], ["banquetRuin", 11, 25], ["chairRuin", 8, 26], ["chairRuin", 13, 24],
    ["banquetRuin", 5, 33], ["longBook", 11, 33], ["chairRuin", 7, 33], ["chairRuin", 10, 34], ["lectern", 14, 17], ["lectern", 3, 25], ["hearthCold", 15, 34], ["crateRuin", 3, 35], ["barrelRuin", 14, 35], ["globe", 8, 22], ["bedRuin", 3, 32]]);
  // ------------------------------------------------------------- the banquet hall
  for (const x of [50, 52, 56, 58]) for (const y of [16, 18, 20, 30, 32, 34]) c.tryAll([["banquetRuin", x, y]]);
  c.tryAll([["chairRuin", 49, 17], ["chairRuin", 52, 21], ["chairRuin", 57, 19], ["chairRuin", 50, 31], ["chairRuin", 55, 33], ["chairRuin", 59, 31], ["hearthCold", 60, 15], ["hearthCold", 60, 35], ["barrelRuin", 49, 35], ["barrelRuin", 59, 22], ["crateRuin", 49, 14], ["columnRuin", 48, 22], ["columnCracked", 60, 28], ["throneFallen", 54, 15], ["knightBroken", 57, 22]]);
  // ------------------------------------------------------------- the forecourt: the fallen avenue
  for (let y = 38; y <= 52; y += 3) { c.tryAll([[y % 2 ? "ruinedColumnMoss" : "columnRuin", 27, y], [y % 2 ? "columnCracked" : "ruinedColumn", 36, y]]); }
  c.tryAll([["knightBroken", 25, 41], ["knightRuin", 38, 44], ["knightBroken", 24, 49], ["knightRuin", 39, 50], ["guardianRuin", 28, 52], ["guardianRuin", 35, 52], ["brokenArchMoss", 29, 52], ["brokenArchMoss", 34, 52],
    ["gargoyleRuin", 26, 46], ["treeDead", 21, 43], ["treeDead", 43, 47], ["tree", 20, 51], ["tree", 44, 41], ["hedgeWild", 23, 40], ["hedgeWild", 40, 40], ["hedgeWild", 22, 47], ["hedgeWild", 41, 49], ["wellRuin", 23, 45], ["crateRuin", 41, 43]]);
  // ------------------------------------------------------------- gardens
  c.tryAll([["wellRuin", 9, 46], ["hedgeWild", 5, 42], ["hedgeWild", 6, 42], ["hedgeWild", 12, 42], ["hedgeWild", 13, 42], ["treeDead", 4, 44], ["tree", 13, 50], ["treeDead", 5, 51], ["benchStone", 7, 49], ["benchStoneV", 12, 46], ["knightRuin", 4, 47], ["guardianRuin", 14, 44], ["fallen-log", 8, 52], ["ruinedColumnMoss", 11, 44]]);
  c.tryAll([["altarRuin", 55, 43], ["ruinTree", 54, 45], ["columnRuin", 52, 42], ["columnRuin", 58, 42], ["columnCracked", 52, 48], ["ruinedColumnMoss", 58, 48], ["pewRuin", 53, 47], ["pewRuin", 56, 47], ["graveMoss", 50, 51], ["graveMoss", 53, 51], ["graveMoss", 56, 51], ["graveMoss", 59, 51], ["treeDead", 61, 41], ["tree", 50, 42], ["hedgeWild", 49, 44], ["hedgeWild", 49, 50]]);

  const repair = c.ensureConnected(() => "wRuin");
  c.seal("wRuin");

  // ------------------------------------------------------------- decoration
  // The rotunda: moonlit dust, fallen stone, wisps where the court once stood.
  c.decoAll([["stardust", 31, 25], ["stardust", 32, 26], ["moon-symbol", 31, 26], ["sun-symbol", 32, 25]]);
  c.scatterDeco(["rubble", "leaf-litter", "moss-patch", "fern", "lichen-patch", "cracked-plaster", "grass-tuft", "wildflower-cluster"], { region: (x, y) => d(x, y) < 12.6 && d(x, y) > 3.2, count: 70, spacing: 1.8, allowOn: s => ![c.tok("marbleGold"), c.tok("marbleBlue")].includes(s) });
  c.scatterDeco(["rubble", "cracked-plaster", "moss-patch"], { region: (x, y) => d(x, y) <= 3.2 && d(x, y) > 1.8, count: 4, spacing: 2.4 });
  for (const [x, y] of [[26, 22], [38, 24], [30, 33], [35, 19], [22, 28], [41, 28], [28, 16], [33, 30]]) c.deco("ghost-wisp", x, y);
  // Avenue: banners rotted on their poles, a dropped crown's worth of coin.
  for (let y = 38; y <= 52; y += 3) { c.deco("bannerFaded", 28, y + 1); c.deco("bannerFaded", 35, y + 1); }
  c.decoAll([["crestFaded", 31, 52], ["crestFaded", 32, 52], ["torn-drape", 30, 44], ["coin-pile", 33, 48], ["rubble", 31, 41], ["rubble", 32, 47], ["ghost-wisp", 30, 42], ["ghost-wisp", 33, 50], ["feather-scatter", 31, 45], ["skull", 32, 39], ["rat-hole", 36, 41], ["rat-hole", 27, 49]]);
  c.scatterDeco(["tall-grass", "grass-tuft", "wildflower-cluster", "fern", "leaf-litter", "moss-patch", "ivy-sprig", "rubble", "bramble-sprig"], { region: (x, y) => inside(x, y, 18, 40, 46, 53) && !inside(x, y, 29, 36, 34, 53), count: 90, spacing: 1.6, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("grassDeep"), c.tok("cobbleMoss"), c.tok("marbleRuin")].includes(s) });
  // Throne alcove.
  c.decoAll([["crestFaded", 32, 3], ["tapestryFaded", 28, 3], ["tapestryFaded", 36, 3], ["bannerFaded", 26, 3], ["bannerFaded", 38, 3], ["torn-drape", 29, 4], ["torn-drape", 35, 4], ["candle", 30, 6], ["grave-candle", 33, 7], ["grave-candle", 29, 8], ["cobweb", 25, 3], ["cobweb", 39, 3], ["cobweb", 25, 12], ["cobweb", 39, 12],
    ["crossed-weapons", 24, 6], ["shieldFaded", 24, 7], ["shieldFaded", 39, 6], ["ivy-sprig", 31, 4], ["vine-runner", 34, 5], ["skull", 36, 8], ["bone-pile", 28, 7], ["rubble", 30, 9], ["rubble", 35, 9], ["ghost-wisp", 32, 7], ["chain-coil", 31, 3]]);
  // Library: burnt pages, ash, the dust of readers.
  c.scatterDeco(["book", "scroll", "book-stack", "ash-pile", "rubble", "cobweb", "leaf-litter", "torn-drape", "rat-hole", "ember-fissure"], { region: (x, y) => inside(x, y, 3, 14, 15, 36), count: 56, spacing: 1.7 });
  c.decoAll([["candle", 5, 18], ["grave-candle", 11, 18], ["ghost-wisp", 8, 28], ["ghost-wisp", 6, 34], ["ghost-wisp", 10, 18], ["torn-drape", 3, 24], ["torn-drape", 15, 22], ["tapestryFaded", 9, 14], ["bannerFaded", 4, 15], ["bannerFaded", 14, 15]]);
  // Banquet hall: spoiled feast on the tables, wine stains, a chandelier of cobwebs.
  c.scatterDeco(["dish-set", "cup", "bottle", "bread-tray", "fruit-display", "candle", "cobweb", "fluid-stain", "bone-pile", "rubble", "leaf-litter", "torn-drape"], { region: (x, y) => inside(x, y, 48, 14, 60, 36), count: 56, spacing: 1.7 });
  c.decoAll([["ghost-wisp", 55, 20], ["ghost-wisp", 51, 32], ["tapestryFaded", 54, 14], ["bannerFaded", 49, 14], ["bannerFaded", 59, 14], ["grave-candle", 52, 17], ["ivy-sprig", 60, 20], ["vine-runner", 48, 30], ["skull", 54, 30], ["ember-fissure", 60, 14]]);
  // Gardens and chapel.
  c.scatterDeco(["tall-grass", "grass-tuft", "wildflower-cluster", "fern", "bramble-sprig", "moss-patch", "leaf-litter", "lichen-patch", "small-mushroom"], { region: (x, y) => inside(x, y, 3, 40, 15, 53) || inside(x, y, 49, 40, 61, 53), count: 90, spacing: 1.7 });
  c.decoAll([["moss-patch", 9, 46], ["pebble-cluster", 8, 45], ["bone-pile", 10, 47], ["ghost-wisp", 9, 44], ["ghost-wisp", 55, 46], ["candle", 54, 43], ["grave-candle", 55, 44], ["grave-candle", 56, 43], ["incense-burner", 53, 43], ["cobweb", 52, 42], ["torn-drape", 57, 42], ["moon-symbol", 55, 42],
    ["flower", 50, 51], ["flower", 53, 51], ["daisy", 56, 51], ["flower", 59, 51], ["ghost-wisp", 54, 51]]);

  // ------------------------------------------------------------- lights
  const moon = "#cfd8ff", wisp = "#9ae8d8", cold = "#9a8ad8", dim = "#b8a8e8";
  c.light(CX, CY, 16, moon, 0.62); c.light(CX, CY, 10, "#e8eeff", 0.42); c.light(CX, CY, 4, "#ffffff", 0.34);
  c.light(32, 6, 9, moon, 0.38); c.light(32, 5, 3, "#fff0c0", 0.18);
  c.light(9, 25, 11, cold, 0.22); c.light(54, 25, 11, cold, 0.22); c.light(53.5, 26, 4, "#6a7ad8", 0.34);
  c.light(32, 46, 11, dim, 0.26); c.light(9, 46.5, 8, "#bfe0ff", 0.22); c.light(55, 45.5, 8, dim, 0.26);
  for (const [x, y] of [[26, 22], [38, 24], [30, 33], [35, 19], [22, 28], [41, 28], [28, 16], [33, 30], [30, 42], [33, 50], [8, 28], [6, 34], [10, 18], [55, 20], [51, 32], [9, 44], [55, 46], [54, 51], [32, 7]]) c.light(x + 0.5, y + 0.5, 3.2, wisp, 0.36, { flicker: 0.1 });
  for (const [x, y] of [[54, 43.5], [29.5, 8.5], [5, 18], [11, 18]]) c.light(x, y, 2.8, "#ffd08a", 0.24, { flicker: 0.1 });

  const scene = {
    id: "fm11-10-moon-ruin",
    name: "廃れた旧王宮 — 月下の廃墟",
    description: "Silver-violet moonlight pouring through the collapsed dome onto the cracked royal crest, cold shadow elsewhere and pale green wisps drifting through the roofless halls.",
    coreStyle: {
      theme: "core:scene-gothic-horror",
      decorationDensity: 0,
      palette: { base: "#3a3a4e", secondary: "#56566e", line: "#b8bcd8", accent: "#7a6ab0", emissive: "#9ae8d8", outline: "#0e0e18", body: "#6a6a7a", surface: "#8a8a9a", trim: "#4a4a5c", metal: "#7a7a88", fabric: "#5a4a5a", detail: "#a8aac0", light: "#d8e0ff", leaf: "#3a5a46", stem: "#3a2e2a", petal: "#8a7a9a" }
    },
    lighting: { ambientColor: "#6a6ea8", ambientIntensity: 0.6 },
    fog: { mode: "low-ground", color: "#8a8ec0", opacity: 0.13, speed: 0.03, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#8a8aff", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.26, blur: 1.6 }, { type: "vignette", strength: 0.38 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "reveal", "axis"],
    densityClass: "sparse",
    themeStatement: "月下の廃れた旧王宮。折れた円柱の参道が壊れた門から丸天井の落ちた大円堂へ伸び、床には割れて苔むした王家の紋章（金の太陽、青と白の輪、放射の光条）が月光の柱の下に残る。北の崩れた壁の向こうに、苔むして立つ玉座と倒れた玉座の旧玉座所と地下霊廟の閉ざされた格子戸。西に焼けた図書室、東に床に穴の空いた宴の間、南に涸れた噴水の庭と屋根のない礼拝堂。かつて人のいた場所を、青白い鬼火が漂う。",
    primaryLandmark: { type: "crest-mosaic-rotunda", description: "天蓋の落ちた大円堂の床に残る王家の紋章の象嵌（金の太陽と青・白の輪、十六の光条。月光の柱がそこへ落ち、参道の軸線とすべての壊れた壁の穴がこの円に向かう。ゲーム開始時のプレイヤーはその中心に立つ）", cells: [[31, 25], [32, 25], [31, 26], [32, 26]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 51, passableRequired: true, note: "壊れた門の内側、参道の起点" },
      primaryLandmarkAccess: { x: 31, y: 27, passableRequired: true, note: "紋章の中心の南、金の太陽の縁" },
      exit: null,
      secondaryLandmarks: [
        { id: "ruinedGate", x: 31, y: 50, note: "壊れた門の拱門の間" },
        { id: "fallenAvenue", x: 31, y: 44, note: "折れた円柱が並ぶ参道の中ほど" },
        { id: "rotundaSouth", x: 31, y: 37, note: "大円堂の南の入口" },
        { id: "throneAlcove", ...near(c, 32, 7), note: "北の旧玉座所、苔むして立つ玉座の前" },
        { id: "cryptDoor", x: 32, y: 4, note: "地下霊廟の閉ざされた格子戸の前" },
        { id: "library", ...near(c, 9, 26), note: "西の焼けた図書室の中ほど" },
        { id: "banquetHall", ...near(c, 54, 20), note: "東の宴の間、崩れた食卓の間" },
        { id: "floorHole", ...near(c, 51, 25), note: "宴の間の床の穴の縁" },
        { id: "dryFountain", ...near(c, 9, 44), note: "南西の庭の涸れた噴水" },
        { id: "chapel", ...near(c, 55, 46), note: "南東の屋根のない礼拝堂の祭壇の前" }
      ],
      activityZones: [{ id: "crestFloor", x: 32, y: 30 }],
      quietZones: [{ id: "throneAlcoveQuiet", ...near(c, 30, 7) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "ruinedGate"], ["entry", "fallenAvenue"], ["entry", "rotundaSouth"], ["entry", "throneAlcove"], ["entry", "cryptDoor"],
      ["entry", "library"], ["entry", "banquetHall"], ["entry", "floorHole"], ["entry", "dryFountain"], ["entry", "chapel"]
    ],
    protectedRoutes: [
      { id: "fallen-avenue", from: "entry", to: "primaryLandmarkAccess", waypoints: [[31, 51], [31, 27]], minWidth: 4, purpose: "壊れた門から折れた円柱の参道、大円堂の南の入口を通って紋章の中心まで" },
      { id: "rotunda-to-throne", from: "primaryLandmarkAccess", to: "cryptDoor", waypoints: [[31, 27], [31, 10], [32, 10], [32, 4]], minWidth: 3, purpose: "紋章の中心から北の崩れた壁を抜けて旧玉座所、地下霊廟の格子戸の前まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 32, y: 26, zoom: 0.6, player: { x: 32.5, y: 31.5 }, note: "Primary Landmark: the royal crest in the Great Rotunda's cracked floor under the moonlight shaft, ruined columns and wisps round it." },
      { name: "arrival", x: 31.5, y: 47.5, zoom: 0.8, player: { x: 31.5, y: 50.5 }, note: "Entry: the ruined gate and the avenue of fallen columns leading north to the rotunda." },
      { name: "throne-alcove", x: 32, y: 7.5, zoom: 0.85, player: { x: 32.5, y: 10.5 }, note: "The old throne alcove: one throne upright under moss, one on its side, the barred crypt door." },
      { name: "library", x: 9.5, y: 25.5, zoom: 0.7, player: { x: 9.5, y: 26.5 }, note: "The burnt library: ruined shelves, tables and pages under ash." },
      { name: "banquet-hall", x: 54.5, y: 24.5, zoom: 0.7, player: { x: 51.5, y: 25.5 }, note: "The banquet hall: broken tables, a hole in the floor, wisps." },
      { name: "chapel", x: 55.5, y: 46.5, zoom: 0.85, player: { x: 55.5, y: 49.5 }, note: "The roofless chapel with its overgrown altar and graves." },
      { name: "overview", x: 32, y: 28, zoom: 0.35, player: { x: 31.5, y: 32.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "天蓋の落ちた大円堂の床に割れて残る王家の紋章（金の太陽、青と白の輪、十六の光条）に月光の柱が落ちる。開始時のプレイヤーはその中心に立ち、representative の中心に円として読める。",
      "折れた円柱の参道、苔と瓦礫、倒れた玉座、焼けた書架、崩れた食卓、涸れた噴水、青白い鬼火で、廃れた旧王宮として読める。",
      "壊れた門から参道、大円堂の南の入口を通って紋章の中心へ、さらに北の崩れた壁を抜けて旧玉座所へ。幅3以上。",
      "書と灰は図書室、食卓の食器と蜘蛛の巣は宴の間、棺と墓は礼拝堂、鬼火は人のいた場所に限定した。",
      "疎。広い廃墟の石の余白を意図して残した。",
      "壁の輪と柱、像、家具は blocking。崩れた壁の穴と参道は床。宴の間の床の穴は壁。overlay と一致する。",
      "銀紫の月光と青白い鬼火。紋章の円は正門の軸線や円卓の間とは別の、壊れて苔むした円。",
      "fragmented（崩れた壁で分かれた棟）+ reveal + axis（参道）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function oldPalaceSource() {
  const { c, scene, review } = designOldPalace();
  return castleSource(c, {
    canonicalId: "FM11-10", id: "fm11-10", name: "廃れた旧王宮",
    description: "月下の廃れた旧王宮。折れた円柱の参道の先、天蓋の落ちた大円堂の床に王家の紋章が割れて苔むし、月光の柱がそれを照らす。旧玉座所、焼けた図書室、宴の間、屋根のない礼拝堂を、青白い鬼火が漂う。",
    tags: ["ruin", "old-palace", "abandoned", "rotunda", "crest", "fragmented", "moonlit"], scene, review
  });
}
