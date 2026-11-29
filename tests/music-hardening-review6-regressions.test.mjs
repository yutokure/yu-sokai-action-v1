import test from 'node:test';
import assert from 'node:assert/strict';
import { MusicPlayerRuntime } from '../src/audio3/music-player.js';
import { MemoryMusicLibraryRepository } from '../src/audio3/music-library.js';
import { createMusicHostAdapter } from '../src/audio3/music-host-adapter.js';
import { musicControlOutcome, musicControlOutcomeMessage } from '../src/audio3/music-host-adapter.js';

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


test('A/C/F: unsettled starts use the two-slot Runtime budget and typed finite resource wait', async t => {
 const {runtime,handle}=await setup(t);
 const originalHostWaiterCount=runtime.hostWaiters.size;
 const pending=[];let plays=0;
 handle.element.play=()=>{plays++;handle.element.paused=false;const d=deferred();pending.push(d);return d.promise};
 handle.element.pause=()=>{handle.element.paused=true};
 let logical=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 for(let i=0;i<32;i++){
  runtime.setUserPaused(true);assert.equal(await logical,false);
  logical=runtime.select('a',{userInitiated:true,modal:false});
  await flush();
 }
 const size=runtime.mediaStartOperations.get(handle)?.size;
 assert.equal(runtime.mediaStartBudget,2);
 assert.equal(plays,2,'third and later starts must be refused before media.play');
 assert.equal(size,2,'both unsettled physical promises retain their slots');
 assert.equal(runtime.mediaStartReservationCount,2);
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_RESOURCE');
 assert.equal(runtime.resumeOutcome?.reason,'media-start-capacity');
 assert.equal(runtime.playing,false);
 assert.equal(runtime.settings.enabled,true);
 assert.equal(runtime.desiredEnabled,true);
 assert.equal(runtime.settings.currentTrackId,'a');
 assert.equal(runtime.failedTrackIds.has('a'),false);
 assert.equal(runtime.mediaStartCapacityWait != null,true,'only latest demand is retained');
 assert.equal(runtime.hostWaiters.size,originalHostWaiterCount,'capacity wait does not create an action-sized host waiter');
 await logical;
 pending.forEach(d=>d.reject(Object.assign(new Error('release interrupted start'),{name:'AbortError'})));await flush();
 assert.equal(runtime.mediaStartReservationCount,0,'each settlement releases exactly its own slot');
 assert.equal(runtime.resumeOutcome?.status,'WAITING_FOR_USER','release asks for a new gesture without auto-playing');
 const releasedPlayCount=plays;
 const resumed=runtime.select('a',{userInitiated:true,modal:false});
 await flush();
 assert.equal(plays,releasedPlayCount+1,'the post-release trusted action starts synchronously');
 pending.at(-1).resolve?.(true);
 assert.equal(await resumed,true);
});
test('G: external interruption cancels the logical owner before same-demand host recovery', async t=>{
 const {runtime,adapter,handle}=await setup(t);
 const media=sequencedMedia(handle);const old=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 handle.element.paused=true;await runtime.onExternalMediaPause(handle);
 const retry=adapter.retryPending({trigger:'visibility',gesture:true,unlock:()=>Promise.resolve(true)});
 assert.equal(await old,false,'external pause settles the old logical promise before old play settles');
 assert.equal(media.plays,2,'host retry starts a fresh play before old physical settlement');
 media.second.resolve(true);
 assert.equal(await retry,true);
 media.first.reject(Object.assign(new Error('late interrupted old result'),{name:'AbortError'}));await flush();
 assert.equal(runtime.resumeOutcome?.status,'COMMITTED');
 assert.equal(runtime.playing,true);
});

test('control: settled physical starts do not accumulate across repeated explicit actions', async t=>{
 const {runtime,handle}=await setup(t);let plays=0;
 handle.element.play=()=>{plays++;handle.element.paused=false;return Promise.resolve(true)};
 handle.element.pause=()=>{handle.element.paused=true};
 assert.equal(await runtime.resumeActiveHandle({handle,trigger:'visibility'}),true);
 for(let i=0;i<32;i++){runtime.setUserPaused(true);assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true)}
 await flush();assert.equal(runtime.mediaStartOperations.has(handle),false);assert.equal(runtime.playing,true);
});
test('control: external-pause recovery succeeds after old physical settlement', async t=>{
 const {runtime,adapter,handle}=await setup(t);const media=sequencedMedia(handle);
 const old=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 handle.element.paused=true;await runtime.onExternalMediaPause(handle);
 media.first.reject(Object.assign(new Error('external old interrupted'),{name:'AbortError'}));await old;await flush();
 const latest=adapter.retryPending({trigger:'visibility',gesture:true,unlock:()=>Promise.resolve(true)});
 assert.equal(media.plays,2);media.second.resolve(true);assert.equal(await latest,true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.playing,true);
});

