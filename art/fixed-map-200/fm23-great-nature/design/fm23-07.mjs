// FM23-07 巨大湖 — a lake so large that its far shore is only mountains, and an island in the middle of it.
//
// The widest and bluest map of the pack. Most of the map is water you cannot enter: a lake
// seventy cells across whose colour deepens from a pale turquoise rim through blue to a nearly
// black centre, with a glittering track of morning sun running to it from the north-east. Its
// north shore is the foot of a range of snow peaks; the other shores are land that changes as
// you walk round it: a forest edge in the east where the hero starts (the lake opens to the
// west), a pale beach in the south, reed beds and bog with willows in the west, a rock foot to
// the north-west and a stream mouth in the north-east. A SHORE ROAD circles the lake but is
// broken at the mountains. In the middle of the water lies MIRROR ISLE — a rock needle with
// two pines on a pale beach — and the only way to it is a SANDBAR: a wading path of shallow
// water, three cells wide and thirty long, that wanders out across the lake from the south shore.
// Ring + Landmark + Organic; low density, a great deal of open water, bright and calm.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 92, H = 72;
const LX = 46, LY = 38, LRX = 32, LRY = 22;                                       // the lake
const IX = 46, IY = 36;                                                           // Mirror Isle

const rad = deg => (deg * Math.PI) / 180;
const shoreAt = (deg, k) => [LX + Math.cos(rad(deg)) * LRX * k, LY + Math.sin(rad(deg)) * LRY * k];

