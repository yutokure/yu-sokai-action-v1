// FM27-09 扉だけが無数にある空間 — a labyrinth whose every wall is a row of doors.
//
// A black-and-white checkered floor in the dark, and nothing standing on it but doors: every wall of the
// maze is a slab whose face is a line of tall painted doors - red, jade, amber, blue, one beside the
// next - and the passages between the slabs are the only way through. Four colour quarters (rose / mint
// / gold / sky) change the paint of the doors and the checks of the floor; dead ends hold one wrong
// object each (a mirror, a toy block, a globe, a chair facing a door ...). The maze opens at its far end
// into a round plaza ringed by free-standing doors and, against the north wall, the Primary Landmark: the
// Great Door, thirteen cells wide, one leaf closed and red, one ajar on a gold light that falls out across
// the floor. The player can walk into the doorway. Hub + Fragmented + Reveal; high density, saturated, the
// deepest dark of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource, mulberry32 } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const SNOW = "surface-snow-as-wall";
const COLS = 10, ROWS = 5;
const PX = 6, PY = 8;                      // lattice pitch: 4-wide passages + 2-thick posts; 3-high cells + 5-thick door slabs
const OX = 5, PLAZA_H = 20, OY = 4 + PLAZA_H;
const W = OX * 2 + PX * COLS + 2, H = OY + PY * ROWS + 5 + 4;

// ---- the maze: a deterministic depth-first perfect maze, then loops
function makeMaze(seed) {
  const rnd = mulberry32(seed);
  const open = new Set();                          // "i,j,E" / "i,j,S": passage east / south of cell (i,j)
  const seen = new Set([`${COLS >> 1},${ROWS - 1}`]);
  const stack = [[COLS >> 1, ROWS - 1]];
  while (stack.length) {
    const [i, j] = stack.at(-1);
    const next = [[1, 0, "E", i, j], [-1, 0, "E", i - 1, j], [0, 1, "S", i, j], [0, -1, "S", i, j - 1]].filter(([di, dj]) => { const a = i + di, b = j + dj; return a >= 0 && b >= 0 && a < COLS && b < ROWS && !seen.has(`${a},${b}`); });
    if (!next.length) { stack.pop(); continue; }
    const [di, dj, dir, pi, pj] = next[Math.floor(rnd() * next.length)];
    open.add(`${pi},${pj},${dir}`);
    seen.add(`${i + di},${j + dj}`);
    stack.push([i + di, j + dj]);
  }
  for (let n = 0; n < 14; n++) {                    // loops: more than one way through
    const i = Math.floor(rnd() * (COLS - 1)), j = Math.floor(rnd() * (ROWS - 1));
    open.add(rnd() < 0.5 ? `${i},${j},E` : `${i},${j},S`);
  }
  return open;
}

const COLORS = {
  rose: ["#e85a6a", "#f07a8a", "#d8486a", "#f4a0a8", "#c83a58"], mint: ["#58c8a0", "#78d8b8", "#40b890", "#98e0c8", "#2aa07a"],
  gold: ["#f0b040", "#e89a30", "#f8c860", "#d08820", "#ffd878"], sky: ["#5a8ae0", "#7aa4f0", "#4a74d0", "#98b8f8", "#3a5ec0"]
};

