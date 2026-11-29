// FM16-03 山上の道観 — a Taoist temple on a summit above a sea of clouds.
//
// A paifang at the foot of the mountain opens a long switchback stair that climbs a
// cliff spine. Pines lean over a red-pillared rest pavilion, a bronze censer and a
// stele mark a mid terrace, and then the climb ends in the open: the summit plaza is a
// huge Bagua platform (the Primary Landmark: a round marble terrace inlaid with a
// black-and-white taiji disc inside a ring of the eight trigrams) in front of the
// blue-roofed Hall of the Supreme Ultimate. Cloud fills everything that is not stone.
// Layered + Reveal + Organic, quiet and sparse; cool dawn mist.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, eastAsianKit, elevation, makeScene, near, paifang, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 36, H = 56;
const PX = 18, PY = 17, PR = 8;        // the Bagua platform: centre and radius

// The eight trigrams, as three bits from the inner to the outer line (1 = solid).
const TRIGRAMS = [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]];

function baguaPlatform(c) {
  const R = PR + 3;
  for (let y = PY - R; y <= PY + R; y++) for (let x = PX - R; x <= PX + R; x++) {
    const dx = x + 0.5 - PX, dy = y + 0.5 - PY;
    const r = Math.hypot(dx, dy);
    if (r > R) continue;
    if (r > R - 1.1) { c.set(x, y, "goldFloor"); continue; }              // the gilded rim
    if (r > PR + 0.9) { c.set(x, y, "marbleGrey"); continue; }             // the trigram ring
    c.set(x, y, "marble");
  }
  // eight trigrams: radial strips of three cells, solid = ink, broken = marble with an ink end
  for (let k = 0; k < 8; k++) {
    const angle = ((k * 45) - 90) * Math.PI / 180;
    const bits = TRIGRAMS[k];
    for (let line = 0; line < 3; line++) {
      const radius = PR + 1.3 + line * 0.9;
      for (let across = -1; across <= 1; across++) {
        const px = Math.round(PX + Math.cos(angle) * radius + Math.cos(angle + Math.PI / 2) * across * 1.1 - 0.5);
        const py = Math.round(PY + Math.sin(angle) * radius + Math.sin(angle + Math.PI / 2) * across * 1.1 - 0.5);
        if (bits[line] === 1 || across !== 0) c.set(px, py, "ink");
      }
    }
  }
  // the taiji disc
  const r0 = PR - 0.6;
  for (let y = PY - PR; y <= PY + PR; y++) for (let x = PX - PR; x <= PX + PR; x++) {
    const dx = x + 0.5 - PX, dy = y + 0.5 - PY;
    if (Math.hypot(dx, dy) > r0) continue;
    const top = Math.hypot(dx, dy + r0 / 2) <= r0 / 2, bottom = Math.hypot(dx, dy - r0 / 2) <= r0 / 2;
    let yang = dx > 0 ? !bottom : top;
    if (Math.hypot(dx, dy) > r0 - 0.9) { c.set(x, y, "jadeDark"); continue; }                  // the jade rim of the disc
    if (Math.hypot(dx, dy + r0 / 2) <= 1.25) yang = false;
    if (Math.hypot(dx, dy - r0 / 2) <= 1.25) yang = true;
    c.set(x, y, yang ? "marble" : "ink");
  }
}

