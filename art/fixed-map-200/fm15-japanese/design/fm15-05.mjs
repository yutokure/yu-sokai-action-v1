// FM15-05 城下町 — a castle town under its keep.
//
// The tenshu (the Primary Landmark: a stone-wall base and three white storeys under
// stacked dark roofs with a golden ridge) rises inside a ring of stone wall and a
// wide moat; the ōte-bridge and gate are the only way in. South of the moat the
// town is laid out for defence and trade: the broad ōte-suji street climbs from the
// town gate, jogs once in a crank (鍵の手) so no arrow flies straight down it, and
// ends at the bridge. West lie the walled samurai lots with gardens, east the dense
// merchant rows and a market plaza, in the south-east a temple row with its
// graveyard. The largest and densest map of the pack. Hub + Layered + Landmark Chain.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, hash2, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource, townRow } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 80, H = 66;
const KX = 40;                         // the keep's axis

// A walled lot: plaster wall ring, a gravel / moss garden, a tiled house at the back.
function lot(c, { x0, y0, x1, y1, gate = "n", open = true, seed = 1, roof = "kawara" }) {
  c.rect(x0, y0, x1, y1, "plaster");
  for (let x = x0; x <= x1; x++) { c.set(x, y0, (x + y0) % 4 === 0 ? "plasterShade" : "plaster"); c.set(x, y1, (x + y1) % 4 === 0 ? "plasterShade" : "plaster"); }
  if (!open) {                                   // closed lot: a solid block with a tiled roof
    for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
    return null;
  }
  c.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, "gravel");
  c.paint((x, y) => x > x0 && x < x1 && y > y0 && y < y1 && hash2(x, y, seed) > 0.78, "moss");
  // house: back (north) side of the lot unless the gate is north, then south
  const north = gate !== "n";
  const hy0 = north ? y0 + 1 : y1 - 4, hy1 = north ? y0 + 3 : y1 - 1;
  for (let y = hy0; y <= hy1; y++) for (let x = x0 + 2; x <= x1 - 2; x++) c.set(x, y, (x + y) % 2 ? (roof === "kawara" ? "kawara" : "bark") : (roof === "kawara" ? "kawaraB" : "barkB"));
  const frontY = north ? hy1 : hy0;
  for (let x = x0 + 2; x <= x1 - 2; x++) c.set(x, frontY, (x - x0) % 2 ? "shoji" : "lattice");
  // the gate: a two-wide opening with a stone threshold
  const cx = Math.floor((x0 + x1) / 2);
  const gy = gate === "n" ? y0 : y1;
  c.rect(cx, gy, cx + 1, gy, "stone");
  return { gate: [cx, gy], inner: [cx, gate === "n" ? y0 + 1 : y1 - 1] };
}

// A white tower (yagura) with a two-tier roof, as a solid block.
function yagura(c, x0, y0) {
  for (let x = x0; x < x0 + 6; x++) {
    c.set(x, y0, (x + y0) % 2 ? "kawaraDark" : "kawaraDarkB"); c.set(x, y0 + 1, (x + 1) % 2 ? "kawaraDark" : "kawaraDarkB");
  }
  for (let x = x0; x < x0 + 6; x++) { c.set(x, y0 + 2, (x - x0) % 2 && x < x0 + 5 ? "shoji" : "plaster"); c.set(x, y0 + 3, "plaster"); }
  for (let x = x0; x < x0 + 6; x++) c.set(x, y0 + 4, (x + 4) % 2 ? "kawaraDark" : "kawaraDarkB");
  for (let x = x0; x < x0 + 6; x++) c.set(x, y0 + 5, "ishigaki");
  c.set(x0 + 2, y0, "gold"); c.set(x0 + 3, y0, "gold");
}

