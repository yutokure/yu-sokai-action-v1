// FM13-06 海岸街道 — the coast road to the lighthouse (M, 74x38).
//
// A cobbled road runs east along the sea with the whole north of the map as
// water. In the west a wide beach carries a boathouse, a jetty and a stranded
// wreck; in the middle the road is squeezed onto a cliff shelf with only
// sea on its left; then the land swells into a rocky headland where the
// striped lighthouse stands with a keeper's cottage at its foot. Rock islets
// break up the shallows. Cool bright morning, one warm light at the lantern.
import { Field, fieldSource, selfQa, near, routeWaypoints, curve, treeStand, clamp } from "./kit.mjs";

const W = 74, H = 38;
const ROAD = [[2, 27], [12, 25.5], [24, 23], [36, 21], [48, 19], [57, 16.5], [62, 14]];
const roadY = x => { const s = curve(ROAD, 12); let best = s[0]; for (const p of s) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; return best[1]; };
const LH = { x: 66, y: 10 };                                    // lighthouse centre

export function designCoastRoad() {
  const c = new Field({ width: W, height: H, seed: 1306 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);
  const beach = x => (x < 26 ? 7.5 - (x / 26) * 3.3 : x < 50 ? 1.2 : 3.4);          // beach depth north of the road centre line

  // ------------------------------------------------------------- land and sea
  c.fillAll("grassCool");
  c.blend(() => true, ["grassCool", "grassBright", "grassDry", "grassCool"], { scale: 8, seed: 461, thresholds: [0.4, 0.62, 0.85] });
  const sea = (x, y) => (roadY(x) - y) > beach(x) + (noise(x, y, 5, 2) - 0.5) * 2.4 + (x >= 54 ? -Math.max(0, 9 - Math.hypot(x - LH.x, y - LH.y)) * 1.0 : 0);
  c.paint((x, y) => sea(x, y), "wLake");
  // Shallows: a wading rim around every sea cell, then sand above the line.
  const seaDist = c.distanceField((x, y) => c.get(x, y) === c.tok("wLake"));
  c.paint((x, y) => !c.isWallAt(x, y) && seaDist.at(x, y) <= 2.3 && roadY(x) - y > 0.5, (x, y) => (seaDist.at(x, y) <= 1.2 ? "shallowTeal" : "shallow"));
  c.paint((x, y) => !c.isWallAt(x, y) && seaDist.at(x, y) > 2.3 && seaDist.at(x, y) <= 5.2 && roadY(x) - y > 0.2 && x < 56, (x, y) => (seaDist.at(x, y) < 3.4 ? "sandWet" : noise(x, y, 3, 2) > 0.5 ? "sand" : "sandPale"));
  // Deep water further out: darker.
  c.paint((x, y) => y < 6 && c.get(x, y) === c.tok("wLake") && noise(x, y, 6, 2) > 0.4, "wLakeDeep");
  // Cliff shelf: in the middle section the sea is held back by a band of rock on the road's north side.
  c.paint((x, y) => x >= 26 && x < 50 && roadY(x) - y > 1.8 && roadY(x) - y < 3.4 + noise(x, y, 4, 2) * 1.6, (x, y) => (noise(x, y, 3, 2) > 0.5 ? "wCliffWarm" : "wCliff"));
  // Inland: a cliff face closes the south.
  c.paint((x, y) => y > 31 + noise(x, y, 5, 2) * 3, (x, y) => (noise(x + 7, y, 3, 2) > 0.5 ? "wCliffWarm" : "wRock"));
  c.paint((x, y) => y > 29 && y <= 31 + noise(x, y, 5, 2) * 3 && noise(x, y, 3, 2) > 0.55, "gravelWarm");

  // ------------------------------------------------------------- the headland and the lighthouse
  c.blob(LH.x + 1, LH.y + 3, 9.5, 8.0, "roughRock", { seed: 21, rough: 0.14 });
  c.blob(LH.x + 1, LH.y + 3.4, 7.4, 6.0, "grassBright", { seed: 23, rough: 0.2 });
  c.blend((x, y) => { const d = Math.hypot(x - LH.x - 1, y - LH.y - 3); return d > 6.6 && d < 9.5 && !c.isWallAt(x, y); }, ["roughRock", "gravelWarm", "roughDark"], { scale: 2.6, seed: 462, thresholds: [0.4, 0.75] });
  c.blend((x, y) => Math.hypot(x - LH.x - 1, y - LH.y - 3) < 6.6 && !c.isWallAt(x, y), ["grassBright", "grassLush", "meadow"], { scale: 3, seed: 463, thresholds: [0.4, 0.7] });
  c.blob(LH.x + 1, LH.y + 3, 9.5, 8.0, "shallow", { seed: 22, rough: 0.14, when: (x, y) => Math.hypot(x - LH.x - 1, y - LH.y - 3) > 8.4 && sea(x, y) });
  // Tower: a tall striped column in the same pseudo-front view as the castle (white and red bands, a balcony,
  // a dark lantern room under a red cap), standing on the headland's north rim. Solid.
  c.rect(64, 4, 68, 12, "wStoneLight");
  for (const y of [5, 6, 9, 10]) c.rect(64, y, 68, y, "wRoofRed");
  c.rect(63, 3, 69, 3, "wStoneLightShade");
  c.rect(65, 1, 67, 2, "wRoofDark");
  c.rect(64, 1, 68, 1, "wRoofRed");
  c.rect(66, 12, 66, 12, "stoneWarm");                               // the tower door
  // Keeper's cottage: a small red-roofed block with a shaded south wall.
  c.rect(57, 17, 62, 20, "wRoofRed"); c.rect(57, 20, 62, 20, "wBrickWarm"); c.rect(57, 18, 62, 18, "wRoofDark");
  // Boathouse (west): timber walls and a dark roof.
  c.rect(5, 29, 12, 32, "wRoofDark"); c.rect(5, 32, 12, 32, "wWoodDark"); c.rect(7, 29, 10, 29, "wRoofRed");
  // Stone steps from the road up the headland.
  c.trail([[62, 14.5], [64.5, 13.8], [66, 13]], 1.4, "stoneWarm");
  c.rect(65, 13, 67, 13, "stoneWarm");

  // ------------------------------------------------------------- the road
  c.trail(ROAD, 2.5, "gravelWarm", { jitter: 0.3, seed: 31 });
  c.trail(ROAD, 1.95, "cobbleCool");
  c.trail(ROAD, 0.95, "cobble");
  // ---- jetty: planks into the sea from the beach, with a landing at the end
  c.rect(10, 12, 12, 19, "wood"); c.rect(8, 9, 14, 12, "woodPale"); c.rect(9, 10, 13, 11, "wood");
  c.paint((x, y) => x >= 9 && x <= 13 && y >= 18 && y <= 20 && c.isWallAt(x, y), "shallow");
  c.stroke([[11, 19], [11, 24]], 1.4, "sand");
  // ---- west beach landing and the entry apron
  c.disc(3.5, 27.5, 3.3, "cobbleCool");
  c.seal("wCliffDark");

  // ------------------------------------------------------------- landmarks
  for (const [x, y] of [[64, 14], [68, 14], [63, 11], [69, 11]]) c.put("stone-lantern", x, y);
  c.tryAll([["benchWood", 59, 15], ["barrel-stack", 63, 18], ["crate-stack", 64, 19], ["handcart", 62, 21]]);
  c.tryAll([["stone-lantern", 14, 13], ["bench", 9, 11], ["barrel-stack", 13, 10]]);                           // jetty landing
  c.put("shipwreck-section", 20, 17); c.tryAll([["giant-shell", 26, 15], ["driftwood-pile", 22, 19], ["driftwood-pile", 17, 21], ["tide-pool-rock", 24, 16], ["tide-pool-rock", 14, 17]]);
  c.tryAll([["handcart", 3, 25], ["crate-stack", 14, 28], ["barrel-stack", 13, 29], ["fallen-log", 4, 33]]);   // boathouse yard
  c.reserveCurve(ROAD, 2.6, 12); c.reserveRect(9, 9, 14, 25); c.reserveRect(2, 25, 5, 29); c.reserveRect(62, 12, 68, 17);

  // ------------------------------------------------------------- rocks in the shallows and the slope
  const seaTokens = [c.tok("shallowTeal"), c.tok("shallow")];
  c.scatter(["tide-pool-rock", "coral-boulder", "tide-pool-rock"], { region: (x, y) => y < roadY(x) - 3 && seaTokens.includes(c.get(x, y)), count: 18, spacing: 3.4, removable: true });
  c.scatter(["tide-pool-rock", "driftwood-pile", "coral-boulder"], { region: (x, y) => [c.tok("sand"), c.tok("sandWet"), c.tok("sandPale")].includes(c.get(x, y)), count: 20, spacing: 3.2, removable: true });
  c.tryAll([["palm-tree", 5, 21], ["palm-tree", 8, 23], ["conifer", 30, 26], ["coniferDeep", 36, 27], ["conifer", 42, 25], ["coniferDeep", 47, 24], ["conifer", 52, 22], ["conifer", 56, 25], ["coniferDeep", 66, 24], ["conifer", 68, 20]]);
  treeStand(c, { region: (x, y) => y > roadY(x) + 3 && y < 29 && !c.isWallAt(x, y) && x > 14 && x < 70, density: 0.32, names: ["conifer", "coniferDeep", "conifer", "treeDeep"], spacing: 4, seed: 111 });
  // Standing rock islets: sea stacks poking out of the deep water.
  for (const [x, y, r] of [[30, 6, 2.6], [44, 3.5, 2.2], [20, 5, 2.0], [54, 8, 2.4], [38, 8, 1.8]]) { c.disc(x + 0.5, y + 0.5, r + 1.2, "shallowTeal"); c.disc(x + 0.5, y + 0.5, r, "wCliffDark"); c.disc(x + 0.2, y + 0.2, r - 1, "wCliffWarm"); }
  c.ensureConnected("wLake");

  // ------------------------------------------------------------- decoration
  const sandTok = new Set(["sand", "sandWet", "sandPale"].map(name => c.tok(name)));
  const slopeTok = new Set(["grassCool", "grassBright", "grassDry", "gravelWarm"].map(name => c.tok(name)));
  c.scatterDeco(["seashell-scatter", "starfish", "beachgrass", "pearl-shell", "pebble-cluster", "seaweed"], { region: () => true, count: 90, spacing: 1.7, allowOn: s => sandTok.has(s) });
  c.scatterDeco(["tide-foam", "seaweed", "kelp-sprig"], { region: () => true, count: 60, spacing: 1.7, allowOn: s => s === c.tok("shallowTeal") || s === c.tok("shallow") });
  c.scatterDeco(["tall-grass", "beachgrass", "grass-tuft", "wildflower-cluster", "daisy", "clover-patch", "flower"], { region: (x, y) => y > roadY(x) + 2.5, count: 160, spacing: 1.7, allowOn: s => slopeTok.has(s) });
  c.scatterDeco(["barnacles", "sponge", "coral-sprig", "pebble-cluster"], { region: (x, y) => y < 20, count: 18, spacing: 2.6, allowOn: s => s === c.tok("shallow") });
  c.decoAll([["signboard", 4, 24], ["fish-basket", 7, 28], ["rope-coil", 12, 28], ["bucket", 13, 27], ["fish-basket", 12, 12], ["rope-coil", 10, 13], ["signboard", 11, 19], ["hanging-lantern", 10, 10], ["hanging-lantern", 12, 10]]);
  c.decoAll([["signboard", 61, 16], ["firewood", 63, 17], ["sack", 59, 19], ["potted-herb", 58, 16], ["flowerbed-border", 61, 21], ["crest-plaque", 66, 13], ["brazier-flame", 65, 13], ["brazier-flame", 67, 13]]);
  c.decoAll([["bone-fragments", 20, 19], ["shell-fossil", 19, 19], ["feather-scatter", 21, 19]]);

  // ------------------------------------------------------------- lights
  c.glow(66.5, 3.5, 16, "#ffe9a8", 0.62, 0.04); c.glow(66.5, 2.5, 4, "#ffffff", 0.5);
  for (const [x, y] of [[58, 5], [50, 3], [42, 3]]) c.glow(x, y, 8, "#fff0c4", 0.22);
  c.glow(66, 13, 4, "#ffb867", 0.45, 0.07); c.glow(11, 10.5, 5, "#ffd9a0", 0.4, 0.05); c.glow(60, 17.5, 4, "#ffcf90", 0.4);
  for (const [x, y] of [[8, 22], [24, 20], [36, 17], [48, 15], [20, 8], [34, 5]]) c.glow(x, y, 7, "#cfeaff", 0.2);

  const scene = {
    id: "fm13-06-sea-morning",
    name: "海岸街道 — 海の朝",
    description: "Clear bright morning on a cold sea: cyan glints on the shallows, pale sand, a single warm light left burning at the lighthouse.",
    coreStyle: {
      theme: "core:scene-waterways-coast",
      decorationDensity: 0,
      palette: { base: "#7aa8c0", secondary: "#c8d8b0", line: "#f2f6fa", accent: "#d8574a", emissive: "#fff0c0", outline: "#1e2c38", body: "#9a9484", surface: "#e0d8c0", trim: "#5a5a58", leaf: "#4e8a50", stem: "#5a4630" }
    },
    lighting: { ambientColor: "#e6f1ff", ambientIntensity: 0.96 },
    fog: { mode: "low-ground", color: "#e8f2fa", opacity: 0.09, speed: 0.03, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: "#bfe0ff", strength: 0.05 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.14 }]
  };

  // ------------------------------------------------------------- review
  const entry = [3, 27], access = [66, 13];
  const ground = (x, y) => [c.tok("cobbleCool"), c.tok("cobble"), c.tok("stoneWarm"), c.tok("gravelWarm")].includes(c.get(x, y));
  const jetty = near(c, 11, 10), wreck = near(c, 20, 19), shelf = near(c, 38, 21), cottage = near(c, 60, 21), steps = near(c, 66, 14), cove = near(c, 24, 15);
  const review = {
    sizeTier: "M",
    spatialStructure: ["axis", "fragmented", "landmark chain"],
    densityClass: "medium",
    themeStatement: "海岸街道。北の全面が海で、石畳の街道が岸に沿って東へ延びる。西は広い砂浜に船小屋・桟橋・座礁した難破船、中ほどは片側が海だけの崖の棚、そして岬の先に赤白の灯台と番人の小屋。浅瀬には岩礁が散り、灯台の灯だけが朝の海に暖かく残る。",
    primaryLandmark: { type: "striped-lighthouse", description: "東の岬に立つ赤白の灯台（円形の塔、暖色の灯、岩の高台、番人の小屋）。街道の終点で、海の青の中に最も強い暖色の点として読める", cells: [[66, 8]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "西の浜の街道口。案内板と荷車" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "岬の石段。灯台の南" },
      exit: null,
      secondaryLandmarks: [
        { id: "jetty", x: jetty.x, y: jetty.y, note: "桟橋の先の船着き場" },
        { id: "wreck", x: wreck.x, y: wreck.y, note: "浜の難破船" },
        { id: "shelf", x: shelf.x, y: shelf.y, note: "海に面した崖の棚道" },
        { id: "cove", x: cove.x, y: cove.y, note: "西の入り江の巨大な貝" },
        { id: "cottage", x: cottage.x, y: cottage.y, note: "番人の小屋の前庭" },
        { id: "steps", x: steps.x, y: steps.y, note: "灯台の石段" }
      ],
      activityZones: [{ id: "beach", x: 16, y: 21 }],
      quietZones: [{ id: "slope", ...near(c, 40, 26) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["entry", "jetty"], ["entry", "wreck"], ["entry", "shelf"], ["entry", "cove"], ["entry", "cottage"], ["entry", "steps"], ["entry", "beach"], ["entry", "slope"]],
    protectedRoutes: [
      { id: "coast-road", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "西の浜から崖の棚を通り、岬の石段を登って灯台の足元へ" },
      { id: "jetty-spur", from: "entry", to: "jetty", waypoints: routeWaypoints(c, entry, [jetty.x, jetty.y], { prefer: (x, y) => ground(x, y) || [c.tok("woodPale"), c.tok("wood"), c.tok("sand")].includes(c.get(x, y)), offRoad: 5 }), minWidth: 2, purpose: "街道口から浜を横切り、桟橋の先の船着き場へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 62, y: 12, zoom: 0.48, player: { x: 62.5, y: 14.5 }, note: "Primary Landmark: the striped lighthouse on its rocky headland at the end of the coast road, keeper's cottage and sea around." },
      { name: "arrival", x: 8, y: 25, zoom: 0.75, note: "Entry: the beach road with the boathouse, signboard and jetty." },
      { name: "jetty", x: 11, y: 14, zoom: 0.8, note: "Jetty with lanterns, the wreck and shells on the beach." },
      { name: "shelf", x: 38, y: 21, zoom: 0.7, note: "The cliff shelf: sea on one side, pines on the other." },
      { name: "lighthouse", x: 66, y: 9, zoom: 0.8, note: "The lighthouse tower, steps and headland." },
      { name: "overview", x: 37, y: 19, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "東の岬に立つ赤白の灯台が、青い海と灰緑の岩の中で最も強い暖色の縦の形として読める。灯が海へ長い光を投げる。",
      "海、砂浜、桟橋、崖の棚、松林、灯台。海岸の街道として矛盾しない。",
      "灰色の石畳が西の浜から崖の棚を経て岬の石段まで連続して読める。protected route 2本（街道本線、桟橋の支線）は blocking なし。",
      "貝・ヒトデ・海藻は砂浜と浅瀬、藻と流木は浜、籠と縄は船小屋と桟橋、松は斜面。habitat テスト通過。",
      "中程度。水が面積の半分を占め、物は浜・桟橋・岬に集中。",
      "海・岩礁・崖・建物は壁地形、浅瀬は歩ける水として明るい青緑で区別。深い海は暗い壁で歩けない（mismatches 0）。",
      "横長・青と灰と赤白。大峡谷（赤い乾いた岩）や世界樹（緑金）とは色も構図も異なる。",
      "axis（東西の街道）＋ fragmented（岩礁と入り江）＋ landmark chain（船小屋→桟橋→難破船→崖の棚→番人の小屋→灯台）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function coastRoadSource() {
  const { c, scene, review } = designCoastRoad();
  return fieldSource(c, {
    canonicalId: "FM13-06",
    id: "fm13-06",
    name: "海岸街道",
    description: "海に沿って東へ延びる石畳の街道。船小屋と桟橋のある砂浜、海に面した崖の棚、岩礁の浅瀬を越えて、岬に立つ赤白の灯台へ。",
    tags: ["coast", "road", "lighthouse", "axis"],
    scene,
    review
  });
}
