// FM26-05 Frost氷晶宮殿 — a small crystal palace laid out like a snowflake.
//
// Spatial grammar: six-fold radial symmetry (hub + ring). A circular rink hall holds the
// Crystal Heart — a faceted crown of crystal, prism pillars and ice spires — and six
// arms run out to six round chambers: the Giant Throne (north), the Aurora Pool, the Rune
// Library, the Hearth, the Snow Garden and the arrival vestibule (south). The smallest,
// densest and coldest map of the pack.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 42, H = 42, CX = 20.5, CY = 20.5;
const deg = d => (d * Math.PI) / 180;
const polar = (r, d) => [Math.round(CX + Math.cos(deg(d)) * r - 0.5), Math.round(CY + Math.sin(deg(d)) * r - 0.5)];
const ARMS = [90, 150, 210, 270, 330, 30]; // south, south-west, north-west, north, north-east, south-east
const ALC = { r: 15.8, R: 3.5 };

export function designFrostPalace() {
  const s = studio({ width: W, height: H, seed: 2605 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("iceA", "frost", "floor-08"); s.floor("iceB", "frost", "floor-10"); s.floor("iceC", "frost", "floor-11"); s.floor("iceRing", "frost", "floor-16"); s.floor("hallPave", "frost", "floor-13");
  s.floor("rune", "frost", "floor-04"); s.floor("runeB", "frost", "floor-05"); s.floor("runeBroken", "frost", "floor-06"); s.floor("runeOld", "frost", "floor-07");
  s.floor("giant", "frost", "floor-12"); s.floor("giantWorn", "frost", "floor-15"); s.floor("hearth", "frost", "floor-14"); s.floor("aurora", "frost", "floor-18"); s.floor("auroraB", "frost", "floor-17"); s.floor("snowField", "frost", "floor-00"); s.floor("snowPath", "frost", "floor-01");
  s.floor("ice", "std", "surface-ice", hsv(0.9, 1.05)); s.floor("snow", "std", "surface-snow"); s.floor("melt", "std", "surface-shallow-water", tint("#9fe6ff", { hsv: { hue: 0, saturation: 0.7, value: 1.05 } }));
  s.wall("wMega", "frost", "wall-00"); s.wall("wAurora", "frost", "wall-12"); s.wall("wAuroraB", "frost", "wall-13"); s.wall("wRift", "frost", "wall-06"); s.wall("wHall", "frost", "wall-09"); s.wall("wCore", "frost", "wall-15");
  s.wall("wIce", "std", "wall-ice", tint("#bfe6ff", { hsv: { hue: 0, saturation: 0.8, value: 1.05 } })); s.wall("wCrystal", "std", "wall-crystal", tint("#9fe0ff", { hsv: { hue: 0, saturation: 0.9, value: 1.1 } })); s.wall("deepIce", "std", "surface-deep-water-as-wall", tint("#2a5a8a"));

  const ice = { body: "#cfeaff", surface: "#f4fbff", trim: "#7fd0ff", metal: "#9ab8d8", emissive: "#bff0ff" };
  objs(s, [
    ["heart", "crystal-cluster", { appearance: palette({ body: "#bff0ff", surface: "#ffffff", trim: "#4fc8ff", emissive: "#e0ffff" }) }], ["crystal", "crystal-cluster", { appearance: palette(ice) }], ["prism", "prism-pillar", { appearance: palette(ice) }],
    ["spire", "ice-spire"], ["boulder", "glacier-boulder"], ["column", "stone-column", { appearance: palette(ice) }], ["monolith", "rune-monolith", { appearance: palette({ ...ice, trim: "#9fe8ff" }) }], ["obelisk", "magic-obelisk", { appearance: palette(ice) }],
    ["throne", "throne", { appearance: palette({ body: "#cfeaff", surface: "#f4fbff", trim: "#5fc8ff", metal: "#8ab8d8", emissive: "#bff0ff" }) }], ["guardian", "guardian-statue", { appearance: palette(ice) }], ["knight", "knight-statue", { appearance: palette(ice) }],
    ["rack", "weapon-rack"], ["armor", "armor-stand", { appearance: palette(ice) }], ["banquet", "banquet-table"], ["bench", "bench"], ["table", "long-table"], ["bookshelf", "bookshelf"], ["pedestal", "spellbook-pedestal"],
    ["furnace", "furnace"], ["hearthObj", "hearth"], ["cupboard", "cupboard"], ["fountain", "mana-fountain", { appearance: palette(ice) }], ["conifer", "conifer-tree", { appearance: palette({ body: "#3a6a5a", leaf: "#4a7a6a", stem: "#4a3a30" }) }],
    ["standing", "standing-stone"], ["stump", "fallen-log"], ["lantern", "stone-lantern", { appearance: palette(ice) }], ["bonsai", "bonsai-pedestal"], ["globe", "celestial-globe", { appearance: palette(ice) }]
  ]);
  decos(s, [
    ["iceCrystals", "ice-crystals"], ["rime", "frost-rime"], ["drift", "snow-drift"], ["smallCrystal", "small-crystal"], ["shard", "prism-shard"], ["stardust", "stardust"], ["spark", "mana-spark"], ["aurora", "aurora-ribbon"], ["constellation", "constellation-mark"],
    ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["wallRune", "wall-rune"], ["circle", "magic-circle"], ["moonSym", "moon-symbol"], ["floatingRune", "floating-rune"], ["spell", "spell-trail"],
    ["banner", "banner"], ["tapestry", "tapestry"], ["crest", "crest-plaque"], ["shield", "shield-display"], ["crossed", "crossed-weapons"], ["candles", "candle-cluster"], ["candle", "candle"], ["brazier", "brazier-flame"], ["rug", "rug"], ["cushion", "cushion"],
    ["book", "book"], ["bookStack", "book-stack"], ["scroll", "scroll"], ["dish", "dish-set"], ["cup", "cup"], ["firewood", "firewood"], ["blanket", "blanket"], ["fur", "fabric-roll"], ["pebbles", "pebble-cluster"], ["tuft", "grass-tuft"], ["sapling", "sapling"], ["bone", "bone-fragments"], ["lotus", "lotus"], ["reed", "reed-clump"], ["hangLantern", "hanging-lantern"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("wMega");
  const P = (x, y) => [x + 0.5 - CX, y + 0.5 - CY];
  const armCoords = (x, y, a) => { const [dx, dy] = P(x, y); return { along: Math.cos(deg(a)) * dx + Math.sin(deg(a)) * dy, perp: Math.abs(-Math.sin(deg(a)) * dx + Math.cos(deg(a)) * dy) }; };
  const inArm = (x, y, a) => { const q = armCoords(x, y, a); return q.along >= 6 && q.along <= ALC.r && q.perp <= 2.6; };
  const alcoveCenter = a => [CX + Math.cos(deg(a)) * ALC.r, CY + Math.sin(deg(a)) * ALC.r];
  const inAlcove = (x, y, a, extra = 0) => { const [ax, ay] = alcoveCenter(a); return dist(x, y, ax, ay) <= ALC.R + extra; };
  // Wall thickness first: a ragged ice-crystal skin round everything that will be floor.
  const anyFloor = (x, y) => dist(x, y, CX, CY) <= 9.6 || ARMS.some(a => inArm(x, y, a) || inAlcove(x, y, a));
  c.paint((x, y) => !anyFloor(x, y) && (() => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (anyFloor(x + dx, y + dy)) return true; return false; })(), (x, y) => (c.noise(x, y, 2.2, 1) > 0.6 ? "wCrystal" : c.noise(x + 6, y, 2.6, 1) > 0.45 ? "wIce" : "wRift"));
  c.paint((x, y) => c.get(x, y) === c.tok("wMega") && (x + y) % 5 === 0 && c.noise(x, y, 3, 1) > 0.5, "wCore");
  // Arms.
  for (const a of ARMS) c.paint((x, y) => inArm(x, y, a), (x, y) => (c.noise(x, y, 2.2, 1) > 0.66 ? "runeB" : c.noise(x + 3, y, 2.4, 1) > 0.8 ? "runeBroken" : "rune"));
  // Central rink hall.
  const RD = (x, y) => dist(x, y, CX, CY);
  c.paint((x, y) => RD(x, y) <= 9.6, "hallPave");
  c.paint((x, y) => RD(x, y) <= 8.4 && RD(x, y) > 6.1, (x, y) => (Math.floor(Math.atan2(y + 0.5 - CY, x + 0.5 - CX) / (Math.PI / 6)) % 2 ? "iceRing" : "hallPave"));
  c.paint((x, y) => RD(x, y) <= 6.1, (x, y) => (c.noise(x, y, 2.6, 2) > 0.62 ? "iceC" : c.noise(x + 7, y, 2.4, 1) > 0.45 ? "iceA" : "iceB"));
  c.disc(CX, CY, 3.2, "ice"); c.disc(CX, CY, 1.6, "aurora");
  // Chambers.
  const chamber = (a, fn) => c.paint((x, y) => inAlcove(x, y, a), fn);
  chamber(90, (x, y) => (c.noise(x, y, 2, 1) > 0.55 ? "aurora" : "auroraB"));      // vestibule
  chamber(270, (x, y) => { const [ax, ay] = alcoveCenter(270); return dist(x, y, ax, ay) < 1.9 ? "iceRing" : (c.noise(x, y, 2, 1) > 0.5 ? "giant" : "giantWorn"); }); // throne
  chamber(330, (x, y) => { const [ax, ay] = alcoveCenter(330); return dist(x, y, ax, ay) < 2 ? "melt" : "ice"; }); // aurora pool
  chamber(30, (x, y) => (c.noise(x, y, 2, 1) > 0.55 ? "auroraB" : "runeOld"));      // rune library
  chamber(150, (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "hearth" : "giantWorn"));     // hearth
  chamber(210, (x, y) => (c.noise(x, y, 2.2, 1) > 0.5 ? "snow" : c.noise(x + 4, y, 2, 1) > 0.5 ? "snowField" : "snowPath")); // snow garden
  c.disc(...alcoveCenter(270), 1.9, "iceRing");
  // Arms are paved right up to the alcove; the entry arm is the broad ceremonial road.
  c.rect(19, 29, 22, 38, "runeB");
  c.seal("wMega");

  // ---------------------------------------------------------------- reserves
  const routes = { entry: [[20, 38], [20, 24]] };
  c.reservePath(routes.entry, 1); c.reserveRect(19, 24, 22, 38);
  // every arm keeps a two-wide centre lane
  for (const a of ARMS) { const [x0, y0] = polar(8, a), [x1, y1] = polar(15, a); for (let t = 0; t <= 1; t += 0.05) { const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); c.reserve([[x, y], [x + 1, y], [x, y + 1]]); } }

  // ----------------------------------------------------------------- objects
  // The Crystal Heart: a faceted crown — the heart, six prism pillars, six ice spires.
  c.putAll([["heart", 20, 20]]);
  for (let k = 0; k < 6; k++) { const [px, py] = polar(2.4, 30 + 60 * k); c.put("prism", px, py); const [sx, sy] = polar(4.1, 60 * k); c.put("spire", sx, sy); }
  // Peristyle columns between the arms.
  for (let k = 0; k < 6; k++) { const [x, y] = polar(7.5, 60 * k); c.put("column", x, y); }
  for (let k = 0; k < 6; k++) { const [x, y] = polar(8.6, 60 * k + 30); c.put(k % 2 ? "obelisk" : "monolith", x, y); }
  // North: the Giant Throne.
  const [tx, ty] = alcoveCenter(270);
  soft(c, [["throne", Math.round(tx - 0.5), Math.round(ty - 1.5)], ["guardian", Math.round(tx - 2.5), Math.round(ty - 0.5)], ["guardian", Math.round(tx + 1.5), Math.round(ty - 0.5)], ["rack", Math.round(tx - 3), Math.round(ty + 1)], ["rack", Math.round(tx + 2), Math.round(ty + 1)], ["spire", Math.round(tx - 2), Math.round(ty - 2)], ["spire", Math.round(tx + 1), Math.round(ty - 2)], ["armor", Math.round(tx - 3), Math.round(ty - 1)], ["armor", Math.round(tx + 2), Math.round(ty - 1)]]);
  // North-east: the Aurora Pool.
  const [qx, qy] = alcoveCenter(330);
  soft(c, [["fountain", Math.round(qx - 0.5), Math.round(qy - 0.5)], ["crystal", Math.round(qx - 2.5), Math.round(qy - 1.5)], ["crystal", Math.round(qx + 1.5), Math.round(qy - 1.5)], ["crystal", Math.round(qx - 2.5), Math.round(qy + 1.5)], ["crystal", Math.round(qx + 2), Math.round(qy + 1.5)], ["spire", Math.round(qx), Math.round(qy - 2.5)], ["lantern", Math.round(qx + 3), Math.round(qy - 0.5)], ["boulder", Math.round(qx - 3), Math.round(qy)]]);
  // South-east: the Rune Library.
  const [lx, ly] = alcoveCenter(30);
  soft(c, [["monolith", Math.round(lx - 0.5), Math.round(ly - 0.5)], ["bookshelf", Math.round(lx - 2), Math.round(ly - 2.5)], ["bookshelf", Math.round(lx - 1), Math.round(ly - 2.5)], ["bookshelf", Math.round(lx), Math.round(ly - 2.5)], ["bookshelf", Math.round(lx + 1), Math.round(ly - 2.5)], ["bookshelf", Math.round(lx + 2), Math.round(ly - 2)], ["pedestal", Math.round(lx - 2), Math.round(ly + 1)], ["pedestal", Math.round(lx + 2), Math.round(ly + 1)], ["table", Math.round(lx - 1), Math.round(ly + 2)], ["globe", Math.round(lx + 3), Math.round(ly - 1)]]);
  // South-west: the Hearth.
  const [hx, hy] = alcoveCenter(150);
  soft(c, [["furnace", Math.round(hx - 1), Math.round(hy - 2.5)], ["hearthObj", Math.round(hx), Math.round(hy - 2.5)], ["furnace", Math.round(hx + 1), Math.round(hy - 2.5)], ["banquet", Math.round(hx - 1), Math.round(hy + 0.5)], ["bench", Math.round(hx - 1), Math.round(hy + 1.5)], ["bench", Math.round(hx), Math.round(hy + 1.5)], ["cupboard", Math.round(hx + 2.5), Math.round(hy - 1)], ["cupboard", Math.round(hx - 3), Math.round(hy - 1)], ["knight", Math.round(hx + 2.5), Math.round(hy + 1.5)]]);
  // North-west: the Snow Garden.
  const [gx, gy] = alcoveCenter(210);
  soft(c, [["conifer", Math.round(gx - 2.5), Math.round(gy - 2)], ["conifer", Math.round(gx + 1), Math.round(gy - 2.5)], ["conifer", Math.round(gx - 3), Math.round(gy + 1)], ["conifer", Math.round(gx + 2), Math.round(gy + 1.5)], ["standing", Math.round(gx - 0.5), Math.round(gy - 0.5)], ["stump", Math.round(gx + 2.5), Math.round(gy - 1)], ["bonsai", Math.round(gx - 1), Math.round(gy + 2.5)], ["boulder", Math.round(gx + 1), Math.round(gy + 2.5)]]);
  // South: the vestibule.
  const [vx, vy] = alcoveCenter(90);
  soft(c, [["guardian", Math.round(vx - 2.5), Math.round(vy + 0.5)], ["guardian", Math.round(vx + 2), Math.round(vy + 0.5)], ["column", Math.round(vx - 2.5), Math.round(vy - 1.5)], ["column", Math.round(vx + 2), Math.round(vy - 1.5)], ["lantern", Math.round(vx - 1.5), Math.round(vy + 2.5)], ["lantern", Math.round(vx + 1), Math.round(vy + 2.5)], ["spire", Math.round(vx - 3), Math.round(vy + 2)], ["spire", Math.round(vx + 2.5), Math.round(vy + 2)]]);
  // Spires and boulders in the arms' flanks keep them looking carved from the glacier.
  for (const a of ARMS) for (const r of [10, 12.5]) for (const side of [-3.4, 3.4]) {
    const x = Math.round(CX + Math.cos(deg(a)) * r + Math.cos(deg(a + 90)) * side - 0.5), y = Math.round(CY + Math.sin(deg(a)) * r + Math.sin(deg(a + 90)) * side - 0.5);
    c.put(((a / 30) + r) % 2 ? "spire" : "boulder", x, y, { removable: true });
  }
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "wIce" : "wMega"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  for (let k = 0; k < 12; k++) { const [x, y] = polar(5.3, 30 * k + 15); c.deco(k % 2 ? "floorRune" : "constellation", x, y); }
  for (let k = 0; k < 6; k++) { const [x, y] = polar(3.4, 30 + 60 * k); c.deco("shard", x, y); const [u, v] = polar(5.6, 60 * k + 30); c.deco("iceCrystals", u, v); }
  for (let k = 0; k < 18; k++) { const [x, y] = polar(7.2 + (k % 3) * 0.6, 20 * k); c.deco(k % 3 ? "rime" : "spark", x, y); }
  c.decoAll([["stardust", 19, 19], ["stardust", 22, 21], ["aurora", 20, 18]]);
  // Chambers' own decoration.
  const around = (a, items) => { const [x, y] = alcoveCenter(a); for (const [name, dx, dy] of items) c.deco(name, Math.round(x + dx - 0.5), Math.round(y + dy - 0.5)); };
  around(270, [["rug", 0, 1], ["rug", 1, 1], ["rug", 0, 2], ["rug", 1, 2], ["crest", 0.5, -3], ["banner", -2, -3], ["banner", 3, -3], ["shield", -3, -2], ["shield", 4, -2], ["crossed", 0.5, -2.8], ["candles", -1, -1], ["candles", 2, -1], ["rime", -2, 1], ["rime", 3, 1]]);
  around(330, [["lotus", -1, 0], ["reed", 1, 1], ["aurora", 0, -2], ["iceCrystals", -2, 2], ["iceCrystals", 2, -2], ["stardust", 1, 2], ["spark", -1, -1], ["shard", 3, 1], ["floatingRune", 0, 0]]);
  around(30, [["book", -2, 0], ["bookStack", 2, 0], ["scroll", 0, 2], ["candles", -3, 1], ["candles", 3, 1], ["wallRune", -1, -3], ["wallRune", 1, -3], ["rug", 0, 1], ["floorRune", 0, 0], ["spell", 1, 1], ["tapestry", 0, -3.2]]);
  around(150, [["brazier", -2, -2], ["brazier", 2, -2], ["rug", -1, 2], ["rug", 0, 2], ["rug", 1, 2], ["dish", 0, 0], ["cup", -1, 0], ["cup", 1, 0], ["firewood", 2, -1], ["firewood", -3, 0], ["blanket", 2, 2], ["fur", -2, 2], ["candles", 0, -2]]);
  around(210, [["drift", -2, 0], ["drift", 2, 0], ["drift", 0, 2], ["rime", -3, -1], ["rime", 3, 0], ["sapling", -1, 1], ["sapling", 1, -1], ["tuft", 2, 2], ["tuft", -2, 2], ["iceCrystals", 0, -2], ["bone", 3, 2], ["pebbles", -3, 2]]);
  around(90, [["banner", -2, -2], ["banner", 2, -2], ["crest", 0, -3], ["hangLantern", -3, 0], ["hangLantern", 3, 0], ["candles", -1, 3], ["candles", 2, 3]]);
  // The arms: a rune line on the centre lane, rime on the flanks.
  for (const a of ARMS) for (let r = 10; r <= 14; r += 2) { const [x, y] = polar(r, a); c.deco(r % 4 ? "floorRune" : "rune", x, y); }
  c.scatterDeco(["rime", "iceCrystals", "smallCrystal", "stardust", "pebbles"], { region: (x, y) => (ARMS.some(a => inArm(x, y, a)) || RD(x, y) > 6.2) && !(x >= 19 && x <= 22 && y >= 24 && y <= 38), count: 40, spacing: 2, allowOn: on("rune", "runeB", "runeBroken", "hallPave", "iceRing") });
  c.scatterDeco(["rime", "iceCrystals", "smallCrystal", "stardust"], { region: (x, y) => RD(x, y) <= 6, count: 12, spacing: 2, allowOn: on("iceA", "iceB", "iceC") });

  // ------------------------------------------------------------------ lights
  const cyan = "#9fe8ff", white = "#e8fbff", warm = "#ffb878", aur = "#8fffd0", blue = "#a8c0ff";
  c.light(CX, CY, 9, cyan, 0.9); c.light(CX, CY, 3.6, white, 0.85); 
  for (let k = 0; k < 6; k++) { const [x, y] = polar(2.4, 30 + 60 * k); c.light(x, y, 2.4, white, 0.5); const [u, v] = polar(7.5, 60 * k); c.light(u, v, 2.8, cyan, 0.4); }
  c.light(...alcoveCenter(270), 4.6, "#bfe8ff", 0.85); c.light(...alcoveCenter(330), 4.6, aur, 0.8); c.light(...alcoveCenter(30), 4.4, blue, 0.55);
  c.light(...alcoveCenter(150), 4.6, warm, 0.8, { flicker: 0.1 }); c.light(...alcoveCenter(210), 4.6, white, 0.55); c.light(...alcoveCenter(90), 4.6, cyan, 0.6);
  for (const a of ARMS) { const [x, y] = polar(11.5, a); c.light(x, y, 3.4, cyan, 0.4); }
  for (const [x, y] of [[4, 4], [37, 4], [4, 37], [37, 37], [20, 1.5], [20, 39]]) c.light(x, y, 3, "#80c8ff", 0.3);

  const scene = {
    id: "fm26-05-crystal-chill",
    name: "Frost氷晶宮殿 — 氷の光",
    description: "A cold, crisp interior: pale cyan light from the Crystal Heart, aurora-green in the pool chamber, one warm hearth in the south-west.",
    coreStyle: {
      theme: "core:scene-ice-snow", decorationDensity: 0,
      palette: { base: "#1c3050", secondary: "#34567a", line: "#d8f4ff", accent: "#6fd8ff", emissive: "#e0ffff", outline: "#0a1624", body: "#cfeaff", surface: "#f4fbff", trim: "#7fd0ff", metal: "#9ab8d8", fabric: "#a8c8f0", detail: "#8ab8e0", light: "#f0ffff", leaf: "#4a8a7a", stem: "#4a5a60" }
    },
    lighting: { ambientColor: "#1a2c48", ambientIntensity: 0.55 },
    fog: { mode: "low-ground", color: "#bfe8ff", opacity: 0.13, speed: 0.025, scale: 1.2 },
    colorGrading: [{ type: "color-tint", color: "#a0dcff", strength: 0.1 }, { type: "light-bloom", strength: 0.42, blur: 1.4 }, { type: "vignette", strength: 0.3 }]
  };

  const review = {
    sizeTier: "S",
    spatialStructure: ["symmetry", "ring", "hub"],
    densityClass: "dense-jewel",
    themeStatement: "雪の結晶の形をした小さな氷晶宮殿。中心の円形の氷の広間にCrystal Heart（結晶と角柱と氷柱の冠）があり、六本の腕が六つの円い部屋（南の玄関、北の巨人の玉座、極光の池、ルーンの書庫、炉、雪の庭）へ伸びる。",
    primaryLandmark: { description: "広間中心のCrystal Heart：結晶の塊を六本の角柱と六本の氷柱が冠のように囲み、画面で最も強い白シアンの光（半径9、0.9）を放つ。南の腕から入るとまず目に入る", cells: [[20, 20]], viewOnly: false },
    anchors: {
      entry: { x: 20, y: 38, passableRequired: true, note: "南の玄関の間" },
      primaryLandmarkAccess: { x: 20, y: 24, passableRequired: true, note: "Crystal Heartの南、氷柱の輪の手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "giantThrone", ...nearFree(c, Math.round(alcoveCenter(270)[0] - 0.5), Math.round(alcoveCenter(270)[1] + 0.5)), note: "北の巨人の玉座の間" },
        { id: "auroraPool", ...nearFree(c, Math.round(alcoveCenter(330)[0] - 0.5), Math.round(alcoveCenter(330)[1])), note: "北東の極光の池" },
        { id: "runeLibrary", ...nearFree(c, Math.round(alcoveCenter(30)[0] - 0.5), Math.round(alcoveCenter(30)[1])), note: "南東のルーンの書庫" },
        { id: "hearth", ...nearFree(c, Math.round(alcoveCenter(150)[0] - 0.5), Math.round(alcoveCenter(150)[1])), note: "南西の炉の間（暖色）" },
        { id: "snowGarden", ...nearFree(c, Math.round(alcoveCenter(210)[0] - 0.5), Math.round(alcoveCenter(210)[1])), note: "北西の雪の庭" }
      ],
      activityZones: [{ id: "rink", ...nearFree(c, 20, 26) }],
      quietZones: [{ id: "snowGardenQuiet", ...nearFree(c, Math.round(alcoveCenter(210)[0] - 1), Math.round(alcoveCenter(210)[1] + 1)) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "giantThrone"], ["entry", "auroraPool"], ["entry", "runeLibrary"], ["entry", "hearth"], ["entry", "snowGarden"]],
    protectedRoutes: [
      { id: "entry-lane", from: "entry", to: "primaryLandmarkAccess", waypoints: [[20, 38], [20, 24]], minWidth: 2, purpose: "南の玄関から広間のCrystal Heartへ" }
    ],
    visualSelfQa: qa([
      "広間の中心に結晶と角柱と氷柱の冠を置き、画面で最も強い白シアンの光を重ねる。周囲の氷の円は空け、南の腕の突き当たりに見える。",
      "雪の結晶の形の平面、氷と霜の床、結晶の壁、氷柱と巨人の玉座、極光の池、炉。氷晶宮殿として読める。",
      "南の腕が広間のCrystal Heartに一直線に向かう。六本の腕の中央二マスは氷柱や岩を置かない。",
      "ルーンの書庫は書棚と台座、炉は暖炉と食卓、雪の庭は針葉樹と吹き溜まり、極光の池は結晶と蓮、玉座の間は武器と盾に限定。",
      "小さな地図に六つの部屋と広間を詰めたdense-jewel。広間の氷の円は余白、アルコーブは密。",
      "壁は結晶と氷、障害物は氷柱と岩と柱と像のみ。氷の床は歩け、深い氷の壁は通れない。",
      "六方向の対称、雪の結晶という平面形と冷たい白シアンの光。他のマップは軸線・円環・島・水路で、六方放射はこのマップのみ。",
      "symmetry（六回対称）+ ring（広間の三重の環）+ hub（広間から六本の腕）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function frostPalaceSource() {
  const { s, scene, review } = designFrostPalace();
  return finish(s, {
    canonicalId: "FM26-05", id: "fm26-05", name: "Frost氷晶宮殿",
    description: "雪の結晶の形をした小さな氷晶宮殿。中心の氷の広間でCrystal Heartが冷たい光を放ち、六本の腕が玉座、極光の池、書庫、炉、雪の庭、玄関の六つの円い部屋へ伸びる。",
    tags: [...PACK_TAGS, "frost", "ice", "palace", "symmetry", "radial"],
    visualScene: scene.id, audioScene: "fantasy-frost:audio-giant-palace", scene, review
  });
}
