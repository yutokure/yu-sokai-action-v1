// FM23-04 高山山頂 — the top of a mountain, above a sea of cloud at sunrise.
//
// The smallest and emptiest place of the pack, and the most vertical. Everything that is not
// mountain is cloud: the summit is an island of snow and rock with four ridges that reach out
// into a gold-and-rose sea. The hero starts at the tree line at the south end of the long
// south ridge, walks a knife edge three cells wide with cloud falling away on both sides, rests
// at a shoulder with a frozen tarn and then climbs the SUMMIT PYRAMID by a spiral path that
// winds one full turn around it, always rising, the sunrise side lit rose and the lee side
// blue. The path ends on the summit platform around a single spire of ice. Three short ridges
// run off the spiral: the west one to a rock that looks at the sunrise, the east one to the
// snout of a glacier, the north one to a pinnacle. Nothing grows above the tree line.
// Ring (spiral) + Reveal + Landmark Chain; sparse, bright, and nothing is built by anyone.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 48, H = 56;
const CX = 24, CY = 20;                                                         // the summit

export function designSummit() {
  const c = new Canvas({ width: W, height: H, seed: 2304 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ the sea of cloud
  c.paint(() => true, (x, y) => {
    const n = c.noise(x, y, 6, 3), east = x / W + (c.noise(x, y, 14, 2) - 0.5) * 0.3;
    if (n > 0.66) return "cloud";
    if (n > 0.46) return east > 0.5 ? "cloudGold" : "cloudLav";
    if (n > 0.3) return east > 0.45 ? "cloudPink" : "cloudShade";
    return east > 0.55 ? "cloudRose" : "cloudShade";
  });

  // ================================================================ the mountain mass (placeholder `night`, banded later)
  c.disc(CX, CY, 12.4, "night");
  c.stroke(curve([[CX, CY], [CX, 34], [CX, 46], [CX, 53]], 10), 4.2, "night", { jitter: 0.5, seed: 2 });         // the south ridge
  c.ellipse(CX, 40, 12, 7.2, "night");                                                                            // the shoulder
  c.ellipse(CX, 51, 8, 4.4, "night");                                                                              // the tree-line terrace at the start
  c.stroke(curve([[16, 21], [10, 24], [6, 25]], 8), 3.6, "night", { jitter: 0.4, seed: 3 }); c.disc(6, 25, 5.2, "night");    // west ridge, sunrise rock
  c.stroke(curve([[33, 22], [39, 27], [43, 31]], 8), 3.6, "night", { jitter: 0.4, seed: 4 }); c.disc(43, 31, 5, "night");    // east ridge, glacier snout
  c.stroke([[CX, 12], [CX, 5]], 3.4, "night", { seed: 5 }); c.disc(CX, 4.5, 3.8, "night");                          // north ridge, pinnacle

  // ================================================================ floors: the path up
  const tone = (x, y) => { const n = c.noise(x, y, 4, 2); return n > 0.7 ? "ice" : n > 0.5 ? "snowBlue" : n > 0.3 ? "snow" : "rockLight"; };
  const bare = (x, y) => { const n = c.noise(x, y, 3.4, 2); return n > 0.66 ? "gravel" : n > 0.4 ? "rockLight" : n > 0.22 ? "rockWarm" : "ledgeLight"; };
  // the south ridge: bare scree at the tree line, a snow knife edge three cells wide above it
  c.stroke(curve([[CX, 54], [CX, 50], [CX - 1, 46], [CX, 42]], 8), 2.1, bare, { jitter: 0.5, seed: 6 });
  c.stroke(curve([[CX, 50], [CX + 1, 46], [CX, 43]], 8), 1.45, tone, { jitter: 0.25, seed: 7 });                   // the knife edge
  c.ellipse(CX, 51.4, 6.4, 3, bare);                                                                               // the tree-line terrace: scree among the last conifers
  // the shoulder: a wide snow bench with a frozen tarn
  c.ellipse(CX, 40, 10.4, 5.4, tone);
  c.ellipse(CX, 40.5, 4.6, 2.3, "ice"); c.ellipse(CX, 40.5, 2.4, 1.1, "iceDeep");
  // the spiral: one full turn, from the south of the pyramid (angle 90) round the east, north and west, down to its heart
  const spiral = [];
  for (let step = 0; step <= 72; step++) {
    const t = step / 72, theta = ((90 - 360 * t) * Math.PI) / 180, r = 11 - 5.8 * t;
    spiral.push([CX + Math.cos(theta) * r, CY + Math.sin(theta) * r * 0.94]);
  }
  c.stroke([[CX, 37], [CX, 32]], 1.6, tone, { seed: 8 });
  c.stroke(spiral, 1.5, tone, { jitter: 0.3, seed: 9 });
  c.disc(CX, CY, 5.2, tone);                                                                                       // the summit platform
  c.disc(CX, CY - 0.8, 3.1, (x, y) => { const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY + 0.8); return r < 1.5 ? "snowWall" : r < 2.3 ? (x >= CX ? "cliffWarm" : "cliffGrey") : "cliffGreyDark"; });   // the summit pinnacle: dark rock, lit east face, white cap
  // the branches that leave the spiral
  c.stroke(curve([[16.5, 21], [12, 23], [7, 25]], 8), 1.45, bare, { seed: 10 }); c.disc(6.5, 25, 2.6, bare);
  c.stroke(curve([[33, 21], [38, 26], [42.5, 30.5]], 8), 1.45, tone, { seed: 11 }); c.disc(43, 31, 2.7, "ice");
  c.stroke([[CX, 12.6], [CX, 6]], 1.45, bare, { seed: 12 }); c.disc(CX, 4.6, 2.4, bare);

  // ================================================================ light on the faces: pink toward the sunrise (east), blue in the lee
  const lit = (x, y) => (x - CX) * 0.9 - (y - CY) * 0.25 + (c.noise(x, y, 4, 2) - 0.5) * 6;
  bandWalls(c, "night", [
    [2.4, (x, y) => (Math.hypot(x - CX, y - CY) < 9 && c.noise(x + 7, y, 2.4, 2) > 0.62 ? "snowWall" : lit(x, y) > -3 ? "cliffGrey" : "cliffGreyDark")],
    [5, (x, y) => (lit(x, y) > 2 ? "cliffWarm" : lit(x, y) > -3 ? "cliffGrey" : "cliffGreyDark")]
  ], { wobble: 1.4, scale: 5, seed: 13, last: "cliffGreyDeep" });
  c.seal("cloudShade");

  // ================================================================ anchors and routes
  const entry = nearOn(c, CX, 52, ["gravel", "rockLight", "rockWarm", "ledgeLight"]);
  const knife = near(c, CX + 1, 46), shoulder = near(c, CX - 4, 41), tarn = near(c, CX + 5, 40), east = near(c, 35, CY + 2), north = near(c, CX - 2, 13), summit = near(c, CX + 2, CY + 2);
  const rock = near(c, 7, 25), snout = near(c, 42, 30), pinnacle = near(c, CX, 5);
  const routes = {
    toKnife: routeBetween(c, [entry.x, entry.y], [knife.x, knife.y], { wide: 2 }),
    toShoulder: routeBetween(c, [knife.x, knife.y], [shoulder.x, shoulder.y], { wide: 2 }),
    toEast: routeBetween(c, [shoulder.x, shoulder.y], [east.x, east.y], { wide: 1 }),
    toSummit: routeBetween(c, [east.x, east.y], [summit.x, summit.y], { wide: 1 }),
    toRock: routeBetween(c, [summit.x, summit.y], [rock.x, rock.y], { wide: 1 }),
    toSnout: routeBetween(c, [east.x, east.y], [snout.x, snout.y], { wide: 1 }),
    toPinnacle: routeBetween(c, [summit.x, summit.y], [pinnacle.x, pinnacle.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, knife, shoulder, tarn, east, north, summit, rock, snout, pinnacle]);

  // ================================================================ objects
  // the summit: two spires of ice at the edge of the platform round the pinnacle, nothing else
  placeNear(c, [["iceSpire", CX - 3, CY + 3], ["iceSpire", CX + 3, CY + 2]], 1);
  // the tree line: stunted snow-laden conifers at the start and nothing above them
  placeNear(c, [["coniferSnow", CX - 5, 52], ["coniferSnow", CX + 5, 51], ["coniferSnow", CX + 4, 54], ["coniferSnow", CX - 4, 49]], 3);
  // boulders fallen on the shoulder and along the ridges
  c.scatter(["boulderSnow", "boulderGrey", "crystal"], { region: (x, y) => y > 33 && y < 50, count: 7, spacing: 4, allowOn: on("snow", "snowBlue", "gravel", "rockLight") });
  c.scatter(["boulderSnow", "boulderGrey"], { region: (x, y) => y < 34, count: 7, spacing: 4.5, allowOn: on("snow", "snowBlue", "rockLight", "rockWarm", "ice") });
  placeNear(c, [["iceSpire", 43, 31], ["boulderSnow", 7, 26], ["crystal", 6, 24], ["boulderGrey", 25, 4]], 2);
  const repair = c.ensureConnected(() => "snowWallShade");

  // ================================================================ decoration
  c.scatterDeco(["drift", "rime", "iceCrystal"], { region: () => true, count: 34, spacing: 3, allowOn: on("snow", "snowBlue", "ice") });
  c.scatterDeco(["pebbles", "lichen"], { region: () => true, count: 24, spacing: 3, allowOn: on("gravel", "rockLight", "rockWarm", "ledgeLight") });
  c.scatterDeco(["cloud"], { region: (x, y) => y > 46 || (x < 12 && y > 18 && y < 30) || x > 38, count: 10, spacing: 4, allowOn: on("snow", "snowBlue", "gravel", "rockLight") });
  placeDecos(c, [["iceCrystal", CX - 1, 40], ["rime", CX + 1, 41]]);

  // ================================================================ lights
  c.light(36.5, 20.5, 16, "#ffb878", 0.48);                                // the sunrise on the east faces
  c.light(CX + 0.5, CY + 0.5, 8, "#fff6e4", 0.42);                         // the summit
  c.light(CX + 0.5, 40.5, 8, "#d4f2ff", 0.4);                              // the tarn
  c.light(7.5, 25.5, 7, "#ffcca0", 0.34);                                  // sunrise rock
  c.light(43.5, 31.5, 7, "#c0ecff", 0.42);                                 // the glacier snout
  c.light(CX + 0.5, 5.5, 6, "#ffe8d8", 0.3);
  c.light(CX + 0.5, 52.5, 10, "#ffe8d0", 0.3);                             // the start

  const scene = makeScene({
    id: "fm23-04-alpenglow",
    name: "高山山頂 — 雲海の朝焼け",
    description: "Alpenglow on a snow peak standing in a sea of cloud: rose and gold toward the sunrise, blue shade in the lee, bright thin air.",
    theme: "core:scene-ice-snow",
    palette: { ...BASE_PALETTE, base: "#5a6c9a", secondary: "#c8d8f0", accent: "#ffb878", emissive: "#fff0e0", surface: "#f0f4fc", leaf: "#5c8a5c", light: "#fff4e8" },
    ambientColor: "#eee6f2",
    ambientIntensity: 0.74,
    fog: { mode: "drifting-bands", color: "#fff0f0", opacity: 0.08, speed: 0.05, scale: 2.5 },
    grading: [{ type: "color-tint", color: "#ffc8d0", strength: 0.05 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.06, blur: 1.0 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "reveal", "landmark-chain"],
    densityClass: "low",
    themeStatement: "雲海に浮かぶ雪の山頂。森林限界の南の尾根の端から始まり、両側が雲に落ちる幅3マスの雪稜を登り、凍った池のある肩で息をつき、山頂の錐を螺旋の道で一周しながら登って、氷の尖塔のある山頂の台地に着く。西の岩は日の出を、東の雪渓の先は氷河の舌を、北の尖峰は雲海の果てを望む。",
    primaryLandmark: { description: "雪を戴く山頂の錐と、その頂の台地に立つ氷の尖塔。日の出側の東面が桃色に、風下の西面が青く染まり、周囲は金と薔薇色の雲海", cells: [[CX - 3, CY - 3], [CX + 3, CY + 3]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "森林限界の南の尾根の端（開始地点）" },
      primaryLandmarkAccess: { ...summit, passableRequired: true, note: "山頂の台地、氷の尖塔のそば" },
      exits: [],
      secondaryLandmarks: [{ id: "knife-edge", ...knife, note: "両側が雲に落ちる幅3マスの雪稜" }, { id: "shoulder", ...shoulder, note: "肩の雪の台地" }, { id: "frozen-tarn", ...tarn, note: "肩の凍った池" }, { id: "east-face", ...east, note: "螺旋の道の東面、朝日に染まる" }, { id: "sunrise-rock", ...rock, note: "西の岩、日の出を望む" }, { id: "glacier-snout", ...snout, note: "東の雪渓の先、氷河の舌" }, { id: "north-pinnacle", ...pinnacle, note: "北の尖峰、雲海の果て" }],
      activityZones: [{ id: "shoulder-bench", ...near(c, CX - 3, 39) }],
      quietZones: [{ id: "north-ridge", ...near(c, CX, 8) }]
    },
    requiredConnections: [["entry", "knife-edge"], ["knife-edge", "shoulder"], ["shoulder", "east-face"], ["east-face", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "sunrise-rock"], ["east-face", "glacier-snout"], ["shoulder", "frozen-tarn"], ["primaryLandmarkAccess", "north-pinnacle"]],
    protectedRoutes: [
      protectedRoute(c, { id: "tree-line-to-knife-edge", from: "entry", to: "knife-edge", waypoints: routes.toKnife, purpose: "森林限界から雪稜の入口へ", narrowIntent: "尾根は幅3マス前後を意図" }),
      protectedRoute(c, { id: "knife-edge-to-shoulder", from: "knife-edge", to: "shoulder", waypoints: routes.toShoulder, purpose: "雪稜を登り肩の台地へ", narrowIntent: "尾根は幅3マス前後を意図" }),
      protectedRoute(c, { id: "spiral-east", from: "shoulder", to: "east-face", waypoints: routes.toEast, purpose: "肩から螺旋の道に入り、東面へ", narrowIntent: "山腹の道は幅3マスを意図" }),
      protectedRoute(c, { id: "spiral-summit", from: "east-face", to: "primaryLandmarkAccess", waypoints: routes.toSummit, purpose: "螺旋の道で山頂の錐を一周して頂の台地へ", narrowIntent: "山腹の道は幅3マスを意図" }),
      protectedRoute(c, { id: "to-sunrise-rock", from: "primaryLandmarkAccess", to: "sunrise-rock", waypoints: routes.toRock, purpose: "西の尾根を日の出の岩へ", narrowIntent: "尾根は幅3マスを意図" }),
      protectedRoute(c, { id: "to-glacier-snout", from: "east-face", to: "glacier-snout", waypoints: routes.toSnout, purpose: "東の尾根を氷河の舌へ", narrowIntent: "尾根は幅3マスを意図" }),
      protectedRoute(c, { id: "to-north-pinnacle", from: "primaryLandmarkAccess", to: "north-pinnacle", waypoints: routes.toPinnacle, purpose: "山頂の台地から北の尾根を尖峰へ", narrowIntent: "尾根は幅3マスを意図" })
    ],
    visualSelfQa: SELF_QA["fm23-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-04");
  return { c, scene, review, repair, routes, entry };
}

export function summitSource() {
  const { c, scene, review, entry } = designSummit();
  return toSource(c, {
    canonicalId: "FM23-04",
    id: "fm23-04",
    name: "高山山頂",
    description: "雲海に浮かぶ雪の山頂。幅3マスの雪稜と凍った池の肩を経て、螺旋の道で山頂の錐を登り、氷の尖塔のある頂に立つ。",
    tags: ["fixed-map-200", "fm-23", "nature", "summit", "snow", "cloud-sea"],
    visualScene: scene.id,
    audioScene: "fantasy-frost:audio-tundra-road",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
