// FM21-05 地下クラブ — a basement club that you hear before you see.
//
// The smallest map of the pack and the most luminous per square cell. The player starts at the
// bottom of a narrow neon stairwell, sixteen steps below the street, with the bass already in the
// walls. The corridor is a tunnel of violet and magenta tubes; at its end two bouncers' posts mark
// the door, and the club opens out at once: a round dance floor tiled in rings of pixel, checker
// and circuit light, laser fans crossing it, a bar glowing along the west wall, private booths along
// the east, and — the Primary Landmark — the DJ stage at the north: a raised deck under a fourteen-
// cell wall of glitching screens, flanked by speaker stacks. Reveal + Symmetry + Hub: dark and
// narrow first, then everything at once.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 46, H = 44;
const CX = 23, CY = 16;               // the dance floor

export function designUndergroundClub() {
  const c = new Canvas({ width: W, height: H, seed: 2105 });
  const K = cyberKit(c);
  const T = palette(K);
  const ell = (x, y, rx, ry) => ((x + 0.5 - (CX + 0.5)) / rx) ** 2 + ((y + 0.5 - (CY + 0.5)) / ry) ** 2;

  // ================================================================ terrain
  c.fillAll(T.voidDeep);
  c.rect(1, 1, W - 2, H - 2, T.faceDark);
  // ---- the hall: a dark steel floor inside a chamfered rectangle
  const hall = (x, y) => x >= 4 && x <= 41 && y >= 3 && y <= 28 && x + y >= 10 && (45 - x) + y >= 10 && x + (31 - y) >= 10 && (45 - x) + (31 - y) >= 10;
  c.paint(hall, T.metalDark);
  c.paint((x, y) => hall(x, y) && (x + y) % 6 === 0, K.cf("cable-tray", "dark"));
  // ---- the dance floor: concentric rings of light with eight spokes
  const rings = [[0, 2.6, K.cf("pixel-floor", "magenta")], [2.6, 4.6, K.cf("firewall-checker", "cyan")], [4.6, 6.8, K.cf("neon-grid", "amber")], [6.8, 9.4, K.cf("circuit-grid", "violet")]];
  const radius = (x, y) => Math.hypot(x + 0.5 - (CX + 0.5), (y + 0.5 - (CY + 0.5)) / 0.74);
  for (const [r0, r1, token] of rings) c.paint((x, y) => hall(x, y) && radius(x, y) >= r0 && radius(x, y) < r1, token);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (let r = 2; r <= 9; r += 0.5) { const x = Math.round(CX + 0.5 + Math.cos(a) * r - 0.5), y = Math.round(CY + 0.5 + Math.sin(a) * r * 0.74 - 0.5); if (hall(x, y) && ell(x, y, 9, 6.7) <= 1) c.set(x, y, K.cf("data-stream", i % 2 ? "cyan" : "magenta")); } }
  c.disc(CX + 0.5, CY + 0.5, 1.7, K.cf("portal-matrix", "white"));
  // ---- the DJ stage: raised dark deck with a lit lip, a ramp down to the floor
  c.rect(11, 4, 35, 9, T.metalDark);
  c.rect(11, 4, 35, 4, T.metalDark);
  for (let x = 11; x <= 35; x++) c.set(x, 9, T[x % 2 ? "neonMag" : "neonViolet"]);          // the lip of the stage
  for (const x of [22, 23, 24]) c.set(x, 9, K.cf("neon-grid", "white"));                     // the ramp
  c.rect(12, 5, 34, 8, K.cf("circuit-grid", "magenta"));
  // the wall of screens behind the deck: glitch, code, data and scanlines, in magenta / cyan / violet
  const screens = ["glitch-wall", "code-rain-wall", "data-wall", "scanline-barrier", "node-matrix-wall", "firewall-grid"];
  for (let x = 4; x <= 41; x++) c.set(x, 3, T[x % 2 ? "neonCyan" : "neonMag"]);
  // ---- speaker stacks (wall cabinets) either side of the stage
  for (const [x0, x1] of [[5, 9], [36, 39]]) for (let y = 4; y <= 9; y++) for (let x = x0; x <= x1; x++) c.set(x, y, K.cw("vent-array", (x + y) % 2 ? "magenta" : "violet"));
  // ---- the bar along the west wall: counter, back-bar glow, a bartender's gap
  for (let y = 12; y <= 24; y++) { c.set(9, y, T.neonCyan); c.set(8, y, T.faceDark); for (const x of [4, 5]) c.set(x, y, K.cw("server-array", "cyan")); c.set(6, y, T.metal); c.set(7, y, T.metalDark); }
  for (const y of [18]) { c.set(9, y, T.metalDark); c.set(8, y, T.metalDark); }               // the gap behind the bar
  // ---- the booths along the east wall: three raised cubicles with lit rails and an open front
  for (const [y0, y1, scheme] of [[11, 14, "violet"], [16, 19, "magenta"], [21, 24, "amber"]]) {
    for (let y = y0; y <= y1; y++) { c.set(41, y, K.cw("hologram-partition", scheme)); c.set(33, y, T.faceDark); }
    for (let x = 34; x <= 40; x++) { c.set(x, y0 - 0, K.cw("neon-barrier", scheme)); c.set(x, y1, K.cw("neon-barrier", scheme)); }
    for (let y = y0 + 1; y <= y1 - 1; y++) for (let x = 34; x <= 40; x++) c.set(x, y, T.woodWarm);
    for (const y of [y0 + 1, y0 + 2]) c.set(33, y, T.woodWarm);                                // the opening onto the floor
  }
  // ---- the corridor: a stairwell of neon, five cells wide, sixteen steps long
  c.rect(20, 28, 26, 40, T.metalDark);
  for (let y = 29; y <= 40; y++) { c.set(20, y, K.cw("neon-barrier", y % 2 ? "violet" : "magenta")); c.set(26, y, K.cw("neon-barrier", y % 2 ? "magenta" : "violet")); }
  for (let y = 29; y <= 40; y += 2) for (let x = 21; x <= 25; x++) c.set(x, y, K.cf("cargo-rail", "violet"));
  c.rect(20, 41, 26, 41, T.neonWhite);                                                          // the street door behind the spawn
  for (let x = 21; x <= 25; x++) c.set(x, 41, T[x % 2 ? "neonMag" : "neonCyan"]);
  // the door posts at the top of the stairs
  c.rect(19, 28, 20, 28, T.neonWhite); c.rect(26, 28, 27, 28, T.neonWhite);
  c.rect(21, 28, 25, 28, K.cf("neon-grid", "violet"));
  // ---- the emergency exit in the north-east corner
  c.rect(39, 4, 41, 4, T.neonGreen);
  c.rect(40, 5, 41, 9, T.metalDark);
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: CX, y: 39 };
  const door = near(c, CX, 29), floor = near(c, CX, CY + 5), access = near(c, CX, 11), bar = near(c, 11, 16), booth = near(c, 36, 17), exit = near(c, 40, 6);
  const routes = {
    toDoor: routeBetween(c, [entry.x, entry.y], [door.x, door.y], { wide: 3 }),
    toFloor: routeBetween(c, [door.x, door.y], [floor.x, floor.y], { wide: 4 }),
    toStage: routeBetween(c, [floor.x, floor.y], [access.x, access.y], { wide: 3 }),
    toBar: routeBetween(c, [floor.x, floor.y], [bar.x, bar.y], { wide: 3 }),
    toBooth: routeBetween(c, [floor.x, floor.y], [booth.x, booth.y], { wide: 3 }),
    toExit: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, door, floor, access, bar, booth, exit].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // the stage: the deck, two terminals, lighting masts, a line of neon blocks on the lip
  placeAll(c, [[o("holo-table", "magenta"), CX, 6], [o("avatar-terminal", "cyan"), CX - 2, 6], [o("avatar-terminal", "cyan"), CX + 2, 6], [o("signal-tower", "magenta"), 13, 5], [o("signal-tower", "cyan"), 33, 5], [o("signal-tower", "cyan"), 13, 8], [o("signal-tower", "magenta"), 33, 8]]);
  for (const x of [12, 15, 18, 28, 31, 34]) placeAll(c, [[o("neon-block", x % 2 ? "cyan" : "magenta"), x, 8]]);
  placeAll(c, [[o("drone-dock", "steel"), 16, 5], [o("drone-dock", "steel"), 30, 5], [o("data-pillar", "violet"), 20, 8], [o("data-pillar", "violet"), 26, 8]]);
  // the bar: stools, bottles on the counter, a cash terminal
  for (const y of [13, 15, 17, 20, 22]) placeAll(c, [[o("chair"), 10, y]]);
  placeAll(c, [[o("avatar-terminal", "amber"), 7, 14], [o("vending-machine", "cyan"), 6, 11], [o("vending-machine", "magenta"), 6, 25]]);
  // the booths: a sofa and a round table in each
  for (const [y0, scheme] of [[12, "violet"], [17, "magenta"], [22, "amber"]]) placeAll(c, [[o("sofa"), 40, y0], [o("round-table"), 37, y0], [o("chair"), 36, y0 + 1]]);
  // the door: bouncers' scanners and a velvet barrier line
  placeAll(c, [[o("scanner", "steel"), 21, 30], [o("scanner", "steel"), 25, 30], [o("traffic-barrier"), 21, 28], [o("traffic-barrier"), 25, 28], [o("neon-block", "magenta"), 22, 33], [o("neon-block", "cyan"), 24, 36]]);
  // speakers and light trusses on the floor edges
  for (const [x, y] of [[7, 28 - 3], [38, 25], [12, 26], [34, 26], [7, 26]]) placeAll(c, [[o("signal-tower", x % 2 ? "cyan" : "magenta"), x, y]]);
  const drows = [];
  // lasers: fans of beams from the stage across the dance floor, then fog-machine steam at the stage
  for (let i = 0; i < 9; i++) for (let r = 3; r <= 11; r += 2) { const a = Math.PI * (0.18 + i * 0.08); drows.push([D("scan-beam", i % 3 === 0 ? "glowCyan" : i % 3 === 1 ? "glowMag" : "glowGreen"), Math.round(CX + Math.cos(a) * r * (i % 2 ? -1 : 1) * 1.1), Math.round(10 + Math.sin(a) * r)]); }
  for (const x of [13, 17, 29, 33]) drows.push([D("steam-puff"), x, 10], [D("wireframe-shape", "glowCyan"), x + 1, 12]);
  for (let i = 0; i < 18; i++) drows.push([D(["glitch-fragments", "pixel-noise", "voxel-debris", "portal-pixels", "firewall-sparks"][i % 5], i % 2 ? "glowMag" : "glowCyan"), CX - 8 + Math.floor(hash2(i, 1, 71) * 17), CY - 4 + Math.floor(hash2(i, 2, 71) * 10)]);
  // bar bottles and cups on the counter side, glasses on the booth tables
  for (const y of [13, 15, 17, 20, 22]) drows.push([D("bottle"), 7, y], [D("cup"), 7, y + 1]);
  for (const y of [12, 17, 22]) drows.push([D("cup"), 36, y + 1], [D("bottle"), 37, y]);
  // the stairwell: arrows up to the door and a warning hologram at the door
  for (const y of [38, 35, 32]) drows.push([D("neon-arrow", "glowMag", { orientation: 270 }), CX, y]);
  drows.push([D("warning-hologram", "magenta"), CX, 28]);
  // the exit
  drows.push([D("warning-beacon", "green"), 40, 6]);
  placeDecos(c, drows);

  // ---- lights: dense, saturated and moving; this is the map with the most light of the pack
  const colors = ["#ff2fb4", "#1ee6ff", "#ffb02e", "#9a5cff", "#7dff4a", "#ff3a4a"];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 4 : 7; c.light(CX + 0.5 + Math.cos(a) * r, CY + 0.5 + Math.sin(a) * r * 0.74, 5, colors[i % colors.length], 0.45, { flicker: 0.12 }); }
  c.light(CX + 0.5, CY + 0.5, 8, "#ffffff", 0.25);
  for (let x = 12; x <= 34; x += 4) c.light(x + 0.5, 6, 6, x % 8 === 0 ? "#ff2fb4" : "#1ee6ff", 0.6, { flicker: 0.1 });
  for (const y of [13, 17, 21]) c.light(8.5, y + 0.5, 4.5, "#1ee6ff", 0.8);
  c.light(37, 12.5, 5, "#9a5cff", 0.8); c.light(37, 17.5, 5, "#ff2fb4", 0.8); c.light(37, 22.5, 5, "#ffb02e", 0.8);
  for (let y = 30; y <= 40; y += 3) c.light(23.5, y, 5, y % 2 ? "#ff2fb4" : "#9a5cff", 0.8, { flicker: 0.1 });
  c.light(23.5, 41.5, 6, "#ffffff", 0.7); c.light(40.5, 5, 4, "#7dff4a", 0.7);
  // a second, smaller layer: floor-edge strobes, bar back-lights, booth rails and speaker towers
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2 + 0.15; c.light(CX + 0.5 + Math.cos(a) * 10, CY + 0.5 + Math.sin(a) * 7.4, 3.2, colors[(i + 2) % colors.length], 0.4, { flicker: 0.14 }); }
  for (let y = 12; y <= 24; y += 3) c.light(5.5, y + 0.5, 3, "#1ee6ff", 0.5);
  for (const y of [11, 14, 16, 19, 21, 24]) c.light(41, y + 0.5, 2.8, y < 15 ? "#9a5cff" : y < 20 ? "#ff2fb4" : "#ffb02e", 0.5);
  for (const [x, y] of [[7, 6], [7, 9], [38, 6], [38, 9], [13, 8], [33, 8]]) c.light(x + 0.5, y + 0.5, 3.4, x % 2 ? "#ff2fb4" : "#1ee6ff", 0.55, { flicker: 0.1 });
  debugDump(c, "fm21-05");

  const scene = makeScene({
    id: "fm21-05-atmosphere", name: "地下クラブ — 低音の部屋",
    description: "A basement club: a violet stairwell, a round dance floor of ringed pixel light, laser fans, a cyan bar, and a wall of screens behind the DJ.",
    palette: { ...BASE_PALETTE, base: "#120a24", secondary: "#2a1450", accent: "#ff2fb4", light: "#9a5cff" },
    ambientColor: "#7a5ab8", ambientIntensity: 0.5,
    fog: { mode: "layered-noise", color: "#6a3a9a", opacity: 0.07, speed: 0.06, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#c060ff", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.5, blur: 1.8 }, { type: "vignette", strength: 0.42 }]
  });
  const review = {
    sizeTier: "S", spatialStructure: ["reveal", "symmetry", "hub"], densityClass: "medium",
    themeStatement: "ネオンの階段室を下りた先にある地下のクラブ。暗く細い階段室から、輪状の光で敷き詰めたダンスフロア、レーザーの扇、西のバーカウンター、東の個室、そして北端のDJステージと巨大なスクリーンの壁へ、一気に視界が開ける。",
    primaryLandmark: { description: "北端のDJステージ（スクリーンの壁、ネオンの縁の壇、スピーカーの塔、中央のホログラムのDJ卓）", cells: [[5, 3], [41, 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "階段室の底（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ステージの前のスロープ" },
      exit: { ...exit, passableRequired: true, note: "北東の非常口" },
      exits: [],
      secondaryLandmarks: [{ id: "door", ...door, note: "階段室の上の入口の扉" }, { id: "danceFloor", ...floor, note: "輪状のダンスフロア" }, { id: "bar", ...bar, note: "西のバーカウンター" }, { id: "booths", ...booth, note: "東の個室" }],
      activityZones: [{ id: "floor", ...near(c, CX + 4, CY + 2) }],
      quietZones: [{ id: "stairwell", ...near(c, CX, 35) }]
    },
    requiredConnections: [["entry", "door"], ["door", "danceFloor"], ["danceFloor", "primaryLandmarkAccess"], ["danceFloor", "bar"], ["danceFloor", "booths"], ["primaryLandmarkAccess", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stairs-to-door", from: "entry", to: "door", waypoints: routes.toDoor, purpose: "階段室を上って入口の扉へ" }),
      protectedRoute(c, { id: "door-to-floor", from: "door", to: "danceFloor", waypoints: routes.toFloor, purpose: "扉からダンスフロアへ" }),
      protectedRoute(c, { id: "floor-to-stage", from: "danceFloor", to: "primaryLandmarkAccess", waypoints: routes.toStage, purpose: "ダンスフロアを横切ってステージのスロープへ" }),
      protectedRoute(c, { id: "floor-to-bar", from: "danceFloor", to: "bar", waypoints: routes.toBar, purpose: "西のバーへ" }),
      protectedRoute(c, { id: "floor-to-booths", from: "danceFloor", to: "booths", waypoints: routes.toBooth, purpose: "東の個室へ" }),
      protectedRoute(c, { id: "stage-to-exit", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toExit, purpose: "ステージの脇から北東の非常口へ", narrowIntent: "非常口へは細い通路として意図" })
    ],
    visualSelfQa: SELF_QA["fm21-05"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function undergroundClubSource() {
  const { c, scene, review, entry } = designUndergroundClub();
  return toSource(c, {
    canonicalId: "FM21-05", id: "fm21-05", name: "地下クラブ",
    description: "ネオンの階段室の先にある地下クラブ。輪状のダンスフロア、レーザーの扇、スクリーンの壁を背にしたDJステージ。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "club", "underground", "stage"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
