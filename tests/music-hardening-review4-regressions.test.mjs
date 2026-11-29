import test from 'node:test';
import assert from 'node:assert/strict';
import {MusicPlayerRuntime} from '../src/audio3/music-player.js';
import {MemoryMusicLibraryRepository} from '../src/audio3/music-library.js';
import {createMusicHostAdapter} from '../src/audio3/music-host-adapter.js';

class Backend {
  async play(url, options) {
    const element = {
      paused: false,
      duration: 30,
      currentTime: 0,
      pause() { this.paused = true; },
      play() { this.paused = false; return Promise.resolve(); },
    };
    return {url, element, options, ended: false};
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
  await repository.addTracks([{id: 'a', name: 'a', size: 4, duration: 30}]);
  await repository.saveSettings({enabled: true, currentTrackId: 'a'});
  const runtime = new MusicPlayerRuntime({
    repository,
    backend: new Backend(),
    resolveTrackSource: async () => ({url: 'test://a', needsRevoke: false}),
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({runtime});
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted('F1', {runEpoch, floor: 1});
  t.after(() => runtime.dispose());
  return {runtime, adapter, handle: runtime.handle};
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}

const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

for (const action of ['select', 'enable', 'next']) {
  test(`${action} during an old resume must establish current AudioContext readiness`, async t => {
    const {runtime, handle} = await setup(t);
    const context = {state: 'suspended'};
    runtime.backend.context = context;
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);

    const oldUnlock = deferred();
    let unlockCalls = 0;
    let playCalls = 0;
    runtime.backend.unlock = () => {
      unlockCalls++;
      context.state = 'running';
      return Promise.resolve(true);
    };
    handle.element.play = () => {
      playCalls++;
      handle.element.paused = false;
      return Promise.resolve();
    };

    const oldResume = runtime.resumeActiveHandle({
      handle,
      trigger: 'gesture',
      gesture: true,
      explicit: true,
      unlock: () => oldUnlock.promise,
    });
    const oldResumeSettled = oldResume.then(value => ({value}), error => ({error}));
    await flush();

    const actionPromise = action === 'select'
      ? runtime.select('a', {userInitiated: true, modal: false})
      : action === 'enable'
        ? runtime.enable(true)
        : runtime.next({userInitiated: true, modal: false});
    await flush();
    const earlyContextState = context.state;
    const earlyStatus = runtime.resumeOutcome?.status;
    const earlyDemandId = runtime.playbackDemand?.id ?? null;
    const earlyOwnerDemandId = runtime.resumeOutcome?.owner?.demandId ?? null;

    // Release the old physical activation before awaiting either logical action.
    // This keeps the reproduction finite if the current-demand operation joins it.
    oldUnlock.reject(Object.assign(new Error('old activation failed'), {name: 'NotAllowedError'}));
    const [oldResult, actionResult] = await Promise.all([
      oldResumeSettled,
      actionPromise.then(value => ({value}), error => ({error})),
    ]);
    await flush();

    const retry = await runtime.retryWaitingForUserFromGesture({
      unlock: () => {
        context.state = 'running';
        return Promise.resolve(true);
      },
    });
    const observed = {
      action,
      actionResult,
      oldResult,
      earlyContextState,
      earlyStatus,
      earlyDemandId,
      earlyOwnerDemandId,
      contextState: context.state,
      unlockCalls,
      playCalls,
      retry,
      status: runtime.resumeOutcome?.status,
      playing: runtime.playing,
      paused: handle.element.paused,
    };
    console.log(JSON.stringify(observed));

    if (earlyContextState !== 'running') {
      assert.notEqual(earlyStatus, 'COMMITTED', 'suspended context is not readiness proof');
    }
    assert.equal(earlyOwnerDemandId, earlyDemandId, 'intermediate outcome belongs to the current explicit demand');
    assert.equal(actionResult.error, undefined, 'explicit action settles successfully');
    assert.equal(context.state, 'running', 'current demand retains a valid activation or retry path');
    assert.equal(runtime.playing, true, 'current same-handle demand is physically playing');
    assert.equal(handle.element.paused, false);
  });
}

for (const mode of ['unpause', 'duck']) {
  test(`WAITING_FOR_USER survives policy pause then ${mode} and remains gesture eligible`, async t => {
    const {runtime, adapter, handle} = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);

    let plays = 0;
    handle.element.play = () => {
      plays++;
      return Promise.reject(Object.assign(new Error('gesture needed'), {name: 'NotAllowedError'}));
    };
    await runtime.resumeActiveHandle({handle, trigger: 'visibility'});
    assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');

    adapter.updateHostFacts({scenePaused: true, userAudioPauseMode: 'pause'});
    adapter.updateHostFacts(mode === 'unpause'
      ? {scenePaused: false, userAudioPauseMode: 'pause'}
      : {scenePaused: true, userAudioPauseMode: 'duck'});
    await flush();

    const automaticPlays = plays;
    const beforeStatus = runtime.resumeOutcome?.status;
    const waitingOwner = runtime.resumeOutcome?.owner ?? null;
    const demandId = runtime.playbackDemand?.id ?? null;
    const observationRevision = runtime.mediaPauseObservation?.pauseRevision;
    const currentRevision = runtime.pauseRevision;
    handle.element.play = () => {
      plays++;
      handle.element.paused = false;
      return Promise.resolve();
    };
    let unlockCalls = 0;
    const retried = await runtime.retryWaitingForUserFromGesture({
      unlock: () => { unlockCalls++; return Promise.resolve(true); },
    });
    const observed = {
      mode,
      automaticPlays,
      beforeStatus,
      waitingOwnerDemandId: waitingOwner?.demandId ?? null,
      demandId,
      waitingOwnerPauseRevision: waitingOwner?.pauseRevision ?? null,
      observationRevision,
      currentRevision,
      retried,
      plays,
      unlockCalls,
      paused: handle.element.paused,
      playing: runtime.playing,
      status: runtime.resumeOutcome?.status,
    };
    console.log(JSON.stringify(observed));

    assert.equal(automaticPlays, 1, 'policy release must not make a non-gesture retry');
    assert.equal(retried, true, 'the next trusted gesture remains eligible');
    assert.equal(runtime.playing, true);
  });
}

test('control: running context permits latest acquisition despite old unlock rejection', async t => {
  const {runtime, handle} = await setup(t);
  runtime.backend.context = {state: 'running'};
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  const oldUnlock = deferred();
  const oldResume = runtime.resumeActiveHandle({
    handle,
    trigger: 'gesture',
    gesture: true,
    unlock: () => oldUnlock.promise,
  });
  const oldResumeSettled = oldResume.then(value => ({value}), error => ({error}));
  await flush();

  const actionPromise = runtime.select('a', {userInitiated: true, modal: false});
  await flush();
  oldUnlock.reject(Object.assign(new Error('old failure'), {name: 'NotAllowedError'}));
  const [oldResult, actionResult] = await Promise.all([
    oldResumeSettled,
    actionPromise.then(value => ({value}), error => ({error})),
  ]);
  assert.equal(actionResult.error, undefined);
  assert.equal(runtime.resumeOutcome.status, 'COMMITTED');
  assert.equal(runtime.playing, true);
  assert.equal(handle.element.paused, false);
  console.log(JSON.stringify({oldResult, actionResult, status: runtime.resumeOutcome.status, playing: runtime.playing}));
});

test('control: uninterrupted WAITING_FOR_USER retries once from a trusted gesture', async t => {
  const {runtime, handle} = await setup(t);
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  handle.element.play = () => Promise.reject(Object.assign(new Error('gesture needed'), {name: 'NotAllowedError'}));
  await runtime.resumeActiveHandle({handle, trigger: 'visibility'});
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');

  let plays = 0;
  let unlocks = 0;
  handle.element.play = () => { plays++; handle.element.paused = false; return Promise.resolve(); };
  const retried = await runtime.retryWaitingForUserFromGesture({
    unlock: () => { unlocks++; return Promise.resolve(true); },
  });
  assert.equal(retried, true);
  assert.equal(plays, 1);
  assert.equal(unlocks, 1);
  assert.equal(runtime.playing, true);
  console.log(JSON.stringify({retried, plays, unlocks, status: runtime.resumeOutcome.status, playing: runtime.playing}));
});
