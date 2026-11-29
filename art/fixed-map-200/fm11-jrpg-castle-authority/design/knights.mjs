// FM11-07 騎士団本部 — the Order's headquarters on a working afternoon (M, 57x47).
//
// A hub with a round heart. The Round Hall stands at the centre of the compound: a
// ring of knights' tables (twelve seats, a gap at each compass point) round the
// statue of the Founding Knight on a gold emblem, under a skylight shaft. A war
// room opens north; the armoury and stores fill the west wing, the barracks and
// common room the east. In front, the training yard: a sand sparring circle,
// practice dummies, racks, benches, a well, and the paved way from the compound
// gate straight to the Hall's steps.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 57, H = 47;
const CX = 28.5, CY = 15.5;           // the Round Hall's centre (cell 28,15)
const mx = x => W - 1 - x;

export function designKnights() {
  const c = new Castle({ width: W, height: H, seed: 1107 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx = CX, cy = CY) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- shell
  c.fillAll("wStoneWarm");
  // The Round Hall: heavy wall ring, mosaic floor, a gold emblem.
  c.disc(CX, CY, 9.0, "stoneWarm");
  c.paint((x, y) => d(x, y) < 9.0 && (x + y) % 2 === 0, "marbleGrey");
  c.ring(CX, CY, 7.0, 9.0, "marbleBlue");
  c.ring(CX, CY, 6.2, 7.0, "marbleGold");
  c.ring(CX, CY, 3.2, 6.2, "marbleWhite");
  c.ring(CX, CY, 2.4, 3.2, "marbleGold");
  c.disc(CX, CY, 2.4, "carpetGold");
  c.disc(CX, CY, 1.4, "marbleRose");
  // Doors through the wall ring: south steps (3 wide), north to the war room, east and west to the wings.
  c.rect(27, 23, 29, 27, "marbleGold"); c.rect(27, 4, 29, 7, "marbleGold");
  c.rect(16, 14, 19, 16, "marbleGold"); c.rect(37, 14, 40, 16, "marbleGold");
  // War room (north).
  c.building(23, 1, 33, 4, { wall: "wBrickWarm", floor: "woodHall", doors: [[27, 4], [28, 4], [29, 4]], doorFloor: "marbleGold" });
  c.rect(24, 2, 32, 3, "woodHall"); c.rect(27, 2, 29, 3, "carpetCrimson");
  // West wing: armoury (north) and stores (south). East wing: barracks (north) and common room (south).
  c.building(2, 5, 15, 14, { wall: "wBrickWarm", floor: "stoneDark", doors: [[8, 14], [9, 14]], doorFloor: "stoneWarm" });
  c.building(2, 15, 15, 27, { wall: "wBrickWarm", floor: "woodHall", doors: [[15, 15], [15, 16], [8, 15], [9, 15]], doorFloor: "stoneWarm" });
  c.building(41, 5, 54, 14, { wall: "wBrickWarm", floor: "woodHall", doors: [[41, 9], [41, 10], [47, 14], [48, 14]], doorFloor: "stoneWarm" });
  c.building(41, 15, 54, 27, { wall: "wBrickWarm", floor: "woodWorn", doors: [[41, 15], [41, 16], [47, 15], [48, 15]], doorFloor: "stoneWarm" });
  c.rect(16, 14, 16, 16, "marbleGold"); c.rect(40, 14, 40, 16, "marbleGold");
  c.rect(16, 15, 16, 16, "marbleGold");
  c.rect(8, 14, 9, 15, "stoneWarm"); c.rect(47, 14, 48, 15, "stoneWarm");
  c.paint((x, y) => inside(x, y, 3, 6, 14, 13) && (x + y) % 2 === 0, "stoneDeep");
  c.paint((x, y) => inside(x, y, 3, 16, 14, 26) && (x + y) % 2 === 0, "woodWorn");
  // The training yard and the paved way.
  c.rect(1, 28, 55, 45, "gravelWarm");
  c.paint((x, y) => y >= 28 && y <= 45 && c.noise(x, y, 4, 2) > 0.62, "dirtDry");
  c.paint((x, y) => y >= 28 && y <= 45 && c.noise(x + 20, y, 3, 2) > 0.76, "cobbleWarm");
  c.rect(26, 28, 30, 45, "pavedWarm"); c.rect(27, 28, 29, 45, "brickWarm");
  c.rect(24, 28, 32, 28, "marbleGrey"); c.rect(25, 28, 31, 28, "marble");
  c.disc(28.5, 37.5, 6.5, "sand"); c.ring(28.5, 37.5, 6.5, 7.4, "cobbleWarm"); c.disc(28.5, 37.5, 1.6, "sandWet");
  c.rect(26, 38, 30, 45, "pavedWarm"); c.rect(27, 38, 29, 45, "brickWarm");
  c.rect(4, 33, 12, 40, "sand"); c.rect(44, 33, 52, 40, "sand");
  // Yard walls with the compound gate at the south end of the paved way.
  c.rect(1, 46, 55, 46, "wStoneWarm");
  c.rect(27, 46, 29, 46, "pavedWarm");

  // ------------------------------------------------------------- the Round Table
  const ringCell = (x, y, r0, r1) => { const dd = d(x, y); return dd >= r0 && dd < r1; };
  const inGap = (x, y) => { const dx = x - 28, dy = y - 15; return (Math.abs(dx) <= 1 && Math.abs(dy) > 2) || (Math.abs(dy) <= 1 && Math.abs(dx) > 2); };
  for (let y = 4; y <= 26; y++) for (let x = 17; x <= 40; x++) {
    if (ringCell(x, y, 4.0, 5.2) && !inGap(x, y)) c.put("roundTable", x, y, { strict: true });
  }
  c.put("knightGold", 28, 15, { strict: true });
  let seat = 0;
  for (let y = 4; y <= 26; y++) for (let x = 17; x <= 40; x++) {
    if (!ringCell(x, y, 5.2, 6.2) || inGap(x, y)) continue;
    if ((x + y) % 2) continue;
    const dx = x - 28, dy = y - 15;
    const name = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "chairKnightW" : "chairKnightE") : (dy > 0 ? "chairKnight" : "chairKnightN");
    if (c.put(name, x, y)) seat++;
  }
  // The compass gaps stay open to the centre; mark them so no later prop closes them.
  c.reserveRect(27, 5, 29, 26); c.reserveRect(17, 14, 40, 16);
  c.tryAll([["columnBanner", 22, 8], ["columnBanner", 35, 8], ["columnBanner", 22, 22], ["columnBanner", 35, 22], ["guardianGold", 26, 25], ["guardianGold", 30, 25]]);
  // The Hall's heraldic standards on the inner wall (twelve knights, twelve colours).
  // ------------------------------------------------------------- war room
  c.tryAll([["globe", 24, 2], ["banquetMap", 25, 2], ["banquetMap", 30, 2], ["astrolabe", 32, 2]]);
  // ------------------------------------------------------------- armoury (NW)
  for (const x of [4, 6, 8, 10, 12]) c.tryAll([[x % 4 === 0 ? "weaponRackBlade" : "weaponRackShield", x, 6]]);
  c.tryAll([["armorSteel", 4, 8], ["armorGold", 6, 8], ["armorSteel", 12, 8], ["armorGold", 14, 8], ["longSmith", 5, 11], ["longTools", 12, 11], ["furnace", 14, 12], ["crate-stack", 3, 12], ["knightDark", 14, 6]]);
  // ------------------------------------------------------------- stores (SW)
  c.tryAll([["cupboard", 3, 17], ["cupboard", 4, 17], ["cupboard", 5, 17], ["shelfOld", 12, 17], ["shelfOld", 13, 17], ["shelfOld", 14, 17], ["crate-stack", 3, 20], ["crate-stack", 4, 20], ["barrel-stack", 3, 22], ["barrel-stack", 4, 22],
    ["handcart", 12, 22], ["crate-stack", 14, 20], ["barrel-stack", 14, 23], ["crateTop", 3, 25], ["barrel-stack", 5, 25], ["armorRust", 12, 25], ["longScroll", 7, 21], ["chairE", 6, 21], ["crate-stack", 14, 25]]);
  // ------------------------------------------------------------- barracks (NE)
  for (const x of [42, 44, 46, 48, 50, 52]) c.tryAll([["bedBlue", x, 6], ["wardrobe", x + 1 > 53 ? 53 : x + 1, 6]]);
  c.tryAll([["bedBlueV", 42, 8], ["bedBlueV", 44, 8], ["bedBlueV", 50, 8], ["bedBlueV", 52, 8], ["bedBlue", 42, 12], ["bedBlue", 44, 12], ["bedBlue", 50, 12], ["bedBlue", 52, 12], ["longCup", 46, 11], ["chairE", 45, 11], ["chairW", 48, 11]]);
  // ------------------------------------------------------------- common room (SE)
  c.tryAll([["hearthWarm", 48, 16], ["banquetBread", 43, 19], ["banquetDish", 43, 21], ["banquetCup", 43, 23], ["banquetBottle", 51, 19], ["banquetCup", 51, 21], ["banquetFruit", 51, 23], ["chairKnightE", 42, 19], ["chairKnightE", 42, 21], ["chairKnightE", 42, 23],
    ["chairKnightW", 53, 19], ["chairKnightW", 53, 21], ["chairKnightW", 53, 23], ["roundCup", 47, 21], ["chairKnightE", 46, 21], ["chairKnightW", 49, 21], ["shelfOld", 53, 17], ["weaponRackShield", 42, 25], ["armorSteel", 47, 25], ["barrel-stack", 52, 25]]);
  // ------------------------------------------------------------- the training yard
  c.tryAll([["knightDark", 22, 36], ["knightDark", 22, 40], ["knightDark", 35, 36], ["knightDark", 35, 40], ["knightDark", 25, 32], ["knightDark", 32, 32]]);
  for (const x of [5, 7, 9, 11]) c.tryAll([[x % 4 === 1 ? "weaponRackBlade" : "weaponRackShield", x, 31]]);
  for (const x of [45, 47, 49, 51]) c.tryAll([[x % 4 === 1 ? "weaponRackBlade" : "weaponRackShield", x, 31]]);
  c.tryAll([["armorSteel", 6, 34], ["armorSteel", 10, 34], ["armorGold", 8, 37], ["armorSteel", 46, 34], ["armorSteel", 50, 34], ["armorGold", 48, 37], ["crate-stack", 5, 39], ["crate-stack", 51, 39], ["barrel-stack", 11, 39], ["barrel-stack", 45, 39],
    ["benchStone", 20, 43], ["benchStone", 22, 43], ["benchStone", 34, 43], ["benchStone", 36, 43], ["wellStone", 16, 36], ["wellStone", 40, 36], ["benchStoneV", 20, 32], ["benchStoneV", 36, 32]]);
  c.tryAll([["tree", 3, 44], ["tree", 53, 44], ["treeLight", 3, 30], ["treeLight", 53, 30], ["tree", 14, 43], ["tree", 42, 43]]);
  c.tryAll([["stallRed", 6, 42], ["stallBlue", 48, 42]]);

  const repair = c.ensureConnected(() => "wStoneWarm");
  c.seal("wStoneWarm");

  // ------------------------------------------------------------- decoration
  // The Round Hall: twelve standards, candles on the table, an emblem of sun and crest.
  const standards = ["bannerRed", "bannerBlue", "bannerGold", "bannerGreen", "bannerViolet", "bannerWhite", "bannerBlack", "bannerRed", "bannerBlue", "bannerGold", "bannerGreen", "bannerViolet"];
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6 + Math.PI / 12;
    c.deco(standards[k], Math.round(CX + 8.1 * Math.cos(a) - 0.5), Math.round(CY + 8.1 * Math.sin(a) - 0.5));
    c.deco("shield-display", Math.round(CX + 7.5 * Math.cos(a + Math.PI / 12) - 0.5), Math.round(CY + 7.5 * Math.sin(a + Math.PI / 12) - 0.5));
  }
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.deco(["candle", "cup", "scroll"][k % 3], Math.round(CX + 3.6 * Math.cos(a) - 0.5), Math.round(CY + 3.6 * Math.sin(a) - 0.5)); }
  c.decoAll([["sun-symbol", 27, 14], ["crest-plaque", 29, 14], ["candle-cluster", 27, 16], ["candle-cluster", 29, 16], ["candle-cluster", 28, 14], ["candle-cluster", 28, 16], ["floor-rune", 27, 15], ["floor-rune", 29, 15]]);
  c.decoAll([["hanging-lantern", 24, 9], ["hanging-lantern", 33, 9], ["hanging-lantern", 24, 21], ["hanging-lantern", 33, 21], ["brazier-flame", 26, 24], ["brazier-flame", 30, 24], ["brazier-flame", 26, 6], ["brazier-flame", 30, 6]]);
  // War room.
  c.decoAll([["scroll", 25, 3], ["scroll", 31, 3], ["book-stack", 24, 3], ["book-stack", 32, 3], ["candle", 26, 3], ["candle", 30, 3], ["hanging-lantern", 28, 3], ["crestBlue", 28, 2]]);
  // Armoury.
  c.decoAll([["shieldRed", 5, 7], ["crossed-weapons", 7, 7], ["shieldBlue", 9, 7], ["crossed-weapons", 11, 7], ["shieldRed", 13, 7], ["smith-tools", 6, 11], ["tool-set", 13, 11], ["ash-pile", 14, 13], ["ember-fissure", 14, 13], ["rust-patch", 8, 10], ["oil-stain", 10, 10], ["hanging-lantern", 8, 8], ["hanging-lantern", 10, 8], ["steam-puff", 13, 12], ["bucket", 4, 12], ["rope-coil", 3, 8]]);
  // Stores.
  c.decoAll([["sack", 6, 18], ["sack", 10, 18], ["food-basket", 8, 17], ["basket", 11, 20], ["scroll", 7, 22], ["book", 8, 21], ["candle", 7, 20], ["rope-coil", 5, 22], ["bucket", 13, 25], ["cobweb", 3, 16], ["cobweb", 14, 16], ["cobweb", 3, 26], ["rat-hole", 14, 26], ["broom", 4, 24], ["signboard", 9, 16]]);
  // Barracks and common room.
  c.decoAll([["blanket", 42, 7], ["blanket", 46, 7], ["blanket", 50, 7], ["blanket", 52, 9], ["blanket", 42, 13], ["blanket", 50, 13], ["cup", 47, 11], ["candle", 46, 11], ["shieldBlue", 45, 6], ["shieldBlue", 49, 6], ["crossed-weapons", 47, 6], ["hanging-lantern", 46, 8], ["hanging-lantern", 49, 10], ["bucket", 53, 12], ["broom", 53, 8], ["rug", 47, 9]]);
  c.decoAll([["firewood", 47, 16], ["firewood", 49, 16], ["ash-pile", 48, 17], ["bread-tray", 44, 19], ["dish-set", 44, 21], ["cup", 44, 23], ["bottle", 50, 19], ["cup", 50, 21], ["fruit-display", 50, 23], ["rug", 46, 20], ["rug", 49, 22], ["candle", 47, 22], ["bannerRed", 46, 17], ["bannerBlue", 50, 17], ["shieldRed", 43, 25], ["crossed-weapons", 48, 24]]);
  // The yard: marks of sparring, hay targets, pennants on the racks.
  c.decoAll([["wheat-sheaf", 20, 36], ["wheat-sheaf", 20, 40], ["wheat-sheaf", 37, 36], ["wheat-sheaf", 37, 40], ["shieldRed", 23, 35], ["shieldBlue", 34, 35], ["shieldRed", 23, 39], ["shieldBlue", 34, 39], ["crossed-weapons", 26, 31], ["crossed-weapons", 31, 31],
    ["bannerRed", 5, 30], ["bannerBlue", 8, 30], ["bannerRed", 11, 30], ["bannerBlue", 45, 30], ["bannerRed", 48, 30], ["bannerBlue", 51, 30], ["bucket", 15, 36], ["bucket", 41, 36], ["rope-coil", 17, 36], ["rope-coil", 39, 36], ["signboard", 25, 44], ["bannerGold", 26, 44], ["bannerGold", 30, 44]]);
  c.scatterDeco(["scratch-marks", "pebble-cluster", "leaf-litter", "grass-tuft"], { region: (x, y) => y >= 29 && y <= 45, count: 40, spacing: 2.2, allowOn: s => [c.tok("sand"), c.tok("gravelWarm"), c.tok("dirtDry"), c.tok("cobbleWarm")].includes(s) });
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; c.deco("scratch-marks", Math.round(28.5 + 4.8 * Math.cos(a) - 0.5), Math.round(37.5 + 4.8 * Math.sin(a) - 0.5)); }

  // ------------------------------------------------------------- lights
  const sun = "#fff0c0", warm = "#ffd08a", hearth = "#ff9a3a", lamp = "#ffc27a";
  c.light(CX, CY, 9, sun, 0.62); c.light(CX, CY, 3.6, "#fff8e0", 0.5);            // the skylight shaft
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.light(CX + 6.4 * Math.cos(a), CY + 6.4 * Math.sin(a), 3.2, warm, 0.32, { flicker: 0.04 }); }
  for (const [x, y] of [[26.5, 24.5], [30.5, 24.5], [26.5, 6.5], [30.5, 6.5]]) c.light(x, y, 3.2, hearth, 0.5, { flicker: 0.12 });
  c.light(28.5, 2.8, 6, warm, 0.46); c.light(8.5, 9.5, 8, "#ffc27a", 0.28); c.light(14.5, 12.5, 4, hearth, 0.5, { flicker: 0.12 });
  c.light(8.5, 21.5, 8, lamp, 0.26); c.light(47.5, 9.5, 8, "#ffe0b0", 0.26); c.light(48.5, 16.5, 5, hearth, 0.62, { flicker: 0.12 }); c.light(47.5, 21.5, 7, lamp, 0.34);
  c.light(28.5, 37.5, 14, "#fff0d0", 0.34); c.light(10, 36, 8, "#ffe8c8", 0.22); c.light(46, 36, 8, "#ffe8c8", 0.22);
  for (const y of [32.5, 38.5, 43.5]) { c.light(26.5, y, 3, lamp, 0.26, { flicker: 0.04 }); c.light(30.5, y, 3, lamp, 0.26, { flicker: 0.04 }); }
  c.light(28.5, 28.5, 5, "#ffe6a8", 0.34);

  const scene = {
    id: "fm11-07-afternoon-order",
    name: "騎士団本部 — 稽古の午後",
    description: "Warm working afternoon light on the yard, a gold shaft pouring through the Round Hall's skylight and hearths glowing in the wings.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#8a7a62", secondary: "#a89878", line: "#efe2c4", accent: "#2c3f8c", emissive: "#ffd9a0", outline: "#2a2218", body: "#a78a64", surface: "#d0bfa0", trim: "#6a5238", metal: "#a0a0a8", fabric: "#2c3f8c", detail: "#e8d8b8", light: "#fff0cc", leaf: "#5e9a44", stem: "#5a4030", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#f6dcb4", ambientIntensity: 0.86 },
    fog: { mode: "low-ground", color: "#fff0d0", opacity: 0.04, speed: 0.02, scale: 1.5 },
    colorGrading: [{ type: "color-tint", color: "#ffc070", strength: 0.06 }, { type: "light-bloom", strength: 0.16, blur: 1.2 }, { type: "vignette", strength: 0.2 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["hub", "ring", "layered"],
    densityClass: "dense",
    themeStatement: "稽古の午後の騎士団本部。敷地の中心に円卓の間が立ち、十二の席の円卓の輪（東西南北に切れ目）が、金の紋章の上に立つ創設の騎士像を囲み、天窓から金の光が差す。北に作戦室、西に武器庫と備品庫、東に兵舎と食堂。手前は訓練場で、砂の稽古の円、藁の的の騎士像、武器架、ベンチ、井戸があり、門から円卓の間の階段まで舗装路がまっすぐ伸びる。",
    primaryLandmark: { type: "round-table", description: "円卓の間の中心の円卓（十二席、東西南北に切れ目のある輪が金の紋章と創設の騎士像を囲み、天窓の光が落ちる。訓練場の舗装路の軸線の突き当たり）", cells: [[28, 15]], viewOnly: false },
    anchors: {
      entry: { x: 28, y: 44, passableRequired: true, note: "訓練場の南の門を入った舗装路" },
      primaryLandmarkAccess: { x: 28, y: 17, passableRequired: true, note: "円卓の内側、創設の騎士像の南" },
      exit: null,
      secondaryLandmarks: [
        { id: "hallSteps", x: 28, y: 28, note: "円卓の間の階段の下" },
        { id: "warRoom", x: 28, y: 3, note: "北の作戦室の地図卓の間" },
        { id: "armoury", ...near(c, 8, 9), note: "西の武器庫の中ほど" },
        { id: "stores", ...near(c, 8, 21), note: "西の備品庫" },
        { id: "barracks", ...near(c, 47, 9), note: "東の兵舎の寝所の間" },
        { id: "commonRoom", ...near(c, 47, 23), note: "東の食堂の暖炉の前" },
        { id: "sparringCircle", x: 28, y: 36, note: "砂の稽古の円" },
        { id: "westYard", ...near(c, 8, 36), note: "西の訓練場の武器架の前" },
        { id: "eastYard", ...near(c, 48, 36), note: "東の訓練場の武器架の前" },
        { id: "tableWest", x: 22, y: 16, note: "円卓の輪の外、西の切れ目の外側" },
        { id: "tableEast", x: 34, y: 16, note: "円卓の輪の外、東の切れ目の外側" }
      ],
      activityZones: [{ id: "sparringRing", x: 28, y: 36 }],
      quietZones: [{ id: "warRoomMaps", x: 28, y: 3 }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "hallSteps"], ["entry", "warRoom"], ["entry", "armoury"], ["entry", "stores"], ["entry", "barracks"], ["entry", "commonRoom"],
      ["entry", "sparringCircle"], ["entry", "westYard"], ["entry", "eastYard"], ["entry", "tableWest"], ["entry", "tableEast"]
    ],
    protectedRoutes: [
      { id: "gate-to-table", from: "entry", to: "primaryLandmarkAccess", waypoints: [[28, 44], [28, 17]], minWidth: 3, purpose: "門から舗装路、階段、円卓の切れ目を通って創設の騎士像の足元まで" },
      { id: "hall-cross", from: "tableWest", to: "tableEast", waypoints: [[22, 16], [34, 16]], minWidth: 3, purpose: "円卓の間を東西に横切る切れ目の通路" }
    ],
    evidenceShots: [
      { name: "representative", x: 28.5, y: 15.5, zoom: 0.62, player: { x: 28.5, y: 20.5 }, note: "Primary Landmark: the Round Table ring with its four gaps round the Founding Knight on the gold emblem, under the skylight." },
      { name: "arrival", x: 28.5, y: 41.5, zoom: 0.8, player: { x: 28.5, y: 44.5 }, note: "Entry: the compound gate, the paved way and the sparring circle in the training yard." },
      { name: "yard", x: 14.5, y: 36.5, zoom: 0.75, player: { x: 14.5, y: 38.5 }, note: "West yard: racks, dummies, armour stands and the well." },
      { name: "armoury", x: 8.5, y: 9.5, zoom: 0.8, player: { x: 8.5, y: 10.5 }, note: "The armoury: racks, armour and a field forge." },
      { name: "barracks", x: 47.5, y: 10.5, zoom: 0.8, player: { x: 47.5, y: 10.5 }, note: "The barracks: rows of beds, lockers and a table." },
      { name: "common-room", x: 47.5, y: 21.5, zoom: 0.8, player: { x: 47.5, y: 20.5 }, note: "The common room: long tables and the hearth." },
      { name: "war-room", x: 28.5, y: 3.5, zoom: 0.9, player: { x: 28.5, y: 3.5 }, note: "The war room: map tables, globe and astrolabe." },
      { name: "overview", x: 28.5, y: 23, zoom: 0.4, player: { x: 28.5, y: 30.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "敷地の中心の円卓の間で、十二席の円卓の輪が金の紋章と創設の騎士像を囲み、天窓の金の光が落ちる。representative の中心に円の構図として読める。",
      "円卓、紋章旗、武器庫、兵舎、食堂、訓練場、砂の稽古の円で、騎士団の本部として読める。",
      "門から舗装路、階段、円卓の切れ目を通って中心まで幅3の一本。円卓には東西南北に3マスの切れ目がある。",
      "旗と盾は円卓の間の壁際、武器架は武器庫と訓練場、寝台は兵舎、藁の的と騎士像は稽古の円に限定した。",
      "武器庫、兵舎、食堂、訓練場で高密度。円卓の周りは空けた。",
      "円卓、像、棚、寝台は blocking、椅子と鎧掛けは passable。円卓の切れ目はすべて床。collision overlay と一致する。",
      "午後の暖かい光と円の構図。円形の主景はこのパックでこのマップだけ。",
      "hub（円卓の間を中心に翼）+ ring（円卓）+ layered（訓練場→階段→円卓の間）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function knightsSource() {
  const { c, scene, review } = designKnights();
  return castleSource(c, {
    canonicalId: "FM11-07", id: "fm11-07", name: "騎士団本部",
    description: "稽古の午後の騎士団本部。天窓の金の光の下に十二席の円卓が創設の騎士像を囲み、武器庫、兵舎、作戦室を訓練場が前に開く。",
    tags: ["knights", "headquarters", "round-table", "barracks", "training-yard", "hub"], scene, review
  });
}
