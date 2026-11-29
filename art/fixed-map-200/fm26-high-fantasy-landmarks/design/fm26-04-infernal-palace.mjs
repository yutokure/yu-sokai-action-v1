// FM26-04 Infernal炎の王宮 — a black palace standing in a lake of lava.
//
// Spatial grammar: corridor (the causeway) -> hub (the throne court) -> reveal (the dais).
// The visitor lands on an ash shore, walks a four-wide obsidian causeway between lava
// fields to a junction islet, enters the Gate of Embers into a court whose lava channels
// carve two galleries from the nave, and finally crosses a short bridge over a lava moat
// to the Obsidian Throne on its round dais. Lava is always an impassable wall, never a floor.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 56, H = 46, AX = (W - 1) / 2; // 27.5
const DAIS = { cx: 27.5, cy: 8.5, r: 4.6, moat: 7.4 };

export function designInfernalPalace() {
  const s = studio({ width: W, height: H, seed: 2604 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("obs", "infernal", "floor-04"); s.floor("obsPolish", "infernal", "floor-05"); s.floor("obsChain", "infernal", "floor-06"); s.floor("obsFrost", "infernal", "floor-07");
  s.floor("core", "infernal", "floor-12"); s.floor("coreRoad", "infernal", "floor-13"); s.floor("coreIron", "infernal", "floor-14"); s.floor("coreAsh", "infernal", "floor-15");
  s.floor("gate", "infernal", "floor-16"); s.floor("gateCobble", "infernal", "floor-17"); s.floor("gateAmber", "infernal", "floor-18"); s.floor("gateOld", "infernal", "floor-19");
  s.floor("basalt", "infernal", "floor-08"); s.floor("rift", "infernal", "floor-09"); s.floor("cooled", "infernal", "floor-11"); s.floor("emberDust", "infernal", "floor-23");
  s.floor("carpet", "std", "surface-brick", tint("#8a1818", { hsv: { hue: 0, saturation: 1.2, value: 0.7 } })); s.floor("carpetEdge", "std", "surface-brick", tint("#d8702a", { hsv: { hue: 0, saturation: 1.1, value: 0.85 } }));
  s.floor("ash", "std", "surface-ash", hsv(0.9, 0.75)); s.floor("barren", "std", "surface-rough-rock", hsv(0.7, 0.55)); s.floor("gravel", "std", "surface-gravel", hsv(0.5, 0.5));
  s.wall("lava", "std", "surface-lava-as-wall", hsv(1.1, 1.05)); s.wall("volcanic", "std", "wall-volcanic");
  s.wall("wObs", "infernal", "wall-03"); s.wall("wCut", "infernal", "wall-09"); s.wall("wGuard", "infernal", "wall-12"); s.wall("wGuardB", "infernal", "wall-13"); s.wall("wOldGate", "infernal", "wall-14"); s.wall("wRift", "infernal", "wall-06");

  const dark = { body: "#3b2f3f", surface: "#6a5668", trim: "#e8602a", metal: "#c04a20", emissive: "#ff8a3a" };
  const bone = { body: "#d8ccb8", surface: "#efe6d4", trim: "#7a5a4a" };
  objs(s, [
    ["throne", "throne", { appearance: palette({ body: "#2a2230", surface: "#4a3a4a", trim: "#ff7a30", metal: "#d85a20", emissive: "#ffb060" }) }],
    ["gargoyle", "gargoyle-statue", { appearance: palette(dark) }], ["knight", "knight-statue", { appearance: palette(dark) }], ["guardian", "guardian-statue", { appearance: palette(dark) }],
    ["column", "stone-column", { appearance: palette(dark) }], ["spire", "basalt-spire"], ["obsidian", "obsidian-cluster"], ["vent", "lava-vent"],
    ["furnace", "furnace"], ["bench", "improvised-workbench"], ["rack", "weapon-rack"], ["armor", "armor-stand", { appearance: palette(dark) }], ["banquet", "banquet-table"],
    ["occult", "occult-altar"], ["mirror", "haunted-mirror"], ["boneThrone", "bone-throne", { appearance: palette(bone) }], ["cage", "iron-cage"], ["cupboard", "cupboard"],
    ["crystal", "crystal-cluster", { appearance: palette({ body: "#ff7a50", surface: "#ffb090", trim: "#a02810", emissive: "#ffc080" }) }], ["monolith", "rune-monolith", { appearance: palette({ body: "#3b2f3f", surface: "#6a5668", trim: "#ff7a30", emissive: "#ff9a50" }) }],
    ["obelisk", "magic-obelisk", { appearance: palette({ body: "#3b2f3f", surface: "#6a5668", trim: "#ff7a30", emissive: "#ff9a50" }) }], ["portcullis", "portcullis-section"], ["crate", "crate-stack"], ["barrel", "barrel-stack"]
  ]);
  decos(s, [
    ["brazier", "brazier-flame"], ["ember", "ember-fissure"], ["ash", "ash-pile"], ["shards", "obsidian-shards"], ["bomb", "volcanic-bomb"], ["steam", "steam-vent"], ["sulfur", "sulfur-deposit"], ["pebbles", "pebble-cluster"],
    ["banner", "banner"], ["tapestry", "tapestry"], ["crest", "crest-plaque"], ["crossed", "crossed-weapons"], ["shield", "shield-display"], ["candles", "candle-cluster"], ["candle", "candle"], ["rug", "rug"],
    ["occultCircle", "occult-circle"], ["eye", "eye-symbol"], ["wallRune", "wall-rune"], ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["chains", "broken-chains"], ["skull", "skull"], ["bonePile", "bone-pile"], ["scratch", "scratch-marks"],
    ["rubble", "rubble"], ["cracked", "cracked-plaster"], ["torn", "torn-drape"], ["spark", "mana-spark"], ["smallCrystal", "small-crystal"], ["feather", "feather-scatter"], ["incense", "incense-burner"], ["hangLantern", "hanging-lantern"], ["smith", "smith-tools"], ["coin", "coin-pile"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("lava");
  const halfAt = (x, h) => Math.abs(x - AX) <= h + 0.001;
  // Ash landing at the south-west corner, then a switchback causeway: east along the
  // southern edge, north to the overlook islet, west to the gate. Every leg is four wide.
  c.ellipse(13, 41, 9.8, 4.2, (x, y) => (c.noise(x, y, 2.6, 2) > 0.55 ? "ash" : c.noise(x + 8, y, 3, 1) > 0.5 ? "barren" : "gravel"));
  c.rect(8, 39, 12, 43, "obsPolish");
  c.rect(20, 40, 39, 43, "obsChain"); c.rect(21, 41, 38, 42, "obsPolish");
  c.disc(29.5, 41.5, 3.8, "basalt"); c.disc(29.5, 41.5, 2.4, (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "rift" : "cooled")); c.rect(26, 40, 33, 43, "obsPolish");
  c.rect(36, 29, 39, 43, "obsChain"); c.rect(37, 30, 38, 42, "obsPolish");
  c.disc(37.5, 30.5, 4.4, "gateOld"); c.disc(37.5, 30.5, 3, "gateCobble"); c.disc(37.5, 30.5, 1.3, "gateAmber");
  c.rect(26, 28, 39, 31, "obsChain"); c.rect(27, 29, 38, 30, "obsPolish");
  c.rect(26, 26, 29, 31, "obsPolish");
  c.rect(17, 29, 25, 31, "obsChain"); // bridge to the forge shrine
  c.disc(14.5, 30.5, 4.6, "basalt"); c.disc(14.5, 30.5, 3, (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "rift" : "cooled")); c.rect(16, 29, 18, 31, "emberDust");
  // A few basalt stacks poke out of the lava, purely scenery (walls).
  for (const [x, y, r] of [[5, 28, 1.6], [4, 20, 1.2], [3, 33, 1.4], [51, 27, 1.6], [50, 35, 1.8], [45, 38, 1.2], [46, 31, 1.2], [24, 36, 1.5], [18, 35, 1.2], [33, 35, 1.3], [44, 43, 1.3], [8, 36, 1.2]]) c.disc(x, y, r, "volcanic");
  // Gatehouse of Embers: a thick black block with a six-wide arch passage.
  c.rect(17, 21, 38, 26, "wGuard"); c.rect(20, 22, 24, 25, "wGuardB"); c.rect(31, 22, 35, 25, "wGuardB");
  c.rect(25, 21, 30, 26, "gate"); c.rect(24, 21, 24, 26, "wOldGate"); c.rect(31, 21, 31, 26, "wOldGate");
  c.rect(25, 21, 30, 26, "gate");
  // The throne court: a rounded hall, nave in the middle, galleries beyond lava channels.
  const R = 4;
  const inCourt = (x, y) => {
    if (x < 5 || x > 50 || y < 3 || y > 21) return false;
    const cx = x < 5 + R ? 5 + R : x > 50 - R ? 50 - R : x, cy = y < 3 + R ? 3 + R : y > 21 - R ? 21 - R : y;
    return Math.hypot(x - cx, y - cy) <= R + 0.5;
  };
  c.paint(inCourt, "wCut");
  c.paint((x, y) => inCourt(x, y) && x >= 6 && x <= 49 && y >= 4 && y <= 20 && inCourt(x - 1, y) && inCourt(x + 1, y) && inCourt(x, y - 1) && inCourt(x, y + 1), (x, y) => { const n = c.noise(x, y, 2.4, 1); return n > 0.72 ? "coreAsh" : n > 0.4 ? "core" : "coreRoad"; });
  c.rect(25, 19, 30, 21, "gate");
  // The nave carpet of black star-gate granite from the gate to the moat bridge.
  c.rect(26, 12, 29, 20, "gateCobble"); c.rect(27, 12, 28, 20, "carpet"); c.rect(26, 12, 26, 20, "carpetEdge"); c.rect(29, 12, 29, 20, "carpetEdge");
  // Lava channels W and E (impassable), crossed by two three-wide bridges each.
  for (const x0 of [14, 40]) { c.rect(x0, 4, x0 + 1, 20, "lava"); }
  for (const y0 of [10, 17]) { c.rect(13, y0, 16, y0 + 2, "obsChain"); c.rect(39, y0, 42, y0 + 2, "obsChain"); }
  // Galleries: darker floors.
  c.paint((x, y) => inCourt(x, y) && c.isFloorAt(x, y) && (x < 14 || x > 41), (x, y) => (c.noise(x, y, 2.2, 1) > 0.55 ? "basalt" : "cooled"));
  for (const [x0, y0] of [[13, 10], [13, 17], [39, 10], [39, 17]]) c.rect(x0, y0, x0 + 3, y0 + 2, "obsChain");
  // Moat and dais: a lava ring with a round island and a three-wide bridge.
  c.disc(DAIS.cx, DAIS.cy, DAIS.moat, "lava");
  c.disc(DAIS.cx, DAIS.cy, DAIS.r, "gate"); c.disc(DAIS.cx, DAIS.cy, 3.3, "gateAmber"); c.disc(DAIS.cx, DAIS.cy, 1.6, "gateCobble");
  c.rect(26, 11, 29, 16, "gateCobble");
  c.paint((x, y) => y >= 3 && y <= 6 && Math.abs(x - 27.5) < 8 && !inCourt(x, y), "lava");
  c.seal("lava");
  for (let x = 0; x < W; x++) { c.set(x, 0, "lava"); c.set(x, H - 1, "lava"); }

  // ---------------------------------------------------------------- reserves
  const routes = { causeway: [[12, 41], [38, 41], [38, 30], [27, 30], [27, 23]], court: [[27, 23], [27, 9]] };
  c.reservePath(routes.causeway, 1); c.reservePath(routes.court, 1);
  c.reserveRect(26, 11, 29, 31); c.reserveRect(13, 10, 16, 12); c.reserveRect(13, 17, 16, 19); c.reserveRect(39, 10, 42, 12); c.reserveRect(39, 17, 42, 19);
  c.reserveRect(8, 39, 12, 43); c.reserveRect(20, 40, 39, 43); c.reserveRect(36, 29, 39, 43); c.reserveRect(26, 28, 39, 31); c.reserveRect(17, 29, 25, 31);

  // ----------------------------------------------------------------- objects
  // The throne and its guard on the dais.
  c.putAll([["throne", 27, 6]]);
  soft(c, [["gargoyle", 24, 7], ["gargoyle", 31, 7], ["knight", 25, 10], ["knight", 30, 10], ["obsidian", 23, 9], ["obsidian", 32, 9], ["spire", 27, 4], ["spire", 25, 5], ["spire", 30, 5]]);
  // Court nave: two colonnades of black columns, spires along the walls.
  for (const y of [13, 16, 19]) for (const x of [20, 35]) c.put("column", x, y);
  soft(c, [["knight", 23, 20], ["knight", 32, 20], ["gargoyle", 18, 12], ["gargoyle", 37, 12], ["obelisk", 22, 5], ["obelisk", 33, 5], ["monolith", 19, 7], ["monolith", 36, 7], ["spire", 17, 5], ["spire", 38, 5], ["spire", 20, 4], ["spire", 35, 4]]);
  soft(c, [["spire", 16, 8], ["spire", 39, 8], ["obsidian", 17, 15], ["obsidian", 38, 15], ["spire", 18, 18], ["spire", 37, 18], ["gargoyle", 16, 20], ["gargoyle", 39, 20], ["vent", 17, 11], ["vent", 38, 11], ["spire", 21, 5], ["spire", 34, 5]]);
  // West gallery: the Hall of Oaths.
  soft(c, [["occult", 9, 7], ["mirror", 7, 5], ["mirror", 11, 5], ["boneThrone", 9, 5], ["cage", 7, 9], ["cage", 11, 9], ["obsidian", 7, 13], ["obsidian", 11, 14], ["gargoyle", 7, 19], ["gargoyle", 11, 19], ["cupboard", 6, 16], ["cupboard", 6, 17]]);
  // East gallery: the armoury.
  soft(c, [["rack", 44, 5], ["rack", 46, 5], ["rack", 48, 5], ["rack", 44, 8], ["rack", 48, 8], ["armor", 45, 12], ["armor", 47, 12], ["armor", 46, 15], ["banquet", 44, 17], ["banquet", 46, 19], ["crate", 49, 14], ["barrel", 49, 15], ["knight", 44, 20], ["knight", 48, 20], ["bench", 48, 11]]);
  // Gate guard, overlook islet, forge shrine, toll islet and the ash landing.
  soft(c, [["gargoyle", 23, 20], ["gargoyle", 32, 20], ["guardian", 24, 27], ["guardian", 31, 27], ["vent", 41, 31], ["vent", 41, 29], ["crystal", 35, 28], ["crystal", 40, 33], ["occult", 38, 27], ["obsidian", 35, 33], ["spire", 40, 27], ["spire", 34, 32]]);
  soft(c, [["furnace", 13, 28], ["furnace", 15, 28], ["bench", 12, 32], ["vent", 11, 30], ["obsidian", 14, 33], ["obsidian", 17, 28], ["gargoyle", 17, 33]]);
  soft(c, [["vent", 28, 39], ["vent", 31, 44], ["gargoyle", 27, 44], ["obsidian", 26, 38], ["spire", 33, 39], ["furnace", 31, 38], ["spire", 25, 44]]);
  soft(c, [["obsidian", 7, 40], ["spire", 5, 43], ["spire", 17, 38], ["spire", 16, 44], ["gargoyle", 14, 38], ["crate", 6, 41], ["barrel", 7, 42], ["vent", 10, 44], ["crate", 18, 43], ["obsidian", 21, 38], ["spire", 21, 44]]);
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "wObs" : "lava"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // Dais: braziers, the eye, an occult circle under the throne.
  c.deco("occultCircle", 27, 8, { force: true });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; c.deco(k % 2 ? "floorRune" : "eye", Math.round(28 + Math.cos(a) * 3.2 - 0.5), Math.round(9 + Math.sin(a) * 3.2 - 0.5)); }
  c.decoAll([["brazier", 23, 6], ["brazier", 32, 6], ["brazier", 24, 11], ["brazier", 31, 11], ["candles", 26, 7], ["candles", 29, 7], ["crest", 27, 5], ["banner", 25, 6], ["banner", 30, 6], ["ember", 26, 8], ["ember", 29, 9], ["spark", 27, 7], ["wallRune", 27, 4]]);
  // Court: the carpet runs the nave; banners and braziers on every column.
  for (const y of [13, 16, 19]) for (const x of [20, 35]) { c.deco("brazier", x + (x < 28 ? 1 : -1), y); }
  c.decoAll([["banner", 18, 5], ["banner", 37, 5], ["banner", 22, 4], ["banner", 33, 4], ["tapestry", 24, 4], ["tapestry", 31, 4], ["crest", 27, 4], ["crossed", 18, 19], ["crossed", 37, 19], ["shield", 21, 20], ["shield", 34, 20]]);
  c.scatterDeco(["ash", "shards", "ember", "rubble", "cracked", "pebbles"], { region: (x, y) => x >= 16 && x <= 39 && y >= 12 && y <= 20 && !(x >= 26 && x <= 29), count: 18, spacing: 2.4, allowOn: on("core", "coreRoad", "coreAsh") });
  // Galleries: oaths and weapons.
  c.decoAll([["occultCircle", 9, 8], ["candles", 8, 7], ["candles", 10, 7], ["skull", 8, 9], ["bonePile", 10, 11], ["chains", 7, 10], ["chains", 11, 10], ["eye", 9, 4], ["wallRune", 7, 4], ["wallRune", 11, 4], ["torn", 6, 7], ["torn", 12, 7], ["scratch", 6, 12], ["incense", 9, 6], ["rug", 9, 15]]);
  c.decoAll([["crossed", 46, 4], ["shield", 45, 4], ["shield", 47, 4], ["banner", 44, 4], ["banner", 48, 4], ["smith", 46, 14], ["candles", 44, 19], ["rug", 46, 11], ["rug", 46, 12], ["coin", 47, 16]]);
  // Court edges: runes high on the north wall, ash and shards where the lava channels spill, braziers on the channel banks.
  for (let x = 8; x <= 47; x += 3) if (x < 24 || x > 31) c.deco("wallRune", x, 4);
  for (const y of [7, 9, 13, 15, 18]) { c.deco("brazier", 12, y); c.deco("brazier", 43, y); }
  c.scatterDeco(["ash", "shards", "ember", "rubble", "cracked", "bomb"], { region: (x, y) => y >= 4 && y <= 20 && ((x >= 6 && x <= 13) || (x >= 42 && x <= 49)), count: 34, spacing: 1.8, allowOn: on("basalt", "cooled") });
  c.scatterDeco(["ember", "steam", "sulfur", "ash"], { region: (x, y) => y >= 4 && y <= 20 && ((x >= 15 && x <= 18) || (x >= 37 && x <= 40)), count: 14, spacing: 2, allowOn: on("core", "coreRoad", "coreAsh") });
  c.scatterDeco(["banner", "tapestry", "crossed", "shield"], { region: (x, y) => y === 5 && x >= 16 && x <= 39, count: 6, spacing: 4, allowOn: on("core", "coreRoad", "coreAsh") });
  // Gate and causeway: braziers every four cells along the road, runes at the turns.
  for (const x of [22, 26, 30, 34]) { c.deco("brazier", x, 40); c.deco("brazier", x, 43); }
  for (const y of [34, 38]) { c.deco("brazier", 36, y); c.deco("brazier", 39, y); }
  for (const x of [28, 32]) { c.deco("brazier", x, 28); c.deco("brazier", x, 31); }
  c.decoAll([["banner", 25, 22], ["banner", 30, 22], ["crest", 27, 22], ["wallRune", 25, 21], ["wallRune", 30, 21], ["eye", 37, 30], ["occultCircle", 38, 30], ["floorRune", 26, 27], ["floorRune", 29, 27], ["rune", 38, 36], ["rune", 37, 41], ["rune", 24, 41], ["rune", 14, 41], ["rune", 28, 30]]);
  c.scatterDeco(["ember", "steam", "sulfur", "bomb"], { region: (x, y) => y >= 26, count: 18, spacing: 2.2, allowOn: on("basalt", "rift", "cooled", "gateOld", "emberDust") });
  c.scatterDeco(["ash", "shards", "pebbles", "bomb", "ember", "steam"], { region: (x, y) => y >= 37 && x <= 21, count: 24, spacing: 1.7, allowOn: on("ash", "barren", "gravel") });
  c.scatterDeco(["ember", "sulfur", "steam", "shards", "smallCrystal"], { region: (x, y) => dist(x, y, 14.5, 30.5) < 4.4 || dist(x, y, 37.5, 30.5) < 4.6 || dist(x, y, 29.5, 41.5) < 3.8, count: 18, spacing: 1.6, allowOn: on("basalt", "rift", "cooled", "emberDust", "gateOld") });

  // ------------------------------------------------------------------ lights
  const lava = "#ff6a24", ember = "#ff9a40", glow = "#ffc27a", violet = "#b078ff";
  c.light(27.5, 8.5, 8.5, lava, 0.95); c.light(27.5, 6, 4.2, glow, 0.85, { flicker: 0.09 });
  for (const [x, y] of [[23, 6], [32, 6], [24, 11], [31, 11]]) c.light(x, y, 3, ember, 0.6, { flicker: 0.12 });
  // lava channels and the moat spill light into the court
  for (const y of [6, 11, 16, 20]) { c.light(14.5, y, 3.6, lava, 0.62, { flicker: 0.1 }); c.light(40.5, y, 3.6, lava, 0.62, { flicker: 0.1 }); }
  c.light(27.5, 15, 7, ember, 0.5); c.light(27.5, 19, 5, ember, 0.55, { flicker: 0.08 });
  for (const y of [13, 16, 19]) { c.light(21, y, 2.6, ember, 0.5, { flicker: 0.1 }); c.light(34, y, 2.6, ember, 0.5, { flicker: 0.1 }); }
  c.light(9, 8, 5, violet, 0.4); c.light(46, 8, 5, ember, 0.45); c.light(46, 16, 4, ember, 0.4);
  c.light(27.5, 23.5, 6, glow, 0.7, { flicker: 0.07 });
  for (const x of [22, 26, 30, 34]) { c.light(x, 40, 3, ember, 0.55, { flicker: 0.12 }); c.light(x, 43, 3, ember, 0.5, { flicker: 0.12 }); }
  for (const y of [34, 38]) { c.light(36, y, 3, ember, 0.55, { flicker: 0.12 }); c.light(39, y, 3, ember, 0.55, { flicker: 0.12 }); }
  for (const x of [28, 32]) { c.light(x, 29.5, 3, ember, 0.55, { flicker: 0.12 }); }
  c.light(37.5, 30.5, 6, glow, 0.65); c.light(14.5, 30.5, 6.2, lava, 0.72, { flicker: 0.1 }); c.light(29.5, 41.5, 5, lava, 0.6, { flicker: 0.1 });
  for (const [x, y] of [[4, 28], [51, 28], [6, 36], [49, 36], [24, 35], [46, 41], [27.5, 2], [4, 10], [51, 10], [3, 20], [52, 20], [20, 35], [44, 33]]) c.light(x, y, 4.5, lava, 0.5, { flicker: 0.1 });
  c.light(13, 41.5, 7, ember, 0.5); for (const [x, y] of [[8, 42], [18, 41], [11, 38]]) c.light(x, y, 3, ember, 0.4, { flicker: 0.12 });

  const scene = {
    id: "fm26-04-ember-lake",
    name: "Infernal炎の王宮 — 溶岩の湖",
    description: "A black palace in a lake of fire: deep red ambience, the lava glowing orange through every channel and moat, a molten halo round the throne.",
    coreStyle: {
      theme: "core:scene-volcanic-infernal", decorationDensity: 0,
      palette: { base: "#241418", secondary: "#4a2a2a", line: "#ff9a50", accent: "#ff6a24", emissive: "#ffb060", outline: "#0c0608", body: "#3b2f3f", surface: "#6a5668", trim: "#e8602a", metal: "#c04a20", fabric: "#7a1a20", detail: "#8a4a3a", light: "#ffd8a0", leaf: "#5a4a2a", stem: "#3a2a20" }
    },
    lighting: { ambientColor: "#2a0e0c", ambientIntensity: 0.4 },
    fog: { mode: "low-ground", color: "#8a2a14", opacity: 0.16, speed: 0.03, scale: 1.2 },
    colorGrading: [{ type: "color-tint", color: "#ff6a30", strength: 0.13 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.5, blur: 1.6 }, { type: "vignette", strength: 0.42 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "hub", "reveal"],
    densityClass: "medium-dramatic",
    themeStatement: "溶岩の湖に立つ黒い王宮。南西の灰の岸から四マス幅の黒曜の土手道が溶岩の海をZ字に折れて渡り、関所の島と展望の島を経て炎の門から玉座の間に至る。溶岩の水路が身廊と両回廊を分け、溶岩の堀に囲まれた丸い壇上に、黒曜の玉座が炎の光を背に座す。",
    primaryLandmark: { description: "壇上の黒曜の玉座。溶岩の堀と炎の燭台に囲まれ、最も強い溶岩色の光（半径8.5、0.95）を受ける。土手道の遠景から玉座の間の奥に見える", cells: [[27, 6]], viewOnly: false },
    anchors: {
      entry: { x: 12, y: 41, passableRequired: true, note: "南西の灰の岸" },
      primaryLandmarkAccess: { x: 27, y: 9, passableRequired: true, note: "壇上、玉座の手前" },
      exit: null,
      secondaryLandmarks: [
        { id: "tollIslet", ...nearFree(c, 29, 41), note: "土手道の途中の関所の島" },
        { id: "overlook", ...nearFree(c, 37, 30), note: "折れ曲がりの展望の島（結晶と祭壇）" },
        { id: "gate", ...nearFree(c, 27, 23), note: "炎の門の通路" },
        { id: "forgeShrine", x: 14, y: 30, note: "西の炉の祠（橋の先）" },
        { id: "approach", x: 27, y: 30, note: "門の前の土手道の折り返し" },
        { id: "oathHall", ...nearFree(c, 9, 7), note: "西の回廊、誓いの間の祭壇" },
        { id: "armoury", ...nearFree(c, 46, 7), note: "東の回廊、武器庫" },
        { id: "bridgeW", ...nearFree(c, 14, 11), note: "西の溶岩水路の橋" },
        { id: "bridgeE", ...nearFree(c, 41, 18), note: "東の溶岩水路の橋" }
      ],
      activityZones: [{ id: "nave", ...nearFree(c, 27, 16) }],
      quietZones: [{ id: "ashShore", ...nearFree(c, 9, 42) }, { id: "forgeQuiet", ...nearFree(c, 14, 34) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "tollIslet"], ["tollIslet", "overlook"], ["overlook", "gate"], ["approach", "forgeShrine"], ["gate", "oathHall"], ["gate", "armoury"], ["gate", "bridgeW"], ["gate", "bridgeE"]],
    protectedRoutes: [
      { id: "causeway", from: "entry", to: "gate", waypoints: [[12, 41], [38, 41], [38, 30], [27, 30], [27, 23]], minWidth: 2, purpose: "灰の岸から折れ曲がる土手道を渡り炎の門へ" },
      { id: "court", from: "gate", to: "primaryLandmarkAccess", waypoints: [[27, 23], [27, 9]], minWidth: 2, purpose: "門から玉座の間の身廊と堀の橋を渡って玉座の壇へ" },
      { id: "forge-bridge", from: "approach", to: "forgeShrine", waypoints: [[27, 30], [14, 30]], minWidth: 2, purpose: "門の前の土手道から西の橋を渡って炉の祠へ" }
    ],
    visualSelfQa: qa([
      "溶岩の堀に囲まれた円い壇上に玉座を置き、画面で最も強い溶岩色の光と炎の燭台を重ねる。周囲の溶岩の壁が玉座を縁取り、土手道の遠景から読める。",
      "溶岩の湖、黒曜の土手道、炎の門、玉座の間、ガーゴイルと黒い柱。炎の王宮として読める。溶岩は常に通れない壁としてオレンジに光る。",
      "土手道は一直線の四マス幅で、両側の溶岩が行き先を挟む。燭台は道の脇に限定し、道の上にブロッキングは置かない。",
      "燭台と炎は柱と道、紋章と旗は門と玉座、誓いの間は髑髏と鎖、武器庫は武器と盾に限定。灰と煤は岸と祠のみ。",
      "岸は疎、土手道は一本、玉座の間は柱と回廊で密。溶岩の面を余白とする（medium-dramatic）。",
      "溶岩は壁として通れず、色で明確に危険と読める。橋は黒曜の鎖床で溶岩と区別できる。",
      "暗い赤と溶岩のオレンジ。氷・月光・金と対照的で、土手道の一本道と玉座の壇という形も他にない。",
      "corridor（土手道）+ hub（玉座の間）+ reveal（門の奥に玉座が現れる）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function infernalPalaceSource() {
  const { s, scene, review } = designInfernalPalace();
  return finish(s, {
    canonicalId: "FM26-04", id: "fm26-04", name: "Infernal炎の王宮",
    description: "溶岩の湖に立つ黒い王宮。灰の岸から黒曜の土手道を渡り、炎の門を抜けると、溶岩の水路が走る玉座の間。溶岩の堀の中の壇に黒曜の玉座が座す。",
    tags: [...PACK_TAGS, "infernal", "palace", "lava", "corridor", "reveal"],
    visualScene: scene.id, audioScene: "fantasy-infernal:audio-demon-citadel", scene, review
  });
}
