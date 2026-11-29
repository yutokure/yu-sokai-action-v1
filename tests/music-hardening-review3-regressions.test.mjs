import test from 'node:test';
import assert from 'node:assert/strict';
import {MusicPlayerRuntime} from '../src/audio3/music-player.js';
import {MemoryMusicLibraryRepository} from '../src/audio3/music-library.js';
import {createMusicHostAdapter} from '../src/audio3/music-host-adapter.js';
class Backend {
  constructor(){this.playCalls=0;this.stopCalls=0;this.gainCalls=[];}
  async play(url,options){this.playCalls++;const element={paused:false,duration:30,currentTime:0,pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}};return {url,element,options,ended:false};}
  stop(h){this.stopCalls++;h.ended=true;h.element.pause();return Promise.resolve()}
  onEnded(){} onMediaPause(){} setBusGain(bus,value){this.gainCalls.push([bus,value]);} configureUserMusicEffects(){} setTrackNormalizationGain(){} deEsserReduction(){return 0}
}
async function setup(t,{tracks=[{id:'a',name:'a',size:4,duration:30}],enabled=true,resolveTrackSource=null}={}){const repository=new MemoryMusicLibraryRepository();await repository.addTracks(tracks);await repository.saveSettings({enabled,currentTrackId:tracks[0]?.id||null});const backend=new Backend();let sourceCalls=0;const runtime=new MusicPlayerRuntime({repository,backend,resolveTrackSource:async(...args)=>{sourceCalls++;return resolveTrackSource?resolveTrackSource(...args,sourceCalls):{url:`test://${sourceCalls}`,needsRevoke:false}}});await runtime.initialize();const adapter=createMusicHostAdapter({runtime});const runEpoch=adapter.beginRun();await adapter.floorCommitted('F1',{runEpoch,floor:1});t.after(()=>runtime.dispose());return {runtime,adapter,h:runtime.handle,backend,get sourceCalls(){return sourceCalls}};}
const flush=async()=>{for(let i=0;i<30;i++)await Promise.resolve()};
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}};

for (const operation of ['select','enable','next']) {
 test(`explicit ${operation} must reacquire an active handle when superseding an in-flight resume`,async t=>{
  const {runtime,h,backend}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
  let completeOld;let calls=0;h.element.play=()=>{h.element.paused=false;calls++;return calls===1?new Promise(r=>completeOld=r):Promise.resolve()};
  const old=runtime.resumeActiveHandle({handle:h,trigger:'visibility'});
  assert.equal(h.element.paused,false);assert.equal(runtime.resumeOutcome.status,'RESUMING');
  const operationPromise=operation==='select'?runtime.select('a',{userInitiated:true,modal:false}):operation==='enable'?runtime.enable(true):runtime.next({userInitiated:true,modal:false});
  await flush();
  // The current owner may join the unresolved same-handle media leg. Release
  // physical work before awaiting either logical result.
  completeOld();
  const result=await operationPromise;await old;await flush();
  assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
  assert.equal(runtime.handle,h);assert.equal(calls,1);assert.equal(backend.playCalls,1);
  assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,runtime.playbackDemand.id);
 });
}

for (const patch of [{scenePaused:true,userAudioPauseMode:'duck'},{scenePaused:false,userAudioPauseMode:'duck'},{hostDuckFactor:.4}]) {
 test(`output-allowed policy update ${JSON.stringify(patch)} must not strand an existing resume`,async t=>{
  const {runtime,adapter,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
  let completeUnlock;let calls=0;h.element.play=()=>{h.element.paused=false;calls++;return Promise.resolve()};
  const old=runtime.resumeActiveHandle({handle:h,trigger:'gesture',gesture:true,explicit:true,unlock:()=>new Promise(r=>completeUnlock=r)});
  await flush();adapter.updateHostFacts(patch);completeUnlock(true);await old;await flush();
  assert.equal(runtime.mediaPauseRequired,false);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
 });
}
test('a real scene pause=pause must stop late old media output',async t=>{
 const {runtime,adapter,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
 let completeOld;h.element.play=()=>new Promise(r=>completeOld=r).then(()=>{h.element.paused=false});
 const old=runtime.resumeActiveHandle({handle:h,trigger:'visibility'});adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});
 completeOld();await old;await flush();assert.equal(runtime.mediaPauseRequired,true);assert.equal(h.element.paused,true);assert.equal(runtime.playing,false);
});

