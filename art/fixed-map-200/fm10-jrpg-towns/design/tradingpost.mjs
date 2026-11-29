// FM10-10 辺境の交易所 — a palisaded frontier trading post on a dusty caravan road (M, 56x40).
//
// A straight caravan road runs west to east through two gates (Axis); inside the
// palisade a stone-footed watchtower rises beside the road and a wagon circle with a
// campfire forms the camp on its south side (Hub / Ring). Tents and trading counters
// line the road, livestock pens and a storehouse fill the corners, and the open steppe
// outside carries bones, rock spires and a well. Hard noon light and dust.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 56, H = 40;

export function designPost() {
  const c = new Town({ width: W, height: H, seed: 1010 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- ground
  c.paint(() => true, (x, y) => {
    const n = c.noise(x, y, 4, 2);
    return n > 0.74 ? "grassDry" : n > 0.52 ? "dirtDry" : n > 0.3 ? "sand" : "gravel";
  });
  // Caravan road: ruts of trail, gravel shoulders.
  c.paint((x, y) => y >= 20 && y <= 25, (x, y) => (y === 20 || y === 25 ? "gravel" : (c.noise(x, y, 2, 1) > 0.7 ? "dirtDry" : "trail")));
  // Yard inside the palisade.
  c.paint((x, y) => inR(x, y, 12, 6, 43, 33), (x, y) => (c.noise(x + 5, y, 3, 2) > 0.62 ? "dirtDark" : c.noise(x, y, 2, 1) > 0.7 ? "gravel" : "dirtDry"));
  c.paint((x, y) => inR(x, y, 12, 20, 43, 25), (x, y) => (y === 20 || y === 25 ? "gravel" : (c.noise(x, y, 2, 1) > 0.7 ? "dirtDry" : "trail")));
  // Palisade with two gates (west / east, the road) and a small south gate.
  c.rect(11, 5, 44, 5, "wWood"); c.rect(11, 34, 44, 34, "wWood"); c.rect(11, 5, 11, 34, "wWood"); c.rect(44, 5, 44, 34, "wWood");
  c.rect(11, 20, 11, 25, "trail"); c.rect(44, 20, 44, 25, "trail");
  for (const [x, y] of [[11, 19], [11, 26], [44, 19], [44, 26]]) c.set(x, y, "wWoodDark");
  // The watchtower (stone footing, timber upper) and its flagged apron.
  c.rect(23, 11, 31, 19, "stoneFloor"); c.rect(24, 12, 30, 18, "stoneWarm");
  c.hull([[26, 14, 28, 16]], { wall: "wStoneWarm", floor: "woodPale", doors: [[27, 17]], doorFloor: "stoneWarm" });
  // Trader's lodge (north-east) and storehouse (south).
  c.hull([[32, 7, 41, 12]], { wall: "wWoodRed", floor: "woodHall", doors: [[36, 13], [37, 13]], doorFloor: "stoneWarm" });
  c.rect(43, 6, 43, 13, "wWood");
  c.hull([[16, 29, 21, 32]], { wall: "wWoodDark", floor: "woodWorn", doors: [[18, 28], [19, 28]], doorFloor: "woodDark" });
  // Livestock pens (north-west) as ground, fences are objects.
  c.rect(13, 10, 22, 17, "dirtDark");
  // Well outside the west gate, shade tree and the cairn.
  c.disc(5.5, 14.5, 1.6, "stoneWarm");

  // ------------------------------------------------------------- reserve
  c.reserveRect(1, 20, 54, 25);
  c.reserveRect(27, 17, 27, 19);
  c.reserveRect(36, 13, 37, 19); c.reserveRect(18, 26, 19, 28);

  // ------------------------------------------------------------- tower
  c.tryAll([["longBook", 26, 14], ["weapon-rack", 28, 14], ["bedRed", 26, 16], ["crate-stack", 28, 16], ["stone-lantern", 27, 14]]);
  c.tryAll([["barrel-stack", 24, 12], ["crate-stack", 30, 12], ["stone-lantern", 23, 11], ["stone-lantern", 31, 11]]);
  // ------------------------------------------------------------- the road: trading counters and tents
  c.tryAll([["longCoin", 14, 19], ["longScale", 17, 19], ["stallRed", 20, 18], ["longFruit", 33, 19], ["longCloth", 36, 18], ["stallYellow", 39, 18], ["longPottery", 14, 26], ["stallBlue", 23, 26], ["stallViolet", 34, 26], ["stallRed", 38, 26], ["longFish", 41, 26]]);
  c.tryAll([["barrel-stack", 16, 20], ["crate-stack", 22, 20], ["crate-stack", 32, 20], ["barrel-stack", 41, 20], ["handcart", 15, 25], ["handcart", 23, 25], ["barrel-stack", 31, 25], ["handcart", 42, 25]].filter(([, , y]) => y !== 20 && y !== 25));
  // ------------------------------------------------------------- the wagon circle and campfire (south of the road)
  c.putAll([["hearth", 29, 29]]);
  c.tryAll([["fallen-log", 27, 29], ["fallen-log", 31, 29], ["fallen-log", 29, 31], ["fallen-log", 29, 27]]);
  // A canvas-covered wagon: a 2x2 cart with a cream cover (Core has no wagon; the market stall's frame and canopy read as one from above).
  c.variant("wagon", "core:obstacle-market-stall", { appearance: { palette: { body: "#7a5230", fabric: "#eadfc2", trim: "#5a3a20", surface: "#c8b48a" } } });
  for (const deg of [20, 60, 100, 140, 180, 215, 325]) { const px = 29.5 + 5.6 * Math.cos(deg * Math.PI / 180), py = 29.5 + 4.6 * Math.sin(deg * Math.PI / 180); c.put("wagon", Math.round(px - 1), Math.round(py - 1)); }
  c.tryAll([["handcart", 24, 27], ["barrel-stack", 34, 27], ["crate-stack", 33, 32]]);
  // ------------------------------------------------------------- pens, lodge and storehouse
  for (let x = 13; x <= 22; x++) for (const y of [10, 17]) c.put("hedge-block", x, y);
  for (let y = 11; y <= 16; y++) { c.put("hedge-block", 13, y); if (y !== 13 && y !== 14) c.put("hedge-block", 22, y); }   // the east fence has a gate
  c.tryAll([["handcart", 17, 13], ["fallen-log", 15, 12], ["barrel-stack", 20, 15], ["crate-stack", 18, 11]]);
  c.tryAll([["longBottle", 33, 8], ["longCup", 36, 8], ["roundCup", 39, 9], ["chair", 38, 9], ["chair", 40, 9], ["hearth", 41, 8], ["cupboard", 33, 11], ["bedRed", 39, 11], ["bedBlue", 40, 11], ["barrel-stack", 34, 11], ["bench", 35, 10]]);
  c.tryAll([["crate-stack", 16, 29], ["crate-stack", 17, 29], ["crate-stack", 16, 31], ["barrel-stack", 21, 29], ["barrel-stack", 21, 30], ["cargo-crate", 16, 32], ["pallet-stack", 20, 32], ["longCoin", 18, 31], ["chair", 17, 31]]);
  // ------------------------------------------------------------- outside the palisade
  c.tryAll([["well", 5, 14], ["standing-stone", 49, 14], ["desert-rock-spire", 48, 8], ["desert-rock-spire", 3, 31], ["desert-rock-spire", 50, 33], ["fossil-ribcage", 8, 33], ["round-cactus", 4, 8], ["saguaro-cactus", 7, 5], ["saguaro-cactus", 51, 27], ["round-cactus", 52, 33], ["handcart", 3, 27], ["crate-stack", 7, 27], ["tribal-totem", 50, 21 - 2], ["stone-lantern", 9, 19], ["stone-lantern", 9, 26], ["stone-lantern", 46, 19], ["stone-lantern", 46, 26]]);
  c.scatter(["round-cactus", "saguaro-cactus", "desert-rock-spire", "standing-stone", "dead-tree"].filter(n => n !== "dead-tree"), { region: (x, y) => (x < 10 || x > 45 || y < 4 || y > 35) && !inR(x, y, 0, 19, 55, 26), count: 22, spacing: 3.2, allowOn: s => [c.tok("sand"), c.tok("dirtDry"), c.tok("gravel"), c.tok("grassDry")].includes(s) });
  c.scatter(["handcart", "barrel-stack", "crate-stack", "fallen-log"], { region: (x, y) => inR(x, y, 12, 6, 43, 33) && !inR(x, y, 12, 19, 43, 26) && !inR(x, y, 22, 10, 32, 20) && !inR(x, y, 16, 27, 33, 33), count: 10, spacing: 4, allowOn: s => [c.tok("dirtDry"), c.tok("dirtDark"), c.tok("gravel")].includes(s) });

  const repair = c.ensureConnected(() => "wWood");
  c.seal("wWoodDark");

  // ------------------------------------------------------------- decoration
  c.decoAll([["banner", 25, 18], ["banner", 29, 18], ["signboard", 26, 18], ["crest-plaque", 27, 18], ["tool-set", 28, 15], ["scroll", 26, 15], ["candle", 27, 15], ["blueprint", 28, 16], ["map", 0, 0]].filter(([n]) => n !== "map"));
  c.decoAll([["firewood", 28, 30], ["firewood", 30, 30], ["cup", 26, 28], ["cup", 32, 28], ["bucket", 28, 28], ["rope-coil", 26, 30], ["blanket", 27, 31], ["blanket", 32, 31], ["sack", 33, 29], ["candle", 29, 30], ["pottery-set", 30, 28], ["food-basket", 28, 31]]);
  c.decoAll([["signboard", 12, 22], ["signboard", 43, 22], ["rope-coil", 11, 19], ["banner", 12, 19], ["banner", 12, 26], ["banner", 43, 19], ["banner", 43, 26], ["hanging-lantern", 12, 21], ["hanging-lantern", 12, 24], ["hanging-lantern", 43, 21], ["hanging-lantern", 43, 24]]);
  c.decoAll([["coin-pile", 14, 20], ["weighing-scale", 17, 20], ["cup", 18, 21], ["fruit-display", 33, 20], ["fabric-roll", 36, 20], ["pottery-set", 14, 27], ["fish-basket", 41, 27], ["basket", 21, 27], ["food-basket", 35, 27], ["hanging-goods", 20, 19], ["hanging-goods", 39, 19], ["tapestry", 34, 19], ["fabric-roll", 21, 19]]);
  c.decoAll([["hay", 0, 0]].filter(([n]) => n !== "hay"));
  c.decoAll([["wheat-sheaf", 14, 12], ["wheat-sheaf", 16, 14], ["wheat-sheaf", 19, 12], ["wheat-sheaf", 20, 16], ["bucket", 14, 15], ["rope-coil", 16, 16], ["feather-scatter", 18, 14], ["feather-scatter", 15, 11], ["sack", 14, 16]]);
  c.decoAll([["candle", 35, 8], ["bottle", 33, 9], ["cup", 36, 9], ["dish-set", 39, 10], ["blanket", 39, 12], ["rug", 36, 11], ["rug", 37, 11], ["hanging-goods", 34, 7], ["hanging-goods", 38, 7], ["crest-plaque", 36, 7], ["signboard", 36, 15]]);
  c.decoAll([["cargo-label", 17, 30], ["cargo-label", 19, 30], ["rope-coil", 20, 31], ["sack", 19, 32], ["tool-set", 21, 31], ["signboard", 20, 27], ["chain-coil", 17, 32]]);
  c.decoAll([["bone-fragments", 8, 32], ["bone-fragments", 9, 33], ["shell-fossil", 49, 13], ["bucket", 6, 14], ["rope-coil", 4, 14], ["prayer-paper", 48, 14], ["knot-charm", 50, 14], ["offering-tray", 49, 15]]);
  c.scatterDeco(["tumbleweed", "desert-grass", "cactus-sprout", "pebble-cluster", "bone-fragments", "salt-crystals", "tall-grass"], { region: (x, y) => !inR(x, y, 12, 6, 43, 33), count: 90, spacing: 1.9, allowOn: s => [c.tok("sand"), c.tok("dirtDry"), c.tok("gravel"), c.tok("grassDry")].includes(s) });
  c.scatterDeco(["pebble-cluster", "oil-stain", "scratch-marks", "rope-coil", "feather-scatter", "leaf-litter"], { region: (x, y) => inR(x, y, 12, 6, 43, 33) && !inR(x, y, 23, 11, 31, 19), count: 36, spacing: 2.4, allowOn: s => [c.tok("dirtDry"), c.tok("dirtDark"), c.tok("gravel"), c.tok("trail")].includes(s) });
  c.scatterDeco(["pebble-cluster", "tumbleweed", "desert-grass"], { region: (x, y) => y >= 20 && y <= 25 && (x < 11 || x > 44), count: 16, spacing: 2.6 });

  // ------------------------------------------------------------- lights
  const sun = "#fff4d6", fire = "#ff9a3a", warm = "#ffc27a";
  c.light(29.5, 29.5, 6, fire, 0.8, { flicker: 0.14 }); c.light(29.5, 29.5, 2.4, "#ffe0a0", 0.5, { flicker: 0.1 });
  c.light(27, 15, 5.5, warm, 0.5, { flicker: 0.05 });
  c.light(36.5, 10, 4.5, warm, 0.45, { flicker: 0.05 }); c.light(18.5, 30.5, 4, warm, 0.3);
  for (const [x, y] of [[12.5, 21.5], [12.5, 24.5], [43.5, 21.5], [43.5, 24.5]]) c.light(x, y, 3.2, warm, 0.4, { flicker: 0.07 });
  for (const [x, y] of [[20, 22], [34, 22], [27, 8], [8, 22], [48, 22], [20, 32], [36, 30]]) c.light(x, y, 9, sun, 0.2);
  for (const [x, y] of [[14, 19], [20, 18.5], [39, 18.5], [34, 26], [23, 26.5], [14, 26], [41, 26]]) c.light(x, y, 3.6, warm, 0.26);
  c.light(22, 13, 4, warm, 0.24); c.light(17, 31, 3.4, warm, 0.3); c.light(5, 14.5, 4, "#cfe8ff", 0.24); c.light(49, 14, 4, warm, 0.2);

  const scene = {
    id: "fm10-10-noon-dust",
    name: "辺境の交易所 — 昼の砂塵",
    description: "A hard, bright noon on the frontier: pale sky, dust hanging over the caravan road, deep warm shade under awnings, a campfire still burning by the wagons.",
    coreStyle: {
      theme: "core:scene-arid-frontier",
      decorationDensity: 0,
      palette: { base: "#8a7a5a", secondary: "#a89a76", line: "#f2e8cc", accent: "#c8782a", emissive: "#ffc27a", outline: "#2a2214", body: "#9a7a52", surface: "#d4c49a", trim: "#5a4428", metal: "#98907c", fabric: "#b8503a", detail: "#e8dcba", light: "#fff4d6", leaf: "#7a8a48", stem: "#6a5430", petal: "#e0905a" }
    },
    lighting: { ambientColor: "#fff3d8", ambientIntensity: 1.0 },
    fog: { mode: "low-ground", color: "#f2dcae", opacity: 0.11, speed: 0.04, scale: 2.0 },
    colorGrading: [{ type: "color-tint", color: "#ffd890", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.18 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "hub", "ring"],
    densityClass: "medium",
    themeStatement: "砂塵の昼、隊商路が柵で囲んだ交易所を西門から東門へまっすぐ貫く。道の脇に立つ石の土台の物見塔、両側に並ぶ露店と天幕と帳場、道の南に幌馬車で円く囲った野営と焚き火、北西の家畜の囲い、北東の取引所の広間、南の倉庫。柵の外には井戸、骨、岩の尖塔、サボテン。",
    primaryLandmark: { type: "watchtower", description: "道の北側にそびえる石の土台の物見塔（旗と標識、道の軸線の中ほどに立ち、西門からも東門からも見通せる）", cells: [[27, 15]], viewOnly: false },
    anchors: {
      entry: { x: 2, y: 22, passableRequired: true, note: "西の隊商路。柵の西門が正面に見える" },
      primaryLandmarkAccess: { x: 27, y: 19, passableRequired: true, note: "物見塔の戸口の前、道の北縁" },
      exit: { x: 53, y: 22, passableRequired: true, note: "東の隊商路（道の続き）" },
      secondaryLandmarks: [
        { id: "westGate", x: 12, y: 22, note: "西門の内側" },
        { id: "eastGate", x: 43, y: 22, note: "東門の内側" },
        { id: "towerInside", x: 27, y: 15, note: "物見塔の中" },
        { id: "campfire", ...near(c, 29, 28), note: "幌馬車の円陣の焚き火" },
        { id: "campfireNorth", x: 28, y: 26, note: "円陣の北の入口（道の南）" },
        { id: "lodge", x: 36, y: 10, note: "取引所の広間" },
        { id: "storehouse", x: 19, y: 30, note: "倉庫の中" },
        { id: "pens", ...near(c, 17, 14), note: "家畜の囲い" },
        { id: "well", ...near(c, 6, 15), note: "柵の外の井戸" },
        { id: "cairn", ...near(c, 48, 15), note: "旅の安全を祈る石積み" },
        { id: "bones", ...near(c, 10, 31), note: "骨の転がる砂地" },
        { id: "gateSign", x: 12, y: 21, note: "西門の標識の前" }
      ],
      activityZones: [{ id: "road", x: 20, y: 22 }],
      quietZones: [{ id: "steppe", ...near(c, 8, 8) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "towerInside"], ["entry", "exit"], ["entry", "westGate"], ["entry", "eastGate"], ["entry", "campfire"], ["entry", "campfireNorth"], ["entry", "lodge"], ["entry", "storehouse"], ["entry", "pens"],
      ["entry", "well"], ["entry", "cairn"], ["entry", "bones"], ["entry", "gateSign"]
    ],
    protectedRoutes: [
      { id: "caravan-road", from: "entry", to: "exit", waypoints: [[2, 22], [53, 22]], minWidth: 2, purpose: "西の隊商路から西門、交易所の中の道、東門を抜けて東の隊商路へ" },
      { id: "road-to-tower", from: "westGate", to: "primaryLandmarkAccess", waypoints: [[12, 22], [27, 22], [27, 19]], minWidth: 2, purpose: "西門から道に沿って物見塔の戸口の前へ" },
      { id: "road-to-camp", from: "primaryLandmarkAccess", to: "campfireNorth", waypoints: [[27, 19], [27, 26], [28, 26]].filter((p, i, a) => i === 0 || p[0] === a[i - 1][0] || p[1] === a[i - 1][1]), minWidth: 2, purpose: "道から南へ、幌馬車の円陣の焚き火へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 27.5, y: 17.5, zoom: 0.85, player: { x: 24.5, y: 22.5 }, note: "Primary Landmark: the stone-footed watchtower beside the caravan road, tents and counters either side." },
      { name: "arrival", x: 8.5, y: 22.5, zoom: 0.85, player: { x: 2.5, y: 22.5 }, note: "Entry: the caravan road and the west gate in the palisade." },
      { name: "camp", x: 29.5, y: 29.5, zoom: 0.9, player: { x: 28.5, y: 26.5 }, note: "Wagon circle and campfire." },
      { name: "lodge", x: 36.5, y: 10.5, zoom: 0.9, player: { x: 36.5, y: 15.5 }, note: "The traders' lodge." },
      { name: "pens", x: 17.5, y: 13.5, zoom: 0.9, player: { x: 17.5, y: 19.5 }, note: "Livestock pens." },
      { name: "outside", x: 6.5, y: 15.5, zoom: 0.9, player: { x: 9.5, y: 17.5 }, note: "The steppe outside the west gate: well, cactus, rock." },
      { name: "overview", x: 28, y: 20, zoom: 0.4, player: { x: 24.5, y: 22.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "道の北にそびえる石の土台の物見塔（旗、標識、戸口の灯り）は、西門からも東門からも道の軸線で見通せ、representative で主役として読める。",
      "柵、西門と東門、道沿いの帳場と天幕、幌馬車の円陣と焚き火、取引所の広間、倉庫、家畜の囲い、柵の外の井戸と岩と骨が揃い、辺境の交易所として読める。",
      "西の隊商路から西門、交易所の道、東門、東の隊商路まで幅 6 の道が直進。塔の戸口と焚き火へも blocking なし。",
      "帳場の硬貨と秤、天幕の布と果物、焚き火の薪と器、囲いの藁と羽根、骨と回転草は柵の外の砂地に限定した。",
      "道と庭は余白（砂埃）、帳場・天幕・倉庫は密。中密度。",
      "遮蔽は柵、塔、荷、荷馬車、家具、岩、サボテンだけ。collision overlay と screenshot に意味論ズレなし。",
      "白い昼の砂色と強い影。霧の港や夕映えの湖と異なる乾いた色。",
      "axis（隊商路）+ hub（塔と焚き火）+ ring（幌馬車の円陣）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function postSource() {
  const { c, scene, review } = designPost();
  return townSource(c, {
    canonicalId: "FM10-10", id: "fm10-10", name: "辺境の交易所",
    description: "砂塵の昼、隊商路が柵で囲んだ交易所の西門から東門を貫く。石の土台の物見塔、露店と天幕、幌馬車の円陣と焚き火、取引所の広間と倉庫、柵の外の井戸と岩と骨。",
    tags: ["trading-post", "frontier", "caravan", "axis", "noon"], scene, review
  });
}
