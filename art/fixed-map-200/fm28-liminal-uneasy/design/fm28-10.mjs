// FM28-10 雨だけ降る住宅街 — eight identical houses round a little park, every window lit, and the rain.
//
// Organic + Ring. The only map in the pack with curved streets and the only one under open sky, and the
// only one with no right angles to lean on. You come in from the south along the one road through the hedge, into
// a cul-de-sac circle with a small park (a tree, four benches, one lamp) in its middle; round it, eight identical
// houses with the same roof, the same three lit windows facing the park and the same drive — a car in some, none in
// others — and no one in any. One house, and only one, has its windows dark. Three streets leave the circle: east to a
// convenience store that is still lit, west to a dead-end lane with a vending machine glowing in the wet, north to
// a bus stop. Wet asphalt, puddles you can wade, amber lamps, a blue-grey drifting mist for the rain. Density: medium.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 92, H = 60;
const CX = 46, CY = 28;

export function designSuburb() {
  const c = new Canvas({ width: W, height: H, seed: 2810 });
  liminalKit(c);
  c.fillAll("wHedgeDeep");

  // ================================================================ the ground: a blob of lawn inside a hedge
  const inside = (x, y) => (((x + 0.5 - CX) / 43) ** 2 + ((y + 0.5 - 29) / 28) ** 2) <= 1 + (c.noise(x, y, 7, 2) - 0.5) * 0.18;
  c.paint(inside, (x, y) => (c.noise(x, y, 4, 2) > 0.58 ? "lawnWet" : c.noise(x + 20, y, 6, 2) > 0.7 ? "lawnDeep" : "lawn"));
  // the edge of the hedge is a lighter hedge
  c.paint((x, y) => !inside(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy)), "wHedge");
  // sidewalks (wet paving) under the roads, then the roads
  const road = (points, half) => { const path = curve(points, 14); c.stroke(path, half + 1.6, "paveWet"); c.stroke(path, half, "asphaltWet"); };
  // the ring road round the park, with its sidewalk
  c.paint((x, y) => { const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY); return r >= 6.6 && r <= 13.4; }, (x, y) => { const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY); return r >= 7.4 && r <= 11.6 ? "asphaltWet" : "paveWet"; });
  road([[46, 58], [46, 50], [46, 44], [46, 39]], 1.8);                                 // the way in, south
  road([[57, 28], [64, 26], [72, 24], [80, 25]], 1.8);                                 // east street to the shop
  road([[35, 28], [28, 30], [20, 32], [13, 31]], 1.6);                                 // west lane
  road([[46, 17], [43, 12], [38, 8], [32, 6]], 1.7);                                   // north street to the bus stop
  // the park: lawn, a paved path across it, a paved ring round the tree
  c.disc(CX, CY, 5.6, "lawnWet");
  c.paint((x, y) => Math.hypot(x + 0.5 - CX, y + 0.5 - CY) <= 5.6 && (x === CX - 1 || x === CX || y === CY - 1 || y === CY), "paveWet");
  c.disc(CX, CY, 2.0, "dirtWet");
  // the convenience store's lot (east) and the bus stop's pad (north): wet paving
  c.rect(75, 20, 88, 30, "paveWet");
  c.paint((x, y) => x >= 75 && x <= 88 && y >= 20 && y <= 30 && (x % 4 === 0 || y === 20), "asphaltLine");
  c.rect(28, 3, 36, 8, "paveWet");
  // the dead-end lane's end
  c.rect(9, 28, 14, 34, "paveWet");
  // puddles: wading water pooled in the low places of the roads (and the spots where the rain lands hardest get a ripple each, below)
  const PUDDLES = [[46, 48, 2.6, 1.5], [52, 36, 2.2, 1.3], [40, 20, 2.4, 1.3], [60, 27, 2.8, 1.5], [22, 31, 2.4, 1.3], [46, 54, 2.2, 1.3], [34, 12, 2.2, 1.2], [68, 25, 2.6, 1.4], [51, 21, 2.0, 1.2], [40, 36, 2.0, 1.2], [46, 42, 2.4, 1.3], [29, 8, 2.0, 1.1], [16, 31, 2.0, 1.2], [75, 24, 2.4, 1.3]];
  for (const [x, y, rx, ry] of PUDDLES) { c.ellipse(x, y, rx, ry, "puddle"); c.ellipse(x - 0.4, y - 0.2, rx * 0.55, ry * 0.55, "puddleLight"); }

  // ================================================================ the eight houses: a wall of roof, with lit windows on the side that faces the park
  const HOUSE_W = 10, HOUSE_H = 6;
  const houses = [];
  for (let k = 0; k < 8; k++) {
    const angle = (22.5 + 45 * k) * Math.PI / 180;
    const hx = Math.round(CX + 23 * Math.cos(angle)), hy = Math.round(CY + 17 * Math.sin(angle));
    houses.push({ k, x0: hx - HOUSE_W / 2, y0: hy - HOUSE_H / 2, angle });
  }
  const dark = 5;                                                                      // the house whose windows are dark
  for (const h of houses) {
    const { x0, y0 } = h;
    // yard and drive first: a drive from the house to the ring road, in wet paving
    c.rect(x0, y0, x0 + HOUSE_W - 1, y0 + HOUSE_H - 1, "wRoofRed");
    // the roof's ridge: a lighter row down the middle
    for (let x = x0; x < x0 + HOUSE_W; x++) c.set(x, y0 + 2, "wBrick");
    // the front: which face looks at the park decides which row carries the windows
    const faceSouth = Math.sin(h.angle) < 0, faceEast = Math.cos(h.angle) < 0;
    const windows = [];
    if (Math.abs(Math.cos(h.angle)) < 0.8) { const y = faceSouth ? y0 + HOUSE_H - 1 : y0; for (const dx of [1, 4, 7]) windows.push([x0 + dx, y], [x0 + dx + 1, y]); }
    else { const x = faceEast ? x0 + HOUSE_W - 1 : x0; for (const dy of [0, 3]) windows.push([x, y0 + dy], [x, y0 + dy + 1]); }
    for (const [x, y] of windows) c.set(x, y, h.k === dark ? "wWindowDark" : (x + y) % 2 ? "wWindowLit" : "wWindowLitB");
    // a drive: from the house's park-facing side to the ring's sidewalk
    const px = faceEast ? x0 + HOUSE_W : x0 - 1, py = faceSouth ? y0 + HOUSE_H : y0 - 1;
    const sx = Math.round(CX + 15 * Math.cos(h.angle)), sy = Math.round(CY + 12 * Math.sin(h.angle));
    const dx = Math.sign(sx - (x0 + HOUSE_W / 2)), dy = Math.sign(sy - (y0 + HOUSE_H / 2));
    c.stroke([[x0 + HOUSE_W / 2 + (Math.abs(Math.cos(h.angle)) >= 0.8 ? dx * 5 : 0), y0 + HOUSE_H / 2 + (Math.abs(Math.cos(h.angle)) >= 0.8 ? 0 : dy * 3.5)], [sx, sy]], 1.2, "paveWet");
    h.drive = [sx, sy];
  }
  // hedges between the plots and along the outer boundary of the yards
  for (const h of houses) {
    const bx = h.x0 - 2, by = h.y0 - 2;
    for (let x = bx; x < bx + HOUSE_W + 4; x++) for (const y of [by, by + HOUSE_H + 3]) if (c.isFloorAt(x, y) && c.get(x, y) !== c.tok("paveWet") && c.get(x, y) !== c.tok("paveWetB") && c.get(x, y) !== c.tok("puddle") && Math.hypot(x - CX, y - CY) > 17 && (x + y) % 5 !== 0) c.set(x, y, "wHedge");
  }

  // ================================================================ the shop and the bus stop
  c.rect(78, 14, 86, 19, "wBrickWhite");                                                 // the convenience store, north of its lot
  for (let x = 79; x <= 85; x++) c.set(x, 19, (x % 2) ? "wWindowLitB" : "wWindowLit");
  for (let x = 79; x <= 85; x++) c.set(x, 14, "wBrickGrey");
  c.rect(72, 31, 80, 34, "wBrickCream");                                                // a house at the far end, windows dark
  for (const x of [73, 76, 79]) c.set(x, 31, "wWindowDark");
  c.rect(24, 12, 29, 16, "wBrickCream");                                                // the bus stop's neighbour
  for (const y of [13, 15]) c.set(29, y, "wWindowDark");

  c.seal("wHedgeDeep");                                                                 // the outer ring is always wall

  // ================================================================ landmark objects first
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  put("broadleaf", CX - 1, CY - 1);
  for (const [x, y] of [[CX - 4, CY - 3], [CX + 3, CY - 3], [CX - 4, CY + 2], [CX + 3, CY + 2]]) c.put("parkBench", x, y, { strict: false });
  for (const h of houses) {
    // cars: in the drives of the odd houses
    if (h.k % 2 === 0) {
      const [sx, sy] = h.drive;
      const cx = Math.round((sx + h.x0 + HOUSE_W / 2) / 2), cy = Math.round((sy + h.y0 + HOUSE_H / 2) / 2);
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) if (c.put(["carBlue", "carSilver", "carWhite", "carBlack"][(h.k / 2) | 0], cx + ox, cy + oy, { strict: false })) break;
    }
  }
  put("busShelter", 31, 6); put("benchMetal", 33, 6);
  put("kioskBlue", 80, 21); put("vendingGreen", 77, 22); put("vendingBlue", 78, 22);
  put("carWhite", 83, 25); put("carRed", 87, 27);
  for (const [x, y, n] of [[10, 29, "vendingBlue"], [11, 29, "vendingRed"], [12, 29, "vending"]]) put(n, x, y);
  put("benchMetal", 12, 33);

  // ================================================================ anchors, routes
  const entry = near(c, 46, 56);
  const gate = near(c, 46, 47), circleFoot = near(c, 46, 37), ringE = near(c, 57, 28), ringN = near(c, 46, 18), ringW = near(c, 35, 28), shop = near(c, 77, 25), lane = near(c, 13, 31), bus = near(c, 32, 8), parkBench = near(c, 46, 32), darkHouse = near(c, houses[dark].drive[0], houses[dark].drive[1]);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toCircle: routeBetween(c, [gate.x, gate.y], [circleFoot.x, circleFoot.y], { wide: 3 }),
    toEast: routeBetween(c, [circleFoot.x, circleFoot.y], [ringE.x, ringE.y], { wide: 3 }),
    toNorth: routeBetween(c, [ringE.x, ringE.y], [ringN.x, ringN.y], { wide: 3 }),
    toWest: routeBetween(c, [ringN.x, ringN.y], [ringW.x, ringW.y], { wide: 3 }),
    backSouth: routeBetween(c, [ringW.x, ringW.y], [circleFoot.x, circleFoot.y], { wide: 3 }),
    toShop: routeBetween(c, [ringE.x, ringE.y], [shop.x, shop.y], { wide: 3 }),
    toLane: routeBetween(c, [ringW.x, ringW.y], [lane.x, lane.y], { wide: 3 }),
    toBus: routeBetween(c, [ringN.x, ringN.y], [bus.x, bus.y], { wide: 3 }),
    toPark: routeBetween(c, [circleFoot.x, circleFoot.y], [parkBench.x, parkBench.y], { wide: 2 }),
    toDark: routeBetween(c, [circleFoot.x, circleFoot.y], [darkHouse.x, darkHouse.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, gate, circleFoot, ringE, ringN, ringW, shop, lane, bus, parkBench, darkHouse]);
  const repair = c.ensureConnected(() => "wHedgeDeep");

  // ================================================================ decoration: lamps, mailboxes, puddle sheen, wet leaves
  const deco = (name, x, y) => c.deco(name, x, y);
  const lamps = [];
  for (let k = 0; k < 8; k++) { const a = (45 * k) * Math.PI / 180; const x = Math.round(CX + 12.4 * Math.cos(a)), y = Math.round(CY + 12.4 * Math.sin(a)); if (c.isFloorAt(x, y)) { deco("streetLamp", x, y); lamps.push([x, y]); } }
  for (const [x, y] of [[46, 52], [47, 46], [60, 27], [70, 25], [24, 31], [17, 32], [42, 12], [35, 8]]) if (c.isFloorAt(x, y)) { deco("streetLamp", x, y); lamps.push([x, y]); }
  deco("streetLamp", CX, CY - 4); lamps.push([CX, CY - 4]);
  for (const h of houses) { const [sx, sy] = h.drive; deco("mailbox", sx + (Math.cos(h.angle) > 0 ? 2 : -2), sy); }
  for (let k = 0; k < 60; k++) { const x = 6 + (k * 23) % 80, y = 5 + (k * 13) % 50; const ch = c.get(x, y); if (c.isFloorAt(x, y) && !c.occupied.has(c.index(x, y)) && (ch === c.tok("asphaltWet") || ch === c.tok("asphaltWetDeep") || ch === c.tok("paveWet"))) deco(k % 3 ? "puddleSheen" : "drain", x, y); }
  for (let k = 0; k < 40; k++) { const x = 4 + (k * 31) % 84, y = 4 + (k * 17) % 52; const ch = c.get(x, y); if (c.isFloorAt(x, y) && !c.occupied.has(c.index(x, y)) && (ch === c.tok("lawn") || ch === c.tok("lawnWet") || ch === c.tok("lawnDeep"))) deco(["leaf", "tuft", "tall", "leaf"][k % 4], x, y); }
  for (const [x, y] of [[46, 55], [46, 45], [58, 27], [34, 29], [46, 16], [74, 25], [13, 31], [33, 7]]) deco("roadMark", x, y);
  deco("roadSign", 44, 40); deco("roadSign", 48, 40); deco("hydrant", 50, 52); deco("hydrant", 41, 14); deco("manhole", 46, 42); deco("manhole", 62, 27);
  for (const [x, y] of [[84, 24], [86, 29], [80, 28]]) deco("trashBag", x, y);
  deco("poster", 33, 5); deco("newspaper", 34, 7); deco("cardboard", 14, 30); deco("trashBag", 9, 31);
  deco("flower", CX - 3, CY + 4); deco("flower", CX + 3, CY - 4); deco("bush", CX - 5, CY); deco("bush", CX + 5, CY - 1); deco("sapling", CX + 4, CY + 3);
  for (const h of houses) { deco("bush", h.x0 + 1, h.y0 - 1 >= 1 ? h.y0 - 1 : h.y0 + HOUSE_H); }

  // ripples: rings on every puddle where a drop has just landed (static marks that stay readable in a still frame; the splash emitter animates them)
  for (const [x, y, rx] of PUDDLES) { const cx = Math.round(x - 0.5), cy = Math.round(y - 0.5); deco("ripple", cx, cy); deco("ripple", Math.round(cx + rx * 0.9), cy); if (rx > 2.3) deco("ripple", Math.round(cx - rx * 0.9), cy); }

  // ================================================================ lights: amber lamps in wet air, warm squares of window, a glowing machine
  for (const [x, y] of lamps) c.light(x + 0.5, y + 0.5, 7, "#ffd488", 0.55);
  for (const h of houses) {
    if (h.k === dark) continue;
    const mx = h.x0 + HOUSE_W / 2, my = h.y0 + HOUSE_H / 2;
    c.light(mx, my, 8, "#ffc070", 0.62);
    const fx = mx + Math.cos(h.angle) * -4.0, fy = my + Math.sin(h.angle) * -3.0;
    c.light(fx, fy, 6, "#ffd890", 0.5);
  }
  c.light(CX + 0.5, CY + 0.5, 9, "#b0c4ff", 0.36);                                      // the park under its lamp
  c.light(81, 22, 9, "#e8fff0", 0.6);                                                   // the shop is lit
  c.light(11.5, 30, 8, "#a8d8ff", 0.58, { flicker: 0.1 });                              // the vending machines in the wet
  c.light(31.5, 7, 7, "#e8f4ff", 0.5);                                                  // the bus shelter
  c.light(46.5, 54, 6, "#9cb4e8", 0.34);

  const scene = makeScene({
    id: "fm28-10-rain-only",
    particleEmitters: ["fm28-rain-drop-near", "fm28-rain-drop-far", "fm28-rain-splash"],
    name: "雨だけ降る住宅街 — 全ての窓に灯り",
    description: "Wet asphalt in blue-grey, amber street lamps, eight identical houses with every window lit round a small park, a glowing vending machine in a dead-end lane, drops falling through the lamps, rings on the puddles and a faint mist.",
    theme: "core:scene-modern-metropolis",
    palette: { ...BASE_PALETTE, base: "#3c4a6a", secondary: "#7e92b8", accent: "#ffd488", emissive: "#fff0c8", surface: "#b0bcd4", light: "#ffe4b0" },
    ambientColor: "#7084b0",
    ambientIntensity: 0.42,
    fog: { mode: "layered-noise", color: "#8aa0c8", opacity: 0.06, speed: 0.3, scale: 2 },
    grading: [{ type: "color-tint", color: "#8aa0d0", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "film-grain", strength: 0.16 }, { type: "vignette", strength: 0.32 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["organic", "ring", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "雨だけが降る住宅街。南から生け垣を抜ける一本の道だけで入る。行き止まりの円形の道の中央に小さな公園（一本の木、四つのベンチ、街灯一つ）、その周りに八軒の同じ家：同じ屋根、公園に向く同じ三つの灯った窓、同じ私道。車がある家もない家もあり、誰もいない。一軒だけ窓が暗い。円からは三本の道が出る：東は灯りの点いたコンビニ、西は濡れた路面に自販機が光る行き止まりの小道、北はバス停。濡れたアスファルトの青灰色、歩いて渡れる水たまり、琥珀色の街灯、雨のように流れる青灰色の霧。",
    primaryLandmark: { description: "公園を囲む八軒の同じ家：同じ屋根と、公園に向く灯りの点いた窓、同じ私道。窓が暗いのは一軒だけ。円の中央に一本の木と四つのベンチ", cells: [[24, 11], [69, 46]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の一本道の入口（開始地点）" },
      primaryLandmarkAccess: { ...circleFoot, passableRequired: true, note: "円形の道の南、公園と家々を正面に望む" },
      exits: [],
      secondaryLandmarks: [{ id: "road-in", ...gate, note: "生け垣を抜ける道の途中" }, { id: "ring-east", ...ringE, note: "円の東、コンビニへの通りの分岐" }, { id: "ring-north", ...ringN, note: "円の北、バス停への通りの分岐" }, { id: "ring-west", ...ringW, note: "円の西、行き止まりの小道の分岐" }, { id: "convenience-store", ...shop, note: "灯りの点いたコンビニの駐車場" }, { id: "dead-end-lane", ...lane, note: "自販機の光る行き止まりの小道" }, { id: "bus-stop", ...bus, note: "バス停" }, { id: "park-bench", ...parkBench, note: "公園のベンチ、一本の木の下" }, { id: "dark-house", ...darkHouse, note: "窓が暗い唯一の家の前" }],
      activityZones: [{ id: "circle", ...circleFoot }],
      quietZones: [{ id: "lane-quiet", ...lane }]
    },
    requiredConnections: [["entry", "road-in"], ["road-in", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "ring-east"], ["ring-east", "ring-north"], ["ring-north", "ring-west"], ["ring-west", "primaryLandmarkAccess"], ["ring-east", "convenience-store"], ["ring-west", "dead-end-lane"], ["ring-north", "bus-stop"], ["primaryLandmarkAccess", "park-bench"], ["primaryLandmarkAccess", "dark-house"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-road", from: "entry", to: "road-in", waypoints: routes.toGate, purpose: "一本道を北へ" }),
      protectedRoute(c, { id: "road-to-circle", from: "road-in", to: "primaryLandmarkAccess", waypoints: routes.toCircle, purpose: "円形の道の南へ" }),
      protectedRoute(c, { id: "circle-to-east", from: "primaryLandmarkAccess", to: "ring-east", waypoints: routes.toEast, purpose: "円を東へ回る" }),
      protectedRoute(c, { id: "circle-to-north", from: "ring-east", to: "ring-north", waypoints: routes.toNorth, purpose: "円を北へ回る" }),
      protectedRoute(c, { id: "circle-to-west", from: "ring-north", to: "ring-west", waypoints: routes.toWest, purpose: "円を西へ回る" }),
      protectedRoute(c, { id: "circle-back-south", from: "ring-west", to: "primaryLandmarkAccess", waypoints: routes.backSouth, purpose: "円を一周して南へ戻る（輪）" }),
      protectedRoute(c, { id: "east-to-shop", from: "ring-east", to: "convenience-store", waypoints: routes.toShop, purpose: "東の通りをコンビニへ" }),
      protectedRoute(c, { id: "west-to-lane", from: "ring-west", to: "dead-end-lane", waypoints: routes.toLane, purpose: "西の小道を行き止まりの自販機へ" }),
      protectedRoute(c, { id: "north-to-bus", from: "ring-north", to: "bus-stop", waypoints: routes.toBus, purpose: "北の通りをバス停へ" }),
      protectedRoute(c, { id: "circle-to-park", from: "primaryLandmarkAccess", to: "park-bench", waypoints: routes.toPark, purpose: "公園の中のベンチへ", narrowIntent: "公園の小道" }),
      protectedRoute(c, { id: "circle-to-dark-house", from: "primaryLandmarkAccess", to: "dark-house", waypoints: routes.toDark, purpose: "窓の暗い家の前へ", narrowIntent: "私道" })
    ],
    visualSelfQa: SELF_QA["fm28-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-10");
  return { c, scene, review, repair, routes, entry };
}

export function suburbSource() {
  const { c, scene, review, entry } = designSuburb();
  return toSource(c, {
    canonicalId: "FM28-10",
    id: "fm28-10",
    name: "雨だけ降る住宅街",
    description: "濡れた路面に琥珀色の街灯、小さな公園を囲む八軒の同じ家。全ての窓に灯りがあり、誰もいない。雨の音だけがする。",
    tags: ["fixed-map-200", "fm-28", "liminal", "suburb", "rain", "night", "streetlight"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
