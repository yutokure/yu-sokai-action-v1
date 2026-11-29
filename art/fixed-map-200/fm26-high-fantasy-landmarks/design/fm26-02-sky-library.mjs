// FM26-02 空中魔法図書館 — a library scattered over floating islands in a night sky.
//
// Spatial grammar: fragmented + layered + landmark chain. Nine islands hang in an indigo
// sky and are tied together by narrow arcane bridges into a ring with four spokes. The
// Heart Stacks — a rotunda of two concentric bookshelf rings round a levitating spellbook —
// floats on the central island; the observatory terrace, archive stacks, scriptorium garden
// and the arrival dock each take one of the other big islands, four small reading nooks
// hang at the corners.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 62, H = 52;
const ISLANDS = {
  heart: { cx: 31, cy: 26, r: 10, seed: 1 }, north: { cx: 31, cy: 6.5, r: 5, seed: 2 }, south: { cx: 31, cy: 45, r: 5, seed: 3 },
  west: { cx: 8.5, cy: 26, r: 6.5, seed: 4 }, east: { cx: 53.5, cy: 26, r: 6.5, seed: 5 },
  nw: { cx: 9, cy: 9, r: 4, seed: 6 }, ne: { cx: 53, cy: 9, r: 4, seed: 7 }, sw: { cx: 9, cy: 43, r: 4, seed: 8 }, se: { cx: 53, cy: 43, r: 4, seed: 9 }
};