export function designDoorSpace() {
  const c = new Canvas({ width: W, height: H, seed: 2709 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);
  const open = makeMaze(2709);
  const passage = (i, j, dir) => open.has(`${i},${j},${dir}`);
  const quarter = (i, j) => (j < ROWS / 2 ? (i < COLS / 2 ? "rose" : "mint") : (i < COLS / 2 ? "gold" : "sky"));

  // ---- materials
  const voidWall = K.sw("voidWall", SNOW, tint("#0a0816", 0.6, 0.22));
  const voidWallB = K.sw("voidWallB", SNOW, tint("#140e24", 0.6, 0.3));
  const floorsQ = {
    rose: [K.cf("checker", "ink"), K.cf("checker", "rose")], mint: [K.cf("checker", "ink"), K.cf("checker", "mint")],
    gold: [K.cf("checker", "ink"), K.cf("checker", "gold")], sky: [K.cf("checker", "ink"), K.cf("checker", "sky")]
  };
  const lightFloor = [K.cf("checker", "milk"), K.cf("checker", "glow")];
  const plazaRay = K.cf("radial-sectors", "gold");
  const dark = K.sw("dark", SNOW, tint("#241a2a", 0.6, 0.5));
  const darkB = K.sw("darkB", SNOW, tint("#32243a", 0.6, 0.62));
  const lintelTok = Object.fromEntries(Object.keys(COLORS).map(q => [q, K.sw(`lintel-${q}`, SNOW, tint(COLORS[q][0], 0.8, 0.55))]));
  const knob = K.sw("knob", SNOW, tint("#ffe070", 0.9, 1.8));
  const leafTok = {};
  for (const [q, list] of Object.entries(COLORS)) leafTok[q] = list.map((col, n) => K.sw(`leaf-${q}-${n}`, SNOW, tint(col, 1.0, 1.15)));
  const leafShade = {};
  for (const [q, list] of Object.entries(COLORS)) leafShade[q] = list.map((col, n) => K.sw(`leafs-${q}-${n}`, SNOW, tint(col, 1.0, 0.8)));
  // the Great Door
  const frame = K.sw("gdFrame", SNOW, tint("#4a2e1a", 0.8, 0.6));
  const frameHi = K.sw("gdFrameHi", SNOW, tint("#a0703a", 0.8, 1.0));
  const leaf = K.sw("gdLeaf", SNOW, tint("#d03a2e", 1.0, 1.1));
  const leafHi = K.sw("gdLeafHi", SNOW, tint("#ec5a4a", 0.9, 1.25));
  const leafLo = K.sw("gdLeafLo", SNOW, tint("#8a2420", 1.0, 0.8));
  const keyhole = K.sw("gdKey", SNOW, tint("#120c08", 0.5, 0.3));
  const beam = K.sw("gdBeam", SNOW, tint("#fff4c0", 0.55, 1.9));
  const beamFloor = [K.sf("beamFloor", "surface-snow", tint("#fff0b0", 0.6, 1.8)), K.sf("beamFloorB", "surface-snow", tint("#ffe090", 0.7, 1.7))];
  const wallStone = K.sw("wallStone", SNOW, tint("#3a2c58", 0.7, 0.55));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => (c.noise(x, y, 3, 2) > 0.55 ? voidWallB : voidWall));
  const MX0 = OX, MX1 = OX + PX * COLS + 1, MY0 = OY, MY1 = OY + PY * ROWS + 4;
  const cellOfX = x => Math.min(COLS - 1, Math.max(0, Math.floor((x - OX - 2 + 0.0) / PX)));
  const cellOfY = y => Math.min(ROWS - 1, Math.max(0, Math.floor((y - OY - 5) / PY)));
  // floors first: the whole lattice rectangle (walls overwrite)
  for (let y = MY0; y <= MY1; y++) for (let x = MX0; x <= MX1; x++) { const f = floorsQ[quarter(cellOfX(x), cellOfY(y))]; c.set(x, y, (x + y) % 2 ? f[0] : f[1]); }
  // ---- plaza
  const PZ = { x0: 6, x1: W - 7, y0: 5, y1: MY0 - 1 };
  for (let y = PZ.y0; y <= PZ.y1; y++) for (let x = PZ.x0; x <= PZ.x1; x++) c.set(x, y, (x + y) % 2 ? lightFloor[0] : lightFloor[1]);
  const GCX = Math.floor(W / 2);                     // plaza centre column
  c.disc(GCX, 16, 6.5, plazaRay);
  for (let x = PZ.x0; x <= PZ.x1; x++) c.set(x, PZ.y0, wallStone);
  // ---- the Great Door (13 wide, 13 tall) against the north wall
  const GW = 13, GH = 13, GX = GCX - 6, GY = 5;
  for (let y = GY; y < GY + GH; y++) for (let x = GX; x < GX + GW; x++) c.set(x, y, (x === GX || x === GX + GW - 1 || y === GY) ? frame : beam);
  for (let x = GX; x < GX + GW; x++) c.set(x, GY, frameHi);
  for (let x = GX + 1; x < GX + GW - 1; x++) c.set(x, GY + 1, frame);
  for (let y = GY + 2; y < GY + GH; y++) for (let x = GX + 1; x <= GX + 6; x++) c.set(x, y, (x === GX + 1 || x === GX + 6 || y === GY + 2) ? leafLo : ((y - GY) % 5 === 4 ? leafHi : leaf));
  for (const [x, y] of [[GX + 3, GY + 5], [GX + 4, GY + 5], [GX + 3, GY + 6], [GX + 4, GY + 6]]) c.set(x, y, leafHi);
  c.set(GX + 6, GY + 7, knob); c.set(GX + 6, GY + 8, knob); c.set(GX + 5, GY + 8, keyhole);
  for (let y = GY + 2; y < GY + GH; y++) c.set(GX + GW - 2, y, leafLo);
  for (let y = GY + 7; y < GY + GH; y++) for (let x = GX + 7; x <= GX + GW - 3; x++) c.set(x, y, (x + y) % 2 ? beamFloor[0] : beamFloor[1]);
  for (let y = GY + GH; y <= GY + GH + 7; y++) { const spread = Math.floor((y - GY - GH) * 0.8); for (let x = GX + 7 - spread; x <= GX + GW - 3 + spread; x++) if (c.isFloorAt(x, y)) c.set(x, y, (x + y) % 2 ? beamFloor[0] : beamFloor[1]); }
  c.seal(voidWall);

  // ---- the lattice: posts (2 x 5), door slabs (4 wide, lintel + 4 rows), side walls
  const cellCentre = (i, j) => ({ x: OX + PX * i + 3, y: OY + PY * j + 5 + 1 });   // inside the cell, west-centre
  const entry = { x: OX + PX * (COLS >> 1) + 3, y: OY + PY * (ROWS - 1) + 5 + 1 };
  const gateI = COLS >> 1;
  const gate = cellCentre(gateI, 0);
  let doorCount = 0;
  const door = (x0, y0, q, n) => {
    for (let x = x0; x < x0 + 4; x++) c.set(x, y0, lintelTok[q]);
    for (let y = y0 + 1; y <= y0 + 4; y++) { c.set(x0, y, dark); c.set(x0 + 3, y, dark); c.set(x0 + 1, y, leafTok[q][n]); c.set(x0 + 2, y, leafShade[q][n]); }
    c.set(x0 + 2, y0 + 3, knob);
    doorCount++;
  };
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const px = OX + PX * i, py = OY + PY * j;
    // the post at the crossing (2 x 5)
    if (i <= COLS) for (let y = py; y <= py + 4; y++) for (let x = px; x <= px + 1; x++) if (x <= MX1) c.set(x, y, y === py ? darkB : dark);
    // the slab east of the post: a door, unless the passage between cells (i, j-1) and (i, j) is open
    if (i < COLS) {
      const closed = j === 0 || j === ROWS || !passage(i, j - 1, "S");
      const isGoal = j === 0 && i === gateI, isStart = j === ROWS && i === (COLS >> 1);
      if (closed && !isGoal) {
        const q = quarter(i, Math.min(ROWS - 1, j));
        door(px + 2, py, q, Math.floor(hash2(i, j, 91) * COLORS[q].length));
      } else if (isGoal || isStart || !closed) { /* an open passage: the floor already there */ }
    }
    // the side wall south of the post (between cells (i-1, j) and (i, j)): 2 wide, 3 high
    if (j < ROWS) {
      const closed = i === 0 || i === COLS || !passage(i - 1, j, "E");
      if (closed) for (let y = py + 5; y <= py + 7; y++) { c.set(px, y, dark); c.set(px + 1, y, (y === py + 6) ? leafShade[quarter(Math.max(0, Math.min(COLS - 1, i)), j)][1] : darkB); }
    }
  }
  // ---- the plaza's north wall is a row of doors either side of the Great Door
  for (let n = 0, x0 = GX - 5; x0 >= PZ.x0; x0 -= 5, n++) door(x0, 5, quarter(Math.min(COLS - 1, 2 + n), 0), (n + 1) % 5);
  for (let n = 0, x0 = GX + GW + 1; x0 + 3 <= PZ.x1; x0 += 5, n++) door(x0, 5, quarter(Math.min(COLS - 1, COLS - 3 - n), 0), (n + 3) % 5);
  // ---- free-standing doors round the plaza (blocks of the same door art, seen straight on)
  const standing = [[GCX - 22, 12], [GCX - 16, 9], [GCX + 14, 9], [GCX + 18, 12], [GCX - 20, 17], [GCX + 16, 17]];
  const standingQ = ["rose", "mint", "gold", "sky", "gold", "rose"];
  standing.forEach(([x0, y0], n) => { if (x0 >= PZ.x0 && x0 + 3 <= PZ.x1) door(x0, y0, standingQ[n], n % 5); });

  // ================================================================ anchors, routes
  const plazaDoor = near(c, GX + 9, GY + GH + 2);
  const doorway = near(c, GX + 9, GY + GH - 2);
  // dead ends: cells with exactly one opening
  const degree = (i, j) => (i < COLS - 1 && passage(i, j, "E") ? 1 : 0) + (i > 0 && passage(i - 1, j, "E") ? 1 : 0) + (j < ROWS - 1 && passage(i, j, "S") ? 1 : 0) + (j > 0 && passage(i, j - 1, "S") ? 1 : 0);
  const dead = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (degree(i, j) === 1 && !(i === gateI && (j === 0 || j === ROWS - 1))) dead.push([i, j]);
  const items = [
    ["haunted-mirror", "milk"], ["giant-toy-block", "candy"], ["celestial-globe", "gold"], ["kinetic-mobile", "aqua"], ["portal-frame", "gold"], ["chair", "wood"], ["crystal-cluster", "lilac"], ["spellbook-pedestal", "gold"],
    ["round-table", "wood"], ["constellation-device", "gold"], ["mana-fountain", "aqua"], ["bed", "milk"]
  ];
  const alcoves = [];
  const pick = [...dead].sort((a, b) => hash2(a[0], a[1], 5) - hash2(b[0], b[1], 5)).slice(0, items.length);
  pick.forEach(([i, j], n) => { const cc = cellCentre(i, j); const [name, tone] = items[n]; if (c.put(o(name, tone), cc.x, cc.y)) alcoves.push({ id: name, i, j, ...cc, name }); });
  const decorRows = [];
  for (const a of alcoves) decorRows.push([D("candle", "gold"), a.x + 1, a.y + 1], [D("stardust", "glow"), a.x, a.y + 1], [D("paper-crane", "milk"), a.x + 1, a.y]);
  const alcoveAnchors = alcoves.slice(0, 6).map((a, n) => ({ id: `alcove${n + 1}`, ...near(c, a.x + 1, a.y + 1), note: `行き止まりの小部屋: ${a.name}` }));
  const routes = {
    maze: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 1 }),
    toPlaza: routeBetween(c, [gate.x, gate.y], [plazaDoor.x, plazaDoor.y], { wide: 2 }),
    inside: routeBetween(c, [plazaDoor.x, plazaDoor.y], [doorway.x, doorway.y], { wide: 1 }),
    ...Object.fromEntries(alcoveAnchors.slice(0, 3).map(a => [a.id, routeBetween(c, [entry.x, entry.y], [a.x, a.y], { wide: 1 })]))
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);
  // plaza dressing
  for (const x of [8, 12, W - 13, W - 9]) placeAll(c, [[o("stone-lantern", "gold"), x, PZ.y1 - 1]]);
  for (let x = 9; x <= W - 10; x += 4) if (Math.abs(x - GCX) > 8) decorRows.push([D("dream-star", "gold"), x, PZ.y0 + 2 + (x % 3)]);
  for (const dx of [-4, -2, 0, 2, 4]) decorRows.push([D("stardust", "glow"), GCX + dx, PZ.y1 - 4 + Math.abs(dx) % 2]);
  decorRows.push([D("concentric-mark", "gold"), GCX, 16], [D("spiral-mark", "gold"), GCX - 1, 17], [D("floating-card", "rose"), 12, 14], [D("floating-card", "mint"), W - 13, 12], [D("paper-crane", "milk"), GCX - 4, 21], [D("paper-crane", "milk"), GCX + 4, 21]);
  for (const [x, y] of [[GCX - 9, 19], [GCX + 9, 19], [GCX - 12, 22], [GCX + 12, 22]]) decorRows.push([D("floating-card", "gold"), x, y]);
  placeDecos(c, decorRows);
  c.ensureConnected(() => wallStone);

  // ---- lights: each maze quarter in its own colour, the plaza gold, the Great Door blazing
  for (let j = 0; j < ROWS; j++) for (let i = 1; i < COLS; i += 2) { const cc = cellCentre(i, j); const q = quarter(i, j); c.light(cc.x + 0.5, cc.y + 0.5, 6.8, { rose: "#ff8ab4", mint: "#78f0c0", gold: "#ffd060", sky: "#78b4ff" }[q], 0.5); }
  c.light(GCX + 0.5, GY + 9, 14, "#ffe9a0", 0.8); c.light(GCX + 0.5, GY + 11, 6, "#ffffff", 0.7); c.light(GCX + 0.5, 21, 9, "#ffe9a0", 0.45);
  for (const x of [8, 12, W - 13, W - 9]) c.light(x + 0.5, PZ.y1 - 0.5, 5, "#ffd890", 0.6);
  c.light(entry.x + 0.5, entry.y + 0.5, 6, "#ffe4b8", 0.5);
  debugDump(c, "fm27-09");

  const scene = makeScene({
    id: "fm27-09-door-dark", name: "扉の空間 — 暗闇の中の四色",
    description: "Deep violet dark; each quarter of the maze lit in its own colour; a gold light behind one door.",
    theme: "core:scene-dream-festival",
    palette: { ...BASE_PALETTE, base: "#140e24", secondary: "#3a2c58", accent: "#ffd870", light: "#fff0c0", emissive: "#fff8e0", outline: "#04020a" },
    ambientColor: "#8a78c0", ambientIntensity: 0.5,
    fog: { mode: "layered-noise", color: "#3a2c58", opacity: 0.14, speed: 0.03, scale: 3 },
    grading: [{ type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.45, blur: 1.6 }, { type: "vignette", strength: 0.34 }, { type: "film-grain", strength: 0.06 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["hub", "fragmented", "reveal", "landmark-chain"], densityClass: "high",
    themeStatement: "白黒の市松の床の上に、立っているのは扉だけ。迷路の壁はすべて、色とりどりの背の高い扉が横一列に並んだ板で、扉の隙間が唯一の通路になる。四つの区画（薔薇・薄荷・金・空）が扉の色と床の市松を変え、行き止まりごとに一つだけ場違いなもの（鏡、積み木、地球儀、扉に向かう椅子）が置かれる。迷路を抜けた先の広場の北壁に、片扉が開いて金色の光を床に落とす幅十三の大扉が立つ。",
    primaryLandmark: { description: "広場の北壁に立つ幅十三の大扉（赤い閉じた片扉と、金色の光へ開いた片扉、歩いて入れる戸口）", cells: [[GX, GY], [GX + GW - 1, GY + GH - 1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "迷路の南端の中央の部屋（authored spawn）" },
      primaryLandmarkAccess: { ...plazaDoor, passableRequired: true, note: "大扉の前、金色の光の中" },
      exit: { ...doorway, passableRequired: true, note: "大扉の戸口の内側" },
      exits: [],
      secondaryLandmarks: [{ id: "mazeGoal", ...gate, note: "迷路の出口（広場への開口）" }, ...alcoveAnchors],
      activityZones: [{ id: "plaza", ...near(c, GCX, 21) }],
      quietZones: [{ id: "mazeSouthWest", ...near(c, 9, MY1 - 6) }]
    },
    requiredConnections: [["entry", "mazeGoal"], ["mazeGoal", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ...alcoveAnchors.map(a => ["entry", a.id])],
    protectedRoutes: [
      protectedRoute(c, { id: "maze-to-plaza", from: "entry", to: "mazeGoal", waypoints: routes.maze, purpose: "迷路を解いて北の出口へ", narrowIntent: "迷路の通路は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-great-door", from: "mazeGoal", to: "primaryLandmarkAccess", waypoints: routes.toPlaza, purpose: "広場を渡り大扉の光の中へ" }),
      protectedRoute(c, { id: "into-the-great-door", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.inside, purpose: "大扉の戸口へ", narrowIntent: "戸口は細い道として意図" }),
      ...alcoveAnchors.slice(0, 3).map(a => protectedRoute(c, { id: `to-${a.id}`, from: "entry", to: a.id, waypoints: routes[a.id], purpose: `迷路の行き止まりの小部屋${a.id}へ`, narrowIntent: "迷路の通路は細い道として意図" }))
    ],
    visualSelfQa: SELF_QA["fm27-09"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, doors: doorCount, alcoves };
}

export function doorSpaceSource() {
  const { c, scene, review, entry } = designDoorSpace();
  return toSource(c, {
    canonicalId: "FM27-09", id: "fm27-09", name: "扉だけが無数にある空間",
    description: "市松の床に扉だけが立つ、暗闇の迷路。扉の壁を抜けた先に、光を落とす大扉が待つ。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "doors", "maze"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
