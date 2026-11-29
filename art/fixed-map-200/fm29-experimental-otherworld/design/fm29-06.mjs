// FM29-06 RGBグリッド空間 — the RGB grid.
//
// A black void ruled in a four-cell grid, and in it three overlapping discs of pure
// light: red, green and blue, mixed the way light mixes — yellow where red meets green,
// cyan where green meets blue, magenta where blue meets red, and white where all three
// overlap. The frame is a ring of sub-pixel stripes (R, G, B, R, G, B ...). Each disc has a
// monolith in the cell where it is purest; their three beams run to the white heart,
// where a cube that contains itself stands among three obelisks. The scene's own lights
// are red, green and blue as well, so the mixing is done by the renderer too.
// Symmetry (threefold) + Hub; the sparest map in the pack: eleven objects on 3000 cells.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 56, H = 56;
const R_ = { x: 19, y: 21 }, G_ = { x: 37, y: 21 }, B_ = { x: 28, y: 36 };
const RAD = 14;
const CENTRE = { x: 28, y: 26 };
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

const COMBOS = {
  R: "#ff2418", G: "#18ff3c", B: "#2440ff", RG: "#ffec18", GB: "#18f0ff", RB: "#ff30ff", RGB: "#ffffff"
};
const scale = (hex, k) => `#${[1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("")}`;

