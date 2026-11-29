// FM28-06 誰もいない地下鉄ホーム — a platform with a train that has opened its doors for nobody.
//
// Axis + Symmetry. One hundred cells of island platform between two tracks, the stairs at the east end and a
// second flight at the west end, the same pillar every eight cells and the same bench between them. On the north
// track a three-car train is standing with every door open and every light on: you can walk through all three cars,
// seat after empty seat, from one end to the other. The south track is dark and empty, and at its far end the
// tunnel mouth glows a little paler than it should — something might be coming, nothing is. White light, blue
// tile, and the only warm colour in the map is the inside of the train. Density: low.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 104, H = 34;

export function designSubway() {
  const c = new Canvas({ width: W, height: H, seed: 2806 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const PLATFORM = [9, 10, 94, 22];            // x0, y0, x1, y1 — the island between the tracks
  const TRAIN = [14, 3, 86, 9];                // the north track is occupied: body walls y=3 and y=9, interior y=4..8
  const WEST_STAIR = [1, 12, 8, 20], EAST_STAIR = [95, 12, 102, 20];
  c.rect(...[PLATFORM[0], PLATFORM[1], PLATFORM[2], PLATFORM[3]].slice(0, 4), "tileGrey");
  c.rect(...WEST_STAIR, "tileBlue"); c.rect(...EAST_STAIR, "tileBlue");
  // platform tile: large grey blocks, blue tile bands under the pillars so that the repetition has a rhythm
  c.paint((x, y) => x >= 9 && x <= 94 && y >= 10 && y <= 22, (x, y) => ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? "tileGrey" : "tileGreyB"));
  for (let x = 9; x <= 94; x++) { c.set(x, 10, "tactile"); c.set(x, 22, "tactile"); }
  for (let x = 9; x <= 94; x += 8) for (let y = 11; y <= 21; y++) if (c.get(x, y) !== c.tok("tactile")) c.set(x, y, (y % 2) ? "tileBlue" : "tileBlueB");
  c.paint((x, y) => (x >= 1 && x <= 8 && y >= 12 && y <= 20) || (x >= 95 && x <= 102 && y >= 12 && y <= 20), (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileBlue" : "tileBlueB"));
  // the platform meets the stairs through a three-cell mouth, the same on both ends
  c.rect(8, 14, 9, 18, "tileBlue"); c.rect(94, 14, 95, 18, "tileBlue");

  // the empty south track: bed, rails, pit — all wall, so the platform edge is a clean line
  c.rect(9, 23, 94, 28, "wTrackPit");
  for (let x = 9; x <= 94; x++) { c.set(x, 24, "wRail"); c.set(x, 25, x % 2 ? "wTrackBed" : "wTrackPit"); c.set(x, 26, x % 2 ? "wTrackPit" : "wTrackBed"); c.set(x, 27, "wRail"); }
  // the tunnel mouths at both ends of the south track, and the far wall of the station behind it
  c.rect(1, 23, 8, 29, "wVoid"); c.rect(95, 23, 102, 29, "wVoid");
  for (let x = 9; x <= 94; x++) for (const y of [29, 30, 31, 32]) c.set(x, y, y === 29 ? "wMetalBlue" : y === 30 ? "wMetalWhite" : y === 31 ? "wMetalLight" : "wMetalDark");

  // ================================================================ the train: a body of wall with a walkable inside
  const [tx0, ty0, tx1, ty1] = TRAIN;
  c.rect(tx0, ty0, tx1, ty1, "wMetalWhite");
  c.rect(tx0 + 1, ty0 + 1, tx1 - 1, ty1 - 1, "trainWarm");
  c.paint((x, y) => x > tx0 && x < tx1 && y > ty0 && y < ty1, (x, y) => ((x + y) % 2 ? "trainWarm" : "trainWarmB"));
  // the platform side of the train: silver, with lit windows between the doors
  for (let x = tx0; x <= tx1; x++) c.set(x, ty1, "wMetalWhite");
  // doors: three cars of 23 cells, three open double doors in each, plus two gangways between the cars
  const carStarts = [14, 38, 62], carLength = 24;
  const doorXs = [];
  for (const start of carStarts) for (const offset of [4, 11, 18]) doorXs.push(start + offset);
  // each doorway is framed in blue and has a cold-grey threshold, so the line between the cold platform and the warm car is drawn at every door
  for (const x of doorXs) { c.set(x - 1, ty1, "wMetalBlue"); c.set(x + 2, ty1, "wMetalBlue"); for (const dx of [0, 1]) c.set(x + dx, ty1, "trainFloor"); }
  for (let x = tx0 + 1; x < tx1; x++) if (!doorXs.some(d => x >= d - 1 && x <= d + 2) && (x - tx0) % 3 !== 0) c.set(x, ty1, "wWindowLitB");
  // the car ends: a solid partition with a two-cell gangway on the centre line
  for (const x of [38, 62]) { for (let y = ty0 + 1; y < ty1; y++) c.set(x, y, "wMetalLight"); c.rect(x, 5, x, 6, "trainWarm"); }
  // the north side of the train is a wall of its own (the unseen side)
  for (let x = tx0; x <= tx1; x++) c.set(x, ty0, "wMetalDark");
  // the cabs: the first and last cars end in a plain wall with a blue stripe
  for (let y = ty0 + 1; y < ty1; y++) { c.set(tx0, y, "wMetalBlue"); c.set(tx1, y, "wMetalBlue"); }
  // the tunnel behind the train
  c.rect(1, 1, W - 2, 2, "wMetalDark");
  c.rect(1, 3, 13, 9, "wVoid"); c.rect(87, 3, 102, 9, "wVoid");
  c.rect(1, 10, 8, 11, "wMetalDark"); c.rect(95, 10, 102, 11, "wMetalDark"); c.rect(1, 21, 8, 22, "wMetalDark"); c.rect(95, 21, 102, 22, "wMetalDark");

  // the stairs: a rail and a wall of tile on either side, a landing, and the stair itself drawn as stripes
  for (const [x0, x1] of [[1, 8], [95, 102]]) { for (let x = x0; x <= x1; x++) { c.set(x, 12, "wBlue"); c.set(x, 20, "wBlue"); } }
  bandWalls(c, "wVoid", [[1.2, "wMetalDark"]], { wobble: 0, last: "wVoid" });
  c.rect(1, 13, 1, 19, "wMetalBlue"); c.rect(102, 13, 102, 19, "wMetalBlue");
  // the flights themselves: alternating light and dark treads, three cells deep, at the outer end of each stair hall
  c.paint((x, y) => ((x >= 2 && x <= 4) || (x >= 99 && x <= 101)) && y >= 13 && y <= 19, (x, y) => ((x % 2) ? "tileWhite" : "tileGreyB"));

  // ================================================================ anchors, routes and the objects that decide them
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  // the train's seats: a bench against the north wall of every car and along the south wall between the doors
  for (const start of carStarts) {
    for (let x = start + 1; x < start + carLength - 1; x += 2) { if (x === 37 || x === 38) continue; c.put("benchOrange", x, 4, { strict: false }); }
    for (const x of [start + 1, start + 2, start + 7, start + 8, start + 14, start + 15, start + 21, start + 22]) if (x < tx1 - 1) c.put("benchOrange", x, 8, { strict: false });
  }
  c.put("clockLit", 48, 16, { strict: true });                              // the clock stands before the routes are drawn, so they go round it
  const entry = near(c, 99, 16), mouthE = near(c, 92, 16), trainDoor = { x: 50, y: 9 }, gangway = near(c, 38, 5), carThree = near(c, 70, 6), mouthW = near(c, 11, 16), westStair = near(c, 5, 16), tunnelEdge = near(c, 60, 22), clockSpot = near(c, 48, 18), farDoor = near(c, 81, 9);
  const routes = {
    toPlatform: routeBetween(c, [entry.x, entry.y], [mouthE.x, mouthE.y], { wide: 2 }),
    toClock: routeBetween(c, [mouthE.x, mouthE.y], [clockSpot.x, clockSpot.y], { wide: 3 }),
    toTrain: routeBetween(c, [clockSpot.x, clockSpot.y], [trainDoor.x, trainDoor.y], { wide: 2 }),
    gangwayWest: routeBetween(c, [trainDoor.x, trainDoor.y], [gangway.x, gangway.y], { wide: 1 }),
    gangwayEast: routeBetween(c, [trainDoor.x, trainDoor.y], [carThree.x, carThree.y], { wide: 1 }),
    toWest: routeBetween(c, [clockSpot.x, clockSpot.y], [mouthW.x, mouthW.y], { wide: 3 }),
    toStairs: routeBetween(c, [mouthW.x, mouthW.y], [westStair.x, westStair.y], { wide: 2 }),
    toEdge: routeBetween(c, [clockSpot.x, clockSpot.y], [tunnelEdge.x, tunnelEdge.y], { wide: 3 }),
    toFarDoor: routeBetween(c, [mouthE.x, mouthE.y], [farDoor.x, farDoor.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, mouthW, clockSpot, gangway, carThree, mouthE, westStair, tunnelEdge, farDoor]);

  // ================================================================ platform furniture: the same pillar, the same bench, every eight cells
  for (let x = 13; x <= 93; x += 8) { c.put("columnWhite", x, 13, { strict: false }); c.put("columnWhite", x, 19, { strict: false }); }
  for (let x = 17; x <= 89; x += 8) { c.put("benchBlue", x, 16, { strict: false }); }
  for (const x of [25, 73]) c.put("vendingBlue", x, 11, { strict: false });
  for (const x of [41, 57]) c.put("vendingRed", x, 11, { strict: false });
  // a lone umbrella-stand of a bin, a barrier at each stair mouth
  c.put("dumpster", 33, 21, { strict: false }); c.put("dumpster", 65, 21, { strict: false });
  c.put("barrier", 9, 12, { strict: false }); c.put("barrier", 9, 20, { strict: false }); c.put("barrier", 94, 12, { strict: false }); c.put("barrier", 94, 20, { strict: false });
  // the stair halls: a rail of lockers on one side and a board on the other
  for (const y of [13, 19]) { c.put("locker", 3, y, { strict: false }); c.put("locker", 99, y, { strict: false }); }
  const repair = c.ensureConnected(() => "wMetalDark");

  // ================================================================ decoration
  const deco = (name, x, y) => c.deco(name, x, y);
  for (let x = 11; x <= 93; x += 8) { deco("exitSign", x, 12); deco("signboardGreen", x, 20); }
  for (let x = 15; x <= 91; x += 8) { deco("poster", x, 11); deco("poster", x, 21); }
  deco("posterRed", 47, 11);                                       // the one poster that is not blue
  for (const x of [12, 20, 28, 44, 52, 60, 68, 76, 84, 92]) { deco("stripe", x, 10); deco("stripe", x + 2, 22); }
  for (const [x, y] of [[20, 13], [34, 18], [47, 19], [58, 14], [76, 16], [88, 13], [30, 12], [66, 20]]) deco("oilStain", x, y);
  for (const [x, y] of [[26, 17], [51, 12], [74, 21]]) deco("newspaper", x, y);
  for (const [x, y] of [[44, 11], [60, 20]]) deco("cup", x, y);
  for (const x of [20, 46, 80]) deco("monitor", x, 14);
  for (const [x, y] of [[14, 12], [93, 12], [14, 20], [93, 20]]) deco("camera", x, y);
  for (const x of [6, 7, 100]) { deco("arrow", x, 14); deco("arrow", x, 18); }
  deco("newspaper", 56, 6); deco("cup", 22, 8); deco("bottle", 70, 5);
  for (const x of [20, 28, 36, 44, 52, 60, 68, 76, 84]) deco("monitorOff", x, 4);

  // ================================================================ lights: cold white on the platform, warm white inside the train
  for (let x = 12; x <= 92; x += 8) c.light(x + 0.5, 16.5, 8, "#e8f2ff", 0.4);
  for (const x of [18, 30, 42, 54, 66, 78]) c.light(x + 0.5, 6.5, 7.5, "#fff2d8", 0.5);                // the inside of the train: the only warm colour
  for (const x of [26, 50, 74]) c.light(x + 0.5, 6.5, 5, "#fffaf0", 0.3);
  for (const x of [20, 40, 60, 80]) c.light(x + 0.5, 27.5, 6, "#6a86b4", 0.22);                      // the dark south track keeps a faint blue
  c.light(99.5, 25.5, 9, "#cfe4ff", 0.42, { flicker: 0.09 });                                          // the east tunnel mouth: paler than a tunnel should be
  c.light(3.5, 26.5, 7, "#5a76a4", 0.2);
  c.light(48.5, 16.5, 5, "#fff6d0", 0.4);                                                               // the clock
  c.light(4.5, 16.5, 8, "#dfeaff", 0.42); c.light(99.5, 16.5, 8, "#dfeaff", 0.42);

  const scene = makeScene({
    id: "fm28-06-last-train",
    name: "誰もいない地下鉄ホーム — 最終列車",
    description: "White fluorescent light on blue tile, an empty south track with a pale tunnel mouth, and a three-car train standing with every door open and every seat empty.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#4a5a7a", secondary: "#8aa2c4", accent: "#d8eaff", emissive: "#f0f8ff", surface: "#dfe8f4", light: "#eef6ff" },
    ambientColor: "#b8c8e4",
    ambientIntensity: 0.45,
    fog: { mode: "layered-noise", color: "#dfe8f4", opacity: 0.04, speed: 0.02, scale: 3 },
    grading: [{ type: "color-tint", color: "#cfe0ff", strength: 0.06 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "landmark-chain"],
    densityClass: "low",
    themeStatement: "島式ホームを百マスにわたって同じ柱、同じベンチが八マスごとに並ぶ。北側の線路には三両編成の列車が全てのドアを開け、全ての灯りをつけたまま止まっていて、乗客のいない座席の間を端の車両まで歩き抜けられる。南側の線路は暗く空で、遠いトンネルの口だけがほんの少し白い。冷たい白と青いタイルの中で、暖色は列車の車内にしかない。",
    primaryLandmark: { description: "全てのドアを開け、全ての灯りをつけたまま停車している無人の三両編成の列車。暖色の車内が冷たい白のホームに浮かび、三両を端から端まで歩き抜けられる", cells: [[14, 3], [86, 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "東の階段（開始地点）" },
      primaryLandmarkAccess: { ...trainDoor, passableRequired: true, note: "中の車両のドア、ホームの時計の北" },
      exits: [{ id: "west-stair", ...westStair, note: "西の階段" }],
      secondaryLandmarks: [{ id: "east-mouth", ...mouthE, note: "東の階段室からホームへの入口" }, { id: "platform-clock", ...clockSpot, note: "ホーム中央の時計" }, { id: "gangway", ...gangway, note: "一両目と二両目をつなぐ連結部" }, { id: "car-three", ...carThree, note: "三両目の車内" }, { id: "west-mouth", ...mouthW, note: "西の階段への入口" }, { id: "track-edge", ...tunnelEdge, note: "暗い南側の線路を見下ろすホームの縁" }, { id: "far-door", ...farDoor, note: "三両目の東寄りのドア" }],
      activityZones: [{ id: "platform-centre", ...clockSpot }],
      quietZones: [{ id: "track-edge-quiet", ...tunnelEdge }]
    },
    requiredConnections: [["entry", "east-mouth"], ["east-mouth", "platform-clock"], ["platform-clock", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "gangway"], ["primaryLandmarkAccess", "car-three"], ["platform-clock", "west-mouth"], ["west-mouth", "west-stair"], ["platform-clock", "track-edge"], ["east-mouth", "far-door"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stair-to-platform", from: "entry", to: "east-mouth", waypoints: routes.toPlatform, purpose: "東の階段からホームへ", narrowIntent: "階段室の出入口" }),
      protectedRoute(c, { id: "platform-to-clock", from: "east-mouth", to: "platform-clock", waypoints: routes.toClock, purpose: "ホームを時計まで" }),
      protectedRoute(c, { id: "clock-to-train", from: "platform-clock", to: "primaryLandmarkAccess", waypoints: routes.toTrain, purpose: "時計から列車のドアへ", narrowIntent: "ドアの幅" }),
      protectedRoute(c, { id: "train-west", from: "primaryLandmarkAccess", to: "gangway", waypoints: routes.gangwayWest, purpose: "車内を一両目との連結部へ", narrowIntent: "車内の通路" }),
      protectedRoute(c, { id: "train-east", from: "primaryLandmarkAccess", to: "car-three", waypoints: routes.gangwayEast, purpose: "車内を三両目へ", narrowIntent: "車内の通路" }),
      protectedRoute(c, { id: "platform-to-west", from: "platform-clock", to: "west-mouth", waypoints: routes.toWest, purpose: "ホームを西へ" }),
      protectedRoute(c, { id: "west-to-stair", from: "west-mouth", to: "west-stair", waypoints: routes.toStairs, purpose: "西の階段へ", narrowIntent: "階段室の出入口" }),
      protectedRoute(c, { id: "clock-to-edge", from: "platform-clock", to: "track-edge", waypoints: routes.toEdge, purpose: "ホームの縁へ" }),
      protectedRoute(c, { id: "mouth-to-far-door", from: "east-mouth", to: "far-door", waypoints: routes.toFarDoor, purpose: "三両目の東のドアへ", narrowIntent: "ドアの幅" })
    ],
    visualSelfQa: SELF_QA["fm28-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-06");
  return { c, scene, review, repair, routes, entry };
}

export function subwaySource() {
  const { c, scene, review, entry } = designSubway();
  return toSource(c, {
    canonicalId: "FM28-06",
    id: "fm28-06",
    name: "誰もいない地下鉄ホーム",
    description: "冷たい白い灯りの島式ホームに、全てのドアを開けたまま停まっている無人の三両編成。同じ柱と同じベンチが八マスごとに並ぶ。",
    tags: ["fixed-map-200", "fm-28", "liminal", "subway", "platform", "train", "repetition"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
