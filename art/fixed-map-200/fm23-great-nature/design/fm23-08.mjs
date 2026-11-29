// FM23-08 湿原 — a drowned plain of islets and channels in a pale fog, and a mangrove that walks.
//
// The most broken and the quietest of the closed-in maps: no line is straight and no place
// is dry for long. The ground is a mosaic of tussock islands, bright mirror pools that hold
// the sky, dark channels that cannot be crossed and shoals where the water is only ankle
// deep. The hero starts on a bank at the south, and can only go where wading fords
// (three cells of tea-brown shallows) join one islet to the next: a reed islet, a pond of giant
// lily pads, a heron bank, a hollow where marsh lights gather. At the centre stands the
// GREAT MANGROVE, a tree on stilts — a crown of leaves above a trunk, a fan of arched roots
// with water running between them like pillars — and the path goes in among the roots. Fog
// lies on everything and the marsh lights (the only light that is not grey) bob over the pools.
// Fragmented + Organic + Landmark Chain; medium density with a great deal of water.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 62;
const GX = 32;                                                                  // the great mangrove's trunk column

export function designWetland() {
  const c = new Canvas({ width: W, height: H, seed: 2308 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };
  const field = (x, y) => c.noise(x * 1.0, y * 1.1, 8.5, 3);

  // ================================================================ the matrix: land, shoals, channels, mirror pools
  c.paint(() => true, (x, y) => {
    const f = field(x, y), n = c.noise(x + 40, y, 3, 2);
    if (f > 0.8) return "grassDeep";
    if (f > 0.7) return n > 0.5 ? "moss" : "mossDeep";
    if (f > 0.62) return n > 0.55 ? "mossWet" : n > 0.28 ? "bank" : "mud";
    if (f > 0.57) return n > 0.5 ? "bank" : "mudGreen";
    if (f > 0.52) return n > 0.5 ? "shallowMurk" : "shallowTea";                    // the shoal around every islet
    if (f > 0.4) return n > 0.78 ? "deepMurk" : n > 0.38 ? "swampWall" : "swampWallDark";
    return n > 0.5 ? "deepGlint" : "deepSky";                                         // mirror pools: the water that holds the sky
  });
  // dense reed beds as a barrier along some channel banks
  c.paint((x, y) => field(x, y) > 0.4 && field(x, y) < 0.5 && c.noise(x + 90, y, 4, 2) > 0.62, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "reedWall" : "reedWallDeep"));

  // ================================================================ the islets that matter, and the fords between them
  const islet = (cx, cy, rx, ry, floor) => c.paint((x, y) => inEllipse(x, y, cx, cy, rx + (c.noise(x, y, 3, 2) - 0.5) * 2.2, ry + (c.noise(y, x, 3, 2) - 0.5) * 2.2), floor);
  const mossy = (x, y) => (c.noise(x, y, 3, 2) > 0.55 ? "moss" : c.noise(x, y, 2.4, 2) > 0.4 ? "mossWet" : "bank");
  const S = { x: 32, y: 56 }, REED = { x: 15, y: 47 }, LILY = { x: 46, y: 45 }, HERON = { x: 20, y: 31 }, WISP = { x: 50, y: 28 }, MANG = { x: GX, y: 28 };
  islet(S.x, S.y, 9, 3.6, mossy);
  islet(REED.x, REED.y, 6.5, 4.2, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "bank" : "mud"));
  islet(LILY.x, LILY.y, 9, 6, (x, y) => (c.noise(x, y, 2.6, 2) > 0.42 ? "shallowMurk" : "shallowTea"));            // a pond: wading water, the lily field
  islet(HERON.x, HERON.y, 7, 4.6, mossy);
  islet(WISP.x, WISP.y, 6.4, 5, (x, y) => (c.noise(x, y, 2.6, 2) > 0.5 ? "mudGreen" : "mossWet"));
  // the pool under the great mangrove: clear, pale wading water, so that the dark roots stand out against it
  c.paint((x, y) => inEllipse(x, y, GX, 26.5, 16.5 + (c.noise(x, y, 3, 2) - 0.5) * 2, 6.6 + (c.noise(y, x, 3, 2) - 0.5) * 1.6), (x, y) => (c.noise(x, y, 2.6, 2) > 0.34 ? "shallowClear" : "shallow"));
  const ford = (points, seed) => c.stroke(curve(points, 10), 1.5, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "shallowMurk" : "shallowTea"), { jitter: 0.35, seed });
  ford([[32, 56], [34, 52], [40, 49], [46, 45]], 1);                      // start -> lily pond
  ford([[32, 56], [26, 52], [20, 49], [15, 47]], 2);                      // start -> reed islet
  ford([[46, 45], [44, 40], [38, 35], [33, 33]], 3);                      // lily pond -> the mangrove's front
  ford([[15, 47], [16, 41], [18, 36], [20, 31]], 4);                      // reed islet -> heron bank
  ford([[20, 31], [26, 31], [30, 31]], 5);                                // heron bank -> mangrove
  ford([[40, 33], [46, 31], [50, 28]], 6);                                // mangrove -> wisp hollow

  // ================================================================ the Great Mangrove: crown, trunk, stilt roots
  // crown: a big lit disc of leaves; trunk: a thick column in three tones; roots: eight thick arched stilts that
  // leave the trunk's flanks and walk out into the pool, each pair parting a little more, the water running between them
  c.paint((x, y) => inEllipse(x, y, GX, 12.6, 13.6, 5.8), (x, y) => {
    const dx = (x + 0.5 - GX) / 13.6, dy = (y + 0.5 - 12.6) / 5.8, light = dx * 0.4 - dy * 0.7 + (c.noise(x, y, 2.6, 3) - 0.5) * 0.8;
    return light > 0.62 ? "canopyBright" : light > 0.2 ? "canopyLight" : light > -0.25 ? "canopy" : light > -0.6 ? "canopyDeep" : "canopyDark";
  });
  const spokes = [[14, 9.5], [38, 10.5], [62, 11.5], [84, 11]];                         // [angle from straight down (deg), length]
  for (const side of [-1, 1]) {
    for (const [j, [deg, len]] of spokes.entries()) {
      const th = deg * Math.PI / 180, sx = GX + side * 2, sy = 21.5;
      const ex = sx + side * Math.sin(th) * len, ey = sy + Math.cos(th) * len, bow = 1.1;
      const tone = side < 0 ? (j % 2 ? "bark" : "barkDark") : (j % 2 ? "barkLight" : "bark");
      c.stroke(curve([[sx, sy], [(sx + ex) / 2 + side * bow * Math.cos(th), (sy + ey) / 2 - bow * Math.sin(th)], [ex, ey]], 10), 1.0, tone, { jitter: 0.05, seed: 80 + j + (side + 1) * 5 });
    }
  }
  for (let y = 16; y <= 22; y++) for (let x = GX - 2; x <= GX + 2; x++) c.set(x, y, x <= GX - 1 ? "barkDark" : x === GX ? "bark" : "barkLight");   // the trunk
  c.set(GX - 3, 22, "barkDark"); c.set(GX + 3, 22, "barkLight"); c.set(GX - 3, 21, "barkDark"); c.set(GX + 3, 21, "barkLight");                   // buttress flare

  c.seal("swampWallDark");

  // ================================================================ anchors and routes
  const entry = nearOn(c, S.x, S.y, ["moss", "mossWet", "bank"]);
  const reed = near(c, REED.x, REED.y), lily = near(c, LILY.x, LILY.y), heron = near(c, HERON.x, HERON.y), wisp = near(c, WISP.x, WISP.y), front = near(c, GX, 31);
  const inside = near(c, GX, 23);
  const routes = {
    toReed: routeBetween(c, [entry.x, entry.y], [reed.x, reed.y], { wide: 1 }),
    toLily: routeBetween(c, [entry.x, entry.y], [lily.x, lily.y], { wide: 1 }),
    toFront: routeBetween(c, [lily.x, lily.y], [front.x, front.y], { wide: 1 }),
    inRoots: routeBetween(c, [front.x, front.y], [inside.x, inside.y], { wide: 1 }),
    toHeron: routeBetween(c, [reed.x, reed.y], [heron.x, heron.y], { wide: 1 }),
    toWisp: routeBetween(c, [front.x, front.y], [wisp.x, wisp.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, reed, lily, heron, wisp, front, inside]);

  // ================================================================ objects
  const isle = on("moss", "mossDeep", "mossWet", "bank", "mud", "mudGreen", "grassDeep", "shallowMurk", "shallowTea");
  // the lily pond: giant pads and flowers on the shallows, left open along the ford
  placeNear(c, [["lily", 42, 42], ["lilyWhite", 48, 43], ["lily", 44, 48], ["lilyWhite", 50, 47], ["lily", 40, 46]], 2);
  // islet trees and driftwood: mangroves, cypress, a dead one or two
  placeNear(c, [["mangrove", 12, 45], ["mangroveDead", 17, 50], ["cypress", 22, 47], ["mangrove", 17, 29], ["cypress", 24, 33], ["mangroveDead", 52, 31], ["cypress", 48, 25], ["mangrove", 53, 26], ["logMoss", 21, 29], ["stumpDead", 49, 30]], 3);
  placeNear(c, [["mangrove", 26, 55], ["cypress", 38, 57], ["driftwood", 30, 54], ["logMoss", 36, 55]], 2);
  c.scatter(["mangrove", "mangroveDead", "cypress", "logMoss", "rockSea", "driftwood"], { region: () => true, count: 14, spacing: 5.5, allowOn: on("moss", "mossDeep", "mossWet", "bank", "grassDeep") });
  const repair = c.ensureConnected(() => "swampWall");

  // ================================================================ decoration: water plants, bubbles, and the lights of the marsh
  c.scatterDeco(["reed", "cattail", "duckweed", "mangroveShoot", "mudBubbles"], { region: (x, y) => !inEllipse(x, y, GX, 26, 16, 7.5), count: 110, spacing: 2.1, allowOn: on("bank", "mud", "mudGreen", "mossWet", "shallowMurk", "shallowTea") });
  c.scatterDeco(["lilyPad", "lotus", "waterLily", "duckweed"], { region: (x, y) => Math.hypot(x - LILY.x, y - LILY.y) < 11, count: 34, spacing: 1.9, allowOn: on("shallowMurk", "shallowTea") });
  c.scatterDeco(["fern", "mossPatch", "tall", "tuft", "shroom", "ivy"], { region: () => true, count: 60, spacing: 2.4, allowOn: on("moss", "mossDeep", "grassDeep", "mossWet") });
  c.scatterDeco(["wisp"], { region: (x, y) => Math.hypot(x - WISP.x, y - WISP.y) < 7, count: 9, spacing: 2.2, allowOn: on("mudGreen", "mossWet", "shallowMurk", "shallowTea") });
  c.scatterDeco(["wisp"], { region: (x, y) => Math.hypot(x - GX, y - 27) < 14, count: 3, spacing: 4, allowOn: on("shallowMurk", "shallowTea", "mossWet") });
  placeDecos(c, [["duckweed", GX - 1, 27], ["duckweed", GX + 1, 28]]);

  // ================================================================ lights: only the marsh lights are not grey
  for (const [x, y] of [[48.5, 27.5], [52.5, 30.5], [51.5, 25.5], [GX - 9 + 0.5, 30.5], [GX + 10 + 0.5, 29.5], [20.5, 30.5]]) c.light(x, y, 4.5, "#9affd0", 0.5, { flicker: 0.14 });
  c.light(GX + 0.5, 24.5, 11, "#fff2d8", 0.5);                              // the grove under the great mangrove
  c.light(LILY.x + 0.5, LILY.y + 0.5, 9, "#ffd8f0", 0.28);                   // the lily pond catches a pink dawn
  c.light(S.x + 0.5, S.y + 0.5, 9, "#e8f4d8", 0.3);
  c.light(15.5, 47.5, 6, "#d0f0e0", 0.26);

  const scene = makeScene({
    id: "fm23-08-marsh-fog",
    name: "湿原 — 霧と鬼火",
    description: "Pale morning fog over tea-brown water and sky-bright pools, the only warm colour a pink flush on the lilies, and cold green marsh lights over the pools.",
    theme: "core:scene-wetland-fungal",
    palette: { ...BASE_PALETTE, base: "#34503e", secondary: "#8ab09a", accent: "#9affd0", emissive: "#d8ffe8", surface: "#cfe0d0", leaf: "#4a8a5a", light: "#e8f8e8" },
    ambientColor: "#c4d8cc",
    ambientIntensity: 0.62,
    fog: { mode: "layered-noise", color: "#d4e4dc", opacity: 0.13, speed: 0.04, scale: 2.2 },
    grading: [{ type: "color-tint", color: "#a8d4c0", strength: 0.07 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.1, blur: 1.1 }, { type: "vignette", strength: 0.42 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "organic", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "霧に沈む湿原。まっすぐな線はひとつもなく、草の島、空を映す明るい池、渡れない暗い水路、足首の浅瀬が入り組む。南の岸から、茶色の浅瀬の浅瀬渡りでつながる島々（葦の島、巨大な睡蓮の池、サギの岸、鬼火の窪地）を辿り、中央の高足の巨木「大マングローブ」の弓なりの根の間を歩いて入る。霧の中で冷たい緑の鬼火が池の上を漂う。",
    primaryLandmark: { description: "高足の巨木「大マングローブ」：濃い緑の樹冠、太い幹、弓なりに広がる八本の根の間を水が流れる。周囲は霧と池", cells: [[GX - 14, 7], [GX + 14, 32]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の岸の苔の島（開始地点）" },
      primaryLandmarkAccess: { ...inside, passableRequired: true, note: "大マングローブの根の間、幹の足元" },
      exits: [],
      secondaryLandmarks: [{ id: "reed-islet", ...reed, note: "西の葦の島" }, { id: "lily-pond", ...lily, note: "巨大な睡蓮の池" }, { id: "heron-bank", ...heron, note: "サギの岸" }, { id: "mangrove-front", ...front, note: "大マングローブの正面の浅瀬" }, { id: "wisp-hollow", ...wisp, note: "鬼火の窪地" }],
      activityZones: [{ id: "lily-field", ...near(c, 44, 43) }],
      quietZones: [{ id: "south-bank", ...near(c, 28, 57) }]
    },
    requiredConnections: [["entry", "lily-pond"], ["entry", "reed-islet"], ["lily-pond", "mangrove-front"], ["mangrove-front", "primaryLandmarkAccess"], ["reed-islet", "heron-bank"], ["mangrove-front", "wisp-hollow"]],
    protectedRoutes: [
      protectedRoute(c, { id: "bank-to-reed", from: "entry", to: "reed-islet", waypoints: routes.toReed, purpose: "南の岸から浅瀬を渡り葦の島へ", narrowIntent: "浅瀬の渡りは幅3マス前後を意図" }),
      protectedRoute(c, { id: "bank-to-lily", from: "entry", to: "lily-pond", waypoints: routes.toLily, purpose: "南の岸から浅瀬を渡り睡蓮の池へ", narrowIntent: "浅瀬の渡りは幅3マス前後を意図" }),
      protectedRoute(c, { id: "lily-to-mangrove", from: "lily-pond", to: "mangrove-front", waypoints: routes.toFront, purpose: "睡蓮の池から大マングローブの正面へ", narrowIntent: "浅瀬の渡りは幅3マス前後を意図" }),
      protectedRoute(c, { id: "into-the-roots", from: "mangrove-front", to: "primaryLandmarkAccess", waypoints: routes.inRoots, purpose: "根の間を幹の足元へ", narrowIntent: "根の間は1〜2マス幅を意図" }),
      protectedRoute(c, { id: "reed-to-heron", from: "reed-islet", to: "heron-bank", waypoints: routes.toHeron, purpose: "葦の島からサギの岸へ", narrowIntent: "浅瀬の渡りは幅3マス前後を意図" }),
      protectedRoute(c, { id: "mangrove-to-wisps", from: "mangrove-front", to: "wisp-hollow", waypoints: routes.toWisp, purpose: "大マングローブの前から鬼火の窪地へ", narrowIntent: "浅瀬の渡りは幅3マス前後を意図" })
    ],
    visualSelfQa: SELF_QA["fm23-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-08");
  return { c, scene, review, repair, routes, entry };
}

export function wetlandSource() {
  const { c, scene, review, entry } = designWetland();
  return toSource(c, {
    canonicalId: "FM23-08",
    id: "fm23-08",
    name: "湿原",
    description: "霧に沈む湿原。浅瀬の渡りで島から島へ。葦の島、巨大な睡蓮の池、サギの岸、鬼火の窪地を経て、高足の巨木「大マングローブ」の根の間へ入る。",
    tags: ["fixed-map-200", "fm-23", "nature", "wetland", "marsh", "mangrove"],
    visualScene: scene.id,
    audioScene: "fantasy-tidemire:audio-blackwater-marsh",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
