// FM23-05 火山火口 — the rim and the lava lake of a living volcano.
//
// A black-and-orange map, nearly without green. The hero starts on the outer ash slope at
// the east, climbs a trail between dunes of ash and burnt stumps to the crater rim, and meets
// the crater all at once: a lake of lava twenty-five cells across, banded from a dark crust at
// its shore to a white-yellow heart, with a black cone standing in the middle of it and a
// plume rising from the cone. Two paths lead on from the rim: a CAUSEWAY of cooled crust cut
// straight down the inner wall and across the lava to the cone, and the RIM ROAD that runs
// round the whole crater — through a field of black glass in the south-west, over a bridge of
// crust where the lake spills over the north rim as a river of lava, past sulphur terraces and
// steam vents in the east — and back to the start. Red veins of old flows run down the
// outer slope into the dark.
// Ring + Hub (causeway) + Landmark; medium density, hot and loud, lit from below.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 82, H = 62;
const CX = 34, CY = 30;                                                          // the cone, the middle of the lake
const R_LAKE = 12.4, R_WALL = 14.9, R_RING = 16.8;

const polar = (a, r, k = 1) => [CX + Math.cos((a * Math.PI) / 180) * r, CY + Math.sin((a * Math.PI) / 180) * r * k];
const dist = (x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY);

