// FM10-09 鉱山ドワーフ集落 — a dwarven mine-town carved around a river of lava (L, 58x50).
//
// A long axial Hall of Pillars runs from the ore yard at the mine mouth, over a lava
// river on a stone bridge, to the king's throne on its dais (Axis). Off the hall, tunnels
// lead to fragmented caverns: a lava-bank forge terrace, a blue crystal cavern with
// dormitories, a taproom, and a fungus farm (Fragmented). Dense, dark and hot: lava
// orange against crystal cyan and hearth amber.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 58, H = 50;

export function designDwarven() {
  const c = new Town({ width: W, height: H, seed: 1009 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- rock
  c.paint(() => true, (x, y) => {
    const n = c.noise(x, y, 3, 2);
    return n > 0.7 ? "wOre" : n > 0.36 ? "wCave" : "wMine";
  });
  const floorMix = (x, y) => { const n = c.noise(x + 11, y, 3, 2); return n > 0.7 ? "roughRock" : n > 0.38 ? "stoneDark" : "gravel"; };
  const cavern = (cx, cy, rx, ry, name = floorMix) => c.paint((x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (c.noise(x, y, 3, 2) - 0.5) * 0.35 < 1, name);
  const tunnel = (pts, r = 1.7, name = floorMix) => c.stroke(pts, r, name, { jitter: 0.2, seed: 91 });

  // The Hall of Pillars (stone, regular) and the throne dais.
  c.rect(22, 10, 35, 44, "stoneDark");
  c.paint((x, y) => inR(x, y, 22, 10, 35, 44) && (x + y) % 2 === 0 && c.noise(x, y, 2, 1) > 0.6, "stoneFloor");
  c.rect(27, 4, 30, 44, "rugRed");
  c.rect(24, 3, 33, 9, "stoneWarm"); c.rect(26, 4, 31, 8, "rugGold"); c.rect(27, 4, 30, 9, "rugRed");
  c.rect(23, 2, 34, 2, "wStoneDark"); c.rect(23, 3, 23, 9, "wStoneDark"); c.rect(34, 3, 34, 9, "wStoneDark");
  // Side chambers and tunnels.
  cavern(13, 16, 7.5, 5.5);                  // forge cavern (north-west)
  tunnel([[21, 17], [18, 17], [15, 17]], 1.6);
  cavern(46, 13, 7.6, 6.2, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "obsidian" : "roughRock"));   // crystal cavern (north-east)
  tunnel([[36, 15], [39, 15], [43, 14]], 1.6);
  cavern(46, 21, 6, 3.3, "stoneDark");       // dormitory hall (east)
  tunnel([[36, 21], [40, 21]], 1.5);
  cavern(11, 34, 7.2, 4.8);                  // taproom (west)
  tunnel([[21, 34], [17, 34], [14, 34]], 1.6);
  cavern(46, 36, 6.4, 5.2, (x, y) => (c.noise(x, y, 3, 2) > 0.45 ? "mossDeep" : "moss"));   // fungus farm (east)
  tunnel([[36, 35], [40, 35], [43, 36]], 1.6);
  cavern(29, 46, 11, 3.6);                   // ore yard
  cavern(12, 43, 7, 3.6);                    // market niche
  tunnel([[21, 44], [17, 44], [14, 43]], 1.7);
  tunnel([[10, 40], [10, 37]], 1.4);
  cavern(48, 44, 5.4, 3.2);                  // east ore face
  tunnel([[36, 44], [41, 44], [45, 44]], 1.7);
  cavern(5, 28, 3.5, 3.5, "gravel"); tunnel([[8, 31], [6, 29]], 1.3, "gravel");   // old workings (dead end, intentional)
  // The lava river and its bridges.
  c.stroke([[2, 25], [14, 25.4], [26, 24.7], [38, 25.3], [50, 24.8], [56, 25]], 1.55, (x, y) => (c.isFloorAt(x, y) || true ? "wLava" : null), { jitter: 0.25, seed: 95 });
  c.paint((x, y) => y >= 23 && y <= 27 && c.isFloorAt(x, y) && c.get(x, y) !== c.tok("rugRed"), (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "ash" : "emberFloor"));
  c.stroke([[2, 25], [14, 25.4], [26, 24.7], [38, 25.3], [50, 24.8], [56, 25]], 1.55, "wLava", { jitter: 0.25, seed: 95 });
  c.rect(27, 23, 30, 27, "rugRed");
  c.rect(11, 23, 13, 27, "stoneFloor"); c.rect(44, 23, 46, 27, "stoneFloor");
  // Tunnels from the bridge heads to the south-bank caverns, and the east hall the bridge lands in.
  tunnel([[12, 27.5], [12, 31]], 1.7); tunnel([[45, 27.5], [45, 32]], 1.7);
  c.rect(41, 22, 51, 24, "stoneDark");
  // Forge terrace on the north bank (west), stone-paved.
  c.rect(6, 18, 20, 22, "stoneDark"); c.rect(7, 22, 19, 22, "emberFloor");
  // Dormitory rooms (hull) in the east hall.
  c.hull([[41, 18, 44, 20]], { wall: "wStoneDark", floor: "woodWorn", doors: [[42, 21]], doorFloor: "stoneDark" });
  c.hull([[47, 18, 50, 20]], { wall: "wStoneDark", floor: "woodWorn", doors: [[48, 21]], doorFloor: "stoneDark" });
  // The taproom: a timber and stone hall.
  c.hull([[6, 31, 15, 37]], { wall: "wStone", floor: "woodHall", doors: [[16, 33], [16, 34]], doorFloor: "stoneDark" });
  // Mine rails: a trail along the yard and into the tunnels.
  c.stroke([[21, 44], [29, 44], [36, 44], [45, 44]], 0.6, "trail", { seed: 92 });
  c.stroke([[14, 43], [21, 44]], 0.6, "trail", { seed: 93 });

  // ------------------------------------------------------------- reserve
  c.reserveRect(27, 6, 30, 46);
  c.reserveRect(11, 23, 13, 27); c.reserveRect(44, 23, 46, 27);
  c.reserveRect(15, 16, 21, 18); c.reserveRect(36, 14, 43, 16); c.reserveRect(36, 20, 40, 22); c.reserveRect(17, 33, 21, 35); c.reserveRect(36, 34, 43, 36);
  c.reserveRect(21, 43, 36, 45); c.reserveRect(16, 33, 17, 34);

  // ------------------------------------------------------------- the throne and the hall (primary landmark)
  c.putAll([["throne", 28, 4], ["knight-statue", 26, 4], ["knight-statue", 31, 4], ["knight-statue", 26, 7], ["knight-statue", 31, 7], ["weapon-rack", 24, 5], ["weapon-rack", 33, 5], ["stone-lantern", 25, 8], ["stone-lantern", 32, 8]]);
  for (const y of [12, 15, 18, 21, 30, 33, 36, 39, 42]) { c.put("stone-column", 24, y); c.put("stone-column", 33, y); }
  for (const y of [11, 38]) { c.put("stone-lantern", 25, y); c.put("stone-lantern", 32, y); }
  // The bridge: braziers at each end.
  c.tryAll([["stone-lantern", 26, 23], ["stone-lantern", 31, 23], ["stone-lantern", 26, 27], ["stone-lantern", 31, 27], ["stone-column", 26, 22], ["stone-column", 31, 22], ["stone-column", 26, 28], ["stone-column", 31, 28]]);
  // ------------------------------------------------------------- forge terrace
  c.tryAll([["furnaceForge", 7, 21], ["furnaceForge", 9, 21], ["furnaceForge", 11, 21], ["furnaceForge", 13, 21], ["furnaceForge", 15, 21], ["furnaceForge", 17, 21], ["longSmith", 8, 19], ["longSmith", 12, 19], ["longSmith", 16, 19], ["barrel-stack", 19, 19], ["crate-stack", 7, 18], ["storage-tank", 19, 21], ["boiler", 6, 20], ["gear-stack", 14, 18]]);
  c.tryAll([["weapon-rack", 5, 14], ["armor-stand", 8, 12], ["armor-stand", 10, 12], ["armor-stand", 12, 12], ["improvised-workbench", 15, 13], ["improvised-workbench", 17, 14], ["longTools", 9, 15], ["crate-stack", 18, 12], ["scrap-heap", 6, 16], ["handcart", 11, 14], ["boiler", 14, 11], ["machine-press", 16, 16]]);
  // ------------------------------------------------------------- crystal cavern and dormitories
  c.tryAll([["crystal-cluster", 40, 10], ["crystal-cluster", 43, 8], ["crystal-cluster", 47, 7], ["crystal-cluster", 51, 9], ["crystal-cluster", 52, 13], ["crystal-cluster", 49, 15], ["crystal-cluster", 44, 17], ["crystal-cluster", 41, 14], ["magic-obelisk", 47, 11], ["prism-pillar", 45, 13], ["prism-pillar", 49, 12], ["rune-monolith", 43, 12], ["crystal-cluster", 50, 18]]);
  c.tryAll([["bedRed", 42, 18], ["bedBlue", 43, 18], ["wardrobe", 41, 20], ["bedGreen", 47, 18], ["bedRed", 48, 18], ["cupboard", 50, 20], ["bedBlue", 44, 20 - 2]]);
  c.tryAll([["longBook", 43, 22], ["chair", 44, 22], ["barrel-stack", 50, 22], ["crate-stack", 51, 22], ["bench", 46, 22]]);
  // ------------------------------------------------------------- taproom
  c.tryAll([["longBottle", 8, 33], ["longCup", 12, 33], ["chair", 8, 34], ["chair", 9, 34], ["chair", 12, 34], ["chair", 13, 34], ["hearth", 6, 31], ["barrel-stack", 14, 32], ["barrel-stack", 14, 36], ["barrel-stack", 13, 36], ["roundCup", 9, 36], ["chair", 8, 36], ["chair", 10, 36], ["cupboard", 7, 31], ["bench", 12, 36], ["stone-lantern", 5, 34]]);
  // ------------------------------------------------------------- fungus farm
  c.tryAll([["giant-mushroom", 42, 33], ["giant-mushroom", 46, 31], ["giant-mushroom", 50, 34], ["giant-mushroom", 44, 39], ["giant-mushroom", 49, 39], ["mushroomBlue", 47, 35], ["mushroomPink", 41, 37], ["tribal-totem", 52, 37], ["crate-stack", 51, 31], ["barrel-stack", 41, 31], ["handcart", 48, 41], ["bench", 45, 36]]);
  // ------------------------------------------------------------- ore yard, market and the east face
  c.tryAll([["handcart", 23, 45], ["handcart", 33, 45], ["crate-stack", 24, 46], ["crate-stack", 25, 46], ["barrel-stack", 34, 46], ["scrap-heap", 35, 45], ["machine-press", 22, 45], ["cargo-crate", 33, 42], ["pallet-stack", 34, 43], ["crane-base", 36, 41], ["stone-lantern", 21, 46], ["stone-lantern", 36, 46]]);
  c.tryAll([["stallRed", 8, 42], ["stallBlue", 11, 42], ["stallYellow", 14, 44], ["longPottery", 9, 45], ["barrel-stack", 6, 44], ["crate-stack", 16, 41]]);
  c.tryAll([["handcart", 46, 43], ["crate-stack", 49, 45], ["scrap-heap", 51, 43], ["crate-stack", 52, 44], ["barrel-stack", 45, 46]]);
  c.tryAll([["handcart", 4, 28], ["crate-stack", 6, 27], ["scrap-heap", 5, 30], ["fallen-log", 3, 29]]);
  c.scatter(["scrap-heap", "crate-stack", "barrel-stack", "stone-column"], { region: (x, y) => inR(x, y, 22, 10, 35, 44) && !inR(x, y, 27, 3, 30, 46) && (x === 23 || x === 34 || x === 22 || x === 35), count: 8, spacing: 4 });

  const repair = c.ensureConnected(() => "wCave");
  c.seal("wMine");

  // ------------------------------------------------------------- decoration
  c.decoAll([["banner", 25, 4], ["banner", 32, 4], ["crest-plaque", 28, 3], ["crest-plaque", 29, 3], ["brazier-flame", 26, 6], ["brazier-flame", 31, 6], ["shield-display", 25, 6], ["shield-display", 32, 6], ["crossed-weapons", 24, 7], ["crossed-weapons", 33, 7], ["tapestry", 26, 5], ["tapestry", 31, 5], ["coin-pile", 27, 8], ["coin-pile", 30, 8]]);
  for (const y of [11, 14, 17, 20, 29, 32, 35, 38, 41]) { c.deco("banner", 23, y); c.deco("banner", 34, y); c.deco("brazier-flame", 25, y + 1); c.deco("brazier-flame", 32, y + 1); }
  c.decoAll([["steam-vent", 22, 24], ["steam-vent", 35, 26], ["ember-fissure", 20, 23], ["ember-fissure", 37, 27], ["ember-fissure", 12, 22], ["ember-fissure", 45, 23], ["volcanic-bomb", 8, 23], ["ash-pile", 16, 23], ["ash-pile", 40, 23], ["chain-coil", 27, 22], ["chain-coil", 30, 22], ["chain-coil", 27, 28], ["chain-coil", 30, 28], ["chain-coil", 26, 24], ["chain-coil", 31, 26]]);
  c.decoAll([["smith-tools", 8, 20], ["smith-tools", 12, 20], ["smith-tools", 16, 20], ["chain-coil", 10, 20], ["ember-fissure", 7, 22], ["ember-fissure", 15, 22], ["sack", 19, 18], ["bucket", 9, 18], ["rust-patch", 14, 15], ["small-gear", 16, 15], ["blueprint", 15, 12], ["tool-set", 9, 16], ["pipe-segment", 11, 12], ["valve-wheel", 14, 12], ["oil-stain", 12, 16]]);
  c.decoAll([["small-crystal", 42, 9], ["small-crystal", 45, 8], ["prism-shard", 48, 9], ["small-crystal", 50, 11], ["prism-shard", 51, 14], ["small-crystal", 46, 16], ["prism-shard", 43, 15], ["stardust", 47, 13], ["ice-crystals", 44, 11], ["ice-crystals", 49, 14], ["salt-crystals", 40, 12]]);
  c.decoAll([["blanket", 42, 18], ["blanket", 47, 18], ["candle", 43, 19], ["candle", 48, 19], ["rug", 43, 20], ["rug", 49, 20], ["cup", 44, 22], ["book", 43, 22], ["scroll", 45, 22]]);
  c.decoAll([["bottle", 8, 32], ["cup", 12, 32], ["candle", 9, 33], ["dish-set", 12, 35], ["firewood", 7, 32], ["hanging-goods", 10, 31], ["hanging-goods", 13, 31], ["sack", 14, 33], ["rug", 10, 35], ["banner", 9, 32], ["candle-cluster", 11, 36], ["bucket", 13, 37]]);
  c.decoAll([["small-mushroom", 43, 34], ["small-mushroom", 48, 33], ["moss-patch", 45, 38], ["small-mushroom", 51, 36], ["fern", 41, 35], ["lichen-patch", 49, 41], ["small-mushroom", 46, 40], ["moss-patch", 43, 40], ["bone-fragments", 52, 40]]);
  c.decoAll([["rope-coil", 24, 45], ["chain-coil", 33, 44], ["cargo-label", 34, 45], ["chain-hook", 22, 43], ["sack", 25, 44], ["tool-set", 32, 45], ["rust-patch", 23, 44], ["cardboard-stack", 0, 0], ["signboard", 28, 47]].filter(([n]) => n !== "cardboard-stack"));
  c.decoAll([["fruit-display", 9, 43], ["fabric-roll", 12, 43], ["pottery-set", 10, 45], ["coin-pile", 14, 43], ["sack", 7, 44]]);
  const settled = (x, y) => inR(x, y, 22, 3, 35, 46) || inR(x, y, 6, 18, 20, 23) || inR(x, y, 6, 31, 16, 37);     // the hall, the forge terrace and the taproom stay clean
  c.scatterDeco(["pebble-cluster", "rust-patch", "ash-pile"], { region: (x, y) => c.isFloorAt(x, y) && !inR(x, y, 27, 3, 30, 46), count: 70, spacing: 1.9, allowOn: s => [c.tok("roughRock"), c.tok("stoneDark"), c.tok("gravel"), c.tok("obsidian"), c.tok("ash")].includes(s) });
  c.scatterDeco(["bone-fragments", "scratch-marks", "cobweb"], { region: (x, y) => c.isFloorAt(x, y) && !settled(x, y), count: 26, spacing: 2.4, allowOn: s => [c.tok("roughRock"), c.tok("gravel"), c.tok("obsidian"), c.tok("stoneDark")].includes(s) });
  c.scatterDeco(["small-crystal", "salt-crystals", "sulfur-deposit"], { region: (x, y) => c.isFloorAt(x, y) && (x > 38 || x < 8), count: 18, spacing: 2.4, allowOn: s => [c.tok("roughRock"), c.tok("obsidian"), c.tok("gravel")].includes(s) });

  // ------------------------------------------------------------- lights
  const lava = "#ff6a1a", ember = "#ff8a3a", crystal = "#6fe0ff", hearth = "#ffb25a", forge = "#ff7a2a", brazier = "#ffa04a";
  for (let x = 4; x <= 54; x += 5) c.light(x + 0.5, 25, 5.6, lava, 0.7, { flicker: 0.12 });
  c.light(28.5, 25, 8, ember, 0.6, { flicker: 0.1 });
  for (const x of [7.5, 9.5, 11.5, 13.5, 15.5, 17.5]) c.light(x, 21.4, 3.6, forge, 0.8, { flicker: 0.14 });
  c.light(12, 18, 8, forge, 0.38, { flicker: 0.1 });
  for (const [x, y] of [[40, 10], [43, 8], [47, 7], [51, 9], [52, 13], [49, 15], [44, 17], [41, 14], [47, 11]]) c.light(x + 0.5, y + 0.5, 4, crystal, 0.62, { flicker: 0.1 });
  c.light(47, 13, 9, crystal, 0.32);
  c.light(28.5, 5.5, 8, "#ffcf80", 0.7, { flicker: 0.07 }); c.light(26.5, 6.5, 3, brazier, 0.6, { flicker: 0.12 }); c.light(31.5, 6.5, 3, brazier, 0.6, { flicker: 0.12 });
  for (const y of [12, 15, 18, 21, 30, 33, 36, 39, 42]) { c.light(25.5, y + 1.5, 3.2, brazier, 0.4, { flicker: 0.1 }); c.light(32.5, y + 1.5, 3.2, brazier, 0.4, { flicker: 0.1 }); }
  c.light(10.5, 34, 6, hearth, 0.7, { flicker: 0.08 }); c.light(6.5, 31.5, 3, forge, 0.5, { flicker: 0.1 });
  c.light(46, 36, 7, "#8fffb0", 0.3); c.light(43, 19, 3, hearth, 0.38); c.light(49, 19, 3, hearth, 0.38);
  c.light(29, 45, 7, ember, 0.34, { flicker: 0.08 }); c.light(11, 43, 5, hearth, 0.34); c.light(48, 44, 4, ember, 0.3);

  const scene = {
    id: "fm10-09-lava-deep",
    name: "鉱山ドワーフ集落 — 溶岩と水晶の地底",
    description: "Dark underground air: a river of lava lights the cavern ceiling orange, braziers line the Hall of Pillars, blue crystals glow in the north-east.",
    coreStyle: {
      theme: "core:scene-volcanic-infernal",
      decorationDensity: 0,
      palette: { base: "#2a2420", secondary: "#4a3a30", line: "#d8b898", accent: "#ff6a1a", emissive: "#ff8a3a", outline: "#0e0a08", body: "#6a5a4a", surface: "#988a78", trim: "#3a2a22", metal: "#8a8478", fabric: "#9a3a2a", detail: "#c8b498", light: "#ffd090", leaf: "#4a6a3a", stem: "#4a3a28", petal: "#e08a6a" }
    },
    lighting: { ambientColor: "#35262a", ambientIntensity: 0.44 },
    fog: { mode: "low-ground", color: "#6a3a2a", opacity: 0.09, speed: 0.03, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#ff7a30", strength: 0.1 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.42 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "fragmented", "corridor"],
    densityClass: "dense",
    themeStatement: "鉱山の口の鉱石置き場から、赤絨毯の柱の間が溶岩の川を石橋で渡り、北端の王座の壇に至るドワーフの地底の町。柱の間から坑道が、溶岩岸の鍛冶テラス、青い水晶の洞と寮、酒場、きのこ畑、市の窪み、東の鉱脈へ分かれる。",
    primaryLandmark: { type: "throne-dais", description: "柱の間の北端、段上の赤絨毯の突き当たりに据えた王座（左右の騎士像、篝火、溶岩の橋の先。町で最も整った構え）", cells: [[28, 4]], viewOnly: false },
    anchors: {
      entry: { x: 29, y: 46, passableRequired: true, note: "鉱山の口。鉱石置き場から赤絨毯が北へ伸びる" },
      primaryLandmarkAccess: { x: 28, y: 6, passableRequired: true, note: "王座の壇の前、赤絨毯の突き当たり" },
      exit: null,
      secondaryLandmarks: [
        { id: "bridge", x: 28, y: 25, note: "溶岩の川に架かる石橋" },
        { id: "forge", x: 12, y: 20, note: "溶岩岸の鍛冶テラス" },
        { id: "forgeCavern", ...near(c, 12, 14), note: "鍛冶の洞" },
        { id: "crystals", ...near(c, 46, 14), note: "青い水晶の洞" },
        { id: "dorm", x: 42, y: 21, note: "寮の前" },
        { id: "taproom", x: 10, y: 34, note: "酒場の広間" },
        { id: "mushrooms", ...near(c, 46, 36), note: "きのこ畑" },
        { id: "market", ...near(c, 11, 43), note: "市の窪み" },
        { id: "oreYard", x: 29, y: 44, note: "鉱石置き場" },
        { id: "eastFace", ...near(c, 48, 44), note: "東の鉱脈" },
        { id: "westBridge", x: 12, y: 25, note: "西の石橋" },
        { id: "eastBridge", x: 45, y: 25, note: "東の石橋" },
        { id: "oldWorkings", ...near(c, 5, 28), note: "古い坑道の行き止まり（意図的）" }
      ],
      activityZones: [{ id: "hall", x: 28, y: 36 }],
      quietZones: [{ id: "oldWorkings", ...near(c, 5, 28) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "bridge"], ["bridge", "primaryLandmarkAccess"], ["entry", "forge"], ["entry", "forgeCavern"], ["entry", "crystals"], ["entry", "dorm"], ["entry", "taproom"], ["entry", "mushrooms"],
      ["entry", "market"], ["entry", "eastFace"], ["westBridge", "forge"], ["eastBridge", "dorm"], ["entry", "oldWorkings"]
    ],
    protectedRoutes: [
      { id: "hall-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: [[29, 46], [29, 6], [28, 6]].filter((p, i, a) => i === 0 || p[0] === a[i - 1][0] || p[1] === a[i - 1][1]), minWidth: 2, purpose: "鉱山の口から赤絨毯の柱の間を通り、溶岩の石橋を渡って王座の前へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 28.5, y: 10.5, zoom: 0.8, player: { x: 28.5, y: 14.5 }, note: "Primary Landmark: the king's throne on its dais at the head of the Hall of Pillars, braziers and banners either side." },
      { name: "arrival", x: 29.5, y: 41.5, zoom: 0.85, player: { x: 29.5, y: 45.5 }, note: "Entry: the ore yard at the mine mouth, the red carpet leading north." },
      { name: "bridge", x: 28.5, y: 25.5, zoom: 0.85, player: { x: 28.5, y: 29.5 }, note: "The stone bridge over the lava river." },
      { name: "forge", x: 12.5, y: 18.5, zoom: 0.85, player: { x: 14.5, y: 19.5 }, note: "Lava-bank forge terrace: a row of furnaces facing the river." },
      { name: "crystals", x: 46.5, y: 13.5, zoom: 0.85, player: { x: 43.5, y: 15.5 }, note: "Blue crystal cavern in the north-east." },
      { name: "taproom", x: 10.5, y: 34.5, zoom: 0.9, player: { x: 17.5, y: 33.5 }, note: "The taproom hall." },
      { name: "overview", x: 29, y: 25, zoom: 0.32, player: { x: 29.5, y: 45.5 }, note: "Zoomed-out gameplay overview showing the lava river and the axial hall." }
    ],
    visualSelfQa: selfQa([
      "柱の間の北端、赤絨毯の突き当たりの段上に据えた王座が、左右の騎士像と篝火とともに町で最も整った構えとして読める。溶岩の橋を渡った先にある。",
      "溶岩の川、鍛冶テラスの炉の列、青い水晶の洞、寮、酒場、きのこ畑、市の窪み、鉱石置き場と荷車が揃い、鉱山ドワーフの地底の町として読める。",
      "鉱山の口から赤絨毯が柱の間を北へ、石橋で溶岩を渡って王座の前へ。幅 4 の絨毯で blocking なし。",
      "鍛冶道具と鎖は炉の列、水晶の欠片は水晶の洞、茸と苔はきのこ畑、骨や引っかき傷は古い坑道と脇の洞に限定した。",
      "柱の間と洞は密、絨毯の道は空け、溶岩は余白として発光する。高密度。",
      "遮蔽は岩壁、溶岩、柱、炉、家具、水晶だけ。石橋は通れる。collision overlay と screenshot に意味論ズレなし。",
      "暗い地底に溶岩の橙と水晶の水色。他のどのマップとも光が異なる。",
      "axis（柱の間と橋）+ fragmented（坑道で分かれた洞）+ corridor（坑道）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function dwarvenSource() {
  const { c, scene, review } = designDwarven();
  return townSource(c, {
    canonicalId: "FM10-09", id: "fm10-09", name: "鉱山ドワーフ集落",
    description: "溶岩の川が貫く地底のドワーフの町。鉱山の口から赤絨毯の柱の間が石橋で川を渡り、北端の王座へ。鍛冶テラス、水晶の洞、酒場、きのこ畑が坑道の先に開く。",
    tags: ["settlement", "dwarf", "mine", "lava", "axis"], scene, review
  });
}
