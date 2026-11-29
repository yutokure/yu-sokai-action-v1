// FM11-08 大聖堂 — the royal cathedral (L, 49x63).
//
// A cruciform church on one long axis. The narthex with its two holy-water fonts
// opens on a nave of pews between marble arcades; side aisles run past eight small
// chapels; the transept spreads to a baptistry (west) and the royal tomb (east); the
// choir stalls face each other up the chancel; and the semicircular sanctuary
// climbs in three white-and-gold tiers to the High Altar under a rose window whose
// six coloured lights pool on the stone. Hushed, vertical, very bright and cool.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 49, H = 63;
const mx = x => W - 1 - x;           // mirror about the centre column 24

export function designCathedral() {
  const c = new Castle({ width: W, height: H, seed: 1108 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
  const apse = (x, y) => d(x, y, 24.5, 6.5);

  // ------------------------------------------------------------- shell
  c.fillAll("wAshlar");
  const floorTone = (x, y) => ((x + y) % 2 === 0 ? "marbleWhite" : "marble");
  // Nave, aisles, transept, chancel, apse, narthex.
  c.rect(15, 26, 33, 53, "marble"); c.paint((x, y) => inside(x, y, 15, 26, 33, 53), floorTone);
  c.rect(9, 26, 14, 53, "marbleGrey"); c.rect(34, 26, 39, 53, "marbleGrey");
  c.paint((x, y) => (inside(x, y, 9, 26, 13, 53) || inside(x, y, 35, 26, 39, 53)) && (x + y) % 2 === 0, "stoneCool");
  c.rect(5, 20, 43, 27, "marble"); c.paint((x, y) => inside(x, y, 5, 20, 43, 27), floorTone);
  c.rect(17, 10, 31, 19, "marble"); c.paint((x, y) => inside(x, y, 17, 10, 31, 19), (x, y) => ((x + y) % 2 === 0 ? "marbleWhite" : "marbleBlue"));
  c.disc(24.5, 10, 8.2, "marbleWhite");
  c.rect(13, 54, 35, 61, "marbleGrey"); c.paint((x, y) => inside(x, y, 13, 54, 35, 61), (x, y) => ((x + y) % 2 === 0 ? "stoneCool" : "marbleGrey"));
  // The sanctuary's three tiers (grey, white, gold) round the altar.
  c.paint((x, y) => y <= 14 && apse(x, y) < 6.8, "marbleGrey");
  c.paint((x, y) => y <= 13 && apse(x, y) < 5.0, "marbleWhite");
  c.paint((x, y) => y <= 12 && apse(x, y) < 3.0, "marbleGold");
  c.paint((x, y) => y <= 14 && apse(x, y) >= 6.0 && apse(x, y) < 6.8, "marbleGold");
  c.paint((x, y) => y <= 13 && apse(x, y) >= 4.3 && apse(x, y) < 5.0, "marbleBlue");
  // The central aisle: a deep violet runner with gold edges, from the doors to the altar steps.
  c.rect(22, 9, 26, 61, "carpetViolet");
  c.rect(21, 9, 21, 61, "carpetGold"); c.rect(27, 9, 27, 61, "carpetGold");
  c.rect(22, 54, 26, 61, "carpetViolet"); c.rect(22, 61, 26, 61, "woodDark");
  // Chapels along both side aisles (eight), each with a floor in its saint's colour.
  const saints = ["marbleRose", "marbleBlue", "marbleGold", "marbleDusk"];
  [28, 34, 40, 46].forEach((y0, i) => {
    c.rect(5, y0, 8, y0 + 4, saints[i]); c.rect(40, y0, 43, y0 + 4, saints[(i + 2) % 4]);
    c.rect(4, y0, 4, y0 + 4, "marbleGrey"); c.rect(44, y0, 44, y0 + 4, "marbleGrey");
  });
  c.rect(4, 28, 4, 50, "wAshlar"); c.rect(44, 28, 44, 50, "wAshlar");
  // Patches of coloured window light on the aisle floors.
  const glass = [["marbleRose", 30], ["marbleBlue", 36], ["marbleGold", 42], ["marbleDusk", 48]];
  for (const [tone, y0] of glass) { c.rect(11, y0, 13, y0 + 2, tone); c.rect(35, y0, 37, y0 + 2, tone); }
  // The baptistry and tomb floors, and a stair down from each transept arm.
  c.rect(6, 22, 13, 25, "marbleBlue"); c.paint((x, y) => inside(x, y, 6, 22, 13, 25) && (x + y) % 2 === 0, "marbleWhite");
  c.rect(35, 22, 42, 25, "stoneDark"); c.paint((x, y) => inside(x, y, 35, 22, 42, 25) && (x + y) % 2 === 0, "stoneCool");
  c.rect(15, 20, 33, 20, "marbleGold"); c.rect(15, 27, 33, 27, "marbleGold");
  // The narthex: dark flagstones, a cross of gold.
  c.rect(22, 54, 26, 61, "carpetViolet"); c.rect(13, 57, 35, 58, "marbleGold"); c.rect(22, 57, 26, 58, "carpetGold");

  // ------------------------------------------------------------- reserve
  c.reserveRect(22, 9, 26, 61);                // nave runner and the way up the tiers
  c.reserveRect(9, 26, 13, 53); c.reserveRect(35, 26, 39, 53);   // side aisles
  c.reserveRect(5, 23, 43, 24);                // the transept corridor
  c.reserveRect(15, 36, 33, 37);               // cross-aisle

  // ------------------------------------------------------------- the High Altar
  c.put("altarHigh", 24, 5, { strict: true });
  c.putAll([
    ["columnGold", 20, 5], ["columnGold", 28, 5], ["guardianGold", 22, 3], ["guardianGold", 26, 3], ["columnMarble", 18, 8], ["columnMarble", 30, 8], ["columnMarble", 20, 3], ["columnMarble", 28, 3],
    ["knight", 17, 11], ["knight", 31, 11], ["lectern", 21, 11], ["lectern", 27, 11]
  ]);
  // Choir stalls face each other up the chancel.
  for (let y = 13; y <= 18; y++) { c.tryAll([["pewV", 19, y], ["pewV", 29, y], ["pewV", 18, y], ["pewV", 30, y]]); }
  // ------------------------------------------------------------- nave: pews between the arcades
  const pewRows = [28, 30, 32, 34, 38, 40, 42, 44, 46];
  for (const y of pewRows) for (let x = 17; x <= 20; x++) { c.put("pew", x, y, { strict: true }); c.put("pew", mx(x), y, { strict: true }); }
  for (let y = 28; y <= 52; y += 4) { c.put("columnMarble", 14, y, { strict: true }); c.put("columnMarble", mx(14), y, { strict: true }); }
  c.putAll([["columnGold", 15, 20], ["columnGold", 33, 20], ["columnGold", 15, 27], ["columnGold", 33, 27]]);
  // ------------------------------------------------------------- chapels
  [28, 34, 40, 46].forEach((y0, i) => {
    c.tryAll([["shrineSide", 5, y0 + 2], ["benchStone", 7, y0 + 1], ["benchStone", 7, y0 + 3], ["shrineSide", 43, y0 + 2], ["benchStone", mx(7), y0 + 1], ["benchStone", mx(7), y0 + 3], ["lanternStone", 5, y0], ["lanternStone", 43, y0]]);
  });
  // ------------------------------------------------------------- transept: baptistry (W) and royal tomb (E)
  c.tryAll([["font", 9, 23], ["benchStoneV", 7, 21], ["benchStoneV", 7, 24], ["benchStoneV", 12, 21], ["benchStoneV", 12, 24], ["altarSideBowl", 6, 22], ["guardian", 6, 25], ["columnMarble", 10, 21]]);
  c.tryAll([["sarcophagusRoyal", 38, 23], ["knightGold", 37, 22], ["knightGold", 39, 22], ["knightGold", 37, 25], ["knightGold", 39, 25], ["graveRoyal", 41, 23], ["altarSide", 36, 24], ["benchStoneV", 41, 21], ["benchStoneV", 41, 25]]);
  // ------------------------------------------------------------- narthex
  c.tryAll([["font", 17, 56], ["font", 31, 56], ["guardianGold", 20, 55], ["guardianGold", 28, 55], ["benchStone", 14, 55], ["benchStone", 15, 55], ["benchStone", 33, 55], ["benchStone", 34, 55], ["benchStone", 14, 60], ["benchStone", 15, 60], ["benchStone", 33, 60], ["benchStone", 34, 60],
    ["columnGold", 21, 59], ["columnGold", 27, 59], ["lectern", 17, 60], ["lectern", 31, 60], ["armorSteel", 14, 57], ["armorSteel", 34, 57]]);

  const repair = c.ensureConnected(() => "wAshlar");
  c.seal("wAshlar");

  // ------------------------------------------------------------- decoration
  // Sanctuary: candles, the sun emblem, offerings, heraldry in white and gold.
  c.decoAll([["sun-symbol", 24, 6], ["candle-cluster", 22, 5], ["candle-cluster", 26, 5], ["candle-cluster", 23, 6], ["candle-cluster", 25, 6], ["crestGold", 24, 3], ["bannerWhite", 22, 4], ["bannerWhite", 26, 4], ["bannerGold", 21, 3], ["bannerGold", 27, 3],
    ["incense-burner", 21, 8], ["incense-burner", 27, 8], ["offering-tray", 23, 9], ["offering-tray", 25, 9], ["ritual-bowl", 24, 9], ["candle", 20, 7], ["candle", 28, 7], ["moon-symbol", 19, 6], ["sun-symbol", 29, 6], ["potted-plant", 18, 5], ["potted-plant", 30, 5]]);
  for (const y of [13, 15, 17]) { c.deco("candle", 20, y); c.deco("candle", 28, y); c.deco("book", 21, y + 1); c.deco("book", 27, y + 1); }
  c.decoAll([["tapestryBlue", 17, 12], ["tapestryBlue", 31, 12], ["bannerWhite", 17, 16], ["bannerWhite", 31, 16], ["hanging-lantern", 20, 12], ["hanging-lantern", 28, 12], ["incense-burner", 17, 18], ["incense-burner", 31, 18]]);
  // Nave: banners on the arcade, candles and prayer-books on the pews, heraldry of the dioceses.
  for (let y = 28; y <= 52; y += 4) { c.deco(y % 8 === 0 ? "bannerWhite" : "bannerBlue", 13, y); c.deco(y % 8 === 0 ? "bannerWhite" : "bannerBlue", 35, y); c.deco("hanging-lantern", 15, y); c.deco("hanging-lantern", 33, y); }
  for (const y of pewRows) { c.deco("book", 17, y + 1); c.deco("book", mx(17), y + 1); if (y % 4 === 0) { c.deco("candle", 21, y); c.deco("candle", 27, y); } }
  c.decoAll([["candle-cluster", 22, 36], ["candle-cluster", 26, 36], ["flower", 21, 37], ["flower", 27, 37], ["daisy", 22, 37], ["daisy", 26, 37], ["crest-plaque", 24, 36], ["crest-plaque", 24, 37]]);
  // Chapels: each altar with its candles, offerings and the saint's banner.
  [28, 34, 40, 46].forEach((y0, i) => {
    for (const x of [5, 43]) { c.deco("candle-cluster", x === 5 ? 6 : 42, y0 + 2); c.deco(["offering-tray", "ritual-bowl", "incense-burner", "scroll"][i], x === 5 ? 6 : 42, y0 + 1); c.deco(["rose", "tulip", "daisy", "flower"][i], x === 5 ? 6 : 42, y0 + 3); }
    c.deco(["bannerRed", "bannerBlue", "bannerGold", "bannerViolet"][i], 6, y0); c.deco(["bannerViolet", "bannerGold", "bannerBlue", "bannerRed"][i], 42, y0);
    c.deco("hanging-lantern", 8, y0 + 2); c.deco("hanging-lantern", 40, y0 + 2); c.deco("scroll", 8, y0 + 4); c.deco("book", 40, y0 + 4);
  });
  // Transept arms.
  c.decoAll([["lotus", 8, 22], ["water-lily", 10, 23], ["ritual-bowl", 9, 22], ["candle", 7, 23], ["incense-burner", 11, 25], ["bannerBlue", 6, 21], ["bannerBlue", 13, 21], ["offering-tray", 10, 25],
    ["candle-cluster", 37, 24], ["candle-cluster", 39, 24], ["grave-candle", 40, 23], ["grave-candle", 36, 23], ["bannerBlack", 35, 21], ["bannerBlack", 42, 21], ["crestFaded", 38, 21], ["flower", 41, 22], ["flower", 41, 24], ["cobweb", 35, 25], ["cobweb", 42, 25], ["incense-burner", 36, 21], ["incense-burner", 40, 21]]);
  c.decoAll([["crest-plaque", 24, 21], ["crest-plaque", 24, 26], ["sun-symbol", 22, 23], ["moon-symbol", 26, 23], ["candle", 20, 22], ["candle", 28, 24], ["hanging-lantern", 19, 23], ["hanging-lantern", 29, 23]]);
  // Narthex: the poor's box, notices, wet slabs.
  c.decoAll([["signboard", 24, 60], ["bannerBlue", 22, 59], ["bannerBlue", 26, 59], ["offering-tray", 18, 55], ["offering-tray", 30, 55], ["ritual-bowl", 17, 57], ["ritual-bowl", 31, 57], ["candle-cluster", 19, 59], ["candle-cluster", 29, 59], ["scroll", 15, 56], ["book", 33, 56], ["hanging-lantern", 21, 55], ["hanging-lantern", 27, 55], ["fluid-stain", 18, 58], ["fluid-stain", 30, 58], ["potted-plant", 14, 59], ["potted-plant", 34, 59]]);

  // ------------------------------------------------------------- lights
  const candle = "#ffd08a", glassRed = "#ff6a6a", glassBlue = "#6a8aff", glassGold = "#ffd24a", glassGreen = "#5ad88a", glassViolet = "#b07aff", glassOrange = "#ff9a4a", cool = "#cfe0ff";
  // The rose window's six lights pooling on the sanctuary.
  [[24.5, 4, glassRed], [21, 6.5, glassBlue], [28, 6.5, glassGold], [22.5, 9, glassGreen], [26.5, 9, glassViolet], [24.5, 7, glassOrange]].forEach(([x, y, color]) => c.light(x, y, 4.6, color, 0.5));
  c.light(24.5, 7, 9, "#fff6e0", 0.46); c.light(24.5, 5.2, 2.6, "#fff0b0", 0.4);
  for (const [tone, y0] of glass.map((g, i) => [[glassRed, glassBlue, glassGold, glassViolet][i], g[1]])) { c.light(12, y0 + 1.5, 3.6, tone, 0.5); c.light(36, y0 + 1.5, 3.6, tone, 0.5); }
  c.light(24.5, 23, 10, cool, 0.28); c.light(24.5, 14, 8, cool, 0.24);
  for (const y of [30, 38, 46, 54]) c.light(24.5, y + 0.5, 8, "#e8eeff", 0.18);
  [28, 34, 40, 46].forEach(y0 => { c.light(6.5, y0 + 2.5, 3.2, candle, 0.4, { flicker: 0.07 }); c.light(42.5, y0 + 2.5, 3.2, candle, 0.4, { flicker: 0.07 }); });
  c.light(9, 23.5, 5, glassBlue, 0.4); c.light(38.5, 23.5, 5, "#9a8aff", 0.3); c.light(38.5, 23.5, 2.4, candle, 0.36, { flicker: 0.06 });
  c.light(17.5, 56.5, 3.4, "#bfe8ff", 0.34); c.light(31.5, 56.5, 3.4, "#bfe8ff", 0.34); c.light(24.5, 59.5, 6, candle, 0.4, { flicker: 0.05 });
  c.light(24.5, 36.5, 4, "#fff0d0", 0.3);

  const scene = {
    id: "fm11-08-rose-window",
    name: "大聖堂 — 薔薇窓の光",
    description: "Cool white marble flooded with six coloured pools from the rose window, candles in the chapels and a soft gold glow down the violet runner.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#8a90a4", secondary: "#a8aec4", line: "#f0f2fa", accent: "#c8a850", emissive: "#fff0c0", outline: "#1e2230", body: "#b0b4c4", surface: "#e0e4f0", trim: "#c8a850", metal: "#c8ccd8", fabric: "#2c3f8c", detail: "#e8ecf8", light: "#f4f6ff", leaf: "#5e9a56", stem: "#5a4a40", petal: "#f4b0c0" }
    },
    lighting: { ambientColor: "#aab4e0", ambientIntensity: 0.78 },
    fog: { mode: "low-ground", color: "#dfe6ff", opacity: 0.05, speed: 0.012, scale: 1.8 },
    colorGrading: [{ type: "color-tint", color: "#a8b8ff", strength: 0.07 }, { type: "light-bloom", strength: 0.28, blur: 1.6 }, { type: "vignette", strength: 0.26 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "reveal", "layered"],
    densityClass: "medium",
    themeStatement: "王国の大聖堂。南の前廊（二つの聖水盤）から、紫の絨毯が通る身廊へ。列柱の間に長椅子の列、側廊に沿って八つの小礼拝堂、翼廊の西に洗礼堂、東に王家の墓所、内陣に向かい合う聖歌隊席。突き当たりの半円の至聖所が白と金の三段で高い祭壇に登り、薔薇窓の六色の光が石に落ちる。静かで、縦に長く、冷たく明るい。",
    primaryLandmark: { type: "high-altar", description: "半円の至聖所の頂、薔薇窓の六色の光に包まれた高い祭壇（灰・白・金の三段、燭台と金の柱、紫の絨毯の軸線が突き当たる。縦に長い身廊のどこからも見える）", cells: [[24, 5]], viewOnly: false },
    anchors: {
      entry: { x: 24, y: 59, passableRequired: true, note: "前廊、大扉の内側" },
      primaryLandmarkAccess: { x: 24, y: 9, passableRequired: true, note: "至聖所の最下段、高い祭壇の前" },
      exit: null,
      secondaryLandmarks: [
        { id: "narthexFont", ...near(c, 20, 57), note: "前廊の聖水盤" },
        { id: "nave", x: 24, y: 45, note: "身廊の中ほど、長椅子の列の間" },
        { id: "crossing", x: 24, y: 24, note: "翼廊の交差部、金の縁取りの床" },
        { id: "baptistry", ...near(c, 10, 24), note: "西の翼廊の洗礼堂" },
        { id: "royalTomb", ...near(c, 38, 24), note: "東の翼廊の王家の墓所" },
        { id: "choir", ...near(c, 24, 15), note: "内陣の聖歌隊席の間" },
        { id: "westChapel", ...near(c, 7, 31), note: "西の第一礼拝堂の前" },
        { id: "eastChapel", ...near(c, 41, 43), note: "東の第三礼拝堂の前" },
        { id: "westAisle", x: 11, y: 45, note: "西の側廊（色ガラスの光の溜まり）" },
        { id: "eastAisle", x: 37, y: 33, note: "東の側廊" }
      ],
      activityZones: [{ id: "nave", x: 24, y: 40 }],
      quietZones: [{ id: "royalTombNook", ...near(c, 40, 24) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "narthexFont"], ["entry", "nave"], ["entry", "crossing"], ["entry", "baptistry"], ["entry", "royalTomb"], ["entry", "choir"],
      ["entry", "westChapel"], ["entry", "eastChapel"], ["entry", "westAisle"], ["entry", "eastAisle"]
    ],
    protectedRoutes: [
      { id: "nave-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: [[24, 59], [24, 9]], minWidth: 5, purpose: "大扉から前廊、身廊の紫の絨毯、交差部、内陣、至聖所の階段を登って高い祭壇の前まで" },
      { id: "transept", from: "baptistry", to: "royalTomb", waypoints: [[10, 24], [38, 24]], minWidth: 3, purpose: "洗礼堂から交差部を通って王家の墓所までの翼廊" }
    ],
    evidenceShots: [
      { name: "representative", x: 24.5, y: 7.5, zoom: 0.62, player: { x: 24.5, y: 13.5 }, note: "Primary Landmark: the High Altar atop the three white-and-gold tiers under the rose window's six coloured lights." },
      { name: "arrival", x: 24.5, y: 56.5, zoom: 0.75, player: { x: 24.5, y: 59.5 }, note: "Entry: the narthex with its fonts, the violet runner leading up the nave." },
      { name: "nave", x: 24.5, y: 42.5, zoom: 0.65, player: { x: 24.5, y: 44.5 }, note: "The nave: pews between marble arcades, the violet runner and the coloured pools of light in the aisles." },
      { name: "transept", x: 24.5, y: 23.5, zoom: 0.55, player: { x: 24.5, y: 25.5 }, note: "The crossing and transept: baptistry (west) and royal tomb (east)." },
      { name: "chapel", x: 7.5, y: 33.5, zoom: 0.9, player: { x: 10.5, y: 33.5 }, note: "A side chapel: shrine, kneeling benches and its saint's colour." },
      { name: "tomb", x: 38.5, y: 23.5, zoom: 0.9, player: { x: 38.5, y: 25.5 }, note: "The royal tomb: sarcophagus, four gilded knights and candles." },
      { name: "overview", x: 24.5, y: 31, zoom: 0.3, player: { x: 24.5, y: 44.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "半円の至聖所の頂の高い祭壇。灰・白・金の三段と、薔薇窓の六色の光が最も華やかな光として、縦長の身廊の突き当たりに読める。",
      "十字形の平面、身廊の長椅子、側廊の礼拝堂、洗礼堂、王家の墓所、聖歌隊席で、王国の大聖堂として読める。",
      "大扉から前廊、紫の絨毯の身廊、交差部、内陣、至聖所の階段を通って祭壇まで幅5の一本。側廊と礼拝堂へも行ける。",
      "長椅子は身廊、聖水盤は前廊、祭壇と燭台は礼拝堂と至聖所、石棺と騎士像は墓所に限定した。",
      "長椅子の列は中密度。絨毯の軸と至聖所の周りは空けて、静けさと呼吸を残した。",
      "柱、長椅子、祭壇、石棺は blocking。身廊、側廊、翼廊、礼拝堂の床は通れる。overlay と一致する。",
      "冷たい白と青、六色のガラスの光溜まり。暖色の他の屋内とは違い、縦に長い十字形はこのマップだけ。",
      "axis + symmetry + reveal（前廊から身廊が開く）+ layered（前廊→身廊→翼廊→内陣→至聖所）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function cathedralSource() {
  const { c, scene, review } = designCathedral();
  return castleSource(c, {
    canonicalId: "FM11-08", id: "fm11-08", name: "大聖堂",
    description: "前廊から紫の絨毯の通る身廊、翼廊の洗礼堂と王家の墓所、八つの小礼拝堂、向かい合う聖歌隊席を経て、薔薇窓の六色の光に包まれた半円の至聖所の高い祭壇に至る、縦に長い王国の大聖堂。",
    tags: ["cathedral", "church", "high-altar", "nave", "axis", "symmetry", "stained-glass"], scene, review
  });
}