test('H: valid same-owner resume joins one leg and gain-only policy preserves it', async t=>{
 const {runtime,handle}=await setup(t);const media=sequencedMedia(handle);
 const first=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 const joined=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 assert.equal(media.plays,1);
 assert.equal(first,joined,'current owner joins the same logical promise');
 runtime.setHostDuckFactor(0.5);
 assert.equal(media.plays,1);
 media.first.resolve(true);
 assert.equal(await first,true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');
});

test('K: resource wait agrees across Runtime, HostAdapter, read outcome and UI message', async t=>{
 const {runtime,adapter,handle}=await setup(t);const pending=[];
 handle.element.play=()=>{handle.element.paused=false;const d=deferred();pending.push(d);return d.promise};
 handle.element.pause=()=>{handle.element.paused=true};
 const old=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 runtime.setUserPaused(true);await old;
 const current=runtime.select('a',{userInitiated:true,modal:false});
 await flush();
 assert.equal(pending.length,2,`expected two unresolved starts; got ${pending.length} / ${runtime.mediaStartReservationCount}`);
 handle.element.paused=true;
 handle.expectedPauseEvents=0;
 await runtime.onExternalMediaPause(handle);
 const refused=runtime.resumeActiveHandle({handle,trigger:'visibility',explicit:true,gesture:true});
 await flush();
 const snapshot=adapter.snapshot();
 const transport=runtime.readModel.get('transport');
 const activeAudio=runtime.readModel.get('activeAudio');
 assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_RESOURCE');
 assert.equal(snapshot.hostOutcome,'WAITING');
 assert.equal(transport.resume.status,'WAITING_FOR_RESOURCE');
 assert.equal(activeAudio.playing,false);
 assert.equal(runtime.physicalReadinessSnapshot(handle).ready,false);
 assert.equal(musicControlOutcome({requestedEnabled:false,result:false,snapshot:{resume:runtime.resumeOutcome,hostOutcome:snapshot.hostOutcome}}),'WAITING_FOR_RESOURCE');
 assert.equal(musicControlOutcomeMessage('WAITING_FOR_RESOURCE'),'音声の終了処理を待っています');
 assert.equal(runtime.settings.enabled,true);
 assert.equal(await refused,false);
 pending.forEach(d=>d.reject(Object.assign(new Error('cleanup'),{name:'AbortError'})));
 await flush();
});

test('L: play-stack reentry sees the reserved attempt and joins without another slot', async t=>{
 const {runtime,handle}=await setup(t);const media=deferred();let plays=0;let reentered;
 handle.element.paused=true;
 handle.element.play=()=>{
  plays++;handle.element.paused=false;
  reentered=runtime.resumeActiveHandle({handle,trigger:'visibility'});
  return media.promise;
 };
 handle.element.pause=()=>{handle.element.paused=true};
 const owner=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 assert.equal(reentered,owner,'reentrant same-owner call joins the already-reserved public operation');
 assert.equal(plays,1);
 assert.equal(runtime.mediaStartReservationCount,1);
 media.resolve(true);
 assert.equal(await owner,true);
 assert.equal(runtime.mediaStartReservationCount,0);
});

test('D: unsettled media-start reservations are Runtime-wide across handles and contexts', async t=>{
 const {runtime,handle}=await setup(t);const pending=[deferred(),deferred()];let calls=0;
 runtime.backend.context={state:'running'};runtime.backend.musicContextGeneration=1;
 const firstContext=runtime.audioContextSnapshot();
 const makeHandle=(index)=>({musicHandleGeneration:index,element:{paused:false,play(){return pending[calls++].promise},pause(){this.paused=true}}});
 const first=runtime.mediaStartLeg(makeHandle(1),firstContext);
 runtime.backend.context={state:'running'};runtime.backend.musicContextGeneration=2;
 const second=runtime.mediaStartLeg(makeHandle(2),runtime.audioContextSnapshot());
 const third=runtime.mediaStartLeg(makeHandle(3),runtime.audioContextSnapshot());
 assert.equal(first.status,'pending');assert.equal(second.status,'pending');
 assert.equal(third.status,'waiting');assert.equal(calls,2);
 assert.equal(runtime.mediaStartReservationCount,2);
 pending.forEach(item=>item.reject(Object.assign(new Error('release'),{name:'AbortError'})));
 await Promise.all([first.promise,second.promise]);await flush();
 assert.equal(runtime.mediaStartReservationCount,0);
});

test('E: synchronous throw, fulfill, and reject each release exactly their reservation', async t=>{
 const {runtime,handle}=await setup(t);let playResult=deferred();let mode='fulfill';
 handle.element.paused=true;
 handle.element.play=()=>{
  if(mode==='throw') throw new Error('synchronous play failure');
  handle.element.paused=false;
  return mode==='reject'?playResult.promise:playResult.promise;
 };
 const success=runtime.mediaStartLeg(handle);assert.equal(runtime.mediaStartReservationCount,1);
 playResult.resolve(true);await success.promise;await flush();assert.equal(runtime.mediaStartReservationCount,0);
 runtime.invalidatePhysicalStart(handle,'next-settlement-case');handle.element.paused=true;
 mode='reject';playResult=deferred();const rejection=runtime.mediaStartLeg(handle);assert.equal(runtime.mediaStartReservationCount,1);
 playResult.reject(Object.assign(new Error('rejected'),{name:'AbortError'}));await rejection.promise;await flush();assert.equal(runtime.mediaStartReservationCount,0);
 runtime.invalidatePhysicalStart(handle,'sync-throw-case');mode='throw';const thrown=runtime.mediaStartLeg(handle);
 assert.equal(thrown.status,'failed');assert.equal(runtime.mediaStartReservationCount,0);
 assert.equal(runtime.releaseMediaStartReservation(handle,thrown),false,'a settled reservation releases only once');
});

test('I: late old fulfillment releases only its slot while the fresh owner remains pending', async t=>{
 const {runtime,handle}=await setup(t);const media=sequencedMedia(handle);
 const old=runtime.resumeActiveHandle({handle,trigger:'visibility'});
 handle.element.paused=true;handle.expectedPauseEvents=0;await runtime.onExternalMediaPause(handle);
 assert.equal(await old,false);
 const fresh=runtime.resumeActiveHandle({handle,trigger:'visibility',explicit:true,gesture:true});
 assert.equal(media.plays,2);assert.equal(runtime.mediaStartReservationCount,2);
 const authority=runtime.mediaOutputAuthorities.get(handle);
 media.first.resolve(true);await flush();
 assert.equal(runtime.resumeOutcome.status,'RESUMING');assert.equal(runtime.playing,false);
 assert.equal(runtime.mediaStartReservationCount,1);
 assert.equal(runtime.mediaOutputAuthorities.get(handle),authority);
 media.second.resolve(true);assert.equal(await fresh,true);await flush();
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.playing,true);
 assert.equal(runtime.mediaStartReservationCount,0);
});

