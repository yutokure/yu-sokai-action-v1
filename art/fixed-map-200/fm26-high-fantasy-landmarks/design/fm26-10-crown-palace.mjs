// FM26-10 Crown黄金王宮 — a golden palace on one grand axis, with a coronation rotunda at its heart.
//
// Spatial grammar: axis + bilateral symmetry + layered rooms. The visitor crosses a formal
// forecourt garden (hedge parterres, gold fountains, statues), climbs the terrace stair,
// passes the facade portal into the Grand Hall (two colonnades, a red carpet), enters the
// Coronation Rotunda — twelve gold columns round a dais with the crown on its altar — and
// continues north to the Throne Room, whose golden throne sits on a stepped dais with a
// private garden behind it. Two side corridors link three wings on each side: Library,
// Apartments and Banquet Hall (west); Treasury, Orangery and Armoury (east).
// Densest ornament of the pack, warm gold on ivory and red.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 58, H = 62, AXIS = 29;
const mx = x => W - 1 - x;
const ROT = { cx: 29, cy: 28.5, r: 9.6 };

export function designCrownPalace() {
  const s = studio({ width: W, height: H, seed: 2610 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("ivA", "crown", "floor-16"); s.floor("ivB", "crown", "floor-17"); s.floor("ivC", "crown", "floor-18"); s.floor("ivD", "crown", "floor-19"); s.floor("tan", "crown", "floor-20"); s.floor("tanFlag", "crown", "floor-21"); s.floor("tanMottle", "crown", "floor-22");
  s.floor("grayA", "crown", "floor-12"); s.floor("grayB", "crown", "floor-13"); s.floor("redBrick", "crown", "floor-09"); s.floor("earth", "crown", "floor-00"); s.floor("stoneB", "crown", "floor-05");
  s.floor("carpet", "std", "surface-brick", tint("#c03040", { hsv: { hue: 0, saturation: 1.25, value: 0.85 } })); s.floor("carpetEdge", "std", "surface-brick", tint("#e0b050", { hsv: { hue: 0, saturation: 1.1, value: 1.0 } }));
  s.floor("gold", "std", "surface-sand", tint("#ffd050", { hsv: { hue: 0, saturation: 1.1, value: 1.05 } })); s.floor("goldDeep", "std", "surface-sand", tint("#e0a830", { hsv: { hue: 0, saturation: 1.1, value: 0.9 } }));
  s.floor("polished", "std", "surface-polished-stone", tint("#fff2d8")); s.floor("wood", "std", "surface-wood-floor", hsv(0.9, 0.9));
  s.floor("gravel", "std", "surface-gravel", tint("#e8d8a0", { hsv: { hue: 0, saturation: 0.7, value: 1.0 } })); s.floor("cobble", "std", "surface-cobblestone", tint("#e8dcc0")); s.floor("grass", "std", "surface-grass", hsv(0.9, 0.85)); s.floor("grassDeep", "std", "surface-grass", hsv(0.85, 0.68)); s.floor("moss", "std", "surface-moss", hsv(0.85, 0.72));
  s.floor("water", "std", "surface-shallow-water", tint("#9fe0e8", { hsv: { hue: 0, saturation: 0.7, value: 1.0 } }));
  s.wall("wMain", "crown", "wall-09"); s.wall("wBand", "crown", "wall-10"); s.wall("wGold", "crown", "wall-14"); s.wall("wGate", "crown", "wall-12"); s.wall("wGate2", "crown", "wall-13"); s.wall("wBrick", "crown", "wall-06"); s.wall("wBound", "crown", "wall-15"); s.wall("wStone", "crown", "wall-11");
  s.wall("hedge", "std", "surface-dense-forest-as-wall", hsv(0.95, 0.85)); s.wall("hedgeB", "std", "surface-dense-forest-as-wall", hsv(0.9, 0.7)); s.wall("deepWater", "std", "surface-deep-water-as-wall", tint("#5ab0c0"));

  const goldPal = { body: "#f0d070", surface: "#fff0b0", trim: "#c08020", metal: "#f0c040", fabric: "#c03040", emissive: "#fff0a0" };
  const ivory = { body: "#f4ecd8", surface: "#fffaf0", trim: "#c8a050", metal: "#d8b860", fabric: "#a02838" };
  objs(s, [
    ["column", "stone-column", { appearance: palette(goldPal) }], ["columnIvory", "stone-column", { appearance: palette(ivory) }],
    ["throne", "throne", { appearance: palette({ body: "#f4d460", surface: "#fff0a0", trim: "#a06010", metal: "#e8b030", fabric: "#c02838", emissive: "#fff0a0" }) }],
    ["crownAltar", "altar", { appearance: palette(goldPal), attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }, { slot: "top-small", asset: "core:decor-crest-plaque" }] }],
    ["knight", "knight-statue", { appearance: palette(ivory) }], ["knightGold", "knight-statue", { appearance: palette(goldPal) }], ["guardian", "guardian-statue", { appearance: palette(ivory) }], ["armor", "armor-stand", { appearance: palette(goldPal) }], ["rack", "weapon-rack"],
    ["banquet", "banquet-table"], ["longTable", "long-table", { attachments: [{ slot: "surface", asset: "core:decor-dish-set" }] }], ["roundTable", "round-table"], ["chair", "chair"], ["bench", "bench"], ["bookshelf", "bookshelf"], ["cupboard", "cupboard"], ["wardrobe", "wardrobe"], ["bed", "bed"], ["hearth", "hearth"],
    ["fountain", "mana-fountain", { appearance: palette({ body: "#f4e8c0", surface: "#fffaf0", trim: "#e8b840", metal: "#f0c040", emissive: "#c8f0ff" }) }], ["lantern", "stone-lantern", { appearance: palette(ivory) }], ["hedge", "hedge-block"], ["tree", "broadleaf-tree", { appearance: palette({ body: "#5a8a50", leaf: "#6aaa58", stem: "#5a4030" }) }],
    ["willow", "willow-tree"], ["bonsai", "bonsai-pedestal"], ["globe", "celestial-globe", { appearance: palette(goldPal) }], ["crystal", "crystal-cluster", { appearance: palette({ body: "#ffe080", surface: "#fff8d0", trim: "#c89020", emissive: "#fff0a0" }) }],
    ["pedestal", "spellbook-pedestal"], ["crate", "crate-stack"], ["barrel", "barrel-stack"], ["portcullis", "portcullis-section"], ["standing", "standing-stone"], ["gargoyle", "gargoyle-statue", { appearance: palette(ivory) }], ["bell", "temple-bell", { appearance: palette(goldPal) }]
  ]);
  decos(s, [
    ["banner", "banner"], ["tapestry", "tapestry"], ["crest", "crest-plaque"], ["shield", "shield-display"], ["crossed", "crossed-weapons"], ["hangLantern", "hanging-lantern"], ["candles", "candle-cluster"], ["candle", "candle"], ["brazier", "brazier-flame"], ["incense", "incense-burner"], ["offering", "offering-tray"],
    ["rug", "rug"], ["cushion", "cushion"], ["blanket", "blanket"], ["dish", "dish-set"], ["cup", "cup"], ["bottle", "bottle"], ["fruit", "fruit-display"], ["bread", "bread-tray"], ["basket", "basket"], ["coin", "coin-pile"], ["scale", "weighing-scale"], ["fabric", "fabric-roll"], ["loom", "loom-cloth"], ["pottery", "pottery-set"],
    ["book", "book"], ["bookStack", "book-stack"], ["scroll", "scroll"], ["starMap", "star-map"], ["sunSym", "sun-symbol"], ["moonSym", "moon-symbol"], ["circle", "magic-circle"], ["floorRune", "floor-rune"], ["constellation", "constellation-mark"], ["spark", "mana-spark"], ["stardust", "stardust"], ["smallCrystal", "small-crystal"],
    ["flower", "flower"], ["rose", "rose"], ["tulip", "tulip"], ["daisy", "daisy"], ["sunflower", "sunflower"], ["wild", "wildflower-cluster"], ["tuft", "grass-tuft"], ["fern", "fern"], ["lily", "lily-pad"], ["lotus", "lotus"], ["waterLily", "water-lily"], ["reed", "reed-clump"], ["herb", "potted-herb"], ["pottedPlant", "potted-plant"], ["bonsaiS", "small-bonsai"], ["flowerbed", "flowerbed-border"], ["bush", "small-bush"], ["pebbles", "pebble-cluster"],
    ["smith", "smith-tools"], ["weaponMisc", "tool-set"], ["cobweb", "cobweb"], ["feather", "feather-scatter"], ["knot", "knot-charm"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("wBound");
  const room = (x0, y0, x1, y1, floor, wall = "wMain") => c.room(x0, y0, x1, y1, floor, wall);
  const mirrorRect = (x0, y0, x1, y1, name) => { c.rect(x0, y0, x1, y1, name); c.rect(mx(x1), y0, mx(x0), y1, name); };
  const varied = (a, b, scale = 2.4, cut = 0.62) => (x, y) => (c.noise(x, y, scale, 1) > cut ? b : a);
  // Forecourt garden (y 53..59) inside hedges.
  c.rect(6, 53, 51, 59, "wMain"); c.rect(7, 54, 50, 59, "gravel");
  c.paint((x, y) => x >= 7 && x <= 50 && y >= 54 && y <= 59, (x, y) => (c.noise(x, y, 2.4, 1) > 0.7 ? "cobble" : "gravel"));
  c.rect(26, 53, 31, 59, "cobble"); c.rect(27, 53, 30, 59, "polished");
  // Parterres: four lawn beds with hedge borders and a gold fountain in each outer one.
  for (const [x0, x1] of [[9, 23], [34, 48]]) { c.rect(x0, 55, x1, 58, "grass"); c.blend((x, y) => x >= x0 && x <= x1 && y >= 55 && y <= 58, ["grass", "grassDeep", "moss"], { scale: 3, seed: x0, thresholds: [0.6, 0.85] }); }
  c.rect(24, 56, 25, 58, "cobble"); c.rect(32, 56, 33, 58, "cobble");
  // Terrace and stair (y 48..52).
  c.rect(6, 48, 51, 52, "wMain"); c.rect(7, 49, 50, 52, "polished");
  c.paint((x, y) => x >= 7 && x <= 50 && y >= 49 && y <= 52, (x, y) => (c.noise(x, y, 2.2, 1) > 0.6 ? "tanFlag" : "polished"));
  c.paint((x, y) => x >= 22 && x <= 35 && y >= 50 && y <= 52, (x, y) => (y % 2 ? "ivB" : "ivD"));
  c.rect(27, 49, 30, 52, "carpet");
  // Palace body: facade wall y 47..48 with a six-wide portal and two side doors.
  c.rect(3, 47, 54, 48, "wGate"); c.rect(26, 47, 31, 48, "ivA"); c.rect(15, 47, 16, 48, "tanFlag"); c.rect(mx(16), 47, mx(15), 48, "tanFlag");
  // Grand Hall (central block x 17..41, y 39..46).
  room(17, 39, 41, 46, "ivA", "wMain");
  c.paint((x, y) => x >= 18 && x <= 40 && y >= 40 && y <= 45, (x, y) => { const n = c.noise(x, y, 2.4, 1); return n > 0.7 ? "ivD" : n > 0.4 ? "ivB" : "ivA"; });
  c.rect(26, 47, 31, 47, "ivA"); c.rect(27, 40, 30, 46, "carpet"); c.rect(26, 40, 26, 46, "carpetEdge"); c.rect(31, 40, 31, 46, "carpetEdge");
  c.rect(27, 38, 30, 39, "carpet");
  // Coronation Rotunda.
  const RD = (x, y) => dist(x, y, ROT.cx, ROT.cy);
  c.disc(ROT.cx, ROT.cy, ROT.r, "wGold");
  c.disc(ROT.cx, ROT.cy, ROT.r - 1.2, (x, y) => (RD(x, y) > 6.8 ? "gold" : RD(x, y) > 3.8 ? ((Math.floor(Math.atan2(y + 0.5 - ROT.cy, x + 0.5 - ROT.cx) / (Math.PI / 6)) + 12) % 2 ? "ivC" : "ivA") : "tanMottle"));
  c.disc(ROT.cx, ROT.cy, 3.9, "gold"); c.disc(ROT.cx, ROT.cy, 2.6, "goldDeep"); c.disc(ROT.cx, ROT.cy, 1.2, "carpetEdge");
  c.paint((x, y) => RD(x, y) <= 6.9 && RD(x, y) > 6.4, "goldDeep");
  c.rect(27, 37, 30, 38, "carpet"); // south door
  c.rect(27, 19, 30, 20, "carpet"); // north door
  // Rotunda's W/E doors and galleries to the side corridors (y 27..29).
  c.rect(16, 27, 20, 29, "polished"); c.rect(mx(20), 27, mx(16), 29, "polished");
  // Filler masonry between the central block and corridors already wall. Throne Room (y 7..18).
  room(17, 6, 41, 18, "ivA", "wMain");
  c.paint((x, y) => x >= 18 && x <= 40 && y >= 7 && y <= 17, (x, y) => { const n = c.noise(x, y, 2.4, 1); return n > 0.7 ? "ivD" : n > 0.4 ? "ivB" : "ivA"; });
  c.rect(27, 10, 30, 19, "carpet"); c.rect(26, 10, 26, 19, "carpetEdge"); c.rect(31, 10, 31, 19, "carpetEdge");
  // The dais: five steps in alternating gold and ivory, then a platform.
  for (let k = 0; k < 4; k++) c.rect(21 + k, 7 + k, mx(21 + k), 7 + k, k % 2 ? "goldDeep" : "gold");
  c.rect(24, 7, 33, 9, "gold"); c.rect(26, 7, 31, 8, "carpet"); c.rect(24, 10, 33, 10, "goldDeep"); c.rect(27, 10, 30, 10, "carpet");
  c.rect(22, 11, 35, 11, "goldDeep"); c.rect(27, 11, 30, 11, "carpet");
  // Rear garden (y 2..5): a pond between flower beds, hedged.
  c.rect(15, 2, 43, 5, "hedgeB"); c.rect(16, 3, 42, 5, "grass"); c.blend((x, y) => x >= 16 && x <= 42 && y >= 3 && y <= 5, ["grass", "grassDeep", "moss"], { scale: 3, seed: 91, thresholds: [0.5, 0.8] });
  c.ellipse(29, 4, 5.2, 1.5, "water"); c.rect(26, 5, 31, 5, "cobble");
  // Side corridors (x 15..16 and 42..43) from the garden to the terrace.
  mirrorRect(15, 5, 16, 47, "tanFlag");
  c.paint((x, y) => ((x >= 15 && x <= 16) || (x >= 41 && x <= 42)) && y >= 6 && y <= 46 && c.isFloorAt(x, y), (x, y) => (c.noise(x, y, 2.2, 1) > 0.55 ? "tan" : "tanFlag"));
  // Side wings (rooms of x 3..13) with doors onto the corridors.
  const wings = [["library", 7, 21, "wood"], ["apartments", 23, 32, "ivD"], ["banquet", 34, 46, "tanMottle"]];
  for (const [name, y0, y1, fl] of wings) { room(3, y0, 13, y1, fl, "wBand"); room(mx(13), y0, mx(3), y1, name === "library" ? "gold" : name === "apartments" ? "grass" : "grayB", "wBand"); }
  // The corridor doors: x 14 on the west, x 43 on the east.
  for (const y of [14, 15, 27, 28, 40, 41]) { c.set(14, y, "tanFlag"); c.set(43, y, "tanFlag"); }
  // Hall doors W/E (x 17 and x 41, y 42..43) and the rotunda galleries cut through the filler wall.
  for (const y of [42, 43]) { c.set(17, y, "tanFlag"); c.set(41, y, "tanFlag"); }
  // Orangery (east middle wing) gets a pond; west apartments become carpeted.
  c.rect(4, 24, 12, 31, "ivD"); c.rect(5, 25, 11, 30, "carpetEdge"); c.rect(6, 26, 10, 29, "carpet");
  c.ellipse(mx(8) + 0.5, 28, 2.8, 1.8, "water");
  // Hedge walls tie the forecourt to the terrace.
  c.seal("wBound");
  // Re-assert the portal and the entry.
  c.rect(26, 47, 31, 48, "ivA"); c.rect(27, 47, 30, 48, "carpet"); c.rect(27, 53, 30, 59, "polished");

  // ---------------------------------------------------------------- reserves
  const routes = { axis: [[28, 59], [28, 32]] };
  c.reservePath(routes.axis, 1);
  c.reserveRect(27, 32, 30, 59); c.reserveRect(27, 10, 30, 24);
  c.reserveRect(15, 5, 16, 47); c.reserveRect(41, 5, 42, 47); c.reserveRect(16, 27, 20, 29); c.reserveRect(38, 27, 42, 29);
  c.reserveRect(14, 14, 14, 15); c.reserveRect(43, 14, 43, 15); c.reserveRect(14, 27, 14, 28); c.reserveRect(43, 27, 43, 28); c.reserveRect(14, 40, 14, 41); c.reserveRect(43, 40, 43, 41); c.reserveRect(17, 42, 18, 43); c.reserveRect(40, 42, 41, 43);

  // ----------------------------------------------------------------- objects
  // Coronation Rotunda: the crown altar on the dais, twelve columns, lanterns and statues.
  c.putAll([["crownAltar", 29, 28]]);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + Math.PI / 12; c.put("column", Math.round(ROT.cx + Math.cos(a) * 6.2 - 0.5), Math.round(ROT.cy + Math.sin(a) * 6.2 - 0.5)); }
  soft(c, [["knightGold", 26, 27], ["knightGold", 32, 27], ["knightGold", 26, 30], ["knightGold", 32, 30], ["lantern", 24, 24], ["lantern", 34, 24], ["lantern", 24, 33], ["lantern", 34, 33], ["guardian", 25, 21], ["guardian", 33, 21], ["guardian", 25, 36], ["guardian", 33, 36]]);
  // Throne Room: the golden throne, guards, two colonnades.
  c.putAll([["throne", 28, 7]]);
  soft(c, [["knightGold", 25, 8], ["knightGold", 32, 8], ["armor", 22, 9], ["armor", 35, 9], ["lantern", 24, 11], ["lantern", 33, 11]]);
  for (const y of [12, 14, 16]) for (const x of [21, 24, 33, 36]) c.put("columnIvory", x, y);
  soft(c, [["knight", 19, 10], ["knight", 38, 10], ["guardian", 19, 17], ["guardian", 38, 17], ["bonsai", 20, 7], ["bonsai", 37, 7]]);
  // Grand Hall: two colonnades of gold columns, statues in the corners, braziers as decoration.
  for (const y of [41, 43, 45]) for (const x of [21, 24, 33, 36]) c.put("column", x, y);
  soft(c, [["knight", 18, 40], ["knight", 39, 40], ["guardian", 18, 45], ["guardian", 39, 45], ["lantern", 22, 39], ["lantern", 35, 39]]);
  // Terrace and facade: statues and lanterns on the stair's flanks.
  soft(c, [["knightGold", 24, 49], ["knightGold", 33, 49], ["guardian", 21, 51], ["guardian", 36, 51], ["lantern", 22, 49], ["lantern", 35, 49], ["lantern", 12, 50], ["lantern", 45, 50], ["column", 24, 51], ["column", 33, 51], ["bell", 9, 50], ["bell", 48, 50]]);
  // Forecourt: hedge parterres, fountains, statues along the avenue, lanterns.
  for (const x of [9, 12, 15, 18, 21, 36, 39, 42, 45, 48]) for (const y of [55, 58]) c.put("hedge", x, y);
  for (const x of [9, 23, 34, 48]) for (const y of [56, 57]) c.put("hedge", x, y);
  soft(c, [["fountain", 16, 56], ["fountain", 41, 56], ["knight", 25, 54], ["knight", 32, 54], ["knight", 25, 58], ["knight", 32, 58], ["lantern", 26, 56], ["lantern", 31, 56], ["tree", 8, 54], ["tree", 49, 54], ["bonsai", 12, 57], ["bonsai", 45, 57], ["bonsai", 19, 57], ["bonsai", 38, 57]]);
  // Library (NW).
  for (let y = 8; y <= 20; y++) { if (y !== 14 && y !== 15) { c.put("bookshelf", 4, y); } }
  for (const x of [5, 6, 7, 8, 9, 10, 11, 12]) { c.put("bookshelf", x, 8); }
  soft(c, [["longTable", 7, 11], ["longTable", 7, 16], ["roundTable", 10, 13], ["chair", 9, 12], ["chair", 11, 12], ["globe", 5, 10], ["pedestal", 11, 19], ["pedestal", 7, 19], ["armor", 12, 9], ["lantern", 12, 20], ["bench", 6, 14]]);
  // Treasury (NE): cabinets, crystal "gems", armour on show.
  for (const y of [8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20]) c.put("cupboard", 53, y);
  soft(c, [["crystal", 47, 10], ["crystal", 50, 10], ["crystal", 47, 18], ["crystal", 50, 18], ["armor", 46, 13], ["armor", 46, 16], ["pedestal", 49, 14], ["pedestal", 49, 15], ["knightGold", 51, 9], ["knightGold", 51, 19], ["crate", 45, 8], ["crate", 45, 20], ["lantern", 44, 14]]);
  // Apartments (W middle): beds, wardrobes, hearth.
  soft(c, [["bed", 5, 24], ["bed", 7, 24], ["bed", 5, 30], ["bed", 7, 30], ["wardrobe", 12, 24], ["wardrobe", 12, 31], ["hearth", 9, 24], ["cupboard", 11, 24], ["roundTable", 11, 28], ["chair", 12, 28], ["chair", 10, 27]]);
  // Orangery (E middle): potted trees and benches around a pond.
  soft(c, [["tree", 46, 24], ["tree", 53, 24], ["tree", 46, 31], ["tree", 53, 31], ["bench", 49, 25], ["bench", 49, 31], ["willow", 51, 28], ["bonsai", 47, 27], ["bonsai", 47, 29], ["hedge", 45, 26], ["hedge", 45, 30], ["lantern", 54, 27]]);
  // Banquet Hall (SW): long tables in two rows with chairs; hearth and cupboards at the end.
  for (const y of [37, 40, 43]) { c.put("banquet", 6, y); c.put("banquet", 9, y); }
  soft(c, [["chair", 5, 38], ["chair", 8, 38], ["chair", 5, 41], ["chair", 8, 41], ["chair", 5, 44], ["chair", 8, 44], ["hearth", 12, 35], ["cupboard", 4, 35], ["cupboard", 5, 35], ["cupboard", 11, 45], ["cupboard", 12, 45], ["knight", 12, 38], ["lantern", 12, 44]]);
  // Armoury (SE): racks and armour stands.
  for (const y of [35, 38, 41, 44]) { c.put("rack", 55 - 3, y); c.put("rack", 55 - 5, y); }
  soft(c, [["armor", 46, 36], ["armor", 46, 40], ["armor", 46, 44], ["armor", 51, 36], ["armor", 51, 44], ["knightGold", 53, 36], ["knightGold", 53, 45], ["crate", 45, 35], ["barrel", 45, 45], ["lantern", 44, 40], ["longTable", 48, 41]]);
  // Rear garden: hedges, trees, bonsai, bench by the pond.
  soft(c, [["hedge", 17, 4], ["hedge", 18, 4], ["hedge", 40, 4], ["hedge", 41, 4], ["tree", 21, 3], ["tree", 37, 3], ["willow", 33, 3], ["bonsai", 24, 5], ["bonsai", 34, 5], ["bench", 24, 3], ["bench", 34, 4], ["lantern", 22, 5], ["lantern", 36, 5]]);
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "wStone" : "wBound"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // Rotunda: sun mosaic of runes, crests round the altar, gold sparks.
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; c.deco(k % 3 === 0 ? "sunSym" : k % 3 === 1 ? "floorRune" : "constellation", Math.round(ROT.cx + Math.cos(a) * 4.9 - 0.5), Math.round(ROT.cy + Math.sin(a) * 4.9 - 0.5)); }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + 0.26; c.deco(k % 2 ? "candles" : "incense", Math.round(ROT.cx + Math.cos(a) * 2.6 - 0.5), Math.round(ROT.cy + Math.sin(a) * 2.6 - 0.5)); }
  c.decoAll([["crest", 28, 27], ["offering", 30, 29], ["spark", 28, 29], ["stardust", 30, 27], ["banner", 22, 26], ["banner", 36, 26], ["banner", 22, 31], ["banner", 36, 31], ["circle", 28, 30]]);
  // Carpets as decoration rugs; crests and banners on every hall wall.
  c.decoAll([["crest", 28, 40], ["crest", 29, 40], ["banner", 19, 39], ["banner", 38, 39], ["tapestry", 22, 46], ["tapestry", 35, 46], ["tapestry", 26, 46], ["tapestry", 31, 46], ["candle", 19, 41], ["candle", 38, 41], ["brazier", 19, 44], ["brazier", 38, 44], ["hangLantern", 22, 42], ["hangLantern", 35, 42], ["hangLantern", 22, 44], ["hangLantern", 35, 44], ["sunSym", 28, 43], ["moonSym", 29, 43], ["crest", 28, 46]]);
  c.decoAll([["crest", 28, 9], ["crest", 29, 9], ["banner", 19, 7], ["banner", 38, 7], ["banner", 22, 12], ["banner", 35, 12], ["tapestry", 19, 13], ["tapestry", 38, 13], ["hangLantern", 22, 13], ["hangLantern", 35, 13], ["hangLantern", 22, 16], ["hangLantern", 35, 16], ["brazier", 25, 12], ["brazier", 32, 12], ["candles", 26, 9], ["candles", 31, 9], ["sunSym", 28, 12], ["sunSym", 29, 12], ["incense", 24, 8], ["incense", 33, 8], ["offering", 28, 10], ["spark", 28, 10], ["stardust", 26, 13], ["stardust", 31, 13], ["cobweb", 18, 17], ["crest", 28, 17]]);
  // Facade, stair, terrace: banners, braziers, flower beds along the parapet.
  c.decoAll([["banner", 25, 49], ["banner", 32, 49], ["brazier", 23, 50], ["brazier", 34, 50], ["crest", 28, 49], ["incense", 26, 51], ["incense", 31, 51], ["hangLantern", 24, 52], ["hangLantern", 33, 52]]);
  c.scatterDeco(["flowerbed", "pottedPlant", "herb", "flower", "tulip", "rose", "daisy"], { region: (x, y) => y >= 49 && y <= 52 && (x <= 21 || x >= 37), count: 24, spacing: 2, allowOn: on("polished", "tanFlag") });
  // Forecourt: beds of flowers, gold fountains' lilies, gravel pebbles.
  c.scatterDeco(["rose", "tulip", "daisy", "sunflower", "flower", "wild", "tuft", "fern", "flowerbed"], { region: (x, y) => y >= 55 && y <= 58 && (x <= 23 || x >= 34), count: 70, spacing: 1.3, allowOn: on("grass", "grassDeep", "moss") });
  c.scatterDeco(["lily", "lotus", "waterLily"], { region: (x, y) => dist(x, y, 16, 56) < 3 || dist(x, y, 41, 56) < 3, count: 0, spacing: 2, allowOn: on("water") });
  c.scatterDeco(["pebbles", "feather", "tuft"], { region: (x, y) => y >= 53 && y <= 59, count: 14, spacing: 2.4, allowOn: on("gravel", "cobble") });
  c.decoAll([["brazier", 26, 54], ["brazier", 31, 54], ["hangLantern", 27, 58], ["hangLantern", 30, 58]]);
  // Wings: each room's own small things.
  c.scatterDeco(["book", "bookStack", "scroll", "candle", "starMap", "cobweb"], { region: (x, y) => x >= 5 && x <= 12 && y >= 9 && y <= 20, count: 22, spacing: 1.7, allowOn: on("wood") });
  c.scatterDeco(["coin", "scale", "candles", "fabric", "smallCrystal", "crest"], { region: (x, y) => x >= 45 && x <= 52 && y >= 9 && y <= 19, count: 20, spacing: 1.7, allowOn: on("gold") });
  c.scatterDeco(["rug", "cushion", "blanket", "candle", "herb", "pottedPlant", "bottle"], { region: (x, y) => x >= 5 && x <= 11 && y >= 25 && y <= 31, count: 14, spacing: 1.8, allowOn: on("ivD", "carpetEdge", "carpet") });
  c.scatterDeco(["herb", "pottedPlant", "bonsaiS", "flower", "rose", "lily", "lotus", "tulip", "fern"], { region: (x, y) => x >= 45 && x <= 53 && y >= 24 && y <= 31, count: 28, spacing: 1.5, allowOn: on("grass", "water") });
  c.scatterDeco(["dish", "cup", "bottle", "fruit", "bread", "candles", "basket", "rug"], { region: (x, y) => x >= 4 && x <= 12 && y >= 35 && y <= 45, count: 26, spacing: 1.6, allowOn: on("tanMottle") });
  c.scatterDeco(["crossed", "shield", "weaponMisc", "smith", "banner", "candle"], { region: (x, y) => x >= 45 && x <= 53 && y >= 35 && y <= 45, count: 18, spacing: 1.8, allowOn: on("grayB") });
  // Side aisles of the hall and the throne room: potted plants, candles, hanging lanterns, tapestries on the walls.
  c.scatterDeco(["pottedPlant", "candle", "bonsaiS", "herb", "candles"], { region: (x, y) => ((y >= 40 && y <= 45) || (y >= 7 && y <= 17)) && ((x >= 18 && x <= 25) || (x >= 33 && x <= 40)), count: 30, spacing: 2.2, allowOn: on("ivA", "ivB", "ivC", "ivD") });
  c.scatterDeco(["tapestry", "banner", "crest", "shield", "crossed"], { region: (x, y) => (y === 40 || y === 7 || y === 17 || y === 45) && ((x >= 18 && x <= 25) || (x >= 33 && x <= 40)), count: 18, spacing: 2.4, allowOn: on("ivA", "ivB", "ivC", "ivD") });
  c.scatterDeco(["sunSym", "floorRune", "constellation", "spark", "stardust"], { region: (x, y) => dist(x, y, ROT.cx, ROT.cy) > 6.6 && dist(x, y, ROT.cx, ROT.cy) < 8.4, count: 14, spacing: 1.9, allowOn: on("gold", "goldDeep") });
  c.scatterDeco(["cushion", "rug", "candle", "book"], { region: (x, y) => x >= 4 && x <= 12 && y >= 7 && y <= 21, count: 8, spacing: 2.4, allowOn: on("wood") });
  // Corridors and the rear garden.
  c.scatterDeco(["candle", "banner", "crest", "hangLantern", "flowerbed"], { region: (x, y) => ((x >= 15 && x <= 16) || (x >= 41 && x <= 42)) && y >= 7 && y <= 46, count: 22, spacing: 3, allowOn: on("tan", "tanFlag") });
  c.scatterDeco(["rose", "tulip", "daisy", "lily", "lotus", "reed", "flower", "wild", "fern", "tuft"], { region: (x, y) => y >= 3 && y <= 5, count: 36, spacing: 1.4, allowOn: on("grass", "grassDeep", "moss", "water") });

  // ------------------------------------------------------------------ lights
  const gold = "#ffd890", warm = "#ffc070", white = "#fff4d8", rose = "#ffb0a0", green = "#d8ffb8";
  c.light(29, 28.5, 10, gold, 0.95); c.light(29, 28.5, 4, white, 0.8, { flicker: 0.04 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + Math.PI / 12; c.light(29 + Math.cos(a) * 6.2, 28.5 + Math.sin(a) * 6.2, 2.4, warm, 0.34, { flicker: 0.06 }); }
  c.light(28.5, 8, 7, gold, 0.9); c.light(28.5, 6.5, 3, white, 0.6); for (const [x, y] of [[22, 12], [35, 12], [22, 16], [35, 16], [25, 9], [32, 9]]) c.light(x, y, 3.2, warm, 0.45, { flicker: 0.06 });
  for (const [x, y] of [[22, 42], [35, 42], [22, 44], [35, 44], [28, 41], [29, 45]]) c.light(x, y, 3.4, warm, 0.45, { flicker: 0.06 });
  c.light(29, 43, 8, gold, 0.5);
  c.light(29, 50, 7, gold, 0.65); c.light(29, 56, 9, white, 0.75); for (const [x, y] of [[16, 56], [41, 56]]) c.light(x, y, 4, "#bfe8ff", 0.5);
  for (const [x, y] of [[24, 49], [33, 49], [22, 49], [35, 49], [12, 50], [45, 50], [26, 56], [31, 56]]) c.light(x, y, 2.6, warm, 0.45, { flicker: 0.08 });
  c.light(8, 14, 6, warm, 0.55, { flicker: 0.05 }); c.light(49, 14, 6, gold, 0.6); c.light(8, 28, 5.5, rose, 0.5, { flicker: 0.06 }); c.light(50, 28, 6, green, 0.6); c.light(8, 40, 6.5, warm, 0.62, { flicker: 0.08 }); c.light(50, 40, 6, warm, 0.52);
  for (const y of [9, 20, 34, 45]) { c.light(15.5, y, 3, warm, 0.34); c.light(42.5, y, 3, warm, 0.34); }
  c.light(29, 4, 7, green, 0.5); c.light(29, 4, 3, "#cfeaff", 0.45);

  const scene = {
    id: "fm26-10-gold-afternoon",
    name: "Crown黄金王宮 — 黄金の午後",
    description: "Warm late afternoon in a golden palace: ivory floors, red carpets, gold flaring from the rotunda dome and the throne dais, cool blue only in the fountains and the pond.",
    coreStyle: {
      theme: "core:scene-medieval-castle", decorationDensity: 0,
      palette: { base: "#5a4630", secondary: "#8a6a40", line: "#fff0b0", accent: "#ffcc50", emissive: "#fff0a0", outline: "#2a1e12", body: "#f0d070", surface: "#fff0b0", trim: "#c08020", metal: "#f0c040", fabric: "#c03040", detail: "#a08850", light: "#fff4d0", leaf: "#6aaa58", stem: "#5a4030" }
    },
    lighting: { ambientColor: "#3e2f20", ambientIntensity: 0.6 },
    fog: { mode: "low-ground", color: "#ffe0a0", opacity: 0.08, speed: 0.02, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ffd070", strength: 0.1 }, { type: "light-bloom", strength: 0.5, blur: 1.7 }, { type: "vignette", strength: 0.28 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "layered"],
    densityClass: "dense-ornate",
    themeStatement: "一本の大軸線に並ぶ黄金の王宮。南の前庭の庭園（生垣の花壇と金の噴水）から階段を昇り、大広間の赤い絨毯を進むと、十二本の金の円柱に囲まれた戴冠のロタンダの壇上に王冠の祭壇が輝く。さらに北に黄金の玉座の間とその奥の庭。左右の二本の回廊が、書庫・居室・宴会場、宝物庫・温室・武器庫の六つの翼を結ぶ。",
    primaryLandmark: { description: "戴冠のロタンダ：十二本の金の円柱に囲まれた壇上の王冠の祭壇。画面で最も強い黄金の光（半径10、0.95）を放ち、軸線の中心に立つ。黄金の玉座は軸線の奥の副ランドマーク", cells: [[29, 28]], viewOnly: false },
    anchors: {
      entry: { x: 28, y: 59, passableRequired: true, note: "南の前庭の入口" },
      primaryLandmarkAccess: { x: 28, y: 32, passableRequired: true, note: "ロタンダの南の入口、祭壇の手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "forecourt", ...nearFree(c, 28, 56), note: "前庭の噴水の通り" },
        { id: "portal", ...nearFree(c, 28, 48), note: "正面の大扉" },
        { id: "grandHall", ...nearFree(c, 28, 43), note: "大広間の赤い絨毯" },
        { id: "throne", ...nearFree(c, 28, 10), note: "黄金の玉座の壇の前" },
        { id: "library", ...nearFree(c, 8, 14), note: "北西の書庫" },
        { id: "treasury", ...nearFree(c, 49, 14), note: "北東の宝物庫" },
        { id: "apartments", ...nearFree(c, 8, 28), note: "西の居室" },
        { id: "orangery", ...nearFree(c, 49, 28), note: "東の温室の池" },
        { id: "banquet", ...nearFree(c, 7, 41), note: "南西の宴会場" },
        { id: "armoury", ...nearFree(c, 49, 40), note: "南東の武器庫" },
        { id: "rearGarden", ...nearFree(c, 29, 5), note: "玉座の間の奥の庭" }
      ],
      activityZones: [{ id: "hall", ...nearFree(c, 22, 44) }],
      quietZones: [{ id: "garden", ...nearFree(c, 22, 4) }, { id: "westCorridor", ...nearFree(c, 15, 30) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "forecourt"], ["entry", "portal"], ["entry", "grandHall"], ["primaryLandmarkAccess", "throne"], ["entry", "library"], ["entry", "treasury"], ["entry", "apartments"], ["entry", "orangery"], ["entry", "banquet"], ["entry", "armoury"], ["throne", "rearGarden"]],
    protectedRoutes: [
      { id: "grand-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: [[28, 59], [28, 32]], minWidth: 2, purpose: "前庭から階段、正面の大扉、大広間の赤い絨毯を通ってロタンダへ" }
    ],
    visualSelfQa: qa([
      "軸線の中心に十二本の金の円柱で囲んだ壇と王冠の祭壇を置き、画面で最も強い黄金の光を重ねる。周囲は床の太陽紋の余白で、representativeで主役として読める。",
      "生垣の花壇と金の噴水、階段、大扉、赤い絨毯の大広間、金の円柱、玉座の壇、六つの翼。黄金の王宮として読める。",
      "赤い絨毯が前庭から玉座まで一本で続き、金の縁取りで行き先を示す。絨毯上にブロッキングは置かない。",
      "本と地球儀は書庫、宝石と金貨は宝物庫、寝台は居室、食卓は宴会場、武器棚は武器庫、花と池は前庭と温室と庭に限定。",
      "最も装飾の密な宮殿。ただし軸線と廊下を空け、部屋ごとに内容を変えるので密度は読み取れる（dense-ornate）。",
      "遮蔽は壁、柱、像、家具、生垣、木のみ。浅い池は歩ける。扉の前の二マスは空ける。",
      "金・象牙・赤の暖色。軸線と円ドームの組み合わせで、天空神殿（淡色の開放）、炎の宮殿（暗色の溶岩）とは光と密度が異なる。",
      "axis（前庭から玉座）+ symmetry（左右対称の六つの翼）+ layered（前庭、階段、大広間、ロタンダ、玉座の間、奥庭）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function crownPalaceSource() {
  const { s, scene, review } = designCrownPalace();
  return finish(s, {
    canonicalId: "FM26-10", id: "fm26-10", name: "Crown黄金王宮",
    description: "一本の大軸線に並ぶ黄金の王宮。生垣の前庭から階段と赤い絨毯の大広間を進むと、十二本の金の円柱に囲まれた戴冠のロタンダで王冠が輝き、さらに北に黄金の玉座の間がある。",
    tags: [...PACK_TAGS, "crown", "palace", "axis", "symmetry", "layered"],
    visualScene: scene.id, audioScene: "fantasy-crown:audio-throne-forecourt", scene, review
  });
}
