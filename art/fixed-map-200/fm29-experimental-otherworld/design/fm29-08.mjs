// FM29-08 複数時代が衝突した都市 — the city where the ages collided.
//
// Six eras were cut into shards and pushed together round a single square: a Stone Age
// camp (huts of hide round a bonfire and a totem), a Classical quarter (colonnades and
// mosaics), a Medieval gate-town (half-timbered houses, a portcullis), a Steam works
// (brick, chimneys, a clockwork engine as big as a house), a Modern street (asphalt,
// glass, a bus shelter) and a Cyber block (neon slabs, hologram obelisks). Where two
// shards meet there is a wall of fused debris with a gap or two in it. In the middle,
// Collision Square: six sectors of six pavements, and the Anachronism Tower — a round
// medieval keep with a glass skyscraper driven through its east side — whose lobby holds
// a throne, a server rack, a drum and a torii, side by side.
// Fragmented + Landmark Chain: a loop of six places in the order they were built.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 80, H = 64;
const PX = 40, PY = 32;                                        // the square
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
const R_LAND = 25;                                             // distance of each era's own landmark from the square
const ERAS = [
  { id: "stone", name: "石器", axis: 180 },
  { id: "classical", name: "古典", axis: 240 },
  { id: "medieval", name: "中世", axis: 300 },
  { id: "steam", name: "蒸気", axis: 0 },
  { id: "modern", name: "現代", axis: 60 },
  { id: "cyber", name: "未来", axis: 120 }
].map(era => ({ ...era, seed: [Math.round(PX + Math.cos(era.axis * Math.PI / 180) * R_LAND), Math.round(PY + Math.sin(era.axis * Math.PI / 180) * R_LAND)] }));

