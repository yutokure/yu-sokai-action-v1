// FM17-03 バザール — a covered bazaar around a domed crossroads hall.
//
// Four quarters — spices and dyes (north-west), metalworkers (north-east), carpets
// and cloth (south-west), the food court and its sun-struck plaza (south-east) — are
// cut by two wide avenues and a net of three-cell lanes. Roofs are canvas awnings in
// the colours of what is sold beneath; the lanes are cool and dim, and the only
// strong light falls on the crossing: a round, tiled hall with a fountain at its
// heart and a ring of pillars (the Primary Landmark). The game spawns on its floor.
// Hub + Corridor + Layered; the densest map of the pack, deliberately so.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, makeScene, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource, townBand } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 54, CX = 32, CY = 27;

const ROOFS = {
  spice: [["clothRed", "terracotta"], ["clothSaffron", "ochre"], ["terracotta", "terracottaDeep"], ["clothSaffron", "clothRed"]],
  metal: [["terracottaDeep", "mudbrickShade"], ["mudbrick", "mudbrickShade"], ["clothIndigo", "terracottaDeep"], ["terracotta", "terracottaDeep"]],
  cloth: [["clothIndigo", "clothTeal"], ["clothTeal", "clothCream"], ["clothCream", "clothSaffron"], ["clothIndigo", "clothRed"]],
  food: [["clothSaffron", "clothCream"], ["clothCream", "clothTeal"], ["clothRed", "clothCream"], ["ochre", "clothSaffron"]]
};

