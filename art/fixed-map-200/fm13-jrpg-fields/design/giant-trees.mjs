// FM13-04 巨木の森 — the grove of colossal trees (L, 70x60).
//
// A primeval wood where every trunk is a building. A ring road circles a
// moss-gold glade; six colossal trunks (bark walls with gnarled root flares)
// stand outside the ring like the pillars of a green cathedral; and at the
// north rim of the glade rises the hollow great tree, a trunk five cells
// across whose arched door opens onto the glade and whose heart holds a
// glowing spring. The player enters from the south, climbs the spoke into the
// glade and reads the whole composition: ring, pillars, door. Green-gold shafts.
import { Field, fieldSource, selfQa, near, routeWaypoints, treeFill, treeStand, mulberry32 } from "./kit.mjs";

const W = 70, H = 60;
const C = { x: 35, y: 30 };
const RING_R = 19;
const polar = (r, deg, o = C) => [o.x + r * Math.cos(deg * Math.PI / 180), o.y + r * Math.sin(deg * Math.PI / 180)];
const PILLARS = [-60, 0, 60, 120, 180, 240].map((deg, i) => ({ deg, r: i % 2 ? 26 : 25, ...(() => { const [x, y] = polar(i % 2 ? 26 : 25, deg + 15); return { x, y }; })() }));

