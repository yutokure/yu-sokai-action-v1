// FM28-02 黄色い蛍光灯の地下通路 — a pedestrian underpass that returns to itself.
//
// Corridor + Layered repetition. A stair hall at the far west, then forty cells of identical bays: a column
// every six cells, a poster between the columns, a yellow guide line in the floor, a tube light every eight
// cells — with one tube dead, so the dark stretch is the only thing you can count by. The passage opens into a
// round-about hall with a shuttered kiosk under the single tube that flickers (the Primary Landmark), and from the
// hall the passage leaves in four directions: east to a dead plaza, north to a hall of identical doors (one of
// them open, its closet lit), south onto a return corridor and west to a vending nook. East and south close
// into a ring: walk it and you arrive at the kiosk again, from the other side.
// Light: one yellow, everywhere. Density: low. The wrongness is arithmetic (one dead tube, one open door),
// never a monster.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 120, H = 40;

export function designUnderpass() {
  const c = new Canvas({ width: W, height: H, seed: 2802 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan (inclusive cell rectangles)
  const R = {
    stairHall: [2, 14, 13, 25],
    corridorA: [14, 16, 55, 23],
    hall: [56, 11, 73, 28],
    corridorB: [74, 16, 99, 23],
    plaza: [100, 11, 117, 28],
    corridorC: [106, 29, 111, 36],
    corridorD: [62, 31, 111, 36],
    corridorF: [62, 29, 69, 30],
    northGate: [62, 9, 67, 10],
    doorsHall: [54, 3, 75, 8],
    westBranch: [36, 24, 41, 31],
    nook: [31, 32, 46, 37]
  };
  const open = ([x0, y0, x1, y1], name = "tileOliveB") => c.rect(x0, y0, x1, y1, name);
  for (const rect of Object.values(R)) open(rect);
  // the door closet and the stair mouth: two small places cut into the wall
  c.rect(64, 1, 66, 2, "tileCream");
  c.rect(1, 18, 2, 21, "tileOlive");

  // ================================================================ floors: checker in 2x2 blocks, a guide line down the middle
  const checker = (rect, a, b, size = 2) => { const [x0, y0, x1, y1] = rect; c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => ((Math.floor(x / size) + Math.floor(y / size)) % 2 ? a : b)); };
  for (const key of ["corridorA", "corridorB", "corridorC", "corridorD", "corridorF", "northGate", "westBranch"]) checker(R[key], "tileYellow", "tileYellowB");
  checker(R.stairHall, "tileOlive", "tileOliveB", 2);
  checker(R.plaza, "tileOlive", "tileOliveB", 4);
  checker(R.doorsHall, "tileYellowB", "tileOliveB", 2);
  checker(R.nook, "tileOlive", "tileOliveB", 2);
  // the hall is a ring of 4x4 blocks, so it reads as a place rather than a wider corridor
  c.paint((x, y) => x >= 56 && x <= 73 && y >= 11 && y <= 28, (x, y) => {
    const ring = Math.max(Math.abs(x - 64.5), Math.abs(y - 19.5));
    return ring < 3.2 ? "tileCream" : ring < 5.2 ? "tileWarmB" : (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileYellow" : "tileYellowB";
  });
  // the yellow guide line (tactile paving) from the stairs to the kiosk and on to the east plaza: the Protected Route made visible
  for (let x = 3; x <= 62; x++) c.set(x, 20, "tactile");
  for (let x = 67; x <= 104; x++) c.set(x, 20, "tactile");
  for (let y = 12; y <= 18; y++) c.set(64, y, "tactile");
  c.rect(60, 20, 62, 20, "tactile");

  // ================================================================ wall faces: mustard tile nearest the floor, olive behind it, then black
  bandWalls(c, "wVoid", [[1.2, "wMustard"], [2.2, "wOlive"]], { wobble: 0, last: "wVoid" });
  // shuttered shops fill the solid block between corridor B and corridor D: their fronts face both corridors
  for (let x = 77; x <= 96; x++) for (const y of [24, 30]) c.set(x, y, (Math.floor((x - 77) / 5) % 2) ? "wMetalYellow" : "wMetal");

  // ================================================================ the landmark first, so that the routes go around it
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  // the Primary Landmark: a shuttered kiosk, four pillars and four benches in the middle of the hall
  put("kioskYellow", 64, 18);
  for (const [x, y] of [[60, 14], [69, 14], [60, 24], [69, 24]]) put("columnYellow", x, y);
  for (const [x, y] of [[62, 17], [67, 17], [62, 21], [67, 21]]) put("benchMetal", x, y);

  // ================================================================ anchors and routes
  const entry = near(c, 5, 20);
  const hallEdge = near(c, 58, 20), kioskFoot = near(c, 64, 22);
  const poster = near(c, 43, 19), doorsFloor = near(c, 64, 6), closet = near(c, 65, 2), plazaMid = near(c, 108, 19), loopCorner = near(c, 108, 33), southHall = near(c, 66, 33), nookMid = near(c, 38, 34);
  const routes = {
    toHall: routeBetween(c, [entry.x, entry.y], [hallEdge.x, hallEdge.y], { wide: 3 }),
    toKiosk: routeBetween(c, [hallEdge.x, hallEdge.y], [kioskFoot.x, kioskFoot.y], { wide: 3 }),
    toDoors: routeBetween(c, [kioskFoot.x, kioskFoot.y], [doorsFloor.x, doorsFloor.y], { wide: 3 }),
    toPlaza: routeBetween(c, [kioskFoot.x, kioskFoot.y], [plazaMid.x, plazaMid.y], { wide: 3 }),
    toLoop: routeBetween(c, [plazaMid.x, plazaMid.y], [loopCorner.x, loopCorner.y], { wide: 3 }),
    backWest: routeBetween(c, [loopCorner.x, loopCorner.y], [southHall.x, southHall.y], { wide: 3 }),
    backNorth: routeBetween(c, [southHall.x, southHall.y], [kioskFoot.x, kioskFoot.y], { wide: 3 }),
    toNook: routeBetween(c, [poster.x, poster.y], [nookMid.x, nookMid.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, hallEdge, kioskFoot, poster, doorsFloor, closet, plazaMid, loopCorner, southHall, nookMid]);

  // ================================================================ objects
  // the bays of the corridors: a column every six cells on the north and south edge, the same on both
  for (const [x0, x1] of [[16, 52], [76, 98]]) for (let x = x0; x <= x1; x += 6) { c.put("column", x, 16, { strict: false }); c.put("column", x, 23, { strict: false }); }
  for (let x = 66; x <= 108; x += 6) c.put("column", x, 31, { strict: false });
  for (let x = 66; x <= 108; x += 6) c.put("column", x, 36, { strict: false });
  // a bench and a vending machine sit in the alcoves, one pair per stretch of passage
  for (const x of [25, 37, 49]) c.put("benchMetal", x, 16, { strict: false });
  for (const x of [31, 55]) c.put("vendingBlue", x, 23, { strict: false });
  // the doors hall: nine identical doors in the north wall, one gap (the open door) and a closet behind it
  for (let x = 56; x <= 74; x += 2) { if (x === 64 || x === 66) continue; c.put("doorGrey", x, 3, { strict: false }); }
  c.put("chairGrey", 65, 1, { strict: true });
  c.put("deskLit", 64, 2, { strict: false });
  // the plaza: dead shops along the north wall, a silent escalator hall in the east (rows of barriers), a bench facing nothing
  for (let x = 102; x <= 116; x += 3) c.put("vending", x, 12, { strict: false });
  for (const y of [14, 17, 20, 23, 26]) c.put("barrier", 116, y, { strict: false });
  c.put("benchBlue", 108, 22, { strict: false });
  c.put("benchBlue", 111, 22, { strict: false });
  // the nook: a row of vending machines nobody has restocked
  for (let x = 33; x <= 44; x += 3) c.put(x % 2 ? "vendingGreen" : "vendingRed", x, 33, { strict: false });
  c.put("benchMetal", 38, 36, { strict: false });
  // the stair hall: a barrier on either side of the stair mouth and a lone bench
  c.put("barrier", 4, 17, { strict: false });
  c.put("barrier", 4, 22, { strict: false });
  c.put("benchMetal", 10, 15, { strict: false });
  const repair = c.ensureConnected(() => "wVoid");

  // ================================================================ decoration: the same few things, the same distance apart
  const deco = (name, x, y) => c.deco(name, x, y);
  for (let x = 19; x <= 49; x += 6) deco(x === 43 ? "posterRed" : "poster", x, 16);      // the one poster that is not like the others
  for (let x = 19; x <= 49; x += 6) deco("poster", x, 23);
  for (let x = 79; x <= 97; x += 6) { deco("poster", x, 16); deco("poster", x, 23); }
  for (const x of [20, 36, 52]) deco("exitSign", x, 17);
  deco("exitSign", 8, 15); deco("exitSign", 114, 13);
  for (let x = 14; x <= 54; x += 8) { deco("arrowYellow", x, 18); deco("arrowYellow", x + 2, 21); }
  for (let x = 78; x <= 98; x += 8) { deco("arrowYellow", x, 21); }
  for (const x of [6, 12]) deco("stripe", x, 24);
  for (const [x, y] of [[9, 19], [22, 22], [46, 18], [58, 26], [71, 13], [84, 19], [92, 22], [112, 25], [70, 34], [90, 33], [102, 34], [41, 28]]) deco("oilStain", x, y);
  for (const [x, y] of [[18, 22], [41, 17], [53, 22], [81, 17], [97, 18], [106, 15], [61, 34], [77, 32]]) deco("newspaper", x, y);
  for (const [x, y] of [[29, 22], [75, 20], [110, 27], [88, 35]]) deco("trashBag", x, y);
  for (const [x, y] of [[57, 12], [72, 12], [57, 27], [72, 27], [110, 12]]) deco("camera", x, y);
  for (const x of [58, 70]) deco("drain", x, 20);
  for (const x of [57, 59, 61]) deco("hazard", x, 4);
  for (const [x, y] of [[66, 4], [72, 5], [58, 6], [63, 8], [60, 5]]) deco("cableBundle", x, y);
  for (const [x, y] of [[104, 18], [112, 14], [108, 25], [104, 26]]) deco("graffiti", x, y);
  deco("monitorOff", 64, 3);

  // ================================================================ lights: one yellow, one tube every eight cells, one tube dead
  const tube = (x, y, radius = 5.8, intensity = 0.5, options) => c.light(x + 0.5, y + 0.5, radius, "#f2e468", intensity, options);
  for (let x = 6; x <= 52; x += 8) { if (x === 38) continue; tube(x, 19.5 - 0.5); }                  // x = 38 is the dead tube
  for (let x = 78; x <= 98; x += 8) tube(x, 19);
  for (let x = 66; x <= 106; x += 8) { tube(x, 33); }
  c.light(64.5, 19.5, 11, "#fff0a0", 0.62, { flicker: 0.12 });                                          // the kiosk: the tube that flickers
  c.light(64.5, 19.5, 6, "#ffe888", 0.3);
  c.light(65.5, 3, 5, "#fff6e0", 0.42);                                                                   // the open door
  c.light(108, 19, 11, "#e8dc60", 0.36);                                                                  // the plaza
  c.light(38.5, 34.5, 8, "#a8f0c8", 0.34);                                                                // the vending nook glows green
  c.light(64.5, 6, 9, "#f0e070", 0.34);                                                                   // the doors hall
  c.light(7, 19.5, 8, "#e8f0a0", 0.4);                                                                    // the stair hall: a little whiter, from above

  const scene = makeScene({
    id: "fm28-02-sodium-yellow",
    name: "黄色い蛍光灯の地下通路 — 黄の一色",
    description: "One yellow light, a tube every eight cells, and a single flicker: a pedestrian underpass painted in mustard tile and olive, with the people taken out.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#6a6a30", secondary: "#a8a040", accent: "#f0e468", emissive: "#fff6a0", surface: "#d6cc70", light: "#f6ec90" },
    ambientColor: "#c8c070",
    ambientIntensity: 0.42,
    fog: { mode: "layered-noise", color: "#d8cc60", opacity: 0.05, speed: 0.02, scale: 3 },
    grading: [{ type: "color-tint", color: "#f0e060", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["corridor", "layered", "landmark-chain"],
    densityClass: "low",
    themeStatement: "黄色い蛍光灯の下、同じ間隔で同じものが並ぶ地下の歩行者用通路。西の階段室から延びる黄色い誘導ブロックに沿って、六マスごとの柱、同じポスター、八マスごとの蛍光灯を数えながら歩くと、一本だけ切れた蛍光灯の暗がりを抜けて円形の広間に出る。その中央にシャッターを下ろしたキオスクが一つ、チカチカ瞬く灯りの下にある。広間からは東の無人の広場、北の同じ扉が並ぶ部屋（一つだけ開いて灯りが漏れる）、南の帰り道、西の自販機の窪みへ通路が分かれ、東と南は輪になって再びキオスクへ戻る。",
    primaryLandmark: { description: "円形の広間の中央にあるシャッターを下ろした黄色いキオスクと、その上でただ一つチカチカ瞬く蛍光灯。四本の柱と四つのベンチが囲む", cells: [[60, 14], [69, 24]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の階段室（開始地点）" },
      primaryLandmarkAccess: { ...kioskFoot, passableRequired: true, note: "広間のキオスクの南、ベンチの間" },
      exits: [],
      secondaryLandmarks: [{ id: "hall-edge", ...hallEdge, note: "通路が円形の広間に出る入口" }, { id: "poster-wall", ...poster, note: "一枚だけ赤いポスターが掛かる壁の区画" }, { id: "open-door", ...doorsFloor, note: "同じ扉が並ぶ部屋、一つだけ開いた扉の前" }, { id: "east-plaza", ...plazaMid, note: "東の無人の広場" }, { id: "return-corner", ...loopCorner, note: "帰り道の角" }, { id: "south-hall", ...southHall, note: "南の帰り道から広間へ戻る入口" }, { id: "vending-nook", ...nookMid, note: "西の窪み、誰も補充しない自販機の列" }],
      activityZones: [{ id: "kiosk-hall", ...kioskFoot }],
      quietZones: [{ id: "dead-end-nook", ...nookMid }]
    },
    requiredConnections: [["entry", "hall-edge"], ["hall-edge", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "open-door"], ["primaryLandmarkAccess", "east-plaza"], ["east-plaza", "return-corner"], ["return-corner", "south-hall"], ["south-hall", "primaryLandmarkAccess"], ["poster-wall", "vending-nook"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stairs-to-hall", from: "entry", to: "hall-edge", waypoints: routes.toHall, purpose: "黄色い誘導ブロックに沿って広間へ" }),
      protectedRoute(c, { id: "hall-to-kiosk", from: "hall-edge", to: "primaryLandmarkAccess", waypoints: routes.toKiosk, purpose: "広間を横切ってキオスクの前へ" }),
      protectedRoute(c, { id: "kiosk-to-doors", from: "primaryLandmarkAccess", to: "open-door", waypoints: routes.toDoors, purpose: "北の扉の部屋へ" }),
      protectedRoute(c, { id: "kiosk-to-plaza", from: "primaryLandmarkAccess", to: "east-plaza", waypoints: routes.toPlaza, purpose: "東の通路を広場へ" }),
      protectedRoute(c, { id: "plaza-to-corner", from: "east-plaza", to: "return-corner", waypoints: routes.toLoop, purpose: "広場から南へ、帰り道の角" }),
      protectedRoute(c, { id: "corner-to-south", from: "return-corner", to: "south-hall", waypoints: routes.backWest, purpose: "帰り道を西へ" }),
      protectedRoute(c, { id: "south-to-kiosk", from: "south-hall", to: "primaryLandmarkAccess", waypoints: routes.backNorth, purpose: "北へ曲がって広間のキオスクへ戻る（輪）" }),
      protectedRoute(c, { id: "poster-to-nook", from: "poster-wall", to: "vending-nook", waypoints: routes.toNook, purpose: "ポスターの壁から南の窪みへ" })
    ],
    visualSelfQa: SELF_QA["fm28-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-02");
  return { c, scene, review, repair, routes, entry };
}

export function underpassSource() {
  const { c, scene, review, entry } = designUnderpass();
  return toSource(c, {
    canonicalId: "FM28-02",
    id: "fm28-02",
    name: "黄色い蛍光灯の地下通路",
    description: "黄色い蛍光灯だけが照らす、人のいない地下の歩行者通路。同じ間隔で並ぶ柱とポスターを数えて進むと、瞬く灯りの下のシャッターを下ろしたキオスクに出る。",
    tags: ["fixed-map-200", "fm-28", "liminal", "underground", "corridor", "fluorescent", "repetition"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
