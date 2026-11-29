import test from 'node:test';
import assert from 'node:assert/strict';
import { MusicPlayerRuntime } from '../src/audio3/music-player.js';
import { MemoryMusicLibraryRepository } from '../src/audio3/music-library.js';
import { ModAudioManager3 } from '../src/audio3/audio-manager.js';
import { createMusicHostAdapter, musicControlOutcome } from '../src/audio3/music-host-adapter.js';

const flush = async (turns = 30) => {
  for (let i = 0; i < turns; i++) await Promise.resolve();
};

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

class TestBackend {
  constructor({ contextRequired = true, contextState = 'running' } = {}) {
    this.musicContextRequired = contextRequired;
    this.musicContextGeneration = 1;
    if (contextRequired) this.context = { state: contextState };
    this.backendPlayCalls = 0;
    this.backendStopCalls = 0;
    this.unlockCalls = 0;
    this.sourcePlayCalls = 0;
    this.gainCalls = [];
    this.onUnlock = null;
    this.lastHandle = null;
  }

  async play(url, options) {
    this.backendPlayCalls++;
    const backend = this;
    const element = {
      paused: false,
      duration: 30,
      currentTime: 0,
      readyState: 4,
      pauseCalls: 0,
      pause() { this.paused = true; this.pauseCalls++; },
      play() {
        backend.sourcePlayCalls++;
        this.paused = false;
        return Promise.resolve();
      }
    };
    const handle = { url, element, options, ended: false };
    this.lastHandle = handle;
    return handle;
  }

  async unlock() {
    this.unlockCalls++;
    if (this.onUnlock) return this.onUnlock();
    if (this.context?.state === 'suspended' || this.context?.state === 'interrupted') this.context.state = 'running';
    return true;
  }

  stop(handle) {
    this.backendStopCalls++;
    handle.ended = true;
    handle.element?.pause?.();
    return Promise.resolve();
  }

  onEnded() {}
  onMediaPause() {}
  setBusGain(bus, value) { this.gainCalls.push([bus, value]); }
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

async function setup(t, {
  tracks = [{ id: 'a', name: 'a', size: 4, duration: 30 }],
  contextRequired = true,
  contextState = 'running',
  backend: suppliedBackend = null,
  resolveTrackSource = null,
  runtimeOptions = {}
} = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(tracks);
  await repository.saveSettings({ enabled: true, currentTrackId: tracks[0]?.id || null });
  const backend = suppliedBackend || new TestBackend({ contextRequired, contextState });
  let sourceCalls = 0;
  // These acceptance cases drive Promise order directly. Keep production
  // attempt-deadline timers inert so a deliberately held physical operation
  // cannot keep this Node process alive after the fixture is disposed.
  let timerId = 0;
  const runtime = new MusicPlayerRuntime({
    repository,
    backend,
    resolveTrackSource: async (...args) => {
      sourceCalls++;
      return resolveTrackSource
        ? resolveTrackSource(...args, sourceCalls)
        : { url: `test://${sourceCalls}`, needsRevoke: false };
    },
    clock: {
      now: () => globalThis.performance?.now?.() ?? Date.now(),
      setTimeout: () => ({ id: ++timerId }),
      clearTimeout: () => {},
      isVisible: () => true
    },
    ...runtimeOptions
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted('F1', { runEpoch, floor: 1 });
  t.after(() => runtime.dispose());
  return {
    runtime,
    adapter,
    backend,
    handle: runtime.handle,
    get sourceCalls() { return sourceCalls; }
  };
}

function assertCurrentOwner(runtime, adapter, status) {
  assert.equal(runtime.resumeOutcome?.status, status, `Runtime status is ${status}`);
  assert.equal(runtime.resumeOutcome?.owner?.demandId, runtime.playbackDemand?.id,
    'the public resume owner follows the live demand');
  assert.equal(runtime.resumeOutcome?.owner?.contextGeneration,
    Number(runtime.backend.musicContextGeneration ?? 0), 'the outcome names the live context generation');
  assert.equal(adapter.snapshot().contextGeneration, Number(runtime.backend.musicContextGeneration ?? 0),
    'HostAdapter reports the same current context generation');
}

function selectAction(runtime, action) {
  if (action === 'select') return runtime.select('a', { userInitiated: true, modal: false });
  if (action === 'enable') return runtime.enable(true);
  return runtime.next({ userInitiated: true, modal: false });
}

for (const action of ['select', 'enable', 'next']) {
  test(`MHR-18 A1 ${action}: pending old activation cannot commit suspended current context`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = 'suspended';
    runtime.onAudioContextStateChange('suspended');
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);

    const oldUnlock = deferred();
    const old = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: () => oldUnlock.promise
    });
    await flush();
    const currentUnlock = deferred();
    backend.onUnlock = () => currentUnlock.promise.then(value => {
      if (value === true) backend.context.state = 'running';
      return value;
    });
    const current = selectAction(runtime, action);
    await flush();

    assertCurrentOwner(runtime, adapter, 'RESUMING');
    assert.equal(backend.context.state, 'suspended');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
    assert.ok(runtime.mediaStartReceipt(handle), 'the prior media leg cannot certify a suspended context');
    assert.equal(handle.element.paused, false);

    oldUnlock.reject(Object.assign(new Error('obsolete activation'), { name: 'NotAllowedError' }));
    await old;
    await flush();
    assertCurrentOwner(runtime, adapter, 'RESUMING');
    currentUnlock.resolve(true);
    assert.equal(await current, true);
    await flush();
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  });
}

