// FM23-10 海岸断崖 — a white cliff, a green top, and a sea arch off the point.
//
// A coast read along its length. The sea fills the north edge of the map in three blues and a
// line of white surf; the land is a long meadow on top of a chalk cliff whose face is drawn as
// white, cream and grey strata above the water. The hero starts at the west end and follows a
// trail along the cliff top, which dips inland round a BAY at the middle where the cliff
// stands back from a pale beach with tide pools. A natural switchback cuts down the cliff to it.
// East of the bay the cliff top climbs out onto a long HEADLAND with a tip like a prow, and
// in the channel between the coast and the headland stands the Primary Landmark: the SEA ARCH — two
// stone pillars under a lintel with the sea running through it — and its attendant stacks, ringed in foam.
// The trail has three viewpoints on the cliff edge (a seabirds' ledge in the west, a platform across the
// channel from the arch, and the headland's west lookout right beside it) and ends on the headland's tip.
// Axis + Layered (cliff top / beach) + Reveal; low-to-medium density, windy and bright.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 100, H = 52;
const base = x => 18 + 2.2 * Math.sin(x / 9) + 1.5 * Math.sin(x / 3.7);
const bay = x => 8 * Math.exp(-(((x - 50) / 9.5) ** 2));
const coast0 = x => base(x) + bay(x);
const beachW = x => { const b = bay(x) / 8; return b > 0.28 ? Math.round(2 + 5 * b) : 0; };
const HEAD = { x: 84, y: 21, rx: 11, ry: 17 };                                  // the headland
const ARCH = { x: 67, y: 13.2 };                                                  // the sea arch, in the channel between the main coast and the headland
const LOOKOUT = { x: 75, y: 14.8, rx: 2.5, ry: 2.2 };                           // the headland's west lookout: a rock shelf standing out over the channel, one cell from the arch

