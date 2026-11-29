// FM17-04 砂岩宮殿 — a rose-red sandstone palace climbed along a single axis.
//
// Five courts in a row, each smaller, brighter and more private than the last: the
// sun-baked outer court between guard barracks, the drum-house gate, the walled
// water garden (a char-bagh: four green quarters cut by a cross of turquoise canals
// around an octagonal pool — where the game spawns), the white marble stair, and
// at the head of the axis the audience hall — two files of pillars on white marble,
// a red carpet running to a golden dais, and on it the throne (the Primary Landmark) set against
// a lapis-and-gold panel with a white halo, guarded by two statues and framed by two turquoise pillars. The rose
// sandstone of the walls gives way to white marble and gold as the axis rises.
// Axis + Symmetry + Layered; the whole palace is mirrored about its centre line.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, dome, makeScene, minaret, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 57, H = 80, AX = 28;
const mx = x => W - 1 - x;

export function designPalace() {
  const c = new Canvas({ width: W, height: H, seed: 1704 });
  desertKit(c);
  // paint the west half, then mirror it so the palace is exactly symmetrical
  const mirror = () => { for (let y = 0; y < H; y++) for (let x = 0; x < AX; x++) c.terrain[y * W + mx(x)] = c.terrain[y * W + x]; };
  // an object placed at x and (for symmetric pieces) its mirror image; `w` is its footprint width
  const pair = (name, x, y, w = 1) => { c.put(name, x, y); if (mx(x) - (w - 1) !== x) c.put(name, mx(x) - (w - 1), y); };

  // ================================================================ terrain
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 7, 3) > 0.56, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y, 6, 2) > 0.68, "sandRose");
  c.paint((x, y) => (y >= 72 || x <= 2 || x >= 54) && c.noise(x, y, 4, 3) > 0.46, "duneMid");
  c.paint((x, y) => (y >= 72 || x <= 2 || x >= 54) && c.isWall(c.get(x, y)) && c.noise(x + 9, y, 3, 2) > 0.62, "duneLit");
  // the palace: a thick rose sandstone mass, carved into courts below
  c.rect(3, 2, 53, 71, "sandstoneRose");
  for (let x = 3; x <= 53; x++) { c.set(x, 2, x % 2 ? "sandstonePale" : "sandstoneRose"); c.set(x, 71, x % 2 ? "sandstoneShade" : "sandstoneWarm"); }
  // ---- the audience hall (north): white marble under a double file of pillars
  c.rect(5, 4, 51, 13, "tileWhite");
  c.paint((x, y) => x >= 5 && x <= 51 && y >= 4 && y <= 13 && c.noise(x, y, 2, 2) > 0.7, "slab");
  mosaic(c, { x0: 7, y0: 5, x1: 22, y1: 12, pattern: "diamond", a: "tileWhite", b: "slabRose", cell: 1.4 });
  mosaic(c, { x0: 34, y0: 5, x1: 49, y1: 12, pattern: "diamond", a: "tileWhite", b: "slabRose", cell: 1.4 });
  // the carpet runs from the foot of the stair to the golden dais and ends there, so that the eye ends on the throne
  c.rect(27, 8, 29, 15, "rugRed"); c.rect(26, 8, 26, 15, "rugSaffron"); c.rect(30, 8, 30, 15, "rugSaffron");
  c.rect(25, 9, 25, 13, "tileGold"); c.rect(31, 9, 31, 13, "tileGold");
  c.rect(24, 6, 32, 7, "tileGold"); c.rect(23, 8, 33, 8, "tileGold"); c.rect(27, 8, 29, 8, "rugRed");     // the dais and its front step
  c.rect(27, 6, 29, 7, "rugRed");                                                                         // the carpet runs up the dais to the seat itself
  c.set(27, 6, "wTileWhite"); c.set(29, 6, "wTileWhite");                                                 // ivory arm-rests either side of the seat (solid)
  // the throne's backdrop: a lapis panel in a gold frame with a white halo arch, four rows tall, the one blue mass in a hall of white and rose
  c.rect(21, 2, 35, 5, "wTileBlue");
  for (let x = 21; x <= 35; x++) c.set(x, 2, "wTileGold");
  for (let y = 2; y <= 5; y++) { c.set(21, y, "wTileGold"); c.set(35, y, "wTileGold"); }
  for (const x of [22, 23, 24, 32, 33, 34]) c.set(x, 5, "wTileGold");
  // the throne's high back: a deep-navy, gold-edged wing-back (three wide behind the seat, five wide above it) — the dark
  // field the gold of the seat stands out against — under a gold crest
  for (let x = 25; x <= 31; x++) for (const y of [4, 5]) c.set(x, y, "wTileGold");
  for (let x = 27; x <= 29; x++) c.set(x, 5, "wTileNavy");
  for (let x = 26; x <= 30; x++) c.set(x, 4, "wTileNavy");
  for (let x = 3; x <= 53; x++) { c.set(x, 3, x % 2 ? "wTileBlue" : "wTileTurq"); }
  for (let x = 25; x <= 31; x++) c.set(x, 3, "wTileGold");                                    // the crest over the high back (after the frieze, so it is not painted over)
  c.set(28, 3, "wTileWhite");
  for (const x of [10, 15, 20, 36, 41, 46]) { c.set(x, 2, "windowLit"); c.set(x + 1, 2, "windowLit"); }
  // chhatris at the hall corners: white drums with gold-capped domes
  for (const x of [8, 48]) { c.rect(x - 1, 12, x + 1, 13, "lime"); dome(c, { cx: x, yb: 11, radius: 1, tones: ["domeGold", "domeGoldB"], ribs: false, crown: "domeGold", drum: "lime", drumRows: 0 }); }
  // the stair: a broad flight of white steps with a pale landing
  c.rect(5, 14, 51, 16, "sandstoneRose");
  for (let y = 14; y <= 16; y++) c.rect(21, y, 35, y, y % 2 ? "slab" : "tileWhite");
  c.rect(19, 14, 20, 16, "wTileTurq"); c.rect(36, 14, 37, 16, "wTileTurq");
  for (let x = 5; x <= 51; x++) if (c.get(x, 14) === c.tok("sandstoneRose")) c.set(x, 14, x % 2 ? "wTileBlue" : "wTileTurq");
  // ---- the water garden: four quarters of green cut by a cross of canals
  c.rect(5, 17, 51, 47, "slabWarm");
  for (const [x0, x1, y0, y1] of [[6, 25, 18, 29], [6, 25, 34, 46]]) {
    c.rect(x0, y0, x1, y1, "grassDeep");
    c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && c.noise(x, y, 3, 2) > 0.45, "grass");
    c.rect(x0, y0, x1, y0, "slab"); c.rect(x0, y1, x1, y1, "slab"); c.rect(x0, y0, x0, y1, "slab"); c.rect(x1, y0, x1, y1, "slab");
    c.rect(x0 + 5, y0 + 4, x1 - 5, y1 - 4, "grass");
    c.rect(x0 + 9, y0 + 5, x1 - 9, y1 - 5, "moss");       // flower beds
  }
  mirror();
  // the canals (cross) and the octagonal pool, painted on the whole width afterwards
  c.rect(26, 17, 30, 47, "tileWhite"); c.rect(27, 17, 29, 47, "shallow"); c.rect(28, 17, 28, 47, "shallowDeep");
  c.rect(6, 30, 50, 33, "slabWarm"); c.rect(6, 31, 50, 32, "tileWhite"); c.rect(6, 31, 50, 32, "shallow"); c.rect(6, 31, 50, 31, "shallowDeep");
  c.disc(AX + 0.5, 31.5, 6.2, "tileWhite");
  c.disc(AX + 0.5, 31.5, 5.2, "turquoise");
  c.disc(AX + 0.5, 31.5, 4.2, "shallow");
  c.disc(AX + 0.5, 31.5, 2.2, "tileWhite");
  // bridges of slab where the paths cross the canals
  for (const y of [22, 41]) { c.rect(26, y, 30, y + 1, "slabWarm"); mosaic(c, { x0: 26, y0: y, x1: 30, y1: y + 1, pattern: "stripes", a: "slabWarm", b: "tileWhite", cell: 1 }); }
  for (const x of [14, 42]) { c.rect(x, 30, x + 1, 33, "slabWarm"); mosaic(c, { x0: x, y0: 30, x1: x + 1, y1: 33, pattern: "stripes", a: "slabWarm", b: "tileWhite", cell: 1 }); }
  // ---- the inner gate (the drum house): a gate block with a drum balcony and domes
  c.rect(5, 48, 51, 55, "sandstoneRose");
  for (let x = 5; x <= 51; x++) { c.set(x, 48, x % 2 ? "wTileBlue" : "wTileTurq"); c.set(x, 49, x % 4 === 1 ? "windowLit" : "sandstonePale"); c.set(x, 55, "sandstoneShade"); }
  c.rect(24, 48, 32, 55, "slab"); c.rect(25, 48, 31, 55, "cobbleShade"); c.rect(26, 48, 30, 55, "slabShade");
  for (const [x0, x1] of [[18, 23], [33, 38]]) { c.rect(x0, 49, x1, 55, "sandstonePale"); for (let y = 49; y <= 55; y++) { c.set(x0, y, "wTileBlue"); c.set(x1, y, "wTileBlue"); } c.set(Math.round((x0 + x1) / 2), 52, "windowLit"); c.set(Math.round((x0 + x1) / 2) + 1, 52, "windowLit"); }
  for (const x of [20, 36]) dome(c, { cx: x, yb: 47, radius: 2, tones: ["wTileWhite", "lime"], ribs: false, crown: "domeGold", drum: "lime", drumRows: 0, edge: "domeTurqB" });
  // ---- the outer court: pale flags, a rose band along the axis, barracks with arcades
  c.rect(5, 56, 51, 69, "sandPale");
  c.rect(5, 56, 51, 69, "slabWarm");
  c.paint((x, y) => x >= 5 && x <= 51 && y >= 56 && y <= 69 && c.noise(x, y, 3, 2) > 0.62, "slab");
  c.rect(23, 56, 33, 69, "slabRose"); c.rect(25, 56, 31, 69, "cobble");
  for (const [x0, x1] of [[5, 13]]) {
    c.rect(x0, 57, x1, 68, "sandstoneWarm");
    for (let y = 57; y <= 68; y++) c.set(x1, y, "parapet");
    c.rect(x0 + 1, 58, x1 - 2, 67, "slabShade");
    for (let y = 59; y <= 66; y += 4) c.rect(x1 - 1, y, x1, y + 1, "slabShade");
  }
  mirror();
  mosaic(c, { x0: 22, y0: 59, x1: 34, y1: 65, pattern: "rings", a: "tileWhite", b: "turquoise", cell: 1.3 });
  // ---- the great gate: two octagonal towers with domes, a passage between
  for (const [x0, x1] of [[17, 23], [33, 39]]) {
    c.rect(x0, 64, x1, 73, "sandstoneRose");
    for (let x = x0; x <= x1; x++) { c.set(x, 64, x % 2 ? "sandstonePale" : "sandstoneShade"); c.set(x, 67, "wTileTurq"); c.set(x, 68, "wTileBlue"); c.set(x, 73, "sandstoneShade"); }
    for (const y of [65, 70, 72]) for (let x = x0 + 1; x <= x1 - 1; x += 2) c.set(x, y, y === 65 ? "windowLit" : "window");
    dome(c, { cx: Math.round((x0 + x1) / 2), yb: 63, radius: 3, tones: ["domeGold", "domeGoldB"], ribs: false, crown: "wTileWhite", drum: "sandstonePale", drumRows: 1, edge: "sandstoneShade", tall: 1.2 });
  }
  c.rect(24, 56, 32, 74, "slabWarm"); c.rect(25, 70, 31, 74, "cobbleShade"); c.rect(26, 70, 30, 74, "slabShade");
  // ---- outside: the causeway of slabs through the dunes
  c.rect(25, 75, 31, 78, "slab"); c.rect(26, 75, 30, 78, "slabWarm");
  c.stroke(curve([[AX, 78], [27, 76]], 6), 2.4, "trail", { seed: 6 });
  mirror();
  c.seal("duneShade");

  // ---------------------------------------------------------------- landmark first
  // the throne under its four-pillar canopy, the hall's two files of columns, braziers' stands
  placeAll(c, [["throne", AX, 6], ["columnGold", 25, 6], ["columnGold", 31, 6], ["guardian", 23, 7], ["guardian", 33, 7]]);
  for (const y of [7, 10]) for (let x = 9; x <= 47; x += 4) if (Math.abs(x - AX) > 3) placeAll(c, [["column", x, y]]);
  // the garden: the pool's fountain, cypresses along the canals
  placeAll(c, [["fountain", AX, 31], ["fountain", AX - 3, 31], ["fountain", AX + 3, 31]]);
  // the water garden's pavilions at the outer ends of the cross
  placeAll(c, [["altar", 7, 31], ["altar", 49, 31]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 77), mouth = near(c, AX, 72), inner = near(c, AX, 52), spawnPool = near(c, AX, 36), throne = near(c, AX, 9), east = near(c, 42, 24), west = near(c, 14, 40), barracks = near(c, 8, 63), stair = near(c, AX, 16);
  const routes = {
    toGreatGate: routeBetween(c, [entry.x, entry.y], [mouth.x, mouth.y], { wide: 3 }),
    toInner: routeBetween(c, [mouth.x, mouth.y], [inner.x, inner.y], { wide: 3 }),
    toGarden: routeBetween(c, [inner.x, inner.y], [spawnPool.x, spawnPool.y], { wide: 3 }),
    toStair: routeBetween(c, [spawnPool.x, spawnPool.y], [stair.x, stair.y], { wide: 3 }),
    toThrone: routeBetween(c, [stair.x, stair.y], [throne.x, throne.y], { wide: 3 }),
    toEast: routeBetween(c, [spawnPool.x, spawnPool.y], [east.x, east.y], { wide: 1 }),
    toWest: routeBetween(c, [spawnPool.x, spawnPool.y], [west.x, west.y], { wide: 1 }),
    toBarracks: routeBetween(c, [mouth.x, mouth.y], [barracks.x, barracks.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // garden: cypress files beside the canal, palms and fruit trees in the quarters, benches at the pool
  for (const y of [19, 24, 36, 41, 45]) pair("cypress", 24, y, 2);
  for (const [x, y] of [[9, 20], [13, 27], [9, 36], [13, 44], [18, 20], [19, 27]]) pair(x % 2 ? "palmBright" : "sycamore", x, y, 2);
  pair("benchStone", 25, 29); pair("benchStone", 25, 34); pair("lantern", 23, 31); pair("lantern", 19, 22); pair("lantern", 19, 42);
  pair("palm", 10, 44, 2); pair("olive", 17, 38, 2);
  // the hall: braziers and armour at the walls, scribes' tables flanking the carpet
  pair("armor", 6, 5); pair("armor", 6, 11); pair("weaponRack", 7, 8); pair("lowTableTea", 21, 12); pair("lowTableDish", 18, 12); pair("pedestal", 15, 6); pair("globe", 13, 5); pair("bookshelf", 12, 4);
  // gates: guardians and lamp posts, drum stands
  pair("guardian", 24, 53); pair("guardian", 24, 72); pair("lantern", 24, 56); pair("lantern", 24, 69); pair("column", 23, 74);
  // outer court: barracks rows, racks and fountains of the forecourt
  for (const y of [59, 63, 67]) { pair("weaponRack", 8, y); pair("armor", 11, y); }
  pair("benchStone", 20, 60); pair("benchStone", 20, 67); pair("lantern", 22, 57); pair("barrels", 14, 64); pair("crates", 14, 58); pair("cart", 15, 66); pair("fountain", 22, 62);
  // outside the walls: milestones, a dead palm, bleached bones, thorn scrub
  placeAll(c, [["stele", 24, 77], ["stele", 32, 77], ["scrub", 12, 75], ["scrubDead", 44, 76], ["cactus", 8, 73], ["rockSpireRose", 48, 74], ["palmDead", 40, 76], ["ribcage", 18, 77]]);
  const repair = c.ensureConnected(() => "sandstoneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  const pairDeco = (name, x, y) => { c.deco(name, x, y); c.deco(name, mx(x), y); };
  // the throne: gold, candles, incense, banners behind, a rug of prayer
  placeDecos(c, [["candles", 25, 7], ["candles", 31, 7], ["incense", 25, 6], ["incense", 31, 6], ["brazier", 24, 9], ["brazier", 32, 9], ["crest", AX, 8]]);
  for (const x of [10, 14, 18, 22]) pairDeco("lantern", x, 8);
  for (const x of [10, 14, 18, 22]) pairDeco("cushion", x, 12);
  for (const x of [8, 12, 16, 20]) pairDeco("inlay", x, 6);
  pairDeco("banner", 12, 3); pairDeco("banner", 18, 3); pairDeco("tapestry", 15, 3);
  // the stair: bowls of flame at both flanks
  pairDeco("brazier", 20, 15); pairDeco("brazier", 20, 16);
  // the garden: flowers in the beds, roses along the paths, lilies and a few lotus in the canals, reeds at the pool
  c.scatterDeco(["flowerbed", "rose", "tulip", "daisy", "flower", "herbs", "sunflower", "berry"], { region: (x, y) => ((x >= 6 && x <= 25) || (x >= 31 && x <= 50)) && y >= 18 && y <= 46, count: 80, spacing: 1.6, allowOn: on("garden", "grass", "grassDeep") });
  c.scatterDeco(["waterLily", "lilyPad", "lotus"], { region: (x, y) => ((x >= 27 && x <= 29) || (y >= 31 && y <= 32)) && y >= 17 && y <= 47, count: 14, spacing: 3, allowOn: on("shallow") });
  c.scatterDeco(["foam", "reed"], { region: (x, y) => Math.hypot(x - AX, y - 31.5) <= 6, count: 8, spacing: 2, allowOn: on("shallow") });
  // forecourt and gates: banners on the tower walls and lanterns at the passages
  for (const y of [57, 61, 65]) { pairDeco("banner", 24, y); }
  pairDeco("lantern", 24, 51); pairDeco("lantern", 24, 50); pairDeco("crest", 24, 49); pairDeco("crest", 24, 69); pairDeco("lantern", 24, 73);
  c.scatterDeco(["pottery", "sack", "rope", "bucket", "tools", "bread"], { region: (x, y) => ((x >= 6 && x <= 12) || (x >= 44 && x <= 50)) && y >= 58 && y <= 67, count: 18, spacing: 1.8, allowOn: on("slabShade") });
  placeDecos(c, [["inlay", AX, 66], ["inlay", AX - 2, 62], ["inlay", AX + 2, 62], ["glyph", AX, 60], ["foam", AX - 1, 62], ["foam", AX + 1, 62]]);
  // outside: wind-blown things
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles"], { region: (x, y) => y >= 73, count: 18, spacing: 2.6, allowOn: on("sand", "sandPale", "sandRose", "trail") });

  // ================================================================ lights
  c.light(AX + 0.5, 6.5, 8, "#ffe9a0", 0.4, { flicker: 0.03 });           // the throne: the brightest spot of the hall
  c.light(AX + 0.5, 6.5, 3.5, "#fff6d0", 0.45);
  c.light(AX + 0.5, 3.5, 5, "#7f9cff", 0.3);                              // the lapis panel behind it
  for (const x of [24, 32]) c.light(x + 0.5, 9.5, 4, "#ffb050", 0.55, { flicker: 0.08 });   // the braziers at the dais step
  for (const y of [8, 12]) for (const x of [10, 14, 18, 22]) { c.light(x + 0.5, y + 0.5, 3.2, "#ffd890", 0.4, { flicker: 0.05 }); c.light(mx(x) + 0.5, y + 0.5, 3.2, "#ffd890", 0.4, { flicker: 0.05 }); }
  c.light(AX + 0.5, 31.5, 9, "#c8f4ee", 0.8);                              // the central pool
  for (const [x, y] of [[14, 24], [14, 40], [42, 24], [42, 40]]) c.light(x + 0.5, y + 0.5, 6, "#e8ffd0", 0.45);
  c.light(AX + 0.5, 52.5, 5.5, "#ffd890", 0.55, { flicker: 0.05 });
  c.light(AX + 0.5, 62.5, 6, "#bff3ea", 0.5);
  c.light(AX + 0.5, 72.5, 5, "#ffd890", 0.55, { flicker: 0.05 });
  for (const y of [57, 63, 67]) { c.light(8.5, y + 0.5, 3, "#ffc080", 0.4, { flicker: 0.05 }); c.light(mx(8) + 0.5, y + 0.5, 3, "#ffc080", 0.4, { flicker: 0.05 }); }

  const scene = makeScene({
    id: "fm17-04-palace-afternoon",
    name: "砂岩宮殿 — 午後の謁見",
    description: "Afternoon light on rose sandstone: white marble and gold catching the sun at the top of the axis, cool turquoise water in the garden, long violet shade in the forecourt.",
    palette: { ...BASE_PALETTE, base: "#7a4a44", secondary: "#d89880", accent: "#2caea4", emissive: "#ffe08a", surface: "#f0d0b0", leaf: "#4a8c48", light: "#fff0c8", fabric: "#a82c2c" },
    ambientColor: "#ffe6c8",
    ambientIntensity: 0.86,
    fog: { mode: "low-ground", color: "#f2d0b0", opacity: 0.08, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ffb078", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.2, blur: 1.6 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "layered"],
    densityClass: "medium",
    themeStatement: "一本の軸に沿って五つの中庭が連なる、赤砂岩の宮殿。南の大門と砂まみれの外庭、太鼓楼の内門、十字の水路と八角の池の水庭（ゲームの開始地点）、白大理石の階段、そして軸の先の謁見の間（二列の円柱、赤い絨毯、ラピスの壁面を背にした金の壇の玉座）。奥へ進むほど白大理石と金が増え、人が減る。",
    primaryLandmark: { description: "軸の北端、白大理石の謁見の間の金の玉座（ラピスの壁面と金の枠、白い光輪のアーチを背に、金の壇の上で、両脇の守護像と二本の金の柱に支えられた金と赤の天蓋の下に座す。赤い絨毯は壇の前で終わり、視線が玉座で止まる）", cells: [[21, 2], [35, 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "宮殿の南、砂丘を貫く石の堤道" },
      primaryLandmarkAccess: { ...throne, passableRequired: true, note: "赤い絨毯の終点、金の壇の前" },
      exit: { ...east, passableRequired: true, note: "水庭の東の花壇の小道" },
      exits: [],
      secondaryLandmarks: [{ id: "great-gate", ...mouth, note: "二つの塔と金のドームの大門の通路" }, { id: "drum-gate", ...inner, note: "太鼓楼の内門の通路" }, { id: "garden-pool", ...spawnPool, note: "八角の池と噴水（水庭の中心）" }, { id: "marble-stair", ...stair, note: "謁見の間へ上る白い階段" }, { id: "west-beds", ...west, note: "水庭の西の花壇" }, { id: "barracks", ...barracks, note: "外庭の兵舎の回廊" }],
      activityZones: [{ id: "forecourt", ...near(c, AX, 62) }],
      quietZones: [{ id: "west-quarter", ...near(c, 12, 22) }]
    },
    requiredConnections: [["entry", "great-gate"], ["great-gate", "drum-gate"], ["drum-gate", "garden-pool"], ["garden-pool", "marble-stair"], ["marble-stair", "primaryLandmarkAccess"], ["garden-pool", "exit"], ["garden-pool", "west-beds"], ["great-gate", "barracks"]],
    protectedRoutes: [
      protectedRoute(c, { id: "causeway-to-great-gate", from: "entry", to: "great-gate", waypoints: routes.toGreatGate, purpose: "堤道から大門の通路へ" }),
      protectedRoute(c, { id: "great-gate-to-drum-gate", from: "great-gate", to: "drum-gate", waypoints: routes.toInner, purpose: "外庭の軸を通り太鼓楼の内門へ" }),
      protectedRoute(c, { id: "drum-gate-to-garden", from: "drum-gate", to: "garden-pool", waypoints: routes.toGarden, purpose: "内門から水庭の池へ" }),
      protectedRoute(c, { id: "garden-to-stair", from: "garden-pool", to: "marble-stair", waypoints: routes.toStair, purpose: "水庭の運河沿いに北の階段の下へ" }),
      protectedRoute(c, { id: "stair-to-throne", from: "marble-stair", to: "primaryLandmarkAccess", waypoints: routes.toThrone, purpose: "白い階段を上り赤い絨毯を玉座へ" }),
      protectedRoute(c, { id: "pool-to-east-beds", from: "garden-pool", to: "exit", waypoints: routes.toEast, purpose: "池から東の花壇の小道へ", narrowIntent: "花壇の小道は細い道として意図" }),
      protectedRoute(c, { id: "pool-to-west-beds", from: "garden-pool", to: "west-beds", waypoints: routes.toWest, purpose: "池から西の花壇の小道へ", narrowIntent: "花壇の小道は細い道として意図" }),
      protectedRoute(c, { id: "gate-to-barracks", from: "great-gate", to: "barracks", waypoints: routes.toBarracks, purpose: "大門の内側から兵舎の回廊へ" })
    ],
    visualSelfQa: SELF_QA["fm17-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-04");
  return { c, scene, review, repair, routes };
}

export function palaceSource() {
  const { c, scene, review } = designPalace();
  return toSource(c, {
    canonicalId: "FM17-04",
    id: "fm17-04",
    name: "砂岩宮殿",
    description: "一本の軸に沿って五つの中庭が連なる赤砂岩の宮殿。大門、太鼓楼の内門、十字の水路の水庭、白大理石の階段を経て、軸の先に二列の円柱と金の玉座の謁見の間がある。",
    tags: ["fixed-map-200", "fm-17", "desert", "sandstone-palace", "throne", "axis", "garden"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-golden-palace",
    package: PACKAGE,
    scene,
    review
  });
}
