// FM26-09 Tidemire水没神殿 — a sunken temple reached by a square-spiral causeway.
//
// Spatial grammar: ring + reveal + landmark chain. From a mangrove marsh at the foot of the
// map a causeway crosses a tide gate and winds clockwise inward in a square spiral, between
// deep canals and stone quays, past ruined columns and coral waystations, to the Pearl Dais
// where the Giant Shell altar stands. The canals are impassable water; the marsh round the
// spiral is open wading ground. Quiet, wet and slow — the pack's contemplative map.
import { studio, decos, objs, soft, connect, dist, hsv, tint, palette, finish, nearFree, qa, PACK_TAGS } from "./common.mjs";

const W = 56, H = 46;
// Spiral legs (axis-aligned, three wide). Each leg is [x0, y0, x1, y1] and its outer side.
const LEGS = [
  [28, 33, 11, 33, "S"], [11, 33, 11, 5, "W"], [11, 5, 47, 5, "N"], [47, 5, 47, 27, "E"], [47, 27, 17, 27, "S"],
  [17, 27, 17, 11, "W"], [17, 11, 41, 11, "N"], [41, 11, 41, 21, "E"], [41, 21, 28, 21, "S"]
];
const ISLAND = { cx: 29, cy: 16.5, rx: 7.6, ry: 2.6 };
const RECT = { x0: 8, y0: 2, x1: 50, y1: 36 };

