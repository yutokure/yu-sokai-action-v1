// FM27-05 家具だけが並ぶ草原 — a meadow furnished like a house, inside a room whose walls are wallpaper.
//
// An open spring meadow, warm and bright, with nothing in it but furniture: living rooms, a bedroom, a
// study and a kitchen set out on rugs in the grass like rooms with their walls taken away, and a table
// laid for forty that runs across the field with gaps for the walkers. A runner of red carpet leads up the
// middle of the map between two files of wardrobes, bookcases and cupboards - an avenue - to the Primary
// Landmark: a wardrobe the size of a barn at the far end, one door ajar, a gold light spilling out on the
// grass. The meadow's horizon is not hills but flowered wallpaper with a skirting board and tall windows:
// the whole field is a room. Organic + Axis + Landmark Chain; open, sunny, medium density.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource, curve } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 62;
const SNOW = "surface-snow-as-wall";
const CX = 44;

export function designFurnitureMeadow() {
  const c = new Canvas({ width: W, height: H, seed: 2705 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- the room: wallpaper, skirting board, windows
  const paperA = K.sw("paperA", SNOW, tint("#f8ecd4", 0.35, 1.1));
  const paperB = K.sw("paperB", SNOW, tint("#f4c8c8", 0.55, 1.1));
  const paperC = K.sw("paperC", SNOW, tint("#e8dcc0", 0.4, 1.0));
  const skirting = K.sw("skirting", "surface-wood-floor-as-wall", tint("#8a5a38", 0.7, 0.85));
  const skirtingHi = K.sw("skirtingHi", "surface-wood-floor-as-wall", tint("#b08050", 0.6, 1));
  const cornice = K.sw("cornice", SNOW, tint("#fffaf0", 0.1, 1.2));
  const windowSky = K.sw("windowSky", SNOW, tint("#9ad4f8", 0.8, 1.15));
  const windowCloud = K.sw("windowCloud", SNOW, tint("#f4faff", 0.2, 1.2));
  const windowFrame = K.sw("windowFrame", SNOW, tint("#fffdf4", 0.1, 1.15));
  // ---- the meadow
  const grass = K.sf("grass", "surface-grass", tint("#8ed06a", 0.85, 1.12));
  const grassB = K.sf("grassB", "surface-grass", tint("#7ac05a", 0.85, 1.05));
  const grassC = K.sf("grassC", "surface-grass", tint("#a8dc7a", 0.8, 1.2));
  const clover = K.sf("clover", "surface-forest-floor", tint("#6ab868", 0.8, 1.08));
  const dirt = K.sf("dirt", "surface-trail", tint("#d8b888", 0.6, 1.1));
  const dirtB = K.sf("dirtB", "surface-trail", tint("#c8a878", 0.6, 1.0));
  // carpet and rugs
  const runner = K.sf("runner", "surface-polished-stone", tint("#c43e48", 0.85, 1.1));
  const runnerB = K.sf("runnerB", "surface-polished-stone", tint("#b03040", 0.85, 1.0));
  const runnerEdge = K.sf("runnerEdge", "surface-polished-stone", tint("#f0c860", 0.8, 1.25));
  const rugBlue = K.sf("rugBlue", "surface-polished-stone", tint("#6a8ed0", 0.7, 1.1));
  const rugBlueB = K.sf("rugBlueB", "surface-polished-stone", tint("#8aa8e0", 0.6, 1.2));
  const rugRose = K.sf("rugRose", "surface-polished-stone", tint("#e8908a", 0.7, 1.15));
  const rugRoseB = K.sf("rugRoseB", "surface-polished-stone", tint("#f4b0a8", 0.6, 1.25));
  const rugGreen = K.sf("rugGreen", "surface-polished-stone", tint("#68b890", 0.7, 1.1));
  const rugGreenB = K.sf("rugGreenB", "surface-polished-stone", tint("#88d0a8", 0.6, 1.2));
  const rugGold = K.sf("rugGold", "surface-polished-stone", tint("#e0b858", 0.75, 1.15));
  const rugGoldB = K.sf("rugGoldB", "surface-polished-stone", tint("#f0d080", 0.65, 1.25));
  const tileKitchen = K.cf("checker", "milk");
  // the wardrobe
  const wood = K.sw("wood", "surface-wood-floor-as-wall", tint("#a8703c", 0.8, 1.0));
  const woodHi = K.sw("woodHi", "surface-wood-floor-as-wall", tint("#c89058", 0.7, 1.15));
  const woodLo = K.sw("woodLo", "surface-wood-floor-as-wall", tint("#7a4a28", 0.8, 0.85));
  const doorLeft = K.sw("doorLeft", "surface-wood-floor-as-wall", tint("#8a5630", 0.8, 0.95));
  const goldLight = K.sf("goldLight", "surface-polished-stone", tint("#ffe49a", 0.7, 1.5));
  const goldLightB = K.sf("goldLightB", "surface-polished-stone", tint("#fff0b8", 0.5, 1.55));
  const inside = K.sw("inside", SNOW, tint("#fff4c0", 0.55, 1.4));
  const coat = K.sw("coat", SNOW, tint("#6a58a0", 0.7, 0.95));
  const coatB = K.sw("coatB", SNOW, tint("#b8584a", 0.7, 1.0));
  const brass = K.sw("brass", SNOW, tint("#e8c860", 0.9, 1.3));

  // ================================================================ terrain
  // the room first: all wallpaper, then the meadow cut out of it
  c.paint(() => true, (x, y) => ((x >> 1) % 2 ? paperB : (x % 7 === 0 ? paperC : paperA)));
  const FL = { x0: 5, y0: 6, x1: W - 6, y1: H - 6 };   // the floor of the room
  c.paint((x, y) => x >= FL.x0 && x <= FL.x1 && y >= FL.y0 && y <= FL.y1, (x, y) => { const v = c.noise(x, y, 6, 3); return v > 0.66 ? grassC : v < 0.36 ? grassB : grass; });
  // north wall: cornice, windows, skirting where it meets the grass
  for (let x = 0; x < W; x++) { c.set(x, 0, cornice); c.set(x, 1, paperA); c.set(x, 5, skirtingHi); c.set(x, 4, skirting); }
  for (let y = 0; y < H; y++) { c.set(0, y, cornice); c.set(4, y, skirting); c.set(W - 5, y, skirting); c.set(W - 1, y, cornice); }
  for (let x = 0; x < W; x++) { c.set(x, H - 1, cornice); c.set(x, H - 5, skirting); }
  // re-cut the floor (skirting sits on the room's edge cells)
  c.paint((x, y) => x >= FL.x0 && x <= FL.x1 && y >= FL.y0 && y <= FL.y1, (x, y) => { const v = c.noise(x, y, 6, 3); return v > 0.66 ? grassC : v < 0.36 ? grassB : grass; });
  for (let x = 5; x <= W - 6; x++) { c.set(x, 5, skirtingHi); c.set(x, H - 5, skirting); }
  for (let y = 5; y <= H - 5; y++) { c.set(4, y, skirting); c.set(W - 5, y, skirting); }
  // tall windows on the north wall: sky with a cloud, a white frame
  for (const x0 of [14, 30, 58, 74]) { for (let y = 1; y <= 3; y++) for (let x = x0; x <= x0 + 4; x++) c.set(x, y, (x === x0 || x === x0 + 4 || y === 1 && false) ? windowFrame : (x === x0 + 2 && y === 2 ? windowCloud : windowSky)); c.set(x0 + 2, 1, windowFrame); c.set(x0 + 2, 3, windowFrame); }
  // side windows (west, east) and the south wall
  for (const y0 of [18, 40]) for (const side of [0, 1]) for (let y = y0; y <= y0 + 3; y++) for (let x = 0; x <= 3; x++) { const xx = side ? W - 1 - x : x; c.set(xx, y, x === 0 || y === y0 || y === y0 + 3 ? windowFrame : (x === 2 && y === y0 + 1 ? windowCloud : windowSky)); }
  // ---- worn dirt paths between the sets (organic), then the carpet avenue
  const trail = (pts, r) => c.stroke(curve(pts, 12), r, (x, y) => (c.noise(x, y, 2, 2) > 0.55 ? dirtB : dirt), { jitter: 0.22, seed: 5 });
  const spots = { living: [18, 47], bed: [70, 47], study: [15, 25], kitchen: [72, 25], pit: [28, 36] };
  trail([[CX, 50], [34, 48], [24, 47]], 1.3); trail([[CX, 50], [56, 48], [66, 47]], 1.3);
  trail([[CX, 30], [34, 28], [22, 26]], 1.3); trail([[CX, 30], [54, 28], [66, 26]], 1.3);
  trail([[CX, 40], [36, 38], [30, 37]], 1.2);
  // the runner: 5 wide with gold edges, from the south edge to the wardrobe
  for (let y = FL.y1; y >= 14; y--) { for (let x = CX - 2; x <= CX + 2; x++) c.set(x, y, (y + x) % 2 ? runner : runnerB); c.set(CX - 3, y, runnerEdge); c.set(CX + 3, y, runnerEdge); }
  // rugs under each set
  const rug = (cx, cy, rx, ry, a, b) => { c.rect(cx - rx, cy - ry, cx + rx, cy + ry, a); c.paint((x, y) => x >= cx - rx && x <= cx + rx && y >= cy - ry && y <= cy + ry && ((x + y) % 2 === 0) && (x === cx - rx || x === cx + rx || y === cy - ry || y === cy + ry || (x - cx) % 3 === 0), b); };
  rug(...spots.living, 6, 4, rugBlue, rugBlueB);
  rug(...spots.bed, 6, 4, rugRose, rugRoseB);
  rug(...spots.study, 5, 4, rugGold, rugGoldB);
  rug(...spots.kitchen, 6, 4, rugGreen, rugGreenB);
  c.disc(spots.pit[0] + 0.5, spots.pit[1] + 0.5, 4.6, rugRose); c.disc(spots.pit[0] + 0.5, spots.pit[1] + 0.5, 3, rugRoseB);
  c.rect(spots.kitchen[0] - 2, spots.kitchen[1] + 1, spots.kitchen[0] + 5, spots.kitchen[1] + 4, tileKitchen);
  // ---- the great wardrobe (Primary Landmark): 15 wide, 11 tall, sitting against the north wall
  const GX = CX - 7, GY = 6, GW = 15, GH = 11;
  for (let y = GY; y < GY + GH; y++) for (let x = GX; x < GX + GW; x++) c.set(x, y, y === GY ? woodHi : (x === GX || x === GX + GW - 1 ? woodLo : wood));
  for (let x = GX - 1; x <= GX + GW; x++) { c.set(x, GY - 1, woodHi); c.set(x, GY, woodHi); }
  // left door: closed, panelled; right door: swung open to show a bright interior
  for (let y = GY + 2; y < GY + GH - 1; y++) for (let x = GX + 1; x <= GX + 6; x++) c.set(x, y, (x === GX + 1 || x === GX + 6 || y === GY + 2 || y === GY + GH - 2) ? woodLo : doorLeft);
  c.set(GX + 6, GY + 6, brass); c.set(GX + 6, GY + 7, brass);
  for (let y = GY + 2; y < GY + GH - 1; y++) for (let x = GX + 8; x <= GX + GW - 2; x++) c.set(x, y, inside);
  // coats on a rail inside
  for (let x = GX + 8; x <= GX + GW - 2; x++) { c.set(x, GY + 3, brass); for (let y = GY + 4; y <= GY + 6; y++) c.set(x, y, (x + y) % 3 === 0 ? coatB : coat); }
  // the open door seen edge-on: a thin leaf standing out into the meadow on the right
  for (let y = GY + 3; y <= GY + GH - 1; y++) c.set(GX + GW, y, doorLeft);
  // the doorway into the wardrobe: floor from the bottom edge up into the interior
  for (let y = GY + 7; y <= GY + GH - 1; y++) for (let x = GX + 8; x <= GX + 11; x++) c.set(x, y, (x + y) % 2 ? goldLight : goldLightB);
  // the spill of light on the grass in front of the doorway: a fan of gold floor cells
  for (let y = GY + GH; y <= GY + GH + 6; y++) { const spread = Math.floor((y - GY - GH) * 0.9); for (let x = GX + 8 - spread; x <= GX + 11 + spread; x++) if (c.isFloorAt(x, y) && c.get(x, y) !== runner && c.get(x, y) !== runnerB && c.get(x, y) !== runnerEdge) c.set(x, y, (x + y) % 2 ? goldLightB : goldLight); }
  // the long dining table: a floor of tablecloth under the table (white) running across the field with 5-wide gaps
  const TY = 34;
  const cloth = K.sf("cloth", "surface-snow", tint("#fffaf0", 0.2, 1.3));
  const clothB = K.sf("clothB", "surface-snow", tint("#f4d4d4", 0.45, 1.2));
  for (let x = 10; x <= W - 11; x++) { if (Math.abs(x - CX) <= 4) continue; for (let y = TY - 1; y <= TY + 1; y++) c.set(x, y, (x % 4 < 2) ? cloth : clothB); }
  c.seal(cornice);

  // ================================================================ anchors, routes
  const entry = { x: CX, y: H - 8 };
  const access = near(c, GX + 9, GY + GH + 3);
  const inner = near(c, GX + 9, GY + GH - 2);
  const stops = { living: near(c, ...spots.living), bed: near(c, ...spots.bed), study: near(c, ...spots.study), kitchen: near(c, ...spots.kitchen), pit: near(c, ...spots.pit), table: near(c, CX + 8, TY + 3) };
  const routes = {
    avenue: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    inside: routeBetween(c, [access.x, access.y], [inner.x, inner.y], { wide: 2 }),
    toLiving: routeBetween(c, [entry.x, entry.y], [stops.living.x, stops.living.y], { wide: 2 }),
    toBed: routeBetween(c, [entry.x, entry.y], [stops.bed.x, stops.bed.y], { wide: 2 }),
    toPit: routeBetween(c, [stops.living.x, stops.living.y], [stops.pit.x, stops.pit.y], { wide: 2 }),
    toStudy: routeBetween(c, [stops.pit.x, stops.pit.y], [stops.study.x, stops.study.y], { wide: 2 }),
    toKitchen: routeBetween(c, [access.x, access.y], [stops.kitchen.x, stops.kitchen.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, inner, ...Object.values(stops)].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  c.reserveRect(CX - 3, 14, CX + 3, FL.y1);

  // ================================================================ furniture
  const rows = [];
  const place = list => placeAll(c, list);
  // the avenue: a pair of furniture every 3 cells, the two files mirrored
  const files = ["wardrobe", "bookshelf", "cupboard", "wardrobe", "bookshelf", "cupboard"];
  const tints = ["wood", "wood", "peach", "wood", "paper", "mint"];
  let i = 0;
  for (let y = FL.y1 - 2; y >= 18; y -= 3) {
    if (Math.abs(y - TY) <= 2) { i++; continue; }
    const name = files[i % files.length], tone = tints[i % tints.length];
    place([[o(name, tone), CX - 5, y], [o(name, tone), CX + 5, y]]);
    if (i % 2 === 0) rows.push([D("potted-plant", "meadow"), CX - 4, y], [D("potted-plant", "meadow"), CX + 4, y]);
    i++;
  }
  for (let y = FL.y1 - 4; y >= 20; y -= 6) place([[o("stone-lantern", "gold"), CX - 4, y], [o("stone-lantern", "gold"), CX + 4, y]]);
  // the table for forty: long tables end to end, a chair at every second cell on both sides
  for (let x = 10; x <= W - 12; x += 2) { if (Math.abs(x - CX) <= 4) continue; c.put(o("long-table", "wood"), x, TY); }
  for (let x = 10; x <= W - 11; x += 2) { if (Math.abs(x - CX) <= 4) continue; c.put(o("chair", "wood", { orientation: 180 }), x, TY - 2); c.put(o("chair", "wood"), x, TY + 2); }
  place([[o("throne", "gold"), 9, TY], [o("throne", "gold"), W - 10, TY]]);
  for (let x = 12; x <= W - 14; x += 6) { if (Math.abs(x - CX) <= 5) continue; rows.push([D("candle", "gold"), x, TY], [D("dish-set", "paper"), x + 2, TY], [D("bread-tray", "paper"), x + 3, TY], [D("fruit-display", "rose"), x + 4, TY - 1]); }
  // living room (blue rug): sofa, armchairs, a low table, a lamp, bookshelves
  const [lx, ly] = spots.living;
  place([[o("sofa", "rose"), lx - 3, ly - 3], [o("sofa", "rose", { orientation: 180 }), lx - 3, ly + 3], [o("round-table", "wood"), lx, ly], [o("chair", "wood"), lx + 3, ly], [o("bookshelf", "wood"), lx + 6, ly - 4], [o("stone-lantern", "gold"), lx - 6, ly - 4], [o("cupboard", "wood"), lx + 6, ly + 3]]);
  rows.push([D("cushion", "rose"), lx - 3, ly - 2], [D("book-stack", "paper"), lx, ly - 1], [D("cup", "paper"), lx + 1, ly], [D("blanket", "milk"), lx - 3, ly + 2], [D("candle", "gold"), lx + 1, ly + 1], [D("rug", "rose"), lx + 2, ly + 2]);
  // bedroom (rose rug)
  const [bx, by] = spots.bed;
  place([[o("bed", "milk"), bx - 3, by - 2], [o("bed", "milk"), bx + 1, by - 2], [o("wardrobe", "wood"), bx + 5, by - 4], [o("cupboard", "wood"), bx - 5, by - 4], [o("cupboard", "wood"), bx - 5, by + 3], [o("chair", "wood"), bx + 4, by + 2], [o("hearth", "coral"), bx + 6, by + 3]]);
  rows.push([D("blanket", "rose"), bx - 3, by - 1], [D("cushion", "milk"), bx + 1, by - 1], [D("potted-plant", "meadow"), bx - 6, by - 3], [D("candle", "gold"), bx - 4, by - 4]);
  // study (gold rug)
  const [sx, sy] = spots.study;
  place([[o("office-desk", "wood"), sx - 1, sy - 2], [o("chair", "wood"), sx - 1, sy - 1], [o("bookshelf", "wood"), sx - 4, sy - 4], [o("bookshelf", "wood"), sx - 3, sy - 4], [o("bookshelf", "wood"), sx + 4, sy - 4], [o("celestial-globe", "gold"), sx + 3, sy + 2], [o("astrolabe", "gold"), sx - 4, sy + 2], [o("spellbook-pedestal", "gold"), sx + 1, sy + 3]]);
  rows.push([D("scroll", "paper"), sx - 2, sy - 2], [D("book", "paper"), sx, sy - 2], [D("levitating-page", "milk"), sx + 1, sy], [D("levitating-page", "milk"), sx - 2, sy + 1]);
  // kitchen (green rug + tiled floor)
  const [kx, ky] = spots.kitchen;
  place([[o("hearth", "coral"), kx - 5, ky - 3], [o("cupboard", "wood"), kx - 3, ky - 4], [o("cupboard", "wood"), kx - 2, ky - 4], [o("crate-stack", "wood"), kx + 5, ky - 3], [o("barrel-stack", "wood"), kx + 6, ky - 2], [o("long-table", "wood"), kx, ky - 1], [o("chair", "wood"), kx - 1, ky + 1], [o("chair", "wood"), kx + 2, ky + 1], [o("handcart", "wood"), kx + 5, ky + 3]]);
  rows.push([D("dish-set", "paper"), kx, ky - 1], [D("bottle", "aqua"), kx + 1, ky - 1], [D("basket", "paper"), kx + 4, ky + 2], [D("food-basket", "paper"), kx + 3, ky - 2], [D("broom", "paper"), kx - 4, ky + 2], [D("steam-puff", "milk"), kx - 5, ky - 4]);
  // the conversation pit: armchairs in a ring on a round rug
  const [px, py] = spots.pit;
  for (let a = 0; a < 6; a++) { const ang = (a / 6) * Math.PI * 2; place([[o(a % 2 ? "chair" : "sofa", "rose", { orientation: [0, 90, 180, 270][a % 4] }), Math.round(px + Math.cos(ang) * 3.6), Math.round(py + Math.sin(ang) * 3.6)]]); }
  place([[o("round-table", "wood"), px, py]]);
  rows.push([D("candle", "gold"), px, py - 1], [D("cup", "paper"), px + 1, py]);
  // singles: a lone chair facing the horizon, a bed on its own, a mirror, a stack of crates, benches
  place([[o("chair", "wood"), 10, 12], [o("haunted-mirror", "milk"), 22, 14], [o("bed", "peach"), 74, 12], [o("sofa", "mint"), 62, 14], [o("wardrobe", "wood"), 12, 56], [o("bench", "wood"), 80, 52], [o("round-table", "paper"), 36, 12], [o("chair", "paper"), 37, 12], [o("crate-stack", "wood"), 80, 42], [o("barrel-stack", "wood"), 8, 40]]);
  // the wardrobe's courtyard: doormat, lamp, a pair of boots, lanterns lining the spill of light
  place([[o("stone-lantern", "gold"), GX + 6, GY + GH + 2], [o("stone-lantern", "gold"), GX + 13, GY + GH + 2]]);
  rows.push([D("rug", "gold"), GX + 9, GY + GH + 1], [D("rug", "gold"), GX + 10, GY + GH + 1], [D("stardust", "glow"), GX + 9, GY + GH + 3], [D("stardust", "glow"), GX + 11, GY + GH + 4], [D("dream-star", "gold"), GX + 10, GY + GH + 5], [D("moon-symbol", "gold"), GX + 8, GY + GH + 6]);
  // meadow dressing: flowers by the dozen, grass tufts, clover, clouds' shadows; none on rugs or the carpet
  const grassChars = new Set([grass, grassB, grassC].map(t => c.tok(t)));
  const onGrass = (x, y) => grassChars.has(c.get(x, y)) && !(Math.abs(x - CX) <= 3);
  for (const [name, count, tone] of [["flower", 70, "rose"], ["wildflower-cluster", 46, "candy"], ["daisy", 54, "milk"], ["tulip", 32, "coral"], ["clover-patch", 40, "meadow"], ["tall-grass", 70, "meadow"], ["grass-tuft", 80, "meadow"], ["sunflower", 18, "gold"], ["small-bush", 16, "meadow"]]) {
    for (let n = 0, placed = 0; n < 900 && placed < count; n++) {
      const x = FL.x0 + 1 + Math.floor(c.random() * (FL.x1 - FL.x0 - 1)), y = FL.y0 + 4 + Math.floor(c.random() * (FL.y1 - FL.y0 - 4));
      if (!onGrass(x, y) || c.decorationAt[c.index(x, y)] || c.occupied.has(c.index(x, y))) continue;
      rows.push([D(name, tone), x, y]); c.decorationAt[c.index(x, y)] = "__pending"; placed++;
    }
  }
  for (const [x, y] of [[CX - 8, 56], [CX + 9, 57], [20, 54], [64, 55], [30, 20], [60, 18]]) rows.push([D("paper-crane", "milk"), x, y]);
  for (const [x, y] of [[24, 40], [64, 38], [38, 52], [52, 14], [18, 12], [78, 30]]) rows.push([D("floating-card", "candy"), x, y]);
  // clear the pending markers before the real decoration pass
  for (let i = 0; i < c.decorationAt.length; i++) if (c.decorationAt[i] === "__pending") c.decorationAt[i] = null;
  c.ensureConnected(() => skirting);
  placeDecos(c, rows);

  // ---- lights: sun through the windows, gold from the wardrobe, warm lamps in the sets
  for (const x0 of [14, 30, 58, 74]) c.light(x0 + 2.5, 8, 11, "#fff4d8", 0.55);
  for (const y0 of [18, 40]) { c.light(5, y0 + 2, 9, "#fff4d8", 0.5); c.light(W - 6, y0 + 2, 9, "#fff4d8", 0.5); }
  c.light(GX + 9.5, GY + GH + 2.5, 16, "#ffe49a", 0.85); c.light(GX + 9.5, GY + GH, 8, "#fff6c8", 0.8);
  for (const [x, y] of Object.values(spots)) c.light(x + 0.5, y + 0.5, 7, "#fff0d0", 0.4);
  for (let y = FL.y1 - 4; y >= 20; y -= 6) { c.light(CX - 3.5, y + 0.5, 3.6, "#ffd890", 0.55); c.light(CX + 4.5, y + 0.5, 3.6, "#ffd890", 0.55); }
  c.light(CX + 0.5, 50, 10, "#fff6e0", 0.35);
  debugDump(c, "fm27-05");

  const scene = makeScene({
    id: "fm27-05-wallpaper-sun", name: "家具の草原 — 壁紙の部屋の陽光",
    description: "Warm spring daylight: golden window light and a sunlit haze.",
    theme: "core:scene-village-domestic",
    palette: { ...BASE_PALETTE, base: "#e8d8b8", secondary: "#f4c8c8", accent: "#ffd870", light: "#fff4d8", emissive: "#fffaf0", outline: "#6a4a30" },
    ambientColor: "#fff2dc", ambientIntensity: 0.86,
    fog: { mode: "drifting-bands", color: "#fff0d8", opacity: 0.1, speed: 0.04, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffe8b8", strength: 0.06 }, { type: "light-bloom", strength: 0.4, blur: 1.5 }, { type: "vignette", strength: 0.2 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["organic", "axis", "landmark-chain"], densityClass: "medium",
    themeStatement: "春の草原に家具だけが並ぶ。居間・寝室・書斎・台所の四つの組が壁のない部屋のように敷物の上に置かれ、四十人分の食卓が野原を横切る。中央の赤い絨毯は衣装棚と本棚と戸棚の二列の並木道となり、突き当たりの納屋ほどの巨大な衣装棚の片扉が開いて金色の光が草の上に溢れる。地平線は丘ではなく、巾木と窓のある花柄の壁紙で、野原全体が一つの部屋だ。",
    primaryLandmark: { description: "並木道の突き当たりに立つ納屋ほどの巨大な衣装棚（片扉が開き、金色の光が草地に溢れる）", cells: [[GX - 1, GY - 1], [GX + GW, GY + GH - 1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "絨毯の並木道の南端（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "衣装棚の開いた扉の前、金色の光の中" },
      exit: { ...inner, passableRequired: true, note: "衣装棚の内側" },
      exits: [],
      secondaryLandmarks: [{ id: "livingRoom", ...stops.living, note: "青い敷物の居間" }, { id: "bedroom", ...stops.bed, note: "薔薇色の敷物の寝室" }, { id: "conversationPit", ...stops.pit, note: "円い敷物の肘掛け椅子の輪" }, { id: "study", ...stops.study, note: "金色の敷物の書斎" }, { id: "kitchen", ...stops.kitchen, note: "緑の敷物と市松の台所" }, { id: "table", ...stops.table, note: "四十人分の長い食卓" }],
      activityZones: [{ id: "avenue", ...near(c, CX, 30) }],
      quietZones: [{ id: "farMeadow", ...near(c, 80, 56) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "livingRoom"], ["entry", "bedroom"], ["livingRoom", "conversationPit"], ["conversationPit", "study"], ["primaryLandmarkAccess", "kitchen"], ["entry", "table"]],
    protectedRoutes: [
      protectedRoute(c, { id: "avenue-to-wardrobe", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.avenue, purpose: "絨毯の並木道を北へ、巨大な衣装棚の光の中へ" }),
      protectedRoute(c, { id: "into-the-wardrobe", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.inside, purpose: "開いた扉から衣装棚の内側へ", narrowIntent: "扉口は細い道として意図" }),
      protectedRoute(c, { id: "to-living-room", from: "entry", to: "livingRoom", waypoints: routes.toLiving, purpose: "踏み跡をたどって居間へ" }),
      protectedRoute(c, { id: "to-bedroom", from: "entry", to: "bedroom", waypoints: routes.toBed, purpose: "踏み跡をたどって寝室へ" }),
      protectedRoute(c, { id: "living-room-to-pit", from: "livingRoom", to: "conversationPit", waypoints: routes.toPit, purpose: "居間から肘掛け椅子の輪へ" }),
      protectedRoute(c, { id: "pit-to-study", from: "conversationPit", to: "study", waypoints: routes.toStudy, purpose: "輪から書斎へ" }),
      protectedRoute(c, { id: "wardrobe-to-kitchen", from: "primaryLandmarkAccess", to: "kitchen", waypoints: routes.toKitchen, purpose: "衣装棚の前から東の台所へ" })
    ],
    visualSelfQa: SELF_QA["fm27-05"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes };
}

export function furnitureMeadowSource() {
  const { c, scene, review, entry } = designFurnitureMeadow();
  return toSource(c, {
    canonicalId: "FM27-05", id: "fm27-05", name: "家具だけが並ぶ草原",
    description: "壁紙の部屋に広がる春の草原。敷物の上の居間や寝室、四十人分の食卓、巨大な衣装棚へ続く家具の並木道。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "meadow", "furniture", "wardrobe"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
