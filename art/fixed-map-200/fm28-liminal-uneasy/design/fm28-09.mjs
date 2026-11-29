// FM28-09 終わらないオフィス — every panel is lit, every chair is pushed in, and the floor does not stop.
//
// Layered grid + Fragmented. The opposite of the garage: not a dark hall with one light but a floor lit
// evenly, from end to end, by the same green-white tube every eight cells. Rows of cubicles, six to a bay, four bays
// to a row, three rows, the same desk with the same chair in the same place a hundred and forty times; across the
// north wall a city at night in dark glass with a few yellow windows. In the middle of the sea of cubicles one
// glass-walled conference room has the lights on and the table laid for a meeting: long table, twenty-six chairs
// pushed in, and a screen on the wall that is on. The break room and the print room are the only rooms with a
// door. You come in from the lift lobby at the south. Density: high.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 112, H = 64;

export function designOffice() {
  const c = new Canvas({ width: W, height: H, seed: 2809 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  c.rect(2, 4, 109, 52, "carpetGrey");                         // the floor
  c.rect(44, 53, 67, 62, "tileWhite");                         // the lift lobby, south centre
  c.rect(52, 52, 59, 53, "tileWhite");                         // its opening onto the floor
  c.rect(2, 53, 24, 62, "tileMint");                           // the break room, south-west
  c.rect(26, 52, 28, 53, "tileMint"); c.rect(24, 54, 25, 56, "tileMint");  // its door
  c.rect(87, 53, 109, 62, "concreteDark");                      // the print and server room, south-east
  c.rect(85, 54, 86, 56, "concreteDark");
  // carpet: 4x4 squares of two greys like a floor that was laid by the metre
  c.paint((x, y) => x >= 2 && x <= 109 && y >= 4 && y <= 52, (x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? "carpetGrey" : "carpetGreyB"));
  c.paint((x, y) => x >= 44 && x <= 67 && y >= 53 && y <= 62, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileWhite" : "tileWhiteB"));
  c.paint((x, y) => x >= 2 && x <= 24 && y >= 53 && y <= 62, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileMint" : "tileMintB"));
  // the north wall: a city at night in dark glass, three cells deep, with a few lit windows
  for (let x = 1; x <= W - 2; x++) for (let y = 1; y <= 3; y++) {
    const lit = (x * 7 + y * 13) % 11 === 0 && y > 1;
    c.set(x, y, lit ? "wWindowLit" : (x + y) % 2 ? "wNightGlass" : "wNightGlassB");
  }
  // the east wall: the same glass, one cell thick
  for (let y = 4; y <= 52; y++) c.set(110, y, (y * 5) % 9 === 0 ? "wWindowLit" : y % 2 ? "wNightGlass" : "wNightGlassB");
  // the conference room: glass on all four sides, two doorways, in the middle of the second row
  const CONF = [36, 22, 55, 34];                                // x0, y0, x1, y1
  c.rect(CONF[0], CONF[1], CONF[2], CONF[3], "wGlassTeal");
  c.rect(CONF[0] + 1, CONF[1] + 1, CONF[2] - 1, CONF[3] - 1, "carpetBlue");
  c.paint((x, y) => x > CONF[0] && x < CONF[2] && y > CONF[1] && y < CONF[3], (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "carpetBlue" : "carpetBlueB"));
  c.rect(44, CONF[3], 47, CONF[3], "carpetBlue"); c.rect(CONF[0], 27, CONF[0], 29, "carpetBlue");   // doorways: south wall, west wall
  c.rect(CONF[2], 26, CONF[2], 28, "carpetBlue");                                                  // and a third in the east wall

  // ================================================================ cubicles: a double row is two rows of cubicles back to back
  const cubicleRow = (x0, x1, yBack, down, { skip = () => false } = {}) => {
    // partition on the back, a divider every four cells, three cells deep; desk against the back, chair in front of it
    for (let x = x0; x <= x1; x++) c.set(x, yBack, "wPale");
    for (let x = x0; x <= x1; x += 4) for (let k = 0; k <= 3; k++) c.set(x, yBack + down * k, "wPale");
    for (let x = x0 + 1; x + 2 <= x1; x += 4) {
      if (skip(x)) continue;
      c.put("desk", x + 1, yBack + down, { strict: false });
      c.put("chairGrey", x + 1, yBack + down * 2, { strict: false });
    }
  };
  const BAYS = [[6, 29], [34, 57], [62, 85], [90, 109]];
  const MODULES = [8, 23, 38];                                // y of the first back wall of each double row (a module is 11 cells high, the cross aisles are 4)
  const inConf = x => x >= CONF[0] - 1 && x <= CONF[2] + 1;
  for (const y0 of MODULES) {
    for (const [bx0, bx1] of BAYS) {
      const skipConf = y0 === 23;                              // the middle module's second bay is the conference room, and its neighbours stay
      if (skipConf && bx0 === 34) continue;
      cubicleRow(bx0, bx1, y0, +1);
      cubicleRow(bx0, bx1, y0 + 10, -1);
    }
  }
  // the break room, the print room and the lobby: walls round them come from the void
  bandWalls(c, "wVoid", [[1.2, "wPale"], [2.2, "wBlue"]], { wobble: 0, last: "wVoid" });
  // the walls beside the lobby carry the lift doors
  const put = (name, x, y) => c.put(name, x, y, { strict: true });

  // ================================================================ landmark first: the laid table
  // long table down the middle of the conference room, chairs along both sides pushed in, a lectern at the head
  for (let x = 40; x <= 50; x += 2) put("tableLongWhite", x, 28);
  for (let x = 39; x <= 51; x += 1) { c.put("chairBlue", x, 26, { strict: false }); c.put("chairBlue", x, 30, { strict: false }); }
  put("sofaBlue", 53, 28);
  put("deskLit", 38, 28);
  const routePre = near(c, 46, 31);

  // ================================================================ anchors, routes
  const entry = near(c, 56, 58);
  const lobbyMouth = near(c, 56, 52), aisleSouth = near(c, 50, 48), confDoor = near(c, 45, 35), confTable = near(c, 46, 31), aisleWest = near(c, 32, 48), aisleEast = near(c, 60, 48), breakRoom = near(c, 12, 58), printRoom = near(c, 98, 58), windowWalk = near(c, 70, 5), cross = near(c, 31, 20), crossEast = near(c, 88, 20);
  const routes = {
    toFloor: routeBetween(c, [entry.x, entry.y], [lobbyMouth.x, lobbyMouth.y], { wide: 3 }),
    toAisle: routeBetween(c, [lobbyMouth.x, lobbyMouth.y], [aisleSouth.x, aisleSouth.y], { wide: 3 }),
    toConf: routeBetween(c, [aisleSouth.x, aisleSouth.y], [confDoor.x, confDoor.y], { wide: 3 }),
    toTable: routeBetween(c, [confDoor.x, confDoor.y], [confTable.x, confTable.y], { wide: 1 }),
    toWest: routeBetween(c, [aisleSouth.x, aisleSouth.y], [aisleWest.x, aisleWest.y], { wide: 3 }),
    toBreak: routeBetween(c, [aisleWest.x, aisleWest.y], [breakRoom.x, breakRoom.y], { wide: 2 }),
    toEast: routeBetween(c, [aisleSouth.x, aisleSouth.y], [aisleEast.x, aisleEast.y], { wide: 3 }),
    toPrint: routeBetween(c, [aisleEast.x, aisleEast.y], [printRoom.x, printRoom.y], { wide: 2 }),
    toCross: routeBetween(c, [aisleWest.x, aisleWest.y], [cross.x, cross.y], { wide: 3 }),
    toWindow: routeBetween(c, [cross.x, cross.y], [windowWalk.x, windowWalk.y], { wide: 3 }),
    toCrossEast: routeBetween(c, [windowWalk.x, windowWalk.y], [crossEast.x, crossEast.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, lobbyMouth, aisleSouth, confDoor, confTable, aisleWest, aisleEast, breakRoom, printRoom, windowWalk, cross, crossEast, routePre]);

  // ================================================================ the rest of the furniture
  // lift lobby: four lift doors in the south wall, two sofas, a plant, the reception desk
  for (const x of [46, 49, 62, 65]) c.put("doorGrey", x, 62, { strict: false });
  c.put("sofaGrey", 45, 56, { strict: false }); c.put("sofaGrey", 66, 56, { strict: false });
  c.put("planterDry", 45, 60, { strict: false }); c.put("planterDry", 66, 60, { strict: false });
  c.put("tableLongWhite", 55, 59, { strict: false }); c.put("tableLongWhite", 57, 59, { strict: false });
  // break room: tables, chairs, vending, a fridge as a locker, a counter
  for (const [x, y] of [[6, 56], [11, 56], [16, 56], [6, 60], [11, 60], [16, 60]]) { c.put("tableRoundWhite", x, y, { strict: false }); c.put("chairGreen", x - 1, y, { strict: false }); c.put("chairGreen", x + 1, y, { strict: false }); }
  for (const x of [20, 21, 22]) c.put(["vendingGreen", "vendingBlue", "vendingRed"][x % 3], x, 54, { strict: false });
  c.put("tableLongWhite", 3, 54, { strict: false }); c.put("tableLongWhite", 5, 54, { strict: false });
  c.put("lockerGreen", 23, 62, { strict: false });
  // print room: racks, cabinets, a long counter of printers as desks
  for (const x of [89, 92, 95, 98]) c.put("rack", x, 54, { strict: false });
  for (const x of [101, 103, 105, 107]) c.put("cabinet", x, 54, { strict: false });
  for (const x of [89, 92, 95, 98, 101, 104]) c.put("desk", x, 60, { strict: false });
  c.put("pallet", 108, 60, { strict: false }); c.put("cardboard", 108, 58, { strict: false });
  // the cross aisles: a plant every sixteen cells, a water cooler as a vending machine at the ends
  for (const x of [32, 60, 88]) for (const y of [20, 33, 46]) c.put("planterDry", x, y, { strict: false });
  for (const [x, y] of [[4, 20], [4, 46], [107, 20], [107, 46]]) c.put("vendingBlue", x, y, { strict: false });
  for (const [x, y] of [[5, 6], [30, 6], [58, 6], [86, 6], [108, 6]]) c.put("cabinet", x, y, { strict: false });
  for (const x of [8, 40, 74, 100]) { c.put("cabinet", x, 49, { strict: false }); c.put("cabinet", x + 1, 49, { strict: false }); }
  const repair = c.ensureConnected(() => "wPale");

  // ================================================================ decoration: the same few things on every desk
  const deco = (name, x, y) => c.deco(name, x, y);
  // each cubicle gets a small thing on the floor beside the desk, cycled so that no two neighbours are alike; the cycle itself repeats
  const things = ["monitor", "dataSheet", "cup", "bookStack", "newspaper", "plantPot", "bottle"];
  let k = 0;
  for (const y0 of MODULES) for (const [bx0, bx1] of BAYS) {
    if (y0 === 23 && bx0 === 34) continue;
    for (const [yBack, down] of [[y0, 1], [y0 + 10, -1]]) for (let x = bx0 + 1; x + 2 <= bx1; x += 4) { deco(things[k++ % things.length], x, yBack + down); }
  }
  // signs: bay numbers on the floor at the head of every row, exit arrows on the cross aisles
  for (const y of [8, 21, 34, 47]) for (const x of [32, 60, 88]) deco("signboard", x + 1, y);
  for (const x of [30, 58, 86]) deco("exitSign", x, 5);
  deco("exitSign", 44, 55); deco("exitSign", 66, 55); deco("exitSign", 24, 57); deco("exitSign", 87, 57);
  for (const [x, y] of [[32, 14], [60, 28], [88, 40], [32, 40], [60, 14], [88, 28], [4, 30], [107, 36]]) deco("camera", x, y);
  for (const [x, y] of [[31, 27], [59, 42], [87, 15], [47, 11], [75, 38]]) deco("cardboard", x, y);
  for (const [x, y] of [[33, 31], [61, 18], [89, 45], [18, 20], [100, 33]]) deco("trashBag", x, y);
  for (const [x, y] of [[20, 55], [8, 58], [14, 62], [22, 58]]) deco(["dishes", "cup", "bottle", "dishes"][x % 4], x, y);
  for (const [x, y] of [[88, 56], [91, 58], [96, 58], [102, 56], [106, 58]]) deco(["cableBundle", "cable", "dataSheet", "cardboard", "cable"][x % 5], x, y);
  for (const [x, y] of [[38, 24], [41, 24], [44, 24], [47, 24], [50, 24], [53, 24]]) deco("dataSheet", x, y);   // papers laid at every seat
  deco("monitor", 38, 31); deco("holoScreen", 40, 33); deco("poster", 45, 23); deco("cup", 46, 29); deco("cup", 49, 27);
  for (const x of [48, 50, 52]) deco("poster", x, 5);

  // ================================================================ lights: the same tube every eight cells, no gaps, and the room that is on
  for (let y = 8; y <= 50; y += 8) for (let x = 8; x <= 106; x += 8) {
    if (x > 34 && x < 58 && y > 20 && y < 36) continue;          // the conference room has its own, warmer light
    c.light(x + 0.5, y + 0.5, 7.5, "#e4ffe4", 0.36);
  }
  c.light(45.5, 28.5, 10, "#fff2d0", 0.62); c.light(40.5, 28.5, 6, "#fff8e8", 0.4); c.light(51.5, 28.5, 6, "#fff8e8", 0.4);
  c.light(56.5, 58, 9, "#f0f4ff", 0.5);                           // the lift lobby
  c.light(12.5, 58, 9, "#d8ffe8", 0.48);                          // the break room
  c.light(98.5, 58, 10, "#d0e0ff", 0.44);                         // the print room
  for (const x of [20, 50, 80, 104]) c.light(x + 0.5, 3.5, 9, "#6a8cc8", 0.26);   // the night outside the glass

  const scene = makeScene({
    id: "fm28-09-all-on",
    name: "終わらないオフィス — 全灯",
    description: "A green-white tube every eight cells without a gap, one hundred and forty identical cubicles, a night city in dark glass along the north wall, and one glass conference room set for a meeting that never starts.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#5a6a78", secondary: "#a8b8c4", accent: "#e4ffe4", emissive: "#f0fff0", surface: "#d8e0e0", light: "#f0fff0" },
    ambientColor: "#c0ccc8",
    ambientIntensity: 0.52,
    fog: { mode: "layered-noise", color: "#e0eee4", opacity: 0.03, speed: 0.015, scale: 3 },
    grading: [{ type: "color-tint", color: "#d8ffe0", strength: 0.07 }, { type: "contrast", strength: 0.08 }, { type: "vignette", strength: 0.24 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["layered", "fragmented", "landmark-chain"],
    densityClass: "high",
    themeStatement: "終わらないオフィス。緑がかった白い蛍光灯が八マスごとに一つの欠けもなく並び、同じ机と同じ椅子の同じ配置のキュービクルが百四十、四つの島、三つの列に続く。北の壁一面は暗いガラスの向こうの夜の街で、窓がいくつか黄色く灯る。キュービクルの海の中央にただ一つ、ガラス張りの会議室が灯りをつけたまま、長いテーブルと押し込まれた二十六脚の椅子、点いたままの画面で、始まらない会議の席を整えている。南のエレベーターホールから入る。ドアのある部屋は給湯室と印刷室だけ。",
    primaryLandmark: { description: "キュービクルの海の中央にある、灯りを点けたままのガラス張りの会議室。長いテーブル、押し込まれた椅子、点いたままの画面", cells: [[36, 22], [55, 34]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南のエレベーターホール（開始地点）" },
      primaryLandmarkAccess: { ...confDoor, passableRequired: true, note: "ガラスの会議室の南の入口" },
      exits: [],
      secondaryLandmarks: [{ id: "lobby-mouth", ...lobbyMouth, note: "エレベーターホールからフロアへの開口" }, { id: "south-aisle", ...aisleSouth, note: "キュービクルの島の南の通路" }, { id: "conference-table", ...confTable, note: "会議室のテーブルの端" }, { id: "west-aisle", ...aisleWest, note: "南西の通路" }, { id: "break-room", ...breakRoom, note: "給湯室" }, { id: "east-aisle", ...aisleEast, note: "南東の通路" }, { id: "print-room", ...printRoom, note: "印刷室とサーバーの棚" }, { id: "west-cross", ...cross, note: "西の十字路" }, { id: "window-walk", ...windowWalk, note: "北のガラス壁沿い、夜景の前" }, { id: "east-cross", ...crossEast, note: "東の十字路" }],
      activityZones: [{ id: "conference-zone", ...confDoor }],
      quietZones: [{ id: "window-quiet", ...windowWalk }]
    },
    requiredConnections: [["entry", "lobby-mouth"], ["lobby-mouth", "south-aisle"], ["south-aisle", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "conference-table"], ["south-aisle", "west-aisle"], ["west-aisle", "break-room"], ["south-aisle", "east-aisle"], ["east-aisle", "print-room"], ["west-aisle", "west-cross"], ["west-cross", "window-walk"], ["window-walk", "east-cross"]],
    protectedRoutes: [
      protectedRoute(c, { id: "lobby-to-floor", from: "entry", to: "lobby-mouth", waypoints: routes.toFloor, purpose: "エレベーターホールからフロアへ" }),
      protectedRoute(c, { id: "floor-to-aisle", from: "lobby-mouth", to: "south-aisle", waypoints: routes.toAisle, purpose: "南の通路へ" }),
      protectedRoute(c, { id: "aisle-to-conference", from: "south-aisle", to: "primaryLandmarkAccess", waypoints: routes.toConf, purpose: "ガラスの会議室の入口へ" }),
      protectedRoute(c, { id: "conference-to-table", from: "primaryLandmarkAccess", to: "conference-table", waypoints: routes.toTable, purpose: "会議室の中へ、テーブルの端まで", narrowIntent: "椅子の間" }),
      protectedRoute(c, { id: "aisle-to-west", from: "south-aisle", to: "west-aisle", waypoints: routes.toWest, purpose: "南西の通路へ" }),
      protectedRoute(c, { id: "west-to-break", from: "west-aisle", to: "break-room", waypoints: routes.toBreak, purpose: "給湯室へ", narrowIntent: "給湯室の扉" }),
      protectedRoute(c, { id: "aisle-to-east", from: "south-aisle", to: "east-aisle", waypoints: routes.toEast, purpose: "南東の通路へ" }),
      protectedRoute(c, { id: "east-to-print", from: "east-aisle", to: "print-room", waypoints: routes.toPrint, purpose: "印刷室へ", narrowIntent: "印刷室の扉" }),
      protectedRoute(c, { id: "west-to-cross", from: "west-aisle", to: "west-cross", waypoints: routes.toCross, purpose: "西の十字路へ北上" }),
      protectedRoute(c, { id: "cross-to-window", from: "west-cross", to: "window-walk", waypoints: routes.toWindow, purpose: "北のガラス壁沿いへ" }),
      protectedRoute(c, { id: "window-to-east-cross", from: "window-walk", to: "east-cross", waypoints: routes.toCrossEast, purpose: "夜景に沿って東の十字路へ" })
    ],
    visualSelfQa: SELF_QA["fm28-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-09");
  return { c, scene, review, repair, routes, entry };
}

export function officeSource() {
  const { c, scene, review, entry } = designOffice();
  return toSource(c, {
    canonicalId: "FM28-09",
    id: "fm28-09",
    name: "終わらないオフィス",
    description: "八マスごとの蛍光灯が欠けなく並び、同じキュービクルが延々と続くオフィス。海の中央に、灯りを点けたままのガラスの会議室。",
    tags: ["fixed-map-200", "fm-28", "liminal", "office", "cubicles", "fluorescent", "repetition"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
