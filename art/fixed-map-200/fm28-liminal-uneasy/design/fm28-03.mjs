// FM28-03 無人ホテル — the key rack is full, the bell is on the desk, and every door is the same door.
//
// Layered + Symmetry. A black-and-white marble lobby with a reception desk lit by a single lamp (the Primary Landmark) at
// the foot of three long carpeted corridors that run round a ballroom: a west wing, an east wing and a north wing,
// each one a red runner between the same brown doors every four cells, the same wall light between them, and one
// light dead. The ballroom behind the lobby is laid for a banquet for three hundred, half its chandeliers off. Two
// guest rooms stand open — one with a lamp on and the bed made, one with the television throwing blue light at
// nothing. Everything is mirrored; the only thing that is not is the room that is open. Density: medium-high.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 56;

export function designHotel() {
  const c = new Canvas({ width: W, height: H, seed: 2803 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const LOBBY = [20, 42, 51, 53], BALL = [13, 13, 58, 38];
  const WEST = [6, 6, 10, 49], EAST = [61, 6, 65, 49], NORTH = [6, 6, 65, 10];
  c.rect(...LOBBY, "tileWhite");
  c.paint((x, y) => x >= 20 && x <= 51 && y >= 42 && y <= 53, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileWhite" : "tileBlack"));
  c.rect(...BALL, "woodHoney");
  c.paint((x, y) => x >= 13 && x <= 58 && y >= 13 && y <= 38, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "woodHoney" : "woodMaple"));
  // the three wings and the two passages from the lobby
  for (const rect of [WEST, EAST, NORTH]) c.rect(...rect, "carpetRed");
  c.rect(10, 46, 19, 48, "carpetRed"); c.rect(52, 46, 61, 48, "carpetRed");
  c.rect(33, 39, 38, 41, "tileWhite");                           // the double doors from the lobby into the ballroom
  c.rect(11, 24, 12, 26, "carpetRed"); c.rect(59, 24, 60, 26, "carpetRed");       // side doors from the wings into the ballroom
  // carpet: a darker runner down the middle, gold edging under the doors
  const runner = (x0, y0, x1, y1, vertical) => c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => {
    const t = vertical ? x - x0 : y - y0, n = vertical ? x1 - x0 : y1 - y0;
    return t === 0 || t === n ? "carpetGold" : t === 1 || t === n - 1 ? "carpetRed" : "carpetRedB";
  });
  runner(6, 6, 10, 49, true); runner(61, 6, 65, 49, true); runner(6, 6, 65, 10, false);
  c.paint((x, y) => x >= 10 && x <= 19 && y >= 46 && y <= 48 || x >= 52 && x <= 61 && y >= 46 && y <= 48, (x, y) => (y === 47 ? "carpetRedB" : "carpetRed"));
  // two guest rooms, cut into the outer walls
  c.rect(1, 22, 4, 26, "carpetBeige"); c.rect(5, 23, 5, 25, "carpetBeige");
  c.rect(67, 14, 70, 18, "carpetBeige"); c.rect(66, 15, 66, 17, "carpetBeige");
  c.paint((x, y) => x >= 1 && x <= 4 && y >= 22 && y <= 26, (x, y) => ((x + y) % 2 ? "carpetBeige" : "carpetRose"));
  c.paint((x, y) => x >= 67 && x <= 70 && y >= 14 && y <= 18, (x, y) => ((x + y) % 2 ? "carpetBeige" : "carpetTeal"));
  // the stage at the north end of the ballroom
  c.rect(22, 13, 49, 16, "woodDark");
  // the lobby's entrance: the glass front in the south wall, with a doorway
  bandWalls(c, "wVoid", [[1.2, "wWoodPanel"], [2.2, "wWoodDark"]], { wobble: 0, last: "wVoid" });
  for (let x = 20; x <= 51; x++) c.set(x, 54, x >= 34 && x <= 37 ? "wMetalLight" : "wNightGlass");
  for (let x = 21; x <= 50; x += 3) if (x < 33 || x > 38) c.set(x, 54, "wMetalLight");
  // the ballroom's walls are panelled in the pale wood of a good hotel
  for (let y = 12; y <= 39; y++) for (const x of [12, 59]) if (!c.isFloorAt(x, y)) c.set(x, y, "wWoodLight");

  // ================================================================ the Primary Landmark first: the desk, the key wall, the bell
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  for (const x of [31, 33, 35, 37]) put("tableLongDark", x, 46);
  for (let x = 31; x <= 38; x++) c.put("door", x, 44, { strict: false });          // the key rack: a wall of little doors
  c.put("sofaBrown", 23, 46, { strict: false }); c.put("sofaBrown", 25, 49, { strict: false }); c.put("sofaBrown", 46, 46, { strict: false }); c.put("sofaBrown", 44, 49, { strict: false });
  c.put("tableRound", 24, 48, { strict: false }); c.put("tableRound", 45, 48, { strict: false });
  c.put("planter", 21, 43, { strict: false }); c.put("planter", 50, 43, { strict: false }); c.put("planter", 21, 52, { strict: false }); c.put("planter", 50, 52, { strict: false });
  c.put("clockLit", 28, 43, { strict: false });
  for (const x of [28, 29, 42, 43]) c.put("columnCream", x, 51, { strict: false });
  // doors: a brown door every four cells down both sides of every wing
  const doorYs = []; for (let y = 8; y <= 44; y += 4) if (!(y >= 21 && y <= 27) && !(y >= 45 && y <= 49)) doorYs.push(y);
  for (const y of doorYs) { c.put("door", 6, y, { strict: false }); c.put("door", 10, y, { strict: false }); c.put("door", 61, y, { strict: false }); c.put("door", 65, y, { strict: false }); }
  for (let x = 14; x <= 58; x += 4) { c.put("door", x, 6, { strict: false }); c.put("door", x, 10, { strict: false }); }

  // guest rooms: the open ones
  put("bed", 2, 23); c.put("wardrobe", 4, 22, { strict: false }); c.put("deskWood", 4, 26, { strict: false }); c.put("chairBlue", 3, 26, { strict: false });
  put("bed", 69, 15); put("bed", 69, 17); c.put("sofaTeal", 67, 18, { strict: false }); c.put("deskWood", 70, 14, { strict: false });

  // ================================================================ anchors, routes
  const entry = near(c, 36, 51);
  const lobbyDesk = near(c, 36, 48), ballDoor = near(c, 36, 40), ballroomMid = near(c, 36, 28), stageFoot = near(c, 36, 20), westPass = near(c, 16, 47), westCorr = near(c, 8, 40), openRoomW = near(c, 3, 24), northCorr = near(c, 36, 8), eastCorr = near(c, 63, 30), openRoomE = near(c, 68, 16), eastPass = near(c, 56, 47);
  const routes = {
    toDesk: routeBetween(c, [entry.x, entry.y], [lobbyDesk.x, lobbyDesk.y], { wide: 3 }),
    toBall: routeBetween(c, [lobbyDesk.x, lobbyDesk.y], [ballDoor.x, ballDoor.y], { wide: 3 }),
    toMid: routeBetween(c, [ballDoor.x, ballDoor.y], [ballroomMid.x, ballroomMid.y], { wide: 3 }),
    toStage: routeBetween(c, [ballroomMid.x, ballroomMid.y], [stageFoot.x, stageFoot.y], { wide: 3 }),
    toWestPass: routeBetween(c, [lobbyDesk.x, lobbyDesk.y], [westPass.x, westPass.y], { wide: 3 }),
    toWest: routeBetween(c, [westPass.x, westPass.y], [westCorr.x, westCorr.y], { wide: 2 }),
    toRoomW: routeBetween(c, [westCorr.x, westCorr.y], [openRoomW.x, openRoomW.y], { wide: 2 }),
    toNorth: routeBetween(c, [westCorr.x, westCorr.y], [northCorr.x, northCorr.y], { wide: 2 }),
    toEast: routeBetween(c, [northCorr.x, northCorr.y], [eastCorr.x, eastCorr.y], { wide: 2 }),
    toRoomE: routeBetween(c, [eastCorr.x, eastCorr.y], [openRoomE.x, openRoomE.y], { wide: 2 }),
    toEastPass: routeBetween(c, [eastCorr.x, eastCorr.y], [eastPass.x, eastPass.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, lobbyDesk, ballDoor, ballroomMid, stageFoot, westPass, westCorr, openRoomW, northCorr, eastCorr, openRoomE, eastPass]);

  // ================================================================ the ballroom laid for three hundred; the aisle down the middle stays clear
  for (const y of [21, 27, 33]) for (const x of [17, 24, 45, 52]) {
    c.put("tableRoundWhite", x, y, { strict: false });
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.put("chairGrey", x + dx, y + dy, { strict: false });
  }
  for (const x of [26, 29, 41, 44]) c.put("tableLongWhite", x, 19, { strict: false });
  c.put("columnWhite", 14, 14, { strict: false }); c.put("columnWhite", 57, 14, { strict: false }); c.put("columnWhite", 14, 37, { strict: false }); c.put("columnWhite", 57, 37, { strict: false });
  // corridor furniture: a sofa and a plant at each corner, a luggage cart in the north wing
  for (const [x, y] of [[8, 7], [63, 7]]) c.put("sofaBrown", x, y, { strict: false });
  c.put("handcart", 20, 8, { strict: false }); c.put("handcart", 50, 8, { strict: false });
  for (const [x, y] of [[8, 44], [63, 44]]) c.put("planter", x, y, { strict: false });
  const repair = c.ensureConnected(() => "wWoodDark");

  // ================================================================ decoration
  const deco = (name, x, y) => c.deco(name, x, y);
  for (let x = 32; x <= 39; x++) deco(x % 2 ? "plantPot" : "crest", x, 45);            // the counter is crowded with small things
  deco("candle", 34, 47); deco("cup", 36, 47); deco("newspaper", 38, 47); deco("bookStack", 32, 47);
  deco("rugRed", 36, 50); deco("rugRed", 35, 50); deco("rugRed", 37, 50);
  deco("rugRed", 22, 47); deco("rugRed", 47, 47);
  deco("exitSign", 35, 53); deco("exitSign", 8, 5 + 1); deco("exitSign", 63, 6);
  // corridors: a rug and a sign between the doors, a stain, a newspaper at one door
  for (const y of doorYs) { deco("crest", 7, y); deco("crest", 9, y); deco("crest", 62, y); deco("crest", 64, y); }
  for (let x = 16; x <= 56; x += 4) { deco("crest", x, 7); deco("crest", x, 9); }
  for (const [x, y] of [[8, 14], [8, 30], [63, 22], [63, 38], [30, 8], [44, 8], [8, 40], [63, 12]]) deco("rugRed", x, y);
  deco("newspaper", 7, 20); deco("cup", 62, 36); deco("tornDrape", 9, 34);
  deco("trashBag", 8, 47); deco("camera", 8, 7); deco("camera", 63, 49); deco("camera", 20, 43); deco("camera", 51, 43);
  // ballroom: place settings at every laid table, a tapestry backdrop, the stage lectern
  for (const y of [21, 27, 33]) for (const x of [17, 24, 45, 52]) { deco("dishes", x + 1, y + 1); deco("candle", x - 1, y - 1); }
  for (let x = 23; x <= 48; x += 5) deco("tapestry", x, 13);
  deco("banner", 26, 14); deco("banner", 45, 14); deco("tapestry", 35, 14); deco("tapestry", 37, 14);
  for (const x of [28, 31, 41, 44]) deco("dishes", x, 20);
  for (const [x, y] of [[36, 36], [35, 31], [37, 25], [35, 22]]) deco("rugRed", x, y);
  for (const [x, y] of [[15, 20], [56, 30], [20, 36], [50, 36], [30, 17]]) deco("plantPot", x, y);
  // rooms
  deco("rugRed", 3, 24); deco("cup", 3, 23); deco("book", 2, 25); deco("monitor", 4, 24);
  deco("rugBlue", 68, 16); deco("monitor", 70, 16); deco("newspaper", 67, 15); deco("cup", 68, 18);

  // ================================================================ lights
  c.light(36.5, 48.5, 12, "#ffd8a0", 0.6);                          // the lobby chandelier
  c.light(34.5, 45.5, 5, "#ffeac4", 0.58);                          // the desk lamp
  for (const [x, y] of [[24, 46], [48, 46]]) c.light(x + 0.5, y + 0.5, 6, "#ffc890", 0.4);
  // sconces: every six cells down the wings, one dead in each
  let n = 0;
  for (let y = 9; y <= 47; y += 6) { n++; if (n !== 4) { c.light(8.5, y + 0.5, 5.5, "#ffc684", 0.4); } if (n !== 3) { c.light(63.5, y + 0.5, 5.5, "#ffc684", 0.4); } }
  n = 0;
  for (let x = 12; x <= 60; x += 6) { n++; if (n !== 5) c.light(x + 0.5, 8.5, 5.5, "#ffc684", 0.4); }
  // the ballroom: six chandeliers, three of them lit
  for (const [x, y] of [[22, 20], [36, 20], [50, 20]]) c.light(x + 0.5, y + 0.5, 9, "#ffe0b0", 0.5);
  for (const [x, y] of [[22, 32], [36, 32], [50, 32]]) c.light(x + 0.5, y + 0.5, 7, "#8a7a8a", 0.14);        // the unlit ones keep a dull sheen
  c.light(35.5, 14.5, 9, "#ffd890", 0.46);                           // the stage
  c.light(2.5, 24.5, 5.5, "#ffd8a0", 0.5);                           // room: lamp
  c.light(69, 16, 6, "#8cb4ff", 0.5, { flicker: 0.1 });              // room: the television
  c.light(35.5, 54, 7, "#a0b4ff", 0.34);                              // the night outside the glass

  const scene = makeScene({
    id: "fm28-03-night-desk",
    name: "無人ホテル — 夜の受付",
    description: "A black-and-white marble lobby with one lamp on the desk, red-carpeted corridors lined with the same door every four cells, a ballroom laid for hundreds with half its chandeliers off, and one room with the television on.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#6a3a3a", secondary: "#c8a070", accent: "#ffd8a0", emissive: "#ffeac4", surface: "#e8dcc8", light: "#ffe4c0" },
    ambientColor: "#c8b0a8",
    ambientIntensity: 0.34,
    fog: { mode: "layered-noise", color: "#e8d4c0", opacity: 0.03, speed: 0.015, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffc8a0", strength: 0.06 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["layered", "symmetry", "landmark-chain"],
    densityClass: "high",
    themeStatement: "無人のホテル。白黒の大理石のロビーで、ランプ一つに照らされた受付のカウンター、鍵棚の小さな扉、置かれたままのベル。そこから宴会場を囲んで西・北・東の三つの廊下が続き、どれも赤い絨毯と、四マスごとの同じ茶色の扉と、その間の同じ壁灯、そして切れた灯りが一つ。ロビーの奥の宴会場は三百人分の席が整えられたまま、シャンデリアの半分が消えている。客室が二つだけ開いている：ランプの点いた整ったベッドの部屋と、テレビが青い光を誰もいない部屋に投げている部屋。全てが左右対称で、開いている部屋だけが対称ではない。",
    primaryLandmark: { description: "大理石のロビーの受付カウンター。ランプ一つに照らされ、背後に鍵棚の小さな扉の壁、カウンターにベルと蝋燭", cells: [[31, 44], [38, 47]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "ロビーの入口、ガラスの正面（開始地点）" },
      primaryLandmarkAccess: { ...lobbyDesk, passableRequired: true, note: "受付カウンターの前" },
      exits: [],
      secondaryLandmarks: [{ id: "ballroom-door", ...ballDoor, note: "宴会場への両開きの扉" }, { id: "ballroom-centre", ...ballroomMid, note: "宴会場の中央の通路" }, { id: "stage-foot", ...stageFoot, note: "宴会場の舞台の前" }, { id: "west-passage", ...westPass, note: "ロビーから西翼への通路" }, { id: "west-corridor", ...westCorr, note: "西翼の廊下、同じ扉が続く" }, { id: "open-room-west", ...openRoomW, note: "ランプの点いた開いた客室" }, { id: "north-corridor", ...northCorr, note: "北翼の廊下" }, { id: "east-corridor", ...eastCorr, note: "東翼の廊下" }, { id: "open-room-east", ...openRoomE, note: "テレビの青い光が漏れる開いた客室" }, { id: "east-passage", ...eastPass, note: "ロビーから東翼への通路" }],
      activityZones: [{ id: "lobby", ...lobbyDesk }],
      quietZones: [{ id: "north-quiet", ...northCorr }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "ballroom-door"], ["ballroom-door", "ballroom-centre"], ["ballroom-centre", "stage-foot"], ["primaryLandmarkAccess", "west-passage"], ["west-passage", "west-corridor"], ["west-corridor", "open-room-west"], ["west-corridor", "north-corridor"], ["north-corridor", "east-corridor"], ["east-corridor", "open-room-east"], ["east-corridor", "east-passage"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-desk", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toDesk, purpose: "ガラスの入口から受付へ" }),
      protectedRoute(c, { id: "desk-to-ballroom", from: "primaryLandmarkAccess", to: "ballroom-door", waypoints: routes.toBall, purpose: "受付を回って宴会場の扉へ" }),
      protectedRoute(c, { id: "door-to-centre", from: "ballroom-door", to: "ballroom-centre", waypoints: routes.toMid, purpose: "宴会場の中央の通路へ" }),
      protectedRoute(c, { id: "centre-to-stage", from: "ballroom-centre", to: "stage-foot", waypoints: routes.toStage, purpose: "舞台の前へ" }),
      protectedRoute(c, { id: "desk-to-west-passage", from: "primaryLandmarkAccess", to: "west-passage", waypoints: routes.toWestPass, purpose: "西翼への通路へ" }),
      protectedRoute(c, { id: "passage-to-west-wing", from: "west-passage", to: "west-corridor", waypoints: routes.toWest, purpose: "西翼の廊下へ", narrowIntent: "扉の並ぶ三マス幅の廊下" }),
      protectedRoute(c, { id: "west-to-open-room", from: "west-corridor", to: "open-room-west", waypoints: routes.toRoomW, purpose: "開いた客室へ", narrowIntent: "客室の入口" }),
      protectedRoute(c, { id: "west-to-north", from: "west-corridor", to: "north-corridor", waypoints: routes.toNorth, purpose: "西翼から北翼へ", narrowIntent: "扉の並ぶ廊下" }),
      protectedRoute(c, { id: "north-to-east", from: "north-corridor", to: "east-corridor", waypoints: routes.toEast, purpose: "北翼から東翼へ", narrowIntent: "扉の並ぶ廊下" }),
      protectedRoute(c, { id: "east-to-open-room", from: "east-corridor", to: "open-room-east", waypoints: routes.toRoomE, purpose: "テレビの点いた客室へ", narrowIntent: "客室の入口" }),
      protectedRoute(c, { id: "east-to-passage", from: "east-corridor", to: "east-passage", waypoints: routes.toEastPass, purpose: "東翼からロビーへ戻る（輪）", narrowIntent: "扉の並ぶ廊下" })
    ],
    visualSelfQa: SELF_QA["fm28-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-03");
  return { c, scene, review, repair, routes, entry };
}

export function hotelSource() {
  const { c, scene, review, entry } = designHotel();
  return toSource(c, {
    canonicalId: "FM28-03",
    id: "fm28-03",
    name: "無人ホテル",
    description: "ランプ一つの受付、同じ茶色の扉が四マスごとに並ぶ赤い廊下、三百人分の席が整った宴会場。テレビだけが点いている客室がある。",
    tags: ["fixed-map-200", "fm-28", "liminal", "hotel", "lobby", "corridor", "symmetry"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