for (const oldResult of ['resolve', 'reject']) {
  test(`MHR-18 A2 old unlock ${oldResult} is isolated and current NotAllowed remains retryable`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = 'suspended';
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const oldUnlock = deferred();
    const old = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: () => oldUnlock.promise
    });
    await flush();

    const currentUnlock = deferred();
    backend.onUnlock = () => currentUnlock.promise;
    const current = runtime.select('a', { userInitiated: true, modal: false });
    await flush();
    oldResult === 'resolve'
      ? oldUnlock.resolve(true)
      : oldUnlock.reject(Object.assign(new Error('old denied'), { name: 'NotAllowedError' }));
    await old;
    await flush();
    assertCurrentOwner(runtime, adapter, 'RESUMING');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);

    currentUnlock.reject(Object.assign(new Error('current activation denied'), { name: 'NotAllowedError' }));
    assert.equal(await current, false);
    await flush();
    assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
    assert.equal(runtime.publicGestureWaitOwner()?.reason, 'context-activation-required');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);

    handle.element.play = () => { backend.sourcePlayCalls++; handle.element.paused = false; return Promise.resolve(); };
    const retry = await runtime.retryWaitingForUserFromGesture({
      unlock: async () => { backend.context.state = 'running'; return true; }
    });
    assert.equal(retry, true);
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
  });
}

for (const action of ['select', 'enable', 'next']) {
  test(`MHR-18 A3 ${action}: explicit demand joins pending media.play without early readiness`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const media = deferred();
    let plays = 0;
    handle.element.play = () => { plays++; handle.element.paused = false; return media.promise; };
    const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
    await flush();
    assert.equal(runtime.resumeOutcome.status, 'RESUMING');

    const current = selectAction(runtime, action);
    await flush();
    assertCurrentOwner(runtime, adapter, 'RESUMING');
    assert.equal(runtime.physicalReadinessSnapshot(handle).mediaReady, false,
      'paused=false without settled play() has no media receipt');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
    assert.equal(plays, 1, 'same-handle current owner joins one physical media leg');
    assert.equal(backend.backendPlayCalls, 1);

    media.resolve(true);
    await Promise.all([old, current]);
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  });
}

for (const outcome of ['success', 'NotAllowedError', 'AbortError', 'track-error']) {
  test(`MHR-18 A4 deferred media leg classifies current owner result: ${outcome}`, async t => {
    const { runtime, adapter, handle } = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const media = deferred();
    let plays = 0;
    handle.element.play = () => { plays++; handle.element.paused = false; return media.promise; };
    const old = runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
    await flush();
    const current = runtime.select('a', { userInitiated: true, modal: false });
    await flush();
    assertCurrentOwner(runtime, adapter, 'RESUMING');
    assert.equal(plays, 1);

    if (outcome === 'success') media.resolve(true);
    else if (outcome === 'NotAllowedError') media.reject(Object.assign(new Error('blocked'), { name: outcome }));
    else if (outcome === 'AbortError') media.reject(Object.assign(new Error('aborted'), { name: outcome }));
    else media.reject(Object.assign(new Error('track source failed'), { code: 'MEDIA_TRACK_ERROR' }));
    const currentValue = await current;
    await old;
    if (outcome === 'success') {
      assert.equal(currentValue, true);
      assertCurrentOwner(runtime, adapter, 'COMMITTED');
      assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
    } else if (outcome === 'NotAllowedError') {
      assert.equal(currentValue, false);
      assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
      assert.equal(runtime.publicGestureWaitOwner()?.demandId, runtime.playbackDemand.id);
      assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
    } else if (outcome === 'AbortError') {
      assert.equal(currentValue, false);
      assertCurrentOwner(runtime, adapter, 'INTERRUPTED');
      assert.equal(runtime.publicGestureWaitOwner(), null);
    } else {
      assert.equal(currentValue, false);
      assertCurrentOwner(runtime, adapter, 'FAILED');
      assert.equal(runtime.resumeOutcome.errorCode, 'MEDIA_TRACK_ERROR');
      assert.equal(runtime.publicGestureWaitOwner(), null);
    }
  });
}

test('MHR-18 A5 confirmed same-handle playback adopts current demand without transport work', async t => {
  const context = await setup(t);
  const { runtime, adapter, backend, handle } = context;
  const before = { sources: context.sourceCalls, backend: backend.backendPlayCalls, media: backend.sourcePlayCalls, unlock: backend.unlockCalls };
  assert.equal(await runtime.select('a', { userInitiated: true, modal: false }), true);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  assert.deepEqual({ sources: context.sourceCalls, backend: backend.backendPlayCalls, media: backend.sourcePlayCalls, unlock: backend.unlockCalls }, before);
});

