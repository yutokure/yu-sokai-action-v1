// FM29-05 絵画の中の世界 — inside the painting.
//
// The border of the map is a gilded picture frame (a hanging brass plate on the south
// side), and everything inside is oil paint. The west two thirds is a finished
// landscape in broken colour: a meadow of poppies and haystacks, a pond of water-lily
// dabs crossed by an arched wooden bridge, a hill with a village of yellow windows and
// a line of dark cypresses, and above it all the sky — still walkable, still wet —
// swirling into the Swirl, a vortex of blue and yellow strokes with the stars set in it.
// The east third is the part the painter never finished: bare canvas, pencil outlines
// of a house, a tree and a river that you can see through, and heaps of raw pigment.
// Reveal + Organic + Layered; the one map whose walls are a frame, not a building.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 52;
const SW = { x: 28, y: 10 };                                 // the heart of the Swirl
const FRAME = 4;
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designPainting() {
  const c = new Canvas({ width: W, height: H, seed: 2905 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  // broken colour: several close tones per area, chosen by streaks (anisotropic noise)
  const tones = (prefix, list, saturation = 1, value = 1) => list.map((color, i) => K.pf(`${prefix}${i}`, color, saturation, value));
  const MEADOW = tones("meadow", ["#78b84c", "#9ad060", "#5a9a3e", "#b8d870", "#68a850"]);
  const HILL = tones("hill", ["#6aa848", "#8ac058", "#b8c860", "#4a8a3a", "#a0b850"]);
  const ROAD = tones("road", ["#d8a860", "#e8c078", "#c89048", "#f0d090"]);
  const SKY = tones("sky", ["#1a2a78", "#2a48a8", "#3a6ad0", "#6a9af0", "#a8c8ff"]);
  const SKYY = tones("skyY", ["#f4d840", "#fff088", "#f0b820", "#ffffd0"]);
  const CLOUD = tones("cloud", ["#c8d8f8", "#e8f0ff", "#a8b8e8"]);
  const POPPY = tones("poppy", ["#e8402a", "#f06848", "#c82a20"]);
  const CANVAS = tones("canvas", ["#f0e8d8", "#e8dec8", "#f6f0e2", "#e0d4bc"]);
  const GRAPHITE_FLOOR = tones("pencil", ["#d8d0c0", "#c8c0b0"]);
  const PIGMENT = tones("pigment", ["#d03a2a", "#2a58c8", "#f0c828", "#2aa878"]);
  K.pf("wood", "#9a6a3a", 0.9, 0.95); K.pf("woodLight", "#c08a52", 0.9, 1.02); K.pf("woodDark", "#6a4626", 0.9, 0.8);
  K.pf("starCore", "#fff8c0", 0.6, 1.3); K.pf("starHalo", "#f8e060", 1, 1.15);
  K.pf("moon", "#fff08a", 0.9, 1.25);
  K.pf("pathCloud", "#eef4ff", 0.4, 1.2);
  K.pf("lilyFloor", "#58a878", 1, 1);
  const POND = ["#2a6a9a", "#3a88b8", "#2a8a8a", "#5aa8c8", "#4a58a0", "#7ab8b0", "#3a7a68"].map((color, i) => K.pw(`pond${i}`, color));
  const LILY = ["#f4a8c0", "#f8e0e8", "#78c878"].map((color, i) => K.pw(`lily${i}`, color));
  // frame: gilded wall tones
  K.pw("gilt", "#e0b048"); K.pw("giltDark", "#8a6420"); K.pw("giltLight", "#f8dc88"); K.pw("giltShadow", "#5a4010"); K.pw("plate", "#d8c890"); K.pw("plateInk", "#4a3a20");
  // houses of the village
  K.pw("wallCream", "#f0d8a0"); K.pw("wallBlue", "#6a8ac8"); K.pw("roofRed", "#c8503a"); K.pw("roofBlue", "#3a58a0"); K.pw("roofOrange", "#e8883a"); K.pw("window", "#f8d868"); K.pw("windowDark", "#4a3a20");
  K.pw("spire", "#d8c8a0"); K.pw("spireDark", "#8a7a58");
  // the unfinished side
  K.pw("pencil", "#6a6a72"); K.pw("pencilLight", "#8a8a94"); K.pw("mask", "#3a2a10");

  const paintOf = (name, c0 = {}) => ({ base: "#2a2a30", secondary: "#6a6a80", line: "#f8f4e8", accent: "#e8b030", emissive: "#fff4c0", outline: "#1a1a20", ...c0 });
  const pigmentLook = (hex) => ({ body: hex, surface: hex, trim: "#3a2a20", metal: "#c8ccd8", fabric: hex, emissive: "#ffffff", outline: "#2a1e18" });
  K.o("cypress", "cypress-cluster", { body: "#1a3a30", surface: "#2a5a48", trim: "#0e2018", emissive: "#6adcb0", outline: "#06120e" });
  K.o("cypressB", "cypress-cluster", { body: "#10282a", surface: "#1e4a50", trim: "#08181a", emissive: "#6adcb0", outline: "#04100e" });
  K.o("haystack", "giant-stump", { body: "#d8b048", surface: "#f0d070", trim: "#8a6a20", emissive: "#ffe8a0", outline: "#4a3a10" });
  K.o("tree", "broadleaf-tree", { body: "#5a9a3e", surface: "#8ac058", trim: "#4a3a2a", leaf: "#6aa848", stem: "#5a4a30", emissive: "#d8ffa8", outline: "#2a3a1a" });
  K.o("willow", "willow-tree");
  K.o("shrine", "cloud-shrine", { body: "#3a6ad0", surface: "#a8c8ff", trim: "#f4d840", emissive: "#fff8c0", metal: "#f4d840", outline: "#0e1a48" });
  K.o("starDevice", "constellation-device", { body: "#2a48a8", surface: "#6a9af0", trim: "#f4d840", emissive: "#fff8c0", metal: "#f4d840", outline: "#0e1a48" });
  K.o("moonGlobe", "celestial-globe", { body: "#f4d840", surface: "#fff088", trim: "#c89020", emissive: "#fffbd0", metal: "#ffd860", outline: "#5a3a08" });
  K.o("pigR", "crystal-cluster", pigmentLook("#d03a2a")); K.o("pigB", "crystal-cluster", pigmentLook("#2a58c8")); K.o("pigY", "crystal-cluster", pigmentLook("#f0c828")); K.o("pigG", "crystal-cluster", pigmentLook("#2aa878"));
  K.o("easel", "bauhaus-screen", { body: "#c8a878", surface: "#f0e0c0", trim: "#6a4a2a", emissive: "#fff4d0", outline: "#3a2a18" });
  K.o("prism", "mirror-prism", { body: "#a8c8ff", surface: "#e8f0ff", trim: "#3a6ad0", emissive: "#ffffff", outline: "#1a2a68" });
  K.o("bench", "park-bench", { body: "#8a5a3a", surface: "#c08a5a", trim: "#4a2a14" });
  K.o("lantern", "stone-lantern", { body: "#d8c8a0", surface: "#f0e4c0", trim: "#7a6a44", emissive: "#ffd890" });
  K.o("hedge", "hedge-block", { body: "#4a8a3a", surface: "#78b848", leaf: "#6aa848" });
  K.o("rock", "tide-pool-rock");

  K.d("poppy", "flower", { petal: "#e8402a", leaf: "#4a8a3a", stem: "#3a6a2a" }); K.d("flowerY", "wildflower-cluster"); K.d("daisy", "daisy"); K.d("tuft", "grass-tuft"); K.d("tall", "tall-grass");
  K.d("lilyPad", "lily-pad"); K.d("lotus", "lotus"); K.d("reed", "reed-clump"); K.d("cattail", "cattail");
  K.d("star", "dream-star"); K.d("stardust", "stardust"); K.d("moonMark", "moon-symbol"); K.d("spiral", "spiral-mark", { base: "#1a2a78", secondary: "#6a9af0", line: "#fff088", accent: "#f4d840", emissive: "#fff8c0", outline: "#0e1a48" });
  K.d("cloud", "cloud-wisp"); K.d("aurora", "aurora-ribbon"); K.d("constellation", "constellation-mark"); K.d("ink", "ink-splash"); K.d("pebbles", "pebble-cluster");
  K.d("paper", "levitating-page"); K.d("geom", "geometric-glyph"); K.d("color", "color-block-inlay"); K.d("concentric", "concentric-mark"); K.d("scroll", "scroll");
  K.d("sign", "signboard"); K.d("flowerBorder", "flowerbed-border"); K.d("sapling", "sapling"); K.d("bush", "small-bush");

  // ------------------------------------------------------------------ helpers
  // broken colour: pick among the tones by streaks that run roughly along `slant`
  const streak = (list, x, y, slant = 0.5, seed = 0) => list[Math.floor(c.noise(x * 0.5 + y * slant, y * 1.7 + seed, 3, 2) * list.length * 0.999)];
  const brushed = (x0, y0, x1, y1, list, slant = 0.5, seed = 0, pred = null) => box(x0, y0, x1, y1, (x, y) => { if (!pred || pred(x, y)) c.set(x, y, streak(list, x, y, slant, seed)); });
  const seam = y => 60 + Math.round((c.noise(3, y, 5, 2) - 0.5) * 12);
  const inFrame = (x, y) => Math.min(x, y, W - 1 - x, H - 1 - y) < FRAME;
  const dSwirl = (x, y) => Math.hypot(x - SW.x, y - SW.y);

  // ================================================================ terrain
  // 0. the whole picture plane starts as canvas, then the painted part is laid over the west
  box(0, 0, W - 1, H - 1, (x, y) => c.set(x, y, streak(CANVAS, x, y, 0.1, 4)));
  // 1. the sky (north), hills (middle), meadow (south), by streaked colour
  box(0, 0, W - 1, 17, (x, y) => { if (x <= seam(y)) c.set(x, y, streak(SKY, x, y, -0.7, 1)); });
  box(0, 16, W - 1, 30, (x, y) => { if (x <= seam(y)) { const ridge = 19 + Math.round(Math.sin(x / 7) * 2.2 + Math.sin(x / 3.1) * 1.1); if (y >= ridge) c.set(x, y, streak(HILL, x, y, 0.3, 2)); } });
  box(0, 24, W - 1, H - 1, (x, y) => { if (x <= seam(y)) { const edge = 27 + Math.round(Math.sin(x / 9 + 1) * 2); if (y >= edge) c.set(x, y, streak(MEADOW, x, y, 0.4, 3)); } });
  // 2. THE SWIRL: bands of blue and yellow spiralling round the heart
  c.paint((x, y) => dSwirl(x, y) <= 11.4 && x < 60, (x, y) => {
    const d = dSwirl(x, y), turn = Math.atan2(y - SW.y, x - SW.x) / (Math.PI * 2);
    const band = Math.floor((turn * 3 + d * 0.38 + 8) * 2) % 2 === 0;
    if (d < 1.9) return "starCore";
    if (d < 3.4) return "skyY3";
    if (band) return SKYY[Math.floor(c.noise(x, y, 2, 2) * 3.99)];
    return SKY[2 + Math.floor(c.noise(x + 5, y, 2, 2) * 2.99)];
  });
  c.paint((x, y) => dSwirl(x, y) > 11.4 && dSwirl(x, y) <= 14 && x < 60 && Math.floor(((Math.atan2(y - SW.y, x - SW.x) / (Math.PI * 2)) * 3 + dSwirl(x, y) * 0.38 + 8) * 2) % 2 === 0 && c.noise(x, y, 2, 2) > 0.42, () => SKY[3]);
  // a small second swirl and a crescent moon
  c.paint((x, y) => Math.hypot(x - 50, y - 8) <= 4.6, (x, y) => (Math.floor(((Math.atan2(y - 8, x - 50) / (Math.PI * 2)) * 2 + Math.hypot(x - 50, y - 8) * 0.5 + 6) * 2) % 2 === 0 ? SKYY[Math.floor(c.noise(x, y, 2, 2) * 3.99)] : SKY[3]));
  c.paint((x, y) => Math.hypot(x - 8, y - 9) <= 3.6 && Math.hypot(x - 9.8, y - 8) > 3, () => "moon");
  // stars: a bright core with a halo (floors, so they can be seen across the sky)
  for (const [sx, sy] of [[14, 5], [20, 14], [39, 6], [42, 14], [56, 14], [33, 15], [6, 15], [48, 17], [18, 8]]) { c.disc(sx + 0.5, sy + 0.5, 1.8, "starHalo"); c.disc(sx + 0.5, sy + 0.5, 0.9, "starCore"); }
  // clouds low on the hill line, where the sky meets it
  c.paint((x, y) => y >= 15 && y <= 19 && x < 60 && c.noise(x, y * 2, 4, 2) > 0.66, (x, y) => CLOUD[Math.floor(c.noise(x, y, 2, 2) * 2.99)]);
  // 3. the pond: dabs of blue-green, a few lily pads in pink and white, crossed by a wooden arched bridge
  const pond = (x, y) => ((x - 24) / 17) ** 2 + ((y - 36) / 5.6) ** 2 <= 1 || ((x - 44) / 6.5) ** 2 + ((y - 41) / 4) ** 2 <= 1;
  c.paint(pond, (x, y) => POND[Math.floor(c.noise(x * 0.6, y * 1.4, 2.4, 2) * POND.length * 0.999)]);
  c.paint((x, y) => pond(x, y) && hash2(x, y, 9) > 0.93, (x, y) => LILY[Math.floor(hash2(x, y, 3) * 3)]);
  // 4. the road: from the foreground through the bridge, past the village, up the hill into the sky
  const road = [[30, 47], [28, 43], [30, 38], [28, 30], [31, 24], [29, 19], [28, 14]];
  c.stroke(road, 1.9, (x, y) => ROAD[Math.floor(c.noise(x * 0.5, y * 1.5, 2, 2) * 3.99)]);
  c.stroke([[28, 14], [28, 11]], 1.6, "pathCloud");
  // the Japanese bridge: arched planks over the pond with green railings
  box(26, 30, 31, 42, (x, y) => { if (c.isWall(c.get(x, y))) c.set(x, y, (y % 2 === 0) ? "wood" : "woodLight"); });
  box(26, 30, 26, 42, (x, y) => { if (y >= 31 && y <= 41 && y % 2 === 1) c.set(x, y, "pond6"); });
  box(31, 30, 31, 42, (x, y) => { if (y >= 31 && y <= 41 && y % 2 === 1) c.set(x, y, "pond6"); });
  // 5. the village on the hill: five small houses with yellow windows, and a church with a spire
  const house = (x0, y0, w, h, wall, roof) => { box(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, y - y0 < 2 ? roof : wall)); for (let x = x0 + 1; x < x0 + w - 1; x += 2) c.set(x, y0 + h - 2 < y0 + 2 ? y0 + 2 : y0 + h - 2, hash2(x, y0, 2) > 0.3 ? "window" : "windowDark"); c.set(x0 + (w >> 1), y0 + h - 1, "roadDoor"); };
  K.pf("roadDoor", "#e8c078", 0.9, 1);
  house(14, 21, 5, 4, "wallCream", "roofRed"); house(21, 23, 5, 4, "wallBlue", "roofOrange"); house(34, 22, 6, 4, "wallCream", "roofBlue"); house(41, 25, 5, 4, "wallCream", "roofRed"); house(11, 27, 5, 4, "wallBlue", "roofRed");
  box(35, 15, 38, 21, (x, y) => c.set(x, y, y < 18 ? "spire" : "wallCream")); box(36, 12, 37, 14, (x, y) => c.set(x, y, "spireDark")); c.set(36, 11, "window");
  c.set(37, 21, "roadDoor");
  // 6. the unfinished edge: pencil outlines (a house, a tree, a river, hills) with gaps, pigment heaps
  const outline = (x0, y0, x1, y1, gaps = []) => { for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) if (!gaps.includes(`${x},${y}`)) c.set(x, y, "pencil"); for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) if (!gaps.includes(`${x},${y}`)) c.set(x, y, "pencil"); };
  outline(70, 20, 78, 28, ["74,28", "75,28", "70,24", "70,25"]); outline(72, 15, 76, 20, ["74,20"]);       // the house, with a roof-box and two doors
  c.paint((x, y) => Math.abs(Math.hypot(x - 80, y - 36) - 4.2) < 0.55 && !(Math.abs(x - 80) < 2 && y > 36), "pencil");     // the tree's crown (with a gap at the foot)
  for (let x = 66; x <= 82; x++) { const y = 44 + Math.round(Math.sin(x / 2.1) * 1.2); c.set(x, y, "pencilLight"); }                  // a river drawn with one wavy line
  for (let x = 64; x <= 84; x++) { const y = 10 + Math.round(Math.abs(((x - 64) % 12) - 6) * 0.8); if (x % 3 !== 0) c.set(x, y, "pencilLight"); }  // zigzag hills in the distance
  c.paint((x, y) => x > 62 && x < 86 && y > 5 && y < 46 && Math.floor(x / 2) % 2 === 0 && y % 7 === 0 && c.get(x, y) !== c.tok("pencil"), () => GRAPHITE_FLOOR[0]);   // loose graphite strokes
  // the wet edge: dabs of paint straying into the canvas, canvas straying into the paint
  c.paint((x, y) => Math.abs(x - seam(y)) <= 2 && hash2(x, y, 6) > 0.5 && y > 4 && y < H - 5, (x, y) => (x > seam(y) ? streak(HILL, x, y, 0.3, 2) : streak(CANVAS, x, y, 0.1, 4)));
  // --- the frame: gilded, three rings with a dentil row, corner flowers, and a brass nameplate on the south side
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (d >= FRAME) continue;
    const ring = ["giltShadow", "gilt", "giltLight", "giltDark"][d];
    c.set(x, y, d === 1 && (x + y) % 4 === 0 ? "giltLight" : d === 2 && (x + y) % 6 === 0 ? "giltDark" : ring);
  }
  box(38, H - 4, 50, H - 3, (x, y) => c.set(x, y, "plate")); box(40, H - 4, 48, H - 4, (x, y) => c.set(x, y, (x % 2) ? "plateInk" : "plate"));
  c.seal("giltShadow");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["starDevice", SW.x, SW.y]], { snap: 0 });
  placeAll(c, [["shrine", SW.x - 4, SW.y + 1], ["shrine", SW.x + 4, SW.y + 1], ["moonGlobe", SW.x, SW.y - 4], ["prism", SW.x - 2, SW.y + 4], ["prism", SW.x + 2, SW.y + 4]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 30, 46), bridge = near(c, 28, 36), hill = near(c, 29, 27), village = near(c, 37, 24), access = near(c, 28, 17), exit = near(c, 74, 30);
  const meadow = near(c, 48, 47), pondShore = near(c, 12, 38), canvas = near(c, 66, 38), pigment = near(c, 82, 14), moonMark = near(c, 8, 12), cypress = near(c, 36, 33);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [bridge.x, bridge.y], { wide: 3 }),
    toHill: routeBetween(c, [bridge.x, bridge.y], [hill.x, hill.y], { wide: 3 }),
    toSwirl: routeBetween(c, [hill.x, hill.y], [access.x, access.y], { wide: 3 }),
    toVillage: routeBetween(c, [hill.x, hill.y], [village.x, village.y], { wide: 2 }),
    toMeadow: routeBetween(c, [entry.x, entry.y], [meadow.x, meadow.y], { wide: 3 }),
    toCanvas: routeBetween(c, [meadow.x, meadow.y], [canvas.x, canvas.y], { wide: 3 }),
    toEasel: routeBetween(c, [canvas.x, canvas.y], [exit.x, exit.y], { wide: 2 }),
    toPigment: routeBetween(c, [exit.x, exit.y], [pigment.x, pigment.y], { wide: 2 }),
    toPondShore: routeBetween(c, [entry.x, entry.y], [pondShore.x, pondShore.y], { wide: 2 }),
    toMoon: routeBetween(c, [access.x, access.y], [moonMark.x, moonMark.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, bridge, hill, village, access, exit, meadow, pondShore, canvas, pigment, moonMark, cypress].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // cypresses climb the hill beside the road like black flames; willows and trees in the meadow, haystacks in the field
  for (const [x, y] of [[24, 33], [33, 31], [25, 26], [34, 28], [24, 21], [33, 19], [20, 29], [38, 30], [26, 17]]) c.put(hash2(x, y, 1) > 0.5 ? "cypress" : "cypressB", x, y, { removable: true });
  placeAll(c, [["haystack", 44, 46], ["haystack", 52, 44], ["haystack", 13, 44], ["haystack", 20, 47], ["willow", 8, 33], ["tree", 6, 40], ["tree", 52, 33], ["tree", 55, 40], ["tree", 46, 24]], { snap: 1 });
  placeAll(c, [["bench", 23, 44], ["bench", 36, 44], ["lantern", 27, 20], ["lantern", 32, 20]], { snap: 1 });
  // the unfinished side: heaps of raw pigment, an easel, prisms catching the light
  placeAll(c, [["pigR", 80, 14], ["pigB", 82, 17], ["pigY", 78, 17], ["pigG", 84, 15], ["pigR", 66, 46], ["pigB", 68, 48], ["easel", 74, 33], ["easel", 70, 40], ["prism", 78, 42], ["prism", 66, 20]], { snap: 1 });
  // decoration: poppies and tall grass in the meadow, lilies at the pond's edge, spirals and stars in the sky, sketch paper on the canvas
  c.scatterDeco(["poppy"], { region: (x, y) => y > 44 && x < 62 && c.get(x, y) !== c.tok("road0") && streakCheck(x, y), count: 60, spacing: 1.7 });
  function streakCheck(x, y) { return c.noise(x, y, 5, 2) > 0.48; }
  c.scatterDeco(["tuft", "tall", "flowerY", "daisy"], { region: (x, y) => c.isFloorAt(x, y) && y >= 24 && y < 49 && x < 58, count: 60, spacing: 2.2, allowOn: s => [...MEADOW, ...HILL].map(name => c.tok(name)).includes(s) });
  c.scatterDeco(["stardust", "star", "spiral", "constellation", "cloud", "aurora"], { region: (x, y) => c.isFloorAt(x, y) && y < 18 && x < 60 && dSwirl(x, y) > 5, count: 28, spacing: 3.2 });
  c.scatterDeco(["geom", "color", "concentric", "paper", "ink", "scroll"], { region: (x, y) => c.isFloorAt(x, y) && x > 64 && x < 86 && y > 5 && y < 47, count: 24, spacing: 4 });
  c.scatterDeco(["pebbles"], { region: (x, y) => c.isFloorAt(x, y) && y > 30 && x < 58, count: 8, spacing: 5 });
  placeDecos(c, [["moonMark", 8, 12], ["spiral", SW.x - 3, SW.y - 1], ["spiral", SW.x + 3, SW.y - 1], ["stardust", SW.x, SW.y + 2], ["stardust", SW.x - 2, SW.y - 3], ["stardust", SW.x + 2, SW.y - 3], ["sign", 29, 21], ["sign", 33, 41], ["flowerBorder", 25, 21], ["flowerBorder", 33, 21]]);

  const repair = c.ensureConnected(() => "giltShadow");

  // ================================================================ lights
  c.light(SW.x + 0.5, SW.y + 0.5, 13, "#fff0a0", 0.6);                                   // the Swirl's yellow heart
  c.light(SW.x + 0.5, SW.y + 0.5, 6, "#ffffff", 0.35);
  c.light(50.5, 8.5, 7, "#fff4a8", 0.4);                                                 // the small swirl
  c.light(8.5, 9.5, 6, "#fff08a", 0.4);                                                  // the moon
  for (const [x, y] of [[15, 22], [22, 24], [37, 23], [43, 26], [12, 28]]) c.light(x + 0.5, y + 0.5, 4, "#ffd870", 0.36, { flicker: 0.04 });    // the windows of the village
  c.light(30.5, 46.5, 9, "#fff4d0", 0.4);                                                // the meadow at the start
  c.light(76.5, 30.5, 14, "#fffaf0", 0.4);                                               // the white canvas
  c.light(24.5, 36.5, 10, "#a8e8ff", 0.3);                                               // the pond

  const scene = makeScene({
    id: "fm29-05-oil-light",
    name: "絵画の世界 — 油彩の光",
    description: "Oil-paint daylight: warm and slightly hazy, a film grain like canvas weave, and a golden bloom round the Swirl.",
    theme: "core:scene-paper-ink",
    palette: { base: "#78b84c", secondary: "#9ad060", line: "#f8f4e8", accent: "#f4d840", emissive: "#fff4c0", outline: "#2a2a30", body: "#c8a878", surface: "#f0e0c0", trim: "#6a4a2a", metal: "#e0b048", fabric: "#3a6ad0", detail: "#e8dec8", leaf: "#6aa848", stem: "#5a4a30", petal: "#e8402a", light: "#fff4c0" },
    ambientColor: "#fff2d8",
    ambientIntensity: 0.84,
    grading: [{ type: "color-tint", color: "#ffe8b0", strength: 0.07 }, { type: "film-grain", strength: 0.2, size: 1.5 }, { type: "light-bloom", strength: 0.3, blur: 1.8 }, { type: "vignette", strength: 0.2 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["reveal", "organic", "layered"],
    densityClass: "low",
    themeStatement: "額縁の中の絵画の世界。外周は金の額縁、内側はすべて油絵の具。西側は完成した風景：ひなげしの草原、睡蓮の池と太鼓橋、窓に灯りの点く丘の村、糸杉、そして渦巻く星月夜の空。東側は画家が仕上げなかった部分：真っ白なキャンバス、鉛筆の下描きの家と木、顔料の山。",
    primaryLandmark: { description: "北の空の『渦』：青と黄の筆致が螺旋を描く巨大な渦と、中心の星の装置、雲の祠、月の天球儀、星々", cells: [[SW.x - 14, 0], [SW.x + 14, SW.y + 8]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の草原、額縁の銘板の上" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "丘の道が空へ上る所、渦の南の縁" },
      exit: { ...exit, passableRequired: true, note: "未完成のキャンバス、鉛筆の家の前" },
      exits: [],
      secondaryLandmarks: [{ id: "arcBridge", ...bridge, note: "睡蓮の池に架かる太鼓橋" }, { id: "hillRoad", ...hill, note: "糸杉の並ぶ丘の道" }, { id: "village", ...village, note: "窓に灯りの点く丘の村と教会" }, { id: "poppyMeadow", ...meadow, note: "ひなげしの草原と干し草の山" }, { id: "wetEdge", ...canvas, note: "絵の具の乾かない境目、未完成の白いキャンバスの入口" }, { id: "pigmentHeaps", ...pigment, note: "顔料の山" }, { id: "moon", ...moonMark, note: "空の月" }, { id: "pondShore", ...pondShore, note: "池の西の岸" }],
      activityZones: [{ id: "swirlRim", ...near(c, SW.x - 6, SW.y + 5) }],
      quietZones: [{ id: "canvasField", ...near(c, 82, 40) }]
    },
    requiredConnections: [["entry", "arcBridge"], ["arcBridge", "hillRoad"], ["hillRoad", "primaryLandmarkAccess"], ["hillRoad", "village"], ["entry", "poppyMeadow"], ["poppyMeadow", "wetEdge"], ["wetEdge", "exit"], ["exit", "pigmentHeaps"], ["entry", "pondShore"], ["primaryLandmarkAccess", "moon"], ["wetEdge", "canvasField"]],
    protectedRoutes: [
      protectedRoute(c, { id: "meadow-to-bridge", from: "entry", to: "arcBridge", waypoints: routes.toBridge, purpose: "草原の道から太鼓橋へ" }),
      protectedRoute(c, { id: "bridge-to-hill", from: "arcBridge", to: "hillRoad", waypoints: routes.toHill, purpose: "橋を渡り糸杉の丘の道へ" }),
      protectedRoute(c, { id: "hill-to-swirl", from: "hillRoad", to: "primaryLandmarkAccess", waypoints: routes.toSwirl, purpose: "丘の道が雲の道となって渦の縁へ" }),
      protectedRoute(c, { id: "hill-to-village", from: "hillRoad", to: "village", waypoints: routes.toVillage, purpose: "丘の道から村の教会の前へ" }),
      protectedRoute(c, { id: "entry-to-meadow", from: "entry", to: "poppyMeadow", waypoints: routes.toMeadow, purpose: "草原を東へひなげしの野と干し草の山へ" }),
      protectedRoute(c, { id: "meadow-to-canvas", from: "poppyMeadow", to: "wetEdge", waypoints: routes.toCanvas, purpose: "絵の具の乾かない境目から未完成のキャンバスへ" }),
      protectedRoute(c, { id: "canvas-to-house", from: "wetEdge", to: "exit", waypoints: routes.toEasel, purpose: "白いキャンバスを北東へ鉛筆の家の前へ" }),
      protectedRoute(c, { id: "house-to-pigment", from: "exit", to: "pigmentHeaps", waypoints: routes.toPigment, purpose: "鉛筆の家から顔料の山へ" }),
      protectedRoute(c, { id: "meadow-to-pond-shore", from: "entry", to: "pondShore", waypoints: routes.toPondShore, purpose: "草原を西へ池の西岸へ" }),
      protectedRoute(c, { id: "swirl-to-moon", from: "primaryLandmarkAccess", to: "moon", waypoints: routes.toMoon, purpose: "空を西へ月の下へ" })
    ],
    visualSelfQa: SELF_QA["fm29-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-05");
  return { c, scene, review, repair, routes };
}

export function paintingSource() {
  const { c, scene, review } = designPainting();
  return toSource(c, {
    canonicalId: "FM29-05",
    id: "fm29-05",
    name: "絵画の中の世界",
    description: "額縁に囲まれた絵画の中。西は睡蓮の池と丘の村と渦巻く空の完成した風景、東は鉛筆の下描きだけが残る未完成のキャンバス。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "painting", "swirl", "reveal", "unfinished-canvas"],
    visualScene: scene.id,
    audioScene: "fantasy-celestial:audio-astral-sanctuaries",
    package: PACKAGE,
    scene,
    review
  });
}
