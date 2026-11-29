// FM26-06 Shadow闇の大聖堂 — a half-ruined moonlit cathedral that the night has taken back.
//
// Inherited from the FM-06 vertical slice (FM-06 report section 9: "FM26-06 ... yes, as a
// content candidate"), copied into the FM-26 pack so that FM-26 owns this map and the slice
// tooling can change without moving it. The slice's working title 月光大聖堂 is retired: the
// production display name is the canonical catalog entry FM26-06 — Shadow闇の大聖堂.
// Original description of the design (unchanged intent):
// A Latin-cross cathedral that is half ruin and half living. The apse and the
// processional axis are still sacred and warm with candle light; the roof over
// the east side of the nave has fallen, so moonlight pours in, trees and moss
// have taken the floor, and the east wall is breached onto an overgrown
// cloister garden. The east transept is flooded into a mirror of the moon.
// The west tower still stands; the east tower is a ruin with a tree inside.
// A churchyard of leaning graves and two moon pools lead up to the facade.
import { Canvas, curve, toSource } from "../../../../tools/fixed-map-200/design/painter.mjs";

const W = 51, H = 62;
const STD = "yu-standard-tiles:standard-materials";
const SHA = "fantasy-shadow:materials";
const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
const palette = value => ({ palette: value });
const stone = (body, surface, trim) => palette({ body, surface, trim, metal: "#9aa6c0", emissive: "#dfe8ff" });

