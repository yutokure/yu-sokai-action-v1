// FM16-06 石橋のある古村 — an old river village and its great stone bridge.
//
// A slow green river winds through the middle of the map. The village huddles on
// the west bank around a huge camphor tree and its ancestral hall; the lane runs
// east out of the houses and opens on the Primary Landmark, a long single-span stone
// arch bridge (pale marble deck, carved parapets, stone lions at both heads) that
// crosses the river in one stride. Beyond it the east bank climbs in rice terraces,
// flooded paddies and green seedlings in curving bands, to a small pavilion on the
// hill. Organic + Axis + Reveal, quiet and sparse; a bright spring morning.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, eastAsianKit, elevation, house, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, shopRow, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 54, H = 38;
const BY = 18;                         // the bridge's centre row

export function designRiverVillage() {
  const c = new Canvas({ width: W, height: H, seed: 1606 });
  eastAsianKit(c);

  // ================================================================ terrain
  c.fillAll("grass");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.62, "grassDeep");
  c.paint((x, y) => c.noise(x + 40, y, 4, 2) > 0.72, "grassPale");
  // the river and its banks
  const river = curve([[26, 0], [29, 8], [24, 17], [30, 27], [26, 37]], 14);
  c.stroke(river, 6.4, (x, y) => (c.noise(x, y, 3, 2) > 0.5 ? "bank" : "sand"), { jitter: 0.8, seed: 21 });
  c.stroke(river, 4.6, "shallowJade", { jitter: 0.5, seed: 22 });
  c.stroke(river, 3.2, (x, y) => (c.noise(x, y, 2.5, 2) > 0.55 ? "waterWallB" : "waterWall"), { jitter: 0.5, seed: 23 });
  // --- the east terraces: curving bands of flooded paddies and seedlings between earth bunds
  const hill = (x, y) => x >= 33 && x <= 52 && y >= 2 && y <= 35;
  c.paint(hill, "grass");
  const band = (x, y) => Math.floor((y + 1.8 * Math.sin(x * 0.21) + 1.2 * c.noise(x, y, 9, 2)) / 4);
  c.paint((x, y) => hill(x, y) && x >= 35 && c.get(x, y) !== c.tok("waterWall") && c.get(x, y) !== c.tok("waterWallB") && !(x < 36 && y > 14 && y < 22), (x, y) => (band(x, y) % 2 === 0 ? "paddyWater" : "paddy"));
  c.paint((x, y) => hill(x, y) && x >= 35 && x <= 51 && band(x, y) < band(x, y + 1) && x % 8 !== 3 && c.get(x, y) !== c.tok("waterWall") && c.get(x, y) !== c.tok("waterWallB"), "earthBank");   // contour bunds with a gap every eight cells
  // the terrace stair-lane: a gravel track from the bridge up to the pavilion, crossing every bund
  const track = curve([[36, BY], [40, 17], [43, 12], [46, 8], [47, 5]], 12);
  c.stroke(track, 1.4, "gravel", { jitter: 0.2, seed: 24 });
  c.stroke(track, 0.6, "slab", { seed: 25 });
  // the hilltop pavilion
  c.ellipse(46.5, 4.5, 5, 2.8, "mossDeep"); c.ellipse(46.5, 4.8, 3.6, 1.8, "woodDark");
  tileRoof(c, 44, 1, 49, 2, "green"); for (let x = 44; x <= 49; x++) c.set(x, 3, (x - 44) % 2 === 0 ? "pillar" : "lit");
  c.rect(45, 4, 48, 5, "wood");
  // --- the village (west bank)
  c.ellipse(11, 18, 8.5, 8.5, "cobbleMoss"); c.ellipse(11, 18, 7.2, 7.2, "cobble");                     // the plaza
  c.rect(1, 17, 20, 19, "slab"); c.rect(1, 18, 20, 18, "brickWarm");                                    // the village lane
  // the ancestral hall: a grey-tiled hall with a red door and a front yard
  elevation(c, { cx: 8, yb: 11, roof: "greyDark", panel: "lit", rows: [["base", 6], ["pillars", 6], ["pillars", 6], ["roof", 7], ["roof", 5], ["roof", 2]], doorway: { half: 1, rows: 3, floor: "lacquerDark" } });
  c.rect(1, 12, 15, 14, "gravel");
  // houses: two terraces along the lane and a third behind the plaza
  shopRow(c, { x0: 1, x1: 14, y0: 21, y1: 26, facing: "n", seed: 1661, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "grey", "thatch"], walls: ["white", "whiteShade", "yellowWall"], windows: "latticeLight" });
  shopRow(c, { x0: 14, x1: 22, y0: 28, y1: 34, facing: "n", seed: 1662, minWidth: 4, maxWidth: 5, roofs: ["thatch", "greyDark"], walls: ["white", "whiteShade"], windows: "latticeLight" });
  shopRow(c, { x0: 1, x1: 9, y0: 29, y1: 35, facing: "n", seed: 1663, minWidth: 4, maxWidth: 5, roofs: ["grey", "greyDark"], walls: ["white", "yellowWall"], windows: "latticeLight" });
  shopRow(c, { x0: 15, x1: 20, y0: 3, y1: 9, facing: "s", seed: 1664, minWidth: 4, maxWidth: 6, roofs: ["greyDark", "thatch"], walls: ["white", "yellowWall"], windows: "latticeLight" });
  c.rect(1, 27, 22, 27, "slab"); c.rect(10, 28, 13, 34, "slab");                                       // the back lanes
  // --- the bridge: stepped ramps, a flat crown, parapets; the river is drawn under it
  const x0 = 17, x1 = 35, ramp = 5;
  for (let x = x0; x <= x1; x++) {
    const k = Math.min(x - x0, x1 - x);                                                                 // distance from the nearer head
    for (let y = BY - 2; y <= BY + 2; y++) {
      const edge = Math.abs(y - BY) === 2;
      c.set(x, y, k < ramp ? (k % 2 === 0 ? "marble" : "marbleGrey") : edge ? "marbleGrey" : y === BY ? "marbleWarm" : "marble");   // stair treads on the ramps, a golden lane over the crown
    }
    const post = (x - x0) % 3 === 0;
    c.set(x, BY - 3, post ? "cliffPale" : "marbleShade");                                               // carved parapet with posts
    c.set(x, BY + 3, post ? "cliffPale" : "marbleShade");
  }
  // the south face of the bridge: dressed stone pierced by one great semicircular arch with a pale ring,
  // the river running dark through it (seen from the south, the river flows toward the viewer)
  for (let x = x0; x <= x1; x++) for (const y of [BY + 4, BY + 5]) c.set(x, y, (x + y) % 3 === 0 ? "cliffPale" : "marbleShade");
  const archX = 28, archHalf = [4, 4, 3, 2, 1];                                                          // half-widths from the water line (y = BY + 9) up to the crown (y = BY + 5)
  const inArch = (x, y) => { const r = BY + 9 - y; return r >= 0 && r < archHalf.length && Math.abs(x - archX) <= archHalf[r]; };
  for (let y = BY + 6; y <= BY + 9; y++) for (let x = archX - 5; x <= archX + 5; x++) c.set(x, y, (x + y) % 3 === 0 ? "cliffPale" : "marbleShade");
  for (let y = BY + 5; y <= BY + 9; y++) for (let x = archX - 6; x <= archX + 6; x++) {
    const ring = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => inArch(x + dx, y + dy))) && !inArch(x, y);
    if (inArch(x, y)) c.set(x, y, y >= BY + 8 ? "waterWallB" : "archDark");
    else if (ring) c.set(x, y, "cliffPale");
  }
  // the approach ramps at each head
  c.rect(x0 - 2, BY - 2, x0 - 1, BY + 2, "marbleGrey"); c.rect(x1 + 1, BY - 2, x1 + 2, BY + 2, "marbleGrey");
  c.seal("cliff");
  c.paint((x, y) => (x === 0 || y === 0 || x === W - 1 || y === H - 1), "cliffMoss");

  // ---------------------------------------------------------------- landmark first
  // stone lions on each head, a pair of stelae and lanterns on the bridge's shoulders
  placeAll(c, [["guardian", x0 - 3, BY - 3], ["guardian", x0 - 3, BY + 3], ["guardian", x1 + 3, BY - 3], ["guardian", x1 + 3, BY + 3], ["monument", x0 - 1, BY - 4], ["monument", x1 + 1, BY + 4]]);
  placeAll(c, [["lanternGlow", x0 + 4, BY - 4], ["lanternGlow", x1 - 4, BY + 4]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 2, 18), access = near(c, 22, 18), eastHead = near(c, 37, 18), hall = near(c, 8, 12), plaza = near(c, 11, 18), washing = near(c, 21, 26), pavilion = near(c, 46, 5);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    toEast: routeBetween(c, [access.x, access.y], [eastHead.x, eastHead.y], { wide: 3 }),
    toPavilion: routeBetween(c, [eastHead.x, eastHead.y], [pavilion.x, pavilion.y], { wide: 1 }),
    toHall: routeBetween(c, [plaza.x, plaza.y], [hall.x, hall.y], { wide: 2 }),
    toWashing: routeBetween(c, [plaza.x, plaza.y], [washing.x, washing.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // the great camphor on the plaza, benches in its shade, a well; the hall yard
  placeAll(c, [["elderTree", 9, 15], ["bench", 8, 19], ["bench", 14, 15], ["well", 13, 21], ["bench", 6, 17]]);
  placeAll(c, [["guardian", 7, 12], ["guardian", 9, 12], ["censer", 8, 13], ["columnRed", 5, 13], ["columnRed", 11, 13], ["lanternRed", 3, 17], ["lanternRed", 3, 19]]);
  // the lane: willows by the river, ox cart, barrels, drying racks
  placeAll(c, [["willow", 21, 13], ["willow", 22, 23], ["willowDeep", 31, 12], ["willow", 30, 24], ["cart", 4, 20], ["barrels", 14, 20], ["crates", 18, 21], ["longTableCloth", 16, 20]]);
  // east bank: a few trees on the hill, rocks on the bunds, a water-buffalo shed's fence of bamboo screens
  c.scatter(["camphor", "osmanthus", "peach", "plum"], { region: (x, y) => x >= 34 && c.get(x, y) === c.tok("grass"), count: 12, spacing: 4 });
  c.scatter(["taihuPale", "rockMoss"], { region: (x, y) => x >= 34 && [c.tok("grass"), c.tok("paddy")].includes(c.get(x, y)), count: 5, spacing: 5 });
  placeAll(c, [["bambooScreen", 40, 22], ["bambooScreen", 42, 22], ["bench", 46, 6], ["lowTableTea", 47, 6], ["columnRed", 44, 4], ["columnRed", 49, 4]]);
  c.scatter(["bamboo", "bambooPale"], { region: (x, y) => x >= 49 && c.get(x, y) === c.tok("grass"), count: 8, spacing: 3 });
  const repair = c.ensureConnected(() => "earthBank");

  // ================================================================ decoration
  placeDecos(c, [["incense", 8, 14], ["offering", 9, 14], ["candles", 7, 14], ["bannerRed", 5, 15], ["bannerRed", 11, 15], ["goldCrest", 8, 13]]);
  placeDecos(c, [["cloth", 21, 25], ["bucket", 22, 26], ["basket", 20, 26], ["fish", 23, 25], ["cloth", 22, 27], ["pot", 5, 20], ["herb", 12, 20], ["wheat", 17, 20], ["sack", 4, 21], ["firewood", 15, 21], ["broom", 3, 22]]);
  placeDecos(c, [["lanternRed", x0 + 3, BY - 2], ["lanternRed", x1 - 3, BY + 2], ["lanternRed", x0 + 9, BY + 2], ["lanternRed", x0 + 9, BY - 2], ["flower", x0 - 2, BY], ["flower", x1 + 2, BY]]);
  c.scatterDeco(["shoots", "seedling", "tall"], { region: (x, y) => x >= 35, count: 70, spacing: 1.6, allowOn: s => s === c.tok("paddy") });
  c.scatterDeco(["lilyPad", "duckweed", "waterLily", "reed"], { region: (x, y) => x >= 35, count: 34, spacing: 2, allowOn: s => s === c.tok("paddyWater") });
  c.scatterDeco(["reed", "cattail", "tall", "wild", "tuft"], { region: (x, y) => x >= 20 && x <= 34, count: 30, spacing: 2, allowOn: s => [c.tok("bank"), c.tok("sand"), c.tok("shallowJade")].includes(s) });
  c.scatterDeco(["wild", "daisy", "tuft", "tall", "flower", "fern", "leaves"], { region: (x, y) => x <= 33, count: 60, spacing: 2, allowOn: s => [c.tok("grass"), c.tok("grassDeep"), c.tok("grassPale")].includes(s) });
  placeDecos(c, [["incense", 46, 5], ["cup", 47, 5], ["cushion", 45, 5], ["lantern", 45, 4]]);

  // ================================================================ lights
  c.light(26.5, BY + 0.5, 12, "#fff4d8", 0.65);                                    // morning sun on the bridge
  c.light(11.5, 18.5, 7, "#fff0c8", 0.5);                                           // the plaza under the camphor
  c.light(8.5, 12.5, 4, "#ffd890", 0.5, { flicker: 0.04 });
  c.light(46.5, 4.5, 5, "#fff0c8", 0.5);
  for (const [x, y] of [[3.5, 17.5], [3.5, 19.5], [21.5, 25.5]]) c.light(x, y, 3.2, "#ffd8a0", 0.4);
  c.light(40.5, 15.5, 8, "#e8f8d0", 0.4); c.light(42.5, 27.5, 8, "#e8f8d0", 0.35);
  c.light(18.5, 12.5, 5, "#fff0c8", 0.35); c.light(15.5, 23.5, 5, "#fff0c8", 0.35); c.light(30.5, 29.5, 6, "#e8f8d0", 0.3);

  const scene = makeScene({
    id: "fm16-06-spring-morning",
    name: "石橋のある古村 — 春の朝",
    description: "Warm, bright spring morning with a faint peach mist over the water: pale marble, new-green terraces glittering with flooded paddies.",
    palette: { ...BASE_PALETTE, base: "#4a6a44", secondary: "#9ab88a", accent: "#d8402a", surface: "#e8e8d8", emissive: "#fff0c0", light: "#fff8d8", leaf: "#5a9a40", petal: "#f4b4c8" },
    ambientColor: "#fff4d4",
    ambientIntensity: 0.98,
    theme: "core:scene-village-domestic",
    fog: { mode: "low-ground", color: "#fce8d0", opacity: 0.1, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#d8f0a0", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.32, blur: 1.8 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["organic", "axis", "reveal"],
    densityClass: "low",
    themeStatement: "春の朝の古い川辺の村。西岸の家々は大樟と祠堂を囲んで固まり、村の小路は東へ抜けて、緑の川を一跨ぎに越える長い石の単径間アーチ橋に出る。橋を渡ると東岸は水を張った棚田と若い稲の曲線の帯になって丘へ登り、頂に小さな亭が立つ。",
    primaryLandmark: { description: "川を一跨ぎにする長い単径間の石のアーチ橋（白大理石の甲板、中央の盛り上がり、彫刻の施された欄干、両端の石獅子と石碑）", cells: [[17, 15], [35, 21]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "村の小路の西の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "橋の西の袂、石獅子の間" },
      exit: { ...pavilion, passableRequired: true, note: "丘の上の亭" },
      exits: [],
      secondaryLandmarks: [{ id: "ancestralHall", ...hall, note: "祠堂の前庭" }, { id: "camphorPlaza", ...plaza, note: "大樟の広場" }, { id: "washingSteps", ...washing, note: "川の洗い場" }, { id: "eastBridgeHead", ...eastHead, note: "橋の東の袂" }],
      activityZones: [{ id: "plaza", ...near(c, 12, 18) }],
      quietZones: [{ id: "terraces", ...near(c, 42, 25) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "eastBridgeHead"], ["eastBridgeHead", "exit"], ["camphorPlaza", "ancestralHall"], ["camphorPlaza", "washingSteps"], ["entry", "camphorPlaza"]],
    protectedRoutes: [
      protectedRoute(c, { id: "village-lane-to-bridge", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toBridge, purpose: "村の小路から広場を抜けて橋の西の袂へ" }),
      protectedRoute(c, { id: "across-the-bridge", from: "primaryLandmarkAccess", to: "eastBridgeHead", waypoints: routes.toEast, purpose: "石橋を渡って東岸へ" }),
      protectedRoute(c, { id: "terrace-track", from: "eastBridgeHead", to: "exit", waypoints: routes.toPavilion, purpose: "棚田の間の小道を登り丘の亭へ", narrowIntent: "棚田の畦道は細い道として意図" }),
      protectedRoute(c, { id: "plaza-to-hall", from: "camphorPlaza", to: "ancestralHall", waypoints: routes.toHall, purpose: "大樟の広場から祠堂の前庭へ" }),
      protectedRoute(c, { id: "plaza-to-washing", from: "camphorPlaza", to: "washingSteps", waypoints: routes.toWashing, purpose: "広場から川の洗い場へ", narrowIntent: "洗い場への小道は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm16-06"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-06");
  return { c, scene, review, repair, routes };
}

export function riverVillageSource() {
  const { c, scene, review } = designRiverVillage();
  return toSource(c, {
    canonicalId: "FM16-06",
    id: "fm16-06",
    name: "石橋のある古村",
    description: "春の朝の古い川辺の村。村の小路は川を一跨ぎにする長い石のアーチ橋へ出て、東岸は棚田が丘の亭へ登る、静かで疎なマップ。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "old-village", "stone-arch-bridge", "rice-terraces", "river"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-locale-fringe",
    package: PACKAGE,
    scene,
    review
  });
}
