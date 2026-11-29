// FM15-02 神社参道 — the approach to a shrine, climbed from the village to the hall.
//
// A single, very long axis (x = 17) rises from the town road through cedar forest:
// a small first torii, the purification pavilion and a lotus pond, a flight of
// stone steps flanked by moss-covered banks, and at the top the great torii — the
// Primary Landmark, built from vermilion pillars with a lacquer beam overhead —
// framing the swept gravel court, the kagura stage, the ema racks and the haiden
// with its offering box and bell. Lantern avenues, komainu pairs and the layered
// gates make the climb readable from the first step. Axis + Layered + Symmetry.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, japaneseKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, rowDeco, rowPlace, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 35, H = 76;
const CX = 17;

// A torii in front elevation: two solid vermilion pillars, the passage between
// them open, the kasagi beam on top and the nuki tie beam below it. The beams are
// overhead, so they are drawn as lacquer floor the player walks under.
function torii(c, y0, half, { pillar = 2, depth = 5 } = {}) {
  const left = CX - half - pillar, right = CX + half + 1;
  c.rect(left, y0, left + pillar - 1, y0 + depth - 1, "vermilion");     // left pillar
  c.rect(right, y0, right + pillar - 1, y0 + depth - 1, "vermilion");   // right pillar
  c.rect(left - 1, y0, left - 1, y0, "vermilionB"); c.rect(right + pillar, y0, right + pillar, y0, "vermilionB"); // kasagi tips
  c.rect(CX - half, y0, CX + half, y0, "lacquer");                      // kasagi beam over the passage
  c.rect(CX - half, y0 + 1, CX + half, y0 + 1, "stoneWarm");            // the gap between the beams
  c.rect(CX - half, y0 + 2, CX + half, y0 + 2, "lacquer");              // nuki tie beam
}

