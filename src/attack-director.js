// GF-D: lightweight enemy Attack Director (token arbiter).
//
// Enemies stay on screen and keep their own movement AI. The director only
// arbitrates which enemies may COMMIT to an attack (start a windup) at once.
// It is a pure, deterministic module: time only advances through update(dt)
// (game-time seconds), keys are opaque objects (enemy references, so ids that
// restart on every floor can never collide), and nothing allocates per frame
// once the pools have warmed up.
//
// Flow per game frame:
//   request(key, boss, tie) -> true when the key already holds a granted token
//   commit(key)             -> the key started its windup with that token
//   finish(key, recovery)   -> windup resolved; token is released after `recovery`
//   update(dt, isValid, bossPresent) -> expiry / validity sweep / new grants
// Tokens are granted for the NEXT frame (one frame of latency, ~16ms).

export const ATTACK_DIRECTOR_LIMITS = Object.freeze({
  normal: 3,            // simultaneous normal attackers with no boss on the floor
  normalWithBoss: 2,    // simultaneous normal attackers when a boss is present
  boss: 1,              // reserved boss slot (mobs can never occupy it)
  grantTtl: 0.5,        // granted-but-uncommitted tokens expire after this (game seconds)
  commitTtl: 1.5,       // absolute upper bound for any held token
  recovery: 0.3,        // default post-windup hold, keeps the attack density readable
  maxTracked: 256       // hard bound on waiting + holding entries
});

const STATE_GRANTED = 1;
const STATE_COMMITTED = 2;
const STATE_FINISHING = 3;

function compareWaiters(a, b) {
  if (a.boss !== b.boss) return a.boss ? -1 : 1;
  if (a.waitSince !== b.waitSince) return a.waitSince - b.waitSince;
  if (a.lastGrant !== b.lastGrant) return a.lastGrant - b.lastGrant;
  return a.tie - b.tie;
}

export function createAttackDirector(options = {}) {
  const limits = { ...ATTACK_DIRECTOR_LIMITS, ...options };
  const waiting = new Map();   // key -> entry
  const holders = new Map();   // key -> entry
  const lastGrantSeq = new WeakMap(); // key -> sequence of its last grant (fairness rotation)
  const pool = [];
  const candidates = [];       // reused scratch array
  const doomed = [];           // reused scratch array
  let clock = 0;
  let cycle = 0;
  let grantSeq = 0;
  let normalHolders = 0;
  let bossHolders = 0;
  let bossPresent = false;

  function acquireEntry(key, boss, tie) {
    const entry = pool.pop() || { key: null, boss: false, tie: 0, waitSince: 0, lastGrant: 0, seen: 0, state: 0, at: 0, releaseAt: 0 };
    entry.key = key;
    entry.boss = boss;
    entry.tie = tie;
    entry.waitSince = clock;
    entry.lastGrant = lastGrantSeq.get(key) || 0;
    entry.seen = cycle;
    entry.state = 0;
    entry.at = clock;
    entry.releaseAt = Infinity;
    return entry;
  }

  function recycle(entry) {
    entry.key = null;
    if (pool.length < limits.maxTracked) pool.push(entry);
  }

  function dropHolder(entry) {
    holders.delete(entry.key);
    if (entry.boss) bossHolders--; else normalHolders--;
    recycle(entry);
  }

  function normalCap() {
    return bossPresent ? limits.normalWithBoss : limits.normal;
  }

  return {
    limits,
    /** True only when `key` currently holds a granted, not-yet-committed token. Otherwise registers it as waiting. */
    request(key, boss = false, tie = 0) {
      const held = holders.get(key);
      if (held) {
        if (held.state === STATE_GRANTED) { held.seen = cycle; return true; }
        return false; // already committed / recovering: do not queue a second token
      }
      const waiter = waiting.get(key);
      if (waiter) {
        waiter.seen = cycle;
        return false;
      }
      if (waiting.size + holders.size >= limits.maxTracked) return false;
      waiting.set(key, acquireEntry(key, Boolean(boss), tie));
      return false;
    },
    commit(key) {
      const held = holders.get(key);
      if (!held || held.state !== STATE_GRANTED) return false;
      held.state = STATE_COMMITTED;
      held.at = clock;
      return true;
    },
    finish(key, recovery = limits.recovery) {
      const held = holders.get(key);
      if (!held) return false;
      held.state = STATE_FINISHING;
      held.releaseAt = clock + Math.max(0, recovery);
      return true;
    },
    release(key) {
      const held = holders.get(key);
      if (held) dropHolder(held);
      const waiter = waiting.get(key);
      if (waiter) { waiting.delete(key); recycle(waiter); }
    },
    clear() {
      for (const entry of holders.values()) recycle(entry);
      for (const entry of waiting.values()) recycle(entry);
      holders.clear();
      waiting.clear();
      normalHolders = 0;
      bossHolders = 0;
    },
    /**
     * Advance game time. dt <= 0 (hitstop / pause) is a strict no-op so no
     * timer can expire while the world is frozen.
     * isValid(key) returning false releases that key immediately (dead, stunned,
     * invalid target ...).
     */
    update(dt, isValid = null, hasBoss = false) {
      if (!(dt > 0)) return;
      clock += dt;
      cycle++;
      bossPresent = Boolean(hasBoss);

      doomed.length = 0;
      for (const entry of holders.values()) {
        const expired = entry.state === STATE_GRANTED
          ? (entry.seen !== cycle - 1 || clock - entry.at > limits.grantTtl)
          : entry.state === STATE_FINISHING
            ? clock >= entry.releaseAt
            : false;
        if (expired || clock - entry.at > limits.commitTtl || (isValid && !isValid(entry.key))) doomed.push(entry);
      }
      for (let i = 0; i < doomed.length; i++) dropHolder(doomed[i]);

      candidates.length = 0;
      doomed.length = 0;
      for (const entry of waiting.values()) {
        if (entry.seen !== cycle - 1 || (isValid && !isValid(entry.key))) doomed.push(entry);
        else candidates.push(entry);
      }
      for (let i = 0; i < doomed.length; i++) { waiting.delete(doomed[i].key); recycle(doomed[i]); }
      doomed.length = 0;
      if (!candidates.length) return;

      const normalFree = normalCap() - normalHolders;
      const bossFree = limits.boss - bossHolders;
      if (normalFree > 0 || bossFree > 0) {
        if (candidates.length > 1) candidates.sort(compareWaiters);
        let nFree = normalFree;
        let bFree = bossFree;
        for (let i = 0; i < candidates.length && (nFree > 0 || bFree > 0); i++) {
          const entry = candidates[i];
          if (entry.boss ? bFree <= 0 : nFree <= 0) continue;
          waiting.delete(entry.key);
          entry.state = STATE_GRANTED;
          entry.at = clock;
          entry.seen = cycle; // fresh grant: the enemy renews next frame
          entry.lastGrant = ++grantSeq;
          lastGrantSeq.set(entry.key, entry.lastGrant);
          holders.set(entry.key, entry);
          if (entry.boss) { bossHolders++; bFree--; } else { normalHolders++; nFree--; }
        }
      }
      candidates.length = 0;
    },
    holds(key) { return holders.has(key); },
    stats() {
      return { normalHolders, bossHolders, waiting: waiting.size, holders: holders.size, clock };
    }
  };
}
