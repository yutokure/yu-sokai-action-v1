// FM21-02 巨大企業本社ロビー — a cold hall built to make a person feel small.
//
// There is almost no colour here; that is the point. The lobby of a megacorporation is white
// stone, chrome and glass in perfect bilateral symmetry, lit by a rigid grid of ceiling lights.
// The only warmth is the company red: a glowing disc high on the north wall, a ring inlaid in the
// floor, the emergency strip around the directors' lift. The player enters at the south doors,
// passes a line of scanner posts, and crosses the atrium toward the Primary Landmark — a glass
// cylinder at the centre of the floor that holds a column of falling light (a data waterfall).
// Beyond it a railing and three stairs divide the atrium from the mezzanine and its elevator
// bank. Window walls east and west look out over the city, a long way down.
// Symmetry + Axis + Layered; the quietest, most orderly map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, lightRow, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 73, H = 60;
const CX = 36;                       // the axis of symmetry
const CY = 32;                       // the cylinder

export function designCorporateLobby() {
  const c = new Canvas({ width: W, height: H, seed: 2102 });
  const K = cyberKit(c);
  const T = palette(K);
  const mirror = x => 2 * CX - x;

  // ================================================================ terrain
  c.fillAll(T.faceGrey);
  // ---- the outside: a window wall and the city a long way below (near-black with tiny lights)
  c.rect(1, 1, W - 2, H - 2, T.voidDeep);
  c.paint((x, y) => (x <= 3 || x >= W - 4 || y <= 2 || y >= H - 3) && hash2(x, y, 3) > 0.93, (x, y) => T[["winCyan", "winMag", "winAmber", "winDim"][Math.floor(hash2(x, y, 4) * 4)]]);
  // ---- the hall: white stone, a black inlay border, grey seams
  c.rect(4, 10, W - 5, 56, T.stoneWhite);
  c.paint((x, y) => x >= 4 && x <= W - 5 && y >= 10 && y <= 56 && (x % 8 === 0 || y % 8 === 2), T.stoneGrey);
  c.rect(4, 10, W - 5, 10, T.stoneBlack); c.rect(4, 56, W - 5, 56, T.stoneBlack);
  // the central axis: a black runner, a pale line down its middle
  c.rect(CX - 3, 10, CX + 3, 56, T.stoneBlack);
  c.rect(CX, 10, CX, 56, T.stoneGrey);
  // ---- the emblem: concentric rings around the cylinder
  const ring = (r0, r1, token) => c.paint((x, y) => { const d = Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - (CY + 0.5)); return d >= r0 && d < r1 && y >= 18 && y <= 55; }, token);
  ring(7, 9, T.stoneBlack); ring(9, 11, T.stoneWhite); ring(11, 12.5, T.stoneBlue); ring(12.5, 13.5, K.cf("neon-grid", "red")); ring(13.5, 16, T.stoneGrey);
  // ---- the mezzanine: a raised black deck along the north, a railing with three stairs
  c.rect(4, 10, W - 5, 16, T.stoneBlack);
  c.rect(5, 11, W - 6, 15, T.stoneGrey);
  for (let x = 5; x <= W - 6; x += 2) c.set(x, 13, T.stoneBlack);                     // seams of the deck
  c.rect(4, 17, W - 5, 17, K.cf("laboratory-tile", "white"));
  for (let x = 4; x <= W - 5; x++) {
    const stair = [17, 18, 19, 35, 36, 37, 53, 54, 55].includes(x - 0) || (x >= 17 && x <= 19) || (x >= 35 && x <= 37) || (x >= 53 && x <= 55);
    if (!stair) c.set(x, 17, K.cw("scanline-barrier", "white"));                       // the railing
    else for (let y = 17; y <= 19; y++) c.set(x, y, K.cf("sterile-seam", "white"));    // the stair
  }
  // ---- the elevator bank on the north wall: eight lift doors, an emergency-red directors' lift between
  c.rect(4, 3, W - 5, 9, T.faceGrey);
  c.rect(4, 3, W - 5, 3, T.faceWhite);
  for (let x = 4; x <= W - 5; x++) c.set(x, 9, T.faceWhite);
  const lifts = [12, 18, 24, 30, 42, 48, 54, 60];
  for (const x of lifts) {
    for (let y = 5; y <= 9; y++) { c.set(x, y, K.cf("sterile-seam", "white")); c.set(x + 1, y, K.cf("sterile-seam", "white")); }
    for (let y = 4; y <= 9; y++) { c.set(x - 1, y, T.faceWhite); c.set(x + 2, y, T.faceWhite); }
    c.set(x, 4, T.neonCyan); c.set(x + 1, 4, T.neonCyan);
  }
  // the directors' lift: a wider alcove with a red frame
  for (let y = 4; y <= 9; y++) { c.set(CX - 2, y, T.neonRed); c.set(CX + 2, y, T.neonRed); }
  for (let y = 5; y <= 9; y++) for (let x = CX - 1; x <= CX + 1; x++) c.set(x, y, K.cf("neon-grid", "red"));
  // the company disc, high on the wall above the lifts: a red sun with a white heart
  c.paint((x, y) => y >= 3 && y <= 8 && Math.hypot(x + 0.5 - (CX + 0.5), (y + 0.5 - 5.5) * 1.25) <= 3.4, T.neonRed);
  c.paint((x, y) => y >= 3 && y <= 8 && Math.hypot(x + 0.5 - (CX + 0.5), (y + 0.5 - 5.5) * 1.25) <= 1.7, T.neonWhite);

  // ---- the window walls east and west: glass, then the dark city
  for (let y = 4; y <= 56; y++) for (const x of [3, W - 4]) c.set(x, y, T[y % 3 === 0 ? "glassBright" : "glass"]);
  for (let x = 3; x <= W - 4; x++) { c.set(x, 57, T.faceWhite); c.set(x, 58, T.faceDark); }
  // ---- the south doors: a glass wall with a seven-cell opening
  for (let x = 4; x <= W - 5; x++) if (x < CX - 3 || x > CX + 3) c.set(x, 57, T[x % 2 ? "glass" : "glassBright"]);
  for (let x = CX - 3; x <= CX + 3; x++) c.set(x, 57, T.stoneBlack);
  for (let x = CX - 4; x <= CX + 4; x++) c.set(x, 58, T.faceDark);
  c.rect(CX - 3, 57, CX + 3, 57, K.cf("laboratory-tile", "chrome"));

  // ---- the cylinder: a glass ring around a column of falling light
  const R_OUT = 6.2, R_IN = 5.2;
  c.paint((x, y) => { const d = Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - (CY + 0.5)); return d <= R_OUT; }, K.cw("hologram-partition", "white"));
  c.paint((x, y) => Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - (CY + 0.5)) <= R_IN, K.cf("hologram-floor", "cyan"));
  c.paint((x, y) => Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - (CY + 0.5)) <= 3.1, K.cf("data-stream", "cyan"));
  // four three-cell gates in the ring: south, north, west, east
  for (const o of [-1, 0, 1]) {
    for (let d = 0; d <= 7; d++) { for (const [dx, dy] of [[o, d], [o, -d], [d, o], [-d, o]]) { const x = CX + dx, y = CY + dy; if (Math.hypot(x - CX, y - CY) <= R_OUT + 0.6 && Math.hypot(x - CX, y - CY) > 3.1) c.set(x, y, K.cf("hologram-floor", "cyan")); } }
  }
  c.disc(CX + 0.5, CY + 0.5, 1.6, K.cf("portal-matrix", "white"));

  // ---- the side rooms: glass-walled meeting rooms, three to a side
  const room = (x0, y0, x1, y1, doorSide, scheme) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.set(x, y, T.glass);
    for (let y = y0 + 1; y <= y1 - 1; y++) for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, y, T.stoneBlue);
    const mid = Math.floor((y0 + y1) / 2);
    if (doorSide === "e") for (let y = mid - 1; y <= mid + 1; y++) c.set(x1, y, T.stoneGrey);
    else for (let y = mid - 1; y <= mid + 1; y++) c.set(x0, y, T.stoneGrey);
    for (let x = x0; x <= x1; x++) { c.set(x, y0, T.glassBright); c.set(x, y1, T.glassBright); }
  };
  for (const [y0, y1] of [[20, 27], [31, 38], [42, 49]]) { room(5, y0, 16, y1, "e"); room(mirror(16), y0, mirror(5), y1, "w"); }
  // ---- wall pillars: 2x2 white columns marching down both sides of the axis
  for (const y of [21, 28, 38, 46]) for (const x of [21, 24]) { /* open floor between rooms and axis: no pillars on the main route */ }
  // 2x2 dark glass columns with a cyan lamp line, marching down both sides of the axis
  for (const y of [20, 25, 38, 43, 50]) for (const x of [21, 49]) { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) c.set(x + dx, y + dy, T.glassDark); c.set(x, y, T.neonCyan); c.set(x + 1, y, T.neonCyan); }

  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: CX, y: 54 };
  const gate = near(c, CX, 45), access = near(c, CX, CY + 7), stair = near(c, CX, 17), lift = near(c, CX, 9);
  const roomW = near(c, 17, 34), roomE = near(c, mirror(17), 34), deskW = near(c, 22, 52);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 4 }),
    toCylinder: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 4 }),
    toStair: routeBetween(c, [access.x, access.y], [stair.x, stair.y], { wide: 3 }),
    toLift: routeBetween(c, [stair.x, stair.y], [lift.x, lift.y], { wide: 3 }),
    toRoomW: routeBetween(c, [gate.x, gate.y], [roomW.x, roomW.y], { wide: 3 }),
    toRoomE: routeBetween(c, [gate.x, gate.y], [roomE.x, roomE.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gate, access, stair, lift, roomW, roomE, deskW].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  const sym = (name, x, y) => [[name, x, y], [name, mirror(x), y]];
  // the scanner line: posts every four cells with three-cell lanes; the axis lanes stay wide open
  for (const x of [10, 14, 18, 22, 26, 30]) placeAll(c, sym(o("scanner", "white"), x, 45));
  for (const x of [12, 16, 20, 24, 28]) placeAll(c, sym(o("forcefield-emitter", "cyan"), x, 45));
  placeAll(c, [...sym(o("drone-dock", "chrome"), 7, 45), ...sym(o("drone-dock", "chrome"), 8, 52)]);
  // reception: two long desks, each with a terminal, and lounge sofas facing the cylinder
  for (const x of [12, 14, 16, 18]) placeAll(c, sym(o("office-desk", "chrome"), x, 51));
  for (const x of [12, 14, 16, 18]) placeAll(c, sym(o("avatar-terminal", "cyan"), x, 50));
  for (const x of [22, 25]) placeAll(c, [...sym(o("sofa"), x, 47), ...sym(o("sofa"), x, 40)]);
  for (const y of [22, 26, 40, 44, 48]) placeAll(c, sym(o("hydroponic-planter"), 19, y));
  // the cylinder: obelisks at the four gates' flanks and a logic core at its heart
  placeAll(c, [[o("logic-core", "cyan"), CX, CY]]);
  for (const [dx, dy] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) placeAll(c, [[o("hologram-obelisk", "white"), CX + dx, CY + dy]]);
  // the mezzanine: lounge chairs and holo tables at the rail, the lifts' call terminals
  for (const x of [8, 14, 22, 28, 44, 50, 58, 64]) placeAll(c, [[o("holo-table", "white"), x, 14]]);
  for (const x of lifts) placeAll(c, [[o("data-pillar", "cyan"), x - 1, 10], [o("data-pillar", "cyan"), x + 2, 10]]);
  placeAll(c, [[o("signal-tower", "red"), CX - 3, 11], [o("signal-tower", "red"), CX + 3, 11]]);
  // the meeting rooms: a long table and chairs in each
  for (const [y0, y1] of [[20, 27], [31, 38], [42, 49]]) {
    const my = Math.floor((y0 + y1) / 2);
    placeAll(c, sym(o("long-table", "chrome"), 9, my));
    placeAll(c, [...sym(o("chair"), 9, my - 1), ...sym(o("chair"), 10, my + 1), ...sym(o("hydroponic-planter"), 6, y0 + 1), ...sym(o("holo-table", "cyan"), 13, my)]);
  }
  // the south doors: planters to either side, a guard post
  placeAll(c, [...sym(o("hydroponic-planter"), 29, 55), ...sym(o("hydroponic-planter"), 27, 55), ...sym(o("filing-cabinet"), 24, 55)]);
  const drows = [];
  // light bars on the floor at the doors and the rail, wayfinding arrows on the axis
  for (const y of [51, 47, 41]) drows.push([D("neon-arrow", "glowCyan", { orientation: 270 }), CX, y]);
  for (const x of [CX - 2, CX + 2]) for (const y of [49, 43, 38]) drows.push([D("floor-guidance", "cyan"), x, y]);
  // the cylinder: scan beams across the floor around it
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; drows.push([D(i % 2 ? "scan-beam" : "node-pulse", "cyan"), Math.round(CX + 0.5 + Math.cos(a) * 8.4), Math.round(CY + 0.5 + Math.sin(a) * 8.4)]); }
  // reception and rooms: monitors, data sheets, a company crest of floor lights
  for (const x of [12, 14, 16, 18]) { drows.push([D("monitor-screen"), x, 49], [D("monitor-screen"), mirror(x), 49], [D("data-sheet"), x, 52], [D("data-sheet"), mirror(x), 52]); }
  for (const [y0, y1] of [[20, 27], [31, 38], [42, 49]]) { const my = Math.floor((y0 + y1) / 2); drows.push([D("holo-screen", "cyan"), 7, my], [D("holo-screen", "cyan"), mirror(7), my], [D("data-sheet"), 10, my], [D("data-sheet"), mirror(10), my]); }
  // the mezzanine: security cameras on the rail, hazard-free warning strips at the stairs
  for (const x of [8, 26, 46, 64]) drows.push([D("security-camera"), x, 16]);
  for (const x of [18, 36, 54]) drows.push([D("warning-stripe"), x, 20]);
  placeDecos(c, drows);

  // ---- lights: a rigid grid of ceiling lights (cold, even), the company red, the cylinder's cyan
  for (let y = 14; y <= 54; y += 8) for (let x = 8; x <= 64; x += 8) c.light(x + 0.5, y + 0.5, 6.5, "#cfe6ff", 0.38);
  c.light(CX + 0.5, 6, 8, "#ff2a3a", 0.85); c.light(CX + 0.5, 9.5, 5, "#ff2a3a", 0.8);
  for (const x of lifts) c.light(x + 1, 8, 3.5, "#9ae8ff", 0.5);
  c.light(CX + 0.5, CY + 0.5, 10, "#37e6ff", 0.8); c.light(CX + 0.5, CY + 0.5, 5, "#ffffff", 0.6);
  for (const y of [22, 33, 44]) { c.light(10.5, y, 6, "#bfe0ff", 0.4); c.light(mirror(10) + 0.5, y, 6, "#bfe0ff", 0.4); }
  for (let y = 8; y <= 54; y += 11) { c.light(2, y, 7, "#ff5ca8", 0.35); c.light(W - 2, y + 4, 7, "#37e6ff", 0.35); }
  c.light(CX + 0.5, 56, 7, "#9ae8ff", 0.55);
  debugDump(c, "fm21-02");

  const scene = makeScene({
    id: "fm21-02-atmosphere", name: "巨大企業本社ロビー — 冷たい光",
    description: "A cold white hall lit on a rigid grid, the company red glowing high on the wall, a column of light in a glass cylinder and the dark city far below the window walls.",
    palette: { ...BASE_PALETTE, base: "#9aa6c4", secondary: "#c4d0e6", line: "#6a7aa8", accent: "#ff2a3a", emissive: "#ffffff", surface: "#dde4f4", trim: "#98a6c8" },
    ambientColor: "#c0d4f8", ambientIntensity: 0.74,
    grading: [{ type: "color-tint", color: "#9ac8ff", strength: 0.08 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.3, blur: 1.4 }, { type: "vignette", strength: 0.22 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["symmetry", "axis", "layered"], densityClass: "low",
    themeStatement: "白い石とクロームとガラスの巨大なロビーが完全な左右対称で広がり、規則正しい天井灯の格子が空間の冷たさを強調する。企業の赤は北壁の円盤、床の輪、重役用エレベーターの縁にだけ使われ、中央には光の柱を湛えたガラスの円筒が立つ。",
    primaryLandmark: { description: "ロビー中央のガラスの円筒（ホログラムの仕切り壁に囲まれ、データの光の柱とロジックコアを収めた円形の吹き抜け。床の同心円の紋章の中心）", cells: [[CX - 6, CY - 6], [CX + 6, CY + 6]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の正面扉の内側（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "円筒の南の門の前" },
      exit: { ...lift, passableRequired: true, note: "中二階の奥、重役用エレベーター" },
      exits: [],
      secondaryLandmarks: [{ id: "scannerLine", ...gate, note: "保安検査のスキャナーの列" }, { id: "mezzanineStair", ...stair, note: "中二階への中央の階段" }, { id: "meetingRoomWest", ...roomW, note: "西の会議室" }, { id: "meetingRoomEast", ...roomE, note: "東の会議室" }],
      activityZones: [{ id: "atrium", ...near(c, CX, 42) }],
      quietZones: [{ id: "receptionWest", ...deskW }]
    },
    requiredConnections: [["entry", "scannerLine"], ["scannerLine", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "mezzanineStair"], ["mezzanineStair", "exit"], ["scannerLine", "meetingRoomWest"], ["scannerLine", "meetingRoomEast"]],
    protectedRoutes: [
      protectedRoute(c, { id: "doors-to-scanners", from: "entry", to: "scannerLine", waypoints: routes.toGate, purpose: "正面扉からスキャナーの列へ" }),
      protectedRoute(c, { id: "scanners-to-cylinder", from: "scannerLine", to: "primaryLandmarkAccess", waypoints: routes.toCylinder, purpose: "スキャナーの列から円筒の門へ" }),
      protectedRoute(c, { id: "cylinder-to-stair", from: "primaryLandmarkAccess", to: "mezzanineStair", waypoints: routes.toStair, purpose: "円筒から中央の階段へ" }),
      protectedRoute(c, { id: "stair-to-lift", from: "mezzanineStair", to: "exit", waypoints: routes.toLift, purpose: "中二階から重役用エレベーターへ" }),
      protectedRoute(c, { id: "to-west-room", from: "scannerLine", to: "meetingRoomWest", waypoints: routes.toRoomW, purpose: "西の会議室へ", narrowIntent: "会議室の扉は三マス幅" }),
      protectedRoute(c, { id: "to-east-room", from: "scannerLine", to: "meetingRoomEast", waypoints: routes.toRoomE, purpose: "東の会議室へ", narrowIntent: "会議室の扉は三マス幅" })
    ],
    visualSelfQa: SELF_QA["fm21-02"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function corporateLobbySource() {
  const { c, scene, review, entry } = designCorporateLobby();
  return toSource(c, {
    canonicalId: "FM21-02", id: "fm21-02", name: "巨大企業本社ロビー",
    description: "白い石とガラスの左右対称の巨大ロビー。規則正しい天井灯、企業の赤、中央に光の柱を収めたガラスの円筒。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "corporate", "lobby", "symmetry"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