export function designCrater() {
  const c = new Canvas({ width: W, height: H, seed: 2305 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ the dark slopes, and the old lava flows down them
  c.paint(() => true, (x, y) => { const n = c.noise(x, y, 5, 3); return n > 0.62 ? "ashWall" : n > 0.3 ? "ashWallDark" : "volcanoDark"; });
  for (const [angle, len, seed] of [[200, 17, 1], [322, 16, 2], [258, 15, 3], [158, 15, 4]]) {
    const start = polar(angle, R_RING + 1), end = polar(angle + (seed % 2 ? 9 : -9), R_RING + len);
    const mid = [(start[0] + end[0]) / 2 + (seed - 2.5) * 1.4, (start[1] + end[1]) / 2];
    c.stroke(curve([start, mid, end], 10), 1.25, (x, y) => (hash2(x, y, seed) > 0.62 ? "lava" : "lavaCrust"), { jitter: 0.5, seed: seed + 10 });
  }

  // ================================================================ the lake
  c.paint((x, y) => dist(x, y) < R_WALL, (x, y) => {
    const r = dist(x, y), n = c.noise(x, y, 3, 2);
    if (r > R_LAKE + 1.9) return n > 0.62 ? "volcanoAsh" : "volcano";                          // the inner wall, steep and short
    if (r > R_LAKE + 0.7) return n > 0.5 ? "volcanoRed" : "lavaCrust";
    if (r > R_LAKE - 1.1) return n > 0.55 ? "lavaCrust" : "lavaDark";                           // a crust, cracked
    if (r > R_LAKE - 3.2) return n > 0.62 ? "lavaHot" : "lava";
    if (r > 6.3) return n > 0.74 ? "lavaCrust" : n > 0.48 ? "lava" : "lavaHot";
    return n > 0.5 ? "lavaHot" : "lava";
  });
  // the cone
  c.paint((x, y) => dist(x, y) < 4.3, (x, y) => { const r = dist(x, y); return r > 3.2 ? "volcanoDark" : r > 2.4 ? "volcanoRed" : r > 1.7 ? "lavaCrust" : r > 0.9 ? "lavaHot" : "lavaWhite"; });
  // the plume: a column of steam and ash above the cone, widening as it rises over the lake
  for (let k = 0; k < 12; k++) {
    const y = CY - 5 - k, half = 1 + Math.floor(k * 0.42);
    for (let x = CX - half; x <= CX + half; x++) {
      const edge = Math.abs(x - CX) === half;
      c.set(x, y, edge ? (k % 2 ? "ashWall" : "ashWallDark") : (hash2(x, y, 5) > 0.55 ? "steamWall" : "ashWallPale"));
    }
  }

  // ================================================================ the rim road: a ring that is complete only over the bridge
  const ringTone = (x, y) => {
    const a = (Math.atan2(y + 0.5 - CY, x + 0.5 - CX) * 180) / Math.PI, n = c.noise(x, y, 3.5, 2);
    if (a > 100 && a < 165 && dist(x, y) > R_RING - 0.6) return n > 0.4 ? "obsidian" : "basalt";                   // south-west: black glass
    if (a > -60 && a < 20) return n > 0.55 ? "sulfur" : n > 0.28 ? "basaltWarm" : "ember";                           // east: sulphur and warm rock
    if (a > -125 && a <= -60) return n > 0.5 ? "ember" : "basalt";                                                  // north: hot rock
    return n > 0.7 ? "ashPale" : n > 0.38 ? "basalt" : n > 0.2 ? "ash" : "ashDark";
  };
  const ring = Array.from({ length: 121 }, (_, i) => polar(i * 3, R_RING + Math.sin(i * 0.47) * 0.9 + (c.noise(i, 3, 6, 2) - 0.5) * 1.6));
  c.stroke(ring, 2.15, ringTone, { jitter: 0.35, seed: 21 });
  // where the ring is wider it opens into terraces: the glass field, the sulphur terraces, the steam vents
  c.ellipse(...polar(138, R_RING + 0.3), 4.4, 3.4, (x, y) => (c.noise(x, y, 2.5, 2) > 0.4 ? "obsidian" : "basalt"));
  c.ellipse(...polar(-20, R_RING + 0.5), 4.6, 3.6, (x, y) => (c.noise(x, y, 2.5, 2) > 0.45 ? "sulfur" : "basaltWarm"));
  c.ellipse(...polar(14, R_RING + 0.5), 3.8, 3.2, (x, y) => (c.noise(x, y, 2.5, 2) > 0.5 ? "ashPale" : "basalt"));

  // ================================================================ the lava spilling over the north rim, and the crust bridge across it
  const spill = [[CX, CY - R_LAKE], [CX, CY - R_WALL], [CX - 1, CY - R_RING - 1], [CX, CY - R_RING - 6]];
  c.stroke(curve(spill, 8), 2.5, (x, y) => (hash2(x, y, 9) > 0.55 ? "lavaHot" : "lava"), { jitter: 0.3, seed: 22 });
  const bridgeY = Math.round(CY - R_RING);
  for (let y = bridgeY - 2; y <= bridgeY + 2; y++) for (let x = CX - 1; x <= CX + 1; x++) c.set(x, y, hash2(x, y, 7) > 0.6 ? "ember" : "basalt");
  // the south: the cut through the inner wall and the causeway across the lava to the cone
  const causeway = [[CX, CY + R_RING], [CX, CY + 15], [CX, CY + 9], [CX, CY + 6]];
  c.stroke(curve(causeway, 8), 1.6, (x, y) => (hash2(x, y, 4) > 0.5 ? "basalt" : "basaltWarm"), { seed: 23 });
  c.paint((x, y) => dist(x, y) >= 4.3 && dist(x, y) < 6.5, (x, y) => (hash2(x, y, 6) > 0.5 ? "basalt" : "ember"));    // the platform round the cone

  // ================================================================ the outer slope, east: the trail up
  const trail = curve([[80, 31], [72, 28], [65, 33], [58, 30], [53, 31]], 10);
  c.stroke(trail, 3.4, (x, y) => { const n = c.noise(x, y, 4, 3); return n > 0.7 ? "ashPale" : n > 0.4 ? "ash" : n > 0.22 ? "ashDark" : "gravel"; }, { jitter: 0.8, seed: 24 });
  c.ellipse(76, 31, 5, 9, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "ash" : "ashPale"));                                // the dunes where the trail starts
  c.stroke([[62, 33], [63, 41], [58, 49]], 1.6, "ashDark", { seed: 25 });                                             // a side track to a view of the south-east flank
  c.ellipse(58, 49, 3.2, 2.4, "basaltWarm");

  c.seal("ashWallDark");

  // ================================================================ anchors and routes
  placeAll(c, [["lavaVent", CX, CY + 5]]);
  const entry = nearOn(c, 79, 31, ["ash", "ashPale", "ashDark", "gravel"]);
  const slope = near(c, 64, 32), eastRim = near(c, CX + R_RING - 1, CY), southRim = near(c, CX, CY + R_RING - 1), cone = near(c, CX - 1, CY + 5), glass = near(c, ...polar(138, R_RING + 0.3));
  const bridge = near(c, CX, bridgeY), steam = near(c, ...polar(14, R_RING + 0.5)), sulphur = near(c, ...polar(-20, R_RING + 0.5)), flank = near(c, 58, 48);
  const routes = {
    toSlope: routeBetween(c, [entry.x, entry.y], [slope.x, slope.y], { wide: 2 }),
    toRim: routeBetween(c, [slope.x, slope.y], [eastRim.x, eastRim.y], { wide: 2 }),
    toSteam: routeBetween(c, [eastRim.x, eastRim.y], [steam.x, steam.y], { wide: 2 }),
    toSouth: routeBetween(c, [steam.x, steam.y], [southRim.x, southRim.y], { wide: 2 }),
    causeway: routeBetween(c, [southRim.x, southRim.y], [cone.x, cone.y], { wide: 1 }),
    toGlass: routeBetween(c, [southRim.x, southRim.y], [glass.x, glass.y], { wide: 2 }),
    toBridge: routeBetween(c, [glass.x, glass.y], [bridge.x, bridge.y], { wide: 2 }),
    toSulphur: routeBetween(c, [bridge.x, bridge.y], [sulphur.x, sulphur.y], { wide: 2 }),
    backToRim: routeBetween(c, [sulphur.x, sulphur.y], [eastRim.x, eastRim.y], { wide: 2 }),
    toFlank: routeBetween(c, [slope.x, slope.y], [flank.x, flank.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, slope, eastRim, southRim, cone, glass, bridge, steam, sulphur, flank]);

  // ================================================================ objects
  const floorOn = on("ash", "ashPale", "ashDark", "gravel", "basalt", "basaltWarm", "ember", "sulfur", "obsidian");
  // the outer slope: burnt stumps and a thorn of what grew here; the one bone of a creature that did not leave in time
  c.scatter(["stumpDead", "thornDry", "boulderGrey", "rockDarkObj"], { region: (x, y) => x > 54, count: 11, spacing: 4, allowOn: floorOn });
  placeNear(c, [["ribcage", 66, 26], ["mangroveDead", 72, 37], ["stumpDead", 74, 24]], 3);
  // the glass field: obsidian clusters rising from black ground
  placeNear(c, [["obsidian", ...polar(136, R_RING).map(Math.round)], ["obsidian", ...polar(141, R_RING + 1.6).map(Math.round)], ["obsidian", ...polar(131, R_RING - 1.2).map(Math.round)], ["obsidian", ...polar(145, R_RING - 0.6).map(Math.round)], ["obsidian", ...polar(126, R_RING + 1).map(Math.round)]], 2);
  // basalt spires standing in the rim road's wider places, never on its line
  c.scatter(["basalt", "basaltRed", "boulderGrey", "rockDarkObj"], { region: (x, y) => dist(x, y) > R_RING - 2.6 && dist(x, y) < R_RING + 4, count: 20, spacing: 3.6, allowOn: floorOn });
  // vents on the sulphur terraces; a cluster of cooling basalt on the cone platform
  placeNear(c, [["lavaVent", ...polar(-14, R_RING + 1.8).map(Math.round)], ["lavaVent", ...polar(-25, R_RING - 1).map(Math.round)], ["lavaVent", ...polar(18, R_RING + 1.6).map(Math.round)], ["basaltRed", CX + 5, CY + 5], ["basalt", CX - 6, CY + 3]], 2);
  const repair = c.ensureConnected(() => "ashWallDark");

  // ================================================================ decoration
  c.scatterDeco(["ember", "vent", "bomb", "ash", "glass"], { region: (x, y) => dist(x, y) > 4 && dist(x, y) < R_RING + 4, count: 90, spacing: 2.2, allowOn: floorOn });
  c.scatterDeco(["sulfur", "vent"], { region: (x, y) => { const a = (Math.atan2(y + 0.5 - CY, x + 0.5 - CX) * 180) / Math.PI; return a > -45 && a < 25 && dist(x, y) > R_RING - 4; }, count: 24, spacing: 1.9, allowOn: on("sulfur", "basaltWarm", "ember") });
  c.scatterDeco(["glass", "pebbles"], { region: (x, y) => { const a = (Math.atan2(y + 0.5 - CY, x + 0.5 - CX) * 180) / Math.PI; return a > 100 && a < 170 && dist(x, y) > R_RING - 3; }, count: 24, spacing: 2, allowOn: on("obsidian", "basalt") });
  c.scatterDeco(["ash", "bomb", "pebbles", "bones", "ember"], { region: (x, y) => x > 54, count: 34, spacing: 3, allowOn: on("ash", "ashPale", "ashDark", "gravel") });
  c.scatterDeco(["ember", "vent"], { region: (x, y) => dist(x, y) < 6.6 && dist(x, y) > 4.4, count: 12, spacing: 1.6, allowOn: on("basalt", "ember") });

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 16, "#ff6a20", 0.85, { flicker: 0.12 });          // the whole lake
  c.light(CX + 0.5, CY + 0.5, 7, "#ffd070", 0.62, { flicker: 0.06 });          // the cone's heart
  c.light(CX + 0.5, bridgeY + 0.5, 8, "#ff7a30", 0.55, { flicker: 0.1 });      // the bridge over the spill
  c.light(...polar(-18, R_RING).map(v => v + 0.5), 6, "#ffe040", 0.4);          // sulphur
  c.light(...polar(138, R_RING).map(v => v + 0.5), 6, "#7a60d0", 0.3);          // the glass takes the glow in violet
  c.light(...polar(14, R_RING).map(v => v + 0.5), 6, "#ff9a60", 0.4);
  c.light(77.5, 31.5, 10, "#ff9a60", 0.26);                                 // a faint red on the dunes at the start

  const scene = makeScene({
    id: "fm23-05-crater-glow",
    name: "火山火口 — 火口湖の赤",
    description: "A black crater lit from below: a lake of lava with a white heart, a dull red glow on the dunes of ash, smoke in the thin dark air.",
    theme: "core:scene-volcanic-infernal",
    palette: { ...BASE_PALETTE, base: "#2c1c1c", secondary: "#7a3c30", accent: "#ff7a30", emissive: "#ffd070", surface: "#a89c9c", leaf: "#5a6a3a", light: "#ffc890" },
    ambientColor: "#b89090",
    ambientIntensity: 0.62,
    fog: { mode: "low-ground", color: "#4a2a2a", opacity: 0.12, speed: 0.05, scale: 2.4 },
    grading: [{ type: "color-tint", color: "#ff8a60", strength: 0.07 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "hub", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "活火山の火口縁と溶岩湖。東の灰の斜面の小径を登って火口縁に出ると、火口湖が一度に目に入る。縁には二つの道があり、内壁を真っすぐ下って溶岩の上を渡る冷えた殻の「土手道」と、火口を一周する「縁の道」（南西の黒曜石の原、北の溶岩の流出を渡る殻の橋、東の硫黄の段と噴気孔）。外の斜面には古い溶岩の流れが赤い筋になって下る。",
    primaryLandmark: { description: "火口湖の溶岩の湖（縁の暗い殻から白黄色の心臓へ帯状に明るくなる）と、その中央に立つ黒い円錐、円錐から立ち上る噴煙の柱", cells: [[CX - 13, CY - 17], [CX + 13, CY + 13]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "外輪山の東の灰の斜面の裾（開始地点）、火口は西に隠れている" },
      primaryLandmarkAccess: { ...cone, passableRequired: true, note: "溶岩湖の中央の円錐の足元の台地（土手道の終点）" },
      exits: [],
      secondaryLandmarks: [{ id: "ash-slope", ...slope, note: "灰の斜面の中ほど" }, { id: "east-rim", ...eastRim, note: "東の火口縁、火口湖が初めて見える場所" }, { id: "south-rim", ...southRim, note: "南の火口縁、土手道の起点" }, { id: "glass-field", ...glass, note: "南西の黒曜石の原" }, { id: "lava-bridge", ...bridge, note: "北の溶岩の流出に架かる殻の橋" }, { id: "sulphur-terrace", ...sulphur, note: "北東の硫黄の段" }, { id: "steam-vents", ...steam, note: "東の噴気孔" }, { id: "south-east-flank", ...flank, note: "斜面の脇道の先、南東の山腹を望む張り出し" }],
      activityZones: [{ id: "cone-platform", ...near(c, CX + 3, CY + 6) }],
      quietZones: [{ id: "lower-slope", ...near(c, 74, 33) }]
    },
    requiredConnections: [["entry", "ash-slope"], ["ash-slope", "east-rim"], ["east-rim", "steam-vents"], ["steam-vents", "south-rim"], ["south-rim", "primaryLandmarkAccess"], ["south-rim", "glass-field"], ["glass-field", "lava-bridge"], ["lava-bridge", "sulphur-terrace"], ["sulphur-terrace", "east-rim"], ["ash-slope", "south-east-flank"]],
    protectedRoutes: [
      protectedRoute(c, { id: "start-to-slope", from: "entry", to: "ash-slope", waypoints: routes.toSlope, purpose: "灰の斜面の小径を西へ登る", narrowIntent: "斜面の小径は幅の変わる自然の道" }),
      protectedRoute(c, { id: "slope-to-rim", from: "ash-slope", to: "east-rim", waypoints: routes.toRim, purpose: "斜面から東の火口縁へ", narrowIntent: "斜面の小径は幅の変わる自然の道" }),
      protectedRoute(c, { id: "rim-east-to-steam", from: "east-rim", to: "steam-vents", waypoints: routes.toSteam, purpose: "縁の道を南へ、噴気孔へ", narrowIntent: "縁の道は幅4マス前後を意図" }),
      protectedRoute(c, { id: "rim-steam-to-south", from: "steam-vents", to: "south-rim", waypoints: routes.toSouth, purpose: "縁の道を南の火口縁へ", narrowIntent: "縁の道は幅4マス前後を意図" }),
      protectedRoute(c, { id: "causeway", from: "south-rim", to: "primaryLandmarkAccess", waypoints: routes.causeway, purpose: "内壁を下り溶岩の上を渡って円錐の台地へ", narrowIntent: "土手道は幅3マスを意図" }),
      protectedRoute(c, { id: "rim-west", from: "south-rim", to: "glass-field", waypoints: routes.toGlass, purpose: "縁の道を西へ、黒曜石の原へ", narrowIntent: "縁の道は幅4マス前後を意図" }),
      protectedRoute(c, { id: "rim-north", from: "glass-field", to: "lava-bridge", waypoints: routes.toBridge, purpose: "縁の道を北へ、溶岩の流出の橋へ", narrowIntent: "縁の道は幅4マス前後を意図" }),
      protectedRoute(c, { id: "rim-bridge-east", from: "lava-bridge", to: "sulphur-terrace", waypoints: routes.toSulphur, purpose: "橋を渡り硫黄の段へ", narrowIntent: "橋は幅3マスを意図" }),
      protectedRoute(c, { id: "rim-return", from: "sulphur-terrace", to: "east-rim", waypoints: routes.backToRim, purpose: "縁の道を東の火口縁へ戻り一周を閉じる", narrowIntent: "縁の道は幅4マス前後を意図" }),
      protectedRoute(c, { id: "to-south-east-flank", from: "ash-slope", to: "south-east-flank", waypoints: routes.toFlank, purpose: "斜面の脇道を南東の山腹の張り出しへ", narrowIntent: "脇道は1〜2マス幅を意図" })
    ],
    visualSelfQa: SELF_QA["fm23-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-05");
  return { c, scene, review, repair, routes, entry };
}

export function craterSource() {
  const { c, scene, review, entry } = designCrater();
  return toSource(c, {
    canonicalId: "FM23-05",
    id: "fm23-05",
    name: "火山火口",
    description: "活火山の火口縁と溶岩湖。東の灰の斜面を登り、内壁を下る殻の土手道で溶岩湖の円錐へ、または黒曜石の原と溶岩の橋を経て縁を一周する。",
    tags: ["fixed-map-200", "fm-23", "nature", "volcano", "crater", "lava"],
    visualScene: scene.id,
    audioScene: "fantasy-infernal:audio-lava-rifts",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
