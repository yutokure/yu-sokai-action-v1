// FM21-01 ネオン繁華街 — a night avenue that climbs toward a stepped tower of neon.
//
// The player starts at the south end of a fourteen-cell avenue. Both sides are canyon walls of
// lit windows and blade signs; the avenue is a chain of three landmarks — an entrance arch, a
// scramble crossing with a hologram obelisk, and at the far (north) end the Primary Landmark:
// a stepped neon tower, every tier lit in another colour, its crown a signal mast. West of the
// avenue a three-cell ramen alley folds into the block, east of it a pachinko palace and an
// advertising tower fill the frontage. Axis + Hub + Landmark Chain; the densest map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowPlace, rowDeco, lightRow, tower, sign, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 64;
const AX0 = 37, AX1 = 50;                 // the avenue (14 cells)
const CX = 43;                            // its centre line

export function designNeonAvenue() {
  const c = new Canvas({ width: W, height: H, seed: 2101 });
  const K = cyberKit(c);
  const T = palette(K);

  // ================================================================ terrain
  // The city is solid; streets, plazas and alleys are carved out of it.
  c.fillAll(T.roof);
  const ground = (x0, y0, x1, y1, token = T.walk) => c.rect(x0, y0, x1, y1, token);
  // sidewalks first, then roads on top of them
  ground(AX0 - 3, 2, AX1 + 3, H - 3);                       // the avenue and both sidewalks
  ground(2, 46, W - 3, 51);                                 // street A with its sidewalks
  ground(2, 15, W - 3, 20);                                 // street B with its sidewalks
  ground(14, 21, 16, 61, T.walkCyan);                       // the ramen alley (3 cells)
  ground(22, 20, 65, 25, T.walkDark);                       // the forecourt of the tower
  ground(22, 26, 65, 38);                                   // the scramble plaza
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x, y, 5, 2) > 0.62, T.walkDark);
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x + 30, y, 4, 2) > 0.74, T.walkLight);
  c.rect(AX0, 2, AX1, H - 3, T.road);                       // the avenue road
  c.rect(2, 47, W - 3, 50, T.road);                         // street A road
  c.rect(2, 16, W - 3, 19, T.road);                         // street B road
  // lane marking: a dashed centre line and edge lines
  for (let y = 3; y <= H - 4; y += 3) { c.set(CX, y, T.roadMarkY); c.set(CX + 1, y, T.roadMarkY); }
  for (let y = 3; y <= H - 4; y++) if (y % 2) { c.set(AX0, y, T.roadMark); c.set(AX1, y, T.roadMark); }
  // road colour follows the neon: warm pools in front of the pachinko palace, cool in front of the ramen alley
  c.paint((x, y) => x >= AX0 && x <= AX1 && y >= 38 && y <= 46 && c.noise(x + 5, y, 4, 2) > 0.55, T.roadWarm);
  c.paint((x, y) => x >= AX0 && x <= AX1 && y >= 52 && y <= H - 3 && c.noise(x, y + 9, 5, 2) > 0.58, T.roadCool);

  // ---- the scramble crossing (hub)
  c.rect(AX0, 26, AX1, 38, T.road);
  for (let x = AX0; x <= AX1; x++) for (const y of [27, 29, 35, 37]) c.set(x, y, T.roadMark);
  for (let y = 28; y <= 36; y++) for (const x of [AX0 + 1, AX0 + 3, AX1 - 3, AX1 - 1]) c.set(x, y, T.roadMark);
  for (let i = 0; i < 8; i++) { c.set(CX - 3 + i, 29 + i, T.roadMark); c.set(CX + 4 - i, 29 + i, T.roadMark); }
  c.disc(CX + 0.5, 32.5, 3, K.cf("neon-grid", "cyan"));
  c.disc(CX + 0.5, 32.5, 1.6, K.cf("hologram-floor", "magenta"));
  // west wing: a cool food-cart court; east wing: a warm stage in front of the screens
  c.rect(22, 28, 33, 36, T.walkCyan);
  c.paint((x, y) => x >= 22 && x <= 33 && y >= 28 && y <= 36 && c.noise(x, y, 3, 2) > 0.55, T.walk);
  c.rect(54, 28, 63, 36, K.cf("neon-grid", "magenta"));
  c.rect(55, 29, 62, 35, K.cf("circuit-grid", "violet"));

  // ---- the forecourt of the tower
  c.rect(AX0, 20, AX1, 25, K.cf("neon-grid", "cyan"));
  c.rect(AX0 + 2, 21, AX1 - 2, 24, K.cf("circuit-grid", "cyan"));
  for (let y = 20; y <= 25; y++) { c.set(AX0 + 1, y, K.cf("data-stream", "magenta")); c.set(AX1 - 1, y, K.cf("data-stream", "magenta")); }

  // ================================================================ buildings
  const doors = [];
  const build = (x0, y0, x1, y1, face, seed, opts = {}) => {
    const t = tower(c, T, { x0, y0, x1, y1, face, seed, lit: 0.5 + hash2(x0, y0, seed) * 0.3, windows: opts.windows || ["winAmber", "winWarm", "winCyan", "winMag"], roof: opts.roof || ["roof", "roofB"], wall: opts.wall || "face" });
    // a shopfront: a lit sign band along the bottom row and a dark door
    const colors = opts.colors || ["neonMag", "neonCyan", "neonAmber", "neonGreen", "neonViolet", "neonRed"];
    const bandColor = colors[Math.floor(hash2(x0 + 3, y1, seed) * colors.length)];
    for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, y1, T[bandColor]);
    const doorX = x0 + 1 + Math.floor(hash2(x0, y1, seed + 3) * Math.max(1, x1 - x0 - 2));
    c.set(doorX, y1, T.glassDark);
    doors.push([doorX, y1, bandColor]);
    return t;
  };
  const west = [
    [2, 2, 10, 14, 6, 11], [11, 2, 21, 13, 4, 12],
    [2, 21, 13, 25, 4, 14], [17, 21, 21, 25, 4, 15],
    [2, 26, 13, 38, 7, 16], [17, 26, 21, 38, 6, 17],
    [2, 39, 13, 45, 5, 18], [17, 39, 33, 45, 6, 19],
    [2, 52, 13, 61, 7, 20], [17, 52, 33, 61, 7, 21]
  ];
  const east = [
    [66, 2, 74, 14, 8, 32], [75, 2, 85, 12, 4, 33],
    [66, 21, 85, 25, 4, 34],
    [66, 26, 85, 38, 9, 35],
    [54, 39, 85, 45, 6, 36],
    [54, 52, 66, 61, 6, 38], [68, 52, 85, 61, 7, 39]
  ];
  for (const b of west) build(...b);
  for (const b of east) build(...b);
  // blade signs down the avenue: vertical neon strips on the facing walls
  const blades = ["neonMag", "neonCyan", "neonAmber", "neonGreen", "neonViolet", "neonRed", "neonPink"];
  const bladeLights = [];
  for (const x of [AX0 - 4, AX1 + 4]) {
    for (let y = 4; y <= H - 4; y += 5) {
      const color = blades[Math.floor(hash2(x, y, 5) * blades.length)];
      for (let k = 0; k < 3; k++) if (c.isWall(c.get(x, y + k) || "")) c.set(x, y + k, T[color]);
      bladeLights.push([x, y + 1, color]);
    }
  }

  // ================================================================ the Primary Landmark
  // a stepped tower of neon: five dark tiers, each edged in its own colour and set with a row of
  // small windows, around a shaft of four lit screens; the whole north end of the avenue
  c.rect(22, 2, 65, 14, T.faceDark);
  const tiers = [
    { y0: 12, y1: 14, x0: 22, x1: 65, color: "neonViolet", body: "faceDark" },
    { y0: 9, y1: 11, x0: 28, x1: 59, color: "neonMag", body: "faceDark" },
    { y0: 6, y1: 8, x0: 33, x1: 54, color: "neonCyan", body: "faceDark" },
    { y0: 4, y1: 5, x0: 37, x1: 50, color: "neonAmber", body: "faceDark" },
    { y0: 2, y1: 3, x0: 40, x1: 47, color: "neonGreen", body: "faceDark" }
  ];
  for (const t of tiers) {
    for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) c.set(x, y, T[t.body]);
    for (let x = t.x0 + 1; x <= t.x1 - 1; x += 3) c.set(x, t.y0 + (t.y1 - t.y0 >= 2 ? 1 : 0), T[hash2(x, t.y0, 4) < 0.8 ? "winCyan" : "winDim"]);
    for (let x = t.x0; x <= t.x1; x++) c.set(x, t.y1, T[t.color]);
    for (let y = t.y0; y <= t.y1; y++) { c.set(t.x0, y, T[t.color]); c.set(t.x1, y, T[t.color]); }
  }
  // the central shaft: four screens in neon frames, stacked up the face
  const screens = [["glitch-wall", "magenta", "neonMag"], ["code-rain-wall", "cyan", "neonCyan"], ["firewall-grid", "amber", "neonAmber"], ["data-wall", "violet", "neonViolet"]];
  for (let x = 40; x <= 47; x++) { c.set(x, 2, T.neonWhite); }
  screens.forEach(([asset, scheme, frame], i) => {
    const y0 = 3 + i * 3;
    for (let x = 40; x <= 47; x++) for (let y = y0; y <= y0 + 2; y++) c.set(x, y, T[frame]);
    for (let x = 41; x <= 46; x++) for (let y = y0; y <= y0 + 1; y++) c.set(x, y, K.cw(asset, scheme));
  });
  c.rect(41, 14, 46, 15, K.cf("neon-grid", "magenta"));

  // ================================================================ the entrance arch
  // two sign pylons narrow the sidewalks at y 52..57; an overhead hologram row spans the road between them
  const pylon = (x0, x1) => {
    for (let y = 52; y <= 57; y++) for (let x = x0; x <= x1; x++) c.set(x, y, T[y === 52 || y === 57 ? "neonWhite" : (y % 2 ? "faceDark" : "neonMag")]);
    for (let y = 53; y <= 56; y++) c.set(x0 + (x0 < CX ? 0 : 1), y, T[y % 2 ? "neonCyan" : "neonViolet"]);
  };
  pylon(34, 35); pylon(52, 53);
  // behind the spawn, the city gate: a lit sign band across the whole south end of the avenue
  for (let x = AX0 - 3; x <= AX1 + 3; x++) { c.set(x, 61, T[(x % 4 < 2) ? "neonWhite" : "neonCyan"]); c.set(x, H - 2, T[(x % 4 < 2) ? "neonMag" : "neonViolet"]); }
  c.seal(T.void);

  // ================================================================ anchors & routes
  const entry = { x: 43, y: 58 };
  const crossing = near(c, CX, 40), hub = near(c, CX, 32), access = near(c, CX, 17);
  const alley = near(c, 15, 42), stage = near(c, 58, 32), carts = near(c, 27, 32), plazaWest = near(c, 24, 22);
  const routes = {
    toHub: routeBetween(c, [entry.x, entry.y], [hub.x, hub.y], { wide: 4 }),
    toTower: routeBetween(c, [hub.x, hub.y], [access.x, access.y], { wide: 4 }),
    toAlley: routeBetween(c, [hub.x, hub.y], [alley.x, alley.y], { wide: 2 }),
    toStage: routeBetween(c, [hub.x, hub.y], [stage.x, stage.y], { wide: 3 }),
    toCarts: routeBetween(c, [hub.x, hub.y], [carts.x, carts.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, crossing, hub, access, alley, stage, carts, plazaWest].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const K_ = K;
  const o = (name, ...a) => K_.o(name, ...a);
  const vend = ["magenta", "cyan", "amber"];
  // sidewalk furniture: vending machines at the building line, data pillars on the kerb
  const sidewalkY = [];
  for (let y = 5; y <= 60; y += 4) sidewalkY.push(y);
  sidewalkY.forEach((y, i) => {
    placeAll(c, [[o("vending-machine", vend[i % 3]), 34, y + 1]]);
    placeAll(c, [[o("vending-machine", vend[(i + 1) % 3]), 53, y + 3]]);
    if (i % 2 === 0) placeAll(c, [[o("data-pillar", i % 4 === 0 ? "cyan" : "magenta"), 36, y], [o("data-pillar", i % 4 === 0 ? "magenta" : "cyan"), 51, y + 2]]);
  });
  placeAll(c, [[o("bus-shelter"), 36, 43], [o("bus-shelter"), 51, 22], [o("bus-shelter"), 36, 57], [o("bus-shelter"), 51, 8]]);
  // the crossing: hologram obelisk on its pedestal, four neon blocks and a ring of signal masts
  placeAll(c, [[o("hologram-obelisk", "magenta"), CX, 32], [o("neon-block", "cyan"), CX - 3, 30], [o("neon-block", "cyan"), CX + 4, 30], [o("neon-block", "magenta"), CX - 3, 35], [o("neon-block", "magenta"), CX + 4, 35]]);
  placeAll(c, [[o("signal-tower", "cyan"), AX0 - 1, 26], [o("signal-tower", "magenta"), AX1 + 1, 26], [o("signal-tower", "magenta"), AX0 - 1, 38], [o("signal-tower", "cyan"), AX1 + 1, 38]]);
  // west court: night stalls and food carts under cyan light
  placeAll(c, [[o("market-stall", "cyan"), 24, 29], [o("market-stall", "amber"), 28, 29], [o("market-stall", "magenta"), 24, 34], [o("handcart"), 30, 34], [o("handcart"), 22, 32], [o("street-kiosk"), 30, 29], [o("barrel-stack"), 33, 36], [o("crate-stack"), 22, 28]]);
  // east stage: speakers, a drone dock and a holo table in front of the screens
  placeAll(c, [[o("holo-table", "magenta"), 58, 32], [o("neon-block", "violet"), 56, 30], [o("neon-block", "violet"), 61, 30], [o("neon-block", "violet"), 56, 34], [o("neon-block", "violet"), 61, 34], [o("drone-dock", "steel"), 62, 28], [o("data-pillar", "magenta"), 55, 28]]);
  // the forecourt: a double row of data pillars and neon blocks marching to the tower
  for (let y = 21; y <= 24; y += 3) for (const x of [AX0 + 1, AX1 - 1]) placeAll(c, [[o("data-pillar", "cyan"), x, y]]);
  placeAll(c, [[o("signal-tower", "magenta"), 24, 22], [o("signal-tower", "magenta"), 63, 22], [o("hologram-obelisk", "cyan"), 28, 23], [o("hologram-obelisk", "cyan"), 59, 23], [o("neon-block", "amber"), 32, 21], [o("neon-block", "amber"), 55, 21]]);
  // streets A and B: barriers at the crossings, a dumpster and crates at the alley mouths
  placeAll(c, [[o("traffic-barrier"), 38, 47], [o("traffic-barrier"), 49, 47], [o("traffic-barrier"), 38, 50], [o("traffic-barrier"), 49, 50], [o("dumpster"), 13, 49], [o("dumpster"), 17, 48], [o("crate-stack"), 76, 47], [o("barrel-stack"), 4, 50]]);
  // the ramen alley: lanterns of light, bins and cables
  for (let y = 24; y <= 60; y += 6) placeAll(c, [[o("dumpster"), 14, y], [o("vending-machine", "amber"), 16, y + 3]]);
  placeAll(c, [[o("street-kiosk"), 14, 40], [o("handcart"), 16, 36], [o("handcart"), 14, 30]]);

  // ---- decoration: only where the place gives it a meaning
  const D = (n, ...a) => K_.d(n, ...a);
  const drows = [];
  // arrows on the avenue road point north: the way to the tower
  for (let y = 36; y <= 58; y += 5) for (const x of [40, 47]) drows.push([D("neon-arrow", "glowMag", { orientation: 270 }), x, y]);
  // holographic warnings span the road at the arch
  for (const x of [39, 43, 48]) drows.push([D("warning-hologram", "cyan"), x, 55]);
  // the crossing: scan beams and node pulses around the pedestal
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; drows.push([D(i % 2 ? "node-pulse" : "scan-beam", i % 2 ? "magenta" : "cyan"), Math.round(CX + 0.5 + Math.cos(a) * 2.6), Math.round(32.5 + Math.sin(a) * 2.6)]); }
  // street furniture: lamps and signs on the sidewalks, graffiti and posters at the building line
  for (let y = 6; y <= 60; y += 6) { drows.push([D("street-lamp"), 35, y], [D("street-lamp"), 52, y + 3]); }
  for (let y = 8; y <= 58; y += 8) { drows.push([D("poster"), 34, y], [D("graffiti"), 53, y + 4], [D("security-camera"), 36, y + 2]); }
  for (const [x, y] of [[40, 50], [47, 47], [44, 18], [38, 41], [49, 43]]) drows.push([D("manhole-cover"), x, y]);
  for (const [x, y] of [[36, 40], [51, 30], [34, 18], [53, 49]]) drows.push([D("drain-grate"), x, y]);
  // the ramen alley: steam, cables and trash
  for (let y = 22; y <= 60; y += 3) { drows.push([D(y % 2 ? "steam-puff" : "steam-vent"), y % 2 ? 15 : 14, y], [D("loose-cable"), 16, y + 1], [D("trash-bag"), 14, y + 2]); }
  // the west court: signs and food on the stalls, a bright inlay under the carts
  for (const [x, y] of [[24, 30], [28, 30], [25, 35], [30, 35], [23, 32]]) drows.push([D(y > 33 ? "food-basket" : "signboard"), x, y]);
  // the east stage: data and glitches crawling over the floor
  for (const [x, y] of [[57, 30], [60, 31], [56, 33], [60, 34], [58, 29], [61, 32]]) drows.push([D(x % 2 ? "code-rain" : "glitch-fragments", "magenta"), x, y]);
  // the forecourt: circuit traces run to the tower gate
  for (let y = 21; y <= 24; y++) for (const x of [AX0 + 3, AX1 - 3]) drows.push([D("circuit-trace", "cyan"), x, y]);
  placeDecos(c, drows);

  // ---- lights: every shopfront, blade sign and pylon throws colour on the street
  const glow = { neonMag: "#ff2fb4", neonCyan: "#1ee6ff", neonAmber: "#ffb02e", neonGreen: "#7dff4a", neonViolet: "#9a5cff", neonRed: "#ff3a4a", neonPink: "#ff8ad0" };
  for (const [x, y, color] of doors) c.light(x + 0.5, y + 1.5, 5, glow[color], 0.55, { flicker: 0.03 });
  for (const [x, y, color] of bladeLights) c.light(x + (x < CX ? 2.5 : -1.5), y + 0.5, 3.8, glow[color], 0.55, { flicker: 0.04 });
  lightRow(c, { x0: 35, y0: 6, x1: 35, y1: 60, step: 6, radius: 6, intensity: 0.7, colors: ["#ff2fb4", "#1ee6ff"] });
  lightRow(c, { x0: 52, y0: 9, x1: 52, y1: 60, step: 6, radius: 6, intensity: 0.7, colors: ["#1ee6ff", "#ffb02e"] });
  c.light(CX + 0.5, 32.5, 11, "#ff2fb4", 0.85);
  c.light(CX + 0.5, 32.5, 6, "#1ee6ff", 0.7);
  c.light(26, 32, 7, "#1ee6ff", 0.7); c.light(59, 32, 8, "#ff2fb4", 0.8);
  c.light(43.5, 55, 8, "#1ee6ff", 0.7); c.light(35, 54.5, 5, "#ff2fb4", 0.9); c.light(53, 54.5, 5, "#ff2fb4", 0.9);
  // the tower: coloured light on the forecourt below it, never on the wall faces themselves
  for (const [x, y, r, color, i] of [[34.5, 17, 9, "#9a5cff", 0.7], [43.5, 17.5, 11, "#ff2fb4", 0.75], [52.5, 17, 9, "#1ee6ff", 0.7]]) c.light(x, y, r, color, i);
  debugDump(c, "fm21-01");
  const scene = makeScene({
    id: "fm21-01-atmosphere", name: "ネオン繁華街 — 夜の大通り",
    description: "A night avenue: magenta and cyan tube light on wet asphalt, lit windows stacked up the canyon walls, the stepped tower glowing at the head of the street.",
    palette: { ...BASE_PALETTE },
    ambientColor: "#a090e0", ambientIntensity: 0.75,
    fog: { mode: "low-ground", color: "#4a2a6a", opacity: 0.12, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#c070ff", strength: 0.08 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.4, blur: 1.6 }, { type: "vignette", strength: 0.32 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["axis", "hub", "landmark-chain"], densityClass: "high",
    themeStatement: "夜の大通り。両側の高層ファサードの窓とネオンのブレード看板が谷を作り、入口のアーチ、スクランブル交差点のホログラムのオベリスク、そして北端の五段のネオンの塔へ景色が連なる。",
    primaryLandmark: { description: "大通りの北端にそびえる五段のネオンの塔（段ごとに色の違う発光縁、中央の縦長の看板の軸、頂の信号塔）", cells: [[22, 2], [65, 14]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "大通りの南端、入口のアーチの手前（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "塔の足元の前庭" },
      exit: null, exits: [],
      secondaryLandmarks: [{ id: "scramble", ...hub, note: "スクランブル交差点のホログラムのオベリスク" }, { id: "ramenAlley", ...alley, note: "ラーメン横丁" }, { id: "neonStage", ...stage, note: "東のネオンの舞台と巨大スクリーン" }, { id: "foodCarts", ...carts, note: "西の屋台広場" }],
      activityZones: [{ id: "avenue", ...near(c, CX, 52) }],
      quietZones: [{ id: "westPlaza", ...plazaWest }]
    },
    requiredConnections: [["entry", "scramble"], ["scramble", "primaryLandmarkAccess"], ["scramble", "ramenAlley"], ["scramble", "neonStage"], ["scramble", "foodCarts"]],
    protectedRoutes: [
      protectedRoute(c, { id: "avenue-south", from: "entry", to: "scramble", waypoints: routes.toHub, purpose: "入口のアーチから大通りを北へ、スクランブル交差点まで" }),
      protectedRoute(c, { id: "avenue-north", from: "scramble", to: "primaryLandmarkAccess", waypoints: routes.toTower, purpose: "交差点から前庭を抜けて塔の足元へ" }),
      protectedRoute(c, { id: "to-alley", from: "scramble", to: "ramenAlley", waypoints: routes.toAlley, purpose: "交差点からラーメン横丁へ", narrowIntent: "横丁は三マス幅の細い路地として意図" }),
      protectedRoute(c, { id: "to-stage", from: "scramble", to: "neonStage", waypoints: routes.toStage, purpose: "交差点から東のネオンの舞台へ" }),
      protectedRoute(c, { id: "to-carts", from: "scramble", to: "foodCarts", waypoints: routes.toCarts, purpose: "交差点から西の屋台広場へ" })
    ],
    visualSelfQa: SELF_QA["fm21-01"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function neonAvenueSource() {
  const { c, scene, review, entry } = designNeonAvenue();
  return toSource(c, {
    canonicalId: "FM21-01", id: "fm21-01", name: "ネオン繁華街",
    description: "夜の大通り。ネオンのブレード看板と灯る窓が谷を作り、入口のアーチ、スクランブル交差点、五段のネオンの塔へと続く。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "neon", "avenue", "night"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
