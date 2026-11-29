// FM16-05 水郷都市 — a canal town of white walls and black tiles.
//
// Six blocks of houses sit between a grid of green canals that cannot be waded:
// the whole town is crossed on stone quays and arched bridges. At the heart a
// broad pool opens where the canals meet, and in it stands the Water Stage (the
// Primary Landmark: an opera stage on piles with red pillars, open lacquered stage
// and green double eaves), reached only by a zig-zag plank bridge from the south
// promenade, with covered boats moored round it as the audience. Two lantern-lit
// promenades run along the pool; each block has its own lane of shops.
// Fragmented + Layered + Landmark Chain, dense, grey-green drizzle.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, eastAsianKit, elevation, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, shopRow, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 68, H = 52;

// A boat on the water: a lens-shaped dark hull and a black-tiled canopy (wall tokens, so it blocks like the water).
function boat(c, x, y, length = 7, vertical = false) {
  const half = (length - 1) / 2;
  for (let i = 0; i < length; i++) {
    const t = Math.abs(i - half) / half;
    const width = t > 0.8 ? 1 : 3;
    for (let j = 0; j < width; j++) {
      const off = j - (width - 1) / 2;
      const px = vertical ? x + off : x + i, py = vertical ? y + i : y + off;
      const canopy = Math.abs(i - half) <= 1.2;
      c.set(px, py, canopy ? (off === 0 ? "lacquerBlack" : "greyDark") : "door");
    }
  }
}

// A bridge over water: planks, a pale hump in the middle and marble parapets.
function bridge(c, { x0, y0, x1, y1 }) {
  const horizontal = x1 - x0 > y1 - y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, "slab");
  if (horizontal) { for (let y = y0; y <= y1; y++) for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, y, "marbleGrey"); for (let x = x0; x <= x1; x++) { c.set(x, y0 - 1, "marbleShade"); c.set(x, y1 + 1, "marbleShade"); } }
  else { for (let y = y0 + 1; y <= y1 - 1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, "marbleGrey"); for (let y = y0; y <= y1; y++) { c.set(x0 - 1, y, "marbleShade"); c.set(x1 + 1, y, "marbleShade"); } }
}

