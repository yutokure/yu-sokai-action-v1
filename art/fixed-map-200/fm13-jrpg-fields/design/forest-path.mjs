// FM13-03 森の一本道 — a single path through the deep forest (M, 88x28).
//
// One winding trail from a dark western mouth to a bright eastern opening, with
// the forest so close on both sides that it is the walls of the corridor. The
// path rhythm is the design: tight root squeezes and mossy side hollows in the
// green dark; a sunlit clearing at the first third where light pours onto a
// giant moss-covered stump circled by waystones (the landmark); a quiet pond
// the path hugs at the second third; and finally the canopy lifts and warm
// meadow light spills in over the exit. Dim green ambient, pooled gold light.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, treeFill, curve } from "./kit.mjs";

const W = 88, H = 28;
const pathY = x => 14 + 4.6 * Math.sin(x / 9.5) + 1.7 * Math.sin(x / 3.9) + (x > 70 ? (x - 70) * -0.2 : 0);
const PATH = [];
for (let x = 3; x <= 84; x += 4) PATH.push([x, Math.round(pathY(x) * 10) / 10]);
const CLEARING = { x: 27, y: Math.round(pathY(27) - 1) };          // sunlit clearing and the giant stump
const POND = { x: 63, y: Math.round(pathY(63) - 6) };              // pond the path hugs

