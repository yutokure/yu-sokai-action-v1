// FM23-09 赤い岩の大峡谷 — three red buttes in a basin of dry river, and a crack through the largest.
//
// The red country, in a low gold sun from the west. Everything that is not floor is rock in
// horizontal strata — red, orange, rose and cream — darkest at its foot where the
// shadow is and bright on its flat top, so each mesa reads as a stack of terraces. The hero starts
// at the south-west end of a dry riverbed of rose sand and follows it east into a basin where THE
// THREE SISTERS stand: three buttes, the middle one (the Grandmother) twice the others' size. A
// two-cell SLOT CANYON, dark and crooked, is cut straight through the Grandmother; walking
// it takes twenty cells and ends in a hidden pocket behind the butte where there is a pool, grass and
// three cottonwoods — the only green in the whole map. Round the basin: a garden of hoodoos in the
// west, a dry waterfall step on the riverbed, a sunset ledge at the north-east end of the bed.
// Layered + Corridor (the slot) + Hub (the basin); medium-low density, warm and dry.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, curve, debugDump, hash2, inEllipse, makeScene, natureKit, near, nearOn, placeAll, placeDecos, placeNear, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 84, H = 66;

export function designRedCanyon() {
  const c = new Canvas({ width: W, height: H, seed: 2309 });
  natureKit(c);
  const tok = name => c.tok(name);
  const on = (...names) => { const set = names.map(tok); return s => set.includes(s); };

  c.fillAll("night");

  // ================================================================ the floors: a dry river, a basin, a slot, a hidden pocket
  const sandTone = (x, y) => { const n = c.noise(x, y, 4, 3); return n > 0.7 ? "sandPale" : n > 0.45 ? "sandRed" : n > 0.28 ? "barrenRedLight" : "gravelRed"; };
  const basinTone = (x, y) => { const n = c.noise(x, y, 5, 3); return n > 0.68 ? "barrenRedLight" : n > 0.42 ? "barrenRed" : n > 0.25 ? "dirtRed" : "barrenRedDeep"; };
  // the dry river: from the south-west corner, east, then north-east to a ledge at the end of the bed
  const bed = curve([[4, 58], [14, 55], [24, 53], [34, 55], [46, 56], [58, 54], [66, 46], [70, 36], [72, 26], [77, 16], [78, 9]], 12);
  c.stroke(bed, 4.3, sandTone, { jitter: 1.1, seed: 2 });
  // the canyons round the buttes: a ring of floor about five cells wide round each butte, so that the three masses
  // are separate mesas with corridors between them, not islands in an open arena
  const buttes = [{ x: 33, y: 31, rx: 8.2, ry: 8.4 }, { x: 47.5, y: 26.5, rx: 11.4, ry: 11.6 }, { x: 61, y: 34, rx: 7.4, ry: 7.2 }];
  const RING = 5.6;
  c.paint((x, y) => inEllipse(x, y, 46, 38, 31, 20) && buttes.some(b => { const u = Math.hypot((x + 0.5 - b.x) / b.rx, (y + 0.5 - b.y) / b.ry); return u >= 0.9 && (u - 1) * Math.min(b.rx, b.ry) <= RING + (c.noise(x, y, 4, 2) - 0.5) * 2; }), basinTone);
  c.ellipse(45, 45, 12, 4.4, basinTone);                                            // the plaza in front of the slot
  // the dry waterfall: a step in the bed with a pool of shade below it
  c.ellipse(25, 53, 4.6, 3, "ledgeRed");
  // the hoodoo garden: a bay of open ground in the west of the basin
  c.ellipse(17, 33, 8.6, 7, basinTone);
  c.stroke(curve([[22, 44], [19, 39], [17, 33]], 8), 2, basinTone, { seed: 3 });
  // the sunset ledge at the end of the bed
  c.ellipse(78, 11, 5, 3.6, "ledgeRed");
  // the buttes: three masses stay rock (placeholder); carve them back out of the canyon floor
  for (const b of buttes) c.paint((x, y) => inEllipse(x, y, b.x, b.y, b.rx + (c.noise(x, y, 3, 2) - 0.5) * 2, b.ry + (c.noise(y, x, 3, 2) - 0.5) * 2), "night");
  // the slot canyon: from the south face of the Grandmother, a crooked two-cell crack to a pocket behind her
  const slot = curve([[47, 41], [47, 36], [49, 32], [46, 28], [48, 24], [47, 19], [48, 14]], 10);
  c.stroke(slot, 1.1, (x, y) => (hash2(x, y, 2) > 0.5 ? "ledgeDark" : "rockDark"), { jitter: 0.15, seed: 4 });
  // the hidden pocket: the only green
  c.ellipse(48, 9, 8.4, 4.8, (x, y) => (c.noise(x, y, 2.5, 2) > 0.5 ? "grassLight" : "moss"));
  c.ellipse(48, 8.6, 3.8, 2.2, "shallowClear"); c.ellipse(48, 8.6, 1.8, 1, "shallowDeep");

  // ================================================================ the rock: strata by height, shadow at the foot
  bandWalls(c, "night", [[2.2, (x, y) => (hash2(x, y, 1) > 0.5 ? "mesaShade" : "mesaDeep")]], {
    wobble: 1.5, scale: 5, seed: 11,
    last: (x, y, d) => {
      if (d > 11) return hash2(x, y, 7) > 0.8 ? "mesaRose" : "mesaCream";                                      // the flat top
      const band = Math.floor((y + c.noise(x, y, 4, 2) * 3.2) / 2.3) % 6;
      return ["mesaRed", "mesaOrange", "mesaRose", "mesaCream", "mesaOrange", "mesaRed"][band];
    }
  });
  c.seal("mesaShade");

  // ================================================================ anchors and routes
  const entry = nearOn(c, 6, 57, ["sandPale", "sandRed", "barrenRedLight", "gravelRed"]);
  const step = near(c, 25, 49), garden = near(c, 17, 33), plaza = near(c, 42, 45), mouth = near(c, 47, 42), pocket = near(c, 48, 11), bend = near(c, 47, 28), ledge = near(c, 78, 12), east = near(c, 66, 46);
  const routes = {
    toStep: routeBetween(c, [entry.x, entry.y], [step.x, step.y], { wide: 3 }),
    toPlaza: routeBetween(c, [step.x, step.y], [plaza.x, plaza.y], { wide: 3 }),
    toMouth: routeBetween(c, [plaza.x, plaza.y], [mouth.x, mouth.y], { wide: 3 }),
    slot: routeBetween(c, [mouth.x, mouth.y], [bend.x, bend.y], { wide: 1 }),
    slotEnd: routeBetween(c, [bend.x, bend.y], [pocket.x, pocket.y], { wide: 1 }),
    toGarden: routeBetween(c, [plaza.x, plaza.y], [garden.x, garden.y], { wide: 2 }),
    toEast: routeBetween(c, [plaza.x, plaza.y], [east.x, east.y], { wide: 3 }),
    toLedge: routeBetween(c, [east.x, east.y], [ledge.x, ledge.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, step, garden, plaza, mouth, pocket, bend, ledge, east]);

  // ================================================================ objects
  const dry = on("sandPale", "sandRed", "barrenRedLight", "gravelRed", "barrenRed", "dirtRed", "barrenRedDeep", "ledgeRed");
  // the hoodoo garden: a crowd of spires of every height, in rose, red and cream
  placeNear(c, [["spireRed", 12, 29], ["spireRose", 15, 36], ["spire", 20, 31], ["spireRed", 10, 34], ["pillarRed", 18, 27], ["spireRose", 22, 35], ["pillarCream", 13, 40], ["spire", 19, 40], ["spireRed", 8, 38], ["pillarRed", 24, 29], ["spireRose", 14, 31], ["spire", 21, 25]], 2);
  // the buttes' feet: fallen blocks and a few spires at the corners of the basin
  c.scatter(["boulderRed", "rockRedObj", "spireRed", "spireRose", "pillarRed"], { region: (x, y) => x > 22 && x < 72 && y > 20 && y < 54, count: 22, spacing: 4.2, allowOn: dry });
  // the bed: scrub, cactus, bones of something that tried to cross it in the drought
  c.scatter(["cactus", "cactusRound", "thornDry", "boulderRed"], { region: (x, y) => y > 44, count: 20, spacing: 4.4, allowOn: dry });
  placeNear(c, [["ribcage", 38, 56], ["driftwood", 58, 52], ["thornDry", 8, 55]], 3);
  // the hidden pocket: three cottonwoods round the pool
  placeNear(c, [["broadleafLight", 42, 8], ["broadleaf", 54, 9], ["willow", 48, 5], ["boulderMoss", 53, 12]], 2);
  const repair = c.ensureConnected(() => "mesaShade");

  // ================================================================ decoration
  c.scatterDeco(["desertGrass", "tumbleweed", "bones", "pebbles", "sprout", "salt"], { region: (x, y) => y > 18, count: 110, spacing: 2.4, allowOn: dry });
  c.scatterDeco(["tuft", "tall", "fern", "wildflower", "flower", "daisy", "clover", "mossPatch"], { region: (x, y) => y < 18, count: 34, spacing: 2, allowOn: on("grassLight", "moss") });
  c.scatterDeco(["reed", "cattail", "lilyPad", "duckweed"], { region: (x, y) => Math.hypot(x - 48, y - 8.6) < 5, count: 6, spacing: 2, allowOn: on("shallowClear", "shallowDeep", "grassLight") });
  c.scatterDeco(["pebbles", "desertGrass", "bones", "feather"], { region: () => true, count: 8, spacing: 5, allowOn: on("ledgeDark", "rockDark") });

  // ================================================================ lights
  c.light(20.5, 36.5, 16, "#ffa860", 0.4);                                 // the low sun on the west faces
  c.light(48.5, 29.5, 6, "#ffb870", 0.46); c.light(47.5, 20.5, 6, "#ffc890", 0.4);       // the slot glows
  c.light(48.5, 9.5, 10, "#d8ffd8", 0.5);                                 // the pocket's green
  c.light(78.5, 11.5, 9, "#ffc880", 0.42);                                 // the sunset ledge
  c.light(8.5, 57.5, 9, "#ffd0a0", 0.3);                                   // the start
  c.light(46.5, 46.5, 12, "#ffd0a0", 0.3);                                 // the basin

  const scene = makeScene({
    id: "fm23-09-red-afternoon",
    name: "赤い岩の大峡谷 — 西日の赤",
    description: "A low gold sun in red country: striped mesas cooling to violet in their shade, rose sand underfoot, one pocket of green.",
    theme: "core:scene-arid-frontier",
    palette: { ...BASE_PALETTE, base: "#7a3a2c", secondary: "#e08a58", accent: "#ffb860", emissive: "#ffd8a0", surface: "#f0c8a0", leaf: "#5aa050", light: "#ffe0c0" },
    ambientColor: "#ffdcc0",
    ambientIntensity: 0.84,
    fog: { mode: "layered-noise", color: "#ffd8b0", opacity: 0.04, speed: 0.03, scale: 3 },
    grading: [{ type: "color-tint", color: "#ffb890", strength: 0.06 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.08, blur: 1.0 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["layered", "corridor", "hub"],
    densityClass: "low",
    themeStatement: "西日の赤い岩の国。岩は赤・橙・薔薇・乳白の地層の縞で、麓は影で暗く頂は明るい平らな面。バラ色の砂の涸れ川を南西から東へ辿ると、三つの台地「三姉妹」（中央の「祖母」は両脇の倍の大きさ）が立つ盆地に出る。祖母の岩を幅2マスの暗く曲がる裂け目（スロットキャニオン）が貫いており、約20マス歩いた先には泉と草と三本の柳が囲む隠れた緑の窪地がある。盆地の西には尖岩の庭、涸れ川には乾いた滝の段、涸れ川の北東の端には夕日の岩棚。",
    primaryLandmark: { description: "三つの赤い台地「三姉妹」と、中央の最も大きな台地（祖母）を貫く幅2マスのスロットキャニオン。地層の縞と麓の影、平らな明るい頂", cells: [[25, 15], [68, 42]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "涸れ川の南西の端（開始地点）" },
      primaryLandmarkAccess: { ...mouth, passableRequired: true, note: "祖母の岩の南面、スロットキャニオンの入口" },
      exits: [],
      secondaryLandmarks: [{ id: "dry-fall", ...step, note: "涸れ川の乾いた滝の段" }, { id: "basin-plaza", ...plaza, note: "三姉妹に囲まれた盆地の広場" }, { id: "hoodoo-garden", ...garden, note: "西の尖岩の庭" }, { id: "slot-bend", ...bend, note: "スロットの曲がり、頭上を岩が覆う" }, { id: "hidden-pocket", ...pocket, note: "スロットの先の隠れた緑の窪地" }, { id: "east-bed", ...east, note: "涸れ川の東の曲がり" }, { id: "sunset-ledge", ...ledge, note: "涸れ川の北東の端の夕日の岩棚" }],
      activityZones: [{ id: "basin", ...near(c, 40, 46) }],
      quietZones: [{ id: "pocket-pool", ...near(c, 48, 9) }]
    },
    requiredConnections: [["entry", "dry-fall"], ["dry-fall", "basin-plaza"], ["basin-plaza", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "slot-bend"], ["slot-bend", "hidden-pocket"], ["basin-plaza", "hoodoo-garden"], ["basin-plaza", "east-bed"], ["east-bed", "sunset-ledge"]],
    protectedRoutes: [
      protectedRoute(c, { id: "bed-to-fall", from: "entry", to: "dry-fall", waypoints: routes.toStep, purpose: "涸れ川を乾いた滝の段へ", narrowIntent: "涸れ川は幅の変わる自然の道" }),
      protectedRoute(c, { id: "fall-to-basin", from: "dry-fall", to: "basin-plaza", waypoints: routes.toPlaza, purpose: "段から盆地の広場へ", narrowIntent: "涸れ川は幅の変わる自然の道" }),
      protectedRoute(c, { id: "plaza-to-slot", from: "basin-plaza", to: "primaryLandmarkAccess", waypoints: routes.toMouth, purpose: "広場から祖母の岩の南面へ" }),
      protectedRoute(c, { id: "slot-first-half", from: "primaryLandmarkAccess", to: "slot-bend", waypoints: routes.slot, purpose: "スロットキャニオンの前半を曲がりへ", narrowIntent: "スロットは幅2マス以下を意図" }),
      protectedRoute(c, { id: "slot-second-half", from: "slot-bend", to: "hidden-pocket", waypoints: routes.slotEnd, purpose: "スロットの後半を隠れた窪地へ", narrowIntent: "スロットは幅2マス以下を意図" }),
      protectedRoute(c, { id: "plaza-to-hoodoos", from: "basin-plaza", to: "hoodoo-garden", waypoints: routes.toGarden, purpose: "広場から西の尖岩の庭へ", narrowIntent: "庭への道は幅の変わる自然の道" }),
      protectedRoute(c, { id: "plaza-to-east-bed", from: "basin-plaza", to: "east-bed", waypoints: routes.toEast, purpose: "広場から涸れ川の東の曲がりへ", narrowIntent: "涸れ川は幅の変わる自然の道" }),
      protectedRoute(c, { id: "bed-to-ledge", from: "east-bed", to: "sunset-ledge", waypoints: routes.toLedge, purpose: "涸れ川を北東の夕日の岩棚へ", narrowIntent: "涸れ川は幅の変わる自然の道" })
    ],
    visualSelfQa: SELF_QA["fm23-09"],
    intendedEnclosures: []
  };
  debugDump(c, "fm23-09");
  return { c, scene, review, repair, routes, entry };
}

export function redCanyonSource() {
  const { c, scene, review, entry } = designRedCanyon();
  return toSource(c, {
    canonicalId: "FM23-09",
    id: "fm23-09",
    name: "赤い岩の大峡谷",
    description: "地層の縞で読める赤い岩の国。涸れ川を辿って三つの台地「三姉妹」の盆地へ入り、最大の台地を貫く幅2マスのスロットキャニオンの先の隠れた緑の窪地を目指す。",
    tags: ["fixed-map-200", "fm-23", "nature", "canyon", "red-rock", "slot-canyon"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-sandstone-canyon",
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
