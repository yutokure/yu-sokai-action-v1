// FM13-02 山岳峠 — a switchback mountain pass (S, 40x48).
//
// A tall, compact climb. The player enters a conifer valley in the south and
// follows a trail that doubles back on itself three times, each hairpin ending
// on a small lookout (a wayside shrine, a drover's camp, a prayer-flag rest)
// while sheer rock walls close in between the legs. Higher up the rock turns
// to snow, and the trail finally opens onto the saddle where an ancient stone
// ring gate stands between two frozen cairns, framing the white sky beyond.
// Cold blue light with small warm pools of lantern glow at every rest.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve, clamp } from "./kit.mjs";

const W = 40, H = 48;
// Switchback trail (control points): valley mouth -> three hairpins -> the saddle.
const LEG_A = [[13, 44], [14, 40.5], [22, 39], [31, 37], [35, 34.5], [34, 31]];
const LEG_B = [[34, 31], [27, 29.5], [18, 29], [10, 27.5], [5.5, 24.5], [6.5, 21]];
const LEG_C = [[6.5, 21], [13, 19.5], [22, 19], [31, 17], [35, 14], [33, 11.5]];
const LEG_D = [[33, 11.5], [27, 11.5], [22, 11], [20, 9.5]];
const TRAIL = [...LEG_A, ...LEG_B.slice(1), ...LEG_C.slice(1), ...LEG_D.slice(1)];