export function designBazaar() {
  const c = new Canvas({ width: W, height: H, seed: 1703 });
  desertKit(c);

  // ================================================================ terrain
  // everything under cloth is cool: shaded cobbles and flags, sun only where the canvas opens
  c.fillAll("cobble");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.58, "cobbleShade");
  c.paint((x, y) => c.noise(x + 20, y, 2.4, 2) > 0.8, "slabShade");
  // avenues: a carpet of pale flags down the middle, lighter where the awnings part
  c.rect(29, 1, 35, 52, "cobbleShade"); c.rect(30, 1, 34, 52, "cobble"); c.rect(31, 1, 33, 52, "slabWarm");
  c.rect(1, 24, 62, 30, "cobbleShade"); c.rect(1, 25, 62, 29, "cobble"); c.rect(1, 26, 62, 28, "slabWarm");
  // the quarters: four shop blocks each, rows facing the lanes between them
  const north = [{ y0: 2, y1: 5, f: "s" }, { y0: 9, y1: 12, f: "n" }, { y0: 13, y1: 16, f: "s" }, { y0: 20, y1: 23, f: "s" }];
  const south = [{ y0: 31, y1: 34, f: "n" }, { y0: 38, y1: 41, f: "n" }, { y0: 42, y1: 45, f: "s" }, { y0: 49, y1: 52, f: "n" }];
  const allDoors = [];
  const quarter = (name, x0, x1, rows, kind, seed, skip) => rows.forEach((row, i) => {
    const doors = townBand(c, { x0, x1, y0: row.y0, y1: row.y1, facing: row.f, seed: seed + i, roofs: ROOFS[kind], skip, minWidth: 4, maxWidth: 6, front: kind === "metal" ? ["terracottaDeep", "mudbrickShade", "latticeLight", "lattice"] : kind === "cloth" ? ["clothIndigo", "clothTeal", "clothCream", "clothRed"] : kind === "spice" ? ["clothRed", "clothSaffron", "clothSaffron", "ochre"] : ["clothSaffron", "clothCream", "clothTeal", "lime"], door: "doorBlue" });
    allDoors.push(...doors.map(d => ({ quarter: name, door: d })));
  });
  quarter("spice", 5, 28, north, "spice", 100, [[14, 16]]);
  quarter("metal", 36, 59, north, "metal", 200, [[48, 50]]);
  quarter("cloth", 5, 28, south, "cloth", 300, [[14, 16]]);
  // the south-east: two rows of food stalls, then the open sun court
  quarter("food", 36, 59, south.slice(0, 1), "food", 400, [[48, 50]]);
  // the sun court (south-east): pale flags, a ring of colour and a big tree
  c.rect(36, 35, 59, 52, "slabWarm");
  c.paint((x, y) => x >= 36 && x <= 59 && y >= 35 && y <= 52 && c.noise(x, y, 3, 2) > 0.6, "sandPale");
  mosaic(c, { x0: 41, y0: 39, x1: 54, y1: 50, pattern: "rings", a: "tileWhite", b: "turquoise", cell: 1.5 });
  c.rect(1, 31, 4, 52, "cobble");
  // ---- the hall: a round, bright, tiled crossing
  c.disc(CX + 0.5, CY + 0.5, 9.2, "slabShade");
  c.disc(CX + 0.5, CY + 0.5, 8.4, "tileWhite");
  c.paint((x, y) => Math.hypot(x - CX, y - CY) <= 8.1 && Math.floor(Math.hypot(x - CX, y - CY) / 1.35) % 2 === 1, "turquoise");
  c.paint((x, y) => Math.hypot(x - CX, y - CY) <= 4.6 && Math.hypot(x - CX, y - CY) > 3.0 && Math.floor((Math.atan2(y - CY, x - CX) + Math.PI) / (Math.PI / 4)) % 2 === 0, "lapis");
  c.paint((x, y) => Math.hypot(x - CX, y - CY) <= 2.4, "tileGold");
  c.paint((x, y) => Math.hypot(x - CX, y - CY) <= 1.2, "tileWhite");
  // a covered gate at each end of the avenues
  for (const [x0, x1] of [[26, 28], [36, 38]]) for (let y = 49; y <= 52; y++) for (let x = x0; x <= x1; x++) c.set(x, y, y % 2 ? "wTileTurq" : "wTileBlue");
  for (const [x0, x1] of [[26, 28], [36, 38]]) for (let y = 2; y <= 5; y++) for (let x = x0; x <= x1; x++) c.set(x, y, y % 2 ? "wTileBlue" : "wTileTurq");
  c.seal("sandstoneShade");

  // ---------------------------------------------------------------- landmark first
  // the pillars of the hall, with the four avenue mouths left open
  const nearAxis = angle => [0, 90, 180, 270, 360].some(a => Math.abs(angle - a) < 15);
  const pillars = ringPlace(c, ["columnTurq"], CX, CY, 8, 16, { phase: 11.25, skip: nearAxis });
  placeAll(c, [["fountain", CX, CY], ["lantern", CX - 3, CY - 3], ["lantern", CX + 3, CY - 3], ["lantern", CX - 3, CY + 3], ["lantern", CX + 3, CY + 3]]);
  placeAll(c, [["well", 47, 44], ["sycamore", 44, 41], ["sycamore", 53, 47], ["palm", 56, 38]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 51), hall = near(c, CX, CY + 2), north_ = near(c, CX, 3), spice = near(c, 10, 7), smith = near(c, 52, 7), cloth = near(c, 10, 46), food = near(c, 40, 36), court = near(c, 47, 46);
  const routes = {
    toHall: routeBetween(c, [entry.x, entry.y], [hall.x, hall.y], { wide: 3 }),
    toNorth: routeBetween(c, [hall.x, hall.y], [north_.x, north_.y], { wide: 3 }),
    toSpice: routeBetween(c, [hall.x, hall.y], [spice.x, spice.y], { wide: 2 }),
    toSmith: routeBetween(c, [hall.x, hall.y], [smith.x, smith.y], { wide: 2 }),
    toCloth: routeBetween(c, [hall.x, hall.y], [cloth.x, cloth.y], { wide: 2 }),
    toFood: routeBetween(c, [hall.x, hall.y], [food.x, food.y], { wide: 2 }),
    toCourt: routeBetween(c, [food.x, food.y], [court.x, court.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  // the avenue centres stay open: crowds, not walls
  c.reserveRect(31, 1, 33, 52); c.reserveRect(1, 26, 62, 28);

  // ---------------------------------------------------------------- dressing
  // shop-front counters on the lane side of each front, never in front of a door
  const counters = (quarter, names, every) => {
    const doorCells = new Set(allDoors.filter(d => d.quarter === quarter).map(d => `${d.door[0]},${d.door[1]}`));
    let n = 0;
    for (const { quarter: q, door: [dx, dy, facing] } of allDoors) {
      if (q !== quarter) continue;
      const step = facing === "s" ? 1 : -1;
      // walk along this band's front row on both sides of the door
      for (const off of [-2, 2, -5, 5]) {
        const x = dx + off, y = dy + step;
        if (!c.interior(x, y) || doorCells.has(`${x},${dy}`) || c.isWall(c.get(x, y)) || c.isWall(c.get(x, dy)) === false) continue;
        if (n++ % every !== 0) continue;
        c.put(names[n % names.length], x, y, { removable: true });
      }
    }
  };
  counters("spice", ["longTablePottery", "longTableDish", "barrels", "crates", "longTableFruit"], 1);
  counters("metal", ["longTableScale", "barrels", "crates", "cart", "longTable"], 1);
  counters("cloth", ["longTableCloth", "longTableCloth", "crates", "cart", "longTablePottery"], 1);
  counters("food", ["longTableBread", "longTableFruit", "longTableDish", "barrels", "roundTable"], 1);
  // the avenues: a few stalls and carts on the margins, leaving the carpeted middle clear
  placeAll(c, [["stallRed", 29, 6], ["stallTeal", 29, 14], ["stallSaffron", 34, 10], ["stallIndigo", 34, 18], ["stallCream", 29, 36], ["stallRed", 34, 40], ["stallStripe", 29, 46], ["stallGreen", 34, 32]]);
  placeAll(c, [["stallSaffron", 4, 24], ["stallIndigo", 8, 29], ["stallRed", 13, 24], ["stallTeal", 18, 29], ["stallStripe", 50, 24], ["stallCream", 55, 29], ["stallGreen", 45, 29], ["stallRed", 22, 24]]);
  // the hall edge: benches under the pillars
  placeAll(c, [["benchStone", CX - 6, CY - 4], ["benchStone", CX + 6, CY - 4], ["benchStone", CX - 4, CY - 6], ["benchStone", CX + 4, CY + 6]]);
  // the sun court: tea tables with benches, a long communal table, a stack of crates at the edge
  placeAll(c, [["roundTable", 40, 37], ["chair", 39, 37], ["chair", 41, 37], ["roundTable", 44, 37], ["chair", 43, 37], ["roundTable", 51, 37], ["chair", 50, 37], ["longTableBread", 55, 44], ["bench", 55, 46], ["bench", 56, 42], ["roundTable", 39, 48], ["chair", 38, 48], ["bench", 52, 51], ["crates", 58, 50], ["barrels", 57, 50], ["hearth", 45, 36]]);
  // the margins: carts, barrels and a drinking fountain keep the perimeter alley busy
  placeAll(c, [["cart", 2, 40], ["barrels", 2, 36], ["crates", 2, 46], ["cart", 61, 14], ["barrels", 61, 20], ["crates", 61, 8], ["well", 2, 12], ["palm", 2, 18]]);
  const repair = c.ensureConnected(() => "sandstoneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the hall: lanterns on every pillar, an inlay ring and the fountain's spray
  placeDecos(c, [["inlay", CX - 2, CY - 5], ["inlay", CX + 2, CY - 5], ["inlay", CX - 2, CY + 5], ["inlay", CX + 2, CY + 5], ["inlay", CX - 5, CY - 2], ["inlay", CX - 5, CY + 2], ["inlay", CX + 5, CY - 2], ["inlay", CX + 5, CY + 2], ["glyph", CX + 1, CY - 1], ["glyph", CX - 1, CY + 1], ["foam", CX - 1, CY - 1], ["foam", CX + 1, CY + 1], ["spark", CX, CY - 2], ["spark", CX, CY + 2]]);
  for (const [x, y] of pillars) c.deco("lantern", x, y + 1);
  // what each quarter sells, spread along its lane fronts
  const sprinkle = (quarter, names, count, spacing = 2.2) => c.scatterDeco(names, { region: (x, y) => allDoors.some(d => d.quarter === quarter && Math.abs(d.door[0] - x) < 9 && Math.abs(d.door[1] - y) < 4), count, spacing, allowOn: on("cobble", "cobbleShade", "slabShade") });
  sprinkle("spice", ["salt", "sack", "herb", "basket", "food", "bowl", "pot", "incense"], 34);
  sprinkle("metal", ["smith", "tools", "chain", "coin", "ash", "bucket", "pottery", "scale"], 34);
  sprinkle("cloth", ["cloth", "loom", "rug", "cushion", "basket", "blanket", "rope", "sack"], 34);
  sprinkle("food", ["fruit", "bread", "food", "dish", "cup", "bottle", "melon", "basket"], 30);
  // door signs and hanging lanterns
  allDoors.forEach(({ door: [x, y, facing] }, index) => { const dy = facing === "s" ? 1 : -1; c.deco(index % 3 === 0 ? "sign" : index % 3 === 1 ? "lantern" : "goods", x, y + dy); });
  // the lanes: strings of lanterns every few cells so the dim is warm, not dark
  for (const y of [7, 18, 36, 46]) for (let x = 6; x <= 60; x += 5) if (x < 28 || x > 36) c.deco("lantern", x, y);
  for (const x of [2, 61]) for (let y = 4; y <= 50; y += 4) c.deco("lantern", x, y);
  // the avenues carry hanging lamps, a carpet of petals, spice dust and the odd crushed fruit
  for (let y = 3; y <= 51; y += 4) { c.deco("lantern", 30, y); c.deco("lantern", 34, y); }
  for (let x = 4; x <= 60; x += 4) { c.deco("lantern", x, 25); c.deco("lantern", x, 29); }
  c.scatterDeco(["flower", "leaves", "pebbles", "fruit", "salt"], { region: (x, y) => (x >= 29 && x <= 35) || (y >= 24 && y <= 30), count: 40, spacing: 2.6, allowOn: on("cobble", "cobbleShade", "slabWarm") });
  // the sun court: potted herbs by the tables, melons and a little shade of leaves
  c.scatterDeco(["herb", "pot", "melon", "flower", "cup", "dish", "leaves"], { region: (x, y) => x >= 36 && y >= 35, count: 26, spacing: 2.4, allowOn: on("slabWarm", "sandPale", "tileWhite", "turquoise") });

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 11, "#fff0c0", 0.95);                       // the sun falling through the crossing
  c.light(CX + 0.5, CY + 0.5, 5.5, "#bff3ea", 0.5);
  for (let y = 3; y <= 51; y += 6) { c.light(31.5, y + 0.5, 3.6, "#ffd48a", 0.42, { flicker: 0.05 }); c.light(34.5, y + 3.5, 3.6, "#ffd48a", 0.42, { flicker: 0.05 }); }
  for (let x = 4; x <= 60; x += 7) { c.light(x + 0.5, 25.5, 3.4, "#ffd48a", 0.42, { flicker: 0.05 }); c.light(x + 3.5, 29.5, 3.4, "#ffd48a", 0.42, { flicker: 0.05 }); }
  for (const [x, y] of [[10, 7.5], [20, 18.5], [52, 7.5], [44, 18.5], [10, 36.5], [20, 46.5]]) c.light(x + 0.5, y, 4.5, "#ffb86a", 0.45, { flicker: 0.06 });
  c.light(47.5, 44.5, 10, "#fff4d0", 0.7);                                // the sun court

  const scene = makeScene({
    id: "fm17-03-bazaar-awnings",
    name: "バザール — 天幕の下",
    description: "Dim, warm light under canvas awnings: lamps strung along every lane, spice-coloured shade, and one great shaft of white sun falling on the tiled crossing.",
    palette: { ...BASE_PALETTE, base: "#4a3a3a", secondary: "#c0804a", accent: "#e8502c", emissive: "#ffc878", surface: "#d8b080", fabric: "#c0402e", light: "#ffd0a0" },
    ambientColor: "#e8c08a",
    ambientIntensity: 0.9,
    fog: { mode: "layered-noise", color: "#d8a868", opacity: 0.1, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ffa856", strength: 0.08 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.4, blur: 1.8 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "corridor", "layered"],
    densityClass: "high",
    themeStatement: "天幕の下の迷路のような屋根付きバザール。香辛料・金物・布と絨毯・食べ物の四つの区画が二本の大通りと三マス幅の路地の網で結ばれ、薄暗く温かい灯りの路地の中で、交差点の円形のタイル張りの大広間だけに白い光が落ちる。南東には強い日差しの中庭。",
    primaryLandmark: { description: "大通りの交差点の円形の大広間（青緑と白と金のタイル張りの床、中央の噴水、十六本の青緑の円柱の輪、四隅の灯籠、真上から落ちる白い光）", cells: [[CX - 9, CY - 9], [CX + 9, CY + 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の大通りの端、市の門" },
      primaryLandmarkAccess: { ...hall, passableRequired: true, note: "大広間の噴水のそば" },
      exit: { ...north_, passableRequired: true, note: "北の大通りの端、北門" },
      exits: [],
      secondaryLandmarks: [{ id: "spice-lane", ...spice, note: "香辛料と染料の路地" }, { id: "smith-lane", ...smith, note: "金物師の路地" }, { id: "carpet-lane", ...cloth, note: "絨毯と布の路地" }, { id: "tea-tables", ...food, note: "日向の茶席" }, { id: "sun-court", ...court, note: "南東の陽光の中庭" }],
      activityZones: [{ id: "avenue-crossing", ...near(c, CX + 4, CY) }],
      quietZones: [{ id: "sun-court-quiet", ...near(c, 56, 46) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "spice-lane"], ["primaryLandmarkAccess", "smith-lane"], ["primaryLandmarkAccess", "carpet-lane"], ["primaryLandmarkAccess", "tea-tables"], ["tea-tables", "sun-court"]],
    protectedRoutes: [
      protectedRoute(c, { id: "south-avenue", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toHall, purpose: "南の市門から大通りを通り大広間へ" }),
      protectedRoute(c, { id: "north-avenue", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toNorth, purpose: "大広間から北の大通りを北門へ" }),
      protectedRoute(c, { id: "to-spices", from: "primaryLandmarkAccess", to: "spice-lane", waypoints: routes.toSpice, purpose: "大広間から香辛料の路地へ", narrowIntent: "三マス幅の路地は店先の台で狭まることを意図" }),
      protectedRoute(c, { id: "to-smiths", from: "primaryLandmarkAccess", to: "smith-lane", waypoints: routes.toSmith, purpose: "大広間から金物師の路地へ", narrowIntent: "三マス幅の路地は店先の台で狭まることを意図" }),
      protectedRoute(c, { id: "to-carpets", from: "primaryLandmarkAccess", to: "carpet-lane", waypoints: routes.toCloth, purpose: "大広間から絨毯の路地へ", narrowIntent: "三マス幅の路地は店先の台で狭まることを意図" }),
      protectedRoute(c, { id: "to-tea", from: "primaryLandmarkAccess", to: "tea-tables", waypoints: routes.toFood, purpose: "大広間から南東の茶席へ" }),
      protectedRoute(c, { id: "tea-to-court", from: "tea-tables", to: "sun-court", waypoints: routes.toCourt, purpose: "茶席から陽光の中庭へ" })
    ],
    visualSelfQa: SELF_QA["fm17-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-03");
  return { c, scene, review, repair, routes };
}

export function bazaarSource() {
  const { c, scene, review } = designBazaar();
  return toSource(c, {
    canonicalId: "FM17-03",
    id: "fm17-03",
    name: "バザール",
    description: "天幕の下の迷路のような屋根付きの市場。香辛料・金物・絨毯・食べ物の四区画が二本の大通りと路地の網で結ばれ、交差点の円形のタイル張りの大広間だけに白い光が落ちる。",
    tags: ["fixed-map-200", "fm-17", "desert", "bazaar", "souk", "market", "dense"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-ring-oasis-city",
    package: PACKAGE,
    scene,
    review
  });
}