for (const first of ['media', 'unlock']) {
  test(`MHR-18 A6 ${first}-first: both current legs are required before COMMITTED`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = 'suspended';
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const media = deferred();
    const unlock = deferred();
    let plays = 0;
    handle.element.play = () => { plays++; handle.element.paused = false; return media.promise; };
    const operation = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: () => unlock.promise.then(value => { if (value) backend.context.state = 'running'; return value; })
    });
    await flush();
    assertCurrentOwner(runtime, adapter, 'RESUMING');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);

    if (first === 'media') {
      media.resolve(true);
      await flush();
      assert.equal(runtime.resumeOutcome.status, 'RESUMING');
      assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
      unlock.resolve(true);
    } else {
      backend.context.state = 'running';
      unlock.resolve(true);
      await flush();
      assert.equal(runtime.resumeOutcome.status, 'RESUMING');
      assert.equal(runtime.physicalReadinessSnapshot(handle).mediaReady, false);
      media.resolve(true);
    }
    assert.equal(await operation, true);
    assert.equal(plays, 1);
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  });
}

for (const { label, state, unlockResult } of [
  { label: 'fulfilled false', state: 'suspended', unlockResult: false },
  { label: 'true with suspended context', state: 'suspended', unlockResult: true },
  { label: 'closed required context', state: 'closed', unlockResult: true },
  { label: 'unknown required context', state: 'unknown', unlockResult: true }
]) {
  test(`MHR-18 A7 ${label} cannot manufacture AudioContext readiness`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = state;
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    let plays = 0;
    handle.element.play = () => { plays++; handle.element.paused = false; return Promise.resolve(true); };
    const result = await runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: async () => unlockResult
    });
    assert.equal(result, false);
    assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
    assert.equal(runtime.physicalReadinessSnapshot(handle).contextReady, false);
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
    assert.equal(handle.element.paused, true, 'failed readiness releases media output');
    assert.equal(plays, 1);
    assert.ok(runtime.publicGestureWaitOwner()?.reason);
    if (state === 'suspended' && unlockResult === false) {
      assert.equal(runtime.publicGestureWaitOwner()?.reason, 'context-activation-required');
    }
  });
}

for (const change of ['identity', 'generation']) {
  test(`MHR-18 A8 late C1 completion cannot certify C2 ${change}`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = 'suspended';
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const oldUnlock = deferred();
    let plays = 0;
    handle.element.play = () => { plays++; handle.element.paused = false; return Promise.resolve(true); };
    const old = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: () => oldUnlock.promise
    });
    await flush();
    const oldContext = backend.context;
    if (change === 'identity') backend.context = { state: 'running' };
    else {
      backend.musicContextGeneration++;
      backend.context.state = 'running';
    }
    runtime.onAudioContextStateChange('running');
    await flush();
    assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
    assert.equal(runtime.physicalReadinessSnapshot(handle).contextIdentity, backend.context);
    assert.equal(runtime.physicalReadinessSnapshot(handle).contextGeneration, backend.musicContextGeneration);
    assert.equal(runtime.physicalReadinessSnapshot(handle).mediaReady, false,
      'the C1 media receipt is not transferred to the current C2 owner');
    oldUnlock.resolve(true);
    await old;
    await flush();
    assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);

    const retried = await runtime.retryWaitingForUserFromGesture({ unlock: async () => true });
    assert.equal(retried, true);
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    assert.equal(runtime.physicalReadinessSnapshot(handle).contextIdentity, backend.context);
    assert.equal(runtime.physicalReadinessSnapshot(handle).contextGeneration, backend.musicContextGeneration);
    assert.equal(plays, 2, 'current C2 owner establishes its own media-start receipt');
    if (change === 'identity') assert.notEqual(backend.context, oldContext);
    else assert.equal(backend.context, oldContext, 'generation change is observed on the same context identity');
  });
}

function fakeAudioContext(state = 'running') {
  const param = (value = 1) => ({
    value,
    setValueAtTime() {},
    setTargetAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {}
  });
  const node = () => ({
    gain: param(), delayTime: param(0), frequency: param(1000), Q: param(1),
    connect() {}, disconnect() {},
    set curve(value) { this._curve = value; }, get curve() { return this._curve; }
  });
  return {
    state,
    currentTime: 0,
    sampleRate: 48000,
    destination: node(),
    listeners: new Map(),
    createGain: node,
    createWaveShaper: node,
    createDelay: node,
    addEventListener(name, callback) { this.listeners.set(name, callback); },
    resumeCalls: 0,
    resumeGate: null,
    resume() {
      this.resumeCalls++;
      const gate = this.resumeGate;
      if (!gate) { this.state = 'running'; return Promise.resolve(); }
      return gate.promise.then(value => { if (value) this.state = 'running'; return value; });
    }
  };
}

function attachTestMediaHandle(backend) {
  backend.play = async (url, options) => {
    const element = {
      paused: false, duration: 30, currentTime: 0, readyState: 4,
      pause() { this.paused = true; },
      play() { this.paused = false; return Promise.resolve(); }
    };
    return { url, element, options, ended: false };
  };
  backend.stop = () => Promise.resolve();
  return backend;
}

