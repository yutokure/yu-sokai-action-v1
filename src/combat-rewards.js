import { CONFIG, clamp, expForEnemy } from "./math.js";

const PLAY_TICKS_PER_SECOND = 1_000_000_000;
const EXP_BATCH_TICKS = PLAY_TICKS_PER_SECOND;
const EXP_ATTRACT_TICKS = 200_000_000;
const ORB_BOUNCE_TICKS = 300_000_000;
const HP_LANDING_LOCK_TICKS = 100_000_000;
const HP_ATTRACT_TICKS = 160_000_000;
const HP_PICKUP_RANGE = 1.05;
const HP_RECOVERY_RATIO = 0.1;
const HP_DROP_CHANCE = 1 / 7;
const HP_DROP_SAMPLE = new Uint32Array(1);

function wholeExperience(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}

export function advanceExperience(level, exp, amount) {
  const threshold = CONFIG.expPerLevel;
  const current = wholeExperience(exp);
  const reward = wholeExperience(amount);
  // Split off the carry so even large, otherwise valid numbers can share the
  // progression rule without losing the smaller remainder in the addition.
  const remainder = current % threshold + reward % threshold;
  const previousLevel = clamp(wholeExperience(level), 1, Number.MAX_SAFE_INTEGER);
  const carry = Math.floor(current / threshold) + Math.floor(reward / threshold) + Math.floor(remainder / threshold);
  const gained = Math.min(carry, Number.MAX_SAFE_INTEGER - previousLevel);
  return { level: previousLevel + gained, exp: remainder % threshold, gained };
}

export function projectedLevel(player, ledger, owner) {
  return advanceExperience(player.level, player.exp, owner === undefined ? ledger.total : ledger.totalFor(owner)).level;
}

export function enemyRewardAmount(player, ledger, enemy, owner) {
  return expForEnemy(projectedLevel(player, ledger, owner), enemy.level, enemy.boss);
}

function isOwnerToken(value) {
  return typeof value === "string" && value.length > 0;
}

export function isRewardOwner(owner) {
  return isOwnerToken(owner?.runId) && isOwnerToken(owner.visitId) && isOwnerToken(owner.segmentId);
}

function sameVisit(record, owner) {
  return record.runId === owner?.runId && record.visitId === owner?.visitId;
}

export function sameRewardOwner(record, owner) {
  return sameVisit(record, owner) && record.segmentId === owner.segmentId;
}

function rewardRecord(rewardId, amount, { runId, visitId, segmentId }) {
  return Object.freeze({ rewardId, amount, runId, visitId, segmentId });
}

function rewardNamespace() {
  return globalThis.crypto.getRandomValues(new Uint32Array(2)).join("-");
}

export class RewardLedger {
  #pending = new Map();
  #total = 0;
  #serial = 0;
  #namespace = rewardNamespace();

  constructor(records) {
    this.restore(records);
  }

  get total() {
    return this.#total;
  }

  totalFor(owner) {
    let total = 0;
    if (isRewardOwner(owner)) {
      for (const record of this.#pending.values()) {
        if (sameRewardOwner(record, owner)) total += record.amount;
      }
    }
    return total;
  }

