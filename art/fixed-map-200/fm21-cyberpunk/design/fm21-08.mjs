// FM21-08 データセンター — rows of machines that hold everyone's names.
//
// The cold heart of the megacorporation. The player enters at the loading dock at the south end and
// walks up a seven-cell main aisle whose floor is a stream of packets, between two halls: on the west,
// the server hall — columns of racks in blue-white light, back to back, with cold aisles four cells
// wide and a cross aisle cut through them; on the east, the cooling plant — tanks, pipes and coolant
// channels in amber and steam. At the far end the aisle climbs to a circular vault: a ring of glowing
// partition walls around the Primary Landmark, the Mainframe, a three-by-three core that is the
// brightest thing for fifty cells, with memory stacks standing round it like a congregation. A UPS
// room fills the north-west corner and a control room with a window wall the north-east.
// Layered + Corridor + Symmetry (a grid of aisles about one axis); cold, ordered and quiet.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tower, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 79, H = 68;
const CX = 39;
const VY = 14;                      // vault centre row

export function designDataCenter() {
  const c = new Canvas({ width: W, height: H, seed: 2108 });
  const K = cyberKit(c);
  const T = palette(K);
  const vault = (x, y, r) => Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - (VY + 0.5)) <= r;

  // ================================================================ terrain
  c.fillAll(T.metalWallDark);
  c.rect(1, 1, W - 2, H - 2, T.metalWallDark);
  // ---- the halls: a dark steel floor with a cool seam grid
  c.rect(4, 4, W - 5, 63, T.metalDark);
  c.paint((x, y) => x >= 4 && x <= W - 5 && y >= 4 && y <= 63 && (x % 6 === 0 || y % 6 === 0), K.cf("cable-tray", "dark"));
  // the vault wall: one wall-thick ring of partition glass; the room inside
  c.rect(CX - 24, 2, CX + 24, 24, T.faceDark);
  c.paint((x, y) => vault(x, y, 11.2), K.cw("hologram-partition", "cyan"));
  c.paint((x, y) => vault(x, y, 9.8), K.cf("logic-gate-matrix", "cyan"));
  c.paint((x, y) => vault(x, y, 5.4), K.cf("circuit-grid", "white"));
  c.paint((x, y) => vault(x, y, 3.2), K.cf("portal-matrix", "cyan"));
  // the vault gates: south (the aisle), west and east (to the UPS room and the control room)
  for (const o of [-1, 0, 1]) {
    for (let d = 7; d <= 13; d++) c.set(CX + o, VY + d, K.cf("packet-lane", "cyan"));
    for (let d = 7; d <= 16; d++) { c.set(CX - d, VY + o, K.cf("logic-gate-matrix", "cyan")); c.set(CX + d, VY + o, K.cf("logic-gate-matrix", "cyan")); }
  }
  // ---- the UPS room (north-west) and the control room (north-east), each a walled room with one door onto the vault court
  c.rect(7, 5, 24, 22, T.metalDark);
  c.rect(7, 5, 24, 5, K.cw("utility-pipe-wall", "hazard")); c.rect(7, 22, 24, 22, K.cw("utility-pipe-wall", "hazard"));
  for (let y = 5; y <= 22; y++) { c.set(7, y, K.cw("utility-pipe-wall", "hazard")); c.set(24, y, K.cw("utility-pipe-wall", "hazard")); }
  c.rect(8, 6, 23, 21, K.cf("containment-pad", "hazard"));
  for (let y = 13; y <= 15; y++) c.set(24, y, K.cf("containment-pad", "hazard"));
  c.rect(54, 5, 71, 22, T.metalDark);
  for (let x = 54; x <= 71; x++) { c.set(x, 5, K.cw("scanline-barrier", "cyan")); c.set(x, 22, K.cw("scanline-barrier", "cyan")); }
  for (let y = 5; y <= 22; y++) { c.set(54, y, K.cw("scanline-barrier", "cyan")); c.set(71, y, K.cw("scanline-barrier", "cyan")); }
  c.rect(55, 6, 70, 21, K.cf("laboratory-tile", "chrome"));
  for (let y = 13; y <= 15; y++) c.set(54, y, K.cf("laboratory-tile", "chrome"));
  // ---- the main aisle: seven cells of packet stream, a hall of racks either side
  c.rect(CX - 3, 24, CX + 3, 62, K.cf("circuit-grid", "cyan"));
  c.rect(CX - 1, 24, CX + 1, 62, K.cf("packet-lane", "cyan"));
  // ---- west hall: server columns (rack areas get no special floor; aisles are cold, lit)
  c.rect(5, 26, 33, 55, T.metalDark);
  for (const x of [11, 19, 27]) for (let y = 26; y <= 55; y++) c.set(x, y, K.cf("data-stream", "cyan"));      // the cold aisle centre lines
  c.rect(5, 40, 33, 42, K.cf("cable-tray", "cyan"));                                                    // the cross aisle
  // ---- east hall: the cooling plant
  c.rect(45, 26, 73, 55, T.metalDark);
  for (const y of [30, 36, 46, 52]) c.rect(45, y, 73, y, K.cf("coolant-channel", "cyan"));
  c.paint((x, y) => x >= 45 && x <= 73 && y >= 26 && y <= 55 && (x - 45) % 7 === 3 && y % 2 === 0, K.cf("drainage-mesh", "dark"));
  // big cooling fans: discs of hydraulic plate with spokes
  for (const [fx, fy] of [[53, 34], [65, 34], [53, 49], [65, 49]]) {
    c.paint((x, y) => Math.hypot(x + 0.5 - fx - 0.5, y + 0.5 - fy - 0.5) <= 3.6, K.cf("hydraulic-plate", "steel"));
    c.paint((x, y) => Math.hypot(x + 0.5 - fx - 0.5, y + 0.5 - fy - 0.5) <= 1.4, K.cf("turbine-grid", "hazard"));
  }
  // ---- the cross passages between the halls and the aisle (open doorways at y 40..42 on both sides)
  c.rect(34, 40, 36, 42, K.cf("circuit-grid", "cyan")); c.rect(42, 40, 44, 42, K.cf("circuit-grid", "cyan"));
  // ---- the dock (south): a loading door and a security cage
  c.rect(CX - 6, 56, CX + 6, 63, T.metalDark);
  c.rect(CX - 6, 63, CX + 6, 63, K.cf("hangar-guideline", "hazard"));
  for (const x of [CX - 7, CX + 7]) for (let y = 56; y <= 63; y++) c.set(x, y, K.cw("bulkhead-panel", "steel"));
  for (let x = CX - 6; x <= CX + 6; x++) c.set(x, 64, T[x % 2 ? "neonCyan" : "neonWhite"]);
  // wall decoration: server-array faces along the hall walls
  for (let x = 5; x <= 33; x++) { c.set(x, 25, K.cw("server-array", "cyan")); c.set(x, 56, K.cw("server-array", "cyan")); }
  for (let x = 45; x <= 73; x++) { c.set(x, 25, K.cw("utility-pipe-wall", "steel")); c.set(x, 56, K.cw("utility-pipe-wall", "steel")); }
  c.seal(T.metalWallDark);

  // ================================================================ anchors & routes
  const entry = { x: CX, y: 61 };
  const dock = near(c, CX, 57), cross = near(c, CX, 41), vaultGate = near(c, CX, VY + 9), access = near(c, CX, VY + 7), ups = near(c, 15, 14), control = near(c, 62, 14), servers = near(c, 22, 33), cooling = near(c, 59, 41), exit = near(c, CX, VY + 12);
  const routes = {
    toCross: routeBetween(c, [entry.x, entry.y], [cross.x, cross.y], { wide: 4 }),
    toVault: routeBetween(c, [cross.x, cross.y], [access.x, access.y], { wide: 4 }),
    toUps: routeBetween(c, [access.x, access.y], [ups.x, ups.y], { wide: 3 }),
    toControl: routeBetween(c, [access.x, access.y], [control.x, control.y], { wide: 3 }),
    toServers: routeBetween(c, [cross.x, cross.y], [servers.x, servers.y], { wide: 3 }),
    toCooling: routeBetween(c, [cross.x, cross.y], [cooling.x, cooling.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, dock, cross, access, ups, control, servers, cooling].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // the Mainframe: a 3x3 reactor core ringed by memory stacks and logic cores
  placeAll(c, [[o("reactor-core", "cyan"), CX - 1, VY - 1]]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; placeAll(c, [[o("memory-stack", i % 2 ? "cyan" : "white"), Math.round(CX + 0.5 + Math.cos(a) * 5.4 - 0.5), Math.round(VY + 0.5 + Math.sin(a) * 5.4 - 0.5)]]); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; placeAll(c, [[o("logic-core", "cyan"), Math.round(CX + 0.5 + Math.cos(a) * 8 - 0.5), Math.round(VY + 0.5 + Math.sin(a) * 8 - 0.5)]]); }
  for (const [dx, dy] of [[-7, 0], [7, 0]]) placeAll(c, [[o("data-pillar", "white"), CX + dx, VY + dy - 3], [o("data-pillar", "white"), CX + dx, VY + dy + 3]]);
  // west hall: back-to-back rack columns with 4-cell cold aisles, split by the cross aisle
  const rackColumns = [[6, 9], [14, 17], [22, 25], [30, 33]];
  for (const [x0, x1] of rackColumns) for (const [y0, y1] of [[26, 39], [43, 55]]) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x += 2) {
    const fault = hash2(x, y, 5) > 0.965, scheme = fault ? "red" : (hash2(x, y, 6) > 0.9 ? "amber" : "cyan");
    c.put(o("server-rack", scheme), x, y, { removable: true });
  }
  // east hall: tanks, pumps and pipes between the coolant channels
  for (const [x, y] of [[47, 28], [51, 28], [57, 28], [63, 28], [69, 28], [47, 33], [60, 33], [70, 33], [47, 38], [57, 38], [66, 38], [71, 38], [48, 44], [60, 44], [70, 44], [47, 54], [53, 54], [59, 54], [65, 54], [71, 54]]) placeAll(c, [[o(hash2(x, y, 3) > 0.5 ? "storage-tank" : "pipe-junction", "steel"), x, y]]);
  for (const [x, y] of [[49, 31], [62, 31], [55, 41], [68, 41], [50, 50], [62, 52]]) placeAll(c, [[o(x % 2 ? "valve-station" : "turbine", "steel"), x, y]]);
  for (const [x, y] of [[46, 35], [72, 35], [46, 48], [72, 48]]) placeAll(c, [[o("generator", "hazard"), x, y]]);
  // the UPS room: banks of generators and tanks on hazard-yellow floor
  for (const x of [9, 12, 15, 18, 21]) for (const y of [8, 11, 17, 20]) placeAll(c, [[o(((x + y) % 2) ? "generator" : "storage-tank", "hazard"), x, y]]);
  placeAll(c, [[o("fuel-drum-stack"), 9, 14], [o("fuel-drum-stack"), 22, 14], [o("safety-barricade"), 22, 12], [o("safety-barricade"), 22, 16]]);
  // the control room: consoles facing the vault window, holo tables, a wall of monitors
  for (const x of [58, 61, 64, 67]) placeAll(c, [[o("bulkhead-console", "cyan"), x, 17], [o("navigation-console", "cyan"), x, 9]]);
  placeAll(c, [[o("holo-table", "cyan"), 62, 13], [o("holo-table", "white"), 66, 13], [o("avatar-terminal", "cyan"), 58, 13], [o("office-desk", "chrome"), 69, 19], [o("chair"), 69, 18], [o("office-desk", "chrome"), 57, 19], [o("chair"), 57, 18]]);
  // the main aisle: drone docks and scanners at the dock, signal masts at the cross passages
  placeAll(c, [[o("scanner", "steel"), CX - 4, 58], [o("scanner", "steel"), CX + 4, 58], [o("drone-dock", "steel"), CX - 5, 61], [o("drone-dock", "steel"), CX + 5, 61], [o("cargo-container", "steel"), CX - 5, 56], [o("cargo-container", "steel"), CX + 5, 56], [o("signal-tower", "cyan"), CX - 4, 40], [o("signal-tower", "cyan"), CX + 4, 40], [o("data-pillar", "cyan"), CX - 3, 30], [o("data-pillar", "cyan"), CX + 3, 30], [o("data-pillar", "cyan"), CX - 3, 48], [o("data-pillar", "cyan"), CX + 3, 48]]);
  c.ensureConnected(() => T.metalWallDark);

  const drows = [];
  for (let y = 60; y >= 28; y -= 4) drows.push([D("neon-arrow", "glowCyan", { orientation: 270 }), CX, y]);
  for (let y = 27; y <= 55; y += 4) for (const x of [11, 19, 27]) drows.push([D(y % 8 === 3 ? "node-pulse" : "data-packets", "glowCyan"), x, y]);
  for (const x of [8, 22, 56, 66]) for (const y of [10, 18]) drows.push([D("hazard-symbol"), x, y]);
  for (let i = 0; i < 16; i++) drows.push([D(["floor-cable", "loose-cable", "cable-bundle", "binary-glyph", "circuit-trace"][i % 5], i % 2 ? "cyan" : null), 5 + Math.floor(hash2(i, 1, 91) * 28), 27 + Math.floor(hash2(i, 2, 91) * 28)]);
  for (let i = 0; i < 10; i++) drows.push([D(["steam-vent", "steam-puff", "pressure-gauge", "valve-wheel", "pipe-segment"][i % 5]), 46 + Math.floor(hash2(i, 3, 91) * 27), 27 + Math.floor(hash2(i, 4, 91) * 28)]);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; drows.push([D(i % 3 === 0 ? "scan-beam" : i % 3 === 1 ? "node-pulse" : "latency-ripple", "glowCyan"), Math.round(CX + 0.5 + Math.cos(a) * 7.4 - 0.5), Math.round(VY + 0.5 + Math.sin(a) * 7.4 - 0.5)]); }
  for (const [x, y] of [[58, 16], [61, 16], [64, 16], [67, 16], [58, 10], [61, 10], [64, 10], [67, 10]]) drows.push([D("monitor-screen"), x, y]);
  for (const [x, y] of [[CX - 2, 56], [CX + 2, 56], [CX, 63]]) drows.push([D("warning-stripe"), x, y]);
  drows.push([D("security-camera"), CX - 6, 57], [D("security-camera"), CX + 6, 57], [D("security-camera"), CX - 3, 25], [D("security-camera"), CX + 3, 25]);
  placeDecos(c, drows);

  // ---- lights: a cold, regular rhythm along the aisles, the vault's white flood, amber and red in the plant
  c.light(CX + 0.5, VY + 0.5, 15, "#bff8ff", 0.85); c.light(CX + 0.5, VY + 0.5, 7, "#ffffff", 0.7);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.light(CX + 0.5 + Math.cos(a) * 8.5, VY + 0.5 + Math.sin(a) * 8.5, 4, "#37e6ff", 0.55); }
  for (let y = 28; y <= 62; y += 6) { c.light(CX + 0.5, y + 0.5, 5.5, "#37e6ff", 0.55); }
  for (const x of [8, 16, 24, 32]) for (const y of [28, 34, 46, 52]) c.light(x + 0.5, y + 0.5, 4.4, hash2(x, y, 7) > 0.9 ? "#ff3a4a" : "#37e6ff", 0.45);
  for (const [x, y, color] of [[53, 34, "#ffb02e"], [65, 34, "#ffb02e"], [53, 49, "#ffb02e"], [65, 49, "#ffb02e"]]) c.light(x + 0.5, y + 0.5, 6, color, 0.7);
  for (const x of [48, 60, 70]) { c.light(x + 0.5, 30.5, 4, "#9ae8ff", 0.5); c.light(x + 0.5, 46.5, 4, "#9ae8ff", 0.5); }
  for (const x of [11, 17, 23]) for (const y of [8, 19]) c.light(x + 0.5, y + 0.5, 4.5, "#ffd23a", 0.55, { flicker: 0.05 });
  for (const x of [58, 63, 68]) c.light(x + 0.5, 13.5, 5, "#9ae8ff", 0.7);
  c.light(CX + 0.5, 61, 7, "#ffffff", 0.6); c.light(CX - 4.5, 61, 4, "#ffd23a", 0.7, { flicker: 0.05 }); c.light(CX + 5.5, 61, 4, "#ffd23a", 0.7, { flicker: 0.05 });
  debugDump(c, "fm21-08");

  const scene = makeScene({
    id: "fm21-08-atmosphere", name: "データセンター — 冷たい機械の列",
    description: "Cold blue rows of racks, a packet-stream aisle, an amber cooling plant and a vault whose white core is the brightest thing in the building.",
    palette: { ...BASE_PALETTE, base: "#0a1424", secondary: "#14304a", accent: "#37e6ff", light: "#bff8ff" },
    ambientColor: "#5a8ac0", ambientIntensity: 0.52,
    fog: { mode: "layered-noise", color: "#3a6a9a", opacity: 0.12, speed: 0.03, scale: 2.4 },
    grading: [{ type: "color-tint", color: "#6ab4ff", strength: 0.1 }, { type: "contrast", strength: 0.14 }, { type: "scanlines", strength: 0.12, size: 3 }, { type: "light-bloom", strength: 0.4, blur: 1.6 }, { type: "vignette", strength: 0.32 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["layered", "corridor", "symmetry"], densityClass: "medium",
    themeStatement: "巨大企業のデータセンター。搬入口から七マス幅のパケットの流れの通路を北へ進むと、西にラックが背中合わせに並ぶサーバーホール、東に琥珀色の冷却プラント、北端に白い炉心（メインフレーム）を収めた円形の金庫室がある。北西に無停電電源室、北東に制御室。",
    primaryLandmark: { description: "北端の円形の金庫室に収められたメインフレーム（3×3のシアンの炉心、周りを囲む記憶スタックとロジックコア、ホログラムの仕切りの壁）", cells: [[CX - 11, VY - 11], [CX + 11, VY + 11]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "搬入口の内側（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "金庫室の南の門の内側" },
      exit: { ...exit, passableRequired: true, note: "金庫室の南の門" },
      exits: [],
      secondaryLandmarks: [{ id: "dock", ...dock, note: "搬入口と保安の囲い" }, { id: "crossAisle", ...cross, note: "ホールの横断通路の交点" }, { id: "serverHall", ...servers, note: "西のサーバーホール" }, { id: "coolingPlant", ...cooling, note: "東の冷却プラント" }, { id: "upsRoom", ...ups, note: "北西の無停電電源室" }, { id: "controlRoom", ...control, note: "北東の制御室" }],
      activityZones: [{ id: "mainAisle", ...near(c, CX, 50) }],
      quietZones: [{ id: "coldAisle", ...near(c, 21, 33) }]
    },
    requiredConnections: [["entry", "crossAisle"], ["crossAisle", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "upsRoom"], ["primaryLandmarkAccess", "controlRoom"], ["crossAisle", "serverHall"], ["crossAisle", "coolingPlant"], ["entry", "dock"]],
    protectedRoutes: [
      protectedRoute(c, { id: "dock-to-cross", from: "entry", to: "crossAisle", waypoints: routes.toCross, purpose: "搬入口からメイン通路を北へ、横断通路の交点まで" }),
      protectedRoute(c, { id: "cross-to-vault", from: "crossAisle", to: "primaryLandmarkAccess", waypoints: routes.toVault, purpose: "メイン通路を金庫室の南の門まで" }),
      protectedRoute(c, { id: "vault-to-ups", from: "primaryLandmarkAccess", to: "upsRoom", waypoints: routes.toUps, purpose: "金庫室の庭から北西の電源室へ", narrowIntent: "電源室の扉は三マス幅" }),
      protectedRoute(c, { id: "vault-to-control", from: "primaryLandmarkAccess", to: "controlRoom", waypoints: routes.toControl, purpose: "金庫室の庭から北東の制御室へ", narrowIntent: "制御室の扉は三マス幅" }),
      protectedRoute(c, { id: "cross-to-servers", from: "crossAisle", to: "serverHall", waypoints: routes.toServers, purpose: "横断通路から西のサーバーホールの冷却通路へ", narrowIntent: "ラックの間の通路は四マス幅だが横断は三マス幅" }),
      protectedRoute(c, { id: "cross-to-cooling", from: "crossAisle", to: "coolingPlant", waypoints: routes.toCooling, purpose: "横断通路から東の冷却プラントへ", narrowIntent: "プラントの通路は三マス幅" })
    ],
    visualSelfQa: SELF_QA["fm21-08"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function dataCenterSource() {
  const { c, scene, review, entry } = designDataCenter();
  return toSource(c, {
    canonicalId: "FM21-08", id: "fm21-08", name: "データセンター",
    description: "パケットの流れる通路、サーバーホール、冷却プラント、そして白い炉心を収めた円形の金庫室。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "data-center", "servers", "mainframe"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
