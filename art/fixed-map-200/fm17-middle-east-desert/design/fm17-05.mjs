// FM17-05 大礼拝広場 — the great plaza of prayer at the blue hour.
//
// The emptiest, widest and quietest place of the pack. A paved plaza as large as a
// small town is left deliberately bare around a single octagonal ablution pool; the
// only furniture is the grid of prayer mats laid out in rows and the arcades that
// shade its east and west edges. At the north end the prayer hall closes the view:
// a great turquoise dome on a lit drum between two minarets (the Primary Landmark),
// with the niche of the mihrab glowing in its front. The game spawns beside the
// pool in the middle of the emptiness. Symmetry + Hub; a sparse map made of scale.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, desertKit, dome, makeScene, minaret, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 73, H = 76, AX = 36, PY = 38;
const mx = x => W - 1 - x;

export function designPrayerPlaza() {
  const c = new Canvas({ width: W, height: H, seed: 1705 });
  desertKit(c);
  const mirror = () => { for (let y = 0; y < H; y++) for (let x = 0; x < AX; x++) c.terrain[y * W + mx(x)] = c.terrain[y * W + x]; };
  const pair = (name, x, y, w = 1) => { c.put(name, x, y); if (mx(x) - (w - 1) !== x) c.put(name, mx(x) - (w - 1), y); };

  // ================================================================ terrain
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 8, 3) > 0.55, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y, 6, 2) > 0.7, "sandWarm");
  c.paint((x, y) => y >= 66 && c.noise(x, y, 4, 3) > 0.45, "duneMid");
  c.paint((x, y) => y >= 66 && c.isWall(c.get(x, y)) && c.noise(x + 9, y, 3, 2) > 0.65, "duneLit");
  // the enclosure and the plaza: pale flags, a field of inlaid stripes, the great star around the pool
  c.rect(2, 1, 70, 67, "sandstone");
  c.rect(5, 15, 67, 63, "slabWarm");
  c.paint((x, y) => x >= 5 && x <= 67 && y >= 15 && y <= 63 && c.noise(x, y, 3, 2) > 0.6, "slab");
  c.paint((x, y) => x >= 5 && x <= 67 && y >= 15 && y <= 63 && c.noise(x + 31, y, 2.4, 2) > 0.8, "tileWhite");
  // rows of prayer-mat strips north and south of the pool (the mats themselves are decoration)
  for (const [y0, y1] of [[18, 31], [45, 58]]) for (let y = y0; y <= y1; y += 3) for (const [x0, x1] of [[14, 30], [42, 58]]) c.rect(x0, y, x1, y, "slabRose");
  // the great star: concentric diamonds and a ring of lapis, gold and white
  mosaic(c, { x0: AX - 12, y0: PY - 12, x1: AX + 12, y1: PY + 12, pattern: "diamond", a: "tileWhite", b: "turquoiseDeep", cell: 2.2 });
  c.disc(AX + 0.5, PY + 0.5, 8.4, "tileWhite");
  c.paint((x, y) => Math.hypot(x - AX, y - PY) <= 8 && Math.floor(Math.hypot(x - AX, y - PY) / 1.4) % 2 === 1, "lapis");
  c.disc(AX + 0.5, PY + 0.5, 5.6, "tileGold");
  c.disc(AX + 0.5, PY + 0.5, 5.0, "tileWhite");
  c.disc(AX + 0.5, PY + 0.5, 4.2, "shallow");
  c.disc(AX + 0.5, PY + 0.5, 2.6, "shallowDeep");
  c.rect(AX - 2, PY - 12, AX + 2, PY - 9, "slabRose"); c.rect(AX - 2, PY + 9, AX + 2, PY + 12, "slabRose");
  // the arcades: shaded galleries along the east and west walls
  c.rect(6, 15, 11, 63, "slabShade"); c.rect(6, 15, 7, 63, "slabDark");
  mirror();
  c.rect(AX - 1, 15, AX + 1, 63, "slabRose");
  // ---- the prayer hall (north): a lit facade, a great dome on a drum, the mihrab niche
  c.rect(19, 2, 53, 14, "sandstonePale");
  for (let x = 19; x <= 53; x++) { c.set(x, 14, "sandstoneShade"); c.set(x, 13, x % 3 === 1 ? "windowLit" : "sandstonePale"); c.set(x, 12, x % 3 === 1 ? "windowLit" : "wTileTurq"); c.set(x, 11, "wTileBlue"); }
  for (let x = 19; x <= 53; x++) for (const y of [2, 3, 4, 5, 6, 7, 8, 9, 10]) c.set(x, y, "sandstonePale");
  dome(c, { cx: AX, yb: 10, radius: 8, tones: ["domeTurq", "domeTurqB"], ribs: false, crown: "wTileWhite", drum: "lime", drumRows: 2, edge: "domeLapisB", tall: 0.9 });
  for (let x = AX - 8; x <= AX + 8; x++) c.set(x, 9, x % 2 ? "windowLit" : "lime");
  for (let y = 11; y <= 14; y++) { c.set(AX - 3, y, "wTileGold"); c.set(AX + 3, y, "wTileGold"); }
  c.rect(AX - 2, 11, AX + 2, 15, "rugSaffron"); c.rect(AX - 1, 11, AX + 1, 15, "rugRed");
  // minarets on the flanks of the hall and at the south corners of the plaza
  for (const x of [16, 56]) minaret(c, { cx: x, yb: 14, height: 13, width: 3, shaft: "sandstonePale", cap: "domeTurq" });
  for (const x of [8, 64]) minaret(c, { cx: x, yb: 61, height: 9, width: 3, shaft: "sandstonePale", cap: "domeTurq" });
  // ---- the south portal: two towers, a passage, the outer road
  for (const [x0, x1] of [[26, 31], [41, 46]]) {
    c.rect(x0, 56, x1, 67, "sandstone");
    for (let x = x0; x <= x1; x++) { c.set(x, 56, x % 2 ? "sandstonePale" : "sandstoneShade"); c.set(x, 59, "wTileTurq"); c.set(x, 60, "wTileBlue"); c.set(x, 67, "sandstoneShade"); }
    for (const y of [57, 62, 65]) for (let x = x0 + 1; x <= x1 - 1; x += 2) c.set(x, y, y === 57 ? "windowLit" : "window");
    dome(c, { cx: Math.round((x0 + x1) / 2), yb: 55, radius: 2, tones: ["domeGold", "domeGoldB"], ribs: false, crown: "wTileWhite", drum: "sandstonePale", drumRows: 1, edge: "sandstoneShade" });
  }
  c.rect(32, 56, 40, 68, "slabWarm"); c.rect(33, 62, 39, 68, "cobbleShade"); c.rect(34, 62, 38, 68, "slabShade");
  c.rect(32, 68, 40, 70, "slab"); c.stroke(curve([[AX, 74], [AX - 1, 71]], 6), 2.4, "trail", { seed: 6 });
  mirror();
  c.seal("duneShade");

  // ---------------------------------------------------------------- landmark first
  // the pool's fountain and the mihrab's lamps; the pillars of the two arcades, one in three left open
  placeAll(c, [["fountain", AX, PY], ["lantern", AX - 3, 12], ["lantern", AX + 3, 12], ["lantern", AX - 1, 11], ["lantern", AX + 1, 11], ["guardian", 33, 54], ["guardian", 39, 54]]);
  for (let y = 16; y <= 62; y += 3) { c.put("column", 11, y); c.put("column", mx(11), y); }
  // four lamp posts at the corners of the great star
  placeAll(c, [["lantern", AX - 11, PY - 11], ["lantern", AX + 11, PY - 11], ["lantern", AX - 11, PY + 11], ["lantern", AX + 11, PY + 11]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 73), gate = near(c, AX, 66), pool = near(c, AX, PY + 6), mihrab = near(c, AX, 12), arcade = near(c, 8, 30), tower = near(c, 14, 55), north = near(c, AX, 17);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toPool: routeBetween(c, [gate.x, gate.y], [pool.x, pool.y], { wide: 3 }),
    toNorth: routeBetween(c, [pool.x, pool.y], [north.x, north.y], { wide: 3 }),
    toMihrab: routeBetween(c, [north.x, north.y], [mihrab.x, mihrab.y], { wide: 3 }),
    toArcade: routeBetween(c, [pool.x, pool.y], [arcade.x, arcade.y], { wide: 2 }),
    toTower: routeBetween(c, [gate.x, gate.y], [tower.x, tower.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // very little: stone benches in the arcades, a few tall lamps down the axis, water jars
  for (let y = 19; y <= 58; y += 13) { pair("benchStone", 9, y); }
  for (const y of [22, 30, 46, 54]) { pair("lantern", AX - 4, y); }
  pair("well", 20, 38); pair("well", 20, 20); pair("well", 20, 56);
  // waymark obelisks at the edges of the two mat fields, each a single tall stone against the sky
  pair("obelisk", 13, 17); pair("obelisk", 13, 59);
  // the plaza edge: a palm at the corners of the south portal, standing stones at the north
  placeAll(c, [["palm", 17, 64], ["palm", 54, 64], ["palmBright", 22, 63]]);
  // outside: the long road, bleached bones
  placeAll(c, [["stele", 33, 72], ["stele", 39, 72], ["scrub", 12, 71], ["cactus", 60, 72], ["rockSpireRose", 10, 72], ["rockSpire", 63, 73], ["palmDead", 52, 72]]);
  const repair = c.ensureConnected(() => "sandstoneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  const pairDeco = (name, x, y) => { c.deco(name, x, y); c.deco(name, mx(x), y); };
  // the prayer mats, laid in neat rows facing the hall
  for (const [y0, y1] of [[18, 31], [45, 58]]) for (let y = y0; y <= y1; y += 3) for (let x = 15; x <= 29; x += 2) { c.deco("rug", x, y); c.deco("rug", mx(x), y); }
  // the mihrab: candles, incense, a niche of lamps
  placeDecos(c, [["candles", AX - 1, 12], ["candles", AX + 1, 12], ["incense", AX - 2, 14], ["incense", AX + 2, 14], ["brazier", AX, 12], ["crest", AX, 10], ["scroll", AX - 1, 14], ["book", AX + 1, 14]]);
  for (let x = 24; x <= AX - 5; x += 3) pairDeco("lantern", x, 15);
  for (const x of [23, 28, 33]) pairDeco("banner", x, 15);
  // the pool: a ring of lilies and inlay marks along the great star
  placeDecos(c, [["waterLily", AX - 3, PY], ["waterLily", AX + 3, PY], ["lilyPad", AX, PY - 3], ["lilyPad", AX, PY + 3], ["lotus", AX - 2, PY + 2], ["lotus", AX + 2, PY - 2], ["foam", AX - 1, PY - 1], ["foam", AX + 1, PY + 1]]);
  for (const d of [[AX - 7, PY], [AX + 7, PY], [AX, PY - 7], [AX, PY + 7], [AX - 5, PY - 5], [AX + 5, PY - 5], [AX - 5, PY + 5], [AX + 5, PY + 5]]) c.deco("inlay", d[0], d[1]);
  for (const d of [[AX - 10, PY], [AX + 10, PY], [AX, PY - 10], [AX, PY + 10]]) c.deco("moon", d[0], d[1]);
  // the arcades: a lamp every few columns, ewers and a book left on a bench
  for (let y = 17; y <= 62; y += 6) pairDeco("lantern", 9, y);
  pairDeco("bucket", 8, 24); pairDeco("bucket", 8, 44); pairDeco("book", 9, 31); pairDeco("cup", 9, 32); pairDeco("pot", 8, 58); pairDeco("pot", 8, 17);
  // the portal: banners and its lanterns
  placeDecos(c, [["banner", 33, 58], ["banner", 39, 58], ["lantern", 33, 64], ["lantern", 39, 64], ["crest", AX, 56], ["inlay", AX, 60], ["inlay", AX - 2, 62], ["inlay", AX + 2, 62]]);
  // the wind: sand drifting across the stones, a little salt, nothing else
  c.scatterDeco(["desertGrass", "pebbles", "salt", "leaves", "feather"], { region: (x, y) => y >= 15 && y <= 63, count: 22, spacing: 4, allowOn: on("slabWarm", "slab") });
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles"], { region: (x, y) => y >= 69, count: 16, spacing: 2.8, allowOn: on("sand", "sandPale", "sandWarm", "trail") });

  // ================================================================ lights
  c.light(AX + 0.5, 9.5, 12, "#9fe8e0", 0.55);                         // the dome, lit from within
  c.light(AX + 0.5, 12.5, 5.5, "#ffd070", 0.8, { flicker: 0.05 });      // the mihrab
  c.light(AX + 0.5, PY + 0.5, 9, "#a8f0ee", 0.75);                      // the pool
  for (let y = 17; y <= 62; y += 6) { c.light(9.5, y + 0.5, 3.2, "#ffd08a", 0.5, { flicker: 0.05 }); c.light(mx(9) + 0.5, y + 0.5, 3.2, "#ffd08a", 0.5, { flicker: 0.05 }); }
  for (const x of [24, 30, 42, 48]) c.light(x + 0.5, 15.5, 4, "#ffd08a", 0.45, { flicker: 0.05 });
  for (const [x, y] of [[AX - 11, PY - 11], [AX + 11, PY - 11], [AX - 11, PY + 11], [AX + 11, PY + 11]]) c.light(x + 0.5, y + 0.5, 4.5, "#ffd890", 0.55, { flicker: 0.05 });
  c.light(AX + 0.5, 64.5, 5, "#ffd890", 0.5, { flicker: 0.05 });
  c.light(16.5, 8.5, 5, "#ffd890", 0.45); c.light(56.5, 8.5, 5, "#ffd890", 0.45);

  const scene = makeScene({
    id: "fm17-05-blue-hour-plaza",
    name: "大礼拝広場 — 青い刻",
    description: "The blue hour: a violet-blue sky over the pale stones, the dome and the mihrab lit from within, lamps along the arcades and one turquoise pool in an enormous quiet.",
    palette: { ...BASE_PALETTE, base: "#34406a", secondary: "#8a98c8", accent: "#2ad0c8", emissive: "#ffe090", surface: "#c8d0ec", leaf: "#4a8a68", light: "#d8e8ff", fabric: "#4a64b8" },
    ambientColor: "#a9b9ee",
    ambientIntensity: 0.82,
    fog: { mode: "low-ground", color: "#b8c4f0", opacity: 0.12, speed: 0.015, scale: 2 },
    grading: [{ type: "color-tint", color: "#7a8cff", strength: 0.14 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.42, blur: 1.8 }, { type: "vignette", strength: 0.38 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["symmetry", "hub"],
    densityClass: "low",
    themeStatement: "町ひとつ分の広さの礼拝広場を、八角の池ひとつと礼拝の敷物の列だけを置いて意図的に空けた、最も広く静かなマップ。北の端に青緑の大ドームと二本のミナレット、灯る壁龕の礼拝堂が視界を閉じる。東西の回廊が日陰をつくり、青い刻の薄暮に灯りが点る。",
    primaryLandmark: { description: "広場の北端の礼拝堂（青緑の大ドームと灯る窓の胴、青緑と青のタイル帯、両脇の二本のミナレット、正面で光る壁龕）", cells: [[16, 1], [56, 15]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "広場の南、砂漠の道の終点" },
      primaryLandmarkAccess: { ...mihrab, passableRequired: true, note: "礼拝堂正面の壁龕の前" },
      exit: { ...arcade, passableRequired: true, note: "西の回廊" },
      exits: [],
      secondaryLandmarks: [{ id: "south-portal", ...gate, note: "南の門の通路" }, { id: "ablution-pool", ...pool, note: "八角の沐浴の池（開始地点）" }, { id: "north-plaza", ...north, note: "礼拝堂の前の広場" }, { id: "south-minaret", ...tower, note: "南西のミナレットの根元" }],
      activityZones: [{ id: "mat-field", ...near(c, 22, 24) }],
      quietZones: [{ id: "east-arcade", ...near(c, 64, 40) }]
    },
    requiredConnections: [["entry", "south-portal"], ["south-portal", "ablution-pool"], ["ablution-pool", "north-plaza"], ["north-plaza", "primaryLandmarkAccess"], ["ablution-pool", "exit"], ["south-portal", "south-minaret"]],
    protectedRoutes: [
      protectedRoute(c, { id: "road-to-portal", from: "entry", to: "south-portal", waypoints: routes.toGate, purpose: "砂漠の道から南の門へ" }),
      protectedRoute(c, { id: "portal-to-pool", from: "south-portal", to: "ablution-pool", waypoints: routes.toPool, purpose: "門から広場の軸を池へ" }),
      protectedRoute(c, { id: "pool-to-hall-court", from: "ablution-pool", to: "north-plaza", waypoints: routes.toNorth, purpose: "池から礼拝堂の前の広場へ" }),
      protectedRoute(c, { id: "court-to-mihrab", from: "north-plaza", to: "primaryLandmarkAccess", waypoints: routes.toMihrab, purpose: "広場から礼拝堂の壁龕へ" }),
      protectedRoute(c, { id: "pool-to-west-arcade", from: "ablution-pool", to: "exit", waypoints: routes.toArcade, purpose: "池から西の回廊へ" }),
      protectedRoute(c, { id: "portal-to-minaret", from: "south-portal", to: "south-minaret", waypoints: routes.toTower, purpose: "南の門から南西のミナレットへ" })
    ],
    visualSelfQa: SELF_QA["fm17-05"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-05");
  return { c, scene, review, repair, routes };
}

export function prayerPlazaSource() {
  const { c, scene, review } = designPrayerPlaza();
  return toSource(c, {
    canonicalId: "FM17-05",
    id: "fm17-05",
    name: "大礼拝広場",
    description: "町ひとつ分の広さの礼拝広場。八角の池と礼拝の敷物の列だけを置いて意図的に空け、北端の青緑の大ドームと二本のミナレットの礼拝堂が視界を閉じる。青い刻の静けさのマップ。",
    tags: ["fixed-map-200", "fm-17", "desert", "prayer-plaza", "dome", "minaret", "quiet"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-palace-gardens",
    package: PACKAGE,
    scene,
    review
  });
}
