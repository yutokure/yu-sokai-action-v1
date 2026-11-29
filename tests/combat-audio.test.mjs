import test from "node:test";
import assert from "node:assert/strict";
import {
  COMBAT_CUES, attackCueForWeapon, beginAudioBatch, createAudioBatch, impactCueForTier,
  recordAudioDefeat, recordAudioImpact, resolveAudioBatch
} from "../src/combat-audio.js";
import {
  SFX_GATE_CUES, SFX_STAGGER_MAX_PENDING, SFX_STAGGER_MS, SFX_WINDOW_MS, SFX_WINDOW_VOICE_CAP,
  createSfxGate, releaseSfxGate, requestSfx
} from "../src/audio3/sfx-burst-gate.js";
import { SFX_FILES, SFX_PLAYBACK_RATES } from "../src/audio3/core-audio-assets.js";
import { AUDIO_CUES } from "../src/audio.js";

function run(fn) {
  const batch = createAudioBatch();
  beginAudioBatch(batch);
  fn(batch);
  const out = [];
  resolveAudioBatch(batch, out);
  return out;
}

test("attack cue depends on weapon only and is distinct from every impact/defeat cue", () => {
  assert.equal(attackCueForWeapon("sword"), COMBAT_CUES.swing);
  assert.equal(attackCueForWeapon("gun"), COMBAT_CUES.shot);
  const attack = new Set([COMBAT_CUES.swing, COMBAT_CUES.shot]);
  for (const cue of [COMBAT_CUES.impact, COMBAT_CUES.heavyImpact, COMBAT_CUES.defeat, COMBAT_CUES.bossDefeat, COMBAT_CUES.playerHit]) {
    assert.ok(!attack.has(cue));
  }
});

test("miss (sword or gun) produces no impact and no defeat sound", () => {
  assert.deepEqual(run(() => {}), []);
});

test("single normal hit -> one normal impact; strong/boss tiers -> heavy impact", () => {
  assert.deepEqual(run(b => recordAudioImpact(b, "normal")), [COMBAT_CUES.impact]);
  for (const tier of ["strong", "boss", "bossBreak", "bossDefeat"]) {
    assert.equal(impactCueForTier(tier), COMBAT_CUES.heavyImpact, tier);
    assert.deepEqual(run(b => recordAudioImpact(b, tier)), [COMBAT_CUES.heavyImpact], tier);
  }
  assert.equal(impactCueForTier("normal"), COMBAT_CUES.impact);
  assert.equal(impactCueForTier("defeat"), COMBAT_CUES.impact);
});

test("sword multi-hit: strongest impact wins, one impact only", () => {
  const out = run(b => {
    recordAudioImpact(b, "normal"); recordAudioImpact(b, "strong"); recordAudioImpact(b, "normal");
  });
  assert.deepEqual(out, [COMBAT_CUES.heavyImpact]);
});

test("20 simultaneous weak kills -> exactly one impact and one defeat sound", () => {
  const out = run(b => {
    for (let i = 0; i < 20; i++) { recordAudioImpact(b, "defeat"); recordAudioDefeat(b); }
  });
  assert.deepEqual(out, [COMBAT_CUES.impact, COMBAT_CUES.defeat]);
});

test("boss hit then boss defeat in one attack: heavy impact + boss defeat (boss beats plain defeat)", () => {
  assert.deepEqual(run(b => { recordAudioImpact(b, "bossDefeat"); recordAudioDefeat(b, { boss: true }); }),
    [COMBAT_CUES.heavyImpact, COMBAT_CUES.bossDefeat]);
  assert.deepEqual(run(b => {
    recordAudioImpact(b, "defeat"); recordAudioDefeat(b);
    recordAudioImpact(b, "bossDefeat"); recordAudioDefeat(b, { boss: true });
  }), [COMBAT_CUES.heavyImpact, COMBAT_CUES.bossDefeat]);
});

test("resolve resets the batch so a following miss is silent", () => {
  const batch = createAudioBatch();
  recordAudioImpact(batch, "strong"); recordAudioDefeat(batch, { boss: true });
  assert.equal(resolveAudioBatch(batch, []), 2);
  assert.equal(resolveAudioBatch(batch, []), 0);
});