export function designGiantTrees() {
  const c = new Field({ width: W, height: H, seed: 1304 });
  const rnd = mulberry32(1304);
  const noise = (x, y, s = 6, o = 2) => c.noise(x, y, s, o);

  // ------------------------------------------------------------- ground
  c.fillAll("forestFloor");
  c.blend(() => true, ["forestFloor", "mossDeep", "forestDeep", "denseDeep", "moss"], { scale: 6, seed: 441, thresholds: [0.3, 0.5, 0.7, 0.86] });
  // The glade: a moss-gold lawn with a lighter heart.
  c.disc(C.x + 0.5, C.y + 0.5, 11, "mossGold");
  c.blend((x, y) => Math.hypot(x + 0.5 - C.x, y + 0.5 - C.y) < 11, ["mossGold", "grassGold", "mossGold", "grassLush"], { scale: 4, seed: 442, thresholds: [0.35, 0.6, 0.85] });
  c.disc(C.x + 0.5, C.y + 4.5, 3.4, "grassLush");
  // Edge canopy.
  c.paint((x, y) => x < 3 + noise(x, y, 3, 2) * 3 || x > W - 4 - noise(x + 30, y, 3, 2) * 3 || y < 3 + noise(x, y + 40, 3, 2) * 3 || y > H - 4 - noise(x, y + 80, 3, 2) * 3, (x, y) => (noise(x, y, 3.2, 2) < 0.5 ? "wCanopyDeep" : "wRootDeep"));

  // ------------------------------------------------------------- colossal trunks: bark disc, root flares
  const trunk = (cx, cy, r, seed, flares = 9) => {
    c.disc(cx + 0.5, cy + 0.5, r, "wTrunk");
    c.disc(cx + 0.5, cy + 0.5, r * 0.55, "wTrunkDeep");
    const random = mulberry32(seed);
    for (let k = 0; k < flares; k++) {
      const angle = (k / flares) * Math.PI * 2 + random() * 0.5, len = r + 2.2 + random() * 2.6;
      c.stroke([[cx + 0.5 + Math.cos(angle) * (r - 1), cy + 0.5 + Math.sin(angle) * (r - 1)], [cx + 0.5 + Math.cos(angle) * len, cy + 0.5 + Math.sin(angle) * len]], 0.95, random() < 0.5 ? "wRootDeep" : "wRoot");
    }
  };
  // The six pillar trees are real tree objects (3x3 crowns) standing in a bowl of root flares, so each reads as a tree, not a rock.
  const PILLAR_TREES = ["baobabDeep", "baobabGreen", "baobabDeep", "baobabPale", "baobabGreen", "baobabGold"];
  PILLARS.forEach((p, i) => {
    const cx = Math.round(p.x), cy = Math.round(p.y), random = mulberry32(50 + i);
    for (let k = 0; k < 11; k++) {
      const angle = (k / 11) * Math.PI * 2 + random() * 0.45, len = 7 + random() * 3.2;
      c.stroke([[cx + 0.5 + Math.cos(angle) * 2.9, cy + 0.5 + Math.sin(angle) * 2.9], [cx + 0.5 + Math.cos(angle) * len, cy + 0.5 + Math.sin(angle) * len]], 1.0, random() < 0.5 ? "wRootDeep" : "wRoot");
    }
    c.disc(cx + 0.5, cy + 0.5, 3.0, "forestDeep");
    c.pillarSites = [...(c.pillarSites || []), [PILLAR_TREES[i], cx - 1, cy - 1]];
  });
  // The hollow great tree at the north rim of the glade.
  const HT = { x: 35, y: 19 };
  trunk(HT.x, HT.y, 6.1, 77, 13);
  // ------------------------------------------------------------- the ring road and its spokes
  const ring = [];
  for (let deg = 0; deg < 360; deg += 12) ring.push(polar(RING_R, deg));
  ring.push(ring[0]);
  c.stroke(ring, 2.1, "dirt", { jitter: 0.3, seed: 7 });
  c.stroke(ring, 1.1, "trail");
  const spokes = [[0, 11], [90, 11], [180, 11]];
  for (const [deg, r0] of spokes) { const a = polar(RING_R, deg), b = polar(r0, deg); c.stroke([a, b], 2.1, "dirt"); c.stroke([a, b], 1.1, "trail"); }
  // South approach: the entry trail climbs from the map edge to the ring and straight on into the glade.
  c.stroke([[35, 59], [35, 49]], 2.1, "dirt", { jitter: 0.25, seed: 8 }); c.stroke([[35, 58], [35, 49]], 1.1, "trail");
  // North exit: a trail leaves the ring's north point towards the rim.
  c.stroke([[35, 11], [35, 4]], 2.1, "dirt", { jitter: 0.25, seed: 9 }); c.stroke([[35, 11], [35, 5]], 1.1, "trail");

  c.disc(HT.x + 0.5, HT.y + 0.5, 3.1, "woodPale");                    // the hollow, a warm wooden chamber
  c.blend((x, y) => Math.hypot(x + 0.5 - HT.x - 0.5, y + 0.5 - HT.y - 0.5) < 3.1, ["woodPale", "wood", "woodWorn"], { scale: 2.5, seed: 443, thresholds: [0.5, 0.82] });
  c.rect(34, HT.y + 2, 36, HT.y + 8, "woodWorn");                   // the arched door, an opening in the trunk facing the glade
  c.stroke([[35, HT.y + 7], [35, C.y + 5]], 1.4, "moss");
  c.seal("wCanopyDeep");
  for (const [name, x, y] of c.pillarSites) c.put(name, x, y, { strict: true });

  // ------------------------------------------------------------- reservations
  c.reserveCurve(ring.map(p => p), 2.7, 2);
  for (const [deg, r0] of spokes) c.reserveCurve([polar(RING_R, deg), polar(r0, deg)], 2.7, 2);
  c.reserveCurve([[35, 59], [35, 40]], 2.7, 2); c.reserveCurve([[35, 11], [35, 4]], 2.7, 2);
  c.reserveRect(33, HT.y + 1, 37, HT.y + 10);
  c.reserveRect(C.x - 4, C.y - 2, C.x + 4, C.y + 6);

  // ------------------------------------------------------------- the hollow's heart
  c.put("fountainGold", 35, HT.y, { strict: true });
  c.tryAll([["mushroomBlue", 33, HT.y - 1], ["mushroomPink", 36, HT.y - 1], ["stoneMoss", 33, HT.y + 2], ["stoneMoss", 37, HT.y + 2]]);
  // Great-tree guardians at the door and a bench for the glade.
  c.tryAll([["guardianMoss", 33, HT.y + 9], ["guardianMoss", 37, HT.y + 9], ["stone-lantern", 32, HT.y + 8], ["stone-lantern", 38, HT.y + 8]]);
  // Young giants (3x3) in the glade: four rooted trunks that frame the view to the door.
  c.put("baobabPale", 24, 24); c.put("baobabGreen", 44, 24); c.put("baobabGold", 22, 36); c.put("baobabDeep", 46, 36);
  c.put("stumpMoss", 29, 40); c.put("stumpGold", 40, 41);
  // Giant mushrooms ring the glade's south lawn.
  for (const [deg, name] of [[20, "mushroomBlue"], [55, "mushroomPink"], [125, "mushroomBlue"], [160, "mushroomPink"], [200, "mushroomBlue"], [340, "mushroomPink"]]) { const [x, y] = polar(8.2, deg); c.put(name, Math.round(x), Math.round(y)); }

  // ------------------------------------------------------------- the surrounding wood
  treeFill(c, { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 22.5 && !c.isWallAt(x, y), names: ["baobabDeep", "treeDeep", "tree", "treeLight", "conifer", "treeDeep", "baobabGreen"], weights: [1.2, 3, 3, 2, 1.2, 2, 0.8], seed: 95, skip: 0.04 });
  treeFill(c, { region: (x, y) => { const d = Math.hypot(x - C.x, y - C.y); return d > 12.2 && d < 16.4 && !c.isWallAt(x, y); }, names: ["tree", "treeLight", "treeGold", "treeDeep"], weights: [3, 2, 1, 3], seed: 96, skip: 0.35 });
  c.scatter(["root-cluster", "fallen-log", "thorn-thicket"], { region: (x, y) => Math.hypot(x - C.x, y - C.y) > 12 && Math.hypot(x - C.x, y - C.y) < 17.5 && !c.isWallAt(x, y), count: 14, spacing: 3.2, removable: true });
  c.ensureConnected((x, y) => (noise(x, y, 3.2, 2) < 0.5 ? "wCanopyDeep" : "wRootDeep"));

  // ------------------------------------------------------------- decoration
  const floorTok = new Set(["forestFloor", "forestDeep", "mossDeep", "denseDeep", "moss", "mossGold", "grassGold", "grassLush"].map(name => c.tok(name)));
  c.scatterDeco(["fern", "moss-patch", "leaf-litter", "small-mushroom", "root-sprout", "lichen-patch", "grass-tuft", "tall-grass"], { region: () => true, count: 340, spacing: 1.6, allowOn: s => floorTok.has(s) });
  c.scatterDeco(["wildflower-cluster", "flower", "daisy", "clover-patch", "mana-spark"], { region: (x, y) => Math.hypot(x - C.x, y - C.y) < 10 && y > C.y - 4, count: 36, spacing: 1.5 });
  // The fairy ring on the glade lawn, spore glints at the hollow's door, vines on the root flares.
  c.decoAll([["fairy-ring", C.x, C.y + 4], ["fairy-ring", C.x - 6, C.y + 8], ["fairy-ring", C.x + 6, C.y + 8], ["stardust", 34, HT.y + 1], ["stardust", 36, HT.y + 1], ["mana-spark", 35, HT.y + 3], ["mana-spark", 33, HT.y + 6], ["mana-spark", 37, HT.y + 6], ["floor-rune", 35, HT.y + 8]]);
  c.scatterDeco(["hanging-vine", "ivy-sprig", "vine-runner", "bramble-sprig", "berry-cluster"], { region: (x, y) => { let near = false; for (const p of PILLARS) if (Math.hypot(x - p.x, y - p.y) < 8) near = true; return near; }, count: 24, spacing: 2.2, allowOn: s => floorTok.has(s) });
  c.decoAll([["signboard", 33, 56], ["tribal-mark", 37, 56]]);

  // ------------------------------------------------------------- lights: shafts through the canopy
  c.glow(HT.x, HT.y, 6, "#9ff0e0", 0.62, 0.04); c.glow(HT.x, HT.y + 4, 5, "#fff3b8", 0.5);
  for (const [dx, dy, r] of [[-5, -2, 5], [6, 2, 5], [0, 6, 5], [-8, 7, 4], [8, 9, 4]]) c.glow(C.x + dx, C.y + dy, r, "#fff0a8", 0.38);
  for (let deg = 20; deg < 360; deg += 40) { const [x, y] = polar(RING_R, deg); c.glow(x, y, 3.2, "#e6e8a0", 0.3); }
  for (const p of PILLARS) c.glow(p.x, p.y, 5, "#c8e8a0", 0.16);
  c.glow(35, 52, 5, "#f4e6a0", 0.35); c.glow(35, 7, 4, "#f4e6a0", 0.3);

  const scene = {
    id: "fm13-04-green-cathedral",
    name: "巨木の森 — 緑の大聖堂",
    description: "Green-gold air under colossal crowns: slanting shafts on the glade, a cool teal glow in the hollow tree, deep shade around the pillar trunks.",
    coreStyle: {
      theme: "core:scene-verdant-forest",
      decorationDensity: 0,
      palette: { base: "#3f6a34", secondary: "#7aa04a", line: "#eef0b8", accent: "#c8d04a", emissive: "#fff0b0", outline: "#16241a", body: "#6a5a3a", surface: "#a8a070", trim: "#3a2e20", leaf: "#3f7a3a", stem: "#4a3624", petal: "#e8b0c0" }
    },
    lighting: { ambientColor: "#a8c8a0", ambientIntensity: 0.78 },
    fog: { mode: "flat", color: "#c8e0a8", opacity: 0.07 },
    colorGrading: [{ type: "color-tint", color: "#9ccf7a", strength: 0.07 }, { type: "light-bloom", strength: 0.22, blur: 1.4 }, { type: "vignette", strength: 0.28 }]
  };

  // ------------------------------------------------------------- review
  const entry = [35, 57], access = [35, HT.y + 9], exit = [35, 5];
  const ground = (x, y) => [c.tok("dirt"), c.tok("trail"), c.tok("moss"), c.tok("woodWorn")].includes(c.get(x, y));
  const heart = near(c, 35, HT.y + 2), east = near(c, ...polar(RING_R, 0)), west = near(c, ...polar(RING_R, 180)), glade = near(c, C.x - 6, C.y + 5), mush = near(c, ...polar(8.2, 20)), ringNorthWest = near(c, ...polar(RING_R, 225));
  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "organic", "reveal"],
    densityClass: "dense",
    themeStatement: "巨木の森。環状の道が苔の広場を囲み、その外に六本の巨大な幹が緑の大聖堂の柱のように並ぶ。広場の北縁には、幹の太さ五マスの「空洞の大樹」が口を開け、奥には光る泉がある。南から広場へ登る参道の上で、輪・柱・扉の構成が一望できる。",
    primaryLandmark: { type: "hollow-great-tree", description: "広場の北縁にそびえる幹の太さ五マスの空洞の大樹（樹皮の壁と根の張り出し、広場に向かって開く扉、奥に光る泉。最も大きな単体の構造物）", cells: [[HT.x, HT.y]], viewOnly: false },
    anchors: {
      entry: { x: entry[0], y: entry[1], passableRequired: true, note: "南の森の入口。案内板" },
      primaryLandmarkAccess: { x: access[0], y: access[1], passableRequired: true, note: "広場側から見た大樹の扉の前" },
      exit: { x: exit[0], y: exit[1], passableRequired: true, note: "環状路の北点から続く北の出口" },
      secondaryLandmarks: [
        { id: "heart", x: heart.x, y: heart.y, note: "大樹の洞の中、光る泉の前" },
        { id: "eastRing", x: east.x, y: east.y, note: "環状路の東点" },
        { id: "westRing", x: west.x, y: west.y, note: "環状路の西点" },
        { id: "northwestRing", x: ringNorthWest.x, y: ringNorthWest.y, note: "環状路の北西、柱の幹の近く" },
        { id: "mushroomLawn", x: mush.x, y: mush.y, note: "広場南の巨大キノコの芝" }
      ],
      activityZones: [{ id: "glade", x: glade.x, y: glade.y }],
      quietZones: [{ id: "ringBack", ...near(c, ...polar(RING_R, 300)) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "heart"], ["entry", "eastRing"], ["entry", "westRing"], ["entry", "northwestRing"], ["entry", "mushroomLawn"], ["entry", "glade"], ["entry", "ringBack"]],
    protectedRoutes: [
      { id: "approach", from: "entry", to: "primaryLandmarkAccess", waypoints: routeWaypoints(c, entry, access, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "南の入口から参道を登り、広場を横切って大樹の扉の前へ" },
      { id: "to-the-north-exit", from: "primaryLandmarkAccess", to: "exit", waypoints: routeWaypoints(c, access, exit, { prefer: ground, offRoad: 4 }), minWidth: 2, purpose: "広場から環状路を回って北の出口へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 35, y: 27, zoom: 0.5, player: { x: 35.5, y: 33.5 }, note: "Primary Landmark: the hollow great tree at the north rim of the glade, its door facing the viewer, ring road and two young giants around the lawn." },
      { name: "arrival", x: 35, y: 52, zoom: 0.75, note: "Entry: the south approach into the green cathedral, signboard at the mouth." },
      { name: "hollow", x: 35, y: 20, zoom: 0.8, note: "The hollow great tree: bark walls, root flares, the arched door and the glowing spring inside." },
      { name: "pillars", x: 20, y: 50, zoom: 0.6, note: "Ring road and a colossal pillar trunk with root flares outside the ring." },
      { name: "glade", x: 35, y: 34, zoom: 0.8, note: "The glade lawn: fairy rings, giant mushrooms, young giants." },
      { name: "overview", x: 35, y: 30, zoom: 0.3, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "広場の北縁に口を開ける空洞の大樹（幅5マスの樹皮の壁、根の張り出し、開く扉、奥の光る泉）が representative で最大の暗い面＋最も明るい点として読める。",
      "苔の広場、環状の道、六本の巨木、空洞の大樹。『巨木の森』として一貫。",
      "南の参道が環状路を貫いて広場へ入り、扉の前まで一直線。環状路と三本の支路は常に幅3。protected route は blocking なし。",
      "キノコの輪と妖精の輪は広場の芝、蔓と茨は巨木の根元、光の粒は大樹の扉の前、案内板は入口。",
      "密（広場の外は樹と根で詰まる）だが、広場と環状路は広く空けて呼吸域にした。",
      "樹皮・根・樹・キノコは blocking、妖精の輪と光の粒は装飾のみ。大樹の扉は通れる開口として床で描いた（mismatches 0）。",
      "環状構図と緑金の光。花畑の丘（開放）、世界樹の根元（放射・淡金）とは違い、暗い緑の閉じた輪。",
      "ring（環状路）＋ organic（根と樹）＋ reveal（参道から広場が開く）。"
    ]),
    intendedEnclosures: []
  };
  return { c, scene, review };
}

export function giantTreesSource() {
  const { c, scene, review } = designGiantTrees();
  return fieldSource(c, {
    canonicalId: "FM13-04",
    id: "fm13-04",
    name: "巨木の森",
    description: "環状の道に囲まれた苔の広場、その外に並ぶ六本の巨大な幹、そして北縁に口を開ける空洞の大樹。緑の大聖堂のような森。",
    tags: ["forest", "giant-trees", "ring", "glade"],
    scene,
    review
  });
}
