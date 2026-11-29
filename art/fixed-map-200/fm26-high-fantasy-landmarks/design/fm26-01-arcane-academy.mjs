// FM26-01 Arcane魔法学院 — a mage academy at dusk, composed around a round quad.
//
// Spatial grammar: hub + ring + bilateral symmetry. Round and curved buildings — a
// stadium-plan library (west), a crystal dome conservatory (east), two hemicycle lecture
// theatres (north-west / north-east) and a drum-tower gatehouse (south) — open onto a
// round quad whose floor is a three-ring ritual circle. The Astromancer's Tower, a round
// wall tower with a celestial globe inside and two buttress towers, closes the north end
// of the grand axis.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 58, H = 46;
const TOWER = [29, 8.5, 7.6], TOWER_IN = 6.0, QUAD = [29, 25.5, 9.8];
const LIB = { cx: 12.5, cy: 26, r: 8.2 }, DOME = { cx: 46.6, cy: 26, r: 8.4 };
const HALL = { r: 8.7, ri: 7.6, cy: 12.5 };

export function designAcademy() {
  const s = studio({ width: W, height: H, seed: 2601 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("lib", "arcane", "floor-00"); s.floor("libWorn", "arcane", "floor-01"); s.floor("libInlay", "arcane", "floor-02");
  s.floor("road", "arcane", "floor-04"); s.floor("bronze", "arcane", "floor-05"); s.floor("node", "arcane", "floor-06");
  s.floor("crysA", "arcane", "floor-08"); s.floor("crysB", "arcane", "floor-09"); s.floor("crysC", "arcane", "floor-10");
  s.floor("porcelain", "arcane", "floor-12"); s.floor("ringFloor", "arcane", "floor-13"); s.floor("focus", "arcane", "floor-14"); s.floor("restored", "arcane", "floor-15");
  s.floor("obs", "arcane", "floor-16"); s.floor("gear", "arcane", "floor-17"); s.floor("star", "arcane", "floor-18");
  s.floor("oldRoad", "arcane", "floor-20"); s.floor("annular", "arcane", "floor-22");
  s.floor("grass", "std", "surface-grass", hsv(0.85, 0.78)); s.floor("grassDeep", "std", "surface-grass", hsv(0.8, 0.62)); s.floor("moss", "std", "surface-moss", hsv(0.8, 0.7));
  s.floor("cobble", "std", "surface-cobblestone", tint("#9aa0c8", { hsv: { hue: 0, saturation: 0.7, value: 0.85 } })); s.floor("shallow", "std", "surface-shallow-water", hsv(0.8, 0.8));
  s.wall("wLib", "arcane", "wall-00"); s.wall("wShelf", "arcane", "wall-01"); s.wall("wCrystal", "arcane", "wall-06"); s.wall("wRitual", "arcane", "wall-09");
  s.wall("wTower", "arcane", "wall-12"); s.wall("wClock", "arcane", "wall-13"); s.wall("wOld", "arcane", "wall-15");
  s.wall("hedge", "std", "surface-dense-forest-as-wall", hsv(0.8, 0.62)); s.wall("root", "std", "wall-root", hsv(0.8, 0.6)); s.wall("deep", "std", "surface-deep-water-as-wall", tint("#5a6aa8", { hsv: { hue: 0, saturation: 0.8, value: 0.8 } }));

  const gold = { body: "#c8cde8", surface: "#e8ecff", trim: "#d9b25c", metal: "#d9b25c", emissive: "#9fd8ff" };
  const stone = { body: "#c8cde8", surface: "#e8ecff", trim: "#6a74a8" };
  objs(s, [
    ["globe", "celestial-globe", { appearance: palette(gold) }], ["astrolabe", "astrolabe", { appearance: palette(gold) }], ["constellation", "constellation-device", { appearance: palette(gold) }],
    ["pedestal", "spellbook-pedestal"], ["fountain", "mana-fountain"], ["monolith", "rune-monolith"], ["obelisk", "magic-obelisk"], ["prism", "prism-pillar"],
    ["crystal", "crystal-cluster"], ["portal", "portal-frame"], ["column", "stone-column", { appearance: palette(stone) }],
    ["guardian", "guardian-statue", { appearance: palette({ body: "#aab4d8", surface: "#d4dbf4", trim: "#5a6490" }) }], ["knight", "knight-statue", { appearance: palette({ body: "#aab4d8", surface: "#d4dbf4", trim: "#5a6490" }) }],
    ["lantern", "stone-lantern"], ["shelf", "bookshelf"], ["table", "long-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] }],
    ["bench", "bench"], ["cupboard", "cupboard"], ["furnace", "furnace"], ["mushroom", "giant-mushroom"], ["armor", "armor-stand"],
    ["tree", "broadleaf-tree", { appearance: palette({ body: "#4a6e5a", leaf: "#5a8a68", stem: "#3a3030" }) }], ["willow", "willow-tree"], ["hedgeBlock", "hedge-block"],
    ["standing", "standing-stone"]
  ]);
  decos(s, [
    ["circle", "magic-circle"], ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["constellationMark", "constellation-mark"], ["starMap", "star-map"], ["moonSym", "moon-symbol"], ["sunSym", "sun-symbol"],
    ["stardust", "stardust"], ["spark", "mana-spark"], ["floatingRune", "floating-rune"], ["page", "levitating-page"], ["smallCrystal", "small-crystal"], ["shard", "prism-shard"], ["spell", "spell-trail"], ["portalSparks", "portal-sparks"],
    ["book", "book"], ["bookStack", "book-stack"], ["scroll", "scroll"], ["candle", "candle"], ["candles", "candle-cluster"], ["banner", "banner"], ["tapestry", "tapestry"], ["crest", "crest-plaque"],
    ["herb", "potted-herb"], ["flower", "flower"], ["wild", "wildflower-cluster"], ["tuft", "grass-tuft"], ["fern", "fern"], ["moss", "moss-patch"], ["lily", "lily-pad"], ["lotus", "lotus"], ["reed", "reed-clump"],
    ["rug", "rug"], ["cushion", "cushion"], ["bottle", "bottle"], ["incense", "incense-burner"], ["ritualBowl", "ritual-bowl"], ["cobweb", "cobweb"], ["pebbles", "pebble-cluster"], ["fairy", "fairy-ring"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("wOld");
  // The grounds: a rounded-rectangle estate, lawns blended with moss, framed by hedgerow.
  const R = 6;
  const inGrounds = (x, y) => {
    if (x < 2 || x > W - 3 || y < 2 || y > H - 2) return false;
    const cx = x < 2 + R ? 2 + R : x > W - 3 - R ? W - 3 - R : x, cy = y < 2 + R ? 2 + R : y > H - 2 - R ? H - 2 - R : y;
    return Math.hypot(x - cx, y - cy) <= R;
  };
  c.paint(inGrounds, "grass");
  c.blend((x, y) => c.get(x, y) === c.tok("grass"), ["grass", "grassDeep", "moss"], { scale: 5, seed: 11, thresholds: [0.5, 0.78] });
  c.paint((x, y) => c.isFloorAt(x, y) && !(inGrounds(x - 1, y) && inGrounds(x + 1, y) && inGrounds(x, y - 1) && inGrounds(x, y + 1)), (x, y) => (c.noise(x, y, 3, 2) > 0.45 ? "hedge" : "root"));

  const inTower = (x, y) => dist(x, y, TOWER[0], TOWER[1]) <= TOWER[2];
  // Quad: three concentric rings round a focus disc, plus bronze lines on the axes.
  c.disc(QUAD[0], QUAD[1], QUAD[2], "cobble");
  c.paint((x, y) => { const d = dist(x, y, QUAD[0], QUAD[1]); return d <= 9.4 && d > 8.2; }, "annular");
  c.paint((x, y) => { const d = dist(x, y, QUAD[0], QUAD[1]); return d <= 8.2 && d > 5.6; }, (x, y) => (c.noise(x, y, 2.4, 1) > 0.55 ? "porcelain" : "restored"));
  c.paint((x, y) => { const d = dist(x, y, QUAD[0], QUAD[1]); return d <= 5.6 && d > 3.4; }, "ringFloor");
  c.paint((x, y) => dist(x, y, QUAD[0], QUAD[1]) <= 3.4, "focus");
  c.rect(28, 17, 30, 34, "bronze"); c.rect(11, 26, 47, 28, "bronze");
  c.disc(QUAD[0], QUAD[1], 3.4, "focus"); c.disc(QUAD[0], QUAD[1], 1.5, "node");

  // Astromancer's Tower (primary landmark) with two buttress towers.
  c.disc(21.8, 12.2, 2.4, "wTower"); c.disc(36.2, 12.2, 2.4, "wTower");
  c.disc(TOWER[0], TOWER[1], TOWER[2], "wTower");
  c.disc(TOWER[0], TOWER[1], TOWER_IN, "obs");
  c.disc(TOWER[0], TOWER[1], 4.4, (x, y) => (dist(x, y, TOWER[0], TOWER[1]) > 3.2 ? "gear" : null));
  c.disc(TOWER[0], TOWER[1], 3.2, "star");
  c.rect(28, 13, 30, 16, "porcelain"); // doorway, three wide
  c.rect(28, 12, 30, 12, "obs");
  // Hemicycle lecture theatres: a half-disc whose open side faces the cloister walk.
  for (const cx of [12.5, W - 1 - 12.5]) {
    c.paint((x, y) => y <= HALL.cy + 0.5 && dist(x, y, cx, HALL.cy) <= HALL.r, "wLib");
    c.paint((x, y) => y <= HALL.cy + 0.5 && dist(x, y, cx, HALL.cy) <= HALL.ri, (x, y) => (dist(x, y, cx, HALL.cy) < 2.4 ? "libInlay" : "lib"));
    c.paint((x, y) => y >= 12 && y <= 13 && Math.abs(x + 0.5 - cx) <= HALL.ri - 0.6, "libInlay");
    c.disc(cx, HALL.cy, 1.8, "node");
  }
  // Cloister walk (y 13..15) with lawn strips, joining the apron in front of the tower.
  c.rect(5, 13, 22, 15, "road"); c.rect(W - 1 - 22, 13, W - 6, 15, "road");
  c.rect(23, 14, 34, 17, "oldRoad");
  // Library: stadium plan, a rounded apse at the west end.
  const inLib = (x, y, r) => (x <= LIB.cx ? dist(x, y, LIB.cx, LIB.cy) <= r : Math.abs(y + 0.5 - LIB.cy) <= r && x <= 19.5);
  c.paint((x, y) => inLib(x, y, LIB.r), "wLib");
  c.paint((x, y) => inLib(x, y, LIB.r - 1.1), (x, y) => { const n = c.noise(x + 4, y, 2.2, 1); return n > 0.7 ? "libWorn" : "lib"; });
  c.paint((x, y) => x <= LIB.cx && dist(x, y, LIB.cx, LIB.cy) <= 3.4, "libInlay");
  c.rect(14, 22, 18, 30, "libInlay");
  c.rect(19, 26, 20, 28, "road"); // door east to the quad
  c.rect(9, 17, 10, 18, "libWorn"); c.rect(9, 16, 10, 16, "road"); // north door onto the lawn path
  // Conservatory: a crystal dome.
  c.disc(DOME.cx, DOME.cy, DOME.r, "wCrystal");
  c.disc(DOME.cx, DOME.cy, DOME.r - 1.1, (x, y) => { const n = c.noise(x, y, 2.6, 2); return n > 0.7 ? "crysC" : n > 0.38 ? "crysA" : "crysB"; });
  c.disc(DOME.cx, DOME.cy - 2.5, 3.2, "restored"); c.disc(DOME.cx, DOME.cy - 2.5, 1.6, "focus");
  c.rect(38, 26, 40, 28, "crysC");
  // Gatehouse: two drum towers with a five-wide passage, a curtain wall above.
  c.disc(23.6, 38.4, 3.6, "wRitual"); c.disc(34.4, 38.4, 3.6, "wRitual");
  c.rect(22, 36, 36, 37, "wRitual"); c.rect(27, 36, 31, 40, "road");
  c.disc(23.6, 38.4, 1.4, "wClock"); c.disc(34.4, 38.4, 1.4, "wClock");
  c.rect(26, 41, 32, 44, "road"); c.stroke([[29, 36], [29, 44]], 2, "road");
  // Garden plots: a duelling green (west) and a lily pond (east).
  c.ellipse(12, 40, 6.8, 3.6, "porcelain"); c.disc(12, 40, 4.6, "ringFloor"); c.disc(12, 40, 2.1, "focus");
  c.ellipse(45, 40, 5.6, 3.2, "shallow"); c.ellipse(45, 40, 3.4, 1.7, "deep");
  c.rect(15, 41, 25, 42, "cobble"); c.rect(33, 41, 41, 42, "cobble");
  // Diagonal garden links between the quad and the lawns.
  for (const [a, b] of [[[19, 17], [22, 20]], [[39, 17], [36, 20]], [[19, 34], [22, 31]], [[39, 34], [36, 31]]]) c.stroke([a, b], 1.2, "cobble");
  c.seal("wOld");
  c.rect(28, 41, 30, 44, "road");

  // ---------------------------------------------------------------- reserves
  const routes = { axis: [[29, 44], [29, 12]], library: [[29, 27], [6, 27]], conservatory: [[29, 27], [52, 27]] };
  c.reservePath(routes.axis, 1); c.reservePath(routes.library, 1); c.reservePath(routes.conservatory, 1);
  c.reserveRect(28, 12, 30, 44); c.reserveRect(5, 13, 52, 15);
  c.reserveRect(9, 16, 10, 18); c.reserveRect(19, 25, 20, 29); c.reserveRect(37, 25, 41, 29);

  // ----------------------------------------------------------------- objects
  // Tower: the celestial globe at the centre, instruments on the ring.
  c.putAll([["globe", 29, 7], ["astrolabe", 25, 9], ["astrolabe", 33, 9], ["constellation", 29, 3], ["pedestal", 26, 6], ["pedestal", 32, 6], ["obelisk", 24, 7], ["obelisk", 34, 7], ["lantern", 27, 11], ["lantern", 31, 11]]);
  // Quad: four prism pillars on the diagonals, rune monoliths at the sides.
  soft(c, [["prism", 24, 20], ["prism", 34, 20], ["prism", 24, 31], ["prism", 34, 31], ["monolith", 21, 24], ["monolith", 37, 24], ["obelisk", 26, 17], ["obelisk", 32, 17]]);
  for (const [x, y] of [[22, 18], [36, 18], [22, 33], [36, 33]]) c.put("lantern", x, y);
  // Lecture theatres: benches on three arcs facing the lectern; shelves round the back.
  for (const cx of [12.5, W - 1 - 12.5]) {
    for (const r of [3.4, 5.1, 6.7]) c.scatter(["bench"], { region: (x, y) => y <= 11 && Math.abs(dist(x, y, cx, HALL.cy) - r) < 0.52 && Math.abs(x + 0.5 - cx) >= 1.3, count: 60, spacing: 0.9, attempts: 3000, removable: false });
    c.put("table", Math.round(cx - 1), 11); c.put("globe", Math.round(cx - 6), 10); c.put("armor", Math.round(cx + 6), 10);
  }
  // Library: shelves follow the apse curve and the nave walls; tables and pedestals in the open.
  for (let y = 18; y <= 34; y++) for (let x = 3; x <= 19; x++) {
    const d = dist(x, y, LIB.cx, LIB.cy);
    const apse = x <= LIB.cx && d > LIB.r - 2.2 && d <= LIB.r - 1.1;
    const nave = x > LIB.cx && x <= 18 && (y === 19 || y === 33);
    if ((apse || nave) && !(y >= 25 && y <= 29)) c.put("shelf", x, y);
  }
  soft(c, [["table", 15, 21], ["table", 15, 31], ["table", 9, 22], ["table", 9, 30], ["pedestal", 11, 24], ["pedestal", 11, 29], ["globe", 7, 24], ["armor", 17, 23], ["armor", 17, 30], ["lantern", 13, 25], ["lantern", 13, 29]]);
  // Conservatory: crystal groves round a mana fountain, alchemy furnaces, a portal frame.
  soft(c, [["fountain", 46, 23], ["crystal", 43, 21], ["crystal", 50, 21], ["crystal", 42, 31], ["crystal", 51, 31], ["crystal", 46, 20], ["crystal", 46, 32], ["pedestal", 43, 24], ["pedestal", 49, 24], ["pedestal", 43, 30], ["pedestal", 49, 30], ["furnace", 52, 22], ["furnace", 52, 23], ["portal", 53, 25], ["cupboard", 41, 22], ["cupboard", 41, 23]]);
  for (const [x, y] of [[44, 32], [49, 32], [40, 25], [53, 28]]) c.put("mushroom", x, y);
  // Gatehouse and forecourt.
  soft(c, [["guardian", 25, 43], ["guardian", 33, 43], ["column", 26, 41], ["column", 32, 41], ["lantern", 26, 44], ["lantern", 32, 44]]);
  soft(c, [["knight", 8, 40], ["knight", 16, 40], ["standing", 12, 37], ["standing", 12, 43], ["willow", 41, 37], ["willow", 50, 37], ["standing", 45, 36]]);
  for (const [x, y] of [[5, 38], [20, 38], [5, 43], [20, 43], [38, 38], [53, 40], [53, 43], [38, 43]]) c.put("tree", x, y);
  for (const x of [6, 9, 15, 18, 22, 35, 39, 42, 47, 52]) c.put("hedgeBlock", x, 17);
  const lawn = ch => [c.tok("grass"), c.tok("grassDeep"), c.tok("moss")].includes(ch);
  c.scatter(["tree", "hedgeBlock", "tree"], { region: (x, y) => (y >= 3 && y <= 43 && (x <= 3 || x >= W - 4)) || (y >= 36 && (x <= 20 || x >= 38)) || (y <= 6 && x >= 22 && x <= 36), count: 16, spacing: 3.4, allowOn: lawn });
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "hedge" : "wOld"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  c.decoAll([["constellationMark", 29, 11], ["starMap", 27, 8], ["starMap", 31, 8], ["circle", 29, 9], ["stardust", 26, 8], ["stardust", 32, 8], ["floatingRune", 25, 6], ["floatingRune", 33, 6], ["spark", 29, 5], ["moonSym", 28, 4], ["sunSym", 30, 4], ["candle", 27, 12], ["candle", 31, 12], ["banner", 26, 11], ["banner", 32, 11], ["page", 29, 6]]);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; c.deco(k % 2 ? "rune" : "constellationMark", Math.round(29 + Math.cos(a) * 4.3 - 0.5), Math.round(8.5 + Math.sin(a) * 4.3 - 0.5)); }
  c.deco("circle", 29, 25, { force: true });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; c.deco(k % 2 ? "floorRune" : "rune", Math.round(29 + Math.cos(a) * 7 - 0.5), Math.round(25.5 + Math.sin(a) * 7 - 0.5)); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.39; c.deco("constellationMark", Math.round(29 + Math.cos(a) * 4.4 - 0.5), Math.round(25.5 + Math.sin(a) * 4.4 - 0.5)); }
  c.decoAll([["sunSym", 29, 21], ["moonSym", 29, 30], ["starMap", 25, 25], ["starMap", 33, 25], ["spell", 27, 23], ["spell", 31, 29], ["stardust", 26, 29], ["stardust", 32, 22], ["spark", 29, 23]]);
  for (const cx of [12.5, W - 1 - 12.5]) {
    const x0 = Math.round(cx);
    c.decoAll([["scroll", x0 - 1, 12], ["bookStack", x0 + 1, 12], ["crest", x0, 5], ["tapestry", x0 - 3, 5], ["tapestry", x0 + 3, 5], ["candle", x0 - 6, 9], ["candle", x0 + 6, 9], ["book", x0 - 4, 10], ["book", x0 + 4, 10], ["rune", x0, 9]]);
  }
  c.decoAll([["bookStack", 10, 25], ["bookStack", 10, 29], ["book", 9, 24], ["scroll", 9, 31], ["candles", 12, 25], ["candles", 12, 29], ["page", 12, 27], ["page", 8, 27], ["cushion", 7, 29], ["rug", 11, 26], ["rug", 11, 27], ["rug", 11, 28], ["rug", 9, 27], ["book", 6, 22], ["scroll", 7, 24], ["candle", 14, 22], ["bookStack", 16, 32], ["cobweb", 17, 34], ["cobweb", 6, 31], ["crest", 12, 20], ["banner", 8, 21], ["banner", 16, 20], ["ritualBowl", 16, 26]]);
  c.scatterDeco(["smallCrystal", "shard", "smallCrystal", "spark"], { region: (x, y) => dist(x, y, DOME.cx, DOME.cy) < 7.2, count: 22, spacing: 1.8, allowOn: on("crysA", "crysB", "crysC", "restored") });
  c.decoAll([["circle", 46, 29], ["floorRune", 44, 24], ["floorRune", 48, 24], ["herb", 42, 20], ["herb", 51, 30], ["bottle", 52, 21], ["bottle", 52, 24], ["candles", 42, 26], ["portalSparks", 52, 25], ["page", 45, 28], ["ritualBowl", 44, 22]]);
  c.scatterDeco(["fern", "moss", "herb"], { region: (x, y) => dist(x, y, DOME.cx, DOME.cy) < 7, count: 9, spacing: 2, allowOn: on("crysA", "crysB") });
  c.decoAll([["banner", 25, 37], ["banner", 33, 37], ["crest", 29, 37], ["incense", 28, 42], ["incense", 30, 42], ["moonSym", 29, 40], ["sunSym", 29, 43]]);
  c.decoAll([["circle", 12, 40], ["floorRune", 9, 40], ["floorRune", 15, 40], ["rune", 12, 38], ["rune", 12, 42], ["spark", 10, 39], ["spark", 14, 41]]);
  c.scatterDeco(["lily", "lotus", "lily", "reed"], { region: (x, y) => dist(x, y, 45, 40) < 5.5, count: 11, spacing: 1.7, allowOn: on("shallow", "grass") });
  c.scatterDeco(["flower", "wild", "tuft", "fern", "flower", "fairy"], { region: (x, y) => ((y >= 36 || y <= 3) && (x <= 21 || x >= 37)) || x <= 4 || x >= W - 5, count: 80, spacing: 1.5, allowOn: on("grass", "grassDeep", "moss") });
  c.scatterDeco(["wild", "tuft", "flower"], { region: (x, y) => dist(x, y, 29, 25.5) > 10 && y >= 16 && y <= 35 && (x <= 22 || x >= 36), count: 26, spacing: 1.6, allowOn: on("grass", "grassDeep", "moss") });

  // ------------------------------------------------------------------ lights
  const warm = "#ffcf8a", blue = "#a9c8ff", violet = "#b69aff", cyan = "#9ff0ff";
  c.light(29, 8.5, 7.4, "#cfe4ff", 0.9); c.light(29, 7, 3, "#ffe9b0", 0.55, { flicker: 0.05 });
  for (const [x, y] of [[25, 9], [33, 9]]) c.light(x, y, 2.6, cyan, 0.4);
  c.light(29, 25.5, 9, violet, 0.85); c.light(29, 25.5, 4, "#e6dcff", 0.55);
  for (const [x, y] of [[24, 20], [34, 20], [24, 31], [34, 31]]) c.light(x, y, 3, blue, 0.45);
  for (const [x, y] of [[22, 18], [36, 18], [22, 33], [36, 33], [26, 44], [32, 44], [27, 11], [31, 11]]) c.light(x, y, 2.4, warm, 0.5, { flicker: 0.08 });
  for (const cx of [12.5, W - 1 - 12.5]) c.light(cx, 9, 6.5, warm, 0.55, { flicker: 0.05 });
  c.light(12, 26, 7.5, warm, 0.62, { flicker: 0.06 });
  c.light(46.6, 25, 8.5, violet, 0.78); c.light(46.5, 23.5, 3, cyan, 0.5); c.light(43, 21, 3, "#d9a8ff", 0.4); c.light(50, 30, 3, "#d9a8ff", 0.4);
  c.light(29, 38.5, 4, warm, 0.55, { flicker: 0.06 }); c.light(29, 43, 4, warm, 0.45);
  c.light(12, 40, 6, blue, 0.5); c.light(45, 40, 5.5, "#9fd0ff", 0.5);
  for (const [x, y] of [[8, 37], [19, 43], [38, 38], [52, 42], [4, 30], [53, 14], [4, 14], [26, 15], [32, 15]]) c.light(x, y, 2.2, "#ffe0a0", 0.34, { flicker: 0.12 });

  const scene = {
    id: "fm26-01-academy-dusk",
    name: "Arcane魔法学院 — 黄昏",
    description: "Dusk over the academy: violet-blue sky, warm lamplight in the theatres and the library, a cold blaze in the Astromancer's Tower and a violet glow from the quad's great circle.",
    coreStyle: {
      theme: "core:scene-crystal-geometric", decorationDensity: 0,
      palette: { base: "#232846", secondary: "#3a3f6e", line: "#cfd2ff", accent: "#9f7dff", emissive: "#bfe0ff", outline: "#10122a", body: "#c8cde8", surface: "#e8ecff", trim: "#d9b25c", metal: "#d9b25c", fabric: "#6a4fa0", detail: "#8f98c8", light: "#e8f0ff", leaf: "#4a7a5a", stem: "#3a4a3a" }
    },
    lighting: { ambientColor: "#26204a", ambientIntensity: 0.58 },
    fog: { mode: "low-ground", color: "#8a7dd8", opacity: 0.1, speed: 0.02, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#8a7dff", strength: 0.06 }, { type: "light-bloom", strength: 0.4, blur: 1.4 }, { type: "vignette", strength: 0.3 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["hub", "ring", "symmetry"],
    densityClass: "medium-structured",
    themeStatement: "黄昏の魔法学院。南の門楼（二つの円塔）から一本の青銅の軸線が円形の中庭に入り、床の三重の儀式環を渡って北の星見の塔へ続く。西は半円アプスの書庫、東は結晶のドーム温室、北の両翼は半円形の階段教室、南の芝には決闘場と池が左右に並ぶ。",
    primaryLandmark: { description: "星見の塔（円形の壁塔と二つの控え塔）。内部の天球儀と星図の床、塔頂の最も強い冷光が軸線の終点に立つ", cells: [[29, 7], [29, 8]], viewOnly: false },
    anchors: {
      entry: { x: 29, y: 44, passableRequired: true, note: "南の庭先、門楼の外" },
      primaryLandmarkAccess: { x: 29, y: 12, passableRequired: true, note: "星見の塔の入口の内側、天球儀の手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "quadCircle", ...nearFree(c, 29, 27), note: "中庭の大儀式円の中心" },
        { id: "library", ...nearFree(c, 6, 27), note: "西の書庫のアプスの奥" },
        { id: "conservatory", ...nearFree(c, 52, 27), note: "東の結晶ドームの奥（転送枠）" },
        { id: "gatehouse", ...nearFree(c, 29, 38), note: "門楼の通路" },
        { id: "duelGreen", ...nearFree(c, 12, 40), note: "決闘場の円" },
        { id: "lilyPond", ...nearFree(c, 45, 38), note: "東の池のほとり" },
        { id: "lectureWest", ...nearFree(c, 12, 11), note: "西の階段教室の演壇" },
        { id: "lectureEast", ...nearFree(c, 45, 11), note: "東の階段教室の演壇" }
      ],
      activityZones: [{ id: "quad", ...nearFree(c, 29, 22) }],
      quietZones: [{ id: "westLawn", ...nearFree(c, 6, 40) }, { id: "eastGarden", ...nearFree(c, 51, 40) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "quadCircle"], ["quadCircle", "library"], ["quadCircle", "conservatory"], ["entry", "gatehouse"], ["entry", "duelGreen"], ["entry", "lilyPond"], ["quadCircle", "lectureWest"], ["quadCircle", "lectureEast"]],
    protectedRoutes: [
      { id: "grand-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.axis, minWidth: 2, purpose: "門楼から中庭を渡って星見の塔へ至る軸線" },
      { id: "library-walk", from: "quadCircle", to: "library", waypoints: [[29, 27], [6, 27]], minWidth: 2, purpose: "中庭から西の書庫のアプスへ" },
      { id: "conservatory-walk", from: "quadCircle", to: "conservatory", waypoints: [[29, 27], [52, 27]], minWidth: 2, purpose: "中庭から東の結晶ドームの奥へ" }
    ],
    visualSelfQa: qa([
      "軸線の終点に唯一の円形壁塔（二つの控え塔付き）を置き、塔内に天球儀と星図の床、最も強い冷光（半径7.4）を重ねる。周囲は広い中庭の余白で、representativeで主役として読める。",
      "円形の中庭と儀式円、半円アプスの書庫と書架、結晶のドーム温室、半円形の階段教室、二つの円塔の門楼。星見台素材と青銅象嵌で魔法学院として読める。",
      "青銅の軸線が門楼から塔まで一直線で、床の青銅線が書庫と温室へ分岐する。主要経路上にブロッキングは置かない。",
      "本と巻物は書庫と教室、結晶と薬草と転送枠は温室、旗と紋章は門と塔、ルーンは儀式円に限定。意味のない散布は芝の草花のみ。",
      "書庫は密、中庭は余白、温室は結晶が点在、芝は疎。軸線の周りに呼吸域を残す（medium-structured）。",
      "遮蔽は壁、書架、柱、結晶、像、木々、深い水のみ。浅い池は歩ける。overlayとscreenshotに意味論ズレなし。",
      "紫青の黄昏、円環の儀式床、円形塔と円弧の建物という構図で、他マップの月光軸線・炎・氷とは光と形が異なる。",
      "hub（円形の中庭と四翼）+ ring（三重の儀式環）+ symmetry（東西の左右対称。用途は書庫/温室で非対称）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function academySource() {
  const { s, scene, review } = designAcademy();
  return finish(s, {
    canonicalId: "FM26-01", id: "fm26-01", name: "Arcane魔法学院",
    description: "黄昏の魔法学院。南の円塔の門楼から青銅の軸線が円形の中庭の儀式円を渡り、北の星見の塔へ続く。西の半円アプスの書庫と東の結晶ドーム、北の半円形の階段教室、南の決闘場と池が並ぶ。",
    tags: [...PACK_TAGS, "arcane", "academy", "hub", "ring", "symmetry"],
    visualScene: scene.id, audioScene: "fantasy-arcane:audio-mage-academy", scene, review
  });
}