export function designForestPath() {
  const c = new Field({ width: W, height: H, seed: 1303 });
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);
  const path = curve(PATH, 10);

  // ------------------------------------------------------------- the forest floor, walled by deep canopy at the edge
  c.fillAll("forestFloor");
  c.blend(() => true, ["forestFloor", "forestDeep", "mossDeep", "denseDeep"], { scale: 4, seed: 431, thresholds: [0.4, 0.64, 0.86] });
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 3 || y < 2 + noise(x, y + 40, 3, 2) * 3 || y > H - 3 - noise(x, y + 80, 3, 2) * 3, (x, y) => (noise(x, y, 3.2, 2) < 0.48 ? "wCanopyDeep" : "wRootDeep"));
  // Reveal: past x=70 the canopy opens into golden meadow light.
  c.paint((x, y) => x > 72 && Math.abs(y - pathY(x)) < 4 + (x - 72) * 0.28 + noise(x, y, 3, 2) * 1.6, (x, y) => (noise(x + 9, y, 3, 2) > 0.5 ? "grassGold" : "grassBright"));

  // ------------------------------------------------------------- the trail
  c.stroke(path, 1.9, "dirt", { jitter: 0.25, seed: 5 });
  c.stroke(path, 1.0, "trail");
  c.paint((x, y) => x > 74 && (c.get(x, y) === c.tok("dirt") || c.get(x, y) === c.tok("trail")), (x, y) => (noise(x, y, 2, 1) > 0.5 ? "dirtLight" : "trail"));
  // Side hollows: short spurs that end in round, mossy alcoves.
  const hollows = [{ id: "stoneHollow", x: 12, y: 5, from: [12, pathY(12)] }, { id: "mushroomHollow", x: 52, y: 23, from: [52, pathY(52)] }, { id: "shrineHollow", x: 75, y: 4, from: [75, pathY(75)] }];
  for (const h of hollows) {
    c.stroke([[h.from[0], h.from[1]], [h.x, h.y + (h.y > 14 ? -1.5 : 1.5)]], 1.5, "dirt", { jitter: 0.2, seed: h.x });
    c.blob(h.x, h.y, 3.7, 3.0, "mossGold", { seed: h.x, rough: 0.14 });
  }
  // Clearing 1: moss lawn ringed with wildflowers, a gold light circle.
  c.blob(CLEARING.x, CLEARING.y, 8.6, 6.0, "mossDeep", { seed: 11, rough: 0.1 });
  c.blob(CLEARING.x, CLEARING.y, 7.0, 4.6, "mossGold", { seed: 12, rough: 0.12 });
  c.blob(CLEARING.x, CLEARING.y - 2, 3.6, 2.8, "grassBright", { seed: 13, rough: 0.1 });
  // The pond: water walls with a shallow rim, a muddy path-side shore.
  c.blob(POND.x, POND.y, 7.6, 4.2, "mud", { seed: 14, rough: 0.15 });
  c.blob(POND.x, POND.y, 6.6, 3.4, "shallowTeal", { seed: 14, rough: 0.15 });
  c.blob(POND.x, POND.y, 5.2, 2.4, "wLake", { seed: 14, rough: 0.15 });
  c.seal("wCanopyDeep");

  // ------------------------------------------------------------- reservations
  c.reserveCurve(PATH, 2.3);
  for (const h of hollows) { c.reserveCurve([[h.from[0], h.from[1]], [h.x, h.y]], 1.5); c.reserveRect(h.x - 1, h.y - 1, h.x + 1, h.y + 1); }
  c.reserveRect(CLEARING.x - 3, CLEARING.y - 1, CLEARING.x + 3, CLEARING.y + 2);

  // ------------------------------------------------------------- the clearing's landmark: giant stump, waystone circle
  c.variant("giantStump", "core:obstacle-giant-stump", { appearance: { palette: { body: "#7a6a48", leaf: "#5f9a4a", stem: "#5a4a30" } } });
  c.put("giantStump", CLEARING.x - 1, CLEARING.y - 5, { strict: true });
  for (const [dx, dy] of [[-5, -4], [5, -4], [-6, 0], [6, 0], [-4, -7], [4, -7]]) c.put("stoneMoss", CLEARING.x + dx, CLEARING.y + dy);
  c.tryAll([["benchWood", CLEARING.x + 3, CLEARING.y + 3], ["fallen-log", CLEARING.x - 4, CLEARING.y + 3]]);

  // ------------------------------------------------------------- hollows and the pond
  c.tryAll([["fallen-log", 10, 5], ["stoneMoss", 14, 5], ["mushroomBlue", 12, 3], ["root-cluster", 9, 7]]);
  c.tryAll([["mushroomPink", 50, 22], ["mushroomBlue", 53, 24], ["fallen-log", 55, 22], ["giant-mushroom", 51, 25]]);
  c.tryAll([["shrine-altar", 75, 3], ["stone-lantern", 73, 4], ["stone-lantern", 77, 4], ["guardianMoss", 75, 6]]);
  c.tryAll([["driftwood-pile", POND.x - 7, POND.y + 3], ["fallen-log", POND.x + 6, POND.y + 3], ["tide-pool-rock", POND.x - 6, POND.y - 2], ["cypress-cluster", POND.x + 7, POND.y - 2]]);
  // Root squeezes: roots and thickets press in on the trail at three places (the path stays 3 wide).
  for (const x of [8, 45, 58]) for (const [dx, dy, name] of [[0, -3, "root-cluster"], [2, -3, "thorn-thicket"], [-1, 3, "root-cluster"], [1, 3, "thorn-thicket"]]) c.put(name, x + dx, Math.round(pathY(x)) + dy);

  // ------------------------------------------------------------- the trees: two ranks along the floor band
  const wd = c.wallDistance();
  treeFill(c, { region: (x, y) => x < 74 && !c.isWallAt(x, y), names: ["treeDeep", "tree", "baobabDeep", "treeLight", "treeDeep", "conifer", "coniferDeep"], weights: [4, 3, 0.6, 2, 2, 1.5, 1.2], seed: 91, skip: 0.03 });
  treeStand(c, { region: (x, y) => x >= 74 && x < 84 && !c.isWallAt(x, y) && wd.at(x, y) > 1, density: 0.45, names: ["treeGold", "treeLight", "tree"], spacing: 2.6, seed: 92 });

  c.ensureConnected((x, y) => (noise(x, y, 3.2, 2) < 0.48 ? "wCanopyDeep" : "wRootDeep"));

  // ------------------------------------------------------------- decoration
  const forestTok = new Set(["forestFloor", "forestDeep", "mossDeep", "denseDeep", "mossGold", "dirt", "grassBright", "grassGold"].map(name => c.tok(name)));
  c.scatterDeco(["fern", "moss-patch", "leaf-litter", "small-mushroom", "root-sprout", "lichen-patch", "grass-tuft"], { region: (x, y) => x < 73, count: 230, spacing: 1.6, allowOn: s => forestTok.has(s) });
  c.scatterDeco(["wildflower-cluster", "flower", "daisy", "clover-patch"], { region: (x, y) => Math.hypot(x - CLEARING.x, y - CLEARING.y) < 7.5 && y > CLEARING.y - 1, count: 22, spacing: 1.4 });
  c.scatterDeco(["wildflower-cluster", "flower", "tulip", "daisy", "grass-tuft", "tall-grass"], { region: (x, y) => x >= 73, count: 44, spacing: 1.6, allowOn: s => forestTok.has(s) });
  c.scatterDeco(["berry-cluster", "herb-clump", "bramble-sprig"], { region: (x, y) => x > 20 && x < 70, count: 16, spacing: 3, allowOn: s => forestTok.has(s) });
  c.scatterDeco(["reed-clump", "cattail", "lily-pad", "pebble-cluster"], { region: (x, y) => Math.hypot(x - POND.x, y - POND.y) < 8.5, count: 16, spacing: 1.7, allowOn: s => s === c.tok("shallowTeal") || s === c.tok("mud") });
  // Waymarks: signboard by the stump, carved marks on the first stones, charms at the shrine hollow.
  c.decoAll([["signboard", CLEARING.x + 1, CLEARING.y - 2], ["tribal-mark", CLEARING.x - 3, CLEARING.y - 3], ["fairy-ring", CLEARING.x, CLEARING.y]]);
  c.decoAll([["incense-burner", 75, 4], ["prayer-paper", 74, 5], ["knot-charm", 76, 5], ["candle", 75, 5], ["offering-tray", 76, 4]]);
  c.decoAll([["bone-fragments", 13, 4], ["ivy-sprig", 11, 4], ["vine-runner", 13, 6]]);
  c.decoAll([["signboard", 5, Math.round(pathY(5)) + 2], ["signboard", 83, Math.round(pathY(83)) - 2]]);

  // ------------------------------------------------------------- lights: dim forest, pooled shafts
  c.glow(CLEARING.x, CLEARING.y - 2, 10, "#fff0b0", 0.62, 0.03);
  c.glow(CLEARING.x - 1, CLEARING.y - 4, 4, "#ffffff", 0.3);
  for (let x = 8; x < 72; x += 7) { const y = pathY(x) + (Math.sin(x) > 0 ? 1.6 : -1.6); if (Math.abs(x - CLEARING.x) > 9) c.glow(x, y, 2.8, "#f4e6a0", 0.34); }
  c.glow(POND.x, POND.y, 7, "#bfe6d8", 0.4); c.glow(POND.x - 5, POND.y + 4, 3, "#f4e6a0", 0.3);
  for (const h of hollows) c.glow(h.x, h.y, 4, "#d8f0b0", 0.34);
  c.glow(75, 4, 3.5, "#ffd9a0", 0.45, 0.06);
  c.glow(82, pathY(82), 9, "#ffe6a0", 0.5); c.glow(86, pathY(86), 6, "#fff2c0", 0.4);

  const scene = {
    id: "fm13-03-green-dusk",
    name: "森の一本道 — 緑の木漏れ日",
    description: "Dim green under a thick canopy, pooled gold where light reaches the ground: bright clearing, pale pond, warm opening at the end.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#3f6a34", secondary: "#6e9a48", line: "#e6e8b8", accent: "#c8b04a", emissive: "#fff0b0", outline: "#16241a", body: "#6a5a3a", surface: "#a8a070", trim: "#3a2e20", leaf: "#3f7a3a", stem: "#4a3624", petal: "#e8b0c0" }
    },
    lighting: { ambientColor: "#9db894", ambientIntensity: 0.74 },
    fog: { mode: "flat", color: "#b4d4a0", opacity: 0.07 },
    colorGrading: [{ type: "color-tint", color: "#8fc07a", strength: 0.07 }, { type: "light-bloom", strength: 0.2, blur: 1.4 }, { type: "vignette", strength: 0.3 }]
  };

  // ------------------------------------------------------------- review
  const entry = [4, Math.round(pathY(4))], exit = [84, Math.round(pathY(84))];
  const access = near(c, CLEARING.x, CLEARING.y + 1);
  const ground = (x, y) => [c.tok("dirt"), c.tok("trail"), c.tok("dirtLight")].includes(c.get(x, y));
  const A = id => near(c, ...{ stoneHollow: [12, 5], mushroomHollow: [52, 23], shrineHollow: [75, 4], pond: [POND.x - 3, POND.y + 4], root: [45, Math.round(pathY(45))], opening: [78, Math.round(pathY(78))] }[id]);
  const stone = A("stoneHollow"), mushroom = A("mushroomHollow"), shrine = A("shrineHollow"), pond = A("pond"), squeeze = A("root"), opening = A("opening");
  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "landmark chain", "reveal"],
    densityClass: "dense",
    themeStatement: "森の一本道。濃い森が両側から迫り、それ自体が回廊の壁になる。根が道を締める細い箇所、苔むした横道の窪み、最初の三分の一で木漏れ日が降り注ぐ空き地と苔の巨大な切り株、池の畔をなぞる静かな区間、そして最後に樹冠が開いて金色の光が差し込む出口。",
    primaryLandmark: { type: "sunlit-giant-stump", description: "空き地の中央に立つ苔むした巨大な切り株（六つの道標石の輪、最も明るい光の柱、花の輪に囲まれ、暗い森の中で唯一の明るい面として読める）", cells: [[CLEARING.x, CLEARING.y - 4]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "西の森の入口。案内板" },
      primaryLandmarkAccess: { x: access.x, y: access.y, passableRequired: true, note: "空き地の苔の広場。切り株の南" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "東の出口。金色の草原の光" },
      secondaryLandmarks: [
        { id: "stoneHollow", x: stone.x, y: stone.y, note: "北の横道の窪み（倒木と苔石）" },
        { id: "rootSqueeze", x: squeeze.x, y: squeeze.y, note: "根に締められた細い道" },
        { id: "mushroomHollow", x: mushroom.x, y: mushroom.y, note: "南の横道の巨大キノコの窪み" },
        { id: "pond", x: pond.x, y: pond.y, note: "池の畔の泥の岸" },
        { id: "shrineHollow", x: shrine.x, y: shrine.y, note: "北の横道の苔むした祠" },
        { id: "opening", x: opening.x, y: opening.y, note: "樹冠が開く出口の手前" }
      ],
      activityZones: [{ id: "clearing", x: CLEARING.x + 2, y: CLEARING.y + 1 }],
      quietZones: [{ id: "pondShore", x: pond.x, y: pond.y }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "stoneHollow"], ["entry", "rootSqueeze"], ["entry", "mushroomHollow"], ["entry", "pond"], ["entry", "shrineHollow"], ["entry", "opening"], ["entry", "clearing"]],
    protectedRoutes: [
      { id: "mouth-to-clearing", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, [access.x, access.y], { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "森の入口から根の締まる道を抜けて空き地の中央へ" },
      { id: "clearing-to-opening", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, [access.x, access.y], exit, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "空き地から池の畔を通って出口の光へ" }
    ],
    evidenceShots: [
      { name: "representative", x: CLEARING.x, y: CLEARING.y - 1, zoom: 0.6, player: { x: access.x + 0.5, y: access.y + 0.5 }, note: "Primary Landmark: the sunlit clearing with the giant moss stump and waystone ring, set against the dark forest corridor." },
      { name: "mouth", x: 8, y: pathY(8), zoom: 0.8, note: "Entry: the dark western mouth, signboard and the first root squeeze." },
      { name: "hollows", x: 52, y: 20, zoom: 0.8, note: "Side hollow with giant mushrooms off the path." },
      { name: "pond", x: POND.x, y: POND.y + 3, zoom: 0.8, note: "The pond the trail hugs, mud shore, fallen log." },
      { name: "exit", x: 80, y: pathY(80), zoom: 0.8, note: "Reveal: the canopy lifts into warm meadow light at the exit." },
      { name: "overview", x: 44, y: 14, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "暗い森の回廊の中で、空き地だけが明るい苔の面になり、中央の苔むした巨大な切り株と六つの道標石が最大の明部として読める。",
      "濃い森、根の締まる道、苔の窪み、池の畔、出口の明るい草原。『森の一本道』として矛盾しない。",
      "淡い土の道が暗い森床の中で一本の連続帯として読め、分岐の窪みは短い支道で終わる。protected route 2本は blocking なし。",
      "キノコ・羊歯・落ち葉は森床、花は空き地の輪、葦と睡蓮は池の泥岸、香炉と祈り札は祠の窪み、案内板は入口と出口と切り株。",
      "密。2×2の樹をレンガ状に敷いた林分と、道・空き地・窪みの呼吸域のコントラストで、情報量と進路を分離。",
      "樹・根・茨・切り株は blocking、道標石は通行可。樹が切り離した床は下生えとして壁化し、通れる見た目で塞がる場所はない（mismatches 0）。",
      "横長の回廊・暗緑＋金の光の柱。巨木の森（環状）や花畑（開放）とは構図も光も異なる。",
      "corridor（一本道）＋ landmark chain（根の締め→空き地→池→出口）＋ reveal（樹冠が開く出口）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function forestPathSource() {
  const { c, scene, review } = designForestPath();
  return fieldSource(c, {
    canonicalId: "FM13-03",
    id: "fm13-03",
    name: "森の一本道",
    description: "濃い森が回廊となる一本の曲がりくねった道。根の締める細い道、苔の横道、木漏れ日の降り注ぐ空き地の巨大な切り株、池の畔、そして金色の光の出口へ。",
    tags: ["forest", "corridor", "clearing", "path"],
    scene,
    review
  });
}
