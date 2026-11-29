import { readFileSync } from 'node:fs';
import vm from 'node:vm';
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



async function permanentGesture(runtime, { unlock = () => Promise.resolve(true), onHandlerReturn = () => {} } = {}) {
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/window\.addEventListener\("pointerdown", unlockCoreAudio\)/,'permanent pointer listener must use the tested handler');
 assert.match(main,/window\.addEventListener\("keydown", unlockCoreAudio\)/,'permanent keydown listener must use the tested handler');
 const source=main.match(/const unlockCoreAudio = (\(\) => \{[\s\S]*?\n\});\nwindow\.addEventListener/)[1];
 let retryResult;const original=runtime.retryWaitingForUserFromGesture.bind(runtime);
 runtime.retryWaitingForUserFromGesture=options=>(retryResult=original(options));
 const handler=vm.runInNewContext('('+source+')',{coreAudioProvider:{unlock},musicPlayer:runtime,retryMusicForHostEvent:()=>false});
 handler();onHandlerReturn();await flush();return retryResult == null ? 'not-dispatched' : await retryResult;
}
async function full(t,context=false){
 const {runtime,adapter,handle}=await setup(t);
 const first=deferred(),second=deferred();let plays=0;
 if(context){runtime.backend.context={state:"running"};runtime.backend.musicContextGeneration=1;}
 handle.element.play=()=>{plays++;handle.element.paused=false;return plays===1?first.promise:plays===2?second.promise:Promise.resolve(true)};
 handle.element.pause=()=>{handle.element.paused=true};
 const old=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 runtime.setUserPaused(true);assert.equal(await old,false);
 const fresh=runtime.select('a',{userInitiated:true,modal:false});await flush();
 handle.element.paused=true;handle.expectedPauseEvents=0;await runtime.onExternalMediaPause(handle);assert.equal(await fresh,false);
 assert.equal(await runtime.resumeActiveHandle({handle,trigger:'visibility',gesture:true,explicit:true}),false);
 assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_RESOURCE');
 return {runtime,adapter,handle,first,second,get plays(){return plays}};
}
for(const blocker of ['none','user','scene']) test(`resource release + ${blocker} clearing reaches the permanent gesture entry`,async t=>{
 const f=await full(t);const {runtime,adapter,first,second}=f;
 if(blocker==='user') runtime.setUserPaused(true);
 if(blocker==='scene') {runtime.pauseMode='pause';adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});}
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 assert.equal(f.plays,2,'release must not auto-play');
 if(blocker==='user') runtime.setUserPaused(false);
 if(blocker==='scene') adapter.updateHostFacts({scenePaused:false});
 await flush();
 await runtime.resumeActiveHandle({handle:f.handle,trigger:'visibility'});
 assert.equal(f.plays,2,'non-gesture recovery must not auto-play');
 const before={status:runtime.resumeOutcome?.status,gestureOwner:Boolean(runtime.gestureWaitOwner),released:runtime.mediaStartCapacityWait?.capacityReleased};
 const result=await permanentGesture(runtime);
 console.log(JSON.stringify({blocker,before,result,plays:f.plays,after:runtime.resumeOutcome?.status}));
 assert.equal(result,true,'a valid trusted gesture after blocker clear must recover');assert.equal(f.plays,3);
});

for(const blocker of ['user','scene']) test(`explicit Select recovers after resource release with ${blocker} pause`,async t=>{
 const f=await full(t);const {runtime,adapter,first,second}=f;
 if(blocker==='user') runtime.setUserPaused(true);
 if(blocker==='scene') adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 if(blocker==='user') runtime.setUserPaused(false);
 if(blocker==='scene') adapter.updateHostFacts({scenePaused:false});
 assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true);assert.equal(f.plays,3);
});
test('context exchange during resource wait remains reachable by a later trusted gesture',async t=>{
 const f=await full(t,true);const {runtime,adapter,first,second}=f;
 runtime.backend.context={state:'running'};runtime.backend.musicContextGeneration=2;
 runtime.onAudioContextStateChange('running');
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 const before={status:runtime.resumeOutcome?.status,gestureOwner:Boolean(runtime.gestureWaitOwner),capacityWait:Boolean(runtime.mediaStartCapacityWait),slots:runtime.mediaStartReservationCount};
 const result=await permanentGesture(runtime);
 console.log(JSON.stringify({contextExchange:true,before,result,plays:f.plays}));
 assert.equal(result,true,'valid demand after a context exchange needs a current recoverable wait owner');assert.equal(f.plays,3);
});

test('physical release before user-pause clear waits for a permanent keydown gesture',async t=>{
 const f=await full(t);const {runtime,adapter,first,second}=f;
 runtime.setUserPaused(true);
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 await flush();
 assert.equal(f.plays,2);
 runtime.setUserPaused(false);
 await flush();
 assert.equal(f.plays,2,'clearing the last blocker is not itself activation');
 assert.equal(runtime.mediaStartCapacityWait?.capacityReleased,true);
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
});

test('coexisting user and scene blockers survive release and clear independently',async t=>{
 const f=await full(t);const {runtime,adapter,first,second}=f;
 runtime.setUserPaused(true);
 runtime.pauseMode='pause';
 adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 await flush();
 runtime.setUserPaused(false);
 await flush();
 assert.equal(runtime.mediaPauseRequired,true);
 assert.equal(runtime.playing,false);
 assert.equal(f.plays,2);
 adapter.updateHostFacts({scenePaused:false});
 await flush();
 assert.equal(f.plays,2,'clearing the final scene blocker still waits for trusted activation');
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
});