test('MHR-18 A8 AudioManager integration reads actual musicContextGeneration', async t => {
  const contexts = [fakeAudioContext('running'), fakeAudioContext('running')];
  const manager = attachTestMediaHandle(new ModAudioManager3({ audioContextFactory: () => contexts.shift() }));
  const first = manager.ensureContext();
  assert.equal(manager.musicContextGeneration, 1);
  assert.equal(manager.context, first);
  const fixture = await setup(t, { backend: manager });
  assert.equal(fixture.runtime.audioContextSnapshot().identity, first);
  assert.equal(fixture.runtime.audioContextSnapshot().generation, 1);

  first.state = 'closed';
  const second = manager.ensureContext();
  assert.notEqual(second, first);
  assert.equal(manager.musicContextGeneration, 2);
  fixture.runtime.onAudioContextStateChange('running');
  assert.equal(fixture.runtime.audioContextSnapshot().identity, second);
  assert.equal(fixture.runtime.audioContextSnapshot().generation, 2);
  assert.equal(fixture.runtime.physicalReadinessSnapshot(fixture.handle).ready, false,
    'a real AudioManager context replacement invalidates the old media receipt');
});

test('MHR-18 A9 explicitly context-free backend uses media evidence; missing required context stays unknown', async t => {
  const mediaOnly = await setup(t, { contextRequired: false });
  assert.equal(await mediaOnly.runtime.select('a', { userInitiated: true, modal: false }), true);
  assert.equal(mediaOnly.runtime.audioContextSnapshot().required, false);
  assert.equal(mediaOnly.runtime.physicalReadinessSnapshot(mediaOnly.handle).ready, true);

  const required = await setup(t);
  required.backend.musicContextRequired = true;
  required.backend.context = null;
  required.handle.element.paused = true;
  await required.runtime.onExternalMediaPause(required.handle);
  required.backend.unlock = async () => true;
  assert.equal(await required.runtime.resumeActiveHandle({
    handle: required.handle, trigger: 'gesture', gesture: true, explicit: true
  }), false);
  assert.equal(required.runtime.audioContextSnapshot().required, true);
  assert.equal(required.runtime.audioContextSnapshot().state, 'unknown');
  assert.equal(required.runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.equal(required.runtime.physicalReadinessSnapshot(required.handle).ready, false);
});

for (const policyChange of ['unpause', 'duck']) {
  test(`MHR-18 B1 WAITING survives scene pause then ${policyChange} without another media attempt`, async t => {
    const { runtime, adapter, handle } = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    let plays = 0;
    handle.element.play = () => {
      plays++;
      if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
      handle.element.paused = false;
      return Promise.resolve();
    };
    await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
    const waiting = runtime.publicGestureWaitOwner();
    assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
    adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
    adapter.updateHostFacts(policyChange === 'unpause'
      ? { scenePaused: false, userAudioPauseMode: 'pause' }
      : { scenePaused: true, userAudioPauseMode: 'duck' });
    await flush();
    assert.equal(plays, 1);
    assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
    const currentWaiting = runtime.publicGestureWaitOwner();
    assert.equal(currentWaiting?.demandId, waiting?.demandId);
    assert.equal(currentWaiting?.reason, waiting?.reason);
    assert.equal(currentWaiting?.errorCode, waiting?.errorCode);
    assert.equal(currentWaiting?.pauseRevision, runtime.pauseRevision,
      'the durable gesture owner advances with the policy pause revision');
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
  });
}

test('MHR-18 B2 trusted retry after policy changes reuses same handle and current owner', async t => {
  const { runtime, adapter, handle, backend } = await setup(t);
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  let plays = 0;
  handle.element.play = () => {
    plays++;
    if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
  adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
  let unlocks = 0;
  assert.equal(await runtime.retryWaitingForUserFromGesture({ unlock: async () => { unlocks++; return true; } }), true);
  assert.equal(runtime.handle, handle);
  assert.equal(plays, 2);
  assert.equal(unlocks, 1);
  assert.equal(backend.backendPlayCalls, 1);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
});

test('MHR-18 B3 each trusted gesture can retry a fresh NotAllowed result', async t => {
  const { runtime, adapter, handle } = await setup(t);
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  let plays = 0;
  handle.element.play = () => {
    plays++;
    if (plays < 3) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  const demandId = runtime.playbackDemand.id;
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.equal(await runtime.retryWaitingForUserFromGesture(), false);
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.equal(runtime.publicGestureWaitOwner()?.demandId, demandId);
  assert.equal(await runtime.retryWaitingForUserFromGesture(), true);
  assert.equal(plays, 3);
  assert.equal(runtime.playbackDemand.id, demandId);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
});

test('MHR-18 B4 policy-only pause and recovery resumes once on the same handle', async t => {
  const context = await setup(t);
  const { runtime, adapter, backend, handle } = context;
  const sources = context.sourceCalls;
  let plays = 0;
  const nativePlay = handle.element.play.bind(handle.element);
  handle.element.play = () => { plays++; return nativePlay(); };
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
  assert.equal(handle.element.paused, true);
  adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
  await flush();
  assert.equal(runtime.handle, handle);
  assert.equal(handle.element.paused, false);
  assert.equal(runtime.playing, true);
  assert.equal(plays, 1);
  assert.equal(context.sourceCalls, sources);
  assert.equal(backend.backendPlayCalls, 1);
  assert.equal(runtime.publicGestureWaitOwner(), null);
});

test('MHR-18 B5 policy resume NotAllowed creates a gesture owner without external-pause observation', async t => {
  const { runtime, adapter, backend, handle } = await setup(t);
  let plays = 0;
  handle.element.play = () => {
    plays++;
    if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
  adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
  await flush();
  assert.equal(runtime.mediaPauseObservation?.reason, 'scene-policy',
    'the policy pause observation remains distinct from external interruption');
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.ok(runtime.publicGestureWaitOwner());
  assert.equal(plays, 1);
  assert.equal(await runtime.retryWaitingForUserFromGesture({ unlock: async () => true }), true);
  assert.equal(plays, 2);
  assert.equal(runtime.handle, handle);
  assert.equal(backend.backendPlayCalls, 1);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
});

test('MHR-18 B6 music UI and effect preview stack cannot erase or retry gesture wait', async t => {
  const { runtime, adapter, handle } = await setup(t);
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  let plays = 0;
  handle.element.play = () => {
    plays++;
    if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  const waiting = runtime.publicGestureWaitOwner();
  adapter.enterMusicUI('music-player');
  adapter.enterMusicUI('music-eq');
  await runtime.updateSettings({ eq: { enabled: true } });
  await runtime.updateSettings({ deEsser: { enabled: true, detectorListen: true } });
  await runtime.updateSettings({ normalization: { enabled: true } });
  adapter.leaveMusicUI('music-eq');
  adapter.leaveMusicUI('music-player');
  await flush();
  assert.equal(plays, 1);
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.deepEqual(runtime.publicGestureWaitOwner(), waiting);
  assert.equal(await runtime.retryWaitingForUserFromGesture(), true);
  assert.equal(plays, 2);
});

for (const unblockOrder of ['scene-first', 'user-first']) {
  test(`MHR-18 B7 ${unblockOrder}: each blocker clears independently from gesture wait`, async t => {
    const { runtime, adapter, handle } = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    let plays = 0;
    handle.element.play = () => {
      plays++;
      if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
      handle.element.paused = false;
      return Promise.resolve();
    };
    await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
    const waitingDemand = runtime.playbackDemand.id;
    adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: 'pause' });
    runtime.setUserPaused(true);
    assert.equal(runtime.mediaPauseRequired, true);
    if (unblockOrder === 'scene-first') {
      adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
      assert.equal(runtime.mediaPauseRequired, true);
      runtime.setUserPaused(false);
    } else {
      runtime.setUserPaused(false);
      assert.equal(runtime.mediaPauseRequired, true);
      adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'pause' });
    }
    await flush();
    assert.equal(plays, 1, 'clearing policy blockers does not retry gesture-gated media');
    assert.equal(runtime.publicGestureWaitOwner()?.demandId, waitingDemand);
    assert.equal(await runtime.retryWaitingForUserFromGesture(), true);
    assert.equal(plays, 2);
    assert.equal(runtime.userPaused, false);
    assert.equal(runtime.mediaPauseRequired, false);
  });
}

test('MHR-18 B8 hidden/visible, online and gain transitions preserve wait without retrying', async t => {
  const { runtime, adapter, handle } = await setup(t);
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  let plays = 0;
  handle.element.play = () => {
    plays++;
    if (plays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  await runtime.resumeActiveHandle({ handle, trigger: 'visibility' });
  const waiting = runtime.publicGestureWaitOwner();
  adapter.updateHostFacts({ visible: false });
  adapter.updateHostFacts({ visible: true });
  adapter.updateHostFacts({ online: false });
  adapter.updateHostFacts({ online: true });
  for (const hostDuckFactor of [1, 0.4, 0, 1]) adapter.updateHostFacts({ hostDuckFactor });
  await flush();
  assert.equal(plays, 1);
  assert.deepEqual(runtime.publicGestureWaitOwner(), waiting);
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.equal(await runtime.retryWaitingForUserFromGesture(), true);
  assert.equal(plays, 2);
});

for (const cancellation of ['stopAll', 'disable', 'title', 'result', 'dispose']) {
  test(`MHR-18 C1 ${cancellation} settles logical owner and fences pending physical completion`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    backend.context.state = 'suspended';
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const unlock = deferred();
    const media = deferred();
    handle.element.play = () => { handle.element.paused = false; return media.promise; };
    const operation = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', explicit: true, gesture: true,
      unlock: () => unlock.promise
    });
    await flush();
    if (cancellation === 'stopAll') await runtime.stopAll({ reason: 'matrix-C1' });
    else if (cancellation === 'disable') await runtime.enable(false);
    else if (cancellation === 'title' || cancellation === 'result') await adapter.enterTerminal(cancellation);
    else await runtime.dispose();
    assert.equal(await operation, false, 'the public logical operation is cancelled without waiting for native work');
    assert.equal(handle.element.paused, true);

    if (backend.context) backend.context.state = 'running';
    unlock.resolve(true);
    media.resolve(true);
    await flush();
    assert.equal(runtime.playing, false);
    assert.notEqual(runtime.resumeOutcome?.status, 'COMMITTED');
    assert.equal(handle.element.paused, true);
    if (cancellation === 'disable') assert.equal(runtime.settings.enabled, false);
    if (cancellation === 'title' || cancellation === 'result') assert.equal(adapter.snapshot().terminal, true);
    if (cancellation === 'dispose') assert.equal(runtime.disposed, true);
  });
}

