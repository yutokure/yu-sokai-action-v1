// GF-F: bounded burst control for combat SFX. Pure (time is passed in), so it is deterministic to test.
//
// Old behaviour: every combat cue sharing one file went through one 80ms/6-deep queue, so a swing
// plus 20 hits could delay the last sound by ~0.5s. Now:
//   - cues are gated per GROUP (swing/impact/defeat/player-hit), not per file;
//   - swing/shot are never delayed (they are input feedback);
//   - other groups use a short stagger and a tiny pending cap, so worst-case delay is
//     STAGGER_MS * MAX_PENDING (60ms);
//   - a rolling time window caps how many combat voices may START across all groups; excess
//     low-priority cues are dropped (not queued). High-priority cues (heavy impact, boss defeat)
//     bypass the window cap AND the stagger queue, playing at the hit moment (upstream
//     aggregation keeps them to <= 1 per attack, so this stays bounded).

export const SFX_STAGGER_MS = 30;
export const SFX_STAGGER_MAX_PENDING = 2;
export const SFX_WINDOW_MS = 100;
export const SFX_WINDOW_VOICE_CAP = 4;
const HISTORY_LIMIT = 8;

export const SFX_GATE_CUES = Object.freeze({
  "attack.sword": Object.freeze({ group: "swing", stagger: false, priority: 1 }),
  "attack.gun": Object.freeze({ group: "swing", stagger: false, priority: 1 }),
  "combat.enemy-hit": Object.freeze({ group: "impact", stagger: true, priority: 0 }),
  "combat.enemy-hit-heavy": Object.freeze({ group: "impact", stagger: true, priority: 2 }),
  "combat.player-hit": Object.freeze({ group: "playerHit", stagger: true, priority: 1 }),
  "combat.enemy-defeat": Object.freeze({ group: "defeat", stagger: true, priority: 0 }),
  "combat.boss-defeat": Object.freeze({ group: "defeat", stagger: true, priority: 2 })
});

export function createSfxGate() {
  return { groups: new Map(), starts: [] };
}

export function isGatedCue(cue) {
  return Object.prototype.hasOwnProperty.call(SFX_GATE_CUES, cue);
}

/**
 * Decide what to do with a gated cue requested at `now` (ms).
 * Returns { action: "play" | "delay" | "drop", delay, group }.
 * "delay" reserves a pending slot: call releaseSfxGate(gate, group) when its timer fires.
 */
export function requestSfx(gate, cue, now) {
  const info = SFX_GATE_CUES[cue];
  if (!info) return { action: "play", delay: 0, group: null };
  const state = gate.groups.get(info.group) || { nextAt: 0, pending: 0 };
  // Top-priority cues (heavy impact, boss defeat) are the "strongest event": never queued behind others.
  const delay = info.stagger && info.priority < 2 ? Math.max(0, state.nextAt - now) : 0;
  const startAt = now + delay;
  const starts = gate.starts;
  while (starts.length && (starts[0] < startAt - SFX_WINDOW_MS || starts.length > HISTORY_LIMIT)) starts.shift();
  let inWindow = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] > startAt - SFX_WINDOW_MS) inWindow++;
  if (info.priority < 1 && inWindow >= SFX_WINDOW_VOICE_CAP) return { action: "drop", delay: 0, group: info.group };
  if (delay > 0 && state.pending >= SFX_STAGGER_MAX_PENDING) return { action: "drop", delay: 0, group: info.group };
  starts.push(startAt);
  if (starts.length > HISTORY_LIMIT) starts.shift();
  if (info.stagger) state.nextAt = startAt + SFX_STAGGER_MS;
  gate.groups.set(info.group, state);
  if (delay > 0) {
    state.pending += 1;
    return { action: "delay", delay, group: info.group };
  }
  return { action: "play", delay: 0, group: info.group };
}

export function releaseSfxGate(gate, group) {
  const state = gate.groups.get(group);
  if (state && state.pending > 0) state.pending -= 1;
}
