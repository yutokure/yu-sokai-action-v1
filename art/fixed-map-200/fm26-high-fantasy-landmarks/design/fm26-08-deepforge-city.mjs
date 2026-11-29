// FM26-08 Deepforge地下鍛冶都市 — a forge city packed into a cavern round one great furnace.
//
// Spatial grammar: layered + fragmented + hub. A sunken plaza holds the Great Furnace Heart (a
// 3x3 reactor core recoloured molten) with boilers, cranes and furnaces round it; four
// four-wide avenues climb its stair-gaps out to the Gate Terrace (south, arrival), the
// Spiral Shaft (north), Market Row (west) and a bridge over the river of fire to the Slag
// Yard (east). The quadrants between the avenues are cut into lots by a seeded BSP: forges,
// taverns, armouries, pump houses, warehouses and homes, divided by two-wide alleys.
// The densest, loudest and most built-up map of the pack.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS, curve } from "./common.mjs";

const W = 62, H = 50, PC = [31, 25];

export function designForgeCity() {
  const s = studio({ width: W, height: H, seed: 2608 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("plazaA", "deepforge", "floor-16", hsv(1, 1.6)); s.floor("plazaB", "deepforge", "floor-18", hsv(1, 1.6)); s.floor("steel", "deepforge", "floor-17", hsv(1, 1.6)); s.floor("steelB", "deepforge", "floor-22", hsv(1, 1.6)); s.floor("hot", "deepforge", "floor-21"); s.floor("rust", "deepforge", "floor-20");
  s.floor("cinder", "deepforge", "floor-00", hsv(1, 1.6)); s.floor("cinderB", "deepforge", "floor-01", hsv(1, 1.6)); s.floor("grid", "deepforge", "floor-04"); s.floor("stripe", "deepforge", "floor-05"); s.floor("gridB", "deepforge", "floor-06", hsv(1, 1.6));
  s.floor("workA", "deepforge", "floor-12", hsv(1, 1.6)); s.floor("workB", "deepforge", "floor-13", hsv(1, 1.6)); s.floor("workC", "deepforge", "floor-14", hsv(1, 1.6)); s.floor("workD", "deepforge", "floor-15", hsv(1, 1.6)); s.floor("dark", "deepforge", "floor-07", hsv(1, 1.6)); s.floor("alley", "deepforge", "floor-09", hsv(1, 1.6)); s.floor("alleyB", "deepforge", "floor-10", hsv(1, 1.6));
  s.floor("ore", "std", "surface-rough-rock", hsv(0.5, 0.5)); s.floor("ash", "std", "surface-ash", hsv(0.8, 0.6)); s.floor("gravel", "std", "surface-gravel", hsv(0.4, 0.5)); s.floor("metal", "std", "surface-metal-floor", hsv(0.6, 0.7));
  s.wall("lava", "std", "surface-lava-as-wall", hsv(1.05, 1.05)); s.wall("cave", "std", "wall-cave-rock", hsv(0.8, 0.8)); s.wall("mine", "std", "wall-mine", hsv(0.8, 0.8)); s.wall("ore", "std", "wall-ore");
  s.wall("wDead", "deepforge", "wall-00"); s.wall("wDead2", "deepforge", "wall-01"); s.wall("wHaul", "deepforge", "wall-03"); s.wall("wCollapse", "deepforge", "wall-07"); s.wall("wFurnace", "deepforge", "wall-09"); s.wall("wFurnace2", "deepforge", "wall-10");
  s.wall("wStar", "deepforge", "wall-12"); s.wall("wStar2", "deepforge", "wall-13"); s.wall("wStar3", "deepforge", "wall-14"); s.wall("wBound", "deepforge", "wall-15"); s.wall("shaft", "std", "surface-deep-water-as-wall", tint("#101010", { hsv: { hue: 0, saturation: 0.3, value: 0.35 } }));

  const molten = { metal: "#d86a2a", secondary: "#7a3a20", panel: "#3a2a28", light: "#ffd090", warning: "#ff5a20", emissive: "#ffb050", outline: "#1a0e0a" };
  const steel = { metal: "#8a94a4", secondary: "#4a5260", panel: "#2a3038", light: "#ffd8a0", warning: "#e87a30", emissive: "#ff9a40", outline: "#12161c" };
  const iron = { body: "#4a4a52", surface: "#8a8a94", trim: "#e8782a", metal: "#aab0bc", fabric: "#7a4a30", emissive: "#ff8a3a", outline: "#14100e" };
  objs(s, [
    ["heart", "reactor-core", { appearance: palette(molten) }], ["crane", "crane-base", { appearance: palette(steel) }], ["boiler", "boiler", { appearance: palette(steel) }], ["generator", "generator", { appearance: palette(steel) }],
    ["turbine", "turbine", { appearance: palette(steel) }], ["tank", "storage-tank", { appearance: palette(steel) }], ["junction", "pipe-junction", { appearance: palette(steel) }], ["valve", "valve-station", { appearance: palette(steel) }],
    ["conveyor", "conveyor-machine", { appearance: palette(steel) }], ["press", "machine-press", { appearance: palette(steel) }], ["gears", "gear-stack", { appearance: palette(steel) }], ["engine", "clockwork-engine", { appearance: palette(iron) }],
    ["furnace", "furnace", { appearance: palette(iron) }], ["hearth", "hearth"], ["pump", "steam-pump", { appearance: palette(iron) }], ["anvil", "improvised-workbench", { appearance: palette(iron) }], ["scrap", "scrap-heap", { appearance: palette(iron) }],
    ["stall", "market-stall"], ["cart", "handcart", { appearance: palette(iron) }], ["crate", "crate-stack", { appearance: palette(iron) }], ["barrel", "barrel-stack"], ["rack", "weapon-rack"], ["armor", "armor-stand", { appearance: palette(iron) }],
    ["banquet", "banquet-table"], ["longTable", "long-table"], ["round", "round-table"], ["bench", "bench"], ["chair", "chair"], ["bed", "bed"], ["wardrobe", "wardrobe"], ["cupboard", "cupboard"], ["bookshelf", "bookshelf"], ["throne", "throne", { appearance: palette(iron) }],
    ["guardian", "guardian-statue", { appearance: palette(iron) }], ["knight", "knight-statue", { appearance: palette(iron) }], ["column", "stone-column", { appearance: palette(iron) }], ["barricade", "safety-barricade", { appearance: palette(steel) }], ["lantern", "stone-lantern", { appearance: palette(iron) }],
    ["brass", "brass-console"], ["crystal", "crystal-cluster", { appearance: palette({ body: "#ffb050", surface: "#ffe0a0", trim: "#c06020", emissive: "#ffd090" }) }], ["obsidian", "obsidian-cluster"], ["vent", "lava-vent"], ["fuel", "fuel-drum-stack"], ["pallet", "pallet-stack"], ["cargo", "cargo-crate", { appearance: palette(steel) }], ["wind", "wind-pump"]
  ]);
  decos(s, [
    ["brazier", "brazier-flame"], ["ember", "ember-fissure"], ["ash", "ash-pile"], ["steam", "steam-vent"], ["steamPuff", "steam-puff"], ["bomb", "volcanic-bomb"], ["sulfur", "sulfur-deposit"], ["pebbles", "pebble-cluster"],
    ["warning", "warning-stripe"], ["hazard", "hazard-symbol"], ["oil", "oil-stain"], ["rust", "rust-patch"], ["rivet", "rivet-line"], ["pipe", "pipe-segment"], ["valveWheel", "valve-wheel"], ["gauge", "pressure-gauge"], ["cable", "loose-cable"], ["cableBundle", "cable-bundle"],
    ["smallGear", "small-gear"], ["gearTrain", "gear-train"], ["chainHook", "chain-hook"], ["scrapParts", "scrap-parts"], ["blueprint", "blueprint"], ["smith", "smith-tools"], ["tools", "tool-set"], ["scale", "weighing-scale"], ["coin", "coin-pile"], ["chainCoil", "chain-coil"], ["rope", "rope-coil"],
    ["banner", "banner"], ["crest", "crest-plaque"], ["crossed", "crossed-weapons"], ["shield", "shield-display"], ["candle", "candle"], ["candles", "candle-cluster"], ["rug", "rug"], ["cushion", "cushion"], ["blanket", "blanket"], ["dish", "dish-set"], ["cup", "cup"], ["bottle", "bottle"], ["firewood", "firewood"], ["sack", "sack"], ["basket", "basket"], ["bucket", "bucket"], ["broom", "broom"],
    ["signboard", "signboard"], ["hangLantern", "hanging-lantern"], ["hangGoods", "hanging-goods"], ["canopy", "canopy-trim"], ["fabric", "fabric-roll"], ["pottery", "pottery-set"], ["smithTools", "smith-tools"], ["spark", "mana-spark"], ["smallCrystal", "small-crystal"], ["rubble", "rubble"], ["cracked", "cracked-plaster"], ["bone", "bone-fragments"], ["floorRune", "floor-rune"], ["hearthPot", "potted-herb"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("cave");
  c.paint((x, y) => c.noise(x + 17, y, 3, 2) > 0.5, (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "mine" : "ore"));
  const caveScore = (x, y) => (Math.abs((x + 0.5 - 31) / 28.8) ** 3.4 + Math.abs((y + 0.5 - 25) / 22.9) ** 3.4) ** (1 / 3.4) + (c.noise(x + 5, y, 5, 2) - 0.5) * 0.1;
  const inCave = (x, y) => caveScore(x, y) <= 1 && x >= 2 && x <= W - 3 && y >= 2 && y <= H - 3;
  c.paint(inCave, (x, y) => (c.noise(x, y, 2.2, 1) > 0.5 ? "cinder" : "cinderB"));
  const R = (x, y) => dist(x, y, PC[0], PC[1]);
  const D = (x, y) => Math.max(Math.abs(x + 0.5 - PC[0]), Math.abs(y + 0.5 - PC[1]));
  // Lava river in the east, crossed by three bridges.
  const RIVER = curve([[50, 1], [49, 9], [53, 16], [52.5, 24.5], [54, 32], [50, 40], [52, 49]], 10);
  c.stroke(RIVER, 1.7, "lava", { jitter: 0.5, seed: 31 });
  const riverCell = (x, y) => c.get(x, y) === c.tok("lava");
  const BRIDGES = [[47, 12, 56, 14], [47, 23, 58, 26], [47, 38, 56, 40]];
  // Avenues and the ring street.
  const avenueV = (x, y) => x >= 29 && x <= 32, avenueH = (x, y) => y >= 23 && y <= 26;
  const street = (x, y) => (avenueV(x, y) || avenueH(x, y) || (D(x, y) > 10 && D(x, y) <= 12.6)) && inCave(x, y);
  c.paint((x, y) => street(x, y) && D(x, y) > 10, (x, y) => (c.noise(x, y, 2.4, 1) > 0.62 ? "steelB" : c.noise(x + 3, y, 2.6, 1) > 0.8 ? "stripe" : "steel"));
  for (const b of BRIDGES) c.rect(...b, "steelB");
  for (const b of BRIDGES) { c.rect(b[0], b[1], b[2], b[1], "stripe"); c.rect(b[0], b[3], b[2], b[3], "stripe"); }
  // The sunken plaza: a pit with a wall ring and four stairs.
  c.paint((x, y) => D(x, y) <= 10 && R(x, y) > 8, "wStar");
  c.paint((x, y) => R(x, y) <= 8, (x, y) => (R(x, y) < 3.2 ? "hot" : R(x, y) < 5.4 ? "plazaB" : (c.noise(x, y, 2.4, 1) > 0.6 ? "plazaB" : "plazaA")));
  c.paint((x, y) => (avenueV(x, y) || avenueH(x, y)) && D(x, y) <= 10 && R(x, y) > 6.4, (x, y) => ((Math.floor(R(x, y) * 1.4) % 2) ? "steelB" : "steel"));
  c.paint((x, y) => (avenueV(x, y) || avenueH(x, y)) && R(x, y) <= 6.4 && R(x, y) > 5, (x, y) => ((Math.floor(R(x, y)) % 2) ? "plazaA" : "plazaB"));
  c.disc(PC[0], PC[1], 3.2, "hot");
  // BSP lots in the four quadrants.
  const protectedCell = (x, y) => riverCell(x, y) || BRIDGES.some(b => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1) || avenueV(x, y) || avenueH(x, y) || R(x, y) < 11.8 || !inCave(x, y) || (x >= 22 && x <= 39 && y >= 39);
  const nearRiver = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (riverCell(x + dx, y + dy)) return true; return false; };
  const LOTS = [];
  const why = l => { for (let y = l.y0 - 1; y <= l.y1 + 1; y++) for (let x = l.x0 - 1; x <= l.x1 + 1; x++) { if (riverCell(x, y)) return `river@${x},${y}`; if (avenueV(x, y) || avenueH(x, y)) return `avenue@${x},${y}`; if (R(x, y) < 11.8) return `plaza@${x},${y}`; if (!inCave(x, y)) return `cave@${x},${y}`; if (nearRiver(x, y)) return `nearRiver@${x},${y}`; } return "ok"; };
  const cellFree = (x, y, minR) => !(riverCell(x, y) || BRIDGES.some(b => x >= b[0] - 1 && x <= b[2] + 1 && y >= b[1] - 1 && y <= b[3] + 1) || avenueV(x, y) || avenueH(x, y) || D(x, y) < minR || !inCave(x, y) || (x >= 22 && x <= 39 && y >= 39));
  const fits = l => { for (let y = l.y0 - 1; y <= l.y1 + 1; y++) for (let x = l.x0 - 1; x <= l.x1 + 1; x++) { const own = x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1; if (!cellFree(x, y, own ? 13.2 : 12.7) || nearRiver(x, y)) return false; } return l.x1 - l.x0 >= 3 && l.y1 - l.y0 >= 4; };
  // Greedy seeded packing: scan the cavern, try a few footprints at every anchor, keep a
  // two-cell alley between lots. Lots never touch avenues, the ring street, the river or the gate.
  if (process.env.FM26_VERBOSE) for (const t of [{ x0: 36, y0: 14, x1: 42, y1: 19 }, { x0: 38, y0: 29, x1: 44, y1: 34 }, { x0: 38, y0: 34, x1: 44, y1: 38 }, { x0: 20, y0: 36, x1: 27, y1: 40 }]) console.warn("[fm26-08] probe", JSON.stringify(t), why(t), fits(t));
  const SIZES = [[9, 7], [8, 6], [7, 6], [6, 6], [7, 5], [6, 5], [5, 6], [5, 5], [4, 5]];
  const overlaps = (a, b) => a.x0 - 2 <= b.x1 && a.x1 + 2 >= b.x0 && a.y0 - 2 <= b.y1 && a.y1 + 2 >= b.y0;
  for (let y = 4; y <= 44; y++) for (let x = 4; x <= 50; x++) {
    const order = SIZES.map((size, i) => [c.random(), size]).sort((p, q) => p[0] - q[0]).map(row => row[1]);
    for (const [w, h] of order) {
      const leaf = { x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 };
      if (LOTS.some(l => overlaps(leaf, l)) || !fits(leaf)) continue;
      LOTS.push(leaf);
      break;
    }
  }
  // Second pass: solid tenement blocks (no interior) fill the gaps and give the streets walls.
  const BLOCKS = [];
  const BS = [[7, 5], [6, 5], [6, 4], [5, 5], [5, 4], [4, 4], [4, 5], [3, 4]];
  const touches = (a, b, gap) => a.x0 - gap <= b.x1 && a.x1 + gap >= b.x0 && a.y0 - gap <= b.y1 && a.y1 + gap >= b.y0;
  const fitsBlock = l => { for (let y = l.y0 - 1; y <= l.y1 + 1; y++) for (let x = l.x0 - 1; x <= l.x1 + 1; x++) { const own = x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1; if (!cellFree(x, y, own ? 12.8 : 12.7) || (own && nearRiver(x, y))) return false; } return true; };
  for (let y = 4; y <= 44; y++) for (let x = 4; x <= 50; x++) {
    const order = BS.map(size => [c.random(), size]).sort((p, q) => p[0] - q[0]).map(row => row[1]);
    for (const [w, h] of order) {
      const leaf = { x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 };
      if (LOTS.some(l => touches(leaf, l, 2)) || BLOCKS.some(l => touches(leaf, l, 2)) || !fitsBlock(leaf) || c.random() > 0.96) continue;
      BLOCKS.push(leaf);
      break;
    }
  }
  const buildings = LOTS;
  if (process.env.FM26_VERBOSE) console.warn(`[fm26-08] buildings ${buildings.length}: ${buildings.map(l => `${l.x0},${l.y0}-${l.x1},${l.y1}`).join(" ")}`);
  const TYPES = ["guild", "tavern", "foundry", "pump", "armory", "warehouse", "home", "workshop", "foundry", "home", "pump", "tavern", "warehouse", "armory"];
  const doorOf = l => {
    const mx = Math.floor((l.x0 + l.x1) / 2), my = Math.floor((l.y0 + l.y1) / 2);
    const sides = [{ d: "N", cell: [mx, l.y0 - 1] }, { d: "S", cell: [mx, l.y1 + 1] }, { d: "W", cell: [l.x0 - 1, my] }, { d: "E", cell: [l.x1 + 1, my] }];
    sides.sort((a, b) => R(...a.cell) - R(...b.cell));
    return sides[0].d;
  };
  const floorFor = { foundry: "workA", tavern: "workB", pump: "dark", armory: "workC", warehouse: "alleyB", home: "workD", guild: "workB", workshop: "gridB" };
  const wallFor = { foundry: "wFurnace", tavern: "wFurnace2", pump: "wStar2", armory: "wStar", warehouse: "wHaul", home: "wFurnace2", guild: "wStar3", workshop: "wStar2" };
  buildings.forEach((l, i) => {
    l.type = TYPES[i % TYPES.length];
    l.door = doorOf(l);
    c.room(l.x0, l.y0, l.x1, l.y1, floorFor[l.type], wallFor[l.type]);
    const mx = Math.floor((l.x0 + l.x1) / 2), my = Math.floor((l.y0 + l.y1) / 2);
    if (l.door === "N") { c.rect(mx, l.y0, mx + 1, l.y0, "stripe"); l.doorCells = [[mx, l.y0], [mx + 1, l.y0]]; l.lane = [mx, mx + 1, l.y0 + 1, l.y1 - 1, "v"]; }
    if (l.door === "S") { c.rect(mx, l.y1, mx + 1, l.y1, "stripe"); l.doorCells = [[mx, l.y1], [mx + 1, l.y1]]; l.lane = [mx, mx + 1, l.y0 + 1, l.y1 - 1, "v"]; }
    if (l.door === "W") { c.rect(l.x0, my, l.x0, my + 1, "stripe"); l.doorCells = [[l.x0, my], [l.x0, my + 1]]; l.lane = [l.x0 + 1, l.x1 - 1, my, my + 1, "h"]; }
    if (l.door === "E") { c.rect(l.x1, my, l.x1, my + 1, "stripe"); l.doorCells = [[l.x1, my], [l.x1, my + 1]]; l.lane = [l.x0 + 1, l.x1 - 1, my, my + 1, "h"]; }
  });
  for (const b of BLOCKS) c.rect(b.x0, b.y0, b.x1, b.y1, c.noise(b.x0, b.y0, 3, 1) > 0.5 ? "wHaul" : "wFurnace");
  // Alleys and yards: whatever cave floor is left inside the quadrants is paved.
  c.paint((x, y) => c.isFloorAt(x, y) && [c.tok("cinder"), c.tok("cinderB")].includes(c.get(x, y)) && R(x, y) > 10, (x, y) => (c.noise(x, y, 2.6, 1) > 0.6 ? "alleyB" : c.noise(x + 4, y, 2.4, 1) > 0.5 ? "alley" : "cinderB"));
  // Gate Terrace (south): towers and a steel apron.
  c.rect(24, 41, 28, 47, "wStar"); c.rect(33, 41, 37, 47, "wStar"); c.rect(25, 42, 27, 46, "wStar3"); c.rect(34, 42, 36, 46, "wStar3");
  c.rect(29, 40, 32, 47, "steelB"); c.rect(29, 41, 32, 41, "stripe");
  c.rect(20, 40, 23, 46, "steel"); c.rect(38, 40, 41, 46, "steel");
  c.paint((x, y) => y >= 40 && y <= 47 && inCave(x, y) && (x < 24 || x > 37) && x >= 17 && x <= 44 && !c.isFloorAt(x, y), "wStar2");
  // Spiral Shaft (north): a round dark pit with a walkway.
  c.disc(31, 7.5, 6.2, "metal"); c.disc(31, 7.5, 3.6, "shaft"); c.rect(29, 4, 32, 6, "wStar2"); c.rect(29, 3, 32, 4, "wStar2");
  c.rect(29, 11, 32, 22, "steel");
  c.disc(31, 7.5, 3.6, "shaft");
  c.paint((x, y) => y >= 3 && y <= 14 && Math.abs(x - 31) <= 3.4 && R(x, y) > 11 && c.get(x, y) === c.tok("cinder"), "steelB");
  // Market Row (west) and the Slag Yard (east beyond the river).
  c.rect(5, 23, 28, 26, "alleyB");
  c.paint((x, y) => x >= 55 && x <= 59 && y >= 4 && y <= 46 && inCave(x, y) && !riverCell(x, y), (x, y) => (c.noise(x, y, 2.4, 1) > 0.5 ? "ore" : c.noise(x + 5, y, 2.4, 1) > 0.5 ? "ash" : "gravel"));
  c.rect(47, 23, 58, 26, "steelB");
  c.seal("cave");

  // ---------------------------------------------------------------- reserves
  const routes = { gate: [[31, 46], [31, 28]], west: [[31, 25], [6, 25]], east: [[31, 25], [58, 25]] };
  c.reserveRect(29, 27, 32, 46); c.reserveRect(29, 11, 32, 22); c.reserveRect(5, 23, 28, 26); c.reserveRect(33, 23, 58, 26);
  c.reservePath(routes.gate, 1);
  for (const l of buildings) c.reserve([...(l.doorCells || [])].flatMap(([x, y]) => (l.door === "N" ? Array.from({ length: 3 }, (_, k) => [x, y + k]) : l.door === "S" ? Array.from({ length: 3 }, (_, k) => [x, y - k]) : l.door === "W" ? Array.from({ length: 3 }, (_, k) => [x + k, y]) : Array.from({ length: 3 }, (_, k) => [x - k, y]))));

  // ----------------------------------------------------------------- objects
  // The Great Furnace Heart and its machine court.
  c.putAll([["heart", 30, 24]]);
  soft(c, [["boiler", 28, 22], ["boiler", 33, 22], ["boiler", 28, 28], ["boiler", 33, 28], ["generator", 24, 20], ["generator", 37, 20], ["generator", 24, 29], ["generator", 37, 29], ["turbine", 26, 22], ["turbine", 35, 22], ["turbine", 26, 27], ["turbine", 35, 27]]);
  soft(c, [["crane", 26, 18], ["crane", 34, 18], ["crane", 26, 30], ["crane", 34, 30], ["furnace", 28, 19], ["furnace", 33, 19], ["furnace", 28, 31], ["furnace", 33, 31], ["junction", 24, 22], ["junction", 37, 22], ["junction", 24, 27], ["junction", 37, 27]]);
  soft(c, [["lantern", 28, 19], ["lantern", 33, 19], ["lantern", 28, 31], ["lantern", 33, 31]]);
  // Gate Terrace: guardians, barricades and the gate lamps.
  soft(c, [["guardian", 29, 43], ["guardian", 32, 43], ["knight", 29, 45], ["knight", 32, 45], ["barricade", 21, 42], ["barricade", 40, 42], ["column", 29, 41], ["column", 32, 41], ["lantern", 22, 44], ["lantern", 39, 44], ["crate", 20, 46], ["barrel", 41, 46], ["cart", 38, 44]]);
  // Spiral shaft: cranes and conveyor.
  soft(c, [["crane", 25, 6], ["crane", 36, 6], ["conveyor", 26, 10], ["conveyor", 34, 10], ["cart", 27, 4], ["cart", 35, 4], ["crate", 24, 9], ["crate", 38, 9], ["barrel", 37, 12], ["fuel", 24, 12], ["scrap", 27, 12]]);
  // Market row: stalls on both sides.
  for (const x of [6, 10, 14, 18, 22]) { c.put("stall", x, 20, { removable: true }); c.put("stall", x, 28, { removable: true }); }
  soft(c, [["crate", 8, 22], ["barrel", 12, 22], ["cart", 16, 22], ["barrel", 20, 22], ["crate", 24, 22], ["crate", 8, 27], ["barrel", 13, 27], ["cart", 18, 27], ["barrel", 23, 27], ["lantern", 27, 22], ["lantern", 27, 27]]);
  // Slag Yard.
  soft(c, [["scrap", 56, 6], ["scrap", 58, 9], ["conveyor", 56, 18], ["crane", 57, 15], ["scrap", 58, 20], ["fuel", 57, 21], ["pallet", 56, 28], ["cargo", 58, 30], ["cargo", 58, 31], ["crane", 57, 34], ["scrap", 58, 38], ["fuel", 56, 42], ["vent", 56, 45], ["obsidian", 58, 44], ["vent", 57, 4]]);
  // The river's edge: vents and obsidian.
  soft(c, [["vent", 46, 8], ["obsidian", 47, 17], ["vent", 56, 29], ["obsidian", 47, 33], ["vent", 55, 36], ["vent", 46, 44]]);
  // Buildings: interior furniture by type; the door lane stays clear.
  const pick = (list, n) => list[n % list.length];
  for (const l of buildings) {
    const ix0 = l.x0 + 1, iy0 = l.y0 + 1, ix1 = l.x1 - 1, iy1 = l.y1 - 1;
    const back = { N: "S", S: "N", E: "W", W: "E" }[l.door];
    const edge = [];
    for (let x = ix0; x <= ix1; x++) { edge.push([x, iy0, "N"]); edge.push([x, iy1, "S"]); }
    for (let y = iy0 + 1; y <= iy1 - 1; y++) { edge.push([ix0, y, "W"]); edge.push([ix1, y, "E"]); }
    const backCells = edge.filter(([, , side]) => side === back);
    const sideCells = edge.filter(([, , side]) => side !== back && side !== l.door);
    const mids = [];
    for (let y = iy0 + 2; y <= iy1 - 2; y += 2) for (let x = ix0 + 2; x <= ix1 - 2; x += 3) mids.push([x, y]);
    const inLane = (x, y) => l.lane && (l.lane[4] === "v" ? (x >= l.lane[0] - 0 && x <= l.lane[1]) : (y >= l.lane[2] && y <= l.lane[3]));
    const spec = {
      foundry: { back: ["furnace", "furnace", "hearth", "furnace"], side: ["anvil", "crate", "gears", "barrel"], mid: ["anvil", "press", "anvil", "crate"] },
      tavern: { back: ["hearth", "barrel", "barrel", "cupboard"], side: ["bench", "barrel", "chair", "cupboard"], mid: ["round", "round", "banquet", "round"] },
      pump: { back: ["boiler", "generator", "turbine", "tank"], side: ["junction", "valve", "pump", "junction"], mid: ["engine", "turbine", "generator"] },
      armory: { back: ["rack", "rack", "armor", "rack"], side: ["armor", "rack", "crate", "armor"], mid: ["banquet", "armor", "banquet"] },
      warehouse: { back: ["crate", "barrel", "crate", "pallet"], side: ["crate", "pallet", "barrel", "cargo"], mid: ["crate", "cart", "pallet", "barrel"] },
      home: { back: ["hearth", "bed", "bed", "wardrobe"], side: ["cupboard", "bed", "wardrobe", "bookshelf"], mid: ["round", "chair", "longTable"] },
      guild: { back: ["throne", "armor", "armor", "bookshelf"], side: ["bookshelf", "armor", "bench", "bookshelf"], mid: ["longTable", "longTable", "bench"] },
      workshop: { back: ["anvil", "gears", "press", "anvil"], side: ["gears", "junction", "crate", "valve"], mid: ["engine", "anvil", "conveyor"] }
    }[l.type];
    backCells.forEach(([x, y], n) => { if (n % 2 === 0 && !inLane(x, y)) c.put(pick(spec.back, n >> 1), x, y); });
    sideCells.forEach(([x, y], n) => { if (n % 3 === 0 && !inLane(x, y)) c.put(pick(spec.side, n), x, y); });
    mids.forEach(([x, y], n) => { if (!inLane(x, y) && !inLane(x + 1, y)) c.put(pick(spec.mid, n), x, y); });
  }
  // Street furniture on the avenues' flanks and in the yards, never in the lane.
  c.scatter(["crate", "barrel", "scrap", "cart", "fuel", "pallet", "junction", "valve", "gears"], { region: (x, y) => c.isFloorAt(x, y) && D(x, y) > 13 && !avenueV(x, y) && !avenueH(x, y) && ![c.tok("workA"), c.tok("workB"), c.tok("workC"), c.tok("workD"), c.tok("dark"), c.tok("gridB"), c.tok("alleyB")].includes(c.get(x, y)) || (D(x, y) > 13 && c.get(x, y) === c.tok("alley")), count: 40, spacing: 2.8, allowOn: ch => [c.tok("alley"), c.tok("alleyB"), c.tok("cinderB"), c.tok("cinder")].includes(ch) });
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "wBound" : "cave"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  const inRect = (l) => (x, y) => x > l.x0 && x < l.x1 && y > l.y0 && y < l.y1;
  const THEME = {
    foundry: ["smith", "tools", "ash", "ember", "oil", "rust", "firewood", "smallGear"], tavern: ["dish", "cup", "bottle", "candles", "rug", "sack", "basket", "candle"],
    pump: ["pipe", "valveWheel", "gauge", "steamPuff", "cable", "cableBundle", "warning", "oil"], armory: ["crossed", "shield", "banner", "rug", "candle", "smith"],
    warehouse: ["sack", "rope", "coin", "fabric", "basket", "chainCoil", "scale", "scrapParts"], home: ["rug", "cushion", "blanket", "dish", "cup", "hearthPot", "candle", "broom"],
    guild: ["banner", "crest", "blueprint", "scale", "candles", "rug", "coin", "tools"], workshop: ["smallGear", "gearTrain", "blueprint", "tools", "cable", "rivet", "oil", "scrapParts"]
  };
  for (const l of buildings) c.scatterDeco(THEME[l.type], { region: inRect(l), count: Math.max(4, Math.floor(((l.x1 - l.x0) * (l.y1 - l.y0)) / 7)), spacing: 1.5, allowOn: on("workA", "workB", "workC", "workD", "dark", "gridB", "alleyB"), attempts: 600 });
  // Plaza: rivets, warning rings, gauges and steam on the heart's court.
  c.decoAll([["hazard", 29, 22], ["hazard", 33, 22], ["hazard", 29, 28], ["hazard", 33, 28], ["steam", 28, 25], ["steamPuff", 34, 25], ["steamPuff", 31, 21], ["steamPuff", 31, 29], ["floorRune", 31, 23], ["floorRune", 31, 27], ["ember", 30, 23], ["ember", 33, 23], ["ember", 30, 27], ["ember", 33, 27], ["brazier", 28, 20], ["brazier", 34, 20], ["brazier", 28, 30], ["brazier", 34, 30]]);
  c.scatterDeco(["rivet", "warning", "gauge", "pipe", "oil", "rust", "cable", "smallGear"], { region: (x, y) => R(x, y) <= 8.6 && R(x, y) > 3.6, count: 26, spacing: 1.9, allowOn: on("plazaA", "plazaB", "hot") });
  // Avenues and streets: banners, braziers, hazard stripes, grime.
  for (const y of [30, 34, 38, 44]) { c.deco("brazier", 29, y); c.deco("brazier", 32, y); }
  for (const y of [13, 17, 20]) { c.deco("hangLantern", 29, y); c.deco("hangLantern", 32, y); }
  for (const x of [8, 12, 16, 20, 24]) { c.deco("hangLantern", x, 23); c.deco("hangLantern", x, 26); }
  for (const x of [36, 40]) { c.deco("brazier", x, 23); c.deco("brazier", x, 26); }
  c.decoAll([["banner", 28, 42], ["banner", 33, 42], ["crest", 31, 40], ["warning", 30, 41], ["warning", 31, 41], ["signboard", 30, 38], ["hazard", 29, 36], ["hazard", 32, 36], ["banner", 31, 3]]);
  c.scatterDeco(["oil", "rust", "scrapParts", "pebbles", "ash", "rubble", "cable", "bone"], { region: (x, y) => R(x, y) > 10, count: 140, spacing: 1.7, allowOn: on("steel", "steelB", "alley", "alleyB", "cinder", "cinderB", "stripe") });
  c.scatterDeco(["ember", "sulfur", "steam", "bomb", "ash"], { region: (x, y) => nearRiver(x, y) || x >= 52, count: 26, spacing: 2, allowOn: on("steel", "steelB", "ore", "ash", "gravel", "cinder", "cinderB") });
  c.scatterDeco(["canopy", "hangGoods", "fabric", "pottery", "basket", "sack", "coin", "scale", "signboard"], { region: (x, y) => x >= 5 && x <= 28 && y >= 19 && y <= 29, count: 26, spacing: 1.8, allowOn: on("alleyB", "alley") });
  c.scatterDeco(["smallGear", "gearTrain", "chainHook", "pipe", "valveWheel", "steamPuff"], { region: (x, y) => dist(x, y, 31, 7.5) < 8, count: 12, spacing: 1.8, allowOn: on("metal", "steelB", "steel", "cinder") });

  // ------------------------------------------------------------------ lights
  const fire = "#ff7a2a", ember = "#ffb060", steelBlue = "#a8c8ff", amber = "#ffd090";
  c.light(31, 25, 10.5, fire, 0.95); c.light(31, 25, 4.5, "#ffd8a0", 0.9, { flicker: 0.1 });
  for (const [x, y] of [[26, 19], [37, 19], [26, 31], [37, 31]]) c.light(x, y, 3.2, ember, 0.6, { flicker: 0.1 });
  for (const y of [30, 34, 38, 44]) { c.light(29, y, 3, ember, 0.5, { flicker: 0.12 }); c.light(32, y, 3, ember, 0.5, { flicker: 0.12 }); }
  c.light(31, 7.5, 6.5, "#c8d8ff", 0.5); c.light(31, 7.5, 3, "#ffd8a0", 0.4);
  c.light(31, 43, 6, amber, 0.6, { flicker: 0.08 });
  for (const b of BRIDGES) c.light((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 4, fire, 0.5, { flicker: 0.1 });
  for (let y = 4; y <= 46; y += 5) { c.light(51.5, y, 4.2, fire, 0.6, { flicker: 0.1 }); }
  for (const l of buildings) c.light((l.x0 + l.x1) / 2 + 0.5, (l.y0 + l.y1) / 2 + 0.5, Math.min(5.2, Math.max(l.x1 - l.x0, l.y1 - l.y0) * 0.5 + 1), { foundry: fire, pump: steelBlue, tavern: amber, armory: ember, home: amber, guild: amber, workshop: steelBlue, warehouse: ember }[l.type], l.type === "foundry" ? 0.62 : 0.42, { flicker: 0.07 });
  for (const x of [8, 12, 16, 20, 24]) c.light(x, 24.5, 2.6, ember, 0.32, { flicker: 0.1 });
  for (const [x, y] of [[57, 8], [57, 20], [57, 33], [57, 42]]) c.light(x, y, 3.6, fire, 0.4, { flicker: 0.1 });

  const scene = {
    id: "fm26-08-forge-glow",
    name: "Deepforge地下鍛冶都市 — 炉の灯",
    description: "Underground and sooty: orange fire from every furnace window, the Great Furnace Heart blazing in the sunken plaza, cold steel-blue lamps in the pump houses and over the shaft.",
    coreStyle: {
      theme: "core:scene-industrial-factory", decorationDensity: 0,
      palette: { base: "#1e1814", secondary: "#3a2c24", line: "#ffb060", accent: "#ff7a2a", emissive: "#ffb050", outline: "#0a0806", body: "#4a4a52", surface: "#8a8a94", trim: "#e8782a", metal: "#aab0bc", fabric: "#7a4a30", detail: "#6a5a4a", light: "#ffd8a0", panel: "#2a3038", warning: "#e87a30" }
    },
    lighting: { ambientColor: "#2c1a12", ambientIntensity: 0.5 },
    fog: { mode: "low-ground", color: "#6a3a20", opacity: 0.16, speed: 0.025, scale: 1.1 },
    colorGrading: [{ type: "color-tint", color: "#ff8a40", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.46, blur: 1.5 }, { type: "vignette", strength: 0.4 }]
  };

  const guild = buildings.find(l => l.type === "guild"), tavern = buildings.find(l => l.type === "tavern"), foundryL = buildings.find(l => l.type === "foundry"), pumpL = buildings.find(l => l.type === "pump");
  const inside = l => nearFree(c, Math.floor((l.x0 + l.x1) / 2), Math.floor((l.y0 + l.y1) / 2));
  const review = {
    sizeTier: "L",
    spatialStructure: ["layered", "fragmented", "hub"],
    densityClass: "dense-industrial",
    themeStatement: "洞窟に詰め込まれた地下の鍛冶都市。南の門の段から四マス幅の大通りが登り、沈んだ中央広場の溶けた大炉の心臓へ至る。大通りは北の螺旋立坑、西の市場通り、東の火の川を渡る橋へ伸び、象限は小路で区切られた鍛冶場、酒場、武器庫、ポンプ小屋、倉庫と住居で埋まる。",
    primaryLandmark: { description: "中央の沈んだ広場にある大炉の心臓（溶けた橙に塗られた3×3の炉心）と、ボイラー、クレーン、炉の輪。画面で最も強い橙の光（半径10.5、0.95）を放つ。四本の大通りがここに集まる", cells: [[31, 25]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 46, passableRequired: true, note: "南の門の段" },
      primaryLandmarkAccess: { x: 31, y: 28, passableRequired: true, note: "広場の階段を降りた炉心の南" },
      exit: null,
      secondaryLandmarks: [
        { id: "gateTerrace", ...nearFree(c, 31, 43), note: "南の門のテラス" },
        { id: "spiralShaft", ...nearFree(c, 31, 12), note: "北の螺旋立坑の縁" },
        { id: "plazaW", x: 27, y: 25, note: "広場の西の出口（炉心の西）" },
        { id: "plazaE", x: 35, y: 25, note: "広場の東の出口（炉心の東）" },
        { id: "marketRow", x: 6, y: 25, note: "西の市場通りの端" },
        { id: "slagYard", x: 58, y: 25, note: "火の川を渡った東のスラグ置き場" },
        { id: "guildHall", ...inside(guild), note: "ギルドの広間" },
        { id: "tavern", ...inside(tavern), note: "酒場" },
        { id: "foundry", ...inside(foundryL), note: "鍛冶場" },
        { id: "pumpHouse", ...inside(pumpL), note: "ポンプ小屋" }
      ],
      activityZones: [{ id: "plaza", ...nearFree(c, 25, 25) }],
      quietZones: [{ id: "slagQuiet", ...nearFree(c, 56, 44) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "gateTerrace"], ["primaryLandmarkAccess", "spiralShaft"], ["plazaW", "marketRow"], ["plazaE", "slagYard"], ["primaryLandmarkAccess", "plazaW"], ["primaryLandmarkAccess", "plazaE"], ["entry", "guildHall"], ["entry", "tavern"], ["entry", "foundry"], ["entry", "pumpHouse"]],
    protectedRoutes: [
      { id: "gate-avenue", from: "entry", to: "primaryLandmarkAccess", waypoints: [[31, 46], [31, 28]], minWidth: 2, purpose: "南の門から大通りを登り、広場へ降りる" },
      { id: "market-avenue", from: "plazaW", to: "marketRow", waypoints: [[27, 25], [6, 25]], minWidth: 2, purpose: "広場の西の階段から市場通りへ" },
      { id: "slag-avenue", from: "plazaE", to: "slagYard", waypoints: [[35, 25], [58, 25]], minWidth: 2, purpose: "広場の東の階段から橋を渡ってスラグ置き場へ" }
    ],
    visualSelfQa: qa([
      "中央の沈んだ広場に溶けた炉心（3×3）とボイラーとクレーンの輪を置き、画面で最も強い橙色の光を重ねる。四本の大通りが集まり、どこからでも橙の光が見える。",
      "洞窟の壁、鋼の大通り、炉の灯る窓、ボイラーとポンプ、市場の屋台、溶岩の川と橋、螺旋の立坑。地下鍛冶都市として読める。",
      "大通りは四マス幅の鋼の床で、小路や建物の床と色が違う。炉心の周りは回り込める。建物の扉前の二マスは空ける。",
      "炉と鉄床は鍛冶場、卓と樽は酒場、武器棚は武器庫、ボイラーとバルブはポンプ小屋、木箱は倉庫、寝台は住居。街路の汚れと蒸気は道だけ。",
      "最も密な地図。ただし大通りと扉前を空け、建物ごとに内容が異なるので密度は読み取れる（dense-industrial）。",
      "溶岩の川は壁として通れず橋は縞の鋼床で区別できる。立坑は黒い穴の壁で通れない。",
      "橙と鋼青の工業の灯。他の地図の円・軸線・島・森の構図に対し、区画と小路が詰まった都市構成は唯一。",
      "layered（沈んだ広場と階段と門の段）+ fragmented（小路と火の川で分かれた区画）+ hub（四本の大通りが炉心に集まる）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes, buildings };
}

export function forgeCitySource() {
  const { s, scene, review } = designForgeCity();
  return finish(s, {
    canonicalId: "FM26-08", id: "fm26-08", name: "Deepforge地下鍛冶都市",
    description: "洞窟に詰め込まれた地下の鍛冶都市。南の門から大通りを登ると、沈んだ広場で溶けた大炉の心臓が燃える。北の立坑、西の市場、東の火の川と、小路に鍛冶場と酒場が並ぶ。",
    tags: [...PACK_TAGS, "deepforge", "forge", "city", "layered", "fragmented", "hub"],
    visualScene: scene.id, audioScene: "fantasy-deepforge:audio-great-forge-gallery", scene, review
  });
}
