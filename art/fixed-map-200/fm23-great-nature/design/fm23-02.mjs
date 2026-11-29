// FM23-02 渓谷 — a river gorge that narrows to a crack and opens into a green amphitheatre.
//
// The map is long and low. The hero walks upstream, west to east, up a river gorge whose
// walls are read as strata: dark wet rock at the water, warm bands above it, a pale rim and
// then the green plateau forest. At the mouth the floor is wide, sunlit and full of
// cottonwoods; it tightens through the Narrows, where one thin cascade falls off the north
// wall and the passage is two cells wide; and at the end the walls swing away into a round
// AMPHITHEATRE — a bowl of banded rock around a deep green pool with a rock island, lit by
// a single shaft of sun. Its east wall weeps: threads of white water fall through hanging
// moss into the pool. A ledge climbs the weeping wall to a hanging garden above it.
// Corridor + Layered + Reveal; the only enclosed, vertical place in a pack of open ones.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, placeAll, placeDecos, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 104, H = 48;
const lerp = (a, b, t) => a + (b - a) * t;

export function designGorge() {
  const c = new Canvas({ width: W, height: H, seed: 2302 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };
  const CX = 79, CY = 25;                                           // the amphitheatre

  c.fillAll("night");

  // ================================================================ the floor of the gorge
  const axisY = x => 26 + 3 * Math.sin(x / 8.5) - (x > 40 ? 0.6 : 0);
  const halfWidth = x => (x < 14 ? 10 : x < 32 ? lerp(10, 6, (x - 14) / 18) : x < 44 ? 6 : x < 48 ? lerp(6, 2.3, (x - 44) / 4) : x < 62 ? 2.3 : lerp(2.3, 5, (x - 62) / 6));
  c.paint((x, y) => x >= 1 && x <= 68 && Math.abs(y + 0.5 - axisY(x)) <= halfWidth(x) + (c.noise(x, y, 4, 2) - 0.5) * 1.6, (x, y) => {
    const n = c.noise(x, y, 5, 3);
    if (x < 22) return n > 0.62 ? "grassLight" : n > 0.4 ? "grass" : n > 0.26 ? "bank" : "gravel";
    if (x < 46) return n > 0.65 ? "bank" : n > 0.4 ? "gravel" : n > 0.25 ? "mossDeep" : "rockLight";
    return n > 0.55 ? "ledgeDark" : n > 0.3 ? "mossWet" : "rockDark";                  // the Narrows: wet, dark
  });
  // the river: wading depth, brighter over gravel, a dark channel at its heart
  const riverY = x => axisY(x) + 2.2 * Math.sin(x / 5.5 + 1) * (x > 46 && x < 62 ? 0.4 : 1);
  const river = Array.from({ length: 70 }, (_, x) => [x + 1, riverY(x + 1)]);
  c.stroke(river, 1.9, "shallowClear", { jitter: 0.5, seed: 2 });
  c.stroke(river, 0.9, "shallowDeep", { jitter: 0.3, seed: 3 });
  // deep pools on the outside of the bends: impassable, each with a dry bank on the far side
  for (const [px, py, rx, ry] of [[24, riverY(24) + 1.2, 3.4, 2.1], [37, riverY(37) - 1.2, 3.2, 2], [11, riverY(11) + 1.5, 3, 2]]) {
    c.paint((x, y) => inEllipse(x, y, px, py, rx, ry), (x, y) => (Math.hypot((x + 0.5 - px) / rx, (y + 0.5 - py) / ry) > 0.6 ? "deepTeal" : "deepGreen"));
  }
  // the Narrows: the river is a dark channel along the south wall, the passage runs on a wet ledge north of it
  c.paint((x, y) => x >= 47 && x <= 61 && y > riverY(x) + 0.5 && y <= riverY(x) + 2, (x, y) => (hash2(x, y, 4) > 0.5 ? "deepGreen" : "deepTeal"));

  // ================================================================ the amphitheatre
  const bowl = (x, y, k = 1) => ((x + 0.5 - CX) / (16 * k)) ** 2 + ((y + 0.5 - CY) / (14 * k)) ** 2 <= 1;
  const pool = (x, y) => ((x + 0.5 - (CX + 1)) / 8) ** 2 + ((y + 0.5 - CY) / 6.4) ** 2 <= 1;
  // a floor ring around the pool; the east side stays wall (the weeping wall)
  c.paint((x, y) => bowl(x, y, 0.84) && x <= CX + 8, (x, y) => {
    const n = c.noise(x, y, 4, 2);
    return n > 0.62 ? "sandPale" : n > 0.38 ? "sand" : n > 0.2 ? "gravel" : "bank";
  });
  c.paint((x, y) => pool(x, y), (x, y) => { const d = Math.hypot((x + 0.5 - (CX + 1)) / 8, (y + 0.5 - CY) / 6.4); return d > 0.7 ? "deepTeal" : d > 0.38 ? "deepGreen" : "deepest"; });
  c.paint((x, y) => Math.hypot(x + 0.5 - (CX + 1), (y + 0.5 - CY) * 1.2) <= 2.3, (x, y) => (hash2(x, y, 7) > 0.5 ? "cliffGreyDark" : "cliffGrey"));   // the rock island
  // the shallows where the Narrows' river enters the bowl: wading water west of the pool
  c.paint((x, y) => x >= 62 && x <= 71 && Math.abs(y + 0.5 - (CY + 0.2)) < 2.6 && !pool(x, y), (x, y) => (hash2(x, y, 2) > 0.45 ? "shallowClear" : "shallow"));
  // the weeping wall: moss and ferns on pale rock, with threads of white water falling into the pool
  c.paint((x, y) => x >= CX + 9 && x <= CX + 22 && Math.abs(y - CY) <= 15 && Math.hypot((x - CX - 8) / 14, (y - CY) / 15) <= 1, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "cliffMoss" : "reedWall"));
  for (const [x0, top, bottom, tone] of [[CX + 9, CY - 7, CY + 1, "fall"], [CX + 11, CY - 12, CY - 2, "fallPale"], [CX + 12, CY - 9, CY + 3, "fall"], [CX + 14, CY - 13, CY + 2, "fallPale"], [CX + 6, CY - 11, CY - 5, "fall"]]) {
    for (let y = top; y <= bottom; y++) if (c.isWall(c.get(x0, y))) c.set(x0, y, hash2(x0, y, 3) > 0.7 ? "fallBlue" : tone);
  }

  // ---- the ledge up the weeping wall to the hanging garden
  const ledge = curve([[CX + 3, CY - 11], [CX + 8, CY - 13], [CX + 13, CY - 16], [CX + 18, CY - 17]], 12);
  c.stroke(ledge, 1.5, "ledgeLight", { seed: 8 });
  c.ellipse(CX + 20, CY - 17, 5.4, 3.4, "moss");
  c.ellipse(CX + 20, CY - 17, 2.6, 1.6, "shallowClear");
  c.stroke([[CX + 14, CY - 17], [CX + 17, CY - 17]], 1.2, "moss");
  const bowlEntry = near(c, CX + 3, CY - 11);

  // ---- the Narrows' cascade: a thin white thread off the north wall, landing in a shallow plunge cup
  for (let y = 12; y <= 22; y++) { c.set(54, y, hash2(54, y, 3) > 0.7 ? "fallBlue" : "fall"); c.set(55, y, y % 3 ? "fallPale" : "fall"); }
  c.ellipse(55, 23.5, 2.6, 1.6, "shallowClear");

  // ================================================================ walls: layered strata by distance from the floor
  bandWalls(c, "night", [[1.6, "cliffGreyDeep"], [3.6, "cliffShade"], [6.2, "cliffWarm"], [9, "cliffTan"], [11.5, "cliffCream"], [13.5, "cliffChalk"], [16, "canopyLight"], [20, "canopy"]], { wobble: 1.6, scale: 7, seed: 5, last: "canopyDeep" });
  c.seal("canopyDark");

  // ================================================================ anchors and routes
  const entry = near(c, 5, 27);
  const cottonwoods = near(c, 16, 24), bend = near(c, 38, 24), narrows = near(c, 52, riverY(52) - 1.2), cascade = near(c, 55, 24), mouthOfBowl = near(c, 63, CY);
  const beach = near(c, CX - 3, CY + 5), view = near(c, CX - 5, CY), garden = near(c, CX + 20, CY - 15);
  const routes = {
    toBend: routeBetween(c, [entry.x, entry.y], [bend.x, bend.y], { wide: 3 }),
    toNarrows: routeBetween(c, [bend.x, bend.y], [narrows.x, narrows.y], { wide: 2 }),
    toCascade: routeBetween(c, [narrows.x, narrows.y], [cascade.x, cascade.y], { wide: 1 }),
    toBowl: routeBetween(c, [cascade.x, cascade.y], [mouthOfBowl.x, mouthOfBowl.y], { wide: 2 }),
    toView: routeBetween(c, [mouthOfBowl.x, mouthOfBowl.y], [view.x, view.y], { wide: 3 }),
    toGarden: routeBetween(c, [view.x, view.y], [garden.x, garden.y], { wide: 1 }),
    toBeach: routeBetween(c, [view.x, view.y], [beach.x, beach.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, cottonwoods, bend, narrows, cascade, mouthOfBowl, beach, view, garden]);

  // ================================================================ objects
  const dry = on("grass", "grassLight", "bank", "gravel", "mossDeep", "rockLight", "ledgeDark", "sand", "sandPale", "moss");
  // the mouth: cottonwoods and willows by the water, in the sun
  placeAll(c, [["willow", 8, 21], ["broadleafLight", 5, 31], ["broadleaf", 13, 33], ["willowDeep", 18, 20], ["broadleafLight", 10, 18], ["broadleaf", 4, 22], ["driftwood", 12, 27]]);
  c.scatter(["broadleaf", "broadleafLight", "willow", "broadleafDeep"], { region: (x, y) => x < 24, count: 12, spacing: 3.5, allowOn: on("grass", "grassLight", "bank") });
  // along the gorge: boulders fallen from the rim, logs washed down, nothing in the middle of the route
  c.scatter(["boulderGrey", "boulderMoss", "rockGrey", "log", "logMoss", "driftwood"], { region: (x, y) => x >= 14 && x <= 46, count: 22, spacing: 3.4, allowOn: dry });
  c.scatter(["boulderGrey", "boulderMoss", "rockDarkObj"], { region: (x, y) => x >= 46 && x <= 62, count: 5, spacing: 4, allowOn: on("mossWet", "rockDark", "ledgeDark") });
  // the bowl: boulders on the beach, a lone tree on the north shore, mossy rocks under the weeping wall
  c.scatter(["boulderGrey", "rockGrey", "boulderMoss"], { region: (x, y) => x > 62 && x < CX + 9, count: 8, spacing: 3.6, allowOn: on("sand", "sandPale", "gravel", "bank") });
  placeAll(c, [["willow", CX - 6, CY - 10], ["rockGrey", CX - 11, CY + 6], ["boulderMoss", CX + 6, CY + 8], ["logPale", CX - 2, CY + 9]]);
  // the hanging garden: ferns' tall companions and one great broadleaf
  placeAll(c, [["broadleafLight", CX + 23, CY - 19], ["boulderMoss", CX + 17, CY - 15], ["rockGrey", CX + 22, CY - 15]]);
  const repair = c.ensureConnected(() => "cliffGreyDeep");

  // ================================================================ decoration
  c.scatterDeco(["reed", "cattail", "duckweed", "foam"], { region: (x, y) => x < 62, count: 30, spacing: 3, allowOn: on("shallowClear", "shallow", "bank", "gravel", "shallowDeep") });
  c.scatterDeco(["tuft", "tall", "wildflower", "flower", "clover", "daisy", "fern"], { region: (x, y) => x < 26, count: 44, spacing: 2.4, allowOn: on("grass", "grassLight", "bank") });
  c.scatterDeco(["fern", "mossPatch", "lichen", "ivy", "shroom"], { region: (x, y) => x >= 24 && x < 64, count: 34, spacing: 2.6, allowOn: on("mossDeep", "mossWet", "rockLight", "ledgeDark", "bank", "gravel") });
  c.scatterDeco(["pebbles", "feather"], { region: (x, y) => x > 62 && x < CX + 9, count: 14, spacing: 3, allowOn: on("sand", "sandPale", "gravel") });
  c.scatterDeco(["fern", "mossPatch", "hangVine", "ivy", "wildflower", "flower", "berry", "tall", "lilyPad"], { region: (x, y) => x >= CX + 12, count: 28, spacing: 2, allowOn: on("moss", "shallowClear", "ledgeLight") });
  c.scatterDeco(["foam"], { region: (x, y) => x >= CX + 3 && y <= CY + 4, count: 3, spacing: 4, allowOn: on("shallowClear") });
  placeDecos(c, [["foam", 55, 24], ["fern", 54, 25], ["mossPatch", 56, 23]]);

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 11, "#fff0b8", 0.62, { flicker: 0.03 });   // the shaft of sun on the pool
  c.light(CX + 0.5, CY + 0.5, 5, "#fffbe0", 0.4);
  c.light(CX + 13.5, CY - 5.5, 7, "#d8f4e8", 0.34);                        // the weeping wall
  c.light(CX + 20.5, CY - 16.5, 8, "#e8fcc8", 0.46);                       // the hanging garden
  c.light(55.5, 22.5, 6, "#e4f8ff", 0.4);                                  // the cascade in the Narrows
  c.light(36.5, 25.5, 9, "#ffe8a8", 0.46);                                 // a sunbeam that reaches the floor half way up
  c.light(12.5, 26.5, 14, "#fff2c8", 0.52);                                // the sunlit mouth
  c.light(24.5, 26.5, 8, "#fff0c0", 0.3);

  const scene = makeScene({
    id: "fm23-02-shaft-of-sun",
    name: "渓谷 — 谷底の光の柱",
    description: "A deep gorge in clear light: dark wet rock at the water, a pale rim far overhead, green plateau forest above that, and a single warm shaft of sun in the amphitheatre.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#3c5a54", secondary: "#a8c4a0", accent: "#4cc0b4", emissive: "#fff0b8", surface: "#e0dcc0", leaf: "#4c9c4c", light: "#fff4d0" },
    ambientColor: "#cfe0d8",
    ambientIntensity: 0.62,
    fog: { mode: "layered-noise", color: "#d4ece4", opacity: 0.06, speed: 0.03, scale: 3 },
    grading: [{ type: "color-tint", color: "#bfe0d0", strength: 0.05 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.1, blur: 1.0 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["corridor", "layered", "reveal"],
    densityClass: "medium",
    themeStatement: "川に沿って西から東へ遡る長い渓谷。明るく広い谷の入口、岩肌が地層の帯で読める谷、幅2マスまで狭まる「狭間」と壁を落ちる細い滝、そして壁が円く開いた円形劇場状の広間。広間では緑の深い淵に光の柱が落ち、東の壁を白い水の糸が伝い、岩棚を登ると壁の上の空中庭園に出る。",
    primaryLandmark: { description: "円形劇場状の渓谷の広間：地層の帯で積み重なる円い岩壁、中央に岩の島を持つ深緑の淵、そこへ落ちる一筋の陽光と、東の壁を伝う白い水の糸", cells: [[63, 10], [96, 40]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "谷の入口の河原（開始地点）" },
      primaryLandmarkAccess: { ...view, passableRequired: true, note: "広間の砂浜、淵と岩の島の正面" },
      exits: [],
      secondaryLandmarks: [{ id: "cottonwoods", ...cottonwoods, note: "入口の柳と広葉樹の林" }, { id: "river-bend", ...bend, note: "谷の曲がりと淵" }, { id: "narrows", ...narrows, note: "幅2マスの狭間" }, { id: "cascade", ...cascade, note: "狭間の北壁を落ちる細い滝" }, { id: "bowl-mouth", ...mouthOfBowl, note: "広間の入口の浅瀬" }, { id: "beach", ...beach, note: "広間の南の砂浜" }, { id: "hanging-garden", ...garden, note: "東の壁の上の空中庭園" }],
      activityZones: [{ id: "bowl-beach", ...near(c, CX - 8, CY + 4) }],
      quietZones: [{ id: "garden-pool", ...near(c, CX + 20, CY - 16) }]
    },
    requiredConnections: [["entry", "cottonwoods"], ["cottonwoods", "river-bend"], ["river-bend", "narrows"], ["narrows", "cascade"], ["cascade", "bowl-mouth"], ["bowl-mouth", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "beach"], ["primaryLandmarkAccess", "hanging-garden"]],
    protectedRoutes: [
      protectedRoute(c, { id: "mouth-to-bend", from: "entry", to: "river-bend", waypoints: routes.toBend, purpose: "谷の入口から川に沿って上流の曲がりへ", narrowIntent: "谷底の道は川と淵に挟まれ幅が変わる" }),
      protectedRoute(c, { id: "bend-to-narrows", from: "river-bend", to: "narrows", waypoints: routes.toNarrows, purpose: "曲がりから狭間の入口へ", narrowIntent: "谷が狭まる箇所を意図" }),
      protectedRoute(c, { id: "narrows-to-cascade", from: "narrows", to: "cascade", waypoints: routes.toCascade, purpose: "狭間の濡れた岩棚を進み、細い滝の下へ", narrowIntent: "狭間は幅2マス以下を意図" }),
      protectedRoute(c, { id: "cascade-to-bowl", from: "cascade", to: "bowl-mouth", waypoints: routes.toBowl, purpose: "狭間を抜けて広間の入口へ", narrowIntent: "狭間は幅2マス前後を意図" }),
      protectedRoute(c, { id: "bowl-approach", from: "bowl-mouth", to: "primaryLandmarkAccess", waypoints: routes.toView, purpose: "広間の浅瀬から淵の正面の砂浜へ" }),
      protectedRoute(c, { id: "ledge-to-garden", from: "primaryLandmarkAccess", to: "hanging-garden", waypoints: routes.toGarden, purpose: "淵の北岸から東の壁の岩棚を登り空中庭園へ", narrowIntent: "岩棚は1マス幅を意図" }),
      protectedRoute(c, { id: "to-beach", from: "primaryLandmarkAccess", to: "beach", waypoints: routes.toBeach, purpose: "淵の南の砂浜へ", narrowIntent: "岸辺の細い箇所を意図" })
    ],
    visualSelfQa: SELF_QA["fm23-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-02");
  return { c, scene, review, repair, routes, entry };
}

export function gorgeSource() {
  const { c, scene, review, entry } = designGorge();
  return toSource(c, {
    canonicalId: "FM23-02",
    id: "fm23-02",
    name: "渓谷",
    description: "地層の帯が積み重なる深い渓谷を、日当たりの谷の入口から幅2マスの狭間を経て、円い広間と空中庭園へ遡る。",
    tags: ["fixed-map-200", "fm-23", "nature", "gorge", "river", "amphitheatre"],
    visualScene: scene.id,
    audioScene: "fantasy-frost:audio-glacial-rifts",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