test('MHR-18 C2 new run invalidates old wait and late completion cannot own new demand', async t => {
  const { runtime, adapter, backend, handle } = await setup(t);
  backend.context.state = 'suspended';
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  const unlock = deferred();
  const media = deferred();
  handle.element.play = () => { handle.element.paused = false; return media.promise; };
  const old = runtime.resumeActiveHandle({ handle, trigger: 'gesture', gesture: true, explicit: true, unlock: () => unlock.promise });
  await flush();
  const oldDemand = runtime.playbackDemand.id;
  adapter.beginRun();
  const newDemand = runtime.playbackDemand.id;
  assert.notEqual(newDemand, oldDemand);
  assert.equal(runtime.publicGestureWaitOwner(), null);
  unlock.resolve(true);
  media.resolve(true);
  await old;
  await flush();
  assert.equal(runtime.playbackDemand.id, newDemand);
  assert.equal(runtime.handle, handle);
  assert.equal(runtime.playing, false);
  assert.equal(handle.element.paused, true);
});

test('MHR-18 C2 different-track Next fences old same-handle media work', async t => {
  const tracks = [{ id: 'a', name: 'a', size: 4, duration: 30 }, { id: 'b', name: 'b', size: 4, duration: 30 }];
  const { runtime, adapter, handle: oldHandle } = await setup(t, { tracks });
  oldHandle.element.paused = true;
  await runtime.onExternalMediaPause(oldHandle);
  const media = deferred();
  oldHandle.element.play = () => { oldHandle.element.paused = false; return media.promise; };
  const old = runtime.resumeActiveHandle({ handle: oldHandle, trigger: 'visibility' });
  await flush();
  assert.equal(await runtime.next({ userInitiated: true, modal: false }), true);
  const current = runtime.handle;
  assert.notEqual(current, oldHandle);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
  media.resolve(true);
  await old;
  await flush();
  assert.equal(runtime.handle, current);
  assert.equal(runtime.snapshot().activeTrackId, 'b');
  assert.equal(runtime.physicalReadinessSnapshot(current).ready, true);
});

