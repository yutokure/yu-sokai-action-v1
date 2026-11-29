// FM21-03 スラム路地 — a slum grown out of stacked shipping containers.
//
// The city's poor live where the freight yards used to be: containers piled five high, joined by
// plank walkways, cable and laundry lines. Light is rare and mean — a sick green tube here, an
// amber stall lamp there, a pink sign flickering over a clinic that is not licensed. The player
// enters at the foot of the map and follows a three-cell alley that bends between container walls,
// past two courtyards (a laundry yard and a night stall), to a wide front court — and there, filling
// the middle of the map, the Primary Landmark: the Stack, a heap of containers fifteen cells wide
// with an illegal ramen shop at its foot, a neon-pink sign down its face and a tangle of cables on
// top. West and east lanes wrap around it and meet behind it in a rooftop-level back alley.
// Corridor + Organic + Layered; high density in the alleys, a pocket of open air at the front court.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, curve, lightRow, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 52, H = 68;

export function designSlumAlley() {
  const c = new Canvas({ width: W, height: H, seed: 2103 });
  const K = cyberKit(c);
  const T = palette(K);

  // ================================================================ terrain
  // containers: one wall material in rust / teal / mustard / grey / violet, laid as 6x3 blocks with
  // corrugation lines; the mass is solid and the alleys are carved out of it
  // the surrounding mass is the quiet, weathered shell of the slum (rust, grey, teal, violet); the saturated colours
  // (mustard, red, teal, violet, rust) are kept for the Stack alone, so it reads as the one lit heap in the dark
  const containerTints = ["conRust", "conGrey", "conGrey", "conTeal", "conViolet", "conRust"];
  const stackTints = ["conMustard", "conRed", "conTeal", "conRust", "conViolet", "conMustard"];
  const containers = {
    conRust: K.cw("hangar-rib", "rust"), conTeal: K.cw("hangar-rib", "cyan"), conMustard: K.cw("hangar-rib", "hazard"),
    conGrey: K.cw("hangar-rib", "steel"), conViolet: K.cw("hangar-rib", "violet"), conRed: K.cw("hangar-rib", "red"),
    ridge: K.cw("hangar-rib", "dark")
  };
  c.fillAll(T.voidDeep);
  c.rect(1, 1, W - 2, H - 2, containers.conGrey);
  // lay the container blocks: 6 wide x 3 tall, offset every other row, colour by hash
  for (let by = 1; by < H - 1; by += 3) {
    const shift = (Math.floor(by / 3) % 2) * 3;
    for (let bx = 1 - shift; bx < W - 1; bx += 6) {
      const tone = containerTints[Math.floor(hash2(bx, by, 11) * containerTints.length)];
      for (let y = by; y < by + 3; y++) for (let x = bx; x < bx + 6; x++) {
        if (x < 1 || x > W - 2 || y < 1 || y > H - 2) continue;
        c.set(x, y, (x - bx) % 2 === 0 && y !== by ? containers[tone] : containers[tone]);
        if (y === by + 2) c.set(x, y, containers.ridge);          // the shadow under each container
      }
    }
  }
  // ---- alleys: carved with round brushes along smooth curves
  const ground = (name, x, y) => c.set(x, y, T[name]);
  const lane = (points, radius, seed = 1) => c.stroke(curve(points, 10), radius, T.walkDark, { jitter: 0.25, seed });
  // the main alley from the south end to the front court
  lane([[26, 65], [26, 60], [22, 55], [19, 50], [21, 44], [27, 39], [26, 34]], 1.7, 2);
  // the west and east lanes around the Stack, joined behind it
  lane([[16, 31], [11, 30], [9, 24], [10, 17], [13, 10], [18, 8]], 1.5, 3);
  lane([[36, 31], [41, 30], [43, 24], [42, 17], [39, 10], [34, 8]], 1.5, 4);
  c.rect(17, 6, 35, 9, T.walkDark);                                // the back alley
  // courtyards: the laundry yard (west), the night stall court (east), the front court
  c.ellipse(11, 50, 6.5, 4.8, T.walkDark);
  c.ellipse(38, 45, 7, 5, T.walkDark);
  c.rect(15, 28, 37, 34, T.walkDark);                              // the front court below the Stack
  // side alleys and nooks
  lane([[19, 50], [13, 52], [11, 50]], 1.3, 5);
  lane([[27, 39], [33, 41], [38, 45]], 1.3, 6);
  lane([[10, 22], [6, 21], [4, 20]], 1.2, 7); c.ellipse(4, 20, 2.4, 2.4, T.walkDark);
  lane([[42, 18], [46, 18], [47, 21]], 1.2, 8); c.ellipse(47, 21, 2.2, 2.2, T.walkDark);
  lane([[21, 44], [14, 43], [9, 40]], 1.2, 9); c.ellipse(9, 40, 2.6, 2.4, T.walkDark);
  lane([[39, 10], [44, 9], [46, 6]], 1.2, 10); c.ellipse(46, 6, 2.2, 2.2, T.walkDark);
  lane([[22, 57], [15, 59], [12, 62]], 1.2, 11); c.ellipse(12, 62, 2.4, 2.2, T.walkDark);
  lane([[27, 60], [33, 61], [38, 63]], 1.2, 12); c.ellipse(38, 63, 2.4, 2.2, T.walkDark);
  // the floor is one concrete material in several tints; wet patches are the only other material
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x, y, 4, 2) > 0.66, T.walkGreen);
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x + 20, y, 5, 2) > 0.72, T.walk);
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x, y + 40, 3, 2) > 0.78, T.walkAmber);
  c.paint((x, y) => c.isFloorAt(x, y) && c.noise(x + 9, y + 9, 3, 2) > 0.84, T.puddle);

  // ---- the Stack: a heap of containers with a lit face
  // a halo of near-black container mass around the heap gives it a silhouette against the rest of the slum
  // (the lanes and the front court are floor and stay as they are)
  c.paint((x, y) => !c.isFloorAt(x, y) && x >= 11 && x <= 40 && y >= 7 && y <= 27, containers.ridge);
  const stackRows = [
    { y0: 11, y1: 13, x0: 21, x1: 31 }, { y0: 14, y1: 16, x0: 18, x1: 33 }, { y0: 17, y1: 20, x0: 16, x1: 35 }, { y0: 21, y1: 26, x0: 15, x1: 36 }
  ];
  for (const row of stackRows) for (let y = row.y0; y <= row.y1; y++) for (let x = row.x0; x <= row.x1; x++) {
    const tone = stackTints[Math.floor(hash2(Math.floor(x / 4), Math.floor(y / 3), 21) * stackTints.length)];
    c.set(x, y, containers[tone]);
    if ((y - row.y0) % 3 === 2) c.set(x, y, containers.ridge);
  }
  // each tier's lip is a lit strip, so the steps of the heap read as a stair of containers
  for (const row of stackRows) for (let x = row.x0; x <= row.x1; x++) if (x % 2 === 0) c.set(x, row.y0, T.winAmber);
  // ladders and hanging cable racks up the face, windows lit mustard and cyan
  for (const x of [17, 22, 29, 34]) for (let y = 17; y <= 25; y++) c.set(x, y, K.cw("cable-rack-wall", "rust"));
  for (let y = 22; y <= 24; y += 2) for (let x = 18; x <= 34; x += 3) if (x % 3 === 0 && ![22, 29].includes(x)) c.set(x, y, T[hash2(x, y, 5) < 0.5 ? "winAmber" : "winCyan"]);
  // the sign: a five-cell pink neon blade down the middle of the face (tube frame, three glitching panels between white
  // bars); it starts at the top tier and ends on the awning, so it is the tallest, brightest thing in the slum
  for (let y = 13; y <= 25; y++) { c.set(23, y, T.neonPink); c.set(27, y, T.neonPink); }
  for (const y of [13, 18, 22, 25]) for (let x = 24; x <= 26; x++) c.set(x, y, T.neonWhite);
  for (const [y0, y1, asset, scheme] of [[14, 17, "glitch-wall", "magenta"], [19, 21, "code-rain-wall", "cyan"], [23, 24, "glitch-wall", "magenta"]]) for (let y = y0; y <= y1; y++) for (let x = 24; x <= 26; x++) c.set(x, y, K.cw(asset, scheme));
  for (let x = 23; x <= 27; x++) c.set(x, 11, T.neonWhite);
  // the crown: a tangle of cable racks and a pylon
  for (let x = 22; x <= 30; x++) c.set(x, 11, K.cw("cable-rack-wall", "dark"));
  for (const x of [23, 27, 30]) for (let y = 11; y <= 12; y++) c.set(x, y, T.neonRed);
  c.set(25, 11, T.neonWhite); c.set(25, 12, T.neonWhite);
  // the shop at the foot of the Stack: a lit awning and the noodle bar's door
  for (let x = 20; x <= 30; x++) c.set(x, 26, T[(x % 2) ? "neonAmber" : "neonRed"]);
  c.set(25, 26, T.glassDark);
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: 26, y: 64 };
  const laundry = near(c, 11, 50), stall = near(c, 38, 45), front = near(c, 25, 30), access = near(c, 25, 28);
  const west = near(c, 10, 18), east = near(c, 42, 18), back = near(c, 26, 7), nookW = near(c, 4, 20), exit = near(c, 26, 8);
  const routes = {
    toFront: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 2 }),
    toBack: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 2 }),
    toLaundry: routeBetween(c, [entry.x, entry.y], [laundry.x, laundry.y], { wide: 2 }),
    toStall: routeBetween(c, [access.x, access.y], [stall.x, stall.y], { wide: 2 }),
    toNook: routeBetween(c, [west.x, west.y], [nookW.x, nookW.y], { wide: 1 }),
    toWest: routeBetween(c, [access.x, access.y], [west.x, west.y], { wide: 2 }),
    toEast: routeBetween(c, [access.x, access.y], [east.x, east.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, laundry, stall, front, access, west, east, back, nookW, exit].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  const rows = [];
  // the main alley: bins and barrels against the container walls, an abandoned handcart
  const clutter = [["dumpster", null], ["barrel-stack", null], ["crate-stack", null], ["fuel-drum-stack", null], ["scrap-heap", null], ["pallet-stack", null], ["cargo-crate", null]];
  const rand = (x, y, s) => hash2(x, y, s);
  c.scatter(clutter.map(([n, s]) => o(n, s)), { region: (x, y) => c.isFloorAt(x, y) && y > 36, count: 26, spacing: 3 });
  c.scatter(clutter.map(([n, s]) => o(n, s)), { region: (x, y) => c.isFloorAt(x, y) && y <= 36 && y >= 6, count: 20, spacing: 3 });
  // the laundry yard: a well-lit stall, a drum fire and washing, benches
  placeAll(c, [[o("market-stall", "amber"), 8, 48], [o("handcart"), 14, 51], [o("barrel-stack"), 6, 52], [o("generator", "rust"), 13, 47], [o("park-bench"), 9, 53]]);
  // the night stall court: a noodle kiosk, a vending machine glowing sick green, crates
  placeAll(c, [[o("street-kiosk"), 36, 43], [o("vending-machine", "green"), 41, 41], [o("market-stall", "magenta"), 40, 46], [o("handcart"), 34, 47], [o("crate-stack"), 43, 44]]);
  // the front court: the noodle bar's stools (benches), a generator humming, sign pylons
  placeAll(c, [[o("park-bench"), 22, 29], [o("park-bench"), 28, 29], [o("generator", "rust"), 17, 30], [o("generator", "rust"), 34, 30], [o("neon-block", "magenta"), 21, 28], [o("neon-block", "cyan"), 29, 28], [o("vending-machine", "amber"), 19, 28], [o("vending-machine", "cyan"), 32, 28]]);
  // lanes around the Stack: pipes, a satellite dish on a pallet, signal masts
  placeAll(c, [[o("satellite-dish", "rust"), 10, 16], [o("signal-tower", "green"), 42, 15], [o("pipe-junction", "rust"), 12, 24], [o("valve-station", "rust"), 41, 23]]);
  // decoration: laundry and cables overhead, steam from the vents, graffiti, posters
  for (let i = 0; i < 70; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 31) * (W - 4)), y = 2 + Math.floor(hash2(i, 2, 31) * (H - 4));
    if (!c.isFloorAt(x, y)) continue;
    const pick = ["hanging-goods", "loose-cable", "trash-bag", "cardboard-stack", "graffiti", "poster", "oil-stain", "rust-patch", "steam-puff", "newspaper", "cable-bundle", "pipe-segment"][Math.floor(hash2(i, 3, 31) * 12)];
    rows.push([D(pick), x, y]);
  }
  for (let y = 58; y >= 36; y -= 5) rows.push([D("steam-vent"), y % 2 ? 24 : 28, y]);
  for (const [x, y] of [[25, 30], [24, 28], [26, 28], [23, 30], [27, 30]]) rows.push([D("food-basket"), x, y]);
  for (const [x, y] of [[11, 50], [9, 50], [13, 49]]) rows.push([D("hanging-goods"), x, y]);
  for (const [x, y] of [[25, 62], [27, 62], [26, 60]]) rows.push([D("neon-arrow", "glowGreen", { orientation: 270 }), x, y]);
  for (const [x, y] of [[26, 8], [24, 7], [28, 7]]) rows.push([D("warning-hologram", "red"), x, y]);
  // approach cue: pink arrows glow up the last stretch of the alley toward the sign (the Stack itself is out of frame there)
  for (const [x, y] of [[26, 38], [26, 35], [26, 32]]) rows.push([D("neon-arrow", "glowMag", { orientation: 270 }), x, y]);
  c.ensureConnected(() => containers.ridge);
  placeDecos(c, rows);

  // ---- lights: rare and mean; amber stall lamps, sick green tubes, one pink sign
  // the sign's glow is kept tight and sits at the foot of the face, so the wall and the stepped silhouette stay readable
  c.light(25.5, 20, 9, "#ff5ca8", 0.7); c.light(25.5, 26.5, 7, "#ff2fb4", 0.6); c.light(25.5, 12, 6, "#ff2a3a", 0.6);
  for (const [x, y] of [[19, 22], [32, 22], [20, 17], [31, 17], [23, 13], [28, 13]]) c.light(x + 0.5, y + 0.5, 3.4, "#ffb02e", 0.55, { flicker: 0.06 });
  for (const [x, y, color, r, i] of [[8, 48, "#ffb02e", 6, 0.85], [37, 43, "#ffb02e", 6, 0.8], [41, 41, "#7dff4a", 4, 0.75], [25.5, 29, "#ffb02e", 8, 0.8], [18, 30, "#7dff4a", 5, 0.6], [33, 30, "#1ee6ff", 5, 0.6]]) c.light(x + 0.5, y + 0.5, r, color, i, { flicker: 0.08 });
  for (let y = 58; y >= 6; y -= 7) { c.light(24.5, y, 5, y % 2 ? "#7dff4a" : "#1ee6ff", 0.5, { flicker: 0.06 }); }
  c.light(26.5, 33.5, 6.5, "#ff2fb4", 0.5); c.light(26.5, 40, 5, "#ff5ca8", 0.35); // the sign's spill down the alley mouth
    c.light(26.5, 63.5, 7, "#7dff4a", 0.6); c.light(10.5, 18, 5, "#ff2fb4", 0.5, { flicker: 0.1 }); c.light(42.5, 20, 5, "#ffb02e", 0.5, { flicker: 0.1 });
  c.light(4.5, 20.5, 4, "#ff2a3a", 0.6, { flicker: 0.12 }); c.light(46.5, 21.5, 4, "#1ee6ff", 0.6, { flicker: 0.12 });
  debugDump(c, "fm21-03");

  const scene = makeScene({
    id: "fm21-03-atmosphere", name: "スラム路地 — 積み上げられたコンテナ",
    description: "A slum of stacked containers under steam: a few sick green tubes, amber stall lamps and one pink sign on the Stack, everything else in the dark.",
    palette: { ...BASE_PALETTE, base: "#1e2a24", secondary: "#2c4034", accent: "#ff5ca8", light: "#7dff4a" },
    ambientColor: "#8aaa9a", ambientIntensity: 0.64,
    fog: { mode: "drifting-bands", color: "#3a5a48", opacity: 0.2, speed: 0.04, scale: 2.2 },
    grading: [{ type: "color-tint", color: "#7ac89a", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "film-grain", strength: 0.2 }, { type: "light-bloom", strength: 0.35, blur: 1.6 }, { type: "vignette", strength: 0.4 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["corridor", "organic", "layered"], densityClass: "high",
    themeStatement: "貨物コンテナを積み上げて作られたスラム。三マス幅の曲がりくねった路地、洗濯物の中庭と夜の屋台の中庭を抜けた先、広場の奥にコンテナの山（ザ・スタック）がそびえ、桃色のネオンの看板と違法のラーメン屋がその麓にある。光は乏しく、毒々しい緑と琥珀色だけが路地を照らす。",
    primaryLandmark: { description: "マップ中央に積み上がったコンテナの山（ザ・スタック。段状の輪郭、桃色のネオンの縦看板、ケーブルラックの梯子、麓の違法ラーメン屋の庇）", cells: [[15, 11], [36, 26]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "路地の南端（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "スタックの麓の前庭" },
      exit: { ...exit, passableRequired: true, note: "スタックの裏の裏路地" },
      exits: [],
      secondaryLandmarks: [{ id: "laundryYard", ...laundry, note: "洗濯物の中庭" }, { id: "stallCourt", ...stall, note: "夜の屋台の中庭" }, { id: "westLane", ...west, note: "スタックの西の路地" }, { id: "eastLane", ...east, note: "スタックの東の路地" }, { id: "westNook", ...nookW, note: "西の袋小路の窪み" }],
      activityZones: [{ id: "frontCourt", ...front }],
      quietZones: [{ id: "backAlley", ...back }]
    },
    requiredConnections: [["entry", "frontCourt"], ["frontCourt", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "laundryYard"], ["primaryLandmarkAccess", "stallCourt"], ["westLane", "westNook"], ["primaryLandmarkAccess", "eastLane"], ["primaryLandmarkAccess", "westLane"]],
    protectedRoutes: [
      protectedRoute(c, { id: "alley-to-stack", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toFront, purpose: "南端の路地からスタックの麓の前庭へ", narrowIntent: "路地は二〜三マス幅の曲がりくねった道として意図" }),
      protectedRoute(c, { id: "stack-to-back", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toBack, purpose: "前庭から西の路地を回ってスタックの裏へ", narrowIntent: "路地は二〜三マス幅として意図" }),
      protectedRoute(c, { id: "to-laundry", from: "entry", to: "laundryYard", waypoints: routes.toLaundry, purpose: "洗濯物の中庭へ", narrowIntent: "路地は二〜三マス幅として意図" }),
      protectedRoute(c, { id: "to-stalls", from: "primaryLandmarkAccess", to: "stallCourt", waypoints: routes.toStall, purpose: "夜の屋台の中庭へ", narrowIntent: "路地は二〜三マス幅として意図" }),
      protectedRoute(c, { id: "to-west", from: "primaryLandmarkAccess", to: "westLane", waypoints: routes.toWest, purpose: "スタックの西の路地へ", narrowIntent: "路地は二〜三マス幅として意図" }),
      protectedRoute(c, { id: "to-east", from: "primaryLandmarkAccess", to: "eastLane", waypoints: routes.toEast, purpose: "スタックの東の路地へ", narrowIntent: "路地は二〜三マス幅として意図" }),
      protectedRoute(c, { id: "to-west-nook", from: "westLane", to: "westNook", waypoints: routes.toNook, purpose: "西の袋小路の窪みへ", narrowIntent: "袋小路は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm21-03"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function slumAlleySource() {
  const { c, scene, review, entry } = designSlumAlley();
  return toSource(c, {
    canonicalId: "FM21-03", id: "fm21-03", name: "スラム路地",
    description: "コンテナを積み上げたスラム。曲がりくねった路地、洗濯物と屋台の中庭、桃色の看板を掲げたコンテナの山。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "slum", "alley", "containers"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