test('duck and gain notifications preserve the pending resume owner and only update gain',async t=>{
 const {runtime,adapter,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
 let completeUnlock;let plays=0,pauses=0;const originalPause=h.element.pause.bind(h.element);
 h.element.pause=()=>{pauses++;originalPause()};h.element.play=()=>{plays++;h.element.paused=false;return Promise.resolve()};
 const resume=runtime.resumeActiveHandle({handle:h,trigger:'gesture',gesture:true,explicit:true,unlock:()=>new Promise(r=>completeUnlock=r)});
 await flush();const owner=runtime.resumeOperation;const revision=runtime.pauseRevision;const demandId=runtime.playbackDemand.id;const authority=runtime.mediaOutputAuthorities.get(h)?.sequence;
 for(const hostDuckFactor of [1,.4,0,1]) adapter.updateHostFacts({hostDuckFactor});
 adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'duck'});
 assert.equal(runtime.resumeOperation,owner);assert.equal(runtime.pauseRevision,revision);assert.equal(runtime.playbackDemand.id,demandId);
 assert.equal(runtime.mediaOutputAuthorities.get(h)?.sequence,authority);assert.equal(plays,1);assert.equal(pauses,0);
 completeUnlock(true);assert.equal(await resume,true);assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.playing,true);
});

test('WAITING_FOR_USER stays gesture gated across gain and same-facts updates',async t=>{
 const {runtime,adapter,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
 let plays=0;h.element.play=()=>{plays++;if(plays===1){const e=Object.assign(new Error('gesture required'),{name:'NotAllowedError'});return Promise.reject(e)}h.element.paused=false;return Promise.resolve()};
 assert.equal(await runtime.resumeActiveHandle({handle:h,trigger:'gesture',gesture:true,unlock:()=>Promise.resolve(true)}),false);
 assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_USER');const before=runtime.playbackDemand.id;const revision=runtime.pauseRevision;
 adapter.updateHostFacts({hostDuckFactor:.4});adapter.updateHostFacts({hostDuckFactor:0});adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'duck'});
 assert.equal(runtime.resumeOutcome.status,'WAITING_FOR_USER');assert.equal(plays,1);assert.equal(runtime.playbackDemand.id,before);assert.equal(runtime.pauseRevision,revision);
 assert.equal(await runtime.retryWaitingForUserFromGesture({unlock:()=>Promise.resolve(true)}),true);
 assert.equal(plays,2);assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.playing,true);
});

test('external interruption remains a blocker across policy pause then unpause',async t=>{
 const context=await setup(t);const {runtime,adapter,h,backend}=context;const initialSources=context.sourceCalls;const initialBackendPlays=backend.playCalls;
 let playCalls=0;const nativePlay=h.element.play.bind(h.element);h.element.play=()=>{playCalls++;return nativePlay()};
 h.element.paused=true;await runtime.onExternalMediaPause(h);
 adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});
 assert.equal(runtime.mediaPauseRequired,true);assert.equal(runtime.policyPausedHandle,null);
 adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'pause'});await flush();
 assert.equal(runtime.handle,h);assert.equal(h.element.paused,true);assert.equal(runtime.playing,false);
 assert.equal(runtime.mediaPauseObservation?.reason,'external-interruption');
 assert.equal(runtime.policyPausedHandle,null);assert.equal(playCalls,0);
 assert.equal(context.sourceCalls,initialSources);assert.equal(backend.playCalls,initialBackendPlays);
});

