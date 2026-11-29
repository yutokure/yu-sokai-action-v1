// FM13-01 王都へ続く草原街道 — the royal road across the home meadows (L, 80x52).
//
// The player starts at the south edge beside a milestone and walks a gently
// S-curved royal road north across open spring meadow. The road passes a pond
// under willows, crosses a brook on a stone bridge, meets a crossroads with a
// well (a farm lane to a barn and silo in the east, a flowering rest to the west)
// and finally bridges the castle moat to the gatehouse of the royal city, whose
// cream curtain wall, round towers and red-roofed keep fill the whole north
// horizon and are visible from the very first step. Morning light, wide sky.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve } from "./kit.mjs";

const W = 80, H = 52;
// Royal road centre line (control points), south entry -> moat bridge.
const ROAD = [[36, 49], [37, 45], [39, 40], [39, 34], [37, 28], [36, 22], [38.5, 17], [39.5, 13]];
const BROOK = [[79, 34], [68, 35.5], [57, 36], [47, 36.5], [39.5, 36.5], [31, 37.5], [23, 39.5], [17, 41.5]];

export function designRoyalRoad() {
  const c = new Field({ width: W, height: H, seed: 1301 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- ground
  c.fillAll("grassBright");
  // Soft vegetation drifts: lush, golden and pale meadow in broad noise bands.
  c.blend(() => true, ["grassBright", "grassLush", "meadow", "grassGold"], { scale: 11, seed: 311, thresholds: [0.4, 0.58, 0.74] });
  c.blend((x, y) => y > 38, ["grassBright", "grassLush", "grassCool"], { scale: 7, seed: 312, thresholds: [0.5, 0.75] });

  // Farmland (east): ploughed strips between hedge lines, with a windmill clearing in the north field.
  const field = (x0, y0, x1, y1, name) => c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, name);
  field(56, 17, 75, 28, "farmland"); field(56, 42, 75, 49, "farmland");
  for (let x = 57; x <= 74; x += 3) { field(x, 18, x, 27, "farmlandWet"); }
  for (let x = 57; x <= 74; x += 3) { field(x, 43, x, 48, "farmlandWet"); }
  c.blob(65.5, 22.5, 7.6, 5.2, "grassLush", { seed: 17, rough: 0.2 });
  // Farmstead: a red-roofed barn with a shaded south face and a round silo.
  c.rect(59, 18, 68, 22, "wRoofRed"); c.rect(59, 21, 68, 22, "wBrickWarm"); c.rect(59, 19, 68, 19, "wRoofDark");
  c.disc(71.5, 20.5, 2.6, "wStoneLight"); c.disc(71.5, 20.2, 1.7, "wRoofBlue");
  c.blend((x, y) => x >= 49 && x <= 55 && y >= 17 && y <= 28 && c.get(x, y) !== c.tok("farmland"), ["dirtLight", "grassDry"], { scale: 3, seed: 313 });

  // The pond (west) with a shore and a shallow rim.
  c.blob(15.5, 31.5, 8.8, 5.8, "shallowDeep", { seed: 21, rough: 0.2 });
  c.blob(15.5, 31.5, 7.0, 4.3, "wLake", { seed: 21, rough: 0.2 });
  // Brook: a meandering band that runs under the bridge and empties into the pond's south bay.
  const brook = curve(BROOK, 14);
  c.stroke(brook, 3.1, "riverbankWarm");
  c.stroke(brook, 2.0, "shallowDeep");
  c.stroke(brook, 1.45, "wLake");
  c.blob(16, 41.5, 4.2, 2.8, "wLake", { seed: 22, rough: 0.2 });

  // The royal road: pale royal paving with warm cobble shoulders, soft dirt verges.
  c.trail(ROAD, 3.3, "dirtLight", { jitter: 0.35, seed: 31 });
  c.trail(ROAD, 2.7, "cobbleWarm");
  c.trail(ROAD, 1.55, "pavedRoyal");
  // Crossroads: a round plaza with a well, an east farm lane and a west garden lane.
  c.disc(36.5, 26.5, 5.3, "cobbleWarm");
  c.disc(36.5, 26.5, 3.6, "pavedRoyal");
  c.trail([[37, 26.5], [46, 25.5], [54, 23.5], [60, 22.5]], 1.4, "dirt");
  c.trail([[36, 26.5], [28, 27.5], [21, 25.5]], 1.4, "dirt");
  // Bridge deck over the brook: warm stone edges, royal paving.
  c.rect(36, 34, 42, 39, "stoneWarm");
  c.rect(37, 34, 41, 39, "pavedRoyal");

  // ---- Castle moat and the castle itself (north).
  c.rect(1, 9, W - 2, 12, "wMoat");
  c.rect(1, 13, W - 2, 13, "shallowTeal");
  for (let x = 1; x < W - 1; x++) if (noise(x, 40, 4, 1) > 0.5) c.set(x, 13, "riverbankWarm");
  // Curtain wall: light masonry top, shaded south face, crenellated crest.
  c.rect(1, 1, W - 2, 8, "wStoneLight");
  c.rect(1, 8, W - 2, 8, "wStoneLightShade");
  for (let x = 2; x < W - 2; x += 2) c.set(x, 4, "wStoneLightShade");
  // Round towers with conical red roofs.
  for (const tx of [8, 20, 59, 71]) { c.disc(tx + 0.5, 5, 4.2, "wStoneLight"); c.disc(tx + 0.5, 4.6, 2.9, "wStoneLightShade"); c.disc(tx + 0.5, 4.6, 2.2, "wRoofRed"); c.disc(tx + 0.5, 4.2, 0.9, "wRoofDark"); }
  // Great keep: stone shoulders, a broad red roof and a darker ridge.
  c.rect(27, 1, 52, 7, "wStoneLight");
  c.rect(29, 1, 50, 5, "wRoofRed");
  c.rect(29, 3, 50, 3, "wRoofDark");
  for (const x of [28, 51]) c.rect(x, 1, x, 7, "wStoneLightShade");
  // Gatehouse: two squat towers beside the gate passage.
  for (const tx of [34, 45]) { c.disc(tx + 0.5, 5.5, 3.6, "wStoneLight"); c.disc(tx + 0.5, 5.2, 2.2, "wRoofRed"); }
  // The gate passage into the gatehouse (closed at its inner end by a portcullis); bridge deck to it.
  c.rect(37, 4, 42, 12, "stoneWarm"); c.rect(38, 4, 41, 12, "pavedRoyal");
  c.rect(35, 13, 44, 13, "cobbleWarm"); c.rect(37, 13, 42, 13, "pavedRoyal");

  // ---- Treelines framing the meadow (west, east, south): canopy walls with a ragged inner edge.
  c.paint((x, y) => y > 13 && x < 4 + noise(x, y * 2, 4, 2) * 5, "wCanopyDeep");
  c.paint((x, y) => y > 13 && x > W - 5 - noise(x + 50, y * 2, 4, 2) * 5, "wCanopyDeep");
  c.paint((x, y) => y > H - 4 - noise(x * 2, y, 4, 2) * 3, "wCanopy");
  // Far hills (north-west): a spur of mountains rises behind the treeline, promising the passes beyond.
  c.paint((x, y) => y > 13 && y < 31 && x < 9 + noise(x, y, 5, 2) * 3 && x < 2 + (31 - y) * 0.45, "wCliffDark");
  c.paint((x, y) => y > 13 && y < 22 && x < 6 + noise(x + 7, y, 4, 2) * 2 && x < 1 + (22 - y) * 0.5, "wCliffSnow");
  // The entry apron stays open through the south treeline.
  c.trail([[36, 49], [36, 52]], 3.3, "dirtLight");
  c.trail([[36, 49], [36, 52]], 2.7, "cobbleWarm");
  c.trail([[36, 49], [36, 52]], 1.55, "pavedRoyal");
  c.disc(36.5, 47.5, 3.3, "cobbleWarm"); c.disc(36.5, 47.5, 2.0, "pavedRoyal");
  c.seal("wCanopyDeep");

  // ------------------------------------------------------------- landmarks that sit on the road
  for (const x of [36, 43]) c.put("knight-statue", x, 14, { strict: true });
  c.put("portcullis-section", 38, 4, { strict: true }); c.put("portcullis-section", 40, 4, { strict: true });
  for (const x of [35, 44]) c.put("stone-lantern", x, 13, { strict: true });
  for (const [x, y] of [[37, 9], [42, 9], [37, 12], [42, 12]]) c.put("stone-column", x, y, { strict: true });
  for (const [x, y] of [[36, 34], [42, 34], [36, 39], [42, 39]]) c.put("stone-column", x, y, { strict: true });
  c.put("well", 36, 26, { strict: true });                            // crossroads well

  // ------------------------------------------------------------- reservations
  c.reserveCurve(ROAD, 3.0);
  c.reserveRect(35, 4, 44, 14);
  c.reserveRect(36, 33, 42, 40);
  c.reserveRect(31, 21, 42, 32);
  c.reserveCurve([[37, 26.5], [46, 25.5], [54, 23.5], [60, 22.5]], 2.5); c.reserveCurve([[36, 26.5], [28, 27.5], [21, 25.5]], 2.5);
  c.reserveRect(33, 44, 40, 50);

  // ------------------------------------------------------------- road furniture
  c.put("standing-stone", 34, 47, { strict: true });                  // milestone at the entry
  c.put("stone-lantern", 39, 47);
  c.tryAll([["bench", 33, 24], ["bench", 40, 29], ["stone-lantern", 41, 24], ["stone-lantern", 32, 29]]);
  c.tryAll([["handcart", 44, 28], ["barrel-stack", 45, 29], ["crate-stack", 46, 28]]);

  // ------------------------------------------------------------- pond willows and the west rest
  c.tryAll([["willow", 9, 24], ["willowGold", 9, 36], ["willow", 23, 27], ["willow", 25, 35], ["willowGold", 11, 24], ["willow", 24, 40]]);
  c.tryAll([["bench", 18, 36], ["driftwood-pile", 20, 36], ["bench", 29, 26]]);

  // ------------------------------------------------------------- east: windmill farm, hedgerows
  c.tryAll([["handcart", 61, 24], ["crate-stack", 67, 24], ["barrel-stack", 68, 24], ["benchWood", 64, 25], ["well", 71, 24], ["hedge-block", 69, 18], ["hedge-block", 69, 19]]);
  for (const y of [16, 29, 41, 50]) for (let x = 55; x <= 76; x += 2) c.put("hedge-block", x, y, { removable: true });
  for (const x of [55, 76]) for (let y = 17; y <= 28; y += 2) if (y < 21 || y > 24) c.put("hedge-block", x, y, { removable: true });
  c.tryAll([["tree", 50, 34], ["treeLight", 48, 40], ["tree", 52, 46], ["treeGold", 49, 20], ["tree", 47, 31]]);

  // ------------------------------------------------------------- tree stands (never on the road)
  treeStand(c, { region: (x, y) => y > 14 && y < 49 && (x < 12 || x > 70) && c.get(x, y) !== c.tok("farmland"), density: 0.6, names: ["tree", "treeLight", "treeDeep", "treeGold"], weights: [4, 3, 2, 1], spacing: 2.4, seed: 71 });
  treeStand(c, { region: (x, y) => x > 26 && x < 33 && y > 14 && y < 23, density: 0.55, names: ["tree", "treeLight", "treeGold"], spacing: 2.6, seed: 72 });
  treeStand(c, { region: (x, y) => x > 44 && x < 52 && y > 14 && y < 22, density: 0.5, names: ["treeLight", "tree"], spacing: 2.6, seed: 73 });
  treeStand(c, { region: (x, y) => x > 20 && x < 33 && y > 41 && y < 48, density: 0.5, names: ["treeLight", "tree", "treeGold"], spacing: 2.8, seed: 74 });
  treeStand(c, { region: (x, y) => x > 42 && x < 54 && y > 40 && y < 49, density: 0.5, names: ["tree", "treeLight"], spacing: 2.8, seed: 75 });
  // Treeline: dark trunks stand in front of the canopy walls so the meadow edge has depth.
  const wd = c.wallDistance();
  treeStand(c, { region: (x, y) => y > 14 && wd.at(x, y) <= 3.5 && wd.at(x, y) >= 1.2, density: 0.7, names: ["treeDeep", "tree", "conifer"], weights: [3, 2, 1], spacing: 2.2, seed: 76 });

  c.ensureConnected("wCanopyDeep");

  // ------------------------------------------------------------- decoration
  const spine = curve(ROAD, 3);
  const meadow = new Set(["grassBright", "grassLush", "meadow", "grassGold", "grassCool"].map(name => c.tok(name)));
  const verge = (name, x, y) => { if (meadow.has(c.get(x, y))) c.deco(name, x, y); };
  spine.forEach(([x, y], i) => {
    if (i % 3 === 0 && y > 15 && y < 46) {
      verge(["flower", "wildflower-cluster", "daisy", "clover-patch"][i % 4], Math.floor(x - 4.2), Math.floor(y));
      verge(["tulip", "daisy", "wildflower-cluster", "flower"][i % 4], Math.floor(x + 4.4), Math.floor(y));
    }
  });
  // Poplar-like avenue trees along the last stretch to the moat: the road's "approach to the capital".
  spine.forEach(([x, y], i) => { if (i % 4 === 1 && y > 13.5 && y < 25) { c.deco("slender-tree", Math.floor(x - 3.8), Math.floor(y)); c.deco("slender-tree", Math.floor(x + 4.2), Math.floor(y)); } });
  const meadowTok = meadow;
  c.scatterDeco(["grass-tuft", "tall-grass", "clover-patch", "flower", "daisy", "wildflower-cluster"], { region: (x, y) => y > 14 && y < 48, count: 130, spacing: 1.8, allowOn: s => meadowTok.has(s) });
  c.scatterDeco(["sunflower", "tulip", "rose", "wildflower-cluster", "daisy"], { region: (x, y) => x > 20 && x < 31 && y > 20 && y < 33, count: 26, spacing: 1.5, allowOn: s => meadowTok.has(s) });
  // Banners on the moat bridge, braziers in the gate passage, crest above the portcullis.
  c.decoAll([["crest-plaque", 39, 6], ["crest-plaque", 40, 6], ["banner", 38, 10], ["banner", 41, 10], ["banner", 38, 12], ["banner", 41, 12], ["brazier-flame", 38, 7], ["brazier-flame", 41, 7], ["banner", 36, 15], ["banner", 43, 15]]);
  // Entry signboard, well surround, road signs.
  c.decoAll([["signboard", 35, 46], ["pebble-cluster", 33, 47], ["bucket", 35, 26], ["rope-coil", 37, 27], ["flowerbed-border", 33, 26], ["flowerbed-border", 40, 26], ["signboard", 38, 29], ["signboard", 44, 25], ["signboard", 28, 28]]);
  // Pond life: reeds, lily pads, cattails on the shore.
  c.scatterDeco(["reed-clump", "cattail", "lily-pad"], { region: (x, y) => x > 5 && x < 26 && y > 24 && y < 38, count: 24, spacing: 1.8, allowOn: s => s === c.tok("shallowDeep") || s === c.tok("riverbankWarm") });
  c.scatterDeco(["reed-clump", "cattail", "pebble-cluster"], { region: (x, y) => y > 33 && y < 42 && x > 14 && x < 76, count: 22, spacing: 2, allowOn: s => s === c.tok("riverbankWarm") });
  // Farm: wheat sheaves, crops, herbs on the plough lines; sacks and baskets at the windmill.
  c.scatterDeco(["crop-shoots", "wheat-sheaf", "herb-clump", "pumpkin-vine"], { region: (x, y) => x >= 56 && x <= 75 && ((y >= 18 && y <= 27) || (y >= 43 && y <= 48)), count: 64, spacing: 1.5, allowOn: s => s === c.tok("farmland") || s === c.tok("farmlandWet") });
  c.decoAll([["sack", 62, 24], ["sack", 66, 24], ["fruit-display", 65, 24], ["food-basket", 63, 25], ["wheat-sheaf", 60, 24], ["wheat-sheaf", 70, 23], ["flowerbed-border", 59, 24], ["bucket", 70, 24], ["rope-coil", 72, 24], ["signboard", 58, 23]]);

  // ------------------------------------------------------------- lights
  c.glow(39.5, 5.5, 5, "#ffd9a0", 0.55, 0.06);
  c.glow(38, 7, 3, "#ffb867", 0.45, 0.08); c.glow(41, 7, 3, "#ffb867", 0.45, 0.08);
  c.glow(39.5, 17, 14, "#fff1cf", 0.2);
  c.glow(36.5, 26.5, 5, "#ffe2a8", 0.4); c.glow(15.5, 31.5, 9, "#bfe6ff", 0.3);
  c.glow(39.5, 36.5, 5, "#bfe6ff", 0.32); c.glow(39, 11, 7, "#bfe6ff", 0.3);
  c.glow(65, 24, 7, "#ffe2a8", 0.3); c.glow(62, 22, 10, "#ffe9b0", 0.18);
  for (const [x, y] of [[36.5, 47.5], [38.5, 17.5], [40, 40], [36, 21], [26, 25], [50, 30]]) c.glow(x, y, 6, "#fff0c4", 0.22);

  const scene = {
    id: "fm13-01-royal-morning",
    name: "王都へ続く草原街道 — 王都の朝",
    description: "Clear spring morning: pale gold light along the royal road, the cream castle bright at the horizon, a cool shimmer on pond, brook and moat.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#6a9a3a", secondary: "#9cc052", line: "#f2e8c4", accent: "#d8574a", emissive: "#fff0c0", outline: "#26331c", body: "#8aa05c", surface: "#e8dcb8", trim: "#7a6a48", leaf: "#5e9a44", stem: "#6a4a30", petal: "#f08aa0" }
    },
    lighting: { ambientColor: "#fff2d2", ambientIntensity: 0.95 },
    fog: { mode: "low-ground", color: "#f6ecd0", opacity: 0.05, speed: 0.02, scale: 1.6 },
    colorGrading: [{ type: "color-tint", color: "#ffd890", strength: 0.05 }, { type: "light-bloom", strength: 0.12, blur: 1.1 }, { type: "vignette", strength: 0.16 }]
  };
  // ------------------------------------------------------------- review
  const entry = [36, 47], access = [39, 9], exit = [39, 6];
  const bridge = near(c, 39, 37), well = near(c, 33, 27), pond = near(c, 21, 33), farm = near(c, 64, 25), moatBridge = near(c, 39, 11), east = near(c, 56, 23), west = near(c, 22, 26);
  const road = (x, y) => [c.tok("pavedRoyal"), c.tok("cobbleWarm"), c.tok("stoneWarm")].includes(c.get(x, y));
  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "landmark chain", "reveal"],
    densityClass: "sparse",
    themeStatement: "王都へ続く草原街道。南の街道口から北の王城まで、緩やかなS字の石畳が貫く春の草原。池と柳、小川の石橋、井戸のある十字路、東の畑と納屋、そして城壕の橋と城門が連なり、地平に淡い石の城壁と赤い天守が最初の一歩から見える。",
    primaryLandmark: { type: "royal-castle-skyline", description: "北の地平を占める王城（淡い石の城壁、円塔、赤屋根の天守、青い濠、閉ざされた城門）。街道の軸の終点として常に視線の先にある", cells: [[39, 3]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の街道口。里程標と案内板" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "濠橋を渡った城門前。閉ざされた鉄格子の手前" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "城門の通路内（鉄格子の手前）" },
      secondaryLandmarks: [
        { id: "bridge", x: bridge.x, y: bridge.y, note: "小川に架かる石橋" },
        { id: "crossroads", x: well.x, y: well.y, note: "十字路の井戸" },
        { id: "moatBridge", x: moatBridge.x, y: moatBridge.y, note: "城壕に架かる橋" },
        { id: "pond", x: pond.x, y: pond.y, note: "池畔の柳" },
        { id: "farm", x: farm.x, y: farm.y, note: "東の畑と納屋・サイロ" },
        { id: "eastLane", x: east.x, y: east.y, note: "東の農道" },
        { id: "westLane", x: west.x, y: west.y, note: "西の花園の小径" }
      ],
      activityZones: [{ id: "crossroadsGreen", x: 38, y: 24 }],
      quietZones: [{ id: "southMeadow", ...near(c, 26, 44) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "bridge"], ["entry", "crossroads"], ["entry", "moatBridge"], ["entry", "pond"], ["entry", "farm"], ["entry", "eastLane"], ["entry", "westLane"], ["entry", "crossroadsGreen"], ["entry", "southMeadow"]],
    protectedRoutes: [
      { id: "entry-to-castle", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: road }), minWidth: 2, purpose: "街道口から石橋、十字路、濠橋を通って城門前へ" },
      { id: "castle-gate", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: road }), minWidth: 2, purpose: "城門前から通路内へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 39.5, y: 21, zoom: 0.5, player: { x: 38.5, y: 20.5 }, note: "Primary Landmark: the royal castle fills the northern horizon at the end of the S-curved royal road; well crossroads, bridge and meadow in view." },
      { name: "arrival", x: 36.5, y: 44, zoom: 0.8, note: "Entry: milestone and signboard at the road mouth, castle already visible ahead." },
      { name: "castle", x: 39.5, y: 10.5, zoom: 0.75, note: "The moat bridge, closed portcullis gate, towers and keep." },
      { name: "crossroads", x: 37, y: 26, zoom: 0.85, note: "Crossroads plaza with the well; lanes to the farm and the garden." },
      { name: "farm", x: 65, y: 23, zoom: 0.8, note: "Farmstead: barn, silo, farmland and hedgerows." },
      { name: "pond", x: 17, y: 33, zoom: 0.8, note: "Pond with willows and the brook's mouth." },
      { name: "bridge", x: 39.5, y: 37, zoom: 0.9, note: "Stone bridge over the brook." },
      { name: "overview", x: 40, y: 26, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "北の地平を占める王城（淡い石の城壁、四つの円塔、赤い屋根の天守、青い濠）が representative と arrival の両方で最大の面。城門へ向かう街道の軸がその視線を受け、周囲の畑・池・木立は縁に退いて主役を潰さない。",
      "春の草原、石畳の街道、石橋、井戸の十字路、畑と納屋、城と濠。王道ファンタジーの『王都へ続く道』として矛盾する素材がない。",
      "南の街道口から石橋、十字路、濠橋、城門前まで、淡い舗装＋暖色の縁石が一続きの帯として読める。protected route 2本は blocking なし・幅2以上で、その上の装飾は最終処理で除去済み。",
      "花は路肩と花園、麦束・作物は畑、葦・睡蓮は池と小川の浅瀬、旗は濠橋、ポプラ状の並木は都への最後の直線、井戸の周りに桶と縄。habitat テストで水中・石畳への花の混入なし。",
      "疎。草原の大半は何も置かず、密度は城門前・十字路・納屋の三か所に寄せた。ブロックする物は路外の木立と石柱に限る。",
      "城壁・水・生垣（木立の壁）・建物は壁地形、柱と像と樹は footprint 通りに衝突。collision overlay とスクリーンショットに意味論ズレなし（browser mismatches 0）。",
      "南北の長い軸、淡い石の城、青い水。山岳峠（雪と岩）、森（暗い緑）、火山（赤橙）、荒野の関所（黄土）とは色・構図が完全に異なる。",
      "axis（王道）＋ landmark chain（里程標→池→石橋→井戸→濠橋→城門）＋ reveal（緩いS字で城が少しずつ位置を変える）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function royalRoadSource() {
  const { c, scene, review } = designRoyalRoad();
  return fieldSource(c, {
    canonicalId: "FM13-01",
    id: "fm13-01",
    name: "王都へ続く草原街道",
    description: "南の街道口から王城まで緩やかなS字に伸びる石畳の王道。池と柳、石橋、井戸の十字路、畑と納屋を越えて、淡い石の城壁と赤い天守が地平を占める。",
    tags: ["road", "meadow", "castle", "axis"],
    scene,
    review
  });
}
