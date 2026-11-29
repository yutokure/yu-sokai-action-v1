// FM16-09 巨大城門 — a colossal city gate at sunset.
//
// The whole width of the map is a grey-brick wall. The caravan road arrives from the
// south, crosses a wide moat on a plank-and-stone bridge and enters the outer gate of
// a walled barbican (瓮城), which is offset to the west: whoever enters has to turn east
// inside it, under the eyes of the arrow tower, before reaching the Great Gate itself.
// The Great Gate (the Primary Landmark) is a triple-eaved tower of pale slate tile and red
// pillars straddling the road in the middle of the wall, its passage a long vaulted
// tunnel; beyond it lies the lantern plaza of the inner city with its two districts.
// Symmetry (the gate) broken by the offset barbican; Axis + Layered; sunset.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, eastAsianKit, elevation, makeScene, near, openPassage, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, shopRow, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 48;
const AX = 36;                         // the Great Gate's axis
const OX = 25;                         // the barbican's outer gate (offset west)

// The passage through a gate tower is real floor under a drawn roof. Left roof-coloured it reads as
// walking over the roof, so the whole bore is repainted as a dark flagged tunnel: a paler walking
// lane down the middle and lacquered cross-beams every third row, like the ribs of a vault.
function tunnelFloor(c, { cx, half, y0, y1 }) {
  for (let y = y0; y <= y1; y++) for (let x = cx - half; x <= cx + half; x++) {
    c.set(x, y, (y1 - y) % 3 === 2 ? "lacquerDark" : Math.abs(x - cx) <= 1 ? "slab" : "slabDark");
  }
}