export function designCollision() {
  const c = new Canvas({ width: W, height: H, seed: 2908 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  const CYB = { metal: "#06081a", secondary: "#14183a", panel: "#2a3a8a", light: "#5af0ff", warning: "#ff30c8", emissive: "#d8fdff", outline: "#020308" };
  const CYB2 = { metal: "#1a0818", secondary: "#3a1030", panel: "#8a2a6a", light: "#ff60d0", warning: "#ffe030", emissive: "#ffe0f8", outline: "#0a0208" };
  // stone age
  K.sf("dirt", "surface-dirt", look("#c49c62", 0.95, 1.08)); K.sf("dirtDark", "surface-dirt", look("#92704a", 0.9, 0.92)); K.sf("gravel", "surface-gravel", look("#c4b8a0", 0.8, 1.04)); K.pf("ash", "#5a5048", 0.5, 0.7);
  K.pw("hide", "#a8703e"); K.pw("hideDark", "#6a4222"); K.pw("hideLight", "#d09a5a"); K.pw("bone", "#e8e0c8"); K.pw("cave", "#4a4038");
  // classical
  K.pf("marble", "#f0eadc", 0.4, 1.1); K.pf("marbleB", "#c8c2b4", 0.5, 0.96); K.pf("mosaicBlue", "#2c58b0", 1, 0.95); K.pf("mosaicGold", "#e0b048", 1, 1.08); K.pf("mosaicRed", "#c4584a", 1, 0.95);
  K.pw("white", "#f4eee0"); K.pw("whiteShade", "#c8c2b2"); K.pw("pediment", "#d0b068"); K.pw("terra", "#c4684a");
  // medieval
  K.sf("cobble", "surface-cobblestone", look("#a89e8c", 0.8, 0.98)); K.sf("cobbleDark", "surface-cobblestone", look("#7a7264", 0.8, 0.8)); K.sf("mud", "surface-mud", look("#8a6a46", 0.9, 0.9));
  K.pw("timber", "#6a4426"); K.pw("plaster", "#e8d8b4"); K.pw("tile", "#b8483a"); K.pw("tileDark", "#8a3428"); K.pw("castle", "#9a9aa8"); K.pw("castleDark", "#7a7a88"); K.pw("castleLight", "#b4b4c0");
  // steam
  K.sf("brick", "surface-brick", look("#bc6a48", 0.95, 1.02)); K.sf("brickDark", "surface-brick", look("#84503a", 0.9, 0.88)); K.sf("metal", "surface-metal-floor", look("#8a7a5e", 0.7, 0.9)); K.pf("rail", "#4a4038", 0.7, 0.7); K.pf("railTie", "#7a6648", 0.8, 0.9);
  K.pw("steamBrick", "#9a4a34"); K.pw("steamBrickDark", "#6a3424"); K.pw("riveted", "#7a6a52"); K.pw("brass", "#c89a3a"); K.pw("chimney", "#3a302a"); K.pw("soot", "#2a2420");
  // modern
  K.sf("asphalt", "surface-asphalt", look("#5a5a64", 0.5, 0.8)); K.sf("concrete", "surface-concrete", look("#b4b4bc", 0.4, 1)); K.pf("roadLine", "#f0e8d0", 0.3, 1.1); K.pf("roadYellow", "#f0c030", 1, 1.05); K.pf("crosswalk", "#e8e8f0", 0.2, 1.1);
  K.pw("glass", "#5aa0c0"); K.pw("glassLight", "#8ac8e0"); K.pw("glassDark", "#3a708a"); K.pw("concreteWall", "#a0a0ac"); K.pw("sign", "#e04a4a");
  // cyber
  K.cf("neon", "neon-grid", CYB); K.cf("neonB", "neon-grid", CYB2); K.cf("circuit", "circuit-grid", CYB); K.cf("dataFloor", "packet-lane", CYB2);
  K.cw("dataWall", "data-wall", CYB); K.cw("dataWallB", "data-wall", CYB2); K.cw("neonWall", "neon-barrier", CYB2);
  K.pw("black", "#08080e"); K.pw("neonLine", "#5af0ff"); K.pw("neonPink", "#ff60d0");
  // the debris of the seams and the glowing crack in the square
  K.pw("rubble", "#6a6258"); K.pw("rubbleLight", "#b8aca0"); K.pw("rubbleDark", "#463e36"); K.pw("rubbleGlow", "#ffb860"); K.pw("mask", "#2a241e");
  K.pf("carpetLike", "#b82a3a", 1.1, 0.96); K.pf("rift", "#ffc870", 1, 1.25); K.pf("riftCool", "#8ae8ff", 0.8, 1.2);

  const mat = (body, surface) => ({ body, surface, trim: "#2a2420", metal: "#c8a860", fabric: surface, emissive: "#fff0d0", outline: "#181410" });
  K.o("totem", "tribal-totem", mat("#8a5a3a", "#c8884e")); K.o("ribcage", "fossil-ribcage", mat("#d8d0b8", "#f4eedc")); K.o("stump", "giant-stump", mat("#8a5a3a", "#b88858")); K.o("log", "fallen-log", mat("#7a5a3a", "#a88858"));
  K.o("standing", "standing-stone", mat("#8a8a90", "#b4b4bc")); K.o("hearth", "hearth", mat("#6a5a48", "#9a8a72")); K.o("drum", "drum-stand", mat("#8a5a3a", "#c8884e")); K.o("baobab", "baobab-tree");
  K.o("column", "stone-column", mat("#e8e0cc", "#f8f2e2")); K.o("broken", "ruined-column", mat("#d8d0bc", "#f0e8d4")); K.o("arch", "broken-arch", mat("#d8d0bc", "#f0e8d4")); K.o("guardian", "guardian-statue", mat("#e8e0cc", "#f8f2e2")); K.o("altar", "altar", mat("#e8e0cc", "#f8f2e2"));
  K.o("well", "well", mat("#8a8a98", "#c0c0cc")); K.o("stall", "market-stall", mat("#b8483a", "#f8f0e0")); K.o("armor", "armor-stand", mat("#9a9aa8", "#c8c8d4")); K.o("rack", "weapon-rack", mat("#7a5a3a", "#a88858")); K.o("barricade", "siege-barricade", mat("#7a5a3a", "#a88858")); K.o("portcullis", "portcullis-section", mat("#5a5a64", "#8a8a98")); K.o("throne", "throne", mat("#b82a3a", "#e8584a")); K.o("banquet", "banquet-table", mat("#8a5a3a", "#c08a5a"));
  K.o("engine", "clockwork-engine", mat("#8a6a3a", "#d8b058")); K.o("gears", "gear-stack", mat("#8a6a3a", "#d8b058")); K.o("pump", "steam-pump", mat("#6a6a74", "#a8a8b4")); K.o("furnace", "furnace", mat("#5a3a2a", "#8a5a3a")); K.o("boiler", "boiler", mat("#6a6a74", "#a8a8b4")); K.o("steamConsole", "brass-console", mat("#8a6a3a", "#d8b058")); K.o("scrap", "scrap-heap", mat("#5a4a3a", "#8a7a5a")); K.o("dish", "satellite-dish", mat("#9a9aa8", "#d4d4de"));
  K.o("shelter", "bus-shelter", mat("#6a8aa8", "#a8c8e0")); K.o("kiosk", "street-kiosk", mat("#c8503a", "#f8e0d0")); K.o("vending", "vending-machine", mat("#3a6ac0", "#8ab4f0")); K.o("barrier", "traffic-barrier", mat("#e8a030", "#f8e0a0")); K.o("dumpster", "dumpster", mat("#3a6a4a", "#6aa87a")); K.o("parkBench", "park-bench", mat("#8a5a3a", "#c08a5a")); K.o("locker", "locker-bank", mat("#6a7a8a", "#a8b8c8")); K.o("filing", "filing-cabinet", mat("#7a8a9a", "#b0c0d0"));
  K.o("obelisk", "hologram-obelisk", CYB); K.o("data", "data-pillar", CYB2); K.o("signal", "signal-tower", CYB); K.o("neonBlock", "neon-block", CYB2); K.o("server", "server-rack", CYB); K.o("torii", "torii", mat("#c8402a", "#f07a5a")); K.o("portal", "portal-frame", CYB2); K.o("avatar", "avatar-terminal", CYB); K.o("firewall", "firewall-node", CYB2);
  K.o("tree", "broadleaf-tree"); K.o("lantern", "stone-lantern", mat("#a8a8b4", "#d4d4de")); K.o("crate", "crate-stack", mat("#8a5a3a", "#c08a5a")); K.o("barrel", "barrel-stack", mat("#7a5a3a", "#a88858")); K.o("cart", "handcart", mat("#7a5a3a", "#a88858"));

  K.d("bone", "bone-fragments"); K.d("fire", "brazier-flame"); K.d("pebble", "pebble-cluster"); K.d("tribal", "tribal-mark"); K.d("firewood", "firewood"); K.d("sack", "sack");
  K.d("banner", "banner"); K.d("rune", "floor-rune"); K.d("crest", "crest-plaque"); K.d("pot", "pottery-set"); K.d("coin", "coin-pile"); K.d("scroll", "scroll");
  K.d("shield", "shield-display"); K.d("hanging", "hanging-goods"); K.d("fruit", "fruit-display"); K.d("cloth", "fabric-roll"); K.d("sign", "signboard"); K.d("food", "food-basket");
  K.d("gear", "small-gear"); K.d("gearTrain", "gear-train"); K.d("steam", "steam-puff"); K.d("valve", "valve-wheel"); K.d("rust", "rust-patch"); K.d("pipe", "pipe-segment"); K.d("blueprint", "blueprint"); K.d("scrapParts", "scrap-parts");
  K.d("cone", "traffic-cone"); K.d("roadSign", "road-sign"); K.d("lamp", "street-lamp"); K.d("hydrant", "fire-hydrant"); K.d("mail", "mailbox"); K.d("trash", "trash-bag"); K.d("graffiti", "graffiti"); K.d("poster", "poster"); K.d("manhole", "manhole-cover"); K.d("roadMark", "road-marking"); K.d("planter", "planter-box");
  K.d("circuit", "circuit-trace", CYB); K.d("packets", "data-packets", CYB2); K.d("code", "code-rain", CYB); K.d("neonArrow", "neon-arrow", CYB2); K.d("scan", "scan-beam", CYB); K.d("holo", "wireframe-shape", CYB); K.d("pulse", "node-pulse", CYB2); K.d("glitch", "glitch-fragments", CYB2);
  K.d("tuft", "grass-tuft"); K.d("flower", "flower"); K.d("spark", "stardust"); K.d("rubbleDeco", "rubble"); K.d("crack", "cracked-plaster");

  // ------------------------------------------------------------------ the shards: six wedges round the square, with ragged seams
  const deg = Math.PI / 180;
  const polar = (x, y) => ({ r: Math.hypot(x - PX, y - PY), a: ((Math.atan2(y - PY, x - PX) / deg) + 360) % 360 });
  const AXIS_TO_ERA = new Map(ERAS.map((e, i) => [e.axis, i]));
  const shardAt = new Int8Array(W * H), seamAt = new Uint8Array(W * H), second = new Int8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const { r, a } = polar(x, y);
    const jitter = (c.noise(x + 17, y + 5, 6, 2) - 0.5) * 16;
    const aj = (a + jitter + 360) % 360;
    const axis = (Math.round(aj / 60) * 60) % 360;
    const f = aj % 60, toBoundary = Math.abs(f - 30);
    shardAt[y * W + x] = AXIS_TO_ERA.get(axis);
    second[y * W + x] = AXIS_TO_ERA.get((axis + (f < 30 ? 60 : -60) + 360) % 360);
    seamAt[y * W + x] = r > 12 && toBoundary * deg * r < 1.5 ? 1 : 0;
  }
  const inSquare = (x, y, r = 13.5) => Math.hypot(x - PX, y - PY) <= r;
  const shard = (x, y) => shardAt[y * W + x];
  const isSeam = (x, y) => seamAt[y * W + x] === 1 && !inSquare(x, y, 12);

  // ================================================================ terrain: era grounds
  c.fillAll("mask");
  const ground = {
    stone: (x, y) => c.noise(x, y, 4, 2) > 0.66 ? "dirtDark" : c.noise(x + 9, y, 3, 2) > 0.7 ? "gravel" : "dirt",
    classical: (x, y) => ((x >> 1) + (y >> 1)) % 2 ? "marbleB" : "marble",
    medieval: (x, y) => c.noise(x, y, 4, 2) > 0.7 ? "mud" : c.noise(x + 5, y, 3, 2) > 0.55 ? "cobbleDark" : "cobble",
    steam: (x, y) => ((x >> 1) + (y >> 1)) % 3 === 0 ? "metal" : c.noise(x, y, 4, 2) > 0.6 ? "brickDark" : "brick",
    modern: (x, y) => c.noise(x, y, 6, 2) > 0.7 ? "concrete" : "asphalt",
    cyber: (x, y) => (x + y) % 11 === 0 ? "dataFloor" : c.noise(x, y, 5, 2) > 0.6 ? "circuit" : (x >> 2) % 2 ? "neon" : "neonB"
  };
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) c.set(x, y, ground[ERAS[shard(x, y)].id](x, y));
  // seams: walls of fused debris with a glowing crack
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (isSeam(x, y)) c.set(x, y, hash2(x, y, 4) > 0.8 ? "rubbleGlow" : hash2(x, y, 5) > 0.5 ? "rubbleLight" : "rubbleDark");
  // gaps: three cells wide at the middle of the seam between each pair of eras, found on the real seam
  const gapAt = (a, b, radius = 24) => { let best = null; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (!isSeam(x, y)) continue; const pair = new Set([shard(x, y), second[y * W + x]]); if (!pair.has(a) || !pair.has(b)) continue; const d = Math.abs(Math.hypot(x - PX, y - PY) - radius); if (!best || d < best.d) best = { x, y, d }; } return best; };
  const gaps = [];
  for (let i = 0; i < 6; i++) { const g = gapAt(i, (i + 1) % 6); if (g) { gaps.push(g); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = g.x + dx, y = g.y + dy; if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.isWall(c.get(x, y)) && Math.hypot(dx, dy) <= 2.3 && seamAt[y * W + x]) c.set(x, y, ground[ERAS[shard(x, y)].id](x, y)); } } }

  // ================================================================ buildings, era by era
  const freeReason = (x0, y0, x1, y1, id, margin = 1) => { for (let y = y0 - margin; y <= y1 + margin; y++) for (let x = x0 - margin; x <= x1 + margin; x++) { if (x < 2 || y < 2 || x > W - 3 || y > H - 3) return "edge"; if (shard(x, y) !== id) return "shard"; if (seamAt[y * W + x]) return "seam"; if (inSquare(x, y, 13.5)) return "square"; if (c.isWall(c.get(x, y))) return "wall"; } return null; };
  const stats = {};
  const free = (...args) => { const reason = freeReason(...args); if (reason) stats[reason] = (stats[reason] || 0) + 1; return reason === null; };
  const rectWalls = (x0, y0, x1, y1, fn) => box(x0, y0, x1, y1, (x, y) => c.set(x, y, fn(x, y, x - x0, y - y0, x1 - x0, y1 - y0)));
  const door = (x, y, floor) => c.set(x, y, floor);
  const builders = {
    stone: (x0, y0, w, h) => { const r = Math.min(w, h) / 2; const cx = x0 + w / 2, cy = y0 + h / 2; c.disc(cx, cy, r, "hide"); c.disc(cx, cy, r - 1, "dirtDark"); c.paint((x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r - 0.7 && (x + y) % 3 === 0, "hideLight"); c.set(Math.floor(cx), Math.floor(cy + r - 0.2), "dirt"); c.set(Math.floor(cx), Math.floor(cy + r - 1.2), "dirt"); },
    classical: (x0, y0, w, h) => rectWalls(x0, y0, x0 + w - 1, y0 + h - 1, (x, y, i, j, iw, jh) => { if (j === 0 || j === jh) return i % 2 === 0 ? "white" : (j === 0 ? "pediment" : "marble"); if (i === 0 || i === iw) return "whiteShade"; return "mosaicBlue"; }),
    medieval: (x0, y0, w, h) => { rectWalls(x0, y0, x0 + w - 1, y0 + h - 1, (x, y, i, j, iw, jh) => j < 2 ? ((i + j) % 2 ? "tile" : "tileDark") : (i === 0 || i === iw || j === jh || (i % 3 === 0)) ? "timber" : "plaster"); door(x0 + (w >> 1), y0 + h - 1, "cobble"); },
    steam: (x0, y0, w, h) => { rectWalls(x0, y0, x0 + w - 1, y0 + h - 1, (x, y, i, j, iw, jh) => (i === 0 || j === jh || i === iw || j === 0) ? "steamBrickDark" : ((i + j) % 4 === 0 ? "brass" : "steamBrick")); c.disc(x0 + w - 1.5, y0 + 1.5, 1.4, "chimney"); door(x0 + 1, y0 + h - 1, "metal"); },
    modern: (x0, y0, w, h) => { rectWalls(x0, y0, x0 + w - 1, y0 + h - 1, (x, y, i, j, iw, jh) => (i === 0 || i === iw || j === 0 || j === jh) ? "concreteWall" : ((i + j) % 3 === 0 ? "glassLight" : (j % 2 ? "glassDark" : "glass"))); door(x0 + (w >> 1), y0 + h - 1, "concrete"); },
    cyber: (x0, y0, w, h) => { rectWalls(x0, y0, x0 + w - 1, y0 + h - 1, (x, y, i, j, iw, jh) => (i === 0 || i === iw || j === 0 || j === jh) ? (hash2(x, y, 3) > 0.5 ? "neonLine" : "neonPink") : ((i + j) % 3 === 0 ? "dataWallB" : "dataWall")); door(x0 + (w >> 1), y0 + h - 1, "circuit"); }
  };
  const sizes = { stone: [5, 5], classical: [7, 4], medieval: [6, 4], steam: [8, 5], modern: [6, 6], cyber: [6, 6] };
  const streetFloor = { stone: () => "gravel", classical: (x, y, t) => (Math.abs(t) < 0.6 ? "mosaicGold" : "marble"), medieval: () => "cobbleDark", steam: (x, y, t) => (Math.abs(Math.abs(t) - 1) < 0.6 ? "rail" : (x + y) % 2 ? "metal" : "brickDark"), modern: (x, y, t) => (Math.abs(t) < 0.6 && (x + y) % 4 < 2 ? "roadYellow" : "asphalt"), cyber: (x, y, t) => (Math.abs(t) < 0.6 ? "dataFloor" : "circuit") };
  const placedLots = [];
  // each wedge has a street along its axis (from the square to the edge of the map), lots on both sides, and a clear open place round the era's own landmark
  ERAS.forEach((era, id) => {
    const ax = Math.cos(era.axis * deg), ay = Math.sin(era.axis * deg);
    const px = -ay, py = ax;                                                                         // perpendicular
    c.paint((x, y) => shard(x, y) === id && !seamAt[y * W + x] && !inSquare(x, y, 13) && !c.isWall(c.get(x, y)) && Math.abs((x + 0.5 - PX - 0.5) * px + (y + 0.5 - PY - 0.5) * py) <= 2 && ((x - PX) * ax + (y - PY) * ay) > 0, (x, y) => streetFloor[era.id](x, y, (x - PX) * px + (y - PY) * py));
    const [lw, lh] = sizes[era.id];
    let count = 0;
    for (let r = 15; r <= 54; r += 2) for (let t = -22; t <= 22; t += 2) {
      if (Math.abs(t) < 3.5) continue;                                                                    // the street itself
      if (Math.abs(r - R_LAND) < 4.5 && Math.abs(t) < 8) continue;                                         // the landmark place stays open
      const cx = PX + ax * r + px * t, cy = PY + ay * r + py * t;
      const ox = Math.round(cx - lw / 2), oy = Math.round(cy - lh / 2);
      if (hash2(ox, oy, id + 31) > 0.7) continue;
      if (!free(ox, oy, ox + lw - 1, oy + lh - 1, id, 1)) continue;
      if (placedLots.some(l => ox < l.x + l.w + 1 && ox + lw + 1 > l.x && oy < l.y + l.h + 1 && oy + lh + 1 > l.y)) continue;
      builders[era.id](ox, oy, lw, lh); placedLots.push({ era: era.id, x: ox, y: oy, w: lw, h: lh }); count++;
    }
  });

  // a ring of buildings of the age round each era's own landmark place, so that every shard has a recognisable centre
  ERAS.forEach((era, id) => {
    const [lw, lh] = sizes[era.id];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const ox = Math.round(era.seed[0] + Math.cos(a) * 10.5 - lw / 2), oy = Math.round(era.seed[1] + Math.sin(a) * 8.5 - lh / 2);
      if (!free(ox, oy, ox + lw - 1, oy + lh - 1, id, 0)) continue;
      if (placedLots.some(l => ox < l.x + l.w + 1 && ox + lw + 1 > l.x && oy < l.y + l.h + 1 && oy + lh + 1 > l.y)) continue;
      builders[era.id](ox, oy, lw, lh); placedLots.push({ era: era.id, x: ox, y: oy, w: lw, h: lh });
    }
  });

  // --- COLLISION SQUARE: six sectors of six pavements, glowing cracks along the sector lines
  const sectorOf = (x, y) => Math.floor(((Math.atan2(y - PY, x - PX) + Math.PI) / (Math.PI * 2)) * 6 + 0.5) % 6;
  c.paint((x, y) => inSquare(x, y, 17) && x > 0 && y > 0 && x < W - 1 && y < H - 1, (x, y) => ground[ERAS[sectorOf(x, y)].id](x, y));
  c.paint((x, y) => inSquare(x, y, 17) && x > 0 && y > 0 && x < W - 1 && y < H - 1 && Math.abs((((Math.atan2(y - PY, x - PX) + Math.PI) / (Math.PI * 2)) * 6 + 0.5) % 1 - 0.5) < 0.012 * 17 / Math.max(3, Math.hypot(x - PX, y - PY)) * 2, (x, y) => hash2(x, y, 2) > 0.5 ? "rift" : "riftCool");
  // --- THE ANACHRONISM TOWER, drawn as an ELEVATION (the way the houses of the map are: a roof, then a wall) so that it reads at the
  // player's own zoom. A medieval keep (red conical roof, a battlement of merlons, courses of stone with arrow slits) with a glass
  // skyscraper (steel crown, a neon band, a grid of panes that go from sky to deep blue) driven through its east side and rising
  // far above the roof; the stone is cracked and fallen where the slab went through. The lobby is a room under it.
  K.pw("ts_L", "#c4bbac"); K.pw("ts_M", "#a0988c"); K.pw("ts_D", "#6c655c"); K.pw("ts_slit", "#1c1a18"); K.pw("ts_rub", "#5c554c");
  K.pw("roof_A", "#cc4630"); K.pw("roof_B", "#9c2e22"); K.pw("roof_rim", "#641c16"); K.pw("flag", "#f0c848");
  K.pw("gl_A", "#b8ecff"); K.pw("gl_B", "#7ccaf0"); K.pw("gl_C", "#4a9cd2"); K.pw("steel", "#9aa8b8"); K.pw("steel_D", "#4a5868"); K.pw("neon_1", "#4af0ff"); K.pw("neon_2", "#ff58d0");
  K.sw("ts_stoneT", "wall-stone", look("#d0c8b8", 0.8, 1.14)); K.sw("ts_stoneTD", "wall-stone", look("#8e887c", 0.8, 0.82)); K.sw("ts_roofT", "wall-brick", look("#dc5238", 1.15, 1.12)); K.sw("ts_roofTD", "wall-brick", look("#a8301f", 1.1, 0.9));
  const PANE_SKY = { metal: "#0a2a44", secondary: "#2a74a8", panel: "#7ad0f4", light: "#e0faff", warning: "#ffffff", emissive: "#f0fcff", outline: "#06182a" };
  const PANE_DEEP = { metal: "#061a30", secondary: "#14508a", panel: "#3a8ed0", light: "#a8e4ff", warning: "#ff58d0", emissive: "#c8f0ff", outline: "#030c1c" };
  K.cw("gl_skyT", "observation-window", PANE_SKY); K.cw("gl_deepT", "observation-window", PANE_DEEP);
  const KX0 = 33, KX1 = 43, KC = 38;                                       // the keep, x 33..43, centred on 38
  const GX0 = 41, GX1 = 47;                                                // the glass tower, x 41..47
  // the cone of the roof (y 19..23), the roof's rim (y 24), the battlement (y 25), the walls (y 26..34)
  for (let k = 0; k < 5; k++) box(KC - k, 19 + k, KC + k, 19 + k, (x, y) => c.set(x, y, ((x + k) % 2 === 0) ? "ts_roofT" : "ts_roofTD"));
  box(KC, 17, KC, 18, (x, y) => c.set(x, y, "ts_D")); box(KC + 1, 17, KC + 2, 17, (x, y) => c.set(x, y, "flag"));         // the flagpole and its flag
  box(KX0, 24, KX1, 24, (x, y) => c.set(x, y, "roof_rim"));
  box(KX0, 25, KX1, 25, (x, y) => c.set(x, y, (Math.floor((x - KX0) / 2) % 2 === 0) ? "ts_stoneT" : "ts_stoneTD"));                // merlons and the gaps between them
  box(KX0, 26, KX1, 34, (x, y) => c.set(x, y, ((x + (y >> 2)) % 6 < 3) ? "ts_stoneT" : "ts_stoneTD"));                     // the body of the keep: stone, in blocks of two tones
  for (const [x, y] of [[35, 28], [38, 28], [35, 31], [38, 31], [36, 33]]) c.set(x, y, "ts_slit");                           // arrow slits
  // the glass tower: crown, neon band, panes from sky to deep blue, steel mullions and floor bands, a base
  box(GX0, 14, GX1, 14, (x, y) => c.set(x, y, "steel")); box(GX0, 15, GX1, 15, (x, y) => c.set(x, y, (x % 2) ? "neon_1" : "neon_2"));
  box(GX0, 16, GX1, 33, (x, y) => { c.set(x, y, ((x - GX0) % 3 === 0) ? "steel_D" : (y % 4 === 0 ? "steel" : (y < 25 ? "gl_skyT" : "gl_deepT"))); });
  box(GX0, 34, GX1, 34, (x, y) => c.set(x, y, "steel_D"));
  // where the slab went through: the stone is cracked and has fallen away along its west edge
  for (let y = 19; y <= 33; y++) for (let x = GX0 - 3; x < GX0; x++) if (c.isWall(c.get(x, y)) && x >= KX0 && hash2(x, y, 6) > 0.52 + (x - (GX0 - 3)) * 0.1) c.set(x, y, "ts_rub");
  for (const [x, y] of [[40, 34], [39, 34], [38, 34]]) c.set(x, y, "ts_rub");
  // the lobby: a room under the tower, walled, with a doorway on the south
  box(PX - 5, PY + 2, PX + 5, PY + 8, (x, y) => c.set(x, y, (x + y) % 2 ? "ts_M" : "ts_L"));
  box(PX - 4, PY + 3, PX + 4, PY + 7, (x, y) => c.set(x, y, (x + y) % 2 ? "marble" : "marbleB"));
  box(PX - 1, PY + 8, PX + 1, PY + 9, (x, y) => c.set(x, y, "carpetLike"));
  c.seal("mask");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["throne", PX - 3, PY + 4], ["server", PX + 2, PY + 4], ["drum", PX - 3, PY + 6], ["torii", PX + 3, PY + 6]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 10, 44), square = near(c, PX - 12, PY + 2), access = near(c, PX, PY + 5), exit = near(c, 71, 14);
  const eraAnchors = ERAS.map((e, i) => near(c, e.seed[0], e.seed[1]));
  const ring = ERAS.map((e, i) => [eraAnchors[i], eraAnchors[(i + 1) % 6]]);
  const routes = {
    toLobby: routeBetween(c, [square.x, square.y], [access.x, access.y], { wide: 3 }),
    entryToStone: routeBetween(c, [entry.x, entry.y], [eraAnchors[0].x, eraAnchors[0].y], { wide: 2 }),
    stoneToSquare: routeBetween(c, [eraAnchors[0].x, eraAnchors[0].y], [square.x, square.y], { wide: 3 }),
    toClassical: routeBetween(c, [square.x, square.y], [eraAnchors[1].x, eraAnchors[1].y], { wide: 2 }),
    toMedieval: routeBetween(c, [eraAnchors[1].x, eraAnchors[1].y], [eraAnchors[2].x, eraAnchors[2].y], { wide: 2 }),
    toSteam: routeBetween(c, [eraAnchors[2].x, eraAnchors[2].y], [eraAnchors[3].x, eraAnchors[3].y], { wide: 2 }),
    toExit: routeBetween(c, [eraAnchors[3].x, eraAnchors[3].y], [exit.x, exit.y], { wide: 2 }),
    toModern: routeBetween(c, [eraAnchors[3].x, eraAnchors[3].y], [eraAnchors[4].x, eraAnchors[4].y], { wide: 2 }),
    toCyber: routeBetween(c, [eraAnchors[4].x, eraAnchors[4].y], [eraAnchors[5].x, eraAnchors[5].y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, square, access, exit, ...eraAnchors].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // the Square: lanterns and a wreath of banners; each sector keeps one prop of its age near the tower
  placeAll(c, [["totem", PX - 12, PY - 1], ["column", PX - 8, PY - 11], ["well", PX + 4, PY - 12], ["engine", PX + 13, PY - 4], ["shelter", PX + 12, PY + 6], ["obelisk", PX - 4, PY + 14], ["lantern", PX - 9, PY + 6], ["lantern", PX + 9, PY + 12], ["lantern", PX - 11, PY - 7]], { snap: 2 });
  // stone camp: bonfire ring, a totem, bones, a ribcage, huts' logs
  const [sx, sy] = ERAS[0].seed;
  placeAll(c, [["hearth", sx, sy], ["totem", sx - 3, sy - 3], ["ribcage", sx + 5, sy + 4], ["stump", sx - 5, sy + 4], ["log", sx + 3, sy - 4], ["standing", sx - 7, sy - 2], ["standing", sx + 7, sy - 1], ["baobab", sx - 2, sy + 9], ["drum", sx + 2, sy + 2]], { snap: 2 });
  // classical: colonnade, statues, an altar, broken pieces
  const [cx2, cy2] = ERAS[1].seed;
  for (let i = -3; i <= 3; i++) c.put(i % 2 ? "column" : "broken", cx2 + i * 2, cy2 + 2, { removable: false });
  placeAll(c, [["altar", cx2, cy2 - 2], ["guardian", cx2 - 5, cy2 - 1], ["guardian", cx2 + 5, cy2 - 1], ["arch", cx2 - 8, cy2 + 5], ["arch", cx2 + 8, cy2 + 5], ["lantern", cx2 - 3, cy2 + 5]], { snap: 2 });
  // medieval: gate with a portcullis, armour, stalls, a well
  const [mx, my] = ERAS[2].seed;
  placeAll(c, [["portcullis", mx - 1, my - 3], ["armor", mx - 4, my], ["armor", mx + 4, my], ["rack", mx - 6, my + 3], ["stall", mx + 6, my + 4], ["well", mx, my + 4], ["barricade", mx + 2, my - 5], ["banquet", mx - 2, my + 8], ["tree", mx + 8, my - 2]], { snap: 2 });
  // steam: the great engine and the boilers
  const [tx, ty] = ERAS[3].seed;
  placeAll(c, [["engine", tx, ty], ["engine", tx - 4, ty + 2], ["gears", tx + 4, ty + 1], ["pump", tx - 2, ty - 3], ["furnace", tx + 6, ty + 4], ["boiler", tx - 6, ty - 2], ["steamConsole", tx + 2, ty + 3], ["scrap", tx - 5, ty + 6], ["crate", tx + 8, ty - 3], ["barrel", tx + 9, ty - 1]], { snap: 2 });
  // modern: a bus stop with a kiosk, vending machines, barriers, benches
  const [dx, dy] = ERAS[4].seed;
  placeAll(c, [["shelter", dx, dy - 2], ["kiosk", dx + 4, dy - 2], ["vending", dx - 3, dy - 2], ["vending", dx - 4, dy - 2], ["barrier", dx - 5, dy + 5], ["barrier", dx + 5, dy + 5], ["parkBench", dx + 1, dy + 4], ["dumpster", dx + 7, dy - 6], ["locker", dx - 7, dy + 3], ["filing", dx + 8, dy + 2]], { snap: 2 });
  // cyber: a hologram obelisk, data pillars and a signal tower
  const [yx, yy] = ERAS[5].seed;
  placeAll(c, [["obelisk", yx, yy], ["data", yx - 4, yy - 2], ["data", yx + 4, yy - 2], ["signal", yx + 7, yy + 2], ["neonBlock", yx - 6, yy + 3], ["avatar", yx + 2, yy - 4], ["firewall", yx - 2, yy + 4], ["portal", yx + 9, yy - 3]], { snap: 2 });
  // decoration by era (each in its own shard)
  const era = (id, list, count, spacing = 3) => c.scatterDeco(list, { region: (x, y) => c.isFloorAt(x, y) && shard(x, y) === id && !inSquare(x, y, 16), count, spacing });
  era(0, ["bone", "pebble", "tribal", "firewood", "sack", "fire"], 20, 3); era(1, ["banner", "rune", "crest", "pot", "coin", "scroll"], 16, 3.4); era(2, ["shield", "hanging", "fruit", "cloth", "food", "banner", "sign"], 20, 3.2);
  era(3, ["gear", "gearTrain", "steam", "valve", "rust", "pipe", "blueprint", "scrapParts"], 22, 3); era(4, ["cone", "roadSign", "lamp", "hydrant", "mail", "trash", "graffiti", "poster", "manhole", "planter"], 24, 3); era(5, ["circuit", "packets", "code", "neonArrow", "scan", "holo", "pulse", "glitch"], 24, 3);
  c.scatterDeco(["spark", "crack", "rubbleDeco"], { region: (x, y) => c.isFloorAt(x, y) && inSquare(x, y, 17) && Math.hypot(x - PX, y - PY) > 11, count: 22, spacing: 3 });
  c.scatterDeco(["rubbleDeco", "crack"], { region: (x, y) => c.isFloorAt(x, y) && [c.get(x + 1, y), c.get(x - 1, y), c.get(x, y + 1), c.get(x, y - 1)].some(t => t && [c.tok("rubble"), c.tok("rubbleDark"), c.tok("rubbleGlow")].includes(t)), count: 30, spacing: 3 });
  placeDecos(c, [["rune", PX, PY + 9], ["spark", PX - 2, PY + 5], ["spark", PX + 2, PY + 5], ["scroll", PX - 4, PY + 4], ["circuit", PX + 4, PY + 4], ["fire", PX, PY + 6]]);

  // the clutter of each age, thicker towards the era's own landmark: props only of that age, in that shard
  const clutter = (id, names, count, spacing = 4.5) => c.scatter(names, { region: (x, y) => c.isFloorAt(x, y) && shard(x, y) === id && !seamAt[y * W + x] && !inSquare(x, y, 15), count, spacing, removable: true });
  clutter(0, ["log", "stump", "standing", "baobab"], 12); clutter(1, ["broken", "arch", "column", "guardian"], 11); clutter(2, ["crate", "barrel", "cart", "tree", "stall"], 12);
  clutter(3, ["scrap", "gears", "boiler", "crate", "pump"], 12); clutter(4, ["barrier", "dumpster", "parkBench", "vending", "locker"], 12); clutter(5, ["data", "neonBlock", "signal", "firewall", "avatar"], 12);

  const repair = c.ensureConnected(() => "rubbleDark");

  // ================================================================ lights
  c.light(PX + 0.5, PY + 0.5, 14, "#fff0c8", 0.55);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; c.light(PX + 0.5 + Math.cos(a) * 12, PY + 0.5 + Math.sin(a) * 12, 7, ["#ffb060", "#fff0d0", "#ffd890", "#ffa850", "#a8d8ff", "#5af0ff"][i], 0.4, { flicker: 0.06 }); }
  c.light(PX + 0.5, PY + 5.5, 5, "#fff4d0", 0.5);
  for (const [i, color] of [[0, "#ff9a40"], [1, "#fff4e0"], [2, "#ffd070"], [3, "#ff9040"], [4, "#c8e8ff"], [5, "#ff60d0"]]) c.light(ERAS[i].seed[0] + 0.5, ERAS[i].seed[1] + 0.5, 9, color, 0.42, { flicker: i === 0 || i === 3 ? 0.08 : 0.02 });
  for (const g of gaps) c.light(g.x + 0.5, g.y + 0.5, 4, "#ffb860", 0.38, { flicker: 0.1 });

  const scene = makeScene({
    id: "fm29-08-clash-dusk",
    name: "時代の衝突 — 黄昏",
    description: "Warm dusk over six ages: each shard has a lamp of its own colour (fire, white marble, torch, furnace, sodium, neon) and the seams glow amber.",
    theme: "core:scene-steampunk-clockwork",
    palette: { base: "#2a241e", secondary: "#6a6258", line: "#ffc870", accent: "#ff60d0", emissive: "#fff0d0", outline: "#181410", body: "#8a6a3a", surface: "#d8b058", trim: "#2a2420", metal: "#c8a860", fabric: "#3a6ac0", detail: "#a8a8b4", panel: "#6a8aa8", light: "#fff0d0" },
    ambientColor: "#ffe4c8",
    ambientIntensity: 0.82,
        grading: [{ type: "color-tint", color: "#ffc890", strength: 0.06 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.3, blur: 1.6 }, { type: "vignette", strength: 0.2 }]
  });

  const lobby = access;
  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "landmark-chain"],
    densityClass: "high",
    themeStatement: "六つの時代が破片になって一つの広場のまわりに押し合わされた都市。石器の集落、古典の列柱、中世の門前町、蒸気の工場、現代の街路、未来のネオン街。破片の境は融けた瓦礫の壁で、隙間が一つか二つ。中央の衝突広場には六つの舗装の扇形と、中世の円い塔に現代のガラスの高層ビルが突き刺さった『時代錯誤の塔』があり、ロビーには玉座とサーバーラックと太鼓と鳥居が並ぶ。",
    primaryLandmark: { description: "衝突広場中央の時代錯誤の塔：中世の円い石塔（赤い円錐の屋根）に現代のガラスの高層ビルが東から突き刺さり、ネオンの帯が巻く。ロビーに玉座・サーバーラック・太鼓・鳥居が並ぶ", cells: [[PX - 9, PY - 9], [PX + 10, PY + 10]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "石器の集落の南西の焚き火の跡" },
      primaryLandmarkAccess: { ...lobby, passableRequired: true, note: "時代錯誤の塔のロビー、玉座とサーバーラックの間" },
      exit: { ...exit, passableRequired: true, note: "蒸気の工場の北、線路の脇" },
      exits: [],
      secondaryLandmarks: [{ id: "collisionSquare", ...square, note: "衝突広場の西、石器の扇形" }, ...ERAS.map((e, i) => ({ id: `era-${e.id}`, ...eraAnchors[i], note: `${e.name}の破片の中心` }))],
      activityZones: [{ id: "squareRing", ...near(c, PX + 12, PY + 8) }],
      quietZones: [{ id: "cyberCorner", ...near(c, 14, 58) }]
    },
    requiredConnections: [["entry", "era-stone"], ["era-stone", "collisionSquare"], ["collisionSquare", "primaryLandmarkAccess"], ["collisionSquare", "era-classical"], ["era-classical", "era-medieval"], ["era-medieval", "era-steam"], ["era-steam", "exit"], ["era-steam", "era-modern"], ["era-modern", "era-cyber"], ["era-cyber", "cyberCorner"]],
    protectedRoutes: [
      protectedRoute(c, { id: "camp-to-stone-heart", from: "entry", to: "era-stone", waypoints: routes.entryToStone, purpose: "焚き火の跡から石器の集落の中心へ" }),
      protectedRoute(c, { id: "stone-to-square", from: "era-stone", to: "collisionSquare", waypoints: routes.stoneToSquare, purpose: "集落から衝突広場の西へ" }),
      protectedRoute(c, { id: "square-to-tower", from: "collisionSquare", to: "primaryLandmarkAccess", waypoints: routes.toLobby, purpose: "広場から時代錯誤の塔のロビーへ" }),
      protectedRoute(c, { id: "square-to-classical", from: "collisionSquare", to: "era-classical", waypoints: routes.toClassical, purpose: "広場から古典の列柱の街へ" }),
      protectedRoute(c, { id: "classical-to-medieval", from: "era-classical", to: "era-medieval", waypoints: routes.toMedieval, purpose: "古典の街から中世の門前町へ" }),
      protectedRoute(c, { id: "medieval-to-steam", from: "era-medieval", to: "era-steam", waypoints: routes.toSteam, purpose: "中世から蒸気の工場へ" }),
      protectedRoute(c, { id: "steam-to-exit", from: "era-steam", to: "exit", waypoints: routes.toExit, purpose: "工場から北の線路脇へ" }),
      protectedRoute(c, { id: "steam-to-modern", from: "era-steam", to: "era-modern", waypoints: routes.toModern, purpose: "蒸気から現代の街路へ" }),
      protectedRoute(c, { id: "modern-to-cyber", from: "era-modern", to: "era-cyber", waypoints: routes.toCyber, purpose: "現代から未来のネオン街へ" })
    ],
    visualSelfQa: SELF_QA["fm29-08"],
    intendedEnclosures: []
  };
  review.protectedRoutes.push(protectedRoute(c, { id: "cyber-to-corner", from: "era-cyber", to: "cyberCorner", waypoints: routeBetween(c, [eraAnchors[5].x, eraAnchors[5].y], [review.anchors.quietZones[0].x, review.anchors.quietZones[0].y], { wide: 2 }), purpose: "未来のネオン街の西の静かな隅へ" }));
  if (process.env.FM29_VERBOSE) console.log(`fm29-08 stats ${JSON.stringify(stats)} lots: ${placedLots.length} (${ERAS.map(e => `${e.id}:${placedLots.filter(l => l.era === e.id).length}`).join(' ')})`);
  debugDump(c, "fm29-08");
  return { c, scene, review, repair, routes };
}

export function collisionSource() {
  const { c, scene, review } = designCollision();
  return toSource(c, {
    canonicalId: "FM29-08",
    id: "fm29-08",
    name: "複数時代が衝突した都市",
    description: "石器・古典・中世・蒸気・現代・未来の六つの破片が一つの広場に押し合わされた都市。中央に中世の塔を現代の高層ビルが貫く時代錯誤の塔。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "eras-collide", "fragmented", "landmark-chain", "anachronism"],
    visualScene: scene.id,
    audioScene: "fantasy-infernal:audio-chaos-maze",
    package: PACKAGE,
    scene,
    review
  });
}
