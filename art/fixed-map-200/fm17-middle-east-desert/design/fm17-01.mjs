// FM17-01 オアシス都市 — a walled trade city built in a ring around its spring lake.
//
// The dry world ends at the wall. Inside it everything leans toward the water: a
// turquoise lake with a stone island and a turquoise-domed spring pavilion (the
// Primary Landmark) at its heart, a causeway of pale slabs running south to the
// shore, a palm and flower garden around the lake, a paved boulevard around the
// garden, and beyond it the mud-brick quarters, the date orchards in the north-east
// fed by a channel from the lake, a market court by the south gate and a domed
// bathhouse in the south-west. Outside the gate the caravan road dives back into
// bare dunes. Ring + Hub + Organic; the game spawns at the foot of the causeway.
import { PACKAGE, Canvas, BASE_PALETTE, desertKit, dome, makeScene, minaret, mosaic, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, curve, debugDump, toSource, townBand } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 60;
const LX = 36, LY = 24;                 // the lake and the pavilion

export function designOasisCity() {
  const c = new Canvas({ width: W, height: H, seed: 1701 });
  desertKit(c);

  // ================================================================ terrain
  // the open desert outside the city: sand with wind-lit and shaded dune faces
  c.fillAll("sand");
  c.paint((x, y) => c.noise(x, y, 7, 3) > 0.56, "sandPale");
  c.paint((x, y) => c.noise(x + 40, y, 6, 2) > 0.68, "sandWarm");
  // the city wall: a thick sandstone ring with a pale top edge and a gate on the south side
  c.rect(3, 3, 68, 50, "sandstone");
  c.rect(5, 5, 66, 48, "sandPale");
  c.paint((x, y) => x >= 5 && x <= 66 && y >= 5 && y <= 48 && c.noise(x, y, 4, 2) > 0.62, "sand");
  for (let x = 3; x <= 68; x++) { c.set(x, 3, x % 2 ? "sandstonePale" : "sandstone"); c.set(x, 50, x % 2 ? "sandstoneShade" : "sandstoneWarm"); }
  for (let y = 3; y <= 50; y++) { c.set(3, y, y % 2 ? "sandstonePale" : "sandstone"); c.set(68, y, y % 2 ? "sandstoneShade" : "sandstoneWarm"); }
  // the lake: shallow rim, deeper turquoise, a closed deep core and the island
  c.ellipse(LX, LY, 21.5, 14.2, "slab");                         // boulevard
  c.ellipse(LX, LY, 19, 11.8, "grass");                          // lake garden
  c.paint((x, y) => c.noise(x + 5, y, 3, 2) > 0.7, () => "grassDeep");
  c.ellipse(LX, LY, 15.5, 9.4, "shallow");
  c.ellipse(LX, LY, 13, 7.4, "shallowDeep");
  c.ellipse(LX, LY, 10, 5.4, "deepWater");
  c.ellipse(LX, LY - 0.4, 5.4, 3.5, "deepWaterDark");
  c.ellipse(LX, LY - 0.2, 6.6, 4.1, "slab");                     // island
  c.ellipse(LX, LY + 0.5, 4.8, 2.6, "tileWhite");
  mosaic(c, { x0: LX - 4, y0: LY + 1, x1: LX + 4, y1: LY + 3, pattern: "diamond", a: "tileWhite", b: "turquoise", cell: 1.4 });
  // the causeway: three slabs wide from the island steps to the south shore, balustraded by columns
  c.rect(LX - 1, LY + 3, LX + 1, LY + 12, "slab");
  c.rect(LX - 1, LY + 5, LX + 1, LY + 12, "slabWarm");
  mosaic(c, { x0: LX - 1, y0: LY + 4, x1: LX + 1, y1: LY + 12, pattern: "stripes", a: "slab", b: "tileWhite", cell: 1 });
  // the pavilion: a turquoise dome on a white drum, gold finial, small domed corner kiosks
  dome(c, { cx: LX, yb: LY + 1, radius: 5, drumRows: 2, drum: "lime", tones: ["domeGold", "domeGoldB"], ribs: false, edge: "sandstoneShade", crown: "wTileWhite", tall: 1.5 });
  for (const dx of [-5, 5]) dome(c, { cx: LX + dx, yb: LY + 1, radius: 1, drumRows: 1, tones: ["domeTurq", "domeTurqB"], crown: "domeTurqLight", finial: "domeGold", drum: "lime", ribs: false });
  // the four water channels: south-west cistern, north-east irrigation run to the orchards
  const run = curve([[LX + 14, LY - 7], [LX + 18, LY - 10], [LX + 22, LY - 13], [LX + 24, LY - 16], [LX + 24, LY - 17.5]], 14);
  c.stroke(run, 1.1, "canalWater", { seed: 3 });
  c.stroke(run, 2, "bank", { seed: 4 });
  c.stroke(run, 1.0, "canalWater", { seed: 5 });
  c.rect(LX + 21, 7, LX + 31, 10, "canalWater");                // the orchard pond
  // ---- the quarters
  // west and east strips, north and south bands are filled with houses along lanes
  const doors = [];
  doors.push(...townBand(c, { x0: 6, x1: 15, y0: 6, y1: 10, seed: 11, skip: [[11, 11]] }));
  doors.push(...townBand(c, { x0: 6, x1: 16, y0: 13, y1: 17, seed: 12, skip: [[10, 10]] }));
  doors.push(...townBand(c, { x0: 6, x1: 13, y0: 21, y1: 25, seed: 13, skip: [[9, 9]] }));
  doors.push(...townBand(c, { x0: 6, x1: 13, y0: 29, y1: 33, seed: 14, skip: [[10, 10]] }));
  doors.push(...townBand(c, { x0: 6, x1: 13, y0: 37, y1: 41, seed: 15 }));
  doors.push(...townBand(c, { x0: 22, x1: 33, y0: 6, y1: 9, seed: 16, skip: [[28, 28]] }));
  doors.push(...townBand(c, { x0: 56, x1: 66, y0: 28, y1: 32, seed: 17, skip: [[61, 61]] }));
  doors.push(...townBand(c, { x0: 58, x1: 66, y0: 21, y1: 25, seed: 18 }));
  doors.push(...townBand(c, { x0: 58, x1: 66, y0: 36, y1: 40, seed: 19, skip: [[62, 62]] }));
  doors.push(...townBand(c, { x0: 17, x1: 26, y0: 40, y1: 44, seed: 20, skip: [[21, 21]] }));
  doors.push(...townBand(c, { x0: 6, x1: 18, y0: 43, y1: 47, seed: 21, skip: [[12, 12]] }));
  // lanes between bands: sand and dirt, pale where the sun reaches, shaded under the walls
  for (const y of [11, 12, 18, 19, 20, 26, 27, 28, 34, 35, 36, 42]) for (let x = 5; x <= 20; x++) if (c.get(x, y) === c.tok("sandPale") && (x + y) % 3 === 0) c.set(x, y, "sandShade");
  // the orchard: irrigated garden soil with rows of date palms
  c.rect(52, 6, 66, 19, "garden");
  c.paint((x, y) => x >= 52 && x <= 66 && y >= 6 && y <= 19 && c.noise(x, y, 3, 2) > 0.55, "grassDeep");
  c.rect(52, 12, 66, 12, "canalWater"); c.rect(52, 18, 66, 18, "canalWater"); c.rect(58, 6, 58, 19, "canalWater");
  // the south gate: two sandstone towers, a paved passage through the wall and a plaza inside
  c.rect(26, 43, 31, 50, "sandstoneWarm"); c.rect(41, 43, 46, 50, "sandstoneWarm");
  for (let y = 43; y <= 50; y++) for (const x of [26, 31, 41, 46]) c.set(x, y, "sandstoneShade");
  for (const [x0, x1] of [[27, 30], [42, 45]]) { c.rect(x0, 43, x1, 44, "parapet"); c.set(x0 + 1, 46, "windowLit"); c.set(x0 + 2, 46, "windowLit"); c.rect(x0, 47, x1, 47, "sandstoneRose"); }
  c.rect(32, 44, 40, 50, "slab");                                // passage
  c.rect(33, 46, 39, 49, "slabWarm");
  mosaic(c, { x0: 31, y0: 37, x1: 41, y1: 43, pattern: "diamond", a: "tileWhite", b: "turquoise", cell: 1.5 });
  // ---- the market court, south-east (stalls on a brick floor, one blue awning band)
  c.rect(46, 36, 57, 47, "brickPale");
  c.paint((x, y) => x >= 46 && x <= 57 && y >= 36 && y <= 47 && c.noise(x, y, 2, 2) > 0.6, "brick");
  for (let x = 46; x <= 57; x++) c.set(x, 35, x % 2 ? "clothIndigo" : "clothCream");
  // ---- the bathhouse, south-west: a white dome and a low court
  c.rect(17, 41, 27, 47, "terracotta");
  c.rect(18, 46, 26, 47, "lime"); c.set(22, 47, "door");
  dome(c, { cx: 22, yb: 45, radius: 3, tones: ["domeWhite", "domeWhiteB"], crown: "domeWhite", finial: "domeGold", drum: "lime", drumRows: 1 });
  // ---- the watchtower, north-west
  minaret(c, { cx: 20, yb: 12, height: 9, width: 3, shaft: "sandstonePale" });
  // ---- outside the gate: the caravan road, dunes in the margins
  c.rect(30, 51, 42, 58, "sand");
  c.stroke(curve([[36, 51], [35, 54], [37, 57]], 8), 3.2, "trail", { seed: 6 });
  c.paint((x, y) => y >= 51 && ((x < 27 || x > 45) || y >= 57) && c.noise(x, y, 4, 3) > 0.5, "duneMid");
  c.paint((x, y) => y >= 51 && c.noise(x + 9, y, 3, 2) > 0.7 && c.isWall(c.get(x, y)), "duneShade");
  c.paint((x, y) => y >= 51 && (x < 3 || x > 68) && c.noise(x, y + 20, 5, 2) > 0.62, "duneLit");
  c.seal("duneShade");

  // ---------------------------------------------------------------- landmark first
  // the spring pavilion's honour guard and the lanterns on the island steps
  placeAll(c, [["fountain", LX - 3, LY + 2], ["fountain", LX + 3, LY + 2], ["lantern", LX - 5, LY + 3], ["lantern", LX + 5, LY + 3]]);
  for (let y = LY + 4; y <= LY + 12; y += 2) placeAll(c, [["columnTurq", LX - 2, y], ["columnTurq", LX + 2, y]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 36, 57), access = near(c, LX, LY + 3), watch = near(c, 20, 15), orchard = near(c, 59, 14), market = near(c, 51, 41), bath = near(c, 22, 48), pond = near(c, LX + 25, 9);
  const gate = near(c, 36, 47);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toLake: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 3 }),
    toMarket: routeBetween(c, [gate.x, gate.y], [market.x, market.y], { wide: 2 }),
    toBath: routeBetween(c, [gate.x, gate.y], [bath.x, bath.y], { wide: 2 }),
    toWatch: routeBetween(c, [access.x, access.y], [watch.x, watch.y], { wide: 2 }),
    toOrchard: routeBetween(c, [access.x, access.y], [orchard.x, orchard.y], { wide: 2 }),
    toPond: routeBetween(c, [orchard.x, orchard.y], [pond.x, pond.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the lake garden: palms in a loose ring, benches and fruit trees at the water
  ringPlace(c, ["palmBright", "palm", "palmBright", "palm"], LX, LY, 17.5, 20, { phase: 8, squash: 0.62 });
  c.scatter(["palm", "palmBright", "olive"], { region: (x, y) => ((x - LX) / 18.5) ** 2 + ((y - LY) / 11.4) ** 2 < 1 && ((x - LX) / 16.2) ** 2 + ((y - LY) / 10) ** 2 > 1, count: 12, spacing: 3 });
  // the orchard: date palms in orderly rows between the channels
  for (let y = 7; y <= 17; y += 5) for (let x = 53; x <= 65; x += 3) placeAll(c, [[(x + y) % 2 ? "palmBright" : "palm", x, y]]);
  // the boulevard: stone benches and lanterns, a monument at each compass point
  placeAll(c, [["benchStone", LX - 14, LY + 12], ["benchStone", LX + 14, LY + 12], ["benchStone", LX - 20, LY], ["benchStone", LX + 20, LY], ["benchStone", LX - 12, LY - 12], ["benchStone", LX + 12, LY - 12]]);
  placeAll(c, [["lantern", LX - 18, LY + 8], ["lantern", LX + 18, LY + 8], ["lantern", LX - 18, LY - 8], ["lantern", LX + 18, LY - 8], ["obelisk", LX, LY - 14]]);
  // the gate: guardian statues in the passage mouth, banners on the towers
  placeAll(c, [["guardian", 32, 45], ["guardian", 40, 45], ["column", 32, 48], ["column", 40, 48]]);
  // the market court: stalls in a ring, a well at its heart, barrels and crates behind
  placeAll(c, [["stallRed", 47, 37], ["stallSaffron", 52, 37], ["stallIndigo", 47, 43], ["stallTeal", 55, 43], ["stallCream", 55, 37], ["well", 51, 41], ["barrels", 49, 40], ["crates", 53, 40], ["cart", 50, 46], ["longTableFruit", 53, 45]]);
  // the bathhouse court and the lanes: water jars, a cistern, shaded benches
  placeAll(c, [["bench", 19, 45], ["bench", 25, 45], ["well", 29, 41], ["barrels", 16, 40], ["cart", 24, 39]]);
  // quarters: shade-giving fig trees at the alley mouths, jars and carts against the walls
  placeAll(c, [["fig", 11, 11], ["sycamore", 10, 19], ["sycamore", 9, 27], ["palm", 15, 35], ["fig", 12, 41], ["palm", 28, 12], ["barrels", 14, 20], ["cart", 14, 34], ["crates", 17, 28]]);
  placeAll(c, [["well", 60, 27], ["bench", 57, 34], ["barrels", 66, 35], ["crates", 57, 26], ["palm", 60, 34], ["sycamore", 63, 19]]);
  // outside the gate: milestones, thorn scrub, a dead palm and a resting cart
  placeAll(c, [["stele", 31, 53], ["stele", 41, 53], ["scrub", 24, 55], ["scrubDead", 47, 54], ["cactus", 22, 52], ["cactusRound", 50, 56], ["palmDead", 18, 57], ["cart", 40, 55], ["rockSpire", 8, 54], ["rockSpireRose", 62, 56]]);
  const repair = c.ensureConnected(() => "sandstoneShade");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the pavilion steps and the island: offerings of the spring, rugs and cushions in the kiosks
  placeDecos(c, [["lotus", LX - 4, LY + 3], ["lotus", LX + 4, LY + 3], ["incense", LX - 3, LY + 4], ["incense", LX + 3, LY + 4], ["inlay", LX, LY + 2], ["foam", LX - 7, LY + 2], ["foam", LX + 7, LY + 2]]);
  // the lake: lotus and water lilies on the sheltered side, reeds along the bank
  c.scatterDeco(["waterLily", "lilyPad", "lotus", "duckweed"], { region: (x, y) => ((x - LX) / 15) ** 2 + ((y - LY) / 9) ** 2 < 1, count: 36, spacing: 1.6, allowOn: on("shallow", "shallowDeep") });
  c.scatterDeco(["reed", "cattail"], { region: (x, y) => ((x - LX) / 16.5) ** 2 + ((y - LY) / 10.2) ** 2 < 1.1 && ((x - LX) / 14.5) ** 2 + ((y - LY) / 8.8) ** 2 > 0.95, count: 26, spacing: 1.8, allowOn: on("shallow", "grass") });
  // the lake garden: flower borders, roses and herbs, kept clear of the boulevard
  c.scatterDeco(["flower", "rose", "daisy", "flowerbed", "herbs", "tulip"], { region: (x, y) => ((x - LX) / 19) ** 2 + ((y - LY) / 11.8) ** 2 < 1, count: 46, spacing: 1.8, allowOn: on("grass", "grassDeep") });
  // the orchard: crop rows, melons and berries beside the irrigation channels
  c.scatterDeco(["crop", "melon", "berry", "herbs", "wheat"], { region: (x, y) => x >= 52 && x <= 66 && y >= 6 && y <= 19, count: 32, spacing: 1.7, allowOn: on("garden", "grassDeep") });
  c.scatterDeco(["reed", "cattail", "lilyPad"], { region: (x, y) => x >= 50 && x <= 66 && y >= 6 && y <= 20, count: 10, spacing: 2.4, allowOn: on("canalWater", "bank") });
  // the market court: what is sold at each stall, scales and signs, the baker's tray
  placeDecos(c, [["fruit", 49, 38], ["cloth", 53, 38], ["pottery", 48, 44], ["food", 56, 44], ["scale", 52, 42], ["sign", 50, 36], ["coin", 54, 41], ["basket", 48, 41], ["bread", 55, 39], ["sack", 52, 44], ["goods", 47, 38], ["goods", 56, 38]]);
  // doors: a hanging lantern at every other door, a jar or a mat before the rest
  doors.forEach(([x, y, facing], index) => { const [dx, dy] = facing === "s" ? [0, 1] : [0, -1]; c.deco(index % 2 ? "lantern" : "pot", x + dx, y + dy); });
  // lanes: dry tumbleweed and a rug drying over a rail, kept to the shade
  c.scatterDeco(["pot", "basket", "rope", "sack", "bucket", "pebbles", "desertGrass"], { region: (x, y) => c.get(x, y) === c.tok("sandPale") || c.get(x, y) === c.tok("sandShade"), count: 34, spacing: 2.6, allowOn: on("sandPale", "sandShade", "sand") });
  // the gate and the boulevard: banners and lanterns, an inlay at the plaza heart
  placeDecos(c, [["banner", 33, 44], ["banner", 39, 44], ["lantern", 31, 48], ["lantern", 41, 48], ["inlay", 36, 39], ["inlay", 34, 41], ["inlay", 38, 41]]);
  // outside: the desert is bare — tumbleweed, bones, a lone sprout, sun-bleached salt
  c.scatterDeco(["tumbleweed", "desertGrass", "bones", "sprout", "salt", "pebbles"], { region: (x, y) => y >= 51, count: 26, spacing: 2.8, allowOn: on("sand", "sandPale", "sandWarm", "trail") });

  // ================================================================ lights
  c.light(LX + 0.5, LY - 1.5, 9, "#bff3ea", 0.7);                       // the pavilion over the water
  c.light(LX + 0.5, LY + 3.5, 5, "#fff0c0", 0.5);
  for (const [x, y] of [[LX - 17.5, LY + 8.5], [LX + 18.5, LY + 8.5], [LX - 17.5, LY - 7.5], [LX + 18.5, LY - 7.5]]) c.light(x, y, 3.6, "#ffd890", 0.55, { flicker: 0.04 });
  c.light(36.5, 47.5, 6, "#ffd890", 0.55, { flicker: 0.04 });          // the gate
  c.light(51.5, 41.5, 6, "#ffcf8a", 0.5);                               // the market
  c.light(22.5, 43.5, 4.5, "#dcf0ff", 0.5);                             // the bathhouse
  c.light(59.5, 12.5, 7, "#d8f0a8", 0.45);                              // the orchard
  c.light(20.5, 7.5, 4, "#ffe0a0", 0.5, { flicker: 0.05 });            // watchtower lamp
  doors.filter((_, index) => index % 5 === 0).forEach(([x, y]) => c.light(x + 0.5, y + 1.5, 2.8, "#ffd48a", 0.4, { flicker: 0.05 }));

  const scene = makeScene({
    id: "fm17-01-oasis-noon",
    name: "オアシス都市 — 昼の湖",
    description: "Hard desert noon outside, cool green water inside: turquoise lake light spilling over pale slabs, long shade under the palms and a warm haze over the walls.",
    palette: { ...BASE_PALETTE, base: "#6a8a6c", secondary: "#c8b078", accent: "#2caea4", emissive: "#fff2c0", surface: "#f0e0b8", leaf: "#4a9a48", light: "#fff4d0" },
    ambientColor: "#fff1cf",
    ambientIntensity: 0.98,
    fog: { mode: "low-ground", color: "#f4e6bc", opacity: 0.1, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ffd890", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.28, blur: 1.8 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "hub", "organic"],
    densityClass: "medium",
    themeStatement: "城壁の外は乾いた砂、内側はすべてが水へ向かう。湖の中央の島に白い胴と青緑のドームの泉の四阿が立ち、石板の堤道が南岸へ伸びる。湖を椰子と花の庭が囲み、その外を石畳の大通りが一周し、さらに外側に日干し煉瓦の街区、北東のナツメヤシ園、南の市場、浴場がある。",
    primaryLandmark: { description: "湖の中央の島に立つ青緑のドームの泉の四阿（白い胴、金の尖塔、両脇の小さな金の小ドーム、噴水、南へ伸びる円柱の堤道）", cells: [[LX - 5, LY - 4], [LX + 5, LY + 1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南門の外、隊商路の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "泉の四阿の島の石段（堤道の北端）" },
      exit: { ...orchard, passableRequired: true, note: "北東のナツメヤシ園" },
      exits: [],
      secondaryLandmarks: [{ id: "southGate", ...gate, note: "南門の通路" }, { id: "marketCourt", ...market, note: "市場の広場の井戸" }, { id: "bathhouse", ...bath, note: "白いドームの浴場" }, { id: "watchtower", ...watch, note: "北西の物見の塔" }, { id: "orchardPond", ...pond, note: "果樹園の池" }],
      activityZones: [{ id: "causeway", ...near(c, LX, LY + 8) }],
      quietZones: [{ id: "lakeGarden", ...near(c, LX - 14, LY - 4) }]
    },
    requiredConnections: [["entry", "southGate"], ["southGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["southGate", "marketCourt"], ["southGate", "bathhouse"], ["primaryLandmarkAccess", "watchtower"], ["exit", "orchardPond"]],
    protectedRoutes: [
      protectedRoute(c, { id: "caravan-road-to-gate", from: "entry", to: "southGate", waypoints: routes.toGate, purpose: "隊商路から南門へ" }),
      protectedRoute(c, { id: "gate-to-pavilion", from: "southGate", to: "primaryLandmarkAccess", waypoints: routes.toLake, purpose: "南門から市場広場を抜けて堤道を渡り泉の四阿へ", narrowIntent: "堤道は円柱の間の三マス幅" }),
      protectedRoute(c, { id: "gate-to-market", from: "southGate", to: "marketCourt", waypoints: routes.toMarket, purpose: "南門から市場の広場へ" }),
      protectedRoute(c, { id: "gate-to-bath", from: "southGate", to: "bathhouse", waypoints: routes.toBath, purpose: "南門から浴場へ" }),
      protectedRoute(c, { id: "pavilion-to-watchtower", from: "primaryLandmarkAccess", to: "watchtower", waypoints: routes.toWatch, purpose: "湖畔から物見の塔へ", narrowIntent: "路地は細い道として意図" }),
      protectedRoute(c, { id: "pavilion-to-orchard", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toOrchard, purpose: "湖畔の大通りから北東の果樹園へ", narrowIntent: "水路沿いの小道を意図" }),
      protectedRoute(c, { id: "orchard-to-pond", from: "exit", to: "orchardPond", waypoints: routes.toPond, purpose: "果樹園から池へ", narrowIntent: "水路沿いの小道を意図" })
    ],
    visualSelfQa: SELF_QA["fm17-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm17-01");
  return { c, scene, review, repair, routes };
}

export function oasisCitySource() {
  const { c, scene, review } = designOasisCity();
  return toSource(c, {
    canonicalId: "FM17-01",
    id: "fm17-01",
    name: "オアシス都市",
    description: "城壁に囲まれた砂漠の交易都市。湖の中央の島に青緑のドームの泉の四阿が立ち、椰子の庭、石畳の大通り、日干し煉瓦の街区、ナツメヤシ園、市場と浴場が湖を環状に囲む。",
    tags: ["fixed-map-200", "fm-17", "desert", "oasis-city", "lake", "palm", "ring"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-dunes-and-springs",
    package: PACKAGE,
    scene,
    review
  });
}
