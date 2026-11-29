// FM29-07 壊れたゲーム世界 — the broken game.
//
// A perfectly ordinary JRPG overworld, as seen by a game that has stopped rendering it:
// the land has come apart into islands in a black void with a wireframe grid, and each
// island is broken in its own way. The spawn island is still fine; a village is torn in
// scan-line bands; a grey-box level of prototype boxes hangs in the north-west; an
// entire plain has lost its texture (magenta and black); two bridges are corrupted
// stripes and one is a loading bar stuck at sixty percent. In the middle, the castle is
// half drawn — stone, battlements and a red carpet to the west of a straight seam, a
// cyan wireframe of the same castle to the east — with the origin marker (0, 0, 0)
// stuck in its courtyard. Fragmented; the only map where the walls are not an
// architecture but the edge of what the game bothered to draw.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 60;
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
const inPoly = (x, y, pts) => { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y + 0.5) !== (yj > y + 0.5) && (x + 0.5) < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };

const CAS = { x0: 25, y0: 7, x1: 47, y1: 29 };
const SEAM = 36;

export function designBroken() {
  const c = new Canvas({ width: W, height: H, seed: 2907 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  const CYAN = { metal: "#031418", secondary: "#08323a", panel: "#0e6a78", light: "#5af0ff", warning: "#ff30ff", emissive: "#d8fdff", outline: "#010a0c" };
  const GLITCH = { metal: "#10081c", secondary: "#3a0a5a", panel: "#c01898", light: "#58ffe0", warning: "#ffee30", emissive: "#ffffff", outline: "#06020a" };
  K.pw("void", "#05050a"); K.pw("voidGrid", "#0a2a30"); K.pw("voidNaN", "#1a0a28");
  K.pf("mtM", "#ff10ff", 1.1, 1.1); K.pf("mtK", "#0a0a0c", 0.5, 0.4);
  K.pw("wmtM", "#ff10ff"); K.pw("wmtK", "#0a0a0c");
  K.sf("grass", "surface-grass", look("#68b848", 1, 1.08)); K.sf("grassB", "surface-grass", look("#7ac858", 1, 1.12)); K.sf("grassDeep", "surface-grass", look("#4a9a3a", 1, 0.92));
  K.sf("trail", "surface-trail", look("#d0b080", 0.9, 1.05)); K.sf("cobble", "surface-cobblestone", look("#b8b0a0", 0.8, 1.02)); K.sf("dirt", "surface-dirt", look("#b08a5a", 0.9, 1));
  K.sf("leaf", "surface-forest-floor", look("#5a8a3a", 1, 0.95)); K.pf("zA", "#4a9a3a", 1, 1); K.pf("zB", "#6aba48", 1, 1.1);
  K.pf("greyA", "#b4b4be", 0.3, 1); K.pf("greyB", "#9c9ca8", 0.3, 0.92); K.pf("devOrange", "#f08a30", 1.1, 1.08); K.pf("devLine", "#d8d8e0", 0.2, 1.1);
  K.pf("loadFull", "#3a8ae8", 1.1, 1.1); K.pf("loadHot", "#8ac8ff", 0.9, 1.2); K.pf("loadEmpty", "#2a2a36", 0.4, 0.6); K.pf("loadEdge", "#c8c8d8", 0.3, 1);
  K.pf("stairA", "#7ab858", 1, 1.05); K.pf("stairB", "#a89a60", 0.9, 1); K.pf("flag", "#b8b8c4", 0.4, 1.02); K.pf("flagB", "#a0a0ae", 0.4, 0.92); K.pf("carpet", "#b82a3a", 1.1, 0.96);
  K.cf("wireFloor", "wireframe-floor", CYAN); K.cf("glitchFloor", "glitch-floor", GLITCH); K.cf("pixelFloor", "pixel-floor", GLITCH); K.cf("scanFloor", "scanline-floor", CYAN);
  K.cf("memBlock", "memory-block", CYAN); K.cf("dataStream", "data-stream", CYAN);
  K.cw("wireWall", "hologram-partition", CYAN); K.cw("glitchWall", "glitch-wall", GLITCH); K.cw("voxelWall", "voxel-wall", CYAN);
  // the half castle: textured stone on the west, flat red roofs, brick houses
  K.pw("stoneA", "#9a9aa8"); K.pw("stoneB", "#82828f"); K.pw("stoneC", "#b0b0bc"); K.pw("roofRed", "#c8503a"); K.pw("roofDark", "#8a3a2a"); K.pw("brickA", "#b8704a"); K.pw("brickB", "#9a5a3a"); K.pw("window", "#f8d868"); K.pw("door", "#6a4a2a");
  K.pw("boxA", "#c8c8d0"); K.pw("boxB", "#aaaab6"); K.pw("boxTop", "#f08a30"); K.pw("boxDark", "#7a7a88"); K.pw("hedge", "#4a8a3a"); K.pw("mask", "#05050a");

  const obj = (hex, surface) => ({ body: hex, surface, trim: "#2a2a30", metal: "#c8ccd8", fabric: surface, emissive: "#fff4d0", outline: "#101014" });
  K.o("tree", "broadleaf-tree"); K.o("pine", "conifer-tree"); K.o("well", "well", obj("#8a8a98", "#c0c0cc")); K.o("stall", "market-stall", obj("#c8503a", "#f8f0e0")); K.o("crate", "crate-stack", obj("#a8784a", "#d8a870"));
  K.o("barrel", "barrel-stack", obj("#8a5a3a", "#c08a5a")); K.o("cart", "handcart", obj("#8a5a3a", "#c08a5a")); K.o("bench", "bench", obj("#8a5a3a", "#c08a5a")); K.o("statue", "knight-statue", obj("#9a9aa8", "#c8c8d4"));
  K.o("throne", "throne", obj("#b82a3a", "#e8584a")); K.o("column", "stone-column", obj("#a8a8b4", "#d4d4de")); K.o("lantern", "stone-lantern", obj("#a8a8b4", "#d4d4de"));
  K.o("glitch", "glitch-cube", GLITCH); K.o("glitchCyan", "glitch-cube", CYAN); K.o("voidAnchor", "void-anchor", GLITCH); K.o("node", "portal-node", GLITCH); K.o("memStack", "memory-stack", CYAN);
  K.o("neon", "neon-block", GLITCH); K.o("firewall", "firewall-node", GLITCH); K.o("signal", "signal-tower", CYAN); K.o("data", "data-pillar", CYAN); K.o("wirePyramid", "wireframe-pyramid", CYAN);
  K.o("block", "giant-toy-block", obj("#c8c8d0", "#e8e8f0")); K.o("hedgeObj", "hedge-block", obj("#4a8a3a", "#78b848"));

  K.d("glitchFrag", "glitch-fragments", GLITCH); K.d("noise", "pixel-noise", GLITCH); K.d("voxel", "voxel-debris", CYAN); K.d("portalPix", "portal-pixels", GLITCH); K.d("code", "code-rain", CYAN);
  K.d("binary", "binary-glyph", CYAN); K.d("cursor", "cursor-symbol", CYAN); K.d("wire", "wireframe-shape", CYAN); K.d("ripple", "latency-ripple", CYAN); K.d("packets", "data-packets", CYAN);
  K.d("flower", "flower"); K.d("tuft", "grass-tuft"); K.d("daisy", "daisy"); K.d("sign", "signboard"); K.d("fern", "fern"); K.d("rubble", "rubble"); K.d("pebble", "pebble-cluster"); K.d("scan", "scan-beam", CYAN);

  // ------------------------------------------------------------------ helpers
  const poly = (pts, token) => c.paint((x, y) => inPoly(x, y, pts), token);
  const checker = (x0, y0, x1, y1, cell = 2) => box(x0, y0, x1, y1, (x, y) => { if (c.isFloorAt(x, y)) c.set(x, y, (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? "mtM" : "mtK"); });
  const tear = (ya, yb, xa, xb, amount, seed) => {
    for (let y = ya; y <= yb; y++) {
      const dx = Math.round((hash2(y, seed, 5) - 0.5) * 2 * amount);
      if (!dx) continue;
      const row = []; for (let x = xa - amount; x <= xb + amount; x++) row.push(c.get(x, y));
      for (let x = xa; x <= xb; x++) { const src = row[x - dx - (xa - amount)]; if (src && c.legend.floor[src] && c.isFloorAt(x, y)) c.set(x, y, c.chars.terrain.get(src)); }
    }
  };

  // ================================================================ terrain
  c.fillAll("void");
  c.paint((x, y) => x % 4 === 0 || y % 4 === 0, "voidGrid");
  c.paint((x, y) => hash2(x, y, 3) > 0.985, "voidNaN");

  const A = [[26, 45], [47, 43], [49, 57], [24, 57]], B = [[3, 29], [20, 31], [23, 41], [21, 50], [5, 48]];
  const C = [[21, 5], [52, 4], [53, 32], [46, 35], [22, 33]], D = [[55, 12], [69, 13], [68, 33], [56, 34]];
  const E = [[58, 38], [69, 37], [69, 52], [59, 53]], F = [[3, 5], [19, 4], [20, 25], [4, 26]];
  // islands: ordinary ground first
  poly(A, "grass"); poly(B, "grass"); poly(C, "grass"); poly(D, "leaf"); poly(E, "grass"); poly(F, "greyA");
  for (const isl of [A, B, C]) c.paint((x, y) => inPoly(x, y, isl) && c.noise(x, y, 4, 2) > 0.62, "grassB");
  c.paint((x, y) => inPoly(x, y, A) && c.noise(x + 6, y, 3, 2) > 0.74, "grassDeep");
  // bridges
  box(34, 33, 38, 44, (x, y) => c.set(x, y, Math.floor((y - 33) / 3) % 2 ? "stairB" : "stairA"));                       // texture-streaming stair: A -> C
  box(34, 33, 38, 44, (x, y) => { if (((x * 2 + y) % (4 - Math.floor((y - 33) / 4))) === 0) c.set(x, y, "mtM"); });
  box(21, 46, 27, 49, (x, y) => c.set(x, y, (x + y) % 3 === 0 ? "glitchFloor" : "pixelFloor"));                       // A <-> B: corrupted stripes
  box(46, 48, 58, 50, (x, y) => c.set(x, y, "loadEmpty"));                                                              // A -> E: the loading bar
  box(47, 49, 55, 49, (x, y) => c.set(x, y, x < 54 ? "loadFull" : "loadHot")); box(46, 48, 58, 48, (x, y) => c.set(x, y, "loadEdge")); box(46, 50, 58, 50, (x, y) => c.set(x, y, "loadEdge"));
  box(52, 20, 56, 23, (x, y) => c.set(x, y, (x + y) % 2 ? "wireFloor" : "scanFloor"));                                  // C <-> D: wireframe bridge
  box(8, 25, 11, 30, (x, y) => c.set(x, y, (x + y) % 2 ? "greyA" : "greyB"));                                           // B <-> F: grey box ramp
  box(19, 10, 22, 13, (x, y) => c.set(x, y, (x + y) % 2 ? "greyA" : "greyB"));                                          // F <-> C
  box(61, 33, 64, 38, (x, y) => c.set(x, y, (x + y) % 3 === 0 ? "glitchFloor" : "dataStream"));                         // D <-> E

  // --- island A: the spawn, still fine: a trail, flowers, a signpost, trees
  c.stroke([[36, 56], [36, 50], [36, 45]], 1.5, "trail");
  // --- island B: a village torn apart
  c.stroke([[6, 36], [13, 36], [20, 40]], 1.2, "cobble");
  const house = (x0, y0, w, h, roof, wall) => { box(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, y - y0 < 2 ? roof : wall)); box(x0, y0 + h - 1, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, "brickB")); for (let x = x0 + 1; x < x0 + w - 1; x += 2) c.set(x, y0 + 2, "window"); c.set(x0 + (w >> 1), y0 + h - 1, "trail"); };
  house(5, 32, 6, 4, "roofRed", "brickA"); house(14, 32, 5, 4, "roofRed", "brickA"); house(6, 40, 5, 4, "roofDark", "brickA"); house(15, 43, 5, 4, "roofRed", "brickA");
  for (let x = 6; x < 11; x++) for (let y = 32; y < 34; y++) if ((x + y) % 2) c.set(x, y, "wmtM");                                    // a roof that lost its texture
  // --- island F: the grey box
  c.paint((x, y) => inPoly(x, y, F) && (x + y) % 2 === 0, "greyB");
  c.paint((x, y) => inPoly(x, y, F) && (x % 8 === 3 || y % 8 === 3), "devLine");
  c.paint((x, y) => inPoly(x, y, F) && x % 8 === 3 && y % 8 === 3, "devOrange");
  for (const [x0, y0, w, h] of [[6, 8, 4, 3], [13, 9, 3, 5], [7, 15, 5, 3], [14, 18, 4, 4], [6, 21, 3, 3]]) box(x0, y0, x0 + w - 1, y0 + h - 1, (x, y) => c.set(x, y, y === y0 ? "boxTop" : (x + y) % 2 ? "boxA" : "boxB"));
  // --- island D: the forest where objects clip: a hedge wall with trees pushed into it
  box(60, 17, 66, 19, (x, y) => c.set(x, y, "hedge")); c.paint((x, y) => inPoly(x, y, D) && c.noise(x, y, 3, 2) > 0.7 && (x + y) % 2 === 0, "zA");
  c.paint((x, y) => inPoly(x, y, D) && (y % 2 === 0) && x > 62 && y > 24 && y < 31, (x, y) => ((x + y) % 4 < 2 ? "zA" : "zB"));    // z-fighting: two greens flickering
  // --- island E: the whole plain has lost its texture
  checker(58, 38, 69, 53, 2);
  c.paint((x, y) => inPoly(x, y, E) && hash2(x, y, 4) > 0.94, "grass");
  // --- the castle: half stone, half wireframe, one straight seam
  box(CAS.x0, CAS.y0, CAS.x1, CAS.y1, (x, y) => {
    const west = x < SEAM, edge = Math.min(x - CAS.x0, CAS.x1 - x, y - CAS.y0, CAS.y1 - y);
    if (edge < 2) c.set(x, y, west ? ((x + y) % 2 ? "stoneA" : "stoneB") : "wireWall");
    else c.set(x, y, west ? ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? "flag" : "flagB") : ((x + y) % 2 ? "wireFloor" : "scanFloor"));
  });
  box(CAS.x0, CAS.y0, CAS.x1, CAS.y0, (x, y) => c.set(x, y, x < SEAM ? (x % 2 ? "stoneC" : "stoneB") : "wireWall"));        // battlements
  box(SEAM, CAS.y0, SEAM, CAS.y1, (x, y) => { if (c.isFloorAt(x, y)) c.set(x, y, "devLine"); });                              // the seam of the render
  for (const [tx, ty, west] of [[CAS.x0 - 1, CAS.y0 - 1, true], [CAS.x1 - 2, CAS.y0 - 1, false], [CAS.x0 - 1, CAS.y1 - 2, true], [CAS.x1 - 2, CAS.y1 - 2, false]]) box(tx, ty, tx + 3, ty + 3, (x, y) => c.set(x, y, west ? (y - ty < 1 ? "roofRed" : "roofDark") : "voxelWall"));
  box(35, 28, 37, 29, (x, y) => c.set(x, y, "carpet"));                                                                       // the gate, on the seam
  box(35, 24, 37, 27, (x, y) => c.set(x, y, x === 36 ? "devLine" : "carpet"));
  box(30, 10, 36, 20, (x, y) => c.set(x, y, "carpet")); box(32, 9, 34, 9, (x, y) => c.set(x, y, "carpet"));               // the red carpet runs into the west half's throne room
  box(CAS.x0 + 2, CAS.y0 + 2, CAS.x0 + 6, CAS.y0 + 5, (x, y) => c.set(x, y, (x + y) % 2 ? "mtM" : "mtK"));               // one chamber has no texture at all
  // a missing-texture triangle where the stone wall was never drawn
  for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) c.set(CAS.x0 + i, CAS.y1 - 1 - j, (i + j) % 2 ? "wmtM" : "wmtK");
  // the courtyard's keep: a wire cube on a pad, the origin marker on the seam
  box(41, 14, 45, 18, (x, y) => c.set(x, y, (x + y) % 2 ? "memBlock" : "dataStream"));
  // --- tearing: scan-line bands across the village and the spawn island, and some junk at the island edges
  tear(36, 41, 4, 22, 5, 11); tear(51, 54, 26, 46, 4, 17); tear(23, 27, 5, 18, 3, 23);
  c.paint((x, y) => c.isFloorAt(x, y) && !inPoly(x, y, E) && hash2(x, y, 8) > 0.992, (x, y) => ((x + y) % 2 ? "mtM" : "mtK"));
  c.seal("mask");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["throne", 32, 12], ["voidAnchor", SEAM, 18], ["statue", 28, 12], ["statue", 28, 19], ["column", 30, 22], ["column", 34, 22]], { snap: 0 });
  placeAll(c, [["glitchCyan", 40, 12], ["glitchCyan", 43, 21], ["wirePyramid", 38, 23], ["wirePyramid", 44, 12], ["memStack", 43, 16], ["data", 40, 26], ["data", 45, 26]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 36, 54), stair = near(c, 36, 40), gate = near(c, 36, 30), access = near(c, 36, 21), exit = near(c, 62, 24);
  const village = near(c, 13, 38), greybox = near(c, 11, 15), loading = near(c, 52, 49), plains = near(c, 63, 46), wireBridge = near(c, 54, 22), corrupt = near(c, 24, 47), rampB = near(c, 9, 28);
  const routes = {
    toStair: routeBetween(c, [entry.x, entry.y], [stair.x, stair.y], { wide: 2 }),
    toGate: routeBetween(c, [stair.x, stair.y], [gate.x, gate.y], { wide: 2 }),
    toCore: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 2 }),
    toWire: routeBetween(c, [access.x, access.y], [wireBridge.x, wireBridge.y], { wide: 2 }),
    toForest: routeBetween(c, [wireBridge.x, wireBridge.y], [exit.x, exit.y], { wide: 2 }),
    toCorrupt: routeBetween(c, [entry.x, entry.y], [corrupt.x, corrupt.y], { wide: 2 }),
    toVillage: routeBetween(c, [corrupt.x, corrupt.y], [village.x, village.y], { wide: 2 }),
    toRamp: routeBetween(c, [village.x, village.y], [rampB.x, rampB.y], { wide: 2 }),
    toGrey: routeBetween(c, [rampB.x, rampB.y], [greybox.x, greybox.y], { wide: 2 }),
    toLoading: routeBetween(c, [entry.x, entry.y], [loading.x, loading.y], { wide: 2 }),
    toPlains: routeBetween(c, [loading.x, loading.y], [plains.x, plains.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, stair, gate, access, exit, village, greybox, loading, plains, wireBridge, corrupt, rampB].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // island A: a normal start — trees, a sign, a well, a statue left in its default pose
  placeAll(c, [["tree", 28, 48], ["tree", 44, 47], ["pine", 29, 53], ["pine", 43, 53], ["statue", 33, 49], ["well", 40, 52], ["bench", 39, 49], ["lantern", 33, 52]], { snap: 1 });
  // island B: well, stall, carts, barrels; wireframe cubes where the models failed to load
  placeAll(c, [["well", 12, 38], ["stall", 8, 38], ["cart", 17, 38], ["crate", 12, 45], ["barrel", 18, 47], ["tree", 6, 45], ["tree", 19, 35], ["glitch", 9, 36], ["glitch", 16, 41], ["neon", 7, 43]], { snap: 1 });
  // island D: trees pushed through the hedge, a glitch cube among them, pines
  placeAll(c, [["tree", 61, 18], ["tree", 64, 19], ["pine", 58, 16], ["pine", 66, 26], ["pine", 58, 30], ["glitch", 62, 28], ["glitch", 65, 31], ["node", 66, 22], ["hedgeObj", 60, 24], ["hedgeObj", 67, 16]], { snap: 1 });
  // island E: the plains hold only a few lonely objects
  placeAll(c, [["voidAnchor", 62, 50], ["glitch", 66, 42], ["neon", 61, 41], ["firewall", 66, 48]], { snap: 1 });
  // island F: boxes of every size, a prototype door
  placeAll(c, [["block", 8, 12], ["block", 11, 19], ["block", 15, 15], ["block", 5, 18], ["signal", 11, 8]], { snap: 1 });
  // decoration: the glitch language: noise at the tears, code at the wireframe, flowers on the good ground
  placeDecos(c, [["cursor", 35, 49], ["binary", 38, 48], ["sign", 33, 50], ["scan", 36, 31], ["code", 41, 20], ["code", 43, 24], ["binary", 39, 18], ["cursor", 37, 17], ["wire", 42, 14], ["ripple", 42, 17], ["packets", 45, 17], ["glitchFrag", 24, 47], ["noise", 26, 48]]);
  c.scatterDeco(["flower", "tuft", "daisy", "fern"], { region: (x, y) => (inPoly(x, y, A) || inPoly(x, y, B) || inPoly(x, y, C) && x < SEAM) && c.isFloorAt(x, y), allowOn: s => [c.tok("grass"), c.tok("grassB"), c.tok("grassDeep"), c.tok("leaf")].includes(s), count: 36, spacing: 2.8 });
  c.scatterDeco(["glitchFrag", "noise", "voxel", "portalPix"], { region: (x, y) => c.isFloorAt(x, y), count: 60, spacing: 3.5 });
  c.scatterDeco(["code", "binary", "wire"], { region: (x, y) => c.isFloorAt(x, y) && x > SEAM && x < 50 && y > 6 && y < 30, count: 14, spacing: 3 });
  c.scatterDeco(["rubble", "pebble"], { region: (x, y) => c.isFloorAt(x, y) && inPoly(x, y, B), count: 8, spacing: 4 });

  const repair = c.ensureConnected(() => "void");

  // ================================================================ lights
  c.light(SEAM + 0.5, 18.5, 9, "#ffffff", 0.55, { flicker: 0.1 });                       // the origin marker
  c.light(42.5, 16.5, 12, "#5af0ff", 0.5, { flicker: 0.08 });                             // the wireframe half
  c.light(30.5, 15.5, 10, "#ffcf90", 0.45);                                               // the textured half's throne room
  c.light(63.5, 45.5, 12, "#ff30ff", 0.45, { flicker: 0.1 });                             // the missing-texture plain
  c.light(52.5, 49.5, 6, "#8ac8ff", 0.5);                                                 // the loading bar
  c.light(11.5, 15.5, 11, "#ffe8c8", 0.4);                                                // the grey box
  c.light(13.5, 38.5, 10, "#ffd890", 0.3, { flicker: 0.06 });                             // the village
  c.light(36.5, 52.5, 9, "#fff4d8", 0.45);                                                // the spawn island
  c.light(61.5, 24.5, 9, "#58ffe0", 0.3);                                                 // the clipped forest

  const scene = makeScene({
    id: "fm29-07-render-fault",
    name: "壊れたゲーム世界 — 描画不良",
    description: "A display that has started to fail: a faint red-blue channel split, film-like noise and a hint of pixelation over a dark void.",
    theme: "core:scene-neon-cyber",
    palette: { base: "#05050a", secondary: "#1a0a28", line: "#5af0ff", accent: "#ff10ff", emissive: "#ffffff", outline: "#010a0c", body: "#9a9aa8", surface: "#c8c8d4", trim: "#2a2a30", metal: "#c8ccd8", fabric: "#0e6a78", detail: "#f08a30", panel: "#0e6a78", light: "#5af0ff" },
    ambientColor: "#d8d8ff",
    ambientIntensity: 0.7,
    grading: [{ type: "chromatic-offset", strength: 0.24, offset: 0.5 }, { type: "noise", strength: 0.12 }, { type: "pixelation", strength: 0.1, size: 2 }, { type: "light-bloom", strength: 0.26, blur: 1.4 }, { type: "vignette", strength: 0.24 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "壊れたゲーム世界。描画が止まったRPGの世界が、黒い虚空とワイヤーフレームの格子に浮かぶ島々に割れている。無傷の初期島、走査線にちぎれた村、プロトタイプの灰色の箱の島、テクスチャが失われたマゼンタと黒の平原、文字化けの橋とロード中で止まった橋。中央の城は半分だけ描画され、直線の継ぎ目の西は石と赤い絨毯、東はシアンのワイヤーフレーム、中庭には原点の目印。",
    primaryLandmark: { description: "中央の半分だけ描画された城：直線の継ぎ目の西は石壁と胸壁と赤い絨毯と玉座、東は同じ城のシアンのワイヤーフレーム、継ぎ目の中庭に原点の目印", cells: [[CAS.x0, CAS.y0], [CAS.x1, CAS.y1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "初期島の踏み跡、無傷の風景" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "城の中庭、継ぎ目の上の原点の目印の手前" },
      exit: { ...exit, passableRequired: true, note: "東の森の島、ヘッジにめり込んだ木々" },
      exits: [],
      secondaryLandmarks: [{ id: "streamingStair", ...stair, note: "解像度が上がっていくテクスチャストリーミングの階段" }, { id: "castleGate", ...gate, note: "継ぎ目の上の城門" }, { id: "wireBridge", ...wireBridge, note: "城から森へのワイヤーフレームの橋" }, { id: "tornVillage", ...village, note: "走査線にちぎれた村" }, { id: "greyBox", ...greybox, note: "灰色の箱のプロトタイプ島" }, { id: "loadingBar", ...loading, note: "60%で止まったロードバー" }, { id: "missingPlains", ...plains, note: "テクスチャのない平原" }, { id: "corruptedBridge", ...corrupt, note: "文字化けの橋" }],
      activityZones: [{ id: "seamCourt", ...near(c, 38, 20) }],
      quietZones: [{ id: "plainsEdge", ...near(c, 66, 50) }]
    },
    requiredConnections: [["entry", "streamingStair"], ["streamingStair", "castleGate"], ["castleGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "wireBridge"], ["wireBridge", "exit"], ["entry", "corruptedBridge"], ["corruptedBridge", "tornVillage"], ["tornVillage", "greyBox"], ["entry", "loadingBar"], ["loadingBar", "missingPlains"], ["missingPlains", "plainsEdge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "spawn-to-stair", from: "entry", to: "streamingStair", waypoints: routes.toStair, purpose: "初期島の踏み跡から北のストリーミングの階段へ" }),
      protectedRoute(c, { id: "stair-to-gate", from: "streamingStair", to: "castleGate", waypoints: routes.toGate, purpose: "階段を上り城門へ" }),
      protectedRoute(c, { id: "gate-to-origin", from: "castleGate", to: "primaryLandmarkAccess", waypoints: routes.toCore, purpose: "城門の赤い絨毯を継ぎ目に沿って中庭の原点の目印へ" }),
      protectedRoute(c, { id: "origin-to-wire", from: "primaryLandmarkAccess", to: "wireBridge", waypoints: routes.toWire, purpose: "中庭の東半分を抜けワイヤーフレームの橋へ" }),
      protectedRoute(c, { id: "wire-to-forest", from: "wireBridge", to: "exit", waypoints: routes.toForest, purpose: "橋を渡り東の森の島へ" }),
      protectedRoute(c, { id: "spawn-to-corrupt", from: "entry", to: "corruptedBridge", waypoints: routes.toCorrupt, purpose: "初期島から西の文字化けの橋へ" }),
      protectedRoute(c, { id: "corrupt-to-village", from: "corruptedBridge", to: "tornVillage", waypoints: routes.toVillage, purpose: "橋を渡りちぎれた村の中へ" }),
      protectedRoute(c, { id: "village-to-grey", from: "tornVillage", to: "greyBox", waypoints: [...routes.toRamp, ...routes.toGrey.slice(1)], purpose: "村から北の灰色の箱の島へ" }),
      protectedRoute(c, { id: "spawn-to-loading", from: "entry", to: "loadingBar", waypoints: routes.toLoading, purpose: "初期島から東のロードバーへ" }),
      protectedRoute(c, { id: "loading-to-plains", from: "loadingBar", to: "missingPlains", waypoints: routes.toPlains, purpose: "ロードバーを渡りテクスチャのない平原へ" })
    ],
    visualSelfQa: SELF_QA["fm29-07"],
    intendedEnclosures: []
  };
  review.protectedRoutes.push(protectedRoute(c, { id: "plains-to-edge", from: "missingPlains", to: "plainsEdge", waypoints: routeBetween(c, [plains.x, plains.y], [review.anchors.quietZones[0].x, review.anchors.quietZones[0].y], { wide: 2 }), purpose: "平原の端の静かな隅へ" }));
  review.requiredConnections.push(["missingPlains", "plainsEdge"]);
  debugDump(c, "fm29-07");
  return { c, scene, review, repair, routes };
}

export function brokenSource() {
  const { c, scene, review } = designBroken();
  return toSource(c, {
    canonicalId: "FM29-07",
    id: "fm29-07",
    name: "壊れたゲーム世界",
    description: "描画が止まったRPGの世界。虚空に浮かぶ島々、マゼンタと黒のテクスチャのない平原、60%で止まったロードバー、そして半分だけ描画された城。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "broken-game", "glitch", "fragmented", "missing-texture"],
    visualScene: scene.id,
    audioScene: "fantasy-infernal:audio-fractured-dream-halls",
    package: PACKAGE,
    scene,
    review
  });
}
