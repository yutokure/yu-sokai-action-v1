// FM28-07 古い公営プール — the pool is full, the lights are on, and the water has not moved in years.
//
// Ring + Reveal. You come in from the east through a dark ticket vestibule and a locker room of identical
// blue lockers, wade through a footbath, and the wall of the locker room falls away: a tall hall in which a
// 25-metre pool lies under a teal glow, six lanes ruled with white floats, a diving tower at the deep end and a
// gallery of empty benches above. The deck runs all the way round the pool; the shallow end is a ramp you can
// walk down into. The tile is old — cracked, patched, stained — and the only sound this place could make is
// water. A slide winds down to a toddlers' pool, and behind a door at the south-west a pump room is still humming.
// Density: medium.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, curve, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 68, H = 52;

export function designPool() {
  const c = new Canvas({ width: W, height: H, seed: 2807 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const HALL = [4, 6, 47, 46];
  const BASIN = [10, 16, 41, 33];              // the water: x0, y0, x1, y1
  c.rect(...HALL, "tileBlue");
  // deck tile: 2x2 blocks of old blue tile, with a white tile line each side of the basin
  c.paint((x, y) => x >= 4 && x <= 47 && y >= 6 && y <= 46, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileBlue" : "tileBlueB"));
  c.paint((x, y) => x >= 4 && x <= 47 && y >= 14 && y <= 35 && (x < 10 || x > 41 || y < 16 || y > 33), (x, y) => ((x < 9 || x > 42 || y < 15 || y > 34) ? ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileBlue" : "tileBlueB") : "tileWhite"));
  // the old tile: patches of concrete where tile has fallen off, a few dirty cells
  for (const [x, y, w, h] of [[6, 38, 3, 2], [20, 36, 2, 2], [44, 40, 2, 3], [16, 9, 2, 1], [38, 44, 3, 1], [7, 31, 1, 3]]) c.rect(x, y, x + w - 1, y + h - 1, "concreteStain");
  // the gallery along the north wall is a step up: a band of teal tile
  c.rect(4, 6, 47, 10, "tileTeal");
  c.paint((x, y) => x >= 4 && x <= 47 && y >= 6 && y <= 10, (x, y) => ((Math.floor(x / 2) + y) % 2 ? "tileTeal" : "tileTealB"));
  c.rect(4, 11, 47, 11, "tileWhite");
  // the pool
  const [bx0, by0, bx1, by1] = BASIN;
  c.rect(bx0, by0, bx1, by1, "wPool");
  c.paint((x, y) => x >= bx0 && x <= 20 && y >= by0 && y <= by1, "wPoolDeep");                                   // the deep end, in the west
  for (const y of [19, 22, 25, 28, 31]) for (let x = bx0; x <= 36; x++) c.set(x, y, x % 3 === 0 ? "wPoolFloat" : "wPoolLane");   // lane lines, floats every third cell
  for (const y of [16, 33]) for (let x = bx0; x <= 36; x++) c.set(x, y, x % 3 === 0 ? "wPoolRed" : "wPoolFloat");
  // the shallow end is walkable: three steps of wading water
  c.rect(37, by0, 41, by1, "poolShallow"); c.rect(39, by0, 41, by1, "poolShallowPale");
  c.paint((x, y) => x >= 37 && x <= 41 && y >= by0 && y <= by1 && (y === by0 || y === by1), "wPool");               // keep the lane edge walls round the wading steps
  c.rect(37, 17, 41, 32, "poolShallow"); c.rect(39, 17, 41, 32, "poolShallowPale");
  // the diving tower: a block of concrete in the north-west corner of the deck, with a platform and a ladder
  c.rect(5, 12, 9, 14, "wConcreteLight");
  c.rect(6, 12, 8, 13, "wMetalWhite");
  // the toddlers' pool in the south-east, a round basin of wading water
  c.disc(37, 41, 4.4, "poolShallowPale"); c.disc(37, 41, 2.2, "poolShallow");
  c.disc(37, 41, 1.0, "wPoolFloat");
  // the slide: a flume of yellow tube that leaves a tower in the south-west, winds over the south deck and ends at the toddlers' pool
  const tube = curve([[8, 37], [12, 40], [18, 43], [25, 42], [30, 41]], 12);
  c.stroke(tube, 0.95, (x, y) => ((x + y) % 4 < 2 ? "wMetalYellow" : "wMetalBlue"));
  c.rect(5, 36, 8, 39, "wConcreteLight");
  // the changing room, the footbath and the vestibule
  c.rect(48, 8, 57, 44, "concrete");
  c.paint((x, y) => x >= 48 && x <= 57 && y >= 8 && y <= 44, (x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "tileGrey" : "tileGreyB"));
  c.rect(48, 22, 50, 30, "poolShallowPale");                                                                          // the footbath
  c.rect(58, 22, 59, 30, "concrete");
  c.rect(60, 18, 66, 33, "carpetNavy");
  c.paint((x, y) => x >= 60 && x <= 66 && y >= 18 && y <= 33, (x, y) => ((Math.floor(x / 2) + y) % 2 ? "carpetNavy" : "carpetBlueB"));
  // the pump room behind a door in the south-west, and a staff corridor to it
  c.rect(4, 47, 20, 50, "concreteDark");
  c.rect(8, 46, 9, 46, "concreteDark");

  // ================================================================ walls: white tile with a teal band
  bandWalls(c, "wVoid", [[1.2, "wPale"], [2.2, "wTeal"]], { wobble: 0, last: "wVoid" });
  // the gallery's back wall carries a stripe of dark teal
  for (let x = 4; x <= 47; x++) c.set(x, 5, "wTeal");

  // ================================================================ hero objects first
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  // the locker room: two ranks of lockers with a benched aisle between, and a rank along each wall
  for (let y = 9; y <= 41; y += 2) { if (y >= 21 && y <= 31) continue; c.put("lockerBlue", 49, y, { strict: false }); c.put("lockerBlue", 56, y, { strict: false }); }
  for (let y = 10; y <= 40; y += 5) { if (y >= 20 && y <= 31) continue; c.put("benchMetal", 52, y, { strict: false }); c.put("benchMetal", 53, y + 1, { strict: false }); }
  // the vestibule: a ticket desk and a rack of vending machines
  put("tableLongWhite", 63, 21); put("vendingBlue", 61, 19); put("vendingRed", 62, 19); put("benchBlue", 65, 31);
  // the gallery: benches in rows, facing the water
  for (let x = 6; x <= 45; x += 3) { c.put("benchBlue", x, 8, { strict: false }); c.put("benchBlue", x, 10, { strict: false }); }
  c.put("clockLit", 25, 7, { strict: false });
  // the tower: a ladder-post at the foot, a lifeguard chair at the middle of the long side
  c.put("columnWhite", 10, 12, { strict: false }); c.put("chairGrey", 26, 35, { strict: false }); c.put("benchBlue", 27, 36, { strict: false });
  // the toddlers' pool: a bucket of toys as a barrel, a bench
  c.put("benchOrange", 42, 38, { strict: false }); c.put("benchOrange", 42, 44, { strict: false });
  // the pump room
  put("tank", 6, 48); put("tank", 8, 48); put("pipeJunction", 12, 48); put("valveStation", 14, 48); put("generator", 17, 48);

  // ================================================================ anchors, routes
  const entry = near(c, 65, 26);
  const lockerAisle = near(c, 54, 26), footbath = near(c, 49, 26), deckEast = near(c, 45, 26), deckSouth = near(c, 25, 38), poolEdge = near(c, 26, 34), shallow = near(c, 40, 25), gallery = near(c, 24, 12), towerFoot = near(c, 11, 15), kiddie = near(c, 41, 41), pumpDoor = near(c, 8, 45), pumpRoom = near(c, 11, 49);
  const routes = {
    toLockers: routeBetween(c, [entry.x, entry.y], [lockerAisle.x, lockerAisle.y], { wide: 3 }),
    toFootbath: routeBetween(c, [lockerAisle.x, lockerAisle.y], [footbath.x, footbath.y], { wide: 3 }),
    toDeck: routeBetween(c, [footbath.x, footbath.y], [deckEast.x, deckEast.y], { wide: 3 }),
    toShallow: routeBetween(c, [deckEast.x, deckEast.y], [shallow.x, shallow.y], { wide: 3 }),
    toSouth: routeBetween(c, [deckEast.x, deckEast.y], [deckSouth.x, deckSouth.y], { wide: 3 }),
    toEdge: routeBetween(c, [deckSouth.x, deckSouth.y], [poolEdge.x, poolEdge.y], { wide: 3 }),
    toGallery: routeBetween(c, [deckEast.x, deckEast.y], [gallery.x, gallery.y], { wide: 3 }),
    toTower: routeBetween(c, [gallery.x, gallery.y], [towerFoot.x, towerFoot.y], { wide: 3 }),
    toKiddie: routeBetween(c, [deckSouth.x, deckSouth.y], [kiddie.x, kiddie.y], { wide: 3 }),
    toPump: routeBetween(c, [deckSouth.x, deckSouth.y], [pumpDoor.x, pumpDoor.y], { wide: 2 }),
    inPump: routeBetween(c, [pumpDoor.x, pumpDoor.y], [pumpRoom.x, pumpRoom.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, lockerAisle, footbath, deckEast, deckSouth, poolEdge, shallow, gallery, towerFoot, kiddie, pumpDoor, pumpRoom]);

  // ================================================================ the rest
  const repair = c.ensureConnected(() => "wVoid");
  const deco = (name, x, y) => c.deco(name, x, y);
  // old tile: cracks and stains along the deck, rust at the ladder and the rails, damp patches
  for (const [x, y] of [[7, 19], [8, 26], [43, 14], [44, 34], [14, 36], [22, 38], [34, 36], [5, 44], [46, 20], [30, 13], [12, 9], [40, 9], [24, 44], [45, 42]]) deco("crack", x, y);
  for (const [x, y] of [[10, 13], [6, 15], [26, 36], [8, 40], [31, 41]]) deco("rust", x, y);
  for (const [x, y] of [[8, 22], [14, 35], [20, 14], [36, 35], [43, 24], [28, 34], [44, 18], [13, 34], [5, 28], [33, 14], [42, 36], [46, 30]]) deco("puddleSheen", x, y);
  for (let x = 7; x <= 44; x += 5) { deco("signboardGreen", x, 12); }
  for (const x of [16, 30]) { deco("hazard", x, 35); }
  deco("exitSign", 47, 20); deco("exitSign", 47, 32); deco("exitSign", 58, 25);
  for (const [x, y] of [[8, 34], [20, 34], [34, 34]]) deco("stripe", x, y);
  for (const [x, y] of [[10, 35], [24, 12], [14, 14], [38, 13]]) deco("newspaper", x, y);
  for (const [x, y] of [[44, 37], [44, 43], [42, 40]]) deco("cushion", x, y);
  // changing room: wet floor patches, a stray towel as a sack, signs
  for (const [x, y] of [[51, 15], [54, 38], [50, 12], [55, 33], [52, 20]]) deco("puddleSheen", x, y);
  for (const [x, y] of [[51, 11], [55, 40]]) deco("sack", x, y);
  for (const y of [14, 38]) { deco("signboard", 51, y); deco("signboard", 54, y); }
  deco("exitSign", 49, 9); deco("poster", 62, 20); deco("posterBlue", 64, 20); deco("newspaper", 61, 24); deco("signboardGreen", 66, 27);
  deco("camera", 60, 18); deco("camera", 57, 8);
  // pump room
  for (const [x, y] of [[7, 47], [13, 47], [16, 49], [10, 50], [19, 50]]) deco(["pipe", "valve", "gauge", "cableBundle", "oilStain"][x % 5], x, y);
  deco("hazard", 5, 49); deco("rust", 18, 49);
  // the vestibule
  for (const [x, y] of [[61, 31], [66, 20], [63, 29], [60, 24]]) deco("newspaper", x, y);

  // ================================================================ lights: the pool is the light
  c.light(25.5, 24.5, 16, "#5ae8e6", 0.52);
  c.light(14.5, 24.5, 9, "#2eb8d8", 0.4); c.light(35.5, 24.5, 9, "#8cf2f0", 0.4);
  for (const x of [12, 22, 32, 42]) c.light(x + 0.5, 12.5, 7, "#dff8ff", 0.34);                       // the gallery's skylight bars
  for (const x of [10, 24, 38]) c.light(x + 0.5, 40.5, 7, "#d0f0f8", 0.3);                            // the south deck
  c.light(38.5, 29, 6, "#b8f6f4", 0.4);
  c.light(37.5, 41.5, 6, "#aef0f0", 0.38);                                                            // the toddlers' pool
  c.light(49.5, 26.5, 7, "#9af0f0", 0.46);                                                            // the footbath
  for (const y of [14, 38]) c.light(53.5, y + 0.5, 6, "#cfe0e8", 0.22);                               // the changing room is dim
  c.light(63.5, 25.5, 8, "#9ab4e8", 0.32);                                                            // the vestibule
  c.light(11.5, 48.5, 9, "#ffb070", 0.4, { flicker: 0.1 });                                          // the pump room: the only warm light, and it hums
  c.light(7.5, 13, 6, "#e8fcff", 0.4);                                                                // the tower

  const scene = makeScene({
    id: "fm28-07-still-water",
    name: "古い公営プール — 動かない水",
    description: "A teal glow rising from still water, white lane floats, cracked blue tile, a gallery of empty benches and one warm, humming pump room.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#3a7a8a", secondary: "#8adcdc", accent: "#aef6f4", emissive: "#d8fcff", surface: "#d0f0f4", light: "#e8fcff" },
    ambientColor: "#a8d0d8",
    ambientIntensity: 0.44,
    fog: { mode: "layered-noise", color: "#d0f0f4", opacity: 0.07, speed: 0.025, scale: 3 },
    grading: [{ type: "color-tint", color: "#a8f0f0", strength: 0.08 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.1, blur: 1.1 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "reveal", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "古い公営プール。東の暗い受付と同じ青いロッカーが並ぶ更衣室を抜け、足洗い場を渡ると壁が開け、高い天井のホールに青緑の光を放つ二十五メートルの水面が現れる。六本のコースロープ、深い側の飛び込み台、空のベンチが並ぶ観覧席。デッキはプールを一周でき、浅い側は歩いて水に入れる。タイルはひび割れ、剥がれ、補修され、南西の扉の奥ではポンプ室だけが唸っている。",
    primaryLandmark: { description: "青緑に光るまま動かない二十五メートルのプール：六本のコースロープ、深い側の飛び込み台、歩いて入れる浅い側、観覧席の空のベンチ", cells: [[10, 16], [41, 33]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "東の受付（開始地点）" },
      primaryLandmarkAccess: { ...deckEast, passableRequired: true, note: "足洗い場を出たデッキの東端、プールの水面を正面に望む" },
      exits: [],
      secondaryLandmarks: [{ id: "locker-aisle", ...lockerAisle, note: "同じ青いロッカーが並ぶ更衣室の通路" }, { id: "footbath", ...footbath, note: "更衣室とプール室の間の足洗い場" }, { id: "south-deck", ...deckSouth, note: "南のデッキ、スライダーの下" }, { id: "pool-edge", ...poolEdge, note: "コースロープの先、水面の縁" }, { id: "shallow-end", ...shallow, note: "歩いて入れる浅い側" }, { id: "gallery", ...gallery, note: "空のベンチが並ぶ観覧席" }, { id: "diving-tower", ...towerFoot, note: "深い側の飛び込み台の足元" }, { id: "toddler-pool", ...kiddie, note: "幼児用プール" }, { id: "pump-room", ...pumpRoom, note: "唸り続けるポンプ室" }],
      activityZones: [{ id: "pool-deck", ...deckEast }],
      quietZones: [{ id: "pump-room-quiet", ...pumpRoom }]
    },
    requiredConnections: [["entry", "locker-aisle"], ["locker-aisle", "footbath"], ["footbath", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "shallow-end"], ["primaryLandmarkAccess", "south-deck"], ["south-deck", "pool-edge"], ["primaryLandmarkAccess", "gallery"], ["gallery", "diving-tower"], ["south-deck", "toddler-pool"], ["south-deck", "pump-room"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-lockers", from: "entry", to: "locker-aisle", waypoints: routes.toLockers, purpose: "受付から更衣室へ" }),
      protectedRoute(c, { id: "lockers-to-footbath", from: "locker-aisle", to: "footbath", waypoints: routes.toFootbath, purpose: "更衣室から足洗い場へ" }),
      protectedRoute(c, { id: "footbath-to-deck", from: "footbath", to: "primaryLandmarkAccess", waypoints: routes.toDeck, purpose: "足洗い場を渡ってプール室へ（壁が開く）" }),
      protectedRoute(c, { id: "deck-to-shallow", from: "primaryLandmarkAccess", to: "shallow-end", waypoints: routes.toShallow, purpose: "浅い側へ" }),
      protectedRoute(c, { id: "deck-to-south", from: "primaryLandmarkAccess", to: "south-deck", waypoints: routes.toSouth, purpose: "南のデッキへ" }),
      protectedRoute(c, { id: "south-to-edge", from: "south-deck", to: "pool-edge", waypoints: routes.toEdge, purpose: "水面の縁へ" }),
      protectedRoute(c, { id: "deck-to-gallery", from: "primaryLandmarkAccess", to: "gallery", waypoints: routes.toGallery, purpose: "観覧席へ" }),
      protectedRoute(c, { id: "gallery-to-tower", from: "gallery", to: "diving-tower", waypoints: routes.toTower, purpose: "飛び込み台へ" }),
      protectedRoute(c, { id: "south-to-toddler", from: "south-deck", to: "toddler-pool", waypoints: routes.toKiddie, purpose: "幼児用プールへ" }),
      protectedRoute(c, { id: "south-to-pump", from: "south-deck", to: "pump-room", waypoints: [...routes.toPump, ...routes.inPump.slice(1)], purpose: "ポンプ室の扉へ、そして中へ", narrowIntent: "ポンプ室の扉と通路" })
    ],
    visualSelfQa: SELF_QA["fm28-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-07");
  return { c, scene, review, repair, routes, entry };
}

export function poolSource() {
  const { c, scene, review, entry } = designPool();
  return toSource(c, {
    canonicalId: "FM28-07",
    id: "fm28-07",
    name: "古い公営プール",
    description: "青緑の光を放つまま動かない二十五メートルのプール。ひび割れた青いタイル、空のベンチ、唸り続けるポンプ室。",
    tags: ["fixed-map-200", "fm-28", "liminal", "pool", "tile", "water", "reveal"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
