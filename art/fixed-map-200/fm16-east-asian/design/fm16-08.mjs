// FM16-08 山岳武術寺院 — a martial-arts monastery on a cliff-side shelf.
//
// A stone stair climbs the cliff to a small gate and opens on a rock shelf hung with
// pines. The Primary Landmark is the training ground (練武場) at its centre: a round
// arena of beaten earth with a ring of paving, a ring of weapon racks, a field of
// plum-blossom stakes and a pale stone plinth with a monument in the middle. The
// monastery wraps around it: the main hall on the north terrace, a grove of small
// brick stupas on the west, a long dormitory on the east and a tea pavilion on the
// cliff edge. Hub + Ring + Organic, crisp mountain noon.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, eastAsianKit, elevation, house, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 56, H = 54;
const CX = 28, CY = 28, AR = 11;       // the arena

// A small brick stupa: tiers of eave and shaft.
function stupa(c, cx, yb) {
  const rows = [["brick", 2], ["brick", 2], ["roof", 3, "grey"], ["brick", 1], ["roof", 2, "grey"], ["brick", 0], ["roof", 1, "grey"]];
  const tower = elevation(c, { cx, yb, roof: "grey", rows });
  c.set(cx, tower.top - 1, "goldTrim");
}

export function designMartialMonastery() {
  const c = new Canvas({ width: W, height: H, seed: 1608 });
  eastAsianKit(c);

  // ================================================================ terrain
  c.fillAll("cliff");
  c.paint((x, y) => c.noise(x, y, 4, 3) > 0.55, "rockWall");
  c.paint((x, y) => c.noise(x + 12, y, 3, 2) > 0.72, "cliffPale");
  // the rock shelf (an irregular oval, rougher at the rim)
  c.paint((x, y) => (((x + 0.5 - CX) / 25) ** 2 + ((y + 0.5 - 27) / 22.5) ** 2) < 0.9 + (c.noise(x, y, 4, 2) - 0.5) * 0.25, (x, y) => (c.noise(x + 7, y, 3, 2) > 0.5 ? "gravel" : "gravelDark"));
  c.paint((x, y) => c.get(x, y) === c.tok("gravel") && c.noise(x + 50, y, 5, 2) > 0.66, "moss");
  // --- the arena
  c.disc(CX, CY, AR + 1, "slabDark");
  c.disc(CX, CY, AR, "dirt");
  c.paint((x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY) < AR - 1 && c.noise(x, y, 2.5, 2) > 0.62, "dirtDark");
  c.paint((x, y) => { const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY); return r > AR - 3.3 && r < AR - 2.4; }, "sandPale");    // the white fighting line
  c.disc(CX, CY, 4.6, "slabDark"); c.disc(CX, CY, 3.8, "slab"); c.disc(CX, CY, 1.8, "marbleGrey");
  // the eight-point star of the compass, painted in sand across the earth
  for (let k = 0; k < 8; k++) { const a = (k * 45) * Math.PI / 180; for (let r = 5.5; r < AR - 3.5; r += 0.5) { const x = Math.floor(CX + Math.cos(a) * r), y = Math.floor(CY + Math.sin(a) * r); if (c.get(x, y) === c.tok("dirt") || c.get(x, y) === c.tok("dirtDark")) c.set(x, y, "sandPale"); } }
  // --- the north terrace and the main hall
  c.rect(14, 5, 42, 17, "slabDark"); c.rect(15, 6, 41, 16, "gravel"); c.rect(CX - 3, 12, CX + 3, 22, "slab");
  const hall = elevation(c, {
    cx: CX, yb: 14, roof: "greyDark", panel: "lit",
    rows: [["base", 10], ["pillars", 9], ["pillars", 9], ["roof", 11], ["roof", 11], ["roof", 7], ["roof", 3]],
    doorway: { half: 2, rows: 4, floor: "lacquerDark" }
  });
  c.set(CX, hall.top - 1, "goldTrim");
  for (let x = CX - 2; x <= CX + 2; x++) c.set(x, 14, "marble");
  // --- the gate and the cliff stair
  c.rect(CX - 4, 44, CX + 4, 52, "slab");
  const stair = curve([[CX, 52], [CX - 3, 49], [CX + 1, 46]], 10);
  c.paint((x, y) => y >= 46 && y <= 52 && c.get(x, y) === c.tok("slab") && y % 2 === 0, "slabDark");
  const gate = elevation(c, { cx: CX, yb: 46, roof: "grey", panel: "lit", rows: [["brick", 6], ["pillars", 5], ["roof", 7], ["roof", 3]], doorway: { half: 2, rows: 4, floor: "lacquerDark" } });
  c.set(CX, gate.top - 1, "goldTrim");
  for (let x = CX - 2; x <= CX + 2; x++) { c.set(x, 46, "slab"); c.set(x, 43, "lacquer"); }
  c.rect(CX - 2, 42, CX + 2, 42, "slab");
  // flanking wall segments with red coping
  for (let x = 17; x <= CX - 7; x++) { c.set(x, 46, x % 3 === 0 ? "redWall" : "yellowWall"); c.set(x, 45, "greyDark"); }
  for (let x = CX + 7; x <= 39; x++) { c.set(x, 46, x % 3 === 0 ? "redWall" : "yellowWall"); c.set(x, 45, "greyDark"); }
  // --- west: the stupa grove on a mossy terrace
  c.rect(3, 19, 15, 43, "mossDeep"); c.rect(4, 20, 14, 42, "moss"); c.paint((x, y) => x >= 4 && x <= 14 && y >= 20 && y <= 42 && c.noise(x, y, 3, 2) > 0.6, "slabMoss");
  c.rect(14, 28, 18, 30, "slab");
  for (const [x, yb] of [[7, 27], [12, 27], [9, 34], [6, 41], [13, 40]]) stupa(c, x, yb);
  // --- east: the long dormitory facing the arena, and a tea pavilion on the cliff edge
  c.rect(40, 19, 53, 36, "gravel"); c.rect(40, 27, 43, 29, "slab");
  house(c, { x0: 47, y0: 20, x1: 53, y1: 35, roof: "greyDark", wall: "white", facing: "w", windows: "lit", door: "doorRed", doorAt: 7, seed: 8 });
  for (let y = 20; y <= 35; y++) if (y % 2 === 0) c.set(47, y, "pillar");
  c.rect(40, 40, 52, 47, "slabMoss"); c.rect(42, 41, 50, 46, "woodDark"); c.rect(43, 42, 49, 45, "wood");
  tileRoof(c, 42, 38, 50, 39, "green");
  c.rect(37, 33, 41, 40, "slab");
  c.seal("cliff");

  // ---------------------------------------------------------------- landmark first
  // the ring of weapon racks, the stakes and the monument: the heart of the arena
  const racks = ringPlace(c, ["weaponRack", "weaponRack", "armor"], CX - 0.5, CY - 0.5, AR - 1.4, 18, { phase: 10, skip: angle => [0, 90, 180, 270].some(a => { const d = Math.abs(((angle - a + 540) % 360) - 180); return 180 - d < 18; }) });
  const stakes = ringPlace(c, ["standingStone"], CX, CY, 7.2, 14, { phase: 5, skip: angle => [0, 90, 180, 270].some(a => { const d = Math.abs(((angle - a + 540) % 360) - 180); return 180 - d < 20; }) });
  placeAll(c, [["monument", CX - 1, CY - 1], ["censer", CX + 2, CY - 2], ["censer", CX - 3, CY + 1]]);
  placeAll(c, [["standingStone", CX - 2, CY - 5], ["standingStone", CX + 2, CY - 5], ["standingStone", CX - 5, CY + 1], ["standingStone", CX + 5, CY - 1], ["standingStone", CX - 2, CY + 5], ["standingStone", CX + 3, CY + 5]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 51), gateCell = near(c, CX, 44), access = near(c, CX, 38), centre = near(c, CX, 31), door = near(c, CX, 12), grove = near(c, 10, 29), dorm = near(c, 45, 28), overlook = near(c, 46, 44), hallFront = near(c, CX, 16);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gateCell.x, gateCell.y], { wide: 3 }),
    toArena: routeBetween(c, [gateCell.x, gateCell.y], [access.x, access.y], { wide: 3 }),
    toCentre: routeBetween(c, [access.x, access.y], [centre.x, centre.y], { wide: 2 }),
    toHall: routeBetween(c, [centre.x, centre.y], [hallFront.x, hallFront.y], { wide: 3 }),
    toDoor: routeBetween(c, [hallFront.x, hallFront.y], [door.x, door.y], { wide: 3 }),
    toGrove: routeBetween(c, [access.x, access.y], [grove.x, grove.y], { wide: 2 }),
    toDorm: routeBetween(c, [access.x, access.y], [dorm.x, dorm.y], { wide: 2 }),
    toOverlook: routeBetween(c, [dorm.x, dorm.y], [overlook.x, overlook.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the hall: altar, guardians and drums; the gate: lions
  placeAll(c, [["altarGold", CX, 10], ["guardianGold", CX - 3, 10], ["guardianGold", CX + 3, 10], ["bell", CX - 7, 15], ["drumRed", CX + 7, 15], ["columnRed", CX - 5, 15], ["columnRed", CX + 5, 15], ["guardian", CX - 4, 41], ["guardian", CX + 4, 41], ["lanternGlow", CX - 6, 43], ["lanternGlow", CX + 6, 43]]);
  // the grove: stelae in front of every stupa, moss rocks, pines
  placeAll(c, [["monument", 7, 29], ["monument", 12, 29], ["monument", 9, 36], ["monument", 6, 43], ["rockMoss", 4, 24], ["rockMoss", 14, 36], ["pine", 4, 31], ["pineDark", 14, 22], ["pine", 4, 38]]);
  // the dormitory yard and the tea pavilion
  placeAll(c, [["barrels", 44, 22], ["crates", 44, 34], ["cart", 42, 25], ["bench", 44, 31], ["lowTableTea", 46, 44], ["bench", 44, 43], ["bench", 48, 44], ["columnRed", 42, 41], ["columnRed", 50, 41], ["columnRed", 42, 46], ["columnRed", 50, 46], ["taihu", 51, 40], ["pineDark", 53, 43]]);
  c.scatter(["pine", "pineDark", "pine", "taihuPale", "rockMoss", "spireRock"], { region: (x, y) => [c.tok("gravel"), c.tok("gravelDark"), c.tok("moss")].includes(c.get(x, y)) && Math.hypot(x - CX, y - CY) > AR + 2, count: 26, spacing: 3.6 });
  const repair = c.ensureConnected(() => "rockWall");

  // ================================================================ decoration
  placeDecos(c, [["incense", CX - 1, 12], ["incense", CX + 1, 12], ["offering", CX, 11], ["candles", CX - 2, 10], ["candles", CX + 2, 10], ["bannerRed", CX - 5, 16], ["bannerRed", CX + 5, 16], ["goldCrest", CX, 9], ["rug", CX, 12]]);
  placeDecos(c, [["crossedWeapons", CX - 9, CY - 8], ["shield", CX + 9, CY - 8], ["crossedWeapons", CX + 9, CY + 8], ["shield", CX - 9, CY + 8], ["tools", CX - 11, CY], ["bowl", CX + 11, CY], ["sun", CX, CY - 8], ["moon", CX, CY + 9], ["goldSpark", CX, CY + 1]]);
  for (const [x, y] of [[7, 29], [12, 29], [9, 36], [13, 42]]) { c.deco("incense", x, y + 1); c.deco("offering", x + 1, y + 1); }
  placeDecos(c, [["prayer", 6, 31], ["candle", 10, 37], ["moon", 8, 25], ["rootSprout", 5, 40]]);
  placeDecos(c, [["bucket", 45, 22], ["firewood", 45, 34], ["sack", 43, 25], ["cloth", 45, 24], ["broom", 41, 31], ["cup", 46, 43], ["dish", 47, 43], ["bannerYellow", 48, 38]]);
  c.scatterDeco(["tuft", "mossPatch", "pebbles", "tall", "wild", "leaves", "lichen"], { region: (x, y) => Math.hypot(x - CX, y - CY) > AR + 1, count: 90, spacing: 2, allowOn: s => [c.tok("gravel"), c.tok("gravelDark"), c.tok("moss"), c.tok("slabMoss"), c.tok("mossDeep")].includes(s) });
  c.scatterDeco(["pebbles", "leaves"], { region: (x, y) => Math.hypot(x - CX, y - CY) < AR - 1, count: 14, spacing: 3, allowOn: s => [c.tok("dirt"), c.tok("dirtDark")].includes(s) });
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: CX - 3, y0: 51, x1: CX - 3, y1: 47, step: 2 });
  rowDeco(c, ["lanternRed", "lanternGold"], { x0: CX + 3, y0: 51, x1: CX + 3, y1: 47, step: 2 });

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 13, "#fffbe8", 0.55);                                // the noon sun on the arena
  c.light(CX + 0.5, 10.5, 5, "#ffd890", 0.65, { flicker: 0.04 });                  // the hall
  c.light(CX + 0.5, 44.5, 5, "#ffe0a0", 0.5);
  for (const [x, y] of [[7.5, 29.5], [12.5, 29.5], [9.5, 36.5], [13.5, 42.5]]) c.light(x, y, 3.2, "#ffd8a0", 0.45, { flicker: 0.05 });
  c.light(45.5, 28.5, 6, "#fff0c8", 0.45);
  c.light(46.5, 43.5, 5, "#ffe0a8", 0.5);
  for (const [x, y] of [[CX - 5.5, 47.5], [CX + 5.5, 47.5], [CX + 0.5, 20.5]]) c.light(x, y, 3.4, "#ffd890", 0.4);

  const scene = makeScene({
    id: "fm16-08-mountain-noon",
    name: "山岳武術寺院 — 高原の正午",
    description: "Hard, clear mountain noon: cold blue shadows under the pines, bright earth in the arena, warm lamps only inside the hall.",
    palette: { ...BASE_PALETTE, base: "#46505c", secondary: "#9aa4b0", accent: "#d84a30", surface: "#d8d8d0", emissive: "#ffd890", light: "#f4f8ff", leaf: "#3a7048", petal: "#f0d0b0" },
    ambientColor: "#e4eef8",
    ambientIntensity: 0.96,
    fog: { mode: "low-ground", color: "#e0ecf6", opacity: 0.09, speed: 0.025, scale: 1.7 },
    grading: [{ type: "color-tint", color: "#a8c8e8", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.26, blur: 1.6 }, { type: "vignette", strength: 0.36 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "ring", "organic"],
    densityClass: "medium",
    themeStatement: "山の岩棚に建つ武術寺院。崖の石段を登って小さな山門をくぐると、中央に丸い練武場が開く。踏み固めた土の円、石畳の輪、武器架の輪、梅花桩の石、中央の石碑。北に大殿、西に塔林、東に長い僧坊と崖際の茶亭が、練武場を取り巻く。",
    primaryLandmark: { description: "岩棚の中心の練武場（踏み固めた土の円、石畳の輪と白い立ち会い線、武器架の輪、梅花桩の石、白い石の台座と中央の石碑）", cells: [[17, 17], [39, 39]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "崖の石段の下、山門の前" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "練武場の南の縁" },
      exit: { ...door, passableRequired: true, note: "大殿の戸口" },
      exits: [],
      secondaryLandmarks: [{ id: "mountainGate", ...gateCell, note: "小さな山門の通路" }, { id: "arenaCentre", ...centre, note: "練武場の中央の台座" }, { id: "stupaGrove", ...grove, note: "西の塔林" }, { id: "dormitory", ...dorm, note: "東の僧坊の前庭" }, { id: "cliffTeaPavilion", ...overlook, note: "崖際の茶亭" }],
      activityZones: [{ id: "arena", ...near(c, CX - 6, CY + 2) }],
      quietZones: [{ id: "groveMoss", ...near(c, 6, 22) }]
    },
    requiredConnections: [["entry", "mountainGate"], ["mountainGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "arenaCentre"], ["arenaCentre", "exit"], ["primaryLandmarkAccess", "stupaGrove"], ["primaryLandmarkAccess", "dormitory"], ["dormitory", "cliffTeaPavilion"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stair-to-gate", from: "entry", to: "mountainGate", waypoints: routes.toGate, purpose: "崖の石段を登り山門へ" }),
      protectedRoute(c, { id: "gate-to-arena", from: "mountainGate", to: "primaryLandmarkAccess", waypoints: routes.toArena, purpose: "山門を抜け練武場の南の縁へ" }),
      protectedRoute(c, { id: "arena-to-centre", from: "primaryLandmarkAccess", to: "arenaCentre", waypoints: routes.toCentre, purpose: "武器架の輪の切れ目から中央の台座へ" }),
      protectedRoute(c, { id: "centre-to-hall", from: "arenaCentre", to: "hallFront", waypoints: routes.toHall, purpose: "練武場を北へ横切り大殿の前へ" }),
      protectedRoute(c, { id: "hall-door", from: "hallFront", to: "exit", waypoints: routes.toDoor, purpose: "階段を上り大殿の戸口へ" }),
      protectedRoute(c, { id: "arena-to-grove", from: "primaryLandmarkAccess", to: "stupaGrove", waypoints: routes.toGrove, purpose: "練武場から西の塔林へ" }),
      protectedRoute(c, { id: "arena-to-dormitory", from: "primaryLandmarkAccess", to: "dormitory", waypoints: routes.toDorm, purpose: "練武場から東の僧坊の前庭へ" }),
      protectedRoute(c, { id: "dormitory-to-tea", from: "dormitory", to: "cliffTeaPavilion", waypoints: routes.toOverlook, purpose: "僧坊から崖際の茶亭へ" })
    ],
    visualSelfQa: SELF_QA["fm16-08"],
    intendedEnclosures: []
  };
  // the hall front is a route anchor too
  review.anchors.secondaryLandmarks.push({ id: "hallFront", ...hallFront, note: "大殿の石段の下" });
  review.requiredConnections.push(["arenaCentre", "hallFront"]);
  debugDump(c, "fm16-08");
  return { c, scene, review, repair, routes };
}

export function martialMonasterySource() {
  const { c, scene, review } = designMartialMonastery();
  return toSource(c, {
    canonicalId: "FM16-08",
    id: "fm16-08",
    name: "山岳武術寺院",
    description: "山の岩棚に建つ武術寺院。崖の石段と山門の先、中央の丸い練武場を、大殿・塔林・僧坊・崖際の茶亭が取り巻く。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "martial-arts", "monastery", "training-ground", "cliff"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-floating-dragon-peaks",
    package: PACKAGE,
    scene,
    review
  });
}
