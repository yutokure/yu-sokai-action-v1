// FM21-10 雨のネオン街 — after midnight, in the rain, with nowhere to be.
//
// The calmest map of the pack and the only one that is mostly shadow. A narrow wet street winds from
// the south past shuttered shops and a lone ramen cart, over an arched canal bridge, and on through an
// avenue of small torii to a stone plaza — and there, at its far end, the Primary Landmark stands
// across the width of the sky: a giant neon torii, red pillars and a pink-and-red double beam,
// framing a violet portal of light, its glow doubled in the puddles at its feet. Rain is not an
// effect here but a material: dark asphalt with pools of reflected neon, ripples on every puddle,
// a drifting mist. Colour is rationed to pink, blue and one warm lamp. Organic + Reveal + Landmark
// Chain; low density, a lot of empty street, built for walking slowly.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, curve, tint, tower, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 52;

export function designRainStreet() {
  const c = new Canvas({ width: W, height: H, seed: 2110 });
  const K = cyberKit(c);
  const T = palette(K);

  // ================================================================ terrain
  c.fillAll(T.roof);
  c.rect(1, 1, W - 2, H - 2, T.roof);
  const carve = (points, radius, floor, seed) => c.stroke(curve(points, 12), radius, floor, { jitter: 0.2, seed });
  // ---- the street: a winding road with a sidewalk strip each side
  const street = [[36, 49], [36, 42], [31, 37], [23, 34], [22, 30], [22, 22], [26, 17], [34, 13]];
  carve(street, 4.4, T.walkDark, 1);
  carve(street, 3.0, T.roadDeep, 2);                                                     // dry asphalt is the darkest thing on the street
  // ---- cross lanes and nooks
  carve([[31, 37], [40, 36], [52, 33], [58, 33]], 2.4, T.walkDark, 3);                  // east lane to the capsule hotel
  carve([[23, 34], [14, 36], [8, 38]], 2.4, T.walkDark, 4);                              // west lane to the ramen cart
  carve([[26, 17], [18, 15], [12, 14]], 2.2, T.walkDark, 5);                             // west nook to the shutters
  carve([[34, 13], [46, 15], [56, 18]], 2.4, T.walkDark, 6);                             // east lane out of the plaza
  c.ellipse(8, 38, 4.2, 3.2, T.walkDark); c.ellipse(58, 33, 4.6, 3.6, T.walkDark); c.ellipse(12, 14, 3.6, 3, T.walkDark); c.ellipse(56, 18, 3.6, 3, T.walkDark);
  // ---- the canal (E-W, three cells wide) and its arched bridge
  c.rect(2, 26, W - 3, 28, T.canal);
  c.paint((x, y) => y >= 26 && y <= 28 && c.noise(x, y, 4, 2) > 0.66, T.canalLight);
  c.rect(2, 25, W - 3, 25, T.walkDark); c.rect(2, 29, W - 3, 29, T.walkDark);              // the quays
  for (let x = 19; x <= 25; x++) for (let y = 25; y <= 29; y++) c.set(x, y, T.metalCyan);
  for (const x of [19, 25]) for (let y = 26; y <= 28; y++) c.set(x, y, K.cw("neon-barrier", "cyan"));
  for (let y = 25; y <= 29; y++) { c.set(20, y, T.metalDark); c.set(24, y, T.metalDark); }
  // ---- the plaza and the shrine yard
  c.rect(20, 10, 52, 17, T.walkDark);
  c.paint((x, y) => y >= 10 && y <= 17 && x >= 20 && x <= 52 && (x + y) % 5 === 0, T.walk);
  c.rect(26, 11, 46, 16, T.walk);
  c.paint((x, y) => y >= 11 && y <= 16 && x >= 26 && x <= 46 && c.noise(x, y, 3, 2) > 0.6, T.walkDark);
  // the approach: a line of stone slabs up the middle of the plaza
  for (let y = 10; y <= 17; y++) c.set(36, y, T.walkLight);
  // ---- the torii: pillars, a double beam and a portal between, seen from the front
  const torii = () => {
    for (let x = 27; x <= 45; x++) { c.set(x, 2, T.neonRed); c.set(x, 3, T.neonRed); }
    for (let x = 29; x <= 43; x++) c.set(x, 4, T.neonPink);
    for (let x = 32; x <= 40; x++) c.set(x, 4, K.cw("hologram-partition", "violet"));
    for (let x = 29; x <= 43; x++) c.set(x, 5, T.neonRed);
    for (const [x0, x1] of [[30, 31], [41, 42]]) for (let y = 4; y <= 9; y++) for (let x = x0; x <= x1; x++) c.set(x, y, y === 5 ? T.neonRed : T[x === x0 ? "neonRed" : "neonPink"]);
    for (let y = 2; y <= 3; y++) { c.set(26, y, T.neonRed); c.set(46, y, T.neonRed); }
    c.set(26, 1, T.neonRed); c.set(46, 1, T.neonRed);
    // the passage under the gate: a lit floor leading to the portal
    for (let y = 6; y <= 9; y++) for (let x = 32; x <= 40; x++) c.set(x, y, K.cf("portal-matrix", "violet"));
    for (let y = 6; y <= 9; y++) c.set(36, y, K.cf("data-stream", "magenta"));
  };
  c.rect(22, 2, 50, 9, T.faceDark);
  torii();
  // the shrine wall either side of the gate: a low dark wall with lit lantern slits
  for (let x = 22; x <= 50; x++) if (x < 26 || x > 46) { for (let y = 6; y <= 9; y++) c.set(x, y, T[y === 6 ? "faceLight" : "faceDark"]); }
  for (const x of [23, 25, 47, 49]) { c.set(x, 7, T.winWarm); c.set(x, 8, T.winWarm); }
  // ---- buildings: low shuttered shops and a capsule hotel; far fewer than the other cities
  const shop = (x0, y0, x1, y1, seed, colour = "neonMag") => {
    tower(c, T, { x0, y0, x1, y1, face: 3, seed, lit: 0.25, windows: ["winCyan", "winMag", "winDim"], roof: ["roof", "roofB"], wall: "face" });
    for (let x = x0 + 1; x <= x1 - 1; x++) c.set(x, y1, K.cw("neon-barrier", colour === "neonMag" ? "magenta" : "cyan"));
  };
  shop(4, 32, 12, 34, 111); shop(4, 39, 13, 44, 112, "neonCyan"); shop(5, 18, 11, 22, 113); shop(14, 18, 19, 22, 114, "neonCyan");
  shop(44, 30, 53, 32, 115); shop(60, 28, 67, 33, 116, "neonCyan"); shop(40, 38, 52, 46, 117); shop(56, 38, 67, 44, 118, "neonCyan"); shop(26, 41, 31, 47, 119, "neonCyan");
  shop(52, 19, 66, 24, 120);
  // the capsule hotel (east lane): a lit stack of cells with one tall blade sign
  for (let y = 33; y <= 37; y++) for (let x = 55; x <= 62; x++) if (c.isWall(c.get(x, y) || "")) c.set(x, y, (x + y) % 2 ? T.winCyan : T.faceDark);
  // blade signs over the street, one pink and one blue, each a vertical strip of neon
  for (let y = 36; y <= 44; y++) { c.set(29, y, T.neonPink); }
  for (let y = 38; y <= 46; y++) { c.set(43, y, T.neonCyan); }
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: 36, y: 48 };
  const cart = near(c, 9, 38), bridge = near(c, 22, 27), alley = near(c, 24, 20), access = near(c, 36, 12), hotel = near(c, 58, 33), nook = near(c, 12, 14), eastExit = near(c, 56, 18), gate = near(c, 36, 8);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [bridge.x, bridge.y], { wide: 3 }),
    toPlaza: routeBetween(c, [bridge.x, bridge.y], [access.x, access.y], { wide: 3 }),
    toGate: routeBetween(c, [access.x, access.y], [gate.x, gate.y], { wide: 3 }),
    toCart: routeBetween(c, [entry.x, entry.y], [cart.x, cart.y], { wide: 2 }),
    toHotel: routeBetween(c, [entry.x, entry.y], [hotel.x, hotel.y], { wide: 2 }),
    toNook: routeBetween(c, [bridge.x, bridge.y], [nook.x, nook.y], { wide: 2 }),
    toEast: routeBetween(c, [access.x, access.y], [eastExit.x, eastExit.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, cart, bridge, alley, access, hotel, nook, eastExit, gate].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // the street: an avenue of small torii north of the bridge, vending machines glowing in the rain
  for (let y = 18; y <= 24; y += 2) placeAll(c, [[o("torii"), 20, y], [o("torii"), 24, y]]);
  for (let y = 12; y <= 16; y += 2) placeAll(c, [[o("stone-lantern"), 30, y], [o("stone-lantern"), 42, y]]);
  placeAll(c, [[o("altar"), 33, 12], [o("altar"), 39, 12], [o("stone-lantern"), 28, 14], [o("stone-lantern"), 44, 14], [o("guardian-statue"), 31, 10], [o("guardian-statue"), 41, 10], [o("data-pillar", "magenta"), 33, 9], [o("data-pillar", "magenta"), 39, 9]]);
  placeAll(c, [[o("vending-machine", "cyan"), 33, 44], [o("vending-machine", "magenta"), 39, 41], [o("vending-machine", "amber"), 31, 39], [o("bus-shelter"), 38, 45], [o("dumpster"), 33, 47]]);
  // the ramen cart: a cart, a stool and a bright kiosk at the end of the west lane
  placeAll(c, [[o("handcart"), 8, 38], [o("street-kiosk"), 6, 36], [o("chair"), 9, 40], [o("chair"), 11, 40], [o("barrel-stack"), 5, 40]]);
  // the capsule hotel and the east lane
  placeAll(c, [[o("vending-machine", "magenta"), 55, 34], [o("park-bench"), 58, 35], [o("dumpster"), 61, 35], [o("signal-tower", "cyan"), 60, 31]]);
  // the canal: a boat? bollards and a lone lamp on the quay
  // (the quays are one cell wide: nothing blocking stands on them)
  // the shutters nook and the east exit
  placeAll(c, [[o("scrap-heap"), 11, 13], [o("dumpster"), 13, 15], [o("traffic-barrier"), 54, 17], [o("traffic-barrier"), 58, 19]]);
  const drows = [];
  // rain: the puddles are built (and their ripples placed) just before the decorations are laid, see below
  // reflected neon: warm and cold pools under every sign (floor tints already set below), plus litter and signs
  for (const [x, y] of [[36, 45], [37, 40], [34, 34], [29, 31], [24, 23], [27, 19]]) drows.push([D("oil-stain"), x, y]);
  for (const [x, y] of [[31, 37], [40, 40], [34, 43], [38, 38]]) drows.push([D("newspaper"), x, y]);
  for (const [x, y] of [[9, 37], [7, 38], [10, 38]]) drows.push([D("steam-puff"), x, y], [D("food-basket"), x + 1, y + 1]);
  for (const x of [28, 29, 43, 44]) drows.push([D("hanging-lantern"), x, 13]);
  for (let y = 18; y <= 24; y += 2) drows.push([D("prayer-paper"), 22, y], [D("offering-tray"), 22, y + 1]);
  for (const [x, y] of [[36, 17], [36, 14], [36, 11]]) drows.push([D("neon-arrow", "glowMag", { orientation: 270 }), x - 1, y], [D("neon-arrow", "glowMag", { orientation: 270 }), x + 1, y]);
  for (const [x, y] of [[33, 15], [39, 15], [36, 13]]) drows.push([D("incense-burner"), x, y]);
  for (let y = 47; y >= 40; y -= 3) drows.push([D("road-marking"), 36, y]);
  for (const [x, y] of [[36, 7], [34, 8], [38, 8]]) drows.push([D("scan-marker"), x, y]);
  drows.push([D("security-camera"), 31, 36], [D("street-lamp"), 29, 40], [D("street-lamp"), 43, 42], [D("poster"), 28, 33], [D("graffiti"), 14, 30], [D("poster"), 12, 36]);
  // ---- rain as a material: wet, reflective puddles on the street the player actually walks, tinted by the neon above them,
  // each carrying ripples. Dry asphalt is near black; a puddle is a pale, saturated patch with a drawn edge, so it reads at
  // natural zoom. Sky puddles are blue-grey, neon puddles are pink / cyan / violet / amber, in elongated streaks that run
  // away from their light the way a reflection does.
  const skyPuddle = K.sf("puddleSky", "surface-shallow-water", tint("#5a80c0", 1, 1));
  const violetPuddle = K.sf("puddleViolet", "surface-shallow-water", tint("#8a4ad0", 1.1, 1));
  const wetCells = new Map();
  const puddle = (cx, cy, rx, ry, token, ripple) => {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      if (!c.isFloorAt(x, y)) continue;
      const edge = 1 + (c.noise(x, y, 2, 1) - 0.5) * 0.35;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > edge) continue;
      c.set(x, y, token);
      wetCells.set(`${x},${y}`, ripple);
    }
  };
  // sky puddles along the street, from the spawn north to the bridge and on to the plaza
  const sample = curve(street, 3);
  sample.forEach(([x, y], index) => {
    if (index % 4 !== 1 || y < 11) return;
    const side = hash2(index, 7, 131) < 0.5 ? -1 : 1;
    puddle(x + side * (0.8 + hash2(index, 8, 131) * 1.4), y, 1.5 + hash2(index, 9, 131) * 1.6, 0.8 + hash2(index, 10, 131) * 0.7, skyPuddle, "glowCyan");
  });
  // neon reflections: long vertical streaks beside the blade signs, a violet pool in front of the portal, a warm one at the cart
  puddle(32, 41, 1.5, 4.6, T.puddleMag, "glowMag"); puddle(31, 46, 1.4, 2.2, T.puddleMag, "glowMag");
  puddle(41, 43, 1.5, 4.8, T.puddleCyan, "glowCyan"); puddle(42, 47, 1.2, 2, T.puddleCyan, "glowCyan");
  puddle(34, 12.5, 2.4, 1.5, violetPuddle, "glowMag"); puddle(38.5, 13.5, 2.6, 1.4, violetPuddle, "glowMag"); puddle(36, 15.2, 4.2, 1.1, T.puddleMag, "glowMag");
  puddle(30, 15.5, 2.2, 1.2, skyPuddle, "glowCyan"); puddle(42.5, 15.8, 2.2, 1.1, skyPuddle, "glowCyan");
  puddle(8, 38.5, 3, 1.6, T.puddleAmber, "glowMag"); puddle(13, 36.5, 1.8, 1, skyPuddle, "glowCyan");
  puddle(22.5, 31.5, 1.8, 1.2, skyPuddle, "glowCyan"); puddle(23.5, 33.2, 1.4, 0.9, T.puddleCyan, "glowCyan"); puddle(23, 22, 1.1, 2.2, T.puddleMag, "glowMag");
  puddle(48, 33, 2.6, 1.1, skyPuddle, "glowCyan"); puddle(57, 33.5, 2, 1.1, T.puddleCyan, "glowCyan");
  puddle(50, 15, 2.6, 1.1, skyPuddle, "glowCyan"); puddle(16, 15.2, 2, 1, skyPuddle, "glowCyan");
  // ripples on the wet cells: dense enough that every screen of the street shows several, never on two neighbouring cells
  const rippled = new Set();
  for (const [key, glow] of wetCells) {
    const [x, y] = key.split(",").map(Number);
    if (hash2(x, y, 141) > 0.3 || rippled.has(`${x - 1},${y}`) || rippled.has(`${x},${y - 1}`) || rippled.has(`${x - 1},${y - 1}`) || rippled.has(`${x + 1},${y - 1}`)) continue;
    rippled.add(key);
    drows.push([D("latency-ripple", glow), x, y]);
  }
  c.ensureConnected(() => T.roof);
  placeDecos(c, drows);

  // ---- lights: pink and blue, one warm lamp, the portal's violet
  c.light(36.5, 5, 14, "#ff2fb4", 0.7); c.light(36.5, 7.5, 9, "#9a5cff", 0.9); c.light(36.5, 12, 11, "#ff5ca8", 0.45);
  for (const [x, y] of [[28, 14], [44, 14], [30, 12], [42, 12]]) c.light(x + 0.5, y + 0.5, 4.2, "#ffb86a", 0.55, { flicker: 0.05 });
  for (let y = 18; y <= 24; y += 2) { c.light(20.5, y + 0.5, 3.2, "#ff5ca8", 0.45); c.light(24.5, y + 0.5, 3.2, "#50d8ff", 0.45); }
  c.light(29.5, 40, 8, "#ff2fb4", 0.8); c.light(43.5, 42, 8, "#1ee6ff", 0.8);
  c.light(33.5, 44.5, 5, "#1ee6ff", 0.7); c.light(39.5, 41.5, 5, "#ff2fb4", 0.7); c.light(31.5, 39.5, 5, "#ffb02e", 0.7);
  c.light(8.5, 38.5, 7, "#ffb02e", 0.85, { flicker: 0.06 }); c.light(6.5, 36.5, 4, "#ff3a4a", 0.7);
  c.light(22.5, 27, 7, "#50d8ff", 0.7); c.light(59, 33, 7, "#50d8ff", 0.6); c.light(55.5, 34.5, 4, "#ff2fb4", 0.7);
  for (let x = 6; x <= 12; x += 3) c.light(x + 0.5, 34, 4, "#ff2fb4", 0.5); for (let x = 6; x <= 11; x += 5) c.light(x + 0.5, 42, 4, "#1ee6ff", 0.5);
  for (const [x, y, color] of [[32, 41, "#ff2fb4"], [41, 43, "#1ee6ff"], [36, 13.5, "#9a5cff"], [36, 46, "#6a9cff"], [23, 32, "#50d8ff"]]) c.light(x + 0.5, y + 0.5, 3.4, color, 0.4);
  c.light(12.5, 14.5, 5, "#ff2fb4", 0.5); c.light(56.5, 18.5, 5, "#1ee6ff", 0.5);
  debugDump(c, "fm21-10");

  const scene = makeScene({
    id: "fm21-10-atmosphere", name: "雨のネオン街 — 濡れた夜",
    description: "A wet back street at night: dark asphalt, neon pooled in the puddles, ripples everywhere, a drifting mist and a giant neon torii glowing at the end of the street.",
    palette: { ...BASE_PALETTE, base: "#0c1226", secondary: "#18284a", accent: "#ff5ca8", light: "#50d8ff" },
    ambientColor: "#6a7ab8", ambientIntensity: 0.5,
    fog: { mode: "drifting-bands", color: "#3a4a8a", opacity: 0.14, speed: 0.06, scale: 2.6 },
    grading: [{ type: "color-tint", color: "#6a8aff", strength: 0.1 }, { type: "desaturation", strength: 0.06 }, { type: "contrast", strength: 0.14 }, { type: "film-grain", strength: 0.18 }, { type: "light-bloom", strength: 0.5, blur: 1.9 }, { type: "vignette", strength: 0.38 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["organic", "reveal", "landmark-chain"], densityClass: "low",
    themeStatement: "雨に濡れた夜の裏通り。曲がりくねった濡れた道をシャッターの店と屋台のラーメンの脇、アーチ状の運河の橋、小さな鳥居の並木を抜けて進むと、石の広場の奥に巨大なネオンの鳥居が現れる。赤い柱と桃色・赤の二重の梁が紫色の門の光を囲み、足元の水たまりに映る。色は桃色・青・ひとつの暖色に絞り、波紋が水たまりを覆う。",
    primaryLandmark: { description: "広場の北端の巨大なネオンの鳥居（赤い二本の柱、赤と桃色の二重の梁、紫のホログラムの門、足元の水たまりへの映り込み）", cells: [[26, 1], [46, 9]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の通りの入口（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "広場の石畳、鳥居の正面" },
      exit: { ...gate, passableRequired: true, note: "鳥居の下、門の光の足元" },
      exits: [],
      secondaryLandmarks: [{ id: "canalBridge", ...bridge, note: "運河のアーチ橋" }, { id: "ramenCart", ...cart, note: "西の路地の屋台のラーメン" }, { id: "capsuleHotel", ...hotel, note: "東の路地のカプセルホテル" }, { id: "toriiAvenue", ...alley, note: "小さな鳥居の並木" }, { id: "shutterNook", ...nook, note: "シャッターの店の窪み" }, { id: "eastExit", ...eastExit, note: "広場の東の出口の路地" }],
      activityZones: [{ id: "street", ...near(c, 36, 44) }],
      quietZones: [{ id: "shrineYard", ...near(c, 28, 16) }]
    },
    requiredConnections: [["entry", "canalBridge"], ["canalBridge", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "ramenCart"], ["entry", "capsuleHotel"], ["canalBridge", "shutterNook"], ["primaryLandmarkAccess", "eastExit"], ["canalBridge", "toriiAvenue"]],
    protectedRoutes: [
      protectedRoute(c, { id: "street-to-bridge", from: "entry", to: "canalBridge", waypoints: routes.toBridge, purpose: "通りを北へ、運河の橋まで" }),
      protectedRoute(c, { id: "bridge-to-plaza", from: "canalBridge", to: "primaryLandmarkAccess", waypoints: routes.toPlaza, purpose: "橋を渡り鳥居の並木を抜けて広場へ" }),
      protectedRoute(c, { id: "plaza-to-gate", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toGate, purpose: "広場から鳥居の下の門の光へ" }),
      protectedRoute(c, { id: "to-ramen-cart", from: "entry", to: "ramenCart", waypoints: routes.toCart, purpose: "西の路地の屋台へ", narrowIntent: "路地は細い道として意図" }),
      protectedRoute(c, { id: "to-capsule-hotel", from: "entry", to: "capsuleHotel", waypoints: routes.toHotel, purpose: "東の路地のカプセルホテルへ", narrowIntent: "路地は細い道として意図" }),
      protectedRoute(c, { id: "to-shutter-nook", from: "canalBridge", to: "shutterNook", waypoints: routes.toNook, purpose: "橋の先の西の窪みへ", narrowIntent: "路地は細い道として意図" }),
      protectedRoute(c, { id: "to-east-exit", from: "primaryLandmarkAccess", to: "eastExit", waypoints: routes.toEast, purpose: "広場から東の路地へ", narrowIntent: "路地は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm21-10"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes: { ...routes, alley } };
}

export function rainStreetSource() {
  const { c, scene, review, entry } = designRainStreet();
  return toSource(c, {
    canonicalId: "FM21-10", id: "fm21-10", name: "雨のネオン街",
    description: "雨に濡れた夜の裏通り。水たまりに映るネオン、運河の橋、小さな鳥居の並木、広場の奥の巨大なネオンの鳥居。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "rain", "neon", "torii"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