test('J: StopAll settles resource wait but never frees unsettled physical slots or revives late', async t=>{
 const {runtime,handle}=await setup(t);const a=deferred(),b=deferred();let playIndex=0;
 const makeMedia=(element)=>{element.paused=false;element.play=()=>[a,b][playIndex++].promise;element.pause=()=>{element.paused=true}};
 makeMedia(handle.element);const first=runtime.mediaStartLeg(handle);
 runtime.invalidatePhysicalStart(handle,'make-old-leg-unjoinable');
 const other={musicHandleGeneration:88,element:{paused:false,play(){return b.promise},pause(){this.paused=true}}};
 // The second handle shares Runtime budget while its physical owner remains unsettled.
 const second=runtime.mediaStartLeg(other);
 assert.equal(runtime.mediaStartReservationCount,2);
 const waiter=runtime.resumeActiveHandle({handle,trigger:'visibility',explicit:true,gesture:true});
 assert.equal(await waiter,false);assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_RESOURCE');
 await runtime.stopAll();assert.equal(runtime.mediaStartReservationCount,2);
 a.reject(Object.assign(new Error('late stop abort'),{name:'AbortError'}));b.reject(Object.assign(new Error('late stop abort'),{name:'AbortError'}));
 await Promise.all([first.promise,second.promise]);await flush();
 assert.equal(runtime.mediaStartReservationCount,0);assert.notEqual(runtime.resumeOutcome?.status,'WAITING_FOR_USER');
 assert.equal(runtime.playing,false);
 const disposed=await setup(t);const c=deferred(),d=deferred();let plays=0;
 disposed.handle.element.paused=true;disposed.handle.element.play=()=>[c,d][plays++].promise;
 const third=disposed.runtime.mediaStartLeg(disposed.handle);disposed.runtime.invalidatePhysicalStart(disposed.handle,'dispose-old-leg');
 const fourth=disposed.runtime.mediaStartLeg({musicHandleGeneration:89,element:{paused:false,play:()=>d.promise,pause(){this.paused=true}}});
 assert.equal(await disposed.runtime.resumeActiveHandle({handle:disposed.handle,trigger:'visibility',explicit:true,gesture:true}),false);
 await disposed.runtime.dispose();assert.equal(disposed.runtime.mediaStartReservationCount,2);
 c.reject(Object.assign(new Error('late dispose abort'),{name:'AbortError'}));d.reject(Object.assign(new Error('late dispose abort'),{name:'AbortError'}));
 await Promise.all([third.promise,fourth.promise]);await flush();
 assert.equal(disposed.runtime.mediaStartReservationCount,0);assert.equal(disposed.runtime.playing,false);
});

