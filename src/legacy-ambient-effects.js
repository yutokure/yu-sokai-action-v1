function hash2(x, y, seed) {
  let hash = Math.imul((x + 17) ^ seed, 0x45d9f3b) ^ Math.imul((y + 31) ^ (seed >>> 2), 0x119de1f3);
  hash ^= hash >>> 16;
  return Math.imul(hash, 0x45d9f3b) >>> 0;
}

function profileParticleType(plan) {
  const preset = String(plan?.ambientPreset || "none");
  if (/snow|drift/.test(preset)) return "snow";
  if (/ember|spark|steam/.test(preset)) return /steam/.test(preset) ? "steam" : "ember";
  if (/firefl/.test(preset)) return "firefly";
  if (/mist|spore|dark/.test(preset)) return /spore/.test(preset) ? "spore" : "mist";
  if (/bubble|tidal|ripple/.test(preset)) return "bubble";
  if (/scan|data|coolant/.test(preset)) return "data";
  if (/nebula|prism/.test(preset)) return "mote";
  if (/petal/.test(preset)) return "petal";
  if (/dust|wind/.test(preset)) return "dust";
  return "mote";
}

function ambientParticleType(type, fallback) {
  const value = String(type || "");
  if (/snow|blizzard|arctic|diamond/.test(value)) return "snow";
  if (/ember|forge|dragon/.test(value)) return "ember";
  if (/steam|gear/.test(value)) return "steam";
  if (/firefly/.test(value)) return "firefly";
  if (/mist|whisper|soul/.test(value)) return "mist";
  if (/aurora/.test(value)) return "mote";
  if (/gale|breeze|falcon/.test(value)) return "dust";
  return fallback;
}

function isSafe(plan, x, y) {
  return (plan.safeZones || []).some(zone => Math.hypot(x + .5 - zone.x, y + .5 - zone.y) <= zone.radius);
}

