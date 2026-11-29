// FM15-04 五重塔境内 — an autumn temple precinct built around a five-storey pagoda.
//
// Inside a covered cloister (回廊: a ring of wooden corridor behind a plaster wall and
// a colonnade) the plan follows the old Horyuji layout: the two-storey sanmon gate
// with its fierce guardians on the south axis, then a wide gravel court with the
// five-storey pagoda on the west (the Primary Landmark: five roofs shrinking to a
// gilded finial), the kondo (golden hall) on the east, the lecture hall closing
// the north, and a bell tower and sutra repository in the corners. Gingko and
// maple turn gold and red. Symmetry broken on purpose; Ring + Axis + Hub.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 56, H = 64;
const GX = 28;                         // the gate / main axis

// The pagoda in front elevation, bottom row first. Each tier is [kind, half-width].
function pagoda(c, cx, yb) {
  const tiers = [["wall", 4], ["wall", 4], ["roof", 6], ["roof", 6], ["wall", 3], ["roof", 5], ["roof", 5], ["wall", 2], ["roof", 4], ["roof", 4], ["wall", 1], ["roof", 3], ["roof", 3], ["wall", 1], ["roof", 2], ["roof", 2]];
  let y = yb;
  const roofs = [];
  tiers.forEach(([kind, half], index) => {
    for (let x = cx - half; x <= cx + half; x++) {
      if (kind === "roof") { c.set(x, y, (x + y) % 2 === 0 ? "kawara" : "kawaraB"); }
      else if (index <= 1 && Math.abs(x - cx) <= 1) c.set(x, y, "woodDark");                                              // the doorway into the hall
      else if (index === 0) c.set(x, y, (x - cx) % 2 === 0 ? "vermilion" : "plaster");
      else c.set(x, y, (x - cx) % 2 === 0 ? "vermilion" : "shoji");
    }
    if (kind === "roof") roofs.push(y);
    y--;
  });
  // eaves: a lighter line at the lowest edge of each roof
  for (const ry of roofs.filter((_, i) => i % 2 === 0)) for (let x = 0; x < c.width; x++) if (c.get(x, ry) === c.tok("kawara") && c.get(x, ry + 1) !== c.tok("kawara") && c.get(x, ry + 1) !== c.tok("kawaraB")) c.set(x, ry, "kawaraDark");
  // sorin: the gilded finial
  const spire = ["gold", "lacquerBlack", "gold", "lacquerBlack", "gold", "lacquerBlack"];
  spire.forEach((token, i) => c.set(cx, y - i, token));
  c.set(cx - 1, y - 2, "gold"); c.set(cx + 1, y - 2, "gold");
  return { top: y - spire.length + 1 };
}

// The kondo: a two-storey hall with a double hipped roof.
function kondo(c, cx, yb) {
  const rows = [["wall", 6], ["wall", 6], ["roof", 8], ["roof", 8], ["wall", 4], ["roof", 6], ["roof", 5], ["roof", 3]];
  let y = yb;
  rows.forEach(([kind, half], index) => {
    for (let x = cx - half; x <= cx + half; x++) {
      if (kind === "roof") c.set(x, y, (x + y) % 2 === 0 ? "copper" : "copperB");
      else if (index <= 1 && Math.abs(x - cx) <= 1) c.set(x, y, "woodDark");                                              // the doorway into the hall
      else if (index === 0) c.set(x, y, (x - cx) % 2 === 0 ? "vermilion" : "plaster");
      else c.set(x, y, (x - cx) % 2 === 0 ? "vermilion" : "shoji");
    }
    y--;
  });
  c.set(cx, y + 1, "gold");
  return { top: y };
}

