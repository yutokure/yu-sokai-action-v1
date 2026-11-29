// FM14-09 港の倉庫街 — the Harbour Warehouse District at foggy dawn.
//
// The biggest map of the pack and the only one that is Fragmented: a grid of long
// corrugated warehouses and 3-wide service alleys (Corridor) behind a quay road,
// then a broken shoreline of timber piers, a breakwater and open water. The
// Primary Landmark is the dock crane on the east pier beside a moored
// three-masted ship that can be boarded by its gangplank. A lighthouse closes the
// breakwater, a fish market fills the west quay. Pale cold fog, yellow lamps.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, goodsBelow, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, toSource, westernKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 84, H = 54;

export function designHarbour() {
  const c = new Canvas({ width: W, height: H, seed: 1409 });
  westernKit(c);
  const apron = (x, y) => (c.noise(x, y, 2.4, 2) > 0.66 ? "cobbleWet" : "cobble");

  // ================================================================ terrain
  c.fillAll("deepWater");
  // Water shading: a bright band near the shore.
  c.paint((x, y) => y >= 33 && c.noise(x, y, 4, 2) > 0.55, "riverWall");
  // Land: the town, the quay road and the apron.
  c.rect(1, 1, 82, 32, "cobble");
  c.paint((x, y) => y >= 1 && y <= 32 && c.noise(x, y, 2.4, 2) > 0.68, "cobbleWet");
  c.rect(1, 24, 82, 28, "cobble");                        // quay road
  c.paint((x, y) => y >= 24 && y <= 28 && (x + y) % 6 === 0, "cobbleWarm");
  c.rect(1, 29, 82, 32, "flagDark");                       // apron
  c.paint((x, y) => y >= 29 && y <= 32 && c.noise(x, y, 2.2, 2) > 0.5, "flag");
  // Piers.
  const pier = (x0, y0, x1, y1) => { c.rect(x0, y0, x1, y1, "wood"); c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x + y) % 5 === 0, "woodDark"); };
  pier(8, 33, 13, 44);
  pier(30, 33, 35, 47);
  pier(66, 33, 71, 44);
  // The breakwater to the east, ending in the lighthouse.
  c.rect(72, 31, 79, 33, "flagDark");
  c.rect(72, 30, 79, 30, "stoneLight"); c.rect(72, 34, 79, 34, "stoneLight");
  // The moored ship: a pointed timber hull with a plank deck.
  const hull = (x, y) => { const cy = 41, half = Math.min(3.4, (62 - x) * 0.55 + 0.9, (x - 36) * 0.4 + 2.6); return x >= 36 && x <= 62 && Math.abs(y - cy) <= half; };
  c.paint(hull, "timberDark");
  c.paint((x, y) => hull(x, y) && !(hull(x - 1, y) && hull(x + 1, y) && hull(x, y - 1) && hull(x, y + 1)), "timberDark");
  c.paint((x, y) => hull(x, y) && hull(x - 1, y) && hull(x + 1, y) && hull(x, y - 1) && hull(x, y + 1), (x, y) => ((x + y) % 4 === 0 ? "woodDark" : "wood"));
  c.rect(36, 40, 36, 41, "wood");                          // the gangplank opening
  c.rect(35, 40, 36, 41, "woodWarm");
  // Masts and sails: three timber masts, cream sails to port and starboard.
  for (const mxp of [42, 50, 57]) { c.set(mxp, 41, "timberDark"); c.rect(mxp - 1, 39, mxp + 1, 39, "plaster"); c.rect(mxp - 1, 43, mxp + 1, 43, "plaster"); }
  // The dock crane: a steel tower with a hazard-striped jib over the water and a counter-jib.
  c.rect(66, 38, 68, 40, "steel"); c.set(67, 39, "windowWarm");
  for (let x = 54; x <= 65; x++) c.set(x, 39, x % 2 === 0 ? "steel" : "roofRust");
  for (let x = 69; x <= 72; x++) c.set(x, 39, x % 2 === 0 ? "steel" : "roofRust");
  // The quay-side warehouses: two rows of long corrugated halls with service alleys.
  const warehouse = (x0, y0, x1, y1, roof, face, doorFacing) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, (y + x0) % 2 === 0 ? roof[0] : roof[1]);
    c.rect(x0, y0, x0, y1, "steel"); c.rect(x1, y0, x1, y1, "steel");
    const fy = doorFacing === "s" ? y1 : y0;
    for (let x = x0 + 1; x < x1; x++) c.set(x, fy, face);
    const mid = Math.floor((x0 + x1) / 2);
    c.rect(mid - 1, fy, mid + 1, fy, "door");
    for (let x = x0 + 2; x < x1 - 1; x += 3) if (Math.abs(x - mid) > 2) c.set(x, fy, "windowDay");
    c.set(x0, fy, "steel"); c.set(x1, fy, "steel");
  };
  const rusts = [["roofRust", "roofRustB"], ["roofTeal", "roofTealB"], ["slate", "slateB"], ["roofRust", "roofRustB"]];
  [[3, 14], [19, 30], [35, 46], [51, 62], [67, 78]].forEach(([x0, x1], i) => warehouse(x0, 17, x1, 22, rusts[i % 4], i % 2 ? "plasterBlue" : "timber", "s"));
  [[3, 14], [19, 30], [35, 46], [51, 62], [67, 78]].forEach(([x0, x1], i) => warehouse(x0, 4, x1, 11, rusts[(i + 1) % 4], i % 2 ? "timber" : "plaster", "s"));
  // Alleys stay cobble between the rows (y 12..16) and between halls.
  // A customs house with a clock-less brick front, and the fish market roof on the west quay.
  c.rect(40, 24, 50, 24, "cobble");
  c.paint((x, y) => x >= 56 && x <= 64 && y >= 26 && y <= 28 && false, "cobble");
  // Lighthouse tower.
  c.rect(78, 25, 82, 29, "stoneLight");
  c.rect(79, 26, 81, 28, "verdigris");
  c.set(80, 27, "glassGold");
  c.seal("stone");
  // The seal made the outer ring stone; fine for the quay.

  // ---------------------------------------------------------------- landmark
  placeAll(c, [["crane", 69, 42], ["cargoCrate", 70, 36], ["cargoCrate", 66, 42], ["pallet", 68, 36], ["lampPost", 66, 34], ["lampPost", 71, 34]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 3, 26), access = near(c, 68, 33), deck = near(c, 44, 41), lighthouse = near(c, 77, 32), market = near(c, 8, 26), customs = near(c, 45, 26), pierW = near(c, 11, 42), exit = near(c, 79, 26);
  const routes = {
    roadToCrane: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    craneToDeck: routeBetween(c, [access.x, access.y], [deck.x, deck.y]),
    craneToLighthouse: routeBetween(c, [access.x, access.y], [lighthouse.x, lighthouse.y]),
    roadToMarket: routeBetween(c, [entry.x, entry.y], [market.x, market.y]),
    toPierW: routeBetween(c, [market.x, market.y], [pierW.x, pierW.y]),
    toCustoms: routeBetween(c, [entry.x, entry.y], [customs.x, customs.y]),
    toExit: routeBetween(c, [access.x, access.y], [exit.x, exit.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);

  // Ship: masts, cargo, rope; the gangplank is kept open.
  placeAll(c, [["barrels", 40, 39], ["crates", 40, 43], ["cargoCrate", 47, 39], ["cargoCrate", 48, 43], ["barrels", 57, 40], ["handcart", 56, 43]]);
  // Quay: cargo stacks along the apron, benches, lamp posts.
  rowPlace(c, ["cargoCrate", "crates", "barrels", "pallet", "cargoCrate"], { x0: 18, y0: 30, x1: 62, y1: 30, step: 5 });
  rowPlace(c, ["lampPost"], { x0: 6, y0: 29, x1: 78, y1: 29, step: 9 });
  // Fish market (west quay): stalls and tables.
  placeAll(c, [["stallBlue", 4, 25], ["stallWhite", 7, 25], ["stallBlue", 10, 25], ["stallWhite", 13, 25], ["longTableFish", 5, 29], ["longTableFish", 9, 29], ["barrels", 15, 25], ["crates", 16, 27]]);
  // Warehouse yards: crates and barrels in the alleys (removable scatter).
  c.scatter(["crates", "barrels", "cargoCrate", "pallet", "handcart"], { region: (x, y) => (y >= 12 && y <= 16) || (y >= 23 && y <= 28), count: 48, spacing: 3.4, removable: true, allowOn: s => [c.tok("cobble"), c.tok("cobbleWet"), c.tok("cobbleWarm")].includes(s) });
  // Lighthouse keeper's bench and the breakwater lamps.
  placeAll(c, [["lampPost", 73, 31], ["lampPost", 78, 33], ["bench", 75, 32], ["boulder", 74, 30]]);
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Fish market goods.
  placeDecos(c, [["fish", 4, 27], ["fish", 7, 27], ["fish", 10, 27], ["fish", 13, 27], ["basket", 5, 27], ["bucket", 9, 27], ["rope", 12, 27], ["shells", 6, 30], ["starfish", 11, 30], ["sign", 3, 24]]);
  // Quay: ropes, nets, hawsers, barnacles on the stone, puddles of foam.
  c.scatterDeco(["rope", "chain", "bucket", "sack", "basket", "foam", "feathers"], { region: (x, y) => y >= 29 && y <= 33, count: 60, spacing: 2.2, allowOn: on("flagDark", "flag", "wood", "woodDark") });
  c.scatterDeco(["barnacles", "seaweed", "shells", "starfish", "pebbles"], { region: (x, y) => y === 33 || y === 32, count: 26, spacing: 2.6, allowOn: on("flag", "flagDark") });
  c.scatterDeco(["stain", "rust", "pebbles", "leaves", "sack", "cargoLabel"], { region: (x, y) => (y >= 12 && y <= 16) || (y >= 23 && y <= 28), count: 80, spacing: 2, allowOn: on("cobble", "cobbleWet", "cobbleWarm") });
  // Lamps along the quay road and in the alleys.
  for (let x = 6; x <= 78; x += 8) { c.deco("lamp", x, 24); c.deco("lamp", x + 4, 14); }
  // The ship: ropes, sails folded (cloth), a bell.
  placeDecos(c, [["rope", 41, 40], ["cloth", 45, 40], ["cloth", 46, 42], ["rope", 53, 42], ["chain", 36, 41], ["lantern", 38, 41], ["lantern", 59, 41], ["candles", 50, 41], ["sunSymbol", 35, 40]]);
  // Crane: labels, a hook coil, warning lamps.
  placeDecos(c, [["chain", 69, 38], ["cargoLabel", 68, 41], ["rope", 69, 41], ["lantern", 66, 36], ["lantern", 71, 36], ["cargoLabel", 70, 38]]);
  // Pier boards: lanterns and barrels of tar.
  for (const [x, y] of [[9, 35], [12, 39], [31, 36], [34, 41], [67, 35]]) c.deco("lantern", x, y);

  // ================================================================ lights
  c.light(68, 37, 7.5, "#ffd890", 0.55);
  c.light(80, 27, 11, "#fff0b0", 0.85, { flicker: 0.04 });
  c.light(80, 27, 5, "#ffffff", 0.7);
  for (let x = 6; x <= 78; x += 8) c.light(x + 0.5, 24.5, 3.6, "#ffe2a0", 0.4, { flicker: 0.03 });
  for (let x = 6; x <= 78; x += 9) c.light(x + 0.5, 29.5, 3.2, "#ffe2a0", 0.4, { flicker: 0.03 });
  for (const [x, y] of [[44.5, 41.5], [52.5, 41.5], [38.5, 41.5], [59.5, 41.5]]) c.light(x, y, 3.4, "#ffc880", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[9.5, 35.5], [12.5, 39.5], [31.5, 36.5], [34.5, 41.5]]) c.light(x, y, 3, "#ffd890", 0.4, { flicker: 0.04 });
  for (const x of [9, 24, 40, 56, 72]) c.light(x, 14.5, 4, "#ffe0a8", 0.28);
  c.light(8, 27, 4.5, "#ffe0b0", 0.4);

  const scene = makeScene({
    id: "fm14-09-harbour-fog",
    name: "港の倉庫街 — 霧の夜明け",
    description: "Pale cold fog at first light over the harbour: yellow lamps along the quay, the lighthouse beam, wet cobbles and a ship's masts rising out of the haze.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#3e4a58", secondary: "#788898", accent: "#e0b060", fabric: "#8a5a40", surface: "#c0ccd4", trim: "#3a4452", metal: "#8a98a8", emissive: "#fff0b0", leaf: "#4a6a58" },
    ambientColor: "#d0dce8",
    ambientIntensity: 0.84,
    fog: { mode: "layered-noise", color: "#d4e0ea", opacity: 0.16, speed: 0.03, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#9ab4cc", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.2, blur: 1.4 }, { type: "vignette", strength: 0.22 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["fragmented", "corridor", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "霧の夜明けの港。波止場の道の背後に長い波形屋根の倉庫が並んで路地の回廊を作り、前には木の桟橋、防波堤、開けた水面が断片的に広がる。東の桟橋の巨大クレーンと係留された三本マストの船、乗船できるタラップ、防波堤の先の灯台。",
    primaryLandmark: { description: "東の桟橋の巨大な荷役クレーン（ジブが水面へ伸びる）と、隣の桟橋に係留された三本マストの船", cells: [[67, 39]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の埠頭道路の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "東の桟橋の付け根、クレーンの足元" },
      exit: { ...exit, passableRequired: true, note: "灯台の足元（埠頭道路の東端）" },
      exits: [],
      secondaryLandmarks: [{ id: "shipDeck", ...deck, note: "船の甲板（タラップから）" }, { id: "lighthouse", ...lighthouse, note: "防波堤の灯台" }, { id: "fishMarket", ...market, note: "西の魚市場" }, { id: "customs", ...customs, note: "埠頭道路中央の税関前" }, { id: "westPier", ...pierW, note: "西の桟橋の先" }],
      activityZones: [{ id: "fishMarketStalls", ...near(c, 9, 26) }],
      quietZones: [{ id: "westPierEnd", ...near(c, 11, 43) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "shipDeck"], ["primaryLandmarkAccess", "lighthouse"], ["entry", "fishMarket"], ["fishMarket", "westPier"], ["entry", "customs"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-crane", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.roadToCrane, purpose: "埠頭道路を東へ進み桟橋のクレーンへ", narrowIntent: "路地や積荷の間は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "crane-to-deck", from: "primaryLandmarkAccess", to: "shipDeck", waypoints: routes.craneToDeck, purpose: "クレーンの桟橋から船のタラップを渡り甲板へ", narrowIntent: "タラップは2マス幅を意図" }),
      protectedRoute(c, { id: "crane-to-lighthouse", from: "primaryLandmarkAccess", to: "lighthouse", waypoints: routes.craneToLighthouse, purpose: "桟橋の付け根から防波堤を歩き灯台へ", narrowIntent: "防波堤は狭い通路を意図" }),
      protectedRoute(c, { id: "road-to-market", from: "entry", to: "fishMarket", waypoints: routes.roadToMarket, purpose: "入口から西の魚市場へ", narrowIntent: "屋台の間は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "market-to-westpier", from: "fishMarket", to: "westPier", waypoints: routes.toPierW, purpose: "魚市場から西の桟橋の先へ", narrowIntent: "桟橋は狭い通路を意図" }),
      protectedRoute(c, { id: "road-to-customs", from: "entry", to: "customs", waypoints: routes.toCustoms, purpose: "埠頭道路の中央の税関前へ", narrowIntent: "積荷の間は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "crane-to-exit", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toExit, purpose: "桟橋の付け根から埠頭道路の東端の灯台の足元へ", narrowIntent: "積荷の間は2マス未満の箇所を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-09");
  return { c, scene, review, repair, routes };
}

export function harbourSource() {
  const { c, scene, review } = designHarbour();
  return toSource(c, {
    canonicalId: "FM14-09",
    id: "fm14-09",
    name: "港の倉庫街",
    description: "霧の夜明けの港。波形屋根の倉庫が並ぶ路地の先に、木の桟橋、防波堤、開けた水面。東の桟橋には巨大な荷役クレーンと乗船できる三本マストの船、防波堤の先には灯台、西の埠頭には魚市場。",
    tags: ["fixed-map-200", "fm-14", "western-european", "harbour", "warehouse", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-kings-road",
    package: PACKAGE,
    scene,
    review
  });
}
