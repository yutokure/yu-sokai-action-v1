// FM10-04 魔法道具店 — "Moonlit Curios", a round arcane shop (S, 39x39).
//
// A circular tower-shop built in concentric rings: an outer ring of eight themed
// alcoves (alchemy, crystals, foyer, oddities, scrolls, observatory, familiar's
// roost, enchanting), a ring aisle, and an inner rune plate with a celestial
// globe at its heart. The south door looks straight down the foyer onto the plate.
// Four little gardens fill the corners of the plot. Indigo dark, jewel-coloured light.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 41, H = 41;
const CX = 20.5, CY = 20.5;
const K = 0.85;   // design radii below are in 'normalised' units; the real radius is r * K
const rad = (x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY) / K;
const ang = (x, y) => (Math.atan2(y + 0.5 - CY, x + 0.5 - CX) * 180 / Math.PI + 360) % 360;
const polar = (r, deg) => [CX + r * K * Math.cos(deg * Math.PI / 180), CY + r * K * Math.sin(deg * Math.PI / 180)];
const cell = (r, deg) => polar(r, deg).map(Math.floor);
const angDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

export function designArcana() {
  const c = new Town({ width: W, height: H, seed: 1004 });

  // ------------------------------------------------------------- ground
  const divider = (x, y, r) => {
    if (r < 9.7 || r > 15.1) return false;
    const a = ang(x, y);
    for (let k = 0; k < 8; k++) { const d = angDiff(a, 22.5 + 45 * k); if (r * Math.sin(d * Math.PI / 180) < 0.62 && d < 40) return true; }
    return false;
  };
  const ground = (x, y) => {
    const r = rad(x, y);
    if (r < 2.6) return "flag";
    if (r < 3.5) return "rugGold";
    if (r < 5.6) return "rugViolet";
    if (r < 6.4) return "rugGold";
    if (r < 7.7) return "rugBlue";
    if (r < 9.7) return "stoneDark";
    if (r < 15.1) {
      if (divider(x, y, r)) return "wWoodDark";
      const a = ang(x, y);
      // each alcove has its own floor tint
      const k = Math.round(((a + 360) % 360) / 45) % 8;
      return ["woodWorn", "stoneMoss", "woodHall", "stoneDark", "woodDark", "woodPale", "woodWeathered", "woodHall"][k];
    }
    if (r < 16.5) {
      if (Math.abs(x + 0.5 - CX) < 1.5 && y > CY) return "stoneWarm";   // the south door
      return "wPlasterBlue";
    }
    if (Math.abs(x + 0.5 - CX) < 1.5 && y > CY) return "cobbleCool";      // the approach
    // gardens in the corners
    const n = c.noise(x, y, 4, 2);
    if (x < CX && y < CY) return n > 0.55 ? "farmlandWet" : "grassDeep";    // NW herb garden
    if (x >= CX && y < CY) return n > 0.5 ? "stoneMoss" : "moss";            // NE crystal garden
    if (x < CX) return n > 0.55 ? "mossDeep" : "forestFloor";                 // SW mushroom ring
    return n > 0.6 ? "shallow" : "grass";                                     // SE witch's well
  };
  c.paint(() => true, ground);
  // Outer ring path around the shop so every corner garden connects (r 16.5..18.3).
  c.paint((x, y) => rad(x, y) >= 16.5 && rad(x, y) < 18.3, (x, y) => (c.noise(x + 5, y, 2, 1) > 0.6 ? "cobbleCool" : "cobble"));
  c.paint((x, y) => Math.abs(x + 0.5 - CX) < 1.5 && y > CY + 12, "cobbleCool");
  // NE crystal garden pool and SE witch's well pond.
  c.disc(34.5, 6.5, 2.6, "shallowDeep");
  c.disc(34.5, 34.5, 3.4, "grass"); c.disc(34.5, 34.5, 2.7, "shallow"); c.disc(34.5, 34.5, 1.3, "wShallowWall");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- reserve
  c.reserveRect(19, 26, 21, 39);              // door to plate
  c.reserveRect(1, 19, 4, 21); c.reserveRect(36, 19, 39, 21);

  // ------------------------------------------------------------- the rune plate
  c.putAll([["celestial-globe", 20, 20], ["rune-monolith", ...cell(5.2, 45)], ["rune-monolith", ...cell(5.2, 135)], ["rune-monolith", ...cell(5.2, 225)], ["rune-monolith", ...cell(5.2, 315)],
    ["pedestalBook", ...cell(5.0, 0)], ["pedestalBook", ...cell(5.0, 180)], ["pedestalBook", ...cell(5.0, 270)]]);
  // Pillars on the aisle between the plate and the alcoves.
  for (const deg of [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]) c.put("prism-pillar", ...cell(8.7, deg));
  c.put("mana-fountain", ...cell(8.7, 90)); // placeholder replaced below by a wider foyer
  c.remove(...cell(8.7, 90));

  // ------------------------------------------------------------- alcoves (angles are screen angles: 0 = east, 90 = south)
  // E (0°): alchemy lab
  c.tryAll([["boiler", ...cell(14, -8)], ["boiler", ...cell(14, 8)], ["specimen-tank", ...cell(12, 0)], ["lab-bench", ...cell(11.3, -12)], ["lab-bench", ...cell(11.3, 12)], ["cupboard", ...cell(14.2, 0)],
    ["cupboard", ...cell(13, 15)], ["roundBottle", ...cell(10.8, 0)], ["crate-stack", ...cell(14, 16)], ["barrel-stack", ...cell(14, -16)]]);
  // SE (45°): crystal gallery
  c.tryAll([["crystal-cluster", ...cell(13, 40)], ["crystal-cluster", ...cell(12, 50)], ["crystal-cluster", ...cell(14, 46)], ["prism-pillar", ...cell(11, 45)], ["magic-obelisk", ...cell(13.6, 33)], ["magic-obelisk", ...cell(13.6, 58)], ["crystal-cluster", ...cell(10.6, 36)], ["crystal-cluster", ...cell(10.6, 54)]]);
  // S (90°): the foyer — reception counter and umbrella stand
  c.tryAll([["longCoin", ...cell(13, 108)], ["longScale", ...cell(13, 72)], ["bookshelf", ...cell(14.4, 104)], ["bookshelf", ...cell(14.4, 76)], ["armor-stand", ...cell(11.5, 112)], ["chair", ...cell(12.3, 74)], ["wardrobe", ...cell(14.3, 116)], ["cupboard", ...cell(14.3, 64)]]);
  // SW (135°): cabinet of oddities
  c.tryAll([["haunted-mirror", ...cell(14, 128)], ["occult-altar", ...cell(13, 135)], ["iron-cage", ...cell(13.4, 144)], ["coffin", ...cell(11.4, 128)], ["gravestone", ...cell(14, 150)], ["gargoyle-statue", ...cell(11, 144)], ["cupboard", ...cell(14.3, 138)], ["bone-throne", ...cell(14.6, 134)]]);
  // W (180°): library of scrolls
  c.tryAll([["bookshelf", ...cell(14.4, 172)], ["bookshelf", ...cell(14.4, 180)], ["bookshelf", ...cell(14.4, 188)], ["bookshelf", ...cell(13.2, 190)], ["bookshelf", ...cell(13.2, 170)], ["longBook", ...cell(11.2, 180)], ["chair", ...cell(10.6, 176)], ["spellbook-pedestal", ...cell(12.4, 168)], ["spellbook-pedestal", ...cell(12.4, 192)], ["roundBooks", ...cell(12.6, 180)]]);
  // NW (225°): observatory
  c.tryAll([["astrolabe", ...cell(13, 218)], ["celestial-globe", ...cell(13, 232)], ["constellation-device", ...cell(14, 225)], ["longBook", ...cell(11, 225)], ["bookshelf", ...cell(14.5, 214)], ["bookshelf", ...cell(14.5, 236)], ["portal-frame", ...cell(11, 214)]]);
  // N (270°): the familiar's roost and herb loft
  c.tryAll([["cloud-shrine", ...cell(13.8, 270)], ["bonsai-pedestal", ...cell(12, 262)], ["bonsai-pedestal", ...cell(12, 278)], ["cupboard", ...cell(14.4, 258)], ["cupboard", ...cell(14.4, 282)], ["roundCup", ...cell(11, 270)], ["chair", ...cell(10.5, 266)], ["chair", ...cell(10.5, 274)], ["wardrobe", ...cell(14.2, 252)], ["tea-stand", ...cell(13, 252)]]);
  // NE (315°): enchanting workshop
  c.tryAll([["lab-bench", ...cell(13, 308)], ["lab-bench", ...cell(13, 322)], ["weapon-rack", ...cell(14.2, 315)], ["armor-stand", ...cell(11.5, 312)], ["armor-stand", ...cell(11.5, 318)], ["portal-frame", ...cell(13.6, 304)], ["rune-monolith", ...cell(13.6, 326)], ["longBottle", ...cell(10.8, 315)]]);

  // ------------------------------------------------------------- gardens (corners of the plot)
  // NW herb garden
  for (let x = 3; x <= 9; x++) c.put("hedge-block", x, 3);
  for (let y = 4; y <= 9; y++) c.put("hedge-block", 3, y);
  c.tryAll([["well", 6, 6], ["bench", 8, 8], ["tree", 3, 11], ["willow", 10, 3], ["tree", 11, 8], ["stone-lantern", 9, 6]]);
  // NE crystal garden
  c.tryAll([["crystal-cluster", 31, 3], ["crystal-cluster", 38, 4], ["crystal-cluster", 38, 10], ["crystal-cluster", 31, 9], ["magic-obelisk", 36, 3], ["rune-monolith", 33, 12], ["willow", 29, 4], ["tree", 37, 13], ["stone-lantern", 32, 6]]);
  // SW mushroom ring
  c.tryAll([["mushroomBlue", 5, 30], ["mushroomPink", 9, 32], ["mushroomBlue", 6, 35], ["mushroomPink", 3, 33], ["mushroomBlue", 11, 37], ["tree", 3, 37], ["tree", 11, 31], ["fallen-log", 8, 36]]);
  // SE witch's well
  c.tryAll([["well", 30, 31], ["tree", 38, 29], ["tree", 37, 38], ["mushroomPink", 29, 37], ["boiler", 32, 38], ["handcart", 36, 31], ["stone-lantern", 28, 33]]);
  // The approach and the door.
  c.tryAll([["stone-lantern", 17, 38], ["stone-lantern", 23, 38], ["stone-lantern", 17, 35], ["stone-lantern", 23, 35]]);

  const repair = c.ensureConnected(() => "wStoneDark");
  c.seal("wStoneDark");

  // ------------------------------------------------------------- decoration
  // The rune plate: a drawn circle and its symbols.
  for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) { c.deco("floor-rune", ...cell(3.0, deg)); c.deco("magic-circle", ...cell(6.0, deg + 22.5)); }
  for (const deg of [20, 70, 110, 160, 200, 250, 290, 340]) c.deco("constellation-mark", ...cell(4.4, deg));
  for (const deg of [0, 60, 120, 180, 240, 300]) c.deco("spiral-mark", ...cell(1.9, deg));
  c.decoAll([["sun-symbol", 20, 24], ["moon-symbol", 20, 16], ["rune-glyph", 16, 20], ["rune-glyph", 24, 20], ["stardust", 18, 22], ["stardust", 22, 18], ["mana-spark", 17, 18], ["mana-spark", 23, 22], ["floating-rune", 19, 18], ["floating-rune", 22, 22]]);
  for (const deg of [10, 55, 100, 145, 190, 235, 280, 325]) c.deco("mana-spark", ...cell(8.8, deg));
  c.decoAll([["rug", 19, 29], ["rug", 21, 29], ["candle-cluster", 18, 32], ["candle-cluster", 22, 32], ["signboard", 20, 38], ["hanging-lantern", 18, 34], ["hanging-lantern", 22, 34]]);
  // Alcove dressing: items on and beside their furniture.
  const dress = (rows) => { for (const [n, r, deg] of rows) c.deco(n, ...cell(r, deg)); };
  dress([["sample-vials", 12.4, -4], ["herb-clump", 11.8, 6], ["bottle", 10.6, -8], ["potted-herb", 13.2, 10], ["bottle", 12.6, -14], ["steam-puff", 11.6, 2], ["bucket", 13.6, 13], ["steam-puff", 12.2, -10], ["mana-spark", 13, 0]]);
  dress([["small-crystal", 12.2, 44], ["small-crystal", 13.4, 51], ["prism-shard", 11.4, 40], ["prism-shard", 12, 56], ["small-crystal", 14, 38], ["stardust", 11.2, 47]]);
  dress([["coin-pile", 13, 100], ["weighing-scale", 13, 80], ["scroll", 12.2, 96], ["book", 12.2, 84], ["candle", 13.6, 90], ["rug", 12.5, 90], ["rug", 11, 90], ["signboard", 10.4, 104]]);
  dress([["cobweb", 14.3, 130], ["skull", 12.2, 140], ["bone-pile", 13.8, 146], ["candle-cluster", 12.6, 132], ["occult-circle", 11.6, 136], ["eye-symbol", 10.4, 140], ["grave-candle", 12.8, 124], ["ghost-wisp", 11, 128], ["broken-chains", 13, 150]]);
  dress([["scroll", 13.6, 176], ["book-stack", 12, 174], ["book", 12, 186], ["scroll", 10.6, 182], ["candle", 11.8, 180], ["levitating-page", 11.4, 172], ["levitating-page", 10.4, 188], ["ink-splash", 12.8, 196]]);
  dress([["star-map", 12.4, 226], ["constellation-mark", 12.4, 220], ["stardust", 12.2, 231], ["scroll", 12.8, 216], ["moon-symbol", 10.4, 218], ["sun-symbol", 10.4, 232], ["prism-shard", 12.2, 238]]);
  dress([["hanging-goods", 13.2, 264], ["potted-herb", 12.4, 268], ["herb-clump", 12.4, 272], ["feather-scatter", 11.4, 266], ["feather-scatter", 11.4, 274], ["cup", 11.4, 270], ["candle", 12.6, 270], ["hanging-goods", 13.2, 276], ["cushion", 10.4, 270], ["cloud-wisp", 12.8, 262]]);
  dress([["spell-trail", 12.2, 310], ["spell-trail", 11.2, 320], ["sample-vials", 13.4, 311], ["small-crystal", 12.6, 319], ["tool-set", 12, 315], ["crossed-weapons", 14.8, 315], ["portal-sparks", 10.8, 308], ["mana-spark", 12.4, 313]]);
  // Garden dressing.
  c.scatterDeco(["herb-clump", "potted-herb", "crop-shoots", "flower", "daisy", "seedling"], { region: (x, y) => x >= 3 && x <= 11 && y >= 3 && y <= 11 && rad(x, y) > 17, count: 20, spacing: 1.3, allowOn: s => [c.tok("farmlandWet"), c.tok("grassDeep")].includes(s) });
  c.scatterDeco(["small-crystal", "prism-shard", "ice-crystals", "stardust", "fairy-ring"], { region: (x, y) => x >= 28 && y <= 14 && rad(x, y) > 17, count: 16, spacing: 1.8, allowOn: s => [c.tok("stoneMoss"), c.tok("moss")].includes(s) });
  c.scatterDeco(["small-mushroom", "fairy-ring", "moss-patch", "fern"], { region: (x, y) => x <= 13 && y >= 28 && rad(x, y) > 17, count: 24, spacing: 1.5, allowOn: s => [c.tok("mossDeep"), c.tok("forestFloor")].includes(s) });
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "water-lily"], { region: (x, y) => Math.hypot(x - 34.5, y - 34.5) < 4.4, count: 12, spacing: 1.5, allowOn: s => [c.tok("shallow"), c.tok("grass")].includes(s) });
  c.scatterDeco(["grass-tuft", "tall-grass", "wildflower-cluster", "clover-patch"], { region: (x, y) => rad(x, y) > 18.6, count: 40, spacing: 1.5, allowOn: s => [c.tok("grassDeep"), c.tok("grass"), c.tok("moss")].includes(s) });
  c.decoAll([["bucket", 32, 30], ["rope-coil", 32, 32], ["bottle", 29, 34], ["sack", 33, 37], ["firewood", 31, 37], ["potted-herb", 19, 38], ["potted-herb", 21, 38]]);

  // ------------------------------------------------------------- lights
  const violet = "#a97aff", teal = "#6fe0d0", green = "#6fe0a0", cyan = "#7fd8ff", rose = "#d05a9a", amber = "#ffc97a", blue = "#7a9aff";
  c.light(20.5, 20.5, 7.5, violet, 0.85, { flicker: 0.05 });
  c.light(20.5, 20.5, 3, "#ffffff", 0.35);
  const glow = (deg, r, color, rad2, i) => { const [x, y] = polar(r, deg); c.light(x, y, rad2, color, i, { flicker: 0.06 }); };
  glow(0, 12.2, green, 5, 0.55); glow(45, 12.2, cyan, 5, 0.6); glow(90, 12.2, amber, 5, 0.5); glow(135, 12.2, rose, 5, 0.5);
  glow(180, 12.2, amber, 5, 0.5); glow(225, 12.2, blue, 5, 0.55); glow(270, 12.2, green, 5, 0.45); glow(315, 12.2, "#ff9a6a", 5, 0.5);
  for (const deg of [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]) glow(deg, 8.7, teal, 2.6, 0.32);
  c.light(20.5, 36, 4.5, amber, 0.55, { flicker: 0.07 });
  for (const [x, y] of [[17, 38], [23, 38], [17, 35], [23, 35]]) c.light(x + 0.5, y + 0.5, 2.6, amber, 0.38, { flicker: 0.08 });
  c.light(34.5, 34.5, 4.5, "#9fd8ff", 0.4); c.light(34.5, 6.5, 4.5, cyan, 0.4); c.light(32.5, 6.5, 3, amber, 0.3);
  for (const [x, y] of [[31, 3], [38, 4], [38, 10], [31, 9], [33, 12], [36, 3]]) c.light(x + 0.5, y + 0.5, 3.4, cyan, 0.5, { flicker: 0.1 });
  for (const [x, y] of [[5, 30], [9, 32], [6, 35], [3, 33], [11, 37]]) c.light(x + 1, y + 1, 3.2, ["#7fb0ff", "#ff8ac8"][(x + y) % 2], 0.46, { flicker: 0.1 });
  c.light(6.5, 6.5, 4, green, 0.28); c.light(3, 21, 3, "#8fa6e0", 0.18); c.light(38, 21, 3, "#8fa6e0", 0.18);

  const scene = {
    id: "fm10-04-moonlit-curios",
    name: "魔法道具店 — 星屑と宝石色の灯",
    description: "A deep-indigo night, each alcove lit in its own jewel colour, a violet glow rising from the rune plate and cyan crystals in the garden.",
    coreStyle: {
      theme: "core:scene-celestial-sky",
      decorationDensity: 0,
      palette: { base: "#1b1736", secondary: "#2d2a5a", line: "#c9c0ff", accent: "#8a5ae0", emissive: "#a97aff", outline: "#0c0a1c", body: "#4a3f78", surface: "#7a6fb0", trim: "#2a2250", metal: "#9aa0c8", fabric: "#6a3aa8", detail: "#b8b0e8", light: "#e0d8ff", leaf: "#3f7a6a", stem: "#2f4a42", petal: "#d86aa8" }
    },
    lighting: { ambientColor: "#1d1c44", ambientIntensity: 0.42 },
    fog: { mode: "low-ground", color: "#5a4a9a", opacity: 0.1, speed: 0.025, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#8a6aff", strength: 0.09 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.4 }]
  };

  const review = {
    sizeTier: "S",
    spatialStructure: ["ring", "fragmented-alcoves", "symmetry"],
    densityClass: "dense",
    themeStatement: "円形の塔を丸ごと店にした魔法道具店。外周に錬金・水晶・受付・珍品・書庫・観測・使い魔・付与の八つの小部屋、環状の通路、中心に星球のある魔法陣の円盤。南の扉から受付の間越しに円盤が見通せ、敷地の四隅は薬草園、水晶園、きのこの輪、魔女の井戸。",
    primaryLandmark: { type: "rune-plate-globe", description: "店の中心の魔法陣の円盤と、その中央に浮かぶように据えた星球（同心円の敷物と紫の光、南の扉からの軸線の突き当たり）", cells: [[20, 20]], viewOnly: false },
    anchors: {
      entry: { x: 20, y: 38, passableRequired: true, note: "石灯籠の並ぶ南の参道。扉と受付の間が奥へ開く" },
      primaryLandmarkAccess: { x: 20, y: 26, passableRequired: true, note: "魔法陣の円盤の南縁" },
      exit: null,
      secondaryLandmarks: [
        { id: "alchemy", ...near(c, ...cell(11.6, 0)), note: "錬金の間" },
        { id: "crystals", ...near(c, ...cell(11.6, 45)), note: "水晶の間" },
        { id: "oddities", ...near(c, ...cell(11.6, 135)), note: "珍品の間" },
        { id: "library", ...near(c, ...cell(11.4, 180)), note: "書庫" },
        { id: "observatory", ...near(c, ...cell(11.6, 225)), note: "観測の間" },
        { id: "roost", ...near(c, ...cell(11.6, 270)), note: "使い魔の止まり木" },
        { id: "enchanting", ...near(c, ...cell(11.6, 315)), note: "付与の工房" },
        { id: "reception", ...near(c, 20, 31), note: "受付の間" },
        { id: "herbGarden", ...near(c, 6, 8), note: "薬草園" },
        { id: "crystalGarden", ...near(c, 33, 7), note: "水晶園の池" },
        { id: "mushrooms", ...near(c, 7, 33), note: "きのこの輪" },
        { id: "witchWell", ...near(c, 33, 33), note: "魔女の井戸" }
      ],
      activityZones: [{ id: "plate", x: 20, y: 25 }],
      quietZones: [{ id: "library", ...near(c, ...cell(11.4, 180)) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "alchemy"], ["entry", "crystals"], ["entry", "oddities"], ["entry", "library"], ["entry", "observatory"], ["entry", "roost"], ["entry", "enchanting"], ["entry", "reception"],
      ["entry", "herbGarden"], ["entry", "crystalGarden"], ["entry", "mushrooms"], ["entry", "witchWell"]
    ],
    protectedRoutes: [
      { id: "door-to-plate", from: "entry", to: "primaryLandmarkAccess", waypoints: [[20, 38], [20, 26]], minWidth: 2, purpose: "石灯籠の参道から扉と受付の間を通って魔法陣の円盤の南縁へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 20.5, y: 22.5, zoom: 0.7, player: { x: 20.5, y: 28.5 }, note: "Primary Landmark: the rune plate with the celestial globe, seen from the foyer down the door axis." },
      { name: "arrival", x: 20.5, y: 35.5, zoom: 0.95, player: { x: 20.5, y: 38.5 }, note: "Entry: the lantern-lined approach and the south door." },
      { name: "alchemy", x: 29.5, y: 20.5, zoom: 0.95, player: { x: 25.5, y: 20.5 }, note: "Alchemy lab alcove." },
      { name: "oddities", x: 12.5, y: 29.5, zoom: 0.95, player: { x: 15.5, y: 27.5 }, note: "Cabinet of oddities." },
      { name: "observatory", x: 12.5, y: 12.5, zoom: 0.95, player: { x: 15.5, y: 15.5 }, note: "Observatory alcove: astrolabe and globe." },
      { name: "gardens", x: 33.5, y: 8.5, zoom: 0.9, player: { x: 32.5, y: 8.5 }, note: "North-east crystal garden." },
      { name: "overview", x: 20.5, y: 20.5, zoom: 0.5, player: { x: 20.5, y: 29.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "店の中心の魔法陣の円盤と星球は、同心円の敷物と紫の光で representative の中央に主役として読め、南の扉から受付の間越しに軸線で見通せる。",
      "八つの小部屋（錬金、水晶、受付、珍品、書庫、観測、使い魔、付与）、ルーン石、魔法の敷物、四隅の薬草園・水晶園・きのこの輪・魔女の井戸が揃い、魔法道具店として読める。",
      "石灯籠の参道から南の扉、受付の間を通って円盤の南縁へ。通路の幅 2 以上で blocking なし。",
      "魔法陣の記号は円盤の敷物だけ、瓶と薬草は錬金の間、骸骨と蝋燭は珍品の間、星図と巻物は観測と書庫、羽根は使い魔の間と、小部屋ごとに文脈を持たせた。",
      "小部屋は密、環状の通路と円盤は疎、庭は中密度。高密度だが主導線は空けた。",
      "遮蔽は壁、家具、ルーン石、水晶、樹木、池だけ。椅子は通れる。collision overlay と screenshot に意味論ズレなし。",
      "藍の闇に宝石色の灯。他のどのマップとも色相が異なる。",
      "ring（同心円）+ fragmented（八つの小部屋）+ symmetry（南北の軸）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function arcanaSource() {
  const { c, scene, review } = designArcana();
  return townSource(c, {
    canonicalId: "FM10-04", id: "fm10-04", name: "魔法道具店",
    description: "円形の塔を丸ごと店にした魔法道具店「月影の骨董」。八つの小部屋が環をなし、中心の魔法陣の円盤では星球が紫の光を放つ。敷地の四隅には薬草園、水晶園、きのこの輪、魔女の井戸。",
    tags: ["shop", "magic", "ring", "alcoves", "night"], scene, review
  });
}
