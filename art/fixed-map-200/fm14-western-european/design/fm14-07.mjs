// FM14-07 時計塔広場 — the Clock Tower Plaza at the midnight chime.
//
// A round plaza whose paving is itself a dial: concentric rings and eight
// spokes radiate from the clock tower, and twelve lamp posts stand at the hour
// marks. The tower's south face carries a glowing five-cell clock dial above its
// door (the Primary Landmark, lit gold against a deep-blue night). A bandstand,
// a newspaper kiosk and benches sit on the ring; four streets leave the circle.
// A Ring + Hub with radial symmetry, quiet and nearly empty on purpose.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, makeScene, near, paintHouses, partitionHouses, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, toSource, westernKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 50, H = 52;
const PX = 24.5, PY = 28, R = 21;
const dist = (x, y) => Math.hypot(x + 0.5 - PX, (y + 0.5 - PY));

export function designClockPlaza() {
  const c = new Canvas({ width: W, height: H, seed: 1407 });
  westernKit(c);

  // ================================================================ terrain
  c.fillAll("terracotta");
  // The round plaza and its four streets.
  c.paint((x, y) => dist(x, y) <= R, "flag");
  c.rect(23, 46, 26, 50, "flag"); c.rect(0, 26, 6, 29, "flag"); c.rect(43, 26, 49, 29, "flag"); c.rect(23, 1, 26, 8, "flag");
  // Worn paving: warm and bright slabs, a little gravel near the ring.
  c.paint((x, y) => dist(x, y) <= R - 1.6 && c.get(x, y) === c.tok("flag") && c.noise(x, y, 2.6, 2) > 0.7, "cobbleWarm");
  c.paint((x, y) => dist(x, y) <= R - 1.6 && c.get(x, y) === c.tok("flag") && c.noise(x + 30, y, 2.2, 2) > 0.74, "flagBright");
  c.paint((x, y) => dist(x, y) <= R - 1.6 && c.get(x, y) === c.tok("flag") && c.noise(x + 60, y, 2, 2) > 0.8, "cobble");
  // The dial paving: rings and spokes.
  c.paint((x, y) => dist(x, y) <= R && dist(x, y) > R - 1.6, "flagDark");
  c.paint((x, y) => dist(x, y) > 15.2 && dist(x, y) <= 16.6, "brickPale");
  c.paint((x, y) => dist(x, y) > 9.4 && dist(x, y) <= 10.6, "flagDark");
  c.paint((x, y) => dist(x, y) > 5.2 && dist(x, y) <= 6.4, "brickPale");
  const spoke = (angle, from, to) => {
    for (let r = from; r <= to; r += 0.35) {
      const x = Math.floor(PX + Math.cos((angle * Math.PI) / 180) * r), y = Math.floor(PY + Math.sin((angle * Math.PI) / 180) * r);
      if (c.isFloorAt(x, y)) c.set(x, y, "brickPale");
    }
  };
  for (let a = 0; a < 360; a += 45) spoke(a, 6.2, R - 1.8);
  // Hour dots: twelve flagDark discs on the outer ring between the lamp posts.
  for (let hour = 0; hour < 12; hour++) {
    const a = ((hour * 30 + 15) * Math.PI) / 180;
    c.set(Math.floor(PX + Math.cos(a) * 12.5), Math.floor(PY + Math.sin(a) * 12.5), "flagDark");
  }
  // The clock tower: slate pyramid roof, verdigris crown, gold finial, stone shaft and dial.
  const T = { x0: 20, x1: 29, y0: 16, y1: 28 };
  c.rect(T.x0, T.y0, T.x1, 22, "slate");
  for (let i = 0; i < 4; i++) c.rect(T.x0 + i, T.y0 + i, T.x1 - i, 22 - (i === 0 ? 0 : 0), i % 2 === 0 ? "slate" : "slateB");
  c.rect(22, 18, 27, 22, "verdigris");
  c.rect(23, 19, 26, 21, "verdigrisB");
  c.rect(24, 20, 25, 20, "thatch");
  c.rect(T.x0, 23, T.x1, 28, "stoneLight");
  // The dial: a ring of gold around a cream face with dark hands.
  const dial = [" ggg ", "gwwwg", "gwdwg", "gwwwg", " ggg "];
  dial.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch === "g") c.set(22 + dx, 23 + dy, "glassGold"); else if (ch === "w") c.set(22 + dx, 23 + dy, "plaster"); else if (ch === "d") c.set(22 + dx, 23 + dy, "windowDark"); }));
  c.set(24, 24, "windowDark"); c.set(25, 25, "windowDark");           // hands: ten past twelve
  c.set(27, 25, "stoneDark");
  c.rect(24, 28, 25, 28, "door");
  // Bandstand platform (north-east), a kiosk pad (south-west).
  c.disc(34.5, 17.5, 3.6, "woodWarm");
  c.disc(34.5, 17.5, 2.2, "wood");
  // Houses ring the plaza and face it.
  const solid = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.get(x, y) === c.tok("terracotta");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 96, spacing: 3.9, seed: 77 }), { windowRate: 0.4, doorRate: 0.18, seed: 770 });
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  // Twelve lamp posts mark the hours; the hour dots lie between them.
  const hourLamps = ringPlace(c, ["lampPost"], PX - 0.5, PY - 0.5, 18.2, 12, { phase: 0 });
  placeAll(c, [["pillarWhite", 20, 29], ["pillarWhite", 29, 29]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 24, 49), access = near(c, 24, 31), bandstand = near(c, 34, 21), kiosk = near(c, 12, 37), north = near(c, 24, 3), west = near(c, 2, 27), east = near(c, 47, 27);
  const routes = {
    gateToTower: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    toBandstand: routeBetween(c, [access.x, access.y], [bandstand.x, bandstand.y]),
    toKiosk: routeBetween(c, [access.x, access.y], [kiosk.x, kiosk.y]),
    toNorth: routeBetween(c, [access.x, access.y], [north.x, north.y]),
    toWest: routeBetween(c, [access.x, access.y], [west.x, west.y]),
    toEast: routeBetween(c, [access.x, access.y], [east.x, east.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Bandstand: four white posts, benches facing in.
  placeAll(c, [["pillarWhite", 32, 15], ["pillarWhite", 37, 15], ["pillarWhite", 32, 20], ["pillarWhite", 37, 20], ["bench", 33, 18], ["bench", 36, 18], ["roundTableCandle", 34, 17]]);
  // Newspaper kiosk (south-west) and benches on the ring.
  placeAll(c, [["kiosk", 11, 37], ["bench", 9, 40], ["bench", 14, 40], ["roundTableCup", 12, 41], ["chair", 11, 41], ["chair", 13, 41]]);
  ringPlace(c, ["bench"], PX - 0.5, PY - 0.5, 12.4, 8, { phase: 22.5, skip: (a, x, y) => c.occupied.has(c.index(x, y)) });
  // Trees outside the ring: bare and autumn limes, a few conifers.
  ringPlace(c, ["treeBare", "treeAutumn", "conifer"], PX - 0.5, PY - 0.5, 19.6, 16, { phase: 11 });
  // The tower's guard: two bronze knights beside the door, hedge blocks and potted trees.
  placeAll(c, [["statueKnightBronze", 22, 29], ["statueKnightBronze", 27, 29], ["hedgeBlock", 19, 30], ["hedgeBlock", 30, 30]]);
  // Night-watch details: a drinking fountain, a bookstall table, a cart, a barrel stack, a wardrobe-sized
  // notice cabinet and a pair of braziers' stands (armour stands) by the tower door.
  placeAll(c, [["well", 38, 36], ["longTableBooks", 36, 40], ["handcart", 40, 40], ["barrels", 10, 20], ["crates", 12, 20], ["cupboard", 20, 38], ["weaponRack", 29, 30], ["armorStand", 19, 28], ["gargoyle", 20, 17], ["gargoyle", 29, 17]]);
  const repair = c.ensureConnected(() => "stoneDark");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  placeDecos(c, [["candles", 23, 29], ["candles", 26, 29], ["flowerbed", 21, 29], ["flowerbed", 28, 29], ["rose", 21, 30], ["rose", 28, 30], ["sunSymbol", 24, 30], ["moonSymbol", 25, 30], ["crest", 24, 29], ["crest", 25, 29], ["lantern", 24, 27], ["lantern", 25, 27]]);
  // The dial pavement: gear and star-map marks in the rings, sun and moon at the centre line.
  c.scatterDeco(["gear", "starMap", "sunSymbol", "moonSymbol"], { region: (x, y) => dist(x, y) > 9.4 && dist(x, y) < 10.6, count: 8, spacing: 3.5, allowOn: on("flagDark") });
  c.scatterDeco(["leaves", "pebbles", "feathers"], { region: (x, y) => dist(x, y) < R - 2, count: 40, spacing: 2.4, allowOn: on("flag", "brickPale", "flagDark") });
  // Bandstand.
  placeDecos(c, [["banner", 33, 16], ["banner", 36, 16], ["candles", 34, 15], ["flowerbed", 32, 18], ["flowerbed", 37, 18], ["lantern", 34, 20], ["cushion", 33, 19]]);
  // Kiosk: papers, a bucket, a lamp.
  placeDecos(c, [["scroll", 13, 38], ["bookStack", 10, 38], ["sign", 12, 39], ["lantern", 11, 39], ["cup", 12, 40], ["leaves", 14, 41]]);
  // Streets: lamps and lanterns.
  for (const [x, y] of [[22, 47], [27, 47], [22, 43], [27, 43], [22, 6], [27, 6], [4, 25], [4, 30], [45, 25], [45, 30]]) c.deco("lamp", x, y);
  c.scatterDeco(["lantern"], { region: (x, y) => dist(x, y) > R - 3 && dist(x, y) < R - 1, count: 16, spacing: 4, allowOn: on("flag", "flagDark") });

  // ================================================================ lights
  c.light(24.5, 25.5, 10.5, "#ffd884", 0.9);
  c.light(24.5, 25.5, 4, "#fff2c0", 0.7);
  for (const [x, y] of hourLamps) c.light(x + 0.5, y + 0.5, 3.8, "#ffe2a0", 0.45, { flicker: 0.04 });
  for (const [x, y] of [[24.5, 47.5], [24.5, 5.5], [4, 27.5], [45, 27.5]]) c.light(x, y, 3.4, "#ffe2a0", 0.4);
  c.light(34.5, 17.5, 4.4, "#ffc880", 0.5, { flicker: 0.05 });
  c.light(12, 38, 3.4, "#ffe0a8", 0.45, { flicker: 0.04 });
  c.light(24.5, 29.5, 3, "#ffc060", 0.5, { flicker: 0.06 });

  const scene = makeScene({
    id: "fm14-07-midnight-chime",
    name: "時計塔広場 — 真夜中の鐘",
    description: "Deep blue night as the midnight bell rings: the clock dial glows gold, twelve lamps mark the hours on the dial-shaped paving and the roofs sleep dark around the plaza.",
    theme: "core:scene-steampunk-clockwork",
    palette: { ...BASE_PALETTE, base: "#2e3250", secondary: "#5a6288", accent: "#e8c060", fabric: "#6a4a8a", surface: "#c0c4d8", trim: "#404868", metal: "#c8b070", emissive: "#fff2c0", light: "#ffe8a8" },
    ambientColor: "#7a8ac8",
    ambientIntensity: 0.6,
    fog: { mode: "low-ground", color: "#6070b0", opacity: 0.08, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#5a70d0", strength: 0.14 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "hub", "radial-symmetry"],
    densityClass: "low",
    themeStatement: "真夜中の鐘の鳴る時計塔広場。舗装が文字盤になった円形広場の中心に時計塔が立ち、南面の金色の文字盤が深い青の夜に光る。12本の街灯が時刻の目印、野外音楽堂と売店が環に座る。",
    primaryLandmark: { description: "広場中央の時計塔（スレートの四角錐の屋根、緑青の冠と金の尖頭、南面の金色の文字盤と扉、青銅の騎士像）", cells: [[24, 25], [25, 25]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の通りから広場に入る所" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "塔の扉の前、文字盤を見上げる位置" },
      exit: { ...north, passableRequired: true, note: "北の通りの出口" },
      exits: [{ id: "westStreet", ...west, note: "西の通り" }, { id: "eastStreet", ...east, note: "東の通り" }],
      secondaryLandmarks: [{ id: "bandstand", ...bandstand, note: "北東の野外音楽堂" }, { id: "kiosk", ...kiosk, note: "南西の新聞売店" }],
      activityZones: [{ id: "dialRing", ...near(c, 24, 38) }],
      quietZones: [{ id: "northBack", ...near(c, 24, 10) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "westStreet"], ["primaryLandmarkAccess", "eastStreet"], ["primaryLandmarkAccess", "bandstand"], ["primaryLandmarkAccess", "kiosk"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-tower", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToTower, purpose: "南の通りから広場の南の軸を進み時計塔の前へ" }),
      protectedRoute(c, { id: "tower-to-north", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toNorth, purpose: "時計塔の脇を回って北の通りへ", narrowIntent: "塔の脇の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "tower-to-west", from: "primaryLandmarkAccess", to: "westStreet", waypoints: routes.toWest, purpose: "時計塔の前から西の通りへ", narrowIntent: "塔の脇の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "tower-to-east", from: "primaryLandmarkAccess", to: "eastStreet", waypoints: routes.toEast, purpose: "時計塔の前から東の通りへ", narrowIntent: "塔の脇の通路は2マス未満の箇所を意図" }),
      protectedRoute(c, { id: "tower-to-bandstand", from: "primaryLandmarkAccess", to: "bandstand", waypoints: routes.toBandstand, purpose: "時計塔の前から北東の野外音楽堂へ", narrowIntent: "音楽堂の入口は狭い開口を意図" }),
      protectedRoute(c, { id: "tower-to-kiosk", from: "primaryLandmarkAccess", to: "kiosk", waypoints: routes.toKiosk, purpose: "時計塔の前から南西の新聞売店へ", narrowIntent: "売店の周りは狭い路を意図" })
    ],
    visualSelfQa: SELF_QA["fm14-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-07");
  return { c, scene, review, repair, routes };
}

export function clockPlazaSource() {
  const { c, scene, review } = designClockPlaza();
  return toSource(c, {
    canonicalId: "FM14-07",
    id: "fm14-07",
    name: "時計塔広場",
    description: "真夜中の鐘の鳴る円形広場。舗装は文字盤の形をして中心に時計塔が立ち、南面の金色の文字盤が夜に光る。12本の街灯が時刻を刻み、野外音楽堂と売店が環に座る。",
    tags: ["fixed-map-200", "fm-14", "western-european", "clock-tower", "plaza", "night"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-royal-capital",
    package: PACKAGE,
    scene,
    review
  });
}
