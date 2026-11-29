// FM15-03 山奥の神社 — a forgotten mountain shrine, found at the end of a hidden stair.
//
// A narrow moss-green stone path climbs a cliff-bound hillside in switchbacks: past
// a mossy lantern, over a plank bridge across the mountain stream, between boulders
// to a high clearing. There the sacred cedar (the Primary Landmark: a huge trunk
// wound with a shimenawa rope and paper shide, a small altar at its foot) stands in
// front of the tiny sanctuary, beside a waterfall that drops into a jade pool. The
// reveal comes late: the tree is hidden by cliffs until the last turn. Quiet,
// sparse and misty. Organic + Reveal + Layered.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 34, H = 44;

export function designMountainShrine() {
  const c = new Canvas({ width: W, height: H, seed: 1503 });
  japaneseKit(c);

  // ================================================================ terrain
  // cliffs and forest: grey rock on the high-noise ridges, dark cedar between them
  c.fillAll("cedar");
  c.paint((x, y) => c.noise(x, y, 6, 3) > 0.47, "rockWall");
  c.paint((x, y) => c.noise(x + 50, y, 3, 2) > 0.74, "cedarDeep");
  // the switchback path: a stone-and-moss stair with a soft green flank
  const pathPoints = [[17, 41], [13, 37.5], [8.5, 33], [10, 28.5], [16, 25.5], [22, 22], [22.5, 17.5], [18.5, 14.5]];
  const spine = curve(pathPoints, 14);
  c.stroke(spine, 3.2, "moss", { jitter: 0.7, seed: 4 });
  c.stroke(spine, 2.1, "stoneMoss", { jitter: 0.25, seed: 5 });
  c.stroke(spine, 1.3, (x, y) => (c.noise(x, y, 2, 2) > 0.38 ? "stone" : "stoneMoss"), { seed: 6 });
  // pockets: the gate clearing at the bottom, a resting terrace, the hermit's yard
  c.ellipse(17, 40, 5.5, 3.2, "moss"); c.ellipse(17, 40.5, 3.8, 2, "stoneMoss");
  c.ellipse(9.5, 33.5, 4.5, 3.2, "moss");
  c.ellipse(6.5, 25, 4.2, 3.4, "forest"); c.ellipse(6.5, 25, 3, 2.2, "moss");
  c.stroke([[8, 28.5], [6.5, 26]], 1.2, "moss", { seed: 8 });
  // the high clearing with the sacred tree
  c.ellipse(15, 9, 9.5, 7, "moss");
  c.ellipse(15, 9.2, 8, 5.6, "mossDeep");
  c.ellipse(15, 11, 6.6, 4.4, "stoneMoss");
  c.ellipse(15, 11.5, 5, 3.2, "shirasuB");
  c.stroke([[18.5, 14.5], [16.5, 12.5]], 2, "stoneMoss", { seed: 9 });
  // the pool, waterfall and stream (east)
  c.ellipse(26, 11, 4, 3.4, "shallowJade");
  c.ellipse(26, 10.5, 2.4, 1.8, "deepWaterWall");
  c.rect(24, 2, 27, 6, "riverWall");                       // the falls
  c.rect(24, 7, 27, 7, "shallowJade");
  c.stroke([[26, 14], [26.5, 18], [24.5, 22], [27, 27], [25.5, 33], [27.5, 38]], 2.4, "bank", { seed: 12 });
  c.stroke([[26, 14], [26.5, 18], [24.5, 22], [27, 27], [25.5, 33], [27.5, 38]], 1.1, "shallow", { seed: 13 });
  // plank bridge where the path meets the stream (stepping up the second switchback)
  c.rect(21, 21, 25, 23, "woodDark"); c.rect(21, 22, 25, 22, "wood");
  // hermit's hut (west terrace): a small thatched, shuttered house
  c.rect(3, 22, 6, 24, "thatch"); c.rect(3, 22, 6, 22, "thatchB"); c.rect(3, 24, 6, 24, "latticeLight"); c.set(4, 24, "door"); c.set(5, 24, "shojiDay");
  // old torii and shrine buildings at the head of the stair
  c.rect(12, 2, 19, 5, "bark"); for (let y = 2; y <= 5; y++) for (let x = 12; x <= 19; x++) c.set(x, y, (x + y) % 2 ? "bark" : "barkB");
  c.rect(14, 3, 17, 4, "copper"); for (let y = 3; y <= 4; y++) for (let x = 14; x <= 17; x++) c.set(x, y, (x + y) % 2 ? "copper" : "copperB");
  for (let x = 12; x <= 19; x++) c.set(x, 6, x % 2 ? "latticeLight" : "shojiDay");
  c.rect(14, 6, 17, 6, "vermilionB"); c.rect(15, 6, 16, 6, "wood");
  c.seal("cedarDeep");

  // ---------------------------------------------------------------- landmark first
  // the sacred cedar: a 3x3 trunk on the moss, roots and fallen wood about it
  placeAll(c, [["sacredTree", 13, 8], ["root", 12, 11], ["root", 17, 10], ["log", 10, 9], ["stump", 19, 7]]);
  placeAll(c, [["altar", 15, 12], ["lanternMoss", 12, 12], ["lanternMoss", 18, 12], ["guardianMoss", 11, 10], ["guardianMoss", 19, 10], ["toriiRed", 13, 14], ["toriiRed", 17, 14]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 17, 41), access = near(c, 15, 12), terrace = near(c, 9, 33), hut = near(c, 5, 26), pool = near(c, 23, 11), bridge = near(c, 23, 22), sanctuary = near(c, 15, 7);
  const routes = {
    toTerrace: routeBetween(c, [entry.x, entry.y], [terrace.x, terrace.y], { wide: 2 }),
    toBridge: routeBetween(c, [terrace.x, terrace.y], [bridge.x, bridge.y], { wide: 2 }),
    toTree: routeBetween(c, [bridge.x, bridge.y], [access.x, access.y], { wide: 2 }),
    toSanctuary: routeBetween(c, [access.x, access.y], [sanctuary.x, sanctuary.y], { wide: 2 }),
    toPool: routeBetween(c, [access.x, access.y], [pool.x, pool.y], { wide: 2 }),
    toHut: routeBetween(c, [terrace.x, terrace.y], [hut.x, hut.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the stair: moss-covered lanterns at the turns, a toppled one by the bridge
  placeAll(c, [["lanternMoss", 14, 38], ["lanternMoss", 20, 38], ["lanternMoss", 7, 31], ["lanternMoss", 12, 26], ["lanternMoss", 20, 20], ["lantern", 24, 24], ["standingStone", 10, 39]]);
  // boulders and ferns wall the path; cedars crowd the flanks
  placeAll(c, [["gardenRockMoss", 4, 37], ["gardenRockMoss", 14, 30], ["gardenRock", 19, 27], ["gardenRockMoss", 27, 20], ["gardenRock", 5, 29], ["gardenRockMoss", 22, 30], ["tideRock", 28, 11], ["tideRock", 23, 13], ["tideRock", 29, 25]]);
  c.scatter(["cedarTree", "cedarDark", "cedarTree"], { region: (x, y) => c.get(x, y) === c.tok("moss") && (y < 8 || y > 12 || x < 8 || x > 22), count: 22, spacing: 3.4 });
  // hermit's yard: a bench, a low table and a firewood stack
  placeAll(c, [["bench", 7, 26], ["lowTableTea", 8, 24], ["barrels", 8, 28], ["bonsai", 5, 27]]);
  // the sanctuary porch: bell and a drum under the eaves
  placeAll(c, [["bell", 13, 7], ["drum", 18, 7]]);
  const repair = c.ensureConnected(() => "mossWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the rope and shide around the sacred tree
  placeDecos(c, [["knot", 12, 7], ["knot", 12, 9], ["knot", 16, 11], ["knot", 11, 8], ["prayer", 13, 11], ["prayer", 14, 11], ["prayer", 16, 12], ["prayer", 12, 8], ["prayer", 17, 7], ["prayer", 11, 7]]);
  placeDecos(c, [["offering", 14, 12], ["incense", 16, 13], ["candle", 15, 13], ["bowl", 14, 13], ["incense", 15, 6], ["lantern", 13, 6], ["lantern", 17, 6], ["crest", 15, 5]]);
  // the pool: lotus, pads and rushes; falls spray
  c.scatterDeco(["waterLily", "lilyPad", "lotus", "duckweed"], { region: (x, y) => x >= 21 && x <= 31 && y >= 7 && y <= 15, count: 9, spacing: 1.8, allowOn: on("shallowJade") });
  c.scatterDeco(["reed", "cattail", "fern", "mossPatch"], { region: (x, y) => x >= 20 && x <= 31 && y >= 7 && y <= 40, count: 22, spacing: 2, allowOn: on("moss", "bank", "shallow") });
  placeDecos(c, [["foam", 25, 7], ["foam", 26, 7], ["cloudWisp", 25, 8], ["pebbles", 24, 8]]);
  // the hermit's yard: firewood, bucket, broom, a futon airing
  placeDecos(c, [["firewood", 7, 24], ["bucket", 4, 25], ["broom", 6, 28], ["futon", 8, 26], ["cup", 8, 25], ["herb", 3, 26]]);
  // forest floor: moss, ferns, mushrooms and fallen leaves keep the quiet from looking empty
  c.scatterDeco(["mossPatch", "fern", "lichen", "mushroom", "leaves", "rootSprout", "tuft"], { region: (x, y) => c.get(x, y) === c.tok("moss") || c.get(x, y) === c.tok("mossDeep") || c.get(x, y) === c.tok("forest"), count: 60, spacing: 2.2, allowOn: on("moss", "mossDeep", "forest") });
  c.scatterDeco(["pebbles", "leaves"], { region: (x, y) => y >= 30, count: 8, spacing: 3, allowOn: on("stoneMoss", "stone") });
  // stepping notes on the stair: the odd offering left by a visitor
  placeDecos(c, [["offering", 11, 37], ["prayer", 9, 32], ["candle", 12, 25], ["prayer", 20, 19]]);

  // ================================================================ lights
  c.light(15.5, 9.5, 7.5, "#dcf2e0", 0.75);                            // light through the canopy onto the tree
  c.light(15.5, 12.5, 4, "#ffd890", 0.55, { flicker: 0.05 });          // altar candles
  c.light(26.5, 10.5, 5, "#bdf0e4", 0.6);                              // the pool
  c.light(15.5, 5.5, 3.4, "#ffc878", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[14.5, 38.5], [20.5, 38.5], [7.5, 31.5], [12.5, 26.5], [20.5, 20.5]]) c.light(x, y, 3.2, "#ffe0a8", 0.45, { flicker: 0.05 });
  c.light(6.5, 25.5, 3.4, "#ffc080", 0.45, { flicker: 0.05 });

  const scene = makeScene({
    id: "fm15-03-forgotten-shrine",
    name: "山奥の神社 — 忘れられた社",
    description: "Cold green light through mist: moss on every stone, lanterns glowing faintly along the stair, a pool of jade water and the sacred tree lit from above.",
    palette: { ...BASE_PALETTE, base: "#2e4a40", secondary: "#6a9484", accent: "#d8402a", surface: "#c8d4c0", emissive: "#ffe0a0", light: "#e8f4e8", leaf: "#3a7a4a", petal: "#e8d8e0" },
    ambientColor: "#a8cfc0",
    ambientIntensity: 0.84,
    fog: { mode: "low-ground", color: "#c4e0d4", opacity: 0.22, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#7cc8b0", strength: 0.12 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.32, blur: 1.8 }, { type: "vignette", strength: 0.42 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["organic", "reveal", "layered"],
    densityClass: "low",
    themeStatement: "霧に沈む山奥の忘れられた社。苔むした石段が崖の間を折れ曲がって登り、最後の曲がり角で御神木の空き地が開ける。滝の落ちる碧い池、苔の石灯籠、小さな拝所。静かで疎な空間。",
    primaryLandmark: { description: "空き地の中央に立つ御神木（三マス角の大樹、注連縄と紙垂を巻いた幹、根元の小さな祭壇、左右の苔むした狛犬と石灯籠、背後の小さな本殿）", cells: [[13, 8], [15, 10]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "石段の入口、苔むした広場" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "御神木と祭壇の前" },
      exit: { ...sanctuary, passableRequired: true, note: "小さな本殿の縁" },
      exits: [],
      secondaryLandmarks: [{ id: "restTerrace", ...terrace, note: "最初の折り返しの休み場" }, { id: "plankBridge", ...bridge, note: "渓流の板橋" }, { id: "jadePool", ...pool, note: "滝壺" }, { id: "hermitHut", ...hut, note: "草庵" }],
      activityZones: [{ id: "treeClearing", ...near(c, 15, 11) }],
      quietZones: [{ id: "lowerStair", ...near(c, 12, 38) }]
    },
    requiredConnections: [["entry", "restTerrace"], ["restTerrace", "plankBridge"], ["plankBridge", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "jadePool"], ["restTerrace", "hermitHut"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-terrace", from: "entry", to: "restTerrace", waypoints: routes.toTerrace, purpose: "入口の広場から最初の折り返しへ", narrowIntent: "崖に挟まれた石段は細い道として意図" }),
      protectedRoute(c, { id: "terrace-to-bridge", from: "restTerrace", to: "plankBridge", waypoints: routes.toBridge, purpose: "二つ目の折り返しから渓流の板橋へ", narrowIntent: "石段は細い道として意図" }),
      protectedRoute(c, { id: "bridge-to-tree", from: "plankBridge", to: "primaryLandmarkAccess", waypoints: routes.toTree, purpose: "板橋を渡り最後の曲がり角で御神木の空き地へ", narrowIntent: "石段は細い道として意図" }),
      protectedRoute(c, { id: "tree-to-sanctuary", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toSanctuary, purpose: "御神木の脇を回って本殿の縁へ", narrowIntent: "根の間の狭い通路を意図" }),
      protectedRoute(c, { id: "tree-to-pool", from: "primaryLandmarkAccess", to: "jadePool", waypoints: routes.toPool, purpose: "空き地から滝壺の岸へ", narrowIntent: "岸の細い道を意図" }),
      protectedRoute(c, { id: "terrace-to-hut", from: "restTerrace", to: "hermitHut", waypoints: routes.toHut, purpose: "休み場から草庵の庭へ", narrowIntent: "細い小道を意図" })
    ],
    visualSelfQa: SELF_QA["fm15-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-03");
  return { c, scene, review, repair, routes };
}

export function mountainShrineSource() {
  const { c, scene, review } = designMountainShrine();
  return toSource(c, {
    canonicalId: "FM15-03",
    id: "fm15-03",
    name: "山奥の神社",
    description: "霧に沈む山奥の忘れられた社。苔むした石段が崖の間を折れて登り、最後の曲がり角で注連縄を巻いた御神木の空き地が開ける。滝の碧い池と草庵がある静かな小さなマップ。",
    tags: ["fixed-map-200", "fm-15", "japanese", "mountain-shrine", "sacred-tree", "waterfall", "mist"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-mountain-temples",
    package: PACKAGE,
    scene,
    review
  });
}