  snapshot() {
    return [...this.#pending.values()];
  }

  restore(records) {
    this.#pending.clear();
    this.#total = 0;
    if (!Array.isArray(records)) return;
    for (const record of records) {
      if (!isRewardOwner(record) || !isOwnerToken(record.rewardId) || this.#pending.has(record.rewardId)) continue;
      if (!Number.isSafeInteger(record.amount) || record.amount <= 0 || !Number.isSafeInteger(this.#total + record.amount)) continue;
      this.#pending.set(record.rewardId, rewardRecord(record.rewardId, record.amount, record));
      this.#total += record.amount;
    }
  }

  add(owner, amount) {
    if (!isRewardOwner(owner) || !Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(this.#total + amount)) {
      throw new RangeError("Invalid pending defeat reward");
    }
    let rewardId;
    do {
      rewardId = `exp-${this.#namespace}-${++this.#serial}`;
    } while (this.#pending.has(rewardId));
    const record = rewardRecord(rewardId, amount, owner);
    this.#pending.set(rewardId, record);
    this.#total += amount;
    return record;
  }

  // The game applies the returned amount in this call stack before saving.
  // Once removed, an old completion notification cannot grant a reward again.
  consume(ids, owner) {
    if (!isRewardOwner(owner)) return 0;
    let amount = 0;
    for (const id of ids ?? this.#pending.keys()) {
      const record = this.#pending.get(id);
      if (!record || !sameRewardOwner(record, owner)) continue;
      this.#pending.delete(id);
      amount += record.amount;
    }
    this.#total -= amount;
    return amount;
  }
}

export function rollHealthOrb(random) {
  if (random) return random() < HP_DROP_CHANCE;
  // The largest complete multiple of seven in the uint32 sample range.
  // Draw independently of both gameplay and world selection random streams.
  do {
    globalThis.crypto.getRandomValues(HP_DROP_SAMPLE);
  } while (HP_DROP_SAMPLE[0] >= 4_294_967_292);
  return HP_DROP_SAMPLE[0] % 7 === 0;
}

export function findHealthOrbPosition(position, fallback, canStand, canReach = () => true) {
  if (canStand(position.x, position.y)) return position;
  const centerX = Math.floor(position.x) + 0.5;
  const centerY = Math.floor(position.y) + 0.5;
  let closest = null;
  let closestDistance = Infinity;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = centerX + dx;
      const y = centerY + dy;
      const distance = (x - position.x) ** 2 + (y - position.y) ** 2;
      if (distance >= closestDistance || !canStand(x, y) || !canReach({ x, y }, fallback)) continue;
      closest = { x, y };
      closestDistance = distance;
    }
  }
  if (closest) return closest;
  return canStand(fallback.x, fallback.y) ? fallback : null;
}

function looksInjured(player) {
  return player?.hp > 0 && player.hp < player.maxHp;
}

function validOrbPosition(position) {
  return Number.isFinite(position?.x) && Number.isFinite(position?.y);
}

function rewardOwnerKey({ runId, visitId, segmentId }) {
  return JSON.stringify([runId, visitId, segmentId]);
}

function restoreTiming(value, maximum) {
  return Number.isFinite(value) ? Math.round(clamp(value * PLAY_TICKS_PER_SECOND, 0, maximum)) : 0;
}

function bounceHeight(age, duration) {
  if (age <= 0 || age >= duration) return 0;
  const progress = age / duration;
  const firstBounceEnd = 0.7;
  const firstBounce = progress < firstBounceEnd;
  const phase = firstBounce ? progress / firstBounceEnd : (progress - firstBounceEnd) / (1 - firstBounceEnd);
  const peak = firstBounce ? 20 : 6;
  return 4 * phase * (1 - phase) * peak * Math.sqrt(duration / ORB_BOUNCE_TICKS);
}

export class RewardOrbs {
  #time = 0;
  #fractionalTicks = 0;
  #experience = new Map();
  #health = new Map();
  #healthNamespace = rewardNamespace();
  #healthSerial = 0;

  spawnExperience(record, position) {
    const bornAt = this.#time;
    const key = rewardOwnerKey(record);
    let entry = this.#experience.get(key);
    if (!entry) {
      entry = { owner: record, batches: [] };
      this.#experience.set(key, entry);
    }
    let batch = entry.batches.at(-1);
    if (!batch || bornAt >= batch.collectAt) {
      batch = { collectAt: bornAt + EXP_BATCH_TICKS, orbs: new Map() };
      entry.batches.push(batch);
    }
    // The reward still belongs to the batch when there is no clear ground
    // position for its visual orb.
    if (!validOrbPosition(position)) {
      batch.orbs.set(record.rewardId, null);
      return;
    }
    const { x, y } = position;
    const remaining = batch.collectAt - bornAt;
    const attractDuration = Math.min(EXP_ATTRACT_TICKS, Math.round(remaining * 0.6));
    const bounceDuration = Math.min(ORB_BOUNCE_TICKS, remaining - attractDuration);
    batch.orbs.set(record.rewardId, { x, y, amount: record.amount, bornAt, bounceDuration,
      attractAt: batch.collectAt - attractDuration, attractDuration });
  }

  takeDueExperience(owner) {
    if (!isRewardOwner(owner)) return [];
    const key = rewardOwnerKey(owner);
    const entry = this.#experience.get(key);
    const ids = [];
    while (entry?.batches.length && this.#time >= entry.batches[0].collectAt) {
      const batch = entry.batches.shift();
      for (const id of batch.orbs.keys()) ids.push(id);
    }
    if (entry?.batches.length === 0) this.#experience.delete(key);
    return ids;
  }

  spawnHealth(owner, position) {
    if (!isRewardOwner(owner) || !validOrbPosition(position)) return null;
    let id;
    do {
      id = `hp-${this.#healthNamespace}-${++this.#healthSerial}`;
    } while (this.#health.has(id));
    this.#addHealth(id, owner, position, ORB_BOUNCE_TICKS, HP_LANDING_LOCK_TICKS);
    return id;
  }

  snapshotHealth(owner) {
    const records = [];
    for (const [id, orb] of this.#health) {
      if (!sameVisit(orb, owner)) continue;
      const elapsed = this.#time - orb.timingAt;
      records.push({
        id, x: orb.x, y: orb.y,
        bounceRemaining: Math.max(0, orb.bounceRemaining - elapsed) / PLAY_TICKS_PER_SECOND,
        pickupLockRemaining: Math.max(0, orb.pickupLockRemaining - Math.max(0, elapsed - orb.bounceRemaining)) / PLAY_TICKS_PER_SECOND
      });
    }
    return records;
  }

  restoreHealth(owner, records) {
    if (!isRewardOwner(owner)) return;
    this.clearHealth(owner);
    if (!Array.isArray(records)) return;
    for (const record of records) {
      if (!isOwnerToken(record?.id) || !validOrbPosition(record) || this.#health.has(record.id)) continue;
      this.#addHealth(record.id, owner, record,
        restoreTiming(record.bounceRemaining, ORB_BOUNCE_TICKS),
        restoreTiming(record.pickupLockRemaining, HP_LANDING_LOCK_TICKS));
    }
  }

  #addHealth(id, { runId, visitId, segmentId }, { x, y }, bounceRemaining, pickupLockRemaining) {
    this.#health.set(id, {
      runId, visitId, segmentId, x, y,
      timingAt: this.#time, bounceRemaining, pickupLockRemaining,
      bornAt: this.#time - (ORB_BOUNCE_TICKS - bounceRemaining), bounceDuration: ORB_BOUNCE_TICKS,
      eligibleAt: this.#time + (bounceRemaining + pickupLockRemaining),
      attractAt: null, attractDuration: HP_ATTRACT_TICKS, pickup: null
    });
  }

  clearExperience(owner) {
    if (isRewardOwner(owner)) this.#experience.delete(rewardOwnerKey(owner));
  }

  clearHealth(owner) {
    for (const [id, orb] of this.#health) {
      if (sameVisit(orb, owner)) this.#health.delete(id);
    }
  }

  clearVisit(owner) {
    for (const [key, entry] of this.#experience) {
      if (sameVisit(entry.owner, owner)) this.#experience.delete(key);
    }
    this.clearHealth(owner);
  }

  advance(seconds, owner, player, { canReachHp = () => true } = {}) {
    const hpIds = [];
    if (!isRewardOwner(owner) || !(player?.hp > 0)) return { expIds: [], hpIds };
    const previousTime = this.#time;
    if (Number.isFinite(seconds) && seconds > 0) {
      // Keep one integral clock for both spawn and settlement. Carry the
      // fractional tick to avoid accumulating a frame-rate-dependent delay.
      const elapsed = seconds * PLAY_TICKS_PER_SECOND + this.#fractionalTicks;
      const ticks = Math.round(elapsed);
      this.#time += ticks;
      this.#fractionalTicks = elapsed - ticks;
    }
    const expIds = this.takeDueExperience(owner);
    const injured = looksInjured(player);
    for (const [id, orb] of this.#health) {
      if (!sameRewardOwner(orb, owner)) continue;
      if (!injured) {
        orb.attractAt = null;
        orb.pickup = null;
        continue;
      }
      if (orb.attractAt === null && this.#time >= orb.eligibleAt) {
        const near = (player.x - orb.x) ** 2 + (player.y - orb.y) ** 2 <= HP_PICKUP_RANGE ** 2;
        if (near && canReachHp(orb, player)) {
          // The supplied player snapshot is at the start of this step.
          orb.attractAt = Math.max(previousTime, orb.eligibleAt);
          orb.pickup = Object.freeze({ id });
        }
      }
      if (orb.pickup && this.#time >= orb.attractAt + HP_ATTRACT_TICKS) hpIds.push(orb.pickup);
    }
    return { expIds, hpIds };
  }

  collectHealth(pickups, owner, player) {
    const before = player.hp;
    for (const pickup of pickups) {
      const orb = this.#health.get(pickup?.id);
      // The request belongs to this attraction, even when a reload kept the orb ID.
      if (!orb || orb.pickup !== pickup || !sameRewardOwner(orb, owner) || this.#time < orb.attractAt + HP_ATTRACT_TICKS) continue;
      if (!looksInjured(player)) {
        orb.attractAt = null;
        orb.pickup = null;
        continue;
      }
      this.#health.delete(pickup.id);
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * HP_RECOVERY_RATIO);
    }
    return player.hp - before;
  }

  draw(context, { player, owner, project, width, height, reduced = false }) {
    if (!player || (!this.#experience.size && !this.#health.size)) return;
    context.save();
    try {
      this.#drawType(context, this.#experienceOrbs(owner), { player, project, width, height, reduced, health: false });
      this.#drawType(context, this.#health.values(), { player, owner, project, width, height, reduced, health: true });
    } finally {
      context.restore();
    }
  }

  *#experienceOrbs(owner) {
    for (const entry of this.#experience.values()) {
      if (owner && !sameRewardOwner(entry.owner, owner)) continue;
      for (const batch of entry.batches) {
        for (const orb of batch.orbs.values()) if (orb) yield orb;
      }
    }
  }

  #drawType(context, orbs, { player, owner, project, width, height, reduced, health }) {
    const limit = health ? 24 : 48;
    let drawn = 0;
    for (const orb of orbs) {
      if (owner && !sameVisit(orb, owner)) continue;
      const progress = orb.attractAt === null ? 0 : clamp((this.#time - orb.attractAt) / orb.attractDuration, 0, 1);
      const travel = 1 - (1 - progress) ** 2;
      const radius = health ? 7 : experienceOrbRadius(orb.amount);
      const lift = bounceHeight(this.#time - orb.bornAt, orb.bounceDuration) * (reduced ? 0.65 : 1);
      const point = project(orb.x + (player.x - orb.x) * travel, orb.y + (player.y - orb.y - 0.2) * travel);
      const y = point.y - (radius + lift) * (1 - travel);
      if (point.x < -radius * 2 || point.x > width + radius * 2 || y < -radius * 2 || y > height + radius * 2) continue;
      const shadow = 1 - lift / 20;
      context.fillStyle = `rgba(0,0,0,${(0.15 + 0.2 * shadow) * (1 - travel)})`;
      context.beginPath();
      context.ellipse(point.x, point.y, radius * (0.55 + 0.35 * shadow), radius * (0.2 + 0.15 * shadow), 0, 0, Math.PI * 2);
      context.fill();
      drawOrb(context, point.x, y, radius, health, reduced);
      if (++drawn === limit) break;
    }
  }
}

export function experienceOrbRadius(amount) {
  return Math.min(13, 3 + Math.log2(1 + wholeExperience(amount)) * 0.9);
}

function drawOrb(context, x, y, radius, health, reduced) {
  const color = health ? "#b2ffd2" : "#aff1ff";
  context.shadowColor = health ? "#2cff8c" : "#168dff";
  context.shadowBlur = reduced ? 0 : 12;
  context.fillStyle = health ? "#176942" : "#245bb5";
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  if (health) {
    context.beginPath();
    context.moveTo(x - 3.5, y);
    context.lineTo(x + 3.5, y);
    context.moveTo(x, y - 3.5);
    context.lineTo(x, y + 3.5);
    context.stroke();
  } else {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x - radius * 0.25, y - radius * 0.27, radius * 0.29, 0, Math.PI * 2);
    context.fill();
  }
}

export function drawRewardOrbs(context, orbs, options) {
  orbs.draw(context, options);
}

export function drawHealthRecoveryRail(context, rect, recovery) {
  if (!(recovery?.life > 0)) return;
  const railWidth = rect.w - 4;
  const start = clamp(recovery.beforeRatio, 0, 1) * railWidth;
  const width = clamp(recovery.afterRatio, 0, 1) * railWidth - start;
  if (!(width > 0)) return;
  context.save();
  context.globalAlpha *= 0.7 * clamp(recovery.life / recovery.maxLife, 0, 1);
  context.fillStyle = "#b2ffd2";
  context.fillRect(rect.x + 2 + start, rect.y + 2, width, Math.max(1, rect.h - 4));
  context.restore();
}
