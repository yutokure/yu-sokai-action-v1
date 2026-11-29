// FM28-08 巨大な地下駐車場 — level B3, and one car with its headlights on.
//
// Layered grid + Reveal. A hall so wide that its far wall is never on screen: columns on an eight-cell grid,
// painted bays, an aisle every twelve rows, a drive-arrow every sixteen cells, the four quarters of the level colour
// coded red, blue, green and orange. It is almost dark: the lights are a trail of cold pools that lead from the
// stair core down the main aisle and then simply stop. Far in the orange quarter, in a block of empty bays, one white
// car stands with its headlights on, and its two warm cones are the only warm light on the whole level. Nothing is
// wrong with it. Density: very low.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 104, H = 76;
const COL_X = [12, 20, 28, 36, 44, 52, 60, 68, 76, 84, 92];
const BAND_Y = [16, 28, 40, 52, 64];                 // the first row of each 4-deep band of bays; aisles lie between the bands

export function designGarage() {
  const c = new Canvas({ width: W, height: H, seed: 2808 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  c.rect(3, 12, 100, 72, "concrete");
  c.rect(44, 2, 59, 11, "tileGrey");                    // the stair core: tile, not concrete
  c.rect(49, 11, 54, 12, "tileGrey");                   // its opening onto the hall
  c.rect(94, 3, 100, 11, "asphalt");                    // the up-ramp, a seven-wide lane that leaves the hall at the north-east
  c.rect(3, 36, 8, 44, "tileGrey");                     // the west stair, a second way out: a notch in the west wall
  c.rect(50, 38, 57, 45, "concreteDark");               // the fan room in the middle of the level
  // floor: oil-stained concrete in loose 4x4 patches, then the paint
  c.paint((x, y) => x >= 3 && x <= 100 && y >= 12 && y <= 72, (x, y) => (c.noise(x, y, 5, 2) > 0.62 ? "concreteB" : c.noise(x + 40, y, 7, 2) > 0.7 ? "concreteStain" : "concrete"));
  // the four quarters carry a coloured stripe along every bay band
  const zoneOf = (x, y) => (x < 52 ? (y < 42 ? "Red" : "Green") : (y < 42 ? "Blue" : "Orange"));
  const zoneFloor = { Red: "zoneRed", Blue: "zoneBlue", Green: "zoneGreen", Orange: "zoneOrange" };
  for (const by of BAND_Y) for (let x = 4; x <= 99; x++) { c.set(x, by + 4 > 71 ? 71 : by + 4, zoneFloor[zoneOf(x, by)]); }
  // bay lines: a stall every four cells, four cells deep, on each band
  for (const by of BAND_Y) for (let x = 4; x <= 100; x += 4) for (let y = by; y <= by + 3; y++) if (y <= 71) c.set(x, y, "asphaltLine");
  // drive aisles: a dashed yellow centre line and, every sixteen cells, an arrow decoration (below)
  for (let k = 0; k < BAND_Y.length - 1; k++) { const y = BAND_Y[k] + 4 + 3; for (let x = 4; x <= 99; x++) if (x % 6 < 3) c.set(x, y, "asphaltLineY"); }
  // the cross aisle that leads to the stair core is wider: a long yellow-edged lane down x = 50..53
  for (let y = 13; y <= 71; y++) { c.set(49, y, "asphaltLineY"); c.set(54, y, "asphaltLineY"); }
  // the ramp lane
  for (let y = 3; y <= 11; y++) { c.set(94, y, "asphaltLineY"); c.set(100, y, "asphaltLineY"); }
  c.rect(97, 3, 97, 11, "asphaltLine");
  c.paint((x, y) => x >= 94 && x <= 100 && y >= 9 && y <= 11 && (x + y) % 2 === 0, "tactile");
  // the core: a runner of tile in a darker grey toward the opening
  c.paint((x, y) => x >= 44 && x <= 59 && y >= 2 && y <= 11, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileGrey" : "tileGreyB"));
  c.paint((x, y) => x >= 49 && x <= 54 && y >= 11 && y <= 12, "tileWhiteB");

  bandWalls(c, "wVoid", [[1.2, "wConcrete"], [2.3, "wConcreteDark"]], { wobble: 0, last: "wVoid" });
  // yellow-black hazard on the walls at the ramp and the west stair
  for (let y = 3; y <= 11; y++) { c.set(93, y, "wMetalYellow"); c.set(101, y, "wMetalYellow"); }
  for (let y = 36; y <= 44; y++) c.set(2, y, "wMetalGreen");
  for (let x = 44; x <= 59; x++) c.set(x, 1, "wMetalGreen");

  // ================================================================ landmark first: the one lit car, and a neighbourhood of nothing
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  put("carLit", 88, 65);
  // columns: one on every stall line that is a multiple of eight, in the bay band, painted in the quarter's colour
  const columnName = z => ({ Red: "columnRed", Blue: "columnBlue", Green: "columnGreen", Orange: "columnOrange" })[z];
  for (const by of BAND_Y) for (const x of COL_X) { if (x >= 49 && x <= 54) continue; const y = Math.min(by + 1, 70); c.put(columnName(zoneOf(x, y)), x, y, { strict: false }); }
  // columns that stand in the cross aisle's wall of light: a pair every sixteen rows
  for (let y = 20; y <= 68; y += 16) { c.put("columnWhite", 48, y, { strict: false }); c.put("columnWhite", 55, y, { strict: false }); }

  // the stair core, the pay station and the fan room
  put("vendingGreen", 46, 4); put("vendingBlue", 47, 4); put("benchMetal", 56, 4); put("benchMetal", 56, 8);
  for (const x of [49, 52, 55]) c.put("doorGrey", x, 3, { strict: false });
  put("kioskBlue", 23, 17); put("benchMetal", 26, 17);
  put("generator", 51, 40); put("tank", 56, 40); put("pipeJunction", 51, 44); put("valveStation", 56, 44);
  for (const x of [4, 7]) c.put("doorGreen", x, 37, { strict: false });
  for (const y of [4, 8]) c.put("barrier", 95, y, { strict: false });
  c.put("barrier", 99, 6, { strict: false });
  c.put("handcart", 70, 22, { strict: false }); c.put("handcart", 31, 50, { strict: false });
  c.put("dumpster", 6, 66, { strict: false }); c.put("dumpster", 98, 22, { strict: false });

  // ================================================================ anchors, routes
  const entry = near(c, 52, 6);
  const mouth = near(c, 52, 14), payStation = near(c, 24, 20), aisleMid = near(c, 52, 46), fanDoor = near(c, 53, 47), westStair = near(c, 6, 40), ramp = near(c, 97, 8), carApproach = near(c, 86, 63), litCar = near(c, 88, 62), blueBay = near(c, 76, 30), greenBay = near(c, 28, 56);
  const routes = {
    toHall: routeBetween(c, [entry.x, entry.y], [mouth.x, mouth.y], { wide: 3 }),
    toAisle: routeBetween(c, [mouth.x, mouth.y], [aisleMid.x, aisleMid.y], { wide: 3 }),
    toCar: routeBetween(c, [aisleMid.x, aisleMid.y], [carApproach.x, carApproach.y], { wide: 3 }),
    toLit: routeBetween(c, [carApproach.x, carApproach.y], [litCar.x, litCar.y], { wide: 1 }),
    toPay: routeBetween(c, [mouth.x, mouth.y], [payStation.x, payStation.y], { wide: 3 }),
    toRamp: routeBetween(c, [mouth.x, mouth.y], [ramp.x, ramp.y], { wide: 3 }),
    toWest: routeBetween(c, [payStation.x, payStation.y], [westStair.x, westStair.y], { wide: 3 }),
    toGreen: routeBetween(c, [westStair.x, westStair.y], [greenBay.x, greenBay.y], { wide: 3 }),
    toFan: routeBetween(c, [aisleMid.x, aisleMid.y], [fanDoor.x, fanDoor.y], { wide: 2 }),
    toBlue: routeBetween(c, [ramp.x, ramp.y], [blueBay.x, blueBay.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, mouth, aisleMid, carApproach, litCar, payStation, westStair, ramp, fanDoor, blueBay, greenBay]);

  // ================================================================ cars: a few, parked neatly, none near the lit one
  const stall = (x, band, dx = 1) => [x + dx, BAND_Y[band] + 1];
  const park = (name, x, band) => { const [cx, cy] = stall(x, band); c.put(name, cx, cy, { strict: false }); };
  for (const [name, x, band] of [["carSilver", 8, 0], ["carBlack", 16, 0], ["carWhite", 24, 0], ["carBlue", 36, 0], ["car", 40, 0], ["carRed", 64, 0], ["carBlack", 72, 0], ["carSilver", 80, 0],
    ["carWhite", 4, 1], ["car", 16, 1], ["carSilver", 24, 1], ["carRed", 36, 1], ["carBlue", 64, 1], ["carBlack", 80, 1], ["carWhite", 88, 1],
    ["carSilver", 8, 2], ["carBlack", 28, 2], ["carWhite", 40, 2], ["carBlue", 68, 2], ["car", 92, 2],
    ["carRed", 12, 3], ["carWhite", 32, 3], ["carBlack", 60, 3],
    ["carSilver", 20, 4], ["carBlue", 48 - 4, 4], ["carWhite", 12, 4], ["carBlack", 28, 4]]) park(name, x, band);
  const repair = c.ensureConnected(() => "wConcreteDark");

  // ================================================================ decoration: paint, stains and signs, no clutter
  const deco = (name, x, y) => c.deco(name, x, y);
  for (let k = 0; k < BAND_Y.length - 1; k++) { const y = BAND_Y[k] + 4 + 1; for (let x = 10; x <= 94; x += 16) { deco("arrowYellow", x, y); deco("arrowYellow", x + 8, y + 5); } }
  for (let y = 18; y <= 68; y += 10) { deco("arrowYellow", 51, y); deco("arrowYellow", 52, y + 4); }
  for (const x of [20, 60, 84]) for (const by of BAND_Y) deco("signboard", x + 1, by - 1 > 12 ? by - 1 : by);
  for (const [x, y] of [[14, 24], [30, 33], [46, 28], [62, 36], [78, 24], [90, 34], [16, 48], [34, 58], [60, 62], [72, 50], [94, 54], [10, 30], [86, 44], [40, 66], [22, 42], [68, 14], [88, 24]]) deco("oilStain", x, y);
  for (const [x, y] of [[26, 26], [58, 30], [74, 46], [40, 54], [18, 62], [82, 58], [64, 20], [34, 44]]) deco("puddleSheen", x, y);
  for (const [x, y] of [[8, 14], [98, 14], [50, 70], [6, 70], [98, 70], [48, 24], [72, 40]]) deco("cone", x, y);
  for (const [x, y] of [[44, 20], [60, 44], [30, 36], [78, 36], [18, 56], [90, 50]]) deco("trashBag", x, y);
  for (const x of [48, 55]) { for (const y of [14, 30, 46, 62]) deco("exitSign", x, y); }
  deco("exitSign", 46, 5); deco("exitSign", 5, 40); deco("exitSign", 97, 5); deco("hazard", 95, 6); deco("hazard", 99, 10); deco("stripe", 96, 11); deco("stripe", 98, 11);
  for (const x of [45, 58]) deco("camera", x, 3);
  for (const [x, y] of [[24, 15], [22, 19], [26, 19]]) deco("meter", x, y);
  for (const [x, y] of [[53, 39], [50, 42], [55, 42], [52, 45]]) deco(["pipe", "valve", "gauge", "cableBundle"][x % 4], x, y);
  for (const x of [45, 47]) deco("poster", x, 10);
  deco("newspaper", 51, 8); deco("cup", 57, 6); deco("rust", 52, 44);
  for (const [x, y] of [[85, 66], [91, 66], [88, 69]]) deco("puddleSheen", x, y);      // wet concrete round the one lit car, so the light has something to lie on

  // ================================================================ lights: a trail of cold pools, and one warm car
  const pool = (x, y, radius = 9, intensity = 0.5, color = "#cfe2ff", options) => c.light(x + 0.5, y + 0.5, radius, color, intensity, options);
  pool(52, 6, 9, 0.55, "#d8f0e0");                                      // the stair core, a green-white
  for (let y = 18; y <= 58; y += 14) pool(52, y);                       // the main aisle
  pool(54, 62, 9, 0.5);
  for (let x = 60; x <= 76; x += 14) pool(x, 60);                       // along the south aisle, towards the car
  pool(24, 20, 8, 0.45, "#cfe2ff", { flicker: 0.08 });                  // the pay station, one tube that stutters
  pool(98, 7, 8, 0.4, "#d4e0f4");                                       // the ramp: cold, so that no light but the car's is warm
  pool(5, 40, 7, 0.5, "#a8f0c0");                                       // the west stair
  pool(53, 41, 6, 0.4, "#98c4e4");                                      // the fan room hums, cold blue
  for (const [x, y] of [[20, 44], [36, 24], [78, 28], [90, 40], [26, 62]]) pool(x, y, 7, 0.28, "#9cb8e0");   // a few dying tubes far off
  // the only warm light on the level, built small: two hard white headlamp points on the nose of the car, a beam on the floor ahead of each (the car faces north,
  // so it stands against its own beams), and a faint wide halo is all that shows from far off. Nothing here is a big wash: a wash would sink the car.
  c.light(88.55, 65.5, 1.3, "#ffffff", 0.8);                              // left headlamp itself: a hard white point on the car's nose
  c.light(89.55, 65.5, 1.3, "#ffffff", 0.8);                              // right headlamp
  c.light(88.4, 63.6, 3.8, "#fff0c4", 0.42);                              // left beam on the floor ahead, so the car stands against it
  c.light(89.7, 63.6, 3.8, "#fff0c4", 0.42);                              // right beam
  c.light(89.0, 63.0, 11, "#ffd9a0", 0.15);                               // the faint halo that leads you there from the dark

  const scene = makeScene({
    id: "fm28-08-level-b3",
    name: "巨大な地下駐車場 — B3",
    description: "Near darkness, a trail of cold light pools from the stair core down the main aisle, columns on an eight-cell grid in four colours, and in the orange quarter one white car with its headlights on.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#3a3e48", secondary: "#7a8090", accent: "#cfe2ff", emissive: "#fff6d0", surface: "#b0b4bc", light: "#e8f0ff" },
    ambientColor: "#8890a8",
    ambientIntensity: 0.27,
    fog: { mode: "layered-noise", color: "#9098b0", opacity: 0.025, speed: 0.02, scale: 4 },
    grading: [{ type: "color-tint", color: "#a8b8e0", strength: 0.06 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["layered", "reveal", "landmark-chain"],
    densityClass: "low",
    themeStatement: "ほぼ暗闇の巨大な地下駐車場のB3階。八マス間隔の柱が赤・青・緑・橙の四つの区画に塗り分けられ、駐車枠と矢印が同じ間隔で続く。灯りは階段室から主通路を南へ下る冷たい光の溜まりだけで、途中で途切れる。その先、橙の区画の空っぽの駐車枠の中に、ヘッドライトを点けた白い車が一台だけ止まっていて、その二本の暖かい光の円錐がこの階の唯一の暖色になる。",
    primaryLandmark: { description: "橙の区画の空の駐車枠の中で、ヘッドライトを点けたまま止まっている白い車一台。暗闇の中の唯一の暖色の光", cells: [[86, 62], [90, 67]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "階段室（開始地点）" },
      primaryLandmarkAccess: { ...litCar, passableRequired: true, note: "ヘッドライトを点けた白い車の前、橙の区画" },
      exits: [{ id: "up-ramp", ...ramp, note: "北東の上りスロープ" }, { id: "west-stair", ...westStair, note: "西の階段" }],
      secondaryLandmarks: [{ id: "core-mouth", ...mouth, note: "階段室から駐車場ホールへの開口" }, { id: "main-aisle", ...aisleMid, note: "主通路の中ほど、冷たい光の溜まり" }, { id: "car-approach", ...carApproach, note: "橙の区画の空の駐車枠、車の手前" }, { id: "pay-station", ...payStation, note: "精算機と瞬く蛍光灯" }, { id: "fan-room", ...fanDoor, note: "中央の換気機械室" }, { id: "blue-quarter", ...blueBay, note: "青の区画" }, { id: "green-quarter", ...greenBay, note: "緑の区画" }],
      activityZones: [{ id: "main-aisle-zone", ...aisleMid }],
      quietZones: [{ id: "blue-quiet", ...blueBay }, { id: "green-quiet", ...greenBay }]
    },
    requiredConnections: [["entry", "core-mouth"], ["core-mouth", "main-aisle"], ["main-aisle", "car-approach"], ["car-approach", "primaryLandmarkAccess"], ["core-mouth", "pay-station"], ["core-mouth", "up-ramp"], ["pay-station", "west-stair"], ["west-stair", "green-quarter"], ["main-aisle", "fan-room"], ["up-ramp", "blue-quarter"]],
    protectedRoutes: [
      protectedRoute(c, { id: "core-to-hall", from: "entry", to: "core-mouth", waypoints: routes.toHall, purpose: "階段室から駐車場ホールへ", narrowIntent: "階段室の開口" }),
      protectedRoute(c, { id: "hall-to-aisle", from: "core-mouth", to: "main-aisle", waypoints: routes.toAisle, purpose: "主通路を南へ" }),
      protectedRoute(c, { id: "aisle-to-car", from: "main-aisle", to: "car-approach", waypoints: routes.toCar, purpose: "光の溜まりの途切れた先、橙の区画へ" }),
      protectedRoute(c, { id: "approach-to-car", from: "car-approach", to: "primaryLandmarkAccess", waypoints: routes.toLit, purpose: "空の駐車枠を車の前へ", narrowIntent: "駐車枠の間" }),
      protectedRoute(c, { id: "hall-to-pay", from: "core-mouth", to: "pay-station", waypoints: routes.toPay, purpose: "精算機へ" }),
      protectedRoute(c, { id: "hall-to-ramp", from: "core-mouth", to: "up-ramp", waypoints: routes.toRamp, purpose: "北東の上りスロープへ" }),
      protectedRoute(c, { id: "pay-to-west", from: "pay-station", to: "west-stair", waypoints: routes.toWest, purpose: "西の階段へ" }),
      protectedRoute(c, { id: "west-to-green", from: "west-stair", to: "green-quarter", waypoints: routes.toGreen, purpose: "緑の区画へ" }),
      protectedRoute(c, { id: "aisle-to-fan", from: "main-aisle", to: "fan-room", waypoints: routes.toFan, purpose: "換気機械室の入口へ" }),
      protectedRoute(c, { id: "ramp-to-blue", from: "up-ramp", to: "blue-quarter", waypoints: routes.toBlue, purpose: "スロープから青の区画へ" })
    ],
    visualSelfQa: SELF_QA["fm28-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-08");
  return { c, scene, review, repair, routes, entry };
}

export function garageSource() {
  const { c, scene, review, entry } = designGarage();
  return toSource(c, {
    canonicalId: "FM28-08",
    id: "fm28-08",
    name: "巨大な地下駐車場",
    description: "ほぼ暗闇の地下駐車場B3。四色に塗り分けられた柱の海の奥に、ヘッドライトを点けた白い車が一台だけ止まっている。",
    tags: ["fixed-map-200", "fm-28", "liminal", "parking", "garage", "dark", "grid"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