export function designCanalTown() {
  const c = new Canvas({ width: W, height: H, seed: 1605 });
  eastAsianKit(c);

  // ================================================================ terrain
  c.fillAll("greyDark");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.6, "greyDarkB");
  // --- the water: canals and the central pool
  const water = (x0, y0, x1, y1) => c.rect(x0, y0, x1, y1, "waterWall");
  water(1, 22, 66, 26);                      // the main canal
  water(14, 1, 17, 50);                      // west canal
  water(50, 1, 53, 50);                      // east canal
  water(24, 15, 43, 31);                     // the pool
  water(57, 5, 65, 11);                      // the lotus pond (north-east)
  // ripples
  c.paint((x, y) => c.get(x, y) === c.tok("waterWall") && c.noise(x, y, 2.5, 2) > 0.58, "waterWallB");
  c.paint((x, y) => c.get(x, y) === c.tok("waterWall") && c.noise(x + 30, y + 9, 4, 2) > 0.76, "waterWallLight");
  // --- quays: two cells of slab around every water body
  const isWater = (x, y) => [c.tok("waterWall"), c.tok("waterWallB"), c.tok("waterWallLight")].includes(c.get(x, y));
  const quay = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (isWater(x, y)) continue;
    let near2 = false;
    for (let dy = -2; dy <= 2 && !near2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2 && isWater(x + dx, y + dy)) { near2 = true; break; }
    if (near2) quay.push([x, y]);
  }
  for (const [x, y] of quay) c.set(x, y, (x + y) % 5 === 0 ? "slabDark" : (x * 3 + y) % 7 === 0 ? "slabMoss" : "slab");
  // the promenades along the pool
  c.rect(18, 13, 23, 33, "slab"); c.rect(44, 13, 49, 33, "slab");
  c.rect(20, 13, 21, 33, "brickWarm"); c.rect(46, 13, 47, 33, "brickWarm");
  c.rect(22, 13, 45, 14, "slab"); c.rect(22, 32, 45, 33, "slab");
  water(18, 22, 23, 26); water(44, 22, 49, 26);                                   // the promenades cross the main canal only on its bridges
  // --- the blocks: a lane through the middle, houses facing it from both sides
  const block = (x0, x1, y0, y1, seed, extra = {}) => {
    const mid = Math.floor((y0 + y1) / 2);
    c.rect(x0, mid, x1, mid + 1, "slab");
    const doors = [
      ...shopRow(c, { x0, x1, y0, y1: mid - 1, facing: "s", seed, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "greyDark", "grey"], walls: ["white", "white", "whiteShade"], windows: "latticeLight", ...extra }),
      ...shopRow(c, { x0, x1, y0: mid + 2, y1, facing: "n", seed: seed + 1, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "grey", "greyDark"], walls: ["white", "whiteShade", "white"], windows: "latticeLight", ...extra })
    ];
    return { doors, mid };
  };
  const blocks = [
    block(1, 11, 3, 19, 1651), block(20, 47, 2, 12, 1653), block(56, 66, 13, 19, 1655),
    block(1, 11, 30, 49, 1657), block(20, 47, 35, 49, 1659), block(56, 66, 30, 49, 1661)
  ];
  c.rect(1, 1, 11, 2, "greyDark");
  // the north-east: lotus pond with a quay, a pavilion on the bank
  shopRow(c, { x0: 56, x1: 66, y0: 1, y1: 3, facing: "s", seed: 1663, minWidth: 5, maxWidth: 6, roofs: ["green", "greyDark"], walls: ["white"] });
  // --- the bridges
  for (const y of [9, 38]) { bridge(c, { x0: 14, y0: y - 1, x1: 17, y1: y + 1 }); bridge(c, { x0: 50, y0: y - 1, x1: 53, y1: y + 1 }); }
  for (const x of [9, 20, 46, 60]) bridge(c, { x0: x - 1, y0: 22, x1: x + 1, y1: 26 });
  // --- the stage island, the zig-zag bridge and the stage hall
  c.rect(27, 15, 41, 25, "woodDark"); c.rect(28, 16, 40, 24, "wood");
  c.rect(28, 22, 40, 24, "woodPale");
  const stage = elevation(c, {
    cx: 34, yb: 21, roof: "green", panel: "lit",
    rows: [["pillars", 6], ["pillars", 6], ["roof", 8], ["roof", 8], ["roof", 5], ["roof", 2]],
    doorway: { half: 4, rows: 2, floor: "lacquer" }
  });
  c.set(34, stage.top - 1, "goldTrim"); c.set(33, stage.top, "goldTrim"); c.set(35, stage.top, "goldTrim");
  for (let x = 30; x <= 38; x++) c.set(x, 20, "lacquerDark");                              // the stage's back wall of curtains
  for (let x = 30; x <= 38; x++) c.set(x, 21, x % 2 ? "lacquer" : "carpet");
  const zig = [[33, 30, 35, 31], [33, 28, 39, 29], [37, 26, 39, 27]];
  for (const [x0, y0, x1, y1] of zig) c.rect(x0, y0, x1, y1, "wood");
  c.rect(37, 25, 39, 25, "woodPale");
  // --- boats: the audience around the stage, a few along the canals
  boat(c, 27, 28, 5); boat(c, 40, 28, 4); boat(c, 25, 16, 5, true); boat(c, 25, 26, 5, true);
  boat(c, 2, 24, 5); boat(c, 54, 24, 5); boat(c, 62, 24, 4);
  boat(c, 15, 2, 5, true); boat(c, 15, 12, 6, true); boat(c, 16, 30, 6, true); boat(c, 51, 12, 6, true); boat(c, 52, 43, 5, true); boat(c, 51, 29, 6, true);
  c.seal("greyDark");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["lanternRed", 36, 24], ["lanternRed", 32, 24], ["censer", 29, 23], ["censer", 39, 23], ["drumRed", 28, 17], ["bell", 40, 17]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 34, 33), access = near(c, 34, 24), stageDoor = near(c, 34, 20), north = near(c, 22, 13), bridgeW = near(c, 15, 38), lotus = near(c, 55, 9), eastPromenade = near(c, 47, 20), sw = near(c, 6, 40);
  const routes = {
    toStage: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 2 }),
    toStageDoor: routeBetween(c, [access.x, access.y], [stageDoor.x, stageDoor.y], { wide: 3 }),
    toWestBridge: routeBetween(c, [entry.x, entry.y], [bridgeW.x, bridgeW.y], { wide: 2 }),
    toNorth: routeBetween(c, [entry.x, entry.y], [north.x, north.y], { wide: 2 }),
    toEast: routeBetween(c, [entry.x, entry.y], [eastPromenade.x, eastPromenade.y], { wide: 2 }),
    toLotus: routeBetween(c, [eastPromenade.x, eastPromenade.y], [lotus.x, lotus.y], { wide: 2 }),
    toSouthWest: routeBetween(c, [bridgeW.x, bridgeW.y], [sw.x, sw.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // ---------------------------------------------------------------- dressing
  // willows lean over the quays; benches, lantern posts and a fishing pole where the quay is wide
  const quayCells = quay.filter(([x, y]) => c.get(x, y) !== c.tok("greyDark"));
  c.scatter(["willow", "willowDeep", "willow"], { region: (x, y) => quayCells.some(([qx, qy]) => qx === x && qy === y) && y > 2 && y < 49, count: 20, spacing: 7 });
  rowPlace(c, ["lanternRed"], { x0: 18, y0: 14, x1: 18, y1: 32, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: 49, y0: 14, x1: 49, y1: 32, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: 23, y0: 13, x1: 45, y1: 13, step: 4 });
  rowPlace(c, ["lanternRed"], { x0: 23, y0: 33, x1: 45, y1: 33, step: 4 });
  placeAll(c, [["stallGreen", 19, 17], ["stallRed", 19, 29], ["stallGold", 48, 17], ["stallBlue", 48, 29], ["longTableFish", 21, 24], ["longTableFruit", 46, 24], ["benchRed", 22, 19], ["benchRed", 45, 27], ["cart", 21, 31], ["barrels", 47, 15], ["crates", 20, 15]]);
  // lanes: carts, barrels and a well in each block
  for (const [index, { mid }] of blocks.entries()) {
    const xs = [[3, 9], [22, 40], [58, 64], [3, 9], [24, 42], [58, 64]][index];
    const names = ["barrels", "cart", "crates", "well", "bench", "barrels"];
    c.put(names[index], xs[0] + 1, mid, { removable: true });
    c.put(names[(index + 2) % names.length], xs[1], mid + 1, { removable: true });
  }
  placeAll(c, [["taihu", 56, 12], ["taihuPale", 66 - 1, 12], ["lantern", 57, 12], ["bonsai", 64, 12], ["bench", 61, 13]]);
  const repair = c.ensureConnected(() => "greyDark");

  // ================================================================ decoration
  // laundry, fish baskets and buckets on the stairs of the quays; lanterns on every bridge
  const near2water = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isWater(x + dx, y + dy));
  c.scatterDeco(["cloth", "fish", "bucket", "basket", "pottery", "loom"], { region: (x, y) => near2water(x, y), count: 30, spacing: 3, allowOn: s => [c.tok("slab"), c.tok("slabDark"), c.tok("slabMoss")].includes(s) });
  for (const [x, y] of [[13, 9], [18, 9], [13, 38], [18, 38], [49, 9], [54, 9], [49, 38], [54, 38], [8, 21], [10, 27], [19, 21], [21, 27], [45, 21], [47, 27], [59, 21], [61, 27]]) c.deco("lanternRed", x, y);
  for (const [x, y, facing] of blocks.flatMap(block => block.doors)) c.deco(((x + y) % 3 === 0) ? "lanternRed" : "pot", x + 1, facing === "s" ? y + 1 : y - 1);
  placeDecos(c, [["incense", 29, 22], ["incense", 39, 22], ["bannerRed", 31, 22], ["bannerRed", 37, 22], ["candles", 33, 20], ["candles", 35, 20], ["goldCrest", 34, 19], ["lanternGold", 30, 24], ["lanternGold", 38, 24], ["offering", 34, 24], ["rug", 34, 21]]);
  placeDecos(c, [["lotus", 59, 7], ["waterLily", 62, 9], ["lilyPad", 60, 9], ["lotus", 63, 7]]);
  c.scatterDeco(["tuft", "mossPatch", "pebbles", "leaves", "tall"], { region: (x, y) => c.get(x, y) === c.tok("slabMoss"), count: 20, spacing: 2, allowOn: s => s === c.tok("slabMoss") });

  // ================================================================ lights
  c.light(34.5, 19.5, 8, "#ffe0a0", 0.75, { flicker: 0.04 });                      // the stage
  c.light(34.5, 24.5, 6, "#ffd890", 0.5);
  for (const [x, y] of [[19.5, 17.5], [19.5, 29.5], [48.5, 17.5], [48.5, 29.5], [28.5, 13.5], [40.5, 13.5], [28.5, 33.5], [40.5, 33.5]]) c.light(x, y, 4, "#ffc880", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[15.5, 9.5], [51.5, 9.5], [15.5, 38.5], [51.5, 38.5], [9.5, 24.5], [60.5, 24.5]]) c.light(x, y, 3.4, "#ffd8a0", 0.45);
  c.light(61.5, 8.5, 5, "#d8f0e0", 0.4);

  const scene = makeScene({
    id: "fm16-05-canal-drizzle",
    name: "水郷都市 — 霧雨の朝",
    description: "A soft grey-green morning of drizzle: mist on the water, white walls and black tiles muted, the lanterns and the lit stage the only warm colour.",
    palette: { ...BASE_PALETTE, base: "#3c5252", secondary: "#8aa8a0", accent: "#d8402a", surface: "#d8e0dc", emissive: "#ffd8a0", light: "#f0f8f0", leaf: "#6a9a4a", petal: "#f4d0dc" },
    ambientColor: "#bcd6cc",
    ambientIntensity: 0.88,
    theme: "core:scene-waterways-coast",
    fog: { mode: "low-ground", color: "#d4e4de", opacity: 0.16, speed: 0.03, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#8ac0a8", strength: 0.12 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.3, blur: 1.8 }, { type: "vignette", strength: 0.38 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "layered", "landmark-chain"],
    densityClass: "high",
    themeStatement: "霧雨の水郷。白い壁と黒い瓦の家並みを緑の運河が六つの街区に分け、渡れない水の上を石の橋と岸の道だけで巡る。運河の合わさる中央の池には杭の上の水上戯台が立ち、南の岸から九曲の板橋でだけ渡れる。池を囲む二本の遊歩道、街区ごとの路地、北東の蓮の池。",
    primaryLandmark: { description: "池の中央の水上戯台（杭の上の島、朱の柱と開いた漆の舞台、緑の瑠璃瓦の二重の庇と金の棟飾り、南岸から続く九曲の板橋、周りに繋がれた屋形船）", cells: [[27, 15], [41, 25]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "池の南の遊歩道、九曲橋の袂" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "水上戯台の前の舞台の縁" },
      exit: { ...stageDoor, passableRequired: true, note: "戯台の開いた舞台" },
      exits: [],
      secondaryLandmarks: [{ id: "northPromenade", ...north, note: "池の北の遊歩道" }, { id: "westCanalBridge", ...bridgeW, note: "西の運河の石橋" }, { id: "lotusPond", ...lotus, note: "北東の蓮の池" }, { id: "eastPromenade", ...eastPromenade, note: "東の遊歩道" }, { id: "southWestLane", ...sw, note: "南西の街区の路地" }],
      activityZones: [{ id: "poolSide", ...near(c, 27, 33) }],
      quietZones: [{ id: "lotusBank", ...near(c, 62, 13) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "northPromenade"], ["entry", "westCanalBridge"], ["entry", "eastPromenade"], ["eastPromenade", "lotusPond"], ["westCanalBridge", "southWestLane"]],
    protectedRoutes: [
      protectedRoute(c, { id: "promenade-to-stage", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toStage, purpose: "南の遊歩道から九曲の板橋を渡り戯台の前へ", narrowIntent: "板橋は細い道として意図" }),
      protectedRoute(c, { id: "stage-door", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toStageDoor, purpose: "舞台の前から開いた舞台の奥へ" }),
      protectedRoute(c, { id: "promenade-to-west-bridge", from: "entry", to: "westCanalBridge", waypoints: routes.toWestBridge, purpose: "遊歩道から西の運河の石橋へ", narrowIntent: "岸の道は細い道として意図" }),
      protectedRoute(c, { id: "promenade-to-north", from: "entry", to: "northPromenade", waypoints: routes.toNorth, purpose: "遊歩道から橋を渡り池の北の遊歩道へ", narrowIntent: "岸の道は細い道として意図" }),
      protectedRoute(c, { id: "promenade-to-east", from: "entry", to: "eastPromenade", waypoints: routes.toEast, purpose: "池の南東から東の遊歩道へ", narrowIntent: "岸の道は細い道として意図" }),
      protectedRoute(c, { id: "east-to-lotus", from: "eastPromenade", to: "lotusPond", waypoints: routes.toLotus, purpose: "東の遊歩道から橋を渡り蓮の池へ", narrowIntent: "岸の道は細い道として意図" }),
      protectedRoute(c, { id: "west-to-southwest", from: "westCanalBridge", to: "southWestLane", waypoints: routes.toSouthWest, purpose: "西の石橋から南西の街区の路地へ", narrowIntent: "路地は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm16-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-05");
  return { c, scene, review, repair, routes };
}

export function canalTownSource() {
  const { c, scene, review } = designCanalTown();
  return toSource(c, {
    canonicalId: "FM16-05",
    id: "fm16-05",
    name: "水郷都市",
    description: "霧雨の水郷。緑の運河が白壁と黒瓦の街区を分け、石橋と岸の道だけで巡る。運河の合わさる中央の池に水上戯台が立ち、九曲の板橋で渡る。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "water-town", "canals", "opera-stage", "stone-bridges", "drizzle"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-spirit-river-valley",
    package: PACKAGE,
    scene,
    review
  });
}