test('current owner classifies a joined rejected media leg before a fresh retry',async t=>{
 const {runtime,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
 let rejectOld;let plays=0;h.element.play=()=>{plays++;if(plays===1){h.element.paused=false;return new Promise((_,reject)=>rejectOld=reject)}h.element.paused=false;return Promise.resolve()};
 const old=runtime.resumeActiveHandle({handle:h,trigger:'visibility'});await flush();
 const resultPromise=runtime.select('a',{userInitiated:true,modal:false});await flush();
 rejectOld(Object.assign(new Error('late old failure'),{name:'AbortError'}));
 const result=await resultPromise;assert.equal(result,false);
 assert.equal(runtime.resumeOperation,null);assert.equal(runtime.resumeOutcome.status,'INTERRUPTED');
 assert.equal(runtime.resumeOutcome.owner.demandId,runtime.playbackDemand.id);
 assert.equal(h.element.paused,true);assert.equal(runtime.playing,false);assert.equal(plays,1);
 assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');const snapshot=runtime.snapshot();
 await old;await flush();
 assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);assert.equal(runtime.resumeOutcome.status,'COMMITTED');
 assert.equal(runtime.snapshot().playing,snapshot.playing);assert.equal(plays,2);
});

test('a newer settled acquisition protects output from a late old unlock rejection',async t=>{
 const {runtime,h}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
 let rejectUnlock;let plays=0;h.element.play=()=>{plays++;h.element.paused=false;return Promise.resolve()};
 const old=runtime.resumeActiveHandle({handle:h,trigger:'gesture',gesture:true,unlock:()=>new Promise((_,reject)=>rejectUnlock=reject)});
 await flush();assert.equal(runtime.resumeOutcome.status,'RESUMING');
 assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true);
 assert.equal(runtime.resumeOperation,null);const state=runtime.snapshot();rejectUnlock(Object.assign(new Error('old unlock failed'),{name:'NotAllowedError'}));
 await old;await flush();assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.snapshot().playing,state.playing);assert.equal(plays,1);
});

test('OFF selection remains silent and does not create a source or media handle',async t=>{
 const context=await setup(t,{enabled:false});const {runtime,backend}=context;
 const beforeSources=context.sourceCalls;const beforeBackend=backend.playCalls;const selected=await runtime.select('a',{userInitiated:true,modal:false});
 assert.equal(selected,true);assert.equal(runtime.settings.enabled,false);assert.equal(runtime.desiredEnabled,false);
 assert.equal(runtime.handle,null);assert.equal(context.sourceCalls,beforeSources);assert.equal(backend.playCalls,beforeBackend);
});

test('same-value reentrant host callbacks settle without duplicate transport work',async t=>{
 const {runtime,adapter,h}=await setup(t);let callbacks=0,plays=0;const nativePlay=h.element.play.bind(h.element);h.element.play=()=>{plays++;return nativePlay()};
 runtime.onHostAudioPolicyChange=()=>{callbacks++;if(callbacks<4)adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'duck'})};
 const pauseRevision=runtime.pauseRevision;const owner=runtime.playbackDemand?.id;adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'duck'});await flush();
 assert.ok(callbacks<=4);assert.equal(runtime.pauseRevision,pauseRevision);assert.equal(runtime.playbackDemand?.id,owner);
 assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);assert.equal(plays,0);
});

