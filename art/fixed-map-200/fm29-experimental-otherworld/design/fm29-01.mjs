// FM29-01 巨大コンピュータ基板世界 — the motherboard continent.
//
// A printed circuit board seen from the height of a person the size of a solder ball.
// The visitor arrives on the gold fingers of the edge connector at the south, walks up
// three buses (gold traces three cells wide, with via pads for milestones) across a
// resistor array, a capacitor forest and the RAM canyon, and reaches the CPU socket: a
// walled frame of heat-sink fins with four gates, a band of silver socket pins (a
// forest of pegs three cells apart) and in the middle the die — a gold heat spreader
// with a lit logic core on a five-cell platform. Every other place on the board is
// a component drawn at its true proportions: black IC packages with pin rows, blue
// electrolytic cans with a stripe and a vent, ceramic resistors with colour bands,
// DIMM sticks lined up like canyon walls, a coin cell, a crystal, coils.
// Hub + Layered (board -> socket -> die); the busiest of the three "machine" worlds.
import { PACKAGE, Canvas, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 56;
const CX = 32, CY = 18;                      // the die
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designBoard() {
  const c = new Canvas({ width: W, height: H, seed: 2901 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  const GREEN = { metal: "#0a2c1a", secondary: "#0f3f26", panel: "#17623a", light: "#46d884", warning: "#c8a23a", emissive: "#b8ffd4", outline: "#04140c" };
  const GREEN_DEEP = { metal: "#071f12", secondary: "#0a2c1a", panel: "#104a2a", light: "#2fa860", warning: "#a8842a", emissive: "#8affb4", outline: "#031008" };
  const GOLDBUS = { metal: "#3a2a0c", secondary: "#6a4a14", panel: "#c8942c", light: "#ffe27a", warning: "#ff8a3a", emissive: "#fff2c0", outline: "#1a1004" };
  const DIE = { metal: "#10203a", secondary: "#1e3a6a", panel: "#3a78c8", light: "#9ae6ff", warning: "#ff6ac8", emissive: "#e0fbff", outline: "#060c18" };
  const DIE_GOLD = { metal: "#4a3410", secondary: "#8a6420", panel: "#e0b048", light: "#fff0a8", warning: "#ffffff", emissive: "#fff8d8", outline: "#1c1204" };
  const GROUND = { metal: "#05140c", secondary: "#082016", panel: "#0c3020", light: "#1e7a4a", warning: "#1e7a4a", emissive: "#4affa0", outline: "#020804" };
  const STREAM = { metal: "#0a1c3a", secondary: "#123a78", panel: "#1e68c8", light: "#7ad8ff", warning: "#ff6ac8", emissive: "#e0fbff", outline: "#040a18" };

  K.cf("pcb", "circuit-grid", GREEN);
  K.cf("pcbDeep", "circuit-grid", GREEN_DEEP);
  K.pf("pcbMask", "#0f4a2a", 1.05, 0.95);
  K.pf("pcbLight", "#2a8a4e", 1, 1.05);
  K.cf("bus", "packet-lane", GOLDBUS);
  K.pf("trace", "#d8a838", 1.05, 1.08);
  K.pf("via", "#f4d870", 1.1, 1.18);
  K.pf("viaHole", "#1a1208", 0.8, 0.5);
  K.pf("finger", "#f4c842", 1.1, 1.12);
  K.pf("fingerGap", "#2a1c0a", 0.9, 0.5);
  K.cf("dieBlue", "memory-block", DIE);
  K.cf("dieLogic", "logic-gate-matrix", DIE);
  K.cf("dieGold", "memory-block", DIE_GOLD);
  K.pf("plate", "#ecc258", 1.05, 1.16);
  K.pf("plateDark", "#b8902c", 1, 0.96);
  K.pf("silver", "#d0d4e0", 0.5, 1.12);
  K.pf("socket", "#222836", 0.8, 0.7);
  K.cf("ground", "wireframe-floor", GROUND);
  K.cf("stream", "data-stream", STREAM);
  K.pf("glow", "#aaf0ff", 0.6, 1.3);

  K.pw("mask", "#0a2418", 1, 0.9);
  K.pw("ic", "#16161e");
  K.pw("icLight", "#2c2c3a");
  K.pw("icMark", "#6a6a80");
  K.pw("pin", "#c8ccd8");
  K.pw("pin1", "#ffffff");
  K.pw("capDark", "#122a60");
  K.pw("capBlue", "#2858c0");
  K.pw("capWhite", "#e8ecf4");
  K.pw("capGold", "#e8b83a");
  K.pw("capVent", "#a8b4cc");
  K.pw("res", "#d8b890");
  K.pw("resRed", "#c83a2a");
  K.pw("resBrown", "#6a3a1e");
  K.pw("resGold", "#e8b83a");
  K.pw("resBlack", "#20202a");
  K.pw("fin", "#aeb4c0");
  K.pw("finDark", "#464c5c");
  K.pw("screw", "#c88a4a");
  K.pw("screwHole", "#2a1a0a");
  K.pw("dimm", "#1c7040");
  K.pw("dimmChip", "#1a1a22");
  K.pw("contact", "#e8c050");
  K.pw("battery", "#d8dce6");
  K.pw("batteryRing", "#9aa2b4");
  K.pw("batteryPlus", "#ffffff");
  K.pw("crystal", "#c8d0dc");
  K.pw("crystalGlass", "#7ac8ff");
  K.pw("coil", "#b8743a");
  K.pw("coilDark", "#6a3e1c");

  // objects (all Core cyber-data / sci-fi: a machine's own furniture)
  K.o("core", "logic-core", { metal: "#2a3a60", secondary: "#4a78c0", panel: "#7ad0ff", light: "#e0fbff", warning: "#ffffff", emissive: "#ffffff", outline: "#060c18" });
  K.o("memStack", "memory-stack", DIE);
  K.o("memStackGold", "memory-stack", DIE_GOLD);
  K.o("pillar", "data-pillar", DIE);
  K.o("pillarGold", "data-pillar", DIE_GOLD);
  K.o("tower", "signal-tower", GOLDBUS);
  K.o("firewall", "firewall-node", { metal: "#3a1a0a", secondary: "#8a3a14", panel: "#ff7a2a", light: "#ffd08a", warning: "#ffffff", emissive: "#fff0d0", outline: "#180804" });
  K.o("terminal", "avatar-terminal", DIE);
  K.o("obelisk", "hologram-obelisk", DIE);
  K.o("neon", "neon-block", GOLDBUS);
  K.o("glitch", "glitch-cube", { metal: "#1a2a1a", secondary: "#2a6a3a", panel: "#46d884", light: "#b8ffd4", warning: "#ff6ac8", emissive: "#ffffff", outline: "#040c06" });
  K.o("pyramid", "wireframe-pyramid", DIE);
  K.o("node", "portal-node", DIE);

  // decorations
  K.d("trace", "circuit-trace", GREEN);
  K.d("traceGold", "circuit-trace", GOLDBUS);
  K.d("packets", "data-packets", GOLDBUS);
  K.d("packetsBlue", "data-packets", DIE);
  K.d("pulse", "node-pulse", DIE);
  K.d("pulseGold", "node-pulse", DIE_GOLD);
  K.d("binary", "binary-glyph", GREEN);
  K.d("binaryGold", "binary-glyph", GOLDBUS);
  K.d("arrow", "neon-arrow", GOLDBUS);
  K.d("scan", "scan-beam", DIE);
  K.d("cursor", "cursor-symbol", DIE);
  K.d("ripple", "latency-ripple", STREAM);
  K.d("noise", "pixel-noise", GREEN);
  K.d("wire", "wireframe-shape", DIE);
  K.d("spark", "firewall-sparks", { metal: "#3a1a0a", secondary: "#8a3a14", panel: "#ff7a2a", light: "#ffd08a", warning: "#ffffff", emissive: "#fff0d0", outline: "#180804" });
  K.d("voxel", "voxel-debris", DIE);

  // ------------------------------------------------------------------ helpers
  const chip = (x0, y0, w, h, { pins = "ew", mark = true } = {}) => {
    box(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, (x + y) % 5 === 0 && w > 5 ? "icLight" : "ic"));
    if (pins.includes("e") || pins.includes("w")) for (let y = y0 + 1; y < y0 + h - 1; y += 2) { if (pins.includes("w")) c.set(x0, y, "pin"); if (pins.includes("e")) c.set(x0 + w - 1, y, "pin"); }
    if (pins.includes("n") || pins.includes("s")) for (let x = x0 + 1; x < x0 + w - 1; x += 2) { if (pins.includes("n")) c.set(x, y0, "pin"); if (pins.includes("s")) c.set(x, y0 + h - 1, "pin"); }
    if (mark) c.set(x0 + 1, y0 + 1, "icMark");
    c.set(x0, y0, "pin1");
  };
  const can = (cx, cy, r) => {
    c.disc(cx, cy, r, "capDark");
    c.disc(cx, cy, r - 0.9, "capBlue");
    c.paint((x, y) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= (r - 0.9) ** 2 && x + 0.5 < cx - r * 0.45, "capWhite");           // the polarity stripe
    if (r >= 2) { c.set(Math.floor(cx), Math.floor(cy), "capVent"); c.set(Math.floor(cx) - 1, Math.floor(cy), "capVent"); c.set(Math.floor(cx), Math.floor(cy) - 1, "capVent"); }
    if (r >= 3.5) c.disc(cx + 0.6, cy + 0.2, 1.4, "capGold");
  };
  const resistor = (x0, y0, len, bands) => {
    box(x0, y0, x0 + len - 1, y0, (x, y) => c.set(x, y, "res"));
    box(x0, y0 + 1, x0 + len - 1, y0 + 1, (x, y) => c.set(x, y, "res"));
    bands.forEach((band, i) => { const x = x0 + 1 + i * 1.5 | 0; box(x, y0, x, y0 + 1, (cx, cy) => c.set(cx, cy, band)); });
  };

  // ================================================================ terrain
  c.fillAll("pcb");
  c.paint((x, y) => c.noise(x, y, 7, 2) > 0.58, "pcbDeep");                                        // copper pour: darker, flatter patches
  c.paint((x, y) => c.noise(x + 31, y + 5, 9, 2) > 0.72, "pcbMask");
  c.seal("mask");

  // --- the edge connector: gold fingers, a key notch in the middle
  box(1, 49, W - 2, H - 2, (x, y) => c.set(x, y, "fingerGap"));
  for (let x = 6; x <= 57; x++) {
    if (x >= 30 && x <= 33) continue;                                                          // the key notch
    if ((x - 6) % 3 === 2) continue;                                                          // the gaps between fingers
    box(x, 50, x, H - 2, (fx, fy) => c.set(fx, fy, fy === 50 ? "trace" : "finger"));
  }
  box(1, 48, W - 2, 48, (x, y) => c.set(x, y, "pcbLight"));                                        // the soldermask edge above the fingers

  // --- the three buses: 3-wide gold lanes with chamfered corners, joined to the socket's gates
  const busCentre = [[CX, 49], [CX, 32]];
  const busWest = [[14, 49], [14, 41], [22, 33], [22, 24], [19, 20]];
  const busEast = [[50, 49], [50, 41], [42, 33], [42, 24], [45, 20]];
  c.stroke(busCentre, 2.1, "bus");
  c.stroke(busWest, 1.5, "bus");
  c.stroke(busEast, 1.5, "bus");
  // a thin ground-plane river of data beside the west bus
  c.stroke([[6, 46], [6, 36], [9, 30], [9, 22]], 1.1, "stream");
  // vias: gold pads with a dark hole, spaced along the buses
  for (const [vx, vy] of [[CX, 44], [CX, 38], [14, 45], [14, 37], [50, 45], [50, 37]]) { c.disc(vx + 0.5, vy + 0.5, 1.6, "via"); c.set(vx, vy, "viaHole"); }

  // --- the CPU: heat-sink frame, pin field, die
  const FR = [18, 4, 46, 32];                                                                // frame bounds (outer), inclusive
  box(FR[0], FR[1], FR[2], FR[3], (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "fin" : "finDark"));       // the fins: a checker of silver and slate
  box(FR[0] + 2, FR[1] + 2, FR[2] - 2, FR[3] - 2, (x, y) => c.set(x, y, "socket"));                // the socket floor
  // the four gates through the frame (3 wide)
  box(31, FR[1], 33, FR[1] + 2, (x, y) => c.set(x, y, "plateDark"));
  box(31, FR[3] - 2, 33, FR[3], (x, y) => c.set(x, y, "plateDark"));
  box(FR[0], 17, FR[0] + 2, 19, (x, y) => c.set(x, y, "plateDark"));
  box(FR[2] - 2, 17, FR[2], 19, (x, y) => c.set(x, y, "plateDark"));
  // the socket pins: a grid of silver pegs three cells apart in the band round the die
  for (let y = FR[1] + 3; y <= FR[3] - 3; y++) for (let x = FR[0] + 3; x <= FR[2] - 3; x++) {
    const inDie = x >= 25 && x <= 39 && y >= 11 && y <= 25;
    if (inDie) continue;
    const lane = (x >= 31 && x <= 33) || (y >= 17 && y <= 19);                                // the four straight lanes to the die are clear
    if (!lane && x % 3 === 0 && y % 3 === 0) c.set(x, y, "pin");
  }
  // the die: gold heat spreader over a blue chip, lanes of circuit, a platform of light at its heart
  box(25, 11, 39, 25, (x, y) => c.set(x, y, "plate"));
  box(26, 12, 38, 24, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "dieBlue" : "dieLogic"));
  box(CX - 1, 11, CX + 1, 25, (x, y) => c.set(x, y, "dieGold"));                                  // the cross of gold running to the core
  box(25, CY - 1, 39, CY + 1, (x, y) => c.set(x, y, "dieGold"));
  box(CX - 3, CY - 3, CX + 3, CY + 3, (x, y) => c.set(x, y, "plate"));
  box(CX - 2, CY - 2, CX + 2, CY + 2, (x, y) => c.set(x, y, "glow"));
  // corner screws of the retention frame
  for (const [sx, sy] of [[FR[0] + 1, FR[1] + 1], [FR[2] - 1, FR[1] + 1], [FR[0] + 1, FR[3] - 1], [FR[2] - 1, FR[3] - 1]]) { c.set(sx, sy, "screw"); }

  // --- north band: coin cell, coils, crystal
  c.disc(8, 7, 5.2, "batteryRing");
  c.disc(8, 7, 4.2, "battery");
  c.disc(8, 7, 1.4, "batteryPlus");
  chip(52, 3, 6, 3, { pins: "ns", mark: false });
  box(53, 4, 56, 4, (x, y) => c.set(x, y, "crystalGlass"));
  for (const [kx, ky] of [[14, 3], [14, 6], [14, 9], [14, 12]]) { c.disc(kx + 0.5, ky + 0.5, 1.5, "coil"); c.set(kx, ky, "coilDark"); }

  // --- west: the capacitor forest (discs placed by a spaced scatter, never on a bus or a gate)
  const keep = (x, y) => !(x >= 12 && x <= 24 && y >= 22 && y <= 50) && !(x < 11 && y > 28) && x < 17;
  const cans = [[9, 14, 4], [4, 24, 2.4], [11, 22, 2.6], [5, 36, 3], [3, 44, 2]];
  for (const [x, y, r] of cans) can(x + 0.5, y + 0.5, r);
  const rnd = c.random;
  const placed = cans.map(([x, y, r]) => [x, y, r]);
  for (let attempt = 0; attempt < 900 && placed.length < 17; attempt++) {
    const r = 1.7 + rnd() * 1.4;
    const x = 3 + Math.floor(rnd() * 14), y = 12 + Math.floor(rnd() * 34);
    if (!keep(x, y) || x < 3 || y > 46) continue;
    if (c.isWall(c.get(x, y)) || [c.get(x + r, y), c.get(x - r, y), c.get(x, y + r), c.get(x, y - r)].some(t => !t || c.isWall(t) || t === c.tok("bus") || t === c.tok("stream"))) continue;
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + 2.6)) continue;
    placed.push([x, y, r]);
    can(x + 0.5, y + 0.5, r);
  }

  // --- the resistor array between the west and centre buses (ceramic bars with colour bands), and a second run to the east
  const bandSets = [["resRed", "resBrown", "resGold"], ["resBrown", "resBlack", "resRed"], ["resGold", "resRed", "resBrown"]];
  for (let row = 0; row < 4; row++) { resistor(24, 36 + row * 3, 6, bandSets[row % 3]); }
  for (let row = 0; row < 4; row++) { resistor(35, 38 + row * 3, 6, bandSets[(row + 1) % 3]); }

  // --- east: the RAM canyon. two DIMM sticks stand on end, a two-wide aisle between them
  const dimm = (x0, y0, w, h) => {
    box(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, "dimm"));
    for (let y = y0 + 2; y < y0 + h - 7; y += 6) box(x0, y, x0 + w - 1, y + 3, (x, y2) => c.set(x, y2, "dimmChip"));
    box(x0, y0 + h - 2, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, "contact"));
  };
  dimm(53, 9, 3, 33);
  dimm(59, 9, 3, 33);
  chip(52, 44, 3, 3, { pins: "ew", mark: false });                                           // a small package at the canyon's mouth

  // --- the mounting holes
  for (const [mx, my] of [[3, 3], [W - 4, 3], [3, 45], [W - 4, 45]]) { c.disc(mx + 0.5, my + 0.5, 1.8, "screw"); c.set(mx, my, "screwHole"); }

  // --- a handful of independent IC packages: the quiet "town" of the board
  chip(19, 40, 4, 3, { pins: "ns" }); chip(44, 41, 5, 3, { pins: "ns" }); chip(5, 5, 3, 3, { pins: "ew", mark: false });
  chip(34, 3, 8, 3, { pins: "ns" }); chip(20, 3, 8, 3, { pins: "ns" });
  c.paint((x, y) => c.isWall(c.get(x, y)) && c.get(x, y) === c.tok("mask") && c.noise(x, y, 2, 1) > 0.9, "ic");
  c.seal("mask");

  // ---------------------------------------------------------------- the landmark core goes down before any route is laid, so every route goes round it
  placeAll(c, [["core", CX, CY]], { snap: 0 });
  placeAll(c, [["memStackGold", CX - 2, CY - 2], ["memStackGold", CX + 2, CY - 2], ["memStackGold", CX - 2, CY + 2], ["memStackGold", CX + 2, CY + 2]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 32, 52), gate = near(c, CX, 29), access = near(c, CX, 22), exit = near(c, CX, 2);
  const forest = near(c, 13, 30), canyon = near(c, 57, 26), resistors = near(c, 31, 41), north = near(c, 47, 4), ground = near(c, 8, 42);
  const west = near(c, 19, 18), east = near(c, 45, 18);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 4 }),
    toCore: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 3 }),
    toExit: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    toForest: routeBetween(c, [entry.x, entry.y], [forest.x, forest.y], { wide: 2 }),
    toCanyon: routeBetween(c, [entry.x, entry.y], [canyon.x, canyon.y], { wide: 2 }),
    toResistors: routeBetween(c, [gate.x, gate.y], [resistors.x, resistors.y], { wide: 2 }),
    toNorth: routeBetween(c, [exit.x, exit.y], [north.x, north.y], { wide: 2 }),
    toGround: routeBetween(c, [forest.x, forest.y], [ground.x, ground.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gate, access, exit, forest, canyon, resistors, north, ground, west, east].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["pillar", 27, 13], ["pillar", 37, 13], ["pillar", 27, 23], ["pillar", 37, 23], ["pyramid", 27, CY], ["pyramid", 37, CY]], { snap: 1 });
  // firewall nodes stand at the four gates of the socket
  placeAll(c, [["firewall", 30, FR[1] + 3], ["firewall", 34, FR[1] + 3], ["firewall", 30, FR[3] - 3], ["firewall", 34, FR[3] - 3], ["firewall", FR[0] + 3, 16], ["firewall", FR[0] + 3, 20], ["firewall", FR[2] - 3, 16], ["firewall", FR[2] - 3, 20]], { snap: 1 });
  // signal towers mark the milestones of the centre bus
  placeAll(c, [["tower", CX - 4, 44], ["tower", CX + 4, 44], ["tower", CX - 4, 38], ["tower", CX + 4, 38], ["terminal", CX + 3, 51], ["obelisk", CX - 3, 51]], { snap: 1 });
  // memory around the canyon, glitch cubes where the copper pour has gone wrong
  placeAll(c, [["memStack", 51, 12], ["memStack", 51, 22], ["memStack", 51, 32], ["memStack", 56, 8], ["memStack", 57, 43], ["node", 56, 17], ["node", 56, 35]], { snap: 1 });
  placeAll(c, [["glitch", 20, 28], ["glitch", 8, 40], ["neon", 38, 44], ["neon", 26, 46], ["pillarGold", 44, 36], ["pillarGold", 20, 36], ["glitch", 47, 30], ["neon", 5, 30]], { snap: 1 });

  // ================================================================ decoration
  // silkscreen near components, packets along the buses, circuit traces on the substrate
  placeDecos(c, [["binary", 18, 41], ["binary", 43, 42], ["binaryGold", 29, 4], ["binaryGold", 43, 4], ["binary", 6, 14], ["cursor", CX + 2, 50], ["scan", 31, FR[1] + 4], ["scan", 33, FR[3] - 4], ["pulse", CX - 1, CY - 1], ["pulse", CX + 1, CY + 1], ["pulseGold", CX, CY - 3], ["pulseGold", CX, CY + 3], ["wire", 28, CY - 2], ["wire", 36, CY + 2]]);
  for (let y = 46; y >= 34; y -= 4) { c.deco("arrow", CX, y); c.deco("packets", CX - 1, y + 2); c.deco("packets", CX + 1, y + 1); }
  for (let y = 40; y >= 24; y -= 5) { c.deco("arrow", y > 36 ? 14 : 22, y); c.deco("arrow", y > 36 ? 50 : 42, y); }
  c.scatterDeco(["trace"], { region: (x, y) => c.isFloorAt(x, y) && !(x >= FR[0] && x <= FR[2] && y >= FR[1] && y <= FR[3]) && y < 47, count: 60, spacing: 3, allowOn: s => [c.tok("pcb"), c.tok("pcbDeep"), c.tok("pcbMask"), c.tok("pcbLight")].includes(s) });
  c.scatterDeco(["traceGold", "packets"], { region: (x, y) => c.isFloorAt(x, y) && x >= 25 && x <= 39 && y >= 11 && y <= 25, count: 9, spacing: 3 });
  c.scatterDeco(["ripple"], { region: (x, y) => c.get(x, y) === c.tok("stream"), count: 5, spacing: 3 });
  c.scatterDeco(["noise", "voxel"], { region: (x, y) => c.isFloorAt(x, y) && x < 11 && y > 26, count: 8, spacing: 3 });
  c.scatterDeco(["spark"], { region: (x, y) => c.isFloorAt(x, y) && x >= FR[0] && x <= FR[2] && y >= FR[1] && y <= FR[3] && !(x >= 25 && x <= 39 && y >= 11 && y <= 25), count: 8, spacing: 4 });

  const repair = c.ensureConnected(() => "mask");

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 11, "#9ae6ff", 0.7, { flicker: 0.04 });                   // the die
  c.light(CX + 0.5, CY + 0.5, 4, "#ffffff", 0.4);
  for (const [x, y] of [[CX, 43], [CX, 36], [14, 43], [50, 43]]) c.light(x + 0.5, y + 0.5, 6, "#ffd870", 0.4, { flicker: 0.06 });
  for (const [x, y] of [[20, 20], [44, 20], [32, 6], [32, 30]]) c.light(x + 0.5, y + 0.5, 5, "#ff9a3a", 0.35, { flicker: 0.1 });
  c.light(56.5, 26.5, 9, "#4affa0", 0.35);                                               // the RAM canyon: green activity LEDs
  c.light(12.5, 28.5, 10, "#4a8aff", 0.3);                                                // under the capacitor cans
  c.light(8.5, 7.5, 6, "#e8ecf4", 0.3);                                                   // the coin cell
  c.light(32.5, 52.5, 8, "#ffe27a", 0.5);                                                 // the edge connector

  const scene = makeScene({
    id: "fm29-01-board-glow",
    name: "基板世界 — 通電",
    description: "A powered board: green substrate, gold traces, the cyan breath of the die, red-orange firewall LEDs at the gates and a faint scanline over everything.",
    theme: "core:scene-neon-cyber",
    palette: { base: "#0a2c1a", secondary: "#17623a", line: "#46d884", accent: "#e8b030", emissive: "#e0fbff", outline: "#04140c", body: "#1e3a6a", surface: "#3a78c8", trim: "#6a4a14", metal: "#7a7488", fabric: "#2858c0", detail: "#d8dce6", panel: "#17623a", light: "#9ae6ff" },
    ambientColor: "#9ad8b8",
    ambientIntensity: 0.58,
    grading: [{ type: "color-tint", color: "#7affc0", strength: 0.08 }, { type: "scanlines", strength: 0.16, size: 2 }, { type: "light-bloom", strength: 0.34, blur: 1.6 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["hub", "layered"],
    densityClass: "high",
    themeStatement: "巨大なコンピュータの基板が一つの大陸になっている。南の端子（金メッキのエッジコネクタ）に着き、三本の金のバスを北へ辿ってCPUソケットへ入る。放熱フィンの枠の四つの門、銀のピンの森、そして金の蓋をかぶった青いダイと光る論理コア。西にコンデンサの森、東にDIMMメモリの谷、中央に抵抗アレイ。",
    primaryLandmark: { description: "基板中央のCPUソケット：放熱フィンの枠、銀のソケットピンの森、金のヒートスプレッダの下で光る論理コアとメモリスタックのダイ", cells: [[FR[0], FR[1]], [FR[2], FR[3]]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南のエッジコネクタ（金メッキ端子）の中央" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ダイの南、論理コアの手前" },
      exit: { ...exit, passableRequired: true, note: "CPUの北、基板の上端" },
      exits: [],
      secondaryLandmarks: [{ id: "southGate", ...gate, note: "CPUソケット南門" }, { id: "capacitorForest", ...forest, note: "西のコンデンサの森" }, { id: "ramCanyon", ...canyon, note: "東のDIMMメモリの谷" }, { id: "resistorArray", ...resistors, note: "抵抗アレイ（カラーコードの梁）" }, { id: "groundRiver", ...ground, note: "西端のデータの川" }],
      activityZones: [{ id: "dieFloor", ...near(c, 28, 22) }],
      quietZones: [{ id: "crystalCorner", ...north }]
    },
    requiredConnections: [["entry", "southGate"], ["southGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "capacitorForest"], ["entry", "ramCanyon"], ["southGate", "resistorArray"], ["exit", "crystalCorner"], ["capacitorForest", "groundRiver"]],
    protectedRoutes: [
      protectedRoute(c, { id: "connector-to-gate", from: "entry", to: "southGate", waypoints: routes.toGate, purpose: "エッジコネクタから中央のバスを北へ、CPU南門まで" }),
      protectedRoute(c, { id: "gate-to-core", from: "southGate", to: "primaryLandmarkAccess", waypoints: routes.toCore, purpose: "南門からピンの森の十字の通路を抜けダイの論理コアへ" }),
      protectedRoute(c, { id: "core-to-top", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toExit, purpose: "コアから北の門を抜けて基板の上端へ" }),
      protectedRoute(c, { id: "connector-to-forest", from: "entry", to: "capacitorForest", waypoints: routes.toForest, purpose: "西のバス沿いにコンデンサの森へ" }),
      protectedRoute(c, { id: "connector-to-canyon", from: "entry", to: "ramCanyon", waypoints: routes.toCanyon, purpose: "東のバス沿いにメモリの谷の通路へ" }),
      protectedRoute(c, { id: "gate-to-resistors", from: "southGate", to: "resistorArray", waypoints: routes.toResistors, purpose: "南門の前から抵抗アレイの間へ" }),
      protectedRoute(c, { id: "top-to-crystal", from: "exit", to: "crystalCorner", waypoints: routes.toNorth, purpose: "上端の通路を東の水晶の陰へ" }),
      protectedRoute(c, { id: "forest-to-river", from: "capacitorForest", to: "groundRiver", waypoints: routes.toGround, purpose: "森を南西へ抜けてデータの川の岸へ" })
    ],
    visualSelfQa: SELF_QA["fm29-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-01");
  return { c, scene, review, repair, routes };
}

export function boardSource() {
  const { c, scene, review } = designBoard();
  return toSource(c, {
    canonicalId: "FM29-01",
    id: "fm29-01",
    name: "巨大コンピュータ基板世界",
    description: "巨大なコンピュータの基板の上。エッジコネクタから金のバスを北へ辿り、放熱フィンの枠とソケットピンの森に囲まれたCPUのダイと光る論理コアへ至る。西にコンデンサの森、東にDIMMメモリの谷。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "circuit-board", "cpu", "hub", "machine-world"],
    visualScene: scene.id,
    audioScene: "fantasy-arcane:audio-clockwork-archive",
    package: PACKAGE,
    scene,
    review
  });
}