for (const lateResult of ['resolve', 'reject']) {
  test(`MHR-18 C3 latest commit remains durable after old unlock ${lateResult}`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    const oldUnlock = deferred();
    const old = runtime.resumeActiveHandle({
      handle, trigger: 'gesture', gesture: true, explicit: true,
      unlock: () => oldUnlock.promise
    });
    await flush();
    assert.equal(await runtime.select('a', { userInitiated: true, modal: false }), true);
    assert.equal(runtime.resumeOperation, null);
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    const committedSnapshot = runtime.snapshot();
    const playbackProjection = snapshot => ({
      playing: snapshot.playing,
      activeTrackId: snapshot.activeTrackId,
      resume: snapshot.resume,
      ownerTrackId: runtime.readModel.get('activeAudio').ownerTrackId,
      activePlaying: runtime.readModel.get('activeAudio').playing
    });
    lateResult === 'resolve'
      ? oldUnlock.resolve(true)
      : oldUnlock.reject(Object.assign(new Error('obsolete unlock'), { name: 'NotAllowedError' }));
    await old;
    await flush();
    assertCurrentOwner(runtime, adapter, 'COMMITTED');
    assert.deepEqual(playbackProjection(runtime.snapshot()), playbackProjection(committedSnapshot));
    assert.equal(runtime.handle, handle);
    assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
    assert.equal(backend.backendPlayCalls, 1);
  });
}

test('MHR-18 C4 late old play is actively paused after latest output authority is revoked', async t => {
  const { runtime, adapter, backend, handle } = await setup(t);
  const contextOne = backend.context;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  const oldMedia = deferred();
  let plays = 0;
  handle.element.play = () => {
    plays++;
    handle.element.paused = false;
    return plays === 1 ? oldMedia.promise : Promise.resolve(true);
  };
  const old = runtime.resumeActiveHandle({ handle, trigger: 'gesture', explicit: true, gesture: true, unlock: async () => true });
  await flush();
  assert.equal(runtime.resumeOutcome.status, 'RESUMING');
  backend.context = { state: 'running' };
  backend.musicContextGeneration++;
  runtime.onAudioContextStateChange('running');
  await flush();
  assertCurrentOwner(runtime, adapter, 'WAITING_FOR_USER');
  assert.equal(await runtime.retryWaitingForUserFromGesture({ unlock: async () => true }), true);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);

  runtime.setUserPaused(true);
  assert.equal(handle.element.paused, true);
  assert.equal(runtime.mediaOutputAuthorities.get(handle).state, 'revoked');
  oldMedia.resolve(true);
  await old;
  await flush();
  assert.equal(handle.element.paused, true, 'old completion cannot restore output after revoke');
  assert.equal(runtime.playing, false);
  assert.equal(runtime.mediaOutputAuthorities.get(handle).state, 'revoked');
  assert.notEqual(runtime.resumeOutcome?.status, 'COMMITTED');
  assert.notEqual(backend.context, contextOne);
});

