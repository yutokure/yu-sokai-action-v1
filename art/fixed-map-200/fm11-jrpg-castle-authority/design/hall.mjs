// FM11-02 王宮大広間 — the great hall of the royal palace on a feast night (M, 64x40).
//
// A wide parquet hall under candle chandeliers, set for a banquet: four long
// tables run the length of the hall either side of a crimson aisle, a head table
// is split to leave the aisle open, hearths glow in the side bays and a service
// kitchen (west) and a pantry (east) open off the hall. At the far end the Grand
// Staircase rises in three flights (a broad central flight and two side flights)
// to a gallery hung with the realm's tapestries and crest.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 64, H = 40;
const mx = x => W - 1 - x;           // mirror about the axis between cells 31 and 32

export function designHall() {
  const c = new Castle({ width: W, height: H, seed: 1102 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

  // ------------------------------------------------------------- shell
  c.fillAll("wStoneDark");
  // The hall: parquet with a marble border.
  c.rect(8, 10, 55, 32, "woodHall");
  c.paint((x, y) => inside(x, y, 8, 10, 55, 32) && (Math.floor(x / 2) + y) % 2 === 0, "wood");
  c.paint((x, y) => inside(x, y, 8, 10, 55, 10) || inside(x, y, 8, 32, 55, 32) || inside(x, y, 8, 10, 9, 32) || inside(x, y, 54, 10, 55, 32), "marbleGrey");
  // The crimson aisle with gold edging.
  c.rect(29, 10, 34, 32, "carpetCrimson");
  c.rect(28, 10, 28, 32, "carpetGold"); c.rect(35, 10, 35, 32, "carpetGold");
  // Gallery, the three flights and their balustrades.
  c.rect(14, 1, 49, 3, "marbleWhite");
  c.rect(14, 1, 49, 1, "marbleGold");
  c.rect(14, 3, 49, 3, "marbleGrey");
  for (let y = 4; y <= 9; y++) {
    c.rect(22, y, 41, y, (y % 2 === 0) ? "marbleWhite" : "marbleBlue");
    c.rect(14, y, 20, y, (y % 2 === 0) ? "marbleRose" : "marbleGrey");
    c.rect(43, y, 49, y, (y % 2 === 0) ? "marbleRose" : "marbleGrey");
  }
  c.rect(21, 4, 21, 9, "wStonePale"); c.rect(42, 4, 42, 9, "wStonePale");
  c.rect(29, 4, 34, 9, "carpetCrimson");
  c.rect(28, 4, 28, 9, "carpetGold"); c.rect(35, 4, 35, 9, "carpetGold");
  c.rect(14, 10, 19, 10, "marbleGrey"); c.rect(44, 10, 49, 10, "marbleGrey");
  // The entrance: a six-cell doorway and a small vestibule with a guard post.
  c.rect(22, 33, 41, 38, "wStonePale");
  c.rect(23, 34, 40, 38, "stoneWarm");
  c.paint((x, y) => inside(x, y, 23, 34, 40, 38) && (x + y) % 2 === 0, "marbleGrey");
  c.rect(29, 33, 34, 38, "carpetCrimson"); c.rect(28, 34, 28, 38, "carpetGold"); c.rect(35, 34, 35, 38, "carpetGold");
  // Kitchen (west) and pantry (east).
  c.rect(1, 12, 6, 30, "wBrickWarm");
  c.rect(2, 13, 6, 30, "cobbleWarm");
  c.paint((x, y) => inside(x, y, 2, 13, 6, 30) && c.noise(x, y, 2.5, 2) > 0.62, "brickWarm");
  c.rect(57, 12, 62, 30, "wBrickWarm");
  c.rect(57, 13, 61, 30, "cobbleDark");
  c.paint((x, y) => inside(x, y, 57, 13, 61, 30) && c.noise(x + 5, y, 2.5, 2) > 0.62, "dirtDark");
  c.rect(7, 19, 7, 21, "stoneWarm"); c.rect(56, 19, 56, 21, "stoneWarm");
  // The hall's side bays (hearth nooks).
  c.rect(8, 17, 8, 19, "stoneDark"); c.rect(8, 25, 8, 27, "stoneDark"); c.rect(55, 17, 55, 19, "stoneDark"); c.rect(55, 25, 55, 27, "stoneDark");

  // ------------------------------------------------------------- reserve
  c.reserveRect(28, 1, 35, 38);                  // the aisle from the doorway to the gallery
  c.reserveRect(10, 21, 53, 22);                 // the cross-aisle
  c.reserveRect(7, 19, 9, 21); c.reserveRect(54, 19, 56, 21);   // service doors

  // ------------------------------------------------------------- grand staircase and gallery
  c.putAll([
    ["columnGold", 20, 3], ["columnGold", 43, 3], ["knightGold", 22, 2], ["knightGold", 41, 2], ["guardianGold", 26, 2], ["guardianGold", 37, 2],
    ["armorGold", 16, 2], ["armorGold", 47, 2], ["knight", 14, 2], ["knight", 49, 2], ["lectern", 18, 2], ["lectern", 45, 2],
    ["column", 22, 9], ["column", 41, 9], ["columnBanner", 20, 10], ["columnBanner", 43, 10]
  ]);
  c.tryAll([["benchStone", 24, 1], ["benchStone", 39, 1]]);
  // ------------------------------------------------------------- tables (west; the east side mirrors them)
  const dishes = ["banquetDish", "banquetFruit", "banquetBread", "banquetCandle", "banquetCup", "banquetBottle"];
  for (const tx of [15, 23]) {
    for (let y = 13; y <= 30; y++) {
      if (y === 21 || y === 22) continue;               // a cross-aisle through the tables
      const name = dishes[(y + tx) % dishes.length];
      c.put(name, tx, y, { strict: true });
      c.put(name, mx(tx) - 1, y, { strict: true });
    }
    for (let y = 13; y <= 30; y += 2) {
      if (y === 21) continue;
      c.put("chairRoyalE", tx - 1, y); c.put("chairRoyalW", tx + 2, y);
      c.put("chairRoyalW", mx(tx) + 1 + 1, y); c.put("chairRoyalE", mx(tx) - 2, y);
    }
  }
  // The head table (y = 11) is split to leave the aisle open; its guests sit facing it.
  for (let x = 15; x <= 25; x += 2) {
    const name = dishes[(x >> 1) % dishes.length];
    c.put(name, x, 11, { strict: true }); c.put(name, mx(x) - 1, 11, { strict: true });
    c.put("chairRoyalN", x, 12); c.put("chairRoyalN", mx(x) - 1, 12);
  }
  // Colonnade and side bays.
  for (const y of [12, 16, 20, 24, 28]) { c.tryAll([["columnBanner", 10, y], ["columnShield", mx(10), y]]); }
  c.putAll([["hearthWarm", 8, 18], ["hearthWarm", 8, 26], ["hearthWarm", 55, 18], ["hearthWarm", 55, 26]]);
  c.tryAll([["armorSteel", 9, 17], ["armorSteel", 9, 19], ["armorGold", 9, 25], ["armorGold", 9, 27], ["armorSteel", 54, 17], ["armorSteel", 54, 19], ["armorGold", 54, 25], ["armorGold", 54, 27],
    ["shelfOld", 9, 22], ["shelfOld", 54, 22], ["chairKnightE", 11, 22], ["chairKnightW", 52, 22], ["roundBooks", 11, 23], ["roundCup", 52, 23]]);
  // Kitchen.
  c.tryAll([["hearthWarm", 2, 13], ["hearthWarm", 4, 13], ["longBread", 3, 16], ["longDish", 3, 18], ["longFruit", 5, 23], ["longCup", 3, 26], ["barrel-stack", 2, 28], ["barrel-stack", 3, 28], ["crate-stack", 6, 27], ["cupboard", 2, 22], ["cupboard", 2, 24], ["crate-stack", 6, 14], ["handcart", 5, 29], ["roundDish", 5, 19]]);
  // Pantry.
  c.tryAll([["barrel-stack", 58, 14], ["barrel-stack", 59, 14], ["barrel-stack", 60, 14], ["barrel-stack", 58, 16], ["barrel-stack", 60, 16], ["crate-stack", 58, 18], ["crate-stack", 60, 18], ["cupboard", 61, 23], ["cupboard", 61, 25], ["barrel-stack", 58, 26], ["barrel-stack", 59, 26], ["crate-stack", 60, 28], ["crate-stack", 58, 28], ["longBottle", 58, 23], ["roundCup", 59, 25]]);
  // Vestibule guard post.
  c.putAll([["weaponRackBlade", 24, 34], ["weaponRackShield", 26, 34], ["weaponRackBlade", 37, 34], ["weaponRackShield", 39, 34], ["armorSteel", 24, 37], ["armorSteel", 39, 37], ["gargoyle", 26, 37], ["gargoyle", 37, 37]]);
  c.tryAll([["chairE", 25, 36], ["longCup", 24, 36], ["chairW", 39, 36]]);

  const repair = c.ensureConnected(() => "wStoneDark");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- decoration
  // Heraldry on the gallery.
  c.decoAll([
    ["crestGold", 31, 1], ["crestGold", 32, 1], ["tapestryRed", 28, 1], ["tapestryRed", 35, 1], ["tapestryBlue", 25, 1], ["tapestryBlue", 38, 1], ["tapestryRed", 18, 1], ["tapestryRed", 45, 1],
    ["bannerGold", 16, 1], ["bannerGold", 47, 1], ["bannerBlue", 21, 2], ["bannerBlue", 42, 2], ["shieldRed", 15, 1], ["shieldRed", 48, 1],
    ["brazier-flame", 23, 2], ["brazier-flame", 40, 2], ["sun-symbol", 31, 3], ["sun-symbol", 32, 3], ["candle-cluster", 30, 3], ["candle-cluster", 33, 3]
  ]);
  c.decoAll([["bannerGold", 28, 4], ["bannerGold", 35, 4], ["brazier-flame", 27, 9], ["brazier-flame", 36, 9], ["candle-cluster", 21, 3], ["candle-cluster", 42, 3], ["bannerBlue", 23, 5], ["bannerBlue", 40, 5], ["bannerRed", 17, 6], ["bannerRed", 46, 6]]);
  c.decoAll([["potted-plant", 14, 3], ["potted-plant", 49, 3], ["hanging-lantern", 21, 3], ["hanging-lantern", 42, 3], ["scroll", 18, 3], ["book", 45, 3]]);
  // Banners along the aisle and lanterns on the columns.
  for (const y of [12, 16, 20, 24, 28]) { c.deco("bannerRed", 29, y); c.deco("bannerRed", 34, y); c.deco("hanging-lantern", 11, y); c.deco("hanging-lantern", 52, y); }
  for (const y of [14, 18, 22, 26, 30]) { c.deco("candle-cluster", 29, y); c.deco("candle-cluster", 34, y); }
  // Table dressing: candles, cups and cloths where the guests sit.
  for (const y of [13, 17, 25, 29]) {
    c.deco("candle", 14, y); c.deco("candle", mx(14), y); c.deco("cup", 17, y + 1); c.deco("cup", mx(17), y + 1);
    c.deco("cup", 22, y); c.deco("cup", mx(22), y); c.deco("candle", 25, y + 1); c.deco("candle", mx(25), y + 1);
  }
  c.decoAll([["food-basket", 13, 20], ["food-basket", mx(13), 20], ["fruit-display", 19, 11], ["fruit-display", mx(19), 11], ["bread-tray", 20, 31], ["bread-tray", mx(20), 31], ["dish-set", 18, 31], ["dish-set", mx(18), 31]]);
  // Hearth bays.
  c.decoAll([["firewood", 8, 17], ["firewood", 8, 19], ["firewood", 55, 17], ["firewood", 55, 19], ["brazier-flame", 8, 22], ["brazier-flame", 55, 22], ["rug", 10, 26], ["rug", 53, 26], ["blanket", 10, 18], ["blanket", 53, 18],
    ["shield-display", 9, 27], ["crossed-weapons", 9, 17], ["shield-display", 54, 27], ["crossed-weapons", 54, 17]]);
  c.decoAll([["tapestryBlue", 9, 11], ["tapestryBlue", 54, 11], ["tapestryRed", 9, 31], ["tapestryRed", 54, 31], ["crossed-weapons", 9, 14], ["crossed-weapons", 54, 14], ["shieldBlue", 9, 29], ["shieldBlue", 54, 29]]);
  // Kitchen and pantry: working clutter that belongs to where food is made and kept.
  c.decoAll([["firewood", 2, 14], ["firewood", 4, 14], ["bread-tray", 3, 17], ["dish-set", 4, 18], ["fruit-display", 6, 23], ["cup", 4, 26], ["bucket", 5, 28], ["sack", 6, 28], ["food-basket", 2, 20], ["basket", 6, 20], ["broom", 6, 15], ["ash-pile", 3, 14], ["pumpkin-vine", 5, 17], ["herb-clump", 2, 26], ["herb-clump", 6, 22], ["steam-puff", 3, 15], ["steam-puff", 4, 15], ["fluid-stain", 5, 25]]);
  c.decoAll([["sack", 58, 20], ["sack", 60, 20], ["wheat-sheaf", 59, 19], ["bottle", 59, 23], ["cup", 58, 24], ["basket", 59, 28], ["rope-coil", 58, 17], ["bucket", 60, 27], ["cobweb", 58, 13], ["cobweb", 61, 13], ["rat-hole", 61, 20], ["grass-tuft", 60, 30]]);
  // Vestibule.
  c.decoAll([["signboard", 31, 37], ["bannerRed", 29, 35], ["bannerRed", 34, 35], ["hanging-lantern", 28, 36], ["hanging-lantern", 35, 36], ["cup", 24, 36], ["scroll", 25, 37], ["crossed-weapons", 30, 34], ["shieldBlue", 33, 34]]);
  c.scatterDeco(["candle", "cup", "rug", "leaf-litter"], { region: (x, y) => inside(x, y, 10, 11, 53, 31) && !inside(x, y, 12, 11, 51, 31), count: 6, spacing: 3 });

  // ------------------------------------------------------------- lights
  const candle = "#ffbd70", hearth = "#ff8a3a", warm = "#ffd49a", gold = "#ffe0a0";
  c.light(31.5, 21, 10, candle, 0.22);
  for (const x of [15.5, 23.5, 40.5, 48.5]) for (const y of [14, 20, 26, 31]) c.light(x + 0.5, y, 3.8, candle, 0.4, { flicker: 0.07 });
  for (const y of [14, 18, 22, 26, 30]) { c.light(29.5, y + 0.5, 3.4, warm, 0.34, { flicker: 0.05 }); c.light(34.5, y + 0.5, 3.4, warm, 0.34, { flicker: 0.05 }); }
  for (const [x, y] of [[8.5, 18.5], [8.5, 26.5], [55.5, 18.5], [55.5, 26.5]]) c.light(x, y, 5.2, hearth, 0.74, { flicker: 0.13 });
  c.light(31.5, 6, 11, gold, 0.5, { flicker: 0.03 }); c.light(31.5, 2, 6, "#fff0c0", 0.4);
  for (const x of [23.5, 40.5]) c.light(x, 2.5, 3.2, hearth, 0.5, { flicker: 0.12 });
  for (const x of [16.5, 47.5]) c.light(x, 5, 4.4, warm, 0.3);
  c.light(3.5, 14, 4, hearth, 0.58, { flicker: 0.12 }); c.light(5.5, 14, 3.4, hearth, 0.5, { flicker: 0.12 }); c.light(4, 22, 6, warm, 0.4); c.light(4, 27, 4, candle, 0.3);
  c.light(59.5, 20, 6, "#ffb870", 0.3); c.light(59.5, 27, 4, candle, 0.22);
  c.light(31.5, 36, 6, "#ffb870", 0.46, { flicker: 0.06 }); c.light(25, 36, 3, candle, 0.34); c.light(38.5, 36, 3, candle, 0.34);

  const scene = {
    id: "fm11-02-feast-night",
    name: "王宮大広間 — 饗宴の夜",
    description: "A dark parquet hall alive with candle chandeliers and side hearths, crimson aisle running to a gold-lit Grand Staircase.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#4a3a34", secondary: "#6a5444", line: "#e8d4a8", accent: "#a02a35", emissive: "#ffc27a", outline: "#1a1210", body: "#7a5e44", surface: "#a88a64", trim: "#c8a850", metal: "#c8b070", fabric: "#9a2430", detail: "#d8c090", light: "#ffd9a0", leaf: "#4a7a3a", stem: "#4a3428", petal: "#e07a8a" }
    },
    lighting: { ambientColor: "#4e3a46", ambientIntensity: 0.62 },
    fog: { mode: "low-ground", color: "#8a6a58", opacity: 0.06, speed: 0.02, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ff9a50", strength: 0.1 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.26, blur: 1.5 }, { type: "vignette", strength: 0.34 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "symmetry", "layered"],
    densityClass: "dense",
    themeStatement: "饗宴の夜の王宮大広間。蝋燭の吊り燭台が寄木の広間を照らし、深紅の絨毯の大通路の両側に四本の長い食卓と騎士の椅子が並ぶ。両脇の暖炉の間、西の厨房、東の食料庫。突き当たりには大階段が三つの階段（広い中央の階段と両脇の階段）となって、王国の綴織と紋章を掲げた回廊へ昇る。",
    primaryLandmark: { type: "grand-staircase", description: "広間の奥の大階段（広い中央の階段と、欄干で分けた両脇の二つの階段。深紅の絨毯の軸線が突き当たり、頂の回廊に紋章と綴織と金の燭台が集まる）", cells: [[31, 6], [32, 6]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 37, passableRequired: true, note: "控えの間の奥、大広間への六マスの扉口の手前" },
      primaryLandmarkAccess: { x: 31, y: 10, passableRequired: true, note: "大階段の最下段、深紅の絨毯の突き当たり" },
      exit: null,
      secondaryLandmarks: [
        { id: "gallery", x: 31, y: 2, note: "階段の頂、紋章と綴織の回廊" },
        { id: "westFlight", x: 16, y: 7, note: "西の側階段の中ほど" },
        { id: "eastFlight", x: 47, y: 7, note: "東の側階段の中ほど" },
        { id: "westHearth", ...near(c, 10, 22), note: "西の暖炉の間（書架と椅子）" },
        { id: "eastHearth", ...near(c, 53, 22), note: "東の暖炉の間" },
        { id: "kitchen", ...near(c, 4, 21), note: "西の厨房の中ほど" },
        { id: "pantry", ...near(c, 59, 22), note: "東の食料庫の中ほど" },
        { id: "westBanquet", x: 19, y: 21, note: "西の二つの長い食卓の間の通路" },
        { id: "eastBanquet", x: 44, y: 21, note: "東の二つの長い食卓の間の通路" },
        { id: "vestibule", x: 31, y: 35, note: "衛兵の詰め所の控えの間" },
        { id: "aisleMiddle", x: 31, y: 21, note: "大通路の中央" }
      ],
      activityZones: [{ id: "banquetFloor", x: 31, y: 22 }],
      quietZones: [{ id: "hearthReading", ...near(c, 11, 24) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "gallery"], ["entry", "westFlight"], ["entry", "eastFlight"], ["entry", "westHearth"], ["entry", "eastHearth"],
      ["entry", "kitchen"], ["entry", "pantry"], ["entry", "westBanquet"], ["entry", "eastBanquet"], ["entry", "vestibule"], ["entry", "aisleMiddle"]
    ],
    protectedRoutes: [
      { id: "aisle-to-stair", from: "entry", to: "primaryLandmarkAccess", waypoints: [[31, 37], [31, 10]], minWidth: 4, purpose: "扉口から深紅の大通路を通って大階段の足元まで" },
      { id: "stair-to-gallery", from: "primaryLandmarkAccess", to: "gallery", waypoints: [[31, 10], [31, 2]], minWidth: 4, purpose: "大階段の中央の階段を昇って回廊へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 31.5, y: 7.5, zoom: 0.62, player: { x: 31.5, y: 13.5 }, note: "Primary Landmark: the Grand Staircase in three flights with the gallery, tapestries and crest above the crimson aisle." },
      { name: "arrival", x: 31.5, y: 33.5, zoom: 0.8, player: { x: 31.5, y: 36.5 }, note: "Entry: the vestibule guard post and the six-cell doorway onto the aisle." },
      { name: "banquet", x: 31.5, y: 21.5, zoom: 0.7, player: { x: 31.5, y: 23.5 }, note: "The banquet: long tables, chairs, candles and fruit either side of the crimson aisle." },
      { name: "gallery", x: 31.5, y: 3.5, zoom: 0.8, player: { x: 31.5, y: 3.5 }, note: "The gallery at the top of the stairs: crest, tapestries and braziers." },
      { name: "kitchen", x: 4.5, y: 21.5, zoom: 0.8, player: { x: 4.5, y: 21.5 }, note: "West kitchen: hearths, tables of food, barrels." },
      { name: "hearth-bay", x: 10.5, y: 22.5, zoom: 0.85, player: { x: 11.5, y: 22.5 }, note: "West hearth bay: the glow, armour and a reading chair." },
      { name: "overview", x: 32, y: 20, zoom: 0.42, player: { x: 31.5, y: 22.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "広間の奥に三つの階段（広い中央と両脇）が回廊へ昇り、深紅の絨毯が突き当たる。階段は白と青の段が交互で寄木の広間と色が違い、representative の上半分に主役として読める。",
      "蝋燭の吊り燭台、四本の長い食卓と騎士の椅子、暖炉、大階段の回廊の紋章と綴織で、饗宴の夜の王宮大広間として読める。",
      "扉口から深紅の大通路が階段の足元まで幅6で一直線。食卓の中ほどには横断の通路を開け、側室と暖炉へ行ける。",
      "果物、パン、杯、蝋燭は食卓の上、暖炉は側壁、綴織と紋章は階段の回廊、樽と食材は厨房と食料庫に限定した。",
      "食卓と椅子で密だが、中央の大通路は広く空けて、読み取りの余地を確保した。高密度。",
      "食卓と椅子と柱は blocking、絨毯と通路は床。階段は床で、collision overlay と見た目に意味のずれはない。",
      "温かい寄木と蝋燭の橙の広い一室で、白大理石の玉座の間とも、屋外の正門とも全く違う。",
      "axis（絨毯の大通路）+ symmetry + layered（扉口→食卓→階段→回廊）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function hallSource() {
  const { c, scene, review } = designHall();
  return castleSource(c, {
    canonicalId: "FM11-02", id: "fm11-02", name: "王宮大広間",
    description: "饗宴の夜、蝋燭の灯る寄木の大広間。深紅の絨毯の大通路の両側に長い食卓が並び、暖炉の間、厨房、食料庫が脇に開く。突き当たりの大階段は三つの階段となって紋章の回廊へ昇る。",
    tags: ["great-hall", "palace", "banquet", "grand-staircase", "symmetry", "candlelit"], scene, review
  });
}
