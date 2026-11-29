// FM13-05 花畑の丘 — the flower hill (S, 50x36).
//
// One round hill in full bloom. Two low terrace walls ring it, each broken by a
// single gap on opposite sides, so the climb is a half circle one way or the
// other along a path between flower beds, then a second gap onto the summit,
// where a blossoming great tree stands over two benches. The hillside is a
// colour map: sunflowers outside the walls, red tulips and white daisies in the
// path-side beds, roses on the crown. Sparse, wide, warm afternoon gold.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand } from "./kit.mjs";

const W = 50, H = 36;
const C = { x: 25, y: 16.5 };
const R_OUT = [12.0, 13.2], R_IN = [6.3, 7.4], R_PATH = 9.7;
const dist = (x, y) => Math.hypot(x + 0.5 - C.x, y + 0.5 - C.y);
const angle = (x, y) => (Math.atan2(y + 0.5 - C.y, x + 0.5 - C.x) * 180 / Math.PI + 360) % 360;
const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

export function designFlowerHill() {
  const c = new Field({ width: W, height: H, seed: 1305 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- ground
  c.fillAll("meadow");
  c.blend(() => true, ["meadow", "grassLush", "grassBright", "grassGold"], { scale: 7, seed: 451, thresholds: [0.35, 0.6, 0.82] });
  // The hill's own greens: brighter towards the crown.
  c.paint((x, y) => dist(x, y) < R_IN[0], (x, y) => (noise(x, y, 3, 2) > 0.45 ? "grassLush" : "meadow"));
  // Edge: low canopy and a far hill line.
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 3 || x > W - 3 - noise(x + 20, y, 3, 2) * 3 || y < 2 + noise(x, y + 40, 3, 2) * 3 || y > H - 3 - noise(x, y + 80, 3, 2) * 2, (x, y) => (noise(x, y, 4, 2) < 0.55 ? "wCanopyLight" : "wCanopy"));

  // ------------------------------------------------------------- terraces: low stone walls with one gap each
  c.paint((x, y) => { const d = dist(x, y); return d >= R_OUT[0] && d < R_OUT[1] && angDiff(angle(x, y), 90) > 11; }, (x, y) => (noise(x, y, 2, 1) > 0.5 ? "wStoneMoss" : "wStoneWarm"));
  c.paint((x, y) => { const d = dist(x, y); return d >= R_IN[0] && d < R_IN[1] && angDiff(angle(x, y), 270) > 20; }, (x, y) => (noise(x, y, 2, 1) > 0.5 ? "wStoneMoss" : "wStoneWarm"));
  // ------------------------------------------------------------- the path: the corridor ring, the entry trail, the summit steps
  const ring = [];
  for (let deg = 0; deg <= 360; deg += 10) ring.push([C.x + R_PATH * Math.cos(deg * Math.PI / 180), C.y + R_PATH * Math.sin(deg * Math.PI / 180)]);
  c.stroke(ring, 1.5, "dirtLight", { jitter: 0.2, seed: 5 });
  c.stroke(ring, 0.8, "trail");
  c.stroke([[25, 34], [25, 27.5]], 1.5, "dirtLight", { jitter: 0.2, seed: 6 }); c.stroke([[25, 33], [25, 27.5]], 0.8, "trail");
  c.stroke([[25, 9.6], [25, 13.5]], 1.5, "dirtLight"); c.stroke([[25, 9.6], [25, 12.6]], 0.8, "trail");
  // The summit: a pale flagstone rim round the tree.
  c.disc(C.x + 0.5, C.y + 0.5, 3.4, "stoneWarm");
  c.disc(C.x + 0.5, C.y + 0.5, 2.5, "grassBright");
  c.stroke([[25, 13.5], [25, 19]], 1.0, "stoneWarm");
  // A small pond in the north-west and a trodden meadow lane to it.
  c.blob(9.5, 8.5, 5.4, 3.7, "shallowTeal", { seed: 31, rough: 0.14 });
  c.blob(9.5, 8.5, 4.0, 2.4, "wLake", { seed: 31, rough: 0.14 });
  c.seal("wCanopy");

  // ------------------------------------------------------------- the crown: the great blossoming tree
  c.variant("blossomGreat", "core:obstacle-baobab-tree", { appearance: { palette: { body: "#ec9fb8", leaf: "#f6bccb", stem: "#7a5a48" } } });
  c.put("blossomGreat", 24, 15, { strict: true });
  c.tryAll([["treeBlossom", 19, 18], ["treeWhiteBlossom", 30, 13], ["benchWood", 22, 19], ["benchWood", 28, 19], ["stone-lantern", 21, 13], ["stone-lantern", 29, 20]]);

  // ------------------------------------------------------------- reservations
  c.reserveCurve(ring, 2.2, 2);
  c.reserveRect(23, 26, 27, 34); c.reserveRect(23, 8, 27, 20);

  // ------------------------------------------------------------- outer meadow furniture
  c.tryAll([["benchWood", 23, 32], ["stone-lantern", 28, 33], ["standing-stone", 21, 31]]);
  c.tryAll([["willow", 4, 13], ["willowGold", 15, 5], ["treeBlossom", 41, 27], ["treeWhiteBlossom", 44, 11], ["tree", 6, 28], ["treeLight", 9, 31], ["treeBlossom", 40, 6], ["tree", 45, 22], ["treeLight", 4, 21]]);
  treeStand(c, { region: (x, y) => dist(x, y) > 15.5 && !c.isWallAt(x, y), density: 0.3, names: ["treeLight", "treeBlossom", "treeWhiteBlossom", "tree", "treeGold"], spacing: 4.2, seed: 101 });
  c.scatter(["hedge-block"], { region: (x, y) => dist(x, y) > 14 && y > 26 && !c.isWallAt(x, y), count: 10, spacing: 4, removable: true });

  c.ensureConnected("wCanopy");

  // ------------------------------------------------------------- decoration: flowers as a colour map
  const grassTok = new Set(["meadow", "grassLush", "grassBright", "grassGold"].map(name => c.tok(name)));
  const paint = (names, predicate, probability, seed) => {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (!predicate(x, y) || !grassTok.has(c.get(x, y))) continue;
      if (noise(x * 3.1 + seed, y * 2.7 - seed, 1.2, 1) < 1 - probability) continue;
      c.deco(names[Math.floor(noise(x + seed, y, 2, 1) * names.length) % names.length], x, y);
    }
  };
  // Beds inside the corridor: red tulips beside the outer wall, white daisies beside the inner wall.
  paint(["tulip"], (x, y) => dist(x, y) > 10.9 && dist(x, y) < 11.9, 0.9, 1);
  paint(["daisy", "daisy", "wildflower-cluster"], (x, y) => dist(x, y) > 7.4 && dist(x, y) < 8.5, 0.85, 2);
  // The crown: roses and herbs, with borders at the flagstone rim.
  paint(["rose", "rose", "flower"], (x, y) => dist(x, y) > 3.3 && dist(x, y) < R_IN[0] - 0.2, 0.8, 3);
  // Outside the walls: swathes of sunflowers, tulips and wildflowers.
  paint(["sunflower"], (x, y) => dist(x, y) > 13.8 && noise(x + 60, y, 5, 2) > 0.58, 0.8, 4);
  paint(["tulip", "rose"], (x, y) => dist(x, y) > 13.8 && noise(x + 120, y + 30, 5, 2) > 0.62 && noise(x + 60, y, 5, 2) <= 0.58, 0.8, 5);
  paint(["wildflower-cluster", "flower", "daisy", "clover-patch", "grass-tuft"], (x, y) => dist(x, y) > 13.8 && noise(x + 20, y + 80, 4, 2) > 0.4, 0.42, 6);
  paint(["flowerbed-border"], (x, y) => dist(x, y) > 9.7 - 1.7 && dist(x, y) < 9.7 + 1.7 && (Math.abs(dist(x, y) - R_PATH) > 1.5), 0.5, 7);
  // Pond life, entry signs.
  c.scatterDeco(["lily-pad", "water-lily", "lotus", "reed-clump", "cattail"], { region: (x, y) => Math.hypot(x - 9.5, y - 8.5) < 6.5, count: 16, spacing: 1.6, allowOn: s => s === c.tok("shallowTeal") });
  c.decoAll([["signboard", 26, 32], ["flowerbed-border", 22, 33], ["flowerbed-border", 28, 31], ["pebble-cluster", 24, 30], ["rope-coil", 27, 20], ["cushion", 22, 20], ["basket", 28, 20]]);

  // ------------------------------------------------------------- lights
  c.glow(25, 16, 9, "#ffe2b8", 0.5); c.glow(25, 16, 4, "#ffd0e0", 0.4);
  c.glow(25, 31, 6, "#fff0c4", 0.3);
  c.glow(9.5, 8.5, 6, "#c4eee4", 0.32);
  for (const [x, y] of [[8, 25], [42, 24], [40, 9], [14, 14], [36, 22], [25, 3]]) c.glow(x, y, 7, "#fff0c0", 0.2);

  const scene = {
    id: "fm13-05-blossom-afternoon",
    name: "花畑の丘 — 花の午後",
    description: "Bright, warm afternoon: pastel haze on the blossoms, gold on the sunflower swathes, a cool teal glint on the pond.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#7aa844", secondary: "#a8cc5c", line: "#fff4d4", accent: "#e8809c", emissive: "#fff4c8", outline: "#2a3a20", body: "#8aa05c", surface: "#e8dcb8", trim: "#7a6a48", leaf: "#6ab04a", stem: "#6a4a30", petal: "#f4a0bc" }
    },
    lighting: { ambientColor: "#fff4dc", ambientIntensity: 0.98 },
    fog: { mode: "low-ground", color: "#ffeed8", opacity: 0.06, speed: 0.02, scale: 1.6 },
    colorGrading: [{ type: "color-tint", color: "#ffd0a8", strength: 0.05 }, { type: "light-bloom", strength: 0.2, blur: 1.2 }, { type: "vignette", strength: 0.12 }]
  };

  // ------------------------------------------------------------- review
  const entry = [25, 33], access = [25, 19], exit = null;
  const ground = (x, y) => [c.tok("dirtLight"), c.tok("trail"), c.tok("stoneWarm")].includes(c.get(x, y));
  const west = near(c, C.x - R_PATH, C.y), east = near(c, C.x + R_PATH, C.y), north = near(c, 25, 8), pond = near(c, 9, 13), sunflowers = near(c, 40, 30), bench = near(c, 22, 20);
  const review = {
    sizeTier: "S",
    spatialStructure: ["organic", "ring", "reveal"],
    densityClass: "sparse",
    themeStatement: "花畑の丘。二重の低い石垣が丘を輪に囲み、それぞれ一か所だけ反対側が切れているので、丘を登るには花壇の間の道を半周し、第二の切れ目から頂へ入る。頂では花咲く大樹が二つのベンチを見下ろす。丘は色彩の地図で、石垣の外はヒマワリ、道ぞいの花壇は赤いチューリップと白いヒナギク、頂はバラ。",
    primaryLandmark: { type: "blossoming-great-tree", description: "丘の頂に立つ花咲く大樹（三マス角の桜色の樹冠、薄い敷石の輪、二つのベンチ、バラの冠。二重の石垣と螺旋の道が視線を集める）", cells: [[25, 16]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の丘の入口。案内板とベンチ" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "頂の敷石。大樹の南" },
      exit: null,
      secondaryLandmarks: [
        { id: "westBed", x: west.x, y: west.y, note: "西の花壇の道" },
        { id: "eastBed", x: east.x, y: east.y, note: "東の花壇の道" },
        { id: "northGap", x: north.x, y: north.y, note: "北の石垣の切れ目" },
        { id: "pond", x: pond.x, y: pond.y, note: "北西の池の畔" },
        { id: "sunflowers", x: sunflowers.x, y: sunflowers.y, note: "南東のヒマワリの帯" },
        { id: "bench", x: bench.x, y: bench.y, note: "頂のベンチ" }
      ],
      activityZones: [{ id: "summit", x: 25, y: 20 }],
      quietZones: [{ id: "pondShore", x: pond.x, y: pond.y }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "westBed"], ["entry", "eastBed"], ["entry", "northGap"], ["entry", "pond"], ["entry", "sunflowers"], ["entry", "bench"], ["entry", "summit"]],
    protectedRoutes: [
      { id: "ascent", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "丘の入口から南の切れ目をくぐり、花壇の道を半周して北の切れ目から頂の大樹の前へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 25, y: 16.5, zoom: 0.55, player: { x: 25.5, y: 25.5 }, note: "Primary Landmark: the blossoming great tree on the crown inside two terrace walls; flower beds ring the path." },
      { name: "arrival", x: 25, y: 30, zoom: 0.8, note: "Entry: the south gap in the outer wall and the first flower beds." },
      { name: "summit", x: 25, y: 16, zoom: 0.9, note: "The summit: the great tree, benches, roses." },
      { name: "sunflowers", x: 39, y: 28, zoom: 0.75, note: "Sunflower swathes outside the walls." },
      { name: "pond", x: 12, y: 11, zoom: 0.8, note: "North-west pond." },
      { name: "overview", x: 25, y: 18, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "丘の頂に立つ桜色の大樹が、二重の石垣と花壇の螺旋に導かれる視線の終点で、赤や黄の花の中で最大の淡い面として読める。",
      "花の丘、低い石垣、花壇、ヒマワリの帯、池。穏やかな春の花野として一貫。",
      "南の切れ目から花壇の間の土の道が半周し、北の切れ目から頂へ入る。道は淡い土色で花から明確に分かれる。protected route は blocking なし。",
      "チューリップは外側の花壇、ヒナギクは内側、バラは頂、ヒマワリは石垣の外、睡蓮は池。花の色が場所の意味を示す。habitat テスト通過。",
      "疎（blocking はほぼ樹とベンチのみ）。装飾は花の色の帯として意図的に高いが、全て非衝突・道の上は除去済み。",
      "石垣は低い壁地形、樹・ベンチ・灯籠のみ blocking。花は全て通行可（mismatches 0）。",
      "小さな丘・桃・黄・白の色面。他の9マップに螺旋の花壇構図はない。",
      "organic（丘）＋ ring（二重の石垣）＋ reveal（半周して頂が開く）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function flowerHillSource() {
  const { c, scene, review } = designFlowerHill();
  return fieldSource(c, {
    canonicalId: "FM13-05",
    id: "fm13-05",
    name: "花畑の丘",
    description: "二重の低い石垣に囲まれた花の丘。花壇の間の道を半周して頂へ登ると、花咲く大樹が立つ。石垣の外にはヒマワリの帯が広がる。",
    tags: ["flowers", "hill", "tree", "sparse"],
    scene,
    review
  });
}
