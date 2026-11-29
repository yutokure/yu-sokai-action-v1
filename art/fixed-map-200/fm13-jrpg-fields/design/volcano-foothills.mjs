// FM13-08 火山麓 — the ash foothills under a burning volcano (L, 66x50).
//
// The whole north of the map is the volcano: a dark cone with a glowing crater,
// ribbed with lava flows that spill down into the foothills and spread into two
// east-west rivers of fire. An ash road climbs from a ravine camp in the south,
// crosses the first river on an obsidian slab, winds through a vent field of
// spires and burnt trees, crosses the second river and ends at an ancient altar
// plaza at the cone's foot. The volcano is the first thing seen and the last
// thing in every view. Smoky red-brown ambient, hard orange light on the lava.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve } from "./kit.mjs";

const W = 66, H = 50;
const ROAD = [[33, 48], [32, 44], [31, 40], [35, 35], [37, 29], [34, 24], [33, 21.5]];
const FLOW_A = [[28, 4], [24, 9], [19, 14], [15, 20], [14, 25], [17, 28.5], [24, 30], [32, 28.8]];
const FLOW_B = [[38, 4], [42, 9], [47, 14], [49, 20], [50, 24], [47, 28], [40, 28.9]];
const RIVER_D = [[10, 31], [24, 30], [32, 28.8], [40, 28.9], [52, 27], [57, 30]];
const RIVER_C = [[6, 38], [18, 40], [31, 40], [44, 41], [56, 39], [61, 42]];

