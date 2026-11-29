// FM16-10 翡翠幻想宮殿 — a floating palace of jade among the clouds.
//
// The one fantasy place of the pack. A small arrival platform hangs in a dark teal
// void; a jade bridge crosses to the great central island, where a ring of jade
// pillars and lanterns circles a round plaza inlaid with golden runes and a jade moon
// gate (the unused 3x3 Core Moon Gate, left free by FM-15) standing over a glowing
// fountain. North of the plaza a broad jade stair rises to the Jade Throne Hall (the
// Primary Landmark): green-glazed double eaves over jade-carved walls, the throne seen
// down a long open aisle. Four smaller islands hang to the north-west (an
// observatory), north-east (a cloud pavilion), south-west (a lily garden) and
// south-east (a crystal grove), each on its own jade bridge.
// Ring + Symmetry + Fragmented; glowing, the largest map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, eastAsianKit, elevation, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 70, H = 66;
const AX = 35;                         // the axis
const PCX = 35, PCY = 38, PR = 9;      // the plaza

// An island: a dark rim wall, jade floor with paler rings and a golden inner line.
function island(c, cx, cy, rx, ry, { seed = 1 } = {}) {
  c.ellipse(cx, cy, rx + 1.3, ry + 1.3, "jadeDeep");
  c.ellipse(cx, cy, rx, ry, "jadeDark");
  c.ellipse(cx, cy, rx - 1.2, ry - 1.2, "jade");
  c.paint((x, y) => ((x + 0.5 - cx) / (rx - 2.6)) ** 2 + ((y + 0.5 - cy) / (ry - 2.6)) ** 2 < 1 && c.noise(x + seed * 11, y, 3, 2) > 0.62, "jadePale");
}

// A bridge of pale jade with low rails.
function bridge(c, { x0, y0, x1, y1 }) {
  const horizontal = x1 - x0 > y1 - y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, horizontal ? (y === (y0 + y1) / 2 ? "jadeGlow" : "jadePale") : (x === (x0 + x1) / 2 ? "jadeGlow" : "jadePale"));
  if (horizontal) for (let x = x0; x <= x1; x++) { c.set(x, y0 - 1, "jadeWallB"); c.set(x, y1 + 1, "jadeWallB"); }
  else for (let y = y0; y <= y1; y++) { c.set(x0 - 1, y, "jadeWallB"); c.set(x1 + 1, y, "jadeWallB"); }
}