export function designPagodaPrecinct() {
  const c = new Canvas({ width: W, height: H, seed: 1504 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("moss");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.62, "mossDeep");
  c.paint((x, y) => c.noise(x + 30, y, 4, 2) > 0.7, "grass");
  // --- the cloister ring (wall, corridor floor, colonnade) and the court inside
  c.rect(3, 9, 52, 50, "plaster");
  for (let x = 3; x <= 52; x++) { c.set(x, 9, x % 3 === 1 ? "shoji" : "plaster"); c.set(x, 50, x % 3 === 1 ? "shoji" : "plaster"); }
  for (let y = 9; y <= 50; y++) { c.set(3, y, y % 3 === 1 ? "shoji" : "plaster"); c.set(52, y, y % 3 === 1 ? "shoji" : "plaster"); }
  c.rect(4, 10, 51, 49, "wood");
  c.paint((x, y) => x >= 4 && x <= 51 && y >= 10 && y <= 49 && c.noise(x, y, 2, 2) > 0.8, "woodDark");
  c.rect(8, 14, 47, 45, "shirasu");
  c.paint((x, y) => x >= 8 && x <= 47 && y >= 14 && y <= 45 && c.noise(x, y, 2.4, 2) > 0.7, "shirasuB");
  // the axis: stone slabs from the gate to the lecture hall; the cross paths to the pagoda and kondo
  c.rect(GX - 2, 14, GX + 2, 49, "stone"); c.rect(GX - 1, 14, GX + 1, 49, "stoneWarm");
  c.rect(17, 36, GX - 3, 38, "stone"); c.rect(GX + 3, 36, 40, 38, "stone");
  // moss gardens in the court corners, a pond at the south-west
  c.ellipse(13, 42, 4.5, 2.8, "moss"); c.ellipse(43, 42, 4.5, 2.8, "moss");
  c.ellipse(13, 42, 2.6, 1.4, "shallowJade"); c.ellipse(13, 42, 1.4, 0.7, "deepWaterWall");
  // --- the pagoda (west of the axis) and its platform
  c.rect(8, 38, 24, 41, "stoneDark"); c.rect(9, 39, 23, 41, "stone");
  const tower = pagoda(c, 16, 37);
  // --- the kondo (east of the axis)
  c.rect(31, 38, 49, 40, "stoneDark"); c.rect(32, 39, 48, 40, "stone");
  kondo(c, 40, 37);
  // --- lecture hall to the north: a broad low hall closing the axis
  c.rect(21, 14, 35, 19, "bark");
  for (let y = 14; y <= 17; y++) for (let x = 21; x <= 35; x++) c.set(x, y, (x + y) % 2 ? "bark" : "barkB");
  for (let x = 21; x <= 35; x++) c.set(x, 18, x % 2 ? "shoji" : "vermilion");
  for (let x = 21; x <= 35; x++) c.set(x, 19, x % 2 ? "plaster" : "lattice");
  c.rect(GX - 1, 18, GX + 1, 19, "woodDark");
  // --- bell tower (north-east corner) and sutra repository (north-west)
  c.rect(41, 15, 46, 19, "kawara"); for (let y = 15; y <= 17; y++) for (let x = 41; x <= 46; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
  c.rect(41, 18, 46, 19, "plaster"); c.set(43, 19, "wood"); c.set(44, 19, "wood"); c.set(43, 18, "wood"); c.set(44, 18, "wood");
  c.rect(9, 15, 14, 19, "kawaraDark"); for (let y = 15; y <= 17; y++) for (let x = 9; x <= 14; x++) c.set(x, y, (x + y) % 2 ? "kawaraDark" : "kawaraDarkB");
  c.rect(9, 18, 14, 19, "plasterBlack"); c.set(11, 19, "door"); c.set(12, 19, "door");
  // --- the sanmon: two-storey gate on the south wall, open passage between guardians
  c.rect(23, 51, 33, 52, "kawaraDark"); for (let y = 51; y <= 52; y++) for (let x = 23; x <= 33; x++) c.set(x, y, (x + y) % 2 ? "kawaraDark" : "kawaraDarkB");
  c.rect(25, 53, 31, 53, "plaster"); for (let x = 25; x <= 31; x++) c.set(x, 53, (x - 25) % 2 ? "shoji" : "vermilion");
  c.rect(21, 54, 35, 55, "kawara"); for (let y = 54; y <= 55; y++) for (let x = 21; x <= 35; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
  c.rect(23, 56, 33, 56, "vermilion"); for (let x = 23; x <= 33; x++) c.set(x, 56, (x - 23) % 2 ? "plaster" : "vermilion");
  c.rect(GX - 2, 50, GX + 2, 56, "stoneWarm");                                    // the passage cuts through the whole gate
  c.rect(GX - 2, 51, GX + 2, 51, "lacquer"); c.rect(GX - 2, 54, GX + 2, 54, "lacquer");
  // --- the village approach and the outer grounds
  c.rect(20, 57, 36, H - 2, "gravel"); c.rect(GX - 2, 57, GX + 2, H - 2, "stone"); c.rect(GX - 1, 57, GX + 1, H - 2, "stoneWarm");
  c.rect(1, H - 5, W - 2, H - 2, "dirt"); c.rect(GX - 2, H - 5, GX + 2, H - 2, "stoneWarm");
  c.paint((x, y) => y >= 57 && (x < 20 || x > 36) && c.noise(x, y, 4, 2) > 0.5, "grass");
  c.paint((x, y) => y <= 8, "cedar");
  c.rect(1, 1, 8, 8, "cedarDeep"); c.rect(47, 1, 54, 8, "cedarDeep");
  c.seal("cedarDeep");

  // ---------------------------------------------------------------- landmark first
  // the colonnade along the inner edge of the corridor ring; gaps keep the court open
  for (let x = 8; x <= 47; x += 3) { placeAll(c, [["columnRed", x, 13]]); if (x < 24 || x > 32) placeAll(c, [["columnRed", x, 46]]); }
  for (let y = 16; y <= 43; y += 3) placeAll(c, [["columnRed", 7, y], ["columnRed", 48, y]]);
  // guardians in the sanmon, stone lanterns before the pagoda and kondo, the great censer
  placeAll(c, [["guardian", GX - 3, 53], ["guardian", GX + 3, 53], ["lanternGlow", 14, 40], ["lanternGlow", 18, 40], ["lanternGlow", 38, 41], ["lanternGlow", 42, 41], ["lanternGlow", GX - 4, 30], ["lanternGlow", GX + 4, 30]]);
  placeAll(c, [["bell", 43, 18], ["altar", 40, 36], ["bonsai", 31, 21], ["bonsai", 25, 21], ["column", 20, 13], ["drum", 47, 20]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, GX, 61), gate = near(c, GX, 55), access = near(c, 16, 40), kondoAccess = near(c, 40, 41), hall = near(c, GX, 21), bell = near(c, 43, 20), repo = near(c, 12, 21), pond = near(c, 13, 44), corridor = near(c, 5, 30);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 2 }),
    toPagoda: routeBetween(c, [gate.x, gate.y], [access.x, access.y]),
    toKondo: routeBetween(c, [gate.x, gate.y], [kondoAccess.x, kondoAccess.y]),
    toHall: routeBetween(c, [gate.x, gate.y], [hall.x, hall.y]),
    toBell: routeBetween(c, [hall.x, hall.y], [bell.x, bell.y]),
    toRepo: routeBetween(c, [hall.x, hall.y], [repo.x, repo.y]),
    toPond: routeBetween(c, [access.x, access.y], [pond.x, pond.y], { wide: 1 }),
    toCorridor: routeBetween(c, [access.x, access.y], [corridor.x, corridor.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // autumn: gingko and maples in the corners and along the cross paths, cedars outside
  placeAll(c, [["ginkgo", 11, 28], ["ginkgo", 11, 32], ["maple", 10, 34], ["maple", 46, 28], ["mapleGold", 45, 31], ["ginkgo", 46, 34], ["maple", 33, 22], ["mapleGold", 22, 22], ["ginkgo", 37, 28], ["maple", 20, 30], ["mapleGold", 44, 43], ["maple", 9, 44]]);
  placeAll(c, [["gardenRockMoss", 11, 41], ["gardenRock", 15, 43], ["gardenRockMoss", 42, 44], ["gardenRock", 45, 41], ["willow", 16, 43]]);
  c.scatter(["cedarTree", "cedarDark", "cedarTree", "pine"], { region: (x, y) => (y <= 7 || (x < 3 && y > 50) || y > 50) && c.get(x, y) !== c.tok("stone"), count: 28, spacing: 3.4, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("grass"), c.tok("gravel")].includes(s) });
  placeAll(c, [["monument", 22, 59], ["lantern", GX - 4, 59], ["lantern", GX + 4, 59], ["lantern", GX - 4, 62], ["lantern", GX + 4, 62], ["stallRed", 12, 60], ["benchRed", 13, 63], ["stallWhite", 44, 60], ["benchRed", 43, 63], ["barrels", 38, 61], ["teaStand", 31, 61]]);
  placeAll(c, [["benchRed", 20, 24], ["benchRed", 36, 24], ["benchRed", 20, 44], ["lowTableTea", 24, 43], ["bench", 30, 43], ["stump", 5, 20]]);
  const repair = c.ensureConnected(() => "rockWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // incense and offerings before the kondo and the pagoda; prayer papers and candles
  placeDecos(c, [["incense", 38, 38], ["incense", 42, 38], ["offering", 40, 38], ["candles", 39, 38], ["candles", 41, 38], ["brazier", 36, 39], ["brazier", 44, 39], ["banner", 36, 40], ["banner", 44, 40], ["crest", 40, 38], ["candle", 39, 37], ["candle", 41, 37], ["incense", 16, 37], ["candle", 15, 37], ["candle", 17, 37]]);
  placeDecos(c, [["offering", 16, 39], ["incense", 15, 39], ["incense", 17, 39], ["candle", 14, 39], ["candle", 18, 39], ["knot", 12, 39], ["knot", 20, 39], ["lantern", 13, 38], ["lantern", 19, 38]]);
  // the sanmon: hanging lanterns, a bell, banners; the lecture hall and bell tower
  placeDecos(c, [["lantern", GX - 2, 52], ["lantern", GX + 2, 52], ["banner", GX - 2, 56], ["banner", GX + 2, 56], ["crest", GX, 52], ["incense", GX - 2, 57], ["incense", GX + 2, 57], ["bowl", GX - 3, 56]]);
  placeDecos(c, [["lantern", GX - 2, 20], ["lantern", GX + 2, 20], ["cushion", GX - 1, 20], ["cushion", GX + 1, 20], ["candle", GX, 20], ["scroll", 44, 20], ["rope", 42, 20], ["book", 11, 20], ["scroll", 12, 20], ["firewood", 10, 20]]);
  // the court: fallen leaves in the corners and along the cross path, moss at the ponds
  c.scatterDeco(["leaves", "leaves", "pebbles", "feather"], { region: (x, y) => x >= 8 && x <= 47 && y >= 14 && y <= 45, count: 90, spacing: 2.2, allowOn: on("shirasu", "shirasuB", "stone", "stoneWarm") });
  c.scatterDeco(["mossPatch", "fern", "reed", "lilyPad", "pebbles"], { region: (x, y) => y >= 38 && y <= 46, count: 18, spacing: 2, allowOn: on("moss", "shallowJade") });
  // the corridor ring: lanterns and the odd votive, offerings in the corners
  rowPlaceDeco(c, [["lantern", 5, 12], ["lantern", 5, 24], ["lantern", 5, 36], ["lantern", 50, 12], ["lantern", 50, 24], ["lantern", 50, 36], ["lantern", 14, 11], ["lantern", 28, 11], ["lantern", 42, 11], ["lantern", 10, 48], ["lantern", 46, 48]]);
  placeDecos(c, [["candle", 5, 14], ["offering", 5, 38], ["prayer", 50, 14], ["prayer", 50, 38], ["cushion", 6, 28], ["cushion", 49, 28], ["incense", 28, 12]]);
  c.scatterDeco(["leaves", "tuft", "mossPatch", "fern", "mushroom"], { region: (x, y) => y <= 8 || y >= 57 || x <= 2 || x >= 53, count: 50, spacing: 2.2, allowOn: on("moss", "mossDeep", "grass", "gravel") });

  // ================================================================ lights
  c.light(16.5, 30.5, 9, "#ffd890", 0.6);                                     // late sun on the pagoda
  c.light(16.5, 38.5, 5.5, "#ffc878", 0.6, { flicker: 0.05 });
  c.light(40.5, 36.5, 7, "#ffb860", 0.6);                                     // kondo
  c.light(40.5, 38.5, 4, "#ffd890", 0.55, { flicker: 0.05 });
  c.light(GX + 0.5, 53.5, 6.5, "#ffb060", 0.55, { flicker: 0.04 });
  c.light(GX + 0.5, 20.5, 5, "#ffc878", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[14, 40], [18, 40], [38, 41], [42, 41], [24, 30], [32, 30], [5, 12], [5, 36], [50, 12], [50, 36], [28, 11]]) c.light(x + 0.5, y + 0.5, 3.2, "#ffd890", 0.45, { flicker: 0.05 });

  const scene = makeScene({
    id: "fm15-04-autumn-precinct",
    name: "五重塔境内 — 秋の夕べ",
    description: "Low gold light on a gravel court: gingko and maple at their peak, vermilion colonnades glowing in the cloister and the pagoda's five roofs rising against the evening sky.",
    palette: { ...BASE_PALETTE, base: "#5a4a3a", secondary: "#a08060", accent: "#d8402a", surface: "#e0d4b8", emissive: "#ffd890", light: "#ffe0a8", leaf: "#c8782e", petal: "#d8602e" },
    ambientColor: "#ffd9a8",
    ambientIntensity: 0.98,
    fog: { mode: "low-ground", color: "#f0c890", opacity: 0.07, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#f4a460", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "axis", "hub"],
    densityClass: "medium",
    themeStatement: "秋の夕べの寺院境内。回廊が囲む砂利の中庭の南に山門、西に五重塔、東に金堂、北に講堂。銀杏と楓が色づき、朱の列柱が回廊を縁取る。",
    primaryLandmark: { description: "中庭の西にそびえる五重塔（五層に縮む黒瓦の屋根、白壁と障子、金の相輪、前庭の石灯籠と香炉、石の基壇）", cells: [[16, 21], [16, 37]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "山門前の参道の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "五重塔の基壇の前" },
      exit: { ...hall, passableRequired: true, note: "講堂の前、軸線の北端" },
      exits: [],
      secondaryLandmarks: [{ id: "sanmon", ...gate, note: "山門" }, { id: "kondo", ...kondoAccess, note: "金堂の前" }, { id: "bellTower", ...bell, note: "鐘楼" }, { id: "sutraRepository", ...repo, note: "経蔵" }, { id: "mossPond", ...pond, note: "苔の池" }, { id: "cloisterWest", ...corridor, note: "回廊（西）" }],
      activityZones: [{ id: "gravelCourt", ...near(c, 28, 32) }],
      quietZones: [{ id: "northCloister", ...near(c, 28, 11) }]
    },
    requiredConnections: [["entry", "sanmon"], ["sanmon", "primaryLandmarkAccess"], ["sanmon", "kondo"], ["sanmon", "exit"], ["exit", "bellTower"], ["exit", "sutraRepository"], ["primaryLandmarkAccess", "mossPond"], ["primaryLandmarkAccess", "cloisterWest"]],
    protectedRoutes: [
      protectedRoute(c, { id: "approach-to-sanmon", from: "entry", to: "sanmon", waypoints: routes.toGate, purpose: "参道から山門の通路へ" }),
      protectedRoute(c, { id: "sanmon-to-pagoda", from: "sanmon", to: "primaryLandmarkAccess", waypoints: routes.toPagoda, purpose: "山門を抜け、石畳の軸から西の五重塔の基壇へ" }),
      protectedRoute(c, { id: "sanmon-to-kondo", from: "sanmon", to: "kondo", waypoints: routes.toKondo, purpose: "山門を抜け、東の金堂の前へ" }),
      protectedRoute(c, { id: "sanmon-to-lecture-hall", from: "sanmon", to: "exit", waypoints: routes.toHall, purpose: "石畳の軸を北の講堂へ" }),
      protectedRoute(c, { id: "hall-to-bell", from: "exit", to: "bellTower", waypoints: routes.toBell, purpose: "講堂の前から鐘楼へ" }),
      protectedRoute(c, { id: "hall-to-repository", from: "exit", to: "sutraRepository", waypoints: routes.toRepo, purpose: "講堂の前から経蔵へ" }),
      protectedRoute(c, { id: "pagoda-to-pond", from: "primaryLandmarkAccess", to: "mossPond", waypoints: routes.toPond, purpose: "五重塔の前から苔の池へ", narrowIntent: "池の周りは細い道を意図" }),
      protectedRoute(c, { id: "pagoda-to-cloister", from: "primaryLandmarkAccess", to: "cloisterWest", waypoints: routes.toCorridor, purpose: "五重塔の前から列柱の隙間を抜け回廊へ", narrowIntent: "列柱の間の隙間は狭い開口を意図" })
    ],
    visualSelfQa: SELF_QA["fm15-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-04");
  return { c, scene, review, repair, routes, tower };
}

function rowPlaceDeco(c, rows) { for (const [name, x, y] of rows) c.deco(name, x, y); }

export function pagodaPrecinctSource() {
  const { c, scene, review } = designPagodaPrecinct();
  return toSource(c, {
    canonicalId: "FM15-04",
    id: "fm15-04",
    name: "五重塔境内",
    description: "回廊に囲まれた寺院の境内。南の山門をくぐると砂利の中庭、西に五重塔、東に金堂、北に講堂。秋の銀杏と楓、朱の列柱、夕日の金色の光。",
    tags: ["fixed-map-200", "fm-15", "japanese", "temple", "pagoda", "cloister", "autumn"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-pavilion-rings",
    package: PACKAGE,
    scene,
    review
  });
}