for(const operation of ['select','enable','next'])for(const oldResult of ['resolve','reject']){
 test(`${operation} adopts latest demand after old pending media.play ${oldResult}s`,async t=>{
  const {runtime,h,backend}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
  const oldPlay=deferred();let playCalls=0,unlockCalls=0;h.element.play=()=>{playCalls++;h.element.paused=false;return oldPlay.promise};backend.unlock=()=>{unlockCalls++;return Promise.resolve(true)};
  const old=runtime.resumeActiveHandle({handle:h,trigger:'visibility'});await flush();
  const operationPromise=operation==='select'?runtime.select('a',{userInitiated:true,modal:false}):operation==='enable'?runtime.enable(true):runtime.next({userInitiated:true,modal:false});
  await flush();const latestDemand=runtime.playbackDemand.id;
  oldResult==='resolve'?oldPlay.resolve(true):oldPlay.reject(Object.assign(new Error('late old play failure'),{name:'AbortError'}));
  const [oldResultValue,operationResult]=await Promise.all([old,operationPromise]);await flush();
  assert.equal(runtime.handle,h);assert.equal(backend.playCalls,1);
  if(oldResult==='resolve'){
   assert.equal(oldResultValue,false,'the superseded logical waiter is cancelled');assert.equal(operationResult,true);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
   assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,latestDemand);
   assert.equal(playCalls,1);
  }else{
   assert.equal(oldResultValue,false);assert.equal(operationResult,false);assert.equal(h.element.paused,true);assert.equal(runtime.playing,false);
   assert.equal(runtime.resumeOutcome.status,'INTERRUPTED');assert.equal(runtime.resumeOutcome.owner.demandId,latestDemand);
   assert.equal(playCalls,1);
   h.element.play=()=>{playCalls++;h.element.paused=false;return Promise.resolve()};
   const retry=operation==='select'?runtime.select('a',{userInitiated:true,modal:false}):operation==='enable'?runtime.enable(true):runtime.next({userInitiated:true,modal:false});
   assert.equal(await retry,true);assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.playing,true);assert.equal(playCalls,2);
  }
  assert.equal(unlockCalls,0);
 });
}

for(const operation of ['select','enable','next'])for(const oldUnlockResult of ['resolve','reject']){
 test(`${operation} keeps current same-handle commit after old unlock ${oldUnlockResult}s`,async t=>{
  const {runtime,h,backend}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
  const oldUnlock=deferred();let playCalls=0,unlockCalls=0;h.element.play=()=>{playCalls++;h.element.paused=false;return Promise.resolve()};
  const old=runtime.resumeActiveHandle({handle:h,trigger:'gesture',gesture:true,unlock:()=>{unlockCalls++;return oldUnlock.promise}});await flush();
  const operationPromise=operation==='select'?runtime.select('a',{userInitiated:true,modal:false}):operation==='enable'?runtime.enable(true):runtime.next({userInitiated:true,modal:false});
  await flush();const latestDemand=runtime.playbackDemand.id;
  oldUnlockResult==='resolve'?oldUnlock.resolve(true):oldUnlock.reject(Object.assign(new Error('late old unlock failure'),{name:'NotAllowedError'}));
  await Promise.all([old,operationPromise]);await flush();
  assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
  assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,latestDemand);
  assert.equal(playCalls,1);assert.equal(unlockCalls,1);assert.equal(backend.playCalls,1);
 });
}

for(const operation of ['select','enable','next']){
 test(`${operation} on already-playing same track commits current demand without media.play or unlock`,async t=>{
  const {runtime,h,backend}=await setup(t);let playCalls=0,unlockCalls=0;const nativePlay=h.element.play.bind(h.element);
  h.element.play=()=>{playCalls++;return nativePlay()};backend.unlock=()=>{unlockCalls++;return Promise.resolve(true)};
  const operationPromise=operation==='select'?runtime.select('a',{userInitiated:true,modal:false}):operation==='enable'?runtime.enable(true):runtime.next({userInitiated:true,modal:false});
  assert.equal(await operationPromise,true);assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
  assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,runtime.playbackDemand.id);
  assert.equal(playCalls,0);assert.equal(unlockCalls,0);assert.equal(backend.playCalls,1);
 });
}

test('OFF Select and Next only change selection and never acquire or play a source',async t=>{
 const context=await setup(t,{enabled:false});const {runtime,backend}=context;const sourceCalls=context.sourceCalls;const backendCalls=backend.playCalls;
 assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true);
 assert.equal(await runtime.next({userInitiated:true,modal:false}),true);
 assert.equal(runtime.settings.enabled,false);assert.equal(runtime.desiredEnabled,false);assert.equal(runtime.handle,null);
 assert.equal(context.sourceCalls,sourceCalls);assert.equal(backend.playCalls,backendCalls);
});

