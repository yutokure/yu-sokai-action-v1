// FM23-01 巨大滝 — a two-tier mega-waterfall seen from below, from its terrace and from its lip.
//
// The map is tall on purpose. You start in a green valley with only a glow of spray at the
// top of the screen; the stream leads north to a plunge pool and the foot of the LOWER fall,
// a curtain of white water thirty cells wide and eighteen tall that does not fit on any
// screen. A cliff path switch-backs up the east wall to the TERRACE, a shelf of wet rock and
// wading pools that sits in the roar between the two falls. From here the UPPER fall, a
// V-shaped notch of the river twenty-five cells wide, stands directly overhead: the Primary
// Landmark. A second cliff path climbs the west wall to the lip, where the river arrives from
// the north and you stand at the very edge of both drops.
// Reveal + Axis + Landmark Chain; vertical, wet, loud; sparse on the terrace, wooded below.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 100;
const lerp = (a, b, t) => a + (b - a) * t;

export function designWaterfall() {
  const c = new Canvas({ width: W, height: H, seed: 2301 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ terrain
  // the cliff: grey rock in horizontal strata, mossier toward the top and in the valley
  c.paint(() => true, (x, y) => {
    const band = Math.floor((y + c.noise(x, y, 9, 2) * 5) / 3) % 4;
    const m = c.noise(x + 30, y, 7, 2);
    if (y > 64 && m > 0.52) return "cliffMoss";
    return ["cliffGrey", "cliffGreyLight", "cliffGrey", "cliffGreyDark"][band];
  });

  // upper river and lip (the river is a wall; the lip is a rock platform on its west bank)
  c.paint((x, y) => y <= 11 && x >= 12 && x <= 52 && inEllipse(x, y, 32, 3, 22, 9), (x, y) => (c.noise(x, y, 4, 2) > 0.6 ? "riverBlue" : "riverDeep"));
  c.paint((x, y) => y <= 10 && Math.abs(x - 32) < 16 + (10 - y) * 0.3, (x, y) => (hash2(x, y, 3) > 0.9 ? "fallBlue" : "riverBlue"));

  // ---- tier 1: the upper fall, a V-shaped notch. Lip at y 10 (x 25..39), base at y 27 (x 17..47)
  const span1 = y => { const t = (y - 10) / 17; return [Math.round(lerp(25, 17, t) + Math.sin(y * 0.9) * 0.6), Math.round(lerp(39, 47, t) + Math.cos(y * 0.7) * 0.6)]; };
  const fallTone = (x, y, left, right, base) => {
    const edge = Math.min(x - left, right - x);
    const phase = Math.floor((y + hash2(x, 5, 11) * 14) / 8);
    const r = hash2(x, phase, 23);
    if (y >= base - 2) return r < 0.82 ? "fall" : "fallPale";                       // churning white at the foot
    if (edge < 2) return r < 0.5 ? "fallBlue" : "fallMid";                           // dark, glassy edges
    if (r < 0.3) return "fall";
    if (r < 0.58) return "fallPale";
    return r < 0.86 ? "fallBlue" : "fallMid";
  };
  for (let y = 10; y <= 27; y++) { const [l, r] = span1(y); for (let x = l; x <= r; x++) c.set(x, y, fallTone(x, y, l, r, 27)); }
  // the notch walls: pale wet rock framing the water
  for (let y = 10; y <= 27; y++) { const [l, r] = span1(y); for (let k = 1; k <= 2; k++) { c.set(l - k, y, "cliffGreyLight"); c.set(r + k, y, "cliffGreyLight"); } }

  // ---- the terrace: a shelf of wet rock, pools and braided streams, y 28..35
  const terrace = (x, y) => y >= 28 && y <= 35 && x >= 12 && x <= 52 && inEllipse(x, y, 32, 32, 22, 5.2);
  c.paint(terrace, (x, y) => (c.noise(x, y, 5, 2) > 0.55 ? "wetRockLight" : c.noise(x + 9, y, 4, 2) > 0.4 ? "wetRock" : "wetRockDark"));
  c.paint((x, y) => terrace(x, y) && y >= 31 && c.noise(x + 70, y, 3.4, 2) > 0.7, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "moss" : "mossDeep"));   // green islets on the wet shelf
  // wading pools and the streams that carry the upper fall's water to the lower lip
  c.paint((x, y) => terrace(x, y) && c.noise(x + 50, y, 3.6, 2) > 0.5, (x, y) => (c.noise(x, y, 2.4, 2) > 0.55 ? "shallowClear" : "shallow"));
  c.paint((x, y) => y >= 28 && y <= 29 && x >= 18 && x <= 46 && terrace(x, y), (x, y) => (hash2(x, y, 5) > 0.5 ? "shallowClear" : "shallowBlue"));
  // mist at the foot of the upper fall: still part of the water
  for (let x = 17; x <= 47; x++) if (c.get(x, 28) && !c.isWall(c.get(x, 28))) c.set(x, 28, hash2(x, 1, 6) > 0.5 ? "shallowClear" : "shallowBlue");

  // ---- tier 2: the lower fall. Lip at y 36 (x 18..46), base at y 53 (x 14..50). A rock buttress splits it.
  const span2 = y => { const t = (y - 36) / 17; return [Math.round(lerp(18, 14, t) + Math.sin(y * 0.8) * 0.7), Math.round(lerp(46, 50, t) + Math.cos(y * 0.6) * 0.7)]; };
  for (let y = 36; y <= 53; y++) { const [l, r] = span2(y); for (let x = l; x <= r; x++) c.set(x, y, fallTone(x, y, l, r, 53)); }
  for (let y = 36; y <= 53; y++) { const [l, r] = span2(y); for (let k = 1; k <= 2; k++) { c.set(l - k, y, "cliffGreyLight"); c.set(r + k, y, "cliffGreyLight"); } }
  // the buttress: a dark rock rib the water splits around, tapering as it falls
  for (let y = 37; y <= 51; y++) { const half = y < 42 ? 2 : y < 47 ? 1.5 : 1; for (let x = Math.round(32 - half); x <= Math.round(32 + half - 0.5); x++) c.set(x, y, y % 4 === 0 ? "cliffGreyDark" : "cliffGrey"); }
  c.set(32, 36, "cliffGreyDark"); c.set(31, 36, "cliffGrey"); c.set(33, 36, "cliffGrey");

  // ---- valley: green floor, y 66..98 (painted first: the pool and its shore overlap its head)
  const valleyL = y => Math.round(6 - (y - 62) * 0.05 + c.noise(0, y, 6, 2) * 4);
  const valleyR = y => Math.round(57 + (y - 62) * 0.05 - c.noise(9, y, 6, 2) * 4);
  c.paint((x, y) => y >= 64 && y <= 98 && x >= valleyL(y) && x <= valleyR(y), (x, y) => {
    const n = c.noise(x, y, 6, 3);
    return n > 0.62 ? "grassLight" : n > 0.38 ? "grass" : n > 0.22 ? "moss" : "mossDeep";
  });

  // ---- plunge pool: river-material water so the curtain flows into it without an outline
  const POOL = { cx: 32, cy: 60.5, rx: 18.5, ry: 8.6 };
  c.paint((x, y) => y >= 54 && inEllipse(x, y, POOL.cx, POOL.cy, POOL.rx, POOL.ry), (x, y) => { const d = Math.hypot((x + 0.5 - POOL.cx) / POOL.rx, (y + 0.5 - POOL.cy) / POOL.ry); return d > 0.78 ? "riverBlue" : d > 0.45 ? "riverDeep" : "fallMid"; });
  c.paint((x, y) => y >= 54 && y <= 57 && inEllipse(x, y, 32, 55, 15, 3.2), (x, y) => (hash2(x, y, 9) > 0.45 ? "fall" : "fallPale"));
  // shore: a ring of wading water and wet rock around the pool (passable)
  const isPool = on("riverBlue", "riverDeep", "fallMid", "fall", "fallPale", "fallBlue");
  c.paint((x, y) => y >= 56 && inEllipse(x, y, POOL.cx, POOL.cy, POOL.rx + 3.2, POOL.ry + 3) && !isPool(c.get(x, y)), (x, y) => (Math.hypot((x + 0.5 - POOL.cx) / (POOL.rx + 3.2), (y + 0.5 - POOL.cy) / (POOL.ry + 3)) > 0.86 ? "ledge" : "shallowClear"));

  // the stream leaves the pool at its south: wading depth all the way, braiding around gravel bars
  const stream = curve([[32, 67], [30, 72], [34, 78], [29, 84], [33, 90], [31, 97]], 14);
  c.stroke(stream, 3.1, "shallowClear", { jitter: 0.6, seed: 3 });
  c.stroke(stream, 1.6, "shallow", { jitter: 0.4, seed: 4 });
  c.paint((x, y) => y > 70 && y < 98 && c.get(x, y) !== tok("shallow") && c.get(x, y) !== tok("shallowClear") && Math.min(...stream.map(([sx, sy]) => Math.hypot(sx - x, sy - y))) < 5.6 && c.noise(x, y, 3, 2) > 0.5, "gravel");
  // the wet meadow where the valley meets the pool
  c.paint((x, y) => y >= 66 && y <= 74 && !c.isWall(c.get(x, y)) && !on("shallowClear", "shallow", "ledge")(c.get(x, y)) && c.noise(x, y, 4, 2) > 0.55, "bank");


  // ---- the east climb: a cliff path that switch-backs from the pool shore to the terrace's east end
  const eastPath = curve([[50, 66], [53, 62], [57, 59], [56, 54], [52, 51], [53, 47], [57, 44], [55, 40], [52, 37], [49, 34]], 12);
  c.stroke(eastPath, 1.55, "ledge", { jitter: 0.25, seed: 5 });
  // ---- the west climb: from the terrace's west end up to the lip, with a rest ledge half way
  const westPath = curve([[15, 31], [11, 28], [8, 24], [11, 20], [8, 16], [11, 12], [14, 9]], 12);
  c.stroke(westPath, 1.55, "ledge", { jitter: 0.25, seed: 6 });
  c.ellipse(9, 22, 3.4, 2.4, "ledgeLight");                // the rest ledge
  // the lip: a rock platform on the west bank of the river where it leaves
  c.paint((x, y) => x >= 10 && x <= 23 && y >= 5 && y <= 12 && inEllipse(x, y, 17, 8.5, 7.2, 4.2) && c.isWall(c.get(x, y)), (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "ledgeLight" : "ledge"));
  // the east shoulder: a small mossy ledge reached from the east path, looking at the lower fall
  c.ellipse(55, 47, 3.2, 2.2, "mossDeep");
  c.stroke([[53, 47], [55, 47]], 1.2, "mossDeep");

  c.seal("cliffGreyDeep");
  c.paintMissing("cliffGrey");

  // ================================================================ anchors and routes
  const entry = nearOn(c, 24, 84, ["grass", "grassLight"]);
  const shore = near(c, 47, 66), ledgeE = near(c, 55, 47), terraceE = near(c, 49, 34), foot = near(c, 31, 31);
  const terraceW = near(c, 16, 31), rest = near(c, 9, 22), lip = near(c, 17, 9);
  const view = near(c, 32, 71);   // the pool's south shore, in front of the lower fall
  const routes = {
    toPool: routeBetween(c, [entry.x, entry.y], [view.x, view.y], { wide: 3 }),
    toEast: routeBetween(c, [view.x, view.y], [shore.x, shore.y], { wide: 2 }),
    climbE: routeBetween(c, [shore.x, shore.y], [terraceE.x, terraceE.y], { wide: 1 }),
    cross: routeBetween(c, [terraceE.x, terraceE.y], [foot.x, foot.y], { wide: 2 }),
    toWest: routeBetween(c, [foot.x, foot.y], [terraceW.x, terraceW.y], { wide: 2 }),
    climbW: routeBetween(c, [terraceW.x, terraceW.y], [lip.x, lip.y], { wide: 1 }),
    shoulder: routeBetween(c, [shore.x, shore.y], [ledgeE.x, ledgeE.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, shore, ledgeE, terraceE, foot, terraceW, rest, lip, view]);

  // ================================================================ objects
  // the valley: a wet green wood, thicker to the west, an open meadow near the spawn
  const green = on("grass", "grassLight", "moss", "mossDeep", "bank");
  placeAll(c, [["willow", 21, 78], ["willowDeep", 40, 85], ["willow", 38, 70], ["broadleaf", 12, 92], ["broadleafLight", 18, 86], ["broadleafDeep", 10, 81], ["conifer", 14, 72], ["coniferDeep", 50, 90], ["broadleaf", 47, 79], ["conifer", 53, 73], ["coniferDeep", 9, 66]]);
  c.scatter(["broadleaf", "broadleafDeep", "conifer", "coniferDeep", "broadleafLight"], { region: (x, y) => y > 66 && y < 98 && (x < 26 || x > 40), count: 34, spacing: 3.2, allowOn: green });
  c.scatter(["boulderGrey", "boulderMoss", "rockGrey", "logMoss", "log"], { region: (x, y) => y > 66 && y < 98 && Math.abs(x - 32) < 14, count: 16, spacing: 3, allowOn: on("grass", "grassLight", "gravel", "moss", "bank") });
  // the shore of the pool: boulders thrown down by the fall
  c.scatter(["boulderGrey", "rockGrey", "boulderMoss"], { region: (x, y) => y >= 56 && y <= 68, count: 12, spacing: 3, allowOn: on("ledge", "bank", "grass", "moss", "gravel") });
  // the terrace: a few great boulders and one lone, wind-bent conifer; the rest is water and open rock
  placeAll(c, [["boulderGrey", 22, 31], ["boulderMoss", 42, 33], ["rockGrey", 38, 30], ["boulderGrey", 26, 34], ["coniferDeep", 14, 29]]);
  c.scatter(["rockGrey", "boulderMoss"], { region: (x, y) => y >= 28 && y <= 35, count: 5, spacing: 5, allowOn: on("ledge", "ledgeLight", "ledgeDark") });
  // the cliff tops and climb: stubborn conifers and mossy rocks on every shoulder of the path
  c.scatter(["conifer", "coniferDeep", "boulderMoss", "rockGrey"], { region: (x, y) => y >= 8 && y <= 66 && (x < 14 || x > 50), count: 14, spacing: 4, allowOn: on("ledge", "ledgeLight", "mossDeep") });
  placeAll(c, [["spireGrey", 6, 14], ["spireGrey", 58, 36], ["spireGrey", 60, 58]]);
  const repair = c.ensureConnected(() => "cliffGrey");

  // ================================================================ decoration
  // water's edge: reeds, cattails, foam; wet rock: moss, ferns, ivy
  c.scatterDeco(["reed", "cattail", "duckweed"], { region: (x, y) => y > 64 && y < 98, count: 22, spacing: 3, allowOn: on("shallowClear", "shallow", "bank", "gravel") });
  c.scatterDeco(["foam"], { region: (x, y) => (y >= 28 && y <= 35) || (y >= 55 && y <= 66), count: 40, spacing: 2.4, allowOn: on("shallowClear", "shallow", "shallowBlue") });
  c.scatterDeco(["mossPatch", "fern", "ivy", "lichen"], { region: (x, y) => y >= 26 && y <= 70, count: 46, spacing: 2.6, allowOn: on("ledge", "ledgeLight", "ledgeDark", "bank", "mossDeep") });
  c.scatterDeco(["fern", "tall", "tuft", "wildflower", "flower", "clover", "daisy", "berry"], { region: (x, y) => y > 66, count: 62, spacing: 2.4, allowOn: on("grass", "grassLight", "moss", "mossDeep") });
  c.scatterDeco(["pebbles", "seedling"], { region: (x, y) => y > 66, count: 16, spacing: 3, allowOn: on("gravel") });
  placeDecos(c, [["mossPatch", 31, 31], ["foam", 30, 30], ["foam", 33, 30]]);

  // ================================================================ lights
  c.light(32.5, 57.5, 14, "#d8f4ff", 0.3);                        // spray at the foot of the lower fall
  c.light(32.5, 44.5, 9, "#e8fbff", 0.16);
  c.light(32.5, 31.5, 14, "#e4f8ff", 0.28);                        // spray at the foot of the upper fall
  c.light(32.5, 16.5, 9, "#f0fdff", 0.16);
  c.light(32.5, 8.5, 12, "#fff0c8", 0.5);                          // sun on the river above the lip
  c.light(22.5, 31.5, 5, "#ffd0e8", 0.38);                         // a rainbow in the terrace spray
  c.light(41.5, 31.5, 5, "#fff0a8", 0.36);
  c.light(32.5, 78.5, 10, "#fff6d0", 0.4);                         // morning sun in the valley

  const scene = makeScene({
    id: "fm23-01-spray",
    name: "巨大滝 — 飛沫の朝",
    description: "A cold, bright morning in the spray: white falling water, blue-green mist hanging over the pools and warm sun on the river at the lip.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#3a6a7a", secondary: "#8ac4d4", accent: "#cdeaf8", emissive: "#e8fbff", surface: "#e4f2f4", leaf: "#4a9a58", light: "#f0fbff" },
    ambientColor: "#e8f4fa",
    ambientIntensity: 0.78,
    fog: { mode: "low-ground", color: "#dff3fb", opacity: 0.05, speed: 0.04, scale: 2.4 },
    grading: [{ type: "color-tint", color: "#bfe6f4", strength: 0.05 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.08, blur: 1.0 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["reveal", "axis", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "二段の巨大滝を、谷底・滝壺・中段のテラス・滝口の四つの高さから見上げ、見下ろす縦長の地形。谷の緑の森と小川から北へ進むと下段の滝（幅30マスの白い水の幕）が現れ、東の崖の九十九折りでテラスへ上ると、頭上に上段の滝がそびえる。西の崖を登った滝口では、川が二つの落差へ流れ込む縁に立てる。",
    primaryLandmark: { description: "上段の巨大な滝（V字の切れ込みから幅25マスの白い水が落ちる）と、その下で連なる下段の滝（幅30マス、岩の肋で二つに割れる）。テラスの中央から頭上に見上げる", cells: [[17, 10], [47, 27]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "谷の小川の西岸（開始地点）" },
      primaryLandmarkAccess: { ...foot, passableRequired: true, note: "テラスの中央、上段の滝の真下の水際" },
      exits: [],
      secondaryLandmarks: [{ id: "lower-fall-pool", ...view, note: "滝壺の南岸（下段の滝の正面）" }, { id: "east-shore", ...shore, note: "滝壺の東岸、崖の登り口" }, { id: "east-shoulder", ...ledgeE, note: "東の崖の苔の張り出し" }, { id: "terrace-east", ...terraceE, note: "テラスの東端" }, { id: "terrace-west", ...terraceW, note: "テラスの西端、西の崖の登り口" }, { id: "rest-ledge", ...rest, note: "西の崖の休憩の張り出し" }, { id: "lip", ...lip, note: "滝口の岩の台地（川の縁）" }],
      activityZones: [{ id: "terrace-pools", ...near(c, 28, 32) }],
      quietZones: [{ id: "lower-valley", ...near(c, 38, 94) }]
    },
    requiredConnections: [["entry", "lower-fall-pool"], ["lower-fall-pool", "east-shore"], ["east-shore", "terrace-east"], ["terrace-east", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "terrace-west"], ["terrace-west", "rest-ledge"], ["rest-ledge", "lip"], ["east-shore", "east-shoulder"]],
    protectedRoutes: [
      protectedRoute(c, { id: "valley-to-pool", from: "entry", to: "lower-fall-pool", waypoints: routes.toPool, purpose: "谷の小川に沿って滝壺の南岸へ", narrowIntent: "小川沿いは幅の変わる自然の道" }),
      protectedRoute(c, { id: "pool-to-east", from: "lower-fall-pool", to: "east-shore", waypoints: routes.toEast, purpose: "滝壺の岸を東へ", narrowIntent: "岸の細い箇所を意図" }),
      protectedRoute(c, { id: "east-climb", from: "east-shore", to: "terrace-east", waypoints: routes.climbE, purpose: "東の崖の九十九折りでテラスへ登る", narrowIntent: "崖の道は一マス幅の九十九折りを意図" }),
      protectedRoute(c, { id: "terrace-crossing", from: "terrace-east", to: "primaryLandmarkAccess", waypoints: routes.cross, purpose: "テラスを横切り上段の滝の真下へ", narrowIntent: "浅い流れの間の道を意図" }),
      protectedRoute(c, { id: "terrace-to-west", from: "primaryLandmarkAccess", to: "terrace-west", waypoints: routes.toWest, purpose: "テラスの西端へ", narrowIntent: "浅い流れの間の道を意図" }),
      protectedRoute(c, { id: "west-climb", from: "terrace-west", to: "lip", waypoints: routes.climbW, purpose: "西の崖を登って滝口へ", narrowIntent: "崖の道は一マス幅を意図" }),
      protectedRoute(c, { id: "east-shoulder", from: "east-shore", to: "east-shoulder", waypoints: routes.shoulder, purpose: "東の崖の途中の張り出しへ", narrowIntent: "崖の道は一マス幅を意図" })
    ],
    visualSelfQa: SELF_QA["fm23-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-01");
  return { c, scene, review, repair, routes, entry };
}

export function waterfallSource() {
  const { c, scene, review, entry } = designWaterfall();
  return toSource(c, {
    canonicalId: "FM23-01",
    id: "fm23-01",
    name: "巨大滝",
    description: "二段の巨大な滝。谷の森と小川、滝壺、東の崖の九十九折り、二つの滝に挟まれたテラス、滝口の縁を縦に辿る。",
    tags: ["fixed-map-200", "fm-23", "nature", "waterfall", "cliff", "terrace"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-spirit-river-valley",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
