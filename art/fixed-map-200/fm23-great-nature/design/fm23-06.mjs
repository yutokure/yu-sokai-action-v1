// FM23-06 草原の一本樹 — one tree, a great deal of grass and the sky.
//
// The emptiest map in the pack, on purpose. A hundred cells of rolling grassland under a low
// golden sun, with a far horizon of hills in four blues and greens along the north. The hero
// starts at the west edge on a faint trail, and for twenty-five cells nothing stands up out of
// the grass but a pond, a copse of stray young trees and a lone boulder; then the right edge of
// the screen turns gold. The only tall thing for miles is the tree: a crown thirty-four cells
// wide, lit gold on its sunrise side and dark green in its own shade, on a trunk of seven
// cells that forks into two limbs and flares into roots. Its long shadow lies across the
// grass to the west and the hero walks into it. There is nothing to do under the tree but
// stand there. Landmark + Reveal + Axis; the lowest density and the most open map.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 96, H = 58;
const TX = 68, TY_BASE = 42;                                                     // the trunk's centre column and the ground line
const CROWN = { x: 68, y: 29.5, rx: 17.6, ry: 9.8 };

export function designLoneTree() {
  const c = new Canvas({ width: W, height: H, seed: 2306 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ the grass: long streaks of wind, gold toward the sun
  c.paint(() => true, (x, y) => {
    const n = c.noise(x * 0.3 + y * 0.12, y * 0.95, 5, 3), gold = c.noise(x, y, 14, 2) + (x / W) * 0.35;
    if (gold > 0.92 && n > 0.45) return "grassGold";
    return n > 0.66 ? "grassBright" : n > 0.5 ? "grassLight" : n > 0.34 ? "grass" : n > 0.2 ? "meadow" : "grassDeep";
  });

  // ================================================================ the horizon: sky, haze and four ranks of hills
  const rank = (x, base, amp, scale, phase) => base + amp * Math.sin(x / scale + phase) + (c.noise(x, 3, 9, 2) - 0.5) * 1.6;
  for (let x = 0; x < W; x++) {
    const c1 = rank(x, 3.2, 1.4, 11, 1), c2 = rank(x, 5.6, 1.8, 8, 2.2), c3 = rank(x, 8.1, 1.7, 6.5, 0.4), c4 = rank(x, 10.4, 1.2, 5, 3.1), c5 = rank(x, 12.2, 0.9, 7, 1.7);
    for (let y = 0; y < 14; y++) {
      const token = y < c1 ? (y < 1.5 ? "skyBlue" : y < 2.6 ? "skyPale" : "skyGold") : y < c2 ? "hillHaze" : y < c3 ? (c.noise(x, y, 4, 2) > 0.55 ? "hillBlue" : "hillFar") : y < c4 ? "hillMid" : y < c5 ? "hillNear" : null;
      if (token) c.set(x, y, token);
    }
  }
  c.rect(0, 14, W - 1, 15, "grassLight");
  c.paint((x, y) => y >= 55 || x <= 1 || x >= W - 2, (x, y) => (c.noise(x, y, 3, 2) > 0.6 ? "hillMid" : "hillNear"));

  // ================================================================ the shade, the pond and the trail
  c.ellipse(46, 47, 21, 3.7, (x, y) => (c.noise(x, y, 3, 2) > 0.55 ? "mossDeep" : "grassDeep"));         // the shadow of the crown, lying west
  c.ellipse(TX - 3, 46, 14, 3, (x, y) => (c.noise(x, y, 2.4, 2) > 0.5 ? "litter" : "forest"));          // bare earth and fallen leaves under the tree
  c.ellipse(30, 49, 6.6, 3.5, "shallowBlue"); c.ellipse(30, 49, 4.2, 2, "shallowDeep");                 // the pond
  c.ellipse(30, 49, 8.2, 4.6, (x, y) => (c.get(x, y) === tok("shallowBlue") || c.get(x, y) === tok("shallowDeep") ? null : (c.noise(x, y, 2, 2) > 0.5 ? "bank" : null)));
  const trailPoints = [[3, 46], [12, 48], [22, 45], [36, 43], [48, 45], [58, 45], [64, 45]];
  c.stroke(curve(trailPoints, 12), 1.15, (x, y) => (c.noise(x, y, 2.5, 2) > 0.45 ? "trail" : "trailPale"), { jitter: 0.5, seed: 4 });
  c.stroke(curve([[70, 45], [80, 46], [88, 42], [91, 36]], 12), 1.0, "trail", { jitter: 0.4, seed: 5 });  // beyond the tree, to the east slope
  c.ellipse(87, 35, 5.6, 4.6, "grassGold");                                                              // the east slope: a golden knoll behind the tree

  // ================================================================ the tree: a crown, a trunk that forks, roots
  const bump = a => 1 + 0.07 * Math.sin(5 * a + 0.6) + 0.05 * Math.sin(9 * a + 2) + 0.03 * Math.sin(14 * a);
  c.paint((x, y) => {
    const dx = (x + 0.5 - CROWN.x) / CROWN.rx, dy = (y + 0.5 - CROWN.y) / CROWN.ry;
    return Math.hypot(dx, dy) <= bump(Math.atan2(dy, dx));
  }, (x, y) => {
    const dx = (x + 0.5 - CROWN.x) / CROWN.rx, dy = (y + 0.5 - CROWN.y) / CROWN.ry;
    const light = dx * 0.7 - dy * 0.5 + (c.noise(x, y, 3.2, 3) - 0.5) * 0.7;
    if (light > 0.3 && c.noise(x + 9, y, 2.4, 2) > 0.72) return "canopyGold";
    return light > 0.62 ? "canopyBright" : light > 0.22 ? "canopyLight" : light > -0.22 ? "canopy" : light > -0.62 ? "canopyDeep" : "canopyDark";
  });
  // limbs: two boughs leave the trunk and go into the crown
  for (let k = 0; k <= 4; k++) { c.set(TX - 3 - k, 36 - k, k % 2 ? "bark" : "barkDark"); c.set(TX - 2 - k, 36 - k, "barkDark"); c.set(TX + 3 + k, 36 - k, k % 2 ? "barkLight" : "bark"); c.set(TX + 2 + k, 36 - k, "bark"); }
  // trunk: lit on the sun side, fissured, tapering up
  for (let y = 35; y <= TY_BASE - 3; y++) {
    const half = y < 37 ? 2 : 3;
    for (let x = TX - half; x <= TX + half; x++) {
      const rel = x - TX;
      c.set(x, y, rel >= 2 ? "barkLight" : rel <= -2 ? "barkDark" : hash2(x, y, 5) > 0.82 ? "barkDark" : hash2(x, y, 6) > 0.9 ? "barkMoss" : (rel + y) % 3 === 0 ? "bark" : "barkLight");
    }
  }
  // roots: the base flares into buttresses with gaps between them
  for (const [y, half] of [[TY_BASE - 2, 4], [TY_BASE - 1, 6], [TY_BASE, 7]]) for (let x = TX - half; x <= TX + half; x++) c.set(x, y, hash2(x, y, 7) > 0.8 ? "barkDark" : (x - TX) % 3 === 0 ? "barkLight" : "bark");
  for (const gx of [TX - 4, TX + 1, TX + 5]) c.set(gx, TY_BASE, "forest");                                // gaps between roots: floor
  // the east slope's knoll and the far trees on the skyline
  for (const [x, y] of [[8, 11], [13, 12], [41, 11], [47, 12], [79, 11], [90, 12], [24, 12]]) { c.disc(x, y - 0.4, 1.5, "hillNear"); c.set(x, y + 0.6, "bark"); }

  // ================================================================ anchors, routes
  const entry = nearOn(c, 5, 46, ["trail", "trailPale", "grass", "grassLight"]);
  const pond = near(c, 30, 45), copse = near(c, 24, 39), rock = near(c, 46, 43), shade = near(c, 56, 46), foot = near(c, TX, TY_BASE + 2), roots = near(c, TX + 9, TY_BASE + 2), slope = near(c, 87, 38), crownEdge = near(c, 47, 30);
  const routes = {
    toPond: routeBetween(c, [entry.x, entry.y], [pond.x, pond.y], { wide: 3 }),
    toRock: routeBetween(c, [pond.x, pond.y], [rock.x, rock.y], { wide: 3 }),
    toShade: routeBetween(c, [rock.x, rock.y], [shade.x, shade.y], { wide: 3 }),
    toFoot: routeBetween(c, [shade.x, shade.y], [foot.x, foot.y], { wide: 3 }),
    toRoots: routeBetween(c, [foot.x, foot.y], [roots.x, roots.y], { wide: 3 }),
    toSlope: routeBetween(c, [roots.x, roots.y], [slope.x, slope.y], { wide: 3 }),
    toCopse: routeBetween(c, [pond.x, pond.y], [copse.x, copse.y], { wide: 3 }),
    toCrown: routeBetween(c, [copse.x, copse.y], [crownEdge.x, crownEdge.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, pond, copse, rock, shade, foot, roots, slope, crownEdge]);

  // ================================================================ objects: almost none
  placeNear(c, [["boulderGrey", 46, 41], ["boulderMoss", 48, 42]], 1);
  // the copse: a handful of young trees, the only trees on the plain apart from the one
  placeNear(c, [["broadleafLight", 22, 36], ["broadleaf", 26, 37], ["broadleafLight", 24, 33], ["broadleaf", 28, 34], ["broadleafLight", 20, 40]], 1);
  placeNear(c, [["willow", 36, 50], ["willow", 24, 52]], 2);                                                // a willow at the pond
  placeNear(c, [["roots", TX - 9, TY_BASE + 3], ["roots", TX + 9, TY_BASE + 3], ["logMoss", TX - 14, TY_BASE + 4], ["boulderMoss", TX + 12, TY_BASE + 5]], 2);
  c.scatter(["boulderGrey", "boulderMoss", "rockGrey"], { region: (x, y) => y > 14 && y < 54 && Math.hypot(x - TX, y - 32) > 24, count: 6, spacing: 11, allowOn: on("grass", "grassLight", "meadow", "grassDeep", "grassBright") });
  const repair = c.ensureConnected(() => "hillNear");

  // ================================================================ decoration: wind in the grass, flowers only where the soil is rich
  c.scatterDeco(["tuft", "tall", "tuft", "clover"], { region: (x, y) => y > 13 && y < 54, count: 150, spacing: 2.3, allowOn: on("grass", "grassLight", "meadow", "grassBright", "grassDeep", "grassGold") });
  c.scatterDeco(["wildflower", "daisy", "flower", "sunflower", "tulip"], { region: (x, y) => y > 32 && y < 54 && x > 38, count: 60, spacing: 2.2, allowOn: on("grass", "grassLight", "meadow", "grassBright", "grassDeep", "grassGold") });
  c.scatterDeco(["leaves", "leaves", "seedling", "mossPatch"], { region: (x, y) => Math.hypot(x - TX, y - 45) < 15, count: 34, spacing: 2, allowOn: on("litter", "forest", "mossDeep", "grassDeep") });
  c.scatterDeco(["reed", "cattail", "lilyPad", "duckweed"], { region: (x, y) => Math.hypot(x - 30, y - 49) < 8, count: 12, spacing: 2, allowOn: on("shallowBlue", "shallowDeep", "bank") });
  c.scatterDeco(["feather", "pebbles", "bones"], { region: (x, y) => y > 14 && y < 54, count: 8, spacing: 12, allowOn: on("grass", "grassLight", "meadow", "trail", "trailPale") });
  placeDecos(c, [["mossPatch", TX - 2, TY_BASE + 1], ["leaves", TX, TY_BASE + 2], ["leaves", TX + 3, TY_BASE + 1], ["seedling", TX - 5, TY_BASE + 2]]);

  // ================================================================ lights: a low gold sun, a bright crown, a blue pond
  c.light(CROWN.x + 0.5, CROWN.y + 3.5, 16, "#ffd890", 0.5, { flicker: 0.02 });
  c.light(TX + 0.5, TY_BASE + 2.5, 10, "#ffe8b0", 0.34);
  c.light(8.5, 46.5, 12, "#fff0d0", 0.3);                                  // the start
  c.light(30.5, 49.5, 6, "#bfe8ff", 0.32);                                 // the pond
  c.light(24.5, 36.5, 8, "#fff4c0", 0.26);                                 // the copse
  c.light(87.5, 35.5, 7, "#ffe090", 0.32);                                 // the east knoll

  const scene = makeScene({
    id: "fm23-06-golden-hour",
    name: "草原の一本樹 — 黄金の刻",
    description: "A low gold sun on endless grass: the crown of the lone tree burning gold on its sunward side, a long cool shadow lying west, a far horizon in four soft blues and greens.",
    theme: "core:scene-verdant-forest",
    palette: { ...BASE_PALETTE, base: "#5a7a3a", secondary: "#a8c460", accent: "#ffc860", emissive: "#fff0b0", surface: "#e8e0b0", leaf: "#5aa040", light: "#fff2c8" },
    ambientColor: "#fff0d4",
    ambientIntensity: 0.9,
    fog: { mode: "layered-noise", color: "#fff4dc", opacity: 0.04, speed: 0.03, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffe0a8", strength: 0.05 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.08, blur: 1.0 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["reveal", "axis", "landmark-chain"],
    densityClass: "low",
    themeStatement: "果てのない草原に立つ一本の巨木。西の端の細い踏み跡から始まり、池、若木の小さな林、ぽつんとした岩のほかに何も立ち上がらない約25マスの空白を歩くと、画面の右端が金色に染まり、幅34マスの樹冠が現れる。西へ長い影を落とす樹冠の下の影の中に入り、根の張り出しの間で立ち止まれる。木の向こうの東の丘からは逆光の巨木を振り返れる。",
    primaryLandmark: { description: "草原にただ一本立つ巨木：幅34マスの樹冠（日の側が金、影の側が深緑）、二つの太枝に分かれる幅7マスの幹、広がる根。西へ長い影を落とす", cells: [[51, 12], [85, 40]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の端の踏み跡（開始地点）" },
      primaryLandmarkAccess: { ...foot, passableRequired: true, note: "幹の根元の南、根の張り出しの手前" },
      exits: [],
      secondaryLandmarks: [{ id: "pond", ...pond, note: "踏み跡の脇の池と柳" }, { id: "copse", ...copse, note: "若木の小さな林" }, { id: "wind-rock", ...rock, note: "草原にぽつんとある岩" }, { id: "shadow", ...shade, note: "巨木の影の縁" }, { id: "root-flare", ...roots, note: "幹の東の根の張り出し" }, { id: "east-knoll", ...slope, note: "木の向こうの東の金色の丘" }, { id: "crown-edge", ...crownEdge, note: "樹冠の西の縁、巨大な緑の壁の前" }],
      activityZones: [{ id: "under-the-crown", ...near(c, TX - 8, 46) }],
      quietZones: [{ id: "open-grass", ...near(c, 14, 52) }]
    },
    requiredConnections: [["entry", "pond"], ["pond", "wind-rock"], ["wind-rock", "shadow"], ["shadow", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "root-flare"], ["root-flare", "east-knoll"], ["pond", "copse"], ["copse", "crown-edge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "trail-to-pond", from: "entry", to: "pond", waypoints: routes.toPond, purpose: "踏み跡に沿って池へ" }),
      protectedRoute(c, { id: "pond-to-rock", from: "pond", to: "wind-rock", waypoints: routes.toRock, purpose: "草原を東へ、岩のそばへ" }),
      protectedRoute(c, { id: "rock-to-shadow", from: "wind-rock", to: "shadow", waypoints: routes.toShade, purpose: "巨木の影の縁へ" }),
      protectedRoute(c, { id: "shadow-to-foot", from: "shadow", to: "primaryLandmarkAccess", waypoints: routes.toFoot, purpose: "影の中を幹の根元の手前へ" }),
      protectedRoute(c, { id: "foot-to-roots", from: "primaryLandmarkAccess", to: "root-flare", waypoints: routes.toRoots, purpose: "根の張り出しに沿って東へ" }),
      protectedRoute(c, { id: "roots-to-knoll", from: "root-flare", to: "east-knoll", waypoints: routes.toSlope, purpose: "木の向こうの東の丘へ" }),
      protectedRoute(c, { id: "pond-to-copse", from: "pond", to: "copse", waypoints: routes.toCopse, purpose: "池から若木の林へ" }),
      protectedRoute(c, { id: "copse-to-crown", from: "copse", to: "crown-edge", waypoints: routes.toCrown, purpose: "若木の林から巨木の樹冠の西の縁へ" })
    ],
    visualSelfQa: SELF_QA["fm23-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-06");
  return { c, scene, review, repair, routes, entry };
}

export function loneTreeSource() {
  const { c, scene, review, entry } = designLoneTree();
  return toSource(c, {
    canonicalId: "FM23-06",
    id: "fm23-06",
    name: "草原の一本樹",
    description: "果てのない草原にただ一本立つ巨木。西の踏み跡から空白の草原を歩き、金色に染まった幅34マスの樹冠と、西へ伸びる長い影に入る。",
    tags: ["fixed-map-200", "fm-23", "nature", "grassland", "lone-tree", "golden-hour"],
    visualScene: scene.id,
    audioScene: "fantasy-sylvan:audio-whispering-meadow",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