export function designJadePalace() {
  const c = new Canvas({ width: W, height: H, seed: 1610 });
  eastAsianKit(c);

  // ================================================================ terrain
  // the void: dark teal with banks of luminous cloud
  c.fillAll("voidWall");
  c.paint((x, y) => c.noise(x, y, 6, 3) > 0.6, "jadeDeep");
  c.paint((x, y) => c.noise(x + 40, y + 9, 5, 3) > 0.66, "cloudShade");
  c.paint((x, y) => c.noise(x + 70, y, 4, 2) > 0.78, "cloudWall");
  // --- the islands
  island(c, AX, 31, 18, 21, { seed: 1 });          // the great central island
  island(c, AX, 61, 8, 4.4, { seed: 2 });          // the arrival platform
  island(c, 9, 26, 6.4, 5.4, { seed: 3 });          // north-west: the observatory
  island(c, 61, 26, 6.4, 5.4, { seed: 4 });          // north-east: the cloud pavilion
  island(c, 12, 48, 7, 5.6, { seed: 5 });          // south-west: the lily garden
  island(c, 58, 48, 7, 5.6, { seed: 6 });          // south-east: the crystal grove
  // --- bridges
  bridge(c, { x0: AX - 1, y0: 52, x1: AX + 1, y1: 57 });
  bridge(c, { x0: 15, y0: 25, x1: 19, y1: 27 }); bridge(c, { x0: 51, y0: 25, x1: 55, y1: 27 });
  bridge(c, { x0: 18, y0: 47, x1: 25, y1: 49 }); bridge(c, { x0: 45, y0: 47, x1: 52, y1: 49 });
  // --- the plaza: concentric rings, a golden inlay, jade paving in the middle
  c.disc(PCX, PCY, PR + 1.4, "jadeDark");
  c.disc(PCX, PCY, PR, "jadePale");
  c.paint((x, y) => { const r = Math.hypot(x + 0.5 - PCX, y + 0.5 - PCY); return r > PR - 2.2 && r < PR - 1.2; }, "goldFloor");
  c.paint((x, y) => { const r = Math.hypot(x + 0.5 - PCX, y + 0.5 - PCY); return r > PR - 5.2 && r < PR - 4.4; }, "jadeGlow");
  c.disc(PCX, PCY, 3.3, "jade"); c.disc(PCX, PCY, 2.3, "jadeGlow");
  for (let k = 0; k < 8; k++) { const a = (k * 45) * Math.PI / 180; for (let r = 2.8; r < PR - 2.2; r += 0.5) { const x = Math.floor(PCX + Math.cos(a) * r), y = Math.floor(PCY + Math.sin(a) * r); c.set(x, y, "goldFloor"); } }
  // the aisle from the plaza to the hall: a stair of jade and gold
  c.rect(AX - 4, 23, AX + 4, 28, "jadePale"); c.rect(AX - 2, 23, AX + 2, 28, "jadeGlow");
  for (let y = 24; y <= 28; y += 2) c.rect(AX - 4, y, AX + 4, y, "goldFloor");
  // --- the Jade Throne Hall
  const hall = elevation(c, {
    cx: AX, yb: 22, roof: "jade", panel: "lit", pillar: "jadeWallB",
    rows: [["jadebase", 13], ["jadebase", 12], ["jadebase", 11], ["pillars", 10], ["pillars", 10], ["pillars", 10], ["roof", 13], ["roof", 13], ["pillars", 8], ["pillars", 8], ["roof", 10], ["roof", 7], ["roof", 4], ["roof", 1]],
    doorway: { half: 3, rows: 6, floor: "jadePale" }
  });
  c.set(AX, hall.top - 1, "goldTrim"); c.set(AX - 1, hall.top, "goldTrim"); c.set(AX + 1, hall.top, "goldTrim");
  for (let x = AX - 12; x <= AX + 12; x += 3) { for (const y of [11, 16]) if (c.get(x, y) === c.tok("jadeRoof") || c.get(x, y) === c.tok("jadeRoofB")) c.set(x, y, "goldTrim"); }
  for (let i = 3; i < 6; i++) for (let x = AX - 3; x <= AX + 3; x++) c.set(x, 22 - i, x === AX ? "goldFloor" : "jadeGlow");          // the aisle inside the hall
  c.set(AX - 5, 22, "jadeWallB"); c.set(AX + 5, 22, "jadeWallB");
  // --- the satellites' pavilions
  const kiosk = (cx, yb) => { const top = elevation(c, { cx, yb, roof: "jade", panel: "lit", pillar: "jadeWallB", rows: [["jadebase", 3], ["pillars", 3], ["roof", 4], ["roof", 2]] }); c.set(cx, top.top - 1, "goldTrim"); };
  kiosk(9, 25);                                       // observatory dome base
  kiosk(61, 25);                                      // cloud pavilion
  c.rect(8, 44, 16, 45, "lotusWater");                // the lily pond
  c.ellipse(12, 48, 4, 2.6, "lotusWater"); c.ellipse(12, 48, 2.2, 1.2, "shallowJade");
  c.seal("voidWall");

  // ---------------------------------------------------------------- landmark first
  // the throne in its aisle and the guardians; the moon gate over the fountain
  placeAll(c, [["throne", AX, 17], ["guardianJade", AX - 5, 20], ["guardianJade", AX + 5, 20], ["lanternJade", AX - 5, 18], ["lanternJade", AX + 5, 18]]);
  placeAll(c, [["moonGateJade", AX - 1, PCY - 1]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 61), landing = near(c, AX, 53), access = near(c, AX, 27), throne = near(c, AX, 19), observatory = near(c, 9, 28), pavilion = near(c, 61, 28), garden = near(c, 12, 48), grove = near(c, 58, 48), ring = near(c, AX - 8, PCY);
  const routes = {
    toLanding: routeBetween(c, [entry.x, entry.y], [landing.x, landing.y], { wide: 1 }),
    toPlaza: routeBetween(c, [landing.x, landing.y], [ring.x, ring.y], { wide: 2 }),
    toStair: routeBetween(c, [ring.x, ring.y], [access.x, access.y], { wide: 2 }),
    toThrone: routeBetween(c, [access.x, access.y], [throne.x, throne.y], { wide: 3 }),
    toObservatory: routeBetween(c, [access.x, access.y], [observatory.x, observatory.y], { wide: 2 }),
    toPavilion: routeBetween(c, [access.x, access.y], [pavilion.x, pavilion.y], { wide: 2 }),
    toGarden: routeBetween(c, [ring.x, ring.y], [garden.x, garden.y], { wide: 2 }),
    toGrove: routeBetween(c, [ring.x, ring.y], [grove.x, grove.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the plaza ring: eight jade pillars and eight lanterns in alternation, two jade fountains in the aisle's mouth
  ringPlace(c, ["columnJade"], PCX - 0.5, PCY - 0.5, PR - 0.8, 8, { phase: 22.5, skip: (a, x, y) => y < 30 });
  ringPlace(c, ["lanternJade"], PCX, PCY, PR - 3.4, 8, { phase: 0, skip: (a, x, y) => y < 30 });
  placeAll(c, [["jadeFountain", AX - 3, 31], ["jadeFountain", AX + 3, 31], ["jadeObelisk", AX - 11, 26], ["jadeObelisk", AX + 11, 26], ["jadePillar", AX - 13, 33], ["jadePillar", AX + 13, 33], ["jadeCrystal", AX - 14, 40], ["jadeCrystal", AX + 14, 40], ["jadeCrystal", AX - 12, 45], ["jadeCrystal", AX + 12, 45]]);
  // the arrival platform: the portal frame and lanterns
  placeAll(c, [["jadePortal", AX, 62], ["lanternJade", AX - 5, 60], ["lanternJade", AX + 5, 60], ["jadeCrystal", AX - 6, 62], ["jadeCrystal", AX + 6, 62]]);
  // observatory (north-west): astrolabe, celestial globe and a monolith under constellations
  placeAll(c, [["astrolabe", 7, 28], ["jadeGlobe", 11, 28], ["runeMonolith", 5, 24], ["spellbook", 12, 24], ["lanternJade", 9, 29]]);
  // cloud pavilion (north-east)
  placeAll(c, [["cloudShrine", 59, 28], ["lowTableTea", 63, 27], ["bench", 58, 24], ["bonsai", 65, 24], ["lanternJade", 61, 29], ["taihu", 64, 29]]);
  // lily garden (south-west): giant lilies on the pond, benches and bonsai on the bank
  placeAll(c, [["lily", 10, 47], ["lily", 13, 48], ["bonsai", 7, 51], ["bonsai", 16, 44], ["bench", 9, 52], ["peach", 6, 46], ["plum", 17, 51]]);
  // crystal grove (south-east)
  placeAll(c, [["jadeCrystal", 55, 46], ["jadeCrystal", 61, 46], ["jadeObelisk", 58, 44], ["runeMonolith", 55, 51], ["jadePillar", 61, 51], ["jadeCrystal", 63, 49], ["jadeCrystal", 53, 49]]);
  c.scatter(["jadeCrystal", "taihu", "bonsai"], { region: (x, y) => c.get(x, y) === c.tok("jade") && Math.hypot(x - AX, y - PCY) > PR + 3 && y > 24 && y < 51, count: 6, spacing: 5 });
  const repair = c.ensureConnected(() => "jadeDeep");

  // ================================================================ decoration
  placeDecos(c, [["jadeCircle", PCX, PCY - 4], ["jadeCircle", PCX, PCY + 4], ["jadeRune", PCX - 4, PCY], ["jadeRune", PCX + 4, PCY], ["constellation", PCX - 2, PCY - 2], ["constellation", PCX + 2, PCY + 2], ["jadeSpark", PCX - 2, PCY + 2], ["jadeSpark", PCX + 2, PCY - 2], ["goldSpark", PCX, PCY]]);
  placeDecos(c, [["bannerBlue", AX - 6, 23], ["bannerBlue", AX + 6, 23], ["goldCrest", AX, 18], ["lanternJade", AX - 2, 24], ["lanternJade", AX + 2, 24], ["candles", AX - 2, 18], ["candles", AX + 2, 18], ["jadeSpark", AX - 4, 19], ["jadeSpark", AX + 4, 19], ["offering", AX, 20]]);
  placeDecos(c, [["constellation", 8, 27], ["constellation", 10, 29], ["floating", 6, 27], ["glyph", 12, 27], ["jadeRune", 9, 24], ["page", 13, 28], ["prism", 5, 28]]);
  placeDecos(c, [["jadeRune", 60, 27], ["cloudWisp", 63, 28], ["cloudWisp", 57, 29], ["aurora", 64, 25], ["flower", 58, 27], ["incense", 61, 28]]);
  placeDecos(c, [["lotus", 9, 45], ["waterLily", 11, 45], ["lilyPad", 14, 45], ["lilyPad", 10, 49], ["waterLily", 14, 49], ["duckweed", 12, 50], ["flower", 8, 52], ["rose", 15, 52], ["tulip", 6, 50]]);
  placeDecos(c, [["crystal", 56, 48], ["crystal", 60, 47], ["prism", 59, 50], ["glyph", 57, 45], ["spell", 55, 48], ["portalSparks", 58, 47], ["jadeSpark", 62, 50]]);
  placeDecos(c, [["portalSparks", AX, 60], ["jadeSpark", AX - 3, 61], ["jadeSpark", AX + 3, 61], ["jadeRune", AX, 64]]);
  c.scatterDeco(["jadeSpark", "sparkle", "goldSpark", "crystal", "cloudWisp", "prism"], { region: (x, y) => true, count: 90, spacing: 2.2, allowOn: s => [c.tok("jade"), c.tok("jadePale"), c.tok("jadeDark")].includes(s) });
  c.scatterDeco(["jadeRune", "glyph", "spiral", "geometric", "concentric"], { region: (x, y) => Math.hypot(x - PCX, y - PCY) > PR + 1 && y > 24, count: 24, spacing: 3.2, allowOn: s => [c.tok("jade"), c.tok("jadePale")].includes(s) });

  // ================================================================ lights
  c.light(AX + 0.5, 17.5, 9, "#a8ffd8", 0.85, { flicker: 0.03 });                  // the throne hall aisle
  c.light(AX + 0.5, 12.5, 7, "#8af0c8", 0.6);
  c.light(PCX + 0.5, PCY + 0.5, 12, "#9af4d0", 0.7);                                // the plaza
  c.light(AX + 0.5, 31.5, 5, "#c8ffe8", 0.6, { flicker: 0.03 });                    // the fountains
  c.light(AX + 0.5, 62.5, 6, "#a8ffd8", 0.6);                                       // the portal
  c.light(9.5, 26.5, 8, "#b0f0ff", 0.55); c.light(61.5, 26.5, 8, "#c8ffe0", 0.55);
  c.light(12.5, 48.5, 7, "#a8ffe0", 0.5); c.light(58.5, 48.5, 8, "#8affd0", 0.65);
  for (let k = 0; k < 8; k++) { const a = (22.5 + k * 45) * Math.PI / 180; c.light(PCX + Math.cos(a) * (PR - 0.8), PCY + Math.sin(a) * (PR - 0.8), 3.4, "#b8fff0", 0.45); }
  for (const [x, y] of [[AX - 10.5, 26.5], [AX + 12.5, 26.5], [AX - 13.5, 40.5], [AX + 14.5, 40.5]]) c.light(x, y, 4, "#a0ffe0", 0.5);

  const scene = makeScene({
    id: "fm16-10-jade-glow",
    name: "翡翠幻想宮殿 — 雲上の翡翠の灯",
    description: "A cold teal void with drifting luminous cloud; every jade surface glows from within, with a strong soft bloom and gold inlays catching the light.",
    palette: { ...BASE_PALETTE, base: "#1c3c46", secondary: "#4aa890", accent: "#4ae0b0", surface: "#bcf0dc", emissive: "#b8fce0", light: "#d8fff0", leaf: "#3a9a6a", petal: "#f4d8e0", outline: "#0c2a30" },
    ambientColor: "#7ad8c0",
    ambientIntensity: 0.74,
    theme: "core:scene-crystal-geometric",
    fog: { mode: "low-ground", color: "#a8f0d8", opacity: 0.12, speed: 0.03, scale: 1.7 },
    grading: [{ type: "color-tint", color: "#40e0b0", strength: 0.18 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.62, blur: 2 }, { type: "vignette", strength: 0.5 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["ring", "symmetry", "fragmented"],
    densityClass: "medium",
    themeStatement: "雲の上に浮かぶ翡翠の宮殿。暗い青緑の虚空に小さな到着の台が浮かび、翡翠の橋を渡ると中央の大きな島に出る。八本の翡翠の柱が囲む円形の広場には金の象嵌と、噴水に覆いかぶさる翡翠の月洞門。北へ翡翠と金の階段が玉座殿へ登る。北西に天文台、北東に雲の亭、南西に蓮の庭、南東に水晶の林の四つの小島が橋で結ばれる。",
    primaryLandmark: { description: "中央の島の北に立つ翡翠の玉座殿（翡翠の彫刻の基壇、緑の瑠璃瓦の二重檐、玉座へ続く金と翡翠の長い参道）と、広場の中央の翡翠の月洞門", cells: [[22, 8], [48, 23]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "雲に浮かぶ到着の台、転移の門の前" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "玉座殿の階段の下、広場の北" },
      exit: { ...throne, passableRequired: true, note: "玉座の前の参道" },
      exits: [],
      secondaryLandmarks: [{ id: "landingBridge", ...landing, note: "到着の台から中央の島への翡翠の橋の先" }, { id: "plazaRing", ...ring, note: "八本の翡翠の柱の輪の中" }, { id: "observatory", ...observatory, note: "北西の天文台" }, { id: "cloudPavilion", ...pavilion, note: "北東の雲の亭" }, { id: "lilyGarden", ...garden, note: "南西の蓮の庭" }, { id: "crystalGrove", ...grove, note: "南東の水晶の林" }],
      activityZones: [{ id: "plaza", ...near(c, PCX + 6, PCY + 3) }],
      quietZones: [{ id: "lilyBank", ...near(c, 8, 50) }]
    },
    requiredConnections: [["entry", "landingBridge"], ["landingBridge", "plazaRing"], ["plazaRing", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "observatory"], ["primaryLandmarkAccess", "cloudPavilion"], ["plazaRing", "lilyGarden"], ["plazaRing", "crystalGrove"]],
    protectedRoutes: [
      protectedRoute(c, { id: "portal-to-bridge", from: "entry", to: "landingBridge", waypoints: routes.toLanding, purpose: "到着の台から翡翠の橋を渡り中央の島へ", narrowIntent: "雲の橋は細い道として意図" }),
      protectedRoute(c, { id: "bridge-to-plaza", from: "landingBridge", to: "plazaRing", waypoints: routes.toPlaza, purpose: "橋から広場の柱の輪の中へ" }),
      protectedRoute(c, { id: "plaza-to-stair", from: "plazaRing", to: "primaryLandmarkAccess", waypoints: routes.toStair, purpose: "広場から玉座殿の階段の下へ" }),
      protectedRoute(c, { id: "stair-to-throne", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toThrone, purpose: "金と翡翠の階段と参道を上り玉座の前へ" }),
      protectedRoute(c, { id: "stair-to-observatory", from: "primaryLandmarkAccess", to: "observatory", waypoints: routes.toObservatory, purpose: "北西の橋を渡り天文台へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "stair-to-pavilion", from: "primaryLandmarkAccess", to: "cloudPavilion", waypoints: routes.toPavilion, purpose: "北東の橋を渡り雲の亭へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-garden", from: "plazaRing", to: "lilyGarden", waypoints: routes.toGarden, purpose: "南西の橋を渡り蓮の庭へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-grove", from: "plazaRing", to: "crystalGrove", waypoints: routes.toGrove, purpose: "南東の橋を渡り水晶の林へ", narrowIntent: "橋は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm16-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-10");
  return { c, scene, review, repair, routes };
}

export function jadePalaceSource() {
  const { c, scene, review } = designJadePalace();
  return toSource(c, {
    canonicalId: "FM16-10",
    id: "fm16-10",
    name: "翡翠幻想宮殿",
    description: "雲の上に浮かぶ翡翠の宮殿。到着の台から橋を渡り、翡翠の柱の輪と月洞門の広場、北の玉座殿、橋で結ばれた四つの小島を巡る、最大の幻想マップ。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "jade-palace", "floating-islands", "moon-gate", "fantasy", "glow"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-jade-convergence",
    package: PACKAGE,
    scene,
    review
  });
}
