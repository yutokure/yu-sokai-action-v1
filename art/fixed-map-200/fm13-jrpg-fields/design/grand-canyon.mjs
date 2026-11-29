// FM13-07 大峡谷 — the great canyon and its suspension bridge (L, 76x56).
//
// A red-stone canyon cuts the whole map from the east wall to a closed head in
// the west. Both rims are open ochre plateaus of mesas, spires and cactus; the
// chasm between them is dark, edged by a pale cliff-face band, with a river
// glinting at the bottom. One long plank bridge on stone pylons spans it at
// the centre: that is the shortest way across and the map's landmark. The long
// way round the canyon's head offers a quiet oasis and a clear view down.
// Warm low sun, dusty air.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve, clamp } from "./kit.mjs";

const W = 76, H = 56;
const yc = x => 28 + 3 * Math.sin(x / 13 + 0.5);
const half = x => clamp((x - 9) / 6, 0, 1) * (9.5 + 1.8 * Math.sin(x / 6.5));
const BR = { x0: 36, x1: 41 };                                     // bridge deck columns
const RIM_LOOP = [[31, 42], [21, 43], [11, 39], [6.5, 31], [8, 21], [15, 12], [24, 9.5], [32, 10.5]];

export function designGrandCanyon() {
  const c = new Field({ width: W, height: H, seed: 1307 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);
  const inChasm = (x, y) => x >= 9 && x <= 71 && Math.abs(y + 0.5 - yc(x)) < half(x) + (noise(x, y, 4, 2) - 0.5) * 1.2;

  // ------------------------------------------------------------- the plateaus
  c.fillAll("barren");
  c.blend(() => true, ["barren", "sandGold", "dirtRed", "barrenRed", "sandRed", "barren"], { scale: 7, seed: 471, thresholds: [0.28, 0.5, 0.66, 0.82, 0.92] });
  // Strata in the rock edge: walls are banded in warm reds.
  const stratum = (x, y) => { const n = noise(x * 0.4, y * 1.9 + 10, 5, 2); return n < 0.3 ? "wSandstoneDeep" : n < 0.58 ? "wSandstoneRed" : n < 0.84 ? "wSandstone" : "wSandstonePale"; };
  // Outer rim walls: the world's edge is a rock wall band, wide in the east.
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 2.5 || x > W - 3 - noise(x + 20, y, 3, 2) * 2.5 || y < 2 + noise(x, y + 40, 3, 2) * 2.5 || y > H - 3 - noise(x, y + 80, 3, 2) * 2.5, stratum);

  // ------------------------------------------------------------- the chasm: pale cliff face, dark abyss, river
  const distToRim = (x, y) => { // chasm depth of a cell: cells near the rim are "cliff face"
    let d = 9;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !inChasm(nx, ny)) d = Math.min(d, Math.hypot(dx, dy)); }
    return d;
  };
  c.paint((x, y) => inChasm(x, y), (x, y) => { const d = distToRim(x, y); return d <= 1.6 ? "wSandstonePale" : d <= 2.9 ? "wCliffRed" : "wCaveDeep"; });
  // River at the bottom: a bright ribbon winding in the centre of the chasm.
  const river = []; for (let x = 8; x <= 72; x += 3) river.push([x, yc(x) + 1.4 * Math.sin(x / 4.5)]);
  c.stroke(curve(river, 6), 1.5, "wRiverDark");
  // West head: the canyon closes in a rounded amphitheatre; a trickle of shallows marks the spring.
  c.blob(11.5, 28, 3.6, 2.4, "shallowTeal", { seed: 41, rough: 0.2 });

  // ------------------------------------------------------------- mesas on both rims
  const mesa = (cx, cy, rx, ry, seed) => c.blob(cx, cy, rx, ry, stratum, { seed, rough: 0.28, when: (x, y) => !inChasm(x, y) });
  for (const [cx, cy, rx, ry, seed] of [[18, 49, 4.2, 2.6, 1], [55, 48, 5, 3, 2], [66, 44, 3, 2.4, 3], [47, 52, 2.5, 1.6, 4], [20, 5.5, 3.6, 2.2, 5], [52, 8, 5, 2.6, 6], [67, 12, 3.4, 2.6, 7], [29, 5, 2.4, 1.6, 8], [6, 47, 2.6, 2.4, 9]]) mesa(cx, cy, rx, ry, seed);
  // North overlook: stepped terraces of rock leading up to the exit viewpoint.
  c.rect(31, 4, 46, 6, "wSandstone"); c.rect(33, 4, 44, 4, "wSandstonePale"); c.rect(35, 3, 42, 3, "wSandstoneDeep");

  // ------------------------------------------------------------- plazas, trails, the loop round the canyon head
  c.rect(31, 39, 46, 46, "stoneSand"); c.rect(32, 40, 45, 45, "pavedWarm");
  c.rect(31, 9, 46, 16, "stoneSand"); c.rect(32, 10, 45, 15, "pavedWarm");
  c.trail([[38, 55], [38, 46]], 1.7, "dirtRed", { jitter: 0.2, seed: 7 }); c.trail([[38, 55], [38, 46]], 1.0, "trail");
  c.trail(RIM_LOOP, 2.6, "dirtLight", { jitter: 0.3, seed: 8 }); c.trail(RIM_LOOP, 1.5, "trail");
  c.trail([[38, 9], [38, 6]], 1.7, "trail");
  // The bridge: planks, worn edge boards, stone pylons at each end.
  c.rect(BR.x0, 17, BR.x1, 38, "wood"); c.rect(BR.x0, 17, BR.x0, 38, "woodWorn"); c.rect(BR.x1, 17, BR.x1, 38, "woodWorn");
  for (const [x0, x1, y0, y1] of [[33, 35, 38, 43], [42, 44, 38, 43], [33, 35, 12, 17], [42, 44, 12, 17]]) { c.rect(x0, y0, x1, y1, "wStoneLight"); c.rect(x0, y1, x1, y1, "wStoneLightShade"); c.rect(x0 + 1, y0 + 1, x1 - 1, y0 + 1, "wRoofRed"); }
  // Oasis (south-west rim): a pond ringed with reeds and palms.
  c.blob(14, 48, 5, 3, "riverbankWarm", { seed: 51, rough: 0.18, when: (x, y) => !c.isWallAt(x, y) });
  c.blob(14, 48, 3.9, 2.1, "shallowTeal", { seed: 51, rough: 0.18, when: (x, y) => !c.isWallAt(x, y) });
  c.blob(14, 48, 2.5, 1.2, "wLake", { seed: 51, rough: 0.18, when: (x, y) => !c.isWallAt(x, y) });
  c.seal("wSandstoneDeep");

  // ------------------------------------------------------------- bridge furniture
  for (let y = 19; y <= 36; y += 3) { c.put("pillarWarm", BR.x0, y, { strict: true }); c.put("pillarWarm", BR.x1, y, { strict: true }); }
  for (const [x, y] of [[32, 41], [46, 41], [32, 14], [46, 14]]) c.put("stone-lantern", x, y);
  for (const x of [34, 43]) { c.put("knight-statue", x, 44); c.put("knight-statue", x, 11); }
  // ------------------------------------------------------------- reservations
  c.reserveCurve([[38, 55], [38, 46]], 2.4, 2); c.reserveRect(31, 39, 46, 47); c.reserveRect(31, 8, 46, 16); c.reserveRect(34, 17, 43, 38);
  c.reserveCurve(RIM_LOOP, 2.4, 8); c.reserveCurve([[38, 9], [38, 5]], 2, 2);

  // Camp at the south bridgehead: tents, barrels, a cart, a fire.
  c.tryAll([["stallSand", 38, 49], ["stallOchre", 41, 47], ["barrel-stack", 36, 47], ["crate-stack", 35, 49], ["handcart", 43, 49]]);
  c.tryAll([["stallSand", 40, 12], ["stallOchre", 36, 13], ["barrel-stack", 44, 13]]);
  // Oasis palms and lone dead trees on the rims, standing stones for waymarks, spires and cactus.
  c.tryAll([["palm-tree", 9, 46], ["palm-tree", 18, 46], ["palm-tree", 12, 51], ["palm-tree", 17, 51]]);
  c.scatter(["desert-rock-spire", "saguaro-cactus", "round-cactus", "desert-rock-spire", "treeWither", "fossil-ribcage", "standing-stone"], { region: (x, y) => !inChasm(x, y) && !c.isWallAt(x, y) && (y > 45 || y < 14), count: 54, spacing: 3.2, removable: true, weights: [3, 3, 2, 2, 1.2, 0.6, 0.8] });
  c.scatter(["desert-rock-spire", "saguaro-cactus", "pillarWarm"], { region: (x, y) => !inChasm(x, y) && !c.isWallAt(x, y) && y > 11 && y < 46 && (x < 30 || x > 47), count: 18, spacing: 4, removable: true });
  treeStand(c, { region: (x, y) => x > 50 && !inChasm(x, y) && (y < 14 || y > 44) && !c.isWallAt(x, y), density: 0.2, names: ["treeWither", "cactusDry", "thicketDry"], spacing: 4.4, seed: 121 });
  c.ensureConnected("wSandstoneDeep");

  // ------------------------------------------------------------- decoration
  const dustTok = new Set(["barren", "sandGold", "dirtRed", "barrenRed", "sandRed", "dirtLight"].map(name => c.tok(name)));
  c.scatterDeco(["desert-grass", "tumbleweed", "bone-fragments", "cactus-sprout", "pebble-cluster", "salt-crystals", "shell-fossil"], { region: (x, y) => !inChasm(x, y), count: 240, spacing: 1.8, allowOn: s => dustTok.has(s) });
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "water-lily"], { region: (x, y) => Math.hypot(x - 14, y - 48) < 6, count: 14, spacing: 1.6, allowOn: s => s === c.tok("shallowTeal") || s === c.tok("riverbankWarm") });
  c.scatterDeco(["wildflower-cluster", "herb-clump", "grass-tuft"], { region: (x, y) => Math.hypot(x - 14, y - 48) < 7, count: 20, spacing: 1.7, allowOn: s => s === c.tok("riverbankWarm") });
  // Bridgehead dressing: banners on the pylons' faces, rope and chain along the deck edge, braziers on the plazas.
  for (let y = 18; y <= 37; y += 3) { c.deco("rope-coil", BR.x0, y + 1); c.deco("chain-coil", BR.x1, y + 1); }
  c.decoAll([["banner", 36, 40], ["banner", 41, 40], ["banner", 36, 15], ["banner", 41, 15], ["brazier-flame", 37, 44], ["brazier-flame", 40, 44], ["brazier-flame", 37, 11], ["brazier-flame", 40, 11], ["signboard", 35, 46], ["signboard", 43, 46], ["crest-plaque", 38, 39], ["crest-plaque", 39, 16]]);
  c.decoAll([["firewood", 37, 48], ["sack", 39, 48], ["bucket", 42, 48], ["weighing-scale", 41, 46], ["fruit-display", 39, 46]]);
  c.decoAll([["signboard", 37, 54], ["tribal-mark", 40, 53], ["knot-charm", 36, 53]]);
  c.decoAll([["tribal-mark", 38, 8], ["rune-glyph", 37, 7], ["rune-glyph", 39, 7], ["incense-burner", 36, 7], ["incense-burner", 40, 7]]);

  // ------------------------------------------------------------- lights
  for (const [x, y, r, color, i] of [[38.5, 44, 5, "#ffb867", 0.45], [38.5, 11, 5, "#ffb867", 0.45], [38.5, 28, 14, "#ffd9a0", 0.28], [14, 48, 5, "#bfe6d8", 0.34], [11.5, 28, 4, "#bfe6d8", 0.3], [38.5, 5, 6, "#ffe2a8", 0.4]]) c.glow(x, y, r, color, i, i >= 0.4 ? 0.05 : 0);
  for (let x = 12; x < 72; x += 10) c.glow(x, yc(x), 7, "#ffcf90", 0.16);
  for (const [x, y] of [[10, 46], [58, 48], [66, 14], [26, 8], [60, 18], [22, 40]]) c.glow(x, y, 8, "#ffe0b0", 0.2);

  const scene = {
    id: "fm13-07-canyon-sundown",
    name: "大峡谷 — 夕陽の渓谷",
    description: "Low warm sun: orange light on the rims, the chasm in cool purple shade, a thin bright thread of river at the bottom.",
    coreStyle: {
      theme: "core:scene-arid-frontier",
      decorationDensity: 0,
      palette: { base: "#c98a5a", secondary: "#e0b078", line: "#f4e0c0", accent: "#d8574a", emissive: "#ffd9a0", outline: "#3a2218", body: "#b88a60", surface: "#e0c8a0", trim: "#6a4a30", leaf: "#7a8a48", stem: "#5a4630" }
    },
    lighting: { ambientColor: "#ffdcb0", ambientIntensity: 0.92 },
    fog: { mode: "low-ground", color: "#f2c898", opacity: 0.1, speed: 0.02, scale: 1.5 },
    colorGrading: [{ type: "color-tint", color: "#ffb870", strength: 0.08 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.22 }]
  };

  // ------------------------------------------------------------- review
  const entry = [38, 53], access = [38, 40], exit = [38, 7];
  const ground = (x, y) => [c.tok("wood"), c.tok("woodWorn"), c.tok("pavedWarm"), c.tok("stoneSand"), c.tok("dirtRed"), c.tok("trail"), c.tok("dirtLight")].includes(c.get(x, y));
  const mid = near(c, 38, 28), north = near(c, 38, 13), oasis = near(c, 17, 45), head = near(c, 11, 31), camp = near(c, 38, 47), eastRim = near(c, 58, 44), northRim = near(c, 55, 12);
  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "layered", "axis"],
    densityClass: "sparse",
    themeStatement: "大峡谷。東の岩壁から西の閉じた谷頭まで、赤い岩の大峡谷が地図を横断する。南北の縁は岩山と尖塔とサボテンの広い台地、谷は淡い崖面の帯に縁取られた暗い深みで、底に川が光る。中央の長い板の吊り橋が最短の渡り道で、谷頭を回る長い道には静かなオアシスがある。",
    primaryLandmark: { type: "suspension-bridge", description: "峡谷の中央を南北に渡る長い板の吊り橋（石の橋塔、等間隔の柱、下は暗い深みと川の光。橋が最も細長く最も明るい直線として谷を貫く）", cells: [[38, 28]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の台地の街道口。案内板" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "南の橋塔の前。橋の入口" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "北の展望台の下。橋を渡った先" },
      secondaryLandmarks: [
        { id: "bridgeMiddle", x: mid.x, y: mid.y, note: "橋の中ほど" },
        { id: "northHead", x: north.x, y: north.y, note: "北の橋塔の広場" },
        { id: "camp", x: camp.x, y: camp.y, note: "南の橋のたもとの野営" },
        { id: "oasis", x: oasis.x, y: oasis.y, note: "南西の台地のオアシス" },
        { id: "canyonHead", x: head.x, y: head.y, note: "谷頭の泉の縁" },
        { id: "eastRim", x: eastRim.x, y: eastRim.y, note: "南東の台地の縁" },
        { id: "northRim", x: northRim.x, y: northRim.y, note: "北東の台地の縁" }
      ],
      activityZones: [{ id: "bridgehead", x: 38, y: 43 }],
      quietZones: [{ id: "oasisBank", x: oasis.x, y: oasis.y }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "bridgeMiddle"], ["entry", "northHead"], ["entry", "camp"], ["entry", "oasis"], ["entry", "canyonHead"], ["entry", "eastRim"], ["entry", "northRim"], ["entry", "bridgehead"]],
    protectedRoutes: [
      { id: "bridge-crossing", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "南の街道口から野営を抜けて橋塔の前へ" },
      { id: "across", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "吊り橋を渡り、北の橋塔の広場から展望台の下へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 38, y: 30, zoom: 0.5, player: { x: 38.5, y: 40.5 }, note: "Primary Landmark: the plank suspension bridge spanning the dark chasm between two stone pylons." },
      { name: "arrival", x: 38, y: 50, zoom: 0.75, note: "Entry: the south rim, the camp at the bridgehead, the bridge ahead." },
      { name: "bridge", x: 38.5, y: 26, zoom: 0.8, note: "On the bridge: deck posts, chasm and river." },
      { name: "oasis", x: 14, y: 47, zoom: 0.8, note: "South-west oasis: pond, palms and reeds on the long way round." },
      { name: "head", x: 12, y: 30, zoom: 0.75, note: "The canyon's closed head with the spring." },
      { name: "overview", x: 38, y: 28, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "峡谷を南北に渡る長い板の橋が、暗い深みと淡い崖面の帯の中で最も明るい直線として representative で読める。橋塔が両端を締める。",
      "赤い砂岩の台地、岩山、尖塔、サボテン、峡谷、川、オアシス。乾いた大峡谷として一貫。",
      "南の野営から橋塔、橋の中央、北の広場へ明るい板の帯が一直線。谷頭を回る長い道も別の連続帯として読める。protected route は blocking なし。",
      "砂漠の草・転がる草・骨・塩は台地、葦と睡蓮は小さな池、縄と鎖は橋の縁、旗と篝火は橋塔。habitat テスト通過。",
      "疎。台地は広く空け、橋と橋塔と野営に情報を集めた。",
      "谷は暗い壁地形で歩けないことが明白、橋の柱だけが blocking で板は通行可（mismatches 0）。",
      "縦に渡る橋と大きな裂け目。海岸（水平の街道）や火山麓（赤橙の溶岩）とは違い、暗い裂け目が主題。",
      "fragmented（台地と谷）＋ layered（縁・崖面・深み）＋ axis（橋）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function grandCanyonSource() {
  const { c, scene, review } = designGrandCanyon();
  return fieldSource(c, {
    canonicalId: "FM13-07",
    id: "fm13-07",
    name: "大峡谷",
    description: "赤い岩の大峡谷を中央の長い板の吊り橋が渡る。谷頭を回る長い道にはオアシス、台地には岩山と尖塔とサボテン。",
    tags: ["canyon", "bridge", "desert", "rim"],
    scene,
    review
  });
}