// The tenshu in front elevation, bottom row first: [kind, half-width].
function keep(c, cx, yb) {
  const rows = [
    ["base", 10], ["base", 9], ["base", 9], ["base", 9],
    ["wall", 7], ["wall", 7], ["wall", 7],
    ["roof", 9], ["roof", 9],
    ["wall", 5], ["wall", 5],
    ["roof", 7], ["roof", 7],
    ["wall", 3], ["wall", 3],
    ["roof", 5], ["roof", 5],
    ["ridge", 4]
  ];
  let y = yb;
  rows.forEach(([kind, half], index) => {
    for (let x = cx - half; x <= cx + half; x++) {
      if (kind === "base") c.set(x, y, (x + y) % 5 === 0 ? "ishigakiDark" : "ishigaki");
      else if (kind === "wall") c.set(x, y, (x - cx) % 2 === 0 ? "shoji" : "plaster");
      else if (kind === "roof") c.set(x, y, (x + y) % 2 === 0 ? "kawaraDark" : "kawaraDarkB");
      else if (kind === "ridge") c.set(x, y, Math.abs(x - cx) >= half - 1 ? "gold" : "kawaraDarkB");
    }
    y--;
  });
  // karahafu gables: gold-trimmed centre of each lower roof
  for (const gy of [yb - 8, yb - 12]) for (let x = cx - 2; x <= cx + 2; x++) c.set(x, gy, "plaster");
  for (const gy of [yb - 8, yb - 12]) { c.set(cx - 2, gy, "gold"); c.set(cx + 2, gy, "gold"); c.set(cx, gy, "gold"); }
  // shachihoko on the ridge
  c.set(cx - 4, y, "gold"); c.set(cx + 4, y, "gold"); c.set(cx - 4, y - 1, "gold"); c.set(cx + 4, y - 1, "gold");
  return { top: y - 1 };
}