export function designLake() {
  const c = new Canvas({ width: W, height: H, seed: 2307 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };
  const u = (x, y) => Math.hypot((x + 0.5 - LX) / LRX, (y + 0.5 - LY) / LRY);
  const wobble = (x, y) => (c.noise(x, y, 8, 2) - 0.5) * 0.2;
  const angle = (x, y) => { const a = (Math.atan2((y + 0.5 - LY) / LRY, (x + 0.5 - LX) / LRX) * 180) / Math.PI; return a < 0 ? a + 360 : a; };

  // ================================================================ everything outside the shore is forest and hill
  c.paint(() => true, (x, y) => { const n = c.noise(x, y, 6, 3); return n > 0.6 ? "canopyLight" : n > 0.34 ? "canopy" : "canopyDeep"; });

  // ================================================================ the mountains on the north shore
  const ridge = x => 6.5 + 4.2 * Math.sin(x / 6.2 + 0.6) + 2.4 * Math.sin(x / 2.9) + (c.noise(x, 2, 7, 2) - 0.5) * 3;
  for (let x = 0; x < W; x++) {
    const top = ridge(x);
    for (let y = 0; y < 16; y++) {
      if (y < top) c.set(x, y, y < 2 ? "skyBlue" : "skyPale");
      else if (y < top + 2.6) c.set(x, y, "snowWall");
      else if (y < top + 4.4) c.set(x, y, c.noise(x, y, 3, 2) > 0.5 ? "snowWallBlue" : "cliffGreyLight");
      else if (y < 11.5) c.set(x, y, c.noise(x, y, 4, 2) > 0.5 ? "cliffGrey" : "cliffGreyDark");
      else c.set(x, y, c.noise(x, y, 3, 2) > 0.5 ? "hillBlue" : "hillFar");
    }
  }

  // ================================================================ the land that rings the lake: one biome per shore
  c.paint((x, y) => y >= 15 && u(x, y) < 1.42 + wobble(x, y) * 0.8, (x, y) => {
    const a = angle(x, y), n = c.noise(x, y, 4, 3), r = u(x, y);
    if (a > 38 && a < 148) return r > 1.28 ? (n > 0.5 ? "grassLight" : "grass") : n > 0.7 ? "gravel" : n > 0.3 ? "sandPale" : "sand";                         // south: a pale beach
    if (a >= 148 && a < 214) return n > 0.68 ? "mossWet" : n > 0.44 ? "bank" : n > 0.28 ? "mud" : "shallowMurk";                                       // west: reeds and bog
    if (a >= 214 && a < 258) return n > 0.6 ? "ledge" : n > 0.34 ? "rock" : "gravel";                                                                    // north-west: a rock foot
    if (a >= 258 && a < 295) return n > 0.5 ? "mossDeep" : "rock";                                                                                       // north: the foot of the peaks
    return n > 0.64 ? "grassBright" : n > 0.4 ? "grass" : n > 0.22 ? "moss" : "mossDeep";                                                                // east: forest edge
  });
  // the foot of the peaks is wall right down to the water on the north shore
  c.paint((x, y) => y < 17 + (c.noise(x, y, 5, 2) - 0.5) * 2.4 && u(x, y) < 1.5, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "cliffGreyDark" : "cliffGrey"));

  // ================================================================ the lake: a shallow rim, then four depths and a track of sun glitter
  c.paint((x, y) => u(x, y) < 1 + wobble(x, y), (x, y) => {
    const r = u(x, y) / (1 + wobble(x, y)), n = c.noise(x, y, 3, 2);
    if (r > 0.94) return n > 0.5 ? "shallowClear" : "shallow";                                                                                           // the rim: wading depth
    if (r > 0.86) return n > 0.5 ? "deepGlint" : "deepSky";
    if (r > 0.64) return n > 0.55 ? "deepSky" : "deep";
    if (r > 0.34) return n > 0.5 ? "deep" : "deeper";
    return n > 0.5 ? "deeper" : "deepest";
  });
  // the glitter of the morning sun: a track of bright cells running from the north-east to the middle of the lake
  c.paint((x, y) => { const along = (x - 46) * 0.62 - (y - 38) * 0.78; return u(x, y) < 0.86 && along > 0 && along < 26 && Math.abs((x - 46) * 0.78 + (y - 38) * 0.62 - 6) < 7 - along * 0.18 && c.noise(x, y, 1.6, 2) > 0.58; }, "deepGlint");

  // ================================================================ Mirror Isle and the sandbar
  c.paint((x, y) => inEllipse(x, y, IX, IY + 3, 8.2, 5.2), (x, y) => (Math.hypot((x + 0.5 - IX) / 8.2, (y + 0.5 - IY - 3) / 5.2) > 0.72 ? "sandPale" : c.noise(x, y, 2.4, 2) > 0.5 ? "gravel" : "rockLight"));
  c.paint((x, y) => inEllipse(x, y, IX, IY + 3, 9.6, 6.4) && c.get(x, y) !== tok("sandPale") && c.get(x, y) !== tok("gravel") && c.get(x, y) !== tok("rockLight"), (x, y) => (hash2(x, y, 3) > 0.45 ? "shallowClear" : "shallow"));
  // the needle: a tall rock in the middle of the isle, lit on its east face
  c.paint((x, y) => Math.hypot((x + 0.5 - IX) / 2.7, (y + 0.5 - IY + 1.5) / 4.4) <= 1, (x, y) => (x >= IX + 1 ? "cliffGreyLight" : x >= IX - 1 ? "cliffGrey" : "cliffGreyDark"));
  c.rect(IX - 1, IY - 6, IX + 1, IY - 6, "snowWall"); c.set(IX, IY - 7, "snowWall");
  // the sandbar: shallow water over pale sand, a wading path winding out from the south shore
  const bar = curve([[46, 62], [43, 57], [49, 52], [43, 47], [47, 43], [IX, IY + 5]], 12);
  c.stroke(bar, 1.65, (x, y) => (c.noise(x, y, 2.2, 2) > 0.5 ? "shallowClear" : "shallow"), { jitter: 0.35, seed: 6 });
  c.stroke(bar, 0.7, "sandWet", { jitter: 0.25, seed: 7 });

  // ================================================================ the shore road: a trail round the lake, broken at the mountains
  const road = [];
  for (let a = 236; a >= -34; a -= 4) road.push(shoreAt(a, 1.16 + (c.noise(a, 4, 7, 2) - 0.5) * 0.08));
  c.stroke(curve(road, 6), 1.55, (x, y) => (c.noise(x, y, 2.4, 2) > 0.45 ? "trail" : "trailPale"), { jitter: 0.35, seed: 8 });
  // the stream mouth in the north-east: a small notch of green and a thread of water from the peaks
  c.stroke(curve([[80, 8], [79, 12], [78, 16], [77, 20]], 8), 1.2, "shallowClear", { jitter: 0.2, seed: 9 });
  c.stroke(curve([[80, 6], [80, 9]], 4), 1.3, (x, y) => (hash2(x, y, 2) > 0.4 ? "fall" : "fallPale"), { seed: 10 });
  c.ellipse(78, 19, 5, 3.4, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "bank" : "grass"));
  c.ellipse(46, 66, 11, 3.8, (x, y) => (c.noise(x, y, 2.5, 2) > 0.5 ? "sandPale" : "sand"));

  c.seal("canopyDark");
  c.rect(0, 70, W - 1, 71, "canopyDark");

  // ================================================================ anchors and routes
  const entry = nearOn(c, ...shoreAt(2, 1.17).map(Math.round), ["grass", "grassBright", "moss", "mossDeep", "trail", "trailPale"]);
  const beach = near(c, 34, 62), bar0 = near(c, 46, 61), bend = near(c, 44, 52), isle = near(c, IX, IY + 6);
  const reeds = near(c, ...shoreAt(172, 1.17).map(Math.round)), foot = near(c, ...shoreAt(226, 1.16).map(Math.round)), cove = near(c, 78, 20);
  const routes = {
    toBar: routeBetween(c, [entry.x, entry.y], [bar0.x, bar0.y], { wide: 3 }),
    onBar: routeBetween(c, [bar0.x, bar0.y], [bend.x, bend.y], { wide: 1 }),
    toIsle: routeBetween(c, [bend.x, bend.y], [isle.x, isle.y], { wide: 1 }),
    toBeach: routeBetween(c, [bar0.x, bar0.y], [beach.x, beach.y], { wide: 3 }),
    toReeds: routeBetween(c, [beach.x, beach.y], [reeds.x, reeds.y], { wide: 2 }),
    toFoot: routeBetween(c, [reeds.x, reeds.y], [foot.x, foot.y], { wide: 2 }),
    toCove: routeBetween(c, [entry.x, entry.y], [cove.x, cove.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, beach, bar0, bend, isle, reeds, foot, cove]);

  // ================================================================ objects
  const dry = on("sand", "sandPale", "gravel", "grass", "grassLight", "grassBright", "moss", "mossDeep", "bank", "rock", "ledge", "mossWet");
  // the isle: two old pines and driftwood on the beach, a few stones round the needle
  placeNear(c, [["coniferDeep", IX - 6, IY + 2], ["conifer", IX + 6, IY + 2], ["coniferDeep", IX - 4, IY + 5], ["driftwood", IX + 4, IY + 6], ["boulderGrey", IX + 2, IY + 7], ["rockGrey", IX - 8, IY + 4]], 2);
  placeNear(c, [["spireGrey", IX - 1, IY - 1]], 1);
  // the south beach: driftwood, stones, one great shell
  c.scatter(["driftwood", "rockSea", "boulderGrey", "logPale"], { region: (x, y) => y > 58, count: 10, spacing: 5, allowOn: on("sand", "sandPale", "gravel") });
  placeNear(c, [["driftwood", 36, 63], ["rockSea", 58, 64]], 2);
  // the west: willows and cypress in the bog, nothing on the road
  c.scatter(["willow", "willowDeep", "cypress", "mangrove"], { region: (x, y) => angle(x, y) > 150 && angle(x, y) < 212 && u(x, y) > 1.1, count: 14, spacing: 5, allowOn: on("bank", "mossWet", "mud", "moss") });
  // the north-west rock foot: boulders and spires fallen from the peaks
  c.scatter(["boulderGrey", "boulderMoss", "rockGrey", "spireGrey"], { region: (x, y) => angle(x, y) >= 214 && angle(x, y) < 262 && u(x, y) > 1.06, count: 10, spacing: 4, allowOn: on("rock", "ledge", "gravel", "mossDeep") });
  // the east: a forest that stops at the road, conifers and broadleaf trees
  c.scatter(["conifer", "coniferDeep", "broadleaf", "broadleafLight", "broadleafDeep"], { region: (x, y) => (angle(x, y) >= 298 || angle(x, y) < 38) && u(x, y) > 1.2, count: 26, spacing: 4.2, allowOn: on("grass", "grassBright", "moss", "mossDeep") });
  c.scatter(["conifer", "broadleafLight", "boulderMoss"], { region: (x, y) => angle(x, y) > 38 && angle(x, y) < 148 && u(x, y) > 1.3, count: 10, spacing: 5, allowOn: on("grass", "grassLight") });
  const repair = c.ensureConnected(() => "canopyDark");

  // ================================================================ decoration
  c.scatterDeco(["reed", "cattail", "duckweed", "lilyPad", "waterLily", "lotus", "mudBubbles"], { region: (x, y) => angle(x, y) >= 148 && angle(x, y) < 214, count: 54, spacing: 2.2, allowOn: on("shallowMurk", "mud", "bank", "shallow", "shallowClear", "mossWet") });
  c.scatterDeco(["foam", "seashell", "beachGrass", "pebbles", "reed", "feather"], { region: (x, y) => angle(x, y) > 38 && angle(x, y) < 148 && u(x, y) < 1.3, count: 52, spacing: 2.3, allowOn: on("sand", "sandPale", "gravel", "shallowClear", "shallow") });
  c.scatterDeco(["foam", "seashell", "pebbles", "beachGrass", "feather"], { region: (x, y) => Math.hypot(x - IX, y - IY - 3) < 10, count: 14, spacing: 2.4, allowOn: on("sandPale", "gravel", "shallowClear", "shallow", "rockLight") });
  c.scatterDeco(["tuft", "tall", "fern", "wildflower", "flower", "clover", "berry", "mossPatch"], { region: (x, y) => angle(x, y) >= 298 || angle(x, y) < 38, count: 60, spacing: 2.3, allowOn: on("grass", "grassBright", "moss", "mossDeep") });
  c.scatterDeco(["pebbles", "lichen", "mossPatch", "fern"], { region: (x, y) => angle(x, y) >= 214 && angle(x, y) < 262, count: 30, spacing: 2.4, allowOn: on("rock", "ledge", "gravel", "mossDeep") });
  c.scatterDeco(["reed", "cattail", "fern", "flower"], { region: (x, y) => Math.hypot(x - 78, y - 19) < 6, count: 10, spacing: 2, allowOn: on("bank", "grass", "shallowClear") });

  // ================================================================ lights
  c.light(58.5, 30.5, 16, "#fff0c0", 0.3);                                  // the sun track on the water
  c.light(IX + 0.5, IY + 0.5, 9, "#fff4d8", 0.34);                          // Mirror Isle
  c.light(52.5, 34.5, 5, "#ffffff", 0.34); c.light(64.5, 27.5, 5, "#ffffff", 0.3);
  c.light(46.5, 66.5, 11, "#fff0d0", 0.3);                                  // the south beach
  c.light(entry.x + 0.5, entry.y + 0.5, 10, "#fff4d8", 0.28);              // the start, on the forest edge
  c.light(34.5, 28.5, 8, "#c8f0ff", 0.22);                                  // cool light far out on the water
  c.light(78.5, 18.5, 7, "#e0f8ff", 0.36);                                  // the stream mouth

  const scene = makeScene({
    id: "fm23-07-morning-lake",
    name: "巨大湖 — 朝の湖面",
    description: "A still morning on a lake of four blues: a track of sun glitter, a thin mist on the water, snow peaks on the far shore.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#2e5e84", secondary: "#8ac4e0", accent: "#fff0c0", emissive: "#ffffff", surface: "#dceaf0", leaf: "#4a9a58", light: "#fff6e0" },
    ambientColor: "#e4f0f8",
    ambientIntensity: 0.86,
    fog: { mode: "drifting-bands", color: "#f2fbff", opacity: 0.1, speed: 0.03, scale: 3 },
    grading: [{ type: "color-tint", color: "#c8e8f8", strength: 0.05 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.1, blur: 1.0 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["ring", "organic", "landmark-chain"],
    densityClass: "low",
    themeStatement: "幅70マスの湖。縁は浅く青緑、沖へ向けて深い青から黒に近い中心へ色が深まり、北東から朝日の反射の帯が湖心へ走る。北岸は雪山の麓、南は薄い色の砂浜、西は葦と沼と柳、北西は岩場、東は森（開始地点）、北東は沢の注ぎ口と、岸ごとに土地が変わり、岸辺の道が山で途切れつつ湖を巡る。湖の中央の鏡の島へは、南岸から湖面を曲がって延びる幅3マスの浅い砂州を歩いて渡る。",
    primaryLandmark: { description: "湖の中央に浮かぶ鏡の島：二本の古い松と砂浜、中央にそびえる岩の針。南岸から曲がりくねる砂州だけが島へ通じ、周囲は深い青の水面", cells: [[IX - 9, IY - 8], [IX + 9, IY + 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "東岸の森の縁（開始地点）、湖は西に開ける" },
      primaryLandmarkAccess: { ...isle, passableRequired: true, note: "鏡の島の南の浜、砂州の終点" },
      exits: [],
      secondaryLandmarks: [{ id: "south-beach", ...beach, note: "南西の砂浜と大きな貝" }, { id: "sandbar", ...bar0, note: "砂州の入口" }, { id: "sandbar-bend", ...bend, note: "砂州の曲がり、湖の真ん中" }, { id: "reed-beds", ...reeds, note: "西の葦の沼と柳" }, { id: "rock-foot", ...foot, note: "北西の岩場、道の北の終点" }, { id: "stream-mouth", ...cove, note: "北東の沢の注ぎ口、小さな滝を望む" }],
      activityZones: [{ id: "isle-beach", ...near(c, IX - 3, IY + 6) }],
      quietZones: [{ id: "east-shore", ...near(c, ...shoreAt(332, 1.17).map(Math.round)) }]
    },
    requiredConnections: [["entry", "sandbar"], ["sandbar", "sandbar-bend"], ["sandbar-bend", "primaryLandmarkAccess"], ["sandbar", "south-beach"], ["south-beach", "reed-beds"], ["reed-beds", "rock-foot"], ["entry", "stream-mouth"]],
    protectedRoutes: [
      protectedRoute(c, { id: "shore-to-sandbar", from: "entry", to: "sandbar", waypoints: routes.toBar, purpose: "東岸の森の縁から岸辺の道を南へ回り、砂州の入口へ" }),
      protectedRoute(c, { id: "sandbar-walk", from: "sandbar", to: "sandbar-bend", waypoints: routes.onBar, purpose: "砂州を湖の真ん中の曲がりへ", narrowIntent: "砂州は幅3マス前後を意図" }),
      protectedRoute(c, { id: "sandbar-to-isle", from: "sandbar-bend", to: "primaryLandmarkAccess", waypoints: routes.toIsle, purpose: "砂州を渡りきって鏡の島の浜へ", narrowIntent: "砂州は幅3マス前後を意図" }),
      protectedRoute(c, { id: "shore-west", from: "sandbar", to: "south-beach", waypoints: routes.toBeach, purpose: "砂州の入口から岸辺の道を西の浜へ" }),
      protectedRoute(c, { id: "shore-reeds", from: "south-beach", to: "reed-beds", waypoints: routes.toReeds, purpose: "岸辺の道を西の葦の沼へ", narrowIntent: "岸辺の道は幅の変わる自然の道" }),
      protectedRoute(c, { id: "shore-rock-foot", from: "reed-beds", to: "rock-foot", waypoints: routes.toFoot, purpose: "岸辺の道を北西の岩場へ", narrowIntent: "岸辺の道は幅の変わる自然の道" }),
      protectedRoute(c, { id: "shore-stream", from: "entry", to: "stream-mouth", waypoints: routes.toCove, purpose: "岸辺の道を北東の沢の注ぎ口へ", narrowIntent: "岸辺の道は幅の変わる自然の道" })
    ],
    visualSelfQa: SELF_QA["fm23-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-07");
  return { c, scene, review, repair, routes, entry };
}

export function lakeSource() {
  const { c, scene, review, entry } = designLake();
  return toSource(c, {
    canonicalId: "FM23-07",
    id: "fm23-07",
    name: "巨大湖",
    description: "幅70マスの巨大湖。東岸の森の縁から岸辺の道を南へ回り、湖面を曲がって延びる砂州を渡って中央の鏡の島へ。岸辺の道は葦の沼、岩場、森を巡って雪山の麓で途切れる。",
    tags: ["fixed-map-200", "fm-23", "nature", "lake", "island", "sandbar"],
    visualScene: scene.id,
    audioScene: "fantasy-tidemire:audio-lagoon-canals",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
