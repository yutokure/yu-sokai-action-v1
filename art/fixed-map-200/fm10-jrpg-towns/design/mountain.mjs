// FM10-06 山間の小村 — a mountain hamlet climbing four terraces to an old stone windmill (M, 50x56).
//
// The village is laid out as a switchback: each retaining-wall band has one stair
// gap, alternately east and west, so the way up zig-zags across a farm terrace, the
// village green, a spring and orchard terrace, to the mill on the highest shelf.
// Few houses, lots of air: sparse, crisp, early-morning light with snow on the ridge.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 50, H = 56;

export function designMountain() {
  const c = new Town({ width: W, height: H, seed: 1006 });
  const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  // Stair gaps: band y -> gap x range.
  const bands = [[44, 45, 38, 40], [35, 36, 9, 11], [26, 27, 38, 40], [17, 18, 9, 11]];
  const ridgeEdge = y => 5 + 2.5 * Math.sin(y * 0.35) + c.noise(0, y, 3, 1) * 2;     // west cliff
  const ridgeEdgeE = y => 44 - 2.5 * Math.sin(y * 0.3 + 1) - c.noise(9, y, 3, 1) * 2; // east cliff

  // ------------------------------------------------------------- ground
  const ground = (x, y) => {
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return "wCliff";
    if (y <= 3) return c.noise(x, y, 2.5, 2) > 0.45 ? "wCliff" : "wRock";
    if (x < ridgeEdge(y) - (y < 16 ? 2 : 0)) return c.noise(x, y, 3, 2) > 0.55 ? "wCliff" : "wRock";
    if (x > ridgeEdgeE(y) + (y < 16 ? 2 : 0)) return c.noise(x + 9, y, 3, 2) > 0.55 ? "wCliff" : "wRock";
    for (const [y0, y1, g0, g1] of bands) {
      if (y >= y0 && y <= y1) return x >= g0 && x <= g1 ? "stoneFloor" : (c.noise(x, y, 2, 1) > 0.5 ? "wStoneMoss" : "wStone");
    }
    const n = c.noise(x, y, 5, 2);
    if (y >= 46) return n > 0.62 ? "grassLush" : n > 0.3 ? "grass" : "meadow";
    if (y >= 37) return "farmland";
    if (y >= 28) return n > 0.7 ? "meadow" : "grass";
    if (y >= 19) return n > 0.6 ? "grassDeep" : "grass";
    return n > 0.62 ? "roughRock" : n > 0.35 ? "grassDry" : "grass";
  };
  c.paint(() => true, ground);
  // Snow on the ridge shoulders.
  c.paint((x, y) => y >= 4 && y <= 10 && (x < 14 || x > 36) && c.get(x, y) && c.isFloorAt(x, y) && c.noise(x, y, 3, 2) > 0.45, "snow");
  // Switchback trail: gap to gap on each terrace (painted before the buildings, which then respect it).
  const trail = (pts, r = 1.05) => c.stroke(pts, r, "trail", { jitter: 0.12, seed: 31 });
  trail([[25, 54], [25, 50], [26, 47.2], [39, 46.8], [39, 43], [32, 40.2], [22, 38.2], [11, 36.8], [10, 35]]);
  trail([[10, 34], [13, 33.4], [24, 33.4], [34, 33.4], [37.5, 31], [39, 28.6], [39, 25.5]]);
  trail([[39, 25.5], [35, 24.7], [24, 24.7], [14, 23.8], [11, 21], [10, 18]]);
  trail([[10, 16], [14, 14.6], [22, 14.4], [26.5, 14.3]]);
  // Stream across the entrance terrace (plank bridge on the trail) and the mill pond.
  const stream = [[1, 51], [10, 50.5], [20, 51], [30, 50], [40, 51], [48, 50.2]];
  c.stroke(stream, 1.3, "wRiverWall", { jitter: 0.25, seed: 40 });
  c.stroke(stream, 2.4, (x, y) => (c.isFloorAt(x, y) ? "riverbank" : null), { jitter: 0.2, seed: 41 });
  c.rect(24, 48, 26, 52, "woodWeathered");
  c.disc(15.5, 8.5, 3.0, "riverbank"); c.disc(15.5, 8.5, 2.2, "shallow"); c.disc(15.5, 8.5, 1.0, "wDeep");

  // ------------------------------------------------------------- buildings
  // T0: the shepherd's hut (door on the trail side).
  c.hull([[6, 47, 9, 48]], { wall: "wWood", floor: "woodWorn", doors: [[10, 47]], doorFloor: "woodDark" });
  // T1: farmhouse (door onto the trail) and barn.
  c.hull([[6, 40, 13, 43]], { wall: "wWoodRed", floor: "woodPale", doors: [[10, 39], [11, 39]], doorFloor: "stoneWarm" });
  c.hull([[20, 41, 25, 43]], { wall: "wWoodDark", floor: "woodWorn", doors: [[26, 42]], doorFloor: "woodDark" });
  // T2: a house and the elder's hall, doors onto the trail; the green between them has the well and bell.
  c.hull([[14, 29, 18, 31]], { wall: "wPlaster", floor: "woodPale", doors: [[16, 32]], doorFloor: "stoneWarm" });
  c.hull([[26, 29, 33, 31]], { wall: "wBrickWarm", floor: "woodHall", doors: [[29, 32], [30, 32]], doorFloor: "stoneWarm" });
  // T3: the shrine hall on its stone apron, door onto the trail.
  c.rect(30, 19, 40, 22, "stoneFloor"); c.rect(31, 19, 39, 22, "stoneWarm");
  c.hull([[33, 19, 37, 21]], { wall: "wStone", floor: "stoneWarm", doors: [[35, 22]], doorFloor: "flag" });
  // T4: the windmill: a round stone tower with a doorway, a millstone yard and a pond.
  c.hull([{ disc: [27, 9.5, 3.4] }], { wall: "wPlasterWhite", floor: "woodPale", doors: [[26, 13], [27, 13]], doorFloor: "woodDark" });   // a whitewashed mill house
  c.rect(22, 14, 31, 15, "stoneFloor");

  // ------------------------------------------------------------- reserve
  c.reserveTerrain(["trail"], 0);
  for (const [y0, y1, g0, g1] of bands) c.reserveRect(g0 - 1, y0 - 1, g1 + 1, y1 + 1);
  c.reserveRect(26, 13, 27, 16); c.reserveRect(24, 47, 26, 53);

  // ------------------------------------------------------------- the windmill (primary landmark)
  c.putAll([["wind-pump", 27, 11], ["crate-stack", 25, 8], ["barrel-stack", 29, 8], ["longBread", 25, 10]]);
  c.tryAll([["wind-pump", 23, 14], ["wind-pump", 31, 14], ["bench", 24, 13], ["crate-stack", 21, 15], ["crate-stack", 32, 15], ["handcart", 29, 15], ["barrel-stack", 22, 15], ["stone-lantern", 21, 13], ["stone-lantern", 32, 13]]);
  // ------------------------------------------------------------- T3 shrine and spring
  c.tryAll([["stone-lantern", 31, 20], ["stone-lantern", 39, 20], ["shrine-altar", 35, 19], ["guardian-statue", 33, 23], ["guardian-statue", 37, 23], ["torii", 35, 26 - 1], ["bonsai-pedestal", 34, 20], ["stone-lantern", 31, 23], ["stone-lantern", 39, 23]].filter(([n]) => n !== "torii"));
  c.tryAll([["tree", 14, 21], ["tree", 24, 21], ["tree", 21, 19], ["treeBlossom", 26, 21], ["treeBlossom", 12, 22], ["treeBlossom", 17, 19], ["conifer", 9, 22], ["conifer", 42, 21], ["fallen-log", 27, 22]]);
  // Hot spring: a stone-rimmed pool with a bench.
  c.disc(18, 21.5, 2.8, "stoneMoss"); c.disc(18, 21.5, 1.9, "shallow");
  c.tryAll([["bench", 16, 19], ["tea-stand", 21, 22], ["stone-lantern", 15, 22], ["bamboo-screen", 19, 19]]);
  // ------------------------------------------------------------- T2 village green
  c.tryAll([["well", 21, 30], ["temple-bell", 23, 31], ["bench", 20, 28], ["bench", 22, 29], ["stone-lantern", 19, 32], ["handcart", 36, 30], ["barrel-stack", 35, 31], ["stone-lantern", 25, 32]]);
  c.putAll([["hearth", 27, 29], ["longBook", 30, 30], ["chair", 29, 30], ["bedRed", 32, 29], ["cupboard", 31, 29]]);
  c.tryAll([["hearth", 15, 29], ["bedBlue", 17, 29], ["roundCup", 15, 31], ["chair", 14, 31]]);
  c.tryAll([["tree", 12, 29], ["tree", 24, 34 - 1], ["treeAutumn", 37, 29], ["treeAutumn", 9, 31], ["conifer", 41, 31], ["conifer", 8, 34]]);
  // ------------------------------------------------------------- T1 farm
  c.tryAll([["bedRed", 7, 41], ["hearth", 9, 42], ["roundCup", 12, 41], ["chair", 11, 41], ["cupboard", 7, 42], ["bench", 12, 42]]);
  c.tryAll([["crate-stack", 21, 42], ["barrel-stack", 22, 43], ["handcart", 24, 42], ["crate-stack", 24, 41]]);
  c.tryAll([["tribal-totem", 33, 41], ["crate-stack", 17, 42], ["handcart", 29, 42], ["stone-lantern", 16, 41], ["well", 36, 41], ["bench", 14, 41]]);
  for (let x = 28; x <= 36; x += 2) c.put("hedge-block", x, 38);
  // ------------------------------------------------------------- T0 entrance
  c.tryAll([["bedRed", 6, 47], ["hearth", 9, 48], ["chair", 8, 48], ["barrel-stack", 12, 48], ["stone-lantern", 23, 47], ["stone-lantern", 27, 47], ["tree", 12, 47], ["tree", 33, 48], ["conifer", 4, 46], ["conifer", 40, 48], ["conifer", 8, 54], ["conifer", 42, 53], ["fallen-log", 30, 47], ["giant-stump", 35, 53]]);
  // Mountain scatter: pines and boulders.
  const open = (x, y) => c.isFloorAt(x, y) && c.get(x, y) !== c.tok("trail") && c.get(x, y) !== c.tok("stoneFloor");
  c.scatter(["conifer", "coniferBlue", "standing-stone"], { region: (x, y) => open(x, y) && (x < ridgeEdge(y) + 4 || x > ridgeEdgeE(y) - 4), count: 26, spacing: 3, allowOn: s => ![c.tok("farmland"), c.tok("woodWeathered"), c.tok("shallow"), c.tok("riverbank")].includes(s) });
  c.scatter(["rock", "standing-stone", "desert-rock-spire"].filter(n => n !== "rock"), { region: (x, y) => y <= 14 && open(x, y), count: 6, spacing: 4 });
  c.scatter(["hedge-block", "tree"], { region: (x, y) => y >= 46 && open(x, y) && x > 4 && x < 46, count: 6, spacing: 5, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow")].includes(s) });

  const repair = c.ensureConnected(() => "wRock");
  c.seal("wCliff");

  // ------------------------------------------------------------- decoration
  c.decoAll([["sack", 24, 9], ["sack", 30, 9], ["wheat-sheaf", 22, 13], ["wheat-sheaf", 32, 13], ["bread-tray", 25, 11], ["rope-coil", 29, 12], ["broom", 26, 13], ["signboard", 24, 14], ["incense-burner", 26, 8], ["wheat-sheaf", 28, 15]]);
  c.decoAll([["prayer-paper", 34, 20], ["prayer-paper", 36, 20], ["offering-tray", 35, 21], ["incense-burner", 33, 21], ["incense-burner", 37, 21], ["ritual-bowl", 35, 22], ["knot-charm", 31, 22], ["knot-charm", 39, 22], ["candle", 34, 19]]);
  c.decoAll([["steam-vent", 18, 20], ["steam-vent", 21, 23], ["steam-vent", 19, 23], ["steam-vent", 16, 21], ["pebble-cluster", 17, 22], ["towel", 0, 0]].filter(([n]) => n !== "towel"));
  c.decoAll([["bucket", 21, 30], ["rope-coil", 21, 31], ["signboard", 24, 29], ["flowerbed-border", 22, 29], ["flowerbed-border", 17, 30], ["candle", 25, 32], ["scroll", 29, 31], ["cup", 28, 31], ["potted-herb", 27, 29], ["potted-herb", 29, 29]]);
  c.decoAll([["potted-plant", 10, 34], ["potted-plant", 12, 34], ["broom", 14, 31], ["bucket", 8, 33], ["herb-clump", 13, 28], ["potted-herb", 43, 29], ["wheat-sheaf", 41, 35], ["firewood", 47, 31], ["firewood", 46, 35], ["sack", 40, 34], ["blanket", 44, 31]]);
  c.decoAll([["wheat-sheaf", 8, 38], ["sack", 6, 38], ["bucket", 5, 39], ["firewood", 14, 40], ["candle", 12, 42], ["blanket", 8, 40], ["wheat-sheaf", 30, 40], ["wheat-sheaf", 33, 40], ["sack", 36, 40], ["tool-set", 32, 43], ["rope-coil", 29, 43]]);
  for (let y = 38; y <= 43; y += 1) for (let x = 16; x <= 38; x++) {
    if (!c.isFloorAt(x, y) || c.get(x, y) !== c.tok("farmland")) continue;
    if ((x + y * 3) % 4 === 0) c.deco(["crop-shoots", "seedling", "wheat-sheaf", "pumpkin-vine", "herb-clump"][(x * 5 + y) % 5], x, y);
  }
  for (let y = 38; y <= 43; y++) for (let x = 2; x <= 5; x++) if (c.get(x, y) === c.tok("farmland") && (x + y) % 3 === 0) c.deco(["crop-shoots", "seedling", "sunflower"][(x + y) % 3], x, y);
  c.decoAll([["rope-coil", 36, 49], ["bucket", 37, 50], ["firewood", 38, 48], ["fish-basket", 28, 49], ["lily-pad", 0, 0]].filter(([n]) => n !== "lily-pad"));
  c.scatterDeco(["tall-grass", "grass-tuft", "wildflower-cluster", "daisy", "clover-patch", "herb-clump"], { region: (x, y) => y >= 19 && y <= 54 && c.get(x, y) !== c.tok("farmland"), count: 80, spacing: 1.9, allowOn: s => [c.tok("grass"), c.tok("grassLush"), c.tok("meadow"), c.tok("grassDeep")].includes(s) });
  c.scatterDeco(["grass-tuft", "pebble-cluster", "lichen-patch", "snow-drift", "ice-crystals"], { region: (x, y) => y <= 18, count: 34, spacing: 2, allowOn: s => [c.tok("roughRock"), c.tok("grassDry"), c.tok("snow"), c.tok("grass")].includes(s) });
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "duckweed"], { region: (x, y) => (y >= 48 && y <= 53) || Math.hypot(x - 15.5, y - 9.5) < 4, count: 14, spacing: 1.8, allowOn: s => [c.tok("riverbank"), c.tok("shallow")].includes(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter"], { region: (x, y) => c.get(x, y) === c.tok("trail"), count: 16, spacing: 3 });

  // ------------------------------------------------------------- lights
  const sun = "#fff2d4", warm = "#ffc78a";
  c.light(27, 11, 7, sun, 0.5); c.light(27, 14, 4.5, warm, 0.4, { flicker: 0.05 });
  c.light(35, 22, 5.5, sun, 0.34); c.light(19.5, 21.5, 4.5, "#bfe8ff", 0.4); c.light(20, 31, 6, sun, 0.3); c.light(28, 32, 3.4, warm, 0.45, { flicker: 0.06 });
  c.light(11, 31, 3, warm, 0.36); c.light(43, 32, 3, warm, 0.36); c.light(10, 41, 3.2, warm, 0.4); c.light(32, 42, 3, warm, 0.3); c.light(37, 49, 3, warm, 0.4);
  c.light(25, 50, 6, "#cfe8ff", 0.28); c.light(15.5, 9.5, 4.2, "#bfe8ff", 0.34);
  for (const [x, y] of [[22, 21], [28, 24], [14, 29], [36, 34], [20, 42], [30, 45], [12, 44], [34, 18]]) c.light(x, y, 5, sun, 0.2);
  c.light(8, 47.5, 3, warm, 0.32); c.light(16.5, 32, 3, warm, 0.32); c.light(35.5, 20.5, 3.2, warm, 0.34, { flicker: 0.05 }); c.light(22.5, 42, 3, warm, 0.3); c.light(21.5, 22.5, 3, "#bfe8ff", 0.3); c.light(23.5, 31, 3, warm, 0.3);
  for (const [x, y] of [[10, 12], [40, 15], [25, 40], [8, 47], [42, 40]]) c.light(x, y, 7, sun, 0.2);

  const scene = {
    id: "fm10-06-ridge-morning",
    name: "山間の小村 — 稜線の朝",
    description: "A crisp, clear early morning on the mountainside: cold blue shade, low warm sun on the terraces, snow on the ridge, steam rising from the spring.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#5a7a6a", secondary: "#8aa090", line: "#eef2ea", accent: "#c8663a", emissive: "#fff2d4", outline: "#1f2e2a", body: "#8a7050", surface: "#d4c8aa", trim: "#4a3a28", metal: "#98a0a0", fabric: "#a8503a", detail: "#e4e0cc", light: "#fff6dc", leaf: "#4f8248", stem: "#5a4030", petal: "#f0b0b8" }
    },
    lighting: { ambientColor: "#dfe9ff", ambientIntensity: 0.88 },
    fog: { mode: "low-ground", color: "#e8f2ff", opacity: 0.1, speed: 0.025, scale: 1.7 },
    colorGrading: [{ type: "color-tint", color: "#b8d4ff", strength: 0.06 }, { type: "contrast", strength: 0.12 }, { type: "vignette", strength: 0.22 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["layered", "reveal", "switchback"],
    densityClass: "sparse",
    themeStatement: "山腹の四段のテラスを、階段の切れ目が左右交互に並ぶつづら折りで登っていく小さな村。小川の板橋、畑の段、鐘と井戸のある広場、湯けむりの湧き水と社、最上段の石造りの風車小屋。家は数軒、あとは草地と松、澄んだ朝の空気。",
    primaryLandmark: { type: "windmill", description: "最上段の丸い白壁の風車小屋（三基の風車の機械、石臼の前庭、背後は雪の稜線。つづら折りを登りきった突き当たりに現れる）", cells: [[27, 11]], viewOnly: false },
    anchors: {
      entry: { x: 25, y: 54, passableRequired: true, note: "谷の入口。板橋の手前の小道" },
      primaryLandmarkAccess: { x: 26, y: 13, passableRequired: true, note: "風車小屋の戸口の前庭" },
      exit: null,
      secondaryLandmarks: [
        { id: "bridge", x: 25, y: 50, note: "小川の板橋" },
        { id: "stairs1Low", x: 39, y: 46, note: "第一の階段（東）の下" },
        { id: "stairs1High", x: 39, y: 43, note: "第一の階段の上" },
        { id: "farmhouse", x: 10, y: 41, note: "農家の土間" },
        { id: "stairs2Low", x: 10, y: 37, note: "第二の階段（西）の下" },
        { id: "stairs2High", x: 10, y: 34, note: "第二の階段の上" },
        { id: "bell", ...near(c, 18, 32), note: "鐘の広場" },
        { id: "elder", x: 28, y: 31, note: "長老の家の囲炉裏" },
        { id: "stairs3Low", x: 39, y: 28, note: "第三の階段（東）の下" },
        { id: "stairs3High", x: 39, y: 25, note: "第三の階段の上" },
        { id: "spring", ...near(c, 19, 24), note: "湯けむりの湧き水" },
        { id: "shrine", x: 35, y: 23, note: "社の前" },
        { id: "stairs4Low", x: 10, y: 19, note: "第四の階段（西）の下" },
        { id: "stairs4High", x: 10, y: 16, note: "第四の階段の上" },
        { id: "millPond", ...near(c, 18, 12), note: "水車池のほとり" },
        { id: "shepherd", x: 7, y: 47, note: "羊飼いの小屋" }
      ],
      activityZones: [{ id: "villageGreen", ...near(c, 20, 31) }],
      quietZones: [{ id: "ridge", ...near(c, 12, 8) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "bridge"], ["bridge", "stairs1Low"], ["stairs1High", "farmhouse"], ["farmhouse", "stairs2Low"], ["stairs2High", "bell"], ["bell", "elder"], ["elder", "stairs3Low"],
      ["stairs3High", "spring"], ["spring", "shrine"], ["shrine", "stairs4Low"], ["stairs4High", "millPond"], ["millPond", "primaryLandmarkAccess"], ["entry", "shepherd"]
    ],
    protectedRoutes: [
      { id: "valley-bridge", from: "entry", to: "bridge", waypoints: [[25, 54], [25, 50]], minWidth: 2, purpose: "谷の入口から小川の板橋へ" },
      { id: "stair-1", from: "stairs1Low", to: "stairs1High", waypoints: [[39, 46], [39, 43]], minWidth: 2, purpose: "第一の階段（東の切れ目）" },
      { id: "stair-2", from: "stairs2Low", to: "stairs2High", waypoints: [[10, 37], [10, 34]], minWidth: 2, purpose: "第二の階段（西の切れ目）" },
      { id: "stair-3", from: "stairs3Low", to: "stairs3High", waypoints: [[39, 28], [39, 25]], minWidth: 2, purpose: "第三の階段（東の切れ目）" },
      { id: "stair-4", from: "stairs4Low", to: "stairs4High", waypoints: [[10, 19], [10, 16]], minWidth: 2, purpose: "第四の階段（西の切れ目）" }
    ],
    evidenceShots: [
      { name: "representative", x: 27.5, y: 13.5, zoom: 0.8, player: { x: 26.5, y: 15.5 }, note: "Primary Landmark: the round stone windmill on the top terrace, the mill pond and the snowy ridge behind." },
      { name: "arrival", x: 25.5, y: 50.5, zoom: 0.8, player: { x: 25.5, y: 53.5 }, note: "Entry: the valley, the plank bridge over the stream and the first terrace wall with its east stair." },
      { name: "farm", x: 24.5, y: 40.5, zoom: 0.8, player: { x: 24.5, y: 40.5 }, note: "Farm terrace: farmland rows, the farmhouse and the barn." },
      { name: "village", x: 24.5, y: 31.5, zoom: 0.8, player: { x: 22.5, y: 31.5 }, note: "Village green: well, bell frame, elder's hall." },
      { name: "spring", x: 28.5, y: 22.5, zoom: 0.8, player: { x: 24.5, y: 22.5 }, note: "Spring and shrine terrace." },
      { name: "overview", x: 25, y: 28, zoom: 0.3, player: { x: 25.5, y: 53.5 }, note: "Zoomed-out gameplay overview showing the four terraces." }
    ],
    visualSelfQa: selfQa([
      "最上段の白壁の風車小屋と三基の風車の機械は、つづら折りを登りきった突き当たりに現れ、背後の雪の稜線とともに representative で主役として読める。",
      "四段の石垣のテラス（畑の農家、鐘と井戸の広場、湯けむりの湧き水と社、風車小屋と水車池）と谷の板橋が揃い、山間の小村として読める。",
      "階段の切れ目が東西交互に並び、各段の小道が切れ目から切れ目へ。つづら折りの進行方向が俯瞰で読める。stairs と橋の route はすべて blocking なし。",
      "風車の機械は小屋の前庭、鐘と井戸は広場、湯けむりは湧き水、祈りの札と香は社、作物は畑の段に限定した。",
      "家は数軒、あとは草地と松。低密度で空気を残した。",
      "遮蔽は石垣、崖、家具、樹木、岩、深い水だけ。階段の切れ目は通れる。collision overlay と screenshot に意味論ズレなし。",
      "澄んだ朝の青と雪の白、緑の段々。他のマップより色数が少なく静か。",
      "layered（四段のテラス）+ reveal（登りきった先の風車）+ switchback。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function mountainSource() {
  const { c, scene, review } = designMountain();
  return townSource(c, {
    canonicalId: "FM10-06", id: "fm10-06", name: "山間の小村",
    description: "四段のテラスをつづら折りで登る山腹の小村。板橋、畑、鐘のある広場、湯けむりの湧き水と社を経て、最上段の石造りの風車小屋にたどり着く。",
    tags: ["village", "mountain", "terraces", "reveal", "morning"], scene, review
  });
}
