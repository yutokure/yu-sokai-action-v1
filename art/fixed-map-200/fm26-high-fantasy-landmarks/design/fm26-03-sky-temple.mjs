// FM26-03 Celestial天空神殿 — a temple that climbs a cloud mountain to the sun.
//
// Spatial grammar: axis + bilateral symmetry + layered terraces + reveal. The pilgrim lands
// on a cloud quay at the foot of the map, passes the Gate of Dawn, crosses a reflecting
// plaza, climbs two stairs through the Cloister of the Winds and reaches the summit: a
// round peristyle of sixteen columns round a sun mosaic and an altar, with the Dawn Gate
// portal at its back. Brightest, most open map of the pack.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 46, H = 70, AX = (W - 1) / 2; // 22.5
const SUMMIT = { cx: 22.5, cy: 18.5, r: 12.4 };

export function designSkyTemple() {
  const s = studio({ width: W, height: H, seed: 2603 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("cream", "celestial", "floor-12"); s.floor("creamBlocks", "celestial", "floor-13"); s.floor("gold", "celestial", "floor-14"); s.floor("goldWorn", "celestial", "floor-15"); s.floor("goldFlag", "celestial", "floor-21");
  s.floor("dais", "celestial", "floor-03"); s.floor("pale", "celestial", "floor-00"); s.floor("plaza", "celestial", "floor-04"); s.floor("plazaB", "celestial", "floor-06"); s.floor("lav", "celestial", "floor-16"); s.floor("lavBlocks", "celestial", "floor-17"); s.floor("lavCircle", "celestial", "floor-18");
  s.floor("walkway", "celestial", "floor-13"); s.floor("stairA", "celestial", "floor-20"); s.floor("stairB", "celestial", "floor-01");
  s.floor("cloud", "std", "surface-snow", tint("#fff0e0", { hsv: { hue: 0, saturation: 0.6, value: 1.05 } }));
  s.floor("cloudBlue", "std", "surface-snow", tint("#cfe4ff", { hsv: { hue: 0, saturation: 0.6, value: 1 } }));
  s.floor("water", "std", "surface-shallow-water", hsv(0.7, 1.05)); s.floor("grass", "std", "surface-grass", hsv(0.7, 1.0));
  s.wall("sky", "std", "surface-ice-as-wall", tint("#8fc4ff", { hsv: { hue: 0, saturation: 0.9, value: 1.0 } }));
  s.wall("wBand", "celestial", "wall-10"); s.wall("wPale", "celestial", "wall-09"); s.wall("wPale2", "celestial", "wall-11"); s.wall("wBase", "celestial", "wall-03"); s.wall("wDawn", "celestial", "wall-13");
  s.wall("deepWater", "std", "surface-deep-water-as-wall", tint("#7fc0e8"));

  const sun = { body: "#f4ecd8", surface: "#fffaf0", trim: "#e8c060", metal: "#f0c040", emissive: "#fff2b0" };
  objs(s, [
    ["column", "stone-column", { appearance: palette(sun) }], ["columnTall", "stone-column", { appearance: palette({ ...sun, body: "#ffffff", trim: "#d9a830" }) }],
    ["altar", "altar", { appearance: palette(sun), attachments: [{ slot: "surface", asset: "core:decor-candle-cluster" }, { slot: "top-small", asset: "core:decor-sun-symbol" }] }],
    ["guardian", "guardian-statue", { appearance: palette(sun) }], ["knight", "knight-statue", { appearance: palette(sun) }], ["lantern", "stone-lantern", { appearance: palette(sun) }],
    ["portal", "portal-frame", { appearance: palette({ ...sun, emissive: "#ffe9a0" }) }], ["obelisk", "magic-obelisk", { appearance: palette(sun) }], ["prism", "prism-pillar", { appearance: palette(sun) }],
    ["globe", "celestial-globe", { appearance: palette(sun) }], ["astrolabe", "astrolabe", { appearance: palette(sun) }], ["cloudShrine", "cloud-shrine", { appearance: palette(sun) }],
    ["bell", "temple-bell", { appearance: palette(sun) }], ["drum", "drum-stand"], ["anchor", "floating-island-anchor"], ["fountain", "mana-fountain"], ["pedestal", "spellbook-pedestal"],
    ["monolith", "rune-monolith"], ["bench", "bench"], ["tree", "broadleaf-tree", { appearance: palette({ body: "#6a9a5a", leaf: "#7aaa62", stem: "#5a4638" }) }], ["bonsai", "bonsai-pedestal"], ["standing", "standing-stone"], ["crystal", "crystal-cluster"]
  ]);
  decos(s, [
    ["sunSym", "sun-symbol"], ["moonSym", "moon-symbol"], ["circle", "magic-circle"], ["floorRune", "floor-rune"], ["rune", "rune-glyph"], ["constellationMark", "constellation-mark"], ["stardust", "stardust"], ["spark", "mana-spark"],
    ["aurora", "aurora-ribbon"], ["cloud", "cloud-wisp"], ["shard", "prism-shard"], ["smallCrystal", "small-crystal"], ["floatingRune", "floating-rune"], ["fairy", "fairy-ring"], ["spell", "spell-trail"],
    ["banner", "banner"], ["tapestry", "tapestry"], ["crest", "crest-plaque"], ["incense", "incense-burner"], ["offering", "offering-tray"], ["ritualBowl", "ritual-bowl"], ["brazier", "brazier-flame"], ["candles", "candle-cluster"], ["candle", "candle"],
    ["hangLantern", "hanging-lantern"], ["prayer", "prayer-paper"], ["rug", "rug"], ["lotus", "lotus"], ["lily", "lily-pad"], ["waterLily", "water-lily"], ["reed", "reed-clump"], ["flower", "flower"], ["daisy", "daisy"], ["wild", "wildflower-cluster"], ["tuft", "grass-tuft"], ["pebbles", "pebble-cluster"], ["knot", "knot-charm"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("sky");
  const sym = (x0, x1) => [x0, x1];
  // Terrace footprints, widest at the foot. Each tier gets a retaining wall on its front edge.
  const TIERS = {
    quay: { y0: 60, y1: 67, hx: 8 },     // cloud landing
    plaza: { y0: 49, y1: 59, hx: 18 },   // reflecting plaza
    cloister: { y0: 35, y1: 47, hx: 16 }, // cloister of the winds
    summit: SUMMIT
  };
  const hx = (x, h) => Math.abs(x + 0.5 - AX - 0.5 + 0.5) <= h; // symmetric about column centre line
  const half = (x, h) => Math.abs(x - AX) <= h + 0.001;
  // Quay: a cloud landing with a rounded front.
  c.paint((x, y) => y >= 60 && y <= 66 && half(x, 8) || (y === 67 && half(x, 5)), (x, y) => (c.noise(x, y, 2, 1) > 0.5 ? "cloud" : "cloudBlue"));
  c.paint((x, y) => y >= 61 && y <= 65 && half(x, 5.5), "plazaB");
  c.rect(20, 61, 25, 67, "walkway");
  // Plaza (reflecting pools between a central processional way).
  c.paint((x, y) => y >= 49 && y <= 58 && half(x, 18) && (Math.abs(x - AX) <= 17 || y < 57), "plaza");
  c.paint((x, y) => y >= 49 && y <= 58 && half(x, 18), (x, y) => (c.noise(x, y, 2.6, 1) > 0.68 ? "plazaB" : "plaza"));
  c.rect(19, 49, 26, 59, "walkway");
  c.rect(20, 59, 25, 60, "walkway");
  for (const cx of [11.5, 33.5]) { c.ellipse(cx, 54, 4.4, 3.4, "water"); c.ellipse(cx, 54, 2.2, 1.6, "deepWater"); }
  // Stair 1 (y 47..48): wide stripes, 12 cells.
  c.paint((x, y) => y >= 47 && y <= 49 && half(x, 6.5), (x, y) => (y % 2 ? "stairA" : "stairB"));
  // Cloister of the Winds.
  c.paint((x, y) => y >= 35 && y <= 46 && half(x, 16) && (Math.abs(x - AX) <= 15 || (y >= 37 && y <= 44)), (x, y) => (c.noise(x, y, 2.4, 1) > 0.6 ? "lavBlocks" : "lav"));
  c.disc(AX + 0.5, 41, 6, "lavCircle"); c.disc(AX + 0.5, 41, 4.4, "goldFlag"); c.disc(AX + 0.5, 41, 2.4, "gold"); c.disc(AX + 0.5, 41, 0.9, "goldWorn");
  c.rect(19, 35, 26, 46, "walkway"); c.disc(AX + 0.5, 41, 6, (x, y) => (dist(x, y, AX + 0.5, 41) > 4.4 ? "lavCircle" : null)); c.disc(AX + 0.5, 41, 4.4, "goldFlag"); c.disc(AX + 0.5, 41, 2.4, "gold"); c.disc(AX + 0.5, 41, 0.9, "goldWorn");
  // Stair 2 (y 31..34).
  c.paint((x, y) => y >= 31 && y <= 34 && half(x, 6), (x, y) => (y % 2 ? "stairA" : "stairB"));
  // Summit: a round peristyle. Outer walkway, dais, sun mosaic.
  const D = (x, y) => dist(x, y, SUMMIT.cx, SUMMIT.cy);
  c.paint((x, y) => D(x, y) <= SUMMIT.r, "cream");
  c.paint((x, y) => D(x, y) <= SUMMIT.r && D(x, y) > 9, (x, y) => (c.noise(x, y, 2.4, 1) > 0.62 ? "creamBlocks" : "walkway"));
  c.paint((x, y) => D(x, y) <= 9 && D(x, y) > 6.3, (x, y) => ((Math.floor(Math.atan2(y + 0.5 - SUMMIT.cy, x + 0.5 - SUMMIT.cx) / (Math.PI / 8)) + 16) % 2 ? "goldFlag" : "cream"));
  c.disc(SUMMIT.cx, SUMMIT.cy, 6.3, "dais"); c.disc(SUMMIT.cx, SUMMIT.cy, 4.6, "gold"); c.disc(SUMMIT.cx, SUMMIT.cy, 3.2, "goldWorn"); c.disc(SUMMIT.cx, SUMMIT.cy, 1.5, "goldFlag");
  c.rect(20, 28, 25, 31, "walkway"); // the southern entrance onto the summit
  c.rect(21, 6, 24, 11, "walkway"); // the northern way to the Dawn Gate
  // Retaining walls: the front of every tier above the foot, broken by the stair width.
  const retain = (y0, y1, from, to, skip) => c.paint((x, y) => y >= y0 && y <= y1 && x >= from && x <= to && !skip(x), (x, y) => (y === y0 ? "wBand" : "wPale"));
  retain(48, 48, 5, 40, x => half(x, 6.5)); // below the cloister (y 47..48 is stair; wall flanks)
  c.paint((x, y) => y >= 47 && y <= 48 && half(x, 16) && !half(x, 6.5), "wPale");
  c.paint((x, y) => y >= 31 && y <= 34 && half(x, 15) && !half(x, 6), (x, y) => (y === 31 ? "wBand" : "wPale2"));
  c.paint((x, y) => y >= 59 && y <= 59 && half(x, 18) && !half(x, 3.2), "wBase");
  // Fringe: ground cells that touch the sky become cloud so every tier ends in a soft edge.
  const fringe = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!c.isFloorAt(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.get(x + dx, y + dy) === c.tok("sky"))) fringe.push([x, y]);
  }
  for (const [x, y] of fringe) c.set(x, y, c.noise(x, y, 2, 1) > 0.5 ? "cloud" : "cloudBlue");
  c.seal("sky");
  c.rect(20, 61, 25, 67, "walkway");

  // ---------------------------------------------------------------- reserves
  const routes = { ascent: [[22, 67], [22, 20]] };
  c.reservePath(routes.ascent, 1);
  c.reserveRect(20, 20, 25, 67);

  // ----------------------------------------------------------------- objects
  // Summit: sixteen columns of the peristyle, gaps at south and north; the altar on the dais.
  c.putAll([["altar", 22, 17]]);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + Math.PI / 16;
    const x = Math.round(SUMMIT.cx + Math.cos(a) * 9.6 - 0.5), y = Math.round(SUMMIT.cy + Math.sin(a) * 9.6 - 0.5);
    if (Math.abs(x - 22.5) < 3 && (y < 14 || y > 22)) continue;
    c.put("column", x, y);
  }
  soft(c, [["portal", 22, 7], ["portal", 23, 7], ["guardian", 19, 29], ["guardian", 26, 29], ["knight", 18, 12], ["knight", 27, 12], ["lantern", 20, 26], ["lantern", 25, 26], ["obelisk", 14, 18], ["obelisk", 31, 18], ["globe", 22, 11], ["astrolabe", 24, 11], ["bonsai", 15, 22], ["bonsai", 30, 22]]);
  soft(c, [["prism", 17, 24], ["prism", 28, 24], ["monolith", 12, 18], ["monolith", 33, 18]]);
  // Cloister: sundial obelisks at the diagonals, two wing pavilions with the bell and the drum.
  soft(c, [["obelisk", 14, 38], ["obelisk", 31, 38], ["obelisk", 14, 44], ["obelisk", 31, 44], ["bell", 9, 41], ["drum", 36, 41], ["lantern", 17, 36], ["lantern", 28, 36], ["lantern", 17, 46], ["lantern", 28, 46], ["guardian", 18, 33], ["guardian", 27, 33], ["fountain", 9, 38], ["fountain", 36, 44]]);
  for (const [x, y] of [[8, 37], [37, 37], [8, 45], [37, 45]]) c.put("tree", x, y);
  // Plaza: columns line the processional way; pools get lanterns; banners are decorations.
  for (const y of [51, 54, 57]) for (const x of [17, 28]) c.put("column", x, y);
  soft(c, [["lantern", 6, 51], ["lantern", 39, 51], ["lantern", 6, 57], ["lantern", 39, 57], ["standing", 11, 50], ["standing", 34, 50], ["bonsai", 11, 58], ["bonsai", 34, 58]]);
  // The Gate of Dawn and the quay.
  soft(c, [["columnTall", 18, 63], ["columnTall", 27, 63], ["guardian", 18, 65], ["guardian", 27, 65], ["lantern", 19, 61], ["lantern", 26, 61], ["anchor", 16, 66], ["anchor", 29, 66], ["cloudShrine", 15, 62], ["cloudShrine", 30, 62]]);
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "wPale" : "sky"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // Summit: a sun mosaic of rays, symbols, braziers and offerings.
  c.deco("sunSym", 22, 18, { force: true });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; c.deco("sunSym", Math.round(22.5 + Math.cos(a) * 4 - 0.5), Math.round(18.5 + Math.sin(a) * 4 - 0.5)); }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + 0.2; c.deco(k % 2 ? "floorRune" : "constellationMark", Math.round(22.5 + Math.cos(a) * 7.6 - 0.5), Math.round(18.5 + Math.sin(a) * 7.6 - 0.5)); }
  c.decoAll([["offering", 21, 17], ["offering", 24, 17], ["incense", 20, 16], ["incense", 25, 16], ["brazier", 19, 17], ["brazier", 26, 17], ["candles", 22, 16], ["crest", 22, 9], ["banner", 20, 9], ["banner", 25, 9], ["spark", 22, 13], ["aurora", 22, 10], ["stardust", 21, 12], ["stardust", 24, 12], ["rug", 22, 20], ["rug", 23, 20], ["rug", 22, 22], ["rug", 23, 22], ["moonSym", 22, 25], ["sunSym", 22, 27], ["prayer", 18, 20], ["prayer", 27, 20], ["knot", 17, 16], ["knot", 28, 16]]);
  c.scatterDeco(["cloud", "stardust", "spark", "shard"], { region: (x, y) => D(x, y) < 12.5, count: 14, spacing: 2.4, allowOn: on("cream", "creamBlocks", "walkway", "cloud", "cloudBlue") });
  // Cloister: a radial sundial, symbols and banners on the wing pavilions.
  c.deco("circle", 22, 41, { force: true });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; c.deco(k % 3 === 0 ? "sunSym" : k % 3 === 1 ? "constellationMark" : "moonSym", Math.round(23 + Math.cos(a) * 5.2 - 0.5), Math.round(41 + Math.sin(a) * 5.2 - 0.5)); }
  c.decoAll([["banner", 17, 38], ["banner", 28, 38], ["banner", 17, 44], ["banner", 28, 44], ["prayer", 10, 40], ["prayer", 35, 40], ["offering", 9, 42], ["incense", 10, 42], ["candles", 36, 42], ["rug", 36, 40], ["rug", 35, 40], ["rug", 10, 41], ["rug", 11, 41]]);
  c.scatterDeco(["daisy", "flower", "wild", "tuft"], { region: (x, y) => y >= 36 && y <= 46 && (x <= 11 || x >= 34), count: 20, spacing: 1.7, allowOn: on("lav", "lavBlocks") });
  // Plaza: lilies on the pools, banners and prayer papers on the way.
  for (const cx of [11.5, 33.5]) c.scatterDeco(["lotus", "lily", "waterLily", "reed"], { region: (x, y) => dist(x, y, cx, 54) < 4.2, count: 9, spacing: 1.6, allowOn: on("water", "plaza", "plazaB") });
  c.decoAll([["banner", 16, 52], ["banner", 29, 52], ["banner", 16, 56], ["banner", 29, 56], ["hangLantern", 18, 50], ["hangLantern", 27, 50], ["hangLantern", 18, 58], ["hangLantern", 27, 58], ["sunSym", 22, 55], ["moonSym", 22, 51], ["floorRune", 21, 53], ["floorRune", 24, 57]]);
  c.scatterDeco(["pebbles", "wild", "tuft", "daisy"], { region: (x, y) => y >= 49 && y <= 58 && (x <= 7 || x >= 38), count: 12, spacing: 2, allowOn: on("plaza", "plazaB") });
  // Gate of Dawn and quay.
  c.decoAll([["banner", 19, 63], ["banner", 26, 63], ["crest", 22, 64], ["sunSym", 22, 62], ["incense", 20, 65], ["incense", 25, 65], ["hangLantern", 18, 61], ["hangLantern", 27, 61]]);
  c.scatterDeco(["cloud", "cloud", "stardust"], { region: () => true, count: 36, spacing: 2.6, allowOn: on("cloud", "cloudBlue") });

  // ------------------------------------------------------------------ lights
  const sunGold = "#ffe2a0", white = "#fffaf0", sky = "#cfe6ff", rose = "#ffc9b0";
  c.light(22.5, 18.5, 11, sunGold, 0.95); c.light(22.5, 18, 5, white, 0.7); c.light(22.5, 8, 4, "#fff3b8", 0.6);
  for (const [x, y] of [[13, 18], [32, 18], [22, 27], [22, 11]]) c.light(x, y, 3, sunGold, 0.4);
  c.light(22.5, 41, 7.5, sunGold, 0.8); c.light(22.5, 41, 3, white, 0.55);
  c.light(9, 41, 3.6, rose, 0.45); c.light(36, 41, 3.6, rose, 0.45);
  c.light(22.5, 54, 11, sky, 0.6); for (const cx of [11.5, 33.5]) c.light(cx, 54, 4.5, "#bfeaff", 0.5);
  c.light(22.5, 64, 7, white, 0.7); c.light(22.5, 63, 3, sunGold, 0.5);
  for (const [x, y] of [[17, 36], [28, 36], [17, 46], [28, 46], [6, 51], [39, 51], [6, 57], [39, 57], [19, 61], [26, 61], [20, 26], [25, 26]]) c.light(x, y, 2.6, "#ffe6b0", 0.42, { flicker: 0.05 });
  for (const [x, y] of [[8, 28], [37, 28], [6, 8], [39, 8], [4, 40], [41, 40], [22, 3], [22, 33]]) c.light(x, y, 4, sky, 0.34);

  const scene = {
    id: "fm26-03-dawn-ascent",
    name: "Celestial天空神殿 — 暁",
    description: "Bright dawn above the clouds: pale cream stone, gold light pouring over the summit peristyle, a cool sky-blue glow on the plaza pools.",
    coreStyle: {
      theme: "core:scene-celestial-sky", decorationDensity: 0,
      palette: { base: "#cfd8f0", secondary: "#e8d8c0", line: "#fffaf0", accent: "#ffd27a", emissive: "#fff2b0", outline: "#6a6e90", body: "#f4ecd8", surface: "#fffaf0", trim: "#e8c060", metal: "#f0c040", fabric: "#ffe0c0", detail: "#c8b890", light: "#fff6d0", leaf: "#6a9a5a", stem: "#6a5a40" }
    },
    lighting: { ambientColor: "#e8dcc8", ambientIntensity: 0.82 },
    fog: { mode: "low-ground", color: "#fff3e0", opacity: 0.12, speed: 0.02, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#ffd9a0", strength: 0.08 }, { type: "light-bloom", strength: 0.5, blur: 1.8 }, { type: "vignette", strength: 0.16 }]
  };

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "symmetry", "layered", "reveal"],
    densityClass: "sparse-monumental",
    themeStatement: "雲海を昇る天空神殿。南の雲の船着きから暁の門、反射の広場、風の回廊を経て、二つの階段を昇り切った頂に、太陽の円形列柱神殿（十六本の円柱と太陽の床紋と祭壇）が待つ。画面で最も明るく開けたマップ。",
    primaryLandmark: { description: "頂の太陽の円形列柱神殿：十六本の円柱、太陽の放射状の床紋、祭壇と暁の門の転送枠。最も強い黄金の光（半径11、0.95）を受け、軸線の遠い終点に見える", cells: [[22, 17], [22, 18]], viewOnly: false },
    anchors: {
      entry: { x: 22, y: 67, passableRequired: true, note: "南の雲の船着き" },
      primaryLandmarkAccess: { x: 22, y: 20, passableRequired: true, note: "祭壇の南、円形列柱の内側" },
      exit: null,
      secondaryLandmarks: [
        { id: "gateOfDawn", ...nearFree(c, 22, 63), note: "暁の門の円柱の間" },
        { id: "plazaPools", ...nearFree(c, 22, 54), note: "反射の広場の参道" },
        { id: "sundial", ...nearFree(c, 22, 41), note: "風の回廊の日時計" },
        { id: "bellPavilion", ...nearFree(c, 10, 41), note: "西の鐘の脇" },
        { id: "drumPavilion", ...nearFree(c, 35, 41), note: "東の太鼓の脇" },
        { id: "dawnGate", ...nearFree(c, 22, 9), note: "神殿背後の暁の門の手前" },
        { id: "poolWest", ...nearFree(c, 7, 54), note: "西の池のほとり" },
        { id: "poolEast", ...nearFree(c, 38, 54), note: "東の池のほとり" }
      ],
      activityZones: [{ id: "cloister", ...nearFree(c, 22, 38) }],
      quietZones: [{ id: "quay", ...nearFree(c, 22, 65) }, { id: "summitWalk", ...nearFree(c, 12, 22) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "gateOfDawn"], ["entry", "plazaPools"], ["entry", "sundial"], ["sundial", "bellPavilion"], ["sundial", "drumPavilion"], ["primaryLandmarkAccess", "dawnGate"], ["plazaPools", "poolWest"], ["plazaPools", "poolEast"]],
    protectedRoutes: [
      { id: "ascent", from: "entry", to: "primaryLandmarkAccess", waypoints: [[22, 67], [22, 20]], minWidth: 2, purpose: "船着きから暁の門、広場、二つの階段を経て頂の祭壇へ" }
    ],
    visualSelfQa: qa([
      "軸線の最も奥の頂に円形列柱と太陽の床紋、祭壇、最強の黄金光を置く。手前は広場と階段の余白で、遠景として主役が読める。",
      "雲海、淡いクリーム石と金帯の壁、円柱、太陽・月の紋、鐘と太鼓、反射の池。天空の神殿として読める。",
      "中央の淡い参道が船着きから頂まで一直線で、階段と段の壁が登る方向を示す。参道上にブロッキングは置かない。",
      "太陽と月の紋は頂と日時計、旗は参道、供物と香炉は祭壇、蓮は池に限定。雲の装飾は雲の床のみ。",
      "全体にsparse。広場と回廊は余白を意図として使い、頂の円柱とオブジェクトを密にする（sparse-monumental）。",
      "空は氷の壁として通れず、段の壁は金帯で縁が見える。浅い池は歩ける。",
      "最も明るい暁の色と段状の構図。夜の学院や炎・氷・闇のマップとは光量と形が異なる。",
      "axis（船着きから頂）+ symmetry（左右対称）+ layered（四つの段と二つの階段）+ reveal（昇るごとに神殿が現れる）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes };
}

export function skyTempleSource() {
  const { s, scene, review } = designSkyTemple();
  return finish(s, {
    canonicalId: "FM26-03", id: "fm26-03", name: "Celestial天空神殿",
    description: "雲海を昇る天空神殿。雲の船着きから暁の門、反射の広場、風の回廊を昇り、頂の太陽の円形列柱神殿へ。画面の最も明るい聖域。",
    tags: [...PACK_TAGS, "celestial", "temple", "axis", "layered", "reveal"],
    visualScene: scene.id, audioScene: "fantasy-celestial:audio-solar-temple-ring", scene, review
  });
}