test('F: capacity release preserves a new NotAllowed gesture blocker', async t=>{
 const {runtime,handle}=await setup(t);const a=deferred(),b=deferred();let call=0;
 handle.element.paused=true;handle.element.play=()=>[a,b][call++].promise;handle.element.pause=()=>{handle.element.paused=true};
 const first=runtime.mediaStartLeg(handle);runtime.invalidatePhysicalStart(handle,'old-leg');
 const other={musicHandleGeneration:99,element:{paused:false,play(){return b.promise},pause(){this.paused=true}}};
 const second=runtime.mediaStartLeg(other);
 const wait=runtime.resumeActiveHandle({handle,trigger:'visibility',explicit:true,gesture:true});
 assert.equal(await wait,false);const owner=runtime.mediaStartCapacityWait;
 runtime.recordGestureWait(owner,{reason:'user-gesture-required',error:Object.assign(new Error('blocked'),{name:'NotAllowedError'})});
 a.reject(Object.assign(new Error('settled'),{name:'AbortError'}));b.reject(Object.assign(new Error('settled'),{name:'AbortError'}));
 await Promise.all([first.promise,second.promise]);await flush();
 assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_USER');
 assert.equal(runtime.gestureWaitOwner.reason,'user-gesture-required');
 assert.equal(runtime.mediaStartCapacityWait.capacityReleased,true);
});

test('F: user, scene, hidden, bypass and terminal reasons survive capacity release', async t=>{
 const makeFull=async()=>{
  const fixture=await setup(t);const {runtime,adapter,handle}=fixture;const a=deferred(),b=deferred();let plays=0;
  handle.element.paused=true;handle.element.play=()=>{plays++;return a.promise};handle.element.pause=()=>{handle.element.paused=true};
  const first=runtime.mediaStartLeg(handle);runtime.invalidatePhysicalStart(handle,'make-current-leg-unjoinable');
  const second=runtime.mediaStartLeg({musicHandleGeneration:701,element:{paused:false,play(){plays++;return b.promise},pause(){this.paused=true}}});
  const waiter=runtime.resumeActiveHandle({handle,trigger:'visibility',explicit:true,gesture:true});
  assert.equal(await waiter,false);assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_RESOURCE');
  return {runtime,adapter,a,b,first,second,get plays(){return plays}};
 };
 for (const reason of ['user','scene','hidden','bypass']) {
  const {runtime,adapter,a,b,first,second,plays}=await makeFull();
  if(reason==='user') runtime.setUserPaused(true);
  if(reason==='scene') adapter.updateHostFacts({scenePaused:true});
  if(reason==='hidden') adapter.updateHostFacts({visible:false});
  if(reason==='bypass') runtime.syncHostFacts({bypassedFloor:true,hostPhase:'playing'});
  a.reject(Object.assign(new Error('settle'),{name:'AbortError'}));b.reject(Object.assign(new Error('settle'),{name:'AbortError'}));
  await Promise.all([first.promise,second.promise]);await flush();
  assert.equal(runtime.playing,false,`${reason} must not auto-start on release`);
  assert.notEqual(runtime.resumeOutcome.status,'COMMITTED',`${reason} blocker remains authoritative`);
  assert.equal(runtime.mediaStartCapacityWait.capacityReleased,true);
  if(reason==='user'){
   runtime.setUserPaused(false);
   const releasedPlayCount=plays;
   assert.equal(await runtime.resumeActiveHandle({handle:runtime.handle,trigger:'visibility'}),false);
   assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_USER');
   assert.equal(plays,releasedPlayCount,'clearing user pause alone still cannot auto-play after capacity wait');
  }
 }
 const terminal=await makeFull();
 terminal.adapter.enterTerminal('title');
 terminal.a.reject(Object.assign(new Error('terminal settle'),{name:'AbortError'}));terminal.b.reject(Object.assign(new Error('terminal settle'),{name:'AbortError'}));
 await Promise.all([terminal.first.promise,terminal.second.promise]);await flush();
 assert.equal(terminal.runtime.playing,false);
 assert.notEqual(terminal.runtime.resumeOutcome?.status,'COMMITTED');
});
