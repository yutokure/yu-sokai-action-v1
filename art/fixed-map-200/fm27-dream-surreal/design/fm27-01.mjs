// FM27-01 無限に続く白い廊下 — a white corridor that has no end, and a door inside a door inside a door.
//
// Two ideas hold the map. Outside, a five-cell-wide white corridor runs round a rectangular block and
// closes on itself: the same doors, the same lights, the same benches every few steps, so that walking it
// never arrives anywhere (a Ring, deliberately repetitive; the repetition is the subject, and a few doors
// stand open on rooms that cannot be there: a tree, a lone chair facing the wall, a pond, a dune ...).
// Inside, seven nested rectangular walls - each a different white material, each with a doorway in the
// middle of its north and south side that is narrower than the last - make a straight tunnel of doorframes
// down the map's axis (the infinite regress of a Droste picture). At the end of the tunnel, in the smallest
// room, one small gold door stands in a warm light: the Primary Landmark. From the spawn on the south
// corridor the first doorway is three steps ahead, and the tunnel of nested frames recedes from it.
// Low density: white is the colour, emptiness is the material.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 108, H = 76;
const P = 5;                        // outer corridor starts here
const RINGS = 7;                     // nested walls r = 0 .. 6
const OPEN = [10, 8, 8, 6, 6, 4, 4]; // doorway width of each ring (the regress narrows)