export function designShrineApproach() {
  const c = new Canvas({ width: W, height: H, seed: 1502 });
  japaneseKit(c);

  // ================================================================ terrain
  c.fillAll("cedar");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.68, "cedarDeep");
  const carve = (y0, y1, half, floor, flank = "moss", flankW = 2) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = CX - half - flankW; x <= CX + half + flankW; x++) c.set(x, y, flank);
      for (let x = CX - half; x <= CX + half; x++) c.set(x, y, floor);
    }
  };
  // --- the town end: first torii and the road crossing
  c.rect(1, 66, W - 2, 74, "dirt");
  c.paint((x, y) => y >= 66 && y <= 74 && c.noise(x, y, 3, 2) > 0.65, "trail");
  c.paint((x, y) => y >= 66 && y <= 74 && (x < 5 || x > 29), "grass");
  carve(55, 65, 3, "stone", "gravel", 4);
  c.rect(CX - 3, 66, CX + 3, 70, "stone");
  // --- lower sando: stone path, gravel and moss flanks, lotus pond and chozuya
  carve(43, 54, 3, "stone", "gravel", 3);
  c.rect(5, 44, 12, 53, "stoneMoss"); c.rect(5, 44, 6, 53, "moss");           // chozuya court (west)
  c.rect(7, 45, 11, 49, "wood");
  c.rect(22, 44, 30, 53, "moss");                                              // pond bank (east)
  c.ellipse(26.5, 48.5, 3.6, 4.2, "shallowJade");
  c.ellipse(26.5, 48.5, 2.2, 2.8, "deepWaterWall");
  c.rect(21, 48, 24, 49, "lacquer");                                           // plank bridge to the islet
  c.rect(24, 47, 25, 50, "shallowJade");
  // --- the steps: alternating bands between mossy banks
  for (let y = 31; y <= 42; y++) {
    const half = 5;
    for (let x = CX - half - 6; x <= CX + half + 6; x++) {
      const d = Math.abs(x - CX);
      c.set(x, y, d <= half ? ((y % 2) ? "stone" : "stoneWarm") : d === half + 1 ? "stoneDark" : d <= half + 5 ? "moss" : "cedar");
    }
  }
  for (let y = 31; y <= 42; y += 4) for (let x = CX - 5; x <= CX + 5; x++) c.set(x, y, "stoneDark");
  // --- the shrine court
  c.rect(4, 17, 30, 30, "shirasu");
  c.paint((x, y) => y >= 17 && y <= 30 && c.noise(x, y, 2.2, 2) > 0.72, "shirasuB");
  c.rect(CX - 2, 17, CX + 2, 30, "stone");                                     // the stone approach slabs
  c.rect(CX - 1, 17, CX + 1, 30, "stoneWarm");
  // walls of the court (tamagaki fence) with gaps on the axis
  c.rect(3, 16, 3, 30, "fence"); c.rect(31, 16, 31, 30, "fence");
  c.rect(3, 31, CX - 9, 31, "fence"); c.rect(CX + 9, 31, 31, 31, "fence");
  // kagura stage (east): open wooden stage under a tiled roof
  c.rect(23, 19, 29, 21, "kawara"); for (let y = 19; y <= 21; y++) for (let x = 23; x <= 29; x++) c.set(x, y, y % 2 ? "kawaraB" : "kawara");
  c.rect(23, 22, 29, 26, "wood"); c.rect(24, 23, 28, 25, "woodPale");
  c.rect(23, 22, 23, 22, "vermilion"); c.rect(29, 22, 29, 22, "vermilion");
  // ema racks (west): small roofed rack
  c.rect(5, 19, 10, 20, "bark"); for (let x = 5; x <= 10; x++) { c.set(x, 19, x % 2 ? "bark" : "barkB"); c.set(x, 20, "lattice"); }
  c.rect(5, 21, 10, 21, "woodDark");
  // --- haiden (worship hall) and honden behind it
  c.rect(8, 8, 26, 16, "bark");
  for (let y = 8; y <= 14; y++) for (let x = 8; x <= 26; x++) c.set(x, y, (x + y) % 2 ? "bark" : "barkB");
  c.rect(12, 9, 22, 11, "copper"); for (let y = 9; y <= 11; y++) for (let x = 12; x <= 22; x++) c.set(x, y, (x + y) % 2 ? "copper" : "copperB");
  c.rect(15, 5, 19, 8, "copper"); for (let y = 5; y <= 8; y++) for (let x = 15; x <= 19; x++) c.set(x, y, (x + y) % 2 ? "copper" : "copperB");
  c.rect(8, 15, 26, 15, "plaster");
  for (let x = 8; x <= 26; x++) c.set(x, 16, x % 3 === 0 ? "vermilion" : (x % 3 === 1 ? "shoji" : "lattice"));
  c.rect(14, 15, 20, 16, "wood");                                              // the open porch
  c.rect(15, 14, 19, 14, "woodDark");
  // gate fences, side shrines in the cedars
  c.rect(3, 1, 31, 4, "cedarDeep");
  // --- the court front: the great torii
  torii(c, 26, 3, { pillar: 2, depth: 5 });
  // --- the first torii at the village end
  torii(c, 60, 2, { pillar: 1, depth: 4 });

  // side path in the cedars: a small massha (auxiliary shrine) on the west bank
  c.rect(2, 35, 8, 41, "moss"); c.rect(3, 36, 7, 40, "stoneMoss"); c.rect(6, 42, 7, 43, "stoneMoss");
  c.seal("cedarDeep");
  c.paint((x, y) => (x === 0 || x === W - 1 || y === 0 || y === H - 1), "cedarDeep");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 72), access = near(c, CX, 30), porch = near(c, CX, 17), kagura = near(c, 26, 24), ema = near(c, 8, 22), chozuya = near(c, 9, 50), pond = near(c, 24, 49), massha = near(c, 5, 38), first = near(c, CX, 60);
  const routes = {
    toFirst: routeBetween(c, [entry.x, entry.y], [first.x, first.y]),
    toGreat: routeBetween(c, [first.x, first.y], [access.x, access.y]),
    toHall: routeBetween(c, [access.x, access.y], [porch.x, porch.y]),
    toKagura: routeBetween(c, [access.x, access.y], [kagura.x, kagura.y]),
    toEma: routeBetween(c, [access.x, access.y], [ema.x, ema.y]),
    toChozuya: routeBetween(c, [first.x, first.y], [chozuya.x, chozuya.y]),
    toPond: routeBetween(c, [first.x, first.y], [pond.x, pond.y]),
    toMassha: routeBetween(c, [chozuya.x, chozuya.y], [massha.x, massha.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- landmark & gates
  // lantern avenue: pairs along the whole axis, thicker near the court
  for (let y = 70; y >= 18; y -= 3) {
    if (y >= 31 && y <= 42) continue;
    const half = y > 64 ? 4 : y > 54 ? 4 : y > 42 ? 4 : 3;
    placeAll(c, [[y % 6 === 0 ? "lanternMoss" : "lantern", CX - half - 1, y], [y % 6 === 0 ? "lanternMoss" : "lantern", CX + half + 1, y]]);
  }
  // stair lanterns on the banks
  for (let y = 33; y <= 41; y += 4) placeAll(c, [["lanternMoss", CX - 7, y], ["lanternMoss", CX + 7, y]]);
  // komainu before the haiden, bell and offering box on the porch
  placeAll(c, [["guardianMoss", CX - 4, 21], ["guardianMoss", CX + 4, 21], ["guardian", CX - 4, 27], ["guardian", CX + 4, 27], ["bell", CX - 3, 17], ["altar", CX, 17], ["bell", CX + 3, 17]]);
  // the great torii's lanterns and the court's furniture
  placeAll(c, [["lantern", CX - 8, 29], ["lantern", CX + 8, 29], ["torii", CX - 9, 24], ["torii", CX + 9, 24]]);
  // kagura stage: drum and posts; ema rack objects
  placeAll(c, [["drum", 26, 24], ["columnRed", 24, 23], ["columnRed", 28, 23], ["bambooScreen", 5, 22], ["bambooScreen", 8, 22], ["bench", 8, 25], ["bench", 5, 25]]);
  // chozuya: roofed pavilion made of posts around a stone basin
  placeAll(c, [["columnRed", 7, 45], ["columnRed", 11, 45], ["columnRed", 7, 49], ["columnRed", 11, 49], ["gardenRockMoss", 9, 47], ["bench", 6, 52], ["lantern", 12, 51]]);
  // pond: stones, willow and a stone lantern on the islet
  placeAll(c, [["gardenRockMoss", 23, 44], ["gardenRock", 29, 51], ["willow", 28, 44], ["lanternMoss", 26, 48], ["sakura", 22, 52]]);
  // massha under the cedars
  placeAll(c, [["altar", 5, 38], ["toriiRed", 3, 37], ["toriiRed", 3, 39], ["guardianMoss", 7, 36], ["lanternMoss", 7, 40], ["stump", 1, 41]]);
  // the village end: shrine-name stone, tea shop furniture
  placeAll(c, [["monument", CX - 5, 66], ["standingStone", CX + 6, 66], ["stallRed", 6, 69], ["benchRed", 7, 72], ["stallIndigo", 27, 69], ["benchRed", 28, 72], ["barrels", 3, 68], ["cart", 30, 71], ["longTableDish", 9, 71], ["teaStand", 24, 72]]);
  // forest stands and mossy rocks along the banks
  c.scatter(["cedarTree", "cedarDark", "cedarTree"], { region: (x, y) => ((x >= 2 && x <= CX - 8) || (x >= CX + 8 && x <= 32)) && y >= 31 && y <= 42 || ((x < 5 || x > 29) && y >= 55 && y <= 65), count: 30, spacing: 3, allowOn: s => [c.tok("moss"), c.tok("gravel"), c.tok("grass")].includes(s) });
  placeAll(c, [["cedarTree", 5, 56], ["cedarDark", 28, 57], ["cedarTree", 4, 62], ["cedarDark", 29, 61], ["sakura", 5, 29], ["sakura", 29, 17], ["maple", 29, 28], ["maple", 5, 17]]);
  const repair = c.ensureConnected(() => "mossWall");

  // ================================================================ decoration
  const on = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // the haiden: offerings, rope, incense at the offering box; ema and prayer papers at the racks
  placeDecos(c, [["offering", CX, 18], ["incense", CX - 1, 18], ["candle", CX + 1, 18], ["knot", CX - 2, 16], ["knot", CX + 2, 16], ["lantern", CX - 3, 16], ["lantern", CX + 3, 16], ["banner", CX - 6, 17], ["banner", CX + 6, 17], ["crest", CX, 16]]);
  placeDecos(c, [["prayer", 5, 21], ["prayer", 6, 21], ["prayer", 7, 21], ["prayer", 8, 21], ["prayer", 9, 21], ["prayer", 10, 21], ["bowl", 8, 24], ["candle", 6, 24]]);
  // kagura stage: banners, cushions, lanterns
  placeDecos(c, [["banner", 24, 22], ["banner", 28, 22], ["cushion", 25, 24], ["cushion", 27, 25], ["lantern", 23, 25], ["lantern", 29, 25], ["bowl", 26, 23]]);
  // chozuya: ladle bowls, water lilies in the basin
  placeDecos(c, [["bowl", 9, 48], ["bucket", 8, 46], ["lotus", 10, 46], ["leaves", 10, 50]]);
  // pond: lotus and lily pads, cattails and reeds on the bank
  c.scatterDeco(["lotus", "lilyPad", "waterLily", "duckweed"], { region: (x, y) => x >= 22 && x <= 31 && y >= 43 && y <= 54, count: 12, spacing: 1.8, allowOn: on("shallowJade") });
  c.scatterDeco(["reed", "cattail", "fern", "mossPatch"], { region: (x, y) => x >= 21 && x <= 31 && y >= 43 && y <= 54, count: 14, spacing: 2, allowOn: on("moss") });
  // sando banks: moss, ferns, leaf litter, fallen petals and maple leaves in the court corners
  c.scatterDeco(["mossPatch", "fern", "lichen", "leaves", "mushroom", "tuft"], { region: (x, y) => Math.abs(x - CX) > 4 && y >= 31 && y <= 66, count: 70, spacing: 2, allowOn: on("moss", "gravel", "mossWall", "stoneMoss") });
  c.scatterDeco(["leaves", "pebbles", "feather"], { region: (x, y) => y >= 17 && y <= 30, count: 18, spacing: 3, allowOn: on("shirasu", "shirasuB") });
  // torii bases: shimenawa knots and offerings
  placeDecos(c, [["knot", CX - 6, 28], ["knot", CX + 6, 28], ["offering", CX - 6, 30], ["offering", CX + 6, 30], ["knot", CX - 3, 63], ["knot", CX + 3, 63]]);
  // village end: lanterns, noren and goods at the tea stalls
  placeDecos(c, [["noren", 6, 70], ["lantern", 5, 69], ["dango", 7, 70], ["cup", 8, 72], ["noren", 27, 70], ["goods", 28, 70], ["fruit", 26, 70], ["lantern", 29, 69]]);
  // steps: the odd fallen leaf
  c.scatterDeco(["leaves", "pebbles"], { region: (x, y) => y >= 31 && y <= 42 && Math.abs(x - CX) <= 5, count: 8, spacing: 3, allowOn: on("stone", "stoneWarm") });

  // ================================================================ lights
  for (let y = 70; y >= 18; y -= 6) { if (y >= 31 && y <= 42) continue; c.light(CX - 3.5, y + 0.5, 3.2, "#ffd890", 0.4, { flicker: 0.04 }); c.light(CX + 4.5, y + 0.5, 3.2, "#ffd890", 0.4, { flicker: 0.04 }); }
  for (let y = 33; y <= 41; y += 4) { c.light(CX - 6.5, y + 0.5, 3, "#ffd890", 0.4); c.light(CX + 7.5, y + 0.5, 3, "#ffd890", 0.4); }
  c.light(CX + 0.5, 18.5, 5.5, "#ffc878", 0.7, { flicker: 0.05 });
  c.light(CX + 0.5, 28.5, 7, "#ffb08a", 0.5);
  c.light(26.5, 24.5, 4, "#ffd8a0", 0.5);
  c.light(5.5, 38.5, 3.2, "#ffc878", 0.45, { flicker: 0.06 });
  c.light(9.5, 47.5, 3.6, "#e8f4e0", 0.45);
  c.light(26.5, 48.5, 4.6, "#c8f0e0", 0.5);
  c.light(CX + 0.5, 63.5, 5, "#ffb08a", 0.45);

  const scene = makeScene({
    id: "fm15-02-morning-sando",
    name: "神社参道 — 朝霧の参道",
    description: "Morning mist among cedars: pale cold light on mossy stone, vermilion gates glowing at the top and bottom of a long climb, lantern avenues leading the eye to the hall.",
    palette: { ...BASE_PALETTE, base: "#3c5048", secondary: "#7a9a88", accent: "#e0452c", surface: "#d4d8c8", emissive: "#ffe0a0", light: "#f4f0d8", leaf: "#3f7a4a" },
    ambientColor: "#cfe4dc",
    ambientIntensity: 0.92,
    fog: { mode: "low-ground", color: "#dcece4", opacity: 0.14, speed: 0.025, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#a8d8c8", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.3, blur: 1.6 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "layered", "symmetry"],
    densityClass: "medium",
    themeStatement: "朝霧の杉木立を貫く長い参道。村側の一の鳥居から手水舎と蓮池、苔むした石段を登り、頂の朱の大鳥居をくぐると砂利の境内、神楽殿と絵馬掛け、そして拝殿へ至る。",
    primaryLandmark: { description: "石段の上に立つ朱塗りの大鳥居（朱の柱、頭上の笠木と貫、左右に石灯籠と注連縄の結び、その奥の砂利の境内と拝殿）", cells: [[CX, 26], [CX, 28]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "村の街道から参道へ入る所" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "石段を登り切った大鳥居の手前" },
      exit: { ...porch, passableRequired: true, note: "拝殿の前の縁" },
      exits: [],
      secondaryLandmarks: [{ id: "firstTorii", ...first, note: "一の鳥居" }, { id: "chozuya", ...chozuya, note: "手水舎" }, { id: "lotusPond", ...pond, note: "蓮池" }, { id: "kaguraStage", ...kagura, note: "神楽殿" }, { id: "emaRack", ...ema, note: "絵馬掛け" }, { id: "massha", ...massha, note: "杉木立の摂社" }],
      activityZones: [{ id: "shrineCourt", ...near(c, CX, 24) }],
      quietZones: [{ id: "cedarBanks", ...near(c, 10, 58) }]
    },
    requiredConnections: [["entry", "firstTorii"], ["firstTorii", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "kaguraStage"], ["primaryLandmarkAccess", "emaRack"], ["firstTorii", "chozuya"], ["firstTorii", "lotusPond"], ["chozuya", "massha"]],
    protectedRoutes: [
      protectedRoute(c, { id: "village-to-first-torii", from: "entry", to: "firstTorii", waypoints: routes.toFirst, purpose: "村の道から一の鳥居へ" }),
      protectedRoute(c, { id: "first-torii-to-great-torii", from: "firstTorii", to: "primaryLandmarkAccess", waypoints: routes.toGreat, purpose: "参道と石段を登って大鳥居の手前へ" }),
      protectedRoute(c, { id: "great-torii-to-haiden", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toHall, purpose: "大鳥居をくぐり砂利の境内を拝殿の縁へ" }),
      protectedRoute(c, { id: "court-to-kagura", from: "primaryLandmarkAccess", to: "kaguraStage", waypoints: routes.toKagura, purpose: "境内から神楽殿の舞台へ" }),
      protectedRoute(c, { id: "court-to-ema", from: "primaryLandmarkAccess", to: "emaRack", waypoints: routes.toEma, purpose: "境内から絵馬掛けへ" }),
      protectedRoute(c, { id: "sando-to-chozuya", from: "firstTorii", to: "chozuya", waypoints: routes.toChozuya, purpose: "参道から手水舎へ" }),
      protectedRoute(c, { id: "sando-to-pond", from: "firstTorii", to: "lotusPond", waypoints: routes.toPond, purpose: "参道から蓮池の橋へ" }),
      protectedRoute(c, { id: "chozuya-to-massha", from: "chozuya", to: "massha", waypoints: routes.toMassha, purpose: "手水舎の脇から杉木立の細い小道を登り摂社へ", narrowIntent: "杉木立の小道は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm15-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm15-02");
  return { c, scene, review, repair, routes };
}

export function shrineApproachSource() {
  const { c, scene, review } = designShrineApproach();
  return toSource(c, {
    canonicalId: "FM15-02",
    id: "fm15-02",
    name: "神社参道",
    description: "朝霧の杉木立を貫く長い参道。村の一の鳥居、手水舎と蓮池、苔むした石段を登り、頂の朱の大鳥居をくぐって砂利の境内と拝殿へ至る。",
    tags: ["fixed-map-200", "fm-15", "japanese", "shrine", "sando", "torii", "morning-mist"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-mausoleum-approach",
    package: PACKAGE,
    scene,
    review
  });
}
