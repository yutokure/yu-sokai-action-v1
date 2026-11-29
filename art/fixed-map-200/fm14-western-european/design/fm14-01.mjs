// FM14-01 石畳の旧市街 — the Old Town after the rain.
//
// A crooked tangle of lanes seen on a cold, damp morning. The player enters
// through the old south gate arch and climbs an S-shaped cobbled lane between
// leaning houses, past a tiny cooper's corner, until the lane squeezes to two
// cells and opens (Reveal) into the Three-Lane Square, whose fountain is the
// Primary Landmark. Side lanes lead to a hidden courtyard (quiet zone), a
// bakery dead end and a covered passage north. Houses are irregular parcels
// (not rectangles) with plaster fronts, lit windows and terracotta / slate roofs.
import { PACKAGE, Canvas, curve, debugDump, dressFrontage, placeAll, placeDecos, makeScene, near, BASE_PALETTE, paintHouses, partitionHouses, protectedRoute, reserveRoute, routeBetween, toSource, westernKit, windowLights } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 52, H = 44;

export function designOldTown() {
  const c = new Canvas({ width: W, height: H, seed: 1401 });
  westernKit(c);
  const damp = (x, y) => (c.noise(x, y, 3.2, 2) > 0.58 ? "cobbleWet" : c.noise(x + 11, y, 2.4, 2) > 0.72 ? "cobbleMoss" : "cobble");

  // ================================================================ terrain
  c.fillAll("terracotta");

  // The Three-Lane Square: an irregular flagged ring with a bright centre.
  const SQ = [28.5, 11.5];
  c.ellipse(SQ[0], SQ[1], 8.2, 5.6, damp);
  c.ellipse(SQ[0], SQ[1], 5.2, 3.6, "flag");
  c.disc(SQ[0], SQ[1], 3.0, "flagBright");
  c.disc(SQ[0], SQ[1], 2.2, "shallow");

  // The S-shaped entry lane, narrowing into the reveal.
  const main = curve([[24, 42], [24.5, 38], [20.5, 33.5], [19.5, 28.5], [24, 24.5], [28, 20], [27.5, 17], [27.5, 15]], 14);
  c.stroke(main, 1.55, damp, { jitter: 0.25, seed: 41 });
  // Cooper's corner: the lane swells to a small yard half way up.
  c.disc(21, 31, 3.1, damp);
  // West lane to the hidden courtyard.
  c.stroke(curve([[19.5, 28.5], [14, 27], [9.5, 25.5], [7, 21.5], [8.5, 17.5]], 12), 1.1, damp, { jitter: 0.15, seed: 42 });
  c.disc(8, 15.5, 3.7, "grassDeep");
  c.disc(8, 15.5, 2.6, "moss");
  // East lane to the bakery dead end.
  c.stroke(curve([[24, 24.5], [30, 25.5], [36, 25], [41, 22.5], [44, 19.5]], 12), 1.2, damp, { jitter: 0.2, seed: 43 });
  c.disc(44, 18, 2.5, damp);
  // North-east lane around the square to the high gate.
  c.stroke(curve([[34.5, 10], [38, 8.5], [42, 10], [44.5, 14]], 10), 1.05, damp, { jitter: 0.15, seed: 44 });
  // North: a covered passage out of the square (exit towards the upper town).
  c.stroke([[28, 7], [28, 2]], 1.0, "flagDark");
  // West side lane that skirts the square and meets the main lane.
  c.stroke(curve([[22, 11.5], [18, 13.5], [16, 18.5], [19.5, 23]], 10), 0.95, damp, { jitter: 0.12, seed: 45 });
  // Two one-cell alleys between house parcels.
  c.stroke(curve([[26, 36], [30, 35], [34, 36.5], [37, 39]], 8), 0.55, "cobbleDark", { seed: 46 });
  c.stroke(curve([[14, 34], [11, 36], [9, 39]], 6), 0.55, "cobbleDark", { seed: 47 });
  // Southern gate arch: pale stone piers frame the entry.
  c.rect(18, 40, 22, 43, "stoneLight");
  c.rect(26, 40, 30, 43, "stoneLight");
  c.rect(23, 41, 25, 42, "cobbleDark");
  // Houses are partitioned from the remaining solid ground.
  const solid = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.get(x, y) === c.tok("terracotta");
  paintHouses(c, partitionHouses(c, { region: solid, seeds: 92, spacing: 3.7, seed: 14 }), { windowRate: 0.3, doorRate: 0.2, seed: 140 });
  c.seal("stone");

  // ---------------------------------------------------------------- landmark
  c.putAll([["fountainMana", 28, 11]]);
  placeAll(c, [["bench", 25, 10], ["bench", 31, 10], ["bench", 25, 13], ["bench", 31, 13], ["lampPost", 23, 11], ["lampPost", 34, 11]]);
  placeAll(c, [["treeAutumn", 22, 7], ["treeAutumn", 33, 7]]);
  // ---------------------------------------------------------------- anchors
  const entry = near(c, 24, 41), exit = near(c, 28, 3), access = near(c, 28, 14);
  const courtyard = near(c, 8, 16), bakery = near(c, 44, 18), cooper = near(c, 21, 31);

  // ---------------------------------------------------------------- reserve
  const routes = {
    gateToSquare: routeBetween(c, [entry.x, entry.y], [access.x, access.y]),
    squareToPassage: routeBetween(c, [access.x, access.y], [exit.x, exit.y]),
    toCourtyard: routeBetween(c, [cooper.x, cooper.y], [courtyard.x, courtyard.y]),
    toBakery: routeBetween(c, [access.x, access.y], [bakery.x, bakery.y])
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // Cooper's corner.
  placeAll(c, [["barrels", 19, 30], ["barrels", 23, 33], ["crates", 18, 33], ["handcart", 22, 29], ["benchWood", 24, 31]]);
  placeAll(c, [["barrels", 21, 34], ["crates", 17, 28]]);
  // Hidden courtyard: a pear tree, a well, a bench and a bed of herbs.
  placeAll(c, [["well", 10, 17], ["benchWood", 6, 17], ["hedgeBlock", 5, 13], ["hedgeBlock", 11, 13]]);
  placeAll(c, [["tree", 7, 13], ["treeBlossom", 9, 14]]);
  // Bakery dead end.
  placeAll(c, [["longTableBread", 43, 16], ["barrels", 46, 17], ["handcart", 41, 18], ["crates", 46, 20]]);
  // Doorstep clutter on lanes (removable scatter).
  c.scatter(["barrels", "crates", "handcart", "hedgeBlock"], { region: (x, y) => c.isFloorAt(x, y), count: 34, spacing: 3.4, removable: true, allowOn: s => [c.tok("cobble"), c.tok("cobbleWet"), c.tok("cobbleMoss")].includes(s) });
  const repair = c.ensureConnected((x, y) => "stoneDark");

  // ================================================================ decoration
  const cob = (...names) => s => names.map(n => c.tok(n)).includes(s);
  // Lamps along the lanes.
  for (const [x, y] of [[23, 40], [25, 40], [22, 35], [25, 36], [20, 30], [21, 26], [24, 23], [27, 21], [29, 17], [26, 17], [32, 12], [25, 12], [33, 24], [39, 24], [44, 21], [37, 9], [8, 22]]) c.deco("lamp", x, y);
  // Frontage dressing: lanterns, signs, flower pots, goods.
  dressFrontage(c, { names: ["lantern", "sign", "potted", "flowerbed", "goods", "herb"], rate: 0.16, seed: 21, side: "s" });
  dressFrontage(c, { names: ["potted", "ivy", "bucket", "basket", "broom"], rate: 0.12, seed: 22, side: "n" });
  dressFrontage(c, { names: ["ivy", "firewood", "sack", "bucket", "lantern"], rate: 0.1, seed: 23, side: "e" });
  dressFrontage(c, { names: ["ivy", "potted", "sack", "basket"], rate: 0.1, seed: 24, side: "w" });
  // Damp cobbles: moss and leaves in the wet places, pebbles, a few fallen leaves.
  c.scatterDeco(["mossPatch", "leaves", "pebbles", "tuft"], { region: (x, y) => c.get(x, y) === c.tok("cobbleWet") || c.get(x, y) === c.tok("cobbleMoss"), count: 46, spacing: 1.6, allowOn: cob("cobbleWet", "cobbleMoss") });
  c.scatterDeco(["leaves"], { region: (x, y) => Math.hypot(x - 28.5, y - 11.5) < 9, count: 16, spacing: 1.7, allowOn: cob("cobble", "cobbleWet", "cobbleMoss", "flag") });
  // The fountain: a ring of flower beds and lanterns.
  placeDecos(c, [["flowerbed", 25, 11], ["flowerbed", 31, 11], ["flowerbed", 28, 8], ["flowerbed", 28, 14], ["waterLily", 27, 12], ["lilyPad", 29, 10], ["lilyPad", 30, 12], ["waterLily", 26, 10], ["lantern", 24, 11], ["lantern", 33, 11]]);
  // Courtyard: quiet garden.
  c.scatterDeco(["flower", "daisy", "tulip", "herb", "wild", "bush", "tuft"], { region: (x, y) => Math.hypot(x + 0.5 - 8, y + 0.5 - 15.5) < 3.7, count: 28, spacing: 1.2, allowOn: cob("grassDeep", "moss") });
  placeDecos(c, [["lantern", 6, 19], ["potted", 12, 16], ["rose", 4, 16], ["rose", 12, 15]]);
  // Bakery: bread trays and a hanging sign.
  placeDecos(c, [["bread", 42, 17], ["bread", 44, 17], ["basket", 45, 19], ["sack", 42, 20], ["sign", 43, 14], ["lantern", 41, 16], ["firewood", 46, 18]]);
  // Gate arch: crests and a lantern.
  placeDecos(c, [["crest", 23, 41], ["crest", 25, 41], ["lantern", 24, 40]]);

  // ================================================================ lights
  windowLights(c, { every: 3, radius: 2.3, color: "#ffd9a0", intensity: 0.3, cap: 34, seed: 11 });
  for (const [x, y] of [[23, 40], [25, 40], [22, 35], [25, 36], [20, 30], [21, 26], [24, 23], [27, 21], [29, 17], [26, 17], [32, 12], [25, 12], [33, 24], [39, 24], [44, 21], [37, 9], [8, 22]]) c.light(x + 0.5, y + 0.5, 3.1, "#ffe2b0", 0.34, { flicker: 0.03 });
  c.light(28.5, 11.5, 5.6, "#b9dcff", 0.5);
  c.light(8, 15.5, 4.4, "#cfe8c0", 0.25);
  c.light(44, 18, 3.6, "#ffcf8a", 0.4, { flicker: 0.05 });
  c.light(24, 41.5, 3.6, "#ffcf9a", 0.45, { flicker: 0.04 });

  const scene = makeScene({
    id: "fm14-01-rain-morning",
    name: "石畳の旧市街 — 雨上がりの朝",
    description: "Cold morning after rain: wet cobbles and puddles, a pale mist low in the lanes, warm windows still lit and a cool glow from the fountain.",
    theme: "core:scene-village-domestic",
    palette: { ...BASE_PALETTE, base: "#4b5563", secondary: "#7d8a9c", accent: "#e0a850", fabric: "#a8503f", surface: "#d0cabc", metal: "#8f99a6" },
    ambientColor: "#f2f5fa",
    ambientIntensity: 0.94,
    fog: { mode: "low-ground", color: "#d4dde8", opacity: 0.06, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#b4c8e4", strength: 0.05 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.12, blur: 1.2 }, { type: "vignette", strength: 0.18 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["organic", "reveal", "landmark-chain"],
    densityClass: "high",
    themeStatement: "雨上がりの朝、傾いた家並みの間を曲がりくねる石畳の路地を登り、狭い路地が三叉路広場へ開く瞬間に泉水が現れる、記憶に残る旧市街。",
    primaryLandmark: { description: "三叉路広場中央の泉水（フラッグストーンの輪、ベンチ、街灯、秋色の木に囲まれる）", cells: [[28, 11]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の古い城門アーチを抜けた直後の路地" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "広場の南縁から泉水を見上げる位置" },
      exit: { ...exit, passableRequired: true, note: "広場北の屋根付き通路（上町へ）" },
      exits: [],
      secondaryLandmarks: [
        { id: "cooperCorner", ...cooper, note: "路地が膨らむ樽屋の角" },
        { id: "courtyard", ...courtyard, note: "路地の奥に隠れた中庭（行き止まりは意図）" },
        { id: "bakery", ...bakery, note: "東の袋小路のパン屋" }
      ],
      activityZones: [{ id: "square", ...near(c, 31, 12) }],
      quietZones: [{ id: "courtyardGarden", ...near(c, 7, 16) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "cooperCorner"], ["cooperCorner", "courtyard"], ["primaryLandmarkAccess", "bakery"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-square", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gateToSquare, purpose: "城門から樽屋の角を経て三叉路広場へ登る主路", narrowIntent: "旧市街の細い路地として、一部は2マス未満の幅を意図" }),
      protectedRoute(c, { id: "square-to-passage", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.squareToPassage, purpose: "広場から北の屋根付き通路へ抜ける軸", narrowIntent: "屋根付き通路は1〜2マス幅を意図" }),
      protectedRoute(c, { id: "corner-to-courtyard", from: "cooperCorner", to: "courtyard", waypoints: routes.toCourtyard, purpose: "樽屋の角から隠れた中庭へ", narrowIntent: "秘密の中庭へ続く細い路地" }),
      protectedRoute(c, { id: "square-to-bakery", from: "primaryLandmarkAccess", to: "bakery", waypoints: routes.toBakery, purpose: "広場から東の袋小路のパン屋へ", narrowIntent: "袋小路へ続く細い路地" })
    ],
    visualSelfQa: SELF_QA["fm14-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm14-01");
  return { c, scene, review, repair, routes };
}

export function oldTownSource() {
  const { c, scene, review } = designOldTown();
  return toSource(c, {
    canonicalId: "FM14-01",
    id: "fm14-01",
    name: "石畳の旧市街",
    description: "雨上がりの朝の旧市街。傾いた家並みの間を曲がる石畳の路地を登ると、細い路地が突然開き、泉水のある三叉路広場が現れる。樽屋の角、隠れた中庭、袋小路のパン屋が路地の奥に潜む。",
    tags: ["fixed-map-200", "fm-14", "western-european", "old-town", "cobblestone", "outdoor"],
    visualScene: scene.id,
    audioScene: "fantasy-crown:audio-royal-capital",
    package: PACKAGE,
    scene,
    review
  });
}
