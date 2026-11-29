// FM26-07 Sylvan精霊の森 — a moonlit forest that keeps one great tree.
//
// Spatial grammar: organic + ring + reveal. A winding four-wide trail climbs through
// dense woods in three switchbacks and then opens, between two standing stones and two
// willows, into a moon glade. In the middle of the glade the Spirit Tree (a 3x3 baobab)
// stands inside a fairy ring of ten standing stones. A moon pool lies to the north, a
// mushroom hollow to the west and a small thorn maze to the east. Lowest density of the
// pack in the glade, densest in the woods.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS, curve } from "./common.mjs";

const W = 58, H = 50;
const G = { cx: 29, cy: 22, r: 10.5 };
const MAZE = { x0: 41, y0: 15, n: 6 };

export function designSpiritForest() {
  const s = studio({ width: W, height: H, seed: 2607 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("moonA", "sylvan", "floor-12"); s.floor("moonB", "sylvan", "floor-13"); s.floor("moonC", "sylvan", "floor-14"); s.floor("moonD", "sylvan", "floor-15");
  s.floor("ringA", "sylvan", "floor-16"); s.floor("ringB", "sylvan", "floor-18"); s.floor("heartA", "sylvan", "floor-19");
  s.floor("trailA", "sylvan", "floor-00"); s.floor("trailB", "sylvan", "floor-01"); s.floor("trailC", "sylvan", "floor-02");
  s.floor("wood1", "sylvan", "floor-04"); s.floor("wood2", "sylvan", "floor-05"); s.floor("wood3", "sylvan", "floor-06"); s.floor("wood4", "sylvan", "floor-07"); s.floor("deepWood", "sylvan", "floor-09");
  s.floor("hollow", "sylvan", "floor-10"); s.floor("old", "sylvan", "floor-20");
  s.floor("grass", "std", "surface-grass", hsv(0.7, 0.6)); s.floor("moss", "std", "surface-moss", hsv(0.85, 0.68)); s.floor("forestFloor", "std", "surface-forest-floor"); s.floor("dirt", "std", "surface-dirt", hsv(0.7, 0.7));
  s.floor("shallow", "std", "surface-shallow-water", tint("#7fe0c8", { hsv: { hue: 0, saturation: 0.7, value: 0.9 } })); s.floor("bank", "std", "surface-riverbank", hsv(0.7, 0.75));
  s.wall("forest", "std", "surface-dense-forest-as-wall", hsv(0.8, 0.5)); s.wall("root", "std", "wall-root", hsv(0.8, 0.6)); s.wall("wDeep", "sylvan", "wall-03"); s.wall("wDeep2", "sylvan", "wall-04"); s.wall("wDeep3", "sylvan", "wall-05");
  s.wall("thorn", "sylvan", "wall-06"); s.wall("thornB", "sylvan", "wall-07"); s.wall("wMoon", "sylvan", "wall-09"); s.wall("wHeart", "sylvan", "wall-12"); s.wall("deepWater", "std", "surface-deep-water-as-wall", tint("#2a6a7a", { hsv: { hue: 0, saturation: 0.8, value: 0.8 } }));

  const spirit = { body: "#6a4a30", leaf: "#8fe0a0", stem: "#5a4030" };
  objs(s, [
    ["spiritTree", "baobab-tree", { appearance: palette(spirit) }], ["standing", "standing-stone"], ["tree", "broadleaf-tree", { appearance: palette({ body: "#3f6a4a", leaf: "#4f8a5a", stem: "#3a2a20" }) }],
    ["treeMoon", "broadleaf-tree", { appearance: palette({ body: "#4a7a6a", leaf: "#6aa890", stem: "#3a3a34" }) }], ["conifer", "conifer-tree", { appearance: palette({ body: "#2a4a44", leaf: "#2f5a50", stem: "#3a2e28" }) }],
    ["willow", "willow-tree"], ["mushroom", "giant-mushroom"], ["thicket", "thorn-thicket"], ["roots", "root-cluster"], ["log", "fallen-log"], ["hedge", "hedge-block"], ["stump", "giant-stump"],
    ["lily", "giant-lily"], ["lantern", "stone-lantern", { appearance: palette({ body: "#a8c8a8", surface: "#d8ecd0", trim: "#5a7a5a" }) }], ["bonsai", "bonsai-pedestal"], ["crystal", "crystal-cluster", { appearance: palette({ body: "#9fe8c8", surface: "#e0fff0", trim: "#3aa880", emissive: "#c0ffe0" }) }],
    ["guardian", "guardian-statue", { appearance: { state: "overgrown" } }], ["column", "stone-column", { appearance: { state: "overgrown" } }], ["fountain", "mana-fountain"], ["bamboo", "bamboo-grove"]
  ]);
  decos(s, [
    ["fairy", "fairy-ring"], ["mushroom", "small-mushroom"], ["fern", "fern"], ["moss", "moss-patch"], ["lichen", "lichen-patch"], ["ivy", "ivy-sprig"], ["vine", "vine-runner"], ["hangVine", "hanging-vine"], ["litter", "leaf-litter"], ["sapling", "sapling"],
    ["bush", "small-bush"], ["flower", "flower"], ["wild", "wildflower-cluster"], ["daisy", "daisy"], ["clover", "clover-patch"], ["tall", "tall-grass"], ["tuft", "grass-tuft"], ["seedling", "seedling"], ["sprout", "root-sprout"], ["bramble", "bramble-sprig"], ["berry", "berry-cluster"],
    ["lily", "lily-pad"], ["lotus", "lotus"], ["waterLily", "water-lily"], ["reed", "reed-clump"], ["cattail", "cattail"], ["duckweed", "duckweed"], ["pebbles", "pebble-cluster"],
    ["spark", "mana-spark"], ["stardust", "stardust"], ["wisp", "ghost-wisp"], ["moonSym", "moon-symbol"], ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["shard", "prism-shard"], ["smallCrystal", "small-crystal"], ["feather", "feather-scatter"], ["knot", "knot-charm"], ["candles", "candle-cluster"], ["offering", "offering-tray"], ["prayer", "prayer-paper"], ["cloud", "cloud-wisp"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("forest");
  const nz = (x, y, scale = 4, o = 2) => c.noise(x, y, scale, o);
  c.paint((x, y) => nz(x + 31, y + 5, 5, 2) > 0.5, (x, y) => (nz(x, y, 2.4, 1) > 0.6 ? "root" : nz(x + 9, y, 3, 1) > 0.5 ? "wDeep" : "wDeep2"));
  // The glade: an irregular meadow.
  const gladeScore = (x, y) => dist(x, y, G.cx, G.cy) / G.r + (nz(x, y, 4.5, 2) - 0.5) * 0.55;
  const inGlade = (x, y) => gladeScore(x, y) <= 1;
  c.paint(inGlade, (x, y) => { const n = nz(x + 20, y, 3.4, 2); return n > 0.72 ? "moonD" : n > 0.5 ? "moonC" : n > 0.28 ? "moonB" : "moonA"; });
  // Fairy ring: a paved moonstone circle round the tree.
  c.paint((x, y) => dist(x, y, 30, 23) <= 7.6 && dist(x, y, 30, 23) > 5.5, (x, y) => (nz(x, y, 2, 1) > 0.5 ? "ringA" : "ringB"));
  c.disc(30, 23, 4.8, (x, y) => (nz(x, y, 2.2, 1) > 0.6 ? "heartA" : "old"));
  // Moon pool to the north: a lens of shallow water around deep water, with a bank.
  c.ellipse(29, 7.2, 10.5, 4.6, (x, y) => (nz(x, y, 2.2, 1) > 0.7 ? "bank" : "moss"));
  c.ellipse(29, 7.2, 8.4, 3.4, "shallow"); c.ellipse(29, 7, 5.2, 1.9, "deepWater");
  c.stroke(curve([[29, 11], [29.5, 13], [29, 15]], 8), 1.9, "bank");
  c.stroke([[29, 11.6], [29, 16]], 2.1, "moonB");
  // West hollow: a mushroom cavern with a pond.
  const hollowScore = (x, y) => dist(x, y, 9.5, 24) / 6.6 + (nz(x + 3, y, 4, 2) - 0.5) * 0.5;
  c.paint((x, y) => hollowScore(x, y) <= 1, (x, y) => (nz(x, y, 2.4, 1) > 0.55 ? "hollow" : nz(x + 4, y, 2.6, 1) > 0.5 ? "wood3" : "wood2"));
  c.ellipse(7.5, 26.5, 2.8, 1.8, "shallow");
  c.stroke(curve([[18.5, 22], [15, 23.5], [12, 23]], 8), 1.7, "trailB", { jitter: 0.2, seed: 5 });
  // East thorn maze.
  const mx = (i) => MAZE.x0 + 1 + 2 * i, my = (j) => MAZE.y0 + 1 + 2 * j;
  c.rect(MAZE.x0, MAZE.y0, MAZE.x0 + 2 * MAZE.n, MAZE.y0 + 2 * MAZE.n, "thorn");
  const seen = new Set(), stack = [[0, 0]];
  const carve = (i, j) => c.set(mx(i), my(j), "wood1");
  seen.add("0,0"); carve(0, 0);
  while (stack.length) {
    const [i, j] = stack.at(-1);
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => [i + di, j + dj, di, dj]).filter(([ni, nj]) => ni >= 0 && nj >= 0 && ni < MAZE.n && nj < MAZE.n && !seen.has(`${ni},${nj}`));
    if (!options.length) { stack.pop(); continue; }
    const [ni, nj, di, dj] = options[Math.floor(c.random() * options.length)];
    seen.add(`${ni},${nj}`); carve(ni, nj); c.set(mx(i) + di, my(j) + dj, "wood1");
    stack.push([ni, nj]);
  }
  // some shortcuts so the maze is a maze, not a tree
  for (let k = 0; k < 4; k++) { const i = Math.floor(c.random() * (MAZE.n - 1)), j = Math.floor(c.random() * MAZE.n); c.set(mx(i) + 1, my(j), "wood1"); }
  c.rect(MAZE.x0 - 1, my(3), MAZE.x0, my(3), "wood1"); // entrance
  c.rect(mx(3) - 1, my(3) - 1, mx(3) + 1, my(3) + 1, "wood1"); // centre chamber
  c.stroke(curve([[39.5, my(3)], [36, 22.5], [34, 22]], 8), 1.7, "trailB", { jitter: 0.2, seed: 8 });
  // Winding trail: three switchbacks of four-wide path with a little wobble.
  const TRAIL = [[30, 48], [30, 42], [20, 42], [20, 36], [27, 36], [27, 31]];
  c.stroke(TRAIL, 2.2, (x, y) => (nz(x, y, 2.2, 1) > 0.62 ? "trailC" : nz(x + 4, y, 2.6, 1) > 0.4 ? "trailB" : "trailA"), { jitter: 0.25, seed: 14 });
  // Woodland clearings along the trail where the path widens.
  c.disc(25, 42.5, 4, "wood1"); c.disc(15.5, 38.5, 3.4, "wood2"); c.disc(34.5, 35.5, 3.6, "wood3"); c.disc(40, 44, 3.4, "wood2");
  c.stroke(TRAIL, 2.2, (x, y) => (nz(x, y, 2.2, 1) > 0.62 ? "trailC" : nz(x + 4, y, 2.6, 1) > 0.4 ? "trailB" : "trailA"), { jitter: 0.25, seed: 14 });
  c.rect(28, 31, 29, 33, "trailB");
  // Woodland: wide, organic stretches of forest floor between the trail and the walls, grown over with trees below.
  c.paint((x, y) => y >= 29 && y <= 47 && x >= 3 && x <= 54 && c.get(x, y) !== undefined && nz(x + 3, y + 8, 6.5, 2) > 0.44 && nz(x, y, 3, 1) > 0.2, (x, y) => (c.isFloorAt(x, y) ? null : (nz(x + 15, y, 3, 2) > 0.6 ? "wood4" : nz(x, y, 3, 2) > 0.4 ? "wood1" : "wood2")));
  c.paint((x, y) => y >= 12 && y <= 30 && (x <= 9 || x >= 49) && x >= 2 && x <= 55 && nz(x + 9, y, 5, 2) > 0.5 && !c.isFloorAt(x, y) && !(x >= 41 && y >= 14 && y <= 28) && dist(x, y, 9.5, 24) > 7, (x, y) => (nz(x, y, 3, 2) > 0.5 ? "wood3" : "wood2"));
  // Wood floors where the forest is still floor.
  c.paint((x, y) => c.isFloorAt(x, y) && [c.tok("wood1")].includes(c.get(x, y)) && y > 28, (x, y) => { const n = nz(x + 15, y, 3, 2); return n > 0.66 ? "wood4" : n > 0.4 ? "wood1" : n > 0.2 ? "wood2" : "wood3"; });
  // Side glades and the woods between: moss, forest floor and dirt blended.
  c.seal("forest");
  c.rect(28, 31, 29, 33, "trailB");

  // ---------------------------------------------------------------- reserves
  const routes = { trail: TRAIL.slice(0, 5).concat([[27, 31]]), tree: [[27, 31], [27, 27]] };
  c.reservePath(routes.trail, 1);
  c.reserveRect(26, 27, 29, 33); c.reserveRect(18, 22, 20, 23); c.reserveRect(35, 22, 39, 23);

  // ----------------------------------------------------------------- objects
  // The Spirit Tree and its fairy ring of ten standing stones.
  c.putAll([["spiritTree", 29, 22]]);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.3; const x = Math.round(30 + Math.cos(a) * 6.5 - 0.5), y = Math.round(23 + Math.sin(a) * 6.5 - 0.5); c.put("standing", x, y); }
  // The Faerie Gate: two standing stones and willows frame the trail's arrival.
  soft(c, [["willow", 24, 30], ["willow", 31, 30], ["standing", 25, 32], ["standing", 30, 32], ["lantern", 25, 34], ["lantern", 30, 34]]);
  // Moon pool: willows and giant lilies on the water.
  soft(c, [["willow", 19, 8], ["willow", 38, 8], ["lily", 24, 7], ["lily", 34, 7], ["standing", 21, 11], ["standing", 37, 11], ["log", 26, 11], ["roots", 33, 11], ["crystal", 29, 4]]);
  // West hollow: a ring of giant mushrooms and glowing crystals.
  soft(c, [["mushroom", 5, 22], ["mushroom", 9, 20], ["mushroom", 12, 26], ["mushroom", 6, 28], ["mushroom", 10, 29], ["crystal", 8, 24], ["crystal", 11, 23], ["roots", 4, 25], ["log", 13, 21], ["standing", 9, 26]]);
  // Maze centre: the elder stone.
  soft(c, [["bonsai", mx(3), my(3)]]);
  // Glade: a few trees at the meadow's edge only; boulders of root.
  soft(c, [["treeMoon", 21, 15], ["treeMoon", 38, 15], ["tree", 19, 27], ["treeMoon", 39, 29], ["roots", 22, 19], ["roots", 36, 19], ["log", 22, 28], ["log", 37, 27], ["hedge", 33, 16], ["hedge", 24, 16], ["stump", 36, 12]]);
  // The woods: trees, thickets and roots wherever the forest is still floor, clear of the trail.
  const woodFloor = ch => [c.tok("wood1"), c.tok("wood2"), c.tok("wood3"), c.tok("wood4")].includes(ch);
  const free = (x, y) => TRAIL.slice(0, -1).some((p, i) => { const q = TRAIL[i + 1]; const minx = Math.min(p[0], q[0]) - 3, maxx = Math.max(p[0], q[0]) + 3, miny = Math.min(p[1], q[1]) - 3, maxy = Math.max(p[1], q[1]) + 3; return x >= minx && x <= maxx && y >= miny && y <= maxy; });
  c.scatter(["tree", "conifer", "treeMoon", "conifer", "thicket", "roots", "mushroom"], { region: (x, y) => y >= 28 && !free(x, y), count: 46, spacing: 2.6, allowOn: ch => woodFloor(ch) });
  c.scatter(["tree", "conifer", "treeMoon", "willow"], { region: (x, y) => y >= 28 && free(x, y) && (x < 19 || x > 31), count: 10, spacing: 3.6, allowOn: ch => woodFloor(ch) });
  c.scatter(["tree", "treeMoon", "conifer", "thicket", "roots"], { region: (x, y) => dist(x, y, 9.5, 24) < 7 && dist(x, y, 9.5, 24) > 4.8, count: 8, spacing: 2.6, allowOn: ch => woodFloor(ch) || ch === c.tok("hollow") });
  c.scatter(["conifer", "tree", "thicket"], { region: (x, y) => (x < 14 && y < 18) || (x > 42 && y < 14) || (x > 41 && y > 28), count: 12, spacing: 3, allowOn: ch => woodFloor(ch) });
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "root" : "forest"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // Fairy ring: runes and sparks round the stones, a moon at the foot of the tree.
  for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; c.deco(k % 2 ? "floorRune" : "fairy", Math.round(30 + Math.cos(a) * 6.5 - 0.5), Math.round(23 + Math.sin(a) * 6.5 - 0.5)); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; c.deco(k % 2 ? "stardust" : "spark", Math.round(30 + Math.cos(a) * 3.6 - 0.5), Math.round(23 + Math.sin(a) * 3.6 - 0.5)); }
  c.decoAll([["moonSym", 29, 26], ["offering", 28, 25], ["candles", 31, 25], ["prayer", 27, 24], ["knot", 32, 24], ["rune", 30, 26]]);
  // Glade meadow: sparse flowers; the glade is the quiet heart of the map.
  c.scatterDeco(["wild", "daisy", "flower", "clover", "tuft", "fern"], { region: (x, y) => inGlade(x, y) && dist(x, y, 30, 23) > 7.8, count: 38, spacing: 2.2, allowOn: on("moonA", "moonB", "moonC", "moonD") });
  c.scatterDeco(["stardust", "spark", "feather"], { region: (x, y) => inGlade(x, y), count: 18, spacing: 2.8, allowOn: on("moonA", "moonB", "moonC", "moonD", "ringA", "ringB") });
  // Pool: lilies on the water, reeds on the bank, wisps.
  c.scatterDeco(["lily", "lotus", "waterLily", "duckweed"], { region: (x, y) => ((x - 29) / 8.4) ** 2 + ((y - 7.2) / 3.4) ** 2 < 1, count: 16, spacing: 1.6, allowOn: on("shallow") });
  c.scatterDeco(["reed", "cattail", "fern", "moss"], { region: (x, y) => ((x - 29) / 10.5) ** 2 + ((y - 7.2) / 4.6) ** 2 < 1, count: 14, spacing: 1.7, allowOn: on("bank", "moss", "shallow") });
  c.scatterDeco(["wisp", "spark", "stardust"], { region: (x, y) => y < 13, count: 8, spacing: 2.6, allowOn: on("shallow", "bank", "moss") });
  // Hollow: spores and glow.
  c.scatterDeco(["mushroom", "mushroom", "lichen", "moss", "smallCrystal", "spark", "sprout"], { region: (x, y) => dist(x, y, 9.5, 24) < 6.8, count: 26, spacing: 1.6, allowOn: on("hollow", "wood2", "wood3", "shallow") });
  c.decoAll([["lily", 7, 26], ["waterLily", 8, 27], ["reed", 6, 25]]);
  // Maze: bramble and berries on the path, the elder stone's offering.
  c.scatterDeco(["bramble", "berry", "mushroom", "leaf"].filter(n => n !== "leaf"), { region: (x, y) => x >= MAZE.x0 && x <= MAZE.x0 + 12 && y >= MAZE.y0 && y <= MAZE.y0 + 12, count: 12, spacing: 2, allowOn: on("wood1") });
  c.decoAll([["offering", mx(3) - 1, my(3)], ["candles", mx(3) + 1, my(3)], ["knot", mx(3), my(3) + 1], ["fairy", mx(3), my(3) - 1]]);
  // Woods: the forest floor is busy with growth — dense on purpose.
  c.scatterDeco(["fern", "moss", "litter", "mushroom", "ivy", "vine", "sapling", "bush", "tall", "lichen", "bramble", "seedling", "sprout"], { region: (x, y) => y >= 28 || x < 17 || x > 42, count: 200, spacing: 1.35, allowOn: on("wood1", "wood2", "wood3", "wood4", "deepWood", "hollow") });
  c.scatterDeco(["pebbles", "tuft", "wild", "litter", "clover"], { region: (x, y) => y >= 28, count: 30, spacing: 1.8, allowOn: on("trailA", "trailB", "trailC") });
  c.scatterDeco(["spark", "wisp", "stardust"], { region: (x, y) => y >= 28, count: 16, spacing: 3, allowOn: on("wood1", "wood2", "wood3", "wood4") });

  // ------------------------------------------------------------------ lights
  const moon = "#cfe8ff", green = "#9fffc0", gold = "#ffe6a0", teal = "#8fe8d8";
  c.light(29.5, 22.5, 10.5, "#d8ffc8", 0.85); c.light(29.5, 22.5, 4.2, gold, 0.6);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.3; c.light(30 + Math.cos(a) * 6.5, 23 + Math.sin(a) * 6.5, 2.2, green, 0.38); }
  c.light(29, 7, 8.5, teal, 0.7); c.light(29, 4, 3, "#c8fff0", 0.5);
  c.light(9.5, 24, 6.5, "#8fd0ff", 0.6); for (const [x, y] of [[8, 24], [11, 23], [8, 27]]) c.light(x, y, 2.4, "#aef0ff", 0.4, { flicker: 0.1 });
  c.light(47, 21, 5, gold, 0.5, { flicker: 0.08 }); c.light(44, 18, 3, green, 0.3); c.light(50, 25, 3, green, 0.3);
  for (const [x, y] of [[27, 29], [25, 34], [30, 34], [30, 42], [20, 40], [24, 36]]) c.light(x, y, 3, gold, 0.3, { flicker: 0.12 });
  for (const [x, y] of [[12, 40], [45, 40], [8, 9], [49, 7], [4, 16], [53, 36], [38, 46], [14, 45]]) c.light(x, y, 2.6, green, 0.3, { flicker: 0.14 });
  for (const [x, y] of [[22, 14], [38, 14], [20, 30], [37, 30], [29, 14], [16, 34], [41, 34]]) c.light(x, y, 3, moon, 0.32);

  const scene = {
    id: "fm26-07-moon-glade",
    name: "Sylvan精霊の森 — 月の森",
    description: "Green moonlight under a canopy: a gold glow in the Spirit Tree's roots, teal over the moon pool, fireflies in the dark woods.",
    coreStyle: {
      theme: "core:scene-verdant-forest", decorationDensity: 0,
      palette: { base: "#16281e", secondary: "#2a4a38", line: "#d8ffd8", accent: "#9fffc0", emissive: "#e0ffd0", outline: "#08140c", body: "#7a6a50", surface: "#c8d8b8", trim: "#6a8a58", metal: "#9ab0a0", fabric: "#9ac8a0", detail: "#6aa07a", light: "#f0ffe0", leaf: "#6ab878", stem: "#5a4a38" }
    },
    lighting: { ambientColor: "#0e1c1a", ambientIntensity: 0.46 },
    fog: { mode: "low-ground", color: "#7fc8a8", opacity: 0.13, speed: 0.02, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#6affc0", strength: 0.1 }, { type: "light-bloom", strength: 0.38, blur: 1.5 }, { type: "vignette", strength: 0.42 }]
  };

  const treeAccess = nearFree(c, 28, 26);
  const review = {
    sizeTier: "M",
    spatialStructure: ["organic", "ring", "reveal"],
    densityClass: "sparse-glade-dense-woods",
    themeStatement: "月夜の精霊の森。南の暗い森を三度折れ曲がる四マス幅の小径が昇り、二つの立石と柳の門をくぐると、精霊の大樹と十個の立石の妖精の輪が立つ月の広場が開ける。北に月の池、西にキノコの洞、東に茨の迷路。",
    primaryLandmark: { description: "広場の中央の精霊の大樹（3×3のバオバブ）と十個の立石の妖精の輪。画面で最も強い黄緑金の光（半径10.5、0.85）が根元から湧く。小径の最後の曲がりで初めて全景が開ける（reveal）", cells: [[29, 22]], viewOnly: false },
    anchors: {
      entry: { x: 30, y: 48, passableRequired: true, note: "南の森の入口" },
      primaryLandmarkAccess: { x: treeAccess.x, y: treeAccess.y, passableRequired: true, note: "妖精の輪の南、大樹の根元へ" },
      exit: null,
      secondaryLandmarks: [
        { id: "faerieGate", ...nearFree(c, 27, 31), note: "二つの立石と柳の門" },
        { id: "moonPool", ...nearFree(c, 29, 12), note: "北の月の池の岸" },
        { id: "hollow", ...nearFree(c, 10, 23), note: "西のキノコの洞" },
        { id: "mazeCentre", ...nearFree(c, mx(3), my(3)), note: "東の茨の迷路の中心、長老の石" },
        { id: "clearingW", ...nearFree(c, 15, 38), note: "小径沿いの西の空き地" },
        { id: "clearingE", ...nearFree(c, 34, 35), note: "小径沿いの東の空き地" },
        { id: "bottomClearing", ...nearFree(c, 25, 42), note: "最初の折り返しの空き地" }
      ],
      activityZones: [{ id: "glade", ...nearFree(c, 22, 22) }],
      quietZones: [{ id: "poolBank", ...nearFree(c, 22, 9) }, { id: "gladeEast", ...nearFree(c, 37, 22) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "faerieGate"], ["entry", "bottomClearing"], ["entry", "clearingW"], ["entry", "clearingE"], ["faerieGate", "moonPool"], ["faerieGate", "hollow"], ["faerieGate", "mazeCentre"]],
    protectedRoutes: [
      { id: "trail", from: "entry", to: "faerieGate", waypoints: [[30, 48], [30, 42], [20, 42], [20, 36], [27, 36], [27, 31]], minWidth: 2, purpose: "森の入口から三度折れる小径を昇り、妖精の門へ" }
    ],
    visualSelfQa: qa([
      "広場の中央に3×3の精霊の大樹と十個の立石の輪を置き、最も強い黄緑金の光を重ねる。広場の花は疎にして余白を作り、大樹が主役に読める。",
      "暗い森、苔と古い石の小径、柳と立石の門、月の池、キノコの洞、茨の迷路。精霊の森として読める。",
      "小径は四マス幅の明るい石の床で、暗い森の床と区別できる。折れ曲がるたびに先が見え、広場へ誘導する。",
      "花・羊歯・苔・キノコは森と広場、蓮と葦は池、燭台と供物は大樹と長老の石に限定。広場の草花は疎。",
      "広場は疎、森は樹木と下草で密。広場と森の対比がdensityのリズムを作る。",
      "遮蔽は深い森の壁、木々、茨、立石以外は歩ける。深い水は暗い壁で、浅瀬は歩ける。",
      "緑の月光、有機的な縁、立石の円。軸線や島とは全く異なる自然の構図。",
      "organic（ゆがんだ広場と森）+ ring（妖精の輪）+ reveal（折れる小径の先で広場が開ける）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function spiritForestSource() {
  const { s, scene, review } = designSpiritForest();
  return finish(s, {
    canonicalId: "FM26-07", id: "fm26-07", name: "Sylvan精霊の森",
    description: "月夜の精霊の森。暗い森を折れ曲がる小径を昇ると、妖精の輪に囲まれた精霊の大樹が月の広場に立つ。北に月の池、西にキノコの洞、東に茨の迷路。",
    tags: [...PACK_TAGS, "sylvan", "forest", "organic", "ring", "reveal"],
    visualScene: scene.id, audioScene: "fantasy-sylvan:audio-moonlit-glade", scene, review
  });
}