test('pause=pause→duck and pause=pause→unpause resume current same handle once each',async t=>{
 const context=await setup(t);const {runtime,adapter,h,backend}=context;const sourceCalls=context.sourceCalls;let playCalls=0;const nativePlay=h.element.play.bind(h.element);
 h.element.play=()=>{playCalls++;return nativePlay()};
 adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});assert.equal(h.element.paused,true);
 adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'duck'});await flush();
 assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);assert.equal(playCalls,1);
 adapter.updateHostFacts({scenePaused:true,userAudioPauseMode:'pause'});assert.equal(h.element.paused,true);
 adapter.updateHostFacts({scenePaused:false,userAudioPauseMode:'pause'});await flush();
 assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);assert.equal(playCalls,2);
 assert.equal(context.sourceCalls,sourceCalls);assert.equal(backend.playCalls,1);
});

for(const fence of ['userPaused','hidden','title','result','stopAll']){
 test(`${fence} fences pending media output and late unlock completion`,async t=>{
  const {runtime,adapter,h,backend}=await setup(t);h.element.paused=true;await runtime.onExternalMediaPause(h);
  const lateUnlock=deferred();let playCalls=0,unlockCalls=0,pauseCalls=0;const nativePause=h.element.pause.bind(h.element);
  h.element.pause=()=>{pauseCalls++;nativePause()};h.element.play=()=>{playCalls++;h.element.paused=false;return Promise.resolve()};
  backend.unlock=()=>{unlockCalls++;return lateUnlock.promise};
  const old=runtime.resumeActiveHandle({handle:h,trigger:'visibility',gesture:true,unlock:backend.unlock});await flush();assert.equal(h.element.paused,false);
  if(fence==='userPaused')runtime.setUserPaused(true);
  else if(fence==='hidden')adapter.updateHostFacts({visible:false});
  else if(fence==='title'||fence==='result')adapter.setPhase(fence);
  else await runtime.stopAll({reason:'review3-stop-all'});
  lateUnlock.resolve(true);await old;await flush();
  assert.equal(playCalls,1);assert.equal(unlockCalls,1);assert.ok(pauseCalls>=1);assert.equal(h.element.paused,true);assert.equal(runtime.playing,false);
  if(fence==='stopAll')assert.equal(runtime.playbackDemand,null);
  if(fence==='userPaused')assert.equal(runtime.userPaused,true);
 });
}

test('bypass denies automatic resume while existing explicit host clear API permits user resume',async t=>{
 const {runtime,adapter,h}=await setup(t);assert.equal(adapter.setBypass(1),true);h.element.paused=true;
 const automatic=await runtime.resumeActiveHandle({handle:h,trigger:'visibility'});assert.equal(automatic,false);assert.equal(h.element.paused,true);
 assert.equal(adapter.isBypassed(1),true);assert.equal(adapter.clearBypassForUserAction({floor:1}),true);assert.equal(adapter.isBypassed(1),false);
 assert.equal(await runtime.select('a',{userInitiated:true,modal:false}),true);
 assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,runtime.playbackDemand.id);
});

test('Next to another handle fences old cleanup from latest media and read model',async t=>{
 const tracks=[{id:'a',name:'a',size:4,duration:30},{id:'b',name:'b',size:4,duration:30}];const {runtime,h:oldHandle}=await setup(t,{tracks});
 oldHandle.element.paused=true;await runtime.onExternalMediaPause(oldHandle);const latePlay=deferred();oldHandle.element.play=()=>{oldHandle.element.paused=false;return latePlay.promise};
 const old=runtime.resumeActiveHandle({handle:oldHandle,trigger:'visibility'});await flush();
 assert.equal(await runtime.next({userInitiated:true,modal:false}),true);const latest=runtime.handle;assert.notEqual(latest,oldHandle);assert.equal(latest.element.paused,false);
 const model=runtime.snapshot();const audioModel=runtime.readModel.get('activeAudio');const outcome=runtime.resumeOutcome;latePlay.resolve(true);await old;await flush();
 assert.equal(runtime.handle,latest);assert.equal(latest.element.paused,false);assert.equal(runtime.playing,true);
 assert.equal(runtime.snapshot().activeTrackId,'b');assert.equal(runtime.snapshot().playing,model.playing);
 assert.equal(runtime.resumeOutcome?.status??null,outcome?.status??null);
 assert.equal(runtime.readModel.get('activeAudio').ownerTrackId,audioModel.ownerTrackId);
 assert.equal(runtime.readModel.get('activeAudio').playing,audioModel.playing);
});