export function designWhiteCorridor() {
  const c = new Canvas({ width: W, height: H, seed: 2701 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);
  const POLISH = "surface-snow-as-wall";

  // ---- walls: every ring is another white
  const shell = K.sw("shell", POLISH, tint("#fbf9f4", 0.06, 1.5));
  const shellShade = K.sw("shellShade", POLISH, tint("#e4e1dc", 0.06, 1.3));
  const door = K.sw("door", POLISH, tint("#ebe2cf", 0.35, 1.08));
  const doorFrame = K.sw("doorFrame", POLISH, tint("#bcb6c8", 0.2, 0.95));
  const doorDark = K.sw("doorDark", POLISH, tint("#8e88a0", 0.25, 0.85));
  const jamb = K.sw("jamb", POLISH, tint("#e8c870", 0.7, 1.2));
  const jambHot = K.sw("jambHot", POLISH, tint("#ffd878", 0.8, 1.35));
  const ringWall = [
    K.cw("monochrome-block", "milk"), K.cw("recursive-wall", "milk"), K.cw("void-frame", "milk"), K.cw("fractal-wall", "milk"),
    K.cw("symbolic-wall", "milk"), K.cw("wave-barrier", "milk"), K.cw("shattered-wall", "milk")
  ];
  const black = K.sw("black", POLISH, tint("#1c1b24", 0.2, 0.4));
  // ---- floors
  const floorA = K.sf("floorA", "surface-snow", tint("#fbfaf6", 0.05, 1.55));
  const floorB = K.sf("floorB", "surface-snow", tint("#f0eee8", 0.05, 1.42));
  const stripe = K.sf("stripe", "surface-snow", tint("#d8dcec", 0.3, 1.3));
  const ringFloors = [
    K.cf("checker", "milk"), K.cf("stripes", "milk"), K.cf("hex-grid", "milk"), K.cf("concentric", "milk"),
    K.cf("bauhaus", "paper"), K.cf("kagome", "paper"), K.cf("radial-sectors", "glow")
  ];
  const warm = K.sf("warm", "surface-snow", tint("#fff0cc", 0.4, 1.4));
  const warmB = K.sf("warmB", "surface-snow", tint("#ffd88a", 0.6, 1.25));
  const sprout = K.sf("sprout", "surface-grass", tint("#a8d890", 0.7, 1.05));
  const sand = K.sf("sand", "surface-sand", tint("#e8d4a0", 0.6, 1.1));
  const pond = K.sf("pond", "surface-shallow-water", tint("#b8e4ee", 0.6, 1.15));
  const nicheFloor = K.sf("nicheFloor", "surface-wood-floor", tint("#d8c8a8", 0.4, 1.05));
  const rugRed = K.sf("rugRed", "surface-snow", tint("#e08a8a", 0.6, 1.1));

  // ================================================================ terrain
  c.fillAll(shell);
  // outer corridor ring
  const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const OX0 = P, OY0 = P, OX1 = W - 1 - P, OY1 = H - 1 - P;
  const ring = r => ({ x0: 10 + 6 * r, x1: W - 11 - 6 * r, y0: 10 + 4 * r, y1: H - 11 - 4 * r });
  c.paint((x, y) => inRect(x, y, OX0, OY0, OX1, OY1) && !inRect(x, y, ring(0).x0, ring(0).y0, ring(0).x1, ring(0).y1), (x, y) => ((x + y) % 2 === 0 ? floorA : floorB));
  // the corridor's long runs get a pale guide stripe down the middle (hospital-floor logic)
  for (let x = OX0; x <= OX1; x++) { c.set(x, P + 2, stripe); c.set(x, OY1 - 2, stripe); }
  for (let y = OY0; y <= OY1; y++) { c.set(P + 2, y, stripe); c.set(OX1 - 2, y, stripe); }
  // the nested block: wall rings and the gaps between them
  const cx = (W - 1) / 2;
  const half = w => [Math.floor(cx - w / 2 + 0.5), Math.floor(cx + w / 2 - 0.5)]; // x range of an even-width opening centred on the axis
  for (let r = 0; r < RINGS; r++) {
    const g = ring(r);
    c.rect(g.x0, g.y0, g.x1, g.y1, ringWall[r]);
    // the gap behind this ring (its interior), floor of its own pattern
    const inner = { x0: g.x0 + 1, y0: g.y0 + 1, x1: g.x1 - 1, y1: g.y1 - 1 };
    const next = r + 1 < RINGS ? ring(r + 1) : null;
    for (let y = inner.y0; y <= inner.y1; y++) for (let x = inner.x0; x <= inner.x1; x++) {
      if (next && inRect(x, y, next.x0, next.y0, next.x1, next.y1)) continue;
      c.set(x, y, ringFloors[r]);
    }
  }
  // doorways, narrower with every ring, north and south, framed in gold
  for (let r = 0; r < RINGS; r++) {
    const g = ring(r), [a, b] = half(OPEN[r]);
    for (let x = a; x <= b; x++) { c.set(x, g.y0, ringFloors[r]); c.set(x, g.y1, ringFloors[r]); }
    for (const y of [g.y0, g.y1]) { c.set(a - 1, y, r % 2 ? jambHot : jamb); c.set(b + 1, y, r % 2 ? jambHot : jamb); }
  }
  // the smallest room: a warm floor and a small stage for the door
  const core = ring(RINGS - 1);
  for (let y = core.y0 + 1; y <= core.y1 - 1; y++) for (let x = core.x0 + 1; x <= core.x1 - 1; x++) c.set(x, y, (x + y) % 2 ? floorA : warm);
  const mid = { x: 53, y: Math.floor((core.y0 + core.y1) / 2) };

  // doors along the outside faces of the corridor: closed, identical, every 8 cells, three wide
  const closedDoor = (x0, y0, horizontal) => {
    for (let i = 0; i < 3; i++) {
      const x = horizontal ? x0 + i : x0, y = horizontal ? y0 : y0 + i;
      c.set(x, y, i === 1 ? doorDark : (i === 0 || i === 2 ? doorFrame : door));
    }
    if (horizontal) { c.set(x0 + 1, y0, door); c.set(x0, y0, doorFrame); c.set(x0 + 2, y0, doorFrame); }
    else { c.set(x0, y0 + 1, door); c.set(x0, y0, doorFrame); c.set(x0, y0 + 2, doorFrame); }
  };
  // niches: open doors onto impossible little rooms (3 wide, 4 deep), carved into the outer wall
  const niches = [
    { side: "N", at: 22, kind: "tree" }, { side: "N", at: 62, kind: "chair" }, { side: "N", at: 86, kind: "mirror" },
    { side: "S", at: 30, kind: "pond" }, { side: "S", at: 78, kind: "dune" }, { side: "S", at: 14, kind: "books" },
    { side: "W", at: 24, kind: "toy" }, { side: "W", at: 52, kind: "vending" }, { side: "E", at: 20, kind: "lamp" }, { side: "E", at: 50, kind: "tree2" }
  ];
  const nicheAt = new Set();
  const carve = (n) => {
    const cells = [];
    for (let d = 0; d < 4; d++) for (let t = -1; t <= 1; t++) {
      const x = n.side === "W" ? P - 1 - d : n.side === "E" ? OX1 + 1 + d : n.at + t;
      const y = n.side === "N" ? P - 1 - d : n.side === "S" ? OY1 + 1 + d : n.at + t;
      cells.push([x, y]);
    }
    for (const [x, y] of cells) c.set(x, y, nicheFloor);
    n.cells = cells;
    const xs = cells.map(cell => cell[0]), ys = cells.map(cell => cell[1]);
    n.minx = Math.min(...xs); n.maxx = Math.max(...xs); n.miny = Math.min(...ys); n.maxy = Math.max(...ys);
    n.cx = Math.floor((n.minx + n.maxx) / 2); n.cy = Math.floor((n.miny + n.maxy) / 2);
    // top-left of a 2x2 object pushed to the far end, and the far-end centre cell for a 1x1
    n.big = n.side === "N" ? [n.minx, n.miny] : n.side === "S" ? [n.minx, n.maxy - 1] : n.side === "W" ? [n.minx, n.miny] : [n.maxx - 1, n.miny];
    n.far = n.side === "N" ? [n.cx, n.miny + 1] : n.side === "S" ? [n.cx, n.maxy - 1] : n.side === "W" ? [n.minx + 1, n.cy] : [n.maxx - 1, n.cy];
    // jambs at the corridor edge
    for (const t of [-2, 2]) {
      const x = n.side === "W" ? P - 1 : n.side === "E" ? OX1 + 1 : n.at + t;
      const y = n.side === "N" ? P - 1 : n.side === "S" ? OY1 + 1 : n.at + t;
      c.set(x, y, jambHot);
    }
  };
  // closed doors first (so the niches overwrite where they share a wall)
  for (let x = P + 3; x <= OX1 - 4; x += 8) { closedDoor(x, P - 1, true); closedDoor(x + 4, OY1 + 1, true); }
  for (let y = P + 3; y <= OY1 - 4; y += 8) { closedDoor(P - 1, y, false); closedDoor(OX1 + 1, y + 4, false); }
  // doors on the inside face (the ring-0 wall) every 8 cells, offset from the outer ones
  for (let x = ring(0).x0 + 4; x <= ring(0).x1 - 6; x += 8) { if (Math.abs(x - cx) < 8) continue; closedDoor(x, ring(0).y0, true); closedDoor(x + 2, ring(0).y1, true); }
  for (let y = ring(0).y0 + 4; y <= ring(0).y1 - 6; y += 8) { closedDoor(ring(0).x0, y, false); closedDoor(ring(0).x1, y + 2, false); }
  for (const n of niches) carve(n);
  // a small free-standing door of wall tiles: gold frame, cream panel, a hot knob
  const DX = 52, DY = core.y0 + 2;
  const redDoor = K.sw("redDoor", POLISH, tint("#d6322e", 1.15, 1.1));
  const redDoorDeep = K.sw("redDoorDeep", POLISH, tint("#a82020", 1.1, 0.9));
  const frameDark = K.sw("frameDark", POLISH, tint("#3a2414", 0.8, 0.5));
  for (let x = DX; x <= DX + 3; x++) c.set(x, DY, frameDark);
  for (let y = DY + 1; y <= DY + 3; y++) { c.set(DX, y, frameDark); c.set(DX + 3, y, frameDark); c.set(DX + 1, y, y === DY + 1 ? redDoorDeep : redDoor); c.set(DX + 2, y, y === DY + 1 ? redDoorDeep : redDoor); }
  c.set(DX + 2, DY + 2, jambHot);
  c.seal(shell);
  // the border cells of the corridor are walls already (fillAll); the outer rim must be wall
  c.seal(black);

  // ================================================================ anchors, routes
  const entry = { x: 53, y: OY1 - 1 };
  const access = near(c, mid.x, mid.y + 3);
  const exitCell = near(c, mid.x, mid.y + 2);
  const nicheAnchor = n => near(c, Math.floor(n.cx), Math.floor(n.cy));
  const nAnchors = Object.fromEntries(niches.map(n => [n.kind, nicheAnchor(n)]));
  const routes = {
    toCore: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 2 }),
    toTree: routeBetween(c, [entry.x, entry.y], [nAnchors.tree.x, nAnchors.tree.y], { wide: 2 }),
    toPond: routeBetween(c, [entry.x, entry.y], [nAnchors.pond.x, nAnchors.pond.y], { wide: 2 }),
    toChair: routeBetween(c, [access.x, access.y], [nAnchors.chair.x, nAnchors.chair.y], { wide: 2 }),
    toToy: routeBetween(c, [entry.x, entry.y], [nAnchors.toy.x, nAnchors.toy.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, exitCell, ...Object.values(nAnchors)].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  // the tunnel: keep the axis clear
  c.reserveRect(53, core.y0, 54, OY1);

  // ================================================================ the Primary Landmark: the small gold door
  placeAll(c, [[o("portal-frame", "gold"), DX - 3, DY + 1], [o("portal-frame", "gold"), DX + 6, DY + 1]]);
  const drows = [];
  for (let x = mid.x - 3; x <= mid.x + 4; x += 1) if (x !== mid.x) drows.push([D("stardust", "glow"), x, mid.y + 1]);
  drows.push([D("concentric-mark", "gold"), mid.x, mid.y + 2], [D("concentric-mark", "gold"), mid.x + 1, mid.y + 2]);

  // ---- niches: one wrong thing in each open doorway
  const fill = (n, token) => { for (const [x, y] of n.cells) { const d = n.side === "N" ? P - 1 - y : n.side === "S" ? y - OY1 - 1 : n.side === "W" ? P - 1 - x : x - OX1 - 1; if (d >= 1) c.set(x, y, token); } };
  for (const n of niches) {
    const [mx, my] = n.far, [bx, by] = n.big;
    if (n.kind === "tree" || n.kind === "tree2") { fill(n, sprout); placeAll(c, [[o(n.kind === "tree" ? "broadleaf-tree" : "willow-tree", "meadow"), bx, by]]); drows.push([D("grass-tuft", "meadow"), n.cx, n.cy], [D("small-bush", "meadow"), n.far[0], n.far[1]]); }
    if (n.kind === "chair") { placeAll(c, [[o("chair", "wood"), mx, my], [o("stone-lantern", "gold"), mx + (n.side === "N" || n.side === "S" ? 1 : 0), my + (n.side === "W" || n.side === "E" ? 1 : 0)]]); }
    if (n.kind === "mirror") { placeAll(c, [[o("haunted-mirror", "milk"), mx, my]]); }
    if (n.kind === "pond") { fill(n, pond); drows.push([D("lily-pad", "meadow"), mx, my], [D("water-lily", "rose"), n.cx, n.cy]); }
    if (n.kind === "dune") { fill(n, sand); placeAll(c, [[o("round-cactus", "meadow"), mx, my]]); drows.push([D("tumbleweed", "paper"), n.cx, n.cy]); }
    if (n.kind === "books") { placeAll(c, [[o("bookshelf", "wood"), mx, my]]); drows.push([D("book-stack", "paper"), n.cx, n.cy], [D("scroll", "paper"), mx + 1, my]); }
    if (n.kind === "toy") { placeAll(c, [[o("giant-toy-block", "candy"), bx, by]]); drows.push([D("toy-brick", "candy"), n.cx, n.cy]); }
    if (n.kind === "vending") { placeAll(c, [[o("vending-machine", "aqua"), mx, my]]); }
    if (n.kind === "lamp") { fill(n, rugRed); placeAll(c, [[o("sofa", "rose"), mx, my]]); drows.push([D("candle", "gold"), n.cx, n.cy]); }
  }

  // ---- the corridor's furniture, one repeated gesture: a bench under every fourth door, a plant at corners
  const benchAt = [];
  for (let x = P + 5; x <= OX1 - 5; x += 16) { if (Math.abs(x - 53) < 6) continue; benchAt.push([x, P + 1], [x + 8, OY1 - 1]); }
  for (let y = P + 6; y <= OY1 - 6; y += 16) benchAt.push([P + 1, y], [OX1 - 1, y + 8]);
  for (const [x, y] of benchAt) placeAll(c, [[o("bench", "milk"), x, y]]);
  for (const [x, y] of [[P, P], [OX1, P], [P, OY1], [OX1, OY1]]) { placeAll(c, [[o("hydroponic-planter", "meadow"), x, y]]); drows.push([D("potted-plant", "meadow"), x + (x < 50 ? 1 : -1), y + (y < 40 ? 1 : -1)]); }
  for (let x = P + 12; x <= OX1 - 8; x += 24) { if (Math.abs(x - 53) < 10) continue; placeAll(c, [[o("filing-cabinet", "steel"), x, OY1 - 4], [o("locker-bank", "steel"), x + 8, P + 4]]); }
  // door numbers: a glyph on the floor before every closed door on the south and north runs
  for (let x = P + 4; x <= OX1 - 6; x += 8) { drows.push([D("geometric-glyph", "milk"), x + 1, P + 1], [D("geometric-glyph", "milk"), x + 5, OY1 - 1]); }
  // the crane that is not in the right place
  drows.push([D("paper-crane", "milk"), 53, OY1 - 3], [D("paper-crane", "milk"), 55, ring(3).y1 - 1], [D("paper-crane", "milk"), 52, ring(5).y0 + 1]);
  // a spill of floating cards in the long west run: the one place the pattern slips
  for (let y = 24; y <= 46; y += 3) drows.push([D("floating-card", "milk"), P + 2 + (y % 2), y]);
  c.ensureConnected(() => shell);
  placeDecos(c, drows);

  // ---- lights: a fluorescent rhythm along every corridor, warmer and tighter towards the centre
  for (let x = P + 2; x <= OX1 - 2; x += 5) { c.light(x + 0.5, P + 2.5, 3.8, "#f4f6ff", 0.55); c.light(x + 0.5, OY1 - 1.5, 3.8, "#f4f6ff", 0.55); }
  for (let y = P + 2; y <= OY1 - 2; y += 5) { c.light(P + 2.5, y + 0.5, 3.8, "#f4f6ff", 0.55); c.light(OX1 - 1.5, y + 0.5, 3.8, "#f4f6ff", 0.55); }
  c.light(P + 2.5, 30.5, 4.4, "#ffffff", 0.7, { flicker: 0.15 });
  for (let r = 0; r < RINGS; r++) { const g = ring(r); const t = r / (RINGS - 1); const col = t < 0.3 ? "#f4f4ff" : t < 0.6 ? "#fff6e0" : "#ffe6b0"; c.light(53.5, g.y0 - 1.5, 4 + t * 2, col, 0.5 + t * 0.35); c.light(53.5, g.y1 + 1.5, 4 + t * 2, col, 0.5 + t * 0.35); }
  c.light(53.5, mid.y + 2.5, 7, "#ffe0a8", 0.4);
  for (const n of niches) { const [mx, my] = [n.cx, n.cy]; c.light(mx + 0.5, my + 0.5, 4.2, n.kind === "pond" ? "#c0f0ff" : n.kind === "lamp" ? "#ffd8a0" : "#fffbe8", 0.7); }
  debugDump(c, "fm27-01");

  const scene = makeScene({
    id: "fm27-01-fluorescent", name: "白い廊下 — 蛍光灯",
    description: "A pale, even, slightly overexposed white; fluorescent light that warms toward the centre.",
    theme: "core:scene-minimalist-bauhaus",
    palette: { ...BASE_PALETTE, base: "#e8e4dc", secondary: "#c8c4d4", accent: "#e8c870", light: "#ffffff", emissive: "#ffffff", outline: "#8a8696" },
    ambientColor: "#e8ecff", ambientIntensity: 0.78,
    fog: { mode: "vignette-fog", color: "#f4f0e8", opacity: 0.16, speed: 0.02, scale: 2.4 },
    grading: [{ type: "contrast", strength: 0.06 }, { type: "desaturation", strength: 0.1 }, { type: "light-bloom", strength: 0.6, blur: 1.6 }, { type: "vignette", strength: 0.28 }, { type: "film-grain", strength: 0.1 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["ring", "axis", "corridor", "landmark-chain"], densityClass: "low",
    themeStatement: "白い廊下が箱を一周して閉じ、同じ扉・同じ灯り・同じベンチが何度でも現れる。外壁のいくつかの扉だけが開いており、中にはありえない小部屋（屋内の木、壁を向いた椅子、池、砂丘…）がある。内側では七重の白い壁が、中央へ行くほど狭まる戸口を一直線に重ね、最奥の小さな部屋に金色の小さな扉が一つ立つ。",
    primaryLandmark: { description: "七重の入れ子の戸口の最奥、最も小さな部屋に立つ金色の小さな扉（無限後退の消失点）", cells: [[52, 36], [55, 39]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の廊下の中央、最初の戸口の三歩手前（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "最奥の部屋、金色の扉の手前" },
      exit: { ...exitCell, passableRequired: true, note: "金色の扉の前" },
      exits: [],
      secondaryLandmarks: Object.entries(nAnchors).map(([id, a]) => ({ id: `niche-${id}`, ...a, note: `開いた扉の先の小部屋: ${id}` })),
      activityZones: [{ id: "southRun", ...near(c, 80, OY1 - 2) }],
      quietZones: [{ id: "westRun", ...near(c, P + 2, 36) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "niche-tree"], ["entry", "niche-pond"], ["entry", "niche-toy"], ["primaryLandmarkAccess", "niche-chair"], ["niche-dune", "niche-lamp"]],
    protectedRoutes: [
      protectedRoute(c, { id: "tunnel-of-doorways", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toCore, purpose: "南の廊下から七つの戸口を抜けて最奥の部屋へ" }),
      protectedRoute(c, { id: "to-tree-niche", from: "entry", to: "niche-tree", waypoints: routes.toTree, purpose: "廊下を巡って木の小部屋へ" }),
      protectedRoute(c, { id: "to-pond-niche", from: "entry", to: "niche-pond", waypoints: routes.toPond, purpose: "南の廊下の池の小部屋へ" }),
      protectedRoute(c, { id: "core-to-chair-niche", from: "primaryLandmarkAccess", to: "niche-chair", waypoints: routes.toChair, purpose: "奥の部屋から北の廊下の椅子の小部屋へ" }),
      protectedRoute(c, { id: "to-toy-niche", from: "entry", to: "niche-toy", waypoints: routes.toToy, purpose: "西の廊下の玩具の小部屋へ" })
    ],
    visualSelfQa: SELF_QA["fm27-01"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, niches };
}

export function whiteCorridorSource() {
  const { c, scene, review, entry } = designWhiteCorridor();
  return toSource(c, {
    canonicalId: "FM27-01", id: "fm27-01", name: "無限に続く白い廊下",
    description: "箱を一周して閉じる白い廊下と、七重に重なる戸口の先に立つ小さな金色の扉。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "corridor", "white", "doors"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