function createAnchors(map, plan) {
  const result = [];
  const seen = new Set();
  const chunkCounts = new Map();
  const addAnchor = anchor => {
    const chunkKey = `${Math.floor(anchor.x / 8)},${Math.floor(anchor.y / 8)}`;
    const count = chunkCounts.get(chunkKey) || 0;
    if (count >= plan.dynamicBudgets.dynamicsPerChunk) return false;
    chunkCounts.set(chunkKey, count + 1);
    result.push(Object.freeze(anchor));
    return true;
  };
  const fallbackType = profileParticleType(plan);
  for (const effect of map?.tileMeta?.ambient?.points || []) {
    if (result.length >= 512 || map.grid[effect.y]?.[effect.x] !== 0 || isSafe(plan, effect.x, effect.y)) continue;
    const key = `${effect.x},${effect.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    addAnchor({ x: effect.x + .5, y: effect.y + .5, type: ambientParticleType(effect.type, fallbackType), density: effect.density || 1, source: effect.type });
  }
  const globalEffects = map?.tileMeta?.ambient?.globals || [];
  const globalType = globalEffects[0]?.type;
  const stride = Math.max(5, Math.floor(Math.sqrt((map.width * map.height) / 180)));
  for (let y = 1; y < map.height - 1 && result.length < 512; y++) {
    for (let x = 1; x < map.width - 1 && result.length < 512; x++) {
      if (map.grid[y][x] || isSafe(plan, x, y)) continue;
      const hash = hash2(x, y, plan.seed);
      if (hash % (stride * stride) !== 0) continue;
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      addAnchor({ x: x + .5, y: y + .5, type: ambientParticleType(globalType, fallbackType), density: globalEffects[0]?.density || .7, source: globalType || plan.ambientPreset });
    }
  }
  return Object.freeze(result);
}

export function createLegacyAmbientState(map, plan) {
  const hasDeclaredAmbient = Boolean((map?.tileMeta?.ambient?.points?.length || 0) + (map?.tileMeta?.ambient?.globals?.length || 0));
  const enabled = Boolean(plan?.legacy && (plan.ambientPreset !== "none" || hasDeclaredAmbient) && ["standard", "high"].includes(plan.dynamicQuality) && plan.features.legacyVisualAmbientEffects);
  return {
    enabled,
    disposed: false,
    seed: plan?.seed || 1,
    plan,
    anchors: enabled ? createAnchors(map, plan) : Object.freeze([]),
    visibleAnchors: [],
    particles: [],
    accumulator: 0,
    spawnAccumulator: 0,
    serial: 0,
    metrics: { visible: 0, culled: 0, updated: 0, spawned: 0, particles: 0, lights: 0 }
  };
}

function visibleAnchor(anchor, camera, margin) {
  return anchor.x >= camera.minX - margin && anchor.x <= camera.maxX + margin
    && anchor.y >= camera.minY - margin && anchor.y <= camera.maxY + margin;
}

function velocityFor(type, hash) {
  const drift = ((hash >>> 8) % 1000) / 1000 - .5;
  if (type === "snow" || type === "petal") return { vx: drift * .18, vy: .18 + ((hash >>> 18) % 100) / 700 };
  if (type === "ember" || type === "steam" || type === "bubble" || type === "firefly") return { vx: drift * .13, vy: -.09 - ((hash >>> 18) % 100) / 900 };
  if (type === "dust" || type === "data") return { vx: .12 + ((hash >>> 18) % 100) / 800, vy: drift * .08 };
  return { vx: drift * .08, vy: drift * .05 - .025 };
}

function spawnParticle(state, anchor) {
  const hash = hash2(state.serial++, Math.floor(anchor.x * 31 + anchor.y * 17), state.seed);
  const velocity = velocityFor(anchor.type, hash);
  state.particles.push({
    x: anchor.x + (((hash >>> 4) % 100) / 100 - .5) * .9,
    y: anchor.y + (((hash >>> 14) % 100) / 100 - .5) * .9,
    vx: velocity.vx,
    vy: velocity.vy,
    life: 1.3 + ((hash >>> 22) % 100) / 70,
    maxLife: 2.7,
    size: .035 + ((hash >>> 12) % 50) / 700,
    type: anchor.type
  });
  state.metrics.spawned += 1;
}

export function updateLegacyAmbientState(state, dt, { camera, active = true, combatBusy = false } = {}) {
  if (!state?.enabled || state.disposed || !active || !camera) return;
  const budgets = state.plan.dynamicBudgets;
  state.accumulator += dt;
  const interval = 1 / Math.max(1, budgets.particleHz);
  if (state.accumulator < interval) return;
  const step = Math.min(.2, state.accumulator);
  state.accumulator = 0;
  state.visibleAnchors = state.anchors.filter(anchor => visibleAnchor(anchor, camera, budgets.cullingMargin)).slice(0, budgets.screenAnchors);
  state.metrics.visible = state.visibleAnchors.length;
  state.metrics.culled = Math.max(0, state.anchors.length - state.visibleAnchors.length);
  for (const particle of state.particles) {
    particle.life -= step;
    particle.x += particle.vx * step;
    particle.y += particle.vy * step;
  }
  state.particles = state.particles.filter(particle => particle.life > 0 && visibleAnchor(particle, camera, budgets.cullingMargin + 1));
  state.spawnAccumulator += step * budgets.spawnPerSecond * (combatBusy ? .2 : 1);
  const typeCounts = new Map();
  for (const particle of state.particles) typeCounts.set(particle.type, (typeCounts.get(particle.type) || 0) + 1);
  let spawned = 0;
  while (state.spawnAccumulator >= 1 && spawned < budgets.spawnPerFrame && state.particles.length < budgets.particles && state.visibleAnchors.length) {
    const anchor = state.visibleAnchors[(state.serial + spawned) % state.visibleAnchors.length];
    if ((typeCounts.get(anchor.type) || 0) < budgets.particlesPerType) {
      spawnParticle(state, anchor);
      typeCounts.set(anchor.type, (typeCounts.get(anchor.type) || 0) + 1);
      spawned += 1;
    }
    state.spawnAccumulator -= 1;
  }
  state.metrics.updated += state.particles.length;
  state.metrics.particles = state.particles.length;
}

const PARTICLE_COLORS = Object.freeze({
  snow: "#e7f7ff", ember: "#ff9b52", steam: "#dce8ec", firefly: "#d9ff79",
  mist: "#b9cddd", bubble: "#9eeeff", data: "#78f2ff", mote: "#d8b5ff", petal: "#ffb8dd", dust: "#e8c889", spore: "#b7dd8b"
});

export function drawLegacyAmbientState(context, state, { worldToScreen, tileSize } = {}) {
  if (!state?.enabled || state.disposed || typeof worldToScreen !== "function") return;
  const budgets = state.plan.dynamicBudgets;
  context.save();
  context.globalCompositeOperation = "screen";
  let lights = 0;
  if (state.plan.features.legacyVisualDynamicLighting) {
    for (const anchor of state.visibleAnchors) {
      if (lights >= budgets.lights || !["firefly", "ember", "data", "mote"].includes(anchor.type)) continue;
      const point = worldToScreen(anchor.x, anchor.y);
      context.globalAlpha = .1;
      context.fillStyle = PARTICLE_COLORS[anchor.type];
      context.beginPath();
      context.arc(point.x, point.y, tileSize * .28, 0, Math.PI * 2);
      context.fill();
      lights += 1;
    }
  }
  for (const particle of state.particles) {
    const point = worldToScreen(particle.x, particle.y);
    context.globalAlpha = Math.min(.62, Math.max(0, particle.life / particle.maxLife));
    context.fillStyle = PARTICLE_COLORS[particle.type] || PARTICLE_COLORS.mote;
    if (particle.type === "data") context.fillRect(point.x, point.y, Math.max(1, tileSize * particle.size * .55), Math.max(2, tileSize * particle.size * 1.8));
    else {
      context.beginPath();
      context.arc(point.x, point.y, Math.max(1, tileSize * particle.size), 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
  state.metrics.lights = lights;
}

export function disposeLegacyAmbientState(state) {
  if (!state) return;
  state.disposed = true;
  state.enabled = false;
  state.visibleAnchors = [];
  state.particles = [];
  state.metrics.visible = 0;
  state.metrics.particles = 0;
  state.metrics.lights = 0;
}

export function getLegacyAmbientMetrics(state) {
  if (!state) return { enabled: false, anchors: 0, visible: 0, culled: 0, particles: 0, lights: 0 };
  return { enabled: state.enabled && !state.disposed, anchors: state.anchors.length, ...state.metrics };
}