export function designCathedral() {
  const c = new Canvas({ width: W, height: H, seed: 2606 });

  // ---------------------------------------------------------------- legend
  const sf = (name, ch, material, appearance) => c.floor(name, ch, SHA, material, appearance);
  const sw = (name, ch, material, appearance) => c.wall(name, ch, SHA, material, appearance);
  const f = (name, ch, material, appearance) => c.floor(name, ch, STD, material, appearance);
  const w = (name, ch, material, appearance) => c.wall(name, ch, STD, material, appearance);
  sf("path", "p", "floor-16", hsv(0.9, 1.18));
  sf("nave", "n", "floor-12");
  sf("nave2", "N", "floor-13");
  sf("aisle", "a", "floor-05");
  sf("dais", "d", "floor-18");
  sf("daisTop", "D", "floor-16", hsv(0.8, 1.32));
  sf("ring", "r", "floor-10", hsv(1, 0.9));
  sf("ringCore", "R", "floor-18", hsv(0.9, 1.25));
  sf("cobble", "c", "floor-17");
  sf("chapel", "h", "floor-04");
  sf("flag", "f", "floor-20");
  sf("dark", "k", "floor-14");
  sf("moonAsh", "w", "floor-21");
  sf("causeway", "S", "floor-16");
  f("moss", "m", "surface-moss", hsv(0.9, 0.78));
  f("grass", "g", "surface-grass", hsv(1, 0.72));
  f("forestFloor", "o", "surface-forest-floor");
  f("dirt", "e", "surface-dirt", hsv(0.8, 0.8));
  f("shallow", "s", "surface-shallow-water", hsv(0.85, 0.85));
  f("bank", "b", "surface-riverbank", hsv(0.8, 0.8));
  f("gravel", "v", "surface-gravel", hsv(0.6, 0.8));
  sw("wall", "#", "wall-14");
  sw("wallDark", "B", "wall-09");
  sw("wallEmblem", "E", "wall-12");
  sw("towerWall", "X", "wall-07");
  w("ruin", "U", "wall-ruin", { tint: "#9fb0d0", hsv: { hue: 0, saturation: 0.7, value: 0.8 } });
  w("ruinMoss", "M", "wall-ruin", { tint: "#8fb090", hsv: { hue: 0, saturation: 0.8, value: 0.7 } });
  w("forest", "Y", "wall-root", hsv(0.8, 0.7));
  w("thickFoliage", "Q", "surface-moss-as-wall", hsv(1, 0.4));
  w("deep", "~", "surface-deep-water-as-wall", hsv(0.8, 0.7));

  const o = (name, ch, asset, options) => c.object(name, ch, asset, options);
  o("moonGate", "G", "core:obstacle-moon-gate", { appearance: palette({ body: "#cfd8ec", surface: "#eef2fa", trim: "#5a6788", metal: "#aab6d4", emissive: "#e6eeff" }) });
  o("altar", "A", "core:obstacle-altar", { attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }, { slot: "top-small", asset: "core:decor-moon-symbol" }] });
  o("guardian", "g", "core:obstacle-guardian-statue", { appearance: stone("#c8d0e0", "#e8ecf4", "#6a7690") });
  o("knight", "K", "core:obstacle-knight-statue", { appearance: stone("#c8d0e0", "#e8ecf4", "#6a7690") });
  o("gargoyle", "z", "core:obstacle-gargoyle-statue", { appearance: stone("#a8b0c4", "#c8d0e0", "#4a5470") });
  o("column", "c", "core:obstacle-stone-column", { appearance: stone("#c8d0e0", "#e8ecf4", "#6a7690") });
  o("columnMoss", "C", "core:obstacle-stone-column", { appearance: { state: "overgrown", palette: { body: "#c8d0e0", surface: "#e8ecf4", trim: "#6a7690" } } });
  o("ruinedColumn", "x", "core:obstacle-ruined-column", { appearance: stone("#b8c0d4", "#d8dff0", "#5a6788") });
  o("brokenArch", "a", "core:obstacle-broken-arch", { appearance: stone("#b8c0d4", "#d8dff0", "#5a6788") });
  o("pew", "b", "core:obstacle-bench");
  o("pewBook", "p", "core:obstacle-bench", { attachments: [{ slot: "surface", asset: "core:decor-book" }] });
  o("pewMoss", "B", "core:obstacle-bench", { appearance: { state: "overgrown" } });
  o("pewBroken", "X", "core:obstacle-bench", { appearance: { state: "damaged" } });
  o("sarcophagus", "q", "core:obstacle-sarcophagus", { appearance: stone("#c8d0e0", "#e8ecf4", "#6a7690") });
  o("coffin", "Q", "core:obstacle-coffin");
  o("lantern", "l", "core:obstacle-stone-lantern");
  o("grave", "v", "core:obstacle-gravestone");
  o("graveMoss", "V", "core:obstacle-gravestone", { appearance: { state: "overgrown" } });
  o("graveBroken", "W", "core:obstacle-gravestone", { appearance: { state: "damaged" } });
  o("monument", "M", "core:obstacle-grave-monument");
  o("well", "w", "core:obstacle-well");
  o("globe", "O", "core:obstacle-celestial-globe");
  o("astrolabe", "o", "core:obstacle-astrolabe");
  o("constellation", "T", "core:obstacle-constellation-device");
  o("prism", "P", "core:obstacle-prism-pillar");
  o("obelisk", "I", "core:obstacle-magic-obelisk");
  o("monolith", "R", "core:obstacle-rune-monolith");
  o("fountain", "F", "core:obstacle-mana-fountain");
  o("pedestal", "S", "core:obstacle-spellbook-pedestal");
  o("crystal", "Y", "core:obstacle-crystal-cluster");
  o("throne", "y", "core:obstacle-throne", { appearance: stone("#c8d0e0", "#e8ecf4", "#6a7690") });
  o("tree", "t", "core:obstacle-broadleaf-tree", { appearance: palette({ body: "#4f7a4a", leaf: "#5c8a52", stem: "#4a3a30" }) });
  o("treeDead", "d", "core:obstacle-broadleaf-tree", { appearance: { state: "withered" } });
  o("conifer", "i", "core:obstacle-conifer-tree", { appearance: palette({ body: "#2f5a46", leaf: "#2f5a46", stem: "#3a2e28" }) });
  o("willow", "ω", "core:obstacle-willow-tree");
  o("log", "L", "core:obstacle-fallen-log");
  o("roots", "r", "core:obstacle-root-cluster");
  o("mushroom", "m", "core:obstacle-giant-mushroom");
  o("hedge", "h", "core:obstacle-hedge-block");
  o("thicket", "u", "core:obstacle-thorn-thicket");
  o("stoneRock", "e", "core:obstacle-standing-stone");
  o("bookshelf", "k", "core:obstacle-bookshelf");
  o("cupboard", "U", "core:obstacle-cupboard");
  o("longTable", "N", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-book" }] });
  o("crates", "Z", "core:obstacle-crate-stack");
  o("armor", "j", "core:obstacle-armor-stand");
  o("bell", "J", "core:obstacle-temple-bell");
  o("lily", "&", "core:obstacle-giant-lily");

  const d = (name, ch, asset) => c.decoration(name, ch, asset);
  d("candle", "c", "core:decor-candle");
  d("candles", "C", "core:decor-candle-cluster");
  d("graveCandle", "g", "core:decor-grave-candle");
  d("wisp", "W", "core:decor-ghost-wisp");
  d("moonSymbol", "M", "core:decor-moon-symbol");
  d("sunSymbol", "S", "core:decor-sun-symbol");
  d("constellation", "N", "core:decor-constellation-mark");
  d("starMap", "m", "core:decor-star-map");
  d("stardust", "d", "core:decor-stardust");
  d("floatingRune", "F", "core:decor-floating-rune");
  d("manaSpark", "k", "core:decor-mana-spark");
  d("magicCircle", "O", "core:decor-magic-circle");
  d("floorRune", "R", "core:decor-floor-rune");
  d("rune", "r", "core:decor-rune-glyph");
  d("rubble", "b", "core:decor-rubble");
  d("cracked", "x", "core:decor-cracked-plaster");
  d("torn", "t", "core:decor-torn-drape");
  d("cobweb", "w", "core:decor-cobweb");
  d("skull", "s", "core:decor-skull");
  d("bonePile", "B", "core:decor-bone-pile");
  d("scratch", "z", "core:decor-scratch-marks");
  d("chains", "Z", "core:decor-broken-chains");
  d("ivy", "i", "core:decor-ivy-sprig");
  d("vine", "v", "core:decor-vine-runner");
  d("hangVine", "H", "core:decor-hanging-vine");
  d("mossPatch", "p", "core:decor-moss-patch");
  d("fern", "n", "core:decor-fern");
  d("lichen", "l", "core:decor-lichen-patch");
  d("tall", "1", "core:decor-tall-grass");
  d("tuft", "2", "core:decor-grass-tuft");
  d("litter", "3", "core:decor-leaf-litter");
  d("mushroomS", "4", "core:decor-small-mushroom");
  d("wild", "5", "core:decor-wildflower-cluster");
  d("lilac", "6", "core:decor-clover-patch");
  d("waterLily", "7", "core:decor-water-lily");
  d("lotus", "8", "core:decor-lotus");
  d("lilyPad", "9", "core:decor-lily-pad");
  d("reed", "0", "core:decor-reed-clump");
  d("cattail", "!", "core:decor-cattail");
  d("banner", "β", "core:decor-banner");
  d("tapestry", "T", "core:decor-tapestry");
  d("crest", "@", "core:decor-crest-plaque");
  d("incense", "#", "core:decor-incense-burner");
  d("offering", "$", "core:decor-offering-tray");
  d("prayer", "%", "core:decor-prayer-paper");
  d("ritualBowl", "^", "core:decor-ritual-bowl");
  d("knot", "&", "core:decor-knot-charm");
  d("feather", "*", "core:decor-feather-scatter");
  d("book", "K", "core:decor-book");
  d("bookStack", "(", "core:decor-book-stack");
  d("scroll", ")", "core:decor-scroll");
  d("rug", "-", "core:decor-rug");
  d("brazier", "=", "core:decor-brazier-flame");
  d("pebbles", "+", "core:decor-pebble-cluster");
  d("sapling", "a", "core:decor-sapling");
  d("flower", "f", "core:decor-flower");
  d("daisy", "D", "core:decor-daisy");
  d("bramble", "q", "core:decor-bramble-sprig");
  d("ectoplasm", "e", "core:decor-ectoplasm");
  d("ratHole", "h", "core:decor-rat-hole");
  d("eye", "E", "core:decor-eye-symbol");
  d("moonShard", "y", "core:decor-prism-shard");
  d("spellTrail", "u", "core:decor-spell-trail");
  d("portalSparks", "P", "core:decor-portal-sparks");
  d("aurora", "A", "core:decor-aurora-ribbon");
  d("fairyRing", "G", "core:decor-fairy-ring");
  d("cloud", "L", "core:decor-cloud-wisp");

  // ================================================================ terrain
  const AX = 25;
  c.fillAll("forest");
  const foliage = (x, y) => (c.noise(x + 50, y + 3, 3, 2) > 0.5 ? "thickFoliage" : "forest");
  const yardScore = (x, y) => {
    const dx = (x + 0.5 - 25) / 24.5, dy = (y + 0.5 - 44) / 18.5;
    return dx ** 4 + dy ** 4 + (c.noise(x, y, 6, 2) - 0.5) * 0.4;
  };
  const inYard = (x, y) => y >= 28 && yardScore(x, y) < 0.95;

  // Churchyard ground: moss, grass, dirt and leaf mould blended with noise.
  c.paint((x, y) => y >= 28 && y <= 60 && yardScore(x, y) < 0.95, (x, y) => {
    const n = c.noise(x + 20, y, 4.5, 2);
    return n > 0.7 ? "moss" : n > 0.52 ? "forestFloor" : n > 0.3 ? "grass" : "moss";
  });

  // Building: nave box, transept box and the apse.
  c.rect(13, 12, 37, 49, "wall");
  c.rect(3, 18, 47, 28, "wall");
  c.paint((x, y) => y <= 13 && (x + 0.5 - AX) ** 2 + (y + 0.5 - 13.5) ** 2 <= 11.6 ** 2, "wall");
  // Interiors.
  c.rect(14, 14, 36, 47, "nave");
  c.rect(4, 19, 46, 27, "nave");
  c.paint((x, y) => y <= 13 && (x + 0.5 - AX) ** 2 + (y + 0.5 - 13.5) ** 2 <= 9.8 ** 2, "dais");
  c.paint((x, y) => y <= 13 && (x + 0.5 - AX) ** 2 + (y + 0.5 - 13.5) ** 2 <= 4.6 ** 2, "daisTop");
  // Nave floor: two alternating stones, aisles in grid-joint paving.
  c.paint((x, y) => y >= 28 && y <= 47 && x >= 14 && x <= 36, (x, y) => ((x >= 20 && x <= 30) ? (c.noise(x, y, 2.4, 1) > 0.62 ? "nave2" : "nave") : "aisle"));
  c.paint((x, y) => y >= 14 && y <= 18 && x >= 20 && x <= 30, (x, y) => (c.noise(x + 9, y, 2.4, 1) > 0.6 ? "nave2" : "nave"));
  // Processional path (moon-silver granite) from the portal to the dais.
  c.rect(23, 14, 27, 47, "path");
  c.rect(23, 48, 27, 49, "path");
  c.paint((x, y) => y >= 10 && y <= 13 && x >= 23 && x <= 27 && (x + 0.5 - AX) ** 2 + (y + 0.5 - 13.5) ** 2 > 4.6 ** 2, "path");
  // Choir partition walls make a west sacristy and an east treasury.
  c.rect(19, 14, 19, 18, "wall");
  c.rect(31, 14, 31, 18, "wall");
  c.rect(14, 18, 19, 18, "wall");
  c.rect(31, 18, 36, 18, "wall");
  c.rect(19, 15, 19, 16, "nave");
  c.rect(31, 15, 31, 16, "nave");
  c.rect(14, 14, 18, 17, "chapel");
  c.rect(32, 14, 36, 17, "chapel");
  // Crossing: moon medallion rings.
  const MED = [AX + 0.5, 23.5];
  c.disc(MED[0], MED[1], 4.4, "ring");
  c.disc(MED[0], MED[1], 3.0, "ringCore");
  c.disc(MED[0], MED[1], 1.6, "path");
  c.rect(23, 19, 27, 27, "path");
  c.disc(MED[0], MED[1], 4.4, (x, y) => (Math.hypot(x + 0.5 - MED[0], y + 0.5 - MED[1]) > 3.0 && Math.hypot(x + 0.5 - MED[0], y + 0.5 - MED[1]) <= 4.4 ? "ring" : null));
  c.disc(MED[0], MED[1], 3.0, "ringCore");
  c.disc(MED[0], MED[1], 1.6, "path");
  // West arm: the tomb of the moon saint on a dark dais.
  c.rect(4, 19, 12, 27, "chapel");
  c.rect(4, 20, 8, 26, "dark");
  c.rect(5, 21, 7, 25, "moonAsh");
  // East arm: flooded into a mirror of the moon, with a silver causeway.
  c.rect(33, 19, 46, 27, "nave");
  c.ellipse(40.5, 23.5, 7.3, 4.6, "shallow");
  c.ellipse(41.5, 22.6, 3.3, 1.7, "deep");
  c.ellipse(37.8, 25.6, 1.8, 1.1, "deep");
  c.ellipse(43.5, 25.4, 1.6, 1.1, "deep");
  c.stroke([[31, 23.5], [45, 23.5]], 1.2, "causeway");
  c.paint((x, y) => x >= 33 && x <= 46 && y >= 19 && y <= 27 && c.get(x, y) === c.tok("nave"), (x, y) => (c.noise(x, y, 2.4, 1) > 0.55 ? "nave2" : "bank"));
  c.rect(23, 19, 27, 27, "path");
  c.disc(MED[0], MED[1], 4.4, (x, y) => (Math.hypot(x + 0.5 - MED[0], y + 0.5 - MED[1]) > 3.0 ? "ring" : null));
  c.disc(MED[0], MED[1], 3.0, "ringCore");
  c.disc(MED[0], MED[1], 1.6, "path");

  // Facade, portals, towers.
  c.rect(22, 48, 28, 49, "path");
  c.rect(7, 44, 13, 51, "towerWall");
  c.rect(37, 44, 43, 51, "ruin");
  c.paint((x, y) => x >= 38 && x <= 42 && y >= 45 && y <= 50 && c.noise(x + 5, y, 2.2, 1) > 0.34, (x, y) => (c.noise(x, y, 2, 1) > 0.55 ? "moss" : "nave2"));
  c.rect(38, 46, 42, 47, "moss");
  // The roof fell over the east nave: stone gives way to moss, grass and dirt.
  const COLL = [33.5, 35.5];
  const collapse = (x, y) => Math.hypot((x + 0.5 - COLL[0]) / 1.1, y + 0.5 - COLL[1]) < 8.4 + (c.noise(x, y, 3, 2) - 0.5) * 3.2;
  c.paint((x, y) => x >= 20 && x <= 36 && y >= 29 && y <= 44 && collapse(x, y) && !(x >= 23 && x <= 27), (x, y) => {
    const n = c.noise(x + 60, y, 3, 2);
    return n > 0.68 ? "dirt" : n > 0.4 ? "moss" : n > 0.2 ? "grass" : "forestFloor";
  });
  // The east wall is breached onto the cloister garden; ragged ruin walls frame the breach.
  c.rect(37, 31, 37, 39, "moss");
  c.paint((x, y) => x === 37 && y >= 29 && y <= 41 && c.get(x, y) === c.tok("wall") && Math.abs(y - 35) <= 5, "ruin");
  c.paint((x, y) => (x === 36 || x === 38) && y >= 32 && y <= 38 && c.noise(x, y, 2, 1) > 0.5, "moss");
  c.paint((x, y) => x === 37 && y >= 28 && y <= 42 && Math.abs(y - 35) >= 5 && Math.abs(y - 35) <= 7, "ruin");
  // West door from the west aisle to the churchyard.
  c.rect(13, 39, 13, 40, "nave");

  // East cloister garden and west churchyard.
  c.rect(38, 29, 48, 43, "moss");
  c.paint((x, y) => x >= 38 && x <= 48 && y >= 29 && y <= 43, (x, y) => (c.noise(x + 30, y, 3.4, 2) > 0.58 ? "grass" : c.noise(x, y + 10, 3, 1) > 0.7 ? "dirt" : "moss"));
  c.rect(38, 28, 48, 28, "wall");
  c.stroke([[38, 36], [43, 36], [43, 30]], 0.9, "cobble");
  c.stroke([[43, 36], [43, 43]], 0.9, "cobble");
  c.stroke([[38, 36], [48, 36]], 0.9, "cobble");
  c.disc(43.5, 36.5, 2.1, "cobble");
  // Ruined cloister wall around the garden.
  c.rect(49, 29, 49, 43, "ruin");
  c.paint((x, y) => x >= 38 && x <= 49 && y === 44 && c.noise(x, y, 2.4, 1) > 0.3, "ruin");
  c.paint((x, y) => x === 49 && y >= 29 && y <= 43 && c.noise(x, y + 3, 2, 1) > 0.78, "moss");

  // Forecourt: a cobbled processional way between two moon pools.
  c.stroke(curve([[25, 49.5], [24.6, 53], [25.4, 57], [25, 60.5]], 8), 2.3, "cobble", { jitter: 0.15, seed: 61 });
  c.rect(22, 50, 28, 52, "cobble");
  c.ellipse(13.2, 56.3, 5.4, 2.8, (x, y) => (c.noise(x, y, 2.2, 1) > 0.72 ? "bank" : "shallow"));
  c.ellipse(36.8, 56.3, 5.4, 2.8, (x, y) => (c.noise(x + 4, y, 2.2, 1) > 0.72 ? "bank" : "shallow"));
  c.ellipse(13.2, 56.3, 3.4, 1.5, "deep");
  c.ellipse(36.8, 56.3, 3.4, 1.5, "deep");
  // The broken lych-gate wall.
  c.paint((x, y) => y === 60 && x >= 3 && x <= 47 && !(x >= 22 && x <= 28), (x, y) => (c.noise(x, y, 2.2, 1) > 0.25 ? "ruin" : "moss"));
  c.rect(22, 60, 28, 60, "cobble");

  // Frame the map.
  c.paint((x, y) => !inYard(x, y) && y >= 28 && c.isFloorAt(x, y) && (x < 3 || x > 47 || y > 60), foliage);
  c.paint((x, y) => Math.min(x, W - 1 - x, y, H - 1 - y) <= 1 + Math.floor(c.noise(x, y, 4, 2) * 2.4), foliage);
  c.seal("forest");
  // Re-assert the building where the frame might have touched it.
  c.rect(22, 60, 28, 60, "cobble");

  // ---------------------------------------------------------------- reserve
  const routes = {
    processional: [[25, 60], [25, 10]],
    westAisle: [[25, 60], [25, 46], [16, 46], [16, 23], [7, 23]],
    causeway: [[25, 23], [45, 23]]
  };
  for (const waypoints of Object.values(routes)) c.reservePath(waypoints, 0);
  c.reserveRect(24, 10, 26, 60);
  c.reserveRect(23, 46, 27, 47);
  c.reserveRect(16, 23, 16, 46);
  c.reserveRect(8, 22, 16, 24);
  c.reserveRect(26, 22, 46, 24);
  c.reserveRect(19, 15, 19, 16);
  c.reserveRect(31, 15, 31, 16);
  c.reserveRect(37, 33, 38, 37);
  c.reserveRect(13, 39, 13, 40);
  c.reserveRect(12, 39, 12, 40);


  // ================================================================ objects
  // Sanctuary: the reliquary gate, altar and the guards of the dais.
  c.putAll([
    ["moonGate", 24, 4], ["altar", 25, 8], ["knight", 21, 8], ["knight", 29, 8], ["guardian", 19, 11], ["guardian", 31, 11],
    ["gargoyle", 20, 6], ["gargoyle", 30, 6], ["lantern", 22, 11], ["lantern", 28, 11]
  ]);
  // Choir stalls and lecterns.
  c.putAll([
    ["pewBook", 21, 14], ["pewBook", 21, 15], ["pewBook", 21, 16], ["pewBook", 21, 17], ["pewBook", 29, 14], ["pewBook", 29, 15], ["pewBook", 29, 16], ["pewBook", 29, 17],
    ["pedestal", 22, 18], ["pedestal", 28, 18]
  ]);
  // West sacristy and east treasury.
  c.putAll([
    ["bookshelf", 14, 14], ["bookshelf", 15, 14], ["bookshelf", 16, 14], ["bookshelf", 17, 14], ["cupboard", 18, 14], ["longTable", 15, 16], ["armor", 14, 17], ["crates", 18, 17],
    ["crystal", 34, 15], ["pedestal", 33, 15], ["pedestal", 35, 15], ["armor", 32, 14], ["armor", 36, 14], ["coffin", 34, 17], ["lantern", 32, 17], ["lantern", 36, 17]
  ]);
  // West arm: the moon saint's tomb.
  c.putAll([
    ["sarcophagus", 6, 23], ["knight", 5, 21], ["knight", 5, 25], ["guardian", 8, 20], ["guardian", 8, 26], ["pewBook", 10, 21], ["pewBook", 10, 25], ["pewBook", 12, 21], ["pewBook", 12, 25],
    ["lantern", 11, 20], ["lantern", 4, 19]
  ]);
  // East arm: astral monuments standing in the moon mirror.
  for (const [name, x, y] of [["globe", 42, 20], ["astrolabe", 42, 26], ["prism", 38, 20], ["prism", 38, 26], ["constellation", 46, 20], ["constellation", 46, 26], ["monolith", 35, 20], ["obelisk", 35, 26], ["fountain", 45, 21]]) c.put(name, x, y);
  c.put("lily", 34, 25); c.put("lily", 40, 19);
  // Nave: arcades, pews, fallen stone and the tree that grew through the roof.
  for (const y of [30, 34, 38, 42]) c.put("column", 19, y, { strict: true });
  c.putAll([["column", 31, 30], ["ruinedColumn", 31, 34], ["columnMoss", 31, 38], ["column", 31, 42]]);
  for (const y of [31, 33, 35, 37, 39, 41, 43, 45]) {
    if (y !== 45) for (const x of [20, 21, 22]) c.put((x + y) % 3 === 0 ? "pewBook" : "pew", x, y, { strict: true });
    for (const x of [28, 29, 30]) {
      const name = y <= 31 ? "pew" : y <= 33 ? "pewMoss" : y <= 39 ? (((x + y) % 2) ? "pewBroken" : null) : y <= 41 ? "pewMoss" : "pew";
      if (name && !collapse(x, y)) c.put(name, x, y);
      else if (name && (x + y) % 3 === 0) c.put(name, x, y);
    }
  }
  c.putAll([["tree", 33, 34], ["conifer", 34, 40], ["ruinedColumn", 28, 36], ["ruinedColumn", 34, 37]]);
  c.put("log", 29, 38); c.put("roots", 32, 33); c.put("mushroom", 29, 41); c.put("thicket", 35, 43); c.put("treeDead", 35, 30);
  c.putAll([["knight", 14, 31], ["knight", 14, 37], ["knight", 14, 43], ["gargoyle", 18, 29]]);
  c.putAll([["guardian", 21, 47], ["guardian", 29, 47], ["lantern", 20, 47], ["lantern", 30, 47]]);
  c.put("treeDead", 39, 46); c.put("ruinedColumn", 42, 49); c.put("ruinedColumn", 38, 50);
  // Cloister garden.
  c.putAll([["well", 43, 36], ["pew", 41, 34], ["pew", 45, 34], ["pew", 41, 38], ["pew", 45, 38]]);
  c.put("willow", 45, 40); c.put("willow", 40, 30); c.put("monument", 47, 32); c.put("monument", 47, 41);
  // Forecourt: the broken lych-gate, lanterns and the pools.
  c.putAll([["brokenArch", 22, 60], ["brokenArch", 28, 60], ["lantern", 21, 56], ["lantern", 29, 56], ["lantern", 21, 52], ["lantern", 29, 52]]);
  c.put("conifer", 16, 52); c.put("conifer", 33, 52);
  for (const [x, y] of [[8, 55], [31, 55], [10, 57], [35, 57]]) c.put("lily", x, y);
  // Churchyard: leaning graves, trees and thorns, scattered where nothing blocks a way.
  const yardFloor = x => [c.tok("moss"), c.tok("grass"), c.tok("forestFloor"), c.tok("dirt")].includes(x);
  const westYard = (x, y) => x >= 3 && x <= 12 && y >= 29 && y <= 43;
  const southYard = (x, y) => y >= 50 && y <= 58 && !(x >= 19 && x <= 31);
  const eastYard = (x, y) => x >= 38 && x <= 48 && y >= 29 && y <= 43;
  const anyYard = (x, y) => westYard(x, y) || southYard(x, y) || eastYard(x, y) || (x >= 44 && y >= 44 && y <= 52);
  c.scatter(["grave", "graveMoss", "graveBroken", "grave", "monument"], { region: (x, y) => anyYard(x, y) && !eastYard(x, y), count: 32, spacing: 2.5, allowOn: yardFloor, weights: [4, 3, 2, 3, 1] });
  c.scatter(["graveMoss", "grave", "graveBroken"], { region: eastYard, count: 9, spacing: 2.6, allowOn: yardFloor });
  c.scatter(["conifer", "tree", "treeDead"], { region: (x, y) => anyYard(x, y), count: 16, spacing: 3.6, allowOn: yardFloor, weights: [4, 2, 2] });
  c.scatter(["thicket", "roots", "mushroom", "stoneRock"], { region: (x, y) => anyYard(x, y), count: 14, spacing: 2.8, allowOn: yardFloor, weights: [2, 2, 1, 2] });
  c.scatter(["willow"], { region: (x, y) => westYard(x, y), count: 2, spacing: 5, allowOn: yardFloor });
  c.put("well", 8, 36);
  c.scatter(["treeDead", "tree", "conifer"], { region: (x, y) => (x <= 6 || x >= 46) && y >= 29 && y <= 58, count: 8, spacing: 3.2, allowOn: yardFloor });

  // ---------------------------------------------------------------- repair
  const repair = c.ensureConnected((x, y) => (c.get(x, y) === c.tok("moss") || c.get(x, y) === c.tok("grass") ? "thickFoliage" : "ruin"));

  // ================================================================ decoration
  const onFloor = (...names) => surface => names.map(n => c.tok(n)).includes(surface);
  // Sanctuary: candles, offerings and drifting light around the gate.
  c.decoAll([
    ["candles", 23, 9], ["candles", 27, 9], ["offering", 24, 9], ["offering", 26, 9], ["incense", 22, 8], ["incense", 28, 8], ["brazier", 22, 10], ["brazier", 28, 10],
    ["moonSymbol", 25, 10], ["moonSymbol", 25, 7], ["candle", 23, 7], ["candle", 27, 7], ["rug", 24, 10], ["rug", 26, 10],
    ["manaSpark", 23, 6], ["manaSpark", 27, 6], ["stardust", 25, 7], ["floatingRune", 24, 7], ["floatingRune", 26, 7], ["moonShard", 22, 5], ["moonShard", 28, 5],
    ["banner", 21, 12], ["banner", 29, 12], ["crest", 20, 12], ["crest", 30, 12], ["candle", 19, 9], ["candle", 31, 9], ["feather", 22, 6], ["cracked", 27, 5]
  ]);
  // Processional path: the moon's phases lead from the portal to the altar.
  for (const y of [44, 40, 36, 32, 28, 16, 12]) c.deco("moonSymbol", AX, y);
  c.decoAll([["sunSymbol", 25, 26]]);
  // Choir and lecterns.
  c.decoAll([["candle", 22, 14], ["candle", 28, 14], ["candle", 22, 17], ["candle", 28, 17], ["bookStack", 22, 18], ["scroll", 28, 18], ["book", 20, 15], ["book", 30, 16], ["prayer", 20, 17], ["tapestry", 20, 14], ["tapestry", 30, 14]]);
  // Sacristy and treasury.
  c.decoAll([["bookStack", 17, 17], ["scroll", 16, 17], ["candle", 17, 15], ["book", 15, 15], ["cobweb", 18, 15], ["ratHole", 14, 16], ["candles", 34, 16], ["moonShard", 33, 16], ["moonShard", 35, 16], ["stardust", 34, 14], ["cobweb", 36, 15], ["scroll", 33, 17]]);
  // Crossing medallion.
  c.deco("moonSymbol", 25, 23, { force: true });
  for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0], [3, -3], [3, 3], [-3, 3], [-3, -3]]) c.deco("constellation", 25 + dx, 23 + dy);
  c.decoAll([["starMap", 22, 20], ["candle", 21, 19], ["candle", 29, 19], ["candle", 21, 27], ["candle", 29, 27], ["stardust", 24, 21], ["stardust", 26, 25]]);
  // West arm: the tomb of the moon saint.
  c.decoAll([
    ["graveCandle", 5, 22], ["graveCandle", 5, 24], ["graveCandle", 7, 21], ["graveCandle", 7, 25], ["candles", 6, 21], ["candles", 6, 25], ["incense", 7, 23], ["offering", 7, 22], ["offering", 7, 24],
    ["prayer", 9, 22], ["prayer", 9, 24], ["knot", 8, 22], ["knot", 8, 24], ["banner", 4, 21], ["banner", 4, 25], ["cobweb", 4, 20], ["cobweb", 4, 26], ["candle", 10, 22], ["candle", 10, 24], ["rug", 9, 23], ["rug", 10, 23], ["rug", 11, 23]
  ]);
  // East arm: lilies, runes and drifting sparks over the moon mirror.
  const eastWater = (x, y) => x >= 33 && x <= 46 && y >= 19 && y <= 27;
  c.scatterDeco(["lilyPad", "waterLily", "lotus", "lilyPad"], { region: eastWater, count: 22, spacing: 1.8, allowOn: onFloor("shallow") });
  c.scatterDeco(["reed", "cattail"], { region: (x, y) => eastWater(x, y) && (y === 19 || y === 27 || x >= 45), count: 9, spacing: 1.8, allowOn: onFloor("bank", "shallow", "nave2") });
  c.scatterDeco(["floatingRune", "manaSpark", "stardust", "spellTrail", "constellation", "moonShard"], { region: eastWater, count: 18, spacing: 1.7, allowOn: onFloor("shallow", "causeway", "bank", "nave2") });
  for (const x of [34, 37, 40, 43]) c.deco("constellation", x, 23);
  c.decoAll([["floorRune", 45, 23], ["magicCircle", 44, 23]]);
  // Nave: moon on the path, rubble and cobwebs; ivy and vines on the fallen side.
  c.scatterDeco(["rubble", "cracked", "cobweb", "torn"], { region: (x, y) => x >= 14 && x <= 36 && y >= 29 && y <= 47 && !(x >= 23 && x <= 27), count: 36, spacing: 1.8, allowOn: onFloor("nave", "nave2", "aisle", "moss", "dirt", "grass") });
  c.scatterDeco(["ivy", "vine", "hangVine", "fern", "tall", "wild", "litter", "mushroomS", "bramble", "tuft", "sapling"], { region: (x, y) => collapse(x, y) && x >= 20 && x <= 36 && y >= 28 && y <= 45 && !(x >= 23 && x <= 27), count: 60, spacing: 1.35, allowOn: onFloor("moss", "grass", "dirt", "forestFloor", "nave", "nave2", "aisle") });
  c.scatterDeco(["ivy", "ivy", "vine"], { region: (x, y) => x >= 14 && x <= 18 && y >= 29 && y <= 47, count: 10, spacing: 2, allowOn: onFloor("aisle") });
  c.decoAll([["candles", 17, 33], ["candles", 17, 41], ["candle", 33, 44], ["tapestry", 14, 33], ["tapestry", 14, 39], ["torn", 36, 31], ["torn", 36, 43], ["bonePile", 15, 45], ["skull", 16, 44], ["chains", 18, 36], ["scratch", 15, 40]]);
  // Facade and the ruined tower.
  c.decoAll([["candle", 22, 47], ["candle", 28, 47], ["banner", 21, 46], ["banner", 29, 46], ["incense", 23, 45], ["incense", 27, 45], ["prayer", 24, 44], ["prayer", 26, 44]]);
  c.scatterDeco(["rubble", "ivy", "fern", "tall", "mushroomS", "litter"], { region: (x, y) => x >= 38 && x <= 42 && y >= 45 && y <= 50, count: 12, spacing: 1.2, allowOn: onFloor("moss", "nave2") });
  // Cloister garden.
  c.scatterDeco(["wild", "daisy", "flower", "fern", "ivy", "tall", "tuft", "mushroomS", "litter"], { region: (x, y) => x >= 38 && x <= 48 && y >= 29 && y <= 43, count: 78, spacing: 1.2, allowOn: onFloor("moss", "grass", "dirt") });
  c.decoAll([["graveCandle", 42, 36], ["graveCandle", 44, 36], ["graveCandle", 43, 35], ["graveCandle", 43, 37], ["candles", 41, 35]]);
  // Forecourt, pools and churchyard.
  const poolDistance = (x, y, cx) => Math.hypot((x + 0.5 - cx) / 5.4, (y + 0.5 - 56.3) / 2.8);
  for (const cx of [13.2, 36.8]) {
    c.scatterDeco(["reed", "cattail", "reed", "lilyPad", "lotus", "waterLily"], { region: (x, y) => poolDistance(x, y, cx) < 1.15, count: 14, spacing: 1.5, allowOn: onFloor("bank", "shallow", "moss") });
  }
  c.scatterDeco(["wisp", "wisp", "ectoplasm", "graveCandle", "feather"], { region: (x, y) => y >= 29 && y <= 58 && !(x >= 21 && x <= 29), count: 26, spacing: 3, allowOn: onFloor("moss", "grass", "forestFloor", "dirt") });
  c.scatterDeco(["tall", "fern", "wild", "mushroomS", "litter", "bramble", "tuft", "pebbles", "fern"], { region: (x, y) => y >= 29 && y <= 59 && !(x >= 21 && x <= 29 && y >= 50), count: 110, spacing: 1.4, allowOn: onFloor("moss", "grass", "forestFloor", "dirt") });
  c.scatterDeco(["pebbles", "litter", "moonShard"], { region: (x, y) => y >= 50 && x >= 21 && x <= 29, count: 8, spacing: 2.4, allowOn: onFloor("cobble") });

  // ================================================================ lights
  const moon = "#cdd9ff", blue = "#a9c2ff", candle = "#ffc98a", ghost = "#b8e8ff";
  c.light(25, 6.5, 7, moon, 0.95);
  c.light(25, 10.5, 2.4, candle, 0.6, { flicker: 0.1 });
  c.light(22.8, 9.5, 2, candle, 0.5, { flicker: 0.1 });
  c.light(27.2, 9.5, 2, candle, 0.5, { flicker: 0.1 });
  c.light(25, 23.5, 6.5, moon, 0.8);
  c.light(22, 15.5, 3.2, candle, 0.34, { flicker: 0.06 });
  c.light(28, 15.5, 3.2, candle, 0.34, { flicker: 0.06 });
  c.light(16.5, 15.5, 3, candle, 0.4, { flicker: 0.07 });
  c.light(34, 15.5, 3, "#9fd0ff", 0.55);
  // moon shafts through the fallen roof
  for (const [x, y, r, i] of [[33.5, 35, 6.5, 0.85], [29.5, 41, 4, 0.6], [22, 31, 3.6, 0.5], [17, 45, 3.2, 0.45], [35.5, 31, 3, 0.5]]) c.light(x, y, r, moon, i);
  c.light(25, 38, 4, "#b9caff", 0.28);
  c.light(25, 31, 4, "#b9caff", 0.25);
  c.light(25, 45, 4, moon, 0.3);
  // west tomb: warm candles
  c.light(6, 23.5, 4.2, candle, 0.6, { flicker: 0.1 });
  c.light(10, 23, 3, candle, 0.3, { flicker: 0.06 });
  // east arm: the moon mirror
  c.light(40.5, 23.5, 6.5, "#9fd0ff", 0.65);
  c.light(36, 23, 3.5, blue, 0.4);
  c.light(45, 23, 3, "#cfe4ff", 0.5);
  c.light(33, 23.5, 3, moon, 0.35);
  // facade and forecourt
  c.light(25, 47.5, 4.5, moon, 0.45);
  c.light(13.2, 56.3, 5.2, "#a9c2ff", 0.55);
  c.light(36.8, 56.3, 5.2, "#a9c2ff", 0.55);
  for (const [x, y] of [[21.5, 52.5], [29.5, 52.5], [21.5, 56.5], [29.5, 56.5]]) c.light(x, y, 2.6, "#ffd59a", 0.42, { flicker: 0.07 });
  c.light(25, 58.5, 5, moon, 0.45);
  // cloister, churchyard and the ruined tower
  c.light(43.5, 36, 6.5, moon, 0.62);
  c.light(41, 32, 3.4, ghost, 0.3, { flicker: 0.1 });
  c.light(40.5, 47, 3.8, moon, 0.55);
  for (const [x, y] of [[8, 33], [6, 40], [10, 50], [4, 47], [45, 50], [47, 44], [16, 54], [34, 54], [7, 56], [44, 56], [9, 38]]) c.light(x, y, 1.9, ghost, 0.32, { flicker: 0.12 });
  c.light(8, 36, 3.6, blue, 0.34);
  c.light(8, 52, 4, moon, 0.35);
  c.light(44, 52, 4, moon, 0.35);

  const scene = {
    id: "fm26-06-moonlight",
    name: "月光大聖堂 — 月光",
    description: "Night. Cold moonlight pours through the fallen roof, the apse and the flooded east transept; warm candles burn only at the altar and the tomb; ghost lights drift over the churchyard.",
    coreStyle: {
      theme: "core:scene-celestial-sky",
      decorationDensity: 0,
      palette: { base: "#2a3046", secondary: "#4a5470", line: "#cfd8ff", accent: "#a8c4ff", emissive: "#dfe8ff", outline: "#141826", body: "#c8d0e0", surface: "#e8ecf4", trim: "#6a7690", metal: "#9aa6c0", fabric: "#e4e6f0", detail: "#8fa0c8", light: "#e8f0ff", leaf: "#4a7a6a", stem: "#3a5a4a" }
    },
    lighting: { ambientColor: "#141c38", ambientIntensity: 0.5 },
    fog: { mode: "low-ground", color: "#7f96d6", opacity: 0.13, speed: 0.02, scale: 1.2 },
    colorGrading: [{ type: "color-tint", color: "#7d9cff", strength: 0.12 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.38 }]
  };

  const near = (x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };
  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "asymmetry", "reveal", "landmark-chain"],
    densityClass: "sparse-monumental",
    themeStatement: "半ば自然に還った夜の大聖堂。墓地と二つの月の池の先、崩れた東塔の傍らの正面から、月銀の舗石が北の祭壇まで一本の軸線を引く。軸線の終点は今も聖なる月の聖櫃門で、東の天井が落ちた身廊には月光の柱が立ち、木々が育ち、東袖廊は月を映す水に沈んでいる。",
    primaryLandmark: { description: "後陣の月の聖櫃門（3×3）と祭壇。軸線の終点で最も強い月光と祭壇の暖色を受ける", cells: [[24, 4], [25, 8]], viewOnly: false },
    anchors: {
      entry: { x: 25, y: 60, passableRequired: true, note: "崩れた墓地門の軸線上" },
      primaryLandmarkAccess: { x: 25, y: 10, passableRequired: true, note: "祭壇の前、後陣の段上" },
      exit: null,
      secondaryLandmarks: [
        { id: "crossing", x: 25, y: 23, note: "交差部の月輪の床紋（頭上の光窓）" },
        { id: "saintTomb", x: 7, y: 23, note: "西袖廊の月の聖者の墓の前" },
        { id: "astralChapel", x: 45, y: 23, note: "東袖廊、月を映す水の中の天球の礼拝堂" },
        { id: "sacristy", ...near(17, 16), note: "西の聖具室" },
        { id: "treasury", ...near(34, 16), note: "東の宝物庫（月晶）" },
        { id: "fallenNave", ...near(33, 37), note: "屋根の落ちた東の身廊、月光の柱の下" },
        { id: "cloister", ...near(41, 36), note: "東の回廊庭園、井戸の傍ら" },
        { id: "moonPool", ...near(13, 53), note: "前庭の月の池のほとり" },
        { id: "westYard", ...near(9, 33), note: "西の墓地" }
      ],
      activityZones: [{ id: "choir", ...near(25, 16) }],
      quietZones: [{ id: "westAisle", ...near(16, 35) }, { id: "cloisterGarden", ...near(44, 32) }, { id: "churchyard", ...near(6, 31) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "crossing"], ["crossing", "saintTomb"], ["crossing", "astralChapel"], ["entry", "sacristy"], ["entry", "treasury"],
      ["entry", "fallenNave"], ["entry", "cloister"], ["entry", "moonPool"], ["entry", "westYard"], ["crossing", "choir"]
    ],
    protectedRoutes: [
      { id: "processional-axis", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.processional, minWidth: 2, purpose: "墓地門から祭壇までの行列の軸線（月銀の舗石）" },
      { id: "west-aisle", from: "entry", to: "saintTomb", waypoints: routes.westAisle, minWidth: 2, purpose: "身廊から西側廊を通って西袖廊の墓所へ" },
      { id: "moon-causeway", from: "crossing", to: "astralChapel", waypoints: routes.causeway, minWidth: 2, purpose: "交差部から月を映す水の上の石の通路を東袖廊の礼拝堂へ" }
    ],
    visualSelfQa: {
      V01_primaryLandmarkReadability: { status: "SELF_QA_PASS", note: "軸線の終点に唯一の3×3オブジェクト（月の聖櫃門）と祭壇を置き、最も強い月光（半径7、0.95）と祭壇の暖色を重ね、周囲は余白と守護像だけにする。representativeで主役として読める。" },
      V02_themeReadability: { status: "SELF_QA_PASS", note: "墓地門、月の池、双塔の正面、柱列と信徒席の身廊、交差部の月輪、袖廊の礼拝堂、聖歌隊席、後陣が揃い、大聖堂として読める。崩れた屋根と木々、水没した袖廊が「半ば自然に還った」物語を作る。" },
      V03_routeReadability: { status: "SELF_QA_PASS", note: "月銀の舗石が墓地門から祭壇まで一直線に続き、軸線上の月の位相の床紋が北へ誘う。西側廊と月の通路（石の渡り）は脇道として読める。" },
      V04_decorationSemanticCoherence: { status: "SELF_QA_PASS", note: "燭台・香炉・供物は祭壇と墓所、星図紋と月紋は交差部と軸線と東袖廊、蔦と羊歯と苔は屋根の落ちた東側、墓蝋燭と霊光は墓地に限定。意味のない花や模様を全面に撒かない。" },
      V05_density: { status: "SELF_QA_PASS", note: "西の身廊は整然とした信徒席の列、東は崩れて植生が密、墓地は疎に墓が傾く。軸線の周りには余白を残す（sparse-monumental）。" },
      V06_collisionReadability: { status: "SELF_QA_PASS", note: "遮蔽は壁、柱、信徒席、石像、墓、樹木、棘の茂み、深い水だけ。浅い水と石の渡りは歩ける。collision overlayとscreenshotに意味論ズレなし。" },
      V07_screenshotDistinctiveness: { status: "SELF_QA_PASS", note: "寒色の夜、強い軸線、屋根の落ちた東西非対称で、暖色の宿屋と夕景の駅前とは光と構図が異なる。" },
      V08_compositionIntent: { status: "SELF_QA_PASS", note: "axis（墓地門から祭壇）+ asymmetry（無事な西と崩れた東）+ reveal（前庭から身廊、交差部、後陣）+ landmark chain（交差部、墓所、月の鏡、回廊庭園）。" }
    },
    intendedEnclosures: []
  };
  return { c, repair, routes, MED, COLL, yardScore, collapse, inYard, scene, review };
}

export function shadowCathedralSource() {
  const { c, scene, review } = designCathedral();
  scene.id = "fm26-06-moonlight";
  scene.name = "Shadow闇の大聖堂 — 月光";
  return toSource(c, {
    canonicalId: "FM26-06",
    id: "fm26-06",
    name: "Shadow闇の大聖堂",
    description: "半ば自然に還った、月の夜の闇の大聖堂。墓地と二つの月の池を抜けた先で、月銀の舗石が北の月の聖櫃門まで一直線に伸びる。屋根の落ちた東の身廊には月光の柱と木々、東袖廊は月を映す水に沈み、回廊庭園には墓と柳が静かに立つ。",
    tags: ["fixed-map-200", "fm-26", "high-fantasy", "landmark", "cathedral", "shadow", "ruin", "axis", "reveal"],
    visualScene: scene.id,
    audioScene: "fantasy-shadow:audio-lunar-mausoleum",
    scene,
    review
  });
}
