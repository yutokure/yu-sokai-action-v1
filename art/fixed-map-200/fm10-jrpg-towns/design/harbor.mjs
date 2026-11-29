// FM10-05 港町の市場 — a harbour market whose main street runs out onto the quay (L, 72x44).
//
// An axis: the town street enters from the west, crosses the fish market, reaches
// the quay and runs out along a pier to a tall-masted trading ship you can board.
// Landmark chain on the way: auction hall, quay stalls, lighthouse on its breakwater.
// Warehouses, a harbour inn, fishers' cottages and a net-drying beach fill the land.
// Cool, bright morning with sea mist.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 72, H = 44;

export function designHarbor() {
  const c = new Town({ width: W, height: H, seed: 1005 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const edgeX = y => (y < 33 ? 47 : 47 - (y - 32) * 1.3);

  // ------------------------------------------------------------- ground
  const ground = (x, y) => {
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return "wStoneDark";
    // lighthouse breakwater + islet (north-east)
    if (inR(x, y, 44, 3, 46, 5)) return "pavedWarm";
    if (inR(x, y, 47, 4, 60, 5)) return "stoneWarm";
    if (Math.hypot(x + 0.5 - 62, y + 0.5 - 5) < 4.0) return Math.hypot(x + 0.5 - 62, y + 0.5 - 5) < 3.2 ? "stoneMoss" : "roughRock";
    // piers
    if (inR(x, y, 47, 22, 67, 24)) return "woodWeathered";           // pier B, the main street's end
    if (inR(x, y, 47, 9, 58, 10)) return "woodWeathered";            // pier A (fishing boats)
    if (inR(x, y, 47, 31, 58, 33)) return "woodWeathered";           // pier C (cargo)
    // beach cove in the south-east
    if (y >= 33) {
      const e = edgeX(y);
      if (x > e + 6.5) return "wDeep";
      if (x > e + 4.2) return "shallow";
      if (x > e + 2.5) return "sandWet";
      if (x > e) return "sand";
    } else if (x >= 47) return "wDeep";
    // quay
    if (x >= 40 && x <= 46 && y >= 5 && y <= 33) {
      if (x === 46) return "brickDark";
      return (x + y) % 6 === 0 ? "stoneWarm" : "pavedWarm";
    }
    // main street (axis) and the market square
    if (y >= 22 && y <= 24 && x <= 46) return "cobbleWarm";
    if (inR(x, y, 14, 12, 39, 33)) return c.noise(x, y, 3, 1) > 0.66 ? "cobble" : "cobbleWarm";
    if (x >= 1 && x <= 13 && y >= 20 && y <= 26) return "cobble";
    // north cliff and the dock yard
    if (y <= 4 || (y <= 6 && x >= 14)) return c.noise(x, y, 3, 2) > 0.5 ? "wCliff" : "wRock";
    // west quarter
    return c.noise(x + 50, y, 4, 2) > 0.7 ? "dirtDry" : "gravel";
  };
  c.paint(() => true, ground);
  // Harbour wall line and mooring posts shading.
  c.rect(46, 5, 46, 21, "brickDark"); c.rect(46, 25, 46, 33, "brickDark");
  // Streets: inner lanes.
  c.rect(1, 22, 13, 24, "cobbleWarm");
  c.rect(26, 7, 28, 33, "cobble");           // north-south lane through the square
  c.rect(14, 12, 39, 12, "cobbleCool");
  c.paint((x, y) => inR(x, y, 3, 28, 12, 40) && c.noise(x, y, 3, 2) > 0.55, "sand");  // net-drying yard

  // ------------------------------------------------------------- the ship (alongside pier B)
  c.poly([[49, 15], [58, 15], [64, 16], [68, 18.5], [64, 21], [58, 22], [49, 22]], "wWoodRed");   // the hull, a warm red against the dark sea
  c.poly([[50, 16], [58, 16], [63, 17], [66, 18.5], [63, 20], [58, 21], [50, 21]], "woodPale");
  c.rect(57, 21, 58, 21, "woodDark");        // the gangway
  c.rect(50, 16, 55, 20, "wWoodDark"); c.rect(51, 17, 54, 19, "woodDark"); c.set(55, 18, "woodDark");   // stern cabin and its door

  // ------------------------------------------------------------- buildings
  // Customs house and warehouses (north-west), harbour inn, fishers' cottages.
  c.hull([[4, 7, 17, 15]], { wall: "wBrickRed", floor: "stoneDark", doors: [[10, 16], [11, 16]], doorFloor: "stoneWarm" });
  c.hull([[20, 8, 32, 11]], { wall: "wBrickWarm", floor: "woodWorn", doors: [[26, 12]], doorFloor: "stoneWarm" });
  c.hull([[4, 28, 11, 33]], { wall: "wWoodBlue", floor: "woodPale", doors: [[8, 27]], doorFloor: "stoneWarm" });
  c.hull([[16, 29, 25, 37]], { wall: "wWood", floor: "woodHall", doors: [[20, 28], [21, 28]], doorFloor: "stoneWarm" });
  c.rect(28, 36, 33, 41, "wPlasterWhite"); c.rect(14, 39, 25, 42, "wWoodRed");
  // The auction hall in the market: open posts, no walls (columns placed below).
  c.rect(18, 15, 36, 20, "woodWorn");
  // Lighthouse on the islet: a round tower with a door facing the breakwater.
  c.hull([{ disc: [62, 5, 2.3] }], { wall: "wStoneWarm", floor: "stoneDark", doors: [[59, 5]], doorFloor: "stoneWarm" });
  // Dinghies moored at pier A (enterable hulls).
  c.poly([[51, 6], [57, 6], [58, 7.5], [57, 9], [51, 9]], "wWoodDark"); c.poly([[52, 7], [57, 7], [57, 8], [52, 8]], "woodPale"); c.set(53, 8, "woodDark");
  c.poly([[51, 11], [57, 11], [58, 12.5], [57, 14], [51, 14]], "wWoodBlue"); c.poly([[52, 12], [57, 12], [57, 13], [52, 13]], "woodPale"); c.set(54, 11, "woodDark");
  // Pier C: a small rowing boat.
  c.poly([[50, 28], [56, 28], [57, 29.5], [56, 31], [50, 31]], "wWoodDark"); c.poly([[51, 29], [56, 29], [56, 30], [51, 30]], "woodPale"); c.set(53, 30, "woodDark");

  // ------------------------------------------------------------- reserve
  c.reserveRect(1, 22, 66, 24);               // the axis: town street, market, quay, pier B
  c.reserveRect(57, 20, 58, 21);              // gangway
  c.reserveRect(26, 12, 28, 33);
  c.reserveRect(47, 4, 60, 5);

  // ------------------------------------------------------------- the ship
  c.variant("sailCanvas", "core:obstacle-folding-screen", { appearance: { palette: { fabric: "#f6efdc", body: "#e8dcc0", surface: "#f6efdc", trim: "#c04a3a" } } });
  c.variant("mast", "core:obstacle-stone-column", { appearance: { palette: { body: "#8a6038", surface: "#a07848", trim: "#4a3220" } } });
  c.tryAll([
    ["mast", 57, 18], ["mast", 62, 18],
    ["sailCanvas", 56, 16], ["sailCanvas", 57, 16], ["sailCanvas", 61, 16], ["sailCanvas", 62, 16],
    ["crate-stack", 59, 16], ["barrel-stack", 59, 20], ["crate-stack", 64, 18], ["barrel-stack", 55, 20]
  ]);
  c.tryAll([["bedRed", 51, 17], ["longBook", 52, 19], ["crate-stack", 54, 17], ["chair", 53, 19]]);
  // ------------------------------------------------------------- pier B, A, C
  c.tryAll([["stone-lantern", 66, 22], ["stone-lantern", 66, 24]]);
  c.tryAll([["crate-stack", 58, 10], ["barrel-stack", 58, 9]]);
  c.tryAll([["crane-base", 49, 32], ["cargo-crate", 52, 33], ["cargo-crate", 53, 33], ["pallet-stack", 55, 32], ["barrel-stack", 57, 33], ["stone-lantern", 58, 33]]);
  // Dinghy gear.
  c.tryAll([["barrel-stack", 52, 7], ["crate-stack", 55, 8], ["crate-stack", 53, 12], ["barrel-stack", 56, 12], ["crate-stack", 52, 29], ["barrel-stack", 55, 29]]);
  // Lighthouse.
  c.tryAll([["spellbook-pedestal", 62, 5], ["stone-lantern", 60, 4], ["stone-lantern", 60, 6]]);
  // ------------------------------------------------------------- the quay
  for (const [x, y, n] of [[41, 7, "stallBlue"], [41, 10, "stallRed"], [41, 14, "stallYellow"], [41, 18, "stallWhite"], [41, 26, "stallGreen"], [41, 29, "stallRed"], [43, 31, "stallBlue"]]) c.put(n, x, y);
  for (const y of [6, 12, 16, 20, 26, 30]) c.put("stone-lantern", 45, y);
  for (const y of [8, 15, 27, 32]) c.put("barrel-stack", 44, y);
  c.tryAll([["handcart", 43, 11], ["crate-stack", 44, 19], ["crate-stack", 44, 28], ["barrel-stack", 42, 21], ["handcart", 43, 25]]);
  // ------------------------------------------------------------- the fish market and its auction hall
  for (const x of [18, 22, 26, 30, 34]) for (const y of [15, 20]) c.put("stone-column", x, y);
  const hallTables = ["longFish", "longFruit", "longFish", "longBread", "longFish", "longPottery", "longFish", "longCloth"];
  c.tryAll([["longFish", 19, 17], ["longFish", 22, 17], ["longFruit", 30, 17], ["longFish", 33, 17], ["barrel-stack", 20, 19], ["barrel-stack", 24, 19], ["crate-stack", 29, 19], ["barrel-stack", 35, 19], ["longCoin", 31, 19], ["chair", 31, 18]]);
  void hallTables;
  // Stalls around the square.
  for (const [x, y, n] of [[15, 14, "stallBlue"], [37, 14, "stallRed"], [15, 26, "stallYellow"], [19, 26, "stallGreen"], [30, 26, "stallViolet"], [34, 26, "stallRed"], [37, 29, "stallBlue"], [15, 31, "stallWhite"], [30, 29, "stallYellow"], [34, 29, "stallGreen"]]) c.put(n, x, y);
  c.tryAll([["tree", 14, 9], ["tree", 36, 9], ["well", 24, 27], ["bench", 22, 25], ["bench", 29, 21], ["stone-lantern", 27, 14], ["stone-lantern", 27, 32], ["handcart", 38, 26], ["barrel-stack", 32, 31]]);
  // ------------------------------------------------------------- warehouses, inn, cottages
  c.tryAll([
    ["crate-stack", 5, 8], ["crate-stack", 6, 8], ["crate-stack", 7, 8], ["barrel-stack", 9, 8], ["barrel-stack", 10, 8], ["cargo-crate", 12, 9], ["pallet-stack", 14, 9], ["longScale", 6, 12], ["longBook", 9, 12], ["chair", 8, 13], ["weapon-rack", 15, 11], ["knight-statue", 5, 14],
    ["crate-stack", 21, 9], ["crate-stack", 22, 9], ["barrel-stack", 24, 9], ["barrel-stack", 25, 9], ["crate-stack", 28, 9], ["cargo-crate", 30, 9], ["barrel-stack", 31, 10], ["handcart", 28, 11]
  ]);
  c.tryAll([
    ["longCup", 17, 33], ["roundCup", 22, 31], ["chair", 21, 31], ["chair", 23, 31], ["roundCandle", 22, 34], ["chair", 21, 34], ["chair", 23, 34], ["hearth", 24, 30], ["barrel-stack", 17, 30], ["barrel-stack", 18, 30], ["cupboard", 24, 36], ["bench", 17, 36], ["bedRed", 19, 36], ["bedBlue", 22, 36],
    ["bedGreen", 5, 29], ["cupboard", 10, 29], ["longFish", 7, 31], ["chair", 6, 32], ["barrel-stack", 10, 32]
  ]);
  c.tryAll([["shipwreck-section", 6, 35], ["driftwood-pile", 10, 37], ["fallen-log", 4, 38], ["bamboo-screen", 4, 31], ["bamboo-screen", 8, 35], ["handcart", 12, 34], ["driftwood-pile", 3, 36], ["tide-pool-rock", 11, 39]].filter(([n, x, y]) => !(n === "bamboo-screen" && x === 4)));
  // ------------------------------------------------------------- beach
  c.tryAll([["shipwreck-section", 40, 37], ["driftwood-pile", 38, 40], ["tide-pool-rock", 43, 36], ["giant-shell", 36, 39], ["palm-tree", 34, 34], ["tide-pool-rock", 41, 41], ["driftwood-pile", 45, 35]]);

  const repair = c.ensureConnected(() => "wStoneDark");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- decoration
  c.decoAll([["banner", 57, 21], ["banner", 58, 21], ["rope-coil", 55, 17], ["rope-coil", 60, 20], ["chain-coil", 49, 18], ["signboard", 56, 22], ["tapestry", 52, 17], ["scroll", 52, 18], ["candle", 53, 18], ["cup", 51, 19], ["sack", 63, 19], ["fish-basket", 64, 19], ["rope-coil", 66, 17], ["small-antenna", 0, 0]].filter(([n]) => n !== "small-antenna"));
  c.decoAll([["rope-coil", 50, 22], ["rope-coil", 56, 24], ["fish-basket", 62, 22], ["barnacles", 47, 23], ["fish-basket", 54, 10], ["rope-coil", 49, 9], ["fish-basket", 53, 7], ["rope-coil", 55, 12], ["net", 0, 0]].filter(([n]) => n !== "net"));
  c.decoAll([["rope-coil", 50, 32], ["cargo-label", 51, 32], ["cargo-label", 55, 32], ["chain-coil", 50, 33], ["rope-coil", 51, 33], ["rope-coil", 54, 30], ["fish-basket", 52, 29]]);
  c.decoAll([["crest-plaque", 10, 15], ["banner", 9, 16], ["banner", 12, 16], ["scroll", 7, 12], ["book", 9, 13], ["coin-pile", 6, 13], ["signboard", 10, 17], ["sack", 13, 9], ["sack", 13, 10]]);
  c.decoAll([["signboard", 20, 27], ["hanging-lantern", 19, 28], ["hanging-lantern", 22, 28], ["cup", 17, 32], ["bottle", 18, 33], ["candle", 22, 32], ["dish-set", 22, 35], ["blanket", 19, 35], ["blanket", 22, 35], ["firewood", 24, 31], ["potted-plant", 17, 28]]);
  c.decoAll([["fish-basket", 7, 30], ["fish-basket", 6, 31], ["basket", 5, 30], ["rope-coil", 8, 33], ["signboard", 8, 26]]);
  // Market goods on the long tables and stall fronts.
  c.decoAll([["fish-basket", 20, 16], ["fish-basket", 23, 16], ["fruit-display", 31, 16], ["fish-basket", 34, 16], ["bucket", 21, 19], ["bucket", 23, 18], ["fish-basket", 25, 17], ["coin-pile", 32, 19], ["weighing-scale", 20, 18], ["sack", 36, 18], ["rope-coil", 28, 16], ["bucket", 18, 17]]);
  c.scatterDeco(["fish-basket", "fruit-display", "fabric-roll", "pottery-set", "bread-tray", "food-basket"], { region: (x, y) => (inR(x, y, 14, 12, 39, 33) || inR(x, y, 40, 5, 45, 33)) && c.get(x, y) !== c.tok("woodWorn"), count: 22, spacing: 2.4, allowOn: s => [c.tok("cobble"), c.tok("cobbleWarm"), c.tok("pavedWarm"), c.tok("stoneWarm"), c.tok("cobbleCool")].includes(s) });
  c.scatterDeco(["seashell-scatter", "starfish", "seaweed", "beachgrass", "pearl-shell", "tide-foam", "kelp-sprig"], { region: (x, y) => y >= 33 && x >= 28, count: 34, spacing: 1.5, allowOn: s => [c.tok("sand"), c.tok("sandWet"), c.tok("shallow")].includes(s) });
  c.scatterDeco(["rope-coil", "fish-basket", "seashell-scatter", "driftwood", "bucket", "net"].filter(n => n !== "driftwood" && n !== "net"), { region: (x, y) => inR(x, y, 3, 28, 13, 40), count: 14, spacing: 2.1, allowOn: s => [c.tok("sand"), c.tok("gravel"), c.tok("dirtDry")].includes(s) });
  c.scatterDeco(["grass-tuft", "tall-grass", "pebble-cluster", "beachgrass", "wildflower-cluster"], { region: (x, y) => x <= 13 && (y <= 19 || y >= 41) || inR(x, y, 14, 5, 39, 6), count: 30, spacing: 1.5, allowOn: s => [c.tok("grassDry"), c.tok("gravel"), c.tok("dirtDry")].includes(s) });
  c.decoAll([["pearl-shell", 58, 33], ["tide-foam", 47, 25], ["tide-foam", 47, 21], ["seaweed", 48, 34], ["seashell-scatter", 44, 34]]);

  // ------------------------------------------------------------- lights
  const sun = "#fff0cf", cool = "#cfe6ff", beacon = "#fff6d8", lamp = "#ffe0a8";
  c.light(62, 4.5, 15, beacon, 0.8, { flicker: 0.04 });
  c.light(62, 4.5, 5, "#ffffff", 0.5);
  c.light(60, 18.5, 11, sun, 0.28); c.light(24, 17.5, 9, sun, 0.3); c.light(44, 20, 8, sun, 0.28); c.light(10, 22.5, 7, sun, 0.26); c.light(52, 8, 6, sun, 0.22); c.light(52, 31, 6, sun, 0.22);
  for (const y of [6, 12, 16, 20, 26, 30]) c.light(45.5, y + 0.5, 3, lamp, 0.32, { flicker: 0.04 });
  c.light(52.5, 18.5, 3.4, "#ffc27a", 0.4, { flicker: 0.06 });
  c.light(20.5, 28, 3.4, "#ffc27a", 0.45, { flicker: 0.06 }); c.light(8, 27, 3, "#ffc27a", 0.34); c.light(10.5, 16, 3.2, "#ffc27a", 0.38); c.light(26, 12, 3.2, "#ffc27a", 0.34);
  c.light(40, 38, 7, cool, 0.28); c.light(60, 36, 8, cool, 0.24);
  for (const [x, y] of [[9, 20], [9, 26], [22, 8], [34, 36], [26, 27], [14, 12], [56, 24], [48, 24]]) c.light(x, y, 4, lamp, 0.26, { flicker: 0.04 });
  c.light(54, 8, 3, "#ffc27a", 0.28); c.light(54, 12.5, 3, "#ffc27a", 0.26); c.light(17, 22, 8, cool, 0.2); c.light(8, 38, 6, cool, 0.2);

  const scene = {
    id: "fm10-05-seamist",
    name: "港町の市場 — 朝の潮と霧",
    description: "A bright, cool morning: sea mist rolling over the quay, warm sun pooling in the market and on the ship's deck, the lighthouse beam still burning.",
    coreStyle: {
      theme: "core:scene-waterways-coast",
      decorationDensity: 0,
      palette: { base: "#587a8a", secondary: "#7a98a4", line: "#f0f4f4", accent: "#d86a4a", emissive: "#fff0cf", outline: "#1a2a34", body: "#8a6a4a", surface: "#d8cdb6", trim: "#4a3a2a", metal: "#8a9ca4", fabric: "#c04a3a", detail: "#e8e4d4", light: "#fff6d8", leaf: "#5a8a52", stem: "#5a4030", petal: "#e89a8a" }
    },
    lighting: { ambientColor: "#e6f0ff", ambientIntensity: 0.9 },
    fog: { mode: "low-ground", color: "#dcecff", opacity: 0.16, speed: 0.035, scale: 1.8 },
    colorGrading: [{ type: "color-tint", color: "#a8d8ff", strength: 0.07 }, { type: "light-bloom", strength: 0.16, blur: 1.2 }, { type: "vignette", strength: 0.22 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "landmark-chain", "layered"],
    densityClass: "dense",
    themeStatement: "町の通りが魚市場とその競り場を抜け、岸壁の屋台の列を渡り、桟橋の先に係留された帆船へまっすぐ延びる港町の市場。北の防波堤の先には灯台、南には砂浜と網干し場、岸の西側には税関と倉庫、港の宿、漁師の家が並ぶ。",
    primaryLandmark: { type: "moored-ship", description: "桟橋の先に横付けされた帆船（二本のマスト、白い帆、乗り込める船室と甲板。町の通りの軸線が突き当たる）", cells: [[57, 18], [62, 18]], viewOnly: false },
    anchors: {
      entry: { x: 2, y: 23, passableRequired: true, note: "町の通りの西口。通りは市場と岸壁を貫いて桟橋の先の船へ" },
      primaryLandmarkAccess: { x: 57, y: 22, passableRequired: true, note: "桟橋上、船のタラップの手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "deck", x: 58, y: 19, note: "帆船の甲板" },
        { id: "cabin", x: 52, y: 18, note: "船尾の船室の中" },
        { id: "auctionHall", x: 25, y: 18, note: "魚市場の競り場" },
        { id: "lighthouse", x: 60, y: 5, note: "防波堤の先の灯台の足元" },
        { id: "customs", x: 12, y: 12, note: "税関の広間" },
        { id: "inn", x: 20, y: 33, note: "港の宿の食堂" },
        { id: "cottage", x: 8, y: 30, note: "漁師の家" },
        { id: "dinghy", x: 54, y: 7, note: "桟橋Aの小舟の中" },
        { id: "crane", x: 52, y: 31, note: "桟橋Cの荷役" },
        { id: "beach", ...near(c, 38, 38), note: "南の砂浜" },
        { id: "netYard", ...near(c, 7, 36), note: "網干し場" },
        { id: "quayNorth", x: 43, y: 6, note: "岸壁の北端" },
        { id: "quaySouth", x: 45, y: 33, note: "岸壁の南端" },
        { id: "warehouse", x: 26, y: 10, note: "倉庫の中" }
      ],
      activityZones: [{ id: "quay", x: 43, y: 23 }],
      quietZones: [{ id: "beach", ...near(c, 38, 38) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "deck"], ["deck", "cabin"], ["entry", "auctionHall"], ["entry", "lighthouse"], ["entry", "customs"], ["entry", "inn"], ["entry", "cottage"],
      ["entry", "dinghy"], ["entry", "crane"], ["entry", "beach"], ["entry", "netYard"], ["entry", "quayNorth"], ["entry", "quaySouth"], ["entry", "warehouse"]
    ],
    protectedRoutes: [
      { id: "street-to-ship", from: "entry", to: "primaryLandmarkAccess", waypoints: [[2, 23], [57, 23], [57, 22]], minWidth: 2, purpose: "町の通りから魚市場、岸壁、桟橋を通って帆船のタラップへ" },
      { id: "gangway-to-deck", from: "primaryLandmarkAccess", to: "deck", waypoints: [[57, 22], [57, 19], [58, 19]], minWidth: 1, purpose: "桟橋のタラップから甲板へ（狭い舷門は意図的）", narrowIntent: "gangway" }
    ],
    evidenceShots: [
      { name: "representative", x: 57.5, y: 19.5, zoom: 0.7, player: { x: 52.5, y: 23.5 }, note: "Primary Landmark: the trading ship moored at the end of the pier that continues the main street." },
      { name: "arrival", x: 8.5, y: 23.5, zoom: 0.85, player: { x: 2.5, y: 23.5 }, note: "Entry: the town street heading east to the market and the sea." },
      { name: "market", x: 27.5, y: 18.5, zoom: 0.8, player: { x: 27.5, y: 23.5 }, note: "Fish market and the auction hall." },
      { name: "quay", x: 43.5, y: 20.5, zoom: 0.8, player: { x: 43.5, y: 23.5 }, note: "Quay with stalls and lamps; the sea beyond." },
      { name: "lighthouse", x: 58.5, y: 6.5, zoom: 0.85, player: { x: 55.5, y: 3.5 }, note: "Breakwater and lighthouse." },
      { name: "beach", x: 38.5, y: 37.5, zoom: 0.8, player: { x: 36.5, y: 36.5 }, note: "South beach cove." },
      { name: "west-quarter", x: 11.5, y: 30.5, zoom: 0.85, player: { x: 12.5, y: 25.5 }, note: "Fishers' cottage and the net-drying yard." },
      { name: "overview", x: 36, y: 22, zoom: 0.3, player: { x: 20.5, y: 23.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "桟橋の先に係留された帆船（赤い船体、二本のマストと白い帆、船尾の船室、甲板）は町の通りの軸線の突き当たりで、representative に岸壁と桟橋とともに主役として読める。乗り込める。",
      "魚市場の競り場、岸壁の屋台と灯、桟橋の荷役と小舟、北の灯台、南の砂浜と網干し場、西の税関・倉庫・港の宿・漁師の家が揃い、港町の市場として読める。",
      "西の町口から通りが市場と岸壁を貫き、桟橋の先のタラップまでまっすぐ。通りの幅は 3 で blocking なし。舷門は意図した狭い入口。",
      "魚と籠は競り場と屋台の前、縄と鎖は桟橋と船、貝殻と海藻は砂浜、帳簿と硬貨は税関と帳場に限定した。",
      "市場と岸壁は密、通りと桟橋は疎、海は余白。高密度と余白の対比。",
      "遮蔽は壁、船体、荷、屋台、深い水だけ。浅瀬と桟橋は通れる。collision overlay と screenshot に意味論ズレなし。",
      "朝の霧と青白い光、水平の広がり。月夜、夕闇、午後の光のどれとも異なる。",
      "axis（通り→岸壁→桟橋→船）+ landmark chain（競り場→岸壁→船→灯台）+ layered。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function harborSource() {
  const { c, scene, review } = designHarbor();
  return townSource(c, {
    canonicalId: "FM10-05", id: "fm10-05", name: "港町の市場",
    description: "町の通りが魚市場と岸壁を抜けて桟橋の先の帆船へ延びる、朝の霧の港町。北の防波堤には灯台、南には砂浜と網干し場、西には税関、倉庫、港の宿、漁師の家が並ぶ。",
    tags: ["market", "harbor", "ship", "axis", "morning"], scene, review
  });
}
