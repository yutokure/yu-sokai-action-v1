// FM10-08 森のエルフ集落 — a moonlit elven settlement grown between giant trees (L, 60x54).
//
// A glowing-mushroom trail leads from the south glade to a gathering dais, crosses a
// stream on root bridges and ends at the Heart Tree: a hollow trunk with a mana
// fountain and a ring of rune stones (Landmark Chain). Tree-homes, a moon pool, an
// archery glade and an herb garden open off the trail in separate clearings cut out of
// a dense canopy (Organic). Deep blue-green night, warm lantern windows, living glow.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 60, H = 54;
const HEART = [30, 11];

export function designElven() {
  const c = new Town({ width: W, height: H, seed: 1008 });
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- canopy
  c.paint(() => true, (x, y) => {
    const n = c.noise(x, y, 3.4, 2);
    return n > 0.6 ? "wRootDeep" : n > 0.34 ? "wFoliage" : "wFoliageLight";
  });
  // Clearings (the floor of the settlement).
  const glade = (cx, cy, r, jitter = 0.18) => c.paint((x, y) => d(x, y, cx, cy) < r + (c.noise(x + 7, y + 3, 3, 2) - 0.5) * 2 * r * jitter * 3, (x, y) => {
    const n = c.noise(x, y, 4, 2);
    return n > 0.74 ? "mossDeep" : n > 0.45 ? "moss" : n > 0.2 ? "grassDeep" : "forestFloor";
  });
  glade(30, 46, 7.5);                 // south glade (entry, glowing mushrooms)
  glade(30, 31, 6.5);                 // gathering dais glade
  glade(HEART[0], HEART[1] + 3, 12);  // Heart Tree clearing
  glade(13, 40, 5.5); glade(46, 36, 5.5); glade(12, 22, 5.5); glade(47, 21, 5.5); glade(20, 14, 4.2);  // tree-home yards
  glade(13, 46, 5.2);                 // moon pool
  glade(9, 31, 5.4);                  // archery glade
  glade(51, 28, 5.2);                 // herb garden
  // The trail: south glade -> dais -> Heart Tree, plus branches to every clearing.
  const trails = [];
  const trail = (pts, r = 1.6) => { trails.push(pts); c.stroke(pts, r, (x, y) => (c.noise(x + 3, y, 2, 1) > 0.78 ? "dirt" : "forestFloor"), { jitter: 0.2, seed: 81 }); };
  trail([[30, 52], [29, 47], [32, 42], [28, 37], [30, 33], [30, 29], [31, 24], [30, 20]], 1.9);
  trail([[28, 38], [20, 40], [14, 40]]); trail([[33, 40], [40, 37], [46, 36]]);
  trail([[29, 30], [20, 28], [10, 24], [12, 22]]); trail([[31, 30], [40, 26], [47, 22], [47, 21]]);
  trail([[30, 22], [24, 17], [20, 14]]); trail([[14, 40], [13, 45]]); trail([[10, 24], [9, 31]]); trail([[47, 22], [51, 27]]);
  // Stream: from the north-east down to the south-west, crossing the trail twice.
  const stream = [[58, 7], [52, 12], [46, 16], [40, 24], [38, 30], [33, 36], [26, 43], [19, 47], [9, 51], [1, 52]];
  c.stroke(stream, 1.3, "wRiverWall", { jitter: 0.2, seed: 83 });
  c.stroke(stream, 2.5, (x, y) => (c.isFloorAt(x, y) ? "riverbank" : null), { jitter: 0.2, seed: 84 });
  // Root bridges: wherever a trail meets the stream, lay a plank deck across it.
  const water = new Set([c.tok("wRiverWall"), c.tok("riverbank")]);
  const crossings = [];
  for (const pts of trails) for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let k = 0; k <= steps; k++) {
      const x = ax + (bx - ax) * k / steps, y = ay + (by - ay) * k / steps;
      if (water.has(c.get(Math.floor(x), Math.floor(y)))) crossings.push([x, y]);
    }
  }
  for (const [x, y] of crossings) c.paint((px, py) => d(px, py, x, y) < 1.9 && c.get(px, py) !== c.tok("wBark"), "woodWeathered");
  // Moon pool.
  c.disc(13, 46, 3.9, "riverbank"); c.disc(13, 46, 3.0, "shallow"); c.disc(13, 46, 1.4, "wDeep");

  // ------------------------------------------------------------- the Heart Tree
  const [hx, hy] = HEART;
  c.paint((x, y) => d(x, y, hx + 0.5, hy + 0.5) < 7.7, (x, y) => (d(x, y, hx + 0.5, hy + 0.5) > 6.4 ? "wRootWarm" : "wBark"));   // a pale, warm trunk against the dark canopy
  c.paint((x, y) => d(x, y, hx + 0.5, hy + 0.5) < 5.2, "mossDeep");
  c.paint((x, y) => d(x, y, hx + 0.5, hy + 0.5) < 3.2, "rugGreen");
  c.paint((x, y) => d(x, y, hx + 0.5, hy + 0.5) < 1.8, "stoneMoss");
  c.rect(hx - 1, hy + 5, hx + 1, hy + 9, "forestFloor");           // the hollow's doorway
  c.rect(hx - 1, hy + 5, hx + 1, hy + 8, "mossDeep");
  c.paint((x, y) => d(x, y, hx + 0.5, hy + 0.5) < 8.8 && d(x, y, hx + 0.5, hy + 0.5) >= 7.7 && c.get(x, y) !== c.tok("wBark") && !c.isFloorAt(x, y), "wRoot");
  // Tree-homes: round trunks with a plank floor inside and a door toward the trail.
  const home = (cx, cy, dirX, dirY, r = 3.3) => {
    c.paint((x, y) => d(x, y, cx + 0.5, cy + 0.5) < r + 1, "wBark");
    c.paint((x, y) => d(x, y, cx + 0.5, cy + 0.5) < r, "woodPale");
    const len = Math.hypot(dirX, dirY);
    const door = [Math.floor(cx + 0.5 + dirX / len * (r + 0.5)), Math.floor(cy + 0.5 + dirY / len * (r + 0.5))];
    // Cut a 4-connected doorway from the ring cell in to the floor (a diagonal door would be sealed).
    let [px, py] = door;
    for (let guard = 0; guard < 8 && d(px, py, cx + 0.5, cy + 0.5) >= r; guard++) {
      c.set(px, py, "woodDark");
      const dx = cx + 0.5 - (px + 0.5), dy = cy + 0.5 - (py + 0.5);
      if (Math.abs(dx) >= Math.abs(dy)) px += Math.sign(dx); else py += Math.sign(dy);
    }
    return door;
  };
  // The door of each home faces the point its trail arrives from.
  home(13, 40, 20 - 13, 0); home(46, 36, 40 - 46, 37 - 36); home(12, 22, 10 - 12, 24 - 22); home(47, 21, 40 - 47, 26 - 21); home(20, 14, 24 - 20, 17 - 14, 2.9);
  // Gathering dais.
  c.disc(30.5, 31.5, 3.9, "woodHall"); c.disc(30.5, 31.5, 2.2, "rugGreen");
  // Archery glade targets are objects; the herb garden beds:
  c.rect(48, 26, 53, 27, "farmlandWet"); c.rect(48, 29, 53, 30, "farmlandWet");

  // ------------------------------------------------------------- reserve
  c.reserveTerrain(["forestFloor", "dirt"], 0);
  c.reserveRect(hx - 1, hy + 4, hx + 1, hy + 10);
  c.reserveRect(29, 19, 31, 21);

  // ------------------------------------------------------------- the Heart Tree interior
  c.putAll([["mana-fountain", hx, hy]]);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.put("rune-monolith", Math.round(hx + 0.5 + 4.0 * Math.cos(a) - 0.5), Math.round(hy + 0.5 + 4.0 * Math.sin(a) - 0.5)); }
  c.tryAll([["spellbook-pedestal", hx - 2, hy], ["spellbook-pedestal", hx + 2, hy], ["stone-lantern", hx - 4, hy + 3], ["stone-lantern", hx + 4, hy + 3]]);
  // The great trees of the clearing and the settlement.
  const bigTreeSurface = surface => [c.tok("moss"), c.tok("mossDeep"), c.tok("grassDeep")].includes(surface);
  c.scatter(["heartTree", "heartTreeGold"], { region: (x, y) => d(x, y, hx + 0.5, hy + 0.5) > 9.5 && d(x, y, hx + 0.5, hy + 0.5) < 14, count: 5, spacing: 7, allowOn: bigTreeSurface, removable: false, attempts: 6000 });
  c.scatter(["heartTree", "heartTreeGold"], { region: (x, y) => d(x, y, 30.5, 46.5) < 8, count: 3, spacing: 7, allowOn: bigTreeSurface, removable: false, attempts: 6000 });
  c.scatter(["heartTree", "heartTreeGold"], { region: (x, y) => d(x, y, 30.5, 31.5) > 5 && d(x, y, 30.5, 31.5) < 9, count: 3, spacing: 7, allowOn: bigTreeSurface, removable: false, attempts: 6000 });
  // ------------------------------------------------------------- tree-homes
  c.tryAll([["bedGreen", 11, 39], ["longBook", 14, 38], ["chair", 13, 39], ["cupboard", 12, 42], ["tea-stand", 15, 41]]);
  c.tryAll([["bedBlue", 44, 35], ["chair", 47, 37], ["tea-stand", 48, 34]]);
  c.tryAll([["bedGreen", 11, 21], ["bookshelf", 13, 20], ["bookshelf", 14, 22], ["roundBooks", 12, 23], ["chair", 11, 23]]);
  c.tryAll([["bedRed", 46, 20], ["tea-stand", 48, 21], ["lowTableTea", 47, 23], ["cupboard", 45, 22]]);
  c.tryAll([["astrolabe", 19, 13], ["bookshelf", 21, 13], ["celestial-globe", 20, 15], ["chair", 19, 15]]);
  // ------------------------------------------------------------- gathering dais, glade and gardens
  c.tryAll([["drum-stand", 30, 31], ["tea-stand", 28, 33], ["tea-stand", 33, 33], ["bench", 27, 30], ["bench", 34, 30], ["stone-lantern", 26, 28], ["stone-lantern", 35, 28], ["stone-lantern", 26, 35], ["stone-lantern", 35, 35]]);
  c.tryAll([["armor-stand", 6, 29], ["armor-stand", 6, 31], ["armor-stand", 6, 33], ["weapon-rack", 9, 34], ["bench", 11, 28], ["stone-lantern", 12, 31], ["treeMoon", 4, 28], ["treeMoon", 13, 33]]);
  c.tryAll([["well", 50, 24], ["bench", 55, 28], ["beehive", 0, 0], ["stone-lantern", 54, 30], ["treeMoon", 56, 25], ["treeMoon", 48, 33]].filter(([n]) => n !== "beehive"));
  c.tryAll([["stone-lantern", 10, 44], ["stone-lantern", 16, 44], ["stone-lantern", 10, 48], ["stone-lantern", 16, 48], ["bench", 8, 46], ["willow", 7, 49], ["willowGold", 18, 50]]);
  // Glowing mushrooms along the entry trail and in the south glade.
  c.tryAll([["mushroomBlue", 25, 45], ["mushroomPink", 34, 44], ["mushroomBlue", 27, 50], ["mushroomPink", 35, 49], ["mushroomBlue", 24, 49], ["mushroomPink", 36, 42], ["mushroomBlue", 26, 41], ["mushroomPink", 32, 34], ["mushroomBlue", 26, 36], ["mushroomBlue", 34, 27], ["mushroomPink", 26, 25], ["mushroomBlue", 33, 24], ["mushroomPink", 27, 21]]);
  // Standing stones and lanterns lining the way to the Heart Tree.
  for (const y of [14, 16, 18]) { c.put("stone-lantern", 27, y); c.put("stone-lantern", 33, y); }
  c.scatter(["treeMoon", "tree", "heartTree"], { region: (x, y) => c.isFloorAt(x, y) && c.get(x, y) !== c.tok("forestFloor") && c.get(x, y) !== c.tok("dirt"), count: 22, spacing: 5, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("grassDeep")].includes(s) });
  c.scatter(["fallen-log", "root-cluster", "giant-mushroom"].filter(n => n !== "giant-mushroom"), { region: (x, y) => c.isFloorAt(x, y), count: 10, spacing: 4, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("grassDeep")].includes(s) });

  const repair = c.ensureConnected(() => "wFoliage");
  c.seal("wRootDeep");

  // ------------------------------------------------------------- decoration
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.deco("magic-circle", Math.round(hx + 0.5 + 2.6 * Math.cos(a) - 0.5), Math.round(hy + 0.5 + 2.6 * Math.sin(a) - 0.5)); c.deco("moon-symbol", Math.round(hx + 0.5 + 4.6 * Math.cos(a + 0.5) - 0.5), Math.round(hy + 0.5 + 4.6 * Math.sin(a + 0.5) - 0.5)); }
  c.decoAll([["stardust", hx - 1, hy + 2], ["stardust", hx + 2, hy - 1], ["mana-spark", hx + 1, hy - 2], ["mana-spark", hx - 2, hy + 1], ["floating-rune", hx, hy - 3], ["floating-rune", hx - 3, hy], ["floating-rune", hx + 3, hy], ["fairy-ring", hx - 1, hy + 4], ["fairy-ring", hx + 2, hy + 4], ["spell-trail", hx, hy + 6]]);
  c.decoAll([["rug", 12, 40], ["candle", 14, 39], ["blanket", 11, 40], ["book", 14, 39], ["cup", 12, 41], ["rug", 46, 36], ["candle", 47, 35], ["scroll", 46, 34], ["book-stack", 13, 20], ["candle", 12, 22], ["scroll", 13, 21], ["star-map", 20, 12], ["scroll", 19, 14], ["candle", 21, 14], ["cushion", 46, 22], ["cup", 47, 22]]);
  c.decoAll([["cushion", 28, 32], ["cushion", 33, 32], ["cushion", 30, 29], ["candle-cluster", 30, 33], ["hanging-lantern", 26, 29], ["hanging-lantern", 35, 29], ["hanging-lantern", 26, 34], ["hanging-lantern", 35, 34], ["moon-symbol", 30, 30]]);
  c.decoAll([["fairy-ring", 12, 45], ["fairy-ring", 14, 47], ["lotus", 12, 44], ["lotus", 14, 44], ["water-lily", 12, 47], ["lily-pad", 13, 45], ["stardust", 13, 48], ["moon-symbol", 13, 43]]);
  c.decoAll([["target", 0, 0]].filter(([n]) => n !== "target"));
  c.scatterDeco(["small-mushroom", "fairy-ring", "fern", "moss-patch", "lichen-patch", "stardust", "mana-spark"], { region: (x, y) => c.isFloorAt(x, y), count: 190, spacing: 1.45, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("grassDeep"), c.tok("forestFloor")].includes(s) });
  c.scatterDeco(["herb-clump", "potted-herb", "crop-shoots", "seedling", "sunflower", "wildflower-cluster"], { region: (x, y) => d(x, y, 51, 28) < 5, count: 26, spacing: 1.3, allowOn: s => [c.tok("farmlandWet"), c.tok("moss"), c.tok("grassDeep")].includes(s) });
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "duckweed"], { region: (x, y) => c.get(x, y) === c.tok("riverbank") || c.get(x, y) === c.tok("shallow"), count: 38, spacing: 1.6, allowOn: s => [c.tok("riverbank"), c.tok("shallow")].includes(s) });
  c.scatterDeco(["leaf-litter", "pebble-cluster", "fern"], { region: (x, y) => c.get(x, y) === c.tok("forestFloor") || c.get(x, y) === c.tok("dirt"), count: 26, spacing: 2.2 });

  // ------------------------------------------------------------- lights
  const glow = "#7fffe0", blue = "#6fa8ff", pink = "#ff8ad0", lantern = "#ffc878", silver = "#bcd8ff", fly = "#d8ff8a";
  c.light(hx + 0.5, hy + 0.5, 11, glow, 0.9, { flicker: 0.05 }); c.light(hx + 0.5, hy + 0.5, 4, "#ffffff", 0.4);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.light(hx + 0.5 + 4.0 * Math.cos(a), hy + 0.5 + 4.0 * Math.sin(a), 3, glow, 0.4, { flicker: 0.07 }); }
  c.light(hx + 0.5, hy + 8, 5, lantern, 0.45, { flicker: 0.06 });
  c.light(30.5, 31.5, 6, lantern, 0.55, { flicker: 0.06 });
  for (const [x, y, c2] of [[25, 45, blue], [34, 44, pink], [27, 50, blue], [35, 49, pink], [24, 49, blue], [36, 42, pink], [26, 41, blue], [32, 34, pink], [26, 36, blue], [34, 27, blue], [26, 25, pink], [33, 24, blue], [27, 21, pink]]) c.light(x + 1, y + 1, 3.4, c2, 0.55, { flicker: 0.1 });
  for (const [x, y] of [[13.5, 40.5], [46.5, 36.5], [12.5, 22.5], [47.5, 21.5], [20.5, 14.5]]) c.light(x, y, 4.2, lantern, 0.55, { flicker: 0.06 });
  c.light(13.5, 46.5, 6, silver, 0.6); c.light(13.5, 46.5, 2.4, "#ffffff", 0.4); c.light(51, 28, 5, "#9fffb8", 0.3); c.light(9.5, 31.5, 5, "#9fc8ff", 0.26);
  for (const [x, y] of [[27.5, 14.5], [33.5, 14.5], [27.5, 16.5], [33.5, 16.5], [27.5, 18.5], [33.5, 18.5], [26.5, 28.5], [35.5, 28.5], [26.5, 35.5], [35.5, 35.5], [12.5, 31.5], [54.5, 30.5]]) c.light(x, y, 3, lantern, 0.4, { flicker: 0.06 });
  for (const [x, y] of [[22, 27], [38, 33], [16, 36], [44, 28], [24, 8], [38, 12], [10, 44], [50, 40], [30, 40], [20, 20]]) c.light(x, y, 1.9, fly, 0.4, { flicker: 0.14 });
  c.light(30, 50, 8, blue, 0.2); c.light(30, 5, 8, glow, 0.2);

  const scene = {
    id: "fm10-08-glowforest",
    name: "森のエルフ集落 — 月夜の森の灯",
    description: "A deep blue-green forest night: bioluminescent mushrooms line the trail, the Heart Tree's fountain breathes light, tree-homes show warm lantern windows and fireflies drift over the stream.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#16322e", secondary: "#2a5a50", line: "#bfeede", accent: "#5ad8b0", emissive: "#7fffe0", outline: "#08140f", body: "#6a5a3a", surface: "#a8c8a0", trim: "#2a3a28", metal: "#9ab8a8", fabric: "#3a8a68", detail: "#cfe8d4", light: "#d8fff0", leaf: "#3f9a68", stem: "#4a3a28", petal: "#f08ad0" }
    },
    lighting: { ambientColor: "#1d4656", ambientIntensity: 0.5 },
    fog: { mode: "low-ground", color: "#5ac8b8", opacity: 0.11, speed: 0.03, scale: 1.5 },
    colorGrading: [{ type: "color-tint", color: "#58e0c0", strength: 0.08 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.4 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["organic", "landmark-chain", "ring"],
    densityClass: "medium",
    themeStatement: "密な樹冠をくり抜いた広場が、光るきのこの小径でつながるエルフの集落。南の玄関の広場から集いの舞台、小川の根の橋を経て、北の「心樹」の洞（霊泉と六つのルーン石の輪）に至る。樹上の家、月の泉、弓の広場、薬草園が小径の脇に開く。",
    primaryLandmark: { type: "heart-tree-hall", description: "北の心樹の洞（巨大な幹をくり抜いた広間、中央の霊泉と六つのルーン石の輪、森で最も強い青緑の光。きのこの小径が突き当たる）", cells: [[30, 11]], viewOnly: false },
    anchors: {
      entry: { x: 30, y: 51, passableRequired: true, note: "南の玄関の広場。光るきのこが小径を縁取る" },
      primaryLandmarkAccess: { x: 30, y: 17, passableRequired: true, note: "心樹の洞の入口の内側、霊泉の南" },
      exit: null,
      secondaryLandmarks: [
        { id: "dais", x: 30, y: 29, note: "集いの舞台" },
        { id: "bridge", x: 30, y: 41, note: "小川の根の橋" },
        { id: "homeWest", ...near(c, 13, 39), note: "西の樹上の家" },
        { id: "homeEast", ...near(c, 46, 35), note: "東の樹上の家" },
        { id: "library", ...near(c, 12, 21), note: "書庫の木" },
        { id: "elder", ...near(c, 47, 20), note: "長老の木" },
        { id: "observatory", ...near(c, 20, 13), note: "星見の木" },
        { id: "moonPool", ...near(c, 13, 43), note: "月の泉のほとり" },
        { id: "archery", ...near(c, 9, 30), note: "弓の広場" },
        { id: "herbs", ...near(c, 51, 28), note: "薬草園" },
        { id: "gate", x: 30, y: 21, note: "心樹の前庭" }
      ],
      activityZones: [{ id: "daisCircle", x: 30, y: 30 }],
      quietZones: [{ id: "moonPool", ...near(c, 13, 43) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "dais"], ["entry", "bridge"], ["dais", "homeWest"], ["dais", "homeEast"], ["dais", "library"], ["dais", "elder"], ["gate", "observatory"], ["homeWest", "moonPool"], ["library", "archery"], ["elder", "herbs"], ["dais", "gate"]
    ],
    protectedRoutes: [
      { id: "trail-to-heart", from: "entry", to: "primaryLandmarkAccess", waypoints: [[30, 51], [30, 17]], minWidth: 2, purpose: "南の玄関から光るきのこの小径、集いの舞台、前庭を通って心樹の洞の入口へ", narrowIntent: "forest-trail" }
    ],
    evidenceShots: [
      { name: "representative", x: 30.5, y: 14.5, zoom: 0.78, player: { x: 30.5, y: 20.5 }, note: "Primary Landmark: the Heart Tree's hollow with its mana fountain and ring of rune stones at the end of the trail." },
      { name: "arrival", x: 30.5, y: 47.5, zoom: 0.85, player: { x: 30.5, y: 51.5 }, note: "Entry: the south glade, the glowing mushroom trail." },
      { name: "dais", x: 30.5, y: 31.5, zoom: 0.85, player: { x: 30.5, y: 35.5 }, note: "Gathering dais with tea stands and drum." },
      { name: "tree-home", x: 14.5, y: 39.5, zoom: 0.9, player: { x: 17.5, y: 41.5 }, note: "A tree-home with lantern window." },
      { name: "moon-pool", x: 13.5, y: 45.5, zoom: 0.9, player: { x: 13.5, y: 42.5 }, note: "The moon pool glade." },
      { name: "stream", x: 38.5, y: 29.5, zoom: 0.85, player: { x: 36.5, y: 27.5 }, note: "Root bridge over the stream." },
      { name: "overview", x: 30, y: 27, zoom: 0.3, player: { x: 30.5, y: 51.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "北の心樹の洞（霊泉と六つのルーン石の輪、森で最も強い青緑の光）は、光るきのこの小径の突き当たりにあり、representative で緑の光の中心として読める。",
      "光るきのこの小径、集いの舞台、小川の根の橋、樹上の家（書庫・星見・長老）、月の泉、弓の広場、薬草園が揃い、エルフの集落として読める。",
      "南の広場から小径が集いの舞台、前庭を経て洞の入口へ。小径は森の中を曲がりながら続くが blocking なし。",
      "光るきのこと妖精の輪は小径と広場、ルーンと月の印は洞、蓮と睡蓮は月の泉、薬草は薬草園に限定した。",
      "樹冠は密、広場は中密度、小径は空けた。暗い森の中に光の島。",
      "遮蔽は樹冠の壁、幹、家具、水だけ。橋は通れる。collision overlay と screenshot に意味論ズレなし。",
      "深い青緑の夜と生きた光。他の夜のマップ（宿の暖炉、魔法店の紫）とは色相が異なる。",
      "organic（くり抜いた広場）+ landmark chain（小径沿いの広場）+ ring（心樹の洞の同心円）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function elvenSource() {
  const { c, scene, review } = designElven();
  return townSource(c, {
    canonicalId: "FM10-08", id: "fm10-08", name: "森のエルフ集落",
    description: "密な樹冠をくり抜いた月夜のエルフの集落。光るきのこの小径が集いの舞台と小川の根の橋を経て、霊泉の湧く心樹の洞に通じ、樹上の家、月の泉、弓の広場、薬草園が脇に開く。",
    tags: ["settlement", "elf", "forest", "organic", "night"], scene, review
  });
}