export function designVolcanoFoothills() {
  const c = new Field({ width: W, height: H, seed: 1308 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- the ground: ash, crust, cinder
  c.fillAll("ash");
  c.blend(() => true, ["ash", "ashDark", "obsidian", "ashWarm", "ash", "roughDark"], { scale: 6, seed: 481, thresholds: [0.3, 0.46, 0.6, 0.78, 0.9] });
  // Edge walls: the foothills are hemmed by black rock.
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 3 || x > W - 3 - noise(x + 20, y, 3, 2) * 3 || y > H - 3 - noise(x, y + 80, 3, 2) * 2.6, (x, y) => (noise(x, y, 4, 2) < 0.6 ? "wVolcanicDeep" : "wVolcanic"));

  // ------------------------------------------------------------- the cone
  c.poly([[33, 0], [24, 3], [16, 8], [8, 17], [3, 22], [63, 22], [58, 17], [50, 8], [42, 3]], (x, y) => { const n = noise(x * 0.8, y * 0.6 + 7, 4, 2); return n < 0.3 ? "wVolcanicDeep" : n < 0.8 ? "wVolcanic" : "wCave"; });
  // Ribs: darker ridges fan out from the crater.
  for (let k = 0; k < 11; k++) { const a = (-0.5 + k / 10) * 1.9 + Math.PI / 2; c.stroke([[33 + Math.cos(a) * 4, 3 + Math.sin(a) * 2.5], [33 + Math.cos(a) * 33, 3 + Math.sin(a) * 20]], 0.9, "wVolcanicDeep"); }
  // The crater: a bowl of lava.
  c.blob(33, 3.4, 6.4, 2.3, "wLava", { seed: 9, rough: 0.18 });
  c.blob(33, 3.4, 4.0, 1.3, "wLakeDeep", { seed: 9, rough: 0.18 }); c.blob(33, 3.4, 4.0, 1.3, "wLava", { seed: 10, rough: 0.2 });
  // Rock lip along the cone's foot.
  c.rect(4, 21, 62, 21, "wVolcanicDeep");

  // ------------------------------------------------------------- lava: two flows off the crater, two rivers across the foothills
  for (const [flow, r] of [[FLOW_A, 1.5], [FLOW_B, 1.5], [RIVER_D, 1.9], [RIVER_C, 1.6]]) {
    c.stroke(curve(flow, 10), r + 1.0, "ashDark");
    c.stroke(curve(flow, 10), r, "wLava");
  }
  // Hot ground: the foothill floor around lava turns ember-orange then ash-warm.
  const lavaDist = c.distanceField((x, y) => c.get(x, y) === c.tok("wLava"));
  c.paint((x, y) => !c.isWallAt(x, y) && lavaDist.at(x, y) > 0 && lavaDist.at(x, y) <= 1.9, "ashDark");
  c.paint((x, y) => !c.isWallAt(x, y) && lavaDist.at(x, y) > 1.9 && lavaDist.at(x, y) <= 3.6 && noise(x, y, 3, 2) > 0.5, "ashWarm");

  // ------------------------------------------------------------- the road, the slabs, the altar plaza
  c.trail(ROAD, 2.2, "ashDark", { jitter: 0.25, seed: 5 });
  c.trail(ROAD, 1.3, "gravelDark");
  // Obsidian slabs where the road crosses the lava rivers.
  for (const [x0, y0, x1, y1] of [[29, 37, 33, 43], [35, 26, 39, 32]]) { c.rect(x0, y0, x1, y1, "obsidian"); c.rect(x0 + 1, y0, x1 - 1, y1, "stoneDark"); }
  // Altar plaza: dark flags with an ember inlay.
  c.rect(27, 22, 40, 26, "stoneDark"); c.rect(28, 23, 39, 25, "obsidian");
  c.rect(30, 22, 37, 26, "stoneDark"); c.trail([[33, 26], [33, 22]], 1.1, "ashWarm");
  // Camp at the ravine mouth (south): a swept ash apron.
  c.rect(26, 44, 40, 48, "ashDark"); c.disc(33.5, 46.5, 5.5, "gravelDark");
  c.seal("wVolcanicDeep");

  // ------------------------------------------------------------- landmarks
  c.variant("ritualAltar", "core:obstacle-occult-altar", { appearance: { palette: { body: "#3a3234", surface: "#6a5a5c", trim: "#18141a", emissive: "#ff8a30" } } });
  c.put("ritualAltar", 33, 22, { strict: true });
  for (const x of [28, 38]) { c.put("columnBroken", x, 22); c.put("ruined-column", x + (x < 33 ? 1 : -1), 25); }
  c.tryAll([["gargoyle-statue", 30, 25], ["gargoyle-statue", 36, 25], ["stone-lantern", 27, 24], ["stone-lantern", 40, 24], ["obsidian-cluster", 29, 22], ["obsidian-cluster", 37, 22]]);
  c.reserveCurve(ROAD, 2.4, 10); c.reserveRect(27, 21, 40, 27); c.reserveRect(29, 37, 33, 43); c.reserveRect(35, 26, 39, 32); c.reserveRect(26, 43, 40, 49);
  // Camp: a sign, a bench, supplies.
  c.tryAll([["benchWood", 28, 46], ["barrel-stack", 38, 45], ["crate-stack", 39, 47], ["handcart", 36, 49], ["stone-lantern", 30, 45]]);

  // ------------------------------------------------------------- the vent field and burnt land
  c.scatter(["vent", "vent", "basalt-spire", "obsidian-cluster", "spireBurnt", "treeBurnt", "treeWither"], { region: (x, y) => y > 22 && y < 38 && !c.isWallAt(x, y) && lavaDist.at(x, y) > 2.4, count: 34, spacing: 3.4, removable: true });
  c.scatter(["basalt-spire", "obsidian-cluster", "treeBurnt", "spireBurnt", "vent"], { region: (x, y) => y >= 43 && y < 47 || (y > 41 && (x < 25 || x > 41)) && !c.isWallAt(x, y), count: 16, spacing: 3.6, removable: true });
  c.scatter(["basalt-spire", "obsidian-cluster", "treeBurnt"], { region: (x, y) => y >= 22 && y < 30 && (x < 24 || x > 43) && !c.isWallAt(x, y), count: 8, spacing: 3.4, removable: true });
  treeStand(c, { region: (x, y) => y > 22 && !c.isWallAt(x, y) && lavaDist.at(x, y) > 2.6, density: 0.18, names: ["treeBurnt", "treeWither", "coniferWither"], spacing: 4.8, seed: 131 });
  c.ensureConnected("wVolcanicDeep");

  // ------------------------------------------------------------- decoration
  const ashTok = new Set(["ash", "ashDark", "obsidian", "ashWarm", "roughDark", "gravelDark", "stoneDark"].map(name => c.tok(name)));
  c.scatterDeco(["ash-pile", "obsidian-shards", "pebble-cluster", "sulfur-deposit", "volcanic-bomb", "bone-fragments", "steam-vent"], { region: (x, y) => y > 22, count: 130, spacing: 1.9, allowOn: s => ashTok.has(s) });
  c.scatterDeco(["ember-fissure", "ember-fissure", "steam-vent"], { region: (x, y) => y > 22 && lavaDist.at(x, y) < 6, count: 34, spacing: 2.2, allowOn: s => s === c.tok("ashWarm") || s === c.tok("ashDark") });
  c.decoAll([["brazier-flame", 29, 23], ["brazier-flame", 37, 23], ["brazier-flame", 27, 26], ["brazier-flame", 39, 26], ["floor-rune", 33, 24], ["occult-circle", 33, 25], ["incense-burner", 31, 22], ["incense-burner", 35, 22], ["eye-symbol", 33, 26]]);
  c.decoAll([["bone-pile", 29, 26], ["skull", 38, 26], ["rubble", 30, 22], ["rubble", 36, 22], ["scratch-marks", 33, 27], ["wall-rune", 31, 26]]);
  c.decoAll([["signboard", 31, 47], ["warning-stripe", 35, 44], ["hazard-symbol", 32, 43], ["rope-coil", 37, 46], ["firewood", 37, 47], ["bucket", 29, 47]]);
  c.decoAll([["hazard-symbol", 30, 36], ["warning-stripe", 31, 38], ["warning-stripe", 33, 44]]);

  // ------------------------------------------------------------- lights: lava glow
  c.glow(33, 3.5, 16, "#ff9a40", 0.7, 0.06); c.glow(33, 3, 7, "#ffd080", 0.6, 0.08);
  for (const flow of [FLOW_A, FLOW_B, RIVER_D, RIVER_C]) curve(flow, 3).forEach(([x, y], i) => { if (i % 4 === 0 && y > 6) c.glow(x, y, 5, "#ff8a30", 0.42, 0.07); });
  c.glow(33.5, 24, 8, "#ffb060", 0.5, 0.06); c.glow(33, 46, 8, "#ffd9a0", 0.38); c.glow(31, 40, 6, "#ff9a50", 0.45); c.glow(37, 29, 6, "#ff9a50", 0.45);
  for (const [x, y] of [[10, 42], [56, 44], [10, 27], [58, 25], [22, 36], [47, 36]]) c.glow(x, y, 7, "#c87848", 0.2);

  const scene = {
    id: "fm13-08-ember-dusk",
    name: "火山麓 — 噴煙の黄昏",
    description: "Smoky red-brown dusk: the crater and the lava rivers are the only bright things; everything else is ash, cinder and long shadow.",
    coreStyle: {
      theme: "core:scene-volcanic-infernal",
      decorationDensity: 0,
      palette: { base: "#6a4a44", secondary: "#8a6458", line: "#f0c890", accent: "#ff7a2a", emissive: "#ff9a40", outline: "#180e0e", body: "#4a3a3a", surface: "#7a6660", trim: "#1c1416", leaf: "#4a3a2a", stem: "#2a1c14" }
    },
    lighting: { ambientColor: "#a47a68", ambientIntensity: 0.72 },
    fog: { mode: "low-ground", color: "#8a6458", opacity: 0.16, speed: 0.03, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ff8a50", strength: 0.1 }, { type: "light-bloom", strength: 0.26, blur: 1.5 }, { type: "vignette", strength: 0.32 }]
  };

  // ------------------------------------------------------------- review
  const entry = [33, 47], access = [33, 24], exit = null;
  const ground = (x, y) => [c.tok("ashDark"), c.tok("gravelDark"), c.tok("stoneDark"), c.tok("obsidian"), c.tok("ashWarm")].includes(c.get(x, y));
  const camp = near(c, 33, 46), slabSouth = near(c, 31, 40), ventField = near(c, 36, 34), slabNorth = near(c, 37, 29), westShore = near(c, 14, 35), eastShore = near(c, 50, 34), plazaWest = near(c, 29, 24), plazaEast = near(c, 38, 24);
  const review = {
    sizeTier: "L",
    spatialStructure: ["reveal", "fragmented", "landmark chain"],
    densityClass: "medium",
    themeStatement: "火山麓。地図の北半分は噴煙の火山で、火口が赤く燃え、溶岩の流れが山腹を下って麓の二本の火の川になる。南の谷の野営から灰の街道が登り、黒曜石の板で最初の火の川を渡り、尖塔と焼けた木の噴気原を抜け、二つ目の川を渡って、山裾の古い祭壇の広場で終わる。",
    primaryLandmark: { type: "burning-volcano-cone", description: "北にそびえる火山の円錐（暗い山腹の筋、赤く燃える火口、麓へ流れる溶岩）。入口から最初に見え、祭壇の広場でも視線の先を占める", cells: [[33, 4]], viewOnly: true },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の谷の野営。案内板と注意札" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "祭壇の広場。火口の真下、山裾の石畳" },
      exit: null,
      secondaryLandmarks: [
        { id: "camp", x: camp.x, y: camp.y, note: "谷の野営地" },
        { id: "firstSlab", x: slabSouth.x, y: slabSouth.y, note: "最初の火の川に架かる黒曜石の板" },
        { id: "ventField", x: ventField.x, y: ventField.y, note: "噴気原の中ほど" },
        { id: "secondSlab", x: slabNorth.x, y: slabNorth.y, note: "二つ目の火の川の黒曜石の板" },
        { id: "westShore", x: westShore.x, y: westShore.y, note: "西の岸の尖塔の原" },
        { id: "eastShore", x: eastShore.x, y: eastShore.y, note: "東の岸の焼けた木々" },
        { id: "plazaWest", x: plazaWest.x, y: plazaWest.y, note: "祭壇広場の西" },
        { id: "plazaEast", x: plazaEast.x, y: plazaEast.y, note: "祭壇広場の東" }
      ],
      activityZones: [{ id: "ventClearing", x: 33, y: 33 }],
      quietZones: [{ id: "ravine", ...near(c, 28, 47) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "camp"], ["entry", "firstSlab"], ["entry", "ventField"], ["entry", "secondSlab"], ["entry", "westShore"], ["entry", "eastShore"], ["entry", "plazaWest"], ["entry", "plazaEast"], ["entry", "ventClearing"], ["entry", "ravine"]],
    protectedRoutes: [
      { id: "ash-road", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "谷の野営から灰の街道を登り、二枚の黒曜石の板で火の川を越えて祭壇の広場へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 33, y: 24, zoom: 0.36, player: { x: 34.5, y: 23.5 }, note: "Primary Landmark: the burning volcano cone fills the north, lava flows run down into the rivers; the altar plaza at its foot." },
      { name: "arrival", x: 33, y: 44, zoom: 0.75, note: "Entry: the ravine camp, ash apron, the first lava river ahead." },
      { name: "slab", x: 32, y: 38, zoom: 0.8, note: "The first obsidian slab over the lava river." },
      { name: "ventField", x: 34, y: 33, zoom: 0.7, note: "Vent field: spires, burnt trees, ember cracks." },
      { name: "altar", x: 33, y: 22, zoom: 0.8, note: "Altar plaza at the cone's foot with braziers and broken columns." },
      { name: "overview", x: 33, y: 25, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "北にそびえる火山の円錐（暗い山腹、赤く燃える火口、麓へ下る溶岩の流れ）が representative で最大の面。祭壇の広場が視線の終点になる。",
      "灰と黒曜石の麓、溶岩の川、噴気、焼けた木、火口。火山麓として一貫。",
      "灰の街道が黒曜石の板で二本の溶岩の川を渡り、祭壇の広場まで続く。板は暗い石で溶岩の橙と明確に区別。protected route は blocking なし。",
      "噴気・硫黄・黒曜石片・火の裂け目は灰と溶岩の縁、骨・瓦礫は祭壇、警告札は野営と橋の手前。habitat テスト通過。",
      "中程度。溶岩の面が大きく、物は噴気原と祭壇に集中。",
      "溶岩は明るい橙の壁（歩けない）、周囲の床は暗い灰で橙と混ざらない。danger の境界が一目で分かる（mismatches 0）。",
      "黒と橙の高コントラストで、他の9マップのどれとも色が重ならない。",
      "reveal（谷から山が開く）＋ fragmented（溶岩の川が地を分ける）＋ landmark chain（野営→板→噴気原→板→祭壇）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function volcanoFoothillsSource() {
  const { c, scene, review } = designVolcanoFoothills();
  return fieldSource(c, {
    canonicalId: "FM13-08",
    id: "fm13-08",
    name: "火山麓",
    description: "燃える火山の円錐と、麓に流れ込む二本の火の川。灰の街道が黒曜石の板で川を渡り、噴気原を抜けて山裾の祭壇へ登る。",
    tags: ["volcano", "lava", "ash", "reveal"],
    scene,
    review
  });
}
