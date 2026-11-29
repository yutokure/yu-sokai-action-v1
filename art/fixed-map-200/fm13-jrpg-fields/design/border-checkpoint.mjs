// FM13-09 荒野の関所 — the frontier checkpoint (M, 60x40).
//
// The only built thing on a wasteland road: a sandstone curtain wall crosses
// the map north to south, pierced by a twin-towered gatehouse the road walks
// straight through. West of it a palisaded waiting yard crowds with travellers'
// tents, wagons, braziers and barricade lanes; east of it an inner yard holds
// barracks, stables and a well, closed by a second, wooden gate; beyond that the
// empty road runs on to the exit. Dry scrub, bones and cactus outside; harsh
// yellow daylight, thin dust.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve } from "./kit.mjs";

const W = 60, H = 40;
const ROAD = [[3, 20], [14, 21], [22, 20], [30, 20], [38, 19], [47, 20], [57, 20]];

export function designBorderCheckpoint() {
  const c = new Field({ width: W, height: H, seed: 1309 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- the wasteland
  c.fillAll("barren");
  c.blend(() => true, ["barren", "dirtRed", "barrenRed", "sandGold", "barrenDark", "barren"], { scale: 6, seed: 491, thresholds: [0.3, 0.5, 0.66, 0.82, 0.92] });
  const stratum = (x, y) => { const n = noise(x * 0.5, y * 1.6 + 5, 5, 2); return n < 0.3 ? "wSandstoneDeep" : n < 0.6 ? "wSandstoneRed" : n < 0.85 ? "wSandstone" : "wSandstonePale"; };
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 2.4 || x > W - 3 - noise(x + 20, y, 3, 2) * 2.4 || y < 2 + noise(x, y + 40, 3, 2) * 2.4 || y > H - 3 - noise(x, y + 80, 3, 2) * 2.4, stratum);
  // Rock outcrops outside the walls, drifting dunes of bright sand.
  for (const [cx, cy, rx, ry, seed] of [[10, 5, 4, 2.2, 1], [14, 36, 3.6, 2.2, 2], [54, 6, 3, 2.4, 3], [53, 35, 4.2, 2.2, 4], [5, 30, 2.4, 2.4, 5]]) c.blob(cx, cy, rx, ry, stratum, { seed, rough: 0.3 });
  c.blob(54, 22, 6, 4, "sandGold", { seed: 12, rough: 0.3 }); c.blob(7, 13, 5, 3, "sandGold", { seed: 13, rough: 0.3 });

  // ------------------------------------------------------------- the road and the yards
  c.trail(ROAD, 3.0, "dirtLight", { jitter: 0.3, seed: 5 });
  c.trail(ROAD, 2.1, "trail");
  c.trail(ROAD, 0.9, "dirtRed");
  c.rect(4, 6, 19, 33, "dirtLight");                                         // waiting yard (trampled earth)
  c.blend((x, y) => x >= 4 && x <= 19 && y >= 6 && y <= 33, ["dirtLight", "dirt", "dirtDark", "trail"], { scale: 2.8, seed: 492, thresholds: [0.35, 0.62, 0.86] });
  c.rect(30, 5, 45, 35, "stoneSand"); c.rect(30, 5, 45, 35, "pavedWarm");     // inner yard (flagged)
  c.blend((x, y) => x >= 30 && x <= 45 && y >= 5 && y <= 35, ["pavedWarm", "stoneSand", "pavedDark", "cobbleWarm"], { scale: 2.6, seed: 493, thresholds: [0.4, 0.66, 0.88] });
  c.trail(ROAD, 2.1, "cobbleWarm"); c.trail(ROAD.filter(p => p[0] >= 22 && p[0] <= 48), 2.1, "cobbleWarm");

  // ------------------------------------------------------------- the curtain wall and the twin-towered gatehouse
  const wallBand = (x0, y0, x1, y1) => { c.rect(x0, y0, x1, y1, "wSandstonePale"); c.rect(x0, y1, x1, y1, "wSandstone"); };
  wallBand(22, 3, 26, 17); wallBand(22, 23, 26, 36);
  for (let y = 4; y <= 16; y += 2) c.set(22, y, "wStoneSand");
  for (let y = 24; y <= 35; y += 2) c.set(22, y, "wStoneSand");
  // Gatehouse towers (cream masonry, timber roofs, a red-capped watch platform).
  for (const [y0, y1] of [[10, 17], [23, 30]]) { c.rect(19, y0, 29, y1, "wStoneLight"); c.rect(19, y1, 29, y1, "wStoneLightShade"); c.rect(20, y0 + 1, 28, y1 - 2, "wRoofTimber"); c.rect(23, y0 + 1, 25, y1 - 2, "wRoofRed"); }
  // The gate: the road passes between the towers; a stone lintel course leaves the roadway open.
  c.rect(19, 18, 29, 22, "stoneSand"); c.rect(20, 18, 28, 22, "cobbleWarm");
  // Outer palisade around the waiting yard (north and south) with a plank gate of posts at the west.
  for (const y of [4, 5, 34, 35]) for (let x = 3; x <= 21; x++) c.set(x, y, (x + y) % 2 ? "wWood" : "wWoodDark");
  for (const x of [3]) for (let y = 4; y <= 35; y++) if (y < 17 || y > 23) c.set(x, y, "wWoodDark");
  // Inner yard: palisade at the north and south edges, barracks and stable roofs, the second gate.
  for (const y of [3, 4, 36]) for (let x = 27; x <= 49; x++) c.set(x, y, (x + y) % 2 ? "wWood" : "wWoodDark");
  for (const x of [47, 48]) for (let y = 3; y <= 36; y++) if (y < 17 || y > 23) c.set(x, y, (x + y) % 2 ? "wWood" : "wWoodDark");
  c.rect(32, 5, 42, 11, "wRoofRed"); c.rect(32, 11, 42, 11, "wBrickWarm"); c.rect(32, 7, 42, 7, "wRoofDark");   // barracks (north)
  c.rect(32, 29, 42, 34, "wRoofTimber"); c.rect(32, 34, 42, 34, "wWoodDark"); c.rect(36, 29, 38, 33, "wRoofDark"); // stable (south)
  // Eastern watch posts at the wooden gate.
  for (const [y0, y1] of [[13, 17], [23, 27]]) { c.rect(45, y0, 50, y1, "wStoneLight"); c.rect(45, y1, 50, y1, "wStoneLightShade"); c.rect(46, y0 + 1, 49, y1 - 1, "wRoofRed"); }
  c.rect(45, 18, 50, 22, "stoneSand"); c.rect(46, 18, 49, 22, "cobbleWarm");
  c.seal("wSandstoneDeep");

  // ------------------------------------------------------------- landmark placements on the road corridor
  for (const [x, y] of [[20, 17], [28, 17], [20, 23], [28, 23]]) c.put("knight-statue", x, y);
  for (const [x, y] of [[44, 17], [50, 17], [44, 23], [50, 23]]) c.put("stone-lantern", x, y);
  c.tryAll([["well", 36, 25], ["benchWood", 34, 25], ["benchWood", 38, 25], ["weapon-rack", 31, 16], ["armor-stand", 33, 14], ["crate-stack", 43, 14], ["barrel-stack", 44, 15]]);
  c.reserveCurve(ROAD, 2.6, 10); c.reserveRect(19, 17, 29, 23); c.reserveRect(45, 17, 50, 23);

  // ------------------------------------------------------------- the waiting yard: tents, wagons, barricade lanes
  c.tryAll([["stallSand", 6, 8], ["stallOchre", 11, 9], ["stallRed", 16, 8], ["stallSand", 7, 26], ["stallOchre", 12, 28], ["stallBlue", 17, 27], ["stallSand", 5, 14], ["stallOchre", 6, 31]]);
  c.tryAll([["handcart", 8, 16], ["handcart", 13, 15], ["handcart", 9, 24], ["handcart", 15, 25], ["crate-stack", 11, 16], ["barrel-stack", 12, 25], ["crate-stack", 17, 15], ["barrel-stack", 18, 25]]);
  for (let x = 14; x <= 18; x += 2) { c.put("barricade", x, 17); c.put("barricade", x, 24); }
  c.tryAll([["fossil-ribcage", 5, 20], ["treeWither", 4, 18], ["treeWither", 5, 23], ["cactusDry", 4, 11], ["saguaro-cactus", 5, 33], ["round-cactus", 8, 33]]);
  // Outside the walls: scrub, spires, bones.
  c.scatter(["thicketDry", "cactusDry", "saguaro-cactus", "round-cactus", "desert-rock-spire", "treeWither", "fossil-ribcage"], { region: (x, y) => x >= 51 && !c.isWallAt(x, y) && (y < 16 || y > 24 || x > 55), count: 14, spacing: 3.4, removable: true });
  treeStand(c, { region: (x, y) => ((x < 4) || (x > 49 && x < 57)) && !c.isWallAt(x, y), density: 0.25, names: ["treeWither", "thicketDry", "cactusDry"], spacing: 3.6, seed: 141 });
  c.ensureConnected("wSandstoneDeep");

  // ------------------------------------------------------------- decoration
  const dustTok = new Set(["barren", "dirtRed", "barrenRed", "sandGold", "barrenDark", "dirtLight", "dirt", "dirtDark", "trail"].map(name => c.tok(name)));
  const flagTok = new Set(["pavedWarm", "stoneSand", "pavedDark", "cobbleWarm"].map(name => c.tok(name)));
  c.scatterDeco(["desert-grass", "tumbleweed", "bone-fragments", "cactus-sprout", "pebble-cluster", "salt-crystals"], { region: (x, y) => x < 19 || x > 50, count: 120, spacing: 1.9, allowOn: s => dustTok.has(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter", "rope-coil", "sack", "basket", "firewood", "bucket"], { region: (x, y) => x >= 4 && x <= 19 && y >= 6 && y <= 33, count: 54, spacing: 1.9, allowOn: s => dustTok.has(s) });
  c.scatterDeco(["pebble-cluster", "rubble", "broken-chains", "scratch-marks", "rope-coil", "crossed-weapons", "shield-display"], { region: (x, y) => x >= 30 && x <= 45, count: 24, spacing: 2.2, allowOn: s => flagTok.has(s) });
  // Wagon camps' fires, signboards, banners of the garrison and the gate.
  c.decoAll([["brazier-flame", 10, 12], ["brazier-flame", 14, 22], ["brazier-flame", 9, 29], ["brazier-flame", 20, 16], ["brazier-flame", 20, 24], ["ash-pile", 11, 13], ["ash-pile", 15, 23]]);
  c.decoAll([["signboard", 4, 19], ["signboard", 4, 22], ["poster", 15, 19], ["banner", 21, 18], ["banner", 21, 22], ["banner", 27, 18], ["banner", 27, 22], ["crest-plaque", 24, 18], ["crest-plaque", 24, 22]]);
  c.decoAll([["banner", 31, 18], ["banner", 31, 22], ["banner", 43, 18], ["banner", 43, 22], ["brazier-flame", 44, 20], ["brazier-flame", 40, 20], ["crest-plaque", 47, 18], ["crest-plaque", 47, 22]]);
  c.decoAll([["tool-set", 34, 16], ["tool-set", 32, 14], ["bucket", 35, 25], ["rope-coil", 37, 26], ["hanging-lantern", 36, 24], ["cup", 35, 24], ["dish-set", 39, 24]]);
  c.decoAll([["bone-pile", 5, 21], ["skull", 6, 21], ["bone-fragments", 4, 20], ["signboard", 53, 19], ["signboard", 55, 21]]);

  // ------------------------------------------------------------- lights
  for (const [x, y, r, color, i] of [[10, 12, 4, "#ffb867", 0.45], [14, 22, 4, "#ffb867", 0.45], [9, 29, 4, "#ffb867", 0.45], [20, 16, 3.5, "#ffb867", 0.45], [20, 24, 3.5, "#ffb867", 0.45], [44, 20, 3.5, "#ffb867", 0.42], [40, 20, 3.5, "#ffb867", 0.42], [24.5, 20.5, 6, "#ffd9a0", 0.4], [36, 24.5, 4, "#ffe2a8", 0.38], [48, 20.5, 5, "#ffd9a0", 0.36]]) c.glow(x, y, r, color, i, i >= 0.4 ? 0.05 : 0);
  for (const [x, y] of [[8, 20], [38, 14], [53, 19], [38, 30], [15, 8], [15, 33]]) c.glow(x, y, 8, "#fff0c0", 0.2);

  const scene = {
    id: "fm13-09-dust-noon",
    name: "荒野の関所 — 砂塵の昼",
    description: "Hard yellow noon over a wasteland frontier: thin dust in the air, long warm braziers burning even by day under the gate.",
    coreStyle: {
      theme: "core:scene-arid-frontier",
      decorationDensity: 0,
      palette: { base: "#b8946a", secondary: "#d8b888", line: "#f4e4c4", accent: "#d8574a", emissive: "#ffd9a0", outline: "#3a2a1c", body: "#a88a60", surface: "#dcc8a0", trim: "#5a4630", leaf: "#7a8a48", stem: "#5a4630" }
    },
    lighting: { ambientColor: "#ffe9bf", ambientIntensity: 0.97 },
    fog: { mode: "low-ground", color: "#ecd2a0", opacity: 0.11, speed: 0.03, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ffd890", strength: 0.08 }, { type: "light-bloom", strength: 0.12, blur: 1.1 }, { type: "vignette", strength: 0.2 }]
  };

  // ------------------------------------------------------------- review
  const entry = [4, 20], access = [24, 20], exit = [56, 20];
  const ground = (x, y) => [c.tok("trail"), c.tok("dirtRed"), c.tok("cobbleWarm"), c.tok("dirtLight"), c.tok("stoneSand")].includes(c.get(x, y));
  const yard = near(c, 12, 20), north = near(c, 11, 12), south = near(c, 12, 30), barracks = near(c, 37, 14), well = near(c, 36, 23), stable = near(c, 37, 27), eastGate = near(c, 48, 20), dunes = near(c, 54, 22);
  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "hub", "layered"],
    densityClass: "medium",
    themeStatement: "荒野の関所。荒野を行く道で唯一の建造物。砂岩の城壁が地図を南北に横切り、道は双塔の門楼をまっすぐ貫く。西は柵に囲まれた待機場で、旅人の天幕、荷馬車、篝火、柵の列が密集する。東は兵舎・厩舎・井戸のある内庭で、二つ目の木の門で閉じ、その先の空っぽの道が出口へ続く。",
    primaryLandmark: { type: "twin-tower-gatehouse", description: "道が貫く双塔の門楼（淡い石の塔、木と赤の屋根、城壁の砂岩帯、門前の騎士像と旗。荒野の暖色の中で最大の人工物）", cells: [[24, 20]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "西の荒野の入口。案内板と白骨" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "門楼の通路の中。双塔の間" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "東の出口。二つ目の門の先の空っぽの道" },
      secondaryLandmarks: [
        { id: "waitingYard", x: yard.x, y: yard.y, note: "待機場の中央、篝火と荷馬車" },
        { id: "northTents", x: north.x, y: north.y, note: "待機場北の天幕" },
        { id: "southTents", x: south.x, y: south.y, note: "待機場南の天幕" },
        { id: "barracks", x: barracks.x, y: barracks.y, note: "内庭北の兵舎の前" },
        { id: "well", x: well.x, y: well.y, note: "内庭の井戸" },
        { id: "stable", x: stable.x, y: stable.y, note: "内庭南の厩舎の前" },
        { id: "eastGate", x: eastGate.x, y: eastGate.y, note: "二つ目の木の門" },
        { id: "dunes", x: dunes.x, y: dunes.y, note: "門の先の砂丘" }
      ],
      activityZones: [{ id: "barricadeLane", x: 16, y: 21 }],
      quietZones: [{ id: "dunes", x: dunes.x, y: dunes.y }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "waitingYard"], ["entry", "northTents"], ["entry", "southTents"], ["entry", "barracks"], ["entry", "well"], ["entry", "stable"], ["entry", "eastGate"], ["entry", "barricadeLane"]],
    protectedRoutes: [
      { id: "to-the-gate", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "荒野の入口から待機場の柵の列を抜けて門楼の通路へ" },
      { id: "through-to-exit", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "門楼から内庭を横切り、二つ目の門を抜けて出口へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 24, y: 20, zoom: 0.55, player: { x: 17.5, y: 20.5 }, note: "Primary Landmark: the twin-towered gatehouse straddling the road, barricade lane and waiting yard in front, inner yard beyond." },
      { name: "arrival", x: 7, y: 20, zoom: 0.8, note: "Entry: the wasteland mouth, bones and a signboard, tents of waiting travellers." },
      { name: "gate", x: 24.5, y: 20, zoom: 0.8, note: "The gate passage between the cream towers." },
      { name: "yard", x: 38, y: 20, zoom: 0.7, note: "Inner yard: barracks, well, stable, second gate." },
      { name: "camps", x: 11, y: 12, zoom: 0.8, note: "Tents, wagons and braziers of the waiting yard." },
      { name: "overview", x: 30, y: 20, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "道が貫く双塔の関所（淡い石の塔、赤と木の屋根、砂岩の城壁帯）が、黄土の荒野の中で最大の人工物として representative で読める。",
      "荒野、白骨、サボテン、柵に囲まれた待機場、天幕、荷馬車、砂岩の壁、内庭、二つ目の木の門。国境の関所として一貫。",
      "道は待機場の柵の列から門楼の通路、内庭、木の門、出口へ一直線に続く。protected route 2本は blocking なし・幅2以上。",
      "篝火と灰は天幕の脇、旗と紋章は門、武器棚と道具は内庭の兵舎前、白骨は荒野側、案内板は入口。habitat テスト通過。",
      "中程度。待機場と内庭は物が多いが、道と門の通路は広く空けた。",
      "石の塔・城壁・柵・天幕・荷車は blocking、門の通路・内庭の床は通行可で見た目と一致（mismatches 0）。",
      "黄土・横軸・建造物。海岸や峡谷の自然が主題のマップと違い、人工の壁がマップを分割する。",
      "axis（街道）＋ hub（内庭）＋ layered（待機場→門→内庭→木の門）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function borderCheckpointSource() {
  const { c, scene, review } = designBorderCheckpoint();
  return fieldSource(c, {
    canonicalId: "FM13-09",
    id: "fm13-09",
    name: "荒野の関所",
    description: "荒野の道を貫く双塔の関所。西は旅人の天幕と柵の列の待機場、東は兵舎と井戸の内庭と二つ目の門。",
    tags: ["wasteland", "checkpoint", "gatehouse", "hub"],
    scene,
    review
  });
}