export function designTidemireTemple() {
  const s = studio({ width: W, height: H, seed: 2609 });
  const { c } = s;

  // ------------------------------------------------------------------ legend
  s.floor("gate", "tidemire", "floor-16"); s.floor("gateB", "tidemire", "floor-17"); s.floor("gateC", "tidemire", "floor-18"); s.floor("core", "tidemire", "floor-12"); s.floor("coreB", "tidemire", "floor-14"); s.floor("pearl", "tidemire", "floor-22");
  s.floor("flat", "tidemire", "floor-00"); s.floor("flatB", "tidemire", "floor-02"); s.floor("reed", "tidemire", "floor-04"); s.floor("reedB", "tidemire", "floor-06"); s.floor("drowned", "tidemire", "floor-09");
  s.floor("shallow", "std", "surface-shallow-water", hsv(0.9, 0.95)); s.floor("shallowDeep", "std", "surface-shallow-water", tint("#4fb0a8", { hsv: { hue: 0, saturation: 0.9, value: 0.8 } }));
  s.floor("mud", "std", "surface-mud", hsv(0.8, 0.8)); s.floor("bank", "std", "surface-riverbank", hsv(0.8, 0.85)); s.floor("sand", "std", "surface-sand", hsv(0.55, 0.9)); s.floor("grass", "std", "surface-grass", hsv(0.7, 0.62)); s.floor("moss", "std", "surface-moss", hsv(0.8, 0.65));
  s.wall("deep", "std", "surface-deep-water-as-wall", tint("#1a6a7a", { hsv: { hue: 0, saturation: 0.9, value: 0.85 } })); s.wall("deep2", "std", "surface-deep-water-as-wall", tint("#2a8a8a", { hsv: { hue: 0, saturation: 0.8, value: 0.75 } }));
  s.wall("quay", "std", "wall-canal", tint("#9ab8a8")); s.wall("quayB", "tidemire", "wall-12"); s.wall("coral", "std", "wall-coral", tint("#e8a090", { hsv: { hue: 0, saturation: 1.1, value: 1.0 } })); s.wall("mangrove", "std", "surface-dense-forest-as-wall", hsv(0.7, 0.55)); s.wall("root", "std", "wall-root", hsv(0.7, 0.55)); s.wall("wMarsh", "tidemire", "wall-03"); s.wall("wMarsh2", "tidemire", "wall-05");

  const pearl = { body: "#e8e0d0", surface: "#fff8f0", trim: "#e8a0b8", metal: "#d8c8a0", emissive: "#fff0e0" };
  const moss = { state: "overgrown" };
  objs(s, [
    ["shell", "giant-shell", { appearance: palette({ body: "#f2e4d4", surface: "#fff6ee", trim: "#f0a0c0", metal: "#e8d8b0", emissive: "#fff0e8" }) }], ["shell2", "giant-shell"], ["coralColumn", "coral-column"], ["coralBoulder", "coral-boulder"], ["anemone", "giant-anemone"],
    ["kelp", "kelp-trunk"], ["wreck", "shipwreck-section"], ["driftwood", "driftwood-pile"], ["rock", "tide-pool-rock"], ["mangrove", "mangrove-tree"], ["cypress", "cypress-cluster"], ["lily", "giant-lily"], ["vent", "hydrothermal-vent"],
    ["column", "stone-column", { appearance: moss }], ["columnClean", "stone-column", { appearance: palette(pearl) }], ["ruined", "ruined-column"], ["arch", "broken-arch", { appearance: moss }], ["guardian", "guardian-statue", { appearance: moss }], ["standing", "standing-stone"],
    ["lantern", "stone-lantern", { appearance: moss }], ["altar", "altar", { appearance: palette(pearl) }], ["obelisk", "magic-obelisk"], ["crystal", "crystal-cluster", { appearance: palette({ body: "#9fe8e0", surface: "#e0fffa", trim: "#30b8a8", emissive: "#c0fff0" }) }],
    ["bonsai", "bonsai-pedestal"], ["monolith", "rune-monolith"], ["bell", "temple-bell", { appearance: moss }], ["cart", "handcart"], ["crate", "crate-stack"], ["barrel", "barrel-stack"]
  ]);
  decos(s, [
    ["lily", "lily-pad"], ["duckweed", "duckweed"], ["lotus", "lotus"], ["waterLily", "water-lily"], ["reed", "reed-clump"], ["cattail", "cattail"], ["mudBubbles", "mud-bubbles"], ["mangroveShoot", "mangrove-shoot"], ["shells", "seashell-scatter"], ["starfish", "starfish"],
    ["beachgrass", "beachgrass"], ["seaweed", "seaweed"], ["kelpSprig", "kelp-sprig"], ["coral", "coral-sprig"], ["sponge", "sponge"], ["barnacles", "barnacles"], ["pearlShell", "pearl-shell"], ["foam", "tide-foam"], ["pebbles", "pebble-cluster"],
    ["fern", "fern"], ["moss", "moss-patch"], ["ivy", "ivy-sprig"], ["vine", "vine-runner"], ["hangVine", "hanging-vine"], ["tuft", "grass-tuft"], ["lichen", "lichen-patch"],
    ["candles", "candle-cluster"], ["offering", "offering-tray"], ["incense", "incense-burner"], ["ritualBowl", "ritual-bowl"], ["prayer", "prayer-paper"], ["knot", "knot-charm"], ["banner", "banner"], ["crest", "crest-plaque"], ["floorRune", "floor-rune"], ["wallRune", "wall-rune"], ["rune", "rune-glyph"],
    ["spark", "mana-spark"], ["stardust", "stardust"], ["smallCrystal", "small-crystal"], ["feather", "feather-scatter"], ["rubble", "rubble"], ["cracked", "cracked-plaster"], ["bone", "bone-fragments"], ["salt", "salt-crystals"], ["wisp", "ghost-wisp"], ["cobweb", "cobweb"], ["circle", "magic-circle"], ["moonSym", "moon-symbol"]
  ]);

  // ----------------------------------------------------------------- terrain
  c.fillAll("mangrove");
  const nz = (x, y, scale = 4, o = 2) => c.noise(x, y, scale, o);
  c.paint((x, y) => nz(x + 5, y + 9, 5, 2) > 0.52, (x, y) => (nz(x, y, 2.4, 1) > 0.55 ? "root" : "wMarsh"));
  // Marsh: everything outside the spiral rectangle (and a little inside the border) is wading ground.
  const outside = (x, y) => x < RECT.x0 || x > RECT.x1 || y > RECT.y1 || y < RECT.y0;
  const marshScore = (x, y) => Math.min(x - 1, W - 2 - x, H - 2 - y) + (nz(x, y, 4, 2) - 0.5) * 4;
  c.paint((x, y) => outside(x, y) && marshScore(x, y) >= 0.6, (x, y) => { const n = nz(x + 11, y, 3.4, 2); return n > 0.74 ? "sand" : n > 0.56 ? "mud" : n > 0.4 ? "bank" : n > 0.22 ? "shallow" : "shallowDeep"; });
  // A few deep tide pools and a gentle lagoon channel in the marsh.
  for (const [cx, cy, rx, ry] of [[4, 18, 2.4, 3.6], [53, 14, 1.8, 3], [53, 30, 2, 3], [38, 40, 4.6, 1.8], [17, 41, 3.8, 1.6], [5, 36, 2.2, 2.4]]) c.ellipse(cx, cy, rx, ry, (x, y) => (dist(x, y, cx, cy) < Math.min(rx, ry) * 0.8 ? "deep2" : "shallowDeep"));
  // The spiral region: deep canal, then paths, then quays.
  c.rect(RECT.x0, RECT.y0, RECT.x1, RECT.y1, "deep");
  c.paint((x, y) => x >= RECT.x0 && x <= RECT.x1 && y >= RECT.y0 && y <= RECT.y1 && nz(x, y, 2.6, 1) > 0.62, "deep2");
  const pathCells = new Set();
  const paintLeg = ([x0, y0, x1, y1]) => {
    for (let y = Math.min(y0, y1) - 1; y <= Math.max(y0, y1) + 1; y++) for (let x = Math.min(x0, x1) - 1; x <= Math.max(x0, x1) + 1; x++) {
      const horizontal = y0 === y1;
      if (horizontal ? (Math.abs(y - y0) > 1 || x < Math.min(x0, x1) - 1 || x > Math.max(x0, x1) + 1) : (Math.abs(x - x0) > 1 || y < Math.min(y0, y1) - 1 || y > Math.max(y0, y1) + 1)) continue;
      pathCells.add(`${x},${y}`);
      c.set(x, y, nz(x, y, 2.2, 1) > 0.72 ? "gateC" : nz(x + 3, y, 2.4, 1) > 0.5 ? "gateB" : "gate");
    }
  };
  for (const leg of LEGS) paintLeg(leg);
  // Quays: canal cells touching a path become stone embankment, with some coral growth.
  const quay = [];
  for (let y = RECT.y0; y <= RECT.y1; y++) for (let x = RECT.x0; x <= RECT.x1; x++) {
    if (c.isFloorAt(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.isFloorAt(x + dx, y + dy) && pathCells.has(`${x + dx},${y + dy}`))) quay.push([x, y]);
  }
  for (const [x, y] of quay) c.set(x, y, nz(x, y, 2, 1) > 0.78 ? "coral" : nz(x + 7, y, 2.2, 1) > 0.5 ? "quay" : "quayB");
  // The Pearl Dais: an ellipse of paving in the middle of the spiral, ringed by its own quay.
  const inIsland = (x, y, extra = 0) => ((x + 0.5 - ISLAND.cx) / (ISLAND.rx + extra)) ** 2 + ((y + 0.5 - ISLAND.cy) / (ISLAND.ry + extra)) ** 2 <= 1;
  c.paint((x, y) => inIsland(x, y, 0.9) && !c.isFloorAt(x, y), (x, y) => (nz(x, y, 2, 1) > 0.5 ? "quay" : "quayB"));
  c.paint((x, y) => inIsland(x, y), (x, y) => (inIsland(x, y, -1.4) ? "pearl" : (nz(x, y, 2.2, 1) > 0.5 ? "core" : "coreB")));
  c.rect(27, 19, 29, 20, "gateB"); // the stair from the last leg up to the dais
  c.rect(27, 19, 29, 19, "gateC");
  // Entry: the tide gate crossing the south canal from the marsh.
  c.rect(26, 34, 30, 38, "gateB"); c.rect(26, 36, 30, 36, "gateC");
  c.paint((x, y) => x >= 24 && x <= 32 && y >= 38 && y <= 44, (x, y) => (nz(x, y, 2.4, 1) > 0.6 ? "reedB" : "reed"));
  c.seal("mangrove");
  // Sanity: spiral stays closed — the canal ring around the island must have no floor except the stair.

  // ---------------------------------------------------------------- reserves
  const centre = ([x0, y0, x1, y1]) => [x0, y0, x1, y1];
  const routes = { spiral: [[28, 43], [28, 33], [11, 33], [11, 5], [47, 5], [47, 27], [17, 27], [17, 11], [41, 11], [41, 21], [28, 21], [28, 19]] };
  c.reservePath(routes.spiral, 1);
  // Reserve the centre lane and the inner edge of every leg; the outer edge is for columns.
  for (const [x0, y0, x1, y1, outer] of LEGS) {
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1), top = Math.min(y0, y1), bottom = Math.max(y0, y1);
    if (y0 === y1) { const inner = outer === "N" ? y0 + 1 : y0 - 1; c.reserveRect(lo - 1, Math.min(y0, inner), hi + 1, Math.max(y0, inner)); }
    else { const inner = outer === "W" ? x0 + 1 : x0 - 1; c.reserveRect(Math.min(x0, inner), top - 1, Math.max(x0, inner), bottom + 1); }
  }
  c.reserveRect(27, 19, 29, 22); c.reserveRect(27, 33, 29, 43);

  // ----------------------------------------------------------------- objects
  // The Giant Shell altar and its court on the Pearl Dais.
  c.putAll([["shell", 28, 15]]);
  soft(c, [["columnClean", 24, 15], ["columnClean", 33, 15], ["columnClean", 24, 18], ["columnClean", 33, 18], ["coralColumn", 26, 14], ["coralColumn", 31, 14], ["coralBoulder", 22, 16], ["coralBoulder", 35, 16], ["guardian", 25, 17], ["guardian", 32, 17], ["altar", 28, 17], ["crystal", 29, 13], ["bonsai", 23, 17], ["bonsai", 34, 17]]);
  // Columns along the outer edge of every leg, every fifth cell; waystations at the corners.
  for (const [x0, y0, x1, y1, outer] of LEGS) {
    const horizontal = y0 === y1, dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    const len = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    for (let t = 3; t < len - 1; t += 5) {
      const x = x0 + dx * t, y = y0 + dy * t;
      const ox = horizontal ? x : (outer === "W" ? x - 1 : x + 1), oy = horizontal ? (outer === "N" ? y - 1 : y + 1) : y;
      c.put(t % 10 === 3 ? "column" : "ruined", ox, oy);
    }
  }
  // Waystations: standing stones, lanterns and an arch at each turn of the spiral.
  soft(c, [["arch", 26, 35], ["arch", 30, 35], ["column", 26, 36], ["column", 30, 36], ["lantern", 26, 38], ["lantern", 30, 38], ["guardian", 26, 41], ["guardian", 30, 41]]);
  soft(c, [["standing", 10, 34], ["lantern", 10, 4], ["standing", 48, 4], ["lantern", 48, 28], ["standing", 16, 28], ["lantern", 16, 10], ["standing", 42, 10], ["lantern", 42, 22], ["bell", 32, 22]]);
  // Marsh: mangroves, cypress, giant lilies, wreck, anemones, driftwood, vents.
  const wade = ch => [c.tok("shallow"), c.tok("shallowDeep"), c.tok("mud"), c.tok("bank"), c.tok("sand")].includes(ch);
  soft(c, [["wreck", 5, 40], ["anemone", 20, 41], ["anemone", 45, 41], ["driftwood", 6, 38], ["driftwood", 49, 43], ["vent", 3, 24], ["vent", 52, 22], ["coralBoulder", 12, 42], ["coralBoulder", 42, 43], ["coralColumn", 24, 43], ["coralColumn", 33, 43], ["shell2", 51, 38], ["crate", 4, 41], ["barrel", 7, 40], ["cart", 9, 43], ["kelp", 50, 33], ["kelp", 3, 30]]);
  c.scatter(["mangrove", "cypress", "mangrove", "lily", "rock", "kelp"], { region: (x, y) => outside(x, y) && !(x >= 23 && x <= 33 && y >= 36), count: 28, spacing: 3.2, allowOn: wade });
  c.scatter(["rock", "coralBoulder", "driftwood"], { region: (x, y) => outside(x, y), count: 14, spacing: 3, allowOn: wade });
  connect(c, (x, y) => (c.isFloorAt(x, y) ? "mangrove" : "deep"));

  // -------------------------------------------------------------- decoration
  const on = (...names) => ch => names.map(n => c.tok(n)).includes(ch);
  // Pearl Dais: offerings, shells, a rune circle under the altar, drifting sparks.
  c.decoAll([["circle", 28, 17], ["offering", 27, 17], ["incense", 26, 16], ["incense", 31, 16], ["candles", 25, 16], ["candles", 32, 16], ["pearlShell", 26, 15], ["pearlShell", 31, 15], ["crest", 29, 14], ["banner", 24, 14], ["banner", 33, 14], ["ritualBowl", 29, 17], ["prayer", 24, 17], ["prayer", 33, 17], ["knot", 23, 16], ["knot", 34, 16], ["spark", 28, 14], ["stardust", 27, 14], ["stardust", 30, 14], ["wallRune", 28, 13]]);
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; c.deco(k % 2 ? "floorRune" : "shells", Math.round(29 + Math.cos(a) * 6 - 0.5), Math.round(16.5 + Math.sin(a) * 2 - 0.5)); }
  c.scatterDeco(["shells", "starfish", "pearlShell", "coral", "foam"], { region: (x, y) => inIsland(x, y), count: 12, spacing: 1.8, allowOn: on("pearl", "core", "coreB") });
  // The causeway: runes at every turn, moss and shells, tide foam where the quay meets water.
  const turns = LEGS.map(([x0, y0]) => [x0, y0]);
  for (const [x, y] of turns) { c.deco("floorRune", x, y); }
  c.decoAll([["moonSym", 28, 35], ["banner", 27, 35], ["banner", 29, 35], ["incense", 27, 38], ["incense", 29, 38], ["candles", 28, 40]]);
  c.scatterDeco(["moss", "shells", "foam", "lichen", "ivy", "pebbles", "barnacles", "seaweed", "pearlShell"], { region: (x, y) => pathCells.has(`${x},${y}`), count: 110, spacing: 2.2, allowOn: on("gate", "gateB", "gateC") });
  c.scatterDeco(["cracked", "rubble", "cobweb", "moss", "salt"], { region: (x, y) => pathCells.has(`${x},${y}`), count: 30, spacing: 3, allowOn: on("gate", "gateB", "gateC") });
  // Marsh: lilies, reeds, bubbles, shells, seaweed.
  c.scatterDeco(["lily", "duckweed", "lotus", "waterLily", "reed", "cattail", "mudBubbles", "seaweed", "kelpSprig", "mangroveShoot", "beachgrass", "shells", "starfish", "coral", "sponge", "foam", "tuft"], { region: (x, y) => outside(x, y) && !(x >= 24 && x <= 32 && y >= 38), count: 150, spacing: 1.5, allowOn: wade });
  c.scatterDeco(["reed", "beachgrass", "tuft", "shells", "pebbles"], { region: (x, y) => x >= 24 && x <= 32 && y >= 38, count: 8, spacing: 2, allowOn: on("reed", "reedB") });
  c.scatterDeco(["spark", "wisp", "stardust"], { region: (x, y) => outside(x, y), count: 10, spacing: 3.5, allowOn: wade });

  // ------------------------------------------------------------------ lights
  const teal = "#8fe8e0", pearlW = "#fff0e0", green = "#a8ffd0", blue = "#9fd8ff", warm = "#ffd8a0";
  c.light(29, 16.5, 9.5, pearlW, 0.9); c.light(28.5, 15.5, 4, "#fffaf0", 0.75); c.light(29, 14, 3, "#ffc8e0", 0.4);
  for (const [x, y] of [[24, 15], [33, 15], [24, 18], [33, 18]]) c.light(x, y, 2.6, teal, 0.4);
  for (const [x, y] of [[28, 38], [28, 36], [11, 20], [29, 5], [47, 16], [32, 27], [17, 19], [29, 11], [41, 16], [34, 21], [11, 33], [22, 33], [38, 27]]) c.light(x, y, 4.2, teal, 0.42);
  for (const [x0, y0] of LEGS.map(l => [l[0], l[1]])) c.light(x0, y0, 3.6, warm, 0.36, { flicker: 0.08 });
  for (const [x, y] of [[4, 18], [53, 14], [53, 30], [38, 40], [17, 41], [5, 36]]) c.light(x, y, 4, blue, 0.4);
  for (const [x, y] of [[5, 40], [20, 41], [45, 41], [51, 38], [3, 24], [52, 22], [8, 8], [49, 8], [8, 28], [49, 38]]) c.light(x, y, 3, green, 0.3, { flicker: 0.1 });
  c.light(28, 42, 6, teal, 0.5);

  const scene = {
    id: "fm26-09-tide-haze",
    name: "Tidemire水没神殿 — 潮の霞",
    description: "Blue-green daylight filtered through haze: pearl-white light at the altar, teal glimmer on every canal, low mist over the marsh.",
    coreStyle: {
      theme: "core:scene-waterways-coast", decorationDensity: 0,
      palette: { base: "#14343a", secondary: "#24565a", line: "#d8fff4", accent: "#6fe8d8", emissive: "#e0fff4", outline: "#08181c", body: "#c8d8c8", surface: "#eef8ee", trim: "#9ab8a8", metal: "#a8c0b8", fabric: "#a0c8c0", detail: "#6ab0a8", light: "#f0fff0", leaf: "#4a8a6a", stem: "#4a5a40" }
    },
    lighting: { ambientColor: "#12303a", ambientIntensity: 0.52 },
    fog: { mode: "low-ground", color: "#8fe0d8", opacity: 0.14, speed: 0.02, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#6fe0d0", strength: 0.12 }, { type: "light-bloom", strength: 0.4, blur: 1.6 }, { type: "vignette", strength: 0.34 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "reveal", "landmark-chain"],
    densityClass: "sparse-contemplative",
    themeStatement: "潮に沈んだ神殿。南のマングローブの湿地から潮の門をくぐると、石の参道が深い運河の間を時計回りに四角い螺旋を描いて内へ進み、苔むした円柱と運河の石岸を過ぎて、真珠の壇の巨大な貝の祭壇に至る。運河は渡れない深い水、湿地は歩ける浅瀬。",
    primaryLandmark: { description: "真珠の壇の巨大な貝の祭壇（2×2）。螺旋の参道の終点で、画面で最も強い真珠色の光（半径9.5、0.9）を受ける。参道の途中から何度も壇が内側に見え、近づく", cells: [[28, 15]], viewOnly: false },
    anchors: {
      entry: { x: 28, y: 43, passableRequired: true, note: "南の湿地、潮の門の手前" },
      primaryLandmarkAccess: { x: 28, y: 19, passableRequired: true, note: "祭壇への最後の階段、真珠の壇の入口" },
      exit: null,
      secondaryLandmarks: [
        { id: "tideGate", ...nearFree(c, 28, 36), note: "潮の門の石アーチ" },
        { id: "westQuay", x: 11, y: 20, note: "最初の曲がり、西の石岸" },
        { id: "northQuay", x: 29, y: 5, note: "北の長い石岸" },
        { id: "eastQuay", x: 47, y: 16, note: "東の石岸" },
        { id: "innerWest", x: 17, y: 19, note: "二周目の西の石岸" },
        { id: "innerBell", x: 33, y: 21, note: "三周目、鐘のそば" },
        { id: "wreck", ...nearFree(c, 7, 41), note: "湿地の座礁船" },
        { id: "anemoneBed", ...nearFree(c, 44, 41), note: "湿地のイソギンチャクの床" }
      ],
      activityZones: [{ id: "marshSouth", ...nearFree(c, 28, 42) }],
      quietZones: [{ id: "marshWest", ...nearFree(c, 4, 12) }, { id: "marshEast", ...nearFree(c, 52, 36) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "tideGate"], ["entry", "westQuay"], ["entry", "northQuay"], ["entry", "eastQuay"], ["entry", "innerWest"], ["entry", "innerBell"], ["entry", "wreck"], ["entry", "anemoneBed"]],
    protectedRoutes: [
      { id: "spiral", from: "entry", to: "primaryLandmarkAccess", waypoints: [[28, 43], [28, 33], [11, 33], [11, 5], [47, 5], [47, 27], [17, 27], [17, 11], [41, 11], [41, 21], [28, 21], [28, 19]], minWidth: 2, purpose: "潮の門から時計回りの四角い螺旋の参道を内へ、巨大な貝の祭壇へ", narrowIntent: "三マス幅の参道の外縁に円柱が並ぶ" }
    ],
    visualSelfQa: qa([
      "螺旋の終点に巨大な貝の祭壇を置き、最強の真珠色の光で照らす。運河と石岸が螺旋の形を描き、画面全体の構図が中心を指す。",
      "運河の深い水、石岸と苔むした円柱、潮の門、湿地のマングローブと座礁船、イソギンチャクと貝。水没した神殿として読める。",
      "三マス幅の石の参道が深い水の壁と石岸ではっきり縁取られ、角ごとの灯りが進行方向を示す。",
      "貝と珊瑚は祭壇と湿地、蓮と睡蓮は湿地の水、蝋燭と供物は祭壇と門に限定。参道の苔と貝は石の上のみ。",
      "疎で静かなマップ。参道の外の湿地は低密度、祭壇の壇は小さく密にする（sparse-contemplative）。",
      "運河は深い水の壁として通れず、石岸が縁を示す。浅瀬は歩ける。",
      "青緑の霞、四角い螺旋と運河の構図。軸線・円・島・森・都市のどれとも異なる。",
      "ring（螺旋の周回）+ reveal（周回ごとに祭壇が現れる）+ landmark-chain（門、岸、鐘、壇）。"
    ]),
    intendedEnclosures: []
  };
  return { s, c, scene, review, routes, pathCells };
}

export function tidemireTempleSource() {
  const { s, scene, review } = designTidemireTemple();
  return finish(s, {
    canonicalId: "FM26-09", id: "fm26-09", name: "Tidemire水没神殿",
    description: "潮に沈んだ神殿。マングローブの湿地から潮の門をくぐり、深い運河の間を四角い螺旋の石の参道で内へ進むと、真珠の壇に巨大な貝の祭壇が待つ。",
    tags: [...PACK_TAGS, "tidemire", "temple", "water", "ring", "reveal", "landmark-chain"],
    visualScene: scene.id, audioScene: "fantasy-tidemire:audio-drowned-city", scene, review
  });
}