export function designMountainPass() {
  const c = new Field({ width: W, height: H, seed: 1302 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);
  const snowline = (x, y) => clamp((22 - y) / 14 + (noise(x, y, 4, 2) - 0.5) * 0.5, 0, 1);

  // ------------------------------------------------------------- the mountain: solid rock
  c.fillAll("wCliff");
  // Rock strata: wide, thin bands of lighter and darker stone (noise stretched along x).
  c.paint(() => true, (x, y) => { const n = noise(x * 0.35, y * 1.7 + 30, 5, 2); return n < 0.34 ? "wCliffDark" : n < 0.62 ? "wCliff" : n < 0.84 ? "wCliffWarm" : "wRock"; });
  // Frozen seams: veins of blue ice in the upper cliffs, where meltwater has run and refrozen.
  c.paint((x, y) => y < 26 && y > 4 && noise(x * 0.5 + 70, y * 1.4, 3, 2) > 0.74 - (26 - y) * 0.004, "wIceWall");
  // Snow settles on the upper rock.
  c.paint((x, y) => y < 22 && noise(x + 11, y, 4, 2) < snowline(x, y) * 0.95, "wCliffSnow");

  // ------------------------------------------------------------- the valley (south)
  c.blob(20, 47.5, 25, 10, "grassCool", { seed: 4, rough: 0.12 });
  c.blend((x, y) => y > 38 && c.get(x, y) !== c.tok("wCliff") && !c.isWallAt(x, y), ["grassCool", "forestFloor", "grassDeep", "moss"], { scale: 5, seed: 412, thresholds: [0.35, 0.6, 0.82] });
  c.paint((x, y) => y > 37 && y < 41 && !c.isWallAt(x, y) && noise(x, y * 2, 3, 2) > 0.62, "gravel");

  // ------------------------------------------------------------- the trail: shoulders, then the path
  const legs = [LEG_A, LEG_B, LEG_C, LEG_D];
  for (const leg of legs) c.trail(leg, 2.7, "roughRock", { jitter: 0.5, seed: 51 });
  // Hairpin lookouts (outer landings).
  const landings = [[35.2, 33.5, 3.9], [5.2, 23.2, 3.9], [35, 13, 3.9]];
  for (const [x, y, r] of landings) c.blob(x, y, r, r - 0.3, "roughRock", { seed: Math.round(x + y), rough: 0.18 });
  // Rock ledge mix: gravel and warm rock patches on the shoulders, snow higher up.
  c.blend((x, y) => !c.isWallAt(x, y) && y < 39, ["roughRock", "gravel", "roughDark", "gravelDark"], { scale: 3.5, seed: 413, thresholds: [0.35, 0.62, 0.84] });
  for (const leg of legs) c.trail(leg, 1.7, "trail");
  for (const leg of legs) c.trail(leg, 0.9, "dirtLight");
  c.blend((x, y) => !c.isWallAt(x, y) && y < 39 && c.get(x, y) !== c.tok("trail") && c.get(x, y) !== c.tok("dirtLight") && noise(x + 3, y, 4, 2) < snowline(x, y) * 0.9, ["snow", "snow", "ice"], { scale: 2.5, seed: 414, thresholds: [0.5, 0.92] });
  c.paint((x, y) => (c.get(x, y) === c.tok("trail") || c.get(x, y) === c.tok("dirtLight")) && y < 14 && noise(x + 29, y, 3, 2) < snowline(x, y) * 0.7, "snow");

  // ------------------------------------------------------------- the saddle: a snowfield behind the ring gate
  c.blob(20, 6.4, 12.5, 6.2, "snow", { seed: 61, rough: 0.14 });
  c.blend((x, y) => y < 10 && !c.isWallAt(x, y) && x > 8 && x < 32, ["snow", "snow", "ice", "snow", "gravel"], { scale: 3, seed: 415, thresholds: [0.3, 0.46, 0.74, 0.88] });
  c.blob(20, 8.4, 8, 3.2, "gravelWarm", { seed: 62, rough: 0.12, when: (x, y) => y > 7 });
  c.trail([[20, 10], [20, 7.5]], 2.2, "trail");
  // Flagged flagstones in front of the gate.
  c.rect(17, 9, 23, 9, "stoneSand");
  c.seal("wCliffDark");

  // ------------------------------------------------------------- the ring gate (the Primary Landmark)
  c.variant("ringGate", "core:obstacle-moon-gate", { appearance: { palette: { body: "#5e5a50", surface: "#a89f88", trim: "#2a2620", emissive: "#f6ecc0" } } });
  c.put("ringGate", 19, 4, { strict: true });
  for (const x of [17, 23]) c.put("guardian-statue", x, 8, { strict: true });
  for (const x of [15, 25]) c.put("stone-lantern", x, 7, { strict: true });
  c.put("columnMoss", 14, 5); c.put("columnBroken", 26, 5);

  // ------------------------------------------------------------- reservations
  for (const leg of legs) c.reserveCurve(leg, 2.4);
  c.reserveRect(14, 1, 26, 11);
  for (const [x, y] of [[35, 33], [5, 23], [35, 13]]) c.reserveRect(x - 2, y - 2, x + 2, y + 2);
  c.reserveRect(10, 41, 18, 46);

  // ------------------------------------------------------------- rests on the lookouts
  c.tryAll([["shrine-altar", 3, 21], ["stone-lantern", 5, 20], ["stone-lantern", 3, 24], ["temple-bell", 2, 23]]);                 // wayside shrine (west hairpin)
  c.tryAll([["handcart", 37, 12], ["crate-stack", 38, 14], ["barrel-stack", 37, 15], ["benchWood", 34, 15]]);                     // drover's camp (upper east hairpin)
  c.tryAll([["benchWood", 37, 32], ["stone-lantern", 37, 34], ["standing-stone", 33, 35]]);                                    // lookout (lower east hairpin)
  c.tryAll([["stone-lantern", 12, 43], ["standing-stone", 12, 38], ["benchWood", 16, 44]]);                                      // valley mouth signpost rest
  // Frozen conifers and boulders on ledges: only on shoulder cells, never on the trail.
  treeStand(c, { region: (x, y) => y > 33 && y < 47 && (x < 10 || x > 20), density: 0.7, names: ["conifer", "coniferDeep", "coniferBlue"], weights: [3, 2, 1], spacing: 2.2, seed: 81 });
  treeStand(c, { region: (x, y) => y > 22 && y <= 33, density: 0.35, names: ["conifer", "coniferDeep"], spacing: 3, seed: 82 });
  treeStand(c, { region: (x, y) => y > 8 && y <= 22, density: 0.3, names: ["coniferFrost", "coniferBlue"], spacing: 3.4, seed: 83 });
  c.scatter(["glacier-boulder", "desert-rock-spire"], { region: (x, y) => y < 36 && y > 3 && !c.isWallAt(x, y), count: 12, spacing: 3.5, removable: true });
  c.scatter(["standing-stone"], { region: (x, y) => y < 38 && y > 8, count: 5, spacing: 5 });

  c.ensureConnected("wCliffDark");

  // ------------------------------------------------------------- decoration
  // Cairns and prayer flags along the climb.
  const spine = curve(TRAIL, 2);
  spine.forEach(([x, y], i) => {
    if (i % 5 === 2 && y < 40 && y > 9) c.deco(["pebble-cluster", "rune-glyph", "pebble-cluster", "knot-charm"][i % 4 === 1 ? 1 : 0], Math.floor(x + (i % 2 ? 2 : -2)), Math.floor(y + 1));
  });
  c.decoAll([["banner", 18, 10], ["banner", 22, 10], ["prayer-paper", 16, 8], ["prayer-paper", 24, 8], ["knot-charm", 16, 9], ["knot-charm", 24, 9], ["banner", 16, 6], ["banner", 24, 6], ["floor-rune", 20, 9], ["floor-rune", 20, 8], ["banner", 17, 3], ["banner", 23, 3]]);
  c.decoAll([["incense-burner", 4, 22], ["offering-tray", 4, 21], ["prayer-paper", 3, 22], ["candle", 4, 23], ["knot-charm", 4, 20], ["signboard", 7, 25]]);
  c.decoAll([["signboard", 14, 43], ["bucket", 16, 43], ["rope-coil", 36, 14], ["firewood", 36, 12], ["sack", 36, 15], ["brazier-flame", 35, 11]]);
  const frozenTok = new Set(["snow", "snowBlue", "gravel", "roughRock", "roughWarm", "gravelDark", "gravelWarm"].map(name => c.tok(name)));
  c.scatterDeco(["snow-drift", "ice-crystals", "frost-rime", "pebble-cluster"], { region: (x, y) => y < 22 && y > 1, count: 34, spacing: 1.7, allowOn: s => frozenTok.has(s) });
  c.scatterDeco(["pebble-cluster", "lichen-patch", "moss-patch"], { region: (x, y) => y >= 22 && y < 39, count: 30, spacing: 1.9, allowOn: s => frozenTok.has(s) });
  c.scatterDeco(["fern", "tall-grass", "leaf-litter", "moss-patch", "grass-tuft", "wildflower-cluster"], { region: (x, y) => y >= 38, count: 48, spacing: 1.6 });

  // ------------------------------------------------------------- lights
  for (const [x, y, r, color, i] of [[20.5, 5.5, 8, "#fff4d0", 0.5], [15.5, 7.5, 3, "#ffcf80", 0.42], [25.5, 7.5, 3, "#ffcf80", 0.42], [4, 22, 4.5, "#ffc27a", 0.5], [36, 13, 4.5, "#ffb867", 0.45], [37, 33, 4, "#ffd9a0", 0.4], [12.5, 43, 4, "#ffd9a0", 0.4], [20, 12, 9, "#dfeeff", 0.2], [26, 20, 9, "#dfeeff", 0.18], [20, 30, 10, "#cfe0f4", 0.16], [20, 42, 9, "#e8f0e0", 0.18]]) c.glow(x, y, r, color, i, i > 0.35 ? 0.05 : 0);

  const scene = {
    id: "fm13-02-pass-dawn",
    name: "山岳峠 — 峠の朝",
    description: "Thin cold dawn over the pass: blue shade on the rock, the snowfield glowing at the saddle, small warm lantern pools at each rest.",
    coreStyle: {
      theme: "core:scene-ice-snow",
      decorationDensity: 0,
      palette: { base: "#7a8696", secondary: "#aab4c4", line: "#eef3fa", accent: "#d8574a", emissive: "#ffe9b0", outline: "#1e2430", body: "#8a8478", surface: "#d4ccb6", trim: "#4a463e", leaf: "#3a6a58", stem: "#4a3428" }
    },
    lighting: { ambientColor: "#dfe9f6", ambientIntensity: 0.9 },
    fog: { mode: "vignette-fog", color: "#e8f0fa", opacity: 0.12, speed: 0.01, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#bcd4f4", strength: 0.07 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.22 }]
  };

  // ------------------------------------------------------------- review
  const entry = [13, 44], access = [20, 10], exit = [20, 2];
  const ground = (x, y) => [c.tok("trail"), c.tok("dirtLight"), c.tok("stoneSand")].includes(c.get(x, y));
  const shrine = near(c, 4, 22), camp = near(c, 36, 13), lookout = near(c, 36, 32), hairpinB = near(c, 20, 29), hairpinC = near(c, 22, 19);
  const review = {
    sizeTier: "S",
    spatialStructure: ["layered", "reveal", "switchback"],
    densityClass: "medium",
    themeStatement: "山岳峠。針葉樹の谷から三度折り返す九十九折の山道を登り、折り返しごとに祠、荷運びの野営、見晴らしの休み処が現れ、岩壁は上へ向かうほど雪に覆われる。道の果ての鞍部には古い石の輪門が立ち、白い空を枠取る。",
    primaryLandmark: { type: "ring-gate-monument", description: "鞍部の中央に立つ古い石の輪門（二体の守護像、石灯籠、苔むした柱、祈りの旗に囲まれ、雪原の白を背に最も明るく読める）", cells: [[20, 5]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "谷の入口。案内石と休み処" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "鞍部の石畳。輪門の真南" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "輪門の向こう側。峠の北の雪原" },
      secondaryLandmarks: [
        { id: "shrine", x: shrine.x, y: shrine.y, note: "西の折り返しの祠" },
        { id: "camp", x: camp.x, y: camp.y, note: "上の東の折り返しの野営" },
        { id: "lookout", x: lookout.x, y: lookout.y, note: "下の東の折り返しの見晴らし" },
        { id: "middleLeg", x: hairpinB.x, y: hairpinB.y, note: "二段目の道の中ほど" },
        { id: "upperLeg", x: hairpinC.x, y: hairpinC.y, note: "三段目の道の中ほど" }
      ],
      activityZones: [{ id: "saddle", x: 20, y: 10 }],
      quietZones: [{ id: "valley", ...near(c, 25, 44) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "shrine"], ["entry", "camp"], ["entry", "lookout"], ["entry", "middleLeg"], ["entry", "upperLeg"], ["entry", "saddle"], ["entry", "valley"]],
    protectedRoutes: [
      { id: "climb", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "谷の入口から三度の折り返しを登って鞍部の輪門前へ" },
      { id: "past-the-gate", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: ground, offRoad: 3 }), minWidth: 2, purpose: "輪門の脇の道を抜けて門の向こうの雪原へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 22, y: 11.5, zoom: 0.55, player: { x: 24.5, y: 11.5 }, note: "Primary Landmark: the ring gate on the snowy saddle at the top of the switchback, rock walls and the trail legs below." },
      { name: "valley", x: 15, y: 42, zoom: 0.75, note: "Entry: the conifer valley mouth, signpost rest and the first leg of the climb." },
      { name: "hairpins", x: 20, y: 27, zoom: 0.5, note: "Switchbacks: trail legs separated by rock bands, the wayside shrine and lookouts." },
      { name: "summit", x: 20, y: 7, zoom: 0.8, note: "The saddle: ring gate, guardian statues, lanterns, prayer flags." },
      { name: "camp", x: 35, y: 13, zoom: 0.85, note: "Drover's camp on the upper east hairpin." },
      { name: "overview", x: 20, y: 24, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "鞍部の古い石の輪門が、雪原の白と守護像・石灯籠・祈りの旗に囲まれて representative / summit で最も目立つ形。岩壁が暗いので輪の白灰が際立つ。",
      "針葉樹の谷、九十九折の岩の道、雪を被る岩壁と青い氷の筋、頂の鞍部。山岳の峠として素材と構図が一致。",
      "暖色の踏み跡が灰色の肩と暗い岩壁の中で唯一の連続した帯として読め、三度の折り返しの方向が一目で分かる。protected route は blocking なし。",
      "祠の香炉と祈り札は西の折り返し、荷車と薪は野営、旗と祈り札は輪門、霜・氷・雪の吹き溜まりは雪線より上の岩場に限定（habitat テスト通過）。",
      "中程度。道と岩壁の対比が主で、物は折り返しの休み処と頂に集中。広い岩場の肩は空けて戦闘余地にした。",
      "岩壁・氷・樹は壁地形または footprint 通りの衝突。道の肩は全て通行可。collision overlay と一致（mismatches 0）。",
      "縦長・白と灰と暖色・折り返し。他の9マップに雪景色と縦の九十九折はなく、構図が重ならない。",
      "layered（段々の岩帯）＋ reveal（折り返すごとに視界が開く）＋ switchback。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function mountainPassSource() {
  const { c, scene, review } = designMountainPass();
  return fieldSource(c, {
    canonicalId: "FM13-02",
    id: "fm13-02",
    name: "山岳峠",
    description: "針葉樹の谷から三度折り返す九十九折を登り、雪の鞍部に立つ古い石の輪門へ至る。岩壁、祠、野営、見晴らしが折り返しごとに現れる。",
    tags: ["mountain", "switchback", "snow", "pass"],
    scene,
    review
  });
}
