// FM27-02 空に浮かぶ住宅街 — a suburb that came loose from the ground and drifts at dawn.
//
// Five chunks of an ordinary neighbourhood float in a pastel sky: the first street with its mailbox and
// a pink house, a lane of two houses, a playground with a carousel, a round cul-de-sac with a lawn, and
// - on the biggest chunk - the last house of the street, whose door stands open with a lamp lit inside.
// The chunks are joined by plank bridges that carry the road's dashed centre line across the gaps, so the
// street goes on even though the ground does not. The network is a ring (two ways to the last house).
// Fragmented + Landmark Chain + Reveal: the player starts on the smallest chunk and the sky opens out;
// the coral roof and chimney smoke of the Last House are the one warm thing on the horizon.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource, curve } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 84, H = 62;
const POLISH = "surface-snow-as-wall";
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (r, g, b) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

export function designSkySuburb() {
  const c = new Canvas({ width: W, height: H, seed: 2702 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- sky: seven bands from peach at the bottom to a pale blue at the top
  const skyBand = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return K.sw(`sky${i}`, POLISH, tint(hex(lerp(250, 150, t), lerp(188, 205, t), lerp(170, 245, t)), 1.0, 1.4)); });
  const skyOf = y => skyBand[Math.max(0, Math.min(7, Math.floor((1 - y / H) * 8)))];
  const cloud = K.sw("cloud", POLISH, tint("#fff6f0", 0.3, 1.6));
  const cloudShade = K.sw("cloudShade", POLISH, tint("#f4d0d0", 0.5, 1.4));
  const rimEarth = K.sw("rimEarth", "surface-dirt-as-wall", tint("#a8764e", 0.7, 0.95));
  const rimEarthDark = K.sw("rimEarthDark", "surface-dirt-as-wall", tint("#7a5238", 0.7, 0.8));
  const rimRoot = K.sw("rimRoot", "surface-dirt-as-wall", tint("#c49a68", 0.6, 1));
  // ground
  const grass = K.sf("grass", "surface-grass", tint("#b8e08a", 0.75, 1.15));
  const grassB = K.sf("grassB", "surface-grass", tint("#a4d47a", 0.75, 1.05));
  const lawn = K.sf("lawn", "surface-grass", tint("#c8ee98", 0.7, 1.2));
  const road = K.sf("road", "surface-asphalt", tint("#8a8aa0", 0.35, 1.05));
  const roadB = K.sf("roadB", "surface-asphalt", tint("#9696ac", 0.3, 1.1));
  const roadLine = K.sf("roadLine", "surface-concrete", tint("#fff4c8", 0.5, 1.4));
  const walk = K.sf("walk", "surface-concrete", tint("#e8dcd0", 0.45, 1.35));
  const walkB = K.sf("walkB", "surface-concrete", tint("#d8ccc0", 0.3, 1.1));
  const plank = K.sf("plank", "surface-wood-floor", tint("#e0b078", 0.7, 1.1));
  const plankB = K.sf("plankB", "surface-wood-floor", tint("#c89860", 0.7, 1));
  const path = K.sf("path", "surface-cobblestone", tint("#e4c8a8", 0.5, 1.1));
  const sand = K.sf("sand", "surface-sand", tint("#f0d8a0", 0.6, 1.2));
  const flowerBed = K.sf("flowerBed", "surface-dirt", tint("#9a6a48", 0.6, 0.95));
  const stairStone = K.sf("stairStone", "surface-snow", tint("#f4e8e0", 0.25, 1.4));
  const floorIn = K.sf("floorIn", "surface-wood-floor", tint("#f0c890", 0.6, 1.2));
  const rugIn = K.sf("rugIn", "surface-snow", tint("#e88a8a", 0.7, 1.1));
  const rail = K.sw("rail", POLISH, tint("#f4e4d4", 0.45, 1.4));
  const railPost = K.sw("railPost", POLISH, tint("#d49a6a", 0.6, 1.15));
  // house materials
  const roofs = {
    coral: [K.sw("roofCoral", POLISH, tint("#e8765e", 0.85, 1.35)), K.sw("roofCoralHi", POLISH, tint("#f4a088", 0.7, 1.5)), K.sw("roofCoralLo", POLISH, tint("#b8503e", 0.85, 1.15))],
    blue: [K.sw("roofBlue", POLISH, tint("#6a8ed0", 0.8, 1.3)), K.sw("roofBlueHi", POLISH, tint("#98b4e8", 0.7, 1.45)), K.sw("roofBlueLo", POLISH, tint("#4a68a8", 0.8, 1.15))],
    green: [K.sw("roofGreen", POLISH, tint("#58b088", 0.75, 1.3)), K.sw("roofGreenHi", POLISH, tint("#8ad4aa", 0.65, 1.45)), K.sw("roofGreenLo", POLISH, tint("#388a68", 0.75, 1.15))],
    plum: [K.sw("roofPlum", POLISH, tint("#a870c0", 0.65, 1.3)), K.sw("roofPlumHi", POLISH, tint("#c8a0dc", 0.55, 1.45)), K.sw("roofPlumLo", POLISH, tint("#7a4a98", 0.7, 1.15))],
    gold: [K.sw("roofGold", POLISH, tint("#e8b850", 0.8, 1.4)), K.sw("roofGoldHi", POLISH, tint("#f8d88a", 0.65, 1.55)), K.sw("roofGoldLo", POLISH, tint("#b88a30", 0.8, 1.2))]
  };
  const faces = { pink: "#fcd4d4", lemon: "#fcf0b8", mint: "#c8f0d8", sky: "#cce0fa", white: "#fffaf4", lilac: "#e4d4f8" };
  const faceTok = Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, K.sw(`face-${k}`, POLISH, tint(v, 0.7, 1.4))]));
  const winLit = K.sw("winLit", POLISH, tint("#ffd470", 0.85, 1.5));
  const winCool = K.sw("winCool", POLISH, tint("#9ad0f0", 0.7, 1.3));
  const doorTok = K.sw("doorTok", POLISH, tint("#c0583c", 0.8, 1));
  const doorBlue = K.sw("doorBlue", POLISH, tint("#3e6ab0", 0.8, 1));
  const doorGold = K.sw("doorGold", POLISH, tint("#f0c040", 0.9, 1.3));
  const chimney = K.sw("chimney", POLISH, tint("#b88070", 0.6, 1));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => skyOf(y));
  // clouds: soft puffs of two whites
  const puffs = [[6, 8, 6, 2], [28, 4, 7, 2.2], [56, 6, 6, 2], [77, 9, 5, 1.8], [4, 28, 4, 1.6], [46, 30, 6, 2], [80, 34, 4, 1.8], [18, 58, 8, 2.2], [48, 57, 9, 2.4], [76, 56, 6, 2], [40, 20, 4, 1.4], [10, 36, 5, 1.6]];
  for (const [px, py, rx, ry] of puffs) { c.ellipse(px, py + 0.6, rx, ry * 0.8, cloudShade); c.ellipse(px, py, rx, ry, cloud); c.ellipse(px - rx * 0.4, py - ry * 0.5, rx * 0.55, ry * 0.8, cloud); c.ellipse(px + rx * 0.45, py - ry * 0.35, rx * 0.5, ry * 0.75, cloud); }

  // the chunks (cx, cy, rx, ry)
  const chunks = {
    A: [12, 48, 10.5, 6.2], B: [38, 40, 10, 6.4], C: [30, 15, 9.5, 6.2], D: [60, 47, 9.5, 6.4], E: [65, 17, 15, 10]
  };
  const jag = (x, y, id) => (c.noise(x + id * 31, y - id * 17, 3.1, 2) - 0.5) * 0.34;
  const inChunk = (id, grow = 0) => (x, y) => { const [cx, cy, rx, ry] = chunks[id]; return ((x + 0.5 - cx) / (rx + grow)) ** 2 + ((y + 0.5 - cy) / (ry + grow)) ** 2 + jag(x, y, id.charCodeAt(0)) <= 1; };
  let seed = 0;
  for (const id of Object.keys(chunks)) {
    seed++;
    // an earth lip below (south) and around the ground: the ground is a slab, seen from above as a rim
    c.paint((x, y) => inChunk(id, 1.9)(x, y), (x, y) => (y > chunks[id][1] + 1 ? (c.noise(x, y, 2, 2) > 0.5 ? rimEarthDark : rimEarth) : rimRoot));
    c.paint(inChunk(id), (x, y) => (c.noise(x + seed * 9, y, 4, 2) > 0.58 ? grassB : c.noise(x, y + seed * 4, 6, 2) > 0.66 ? lawn : grass));
    // roots and a lump of earth that hangs off the lower edge: small separate rocks drifting beneath
    const [cx, cy, rx, ry] = chunks[id];
    c.ellipse(cx + 2, cy + ry + 2.6, rx * 0.35, 1.3, rimEarthDark); c.ellipse(cx - rx * 0.4, cy + ry + 3.6, 1.8, 1.1, rimEarth);
  }

  // ---- bridges: a plank deck two cells wide with a railing, the street's dashed line carried across
  const bridges = {
    AB: [[22, 49], [27, 47], [31, 44], [33, 42]], BC: [[34, 34], [32, 28], [31, 22], [30, 20]], BD: [[47, 42], [51, 44], [53, 46], [54, 47]],
    CE: [[38, 15], [44, 14], [50, 15], [54, 16]], DE: [[62, 41], [64, 36], [65, 30], [65, 26]]
  };
  const deck = new Set();
  for (const pts of Object.values(bridges)) {
    const samples = curve(pts, 10);
    for (let i = 0; i < samples.length - 1; i++) {
      const [ax, ay] = samples[i], [bx, by] = samples[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let s = 0; s <= n; s++) { const x = ax + (bx - ax) * s / n, y = ay + (by - ay) * s / n; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.hypot(dx, dy) <= 1.15) deck.add(`${Math.round(x) + dx},${Math.round(y) + dy}`); }
    }
  }
  const isGround = (x, y) => Object.keys(chunks).some(id => inChunk(id, 1.9)(x, y));
  for (const key of deck) { const [x, y] = key.split(",").map(Number); if (!isGround(x, y)) c.set(x, y, (x + y) % 2 ? plank : plankB); }
  // railing: every sky cell touching a deck cell
  const railCells = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (deck.has(`${x},${y}`) || isGround(x, y)) continue;
    let touch = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (deck.has(`${x + dx},${y + dy}`) && !isGround(x + dx, y + dy)) touch = true;
    if (touch) railCells.push([x, y]);
  }
  for (const [x, y] of railCells) c.set(x, y, (x + y) % 3 === 0 ? railPost : rail);
  // the deck cells that meet a ground rim become floor right up to the grass (open the rim there)
  for (const key of deck) { const [x, y] = key.split(",").map(Number); if (isGround(x, y) && !inChunk("A")(x, y) && ![..."BCDE"].some(id => inChunk(id)(x, y))) c.set(x, y, (x + y) % 2 ? plank : plankB); }

  // ---- the street on each chunk: asphalt with a dashed line, a pavement strip, a lawn each side
  const strokeRoad = (pts, r, token) => c.stroke(curve(pts, 10), r, token, { jitter: 0.05 });
  const streets = {
    A: [[4, 49], [12, 49], [20, 50]], B: [[30, 42], [38, 41], [46, 43]], C: [[24, 17], [31, 16], [38, 16]], D: [[52, 48], [60, 48], [66, 47]], E: [[54, 17], [62, 19], [68, 20], [74, 20]]
  };
  for (const [id, pts] of Object.entries(streets)) { strokeRoad(pts, 2.6, walk); strokeRoad(pts, 1.7, road); }
  // cul-de-sac on D and a plaza on E
  c.disc(61, 47.5, 4.6, walk); c.disc(61, 47.5, 3.6, road); c.disc(61, 47.5, 1.8, lawn);
  c.disc(70, 20, 6.4, walk); c.disc(70, 20, 5.6, stairStone);
  // dashed centre line, carried across bridges
  for (const pts of [...Object.values(streets), ...Object.values(bridges)]) {
    const samples = curve(pts, 6);
    samples.forEach(([x, y], i) => { if (i % 3 === 0 && (c.isFloorAt(Math.round(x), Math.round(y)))) { const t = c.get(Math.round(x), Math.round(y)); if (t === road || t === roadB || t === plank || t === plankB) c.set(Math.round(x), Math.round(y), roadLine); } });
  }

  // ---- houses: roof above, face below (windows lit warm, a door), chimney optional
  const houses = [];
  const house = (id, x0, y0, w, h, { roof = "coral", face = "pink", door = doorTok, lit = 0.6, chimneyAt = null, seed = 1, slope = true } = {}) => {
    const faceH = 2, roofH = h - faceH;
    const [rMid, rHi, rLo] = roofs[roof];
    for (let y = y0; y < y0 + roofH; y++) for (let x = x0; x < x0 + w; x++) {
      const ridge = y === y0 + Math.floor(roofH / 2) - (roofH % 2 === 0 ? 1 : 0);
      c.set(x, y, ridge ? rHi : (y < y0 + roofH / 2 ? rMid : rLo));
    }
    for (let x = x0; x < x0 + w; x++) c.set(x, y0 + roofH - 1, rLo);
    for (let y = y0 + roofH; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const windowCol = (x - x0) % 2 === 1 && x > x0 && x < x0 + w - 1;
      c.set(x, y, windowCol && y === y0 + roofH ? (hash2(x, y, seed) < lit ? winLit : winCool) : faceTok[face]);
    }
    const dx = x0 + Math.floor(w / 2); c.set(dx, y0 + h - 1, door); c.set(dx, y0 + h - 2, door);
    if (chimneyAt != null) { c.set(x0 + chimneyAt, y0 - 1, chimney); c.set(x0 + chimneyAt, y0, chimney); }
    houses.push({ id, x0, y0, w, h, door: [dx, y0 + h - 1] });
  };
  house("A1", 6, 41, 8, 5, { roof: "coral", face: "pink", seed: 11, chimneyAt: 5 });
  house("A2", 17, 43, 6, 4, { roof: "blue", face: "white", door: doorBlue, seed: 12 });
  house("B1", 31, 33, 7, 5, { roof: "blue", face: "sky", door: doorGold, seed: 13, chimneyAt: 1 });
  house("B2", 40, 34, 7, 5, { roof: "green", face: "lemon", seed: 14 });
  house("B3", 42, 46, 6, 4, { roof: "plum", face: "lilac", seed: 15 });
  house("C1", 25, 8, 7, 5, { roof: "gold", face: "white", seed: 16, chimneyAt: 5 });
  house("D1", 53, 41, 6, 4, { roof: "green", face: "mint", seed: 17 });
  house("D2", 65, 41, 6, 4, { roof: "coral", face: "lemon", seed: 18, chimneyAt: 4 });
  house("D3", 55, 51, 7, 4, { roof: "plum", face: "pink", door: doorBlue, seed: 19 });

  // ---- the Last House (chunk E): 13 wide, 9 tall, three chimneys, round gold window, an open door and a room inside
  const LX = 59, LY = 7, LW = 15, LH = 10;
  {
    const [rMid, rHi, rLo] = roofs.coral;
    for (let y = LY; y < LY + 6; y++) for (let x = LX; x < LX + LW; x++) c.set(x, y, y === LY + 2 ? rHi : y < LY + 3 ? rMid : rLo);
    for (let x = LX; x < LX + LW; x++) c.set(x, LY + 5, rLo);
    // dormers
    for (const dx of [LX + 3, LX + 10]) { for (let y = LY + 1; y <= LY + 3; y++) for (let x = dx; x <= dx + 1; x++) c.set(x, y, y === LY + 1 ? rHi : faceTok.white); c.set(dx, LY + 2, winLit); c.set(dx + 1, LY + 2, winLit); }
    // three chimneys
    for (const cx of [LX + 1, LX + 7, LX + 13]) { c.set(cx, LY - 1, chimney); c.set(cx, LY, chimney); c.set(cx, LY + 1, chimney); }
    // the face: three rows, a round gold window above the door, lit windows either side
    for (let y = LY + 6; y < LY + LH; y++) for (let x = LX; x < LX + LW; x++) c.set(x, y, faceTok.white);
    for (const wx of [LX + 2, LX + 4, LX + 10, LX + 12]) { c.set(wx, LY + 7, winLit); c.set(wx, LY + 8, winLit); }
    // round window (a diamond of gold)
    const gx = LX + 7;
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) c.set(gx + dx, LY + 7 + dy - 1 + 1, doorGold);
    // open door (floor) and the room inside
    for (let y = LY + 8; y < LY + LH; y++) { c.set(gx, y, floorIn); }
    c.set(gx, LY + LH - 1, floorIn);
  }
  // the room inside: the doorway leads up into a 7 x 3 parlour hidden behind the facade (carved into the roof block's lower rows)
  for (let y = LY + 6; y <= LY + 7; y++) for (let x = LX + 5; x <= LX + 9; x++) if (x === LX + 5 || x === LX + 9) c.set(x, y, faceTok.white); else c.set(x, y, (x + y) % 2 ? floorIn : rugIn);
  c.set(LX + 7, LY + 5, floorIn);

  // ---- stone stair leading up to the Last House's door and the lane that feeds it
  c.rect(LX + 5, LY + LH, LX + 9, LY + LH + 3, stairStone);
  for (let x = LX + 5; x <= LX + 9; x++) c.set(x, LY + LH + 1, walkB);

  // the outer rim must be sky
  c.seal(skyBand[0]);

  // ================================================================ anchors, routes
  const entry = { x: 9, y: 49 };
  const access = near(c, LX + 7, LY + LH + 2);
  const doorway = near(c, LX + 7, LY + LH - 1);
  const parlour = near(c, LX + 7, LY + 7);
  const stops = {
    pink: near(c, 10, 47), lane: near(c, 35, 42), play: near(c, 30, 20), cul: near(c, 61, 50), bridge: near(c, 28, 45)
  };
  const routes = {
    toLane: routeBetween(c, [entry.x, entry.y], [stops.lane.x, stops.lane.y], { wide: 2 }),
    toPlay: routeBetween(c, [stops.lane.x, stops.lane.y], [stops.play.x, stops.play.y], { wide: 2 }),
    toLast: routeBetween(c, [stops.play.x, stops.play.y], [access.x, access.y], { wide: 2 }),
    toCul: routeBetween(c, [stops.lane.x, stops.lane.y], [stops.cul.x, stops.cul.y], { wide: 2 }),
    culToLast: routeBetween(c, [stops.cul.x, stops.cul.y], [access.x, access.y], { wide: 2 }),
    toParlour: routeBetween(c, [access.x, access.y], [parlour.x, parlour.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, doorway, parlour, ...Object.values(stops)].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const rows = [];
  const place = list => placeAll(c, list);
  // A: first street
  place([[o("stone-lantern", "gold"), 5, 51], [o("park-bench", "wood"), 14, 52], [o("hedge-block", "meadow"), 6, 47], [o("hedge-block", "meadow"), 7, 47], [o("hedge-block", "meadow"), 8, 47], [o("broadleaf-tree", "meadow"), 3, 44], [o("bus-shelter", "milk"), 18, 52]]);
  rows.push([D("mailbox", "coral"), 9, 47], [D("street-lamp", "gold"), 4, 47], [D("street-lamp", "gold"), 16, 47], [D("flowerbed-border", "rose"), 7, 46], [D("tulip", "rose"), 8, 46], [D("daisy", "milk"), 9, 46], [D("potted-plant", "meadow"), 13, 46], [D("paper-crane", "milk"), 12, 50]);
  // B: lane
  place([[o("hedge-block", "meadow"), 31, 39], [o("hedge-block", "meadow"), 32, 39], [o("broadleaf-tree", "meadow"), 46, 38], [o("willow-tree", "meadow"), 36, 45], [o("park-bench", "wood"), 41, 43], [o("hedge-block", "meadow"), 40, 39], [o("dumpster", "mint"), 47, 45]]);
  rows.push([D("mailbox", "sky"), 34, 40], [D("mailbox", "lemon"), 43, 40], [D("fire-hydrant", "coral"), 36, 43], [D("street-lamp", "gold"), 38, 43], [D("sunflower", "gold"), 39, 40], [D("sunflower", "gold"), 40, 40], [D("fabric-roll", "rose"), 35, 36], [D("fabric-roll", "sky"), 36, 36], [D("banner", "lilac"), 37, 36], [D("paper-crane", "milk"), 30, 45]);
  // C: playground
  place([[o("carousel-core", "candy"), 30, 19], [o("giant-toy-block", "candy"), 24, 20], [o("kinetic-mobile", "gold"), 36, 12], [o("park-bench", "wood"), 35, 18], [o("hedge-block", "meadow"), 22, 14], [o("hedge-block", "meadow"), 22, 15], [o("willow-tree", "meadow"), 36, 9]]);
  rows.push([D("toy-brick", "candy"), 27, 22], [D("toy-brick", "candy"), 33, 22], [D("confetti", "candy"), 29, 18], [D("confetti", "candy"), 31, 22], [D("candy-piece", "candy"), 26, 18], [D("mailbox", "gold"), 27, 14], [D("paper-crane", "milk"), 26, 16]);
  // D: cul-de-sac
  place([[o("mana-fountain", "aqua"), 61, 47], [o("hedge-block", "meadow"), 56, 45], [o("hedge-block", "meadow"), 57, 45], [o("park-bench", "wood"), 66, 50], [o("broadleaf-tree", "meadow"), 68, 44], [o("hedge-block", "meadow"), 63, 54]]);
  rows.push([D("mailbox", "mint"), 55, 44], [D("mailbox", "lemon"), 66, 44], [D("street-lamp", "gold"), 57, 49], [D("street-lamp", "gold"), 65, 49], [D("road-marking"), 61, 52], [D("flowerbed-border", "rose"), 58, 53], [D("rose", "rose"), 59, 53], [D("tulip", "gold"), 60, 53], [D("paper-crane", "milk"), 62, 50]);
  // E: the last house's garden: lanterns up the stair, a tree each side, flowers, a lone swing
  place([[o("stone-lantern", "gold"), LX + 4, LY + LH + 1], [o("stone-lantern", "gold"), LX + 10, LY + LH + 1], [o("broadleaf-tree", "meadow"), LX - 3, LY + 8], [o("willow-tree", "meadow"), LX + LW + 1, LY + 8], [o("hedge-block", "meadow"), LX + 1, LY + LH + 2], [o("hedge-block", "meadow"), LX + 2, LY + LH + 2], [o("hedge-block", "meadow"), LX + 12, LY + LH + 2], [o("hedge-block", "meadow"), LX + 13, LY + LH + 2], [o("celestial-globe", "gold"), LX - 4, LY + LH + 4]]);
  place([[o("round-table", "wood"), LX + 6, LY + 7], [o("chair", "wood"), LX + 8, LY + 7], [o("hearth", "coral"), LX + 6, LY + 6]]);
  for (let y = LY + LH + 1; y <= LY + LH + 3; y++) rows.push([D("potted-plant", "meadow"), LX + 4, y + 0.0 | 0]);
  rows.push([D("tulip", "rose"), LX + 2, LY + LH + 1], [D("daisy", "milk"), LX + 3, LY + LH + 1], [D("rose", "rose"), LX + 11, LY + LH + 1], [D("sunflower", "gold"), LX + 12, LY + LH + 1], [D("mailbox", "gold"), 54, 19], [D("poster", "gold"), LX + 6, LY + 9]);
  rows.push([D("cloud-wisp", "milk"), LX + 1, LY - 3], [D("cloud-wisp", "milk"), LX + 7, LY - 3], [D("cloud-wisp", "milk"), LX + 13, LY - 3]);
  // street furniture across all chunks
  for (const [x, y] of [[20, 52], [46, 42], [24, 19], [70, 24], [74, 20], [58, 17]]) rows.push([D("street-lamp", "gold"), x, y]);
  for (const [x, y] of [[5, 52], [28, 46], [50, 40], [60, 55], [72, 17], [52, 20], [34, 14]]) rows.push([D("floating-card", "lilac"), x, y]);
  for (const [x, y] of [[14, 50], [42, 41], [64, 47], [57, 18], [34, 17]]) rows.push([D("dream-star", "gold"), x, y]);
  c.ensureConnected(() => rail);
  placeDecos(c, rows);
  // rail posts at the ends of each bridge (lamps)
  // ---- lights: warm windows, the Last House blazing, lamps along the street, pearl sky
  const lit = [[6, 41], [17, 43], [31, 33], [40, 34], [42, 46], [25, 8], [53, 41], [65, 41], [55, 51]];
  for (const [x, y] of lit) c.light(x + 3.5, y + 3, 4.6, "#ffcc7a", 0.7);
  c.light(LX + 7.5, LY + 8.5, 12, "#ffd890", 0.85); c.light(LX + 7.5, LY + 3, 9, "#ffb090", 0.5); c.light(LX + 7.5, LY + LH + 2, 6, "#fff0c0", 0.7);
  for (const [x, y] of [[4, 47], [16, 47], [38, 43], [57, 49], [65, 49]]) c.light(x + 0.5, y + 0.5, 4.2, "#ffe0a0", 0.55);
  c.light(36, 40, 12, "#fff0e0", 0.3); c.light(12, 48, 10, "#ffe8d0", 0.3); c.light(60, 47, 10, "#fff0e0", 0.3); c.light(30, 15, 10, "#ffe8f8", 0.3);
  debugDump(c, "fm27-02");

  const scene = makeScene({
    id: "fm27-02-dawn-drift", name: "空の住宅街 — 浮かぶ夜明け",
    description: "A peach-to-pale-blue dawn with warm windows and a light haze.",
    theme: "core:scene-celestial-sky",
    palette: { ...BASE_PALETTE, base: "#f6d8c8", secondary: "#e8a898", accent: "#ff9a7a", light: "#fff0d0", emissive: "#fffaf0", outline: "#7a5a5a" },
    ambientColor: "#ffe8dc", ambientIntensity: 0.82,
    fog: { mode: "drifting-bands", color: "#fff0e8", opacity: 0.12, speed: 0.05, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffd8c8", strength: 0.06 }, { type: "light-bloom", strength: 0.45, blur: 1.6 }, { type: "vignette", strength: 0.22 }]
  });
  const review = {
    sizeTier: "S", spatialStructure: ["fragmented", "landmark-chain", "reveal"], densityClass: "medium",
    themeStatement: "地面から剥がれた住宅街が夜明けの空に漂う。通り、小道、遊び場、袋小路、最後の家の五つの浮島を、道路の破線を渡したまま板張りの橋が結ぶ。島の縁は土と根で、地面が一枚の板だったことを示す。環状の経路を辿った先、最大の島に珊瑚色の屋根と三本の煙突の最後の家が、扉を開けて灯りをともして待つ。",
    primaryLandmark: { description: "最大の浮島に立つ、珊瑚色の屋根・三本の煙突・金色の丸窓・開いた扉の「最後の家」", cells: [[59, 6], [74, 17]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "最初の浮島の通りの端、ピンクの家の前（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "最後の家の石段の前" },
      exit: { ...parlour, passableRequired: true, note: "最後の家の居間" },
      exits: [],
      secondaryLandmarks: [{ id: "pinkHouse", ...stops.pink, note: "ピンクの家とポスト" }, { id: "lane", ...stops.lane, note: "二軒の並ぶ小道" }, { id: "playground", ...stops.play, note: "メリーゴーラウンドの遊び場" }, { id: "culDeSac", ...stops.cul, note: "噴水のある袋小路" }, { id: "doorway", ...doorway, note: "最後の家の開いた扉" }],
      activityZones: [{ id: "playgroundZone", ...near(c, 28, 20) }],
      quietZones: [{ id: "firstStreet", ...near(c, 6, 50) }]
    },
    requiredConnections: [["entry", "lane"], ["lane", "playground"], ["playground", "primaryLandmarkAccess"], ["lane", "culDeSac"], ["culDeSac", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "pinkHouse"], ["doorway", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "street-to-lane", from: "entry", to: "lane", waypoints: routes.toLane, purpose: "最初の通りから板の橋を渡って小道の島へ" }),
      protectedRoute(c, { id: "lane-to-playground", from: "lane", to: "playground", waypoints: routes.toPlay, purpose: "北の橋で遊び場の島へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "playground-to-last-house", from: "playground", to: "primaryLandmarkAccess", waypoints: routes.toLast, purpose: "東の橋で最後の家の島へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "lane-to-cul-de-sac", from: "lane", to: "culDeSac", waypoints: routes.toCul, purpose: "東の橋で袋小路の島へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "cul-de-sac-to-last-house", from: "culDeSac", to: "primaryLandmarkAccess", waypoints: routes.culToLast, purpose: "北の橋で最後の家の島へ", narrowIntent: "橋は細い道として意図" }),
      protectedRoute(c, { id: "into-the-parlour", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toParlour, purpose: "石段から開いた扉を抜けて居間へ", narrowIntent: "戸口は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm27-02"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, houses };
}

export function skySuburbSource() {
  const { c, scene, review, entry } = designSkySuburb();
  return toSource(c, {
    canonicalId: "FM27-02", id: "fm27-02", name: "空に浮かぶ住宅街",
    description: "夜明けの空を漂う住宅街の五つの島。板の橋が道路の破線をつないで、最後の家へ続く。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "sky", "suburb", "floating-island"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
