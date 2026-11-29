// FM13-10 世界樹の根元 — the roots of the World Tree (L, 70x68).
//
// The last field, and the only one whose landmark leaves the map. The trunk of
// the World Tree rises up the whole northern edge as a pale-gold column of bark
// wider than the screen, flaring into a root base; from it eight roots fan out
// across the ground like the fingers of a hand, and between them run mossy
// valleys of pale light. A long avenue climbs from a pair of root pillars in the
// south straight to a flagstone plaza at the trunk's foot: a spring ring, six
// rune monoliths, a golden fountain and, in the bark, a bright doorway. A ring
// road joins the valleys' mouths. Pale gold and teal light, drifting motes.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeStand, curve, lerp, mulberry32 } from "./kit.mjs";

const W = 70, H = 68;
const C = { x: 35, y: 22 };
const polar = (r, deg, o = C) => [o.x + r * Math.cos(deg * Math.PI / 180), o.y + r * Math.sin(deg * Math.PI / 180)];
const ROOT_ANGLES = [4, 24, 44, 64, 116, 136, 156, 176];
const RING_R = 30;

export function designWorldTree() {
  const c = new Field({ width: W, height: H, seed: 1310 });
  const rnd = mulberry32(1310);
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- ground
  c.fillAll("mossGold");
  c.blend(() => true, ["mossGold", "moss", "grassGold", "grassLush", "mossGold"], { scale: 7, seed: 501, thresholds: [0.3, 0.5, 0.68, 0.85] });
  // The farther meadow turns greener and cooler.
  c.blend((x, y) => Math.hypot(x - C.x, y - C.y) > 36, ["grassLush", "grassBright", "meadow", "grassCool"], { scale: 6, seed: 502, thresholds: [0.3, 0.6, 0.85] });
  // Canopy walls at the sides: glowing canopy, not dark.
  c.paint((x, y) => x < 2 + noise(x, y, 3, 2) * 3 || x > W - 3 - noise(x + 30, y, 3, 2) * 3 || y > H - 3 - noise(x, y + 80, 3, 2) * 2.6, (x, y) => (noise(x, y, 4, 2) < 0.6 ? "wCanopyLight" : "wCanopyGold"));
  c.paint((x, y) => y < 16 && (x < 20 + noise(x, y, 4, 2) * 4 - (16 - y) * 0.2 || x > 50 - noise(x + 40, y, 4, 2) * 4 + (16 - y) * 0.2), (x, y) => (noise(x + 5, y, 3, 2) < 0.5 ? "wCanopyGold" : "wCanopy"));

  // ------------------------------------------------------------- the trunk: a pale-gold column of bark
  c.poly([[26, 0], [44, 0], [45, 8], [47, 14], [50, 20], [20, 20], [23, 14], [25, 8]], (x, y) => { const n = noise(x * 1.9, y * 0.28 + 3, 4, 2); return n < 0.3 ? "wBarkDeep" : n < 0.62 ? "wBark" : n < 0.86 ? "wRootGold" : "wRootPale"; });
  c.blob(35, 20, 15.5, 5.4, "wBark", { seed: 5, rough: 0.12 });
  c.blob(35, 20.5, 13, 3.6, "wRootGold", { seed: 6, rough: 0.14 });
  // Gold veins run up the bark.
  for (const x of [30, 33, 37, 40]) c.stroke([[x, 0], [x + (x < 35 ? -1 : 1), 17]], 0.55, "wRootPale");

  // ------------------------------------------------------------- eight roots, curving outward from the trunk's foot
  const root = (deg, length, seed) => {
    const random = mulberry32(seed), bend = (random() < 0.5 ? -1 : 1) * (7 + random() * 7);
    const pts = [polar(5.5, deg), polar(9 + random() * 2, deg + bend * 0.3), polar(length * 0.65, deg + bend * 0.75), polar(length, deg + bend)];
    const samples = curve(pts, 10);
    samples.forEach(([x, y], i) => {
      const t = i / (samples.length - 1), r = lerp(2.3, 0.75, t);
      c.disc(x, y, r, t < 0.78 ? "wRootGold" : t < 0.92 ? "wRoot" : "wRootDeep");
    });
    return samples;
  };
  ROOT_ANGLES.forEach((deg, i) => root(deg, 21 + (i % 3) * 1.8, 700 + i));
  c.disc(C.x + 0.5, C.y + 0.5, 6.4, "wRootGold");

  // ------------------------------------------------------------- roads: the avenue, the ring road, the plaza, the doorway
  const avenue = [[35, 66], [35, 52], [35, 40], [35, 30]];
  c.stroke(avenue, 2.5, "dirtLight", { jitter: 0.2, seed: 5 }); c.stroke(avenue, 1.35, "trail");
  const ring = []; for (let deg = 0; deg <= 180; deg += 8) ring.push(polar(RING_R, deg));
  c.stroke(ring, 1.7, "dirtLight", { jitter: 0.2, seed: 6 }); c.stroke(ring, 0.9, "trail");
  // Plaza: a flagstone half-disc, a spring ring, a golden dais.
  c.paint((x, y) => y >= 20 && Math.hypot(x + 0.5 - C.x - 0.5, y + 0.5 - C.y - 0.5) < 9.6, (x, y) => (Math.hypot(x - C.x, y - C.y) > 7.8 ? "stoneWarm" : "stoneSand"));
  c.paint((x, y) => y >= 21 && Math.hypot(x - C.x, y - C.y - 4) < 5.5 && Math.hypot(x - C.x, y - C.y - 4) >= 3.6, "shallowTeal");
  c.paint((x, y) => y >= 21 && Math.hypot(x - C.x, y - C.y - 4) < 3.6, "stoneWarm");
  // The doorway in the trunk and the bright chamber behind it.
  c.rect(33, 14, 37, 19, "stoneWarm"); c.rect(34, 15, 36, 19, "woodPale"); c.rect(34, 19, 36, 21, "stoneWarm");
  c.seal("wCanopyGold");

  // ------------------------------------------------------------- entry arch: two root pillars flank the avenue
  for (const side of [-1, 1]) {
    const x = 35 + side * 5;
    c.stroke([[x, 63.5], [x + side * 0.6, 60], [x + side * 2.4, 57]], 1.7, "wRootDeep");
    c.disc(x + 0.5, 62.5, 2.3, "wRoot"); c.disc(x + 0.5, 62.5, 1.3, "wRootGold");
  }

  // ------------------------------------------------------------- the plaza: fountain, monoliths, braziers
  c.put("fountainGold", 35, 26, { strict: true });
  for (const deg of [12, 38, 66, 114, 142, 168]) { const [x, y] = polar(7.6, deg); c.put("monolithGreen", Math.round(x), Math.round(y)); }
  for (const x of [32, 38]) c.put("stone-lantern", x, 20);
  c.tryAll([["benchWood", 29, 24], ["benchWood", 41, 24], ["guardianMoss", 32, 22], ["guardianMoss", 38, 22]]);

  // ------------------------------------------------------------- reservations
  c.reserveCurve(avenue, 2.7, 6); c.reserveCurve(ring, 2.6, 8);
  c.reserveRect(31, 13, 39, 22);
  for (let y = 19; y <= 30; y++) for (let x = 24; x <= 46; x++) if (c.inside(x, y) && !c.isWallAt(x, y) && Math.hypot(x - C.x, y - C.y) < 10) c.reserved.add(c.index(x, y));

  // ------------------------------------------------------------- the surrounding grove: pale saplings, blossoms, mushrooms
  c.tryAll([["baobabPale", 12, 40], ["baobabPale", 55, 40], ["baobabGold", 8, 54], ["baobabGold", 60, 54], ["baobabPale", 20, 58], ["baobabPale", 47, 58]]);
  treeStand(c, { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 33 && !c.isWallAt(x, y), density: 0.5, names: ["treeWhiteBlossom", "treeLight", "willowGold", "treeGold", "treeBlossom"], spacing: 4.2, seed: 151 });
  treeStand(c, { region: (x, y) => { const d = Math.hypot(x - C.x, y - C.y); return d > 12 && d < 28 && !c.isWallAt(x, y); }, density: 0.18, names: ["treeWhiteBlossom", "mushroomBlue", "mushroomPink", "treeLight"], spacing: 5, seed: 152 });
  c.scatter(["mushroomBlue", "mushroomPink", "stoneMoss", "root-cluster"], { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 11 && !c.isWallAt(x, y), count: 30, spacing: 4, removable: true });
  c.ensureConnected("wCanopyGold");

  // ------------------------------------------------------------- decoration
  const groundTok = new Set(["mossGold", "moss", "grassGold", "grassLush", "grassBright", "meadow", "grassCool", "dirtLight", "trail"].map(name => c.tok(name)));
  c.scatterDeco(["wildflower-cluster", "flower", "daisy", "clover-patch", "grass-tuft", "moss-patch", "fern", "small-mushroom"], { region: () => true, count: 280, spacing: 1.7, allowOn: s => groundTok.has(s) });
  c.scatterDeco(["mana-spark", "stardust", "portal-sparks", "cloud-wisp", "spell-trail", "floating-rune"], { region: (x, y) => y > 18, count: 56, spacing: 2.3 });
  c.scatterDeco(["fairy-ring"], { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 14 && !c.isWallAt(x, y), count: 7, spacing: 7, allowOn: s => groundTok.has(s) });
  c.scatterDeco(["hanging-vine", "ivy-sprig", "vine-runner", "root-sprout"], { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 9 && Math.hypot(x - C.x, y - C.y) < 26, count: 40, spacing: 2.2, allowOn: s => groundTok.has(s) });
  c.scatterDeco(["lotus", "water-lily", "lily-pad"], { region: (x, y) => y > 22 && y < 32, count: 8, spacing: 1.6, allowOn: s => s === c.tok("shallowTeal") });
  c.decoAll([["rune-glyph", 35, 19], ["magic-circle", 35, 22], ["floor-rune", 33, 23], ["floor-rune", 37, 23], ["constellation-mark", 35, 21], ["moon-symbol", 33, 20], ["sun-symbol", 37, 20], ["crest-plaque", 35, 20]]);
  c.decoAll([["signboard", 33, 64], ["tribal-mark", 37, 64], ["knot-charm", 32, 66], ["knot-charm", 38, 66], ["prayer-paper", 33, 62], ["prayer-paper", 37, 62]]);

  // ------------------------------------------------------------- lights
  c.glow(35, 10, 16, "#fff4c8", 0.62, 0.03); c.glow(35, 18, 6, "#fffbe0", 0.55); c.glow(35, 26, 7, "#9ff0e0", 0.5, 0.04);
  for (const deg of [4, 24, 44, 64, 116, 136, 156, 176]) { const [x, y] = polar(14, deg); c.glow(x, y, 4.5, "#f4eaa0", 0.3); }
  for (const deg of [20, 50, 80, 110, 140, 170]) { const [x, y] = polar(RING_R, deg); c.glow(x, y, 4, "#e8f0b0", 0.26); }
  for (const [x, y] of [[35, 56], [35, 46], [35, 36], [35, 63]]) c.glow(x, y, 6, "#fff2c0", 0.3);
  for (const [x, y] of [[10, 44], [60, 44], [12, 58], [58, 58]]) c.glow(x, y, 7, "#e8f0c0", 0.2);

  const scene = {
    id: "fm13-10-pale-gold-grove",
    name: "世界樹の根元 — 淡い金の根",
    description: "Pale gold light pours down from the great trunk; teal glow in the spring ring; motes drift in the valleys between the roots.",
    coreStyle: {
      theme: "core:scene-celestial-sky",
      decorationDensity: 0,
      palette: { base: "#8aa86a", secondary: "#c8d890", line: "#fff8d8", accent: "#f4e08a", emissive: "#fff4c8", outline: "#2a3a24", body: "#c8b078", surface: "#e8dcb0", trim: "#7a6a48", leaf: "#7ab04a", stem: "#6a5a3a", petal: "#f4d0e0" }
    },
    lighting: { ambientColor: "#eef4d8", ambientIntensity: 0.9 },
    fog: { mode: "low-ground", color: "#f4f6e0", opacity: 0.1, speed: 0.02, scale: 1.5 },
    colorGrading: [{ type: "color-tint", color: "#fff0a8", strength: 0.06 }, { type: "light-bloom", strength: 0.24, blur: 1.4 }, { type: "vignette", strength: 0.2 }]
  };

  // ------------------------------------------------------------- review
  const entry = [35, 65], access = [35, 24], exit = [35, 18];
  const ground = (x, y) => [c.tok("dirtLight"), c.tok("trail"), c.tok("stoneWarm"), c.tok("stoneSand"), c.tok("woodPale")].includes(c.get(x, y));
  const doorway = near(c, 35, 19), ringWest = near(c, ...polar(RING_R, 168)), ringEast = near(c, ...polar(RING_R, 12)), valleyWest = near(c, ...polar(16, 126)), valleyEast = near(c, ...polar(16, 54)), spring = near(c, 35, 30), arch = near(c, 35, 60);
  const review = {
    sizeTier: "L",
    spatialStructure: ["hub", "ring", "symmetry"],
    densityClass: "medium",
    themeStatement: "世界樹の根元。北の縁を淡い金の幹が柱のように貫き、根元で張り出した八本の根が指のように地面へ広がり、根の間を苔の谷が走る。南の二本の根の柱から長い参道が、幹の足元の敷石の広場へまっすぐ登る。広場には泉の輪、六つのルーン碑、金の噴水、幹に開いた光る扉。谷の口を環状路が結ぶ。",
    primaryLandmark: { type: "world-tree-trunk", description: "北の縁を貫く世界樹の幹（淡い金の樹皮の柱、張り出す根元、八本の根、金の脈、幹に開く光る扉）。地図の外へ続くため、全体が最大の面として読める", cells: [[35, 8]], viewOnly: true },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の根の柱の間。案内板" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "広場、泉の輪の北。幹の扉の真下" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "幹の扉の内側の明るい小部屋" },
      secondaryLandmarks: [
        { id: "doorway", x: doorway.x, y: doorway.y, note: "幹の扉の前" },
        { id: "spring", x: spring.x, y: spring.y, note: "泉の輪の南縁" },
        { id: "arch", x: arch.x, y: arch.y, note: "参道の入口、根の柱のそば" },
        { id: "ringWest", x: ringWest.x, y: ringWest.y, note: "環状路の西端" },
        { id: "ringEast", x: ringEast.x, y: ringEast.y, note: "環状路の東端" },
        { id: "valleyWest", x: valleyWest.x, y: valleyWest.y, note: "西の根の間の谷" },
        { id: "valleyEast", x: valleyEast.x, y: valleyEast.y, note: "東の根の間の谷" }
      ],
      activityZones: [{ id: "plaza", x: 35, y: 24 }],
      quietZones: [{ id: "grove", ...near(c, 14, 44) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "doorway"], ["entry", "spring"], ["entry", "arch"], ["entry", "ringWest"], ["entry", "ringEast"], ["entry", "valleyWest"], ["entry", "valleyEast"], ["entry", "plaza"], ["entry", "grove"]],
    protectedRoutes: [
      { id: "avenue", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "根の柱の間から長い参道を登り、泉の輪を回って幹の扉の下の広場へ" },
      { id: "into-the-tree", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: ground, offRoad: 5 }), minWidth: 2, purpose: "広場から幹の扉をくぐって明るい小部屋へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 35, y: 30, zoom: 0.33, player: { x: 35.5, y: 31.5 }, note: "Primary Landmark: the World Tree's pale-gold trunk rising off the top edge over its fan of roots; the avenue climbs to the plaza at its foot." },
      { name: "arrival", x: 35, y: 61, zoom: 0.75, note: "Entry: the two root pillars and the avenue ahead." },
      { name: "plaza", x: 35, y: 24, zoom: 0.7, note: "The plaza: spring ring, golden fountain, rune monoliths, the trunk's doorway." },
      { name: "roots", x: 18, y: 28, zoom: 0.6, note: "Roots and a mossy valley between them." },
      { name: "grove", x: 14, y: 46, zoom: 0.75, note: "Outer grove: pale saplings, mushrooms and fairy rings." },
      { name: "overview", x: 35, y: 34, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "北の縁を貫く淡い金の世界樹の幹と、指のように広がる八本の根が representative で地図最大の面。幹の足元の広場と扉に視線が集まる。",
      "淡い金の幹、根、苔の谷、泉の輪、ルーン碑、金の噴水、浮遊する光の粒。世界樹の根元として一貫。",
      "南の根の柱の間から長い参道が広場の泉の輪まで一直線。環状路が谷の口を結ぶ。protected route 2本は blocking なし。",
      "ルーン碑と泉と噴水は広場、蔓と根の芽は根の間、妖精の輪は外の草地、光の粒は谷、祈り札は入口。habitat テスト通過。",
      "中程度。広場と参道は広く、物は広場と外周の苗木に限る。",
      "根・幹・碑・噴水・樹は blocking、泉の浅い輪は通れる水として明るい青緑で区別（mismatches 0）。",
      "放射状の根と淡い金・青緑。巨木の森（暗い緑の環状）とも構図・色が異なる。",
      "hub（幹の足元）＋ ring（外周路）＋ symmetry（左右対称の根と参道）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function worldTreeSource() {
  const { c, scene, review } = designWorldTree();
  return fieldSource(c, {
    canonicalId: "FM13-10",
    id: "fm13-10",
    name: "世界樹の根元",
    description: "北の縁を貫く世界樹の淡い金の幹と、指のように広がる八本の根。南の根の柱から長い参道が、泉と碑のある幹の足元の広場へ登る。",
    tags: ["world-tree", "roots", "radial", "plaza"],
    scene,
    review
  });
}