export function designSkyLibrary() {
  const s = studio({ width: W, height: H, seed: 2602 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("lib", "arcane", "floor-00"); s.floor("libWorn", "arcane", "floor-01"); s.floor("libInlay", "arcane", "floor-02"); s.floor("libDust", "arcane", "floor-03");
  s.floor("bronze", "arcane", "floor-05"); s.floor("node", "arcane", "floor-06"); s.floor("porcelain", "arcane", "floor-12"); s.floor("star", "arcane", "floor-18"); s.floor("obs", "arcane", "floor-16");
  s.floor("oldRoad", "arcane", "floor-20"); s.floor("annular", "arcane", "floor-22"); s.floor("ringFloor", "arcane", "floor-13");
  s.floor("cloud", "std", "surface-snow", tint("#a9b4ff", { hsv: { hue: 0, saturation: 0.55, value: 0.92 } }));
  s.floor("cloudDeep", "std", "surface-snow", tint("#8a8fe0", { hsv: { hue: 0, saturation: 0.7, value: 0.8 } }));
  s.floor("grass", "std", "surface-grass", hsv(0.85, 0.8)); s.floor("grassDeep", "std", "surface-grass", hsv(0.8, 0.64)); s.floor("moss", "std", "surface-moss", hsv(0.8, 0.7));
  s.floor("shallow", "std", "surface-shallow-water", hsv(0.8, 0.85)); s.floor("polished", "std", "surface-polished-stone", tint("#c9cdf0"));
  s.wall("sky", "std", "surface-deep-water-as-wall", tint("#3a3f9a", { hsv: { hue: 0, saturation: 0.85, value: 0.75 } }));
  s.wall("rock", "std", "wall-cliff-rock", tint("#6a64a8", { hsv: { hue: 0, saturation: 0.7, value: 0.7 } }));
  s.wall("wLib", "arcane", "wall-00"); s.wall("wCrystal", "arcane", "wall-06");

  const gold = { body: "#c8cde8", surface: "#e8ecff", trim: "#d9b25c", metal: "#d9b25c", emissive: "#9fd8ff" };
  objs(s, [
    ["shelf", "bookshelf"], ["pedestal", "spellbook-pedestal"], ["globe", "celestial-globe", { appearance: palette(gold) }], ["astrolabe", "astrolabe", { appearance: palette(gold) }],
    ["constellation", "constellation-device", { appearance: palette(gold) }], ["table", "long-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] }], ["round", "round-table"],
    ["bench", "bench"], ["lantern", "stone-lantern"], ["column", "stone-column", { appearance: palette({ body: "#c8cde8", surface: "#e8ecff", trim: "#6a74a8" }) }], ["anchor", "floating-island-anchor"],
    ["portal", "portal-frame"], ["obelisk", "magic-obelisk"], ["prism", "prism-pillar"], ["crystal", "crystal-cluster"], ["cloudShrine", "cloud-shrine"], ["fountain", "mana-fountain"],
    ["willow", "willow-tree"], ["tree", "broadleaf-tree", { appearance: palette({ body: "#4a6e5a", leaf: "#5a8a68", stem: "#3a3030" }) }], ["hedge", "hedge-block"], ["cupboard", "cupboard"], ["bonsai", "bonsai-pedestal"],
    ["guardian", "guardian-statue", { appearance: palette({ body: "#aab4d8", surface: "#d4dbf4", trim: "#5a6490" }) }], ["chair", "chair"], ["monolith", "rune-monolith"]
  ]);
  decos(s, [
    ["page", "levitating-page"], ["floatingRune", "floating-rune"], ["stardust", "stardust"], ["spark", "mana-spark"], ["constellationMark", "constellation-mark"], ["starMap", "star-map"], ["moonSym", "moon-symbol"], ["sunSym", "sun-symbol"],
    ["circle", "magic-circle"], ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["spell", "spell-trail"], ["cloud", "cloud-wisp"], ["aurora", "aurora-ribbon"], ["shard", "prism-shard"], ["smallCrystal", "small-crystal"],
    ["book", "book"], ["bookStack", "book-stack"], ["scroll", "scroll"], ["candle", "candle"], ["candles", "candle-cluster"], ["hangLantern", "hanging-lantern"], ["banner", "banner"], ["tapestry", "tapestry"], ["rug", "rug"], ["cushion", "cushion"],
    ["herb", "potted-herb"], ["flower", "flower"], ["wild", "wildflower-cluster"], ["tuft", "grass-tuft"], ["fern", "fern"], ["lily", "lily-pad"], ["lotus", "lotus"], ["reed", "reed-clump"], ["bottle", "bottle"], ["cobweb", "cobweb"], ["fairy", "fairy-ring"], ["incense", "incense-burner"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("sky");
  const wobble = (x, y, seed) => (c.noise(x + seed * 13, y + seed * 7, 3.2, 2) - 0.5) * 2.6;
  const inIsland = (k, x, y, extra = 0) => { const i = ISLANDS[k]; return dist(x, y, i.cx, i.cy) <= i.r + extra + wobble(x, y, i.seed); };
  const keys = Object.keys(ISLANDS);
  // Cloud rims first, then the ground, so each island has a soft walkable edge.
  for (const k of keys) c.paint((x, y) => inIsland(k, x, y, 1.5), (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "cloud" : "cloudDeep"));
  const ground = {
    heart: (x, y) => { const d = dist(x, y, 31, 26); return d < 2.7 ? "star" : d < 3.6 ? "ringFloor" : d < 8 ? (c.noise(x, y, 2.4, 1) > 0.66 ? "libInlay" : "lib") : "libWorn"; },
    north: (x, y) => (dist(x, y, 31, 6.5) < 3.2 ? "star" : "obs"), south: (x, y) => (c.noise(x, y, 2.6, 1) > 0.62 ? "oldRoad" : "annular"),
    west: (x, y) => (c.noise(x, y, 2.4, 1) > 0.6 ? "libWorn" : c.noise(x + 5, y, 2, 1) > 0.7 ? "libDust" : "lib"),
    east: (x, y) => { const n = c.noise(x, y, 3.6, 2); return n > 0.7 ? "moss" : n > 0.38 ? "grass" : "grassDeep"; },
    nw: () => "libInlay", ne: () => "libInlay", sw: (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "grass" : "grassDeep"), se: () => "polished"
  };
  for (const k of keys) c.paint((x, y) => inIsland(k, x, y, -0.3), ground[k]);
  // Bridges (bronze conduit, three wide). Each runs between two island edges.
  const bridge = (x0, y0, x1, y1) => c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), "bronze");
  const BRIDGES = [[30, 12, 32, 16], [30, 35, 32, 40], [14, 25, 21, 27], [41, 25, 48, 27], [14, 8, 26, 10], [36, 8, 48, 10], [14, 43, 26, 45], [36, 43, 48, 45], [8, 13, 10, 19], [52, 13, 54, 19], [8, 33, 10, 39], [52, 33, 54, 39]];
  for (const b of BRIDGES) bridge(...b);
  for (const b of BRIDGES) c.paint((x, y) => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1 && c.get(x, y) === c.tok("sky") && (x < b[0] || x > b[2] || y < b[1] || y > b[3]) && false, "cloud");
  // Rock under every island: the sky cells directly south of ground become dark rock.
  const floorAt = (x, y) => c.isFloorAt(x, y);
  const rockRows = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (c.get(x, y) === c.tok("sky") && (floorAt(x, y - 1) || (floorAt(x, y - 2) && c.noise(x, y, 2, 1) > 0.35))) rockRows.push([x, y]);
  for (const [x, y] of rockRows) c.set(x, y, c.noise(x, y, 2.2, 1) > 0.7 ? "wCrystal" : "rock");
  // The hearth of the library: the rotunda's inlay ring.
  c.disc(31, 26, 2.7, "star"); c.disc(31, 26, 1.1, "node");
  c.seal("sky");
  // Re-assert the dock edge row and bridge ends over the rock/rim paint.
  for (const b of BRIDGES) bridge(...b);

  // ---------------------------------------------------------------- reserves
  const routes = {
    spine: [[31, 48], [31, 29]], west: [[22, 26], [6, 26]], east: [[40, 26], [56, 26]], north: [[31, 22], [31, 5]]
  };
  for (const r of Object.values(routes)) c.reservePath(r, 1);
  for (const b of BRIDGES) c.reserveRect(...b);
  c.reserveRect(30, 12, 32, 23); c.reserveRect(30, 29, 32, 40); c.reserveRect(14, 25, 28, 27); c.reserveRect(34, 25, 48, 27);

  // ----------------------------------------------------------------- objects
  // Heart Stacks: two concentric shelf rings, gaps on the four ways in.
  const HC = [31, 26];
  c.putAll([["pedestal", 31, 26]]);
  const gap = (x, y) => Math.abs(x + 0.5 - 31.5) < 2.2 || Math.abs(y + 0.5 - 26.5) < 2.2;
  for (const r of [4.6, 6.6]) for (let y = 14; y <= 38; y++) for (let x = 19; x <= 44; x++) {
    if (Math.abs(dist(x, y, 31.5, 26.5) - r) < 0.5 && !gap(x, y)) c.put("shelf", x, y);
  }
  // Four columns carry the rotunda; guardians watch the four ways.
  soft(c, [["column", 26, 21], ["column", 36, 21], ["column", 26, 31], ["column", 36, 31], ["guardian", 29, 17], ["guardian", 33, 17], ["guardian", 29, 35], ["guardian", 33, 35], ["round", 24, 24], ["round", 38, 24], ["round", 24, 28], ["round", 38, 28]]);
  soft(c, [["lantern", 23, 17], ["lantern", 39, 17], ["lantern", 23, 35], ["lantern", 39, 35], ["globe", 21, 22], ["astrolabe", 41, 22], ["prism", 21, 30], ["prism", 41, 30]]);
  // North: the astral terrace.
  soft(c, [["globe", 31, 4], ["astrolabe", 28, 6], ["astrolabe", 34, 6], ["constellation", 31, 8], ["obelisk", 27, 4], ["obelisk", 35, 4], ["lantern", 27, 9], ["lantern", 35, 9], ["column", 28, 3], ["column", 34, 3]]);
  // West: the archive stacks, parallel rows with aisles.
  for (const x of [3, 5, 7, 11, 13]) for (let y = 21; y <= 31; y++) if (Math.abs(y - 26) > 1 && x !== 7) c.put("shelf", x, y);
  for (const y of [21, 31]) c.put("shelf", 7, y);
  soft(c, [["table", 8, 24], ["table", 8, 28], ["pedestal", 10, 23], ["pedestal", 10, 29], ["lantern", 4, 25], ["lantern", 4, 27], ["bench", 9, 22], ["bench", 9, 30]]);
  // East: the scriptorium garden, a pergola of columns, a pond and a willow.
  soft(c, [["willow", 56, 22], ["willow", 51, 31], ["table", 52, 25], ["bench", 52, 23], ["bench", 53, 29], ["column", 49, 22], ["column", 49, 30], ["column", 56, 30], ["fountain", 55, 28], ["tree", 57, 25], ["hedge", 50, 20], ["hedge", 51, 20], ["hedge", 56, 20], ["bonsai", 50, 29]]);
  // South: the dock — moorings, the arrival desk, a portal frame, lanterns.
  soft(c, [["anchor", 27, 43], ["anchor", 35, 43], ["portal", 31, 42], ["table", 28, 46], ["table", 33, 46], ["lantern", 28, 48], ["lantern", 34, 48], ["cupboard", 26, 46], ["cupboard", 36, 46], ["column", 27, 41], ["column", 35, 41]]);
  // Reading nooks.
  soft(c, [["round", 9, 8], ["chair", 8, 9], ["chair", 10, 9], ["lantern", 7, 7], ["round", 53, 8], ["chair", 52, 9], ["chair", 54, 9], ["lantern", 55, 7], ["tree", 9, 44], ["bench", 7, 42], ["bench", 11, 42], ["cloudShrine", 53, 43], ["lantern", 51, 44], ["lantern", 55, 42]]);
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "rock" : "sky"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // The levitating pages swirl round the central pedestal.
  c.deco("circle", 31, 25, { force: true });
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; c.deco(k % 3 ? "page" : "floatingRune", Math.round(31.5 + Math.cos(a) * 2.2 - 0.5), Math.round(26.5 + Math.sin(a) * 2.2 - 0.5)); }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + 0.2; c.deco(k % 2 ? "constellationMark" : "rune", Math.round(31.5 + Math.cos(a) * 3.1 - 0.5), Math.round(26.5 + Math.sin(a) * 3.1 - 0.5)); }
  c.decoAll([["moonSym", 31, 33], ["sunSym", 31, 19], ["starMap", 25, 26], ["starMap", 37, 26], ["spark", 30, 24], ["spark", 32, 28], ["stardust", 29, 27], ["stardust", 33, 25]]);
  c.scatterDeco(["book", "bookStack", "scroll", "candle"], { region: (x, y) => dist(x, y, 31.5, 26.5) > 3.5 && dist(x, y, 31.5, 26.5) < 8.6, count: 36, spacing: 1.9, allowOn: on("lib", "libInlay", "libWorn") });
  c.scatterDeco(["page", "page", "floatingRune"], { region: (x, y) => dist(x, y, 31.5, 26.5) < 9.4, count: 14, spacing: 2.2, allowOn: on("lib", "libInlay", "libWorn") });
  // North terrace: stars everywhere.
  c.decoAll([["constellationMark", 31, 6], ["constellationMark", 29, 7], ["constellationMark", 33, 7], ["starMap", 30, 5], ["starMap", 32, 5], ["circle", 31, 7], ["floatingRune", 29, 4], ["floatingRune", 33, 4], ["moonSym", 31, 9], ["stardust", 30, 6], ["stardust", 32, 8], ["spark", 31, 3]]);
  // West archive: books by the rows and the lecture tables.
  c.scatterDeco(["book", "bookStack", "scroll", "cobweb", "candle"], { region: (x, y) => dist(x, y, 8.5, 26) < 6, count: 24, spacing: 1.7, allowOn: on("lib", "libWorn", "libDust") });
  c.decoAll([["rug", 8, 26], ["rug", 9, 26], ["candles", 8, 23], ["candles", 8, 29], ["tapestry", 4, 22], ["tapestry", 4, 30]]);
  // East garden: flowers, lilies, herb pots.
  c.scatterDeco(["flower", "wild", "tuft", "fern", "herb", "flower"], { region: (x, y) => dist(x, y, 53.5, 26) < 6.4, count: 40, spacing: 1.4, allowOn: on("grass", "grassDeep", "moss") });
  c.scatterDeco(["lily", "lotus", "reed"], { region: (x, y) => dist(x, y, 55, 28) < 3, count: 5, spacing: 1.5, allowOn: on("shallow", "grass") });
  c.decoAll([["rug", 52, 26], ["cushion", 53, 25], ["candles", 52, 24], ["bookStack", 51, 25]]);
  // Dock and nooks.
  c.decoAll([["banner", 28, 44], ["banner", 34, 44], ["incense", 29, 48], ["incense", 33, 48], ["portalSparksFallback", 31, 41]].filter(row => row[0] !== "portalSparksFallback"));
  c.decoAll([["spark", 31, 40], ["circle", 31, 44], ["floorRune", 29, 45], ["floorRune", 33, 45]]);
  c.decoAll([["candles", 9, 9], ["book", 8, 8], ["bookStack", 10, 8], ["candles", 53, 9], ["scroll", 52, 8], ["book", 54, 8]]);
  c.scatterDeco(["flower", "wild", "fern", "herb"], { region: (x, y) => dist(x, y, 9, 43) < 4, count: 8, spacing: 1.4, allowOn: on("grass", "grassDeep") });
  // Bridge lanterns and clouds on the rims.
  for (const [x0, y0, x1, y1] of BRIDGES) {
    const horizontal = x1 - x0 > y1 - y0;
    for (let t = 1; t < (horizontal ? x1 - x0 : y1 - y0); t += 3) {
      if (horizontal) { c.deco("hangLantern", x0 + t, y0); c.deco("hangLantern", x0 + t, y1); } else { c.deco("hangLantern", x0, y0 + t); c.deco("hangLantern", x1, y0 + t); }
    }
  }
  c.scatterDeco(["cloud", "cloud", "stardust", "aurora"], { region: () => true, count: 60, spacing: 2.4, allowOn: on("cloud", "cloudDeep") });

  // ------------------------------------------------------------------ lights
  const blue = "#a9c2ff", violet = "#b69aff", warm = "#ffd59a", cyan = "#9ff0ff";
  c.light(31, 26, 10.5, "#ffe9c0", 0.85); c.light(31, 26, 4.2, "#fff3d6", 0.7, { flicker: 0.04 }); c.light(31, 21, 3, violet, 0.5); c.light(31, 31, 3, violet, 0.5);
  c.light(31, 6.5, 6.5, "#cfe4ff", 0.78); c.light(31, 5, 3, cyan, 0.45);
  c.light(8.5, 26, 7, warm, 0.55, { flicker: 0.06 }); c.light(53.5, 26, 7.5, "#cdf0c0", 0.5); c.light(31, 45, 6.5, warm, 0.6, { flicker: 0.06 });
  for (const [x, y] of [[9, 9], [53, 9], [9, 43], [53, 43]]) c.light(x, y, 4.2, blue, 0.55);
  for (const [x0, y0, x1, y1] of BRIDGES) c.light((x0 + x1) / 2, (y0 + y1) / 2, 3.6, warm, 0.34, { flicker: 0.1 });
  for (const [x, y] of [[23, 17], [39, 17], [23, 35], [39, 35], [27, 9], [35, 9], [28, 48], [34, 48], [4, 25], [4, 27]]) c.light(x, y, 2.4, warm, 0.45, { flicker: 0.08 });
  for (const [x, y] of [[20, 4], [42, 4], [4, 18], [58, 18], [4, 36], [58, 36], [20, 48], [42, 48], [31, 13], [31, 39]]) c.light(x, y, 2.6, cyan, 0.28);

  const scene = {
    id: "fm26-02-night-sky",
    name: "空中魔法図書館 — 星空の夜",
    description: "Deep indigo night: islands lit from within by lamplight and a golden core at the Heart Stacks, a faint mist of cloud drifting between them.",
    coreStyle: {
      theme: "core:scene-celestial-sky", decorationDensity: 0,
      palette: { base: "#1c2050", secondary: "#343a82", line: "#cfd8ff", accent: "#ffd27a", emissive: "#ffe9b0", outline: "#0c0e2a", body: "#c8cde8", surface: "#eef0ff", trim: "#d9b25c", metal: "#d9b25c", fabric: "#5a4a9a", detail: "#8f98d8", light: "#fff1c8", leaf: "#4a7a6a", stem: "#3a4a4a" }
    },
    lighting: { ambientColor: "#14163c", ambientIntensity: 0.46 },
    fog: { mode: "low-ground", color: "#7a84e8", opacity: 0.12, speed: 0.02, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#7a84ff", strength: 0.1 }, { type: "light-bloom", strength: 0.36, blur: 1.6 }, { type: "vignette", strength: 0.36 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "layered", "landmark-chain"],
    densityClass: "medium-islanded",
    themeStatement: "星空に浮かぶ九つの島の図書館。南の船着き場から橋が中央島のHeart Stacks（二重の書架の円と宙に浮かぶ魔導書）へ伸び、北の天文テラス、西の書庫、東の写本庭園、四隅の読書の小島が橋の環でつながる。",
    primaryLandmark: { description: "Heart Stacks：中央島の二重の書架の円（ロタンダ）と中心の魔導書台、舞い上がる頁。島で最も強い黄金の光を受ける", cells: [[31, 26]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 48, passableRequired: true, note: "南の船着き場" },
      primaryLandmarkAccess: { x: 31, y: 29, passableRequired: true, note: "Heart Stacksの南の入口、魔導書台の手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "dock", ...nearFree(c, 31, 44), note: "船着き場の転送枠" },
        { id: "astralTerrace", ...nearFree(c, 31, 5), note: "北の天文テラスの天球儀" },
        { id: "archive", ...nearFree(c, 6, 26), note: "西の書庫の奥" },
        { id: "scriptorium", ...nearFree(c, 56, 26), note: "東の写本庭園" },
        { id: "nookNW", ...nearFree(c, 9, 9), note: "北西の読書の島" },
        { id: "nookNE", ...nearFree(c, 53, 9), note: "北東の読書の島" },
        { id: "nookSW", ...nearFree(c, 9, 43), note: "南西の庭の島" },
        { id: "nookSE", ...nearFree(c, 53, 43), note: "南東の雲の祠の島" },
        { id: "heartWest", ...nearFree(c, 22, 26), note: "Heart Stacksの西の入口" },
        { id: "heartEast", ...nearFree(c, 40, 26), note: "Heart Stacksの東の入口" },
        { id: "heartNorth", ...nearFree(c, 31, 22), note: "Heart Stacksの北の入口" }
      ],
      activityZones: [{ id: "stacks", ...nearFree(c, 31, 22) }],
      quietZones: [{ id: "garden", ...nearFree(c, 55, 24) }, { id: "nooks", ...nearFree(c, 9, 41) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "dock"], ["heartNorth", "astralTerrace"], ["heartWest", "archive"], ["heartEast", "scriptorium"], ["archive", "nookNW"], ["archive", "nookSW"], ["scriptorium", "nookNE"], ["scriptorium", "nookSE"], ["astralTerrace", "nookNE"], ["dock", "nookSW"], ["dock", "nookSE"]],
    protectedRoutes: [
      { id: "spine", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.spine, minWidth: 2, purpose: "船着き場から橋を渡ってHeart Stacksへ" },
      { id: "west-bridge", from: "heartWest", to: "archive", waypoints: [[22, 26], [6, 26]], minWidth: 2, purpose: "Heart Stacksから西の橋を渡って書庫へ" },
      { id: "east-bridge", from: "heartEast", to: "scriptorium", waypoints: [[40, 26], [56, 26]], minWidth: 2, purpose: "Heart Stacksから東の橋を渡って写本庭園へ" },
      { id: "north-bridge", from: "heartNorth", to: "astralTerrace", waypoints: [[31, 22], [31, 5]], minWidth: 2, purpose: "Heart Stacksから北の橋を渡って天文テラスへ" }
    ],
    visualSelfQa: qa([
      "中央島に二重の書架の円と中心の魔導書台、舞い上がる頁を置き、島で最も強い黄金の光（半径10.5）を重ねる。四方の橋がここに集まるので主役として読める。",
      "星空に浮かぶ島、雲の縁、橋、書架の円、書庫、天球儀の天文台、庭、船着き場。空中の魔法図書館として読める。",
      "橋は青銅の導線床で空の暗い壁と明確に区別でき、橋灯が行き先を示す。主要橋の上にオブジェクトは置かない。",
      "本と頁は書架の周り、星図と星座は天文台、花と蓮は庭、旗と香炉は船着き場に限定。雲の装飾は雲の縁のみ。",
      "中央島は書架の環で密、他の島は小道具を絞り、島と島の間の空を余白として使う（medium-islanded）。",
      "空は深い水の壁として通れず、島の縁は雲の床で歩ける。島の下の岩で空と地面が判別できる。",
      "浮遊島の群と橋の環という構図で、軸線の聖堂・円形の学院とは全く異なる。藍の夜空と黄金の中心光。",
      "fragmented（島群）+ layered（島の下の岩と雲の縁）+ landmark-chain（船着き場から橋ごとに天文台・書庫・庭を巡る）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function skyLibrarySource() {
  const { s, scene, review } = designSkyLibrary();
  return finish(s, {
    canonicalId: "FM26-02", id: "fm26-02", name: "空中魔法図書館",
    description: "星空に浮かぶ九つの島の図書館。船着き場から橋を渡ると、二重の書架の円と宙に浮かぶ魔導書のHeart Stacksが中央島に待つ。天文テラス、書庫、写本庭園、四隅の小島が橋の環でつながる。",
    tags: [...PACK_TAGS, "arcane", "library", "floating", "fragmented", "landmark-chain"],
    visualScene: scene.id, audioScene: "fantasy-arcane:audio-infinite-library", scene, review
  });
}
