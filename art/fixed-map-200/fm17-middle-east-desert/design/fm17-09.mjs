// FM17-09 巨大砂丘の一本道 — one road over the giant dunes, toward a light.
//
// The tallest and loneliest map of the pack: a single winding track, never more than
// four cells wide, climbs and falls across ridges of sand that are the walls on both
// sides — lit faces toward the rising sun, shaded slip faces behind them. Along it,
// like beads: the wadi mouth with its milestone, a wrecked caravan on a plateau, a
// glittering salt pan (where the game spawns, in the middle of the road), a wind-carved
// rock arch with a dead camp fire, a knife-edge ridge with a hidden pool of water, and
// at the very top a lighthouse of sandstone — a flared plinth, a tapering shaft, a gold
// gallery, a lantern room that burns white-orange and a gold roof — the Primary
// Landmark. Its fire is far brighter than anything else on the map: guide lamps are lit
// along the last half of the road, and the lantern's light (the widest the scene format
// allows) already stains the dunes orange before the tower itself comes into view.
// Corridor + Reveal + Organic; sparse, vast and quiet, with a great deal of sand.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 44, H = 120;

export function designDuneRoad() {
  const c = new Canvas({ width: W, height: H, seed: 1709 });
  desertKit(c);
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);

  // ================================================================ terrain
  // the dunes: a soft height field, lit from the west, so slopes facing the sun are pale and the lee faces deep rose
  const height = (x, y) => c.noise(x * 1.9 + 7, y * 0.8, 10, 3) + 0.18 * Math.sin((y + c.noise(x, y, 12, 2) * 14) / 7);
  const slope = (x, y) => height(x + 1, y) - height(x - 1, y);
  c.paint(() => true, (x, y) => {
    const g = slope(x, y);
    return g > 0.1 ? "duneLit" : g > 0.025 ? "duneMid" : g > -0.06 ? "duneRose" : g > -0.14 ? "duneShade" : "duneDeep";
  });
  // the road: a meandering spine from the wadi mouth in the south to the summit in the north
  const spine = curve([[22, 118], [14, 109], [26, 100], [14, 91], [24, 82], [30, 72], [22, 62], [14, 50], [28, 41], [16, 31], [28, 24], [22, 19], [22, 15]], 14);
  c.stroke(spine, 2.3, "sand", { jitter: 0.5, seed: 4 });
  c.stroke(spine, 1.5, "sandPale", { jitter: 0.3, seed: 5 });
  c.paint((x, y) => c.get(x, y) === c.tok("sandPale") && c.noise(x + 10, y, 2.4, 2) > 0.74, "sandGold");
  // the knife edge: the road narrows to two cells for a short stretch between y 17 and 28
  c.stroke(curve([[28, 28], [28, 23], [22, 19], [22, 16]], 8), 1.15, "sandPale", { seed: 6 });
  // the wadi mouth (start): a pale dry bed and a fan of gravel
  c.ellipse(22, 114, 9, 4.2, "gravel"); c.ellipse(22, 115, 7, 2.6, "sandPale");
  // the wrecked caravan on its plateau, and the cairn pocket to its east
  c.ellipse(26, 100, 8.5, 4.6, "sandWarm"); c.ellipse(26, 100, 6, 3, "sandPale");
  c.stroke([[30, 99], [36, 96]], 1.5, "sand", { seed: 7 }); c.ellipse(37, 95, 3.4, 2.6, "sandPale");
  // the salt pan: a great bright plain, white tile cracked into plates, the heart of the road
  c.ellipse(22, 62, 15.5, 10.5, "slabWarm");
  c.ellipse(22, 62, 13.5, 8.8, "tileWhite");
  c.paint((x, y) => ((x - 22) / 13.5) ** 2 + ((y - 62) / 8.8) ** 2 < 1 && (c.noise(x, y, 3.2, 2) > 0.62), "slab");
  c.paint((x, y) => ((x - 22) / 13.5) ** 2 + ((y - 62) / 8.8) ** 2 < 1 && ((x * 3 + y * 5) % 11 === 0 || (x * 7 - y * 3) % 13 === 0), "slabShade");
  c.ellipse(14, 59, 3.4, 2.2, "shallow");                                       // a brackish seep at the pan's west edge
  c.ellipse(14, 59, 2.0, 1.2, "shallowDeep");
  // the arch shelter: a ring of wind-carved rock around a trodden floor
  c.ellipse(28, 41, 7.4, 5.2, "barren"); c.ellipse(28, 41, 5, 3.2, "sandWarm");
  // the hidden pool on the ridge: a little turquoise, three palms (reached by a short stub)
  c.stroke([[16, 31], [10, 31]], 1.4, "sandPale", { seed: 9 }); c.ellipse(8.5, 31, 4.4, 3.2, "grass"); c.ellipse(8.5, 31.4, 2.6, 1.8, "shallow");
  // the summit: a round platform of pale slabs with a sun mosaic spreading from the tower's door
  c.ellipse(22, 13.5, 10.2, 4.6, "slabWarm"); c.ellipse(22, 13.8, 8.6, 3.8, "slab");
  mosaic(c, { x0: 13, y0: 9, x1: 31, y1: 18, pattern: "rings", a: "tileWhite", b: "tileGold", cell: 1.3 });
  c.paint((x, y) => y >= 9 && y <= 18 && ((x - 22) / 10.2) ** 2 + ((y - 13.5) / 4.6) ** 2 >= 1 && c.isWall(c.get(x, y)) === false && c.get(x, y) === c.tok("tileWhite"), "sandPale");
  // a dark ridge of lee-side dune behind the tower, so that its pale shaft and bright lantern stand out against it, so that its pale shaft and bright lantern stand out against it
  c.paint((x, y) => y <= 8 && ((x - 22) / 13) ** 2 + ((y - 4) / 6.5) ** 2 < 1, (x, y) => (c.noise(x + 4, y, 2.5, 2) > 0.3 ? "duneUmbra" : "duneDeep"));
  // the lighthouse, front-on, six tiles tall on purpose: the player's camera shows ~6.7 rows above the hero and never zooms out,
  // so a tower that is read from the step in front of its door has to fit in that. A lighthouse is slim — so it is
  // three tiles wide where an altar or a shrine would be broad: a red roof, a lantern room of white-hot glass,
  // a dark gallery wider than the shaft, a shaft striped red and white, a plinth with the door. Two rays of light run out
  // of the lantern across the dark ridge, which is what no altar has.
  c.rect(20, 3, 24, 3, "towerRed");                                                            // the red roof, overhanging the lantern
  c.rect(21, 4, 23, 4, "lampGlow"); c.set(22, 4, "lampWhite");                                  // the lantern room: three tiles of burning glass round a white-hot core
  c.rect(20, 5, 24, 5, "sandstoneDeep"); c.set(20, 5, "wTileGold"); c.set(24, 5, "wTileGold");  // the gallery, wider than the shaft
  c.rect(21, 6, 23, 6, "towerRed");                                                            // the shaft: red band
  c.rect(21, 7, 23, 7, "towerWhite");                                                          // white band
  c.rect(20, 8, 24, 8, "sandstoneShade"); c.set(22, 8, "door");                                // plinth and door
  // the beams: a ray of light running out of each side of the lantern room across the dark ridge
  for (const dir of [-1, 1]) for (let d = 2; d <= 9; d++) c.set(22 + dir * d, 4, d <= 5 ? "beamBright" : "beamWarm");
  c.seal("duneDeep");

  // ---------------------------------------------------------------- landmark first
  // at the foot of the tower only two small lamps, so that nothing competes with the lantern room above
  placeAll(c, [["lantern", 19, 10], ["lantern", 25, 10]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 22, 116), wreck = near(c, 26, 100), cairn = near(c, 37, 95), pan = near(c, 22, 62), seep = near(c, 16, 59), arch = near(c, 28, 41), pool = near(c, 8, 31), ridge = near(c, 28, 24), top = near(c, 22, 9);
  const routes = {
    toWreck: routeBetween(c, [entry.x, entry.y], [wreck.x, wreck.y], { wide: 2 }),
    toPan: routeBetween(c, [wreck.x, wreck.y], [pan.x, pan.y], { wide: 2 }),
    toArch: routeBetween(c, [pan.x, pan.y], [arch.x, arch.y], { wide: 2 }),
    toRidge: routeBetween(c, [arch.x, arch.y], [ridge.x, ridge.y], { wide: 1 }),
    toTop: routeBetween(c, [ridge.x, ridge.y], [top.x, top.y], { wide: 1 }),
    toCairn: routeBetween(c, [wreck.x, wreck.y], [cairn.x, cairn.y], { wide: 1 }),
    toPool: routeBetween(c, [arch.x, arch.y], [pool.x, pool.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // waymarks every so often on the shoulder of the road: a stele at the wadi mouth, standing stones on the crests
  placeAll(c, [["stele", 20, 117], ["stele", 25, 117], ["standingStone", 13, 107], ["standingStone", 27, 88], ["standingStone", 32, 70], ["standingStone", 15, 48], ["standingStone", 14, 21]]);
  // the wrecked caravan: two carts, spilled crates and barrels, a dead beast's ribs, a broken wheel, thorn scrub around it
  placeAll(c, [["cart", 22, 99], ["cart", 29, 101], ["crates", 24, 102], ["barrels", 28, 98], ["ribcage", 25, 97], ["vehicle", 21, 101], ["scrubDead", 33, 99], ["cargo", 31, 103]]);
  placeAll(c, [["rockSpireRose", 36, 94], ["stele", 38, 96], ["scrubDead", 35, 97], ["gravestone", 37, 93]]);
  // the salt pan: only a few things — a leaning stele, a dry stump, a skull of something large, crystal clusters for glitter
  placeAll(c, [["steleDark", 17, 66], ["stump", 26, 56], ["ribcage", 30, 66], ["crystal", 19, 57], ["crystal", 27, 67], ["crystal", 12, 63], ["palmDead", 12, 58]]);
  // the arch: spires standing like a gate, a ring of stones round a dead fire
  placeAll(c, [["rockSpire", 24, 38], ["rockSpireRose", 33, 39], ["rockSpireDark", 25, 45], ["rockSpire", 32, 44], ["rockSpireRose", 22, 41], ["rockSpireDark", 34, 41], ["standingStone", 27, 40], ["standingStone", 29, 42], ["bench", 28, 43], ["cactus", 31, 38]]);
  // the pool on the ridge: three palms and a bench
  placeAll(c, [["palmBright", 5, 29], ["palm", 11, 29], ["palmBright", 6, 32], ["benchStone", 9, 33]]);
  // the road's shoulder: lone cactus and scrub, none on the crest itself
  placeAll(c, [["cactus", 10, 100], ["cactusRound", 40, 84], ["scrubDead", 32, 77], ["scrub", 18, 75], ["cactus", 12, 86], ["cactusRound", 34, 55], ["scrub", 11, 69], ["cactus", 21, 30], ["cactusRound", 33, 28]]);
  // guide lamps, lit by whoever keeps the light: sparse in the middle of the road, closer together toward the top
  const spineCells = spine.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const lamps = [];
  for (const y of [74, 56, 46, 36, 30, 26, 22, 19]) {
    const [sx] = spineCells.reduce((best, cell) => (Math.abs(cell[1] - y) < Math.abs(best[1] - y) ? cell : best));
    for (const dx of [3, -3, 4, -4, 2, -2]) { if (c.put("lantern", sx + dx, y)) { lamps.push([sx + dx, y]); break; } }
  }
  const repair = c.ensureConnected(() => "duneDeep");

  // ================================================================ decoration
  // the platform is left almost bare: the sun mosaic, one offering at the door and a pair of braziers at the edge
  placeDecos(c, [["offering", 22, 11], ["brazier", 17, 13], ["brazier", 27, 13]]);
  // the wreck: spilled cloth, sacks, a broken jar, a scatter of coins
  placeDecos(c, [["cloth", 23, 100], ["sack", 25, 100], ["pottery", 27, 102], ["coin", 24, 98], ["rope", 28, 100], ["basket", 22, 102], ["bones", 26, 99], ["skull", 30, 100], ["bonePile", 23, 97], ["torn", 29, 99], ["feather", 21, 99], ["feather", 27, 103]]);
  placeDecos(c, [["offering", 37, 95], ["candle", 36, 95], ["bowl", 38, 95], ["crest", 37, 94]]);
  // the salt pan: glitter — salt, crystals, shards — and the seep's reeds
  c.scatterDeco(["salt", "crystal", "glass", "salt", "shellFossil"], { region: (x, y) => ((x - 22) / 13.5) ** 2 + ((y - 62) / 8.8) ** 2 < 1, count: 46, spacing: 2.2, allowOn: on("tileWhite", "slab", "slabShade") });
  c.scatterDeco(["reed", "cattail", "foam", "duckweed"], { region: (x, y) => Math.hypot(x - 14, y - 59) < 4, count: 8, spacing: 1.8, allowOn: on("shallow", "shallowDeep", "tileWhite", "slab") });
  // the arch: the dead fire, ash, a cup, a bedroll, a scratch of marks on the rock
  placeDecos(c, [["ash", 28, 41], ["brazier", 28, 42], ["firewood", 27, 42], ["blanket", 26, 41], ["cup", 29, 41], ["bones", 30, 43], ["scratches", 25, 40], ["pot", 29, 43], ["rope", 26, 43]]);
  // the pool: lilies, reeds and flowers where nobody expects them
  placeDecos(c, [["waterLily", 8, 31], ["lilyPad", 9, 31], ["lotus", 8, 32], ["reed", 6, 30], ["cattail", 11, 30], ["flower", 7, 33], ["herbs", 10, 32], ["foam", 7, 31]]);
  // the wadi mouth: a milestone's offering and a footprint of pebbles
  placeDecos(c, [["offering", 21, 116], ["candle", 24, 116], ["pebbles", 22, 114], ["pebbles", 19, 115], ["inlay", 22, 117], ["desertGrass", 12, 112]]);
  // the rest is sand: a very light dusting of tumbleweed, bones and thorn along the shoulders, nothing on the crests
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "pebbles", "feather", "salt"], { region: () => true, count: 62, spacing: 4.2, allowOn: on("sand", "sandPale", "sandGold", "sandWarm", "gravel") });

  // ================================================================ lights
  // the beacon: the widest lights the scene format allows (radius 16), stacked, so the dunes are stained orange for sixteen tiles around the lantern room
  c.light(22.5, 9.5, 16, "#ff9a40", 0.55, { flicker: 0.1 });   // centred below the lantern so the orange stain reaches down the knife edge (y ~25)
  c.light(22.5, 6.5, 9, "#fff8ec", 0.5, { flicker: 0.04 });
  c.light(22.5, 4.5, 3, "#fff6d0", 0.7, { flicker: 0.05 });
  c.light(22.5, 12.5, 8, "#fff0d8", 0.3);                                    // the platform below it
  for (const [x, y] of lamps) c.light(x + 0.5, y + 0.5, 6, "#ffb860", 0.75, { flicker: 0.08 });
  c.light(22.5, 62.5, 14, "#fff4e0", 0.7);                                   // the salt pan under a low sun
  c.light(14.5, 59.5, 4, "#bff3ea", 0.45);                                   // the seep
  c.light(28.5, 41.5, 4.5, "#ff8a40", 0.55, { flicker: 0.1 });              // the dead fire's last glow
  c.light(8.5, 31.5, 5.5, "#bff3ea", 0.6);                                   // the hidden pool
  c.light(26.5, 100.5, 8, "#ffc890", 0.4);
  c.light(22.5, 116.5, 8, "#ffd8a8", 0.5);

  const scene = makeScene({
    id: "fm17-09-sunrise-ridges",
    name: "巨大砂丘の一本道 — 朝焼けの稜線",
    description: "Sunrise over the ridges: pink and gold on the lit faces, rose and violet in the lee, a salt pan flashing white and one orange fire burning at the end of the road.",
    palette: { ...BASE_PALETTE, base: "#8a5468", secondary: "#e8a888", accent: "#ff8a40", emissive: "#ffc070", surface: "#f4d0b0", leaf: "#6a9a58", light: "#ffe0c0", fabric: "#c8603a" },
    ambientColor: "#f6eeee",
    ambientIntensity: 0.74,
    fog: { mode: "layered-noise", color: "#f6c0b0", opacity: 0.03, speed: 0.03, scale: 2.2 },
    grading: [{ type: "color-tint", color: "#ff9aa8", strength: 0.04 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.08, blur: 1.0 }, { type: "vignette", strength: 0.36 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["corridor", "reveal", "organic"],
    densityClass: "low",
    themeStatement: "巨大な砂丘の稜線を縫う、幅数マスの一本道。道の両側は朝日に照らされる明るい斜面と薄紅の滑り面の砂丘の壁で、道に沿って数珠のように、涸れ谷の入口、隊商の残骸の台地、塩の平原（開始地点）、風に削られた岩のアーチの野営跡、尾根の隠れた水場が連なる。道の果ての頂に砂岩の灯台が火を灯し、後半の道に点る道標の灯りと灯室の強い光が、塔が見える前から砂丘を橙に染める。",
    primaryLandmark: { description: "道の果ての頂に立つ砂岩の灯台（広がる台座、白い塔身と赤い帯、塔身より広い暗い回廊、金の枠の灯室で白熱の炎が燃える、赤い屋根。足元は日輪のタイルの円形の台。濃い影の砂丘を背景に、周囲の16マップ分を橙に染める強い灯火）", cells: [[20, 3], [24, 8]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の涸れ谷の入口" },
      primaryLandmarkAccess: { ...top, passableRequired: true, note: "灯台の戸口の前、円形の台の北端" },
      exits: [],
      secondaryLandmarks: [{ id: "caravan-wreck", ...wreck, note: "隊商の残骸の台地" }, { id: "cairn", ...cairn, note: "東の石積みの小さな祠" }, { id: "salt-pan", ...pan, note: "塩の平原の中央（開始地点）" }, { id: "brackish-seep", ...seep, note: "塩の平原の西のにじみ水" }, { id: "rock-arch", ...arch, note: "風に削られた岩のアーチの野営跡" }, { id: "ridge-pool", ...pool, note: "尾根の隠れた水場" }, { id: "knife-edge", ...ridge, note: "二マス幅に細まる尾根の入口" }],
      activityZones: [{ id: "salt-glitter", ...near(c, 24, 64) }],
      quietZones: [{ id: "lower-wadi", ...near(c, 22, 112) }]
    },
    requiredConnections: [["entry", "caravan-wreck"], ["caravan-wreck", "salt-pan"], ["salt-pan", "rock-arch"], ["rock-arch", "knife-edge"], ["knife-edge", "primaryLandmarkAccess"], ["caravan-wreck", "cairn"], ["rock-arch", "ridge-pool"], ["salt-pan", "brackish-seep"]],
    protectedRoutes: [
      protectedRoute(c, { id: "wadi-to-wreck", from: "entry", to: "caravan-wreck", waypoints: routes.toWreck, purpose: "涸れ谷の入口から隊商の残骸の台地へ", narrowIntent: "砂丘の間の一本道は幅三マス程度を意図" }),
      protectedRoute(c, { id: "wreck-to-pan", from: "caravan-wreck", to: "salt-pan", waypoints: routes.toPan, purpose: "台地から稜線を越えて塩の平原へ", narrowIntent: "砂丘の間の一本道は幅三マス程度を意図" }),
      protectedRoute(c, { id: "pan-to-arch", from: "salt-pan", to: "rock-arch", waypoints: routes.toArch, purpose: "塩の平原から岩のアーチの野営跡へ", narrowIntent: "砂丘の間の一本道は幅三マス程度を意図" }),
      protectedRoute(c, { id: "arch-to-knife-edge", from: "rock-arch", to: "knife-edge", waypoints: routes.toRidge, purpose: "野営跡から尾根の入口へ", narrowIntent: "砂丘の間の一本道を意図" }),
      protectedRoute(c, { id: "knife-edge-to-beacon", from: "knife-edge", to: "primaryLandmarkAccess", waypoints: routes.toTop, purpose: "二マス幅の尾根を渡り灯台の戸口の前へ", narrowIntent: "尾根は二マス幅に細まることを意図" }),
      protectedRoute(c, { id: "wreck-to-cairn", from: "caravan-wreck", to: "cairn", waypoints: routes.toCairn, purpose: "台地から東の祠へ", narrowIntent: "支道は細い道として意図" }),
      protectedRoute(c, { id: "arch-to-pool", from: "rock-arch", to: "ridge-pool", waypoints: routes.toPool, purpose: "アーチの野営跡から隠れた水場へ", narrowIntent: "支道は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm17-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-09");
  return { c, scene, review, repair, routes };
}

export function duneRoadSource() {
  const { c, scene, review } = designDuneRoad();
  return toSource(c, {
    canonicalId: "FM17-09",
    id: "fm17-09",
    name: "巨大砂丘の一本道",
    description: "巨大な砂丘の稜線を縫う幅数マスの一本道。涸れ谷の入口、隊商の残骸、塩の平原、岩のアーチの野営跡、尾根の隠れた水場が数珠のように連なり、道の果ての頂で砂岩の灯台が火を灯す。",
    tags: ["fixed-map-200", "fm-17", "desert", "dunes", "single-road", "salt-pan", "beacon"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-glass-desert",
    package: PACKAGE,
    scene,
    review
  });
}