export function designSeaCliff() {
  const c = new Canvas({ width: W, height: H, seed: 2310 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  // ================================================================ where the sea is, and how far every cell is from it
  const isSea = (x, y) => !inEllipse(x, y, LOOKOUT.x, LOOKOUT.y, LOOKOUT.rx, LOOKOUT.ry) && (x <= 74 ? y < coast0(x) : (y < 30 && !inEllipse(x, y, HEAD.x, HEAD.y, HEAD.rx, HEAD.ry)));
  const dist = new Int32Array(W * H).fill(-1);
  const queue = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isSea(x, y)) { dist[y * W + x] = 0; queue.push(y * W + x); }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const cell = queue[cursor], x = cell % W, y = Math.floor(cell / W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H || dist[ny * W + nx] >= 0) continue;
      dist[ny * W + nx] = dist[cell] + 1;
      queue.push(ny * W + nx);
    }
  }

  // ================================================================ the sea: surf, a pale shelf, deep blue, a track of sun
  c.paint((x, y) => isSea(x, y), (x, y) => {
    // distance to land: the shore of the sea is where the sea cell has a land neighbour
    let near1 = 9;
    for (let r = 1; r <= 5 && near1 === 9; r++) for (let dy = -r; dy <= r && near1 === 9; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (!isSea(nx, ny)) { near1 = r; break; }
    }
    const n = c.noise(x, y, 3.2, 2);
    if (near1 <= 1) return n > 0.4 ? "deepSeaFoam" : "deepSeaPale";
    if (near1 <= 3) return n > 0.5 ? "deepSeaPale" : "deepSea";
    return n > 0.72 ? "deepSeaPale" : n > 0.18 ? "deepSea" : "deepSeaPale";
  });
  // wave rows and a track of sun glitter toward the north-east
  c.paint((x, y) => isSea(x, y) && y < 14 && ((x * 2 + y * 5) % 11 === 0) && c.noise(x, y, 2, 2) > 0.5, "deepSeaFoam");
  c.paint((x, y) => isSea(x, y) && x > 40 && x < 74 && y < 15 && Math.abs((x - 56) * 0.6 + (y - 7) * 0.8) < 2.4 && c.noise(x, y, 1.5, 2) > 0.55, "deepSeaFoam");

  // ================================================================ the land: beach in the bay, a chalk cliff round every shore, meadow beyond
  c.paint((x, y) => !isSea(x, y), (x, y) => {
    const d = dist[y * W + x], bw = x <= 74 ? beachW(x) : 0, n = c.noise(x, y, 4, 3);
    if (d <= bw) {                                                                          // the beach: wet sand at the surf, pale above it, tide pools
      if (d <= 1) return n > 0.5 ? "shallowClear" : "shallow";
      if (d <= 2) return "sandWet";
      return n > 0.66 ? "sandPale" : n > 0.34 ? "sand" : "gravel";
    }
    if (d <= bw + 4) {                                                                      // the cliff face, by depth below the lip
      const r = d - bw;                                                                     // 1 at the foot .. 4 at the lip
      const streak = hash2(x, Math.floor(y / 2), 3);
      if (r === 4) return streak > 0.3 ? "cliffChalk" : "cliffCream";
      if (r === 3) return streak > 0.55 ? "cliffChalk" : "cliffCream";
      if (r === 2) return streak > 0.5 ? "cliffSea" : "cliffCream";
      return streak > 0.4 ? "cliffSeaDark" : "cliffSea";
    }
    // the top: grass in a dozen windswept tones, thinner and drier toward the edge
    const edge = d <= bw + 8;
    return n > 0.68 ? (edge ? "meadow" : "grassBright") : n > 0.5 ? "grassLight" : n > 0.34 ? "grass" : n > 0.2 ? "meadow" : "grassDeep";
  });
  // inland hills along the south edge
  for (let x = 0; x < W; x++) {
    const top = 44 + Math.sin(x / 7) * 1.6 + (c.noise(x, 9, 6, 2) - 0.5) * 2;
    for (let y = Math.floor(top); y < H; y++) c.set(x, y, y < top + 1.6 ? "hillNear" : y < top + 3.6 ? "hillMid" : "hillFar");
  }

  // ================================================================ the sea arch and its stacks, off the point
  // Seen from above a natural arch is two uneven rock legs standing in the sea, joined by a narrow, bowed lintel, with the
  // sea running through underneath. The lit top of every rock is chalk, its south face turns dark, and under the lintel the
  // water goes dark (a cave of shadow) before opening into the foam beyond: so the lintel reads as a span over water, not
  // as a ring-shaped island.
  const ax = ARCH.x, ay = ARCH.y;
  const rock = new Set();
  const key = (x, y) => y * W + x;
  const addBlob = (cx, cy, rx, ry) => { for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) if (Math.hypot((x + 0.5 - cx) / (rx + (c.noise(x, y, 2, 2) - 0.5) * 1.1), (y + 0.5 - cy) / (ry + (c.noise(y, x, 2, 2) - 0.5) * 1.1)) <= 1) rock.add(key(x, y)); };
  addBlob(ax - 3.6, ay + 1.4, 2.0, 3.0);                                                // the west leg
  addBlob(ax + 3.6, ay + 0.6, 1.8, 2.8);                                                // the east leg, a little slimmer
  for (const [px, py, w] of [[ax - 3.4, ay - 1.2, 1.4], [ax - 2.0, ay - 2.4, 1.25], [ax - 0.4, ay - 2.9, 1.2], [ax + 1.2, ay - 2.7, 1.25], [ax + 2.8, ay - 1.7, 1.3]]) addBlob(px, py, w + 0.9, w);   // the lintel: a bowed span, thinner in the middle
  const isRock = (x, y) => rock.has(key(x, y));
  for (const cell of rock) {
    const x = cell % W, y = Math.floor(cell / W);
    let up = 0;
    while (up < 6 && isRock(x, y - 1 - up)) up++;
    c.set(x, y, up === 0 ? "cliffCream" : up === 1 ? (hash2(x, y, 14) > 0.4 ? "cliffCream" : "cliffTan") : up === 2 ? "cliffTan" : x >= ax ? "cliffWarm" : "cliffShade");   // warm sandstone against the blue sea, so the arch does not melt into the grey-white cliffs
  }
  // the sea under the lintel: dark shadow for two rows below every span cell, the cave the water runs through
  for (const cell of rock) {
    const x = cell % W, y = Math.floor(cell / W);
    if (isRock(x, y + 1)) continue;
    for (let k = 1; k <= 2; k++) if (!isRock(x, y + k) && x > ax - 3 && x < ax + 3 && y + k < ay + 3 && y < ay) c.set(x, y + k, "deepest");
  }
  for (const [sx, sy, r] of [[ax - 8.5, ay + 1.5, 1.9], [ax - 3, ay + 5.6, 1.5], [ax + 1, ay - 7.5, 1.5]]) {
    c.paint((x, y) => Math.hypot((x + 0.5 - sx) / r, (y + 0.5 - sy) / (r * 1.25)) <= 1, (x, y) => (y + 0.5 < sy - r * 0.4 ? "cliffCream" : x >= sx ? "cliffWarm" : "cliffShade"));
    c.paint((x, y) => Math.hypot((x + 0.5 - sx) / (r + 1.5), (y + 0.5 - sy) / (r * 1.25 + 1.5)) <= 1 && isSea(x, y) && ![tok("cliffCream"), tok("cliffWarm"), tok("cliffShade")].includes(c.get(x, y)), "deepSeaFoam");
  }
  // dark water round the arch so the pale rock stands out, and a ring of foam on the water touching the rock
  c.paint((x, y) => isSea(x, y) && Math.hypot((x + 0.5 - ax) / 11, (y + 0.5 - ay) / 9) <= 1 && [tok("deepSea"), tok("deepSeaPale"), tok("deepSeaFoam")].includes(c.get(x, y)) && hash2(x, y, 12) > 0.05, "deeper");
  c.paint((x, y) => {
    if (!isSea(x, y) || isRock(x, y) || c.get(x, y) === tok("deepest")) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isRock(x + dx, y + dy)) return hash2(x, y, 6) > 0.3;
    return false;
  }, "deepSeaFoam");
  // surf at the foot of the legs, on the open south side
  c.paint((x, y) => isSea(x, y) && x >= ax - 8 && x <= ax + 7 && y >= ay + 3 && y <= ay + 5 && hash2(x, y, 7) > 0.5 && [tok("deeper"), tok("deepSea"), tok("deepSeaPale")].includes(c.get(x, y)), "deepSeaFoam");

  // ================================================================ the way along the top, and the ways off it
  const topY = x => (x <= 74 ? coast0(x) + beachW(x) + 4 : 30) + 3.6;
  const trailPoints = [];
  for (let x = 4; x <= 74; x += 3) trailPoints.push([x, Math.min(40, topY(x) + (x > 36 && x < 64 ? 0 : 0))]);
  trailPoints.push([79, 25], [80, 18], [82, 12], [83.5, 9]);                                  // up the headland to the tip
  const trail = curve(trailPoints, 6);
  c.stroke(trail, 1.5, (x, y) => (c.noise(x, y, 2.4, 2) > 0.45 ? "trail" : "trailPale"), { jitter: 0.4, seed: 5 });
  // viewpoints: platforms that stand out over the cliff edge
  c.ellipse(ARCH.x, coast0(ARCH.x) + 4.2, 3.4, 2.5, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "ledgeLight" : "ledge"));                       // on the main cliff, across the channel from the arch
  c.ellipse(LOOKOUT.x, LOOKOUT.y, LOOKOUT.rx + 0.6, LOOKOUT.ry + 0.4, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "ledgeLight" : "ledge"));                                         // the headland's west lookout, next to the arch
  c.stroke([[80, 19], [78, 16.5], [76.4, 15.2], [74.8, 14.8]], 1.3, "trail", { seed: 7 });
  c.ellipse(18, coast0(18) + 4.6, 3.2, 2.4, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "ledgeLight" : "ledge"));                                // the seabirds' ledge
  c.ellipse(83.5, HEAD.y - HEAD.ry + 5.6, 3.8, 2.8, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "ledgeLight" : "ledge"));                       // the tip
  // the switchback from the cliff top to the beach, on the bay's west flank
  const b0 = [39, coast0(39) + beachW(39) + 8], bEnd = [47, coast0(47) + 4.5];
  const switchback = curve([[b0[0], b0[1] + 1], [b0[0] + 3, b0[1] - 2], [b0[0] - 1, b0[1] - 4.5], [b0[0] + 4, b0[1] - 7.2], [b0[0] + 2.4, b0[1] - 10], [bEnd[0], bEnd[1]]], 10);
  c.stroke(switchback, 1.35, (x, y) => (c.noise(x, y, 2, 2) > 0.5 ? "ledgeLight" : "ledge"), { jitter: 0.15, seed: 6 });
  // a spur of the beach with the tide pools
  c.ellipse(55, coast0(55) + 3, 4.4, 1.9, "shallowClear");

  c.seal("hillNear");

  // ================================================================ anchors and routes
  const entry = nearOn(c, 6, topY(6), ["trail", "trailPale", "grass", "grassLight", "meadow"]);
  const ledge = near(c, 18, coast0(18) + 5), top = near(c, b0[0], b0[1] + 2), stairs = near(c, bEnd[0] - 1, bEnd[1] - 1.5), beach = near(c, 52, coast0(52) + 5), pools = near(c, 56, coast0(55) + 4);
  const cliffEdge = near(c, ARCH.x, coast0(ARCH.x) + 5), look = near(c, 74.6, 14.8), tip = near(c, 83.5, HEAD.y - HEAD.ry + 6.4), head = near(c, 79, 24);
  const routes = {
    toLedge: routeBetween(c, [entry.x, entry.y], [ledge.x, ledge.y], { wide: 2 }),
    toTop: routeBetween(c, [ledge.x, ledge.y], [top.x, top.y], { wide: 2 }),
    down: routeBetween(c, [top.x, top.y], [stairs.x, stairs.y], { wide: 1 }),
    toBeach: routeBetween(c, [stairs.x, stairs.y], [beach.x, beach.y], { wide: 2 }),
    toPools: routeBetween(c, [beach.x, beach.y], [pools.x, pools.y], { wide: 2 }),
    toEdge: routeBetween(c, [top.x, top.y], [cliffEdge.x, cliffEdge.y], { wide: 2 }),
    toHead: routeBetween(c, [cliffEdge.x, cliffEdge.y], [head.x, head.y], { wide: 2 }),
    toLook: routeBetween(c, [head.x, head.y], [look.x, look.y], { wide: 1 }),
    toTip: routeBetween(c, [head.x, head.y], [tip.x, tip.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, ledge, top, stairs, beach, pools, cliffEdge, look, tip, head]);

  // ================================================================ objects
  const topFloor = on("grass", "grassLight", "grassBright", "meadow", "grassDeep");
  // the cliff top: windswept thorn, stubborn conifers and boulders; most of it is open
  c.scatter(["thornDry", "thorn", "boulderGrey", "boulderMoss", "coniferDeep", "rockGrey"], { region: (x, y) => y > topY(x) + 2 && y < 43, count: 26, spacing: 5.4, allowOn: topFloor });
  placeNear(c, [["coniferDeep", 12, 41], ["conifer", 30, 40], ["coniferDeep", 62, 38], ["boulderGrey", 74, 33], ["thornDry", 88, 33]], 3);
  // the beach: driftwood, tide-pool rocks, one great shell
  placeNear(c, [["shell", 50, coast0(50) + 5], ["driftwood", 46, coast0(46) + 5], ["driftwood", 58, coast0(58) + 3], ["rockSea", 54, coast0(54) + 3], ["rockSea", 56, coast0(56) + 5], ["rockSea", 53, coast0(53) + 6], ["rockSea", 59, coast0(59) + 4]], 2);
  // the headland: a few boulders and low thorn, nothing near the edge
  c.scatter(["boulderGrey", "thornDry", "rockGrey", "boulderMoss"], { region: (x, y) => x > 74 && y > 10, count: 9, spacing: 4.4, allowOn: topFloor });
  const repair = c.ensureConnected(() => "cliffSea");

  // ================================================================ decoration
  c.scatterDeco(["tuft", "tall", "tuft", "clover", "beachGrass"], { region: (x, y) => y > topY(x) - 1, count: 150, spacing: 2.4, allowOn: topFloor });
  c.scatterDeco(["wildflower", "daisy", "flower", "tulip"], { region: (x, y) => y > topY(x) + 1, count: 60, spacing: 2.4, allowOn: topFloor });
  c.scatterDeco(["foam", "seashell", "starfish", "seaweed", "kelp", "pearl", "barnacles"], { region: (x, y) => x > 38 && x < 64, count: 56, spacing: 2, allowOn: on("sand", "sandPale", "sandWet", "shallowClear", "shallow", "gravel") });
  c.scatterDeco(["feather", "pebbles", "bones"], { region: (x, y) => x > 10 && x < 26 && y < topY(x) + 3, count: 14, spacing: 1.8, allowOn: on("ledge", "ledgeLight", "grass", "meadow", "trail") });
  c.scatterDeco(["pebbles", "sprout", "feather"], { region: (x, y) => x > 76, count: 12, spacing: 3, allowOn: topFloor });
  placeDecos(c, [["feather", cliffEdge.x - 1, cliffEdge.y + 1], ["feather", look.x + 1, look.y + 1], ["feather", tip.x + 1, tip.y + 1], ["foam", pools.x, pools.y]]);

  // ================================================================ lights
  c.light(ARCH.x + 0.5, ARCH.y - 2.5, 9, "#fff0d0", 0.3);                   // the arch in a low sun
  c.light(ARCH.x + 0.5, ARCH.y + 7.5, 7, "#e8fbff", 0.26);                   // the surf at its foot
  c.light(50.5, coast0(50) + 5.5, 10, "#ffe8c0", 0.3);                       // the beach
  c.light(tip.x + 0.5, tip.y + 0.5, 8, "#fff4d8", 0.34);                     // the headland tip
  c.light(8.5, 36.5, 12, "#fff4d8", 0.28);                                   // the start
  c.light(56.5, 7.5, 10, "#ffffff", 0.26);                                   // glitter

  const scene = makeScene({
    id: "fm23-10-sea-wind",
    name: "海岸断崖 — 潮風の午後",
    description: "A bright windy afternoon on a white cliff: turquoise sea breaking in lines of foam, green turf on the cliff top, haze over the headland.",
    theme: "core:scene-waterways-coast",
    palette: { ...BASE_PALETTE, base: "#3a6a8a", secondary: "#9ad0d8", accent: "#e8fbff", emissive: "#ffffff", surface: "#f0ecdc", leaf: "#5aa850", light: "#fff8e8" },
    ambientColor: "#eef4f4",
    ambientIntensity: 0.9,
    fog: { mode: "low-ground", color: "#f2fbff", opacity: 0.06, speed: 0.05, scale: 2.6 },
    grading: [{ type: "color-tint", color: "#d8f0f8", strength: 0.04 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.1, blur: 1.0 }, { type: "vignette", strength: 0.26 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "layered", "reveal"],
    densityClass: "low",
    themeStatement: "海岸線に沿って読む長い断崖。北縁は三色の青と白い波頭の海、陸は白亜の崖の上に広がる草地で、崖の面は白・乳白・灰の地層。西の端から崖の上の道を東へ進むと、中ほどで崖が奥へ退いて入り江となり、淡い色の砂浜と潮だまりを九十九折りで下りて訪ねられる。入り江の東で崖の上は長い岬へ登り、岬と本土の間の入り江の海に海のアーチ（二本の柱と楣の間を海が貫く）とその従者の岩柱が泡の輪に囲まれて立つ。展望台は三つ（西の海鳥の岩棚、アーチの対岸の崖の縁、岬の西の展望台）、道は岬の先端で終わる。",
    primaryLandmark: { description: "岬の西の入り江の海に立つ海のアーチ：二本の石の柱と白い楣、その間を海が貫き、足元に白い泡の輪。周りに三つの岩柱。岬の西の展望台のすぐ隣、崖の縁の展望台と岬の先端から望む", cells: [[ARCH.x - 11, ARCH.y - 8], [ARCH.x + 7, ARCH.y + 9]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "西の端の崖の上の草地（開始地点）" },
      primaryLandmarkAccess: { ...look, passableRequired: true, note: "岬の西の展望台、海のアーチのすぐ隣" },
      exits: [],
      secondaryLandmarks: [{ id: "seabird-ledge", ...ledge, note: "西の海鳥の岩棚" }, { id: "switchback-top", ...top, note: "入り江へ下りる九十九折りの上" }, { id: "switchback-foot", ...stairs, note: "九十九折りの下、浜の西端" }, { id: "cove-beach", ...beach, note: "入り江の砂浜" }, { id: "tide-pools", ...pools, note: "浜の東の潮だまり" }, { id: "cliff-edge", ...cliffEdge, note: "本土の崖の縁、アーチの対岸の展望台" }, { id: "headland", ...head, note: "長い岬の付け根" }, { id: "headland-tip", ...tip, note: "岬の先端、アーチを望む" }],
      activityZones: [{ id: "cove", ...near(c, 50, coast0(50) + 5) }],
      quietZones: [{ id: "west-meadow", ...near(c, 10, 38) }]
    },
    requiredConnections: [["entry", "seabird-ledge"], ["seabird-ledge", "switchback-top"], ["switchback-top", "switchback-foot"], ["switchback-foot", "cove-beach"], ["cove-beach", "tide-pools"], ["switchback-top", "cliff-edge"], ["cliff-edge", "headland"], ["headland", "primaryLandmarkAccess"], ["headland", "headland-tip"]],
    protectedRoutes: [
      protectedRoute(c, { id: "trail-west", from: "entry", to: "seabird-ledge", waypoints: routes.toLedge, purpose: "崖の上の道を海鳥の岩棚へ" }),
      protectedRoute(c, { id: "trail-to-bay", from: "seabird-ledge", to: "switchback-top", waypoints: routes.toTop, purpose: "崖の上の道を入り江の上まで" }),
      protectedRoute(c, { id: "switchback", from: "switchback-top", to: "switchback-foot", waypoints: routes.down, purpose: "九十九折りで崖を下りる", narrowIntent: "崖の道は1〜2マス幅の九十九折りを意図" }),
      protectedRoute(c, { id: "beach-walk", from: "switchback-foot", to: "cove-beach", waypoints: routes.toBeach, purpose: "浜を東へ", narrowIntent: "浜の細い箇所を意図" }),
      protectedRoute(c, { id: "to-pools", from: "cove-beach", to: "tide-pools", waypoints: routes.toPools, purpose: "浜から潮だまりへ", narrowIntent: "浜の細い箇所を意図" }),
      protectedRoute(c, { id: "trail-to-edge", from: "switchback-top", to: "cliff-edge", waypoints: routes.toEdge, purpose: "崖の上の道をアーチの対岸の崖の縁へ" }),
      protectedRoute(c, { id: "trail-to-headland", from: "cliff-edge", to: "headland", waypoints: routes.toHead, purpose: "崖の上の道を岬の付け根へ" }),
      protectedRoute(c, { id: "headland-lookout", from: "headland", to: "primaryLandmarkAccess", waypoints: routes.toLook, purpose: "岬の西の展望台へ（アーチのすぐ隣）", narrowIntent: "展望台への道は1〜2マス幅を意図" }),
      protectedRoute(c, { id: "headland-walk", from: "headland", to: "headland-tip", waypoints: routes.toTip, purpose: "岬を先端へ", narrowIntent: "岬の道は幅の変わる自然の道" })
    ],
    visualSelfQa: SELF_QA["fm23-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-10");
  return { c, scene, review, repair, routes, entry };
}

export function seaCliffSource() {
  const { c, scene, review, entry } = designSeaCliff();
  return toSource(c, {
    canonicalId: "FM23-10",
    id: "fm23-10",
    name: "海岸断崖",
    description: "白亜の断崖の上の道を西から東へ。入り江の砂浜へ九十九折りで下り、岬の先端から沖に立つ海のアーチを望む。",
    tags: ["fixed-map-200", "fm-23", "nature", "coast", "sea-cliff", "sea-arch"],
    visualScene: scene.id,
    audioScene: "fantasy-tidemire:audio-moonlit-coast",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
