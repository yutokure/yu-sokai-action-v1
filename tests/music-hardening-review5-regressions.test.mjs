import test from 'node:test';
import assert from 'node:assert/strict';
import { MusicPlayerRuntime } from '../src/audio3/music-player.js';
import { MemoryMusicLibraryRepository } from '../src/audio3/music-library.js';
import { createMusicHostAdapter } from '../src/audio3/music-host-adapter.js';

class Backend {
  async play(url, options) {
    const element = {
      paused: false,
      duration: 30,
      currentTime: 0,
      pause() { this.paused = true; },
      play() { this.paused = false; return Promise.resolve(); },
    };
    return { url, element, options, ended: false };
  }

  stop(handle) { handle.ended = true; handle.element.pause(); return Promise.resolve(); }
  onEnded() {}
  onMediaPause() {}
  setBusGain() {}
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

async function setup(t) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{ id: 'a', name: 'a', size: 4, duration: 30 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: 'a' });
  const runtime = new MusicPlayerRuntime({
    repository,
    backend: new Backend(),
    resolveTrackSource: async () => ({ url: 'test://a', needsRevoke: false }),
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted('F1', { runEpoch, floor: 1 });
  t.after(() => runtime.dispose());
  const handle = runtime.handle;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  return { runtime, adapter, handle };
}

const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

const action = (runtime, operation) => operation === 'select'
  ? runtime.select('a', { userInitiated: true, modal: false })
  : operation === 'enable'
    ? runtime.enable(true)
    : runtime.next({ userInitiated: true, modal: false });

function abortingMedia(handle) {
  let rejectOld;
  let resolveOld;
  let plays = 0;
  let pauses = 0;
  const old = new Promise((resolve, reject) => {
    resolveOld = resolve;
    rejectOld = reject;
  });
  handle.element.play = () => {
    plays++;
    handle.element.paused = false;
    return plays === 1 ? old : Promise.resolve();
  };
  handle.element.pause = () => {
    handle.element.paused = true;
    pauses++;
    if (plays === 1) queueMicrotask(() => rejectOld(Object.assign(
      new Error('pause aborted pending media play'),
      { name: 'AbortError' },
    )));
  };
  return { get plays() { return plays; }, get pauses() { return pauses; }, resolveOld };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function sequencedMedia(handle, second = deferred()) {
  const first = deferred();
  let plays = 0;
  let pauses = 0;
  handle.element.play = () => {
    plays += 1;
    handle.element.paused = false;
    return plays === 1 ? first.promise : second.promise;
  };
  handle.element.pause = () => { pauses += 1; handle.element.paused = true; };
  return { first, second, get plays() { return plays; }, get pauses() { return pauses; } };
}

for (const policy of ['user', 'scene']) {
  for (const operation of ['select', 'enable', 'next']) {
    test(`${policy} pause invalidates the physical media leg before ${operation} joins it`, async (t) => {
      const { runtime, adapter, handle } = await setup(t);
      const media = abortingMedia(handle);
      const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
      assert.equal(handle.element.paused, false);
      if (policy === 'user') runtime.setUserPaused(true);
      else {
        adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
        adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
      }
      const latest = action(runtime, operation);
      assert.equal(media.plays, 2, 'fresh play starts synchronously in the explicit action stack');
      assert.ok(runtime.mediaStartOperations.get(handle)?.size >= 1, 'physical attempts remain tracked');
      const validity = runtime.mediaStartValidityEpoch(handle);
      await runtime.onExternalMediaPause(handle); // delayed expected pause event
      assert.equal(runtime.mediaStartValidityEpoch(handle), validity);
      const [, result] = await Promise.all([old, latest]);
      await flush();
      console.log(JSON.stringify({
        policy,
        operation,
        result,
        plays: media.plays,
        pauses: media.pauses,
        paused: handle.element.paused,
        playing: runtime.playing,
        status: runtime.resumeOutcome?.status,
      }));
      assert.equal(result, true, 'new authorized action must use a fresh media attempt after actual pause');
      assert.equal(media.plays, 2);
      assert.equal(runtime.handle, handle);
      assert.equal(handle.element.paused, false);
      assert.equal(runtime.playing, true);
    });
  }
}

test('control: same-handle demand change without actual pause joins the still-valid leg', async (t) => {
  const { runtime, handle } = await setup(t);
  const media = abortingMedia(handle);
  const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  const latest = action(runtime, 'select');
  media.resolveOld();
  const [, result] = await Promise.all([old, latest]);
  await flush();
  assert.equal(result, true);
  assert.equal(media.plays, 1);
  assert.equal(media.pauses, 0);
  assert.equal(runtime.playing, true);
});

test('control: waiting for old Abort to settle removes the old leg before the fresh action', async (t) => {
  const { runtime, handle } = await setup(t);
  const media = abortingMedia(handle);
  const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  runtime.setUserPaused(true);
  await old;
  await flush();
  const result = await action(runtime, 'select');
  await flush();
  assert.equal(result, true);
  assert.equal(media.plays, 2);
  assert.equal(runtime.playing, true);
});

for (const settleOld of ['AbortError', 'NotAllowedError', 'fulfill']) {
  for (const boundary of ['new-pending', 'new-success']) {
    test(`late old ${settleOld} cannot affect current owner ${boundary}`, async (t) => {
      const { runtime, handle } = await setup(t);
      const media = sequencedMedia(handle);
      const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
      runtime.setUserPaused(true);
      await old;
      runtime.setUserPaused(false, { reconcile: false });
      const current = action(runtime, 'select');
      assert.equal(media.plays, 2);
      assert.equal(runtime.resumeOutcome.status, 'RESUMING');
      if (boundary === 'new-pending') {
      if (settleOld !== 'fulfill') media.first.reject(Object.assign(new Error('old error'), { name: settleOld }));
        else media.first.resolve(true);
        await flush();
        assert.equal(runtime.mediaStartOperations.get(handle)?.size, 1, 'old finally removes only its attempt');
        assert.equal(runtime.resumeOutcome.status, 'RESUMING');
        assert.equal(runtime.mediaStartReceipts.get(handle), undefined);
        assert.equal(runtime.playing, false);
      }
      media.second.resolve(true);
      assert.equal(await current, true);
      await flush();
      const receipt = runtime.mediaStartReceipts.get(handle);
      assert.equal(runtime.resumeOutcome.status, 'COMMITTED');
      assert.equal(runtime.playing, true);
      if (boundary === 'new-success') {
        if (settleOld !== 'fulfill') media.first.reject(Object.assign(new Error('late old error'), { name: settleOld }));
        else media.first.resolve(true);
        await flush();
      }
      assert.equal(runtime.mediaStartReceipts.get(handle), receipt);
      assert.equal(runtime.mediaStartReceipt(handle).operationId, receipt.operationId);
      assert.equal(runtime.resumeOutcome.status, 'COMMITTED');
      assert.equal(runtime.playing, true);
    });
  }
}

for (const [failure, expected] of [['NotAllowedError', 'WAITING_FOR_USER'], ['AbortError', 'INTERRUPTED'], ['Error', 'FAILED']]) {
  test(`fresh ${failure} remains current and old success is not borrowed`, async (t) => {
    const { runtime, handle } = await setup(t);
    const media = sequencedMedia(handle);
    const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
    runtime.setUserPaused(true);
    await old;
    runtime.setUserPaused(false, { reconcile: false });
    const current = action(runtime, 'select');
    media.first.resolve(true);
    await flush();
    media.second.reject(Object.assign(new Error('current media failure'), { name: failure }));
    assert.equal(await current, false);
    await flush();
    assert.equal(runtime.resumeOutcome.status, expected);
    if (expected === 'WAITING_FOR_USER') assert.ok(runtime.gestureWaitOwner);
    assert.equal(runtime.playing, false);
    assert.equal(runtime.mediaStartReceipt(handle), null);
  });
}

test('gain and duck updates leave a valid shared physical leg untouched', async (t) => {
  const { runtime, handle } = await setup(t);
  const media = abortingMedia(handle);
  const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  runtime.setHostDuckFactor(0.5);
  runtime.setHandoffGain(0.5);
  const latest = action(runtime, 'select');
  media.resolveOld();
  assert.equal(await latest, true);
  await old;
  assert.equal(media.plays, 1);
  assert.equal(media.pauses, 0);
});

test('logical cancellation settles while old physical work remains tracked and new work starts', async (t) => {
  const { runtime, handle } = await setup(t);
  const media = sequencedMedia(handle);
  const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  runtime.setUserPaused(true);
  assert.equal(await old, false, 'logical owner cancellation does not wait for old physical promise');
  assert.equal(runtime.mediaStartOperations.get(handle)?.size, 1);
  runtime.setUserPaused(false, { reconcile: false });
  const current = action(runtime, 'select');
  assert.equal(media.plays, 2);
  assert.equal(runtime.mediaStartOperations.get(handle)?.size, 2);
  media.second.resolve(true);
  assert.equal(await current, true);
  await flush();
  assert.equal(runtime.mediaStartOperations.get(handle)?.size, 1, 'unsettled old attempt remains bounded and tracked');
  media.first.reject(Object.assign(new Error('released old abort'), { name: 'AbortError' }));
  await flush();
  assert.equal(runtime.mediaStartOperations.has(handle), false);
  assert.equal(runtime.playing, true);
});
