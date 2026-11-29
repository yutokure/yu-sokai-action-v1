// FM10-07 湖畔の村 — a sunset village around a lake, reached by a jetty to a moon-viewing pavilion (L, 64x50).
//
// A ring path circles the lake (Ring); the shore road from the west climbs a rise and
// opens onto the water, and a long jetty (Axis) runs from the tea house square out to a
// pavilion with a bell at the middle of the lake (Reveal). Houses cluster on the north
// shore, a boathouse and dock on the east, a reed-bed fishing hut on stilts on the west,
// willows and a stream on the south. Open and low-density, in long golden-hour light.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 64, H = 50;
const LX = 32, LY = 31, RX = 19, RY = 11;
const lakeD = (x, y) => Math.hypot((x + 0.5 - LX) / RX, (y + 0.5 - LY) / RY);

export function designLakeside() {
  const c = new Town({ width: W, height: H, seed: 1007 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

  // ------------------------------------------------------------- ground
  c.fillAll("grass");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.62, "grassLush");
  c.paint((x, y) => c.noise(x + 20, y, 4, 2) > 0.74, "meadow");
  // Lake: bank, shallows, deep water.
  c.paint((x, y) => lakeD(x, y) < 1.16, (x, y) => (c.noise(x, y, 3, 1) > 0.6 ? "dirt" : "riverbank"));
  c.paint((x, y) => lakeD(x, y) < 1.0, "shallow");
  c.paint((x, y) => lakeD(x, y) < 0.8, (x, y) => (lakeD(x, y) > 0.7 && c.noise(x, y, 2, 1) > 0.6 ? "shallow" : "wDeep"));
  // Ring path around the lake.
  const ringPts = Array.from({ length: 73 }, (_, i) => { const t = i / 72 * Math.PI * 2; return [LX + 25 * Math.cos(t), LY + 14.6 * Math.sin(t)]; });
  c.stroke(ringPts, 1.45, (x, y) => (c.isFloorAt(x, y) && lakeD(x, y) > 1.12 ? (c.noise(x, y, 3, 1) > 0.55 ? "trail" : "dirt") : null), { jitter: 0.12, seed: 71 });
  // Shore road from the west gate to the tea house square.
  c.stroke([[1, 14], [8, 14.5], [15, 15.2], [22, 15.4], [28, 15.6]], 1.5, "trail", { jitter: 0.12, seed: 72 });
  c.stroke([[1, 14], [3, 14]], 1.5, "trail");
  // Stone square at the jetty root and the jetty itself.
  c.rect(26, 14, 37, 18, "stoneWarm"); c.rect(27, 15, 36, 17, "flag");
  c.rect(31, 19, 33, 30, "woodWeathered");
  c.rect(31, 18, 33, 18, "woodWeathered");
  c.disc(32, 31, 5.0, "woodWeathered"); c.disc(32, 31, 3.8, "woodHall");
  c.paint((x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 31) < 1.6, "rugRed");
  // East dock, west fishing platform, stream outflow and its bridge.
  c.rect(52, 30, 58, 32, "woodWeathered");
  c.rect(5, 29, 12, 35, "woodWeathered");
  c.rect(12, 31, 14, 33, "woodWeathered");
  c.stroke([[11, 47], [10, 44.5], [9, 41], [8, 38], [6, 36]], 1.2, "wRiverWall", { jitter: 0.2, seed: 73 });
  c.stroke([[11, 47], [10, 44.5], [9, 41], [8, 38]], 2.6, (x, y) => (c.isFloorAt(x, y) ? "riverbank" : null), { jitter: 0.15, seed: 74 });
  c.rect(6, 43, 13, 46, "grassLush");

  // ------------------------------------------------------------- buildings (north shore)
  c.hull([[7, 6, 14, 11]], { wall: "wWoodRed", floor: "woodPale", doors: [[10, 12], [11, 12]], doorFloor: "stoneWarm" });
  c.hull([[17, 5, 24, 10]], { wall: "wPlasterWhite", floor: "woodPale", doors: [[20, 11]], doorFloor: "stoneWarm" });
  c.hull([[26, 7, 37, 12]], { wall: "wWoodDark", floor: "woodHall", doors: [[31, 13], [32, 13]], doorFloor: "stoneWarm" });
  c.hull([[40, 6, 47, 11]], { wall: "wPlasterBlue", floor: "woodPale", doors: [[43, 12], [44, 12]], doorFloor: "stoneWarm" });
  c.hull([[50, 12, 58, 18]], { wall: "wWoodBlue", floor: "woodWorn", doors: [[54, 19], [55, 19]], doorFloor: "woodDark" });
  c.hull([[50, 4, 56, 8]], { wall: "wBrickWarm", floor: "woodPale", doors: [[53, 9]], doorFloor: "stoneWarm" });
  // West: the fishing hut on stilts.
  c.hull([[6, 30, 9, 33]], { wall: "wWood", floor: "woodWorn", doors: [[10, 31], [10, 32]], doorFloor: "woodWeathered" });
  // East dock: two moored boats.
  c.poly([[53, 33], [58, 33], [59, 34.5], [58, 36], [53, 36]], "wWoodDark"); c.poly([[54, 34], [58, 34], [58, 35], [54, 35]], "woodPale"); c.set(55, 33, "woodDark");
  c.poly([[46, 24], [52, 24], [53, 25.5], [52, 27], [46, 27]], "wWoodBlue"); c.poly([[47, 25], [52, 25], [52, 26], [47, 26]], "woodPale"); c.set(50, 28, "woodDark"); c.rect(50, 28, 50, 29, "woodWeathered");
  // The pavilion: roof posts are objects below.
  // ------------------------------------------------------------- reserve
  c.reserveRect(31, 15, 33, 30); c.reserveRect(1, 13, 8, 15); c.reserveRect(30, 14, 34, 18);
  c.reserveTerrain(["trail"], 0);
  c.reserveRect(11, 43, 13, 46); c.reserveRect(10, 30, 14, 33);

  // ------------------------------------------------------------- the pavilion (primary landmark)
  c.putAll([["stone-column", 29, 29], ["stone-column", 35, 29], ["stone-column", 29, 33], ["stone-column", 35, 33], ["temple-bell", 32, 33]]);
  c.tryAll([["bench", 30, 31], ["bench", 34, 31], ["stone-lantern", 32, 36], ["stone-lantern", 28, 31], ["stone-lantern", 36, 31]]);
  // Jetty lanterns.
  for (const y of [20, 24, 28]) { c.put("stone-lantern", 30, y); c.put("stone-lantern", 34, y); }
  // ------------------------------------------------------------- the tea house and square
  c.tryAll([["longCup", 28, 8], ["roundCup", 33, 8], ["chair", 32, 8], ["chair", 34, 8], ["hearth", 36, 8], ["cupboard", 27, 10], ["lowTableTea", 29, 11], ["lowTableTea", 35, 11], ["bench", 28, 17], ["bench", 35, 17], ["stone-lantern", 27, 18], ["stone-lantern", 36, 18], ["tea-stand", 30, 12], ["tea-stand", 34, 12], ["tree", 25, 13], ["tree", 38, 14]]);
  // Houses.
  c.tryAll([["bedRed", 8, 7], ["hearth", 13, 7], ["roundCup", 10, 9], ["chair", 9, 9], ["chair", 11, 9], ["cupboard", 8, 10]]);
  c.tryAll([["bedBlue", 18, 6], ["bedGreen", 19, 6], ["wardrobe", 23, 6], ["longBook", 21, 8], ["chair", 20, 9], ["bookshelf", 22, 6]]);
  c.tryAll([["hearth", 41, 7], ["bedRed", 45, 7], ["longPottery", 43, 9], ["cupboard", 46, 9], ["chair", 42, 9]]);
  c.tryAll([["bedBlue", 51, 5], ["hearth", 55, 5], ["roundCup", 53, 7], ["chair", 52, 7]]);
  c.tryAll([["crate-stack", 51, 14], ["barrel-stack", 52, 14], ["driftwood-pile", 55, 15], ["handcart", 57, 14], ["bamboo-screen", 53, 16], ["crate-stack", 57, 16]]);
  c.tryAll([["bedRed", 7, 31], ["longFish", 8, 33], ["barrel-stack", 9, 30]]);
  // Boats and docks.
  c.tryAll([["barrel-stack", 53, 31], ["crate-stack", 57, 31], ["stone-lantern", 58, 30], ["crate-stack", 55, 34], ["barrel-stack", 57, 34], ["crate-stack", 48, 25]]);
  // West platform, reeds and nets.
  c.tryAll([["bamboo-screen", 6, 34], ["barrel-stack", 11, 35], ["stone-lantern", 13, 30], ["driftwood-pile", 5, 28], ["handcart", 4, 36]]);
  // Willows and trees round the lake and across the south shore.
  c.tryAll([["willow", 18, 22], ["willowGold", 46, 22], ["willow", 14, 40], ["willowGold", 50, 40], ["willow", 24, 44], ["willowGold", 40, 44], ["willow", 31, 46], ["tree", 3, 20], ["tree", 60, 24], ["treeAutumn", 58, 42], ["treeAutumn", 4, 40], ["tree", 61, 10], ["tree", 3, 5], ["bench", 16, 44], ["bench", 48, 44], ["stone-lantern", 15, 45], ["stone-lantern", 49, 45]]);
  c.scatter(["tree", "treeLight", "conifer", "willow"], { region: (x, y) => lakeD(x, y) > 1.55 && !(inR(x, y, 1, 12, 9, 16)) && (y > 19 || x < 6 || x > 58 || y < 4), count: 44, spacing: 3.1, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.scatter(["hedge-block", "standing-stone", "fallen-log"], { region: (x, y) => lakeD(x, y) > 1.45 && y > 18, count: 8, spacing: 4, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });

  const repair = c.ensureConnected(() => "wRock");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- decoration
  c.decoAll([["candle", 29, 8], ["cup", 28, 9], ["dish-set", 33, 9], ["bread-tray", 34, 9], ["hanging-lantern", 28, 12], ["hanging-lantern", 36, 12], ["hanging-lantern", 31, 13], ["hanging-lantern", 32, 13], ["signboard", 33, 14], ["cushion", 29, 12], ["cushion", 35, 12], ["rug", 31, 10], ["rug", 32, 10]]);
  c.decoAll([["bell-rope", 0, 0]].filter(([n]) => n !== "bell-rope"));
  c.decoAll([["knot-charm", 31, 32], ["knot-charm", 33, 32], ["offering-tray", 31, 34], ["incense-burner", 33, 34], ["prayer-paper", 30, 33], ["prayer-paper", 34, 33], ["candle-cluster", 32, 30], ["moon-symbol", 32, 28]]);
  c.decoAll([["fish-basket", 54, 31], ["rope-coil", 56, 31], ["fish-basket", 55, 36 - 1], ["bucket", 53, 30], ["rope-coil", 12, 32], ["fish-basket", 7, 32], ["fish-basket", 6, 31], ["rope-coil", 9, 29], ["bucket", 11, 34]]);
  c.decoAll([["blanket", 8, 7], ["cup", 10, 9], ["candle", 13, 8], ["sack", 22, 7], ["scroll", 21, 8], ["blanket", 19, 6], ["potted-plant", 10, 13], ["potted-plant", 12, 13], ["flowerbed-border", 20, 12], ["potted-plant", 43, 13], ["potted-plant", 45, 13], ["broom", 53, 11]]);
  c.decoAll([["sack", 52, 14], ["rope-coil", 54, 16], ["fish-basket", 56, 17], ["bucket", 51, 17], ["wheat-sheaf", 48, 13], ["firewood", 49, 12]]);
  // Water-edge life.
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "water-lily", "duckweed", "lotus"], { region: (x, y) => lakeD(x, y) > 0.8 && lakeD(x, y) < 1.18, count: 70, spacing: 1.4, allowOn: s => [c.tok("shallow"), c.tok("riverbank"), c.tok("dirt")].includes(s) });
  c.scatterDeco(["lily-pad", "water-lily", "lotus"], { region: (x, y) => lakeD(x, y) > 0.6 && lakeD(x, y) < 1.0, count: 30, spacing: 1.9, allowOn: s => [c.tok("shallow")].includes(s) });
  c.scatterDeco(["wildflower-cluster", "daisy", "tulip", "flower", "clover-patch", "tall-grass", "grass-tuft"], { region: (x, y) => lakeD(x, y) > 1.2, count: 110, spacing: 1.7, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter"], { region: (x, y) => c.get(x, y) === c.tok("trail") || c.get(x, y) === c.tok("dirt"), count: 24, spacing: 3 });
  c.scatterDeco(["seashell-scatter", "pebble-cluster", "reed-clump"], { region: (x, y) => lakeD(x, y) > 1.0 && lakeD(x, y) < 1.16, count: 12, spacing: 2.4, allowOn: s => [c.tok("riverbank")].includes(s) });

  // ------------------------------------------------------------- lights
  const gold = "#ffc070", rose = "#ff8a7a", lamp = "#ffd080", lakeGlow = "#ffb0a0";
  c.light(32, 31, 6.5, lamp, 0.6, { flicker: 0.05 });
  c.light(32.5, 33, 3, "#ffe8b0", 0.5, { flicker: 0.07 });
  for (const y of [20.5, 24.5, 28.5]) for (const x of [30.5, 34.5]) c.light(x, y, 2.8, lamp, 0.36, { flicker: 0.06 });
  c.light(32, 20, 14, lakeGlow, 0.22); c.light(20, 32, 8, lakeGlow, 0.26); c.light(44, 32, 8, lakeGlow, 0.26); c.light(32, 38, 9, "#ff9a8a", 0.22);
  c.light(31.5, 10, 4.5, gold, 0.5, { flicker: 0.05 }); c.light(11, 9, 3.4, gold, 0.4); c.light(21, 8, 3.4, gold, 0.4); c.light(43.5, 9, 3.4, gold, 0.4); c.light(54.5, 15, 3.6, gold, 0.4); c.light(53, 7.5, 3.2, gold, 0.38); c.light(7.5, 32, 3, gold, 0.4);
  for (const [x, y] of [[27.5, 15.5], [36.5, 15.5], [58.5, 30.5], [13.5, 30.5], [15.5, 45.5], [49.5, 45.5]]) c.light(x, y, 3, lamp, 0.34, { flicker: 0.06 });
  c.light(8, 20, 9, "#ffb860", 0.2); c.light(56, 22, 9, "#ffb860", 0.2); c.light(14, 44, 7, "#ffa070", 0.2);

  const scene = {
    id: "fm10-07-golden-lake",
    name: "湖畔の村 — 夕映えの湖",
    description: "Long golden-hour light: a peach-pink sky reflected on the lake, lanterns just lit along the jetty and the ring path, the bell pavilion glowing at the middle of the water.",
    coreStyle: {
      theme: "core:scene-waterways-coast",
      decorationDensity: 0,
      palette: { base: "#7a6a62", secondary: "#a8887a", line: "#ffe6d0", accent: "#e0704a", emissive: "#ffd080", outline: "#2a1e1e", body: "#9a7050", surface: "#e0c8a8", trim: "#4a3028", metal: "#a8a098", fabric: "#c8584a", detail: "#f0d8b8", light: "#ffe0a8", leaf: "#6a8a48", stem: "#5a4030", petal: "#f4a898" }
    },
    lighting: { ambientColor: "#ffc898", ambientIntensity: 0.74 },
    fog: { mode: "low-ground", color: "#ffc4a8", opacity: 0.09, speed: 0.02, scale: 1.6 },
    colorGrading: [{ type: "color-tint", color: "#ff9a5a", strength: 0.11 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.2, blur: 1.3 }, { type: "vignette", strength: 0.26 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "axis", "reveal"],
    densityClass: "sparse",
    themeStatement: "夕映えの湖を環状の小径がぐるりと囲み、北岸の茶屋の広場から長い桟橋が湖の真ん中の月見の東屋へまっすぐ延びる村。北岸の家々、東の舟着き場と舟小屋、西の葦原に建つ高床の漁師小屋、南の柳と小川の橋。広々として人は少なく、灯籠が点き始める。",
    primaryLandmark: { type: "jetty-pavilion", description: "湖の中央に桟橋の先で灯る月見の東屋（四本の柱、鐘、赤い敷物。茶屋の広場から桟橋の軸線で見通せる）", cells: [[32, 33]], viewOnly: false },
    anchors: {
      entry: { x: 2, y: 14, passableRequired: true, note: "西の村口。湖への道が丘を越えて水面に開ける" },
      primaryLandmarkAccess: { x: 32, y: 30, passableRequired: true, note: "桟橋の突き当たり、東屋の北口" },
      exit: null,
      secondaryLandmarks: [
        { id: "square", x: 32, y: 16, note: "茶屋の広場（桟橋の付け根）" },
        { id: "teaHouse", x: 31, y: 10, note: "茶屋の座敷" },
        { id: "houseWest", ...near(c, 10, 8), note: "西の家" },
        { id: "houseNorth", x: 20, y: 9, note: "北の家" },
        { id: "houseEast", ...near(c, 43, 8), note: "東の家" },
        { id: "boathouse", x: 54, y: 15, note: "舟小屋の中" },
        { id: "eastDock", x: 55, y: 31, note: "東の舟着き場" },
        { id: "fishHut", x: 8, y: 32, note: "葦原の高床の漁師小屋" },
        { id: "westPlatform", x: 12, y: 32, note: "西の高床の足場" },
        { id: "bridge", x: 10, y: 45, note: "南の小川の橋" },
        { id: "southShore", ...near(c, 32, 46), note: "南岸の柳の下" },
        { id: "eastShore", ...near(c, 56, 24), note: "東岸の小径" }
      ],
      activityZones: [{ id: "teaSquare", x: 32, y: 16 }],
      quietZones: [{ id: "southWillows", ...near(c, 32, 46) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "square"], ["square", "teaHouse"], ["entry", "houseWest"], ["entry", "houseNorth"], ["entry", "houseEast"], ["entry", "boathouse"], ["entry", "eastDock"],
      ["entry", "fishHut"], ["entry", "westPlatform"], ["entry", "bridge"], ["entry", "southShore"], ["entry", "eastShore"]
    ],
    protectedRoutes: [
      { id: "road-to-square", from: "entry", to: "square", waypoints: [[2, 14], [2, 15], [30, 15], [30, 16], [32, 16]].filter((p, i, a) => i === 0 || p[0] === a[i - 1][0] || p[1] === a[i - 1][1]), minWidth: 2, purpose: "西の村口から湖畔の道を通って茶屋の広場へ" },
      { id: "jetty", from: "square", to: "primaryLandmarkAccess", waypoints: [[32, 16], [32, 30]], minWidth: 2, purpose: "茶屋の広場から桟橋を湖の中央の東屋へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 32.5, y: 26.5, zoom: 0.62, player: { x: 32.5, y: 20.5 }, note: "Primary Landmark: the moon-viewing pavilion at the end of the long jetty, reflected in the lake at sunset." },
      { name: "arrival", x: 8.5, y: 14.5, zoom: 0.85, player: { x: 2.5, y: 14.5 }, note: "Entry: the west village gate and the shore road." },
      { name: "square", x: 32.5, y: 12.5, zoom: 0.8, player: { x: 32.5, y: 16.5 }, note: "Tea house square at the root of the jetty." },
      { name: "boathouse", x: 53.5, y: 17.5, zoom: 0.8, player: { x: 54.5, y: 20.5 }, note: "Boathouse and the east dock." },
      { name: "fish-hut", x: 9.5, y: 32.5, zoom: 0.85, player: { x: 12.5, y: 32.5 }, note: "The reed-bed fishing hut on stilts." },
      { name: "south-shore", x: 24.5, y: 43.5, zoom: 0.8, player: { x: 24.5, y: 46.5 }, note: "South shore willows and the stream." },
      { name: "overview", x: 32, y: 25, zoom: 0.3, player: { x: 32.5, y: 20.5 }, note: "Zoomed-out gameplay overview showing the ring path round the lake." }
    ],
    visualSelfQa: selfQa([
      "湖の中央の月見の東屋（四本の柱、鐘、赤い敷物の灯り）は、茶屋の広場から桟橋の軸線で見通せ、representative で暗い水面の中央に暖かく光る主役として読める。",
      "北岸の家々と茶屋、東の舟小屋と舟着き場、西の高床の漁師小屋と葦、南の柳と小川の橋、環状の小径が揃い、湖畔の村として読める。",
      "西の村口から湖畔の道が茶屋の広場へ、そこから桟橋が東屋へまっすぐ。環状の小径は湖を一周。blocking なし。",
      "葦と蓮は水際、灯籠は桟橋と小径、魚籠と縄は舟着き場と漁師小屋、花は草地に限定した。",
      "人と物は少なく、広い水面と草地を余白にした。低密度。",
      "遮蔽は壁、家具、柵、樹木、深い水だけ。浅瀬と桟橋は通れる。collision overlay と screenshot に意味論ズレなし。",
      "夕映えの橙と桃色の湖面。月夜の森や霧の港とは異なる広々とした景。",
      "ring（環状の小径）+ axis（桟橋）+ reveal（丘を越えて湖に開く）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function lakesideSource() {
  const { c, scene, review } = designLakeside();
  return townSource(c, {
    canonicalId: "FM10-07", id: "fm10-07", name: "湖畔の村",
    description: "夕映えの湖を環状の小径が囲み、北岸の茶屋の広場から長い桟橋が湖の真ん中の月見の東屋へ延びる村。東の舟小屋、西の高床の漁師小屋、南の柳と小川の橋まで、広々とした静かな湖畔。",
    tags: ["village", "lake", "jetty", "ring", "sunset"], scene, review
  });
}