export function designCastleTown() {
  const c = new Canvas({ width: W, height: H, seed: 1505 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("dirt");
  c.paint((x, y) => y >= 32 && c.noise(x, y, 3, 2) > 0.7, "trail");
  c.paint((x, y) => y >= 32 && c.noise(x + 50, y, 2.5, 2) > 0.78, "dirtDark");
  // --- the castle: moat, stone wall ring, precinct, bridge
  c.rect(1, 1, W - 2, 31, "grassDeep");
  c.rect(1, 1, W - 2, 1, "cedarDeep");
  c.paint((x, y) => y < 9 && (x < 12 || x > 68), "cedar");
  c.rect(8, 2, 72, 31, "deepWaterWall");
  c.rect(8, 32, 72, 32, "stoneWarm");
  c.rect(12, 5, 68, 27, "ishigaki");
  c.rect(13, 6, 67, 26, "shirasu");
  c.paint((x, y) => x >= 13 && x <= 67 && y >= 6 && y <= 26 && c.noise(x, y, 2.4, 2) > 0.72, "shirasuB");
  c.paint((x, y) => x >= 13 && x <= 67 && y >= 6 && y <= 26 && c.noise(x + 20, y, 5, 2) > 0.66, "stone");
  c.rect(KX - 2, 22, KX + 2, 27, "stoneWarm");                                  // the path through the wall
  c.rect(KX - 1, 6, KX + 1, 27, "stone");
  // gate tower (yagura-mon) on the south wall
  c.rect(33, 23, 47, 27, "ishigaki");
  for (let x = 33; x <= 47; x++) { c.set(x, 23, (x + 23) % 2 ? "kawaraDark" : "kawaraDarkB"); c.set(x, 24, (x + 24) % 2 ? "kawaraDark" : "kawaraDarkB"); c.set(x, 25, x % 2 ? "plaster" : "shoji"); c.set(x, 26, "plaster"); }
  c.rect(KX - 2, 23, KX + 2, 27, "stoneWarm");                                   // the passage
  c.rect(KX - 2, 23, KX + 2, 23, "lacquer"); c.rect(KX - 2, 25, KX + 2, 25, "lacquer");
  // bridge across the moat
  c.rect(KX - 2, 28, KX + 2, 31, "woodDark"); c.rect(KX - 1, 28, KX + 1, 31, "wood");
  // yagura at the corners of the precinct, a barracks along the wall, the keep
  yagura(c, 13, 6); yagura(c, 62, 6); yagura(c, 13, 21); yagura(c, 62, 21);
  c.rect(20, 22, 27, 26, "kawara"); for (let y = 22; y <= 24; y++) for (let x = 20; x <= 27; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
  for (let x = 20; x <= 27; x++) { c.set(x, 25, x % 2 ? "shoji" : "lattice"); c.set(x, 26, "plaster"); }
  c.rect(53, 22, 60, 26, "kawara"); for (let y = 22; y <= 24; y++) for (let x = 53; x <= 60; x++) c.set(x, y, (x + y) % 2 ? "kawara" : "kawaraB");
  for (let x = 53; x <= 60; x++) { c.set(x, 25, x % 2 ? "shoji" : "lattice"); c.set(x, 26, "plaster"); }
  const tenshu = keep(c, KX, 19);
  c.rect(KX - 1, 16, KX + 1, 19, "stoneWarm");                                  // steps into the keep
  c.rect(KX - 1, 18, KX + 1, 19, "stone");
  // --- town: streets are what the lots leave behind. West: samurai lots.
  const lots = [];
  for (const [x0, x1, open] of [[2, 9, true], [10, 17, false], [21, 28, true], [29, 36, true]]) lots.push(lot(c, { x0, x1, y0: 36, y1: 43, gate: "s", open, seed: x0 }));
  for (const [x0, x1, open] of [[2, 9, false], [10, 17, true], [21, 28, true], [29, 36, false], [38, 44, true]]) lots.push(lot(c, { x0, x1, y0: 47, y1: 57, gate: "n", open, seed: x0 + 100 }));
  // --- east: market plaza and merchant rows
  c.rect(44, 33, 61, 43, "stone");
  c.paint((x, y) => x >= 44 && x <= 61 && y >= 33 && y <= 43 && c.noise(x, y, 2.4, 2) > 0.66, "stoneWarm");
  const doors = [
    ...townRow(c, { x0: 63, x1: 77, y0: 36, y1: 43, facing: "s", seed: 51, minWidth: 4, maxWidth: 6 }),
    ...townRow(c, { x0: 53, x1: 77, y0: 47, y1: 51, facing: "n", seed: 52, minWidth: 4, maxWidth: 6 }),
    ...townRow(c, { x0: 53, x1: 65, y0: 53, y1: 57, facing: "s", seed: 53, minWidth: 4, maxWidth: 6 })
  ];
  // --- the temple row (south-east): hall, gate, graveyard
  c.rect(67, 53, 77, 57, "gravel");
  c.rect(67, 53, 77, 54, "bark"); for (let y = 53; y <= 54; y++) for (let x = 67; x <= 77; x++) c.set(x, y, (x + y) % 2 ? "bark" : "barkB");
  for (let x = 67; x <= 77; x++) c.set(x, 55, x % 2 ? "shoji" : "vermilion");
  c.rect(67, 56, 77, 57, "stoneMoss");
  // --- the crank: lower main street, town gate and the south road
  c.rect(46, 58, 50, 60, "dirt");
  c.rect(1, 61, W - 2, H - 2, "grass");
  c.rect(44, 61, 52, H - 2, "dirt");
  // town gate (kido-mon): solid towers either side, open passage
  for (const x0 of [38, 53]) {
    c.rect(x0, 61, x0 + 7, 64, "kawaraDark");
    for (let y = 61; y <= 62; y++) for (let x = x0; x <= x0 + 7; x++) c.set(x, y, (x + y) % 2 ? "kawaraDark" : "kawaraDarkB");
    for (let x = x0; x <= x0 + 7; x++) { c.set(x, 63, x % 2 ? "shoji" : "plaster"); c.set(x, 64, "ishigaki"); }
  }
  c.rect(46, 61, 52, 61, "lacquer");
  c.paint((x, y) => y >= 61 && (x < 37 || x > 60) && c.noise(x, y, 3, 2) > 0.45, "hedge");
  // outer rice fields and the back hill behind the keep
  c.paint((x, y) => y >= 62 && (x < 37 || x > 60) && c.noise(x + 9, y, 4, 2) > 0.7, "farmland");
  c.seal("cedarDeep");

  // ---------------------------------------------------------------- landmark first
  // the precinct: pines in the baileys, lanterns by the keep, wells and a small Inari shrine
  placeAll(c, [["pine", 18, 12], ["pine", 22, 18], ["pine", 56, 12], ["pine", 60, 17], ["pine", 25, 10], ["pine", 52, 9], ["well", 34, 16], ["well", 46, 16],
    ["lanternGlow", KX - 5, 20], ["lanternGlow", KX + 5, 20], ["spearRack", 44, 23], ["spearRack", 36, 23],
    ["toriiRed", 63, 14], ["toriiRed", 63, 17], ["guardianMoss", 65, 13], ["guardianMoss", 65, 18], ["altar", 66, 15], ["sakura", 28, 14], ["sakura", 30, 10], ["sakura", 50, 14]]);
  // the great gate and bridge
  placeAll(c, [["columnRed", KX - 3, 28], ["columnRed", KX + 3, 28], ["columnRed", KX - 3, 31], ["columnRed", KX + 3, 31], ["lanternGlow", KX - 3, 29], ["lanternGlow", KX + 3, 29]]);
  // market plaza: a stall ring, a well and a fire watch bell
  placeAll(c, [["well", 52, 37], ["bell", 52, 34], ["stallIndigo", 46, 35], ["stallRed", 56, 35], ["stallWhite", 46, 40], ["stallGreen", 56, 40], ["stallRed", 60, 37], ["stallIndigo", 48, 41], ["stallWhite", 59, 41], ["benchRed", 50, 39], ["benchRed", 54, 39], ["longTableFish", 47, 38], ["longTableFruit", 57, 38], ["cart", 61, 34], ["barrels", 45, 34]]);
  // temple: guardians, bell and graves
  placeAll(c, [["guardian", 66, 56], ["guardian", 66, 58], ["bell", 70, 56], ["monument", 74, 56], ["lantern", 69, 57], ["lantern", 72, 57]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 48, 64), town = near(c, 48, 50), crank = near(c, 44, 45), bridge = near(c, KX, 29), access = near(c, KX, 24), keepFront = near(c, KX, 17), market = near(c, 52, 39), garden = lots.filter(Boolean)[0]?.inner || [6, 38], yaguraAnchor = near(c, 19, 10), inari = near(c, 63, 15), templeAnchor = near(c, 72, 56);
  const gardenAnchor = near(c, ...garden);
  const routes = {
    toTown: routeBetween(c, [entry.x, entry.y], [town.x, town.y], { wide: 2 }),
    toCrank: routeBetween(c, [town.x, town.y], [crank.x, crank.y]),
    toBridge: routeBetween(c, [crank.x, crank.y], [bridge.x, bridge.y]),
    toKeepGate: routeBetween(c, [bridge.x, bridge.y], [access.x, access.y]),
    toKeep: routeBetween(c, [access.x, access.y], [keepFront.x, keepFront.y]),
    toMarket: routeBetween(c, [crank.x, crank.y], [market.x, market.y]),
    toGarden: routeBetween(c, [crank.x, crank.y], [gardenAnchor.x, gardenAnchor.y], { wide: 1 }),
    toTemple: routeBetween(c, [town.x, town.y], [templeAnchor.x, templeAnchor.y]),
    toYagura: routeBetween(c, [keepFront.x, keepFront.y], [yaguraAnchor.x, yaguraAnchor.y], { wide: 2 }),
    toInari: routeBetween(c, [keepFront.x, keepFront.y], [inari.x, inari.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // samurai gardens: a pine, a stone lantern, a rock and a bonsai in each open lot
  lots.filter(Boolean).forEach((l, i) => {
    const [ix, iy] = l.inner;
    placeAll(c, [["pine", ix - 2, iy + (iy > 40 ? 1 : -2)], ["lantern", ix + 3, iy], ["gardenRock", ix - 3, iy + (iy > 40 ? -1 : 1)], ["bonsai", ix + 2, iy + (iy > 40 ? 1 : -1)]]);
  });
  // street life on the lower main street and the plaza edge
  placeAll(c, [["cart", 44, 52], ["barrels", 52, 49], ["crates", 45, 55], ["benchRed", 52, 56], ["stallRed", 45, 59], ["stallIndigo", 52, 59], ["lanternGlow", 44, 58], ["lanternGlow", 52, 58]]);
  placeAll(c, [["cedarTree", 4, 63], ["cedarDark", 8, 62], ["cedarTree", 30, 63], ["cedarDark", 70, 62], ["cedarTree", 74, 64], ["pine", 22, 64], ["sakura", 56, 33], ["sakura", 42, 34], ["maple", 36, 34], ["willow", 10, 33], ["willow", 70, 33]]);
  // temple graves
  c.scatter(["gravestone", "gravestone", "monument"], { region: (x, y) => x >= 68 && x <= 77 && y >= 56 && y <= 57, count: 5, spacing: 2 });
  const repair = c.ensureConnected(() => "rockWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  for (const [x, y, facing] of doors) { const fy = facing === "s" ? y + 1 : y - 1; c.deco("noren", x, fy); c.deco("lantern", x + 1, fy); }
  // the keep: banners and crests, a wall of lanterns, offerings at the steps
  placeDecos(c, [["banner", KX - 4, 22], ["banner", KX + 4, 22], ["crest", KX - 1, 22], ["crest", KX + 1, 22], ["lantern", KX - 2, 22], ["lantern", KX + 2, 22], ["brazier", KX - 6, 21], ["brazier", KX + 6, 21], ["knot", KX - 1, 16], ["knot", KX + 1, 16]]);
  // the gate and the bridge
  placeDecos(c, [["banner", KX - 2, 29], ["banner", KX + 2, 29], ["lantern", KX - 2, 31], ["lantern", KX + 2, 31], ["crest", KX, 22]]);
  // the plaza: goods before stalls, lanterns, a sign
  placeDecos(c, [["fruit", 46, 37], ["fish", 47, 40], ["pottery", 56, 37], ["cloth", 56, 42], ["food", 60, 39], ["dango", 48, 43], ["sign", 51, 35], ["sign", 53, 35], ["lantern", 50, 34], ["lantern", 54, 34], ["noren", 46, 36], ["noren", 56, 36], ["goods", 59, 40]]);
  // samurai gates: crests and lanterns on the street side
  for (const l of lots.filter(Boolean)) { const [gx, gy] = l.gate; const out = gy > 44 ? -1 : 1; c.deco("crest", gx, gy + out); c.deco("lantern", gx + 1, gy + out); }
  // the lower street: noren and goods under the merchant eaves
  c.scatterDeco(["goods", "sign", "bucket", "basket", "pot"], { region: (x, y) => x >= 52 && y >= 46 && y <= 59, count: 14, spacing: 2.4, allowOn: on("dirt", "trail", "dirtDark", "gravel") });
  // streets: leaves, pebbles, a few flower tufts at the lot walls
  c.scatterDeco(["pebbles", "leaves", "tuft", "flower", "wild"], { region: (x, y) => y >= 32 && y <= 60, count: 70, spacing: 2.6, allowOn: on("dirt", "trail", "dirtDark", "grass", "gravel") });
  // the precinct: raked patterns, leaves and lanterns by the wall
  c.scatterDeco(["leaves", "pebbles", "feather"], { region: (x, y) => x >= 13 && x <= 67 && y >= 6 && y <= 26, count: 40, spacing: 2.8, allowOn: on("shirasu", "shirasuB", "stone") });
  placeDecos(c, [["prayer", 64, 14], ["prayer", 64, 17], ["offering", 66, 16], ["knot", 65, 15], ["candle", 67, 14], ["incense", 67, 16]]);
  // moat banks: reeds and lily pads along the bank
  c.scatterDeco(["reed", "cattail", "lilyPad", "tuft"], { region: (x, y) => y === 32 || y === 33, count: 14, spacing: 3, allowOn: on("stoneWarm", "dirt", "grass") });
  placeDecos(c, [["incense", 70, 55], ["bowl", 72, 55], ["offering", 74, 55], ["candles", 68, 55], ["lantern", 67, 56]]);

  // ================================================================ lights
  c.light(KX + 0.5, 13.5, 9.5, "#ffe8c0", 0.8);                               // sunlit keep
  c.light(KX + 0.5, 23.5, 6.5, "#ffb860", 0.6, { flicker: 0.04 });
  for (const [x, y] of [[KX - 3.5, 29.5], [KX + 3.5, 29.5], [KX - 4.5, 20.5], [KX + 4.5, 20.5], [44.5, 58.5], [52.5, 58.5], [50.5, 34.5], [54.5, 34.5], [41.5, 46.5], [47.5, 46.5], [32.5, 34.5], [66.5, 34.5]]) c.light(x, y, 3.6, "#ffc878", 0.5, { flicker: 0.05 });
  c.light(64.5, 15.5, 3.6, "#ff9a58", 0.55, { flicker: 0.07 });
  c.light(70.5, 55.5, 3.8, "#ffc070", 0.5, { flicker: 0.06 });
  c.light(52.5, 38.5, 6, "#ffd890", 0.45);

  const scene = makeScene({
    id: "fm15-05-castle-town-noon",
    name: "城下町 — 青空の天守",
    description: "A bright clear afternoon: white walls and dark tiles glare against a blue-green moat, the golden ridge of the keep catching the sun above the streets of the town.",
    palette: { ...BASE_PALETTE, base: "#5a6a7a", secondary: "#a0a8b0", accent: "#d8402a", surface: "#e8e2d0", emissive: "#ffe8b0", light: "#fff0d0", leaf: "#4a8a4a", petal: "#f0a8c0" },
    ambientColor: "#fff0d8",
    ambientIntensity: 1,
    fog: { mode: "low-ground", color: "#f0f4f8", opacity: 0.05, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#fff0d0", strength: 0.05 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.22, blur: 1.3 }, { type: "vignette", strength: 0.22 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["hub", "layered", "landmark-chain"],
    densityClass: "high",
    themeStatement: "青空の下の城下町。石垣の上に三層の白い天守が立ち、堀と大手橋を隔てて町が広がる。大手筋は鍵の手に折れ、西に白壁の武家屋敷、東に商家と市場、南東に寺町が続く。",
    primaryLandmark: { description: "石垣の上に立つ三層の天守（石垣の台座、白漆喰と障子の三層、黒瓦の屋根、唐破風の金飾り、棟の金の鯱）、堀と大手橋と櫓門が前景", cells: [[KX, 2], [KX, 19]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の木戸（城下の入口）の内側" },
      primaryLandmarkAccess: { ...keepFront, passableRequired: true, note: "天守の石段の前" },
      exits: [],
      secondaryLandmarks: [{ id: "town", ...town, note: "下の大手筋" }, { id: "crank", ...crank, note: "大手筋の鍵の手" }, { id: "oteBridge", ...bridge, note: "大手橋" }, { id: "keepGate", ...access, note: "櫓門の内側" }, { id: "marketPlaza", ...market, note: "市の広場" }, { id: "samuraiGarden", ...gardenAnchor, note: "武家屋敷の庭" }, { id: "yaguraCorner", ...yaguraAnchor, note: "隅櫓" }, { id: "castleInari", ...inari, note: "城内の稲荷" }, { id: "templeRow", ...templeAnchor, note: "寺町" }],
      activityZones: [{ id: "marketPlazaActivity", ...near(c, 54, 38) }],
      quietZones: [{ id: "precinctNorth", ...near(c, 30, 14) }]
    },
    requiredConnections: [["entry", "crank"], ["crank", "oteBridge"], ["oteBridge", "keepGate"], ["keepGate", "primaryLandmarkAccess"], ["crank", "marketPlaza"], ["crank", "samuraiGarden"], ["entry", "templeRow"], ["primaryLandmarkAccess", "yaguraCorner"], ["primaryLandmarkAccess", "castleInari"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-town", from: "entry", to: "town", waypoints: routes.toTown, purpose: "南の木戸から下の大手筋へ" }),
      protectedRoute(c, { id: "town-to-crank", from: "town", to: "crank", waypoints: routes.toCrank, purpose: "大手筋を北へ進み鍵の手へ" }),
      protectedRoute(c, { id: "crank-to-bridge", from: "crank", to: "oteBridge", waypoints: routes.toBridge, purpose: "鍵の手を折れて上の大手筋から大手橋へ" }),
      protectedRoute(c, { id: "bridge-to-gate", from: "oteBridge", to: "keepGate", waypoints: routes.toKeepGate, purpose: "大手橋を渡り櫓門をくぐる" }),
      protectedRoute(c, { id: "gate-to-keep", from: "keepGate", to: "primaryLandmarkAccess", waypoints: routes.toKeep, purpose: "櫓門から天守の石段の前へ" }),
      protectedRoute(c, { id: "crank-to-market", from: "crank", to: "marketPlaza", waypoints: routes.toMarket, purpose: "鍵の手から市の広場へ" }),
      protectedRoute(c, { id: "crank-to-garden", from: "crank", to: "samuraiGarden", waypoints: routes.toGarden, purpose: "鍵の手から武家屋敷の門をくぐり庭へ", narrowIntent: "武家屋敷の門は2マス幅の狭い開口を意図" }),
      protectedRoute(c, { id: "town-to-temple", from: "town", to: "templeRow", waypoints: routes.toTemple, purpose: "大手筋から寺町の境内へ" }),
      protectedRoute(c, { id: "keep-to-yagura", from: "primaryLandmarkAccess", to: "yaguraCorner", waypoints: routes.toYagura, purpose: "天守前から隅櫓の根元へ" }),
      protectedRoute(c, { id: "keep-to-inari", from: "primaryLandmarkAccess", to: "castleInari", waypoints: routes.toInari, purpose: "天守前から城内の稲荷へ" })
    ],
    visualSelfQa: SELF_QA["fm15-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-05");
  return { c, scene, review, repair, routes, tenshu };
}

export function castleTownSource() {
  const { c, scene, review } = designCastleTown();
  return toSource(c, {
    canonicalId: "FM15-05",
    id: "fm15-05",
    name: "城下町",
    description: "石垣と堀に囲まれた天守の下に広がる城下町。鍵の手に折れる大手筋、白壁の武家屋敷、商家と市の広場、寺町。青空の下に白い天守が輝く。",
    tags: ["fixed-map-200", "fm-15", "japanese", "castle-town", "tenshu", "moat", "samurai"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-dragon-gate-court",
    package: PACKAGE,
    scene,
    review
  });
}
