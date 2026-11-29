// FM21-04 サイバー市場 — a night bazaar that grows in a ring around a giant eye.
//
// The market is built in rings. At its heart lies a plaza whose floor is a single enormous
// cybernetic eye — white sclera, a cyan iris of circuitry and data streams, a black pupil with a
// hologram obelisk standing in it — and the player can walk straight across it. Around the eye a
// wide ring road carries the crowd; beyond the road the stalls begin, in lanes, selling implants,
// noodles, drones, scrap and stolen data under paper lanterns. An outer wall of shopfronts closes
// the bazaar, with gates at the four sides; the cyber-clinic stands at the north gate, its sign a
// glowing green cross. The player arrives at the south gate and sees the eye's cyan light spilling
// down the ring road long before the plaza itself.
// Ring + Hub + Layered; dense stall quarters around an open centre.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tower, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 70, H = 56;
const CX = 35, CY = 28;

export function designCyberMarket() {
  const c = new Canvas({ width: W, height: H, seed: 2104 });
  const K = cyberKit(c);
  const T = palette(K);
  const ell = (x, y, rx, ry) => ((x + 0.5 - (CX + 0.5)) / rx) ** 2 + ((y + 0.5 - (CY + 0.5)) / ry) ** 2;

  // ================================================================ terrain
  c.fillAll(T.voidDeep);
  c.rect(1, 1, W - 2, H - 2, T.roof);
  // ---- the bazaar floor: dark cobble with warm and cool light stains, inside a chamfered octagon
  const inside = (x, y) => x >= 4 && x <= W - 5 && y >= 7 && y <= H - 4 && x + y >= 14 && (W - 1 - x) + y >= 14 && x + (H - 1 - y) >= 14 && (W - 1 - x) + (H - 1 - y) >= 14;
  c.paint(inside, T.cobble);
  c.paint((x, y) => inside(x, y) && c.noise(x, y, 4, 2) > 0.6, T.brick);
  // ---- the ring road: a broad walkway around the plaza, paler so the crowd's path reads
  c.paint((x, y) => ell(x, y, 18.5, 13) <= 1 && ell(x, y, 15.5, 10.5) > 1, T.walk);
  c.paint((x, y) => ell(x, y, 18.5, 13) <= 1 && ell(x, y, 15.5, 10.5) > 1 && c.noise(x + 7, y, 3, 2) > 0.7, T.walkLight);
  // a thin line of data-stream floor on the outside edge of the road
  c.paint((x, y) => ell(x, y, 18.5, 13) <= 1 && ell(x, y, 17.8, 12.4) > 1, K.cf("data-stream", "magenta"));
  // ---- the plaza
  c.paint((x, y) => ell(x, y, 15.5, 10.5) <= 1, T.walkDark);
  // ---- the eye: an almond of sclera, an iris of circuitry, a black pupil and a bright catchlight
  const almond = (x, y) => { const dx = (x + 0.5 - (CX + 0.5)) / 13.5, dy = (y + 0.5 - (CY + 0.5)) / 7.4; return Math.abs(dx) <= 1 && Math.abs(dy) <= Math.pow(1 - dx * dx, 0.85); };
  c.paint(almond, T.stoneWhiteHi);
  c.paint((x, y) => almond(x, y) && c.noise(x, y, 2, 1) > 0.62, T.stoneGrey);
  // red veins from both corners toward the iris
  for (const side of [-1, 1]) for (const [k, dy] of [[0, 0], [1, -2], [2, 2]]) for (let i = 0; i < 6; i++) { const x = CX + side * (12.5 - i * 1.3 - k), y = Math.round(CY + dy * (1 - i / 7)); if (almond(Math.round(x), y)) c.set(Math.round(x), y, T.walkRed); }
  c.paint((x, y) => almond(x, y) && Math.abs(x - CX) >= 12, T.walkMag);        // the corners of the eye
  c.paint((x, y) => ell(x, y, 6.2, 6.2) <= 1, K.cf("circuit-grid", "cyan"));
  c.paint((x, y) => ell(x, y, 5, 5) <= 1, K.cf("neon-grid", "cyan"));
  c.paint((x, y) => ell(x, y, 3.8, 3.8) <= 1, K.cf("data-stream", "cyan"));
  c.paint((x, y) => ell(x, y, 2.5, 2.5) <= 1, T.stoneBlack);
  c.set(CX - 1, CY - 1, T.stoneWhite); c.set(CX, CY - 1, T.stoneWhite);
  // ---- the outer wall: shopfront buildings on the four sides
  const front = (x0, y0, x1, y1, face, seed, colors) => tower(c, T, { x0, y0, x1, y1, face, seed, lit: 0.55, windows: ["winAmber", "winWarm", "winCyan"] });
  // north: the cyber-clinic (a wide building with a green cross sign)
  const clinic = tower(c, T, { x0: 20, y0: 2, x1: 46, y1: 6, face: 3, seed: 41, lit: 0.8, windows: ["winGreen", "winCyan", "winWhite"], wall: "faceGrey" });
  for (let x = 21; x <= 45; x++) c.set(x, 6, T[x % 2 ? "neonGreen" : "faceDark"]);
  for (const [x, y] of [[32, 2], [33, 2], [34, 2], [33, 3], [33, 4], [32, 3], [34, 3], [32, 4], [34, 4]]) c.set(x, y, T.neonGreen);
  c.rect(31, 3, 35, 3, T.neonGreen); c.rect(33, 2, 33, 5, T.neonGreen);
  // the west and east frontages: noodle halls and parts towers
  for (const [x0, x1, seed] of [[3, 10, 42], [12, 18, 43], [48, 54, 44], [56, 62, 45]]) front(x0, 2, x1, 6, 3, seed);
  // the north gate between building and clinic is the road itself; the side walls are masses
  // ---- the four gates: wide openings in the outer ring
  for (let x = CX - 2; x <= CX + 2; x++) { c.set(x, H - 3, T.walkDark); c.set(x, H - 4, T.walkDark); c.set(x, 7, T.walkDark); }
  // south gate arch: two lit pylons
  for (const x of [CX - 4, CX + 4]) for (let y = H - 8; y <= H - 3; y++) for (const dx of [0, x < CX ? -1 : 1]) c.set(x + dx, y, T[y % 2 ? "neonMag" : "neonViolet"]);
  for (let x = CX - 4; x <= CX + 4; x++) c.set(x, H - 9, T[x % 2 ? "neonCyan" : "neonWhite"]);
  c.rect(CX - 3, H - 8, CX + 3, H - 8, T.walkDark);
  // ---- lanes: radial walkways from the ring road to the outer wall (door-wide, so stalls stand between)
  const lanes = new Set();
  const lane = (x, y) => { c.set(x, y, T.walk); lanes.add(y * W + x); };
  const laneAngles = [0, 45, 90, 135, 180, 225, 270, 315];
  for (const deg of laneAngles) for (let r = 14; r <= 36; r += 0.5) {
    const x = Math.round(CX + Math.cos(deg * Math.PI / 180) * r * 1.0), y = Math.round(CY + Math.sin(deg * Math.PI / 180) * r * 0.74);
    if (inside(x, y) && ell(x, y, 15.5, 10.5) > 1) { lane(x, y); if (deg % 90 !== 0) lane(x + (Math.abs(Math.cos(deg * Math.PI / 180)) > 0.7 ? 0 : 1), y + (Math.abs(Math.cos(deg * Math.PI / 180)) > 0.7 ? 1 : 0)); }
  }
  // the axes are broad: gates to the ring road, four cells wide
  for (let y = 7; y <= H - 3; y++) if (ell(CX, y, 15.5, 10.5) > 1) for (let x = CX - 2; x <= CX + 2; x++) if (inside(x, y)) lane(x, y);
  for (let x = 5; x <= W - 6; x++) if (ell(x, CY, 15.5, 10.5) > 1) for (let y = CY - 2; y <= CY + 2; y++) if (inside(x, y)) lane(x, y);
  // ---- the stalls: awning blocks (4x2) of coloured cloth with a lit counter, on a loose grid between the lanes
  const cloths = ["clothMag", "clothCyan", "clothAmber", "clothGreen", "clothViolet", "clothRed", "clothWhite"];
  const stallBlocks = [];
  for (let gy = 8; gy <= H - 9; gy += 4) for (let gx = 5; gx <= W - 9; gx += 5) {
    if (hash2(gx, gy, 7) < 0.1) continue;
    let ok = true;
    for (let y = gy; y <= gy + 1 && ok; y++) for (let x = gx; x <= gx + 2; x++) { if (!inside(x, y) || ell(x, y, 19.2, 13.7) <= 1 || lanes.has(y * W + x) || y <= 7 || y >= H - 5) { ok = false; break; } }
    if (!ok) continue;
    const cloth = cloths[Math.floor(hash2(gx, gy, 9) * cloths.length)];
    for (let x = gx; x <= gx + 2; x++) { c.set(x, gy, T[cloth]); c.set(x, gy + 1, x % 2 ? T.faceDark : T[hash2(x, gy, 3) > 0.5 ? "winAmber" : "winCyan"]); }
    stallBlocks.push([gx, gy, cloth]);
  }
  c.seal(T.voidDeep);

  // ================================================================ anchors & routes
  const entry = { x: CX, y: H - 5 };
  const ring = near(c, CX, CY + 12), access = near(c, CX, CY + 9), clinicDoor = near(c, CX, 8), west = near(c, 8, CY), east = near(c, W - 9, CY), noodle = near(c, 12, 14);
  const routes = {
    toRing: routeBetween(c, [entry.x, entry.y], [ring.x, ring.y], { wide: 3 }),
    toEye: routeBetween(c, [ring.x, ring.y], [access.x, access.y], { wide: 3 }),
    toClinic: routeBetween(c, [access.x, access.y], [clinicDoor.x, clinicDoor.y], { wide: 3 }),
    toWest: routeBetween(c, [ring.x, ring.y], [west.x, west.y], { wide: 2 }),
    toEast: routeBetween(c, [ring.x, ring.y], [east.x, east.y], { wide: 2 }),
    toNoodle: routeBetween(c, [west.x, west.y], [noodle.x, noodle.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, ring, access, clinicDoor, west, east, noodle].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // the eye: the obelisk in the pupil, eight pins on the iris ring, catchlight pylons
  placeAll(c, [[o("hologram-obelisk", "cyan"), CX, CY]]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; placeAll(c, [[o(i % 2 ? "data-pillar" : "neon-block", "cyan"), Math.round(CX + 0.5 + Math.cos(a) * 3.9), Math.round(CY + 0.5 + Math.sin(a) * 3.9)]]); }
  // the stalls' fronts: goods, signs and food on the lane side of every counter
  for (const [gx, gy] of stallBlocks) c.deco(D(["food-basket", "signboard", "bottle", "fruit-display", "hanging-goods", "sack", "cup", "dish-set"][Math.floor(hash2(gx, gy, 12) * 8)]), gx + 1 + Math.floor(hash2(gx, gy, 13) * 2), gy + 2);
  // implants, drones and data on the ring road: tanks, pods, drone docks, holo tables
  const ringStuff = [["specimen-tank", "cyan"], ["containment-pod", "magenta"], ["drone-dock", "steel"], ["holo-table", "cyan"], ["cryo-pod", "cyan"], ["server-rack", "cyan"], ["vending-machine", "amber"], ["scanner", "steel"]];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, rx = 17, ry = 11.8;
    const x = Math.round(CX + 0.5 + Math.cos(a) * rx), y = Math.round(CY + 0.5 + Math.sin(a) * ry);
    const [kind, scheme] = ringStuff[i % ringStuff.length];
    if (i % 2 === 0) c.put(o(kind, scheme), x, y, { removable: true });
  }
  // food: handcarts and round tables at the lane mouths
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2; c.put(o(i % 2 ? "handcart" : "round-table"), Math.round(CX + 0.5 + Math.cos(a) * 13.2), Math.round(CY + 0.5 + Math.sin(a) * 9.2), { removable: true }); }
  // the gates: pylons and guard barriers
  placeAll(c, [[o("traffic-barrier"), CX - 3, H - 6], [o("traffic-barrier"), CX + 3, H - 6], [o("signal-tower", "magenta"), CX - 2, H - 4], [o("signal-tower", "magenta"), CX + 2, H - 4], [o("neon-block", "cyan"), CX - 3, 9], [o("neon-block", "cyan"), CX + 3, 9]]);
  c.ensureConnected(() => T.roof);

  const drows = [];
  // lanterns and awnings across the lanes; signs at the stalls; steam where food is cooked
  for (let i = 0; i < 90; i++) {
    const x = 5 + Math.floor(hash2(i, 1, 51) * (W - 10)), y = 8 + Math.floor(hash2(i, 2, 51) * (H - 14));
    if (!c.isFloorAt(x, y) || ell(x, y, 15.5, 10.5) <= 1) continue;
    const pick = ["hanging-lantern", "canopy-trim", "banner", "hanging-goods", "signboard", "poster", "food-basket", "bottle", "steam-puff", "cable-bundle", "holo-screen", "cup"][Math.floor(hash2(i, 3, 51) * 12)];
    drows.push([pick === "holo-screen" ? D(pick, "magenta") : D(pick), x, y]);
  }
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; drows.push([D(i % 3 === 0 ? "scan-beam" : i % 3 === 1 ? "node-pulse" : "latency-ripple", "cyan"), Math.round(CX + 0.5 + Math.cos(a) * 9.5), Math.round(CY + 0.5 + Math.sin(a) * 5.2)]); }
  for (let y = H - 7; y >= H - 20; y -= 4) for (const x of [CX - 1, CX + 1]) drows.push([D("neon-arrow", "glowCyan", { orientation: 270 }), x, y]);
  for (const [x, y] of [[CX - 3, 11], [CX + 3, 11], [CX, 10]]) drows.push([D("medical-supplies"), x, y]);
  placeDecos(c, drows);

  // ---- lights: warm stall lamps everywhere, the eye's cyan flood, the clinic's green cross
  c.light(CX + 0.5, CY + 0.5, 14, "#1ee6ff", 0.32); c.light(CX + 0.5, CY + 0.5, 6, "#d8fbff", 0.3);
  c.light(CX + 0.5, 4.5, 11, "#7dff4a", 0.75);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, x = CX + 0.5 + Math.cos(a) * 17, y = CY + 0.5 + Math.sin(a) * 11.8; c.light(x, y, 4.2, i % 3 === 0 ? "#ff2fb4" : i % 3 === 1 ? "#ffb02e" : "#ff6a3a", 0.6, { flicker: 0.05 }); }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2 + 0.1, x = CX + 0.5 + Math.cos(a) * 24, y = CY + 0.5 + Math.sin(a) * 17; if (inside(Math.round(x), Math.round(y))) c.light(x, y, 4, i % 2 ? "#ffb02e" : "#ff8a3a", 0.6, { flicker: 0.06 }); }
  c.light(CX - 3.5, H - 6.5, 5, "#ff2fb4", 0.8); c.light(CX + 4.5, H - 6.5, 5, "#ff2fb4", 0.8);
  c.light(8, 4.5, 6, "#ff5030", 0.7); c.light(15, 4.5, 6, "#ffb02e", 0.6); c.light(51, 4.5, 6, "#ff2fb4", 0.65); c.light(59, 4.5, 6, "#1ee6ff", 0.65);
  debugDump(c, "fm21-04");

  const scene = makeScene({
    id: "fm21-04-atmosphere", name: "サイバー市場 — 巨大な目の夜市",
    description: "A ring of lantern-lit stalls around an eye-shaped plaza; the iris glows cyan and the whole market is lit in orange, magenta and green.",
    palette: { ...BASE_PALETTE, base: "#1a1630", secondary: "#34264a", accent: "#ffb02e", light: "#1ee6ff" },
    ambientColor: "#9a86d0", ambientIntensity: 0.72,
    fog: { mode: "low-ground", color: "#5a3a6a", opacity: 0.1, speed: 0.02, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ff9a70", strength: 0.06 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.38, blur: 1.6 }, { type: "vignette", strength: 0.3 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["ring", "hub", "layered"], densityClass: "medium",
    themeStatement: "リング状に広がる夜市。中心の広場の床は巨大なサイバネティックの目（白い強膜、回路とデータの流れの虹彩、黒い瞳孔とホログラムのオベリスク）で、その周りを環状路が巡り、外側にインプラント・ラーメン・ドローン・ジャンクの屋台が放射状の路地で区切られて並ぶ。外周は店舗の壁で閉じ、北門に緑の十字の看板のサイバークリニックがある。",
    primaryLandmark: { description: "中央広場の床いっぱいに描かれた巨大なサイバーの目（白い強膜、シアンの回路の虹彩、黒い瞳孔、中央のホログラムのオベリスク）", cells: [[CX - 14, CY - 8], [CX + 14, CY + 8]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の門の内側（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "目の広場の南縁" },
      exit: { ...clinicDoor, passableRequired: true, note: "北門のクリニック前" },
      exits: [],
      secondaryLandmarks: [{ id: "ringRoad", ...ring, note: "環状路" }, { id: "cyberClinic", ...clinicDoor, note: "緑の十字を掲げたサイバークリニック" }, { id: "westGate", ...west, note: "西の路地の突き当たり" }, { id: "eastGate", ...east, note: "東の路地の突き当たり" }, { id: "noodleHall", ...noodle, note: "北西の麺屋の並び" }],
      activityZones: [{ id: "stallQuarter", ...near(c, 14, 40) }],
      quietZones: [{ id: "eyePupil", ...near(c, CX, CY + 4) }]
    },
    requiredConnections: [["entry", "ringRoad"], ["ringRoad", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "cyberClinic"], ["ringRoad", "westGate"], ["ringRoad", "eastGate"], ["westGate", "noodleHall"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-ring", from: "entry", to: "ringRoad", waypoints: routes.toRing, purpose: "南の門から環状路へ" }),
      protectedRoute(c, { id: "ring-to-eye", from: "ringRoad", to: "primaryLandmarkAccess", waypoints: routes.toEye, purpose: "環状路から目の広場の縁へ" }),
      protectedRoute(c, { id: "eye-to-clinic", from: "primaryLandmarkAccess", to: "cyberClinic", waypoints: routes.toClinic, purpose: "目の広場を横断して北門のクリニックへ" }),
      protectedRoute(c, { id: "ring-to-west", from: "ringRoad", to: "westGate", waypoints: routes.toWest, purpose: "環状路から西の路地へ", narrowIntent: "屋台の間の路地は細い道として意図" }),
      protectedRoute(c, { id: "ring-to-east", from: "ringRoad", to: "eastGate", waypoints: routes.toEast, purpose: "環状路から東の路地へ", narrowIntent: "屋台の間の路地は細い道として意図" }),
      protectedRoute(c, { id: "west-to-noodles", from: "westGate", to: "noodleHall", waypoints: routes.toNoodle, purpose: "西の路地から麺屋の並びへ", narrowIntent: "屋台の間の路地は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm21-04"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function cyberMarketSource() {
  const { c, scene, review, entry } = designCyberMarket();
  return toSource(c, {
    canonicalId: "FM21-04", id: "fm21-04", name: "サイバー市場",
    description: "巨大な目の床の広場を囲む環状の夜市。放射状の路地、提灯の屋台、北門のサイバークリニック。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "market", "eye", "ring"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
