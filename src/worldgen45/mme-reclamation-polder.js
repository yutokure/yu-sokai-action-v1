// A Gabriel mesh records the former drained land. G22 owns the actual water
// network, independently of these surviving straight embankments. Later Floors
// are spatial stages of rewetting, never an elapsed-time simulation.
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const fail=m=>{const e=Error(`T24 polder: ${m}`);e.code='E_RECLAMATION_CONTENT';throw e;};
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
export const polderDigest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
const proofs=new WeakMap(),views=new WeakMap();
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const nearby=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const waterAt=(f,i)=>!!f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
const materialAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
// A tentative inundation/rubble cell must leave all local open neighbours
// connected. This is a bounded topology-preserving admission, not route repair.
function canClose(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(nearby(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function geography(view,bounds){const rows=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,v:t.value??t}));const sample=kind=>{const row=rows.find(r=>r.v.fieldKind===kind),v=row?.v,b=v?.bounds??bounds;if(!v?.data)fail(`actual G22 ${kind} field missing`);return{id:row.id,data:Array.from({length:4096},(_,i)=>{const x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;if(x<0||y<0||x>=b.width||y>=b.height)fail('field bounds differ');return Number(v.data[y*b.width+x]);})};};return{elevation:sample('elevation'),moisture:sample('moisture')};}
function compartments(network){const ids=new Int16Array(4096).fill(-1),areas=[];for(let i=0;i<4096;i++)if(!network[i]&&ids[i]<0){const id=areas.length,q=[i];ids[i]=id;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(!network[j]&&ids[j]<0){ids[j]=id;q.push(j);}areas.push(q);}return{ids,areas};}
export function producePolder(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='poisson,gabriel,paths,mask')fail('genuine bounded PL15 Gabriel source missing');
 const work=w.executed.budget.usage,limits=w.executed.budget.limits;if(Object.keys(work).some(k=>work[k]>limits[k]))fail('actual source budget exceeded');
 const geo=geography(o.view,f.bounds),network=Uint8Array.from(raw.value.data),nd=distanceField(network),parts=compartments(network),upstreamWater=Uint8Array.from({length:4096},(_,i)=>waterAt(f,i)),wd=distanceField(upstreamWater),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<300)fail('insufficient unreserved polder');
 const p=palette(f),mud=p.ground('surface-mud'),soil=p.ground('surface-dirt'),fallow=p.ground('surface-grass'),meadow=p.ground('surface-moss'),gravel=p.ground('surface-gravel'),concrete=p.ground('surface-concrete'),water=p.wall('surface-shallow-water-as-wall'),reeds=p.decor('cattail'),grass=p.decor('tall-grass'),tuft=p.decor('grass-tuft'),owners=biomeOwners(f,['returning-reed','old-field','wet-meadow']);
 const wet=i=>geo.moisture.data[i]*12-geo.elevation.data[i]*8-wd[i]*.45+field(i%64,i>>6,seed^0x2411,11)*2;
 const reedSet=new Set(cells.slice().sort((a,b)=>wet(b)-wet(a)||a-b).slice(0,Math.floor(cells.length*(.28+(floor-1)*.07))));
 const meadowSet=new Set(cells.filter(i=>!reedSet.has(i)).sort((a,b)=>(field(b%64,b>>6,seed^0x2412,17)+geo.moisture.data[b])-(field(a%64,a>>6,seed^0x2412,17)+geo.moisture.data[a])||a-b).slice(0,Math.floor(cells.length*.24)));
 const sourceAppliedCells=[],furrows=[],inundated=[],rubble=[];
 // The old straight mesh is exposed aggregate. Adjacent shoulders carry
 // abandoned field furrows; their orientation varies by actual mesh face.
 for(const i of cells){const role=reedSet.has(i)?'returning-reed':meadowSet.has(i)?'wet-meadow':'old-field',onLevee=!!network[i],face=parts.ids[i],furrow=!onLevee&&role==='old-field'&&nd[i]>1&&((face%2?i%64:i>>6)+Math.floor(hash(face,12,seed)*5))%4===0&&hash(face,17,seed)>.2;
  paint(f,i,onLevee?gravel:furrow?soil:role==='returning-reed'?mud:role==='wet-meadow'?meadow:fallow,0,!onLevee&&hash(i,71,seed)<(role==='returning-reed'?.32:role==='wet-meadow'?.14:.035)?role==='returning-reed'?reeds:role==='wet-meadow'?grass:tuft:0);f.biomeMap[i]=owners[role];if(onLevee)sourceAppliedCells.push(i);if(furrow)furrows.push(i);
 }
 // Water returns through low wet parts of former parcels, meeting the genuine
 // G22 channels. No arbitrary pond centres or per-seed pond count is imposed.
 const floodCandidates=cells.filter(i=>!network[i]&&nd[i]>1&&reedSet.has(i)&&wd[i]<2+floor*1.7&&field(i%64,i>>6,seed^0x2413,7)<.24+floor*.13).sort((a,b)=>wd[a]-wd[b]||wet(b)-wet(a)||a-b);
 for(const i of floodCandidates)if(open(f,i)&&canClose(f,i)){paint(f,i,mud,water);inundated.push(i);}
 // Short dry remnants beside the surviving levees suggest former culverts or
 // field walls. They never lie on the true source cells or create a cul-de-sac.
 let rb=f.objectBindings.findIndex(v=>v?.asset==='core:obstacle-stone-column'&&v.collision==='blocking');if(rb<0){rb=f.objectBindings.length;f.objectBindings.push({asset:'core:obstacle-stone-column',collision:'blocking'});}
 for(const i of cells)if(nd[i]===1&&open(f,i)&&!reedSet.has(i)&&hash(i,81,seed)<.025+(floor-1)*.012&&canClose(f,i)){f.objectMap[i]=rb;f.objectCollisionMask[i]=1;rubble.push(i);}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).length===4&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const destinationIndex=safe.filter(i=>d[i]>=40&&nd[i]<=2).sort((a,b)=>(Math.min(d[b],110)*.04-nd[b]*.6+nearby(b,2).filter(j=>network[j]).length*.04)-(Math.min(d[a],110)*.04-nd[a]*.6+nearby(a,2).filter(j=>network[j]).length*.04)||a-b)[0];
 if(destinationIndex===undefined||sourceAppliedCells.length<20)fail('no remote reachable old sluice on the surviving mesh');
 const apron=nearby(destinationIndex,1).filter(i=>writable(f,o,i)&&open(f,i));for(const i of apron)paint(f,i,concrete);f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:polderDigest(profile.source),terrainSeal:terrainFingerprint(f),sourceAppliedCells,rawSource:{pipelineId:'PL15',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:polderDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work,limits},networkRows:Array.from({length:64},(_,y)=>Array.from(network.slice(y*64,y*64+64)).join('')),geography:{elevationId:geo.elevation.id,moistureId:geo.moisture.id,elevationHash:polderDigest(geo.elevation.data),moistureHash:polderDigest(geo.moisture.data)},compartmentAreas:parts.areas.map(a=>a.length),furrows,inundated,rubble,apron,semantics:'Gabriel levees and old polder faces coexist with independently owned G22 hydrology; Depth increases wet reed parcels and admitted inundation, without simulating time'};
 const witness={receipt:polderDigest(r),rawHash:polderDigest(raw),upstreamWater,network,sourceAppliedCells:sourceAppliedCells.slice(),inundated:inundated.slice(),rubble:rubble.slice(),apron:apron.slice(),floor,geography:r.geography};proofs.set(f,witness);views.set(o.view,witness);f.compatibility={...f.compatibility,reclamationContent:r};return r;
}
export function verifyPolder(f,p,goal,landmarks,typedSource,expectedFloor,view){
 const r=f.compatibility?.reclamationContent,a=proofs.get(f)??views.get(view);if(!r||!a||a.receipt!==polderDigest(r)||r.floor!==expectedFloor||a.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==polderDigest(p.source))fail('actual producer/Floor/source/terrain seal differs');
 const raw=typedSource?.executed?.outputs?.mask;if(raw&&polderDigest(raw)!==a.rawHash||r.rawSource.outputHash!==a.rawHash)fail('actual executed Gabriel source differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('final objective detached or too near');
 let waterCells=0,reedCells=0,leveeCells=0;const biomes=new Map(),grounds={};for(let i=0;i<4096;i++){if(a.upstreamWater[i]&&!waterAt(f,i))fail('upstream G22 water overwritten');waterCells+=Number(waterAt(f,i));if(open(f,i)){const m=materialAt(f,i);grounds[m]=(grounds[m]??0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);leveeCells+=Number(m==='surface-gravel'&&a.network[i]);reedCells+=Number(f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-cattail');}}
 if(a.sourceAppliedCells.some(i=>!open(f,i)||materialAt(f,i)!==(a.apron.includes(i)?'surface-concrete':'surface-gravel'))||a.inundated.some(i=>!waterAt(f,i))||a.rubble.some(i=>!f.objectCollisionMask[i]||f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-stone-column')||a.apron.some(i=>!open(f,i)||materialAt(f,i)!=='surface-concrete'))fail('genuine levee/inundation/remnant/apron erased');
 const d=distances(f,r.spawnIndex),total=[...biomes.values()].reduce((a,b)=>a+b,0),record=landmarks?.landmarks?.find(v=>v.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 if(!record?.reachable||asset!==p.landmarkAsset||d[r.destinationIndex]<40||[...biomes.values()].filter(n=>n/total>=.03).length<3||waterCells<20||leveeCells<20||reedCells<10||a.apron.length<4)fail('physical polder requirement missing '+JSON.stringify({asset,distance:d[r.destinationIndex],biomes:[...biomes],waterCells,leveeCells,reedCells}));
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geography:r.geography,waterCells,leveeCells,reedCells,compartmentAreas:r.compartmentAreas,furrowCells:r.furrows.length,inundatedCells:r.inundated.length,rubbleCount:r.rubble.length,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,apronCells:a.apron}],finalMapSha256:goal.finalMapSHA};
}