test("every combat cue maps to an existing file; roles differ by cue and pitch", () => {
  for (const cue of Object.values(COMBAT_CUES)) assert.ok(SFX_FILES[cue], cue);
  assert.equal(AUDIO_CUES.enemyHitHeavy, COMBAT_CUES.heavyImpact);
  assert.equal(AUDIO_CUES.bossDefeat, COMBAT_CUES.bossDefeat);
  const key = cue => `${SFX_FILES[cue]}@${SFX_PLAYBACK_RATES[cue] || 1}`;
  const keys = Object.values(COMBAT_CUES).map(key);
  assert.equal(new Set(keys).size, keys.length, "no two roles share file+pitch");
  assert.ok(SFX_PLAYBACK_RATES[COMBAT_CUES.heavyImpact] < 1);
});

test("swing is never delayed or dropped by a burst of impacts", () => {
  const gate = createSfxGate();
  for (let i = 0; i < 50; i++) requestSfx(gate, COMBAT_CUES.impact, 1000);
  assert.deepEqual(requestSfx(gate, COMBAT_CUES.swing, 1000), { action: "play", delay: 0, group: "swing" });
  assert.equal(requestSfx(gate, COMBAT_CUES.shot, 1000).action, "play");
});

test("burst of 10000 impact requests: delay and pending stay bounded, nothing grows", () => {
  const gate = createSfxGate();
  let maxDelay = 0; let delayed = 0;
  for (let i = 0; i < 10000; i++) {
    const r = requestSfx(gate, COMBAT_CUES.defeat, 5000);
    if (r.action === "delay") { delayed++; maxDelay = Math.max(maxDelay, r.delay); }
  }
  assert.ok(delayed <= SFX_STAGGER_MAX_PENDING);
  assert.ok(maxDelay <= SFX_STAGGER_MS * SFX_STAGGER_MAX_PENDING);
  assert.ok(gate.starts.length <= 8);
  assert.ok(gate.groups.get("defeat").pending <= SFX_STAGGER_MAX_PENDING);
});

test("stagger is short (<=35ms) and pending slots are released", () => {
  assert.ok(SFX_STAGGER_MS <= 35 && SFX_STAGGER_MS >= 20);
  const gate = createSfxGate();
  assert.equal(requestSfx(gate, COMBAT_CUES.playerHit, 0).action, "play");
  const second = requestSfx(gate, COMBAT_CUES.playerHit, 0);
  assert.deepEqual([second.action, second.delay], ["delay", SFX_STAGGER_MS]);
  assert.equal(gate.groups.get("playerHit").pending, 1);
  releaseSfxGate(gate, "playerHit");
  assert.equal(gate.groups.get("playerHit").pending, 0);
  releaseSfxGate(gate, "playerHit");
  assert.equal(gate.groups.get("playerHit").pending, 0);
});

test("rolling window caps low-priority voices but never drops heavy impact or boss defeat", () => {
  const gate = createSfxGate();
  const results = [];
  for (let i = 0; i < SFX_WINDOW_VOICE_CAP + 3; i++) results.push(requestSfx(gate, COMBAT_CUES.impact, 0).action);
  assert.ok(results.includes("drop"));
  assert.ok(results.filter(a => a !== "drop").length <= SFX_WINDOW_VOICE_CAP);
  assert.notEqual(requestSfx(gate, COMBAT_CUES.heavyImpact, 0).action, "drop");
  assert.notEqual(requestSfx(gate, COMBAT_CUES.bossDefeat, 0).action, "drop");
  // after the window passes, normal impacts play immediately again
  assert.equal(requestSfx(gate, COMBAT_CUES.impact, 10 * SFX_WINDOW_MS).action, "play");
});

test("ungated cues pass straight through; gate table covers every combat cue", () => {
  assert.deepEqual(requestSfx(createSfxGate(), "ui.menu", 0), { action: "play", delay: 0, group: null });
  for (const cue of Object.values(COMBAT_CUES)) assert.ok(SFX_GATE_CUES[cue], cue);
});