test('MHR-18 C5 HostDuck and equal policy patches are gain-only even at zero gain', async t => {
  const { runtime, adapter, backend, handle } = await setup(t);
  let plays = 0;
  let pauses = 0;
  const nativePlay = handle.element.play.bind(handle.element);
  const nativePause = handle.element.pause.bind(handle.element);
  handle.element.play = () => { plays++; return nativePlay(); };
  handle.element.pause = () => { pauses++; return nativePause(); };
  const owner = runtime.playbackDemand.id;
  const revision = runtime.pauseRevision;
  const authority = runtime.mediaOutputAuthorities.get(handle).sequence;
  for (const hostDuckFactor of [1, 0.4, 0, 1]) adapter.updateHostFacts({ hostDuckFactor });
  adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'duck' });
  await flush();
  assert.equal(runtime.playbackDemand.id, owner);
  assert.equal(runtime.pauseRevision, revision);
  assert.equal(runtime.mediaOutputAuthorities.get(handle).sequence, authority);
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  assert.equal(runtime.playing, true);
  assert.equal(plays, 0);
  assert.equal(pauses, 0);
  assert.ok(backend.gainCalls.some(([bus, gain]) => bus === 'user-music' && gain === 0));
});

test('MHR-18 C6 shared gesture paths join one activation/media leg; later gesture and observer reentry settle', async t => {
  const context = fakeAudioContext('running');
  const manager = attachTestMediaHandle(new ModAudioManager3({ audioContextFactory: () => context }));
  manager.ensureContext();
  const fixture = await setup(t, { backend: manager });
  const { runtime, adapter, handle } = fixture;
  context.state = 'suspended';
  runtime.onAudioContextStateChange('suspended');
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  let plays = 0;
  handle.element.play = () => { plays++; handle.element.paused = false; return Promise.resolve(); };
  const resumeGate = deferred();
  context.resumeGate = resumeGate;

  // Node cannot dispatch the browser DOM event here. This exercises the two
  // production entry points that the global gesture listener and UI action
  // use, with the real AudioManager resume coalescer and Runtime media join.
  const eventUnlock = manager.unlock();
  const observerRetry = runtime.retryWaitingForUserFromGesture({ unlockPromise: eventUnlock });
  const uiAction = runtime.select('a', { userInitiated: true, modal: false });
  assert.equal(context.resumeCalls, 1, 'one same-event AudioContext resume is in flight');
  await flush();
  assert.equal(plays, 1, 'shared Runtime/UI gesture paths join one media.play');
  assert.equal(runtime.resumeOutcome.status, 'RESUMING');
  resumeGate.resolve(true);
  await Promise.all([eventUnlock, observerRetry, uiAction]);
  await flush();
  assert.equal(context.resumeCalls, 1);
  assert.equal(plays, 1);
  assertCurrentOwner(runtime, adapter, 'COMMITTED');

  runtime.setUserPaused(true);
  runtime.setUserPaused(false);
  await flush();
  handle.element.paused = true;
  handle.expectedPauseEvents = 0;
  await runtime.onExternalMediaPause(handle);
  let laterGesturePlays = 0;
  handle.element.play = () => {
    laterGesturePlays++;
    if (laterGesturePlays === 1) return Promise.reject(Object.assign(new Error('gesture'), { name: 'NotAllowedError' }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  context.state = 'running';
  assert.equal(await runtime.resumeActiveHandle({ handle, trigger: 'gesture', explicit: true, gesture: true }), false);
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  let policyNotifications = 0;
  runtime.onHostAudioPolicyChange = () => {
    policyNotifications++;
    if (policyNotifications < 4) adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'duck' });
  };
  adapter.updateHostFacts({ scenePaused: false, userAudioPauseMode: 'duck' });
  await flush();
  assert.ok(policyNotifications <= 4, 'same-facts observer reentry is bounded');
  assert.equal(runtime.resumeOutcome.status, 'WAITING_FOR_USER');
  assert.equal(await runtime.retryWaitingForUserFromGesture(), true, 'a distinct later gesture may retry after failure');
  assert.equal(laterGesturePlays, 2);
  assert.equal(runtime.playing, true);
});

test('MHR-18 C7 trusted activation starts required unlock/media before pending source/settings/cleanup await', async t => {
  const tracks = [{ id: 'a', name: 'a', size: 4, duration: 30 }, { id: 'b', name: 'b', size: 4, duration: 30 }];
  const source = deferred();
  const { runtime, backend, handle } = await setup(t, {
    tracks,
    resolveTrackSource: async (_track, _options, count) => count === 1 ? { url: 'test://a', needsRevoke: false } : source.promise
  });
  backend.context.state = 'suspended';
  let plays = 0;
  let unlocks = 0;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  handle.element.play = () => { plays++; handle.element.paused = false; return Promise.resolve(); };
  backend.unlock = () => { unlocks++; backend.context.state = 'running'; return Promise.resolve(true); };

  const pendingSource = runtime.select('b', { userInitiated: true, modal: false });
  await flush();
  assert.equal(runtime.pendingPlayback?.trackId, 'b');
  const settingsGate = deferred();
  const save = runtime.persistSettingsInBackground.bind(runtime);
  runtime.persistSettingsInBackground = (...args) => { save(...args); return settingsGate.promise; };
  const stopGate = deferred();
  const cancel = runtime.cancelPendingPlayback.bind(runtime);
  runtime.cancelPendingPlayback = options => Promise.all([cancel(options), stopGate.promise]);
  const gestureAction = runtime.select('a', { userInitiated: true, modal: false });
  assert.equal(unlocks, 1, 'required context activation begins in the trusted call stack');
  assert.equal(plays, 1, 'required media.play begins before settings/source/stop cleanup settles');
  assert.equal(runtime.resumeOutcome.status, 'RESUMING');
  settingsGate.resolve(true);
  stopGate.resolve(true);
  source.resolve({ url: 'test://b', needsRevoke: false });
  await Promise.allSettled([gestureAction, pendingSource]);
  assert.equal(runtime.handle, handle);
  assert.equal(runtime.playing, true);
  assert.equal(runtime.resumeOutcome.status, 'COMMITTED');
});

test('MHR-18 C8 OFF, bypass, and context-only toggle preserve intent and current controls', async t => {
  const off = await setup(t);
  await off.runtime.enable(false);
  const before = { source: off.sourceCalls, backend: off.backend.backendPlayCalls };
  assert.equal(await off.runtime.select('a', { userInitiated: true, modal: false }), true);
  assert.equal(await off.runtime.next({ userInitiated: true, modal: false }), true);
  assert.deepEqual({ source: off.sourceCalls, backend: off.backend.backendPlayCalls }, before);
  assert.equal(off.runtime.settings.enabled, false);

  const active = await setup(t);
  assert.equal(active.adapter.setBypass(1), true);
  active.handle.element.paused = true;
  assert.equal(await active.runtime.resumeActiveHandle({ handle: active.handle, trigger: 'visibility' }), false);
  assert.equal(active.adapter.isBypassed(1), true);
  assert.equal(active.adapter.clearBypassForUserAction({ floor: 1 }), true);
  assert.equal(active.adapter.isBypassed(1), false);

  active.backend.context.state = 'suspended';
  active.runtime.onAudioContextStateChange('suspended');
  let plays = 0;
  active.handle.element.play = () => { plays++; active.handle.element.paused = false; return Promise.resolve(); };
  active.backend.unlock = async () => { active.backend.context.state = 'running'; return true; };
  assert.equal(await active.runtime.togglePlayback(), true);
  assert.equal(active.runtime.handle, active.handle);
  assert.equal(active.runtime.playing, true);
  assert.equal(plays, 1, 'toggle treats context interruption as not-playing and attempts resume');
  assertCurrentOwner(active.runtime, active.adapter, 'COMMITTED');
});

test('MHR-18 C9 Runtime, HostAdapter, transport, activeAudio and control outcome agree on readiness', async t => {
  const { runtime, adapter, backend, handle } = await setup(t);
  const states = [];
  runtime.onPlaybackStateChange = (state, event) => states.push([state, event.resumeStatus || null]);
  backend.context.state = 'suspended';
  runtime.onAudioContextStateChange('suspended');
  const interrupted = runtime.snapshot();
  const host = adapter.policySnapshot();
  const transport = runtime.readModel.get('transport');
  const activeAudio = runtime.readModel.get('activeAudio');
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, false);
  assert.equal(host.userMediaReady, false);
  assert.equal(host.userMedia.contextReady, false);
  assert.equal(interrupted.playing, false);
  assert.equal(transport.playing, false);
  assert.equal(activeAudio.playing, false);
  assert.equal(musicControlOutcome({ requestedEnabled: null, result: true, snapshot: interrupted }), 'WAITING_FOR_USER');
  assert.ok(states.some(([state, status]) => state === 'interrupted' && status === 'WAITING_FOR_USER'));

  backend.context.state = 'running';
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  const media = deferred();
  handle.element.play = () => { handle.element.paused = false; return media.promise; };
  const operation = runtime.resumeActiveHandle({ handle, trigger: 'gesture', explicit: true, gesture: true, unlock: async () => true });
  await flush();
  assert.equal(runtime.resumeOutcome.status, 'RESUMING');
  assert.equal(adapter.snapshot().hostOutcome === 'COMMITTED', false,
    'HostAdapter cannot publish RESUMING as success');
  assert.equal(musicControlOutcome({ requestedEnabled: null, result: true, snapshot: runtime.snapshot() }) === 'COMMITTED', false);
  media.resolve(true);
  assert.equal(await operation, true);
  assert.equal(runtime.physicalReadinessSnapshot(handle).ready, true);
  assert.equal(adapter.policySnapshot().userMediaReady, true);
  assert.equal(runtime.readModel.get('transport').playing, true);
  assert.equal(runtime.readModel.get('activeAudio').playing, true);
});