export function designGreatGate() {
  const c = new Canvas({ width: W, height: H, seed: 1609 });
  eastAsianKit(c);

  // ================================================================ terrain
  // outside: the caravan field south of the moat
  c.fillAll("dirt");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.6, "grass");
  c.paint((x, y) => c.noise(x + 30, y, 3, 2) > 0.7, "dirtDark");
  // the moat: a wide dark water band wrapping the barbican
  c.rect(1, 24, 70, 39, "waterWall");
  c.paint((x, y) => c.get(x, y) === c.tok("waterWall") && c.noise(x, y, 2.5, 2) > 0.58, "waterWallB");
  c.paint((x, y) => c.get(x, y) === c.tok("waterWall") && c.noise(x + 17, y + 3, 4, 2) > 0.78, "waterWallLight");
  // the caravan road across the field and the plank bridge over the moat
  c.rect(OX - 4, 40, OX + 4, 47, "trail"); c.rect(OX - 2, 40, OX + 2, 47, "gravel");
  c.rect(OX - 2, 36, OX + 2, 39, "wood"); c.rect(OX - 1, 36, OX + 1, 39, "woodPale");
  for (let y = 36; y <= 39; y++) { c.set(OX - 3, y, "fenceDark"); c.set(OX + 3, y, "fenceDark"); }
  c.rect(OX - 5, 40, OX + 5, 40, "slab");
  // the barbican: walls of grey brick around a paved yard
  c.rect(20, 24, 52, 35, "cityWall");
  c.paint((x, y) => x >= 20 && x <= 52 && y >= 24 && y <= 35 && (x + y) % 4 === 0, "cityWallDark");
  c.rect(22, 24, 50, 31, "brick");
  c.paint((x, y) => x >= 22 && x <= 50 && y >= 24 && y <= 31 && ((x - 22) % 5 === 0 || (y - 24) % 4 === 0), "slabDark");
  c.rect(AX - 3, 24, AX + 3, 31, "slab"); c.rect(AX - 2, 24, AX + 2, 31, "marbleGrey");
  c.rect(OX - 2, 28, AX + 3, 31, "slab");                                                      // the turn: from the outer gate east to the axis
  // the battlements along the barbican walls
  for (let x = 20; x <= 52; x += 2) c.set(x, 35, "battlement");
  for (let y = 24; y <= 35; y += 2) { c.set(20, y, "battlement"); c.set(52, y, "battlement"); }
  // --- the main wall (y 19..23) and its battlements; the inner city behind it
  c.rect(1, 19, 70, 23, "cityWall");
  c.paint((x, y) => x >= 1 && x <= 70 && y >= 19 && y <= 23 && (x + y) % 4 === 0, "cityWallDark");
  for (let x = 1; x <= 70; x += 2) c.set(x, 19, "battlement");
  c.rect(1, 1, 70, 18, "slab");
  c.paint((x, y) => y >= 1 && y <= 18 && c.noise(x, y, 3, 2) > 0.74, "slabDark");
  c.rect(1, 17, 70, 18, "brickWarm");                                                         // the street behind the wall
  // inner districts: shop terraces west and east of the gate, facing the street, lanes up to the plaza
  shopRow(c, { x0: 1, x1: 19, y0: 11, y1: 16, facing: "s", seed: 1691, minWidth: 4, maxWidth: 6, roofs: ["grey", "greyDark", "red"], walls: ["white", "yellowWall"] });
  shopRow(c, { x0: 53, x1: 70, y0: 11, y1: 16, facing: "s", seed: 1692, minWidth: 4, maxWidth: 6, roofs: ["grey", "greyDark", "blue"], walls: ["white", "yellowWall"] });
  c.rect(9, 11, 10, 16, "slab"); c.rect(61, 11, 62, 16, "slab");
  // --- the Great Gate: three storeys of tile, pillars and gilded fittings
  const rows = [["brick", 15], ["brick", 15], ["pillars", 13], ["pillars", 13], ["roof", 15], ["roof", 15], ["pillars", 11], ["pillars", 11], ["roof", 13], ["roof", 13], ["pillars", 8], ["roof", 10], ["roof", 7], ["roof", 4]];
  const gate = elevation(c, { cx: AX, yb: 23, roof: "slate", panel: "lit", rows });
  c.set(AX, gate.top - 1, "goldTrim"); c.set(AX - 1, gate.top, "goldTrim"); c.set(AX + 1, gate.top, "goldTrim");
  for (let x = AX - 13; x <= AX + 13; x += 2) { for (const y of [18, 14]) if (c.get(x, y) === c.tok("pillar")) c.set(x, y, "goldTrim"); }
  for (let x = AX - 15; x <= AX + 15; x += 3) if (c.get(x, 17) === c.tok("slate") || c.get(x, 17) === c.tok("slateB")) c.set(x, 17, "goldTrim");
  // the vaulted tunnel: open right through the wall and every storey of the tower
  openPassage(c, { x0: AX - 3, x1: AX + 3, y0: gate.top, y1: 23 });
  tunnelFloor(c, { cx: AX, half: 3, y0: gate.top, y1: 23 });
  for (let x = AX - 3; x <= AX + 3; x++) { c.set(x, 20, "lacquer"); c.set(x, 19, "lacquerDark"); }
  // the tunnel's mouths
  c.rect(AX - 3, 24, AX + 3, 24, "marbleGrey");
  // --- the arrow tower over the outer gate: two storeys with slit windows, offset west
  const arrow = elevation(c, { cx: OX, yb: 35, roof: "slate", panel: "lacquerBlack", rows: [["brick", 4], ["brick", 4], ["brick", 4], ["pillars", 3], ["roof", 5], ["roof", 5], ["roof", 2]] });
  c.set(OX, arrow.top - 1, "goldTrim");
  openPassage(c, { x0: OX - 2, x1: OX + 2, y0: arrow.top, y1: 35 });
  tunnelFloor(c, { cx: OX, half: 2, y0: arrow.top, y1: 35 });
  for (let x = OX - 2; x <= OX + 2; x++) c.set(x, 31, "lacquer");
  // --- the inner plaza behind the tunnel: a broad paved square
  c.rect(AX - 9, 1, AX + 9, 9, "brickWarm"); c.rect(AX - 6, 2, AX + 6, 8, "slab"); c.rect(AX - 3, 2, AX + 3, 8, "marbleGrey");
  c.rect(AX - 3, 9, AX + 3, 10, "marbleGrey");
  c.seal("cityWall");
  // the cliff-green corners outside the moat
  c.paint((x, y) => y >= 40 && y < H - 1 && x > 0 && x < W - 1 && (x < 4 || x > W - 5) && c.noise(x, y, 3, 2) > 0.4, "grassDeep");

  // ---------------------------------------------------------------- landmark first
  // lions on the inside of the gate, soldiers' racks on both mouths
  placeAll(c, [["guardianGold", AX - 5, 25], ["guardianGold", AX + 5, 25], ["weaponRack", AX - 6, 27], ["weaponRack", AX + 6, 27], ["armor", AX - 5, 29], ["armor", AX + 5, 29], ["barricade", AX - 10, 26]]);
  placeAll(c, [["guardian", AX - 5, 8], ["guardian", AX + 5, 8], ["drumRed", AX - 8, 3], ["bell", AX + 8, 3], ["censer", AX - 3, 4], ["censer", AX + 3, 4]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, OX, 45), bridgeCell = near(c, OX, 38), outer = near(c, OX, 33), turn = near(c, 30, 29), access = near(c, AX, 27), mid = near(c, AX, 14), plaza = near(c, AX, 6), west = near(c, 5, 15), east = near(c, 66, 15);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [bridgeCell.x, bridgeCell.y], { wide: 3 }),
    toOuter: routeBetween(c, [bridgeCell.x, bridgeCell.y], [outer.x, outer.y], { wide: 3 }),
    toTurn: routeBetween(c, [outer.x, outer.y], [turn.x, turn.y], { wide: 3 }),
    toGate: routeBetween(c, [turn.x, turn.y], [access.x, access.y], { wide: 3 }),
    toTunnel: routeBetween(c, [access.x, access.y], [mid.x, mid.y], { wide: 3 }),
    toPlaza: routeBetween(c, [mid.x, mid.y], [plaza.x, plaza.y], { wide: 3 }),
    toWest: routeBetween(c, [plaza.x, plaza.y], [west.x, west.y], { wide: 2 }),
    toEast: routeBetween(c, [plaza.x, plaza.y], [east.x, east.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the caravan camp outside: carts, crates, barrels, a brazier ring and tents of stalls
  placeAll(c, [["cart", 14, 43], ["cart", 16, 45], ["crates", 12, 44], ["barrels", 18, 42], ["stallRed", 38, 43], ["stallGold", 44, 44], ["stallGreen", 50, 43], ["cart", 56, 44], ["crates", 60, 42], ["barrels", 62, 45], ["longTableCloth", 41, 45], ["bench", 47, 45]]);
  c.scatter(["pine", "pineDark", "camphor", "ginkgo"], { region: (x, y) => y >= 40 && (x < 12 || x > 64), count: 10, spacing: 4 });
  c.scatter(["taihuPale", "rockMoss", "taihu"], { region: (x, y) => y >= 40, count: 8, spacing: 6 });
  rowPlace(c, ["lanternRed"], { x0: OX - 4, y0: 41, x1: OX - 4, y1: 47, step: 3 });
  rowPlace(c, ["lanternRed"], { x0: OX + 4, y0: 41, x1: OX + 4, y1: 47, step: 3 });
  // the barbican yard: lanterns and banners posts
  rowPlace(c, ["lanternGlow"], { x0: 23, y0: 25, x1: 49, y1: 25, step: 6 });
  rowPlace(c, ["columnRed"], { x0: 40, y0: 25, x1: 49, y1: 25, step: 3 });
  // the inner plaza and districts
  rowPlace(c, ["lanternRed"], { x0: AX - 9, y0: 1, x1: AX + 9, y1: 1, step: 3 });
  placeAll(c, [["stallRed", AX - 14, 4], ["stallGold", AX + 14, 4], ["stallGreen", AX - 18, 8], ["stallBlue", AX + 18, 8], ["willow", 5, 5], ["willow", 66, 5], ["pine", 12, 5], ["pine", 59, 5], ["well", 8, 8], ["well", 63, 8], ["bench", 14, 9], ["bench", 57, 9], ["roundTable", AX - 12, 7], ["roundTable", AX + 12, 7]]);
  const repair = c.ensureConnected(() => "cityWall");

  // ================================================================ decoration
  placeDecos(c, [["bannerRed", AX - 6, 25], ["bannerRed", AX + 6, 25], ["goldCrest", AX, 25], ["incense", AX - 4, 26], ["incense", AX + 4, 26], ["crossedWeapons", AX - 7, 28], ["shield", AX + 7, 28], ["lanternGold", AX - 3, 24], ["lanternGold", AX + 3, 24]]);
  placeDecos(c, [["crest", AX, 9], ["incense", AX - 2, 5], ["incense", AX + 2, 5], ["bannerYellow", AX - 7, 2], ["bannerYellow", AX + 7, 2], ["lanternRed", AX - 6, 5], ["lanternRed", AX + 6, 5], ["offering", AX, 3]]);
  placeDecos(c, [["cloth", AX - 14, 5], ["goods", AX + 14, 5], ["fruit", AX - 18, 9], ["pottery", AX + 18, 9], ["scale", AX - 13, 4], ["coin", AX + 13, 4]]);
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: 2, y0: 17, x1: 18, y1: 17, step: 3 });
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: 54, y0: 17, x1: 69, y1: 17, step: 3 });
  placeDecos(c, [["brazier", 15, 44], ["embers", 14, 44], ["sack", 13, 43], ["rope", 17, 44], ["bucket", 11, 45], ["brazier", 60, 44], ["firewood", 61, 43], ["bread", 39, 44], ["food", 45, 45], ["cloth", 40, 44]]);
  c.scatterDeco(["tuft", "tall", "wild", "leaves", "pebbles", "daisy", "wheat"], { region: (x, y) => y >= 40, count: 70, spacing: 2, allowOn: s => [c.tok("grass"), c.tok("dirt"), c.tok("dirtDark"), c.tok("grassDeep")].includes(s) });
  c.scatterDeco(["pebbles", "leaves", "poster", "drain"], { region: (x, y) => y <= 18, count: 18, spacing: 3, allowOn: s => [c.tok("slab"), c.tok("slabDark"), c.tok("brickWarm")].includes(s) });

  // ================================================================ lights
  c.light(AX + 0.5, 15.5, 12, "#ffb070", 0.7);                                     // the setting sun on the gate's face, and lamps in the tunnel
  c.light(AX + 0.5, 10.5, 6, "#ffd890", 0.6, { flicker: 0.04 });
  c.light(AX + 0.5, 21.5, 5, "#ffb060", 0.6, { flicker: 0.05 });
  c.light(OX + 0.5, 31.5, 5, "#ffc080", 0.55, { flicker: 0.05 });
  c.light(AX + 0.5, 27.5, 8, "#ffc888", 0.5);
  c.light(AX + 0.5, 5.5, 8, "#ffc888", 0.55, { flicker: 0.04 });
  for (const [x, y] of [[OX - 3.5, 42.5], [OX + 4.5, 42.5], [OX - 3.5, 45.5], [OX + 4.5, 45.5]]) c.light(x, y, 3.6, "#ff9a58", 0.5, { flicker: 0.06 });
  c.light(14.5, 44.5, 5, "#ff9050", 0.55, { flicker: 0.07 }); c.light(60.5, 44.5, 5, "#ff9050", 0.55, { flicker: 0.07 });
  c.light(10.5, 14.5, 5, "#ffc080", 0.4); c.light(62.5, 14.5, 5, "#ffc080", 0.4);

  const scene = makeScene({
    id: "fm16-09-gate-sunset",
    name: "巨大城門 — 夕映えの大門",
    description: "A low orange sunset throws long shadows from the wall; torches and lanterns are lit in the tunnel and along the road, the moat turns dark teal.",
    palette: { ...BASE_PALETTE, base: "#4a4458", secondary: "#8a7a88", accent: "#e8582a", surface: "#d8c8b8", emissive: "#ffb870", light: "#ffd8a8", leaf: "#4f7a3a", petal: "#f4c0a8" },
    ambientColor: "#ffc898",
    ambientIntensity: 0.84,
    theme: "core:scene-medieval-castle",
    fog: { mode: "low-ground", color: "#f4c8a8", opacity: 0.11, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ff9a60", strength: 0.16 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.36, blur: 2 }, { type: "vignette", strength: 0.42 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["symmetry", "axis", "layered"],
    densityClass: "medium",
    themeStatement: "夕映えの巨大な城門。幅いっぱいの灰色の煉瓦の城壁の中央に三重の庇の大門が立ち、南の隊商路は堀の板橋を渡って西に寄せた瓮城の外門に入り、箭楼の下で東へ折れて大門の長い穹窿の通路を抜け、城内の灯籠の広場に出る。",
    primaryLandmark: { description: "城壁の中央に立つ三重檐の大門（淡い石板色の瓦の三層、朱の柱と金具、壁を貫く七マス幅の穹窿の長い通路、門前の金の獅子と武器架）", cells: [[21, 9], [51, 23]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "堀の南の隊商路、野営地の北" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "瓮城の中、大門の前" },
      exit: { ...plaza, passableRequired: true, note: "城内の広場、通路の出口" },
      exits: [],
      secondaryLandmarks: [{ id: "moatBridge", ...bridgeCell, note: "堀の板橋" }, { id: "outerGate", ...outer, note: "箭楼の下の外門の通路" }, { id: "barbicanTurn", ...turn, note: "瓮城の中の折れ曲がり" }, { id: "tunnelMiddle", ...mid, note: "大門の通路の中ほど" }, { id: "westDistrict", ...west, note: "城内の西の街区" }, { id: "eastDistrict", ...east, note: "城内の東の街区" }],
      activityZones: [{ id: "caravanCamp", ...near(c, 14, 44) }, { id: "innerPlaza", ...near(c, AX - 8, 6) }],
      quietZones: [{ id: "barbicanYard", ...near(c, 46, 28) }]
    },
    requiredConnections: [["entry", "moatBridge"], ["moatBridge", "outerGate"], ["outerGate", "barbicanTurn"], ["barbicanTurn", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "tunnelMiddle"], ["tunnelMiddle", "exit"], ["exit", "westDistrict"], ["exit", "eastDistrict"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-bridge", from: "entry", to: "moatBridge", waypoints: routes.toBridge, purpose: "隊商路から堀の板橋へ" }),
      protectedRoute(c, { id: "bridge-to-outer-gate", from: "moatBridge", to: "outerGate", waypoints: routes.toOuter, purpose: "板橋を渡り箭楼の下の外門へ" }),
      protectedRoute(c, { id: "outer-gate-to-turn", from: "outerGate", to: "barbicanTurn", waypoints: routes.toTurn, purpose: "外門の通路を抜け瓮城の中で東へ折れる" }),
      protectedRoute(c, { id: "turn-to-great-gate", from: "barbicanTurn", to: "primaryLandmarkAccess", waypoints: routes.toGate, purpose: "瓮城を東へ進み大門の前へ" }),
      protectedRoute(c, { id: "gate-tunnel", from: "primaryLandmarkAccess", to: "tunnelMiddle", waypoints: routes.toTunnel, purpose: "大門の穹窿の通路を北へ" }),
      protectedRoute(c, { id: "tunnel-to-plaza", from: "tunnelMiddle", to: "exit", waypoints: routes.toPlaza, purpose: "通路を抜け城内の広場へ" }),
      protectedRoute(c, { id: "plaza-to-west", from: "exit", to: "westDistrict", waypoints: routes.toWest, purpose: "広場から西の街区へ" }),
      protectedRoute(c, { id: "plaza-to-east", from: "exit", to: "eastDistrict", waypoints: routes.toEast, purpose: "広場から東の街区へ" })
    ],
    visualSelfQa: SELF_QA["fm16-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-09");
  return { c, scene, review, repair, routes };
}

export function greatGateSource() {
  const { c, scene, review } = designGreatGate();
  return toSource(c, {
    canonicalId: "FM16-09",
    id: "fm16-09",
    name: "巨大城門",
    description: "夕映えの巨大な城門。隊商路が堀の橋を渡り、西に寄せた瓮城の外門から入って東へ折れ、三重檐の大門の長い通路を抜けて城内の広場に出る。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "city-gate", "barbican", "moat", "tunnel", "sunset"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-mausoleum-approach",
    package: PACKAGE,
    scene,
    review
  });
}