test('Context identity-only, generation-only and combined changes get a current owner',async t=>{
 for (const variant of ['identity','generation','both']) {
  const f=await full(t,true);const {runtime,first,second}=f;
  if (variant!=='generation') runtime.backend.context={state:'running'};
  if (variant!=='identity') runtime.backend.musicContextGeneration=2;
  runtime.onAudioContextStateChange('running');
  first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
  second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
  await flush();
  const context=runtime.audioContextSnapshot();
  assert.equal(runtime.mediaStartReservationCount,0);
  assert.equal(runtime.mediaStartCapacityWait?.contextIdentity,context.identity);
  assert.equal(runtime.mediaStartCapacityWait?.contextGeneration,context.generation);
  assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
  assert.equal(await permanentGesture(runtime),true);
  assert.equal(f.plays,3);
 }
});

test('Context changes before release retain physical slots and reconcile on the current running Context',async t=>{
 const f=await full(t,true);const {runtime,first,second}=f;
 runtime.backend.context={state:'running'};
 runtime.backend.musicContextGeneration=2;
 runtime.onAudioContextStateChange('running');
 assert.equal(runtime.mediaStartReservationCount,2,'Context change must not release physical reservations');
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 await flush();
 assert.equal(runtime.mediaStartReservationCount,1,'one physical settlement frees only its own reservation');
 assert.equal(runtime.mediaStartCapacityWait?.capacityReleased,true);
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(runtime.gestureWaitOwner.contextIdentity,runtime.audioContextSnapshot().identity);
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
});

test('Context exchange to suspended keeps a current gesture owner until current state is running',async t=>{
 const f=await full(t,true);const {runtime,first,second}=f;
 runtime.backend.context={state:'suspended'};
 runtime.backend.musicContextGeneration=2;
 runtime.onAudioContextStateChange('suspended');
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 runtime.backend.context.state='running';
 runtime.onAudioContextStateChange('running');
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
});

for (const blocker of ['none', 'user', 'scene', 'both']) test(`pause clear before old physical release (${blocker}) retains one slot for late completion`, async t => {
 const f=await full(t);const {runtime,adapter,first,second}=f;
 if(blocker==='user'||blocker==='both') runtime.setUserPaused(true);
 if(blocker==='scene'||blocker==='both') {runtime.pauseMode='pause';adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});}
 assert.equal(runtime.mediaStartReservationCount,2);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_RESOURCE');
 assert.equal(f.plays,2);
 if(blocker==='user'||blocker==='both') runtime.setUserPaused(false);
 if(blocker==='scene'||blocker==='both') adapter.updateHostFacts({scenePaused:false});
 assert.equal(runtime.mediaStartReservationCount,2,'clearing pause must not release either unresolved physical request');
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_RESOURCE');
 assert.equal(f.plays,2,'clearing pause must not autoplay');
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 assert.equal(runtime.mediaStartReservationCount,1);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(f.plays,2,'one rejection must not autoplay');
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
 assert.equal(runtime.mediaStartReservationCount,1,'one old physical request remains reserved');
 second.resolve(true);await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
 assert.equal(runtime.playing,true);
 assert.equal(f.handle.element.paused,false);
 assert.equal(f.plays,3,'late old fulfillment cannot interfere with the new playback');
});

for (const variant of ['identity-only', 'generation-only', 'both']) test(`Context exchange after release (${variant}) rebinds the permanent gesture owner`, async t => {
 const f=await full(t,true);const {runtime,first,second}=f;
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 if(variant!=='generation-only') runtime.backend.context={state:'running'};
 if(variant!=='identity-only') runtime.backend.musicContextGeneration=2;
 runtime.onAudioContextStateChange('running');
 const current=runtime.audioContextSnapshot();
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 assert.equal(runtime.gestureWaitOwnerIsCurrent(),true);
 assert.equal(runtime.gestureWaitOwner.contextIdentity,current.identity);
 assert.equal(runtime.gestureWaitOwner.contextGeneration,current.generation);
 assert.equal(f.plays,2,'Context exchange must not autoplay');
 assert.equal(await permanentGesture(runtime),true);
 assert.equal(f.plays,3);
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
});

test('suspended Context recovers synchronously through extracted production unlockCoreAudio handler', async t => {
 const f=await full(t,true);const {runtime,first,second}=f;const order=[];
 runtime.backend.context={state:'suspended'};runtime.backend.musicContextGeneration=2;
 runtime.onAudioContextStateChange('suspended');
 first.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));
 second.reject(Object.assign(new Error('old abort'),{name:'AbortError'}));await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 const originalPlay=f.handle.element.play.bind(f.handle.element);
 f.handle.element.play=()=>{if(f.plays===2) order.push('media-play');return originalPlay();};
 assert.equal(await permanentGesture(runtime,{
  unlock:()=>{order.push('unlock');runtime.backend.context.state='running';runtime.onAudioContextStateChange('running');return Promise.resolve(true);},
  onHandlerReturn:()=>order.push('handler-return'),
 }),true);
 assert.deepEqual(order,['unlock','media-play','handler-return']);
 assert.equal(f.plays,3);
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
});