test('trusted Select starts play and unlock before pending source, settings, and stop cleanup settle',async t=>{
 const sourceGate=deferred();const tracks=[{id:'a',name:'a',size:4,duration:30},{id:'b',name:'b',size:4,duration:30}];
 const context=await setup(t,{tracks,resolveTrackSource:async(_track,_options,count)=>count===1?{url:'test://a',needsRevoke:false}:sourceGate.promise});
 const {runtime,h,backend}=context;backend.musicContextRequired=true;backend.context={state:'suspended'};h.element.paused=true;await runtime.onExternalMediaPause(h);let playCalls=0,unlockCalls=0;
 h.element.play=()=>{playCalls++;h.element.paused=false;return Promise.resolve()};backend.unlock=()=>{unlockCalls++;backend.context.state='running';return Promise.resolve(true)};
 const pendingSource=runtime.select('b',{userInitiated:true,modal:false});await flush();assert.equal(runtime.pendingPlayback?.trackId,'b');
 const settingsGate=deferred();const saveSettings=runtime.persistSettingsInBackground.bind(runtime);runtime.persistSettingsInBackground=(...args)=>{saveSettings(...args);return settingsGate.promise};
 const stopGate=deferred();const cancelPending=runtime.cancelPendingPlayback.bind(runtime);runtime.cancelPendingPlayback=(options)=>Promise.all([cancelPending(options),stopGate.promise]);
 const trusted=runtime.select('a',{userInitiated:true,modal:false});
 assert.equal(playCalls,1);assert.equal(unlockCalls,1);assert.equal(runtime.resumeOutcome.status,'RESUMING');
 settingsGate.resolve(true);stopGate.resolve(true);sourceGate.resolve({url:'test://b',needsRevoke:false});
 await Promise.allSettled([trusted,pendingSource]);await flush();
 assert.equal(runtime.handle,h);assert.equal(h.element.paused,false);assert.equal(runtime.playing,true);
});

test('trusted activation starts same-handle play and unlock while previous physical stop is pending',async t=>{
 const tracks=[{id:'a',name:'a',size:4,duration:30},{id:'b',name:'b',size:4,duration:30}];const context=await setup(t,{tracks});
 const {runtime,h:handleA,backend}=context;const physicalStop=deferred();backend.stop=()=>physicalStop.promise;
 assert.equal(await runtime.next({userInitiated:true,modal:false}),true);const handleB=runtime.handle;assert.notEqual(handleB,handleA);
 assert.ok(runtime.retiringPlayback);
 backend.musicContextRequired=true;backend.context={state:'suspended'};
 handleB.element.paused=true;await runtime.onExternalMediaPause(handleB);
 let playCalls=0,unlockCalls=0;handleB.element.play=()=>{playCalls++;handleB.element.paused=false;return Promise.resolve()};
 backend.unlock=()=>{unlockCalls++;backend.context.state='running';return Promise.resolve(true)};
 const trusted=runtime.select('b',{userInitiated:true,modal:false});
 assert.equal(playCalls,1);assert.equal(unlockCalls,1);assert.equal(runtime.handle,handleB);
 assert.equal(handleB.element.paused,false);assert.equal(runtime.resumeOutcome.status,'RESUMING');
 physicalStop.resolve(true);await trusted;await flush();
 assert.equal(runtime.handle,handleB);assert.equal(handleB.element.paused,false);assert.equal(runtime.playing,true);
 assert.equal(runtime.resumeOutcome.status,'COMMITTED');assert.equal(runtime.resumeOutcome.owner.demandId,runtime.playbackDemand.id);
});
