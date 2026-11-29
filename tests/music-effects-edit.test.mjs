import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";

async function createPlayer(t) {
  let lastAudio;
  const player = new MusicPlayerRuntime({
    repository: new MemoryMusicLibraryRepository(),
    backend: { configureUserMusicEffects(value) { lastAudio = value; } }
  });
  await player.initialize();
  t.after(() => player.dispose());
  return { player, audio: () => lastAudio, dirty: () => player.readModel.get("persistence").dirtyRevision };
}

test("draft DSP auditions never write settings; stale Apply/Cancel cannot overwrite later commands", async t => {
  const { player, audio, dirty } = await createPlayer(t);
  const original = player.readModel.get("effectsSettings");
  const revision = dirty();
  const changes = [];
  const unsubscribe = player.readModel.subscribe("effectsSettings", (_, rev) => changes.push(rev));
  const first = player.beginEffectsEdit();
  player.previewEffectsEdit(first, { eq: { preampDb: -4 } });
  assert.equal(audio().eq.preampDb, -4);
  assert.equal(player.readModel.get("effectsSettings"), original);
  assert.equal(dirty(), revision);
  const next = player.beginEffectsEdit();
  assert.equal(audio().eq.preampDb, original.eq.preampDb);
  player.previewEffectsEdit(next, { eq: { preampDb: -8 } });
  assert.equal(player.cancelEffectsEdit(first), false);
  assert.equal(audio().eq.preampDb, -8);
  await player.applyEffectsEdit(next);
  assert.equal(player.applyEffectsEdit(next), false);
  assert.equal(player.cancelEffectsEdit(next), false);
  assert.equal(dirty(), revision + 1);
  assert.deepEqual(changes, [changes[0], changes[0] + 1]);
  assert.throws(() => { player.readModel.get("effectsSettings").eq.bands[0].gainDb = 9; }, TypeError);
  unsubscribe();
  const third = player.beginEffectsEdit();
  player.previewEffectsEdit(third, { leveler: { enabled: true } });
  await player.updateSettings({ leveler: { targetLufs: -22 } });
  assert.equal(player.applyEffectsEdit(third), false);
  assert.equal(player.cancelEffectsEdit(third), false);
  assert.equal(audio().leveler.targetLufs, -22);
  assert.equal(changes.length, 2);
});

test("graphic/parametric bands stay independent; limiter and normalization keep committed safety until Apply", async t => {
  const { player, audio, dirty } = await createPlayer(t);
  const initial = player.readModel.get("effectsSettings");
  const initialRevision = dirty();
  const token = player.beginEffectsEdit();
  player.previewEffectsEdit(token, { eq: { mode: "parametric" } });
  const parametric = player.effectsEditSnapshot(token).eq.bands;
  assert.equal(parametric.length, 16);
  const bands = parametric.map((band, i) => i === 15 ? { ...band, gainDb: 5 } : band);
  player.previewEffectsEdit(token, { eq: { bands }, limiter: { enabled: !initial.limiter.enabled }, normalization: { enabled: !initial.normalization.enabled } });
  assert.equal(audio().eq.bands[15].gainDb, 5);
  assert.equal(audio().eq.graphic.bands.length, 15);
  assert.equal(audio().limiter.enabled, initial.limiter.enabled);
  assert.equal(audio().normalization.enabled, initial.normalization.enabled);
  assert.equal(dirty(), initialRevision);
  assert.equal(player.cancelEffectsEdit(token), true);
  assert.equal(player.readModel.get("effectsSettings"), initial);
  assert.equal(audio().eq.mode, initial.eq.mode);
  assert.equal(dirty(), initialRevision);
});
