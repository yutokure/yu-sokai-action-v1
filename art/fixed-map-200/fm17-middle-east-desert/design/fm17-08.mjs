// FM17-08 地下水路 — a qanat and its great cistern, a descent into water and dark.
//
// The one place of the pack where the sun is a rumour. A spiral stair drops out of a
// bright well shaft in the north-west corner into a ring of stone walkway, black
// water at its side. The ring circles an island by a three-cell channel; four plank
// bridges cross it. On the island, the pump gallery to the north and the keeper's
// quarters to the south sandwich the central chamber, whose square pool takes a
// single pillar of daylight from the vertical shaft above (the Primary Landmark — and
// where the game spawns); to the east and west flooded halls hold forests of columns
// standing in knee-deep water. A second shaft in the north-east corner is the way up.
// Corridor + Ring + Layered; cold teal and black, the only warmth in the lamps.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 61, H = 51, OX = 6, OY = 6;

export function designQanat() {
  const c = new Canvas({ width: W, height: H, seed: 1708 });
  desertKit(c);
  // local coordinates: the ring walkway spans (0,0)-(48,38); everything is addressed relative to it
  const R = (x0, y0, x1, y1, name) => c.rect(x0 + OX, y0 + OY, x1 + OX, y1 + OY, name);
  const S = (x, y, name) => c.set(x + OX, y + OY, name);
  const P = (name, x, y) => c.put(name, x + OX, y + OY);
  const PA = rows => rows.forEach(([name, x, y]) => P(name, x, y));
  const D = (name, x, y) => c.deco(name, x + OX, y + OY);
  const DA = rows => rows.forEach(([name, x, y]) => D(name, x, y));
  const L = (x, y, ...rest) => c.light(x + OX, y + OY, ...rest);
  const N = (x, y) => near(c, x + OX, y + OY);
  const local = (x, y) => [x - OX, y - OY];
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);

  // ================================================================ terrain
  c.fillAll("caveCool");
  c.paint((x, y) => c.noise(x, y, 4, 3) > 0.5, "caveCoolDeep");
  c.paint((x, y) => c.noise(x + 30, y, 3, 2) > 0.74, "cave");
  // the ring walkway, the three-cell channel (lip, deep, lip) and the island
  R(0, 0, 48, 38, "slabCool");
  c.paint((x, y) => x >= OX && x <= OX + 48 && y >= OY && y <= OY + 38 && c.noise(x, y, 2.4, 2) > 0.72, "slabCoolDark");
  R(3, 3, 45, 35, "shallowBlack"); R(4, 4, 44, 34, "deepWaterBlack"); R(5, 5, 43, 33, "shallowBlack");
  R(6, 6, 42, 32, "slabCool");
  c.paint((x, y) => x >= OX + 6 && x <= OX + 42 && y >= OY + 6 && y <= OY + 32 && c.noise(x + 9, y, 2.4, 2) > 0.74, "slabCoolDark");
  // the four plank bridges
  for (const [x0, y0, x1, y1] of [[23, 3, 25, 5], [23, 33, 25, 35], [3, 18, 5, 20], [43, 18, 45, 20]]) { R(x0, y0, x1, y1, "wood"); }
  for (const [x0, y0, x1, y1] of [[22, 3, 22, 5], [26, 3, 26, 5], [22, 33, 22, 35], [26, 33, 26, 35]]) R(x0, y0, x1, y1, "woodDark");
  for (const [x0, y0, x1, y1] of [[3, 17, 5, 17], [3, 21, 5, 21], [43, 17, 45, 17], [43, 21, 45, 21]]) R(x0, y0, x1, y1, "woodDark");
  // the flooded halls (west and east): knee-deep water with a dry causeway along the bridge line
  for (const [x0, x1] of [[6, 15], [33, 42]]) {
    R(x0, 6, x1, 32, "shallowBlack");
    c.paint((x, y) => x >= x0 + OX && x <= x1 + OX && y >= OY + 6 && y <= OY + 32 && c.noise(x + 3, y, 3, 2) > 0.62, "shallowDark");
    R(x0, 17, x1, 21, "slabCool"); R(x0, 18, x1, 20, "slabCoolDark");
  }
  // the central chamber: walls, floor, the square pool with its lip, doors on four sides
  R(16, 10, 32, 28, "stoneCool");
  R(17, 11, 31, 27, "slabCool");
  mosaic(c, { x0: 17 + OX, y0: 11 + OY, x1: 31 + OX, y1: 27 + OY, pattern: "diamond", a: "slabCool", b: "slabCoolDark", cell: 2 });
  R(21, 15, 27, 23, "shallowBlack"); R(22, 16, 26, 22, "deepWaterBlack");
  R(23, 10, 25, 10, "slab"); R(23, 28, 25, 28, "slab"); R(16, 18, 16, 20, "slab"); R(32, 18, 32, 20, "slab");
  // the pump gallery (north) and the keeper's quarters (south): low rooms behind the bridges
  R(16, 6, 32, 9, "stoneCool"); R(17, 7, 31, 8, "slabCoolDark"); R(23, 6, 25, 6, "slab"); R(23, 9, 25, 9, "slab"); R(17, 6, 22, 6, "stoneCool"); R(26, 6, 31, 6, "stoneCool");
  R(16, 29, 32, 32, "stoneCool"); R(17, 30, 31, 31, "wood"); R(23, 32, 25, 32, "slab"); R(23, 29, 25, 29, "slab");
  R(17, 30, 21, 31, "rugBlue");
  // the entry shaft (north-west) and the exit shaft (north-east): round, bright, with a spiral stair
  for (const [cx, cy] of [[-2, -2], [50, -2]]) {
    c.disc(cx + OX + 0.5, cy + OY + 0.5, 4.6, "slabCoolDark");
    c.disc(cx + OX + 0.5, cy + OY + 0.5, 3.8, "slabCool");
    c.disc(cx + OX + 0.5, cy + OY + 0.5, 2.6, "tileWhite");
    c.disc(cx + OX + 0.5, cy + OY + 0.5, 1.2, "sandPale");
  }
  c.paint((x, y) => Math.hypot(x - (-2 + OX), y - (-2 + OY)) <= 3.8 && Math.hypot(x - (-2 + OX), y - (-2 + OY)) > 2.6 && Math.floor(Math.atan2(y - (-2 + OY), x - (-2 + OX)) / (Math.PI / 4) + 8) % 2 === 0, "slabCoolDark");
  c.paint((x, y) => Math.hypot(x - (50 + OX), y - (-2 + OY)) <= 3.8 && Math.hypot(x - (50 + OX), y - (-2 + OY)) > 2.6 && Math.floor(Math.atan2(y - (-2 + OY), x - (50 + OX)) / (Math.PI / 4) + 8) % 2 === 0, "slabCoolDark");
  c.seal("caveCoolDeep");

  // ---------------------------------------------------------------- landmark first
  // the pool's ring of pillars, the shafts' wellheads and the dry side of the channel
  PA([["columnTurq", 18, 12], ["columnTurq", 30, 12], ["columnTurq", 18, 26], ["columnTurq", 30, 26], ["columnTurq", 18, 15], ["columnTurq", 30, 15], ["columnTurq", 18, 23], ["columnTurq", 30, 23], ["fountain", 24, 13], ["fountain", 24, 25]]);
  PA([["well", 2, 36], ["well", 46, 36]]);
  // the forests of columns in the flooded halls: a grid every three, with the causeway left free
  for (const [x0, x1] of [[7, 14], [34, 41]]) for (let y = 8; y <= 30; y += 3) for (let x = x0 + (y % 2 ? 0 : 1); x <= x1; x += 3) if (y < 16 || y > 22) P((x + y) % 3 === 0 ? "columnDark" : "column", x, y);

  // ---------------------------------------------------------------- anchors
  const entry = N(-1, -1), exit = N(49, -1), pool = N(21, 19), west = N(10, 19), east = N(38, 19), pump = N(24, 8), keeper = N(24, 30), bridgeN = N(24, 4), bridgeW = N(4, 19), sealed = N(2, 35);
  const access = pool;
  const routes = {
    toRing: routeBetween(c, [entry.x, entry.y], [bridgeW.x, bridgeW.y], { wide: 3 }),
    toPool: routeBetween(c, [bridgeW.x, bridgeW.y], [pool.x, pool.y], { wide: 3 }),
    toNorth: routeBetween(c, [pool.x, pool.y], [pump.x, pump.y], { wide: 3 }),
    toSouth: routeBetween(c, [pool.x, pool.y], [keeper.x, keeper.y], { wide: 3 }),
    toEast: routeBetween(c, [pool.x, pool.y], [east.x, east.y], { wide: 3 }),
    toExit: routeBetween(c, [east.x, east.y], [exit.x, exit.y], { wide: 2 }),
    toWestHall: routeBetween(c, [bridgeW.x, bridgeW.y], [west.x, west.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // pump gallery: three wind-driven pumps lifting water, barrels of oil, a bench
  PA([["windPump", 19, 7], ["windPump", 29, 7], ["windPump", 22, 8], ["barrels", 18, 8], ["crates", 30, 8], ["benchStone", 27, 8]]);
  // keeper's quarters: a bed, a hearth, a table with his ledger, a shelf and a locked chest
  PA([["bed", 18, 31], ["hearth", 29, 31], ["lowTableTea", 20, 31], ["bookshelf", 31, 30], ["cupboard", 27, 31], ["crates", 30, 30], ["chair", 22, 30]]);
  // the central chamber: a bench at each door, an astrolabe the keeper used to read the water by
  PA([["benchStone", 19, 27], ["benchStone", 29, 27], ["astrolabe", 18, 20], ["pedestal", 30, 20]]);
  // the ring: maintenance — barrels, crates, a hand-cart left at each corner, a portcullis at the end of a side drain
  PA([["barrels", 2, 5], ["crates", 7, 1], ["cart", 14, 1], ["barrels", 34, 1], ["crates", 41, 1], ["cart", 36, 37], ["barrels", 10, 37], ["crates", 4, 33], ["barrels", 46, 12], ["crates", 1, 12], ["cart", 47, 26], ["crates", 1, 26], ["portcullis", 14, 37], ["portcullis", 30, 37], ["siegeBarricade", 20, 37]]);
  // the shafts: low stone rims and lanterns around the bright circle
  PA([["lantern", -2, 0], ["lantern", 2, -2], ["lantern", 50, 0], ["lantern", 46, -2]]);
  const repair = c.ensureConnected(() => "caveCoolDeep");

  // ================================================================ decoration
  // hanging lanterns and braziers along the ring: the only warmth
  for (let x = 4; x <= 44; x += 8) { D("lantern", x, 1); D("lantern", x, 37); }
  for (let y = 5; y <= 33; y += 7) { D("lantern", 1, y); D("lantern", 47, y); }
  DA([["brazier", 12, 1], ["brazier", 36, 1], ["brazier", 12, 37], ["brazier", 36, 37], ["brazier", 1, 18], ["brazier", 47, 18], ["brazier", 24, 7], ["brazier", 24, 31]]);
  // the pool: a cold shaft of lilies where the light falls, foam at the lip
  c.scatterDeco(["waterLily", "lilyPad", "duckweed", "lotus"], { region: (x, y) => { const [lx, ly] = local(x, y); return lx >= 21 && lx <= 27 && ly >= 15 && ly <= 23; }, count: 8, spacing: 1.8, allowOn: on("shallowBlack") });
  DA([["foam", 21, 17], ["foam", 27, 21], ["inlay", 20, 14], ["inlay", 28, 14], ["inlay", 20, 24], ["inlay", 28, 24], ["glyph", 24, 12], ["glyph", 24, 26], ["candles", 19, 20], ["incense", 29, 20]]);
  // the flooded halls: duckweed on the water, moss on the columns' feet, a skull in the silt
  c.scatterDeco(["duckweed", "lilyPad", "foam", "reed"], { region: (x, y) => { const [lx, ly] = local(x, y); return ((lx >= 6 && lx <= 15) || (lx >= 33 && lx <= 42)) && ly >= 6 && ly <= 32; }, count: 30, spacing: 2, allowOn: on("shallowBlack", "shallowDark") });
  c.scatterDeco(["mossPatch", "ivy", "hangVine", "fern", "leaves", "cobweb"], { region: (x, y) => { const [lx, ly] = local(x, y); return (lx >= 0 && lx <= 48 && ly >= 0 && ly <= 38); }, count: 46, spacing: 2.6, allowOn: on("slabCool", "slabCoolDark") });
  DA([["skull", 8, 28], ["bones", 40, 10], ["bonePile", 36, 29], ["rubble", 10, 9], ["rubble", 39, 27], ["ratHole", 6, 34], ["cobweb", 7, 7]]);
  // pump gallery and keeper's quarters: tools, ropes, a ledger, a candle, a cup of tea gone cold
  DA([["tools", 20, 8], ["rope", 27, 7], ["bucket", 21, 7], ["pipe", 24, 7], ["valve", 28, 8], ["gear", 30, 7], ["scroll", 21, 31], ["candle", 20, 30], ["cup", 20, 32], ["book", 31, 31], ["blanket", 18, 30], ["bread", 24, 31], ["rug", 19, 31]]);
  // the shafts: sand blown in from above, a scatter of dry leaves and a footprint of ash
  DA([["desertGrass", -1, -3], ["sprout", 0, -1], ["pebbles", -3, 0], ["desertGrass", 49, -3], ["sprout", 51, -1], ["pebbles", 48, 0], ["ash", 47, 1]]);

  // ================================================================ lights
  L(24.5, 19.5, 8.5, "#f4fbe8", 0.95);                                    // the pillar of daylight on the pool
  L(24.5, 19.5, 4.5, "#bff3ff", 0.6);
  L(-1.5, -1.5, 6.5, "#fff0b8", 0.9);                                       // the entry shaft
  L(50.5, -1.5, 6.5, "#fff0b8", 0.9);                                       // the exit shaft
  for (let x = 4; x <= 44; x += 8) { L(x + 0.5, 1.5, 3.6, "#ffcf80", 0.55, { flicker: 0.07 }); L(x + 0.5, 37.5, 3.6, "#ffcf80", 0.55, { flicker: 0.07 }); }
  for (let y = 5; y <= 33; y += 7) { L(1.5, y + 0.5, 3.4, "#ffcf80", 0.5, { flicker: 0.07 }); L(47.5, y + 0.5, 3.4, "#ffcf80", 0.5, { flicker: 0.07 }); }
  for (const [x, y] of [[10, 12], [10, 26], [38, 12], [38, 26]]) L(x + 0.5, y + 0.5, 5, "#6ae0d0", 0.45);   // cold glow off the water
  L(24.5, 7.5, 5, "#ffb060", 0.5, { flicker: 0.06 });                       // pump gallery
  L(24.5, 30.5, 5, "#ffb060", 0.55, { flicker: 0.06 });                     // keeper's hearth
  L(29.5, 31.5, 3, "#ff8a40", 0.7, { flicker: 0.12 });

  const scene = makeScene({
    id: "fm17-08-cistern-daylight",
    name: "地下水路 — 井戸の光",
    description: "Black water, blue stone and one white pillar of daylight dropping into the central pool; everything else is lit by a few orange lamps and the cold glow of the channel.",
    palette: { ...BASE_PALETTE, base: "#1e3a48", secondary: "#5a8a9a", accent: "#4ae0d0", emissive: "#fff0b8", surface: "#9ab4c0", leaf: "#3a7a6a", light: "#f0fbff", metal: "#8aa0a8" },
    ambientColor: "#6a9ab4",
    ambientIntensity: 0.58,
    fog: { mode: "low-ground", color: "#4a8a9a", opacity: 0.2, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#4aa8c8", strength: 0.16 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.5, blur: 2 }, { type: "vignette", strength: 0.52 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "ring", "layered"],
    densityClass: "medium",
    themeStatement: "光のほとんど届かない地下水路と大貯水槽。北西の竪穴の螺旋階段を降りると、黒い水路が島を一周する石の回廊に出る。島の中央の部屋では、真上の竪穴から落ちる一本の昼光の柱が四角い池に当たり、東西の水没した広間には膝まで水に浸かった円柱の森が並び、北にはポンプの回廊、南には番人の部屋がある。出口は北東の第二の竪穴。",
    primaryLandmark: { description: "中央の部屋の四角い池（真上の竪穴から落ちる白い昼光の柱、青緑の円柱の輪、浅い縁と黒い深み、二つの噴水と床の幾何学模様）", cells: [[16, 10], [32, 28]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "北西の竪穴の螺旋階段の底" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "中央の池の西の縁（開始地点付近）" },
      exit: { ...exit, passableRequired: true, note: "北東の第二の竪穴" },
      exits: [],
      secondaryLandmarks: [{ id: "west-bridge", ...bridgeW, note: "西の板橋" }, { id: "west-flooded-hall", ...west, note: "西の水没した円柱の森の石の通路" }, { id: "east-flooded-hall", ...east, note: "東の水没した円柱の森の石の通路" }, { id: "pump-gallery", ...pump, note: "北のポンプの回廊" }, { id: "keepers-room", ...keeper, note: "南の番人の部屋" }, { id: "sealed-shaft", ...sealed, note: "南西の塞がれた竪穴" }],
      activityZones: [{ id: "pool-chamber", ...N(24, 12) }],
      quietZones: [{ id: "south-ring", ...N(14, 36) }]
    },
    requiredConnections: [["entry", "west-bridge"], ["west-bridge", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "pump-gallery"], ["primaryLandmarkAccess", "keepers-room"], ["primaryLandmarkAccess", "east-flooded-hall"], ["east-flooded-hall", "exit"], ["west-bridge", "west-flooded-hall"]],
    protectedRoutes: [
      protectedRoute(c, { id: "shaft-to-west-bridge", from: "entry", to: "west-bridge", waypoints: routes.toRing, purpose: "竪穴の底から回廊を西の板橋へ", narrowIntent: "回廊は三マス幅だが円柱と荷で狭まることを意図" }),
      protectedRoute(c, { id: "bridge-to-pool", from: "west-bridge", to: "primaryLandmarkAccess", waypoints: routes.toPool, purpose: "板橋から水没した広間の通路を通り中央の池へ" }),
      protectedRoute(c, { id: "pool-to-pumps", from: "primaryLandmarkAccess", to: "pump-gallery", waypoints: routes.toNorth, purpose: "中央の池から北のポンプの回廊へ", narrowIntent: "部屋の戸口は三マス幅" }),
      protectedRoute(c, { id: "pool-to-keeper", from: "primaryLandmarkAccess", to: "keepers-room", waypoints: routes.toSouth, purpose: "中央の池から南の番人の部屋へ", narrowIntent: "部屋の戸口は三マス幅" }),
      protectedRoute(c, { id: "pool-to-east-hall", from: "primaryLandmarkAccess", to: "east-flooded-hall", waypoints: routes.toEast, purpose: "中央の池から東の水没した広間へ" }),
      protectedRoute(c, { id: "east-hall-to-exit", from: "east-flooded-hall", to: "exit", waypoints: routes.toExit, purpose: "東の広間から橋と回廊を北東の竪穴へ", narrowIntent: "回廊は円柱と荷で狭まることを意図" }),
      protectedRoute(c, { id: "west-bridge-to-hall", from: "west-bridge", to: "west-flooded-hall", waypoints: routes.toWestHall, purpose: "西の板橋から水没した広間の通路へ" })
    ],
    visualSelfQa: SELF_QA["fm17-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-08");
  return { c, scene, review, repair, routes };
}

export function qanatSource() {
  const { c, scene, review } = designQanat();
  return toSource(c, {
    canonicalId: "FM17-08",
    id: "fm17-08",
    name: "地下水路",
    description: "光のほとんど届かない地下水路と大貯水槽。竪穴の螺旋階段から、島を一周する黒い水路の石の回廊へ降り、中央の部屋の四角い池に落ちる昼光の柱、水没した円柱の森、ポンプの回廊と番人の部屋を巡る。",
    tags: ["fixed-map-200", "fm-17", "desert", "qanat", "cistern", "underground", "water"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-broken-aqueduct",
    package: PACKAGE,
    scene,
    review
  });
}