export function designRgb() {
  const c = new Canvas({ width: W, height: H, seed: 2906 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  K.pf("void", "#06060c", 0.6, 0.5);
  K.pf("voidLine", "#1a1a2a", 0.6, 0.7);
  K.pf("voidBright", "#34344c", 0.6, 0.9);
  for (const [name, hex] of Object.entries(COMBOS)) {
    K.pf(`f${name}`, scale(hex, 0.55), 1, 1);                                  // the cell
    K.pf(`l${name}`, scale(hex, 0.85), 1, 1.05);                               // the grid line (every fourth row and column)
    K.pf(`k${name}`, hex, 1, 1.12);                                            // the bright junction (every sixteenth) and the beams
    K.pf(`e${name}`, scale(hex, 0.28), 1, 0.9);                                // the dimmed rim of the disc
  }
  K.pf("pad", "#e8e8f4", 0.3, 1.1); K.pf("padLine", "#9a9ab4", 0.4, 0.95);
  // subpixel frame and the monoliths: flat colour
  K.pw("sR", "#ff2418"); K.pw("sG", "#18ff3c"); K.pw("sB", "#2440ff");
  K.pw("mR", "#e01808"); K.pw("mRd", "#5a0a04"); K.pw("mG", "#0ee02c"); K.pw("mGd", "#04520e"); K.pw("mB", "#1830e8"); K.pw("mBd", "#06125a");
  K.pw("mRl", "#ff8a7a"); K.pw("mGl", "#9affa8"); K.pw("mBl", "#9aa8ff");
  K.pw("black", "#050508"); K.pw("white", "#ffffff"); K.pw("grey", "#6a6a80");
  K.pw("voxR", "#ff2418"); K.pw("voxG", "#18ff3c"); K.pw("voxB", "#2440ff"); K.pw("voxW", "#ffffff"); K.pw("voxY", "#ffec18"); K.pw("voxC", "#18f0ff"); K.pw("voxM", "#ff30ff");

  const glow = (hex, emissive) => ({ metal: "#2a2a3a", secondary: scale(hex, 0.5), panel: hex, light: emissive, warning: "#ffffff", emissive, outline: "#030308", base: scale(hex, 0.4), line: emissive, accent: hex, body: scale(hex, 0.6), surface: hex, trim: scale(hex, 0.3), fabric: hex });
  K.o("obeliskR", "hologram-obelisk", glow("#ff2418", "#ff9a8a"));
  K.o("obeliskG", "hologram-obelisk", glow("#18ff3c", "#a8ffb4"));
  K.o("obeliskB", "hologram-obelisk", glow("#2440ff", "#a8b4ff"));
  K.o("cube", "recursive-cube", glow("#ffffff", "#ffffff"));
  K.o("prismR", "prism-pillar", glow("#ff2418", "#ff9a8a"));
  K.o("prismG", "prism-pillar", glow("#18ff3c", "#a8ffb4"));
  K.o("prismB", "prism-pillar", glow("#2440ff", "#a8b4ff"));
  K.o("monolith", "probability-monolith", glow("#ffffff", "#ffffff"));
  K.o("pyramid", "wireframe-pyramid", glow("#ffffff", "#ffffff"));
  K.o("node", "portal-node", glow("#ffffff", "#ffffff"));

  K.d("pixel", "pixel-noise", { metal: "#2a2a3a", secondary: "#6a6a80", panel: "#c8c8e0", light: "#ffffff", warning: "#ffffff", emissive: "#ffffff", outline: "#030308" });
  K.d("wire", "wireframe-shape", { metal: "#2a2a3a", secondary: "#6a6a80", panel: "#c8c8e0", light: "#ffffff", warning: "#ffffff", emissive: "#ffffff", outline: "#030308" });
  K.d("scan", "scan-beam", { metal: "#2a2a3a", secondary: "#6a6a80", panel: "#c8c8e0", light: "#ffffff", warning: "#ffffff", emissive: "#ffffff", outline: "#030308" });
  K.d("geom", "geometric-glyph"); K.d("concentric", "concentric-mark"); K.d("spiral", "spiral-mark"); K.d("color", "color-block-inlay"); K.d("poly", "polygon-fragments");

  // ================================================================ terrain
  c.fillAll("void");
  const dR = (x, y) => Math.hypot(x - R_.x, y - R_.y), dG = (x, y) => Math.hypot(x - G_.x, y - G_.y), dB = (x, y) => Math.hypot(x - B_.x, y - B_.y);
  const member = (x, y) => (dR(x, y) < RAD ? "R" : "") + (dG(x, y) < RAD ? "G" : "") + (dB(x, y) < RAD ? "B" : "");
  const rim = (x, y) => Math.min(...[[dR(x, y), "R"], [dG(x, y), "G"], [dB(x, y), "B"]].filter(([d]) => d < RAD).map(([d]) => RAD - d));
  c.paint((x, y) => x % 4 === 0 || y % 4 === 0, "voidLine");
  c.paint((x, y) => x % 16 === 0 && y % 16 === 0, "voidBright");
  c.paint((x, y) => member(x, y) !== "", (x, y) => {
    const m = member(x, y);
    const junction = x % 16 === 0 && y % 16 === 0 || (x % 8 === 0 && y % 8 === 0);
    if (rim(x, y) < 1.4) return `e${m}`;
    if (junction) return `k${m}`;
    return (x % 4 === 0 || y % 4 === 0) ? `l${m}` : `f${m}`;
  });
  // the three beams: bright lines from each monolith to the white heart (one cell wide, drawn on the grid)
  const beam = (from, kind) => { const n = 60; for (let i = 0; i <= n; i++) { const t = i / n; const x = Math.round(from.x + (CENTRE.x - from.x) * t), y = Math.round(from.y + (CENTRE.y - from.y) * t); const m = member(x, y); if (m) c.set(x, y, `k${m}`); } };
  beam(R_, "R"); beam(G_, "G"); beam(B_, "B");
  // the arrival pad: a small white square on the void at the south, ruled in the same grid
  box(24, 49, 32, 53, (x, y) => c.set(x, y, (x % 4 === 0 || y % 4 === 0 || x === 24 || x === 32) ? "padLine" : "pad"));
  // the three monoliths: a dark core, a bright face on the side toward the heart, an outline in the disc's colour
  const monolith = (cx, cy, dark, mid, light) => { box(cx - 1, cy - 1, cx + 1, cy + 1, (x, y) => c.set(x, y, mid)); c.set(cx, cy, dark); box(cx - 1, cy - 1, cx + 1, cy - 1, (x, y) => c.set(x, y, light)); c.set(cx, cy + 1, dark); };
  monolith(R_.x, R_.y, "mRd", "mR", "mRl"); monolith(G_.x, G_.y, "mGd", "mG", "mGl"); monolith(B_.x, B_.y, "mBd", "mB", "mBl");
  // a few stuck voxels: single cubes of colour standing in the void and in the discs
  for (const [x, y, name] of [[8, 10, "voxR"], [47, 10, "voxG"], [11, 44, "voxB"], [45, 44, "voxW"], [5, 28, "voxY"], [51, 30, "voxC"], [27, 8, "voxM"], [20, 46, "voxG"], [38, 47, "voxR"]]) c.set(x, y, name);
  // the frame: sub-pixel stripes two cells thick
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) c.set(x, y, ["sR", "sG", "sB"][(x + y) % 3]);
  c.seal("black");
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) c.set(x, y, ["sR", "sG", "sB"][(x + y) % 3]);

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["cube", CENTRE.x, CENTRE.y]], { snap: 0 });
  placeAll(c, [["obeliskR", CENTRE.x - 3, CENTRE.y - 2], ["obeliskG", CENTRE.x + 3, CENTRE.y - 2], ["obeliskB", CENTRE.x, CENTRE.y + 3]], { snap: 0 });
  placeAll(c, [["prismR", R_.x - 3, R_.y], ["prismG", G_.x + 3, G_.y], ["prismB", B_.x, B_.y + 3]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 28, 51), blueRim = near(c, 28, 46), access = near(c, 28, 31), redZone = near(c, 14, 20), greenZone = near(c, 42, 20), blue = near(c, 28, 40), exit = near(c, 28, 5), yellow = near(c, 28, 17), cyan = near(c, 34, 30), magenta = near(c, 22, 30);
  const routes = {
    toBlue: routeBetween(c, [entry.x, entry.y], [blueRim.x, blueRim.y], { wide: 3 }),
    toHeart: routeBetween(c, [blueRim.x, blueRim.y], [access.x, access.y], { wide: 3 }),
    toRed: routeBetween(c, [access.x, access.y], [redZone.x, redZone.y], { wide: 3 }),
    toGreen: routeBetween(c, [access.x, access.y], [greenZone.x, greenZone.y], { wide: 3 }),
    toExit: routeBetween(c, [yellow.x, yellow.y], [exit.x, exit.y], { wide: 3 }),
    toYellow: routeBetween(c, [access.x, access.y], [yellow.x, yellow.y], { wide: 3 }),
    toBlueMonolith: routeBetween(c, [blueRim.x, blueRim.y], [blue.x, blue.y], { wide: 2 }),
    toCyan: routeBetween(c, [access.x, access.y], [cyan.x, cyan.y], { wide: 2 }),
    toMagenta: routeBetween(c, [access.x, access.y], [magenta.x, magenta.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, blueRim, access, redZone, greenZone, blue, exit, yellow, cyan, magenta].map(point => [point.x, point.y]));

  // ================================================================ dressing (sparing: this map is empty on purpose)
  placeAll(c, [["pyramid", 12, 34], ["pyramid", 44, 34], ["pyramid", 28, 12], ["node", exit.x + 2, exit.y + 2], ["monolith", 7, 49], ["monolith", 49, 49]], { snap: 1 });
  placeDecos(c, [["geom", CENTRE.x - 1, CENTRE.y + 1], ["concentric", CENTRE.x + 1, CENTRE.y + 1], ["spiral", CENTRE.x, CENTRE.y - 1], ["scan", entry.x, entry.y - 1], ["wire", 8, 20], ["wire", 48, 20], ["wire", 28, 44], ["poly", 5, 8], ["poly", 50, 8], ["color", 26, 50], ["color", 30, 52], ["color", 5, 50], ["color", 50, 5]]);
  c.scatterDeco(["pixel"], { region: (x, y) => c.isFloorAt(x, y), count: 14, spacing: 6 });

  const repair = c.ensureConnected(() => "black");

  // ================================================================ lights: additive RGB
  c.light(R_.x + 0.5, R_.y + 0.5, 12, "#ff2418", 0.6, { flicker: 0.02 });
  c.light(G_.x + 0.5, G_.y + 0.5, 12, "#18ff3c", 0.6, { flicker: 0.02 });
  c.light(B_.x + 0.5, B_.y + 0.5, 12, "#2440ff", 0.6, { flicker: 0.02 });
  c.light(CENTRE.x + 0.5, CENTRE.y + 0.5, 9, "#ffffff", 0.6);
  c.light(28.5, 51.5, 6, "#e8e8ff", 0.4);

  const scene = makeScene({
    id: "fm29-06-additive",
    name: "RGB空間 — 加法混色",
    description: "A dark display: red, green and blue lights that add where they overlap, a slight channel offset and a thin vignette; nothing else.",
    theme: "core:scene-minimalist-bauhaus",
    palette: { base: "#06060c", secondary: "#1a1a2a", line: "#ffffff", accent: "#ff30ff", emissive: "#ffffff", outline: "#030308", body: "#2a2a3a", surface: "#c8c8e0", trim: "#6a6a80", metal: "#6a6a80", fabric: "#2440ff", detail: "#18ff3c", panel: "#18f0ff", light: "#ffffff" },
    ambientColor: "#c8c8ff",
    ambientIntensity: 0.6,
    grading: [{ type: "chromatic-offset", strength: 0.22, offset: 0.4 }, { type: "light-bloom", strength: 0.32, blur: 1.6 }, { type: "vignette", strength: 0.26 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["symmetry", "hub"],
    densityClass: "low",
    themeStatement: "黒い空間に四マスの格子。赤・緑・青の光の円が重なり、重なりは加法混色で黄・シアン・マゼンタ、三つが重なる中心は白。外周はR,G,Bのサブピクセルの縞。各円の純色の中心にモノリス、その光の筋が白い中心へ集まり、自己を含む立方体と三本のオベリスクが立つ。",
    primaryLandmark: { description: "三つの光の円が重なる白い中心：自己を含む立方体と赤・緑・青のオベリスク、そこへ集まる三本の光の筋と各円のモノリス", cells: [[R_.x - 2, R_.y - 2], [G_.x + 2, B_.y + 2]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の黒い虚空の白い到着パッド" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "白い中心の南、立方体の手前" },
      exit: { ...exit, passableRequired: true, note: "北の黒い虚空、ポータルノードの前" },
      exits: [],
      secondaryLandmarks: [{ id: "blueMonolith", ...blue, note: "青の円の純色の中心のモノリス" }, { id: "redZone", ...redZone, note: "赤の円の純色の領域" }, { id: "greenZone", ...greenZone, note: "緑の円の純色の領域" }, { id: "yellowOverlap", ...yellow, note: "赤と緑の重なり（黄）" }, { id: "cyanOverlap", ...cyan, note: "緑と青の重なり（シアン）" }, { id: "magentaOverlap", ...magenta, note: "青と赤の重なり（マゼンタ）" }],
      activityZones: [{ id: "whiteHeart", ...near(c, 30, 28) }],
      quietZones: [{ id: "voidCorner", ...near(c, 6, 50) }]
    },
    requiredConnections: [["entry", "blueMonolith"], ["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "redZone"], ["primaryLandmarkAccess", "greenZone"], ["primaryLandmarkAccess", "yellowOverlap"], ["yellowOverlap", "exit"], ["primaryLandmarkAccess", "cyanOverlap"], ["primaryLandmarkAccess", "magentaOverlap"], ["entry", "voidCorner"]],
    protectedRoutes: [
      protectedRoute(c, { id: "blue-to-heart", from: "entry", to: "primaryLandmarkAccess", waypoints: [...routes.toBlue, ...routes.toHeart.slice(1)], purpose: "青の円を北へ縦断し白い中心の手前へ" }),
      protectedRoute(c, { id: "pad-to-blue", from: "entry", to: "blueMonolith", waypoints: [...routes.toBlue, ...routes.toBlueMonolith.slice(1)], purpose: "到着パッドから青の円の縁を通りモノリスの前へ" }),
      protectedRoute(c, { id: "heart-to-red", from: "primaryLandmarkAccess", to: "redZone", waypoints: routes.toRed, purpose: "白い中心から西の赤の領域へ" }),
      protectedRoute(c, { id: "heart-to-green", from: "primaryLandmarkAccess", to: "greenZone", waypoints: routes.toGreen, purpose: "白い中心から東の緑の領域へ" }),
      protectedRoute(c, { id: "heart-to-yellow", from: "primaryLandmarkAccess", to: "yellowOverlap", waypoints: routes.toYellow, purpose: "白い中心から北の黄の重なりへ" }),
      protectedRoute(c, { id: "yellow-to-exit", from: "yellowOverlap", to: "exit", waypoints: routes.toExit, purpose: "黄の重なりから北の虚空へ" }),
      protectedRoute(c, { id: "heart-to-cyan", from: "primaryLandmarkAccess", to: "cyanOverlap", waypoints: routes.toCyan, purpose: "白い中心から東南のシアンの重なりへ" }),
      protectedRoute(c, { id: "heart-to-magenta", from: "primaryLandmarkAccess", to: "magentaOverlap", waypoints: routes.toMagenta, purpose: "白い中心から西南のマゼンタの重なりへ" })
    ],
    visualSelfQa: SELF_QA["fm29-06"],
    intendedEnclosures: []
  };
  review.protectedRoutes.push(protectedRoute(c, { id: "pad-to-corner", from: "entry", to: "voidCorner", waypoints: routeBetween(c, [entry.x, entry.y], [review.anchors.quietZones[0].x, review.anchors.quietZones[0].y], { wide: 2 }), purpose: "パッドから南西の虚空の隅へ" }));
  debugDump(c, "fm29-06");
  return { c, scene, review, repair, routes };
}

export function rgbSource() {
  const { c, scene, review } = designRgb();
  return toSource(c, {
    canonicalId: "FM29-06",
    id: "fm29-06",
    name: "RGBグリッド空間",
    description: "黒い格子の空間に赤・緑・青の光の円が重なる。重なりは加法混色で黄・シアン・マゼンタ、中心は白。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "rgb", "grid", "symmetry", "minimal"],
    visualScene: scene.id,
    audioScene: "fantasy-arcane:audio-crystal-nexus",
    package: PACKAGE,
    scene,
    review
  });
}