export function designMountainTemple() {
  const c = new Canvas({ width: W, height: H, seed: 1603 });
  eastAsianKit(c);

  // ================================================================ terrain
  // the sea of clouds, brighter at the top of the sky
  c.fillAll("cloudWall");
  c.paint((x, y) => c.noise(x, y, 5, 3) > 0.55, "cloudShade");
  c.paint((x, y) => c.noise(x + 20, y, 4, 2) > 0.72, "cloudWall");
  // the cliff spine under the stair: pale rock with moss, a green flank, then the path
  const RX = 25, RY = 41, CX = 9, CY = 36, SX = 26, SY = 31;
  const spine = curve([[18, 53], [18, 46], [12, 43.5], [RX - 1, RY], [12, CY - 1], [SX - 3, SY + 1], [15, 28], [18, 26]], 14);
  c.stroke(spine, 5.2, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "cliffPale" : "cliffMoss"), { jitter: 0.7, seed: 11 });
  c.stroke(spine, 3.3, (x, y) => (c.noise(x + 9, y, 2.5, 2) > 0.45 ? "mossDeep" : "moss"), { jitter: 0.5, seed: 12 });
  c.stroke(spine, 2.1, "slab", { jitter: 0.2, seed: 13 });
  // the summit: a rock shelf wide enough for the platform, a green apron around it
  c.ellipse(PX, PY - 1, 15.5, 12.5, "cliffPale");
  c.ellipse(PX, PY - 1, 14.2, 11.2, "moss");
  c.ellipse(PX, PY - 1, 12.4, 9.8, "gravel");
  baguaPlatform(c);
  // the apron in front of the platform joins the stair
  c.stroke([[18, 26], [18, 29]], 1.6, "slab", { seed: 14 });
  // terraces on the way up: the foot, the rest pavilion, the censer terrace
  c.ellipse(18, 52, 5.2, 3, "cliffPale"); c.ellipse(18, 52, 4.2, 2.2, "slab");
  c.rect(RX - 5, RY - 4, RX + 5, RY + 4, "cliffMoss"); c.rect(RX - 4, RY - 3, RX + 4, RY + 3, "mossDeep"); c.rect(RX - 3, RY - 2, RX + 3, RY + 2, "woodDark"); c.rect(RX - 2, RY - 1, RX + 2, RY + 1, "lacquerDark");
  c.ellipse(CX, CY, 5.2, 4, "cliffMoss"); c.ellipse(CX, CY, 4.4, 3.3, "gravel"); c.ellipse(CX, CY, 2.6, 1.8, "slab");
  c.ellipse(SX, SY, 4.2, 3.2, "cliffMoss"); c.ellipse(SX, SY, 3.4, 2.4, "mossDeep"); c.ellipse(SX, SY, 2, 1.3, "gravel");
  c.stroke(spine, 1.7, "slab", { seed: 15 });                              // the stair cuts through every terrace rim
  // steps: alternate light and dark bands across the stair
  c.paint((x, y) => y >= 27 && y <= 52 && c.get(x, y) === c.tok("slab") && y % 2 === 0, "slabDark");
  // --- the Hall of the Supreme Ultimate
  const hall = elevation(c, {
    cx: PX, yb: 8, roof: "blue", panel: "lit",
    rows: [["base", 8], ["pillars", 7], ["pillars", 7], ["roof", 8], ["roof", 6], ["roof", 3], ["roof", 1]],
    doorway: { half: 1, rows: 3, floor: "lacquerDark" }
  });
  c.set(PX, hall.top - 1, "goldTrim");
  // marble base steps in front of the hall
  c.rect(PX - 3, 9, PX + 3, 9, "marble");
  // --- the paifang at the foot of the stair
  paifang(c, { cx: 18, yb: 54, half: 3, height: 4, roof: "blue" });
  c.seal("cloudShade");

  // ---------------------------------------------------------------- landmark first
  // trigram posts: eight small jade-green lanterns on the gilded rim; guardians at the foot of the hall
  const rim = ringPlace(c, ["lanternJade"], PX - 0.5, PY - 0.5, PR + 2.1, 8, { phase: 22.5, skip: (a, x, y) => y < 9 });
  placeAll(c, [["guardian", PX - 4, 10], ["guardian", PX + 4, 10], ["censer", PX - 2, 11], ["censer", PX + 2, 11], ["columnMarble", PX - 6, 10], ["columnMarble", PX + 6, 10]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 18, 52), access = near(c, 18, 26), door = near(c, 18, 8), rest = near(c, RX, RY), terrace = near(c, CX, CY), stele = near(c, SX, SY), centre = near(c, PX, PY);
  const routes = {
    toRest: routeBetween(c, [entry.x, entry.y], [rest.x, rest.y], { wide: 2 }),
    toTerrace: routeBetween(c, [rest.x, rest.y], [terrace.x, terrace.y], { wide: 2 }),
    toSteleTerrace: routeBetween(c, [terrace.x, terrace.y], [stele.x, stele.y], { wide: 2 }),
    toPlatform: routeBetween(c, [stele.x, stele.y], [access.x, access.y], { wide: 2 }),
    toCentre: routeBetween(c, [access.x, access.y], [centre.x, centre.y], { wide: 3 }),
    toHall: routeBetween(c, [centre.x, centre.y], [door.x, door.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the stair: jade lanterns at the turns, a bronze censer and stele on the terraces
  placeAll(c, [["lanternJade", 15, 51], ["lanternJade", 21, 51], ["lanternJade", 15, 47], ["lanternJade", 19, 44], ["lanternJade", 16, 39], ["lanternJade", 19, 33]]);
  placeAll(c, [["columnRed", RX - 3, RY - 2], ["columnRed", RX + 3, RY - 2], ["columnRed", RX - 3, RY + 2], ["columnRed", RX + 3, RY + 2], ["bench", RX + 1, RY + 2], ["lowTableTea", RX + 2, RY]]);
  placeAll(c, [["censer", CX - 1, CY + 1], ["monument", CX + 2, CY - 1], ["bonsai", CX - 3, CY - 1], ["pine", CX - 4, CY + 3], ["pineDark", CX + 1, CY + 3]]);
  placeAll(c, [["monument", SX, SY + 2], ["taihu", SX + 2, SY], ["standingStone", SX - 2, SY - 1]]);
  // pines clinging to the cliff, spire rocks and ferns on the rim
  c.scatter(["pine", "pineDark", "pine"], { region: (x, y) => [c.tok("moss"), c.tok("mossDeep")].includes(c.get(x, y)) && y >= 28, count: 14, spacing: 3.2 });
  c.scatter(["spireRock", "taihuPale", "rockMoss"], { region: (x, y) => c.get(x, y) === c.tok("moss") && y >= 28, count: 6, spacing: 4 });
  c.scatter(["pine", "pineDark", "taihuPale"], { region: (x, y) => c.get(x, y) === c.tok("moss") && y < 28, count: 10, spacing: 3 });
  // the hall porch: the great bell and drum
  placeAll(c, [["bell", PX - 5, 10], ["drumRed", PX + 5, 10], ["altarGold", PX, 7]]);
  const repair = c.ensureConnected(() => "cliffPale");

  // ================================================================ decoration
  placeDecos(c, [["incense", PX - 2, 12], ["incense", PX + 2, 12], ["offering", PX, 10], ["bannerBlue", PX - 6, 9], ["bannerBlue", PX + 6, 9], ["goldCrest", PX, 9], ["lanternGold", PX - 3, 9], ["lanternGold", PX + 3, 9], ["candles", PX - 1, 7], ["candles", PX + 1, 7], ["scroll", PX, 8]]);
  // cranes and sparks on the platform: a quiet, symbolic scatter, never on the taiji centre
  placeDecos(c, [["crane", PX - 9, PY + 2], ["crane", PX + 9, PY - 2], ["crane", PX + 3, PY + 10], ["goldSpark", PX - 6, PY + 8], ["goldSpark", PX + 6, PY - 8], ["goldSpark", PX + 8, PY + 6]]);
  placeDecos(c, [["incense", RX - 2, RY], ["cup", RX + 2, RY + 1], ["cushion", RX, RY + 2], ["lanternRed", RX - 2, RY + 2], ["bannerRed", RX + 2, RY - 2]]);
  placeDecos(c, [["incense", CX - 1, CY], ["offering", CX + 1, CY], ["prayer", CX + 3, CY - 2], ["candles", CX, CY + 2], ["bowl", CX - 2, CY + 1], ["moon", CX, CY - 1]]);
  placeDecos(c, [["prayer", SX, SY + 1], ["sun", SX + 1, SY - 1], ["mossPatch", SX - 1, SY + 1]]);
  c.scatterDeco(["cloudWisp", "mossPatch", "fern", "lichen", "pebbles", "leaves"], { region: (x, y) => c.get(x, y) !== c.tok("slab") && c.get(x, y) !== c.tok("slabDark"), count: 34, spacing: 2.4, allowOn: s => [c.tok("moss"), c.tok("mossDeep"), c.tok("gravel")].includes(s) });
  c.scatterDeco(["pebbles", "leaves"], { region: (x, y) => y >= 27 && y <= 52, count: 6, spacing: 4, allowOn: s => [c.tok("slab"), c.tok("slabDark")].includes(s) });

  // ================================================================ lights
  c.light(PX + 0.5, PY + 0.5, 11, "#dcfff0", 0.7);                               // the platform glows in the dawn
  c.light(PX + 0.5, 6.5, 6, "#ffd890", 0.65, { flicker: 0.04 });                 // the hall
  c.light(PX + 0.5, 11.5, 4, "#ffd890", 0.5, { flicker: 0.05 });
  for (const [x, y] of [[15.5, 51.5], [21.5, 51.5], [15.5, 47.5], [19.5, 44.5], [16.5, 39.5], [19.5, 33.5]]) c.light(x, y, 3.2, "#b8fce0", 0.5);
  c.light(RX + 0.5, RY + 0.5, 4.2, "#ffc080", 0.5, { flicker: 0.05 });
  c.light(CX + 0.5, CY + 0.5, 4, "#ffd890", 0.45, { flicker: 0.05 });

  const scene = makeScene({
    id: "fm16-03-summit-dawn",
    name: "山上の道観 — 雲海の暁",
    description: "Cold blue-white dawn: a sea of cloud on every side, jade lanterns glowing along the stair and the Bagua platform lit from the east.",
    palette: { ...BASE_PALETTE, base: "#3c5470", secondary: "#8aa4bc", accent: "#3cb894", surface: "#d4e0e8", emissive: "#b8fce0", light: "#e8f6ff", leaf: "#3a7048", petal: "#f4d8e0" },
    ambientColor: "#b4d0e8",
    ambientIntensity: 0.9,
    theme: "core:scene-celestial-sky",
    fog: { mode: "low-ground", color: "#e0f0fa", opacity: 0.22, speed: 0.03, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#8ac0e0", strength: 0.14 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.4, blur: 2 }, { type: "vignette", strength: 0.4 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["layered", "reveal", "organic"],
    densityClass: "low",
    themeStatement: "雲海に浮かぶ山頂の道観。麓の牌坊から崖の背をつづら折りの石段が登り、松に覆われた東屋と青銅の香炉の段を経て、最後に視界が開けて八卦の大きな円形の台座と太極殿に至る。雲の白と石の灰、翡翠の灯だけの静かな空間。",
    primaryLandmark: { description: "山頂の八卦の台座（金の縁、八つの卦の輪、黒と白の太極図を象嵌した円形の大理石の台座）と、その奥の青い瑠璃瓦の太極殿", cells: [[9, 6], [27, 26]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "麓の牌坊の内側" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "八卦の台座の南の縁、石段の登り口" },
      exit: { ...door, passableRequired: true, note: "太極殿の戸口" },
      exits: [],
      secondaryLandmarks: [{ id: "restPavilion", ...rest, note: "朱の柱の東屋" }, { id: "censerTerrace", ...terrace, note: "青銅の香炉の段" }, { id: "steleTerrace", ...stele, note: "石碑と奇石の段" }, { id: "taijiCentre", ...centre, note: "太極図の中心" }],
      activityZones: [{ id: "platform", ...near(c, PX + 4, PY + 3) }],
      quietZones: [{ id: "lowerStair", ...near(c, 14, 47) }]
    },
    requiredConnections: [["entry", "restPavilion"], ["restPavilion", "censerTerrace"], ["censerTerrace", "steleTerrace"], ["steleTerrace", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "taijiCentre"], ["taijiCentre", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "foot-to-rest", from: "entry", to: "restPavilion", waypoints: routes.toRest, purpose: "牌坊から最初の折り返しの東屋へ", narrowIntent: "崖の背の石段は細い道として意図" }),
      protectedRoute(c, { id: "rest-to-censer", from: "restPavilion", to: "censerTerrace", waypoints: routes.toTerrace, purpose: "東屋から香炉の段へ", narrowIntent: "石段は細い道として意図" }),
      protectedRoute(c, { id: "censer-to-stele", from: "censerTerrace", to: "steleTerrace", waypoints: routes.toSteleTerrace, purpose: "香炉の段から石碑の段へ", narrowIntent: "石段は細い道として意図" }),
      protectedRoute(c, { id: "stele-to-platform", from: "steleTerrace", to: "primaryLandmarkAccess", waypoints: routes.toPlatform, purpose: "最後の折り返しを登り八卦の台座へ", narrowIntent: "石段は細い道として意図" }),
      protectedRoute(c, { id: "platform-to-centre", from: "primaryLandmarkAccess", to: "taijiCentre", waypoints: routes.toCentre, purpose: "台座の縁から太極図の中心へ" }),
      protectedRoute(c, { id: "centre-to-hall", from: "taijiCentre", to: "exit", waypoints: routes.toHall, purpose: "太極図の中心から太極殿の戸口へ" })
    ],
    visualSelfQa: SELF_QA["fm16-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-03");
  return { c, scene, review, repair, routes };
}

export function mountainTempleSource() {
  const { c, scene, review } = designMountainTemple();
  return toSource(c, {
    canonicalId: "FM16-03",
    id: "fm16-03",
    name: "山上の道観",
    description: "雲海に浮かぶ山頂の道観。牌坊から崖の背の石段を登り、最後に八卦の円形の台座と太極殿が開ける、静かで疎なマップ。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "taoist-temple", "bagua", "taiji", "sea-of-clouds", "mountain"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-mountain-temples",
    package: PACKAGE,
    scene,
    review
  });
}
