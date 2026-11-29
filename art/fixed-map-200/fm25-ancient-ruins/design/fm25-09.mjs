// FM25-09 古代水道橋 — a Roman-style aqueduct across a green valley, broken in the middle.
//
// A very long, low-density map (120 x 46) that is one long wall: a two-tier arcade seen
// from the valley floor, its channel still carrying water along the top. The visitor
// starts at the ruined west gate and walks the old road under the arches, past a shepherd's
// hut and an orchard, to the middle where a whole span has fallen: the channel pours over
// the broken edge as a waterfall into a deep pool, and the river that flows from it must be
// crossed by one of three bridges. The road goes on to a watermill and a watch-tower and to the
// spring-house at the east end; beside it a stair climbs the face to the narrow walk along
// the top of the arcade, from which the break and the waterfall can be seen from the edge.
// A second stair at the west gives the other half of the walk. Corridor + Landmark Chain +
// Layered; the longest map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, blob, curve, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, rowPlace, routeBetween, ruinsKit, stamp, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 120, H = 46;
const GAP0 = 56, GAP1 = 70;                                         // the fallen span
const FALL = [62, 64];                                              // the waterfall columns
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designAqueduct() {
  const c = new Canvas({ width: W, height: H, seed: 2509 });
  ruinsKit(c);

  // ================================================================ terrain
  // --- the valley: sunlit grass, dry meadow, bare earth
  c.fillAll("grassSun");
  c.paint((x, y) => c.noise(x, y, 6, 2) > 0.55, "grassSunDry");
  c.paint((x, y) => c.noise(x + 30, y + 5, 9, 2) > 0.7, "hillDirt");
  // --- the hills behind (north) and in front (south): pine and oak forest walls
  c.rect(0, 0, W - 1, 3, "canopy");
  c.paint((x, y) => y <= 3 && c.noise(x, y, 3, 2) > 0.5, "canopyDeep");
  c.paint((x, y) => y <= 3 && c.noise(x + 3, y, 2.5, 2) > 0.74, "canopyBright");
  c.paint((x, y) => y >= 40 + Math.floor(c.noise(x, y, 6, 2) * 3), (x, y) => c.noise(x, y, 3, 2) > 0.5 ? "canopy" : "canopyDeep");
  c.paint((x, y) => y >= 41 && c.noise(x + 4, y, 2.5, 2) > 0.78, "canopyBright");

  // --- the aqueduct: stone faces painted as wall tokens, two tiers of arches over the valley
  // top parapet, the channel with its water, and the narrow walk along the face
  const stone = (x, y) => (hash2(x, y, 9) < 0.12 ? "pStoneDark" : ((x + y * 3) % 5 === 0 ? "pStone" : "pStoneLight"));
  const water = (x, y) => (Math.abs(((x - y * 2) % 9)) < 2 ? "pSeaLight" : "pSea");
  box(0, 3, W - 1, 3, (x, y) => c.set(x, y, "pStoneDark"));                                     // back parapet
  box(0, 4, W - 1, 5, (x, y) => c.set(x, y, water(x, y)));                                      // the water channel (blocks)
  box(0, 6, W - 1, 7, (x, y) => c.set(x, y, y === 6 ? "flagPale" : "flag"));                    // the walk along the top, two wide
  box(0, 8, W - 1, 8, (x, y) => c.set(x, y, "pStone"));                                         // the cornice below the walk
  // upper arcade: rows 9..12, piers 2 wide, openings 2 wide (period 4)
  for (let x = 0; x < W; x++) for (let y = 9; y <= 12; y++) {
    const k = x % 4;
    const opening = k >= 2 && y >= 10;
    c.set(x, y, opening ? (y === 10 ? "pSky" : "pBlue") : stone(x, y));
  }
  // lower arcade: rows 13..19, piers 3 wide, openings 5 wide (period 8): the view through them is painted
  const lowerOpening = (x, y) => { const k = (x + 4) % 8; return k >= 3 && ((y >= 15 && y <= 19) || (y === 14 && k >= 4 && k <= 6)); };
  for (let x = 0; x < W; x++) for (let y = 13; y <= 19; y++) {
    if (lowerOpening(x, y)) c.set(x, y, y <= 16 ? (y === 14 || y === 15 ? "pSky" : "pBlue") : (y === 17 ? "pMossDark" : (y === 18 ? "pMoss" : "pMossDark")));
    else c.set(x, y, y === 13 || y === 19 ? "pStoneDeep" : stone(x, y));
  }
  // the arch rings: a dark outline above every opening
  for (let x = 0; x < W; x++) if (((x + 4) % 8) === 3) for (let y = 13; y <= 14; y++) c.set(x, y, "pStoneDark");
  // --- the fallen span: the arcade, channel and walk are gone between GAP0 and GAP1; a rubble slope, and the waterfall
  box(GAP0, 3, GAP1, 19, (x, y) => c.set(x, y, y <= 6 ? "canopy" : y <= 11 ? "pSky" : "canopy"));          // the hillside shows through the gap
  box(GAP0, 8, GAP1, 12, (x, y) => c.set(x, y, c.noise(x, y, 2.2, 2) > 0.45 ? "pSky" : "pBlue"));
  // ragged broken ends of the arcade either side
  for (let y = 3; y <= 19; y++) {
    const ragged = (edge, sign) => { const cut = Math.floor(c.noise(edge * 3, y, 2, 2) * 4); for (let i = 0; i < cut; i++) c.set(edge + sign * i, y, "pSky"); };
    if (y < 14) { ragged(GAP0, 1); ragged(GAP1, -1); }
  }
  // the lower piers that still stand in the gap: two stumps and a half arch
  for (const x0 of [57, 69]) for (let y = 15; y <= 19; y++) for (let x = x0; x <= x0 + 1; x++) c.set(x, y, stone(x, y));
  for (let y = 16; y <= 19; y++) for (let x = 63; x <= 65; x++) c.set(x, y, "pStoneDeep");
  // rubble slope at the foot of the gap, grass growing in it
  c.paint((x, y) => x >= GAP0 - 1 && x <= GAP1 + 1 && y >= 18 && y <= 22 && c.noise(x, y, 2, 2) > 0.32, (x, y) => c.noise(x + 7, y, 1.6, 2) > 0.55 ? "rubble" : "grassSunDry");
  // the waterfall: a ribbon of white-blue water falling from the broken channel
  for (let y = 4; y <= 19; y++) for (let x = FALL[0]; x <= FALL[1]; x++) c.set(x, y, (y + x) % 3 === 0 ? "pSeaLight" : (x === 63 ? "pWhite" : "pSea"));
  c.rect(FALL[0] - 1, 4, FALL[0] - 1, 5, "pSea"); c.rect(FALL[1] + 1, 4, FALL[1] + 1, 5, "pSea");
  // the walks end at the broken edges, the walk's last cells are cracked
  c.rect(GAP0 - 2, 6, GAP0 - 1, 7, "rubble"); c.rect(GAP1 + 1, 6, GAP1 + 2, 7, "rubble");

  // --- the pool under the fall, and the river it feeds (blocking water with three bridges and a ford)
  const POOL = { x: 63, y: 25 };
  c.disc(POOL.x + 0.5, POOL.y + 0.5, 6.5, "shallowTeal"); c.disc(POOL.x + 0.5, POOL.y + 0.5, 4.4, "shallow");
  c.disc(POOL.x + 0.5, POOL.y + 0.5, 3.2, "pSeaDeep");
  c.disc(POOL.x + 0.5, POOL.y + 0.5, 2.8, "deepWaterWall");
  const riverPts = curve([[63, 30], [58, 32], [46, 31], [34, 33], [20, 31], [8, 33], [2, 32]], 12);
  const east = curve([[63, 30], [70, 32], [82, 31], [94, 33], [106, 31], [118, 32]], 12);
  for (const pts of [riverPts, east]) c.stroke(pts, 2.0, (x, y) => c.noise(x, y, 2, 2) > 0.7 ? "riverWallDark" : "riverWall");
  // fords of shallow water and three bridges
  for (const bx of [28, 78, 108]) { c.rect(bx - 1, 28, bx + 1, 36, "flagPale"); c.paint((x, y) => x >= bx - 1 && x <= bx + 1 && y >= 28 && y <= 36 && (x + y) % 2 === 0, "marbleWarm"); }
  c.rect(52, 29, 55, 34, "shallow"); c.rect(53, 30, 54, 33, "shallowTeal");                       // a ford below the pool
  // --- the old road along the foot of the arcade
  const road = curve([[2, 25], [20, 24], [40, 25], [52, 25], [60, 22], [70, 22], [82, 25], [100, 24], [117, 25]], 12);
  c.stroke(road, 1.9, (x, y) => (x + y) % 6 === 0 ? "roadDark" : "road");
  // --- west gate: two squat pylons and a paved apron where the road enters the map
  for (const [x0, y0] of [[1, 20], [1, 28]]) { c.rect(x0, y0, x0 + 4, y0 + 4, "pStone"); c.rect(x0, y0, x0 + 4, y0, "pStoneDark"); c.rect(x0 + 1, y0 + 1, x0 + 3, y0 + 1, "pLapis"); c.paint((x, y) => x >= x0 && x <= x0 + 4 && y >= y0 && y <= y0 + 4 && hash2(x, y, 6) < 0.15, "pMoss"); }
  c.rect(1, 25, 7, 27, "road"); c.rect(1, 24, 6, 26, "road");
  // --- the shepherd's hut and a fold
  box(14, 36, 20, 39, (x, y) => c.set(x, y, (x === 14 || x === 20 || y === 36) ? "pOchre" : "woodDark")); c.rect(16, 39, 18, 39, "pSandDark");
  c.rect(14, 37, 14, 38, "woodDark");
  // --- the orchard: rows of olive trees (as trees) on tilled ground
  c.rect(27, 37, 42, 41, "farmland");
  // --- the watermill by the river and its wheel
  box(82, 33, 90, 37, (x, y) => c.set(x, y, (x === 82 || x === 90 || y === 33) ? "pStoneDark" : "wood"));
  c.rect(85, 32, 87, 32, "woodDark"); c.rect(86, 34, 88, 36, "woodDark"); c.set(86, 33, "tomb");
  // --- the watch-tower: a squat stone tower on a rise
  c.disc(98 + 0.5, 37 + 0.5, 6, "hillDirt"); box(95, 34, 101, 38, (x, y) => c.set(x, y, (x === 95 || x === 101 || y === 34) ? "pStoneDark" : "flagPale")); c.rect(97, 38, 99, 38, "flagPale");
  // --- the spring-house at the east end: a stone building the arcade runs into, a basin before it
  box(104, 3, 118, 19, (x, y) => c.set(x, y, stone(x, y)));
  box(104, 3, 118, 3, (x, y) => c.set(x, y, "pStoneDark"));
  box(108, 8, 114, 19, (x, y) => c.set(x, y, y <= 10 ? "pObsidian" : "pBlue"));                   // the great niche
  box(110, 8, 112, 19, (x, y) => c.set(x, y, (x + y) % 3 === 0 ? "pSeaLight" : "pSea"));       // the spring falls from the niche
  for (let x = 108; x <= 114; x++) c.set(x, 8, "pStoneDeep");
  const BAS = { x: 111, y: 24 };
  c.disc(BAS.x + 0.5, BAS.y + 0.5, 5.6, "marble"); c.disc(BAS.x + 0.5, BAS.y + 0.5, 4.6, "shallowTeal"); c.disc(BAS.x + 0.5, BAS.y + 0.5, 3, "shallow");
  c.disc(BAS.x + 0.5, BAS.y + 0.5, 1.3, "pSeaDeep");
  // --- stairs up the face to the walk, east (beside the spring-house) and west (at the west gate)
  for (const sx of [[101, 103], [8, 10]]) for (let y = 8; y <= 21; y++) for (let x = sx[0]; x <= sx[1]; x++) c.set(x, y, y % 2 === 0 ? "flagPale" : "marbleWarm");
  for (const sx of [[100, 104], [7, 11]]) for (let y = 8; y <= 21; y++) { c.set(sx[0], y, "pStoneDark"); c.set(sx[1], y, "pStoneDark"); }
  for (const x of [101, 102, 103, 8, 9, 10]) { c.set(x, 8, "flag"); c.set(x, 7, "flag"); c.set(x, 6, "flagPale"); }
  c.seal("canopyDeep");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 8, 25), gateW = near(c, 5, 25), farm = near(c, 30, 27), pool = near(c, POOL.x - 7, POOL.y + 2), fall = near(c, 59, 21), mill = near(c, 86, 31), tower = near(c, 98, 31), spring = near(c, BAS.x, BAS.y + 6), stairE = near(c, 102, 21), walkE = near(c, 102, 7), edgeE = near(c, GAP1 + 3, 7), stairW = near(c, 9, 21), walkW = near(c, 9, 7), edgeW = near(c, GAP0 - 3, 7), hut = near(c, 17, 40), quiet = near(c, 116, 40);
  const routes = {
    toFarm: routeBetween(c, [entry.x, entry.y], [farm.x, farm.y], { wide: 2 }),
    toFall: routeBetween(c, [farm.x, farm.y], [fall.x, fall.y], { wide: 2 }),
    toPool: routeBetween(c, [fall.x, fall.y], [pool.x, pool.y], { wide: 2 }),
    toMill: routeBetween(c, [fall.x, fall.y], [mill.x, mill.y], { wide: 2 }),
    toTower: routeBetween(c, [mill.x, mill.y], [tower.x, tower.y], { wide: 2 }),
    toSpring: routeBetween(c, [mill.x, mill.y], [spring.x, spring.y], { wide: 2 }),
    toStairE: routeBetween(c, [spring.x, spring.y], [stairE.x, stairE.y], { wide: 2 }),
    upE: routeBetween(c, [stairE.x, stairE.y], [walkE.x, walkE.y], { wide: 2 }),
    alongE: routeBetween(c, [walkE.x, walkE.y], [edgeE.x, edgeE.y], { wide: 1 }),
    toStairW: routeBetween(c, [entry.x, entry.y], [stairW.x, stairW.y], { wide: 2 }),
    upW: routeBetween(c, [stairW.x, stairW.y], [walkW.x, walkW.y], { wide: 2 }),
    alongW: routeBetween(c, [walkW.x, walkW.y], [edgeW.x, edgeW.y], { wide: 1 }),
    toHut: routeBetween(c, [farm.x, farm.y], [hut.x, hut.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gateW, farm, pool, fall, mill, tower, spring, stairE, walkE, edgeE, stairW, walkW, edgeW, hut, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the fallen span: rubble and broken pieces of arches at the foot of the waterfall
  placeAll(c, [["brokenPale", 58, 21], ["boulder", 60, 20], ["archPale", 66, 21], ["brokenPale", 68, 22], ["boulderMoss", 61, 22], ["columnPaleDamaged", 57, 23], ["boulder", 69, 20]]);
  // waterside: reeds, willows, a lily-covered edge
  placeAll(c, [["willow", 56, 27], ["willow", 71, 28], ["willow", 55, 36], ["mangrove", 70, 36], ["lily", POOL.x + 4, POOL.y + 3]]);
  // the west gate: guardians, a broken lintel, milestones
  placeAll(c, [["guardianPale", 7, 24], ["guardianOvergrown", 7, 28], ["stele", 4, 23], ["archPale", 3, 27], ["brokenPale", 5, 30]]);
  // the road's own furniture: milestones, a trough, a cart, a well
  placeAll(c, [["stele", 22, 22], ["well", 36, 22], ["cart", 46, 22], ["stele", 48, 28], ["jar", 36, 23], ["stele", 76, 22], ["cart", 90, 22], ["stele", 104, 28]]);
  // the orchard: olive trees in rows
  for (let x = 28; x <= 41; x += 4) for (const y of [38, 40]) c.put("olive", x, y);
  // shepherd's hut: sheep fold (hedges), a bench
  placeAll(c, [["hedgeBlock", 12, 40], ["hedgeBlock", 13, 41], ["hedgeBlock", 21, 40], ["hedgeBlock", 22, 41], ["bench", 18, 41], ["crates", 15, 38], ["barricade", 24, 40]]);
  // mill: millstones as barrels, sacks; tower: a brazier and a bench
  placeAll(c, [["jar", 84, 36], ["crates", 88, 36], ["amphora", 89, 35], ["jar", 83, 31], ["cart", 92, 30]]);
  placeAll(c, [["brazier", 96, 36], ["brazier", 100, 36], ["bench", 99, 31], ["guardianPale", 97, 31]]);
  // the spring-house: lion fountains either side of the basin, columns
  placeAll(c, [["fountain", 108, 21], ["fountain", 114, 21], ["columnPale", 106, 22], ["columnPale", 116, 22], ["guardianPale", 105, 27], ["guardianPale", 117, 27], ["olive", 107, 31], ["cypress", 115, 31]]);
  // cypresses and olives scattered along the valley (a shepherd's habit), kept off the road
  c.scatter(["olive", "cypress", "willow"], { region: (x, y) => y >= 27 && y <= 39 && c.isFloorAt(x, y), count: 50, spacing: 4.5, removable: true });
  c.scatter(["boulder", "boulderMoss", "log", "hedgeBlock"], { region: (x, y) => y >= 21 && y <= 39 && c.isFloorAt(x, y), count: 28, spacing: 4, removable: true });
  // on the walk: a few fallen stones, a lone lantern at each end
  placeAll(c, [["brazier", 104, 6], ["brazier", 6, 6], ["brokenPale", 90, 7], ["brokenPale", 30, 7], ["boulder", 110, 7]]);

  // ================================================================ decoration
  c.scatterDeco(["tuft", "tall", "wild", "daisy", "flower", "clover", "desertGrass", "tulip"], { region: (x, y) => y >= 20 && y <= 40, count: 260, spacing: 2, allowOn: s => [c.tok("grassSun"), c.tok("grassSunDry"), c.tok("hillDirt")].includes(s) });
  placeDecos(c, [["reed", 54, 31], ["cattail", 56, 30], ["reed", 70, 31], ["lilyPad", 60, 26], ["waterLily", 66, 27], ["lotus", 64, 28], ["duckweed", 61, 28], ["reed", 59, 28], ["tideFoam", 63, 20], ["tideFoam", 62, 21], ["tideFoam", 64, 21], ["cloudWisp", 63, 22]]);
  placeDecos(c, [["lilyPad", BAS.x - 2, BAS.y], ["waterLily", BAS.x + 1, BAS.y + 1], ["lotus", BAS.x, BAS.y - 2], ["offering", BAS.x - 2, BAS.y + 6], ["incense", BAS.x + 2, BAS.y + 6]]);
  placeDecos(c, [["sack", 85, 35], ["sack", 87, 35], ["pottery", 89, 36], ["firewood", 91, 31], ["bucket", 83, 34], ["wheat", 87, 38]]);
  placeDecos(c, [["bucket", 15, 37], ["broom", 19, 38], ["firewood", 18, 37], ["basket", 17, 41], ["food", 16, 38], ["cloth", 13, 38]]);
  c.scatterDeco(["wheat", "shoots", "seedling", "sapling"], { region: (x, y) => x >= 27 && x <= 42 && y >= 37 && y <= 41, count: 40, spacing: 1.6, allowOn: s => [c.tok("farmland")].includes(s) });
  c.scatterDeco(["rubble", "pebbles", "tuft", "ivy", "mossPatch"], { region: (x, y) => y >= 6 && y <= 7 && c.isFloorAt(x, y), count: 22, spacing: 4, allowOn: s => [c.tok("flag"), c.tok("flagPale"), c.tok("rubble")].includes(s) });
  c.scatterDeco(["rubble", "mossPatch", "tuft", "pebbles", "ivy"], { region: (x, y) => x >= GAP0 - 4 && x <= GAP1 + 4 && y >= 18 && y <= 24, count: 22, spacing: 2, allowOn: s => [c.tok("rubble"), c.tok("grassSunDry"), c.tok("grassSun")].includes(s) });
  placeDecos(c, [["offering", 6, 26], ["banner", 6, 24], ["torn", 4, 26], ["goldGlyph", 5, 25]]);

  const repair = c.ensureConnected(() => "sandstoneLight");

  // ================================================================ lights
  c.light(FALL[0] + 1.5, 21.5, 11, "#d8f4ff", 0.5);                                   // sun on the waterfall mist
  c.light(POOL.x + 0.5, POOL.y + 0.5, 9, "#bff0e4", 0.4);
  c.light(BAS.x + 0.5, BAS.y + 0.5, 8, "#bff0e4", 0.42);
  c.light(60.5, 28.5, 14, "#fff0c8", 0.2);
  for (const x of [6, 104]) c.light(x + 0.5, 6.5, 5, "#ffd890", 0.4, { flicker: 0.04 });
  for (const x of [96, 100]) c.light(x + 0.5, 36.5, 5, "#ffd890", 0.4, { flicker: 0.04 });

  const scene = makeScene({
    id: "fm25-09-aqueduct-morning",
    name: "古代水道橋 — 朝の谷",
    description: "Clear early morning: soft low sun, long cool shadows under the arches, a thin mist over the river and the waterfall's spray, bright green grass.",
    palette: { ...BASE_PALETTE, base: "#5a6a4a", secondary: "#a8b888", accent: "#2f86c8", surface: "#f2ecd8", emissive: "#fff0c8", light: "#fff4d8", leaf: "#6a9a48", petal: "#f4d8e0" },
    theme: "core:scene-verdant-forest",
    ambientColor: "#fff2d8",
    ambientIntensity: 0.96,
    fog: { mode: "low-ground", color: "#e8f2ee", opacity: 0.07, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ffe8b8", strength: 0.07 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.22, blur: 1.4 }, { type: "vignette", strength: 0.2 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["corridor", "landmark-chain", "layered"],
    densityClass: "low",
    themeStatement: "朝の谷に延びる二段のアーチの古代水道橋。西の崩れた門から、アーチの足元の古い道を東へ、羊飼いの小屋と果樹園を過ぎると、中央で一径間が崩れ落ち、水路の水が滝となって深い池へ注いでいる。川に三つの橋、水車小屋と見張り塔、東の泉の家。橋の面の階段で上段の細い歩廊に登ると、崩落の縁から滝を見下ろせる。",
    primaryLandmark: { description: "崩れた径間と滝（二段のアーチの水道橋が中央で崩れ、水路の水が滝となって深い池へ落ちる。両側に壊れた橋脚と瓦礫の斜面）", cells: [[GAP0 - 4, 3], [GAP1 + 4, 28]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の崩れた門の内側、古い道の起点" },
      primaryLandmarkAccess: { ...fall, passableRequired: true, note: "崩れた径間の足元、滝の水煙の前" },
      exit: { ...spring, passableRequired: true, note: "東の泉の家の水盤の前" },
      exits: [],
      secondaryLandmarks: [{ id: "orchard", ...farm, note: "果樹園" }, { id: "plungePool", ...pool, note: "滝壺の池の岸" }, { id: "watermill", ...mill, note: "水車小屋" }, { id: "watchTower", ...tower, note: "見張り塔" }, { id: "eastWalk", ...walkE, note: "東の階段の上、上段の歩廊" }, { id: "eastEdge", ...edgeE, note: "崩落の東の縁（歩廊の端）" }, { id: "westWalk", ...walkW, note: "西の階段の上、上段の歩廊" }, { id: "westEdge", ...edgeW, note: "崩落の西の縁（歩廊の端）" }, { id: "shepherdHut", ...hut, note: "羊飼いの小屋" }],
      activityZones: [{ id: "fallenSpan", ...near(c, 63, 21) }],
      quietZones: [{ id: "southEastMeadow", ...quiet }]
    },
    requiredConnections: [["entry", "orchard"], ["orchard", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "plungePool"], ["primaryLandmarkAccess", "watermill"], ["watermill", "exit"], ["exit", "eastWalk"], ["eastWalk", "eastEdge"], ["entry", "westWalk"], ["westWalk", "westEdge"], ["watermill", "watchTower"], ["orchard", "shepherdHut"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-orchard", from: "entry", to: "orchard", waypoints: routes.toFarm, purpose: "西の門から古い道を東へ、果樹園の脇へ" }),
      protectedRoute(c, { id: "orchard-to-fall", from: "orchard", to: "primaryLandmarkAccess", waypoints: routes.toFall, purpose: "古い道を東へ、崩れた径間の足元へ" }),
      protectedRoute(c, { id: "fall-to-pool", from: "primaryLandmarkAccess", to: "plungePool", waypoints: routes.toPool, purpose: "滝壺の池の岸へ" }),
      protectedRoute(c, { id: "fall-to-mill", from: "primaryLandmarkAccess", to: "watermill", waypoints: routes.toMill, purpose: "崩れた径間から川を渡り、水車小屋へ" }),
      protectedRoute(c, { id: "mill-to-tower", from: "watermill", to: "watchTower", waypoints: routes.toTower, purpose: "水車小屋から見張り塔へ" }),
      protectedRoute(c, { id: "mill-to-spring", from: "watermill", to: "exit", waypoints: routes.toSpring, purpose: "東の泉の家の水盤へ" }),
      protectedRoute(c, { id: "spring-to-stair", from: "exit", to: "eastWalk", waypoints: [...routes.toStairE, ...routes.upE.slice(1)], purpose: "泉の家の脇の階段を上段の歩廊へ" }),
      protectedRoute(c, { id: "east-walk", from: "eastWalk", to: "eastEdge", waypoints: routes.alongE, purpose: "歩廊を西へ、崩落の縁へ", narrowIntent: "水路の脇の二マス幅の歩廊（意図した細さ）" }),
      protectedRoute(c, { id: "gate-to-west-stair", from: "entry", to: "westWalk", waypoints: [...routes.toStairW, ...routes.upW.slice(1)], purpose: "西の門の脇の階段を上段の歩廊へ" }),
      protectedRoute(c, { id: "west-walk", from: "westWalk", to: "westEdge", waypoints: routes.alongW, purpose: "歩廊を東へ、崩落の西の縁へ", narrowIntent: "水路の脇の二マス幅の歩廊（意図した細さ）" })
    ],
    visualSelfQa: SELF_QA["fm25-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-09");
  return { c, scene, review, repair, routes };
}

export function aqueductSource() {
  const { c, scene, review } = designAqueduct();
  return toSource(c, {
    canonicalId: "FM25-09",
    id: "fm25-09",
    name: "古代水道橋",
    description: "朝の谷に延びる古代水道橋。二段のアーチの足元の古い道を東へ歩くと、中央で一径間が崩れ、水路の水が滝となって池に落ちている。階段で登る上段の歩廊からは崩落の縁が望める。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "aqueduct", "arcade", "waterfall", "valley", "corridor"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-broken-aqueduct",
    package: PACKAGE,
    scene,
    review
  });
}
