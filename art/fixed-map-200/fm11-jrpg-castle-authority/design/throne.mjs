// FM11-03 玉座の間 — the throne room of the royal palace (S, 33x48).
//
// A reveal: a narrow, dim antechamber with a guard post opens through a five-cell
// doorway into the tall hall. A crimson carpet with gold edging runs the whole
// length between marble colonnades and an honour guard of armour stands, and
// climbs three semicircular tiers (grey, white, gold) to the gilded throne in the
// apse. Afternoon sun falls through the unseen west and east windows in slanted
// golden patches across the marble. Stately, symmetrical, a little hushed.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 33, H = 48;
const CX = 16;                 // centre column (cells 14..18 carry the carpet)
const mx = x => W - 1 - x;     // mirror about the centre column

export function designThrone() {
  const c = new Castle({ width: W, height: H, seed: 1103 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const apseD = (x, y) => Math.hypot(x + 0.5 - 16.5, y + 0.5 - 8.5);

  // ------------------------------------------------------------- shell
  c.fillAll("wStonePale");
  // Hall + apse.
  c.rect(3, 10, 29, 40, "marbleGrey");
  c.disc(16.5, 10, 8.4, "marbleGrey");
  c.paint((x, y) => y < 10 && !(apseD(x, y) < 8.4 || Math.hypot(x + 0.5 - 16.5, y + 0.5 - 10) < 8.4), "wStonePale");
  // Floor: checkerboard of two marbles in the nave, plain aisles.
  c.paint((x, y) => inside(x, y, 3, 14, 29, 40), (x, y) => ((x + y) % 2 === 0 ? "marble" : "stoneWarm"));
  c.paint((x, y) => inside(x, y, 3, 14, 6, 40) || inside(x, y, 26, 14, 29, 40), (x, y) => ((x + y) % 2 === 0 ? "marbleGrey" : "stone"));
  // Alcoves cut into the side walls, three per side.
  for (const [y0, y1] of [[17, 19], [25, 27], [33, 35]]) {
    c.rect(1, y0, 2, y1, "stoneWarm"); c.rect(mx(2), y0, mx(1), y1, "stoneWarm");
  }
  // Slanted patches of afternoon sun, three on each side of the nave.
  for (const [x0, y0] of [[9, 17], [10, 25], [11, 33]]) {
    c.paint((x, y) => inside(x, y, x0, y0, x0 + 3, y0 + 2), "marbleGold");
    c.paint((x, y) => inside(x, y, mx(x0 + 3), y0, mx(x0), y0 + 2), "marbleGold");
  }
  // The three semicircular tiers: grey, white, gold. They stop at y = 13 like a stage.
  c.paint((x, y) => y <= 14 && apseD(x, y) < 6.8, "marbleGrey");
  c.paint((x, y) => y <= 13 && apseD(x, y) < 5.0, "marbleWhite");
  c.paint((x, y) => y <= 12 && apseD(x, y) < 2.9, "marbleGold");
  // A thin gold line marks the lip of each tier.
  c.paint((x, y) => y <= 14 && apseD(x, y) >= 6.0 && apseD(x, y) < 6.8, "marbleGold");
  c.paint((x, y) => y <= 13 && apseD(x, y) >= 4.3 && apseD(x, y) < 5.0, "marbleRose");
  // Carpet with gold edging from the doorway to the foot of the throne.
  c.rect(14, 9, 18, 44, "carpetCrimson");
  c.rect(13, 9, 13, 44, "carpetGold"); c.rect(19, 9, 19, 44, "carpetGold");
  c.rect(12, 14, 12, 40, "marbleGold"); c.rect(20, 14, 20, 40, "marbleGold");
  c.rect(14, 8, 18, 8, "carpetGold");
  // Antechamber: dim, narrow, with a plain flagstone floor and a doorway of exactly five cells.
  c.rect(8, 41, 24, 46, "wStoneDark");
  c.rect(9, 42, 23, 46, "stoneDark");
  c.paint((x, y) => inside(x, y, 9, 42, 23, 46) && c.noise(x, y, 2.5, 2) > 0.66, "flag");
  c.rect(14, 41, 18, 46, "carpetWorn");
  c.rect(14, 41, 18, 41, "carpetWorn");
  c.rect(13, 41, 13, 46, "stoneDark"); c.rect(19, 41, 19, 46, "stoneDark");
  c.rect(14, 40, 18, 40, "carpetCrimson");

  // ------------------------------------------------------------- reserve (routes stay clear)
  c.reserveRect(13, 9, 19, 46);       // the carpet and the way up the tiers
  c.reserveRect(2, 15, 6, 39);        // the aisles (west)
  c.reserveRect(mx(6), 15, mx(2), 39);

  // ------------------------------------------------------------- the throne and its court
  c.put("throneRoyal", 16, 8, { strict: true });
  c.putAll([
    ["throneQueen", 13, 8], ["throneQueen", 19, 8],
    ["columnGold", 13, 5], ["columnGold", 19, 5],
    ["knightGold", 14, 8], ["knightGold", 18, 8],
    ["guardianGold", 14, 4], ["guardianGold", 18, 4]
  ]);
  c.putAll([["column", 10, 11], ["column", 22, 11]]);
  // Colonnades: a marble column every four rows, alternately hung with a banner and a shield.
  const rows = [14, 18, 22, 26, 30, 34, 38];
  rows.forEach((y, i) => {
    const name = i % 2 === 0 ? "columnBanner" : "columnShield";
    c.put(name, 7, y, { strict: true }); c.put(name, mx(7), y, { strict: true });
  });
  // Honour guard: armour stands (walk-through) stand to attention along the carpet gold.
  for (const y of [16, 20, 24, 28, 32, 36]) {
    c.put(y % 8 === 0 ? "armorSteel" : "armorGold", 11, y, { strict: true });
    c.put(y % 8 === 0 ? "armorSteel" : "armorGold", mx(11), y, { strict: true });
  }
  // Statues in the alcoves.
  for (const y of [18, 26, 34]) { c.put("knight", 1, y, { strict: true }); c.put("knight", mx(1), y, { strict: true }); }
  // The aisles: stone benches under the windows and a few waiting petitioners' chairs.
  for (const y of [16, 20, 22, 28, 30, 36, 38]) { c.put("benchStoneV", 4, y); c.put("benchStoneV", mx(4), y); }
  c.putAll([["lectern", 5, 12], ["lectern", mx(5), 12], ["shelfOld", 4, 11], ["shelfOld", mx(4), 11], ["banquetMap", 4, 13], ["banquetMap", mx(4), 13]]);
  // Antechamber guard post.
  c.putAll([
    ["weaponRackBlade", 10, 42], ["weaponRackShield", 12, 42], ["weaponRackBlade", mx(10), 42], ["weaponRackShield", mx(12), 42],
    ["armorSteel", 9, 46], ["armorSteel", mx(9), 46], ["longCup", 10, 45], ["longBottle", mx(10) - 1, 45],
    ["chairW", 12, 45], ["chairE", mx(12), 45], ["barrel-stack", 9, 42], ["crate-stack", mx(9), 42],
    ["gargoyle", 12, 46], ["gargoyle", mx(12), 46]
  ]);

  const repair = c.ensureConnected(() => "wStonePale");
  c.seal("wStonePale");

  // ------------------------------------------------------------- decoration
  const gold = "bannerGold", redBanner = "bannerRed";
  // The apse behind the throne: heraldry and sun.
  c.decoAll([
    ["crestGold", 16, 3], ["tapestryRed", 14, 3], ["tapestryRed", 18, 3], [gold, 12, 5], [gold, 20, 5], ["sun-symbol", 16, 6],
    ["shieldBlue", 11, 6], ["shieldBlue", 21, 6], [redBanner, 13, 4], [redBanner, 19, 4], ["crossed-weapons", 10, 7], ["crossed-weapons", 22, 7]
  ]);
  // Fire and candle at the tiers.
  c.decoAll([
    ["brazier-flame", 12, 12], ["brazier-flame", 20, 12], ["brazier-flame", 13, 14], ["brazier-flame", 19, 14],
    ["candle-cluster", 15, 10], ["candle-cluster", 17, 10], ["incense-burner", 11, 11], ["incense-burner", 21, 11],
    ["offering-tray", 15, 11], ["ritual-bowl", 17, 11], ["floor-rune", 16, 12]
  ]);
  // Banners and lanterns in the aisles, hung where the benches are not.
  for (const y of [15, 23, 31, 39]) { c.deco(y % 16 === 7 ? gold : redBanner, 3, y); c.deco(y % 16 === 7 ? gold : redBanner, mx(3), y); }
  for (const y of [17, 21, 25, 29, 33, 37]) { c.deco("hanging-lantern", 5, y); c.deco("hanging-lantern", mx(5), y); }
  for (const y of [18, 26, 34]) { c.deco("candle", 2, y); c.deco("candle", mx(2), y); c.deco("shield-display", 2, y - 1); c.deco("shield-display", mx(2), y - 1); c.deco("crossed-weapons", 2, y + 1); c.deco("crossed-weapons", mx(2), y + 1); }
  c.decoAll([["potted-plant", 3, 12], ["potted-plant", mx(3), 12], ["scroll", 5, 13], ["book", mx(5), 13], ["rug", 6, 12], ["rug", mx(6), 12]]);
  // Antechamber.
  c.decoAll([
    ["signboard", 16, 45], ["hanging-lantern", 13, 43], ["hanging-lantern", 19, 43], ["cup", 11, 45], ["bottle", mx(11), 45],
    ["rope-coil", 10, 46], ["bucket", mx(10), 46], ["rubble", 9, 46], ["scratch-marks", 22, 46], ["crossed-weapons", 11, 42], ["shield-display", mx(11), 42],
    [redBanner, 14, 42], [redBanner, 18, 42], ["torn-drape", 9, 41]
  ]);
  // A few quiet flourishes along the nave: petals of light, a dropped glove-like cloth, no clutter on the carpet.
  c.decoAll([["cushion", 11, 23], ["cushion", mx(11), 31], ["candle", 11, 18], ["candle", mx(11), 34], ["feather-scatter", 24, 27], ["feather-scatter", 8, 21]]);

  // ------------------------------------------------------------- lights
  const sun = "#ffd98a", brazier = "#ff9a3a", candle = "#ffc27a", cool = "#bcd0ff";
  for (const [x0, y0] of [[9, 17], [10, 25], [11, 33]]) {
    c.light(x0 + 2, y0 + 1.5, 3.4, sun, 0.5);
    c.light(mx(x0 + 2) + 1, y0 + 1.5, 3.4, sun, 0.5);
  }
  c.light(16.5, 7.5, 7.5, "#ffe6a8", 0.58, { flicker: 0.03 });
  c.light(16.5, 8.5, 2.4, "#fff6d0", 0.4);
  for (const [x, y] of [[12.5, 12.5], [20.5, 12.5], [13.5, 14.5], [19.5, 14.5]]) c.light(x, y, 3.2, brazier, 0.55, { flicker: 0.12 });
  for (const y of [17, 21, 25, 29, 33, 37]) { c.light(5.5, y + 0.5, 3, candle, 0.26, { flicker: 0.04 }); c.light(mx(5) + 0.5, y + 0.5, 3, candle, 0.26, { flicker: 0.04 }); }
  c.light(16.5, 22, 7, "#ffe3b0", 0.25); c.light(16.5, 34, 7, "#ffe3b0", 0.22);
  c.light(16.5, 43.5, 6, "#ffb870", 0.42, { flicker: 0.07 }); c.light(10.5, 43.5, 3, candle, 0.34, { flicker: 0.06 }); c.light(22.5, 43.5, 3, candle, 0.34, { flicker: 0.06 });
  c.light(1.5, 22, 4, cool, 0.12); c.light(31.5, 22, 4, cool, 0.12);
  for (const y of [18, 26, 34]) { c.light(1.5, y + 0.5, 2.6, candle, 0.3, { flicker: 0.06 }); c.light(31.5, y + 0.5, 2.6, candle, 0.3, { flicker: 0.06 }); }

  const scene = {
    id: "fm11-03-sunlit-court",
    name: "玉座の間 — 午後の光",
    description: "Slanted gold afternoon light on white marble, brazier flame on the tiers, and a hushed antechamber that glows warmer than the hall beyond.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#8a7f6a", secondary: "#b8aa8c", line: "#f0e6c8", accent: "#a02a35", emissive: "#ffe0a0", outline: "#2a2218", body: "#a89a7c", surface: "#e0d6bc", trim: "#c8a850", metal: "#d4b45a", fabric: "#9a2430", detail: "#ece0c0", light: "#fff0cc", leaf: "#5e9a44", stem: "#5a4030", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#f6e2b8", ambientIntensity: 0.8 },
    fog: { mode: "low-ground", color: "#fff0cc", opacity: 0.05, speed: 0.015, scale: 1.6 },
    colorGrading: [{ type: "color-tint", color: "#ffc878", strength: 0.08 }, { type: "light-bloom", strength: 0.2, blur: 1.4 }, { type: "vignette", strength: 0.26 }]
  };

  const review = {
    sizeTier: "S",
    spatialStructure: ["axis", "symmetry", "reveal"],
    densityClass: "medium",
    themeStatement: "薄暗く狭い控えの間から、幅五マスの扉を抜けると、白大理石の高い大広間が開ける。深紅の絨毯が金の縁取りとともに大広間を貫き、三段の半円の壇を登って、頂の金の玉座へ至る。左右には大理石の列柱と騎士の甲冑の衛兵、壁の壁龕には騎士像。午後の陽が窓から斜めの金の帯となって床に落ちる。",
    primaryLandmark: { type: "throne-dais", description: "後陣の三段の半円の壇（灰・白・金）の頂に据えた金の玉座。深紅の絨毯の軸線がその正面に突き当たり、金の床と最も明るい光がそこに集まる", cells: [[16, 8]], viewOnly: false },
    anchors: {
      entry: { x: 16, y: 45, passableRequired: true, note: "控えの間の奥。絨毯が始まる扉の手前" },
      primaryLandmarkAccess: { x: 16, y: 9, passableRequired: true, note: "玉座の正面、金の壇の縁" },
      exit: null,
      secondaryLandmarks: [
        { id: "doorway", x: 16, y: 41, note: "控えの間から大広間へ開く五マスの扉口" },
        { id: "daisFoot", x: 16, y: 14, note: "壇の最下段、絨毯が階段を登り始める所" },
        { id: "westAlcove", x: 3, y: 18, note: "西の壁龕の前（騎士像と盾）" },
        { id: "eastAlcove", x: 29, y: 18, note: "東の壁龕の前" },
        { id: "westScribe", ...near(c, 5, 12), note: "西の書記の机と書架" },
        { id: "eastScribe", ...near(c, mx(5), 12), note: "東の書記の机と書架" },
        { id: "guardPost", ...near(c, 11, 44), note: "控えの間の衛兵の詰め所" },
        { id: "sunPatch", x: 17, y: 26, note: "窓から落ちる金の光の帯が最も重なる所" },
        { id: "westAisle", x: 3, y: 30, note: "西の側廊" },
        { id: "eastAisle", x: 29, y: 30, note: "東の側廊" }
      ],
      activityZones: [{ id: "royalAudience", x: 16, y: 20 }],
      quietZones: [{ id: "antechamber", ...near(c, 11, 44) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "doorway"], ["entry", "daisFoot"], ["entry", "westAlcove"], ["entry", "eastAlcove"],
      ["entry", "westScribe"], ["entry", "eastScribe"], ["entry", "guardPost"], ["entry", "sunPatch"], ["entry", "westAisle"], ["entry", "eastAisle"]
    ],
    protectedRoutes: [
      { id: "audience-carpet", from: "entry", to: "primaryLandmarkAccess", waypoints: [[16, 45], [16, 9]], minWidth: 3, purpose: "控えの間から扉口、絨毯、三段の壇を登って玉座の正面まで一直線の謁見の道" },
      { id: "west-aisle", from: "westAlcove", to: "westAisle", waypoints: [[3, 18], [3, 30]], minWidth: 2, purpose: "西の側廊（壁龕から窓の下の腰掛けまで）" }
    ],
    evidenceShots: [
      { name: "representative", x: 16.5, y: 11.8, zoom: 0.74, player: { x: 16.5, y: 18.5 }, note: "Primary Landmark: the gilded throne atop the three semicircular tiers, the crimson carpet climbing to it between marble columns." },
      { name: "arrival", x: 16.5, y: 42.5, zoom: 0.9, player: { x: 16.5, y: 45.5 }, note: "Entry: the dim antechamber guard post and the five-cell doorway onto the carpet." },
      { name: "nave", x: 16.5, y: 28.5, zoom: 0.8, player: { x: 16.5, y: 30.5 }, note: "The nave: colonnades, honour guard of armour stands and slanted patches of afternoon sun." },
      { name: "apse", x: 16.5, y: 6.5, zoom: 0.9, player: { x: 16.5, y: 10.5 }, note: "The apse behind the throne: sun emblem, tapestries, heraldry and braziers." },
      { name: "aisle", x: 4.5, y: 24.5, zoom: 0.9, player: { x: 4.5, y: 21.5 }, note: "West aisle: stone benches under the windows and statues in their alcoves." },
      { name: "overview", x: 16.5, y: 24, zoom: 0.42, player: { x: 16.5, y: 30.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "三段の半円の壇の頂に金の玉座。灰・白・金の段、金の縁取りの深紅の絨毯が突き当たり、太陽の紋章と綴織が背後にある。representative の上端で最も明るく主役として読める。",
      "白大理石、金、深紅、列柱、騎士像、紋章で、王の謁見の間として読める。",
      "控えの間の五マスの扉口から、絨毯の上を一直線に壇の足元まで。絨毯の幅5、両脇に近衛の鎧（通り抜けられる）を置いた。",
      "紋章と綴織と旗は後陣の壁際、燭台と香炉は壇、近衛の鎧は絨毯の脇、書記の机は脇の間に限定した。",
      "中密度。壇の周りと絨毯の上は空けて、広間の静けさを残した。",
      "柱、像、机、壇の脇の椅子は blocking、近衛の鎧は passable。collision overlay と見た目は一致する。",
      "斜めの金の陽の帯と白大理石。蝋燭の宴の間とは対照的に、昼の静かな謁見の絵。",
      "axis + symmetry + reveal（暗く狭い控えの間から高い広間へ開く）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function throneSource() {
  const { c, scene, review } = designThrone();
  return castleSource(c, {
    canonicalId: "FM11-03", id: "fm11-03", name: "玉座の間",
    description: "狭い控えの間の五マスの扉口を抜けると、白大理石の大広間が開ける。深紅の絨毯が列柱の間を貫き、三段の半円の壇を登って、頂の金の玉座へ至る。",
    tags: ["throne-room", "palace", "reveal", "symmetry", "audience"], scene, review
  });
}
