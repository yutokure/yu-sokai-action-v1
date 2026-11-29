// FM21-07 広告だらけの駅前 — every surface is trying to sell you something.
//
// The terminus of the city's rail lines. The player comes up a subway stair at the south end of a
// plaza whose two sides are canyons of advertising — vertical display walls stacked in every
// glitching, scrolling colour the pack owns — around a bus loop with a hologram pillar on its
// island and free-standing ad towers marching down the axis. Across the middle of the map runs
// an elevated railway: a white train sits on the viaduct, and the road passes beneath it through a
// dark underpass of piers and neon. Beyond lies the station forecourt and, filling the north end,
// the Primary Landmark: the station itself — a white-lit arch under a ring clock, ad strips on its
// wings and a code-rain marquee. Axis + Hub + Layered; the map with the most light of the pack
// outside the club, and the one that talks the loudest.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tower, screen, ADS, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 90, H = 64;
const CX = 45;

export function designStationPlaza() {
  const c = new Canvas({ width: W, height: H, seed: 2107 });
  const K = cyberKit(c);
  const T = palette(K);

  // ================================================================ terrain
  c.fillAll(T.roof);
  const glow = { neonMag: "#ff2fb4", neonCyan: "#1ee6ff", neonAmber: "#ffb02e", neonGreen: "#7dff4a", neonViolet: "#9a5cff", neonRed: "#ff3a4a", neonPink: "#ff8ad0", neonWhite: "#e8f4ff" };
  // ---- south plaza (floor first, then the structures around it)
  c.rect(2, 28, W - 3, 60, T.walkDark);
  c.paint((x, y) => y >= 28 && y <= 60 && c.noise(x, y, 5, 2) > 0.64, T.walk);
  c.paint((x, y) => y >= 28 && y <= 60 && c.noise(x + 19, y, 4, 2) > 0.76, T.walkLight);
  // the bus loop: a road ring around a pale island
  const loop = (x, y, rx, ry) => ((x + 0.5 - (CX + 0.5)) / rx) ** 2 + ((y + 0.5 - 45.5) / ry) ** 2;
  c.paint((x, y) => loop(x, y, 20, 10.5) <= 1, T.road);
  c.paint((x, y) => loop(x, y, 20, 10.5) <= 1 && loop(x, y, 19, 9.8) > 1, T.roadMark);
  c.paint((x, y) => loop(x, y, 12, 5.6) <= 1, T.walkLight);
  c.paint((x, y) => loop(x, y, 9, 4) <= 1, K.cf("neon-grid", "magenta"));
  c.paint((x, y) => loop(x, y, 5.2, 2.2) <= 1, K.cf("hologram-floor", "cyan"));
  // the axis: a broad crossing of pale slabs from the stair to the underpass
  c.rect(CX - 5, 28, CX + 5, 60, T.walkLight);
  c.paint((x, y) => x >= CX - 5 && x <= CX + 5 && y >= 28 && y <= 60 && loop(x, y, 20, 10.5) <= 1 && loop(x, y, 12, 5.6) > 1, T.road);
  for (let y = 29; y <= 59; y += 2) { c.set(CX - 5, y, T.roadMark); c.set(CX + 5, y, T.roadMark); }
  // ---- the subway stair at the south end
  c.rect(CX - 4, 58, CX + 4, 60, T.metalDark);
  for (let y = 58; y <= 60; y++) { c.set(CX - 5, y, K.cw("neon-barrier", "cyan")); c.set(CX + 5, y, K.cw("neon-barrier", "cyan")); }
  for (let x = CX - 4; x <= CX + 4; x++) c.set(x, 61, T[x % 2 ? "neonMag" : "neonCyan"]);
  // ---- the canyon of screens on both sides of the plaza: vertical display walls, stacked
  const canyon = (x0, x1) => {
    let i = 0;
    for (let y = 29; y <= 57; y += 7) {
      const [asset, scheme, frame] = ADS[(i++ + (x0 > 40 ? 3 : 0)) % ADS.length];
      screen(c, K, T, { x0, y0: y, x1, y1: Math.min(y + 5, 58), asset, scheme, frame });
    }
  };
  // the building blocks behind the screens: three towers a side, split by two side alleys
  for (const [x0, x1] of [[2, 20], [70, 87]]) {
    for (const [y0, y1, face, seed] of [[29, 37, 4, 71], [42, 49, 4, 72], [54, 59, 3, 73]]) tower(c, T, { x0, y0, x1, y1, face, seed: seed + x0, lit: 0.6, windows: ["winAmber", "winWarm", "winCyan", "winMag"] });
  }
  for (const y of [38, 39, 40, 41, 50, 51, 52, 53]) for (let x = 2; x <= 20; x++) { c.set(x, y, T.walkDark); c.set(x + 68, y, T.walkDark); }
  c.rect(21, 29, 23, 58, T.walkDark); c.rect(67, 29, 69, 58, T.walkDark);           // the pavement in front of the screens
  canyon(21, 23); canyon(67, 69);
  // ---- free-standing ad towers marching down the axis (3 wide, 7 tall)
  const tower3 = (x, y, idx) => { const [asset, scheme, frame] = ADS[idx % ADS.length]; screen(c, K, T, { x0: x, y0: y, x1: x + 2, y1: y + 6, asset, scheme, frame }); };
  tower3(32, 31, 0); tower3(55, 31, 1); tower3(28, 52, 4); tower3(59, 52, 5);
  // ---- the viaduct: an elevated railway with a white train, and the dark underpass
  c.rect(2, 22, W - 3, 27, T.faceDark);
  for (let x = 2; x <= W - 3; x++) { c.set(x, 22, T.faceSteel); c.set(x, 26, T.faceDark); }
  const car = (x0, x1, colorBand) => {
    for (let x = x0; x <= x1; x++) {
      c.set(x, 23, T.faceGrey); c.set(x, 24, (x - x0) % 2 === 1 && x < x1 && x > x0 ? T.winCyan : T.faceWhite); c.set(x, 25, T[colorBand]);
    }
  };
  let band = 0;
  const bands = ["neonCyan", "neonMag", "neonAmber"];
  for (let x = 3; x + 13 <= 34; x += 15) car(x, x + 13, bands[band++ % 3]);
  for (let x = 56; x + 13 <= W - 4; x += 15) car(x, x + 13, bands[band++ % 3]);
  // underpass openings: the main one beneath the axis (three lanes between two piers) and two side tunnels
  const tunnel = (x0, x1) => { for (let y = 22; y <= 27; y++) for (let x = x0; x <= x1; x++) c.set(x, y, T.metalDark); };
  tunnel(36, 54); tunnel(12, 16); tunnel(74, 78);
  for (const [x0, x1] of [[41, 42], [48, 49]]) for (let y = 22; y <= 27; y++) for (let x = x0; x <= x1; x++) c.set(x, y, y === 24 || y === 25 ? T[x === x0 ? "neonCyan" : "neonMag"] : T.faceSteel);
  for (const x of [36, 54]) for (let y = 22; y <= 27; y++) c.set(x, y, T.faceSteel);
  for (let x = 37; x <= 53; x++) c.set(x, 27, K.cf("cable-tray", "dark"));
  c.paint((x, y) => y >= 22 && y <= 27 && c.isFloorAt(x, y) && (x + y) % 4 === 0, K.cf("cable-tray", "dark"));
  // ---- the north forecourt
  c.rect(4, 14, W - 5, 21, T.walkLight);
  c.paint((x, y) => y >= 14 && y <= 21 && c.noise(x, y, 4, 2) > 0.7, T.walk);
  c.rect(6, 15, 30, 20, T.roadDeep); c.rect(60, 15, 84, 20, T.roadDeep);            // the taxi ranks and the bus bays
  for (let x = 7; x <= 29; x += 3) { c.set(x, 17, T.roadMarkY); c.set(x + 60 - 0, 17, T.roadMarkY); }
  c.paint((x, y) => Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - 18) <= 3.8, K.cf("neon-grid", "cyan"));
  c.paint((x, y) => Math.hypot(x + 0.5 - (CX + 0.5), y + 0.5 - 18) <= 2, K.cf("hologram-floor", "white"));
  // ---- the station: the Primary Landmark
  c.rect(14, 2, 75, 13, T.faceDark);
  tower(c, T, { x0: 14, y0: 4, x1: 36, y1: 13, face: 6, seed: 81, lit: 0.8, windows: ["winWhite", "winCyan", "winAmber"], wall: "faceGrey", roof: ["roof", "roofB"] });
  tower(c, T, { x0: 54, y0: 4, x1: 75, y1: 13, face: 6, seed: 82, lit: 0.8, windows: ["winWhite", "winCyan", "winAmber"], wall: "faceGrey", roof: ["roof", "roofB"] });
  c.rect(37, 2, 53, 13, T.faceGrey);
  for (let x = 14; x <= 75; x++) c.set(x, 2, T[x % 2 ? "neonViolet" : "neonMag"]);
  // the ring clock under the roof line
  const clockC = [CX + 0.5, 7];
  c.paint((x, y) => y >= 3 && y <= 11 && Math.hypot(x + 0.5 - clockC[0], (y + 0.5 - clockC[1]) * 1.0) <= 4.7, T.neonWhite);
  c.paint((x, y) => y >= 3 && y <= 11 && Math.hypot(x + 0.5 - clockC[0], (y + 0.5 - clockC[1]) * 1.0) <= 3.7, T.faceDark);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.set(Math.round(CX + Math.cos(a) * 3), Math.round(7 + Math.sin(a) * 3), T.neonCyan); }
  for (let y = 4; y <= 7; y++) c.set(CX, y, T.neonAmber);                       // minute hand
  for (let x = CX; x <= CX + 2; x++) c.set(x, 7, T.neonRed);                    // hour hand
  c.set(CX, 7, T.neonWhite);
  // the entrance arch: a white-lit opening under the marquee
  c.rect(CX - 3, 12, CX + 3, 13, K.cf("laboratory-tile", "white"));
  for (const x of [CX - 4, CX + 4]) for (let y = 11; y <= 13; y++) c.set(x, y, T.neonWhite);
  for (let x = 38; x <= 52; x++) { c.set(x, 11, T[x % 2 ? "neonAmber" : "neonWhite"]); }
  c.set(CX - 3, 11, T.neonWhite); c.set(CX + 3, 11, T.neonWhite);
  // ad strips on the wings
  [[16, 24, 0], [26, 34, 2], [56, 64, 1], [66, 74, 7]].forEach(([x0, x1, i]) => { const [asset, scheme, frame] = ADS[i]; screen(c, K, T, { x0, y0: 5, x1, y1: 8, asset, scheme, frame }); });
  for (const [x0, x1] of [[16, 24], [26, 34], [56, 64], [66, 74]]) for (let x = x0; x <= x1; x++) c.set(x, 10, T[x % 2 ? "neonCyan" : "neonMag"]);
  // the marquee: a code-rain screen over the arch
  screen(c, K, T, { x0: 38, y0: 3, x1: 52, y1: 5, asset: "code-rain-wall", scheme: "green", frame: "neonGreen" });
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: CX, y: 59 };
  const underpass = near(c, CX, 24), island = near(c, CX, 45), access = near(c, CX, 15), arch = near(c, CX, 13), taxi = near(c, 18, 18), busBay = near(c, 72, 18);
  const westTunnel = near(c, 14, 25), screens = near(c, 25, 45);
  const routes = {
    toIsland: routeBetween(c, [entry.x, entry.y], [island.x, island.y], { wide: 4 }),
    toUnderpass: routeBetween(c, [island.x, island.y], [underpass.x, underpass.y], { wide: 4 }),
    toStation: routeBetween(c, [underpass.x, underpass.y], [access.x, access.y], { wide: 4 }),
    toArch: routeBetween(c, [access.x, access.y], [arch.x, arch.y], { wide: 3 }),
    toTaxi: routeBetween(c, [access.x, access.y], [taxi.x, taxi.y], { wide: 3 }),
    toBus: routeBetween(c, [access.x, access.y], [busBay.x, busBay.y], { wide: 3 }),
    toScreens: routeBetween(c, [island.x, island.y], [screens.x, screens.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, underpass, island, access, arch, taxi, busBay, westTunnel, screens].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // the loop island: a hologram pillar, pillars on the rim and bus shelters round the road
  placeAll(c, [[o("hologram-obelisk", "magenta"), CX, 45], [o("hologram-obelisk", "cyan"), CX - 6, 45], [o("hologram-obelisk", "cyan"), CX + 6, 45], [o("neon-block", "magenta"), CX - 3, 43], [o("neon-block", "magenta"), CX + 3, 43], [o("neon-block", "cyan"), CX - 3, 47], [o("neon-block", "cyan"), CX + 3, 47]]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.22; const x = Math.round(CX + 0.5 + Math.cos(a) * 18.2), y = Math.round(45.5 + Math.sin(a) * 8.6); placeAll(c, [[o(i % 3 === 0 ? "bus-shelter" : i % 3 === 1 ? "vending-machine" : "data-pillar", i % 2 ? "cyan" : "magenta"), x, y]]); }
  // the plaza edges: kiosks and carts in front of the screen canyons, signal masts at the corners
  for (const y of [32, 36, 44, 48, 56]) placeAll(c, [[o("street-kiosk"), 25, y], [o("street-kiosk"), 63, y + 1], [o("handcart"), 27, y + 2], [o("data-pillar", "amber"), 24, y + 1], [o("data-pillar", "green"), 65, y + 2]]);
  for (const [x, y] of [[8, 39], [14, 40], [6, 51], [16, 52], [74, 40], [82, 39], [72, 52], [84, 51]]) placeAll(c, [[o(x % 2 ? "vending-machine" : "dumpster", x % 2 ? "amber" : null), x, y]]);
  // the underpass: barriers, call posts and a guard kiosk
  placeAll(c, [[o("traffic-barrier"), 38, 28], [o("traffic-barrier"), 52, 28], [o("scanner", "steel"), 37, 26], [o("scanner", "steel"), 53, 26], [o("data-pillar", "cyan"), 40, 23], [o("data-pillar", "magenta"), 50, 23]]);
  // the forecourt: the fountain's pillar, taxi-rank signs, bus shelters
  placeAll(c, [[o("hologram-obelisk", "white"), CX, 18], [o("neon-block", "cyan"), CX - 3, 16], [o("neon-block", "cyan"), CX + 3, 16], [o("neon-block", "cyan"), CX - 3, 20], [o("neon-block", "cyan"), CX + 3, 20]]);
  for (const x of [8, 14, 20, 26]) placeAll(c, [[o("neon-block", "amber"), x, 16], [o("traffic-barrier"), x + 2, 20]]);
  for (const x of [64, 70, 76, 82]) placeAll(c, [[o("bus-shelter"), x, 15], [o("vending-machine", "cyan"), x + 2, 20]]);
  placeAll(c, [[o("signal-tower", "white"), 40, 14], [o("signal-tower", "white"), 50, 14], [o("data-pillar", "cyan"), 41, 21], [o("data-pillar", "cyan"), 49, 21]]);
  c.ensureConnected(() => T.roof);

  const drows = [];
  // arrows north on the axis, road markings on the loop, drains and manholes
  for (let y = 57; y >= 30; y -= 4) for (const x of [CX - 2, CX + 2]) drows.push([D("neon-arrow", "glowCyan", { orientation: 270 }), x, y]);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; drows.push([D("road-marking"), Math.round(CX + 0.5 + Math.cos(a) * 15.5), Math.round(45.5 + Math.sin(a) * 7.4)]); }
  for (const [x, y] of [[40, 56], [50, 56], [33, 42], [57, 48], [45, 31], [45, 21]]) drows.push([D(x % 2 ? "manhole-cover" : "drain-grate"), x, y]);
  // advertising: holo screens, posters and signs beside every kiosk and shelter
  for (let y = 31; y <= 57; y += 3) { drows.push([D("holo-screen", y % 2 ? "magenta" : "cyan"), 24, y], [D("poster"), 66, y + 1], [D("street-lamp"), 25, y + 1], [D("street-lamp"), 64, y + 2]); }
  for (let x = 6; x <= 84; x += 4) if (x < 31 || x > 59) drows.push([D("security-camera"), x, 21], [D("poster"), x + 1, 14]);
  // the island: glitch fragments and scan beams around the pillar
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; drows.push([D(["glitch-fragments", "scan-beam", "node-pulse"][i % 3], i % 2 ? "glowMag" : "glowCyan"), Math.round(CX + 0.5 + Math.cos(a) * 3.4), Math.round(45.5 + Math.sin(a) * 1.7)]); }
  // the forecourt fountain: ripples and sparks
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; drows.push([D(i % 2 ? "latency-ripple" : "firewall-sparks", "glowCyan"), Math.round(CX + 0.5 + Math.cos(a) * 3), Math.round(18 + Math.sin(a) * 3)]); }
  // underpass: warning holograms and cables
  for (const x of [38, 44, 46, 51]) drows.push([D("warning-hologram", "red"), x, 25], [D("loose-cable"), x + 1, 23]);
  for (const [x, y] of [[CX, 59], [CX - 2, 59], [CX + 2, 59]]) drows.push([D("warning-stripe"), x, y]);
  placeDecos(c, drows);

  // ---- lights: this is the loud map; screens throw colour across the plaza
  for (const [x0, i] of [[22, 0], [68, 3]]) for (let y = 31; y <= 57; y += 3) { const [, scheme] = ADS[(Math.floor((y - 29) / 7) + i) % ADS.length]; const color = { magenta: "#ff2fb4", green: "#7dff4a", cyan: "#1ee6ff", amber: "#ffb02e", white: "#e8f4ff", red: "#ff3a4a", violet: "#9a5cff" }[scheme] || "#1ee6ff"; c.light(x0 + (x0 < 40 ? 3.5 : -2.5), y + 0.5, 5.6, color, 0.7, { flicker: 0.05 }); }
  for (const [x, y, color] of [[33.5, 34, "#ff2fb4"], [56.5, 34, "#1ee6ff"], [29.5, 55, "#e8f4ff"], [60.5, 55, "#ff3a4a"]]) c.light(x, y, 7, color, 0.7, { flicker: 0.05 });
  c.light(CX + 0.5, 45.5, 11, "#ff2fb4", 0.6); c.light(CX + 0.5, 45.5, 6, "#1ee6ff", 0.55);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.22; c.light(CX + 0.5 + Math.cos(a) * 18.2, 45.5 + Math.sin(a) * 8.6, 4, i % 2 ? "#1ee6ff" : "#ff2fb4", 0.5); }
  c.light(CX + 0.5, 59.5, 7, "#ff2fb4", 0.7); c.light(CX + 0.5, 56, 6, "#1ee6ff", 0.5);
  // the underpass and the train
  for (const x of [38, 45, 51]) c.light(x + 0.5, 25, 5, x % 2 ? "#1ee6ff" : "#ff2fb4", 0.75); c.light(14.5, 25, 4, "#ffb02e", 0.6); c.light(76.5, 25, 4, "#ffb02e", 0.6);
  for (let x = 8; x <= 82; x += 9) if (x < 34 || x > 56) c.light(x + 0.5, 24.5, 5, x % 2 ? "#1ee6ff" : "#e8f4ff", 0.5);
  // the forecourt and the station: a white flood from the arch, the clock, the marquee, the wings
  c.light(CX + 0.5, 13.5, 11, "#ffffff", 0.75); c.light(CX + 0.5, 7, 9, "#e8f4ff", 0.55); c.light(CX + 0.5, 4, 8, "#7dff4a", 0.6);
  for (const x of [20, 30, 60, 70]) c.light(x + 0.5, 6.5, 8, x % 20 === 0 ? "#ff2fb4" : x === 30 ? "#1ee6ff" : x === 60 ? "#7dff4a" : "#9a5cff", 0.6);
  c.light(CX + 0.5, 18, 8, "#1ee6ff", 0.6);
  for (let x = 8; x <= 28; x += 6) c.light(x + 0.5, 16.5, 4, "#ffb02e", 0.7, { flicker: 0.04 });
  for (let x = 66; x <= 82; x += 5) c.light(x + 0.5, 16.5, 4, "#1ee6ff", 0.6);
  debugDump(c, "fm21-07");

  const scene = makeScene({
    id: "fm21-07-atmosphere", name: "広告だらけの駅前 — 画面の渓谷",
    description: "A station plaza between canyons of display walls: every colour of advertising spills across the paving, a white train on the viaduct, and the station's arch and clock glowing at the far end.",
    palette: { ...BASE_PALETTE, base: "#141830", secondary: "#262c50", accent: "#ff2fb4", light: "#1ee6ff" },
    ambientColor: "#8a94d8", ambientIntensity: 0.7,
    grading: [{ type: "color-tint", color: "#a0b4ff", strength: 0.07 }, { type: "contrast", strength: 0.12 }, { type: "scanlines", strength: 0.1, size: 3 }, { type: "light-bloom", strength: 0.45, blur: 1.8 }, { type: "vignette", strength: 0.28 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["axis", "hub", "layered"], densityClass: "high",
    themeStatement: "駅前広場の両側に広告の画面の渓谷が連なり、バスのロータリーの島にホログラムの柱が立つ。広場の奥を白い電車の走る高架が横切り、暗い地下道がその下を抜け、北端に環状の時計と白く灯るアーチを備えた駅舎がそびえる。",
    primaryLandmark: { description: "北端の駅舎（白く灯るアーチ、リング状の大時計、コードレインのマーキー、両翼の広告帯）", cells: [[14, 2], [75, 13]], viewOnly: true },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "地下鉄の階段の上（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "駅前広場の噴水の前" },
      exit: { ...arch, passableRequired: true, note: "駅舎のアーチの前" },
      exits: [],
      secondaryLandmarks: [{ id: "busLoop", ...island, note: "バスのロータリーの島（ホログラムの柱）" }, { id: "underpass", ...underpass, note: "高架下の暗い地下道" }, { id: "taxiRank", ...taxi, note: "西のタクシー乗り場" }, { id: "busBays", ...busBay, note: "東のバス乗り場" }, { id: "screenCanyon", ...screens, note: "西の広告の渓谷" }, { id: "westTunnel", ...westTunnel, note: "西の歩行者トンネル" }],
      activityZones: [{ id: "plaza", ...near(c, CX + 12, 38) }],
      quietZones: [{ id: "forecourt", ...near(c, 22, 19) }]
    },
    requiredConnections: [["entry", "busLoop"], ["busLoop", "underpass"], ["underpass", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "taxiRank"], ["primaryLandmarkAccess", "busBays"], ["busLoop", "screenCanyon"]],
    protectedRoutes: [
      protectedRoute(c, { id: "stair-to-loop", from: "entry", to: "busLoop", waypoints: routes.toIsland, purpose: "地下鉄の階段からバスのロータリーの島へ" }),
      protectedRoute(c, { id: "loop-to-underpass", from: "busLoop", to: "underpass", waypoints: routes.toUnderpass, purpose: "ロータリーから高架下の地下道へ" }),
      protectedRoute(c, { id: "underpass-to-forecourt", from: "underpass", to: "primaryLandmarkAccess", waypoints: routes.toStation, purpose: "地下道を抜けて駅前の噴水の前へ" }),
      protectedRoute(c, { id: "forecourt-to-arch", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toArch, purpose: "噴水から駅舎のアーチの前へ" }),
      protectedRoute(c, { id: "to-taxi", from: "primaryLandmarkAccess", to: "taxiRank", waypoints: routes.toTaxi, purpose: "西のタクシー乗り場へ" }),
      protectedRoute(c, { id: "to-bus", from: "primaryLandmarkAccess", to: "busBays", waypoints: routes.toBus, purpose: "東のバス乗り場へ" }),
      protectedRoute(c, { id: "to-screens", from: "busLoop", to: "screenCanyon", waypoints: routes.toScreens, purpose: "西の広告の渓谷へ" })
    ],
    visualSelfQa: SELF_QA["fm21-07"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function stationPlazaSource() {
  const { c, scene, review, entry } = designStationPlaza();
  return toSource(c, {
    canonicalId: "FM21-07", id: "fm21-07", name: "広告だらけの駅前",
    description: "広告の画面の渓谷、バスのロータリー、白い電車の走る高架と地下道、環状の時計を掲げた駅舎。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "station", "advertising", "viaduct"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
