// The wetland's land and water precede its objectives. Canonical G22 rivers
// remain upstream-owned. Real PL16 paths become timber on firm land; shelter,
// actual moisture and distance to water govern ecology and drowned hollows.
import { hash, field, palette, writable, paint, open, distances, selectJourney, terrainFingerprint, biomeOwners, sites, oval } from './mme-nature-fields.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
const fail=m=>{const e=Error(`T15 marsh: ${m}`);e.code='E_WEATHER_CONTENT';throw e;};
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
const digest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v))),sources=new WeakMap();
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const waterAt=(f,i)=>!!f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function canFlood(f,i){const ns=adj(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function geography(view,bounds){
 const rows=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,v:t.value??t}));
 const sample=kind=>{const row=rows.find(r=>r.v.fieldKind===kind),v=row?.v,b=v?.bounds??bounds;if(!v?.data)fail(`actual G22 ${kind} field missing`);return{id:row.id,data:Array.from({length:4096},(_,i)=>{const x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;if(x<0||y<0||x>=b.width||y>=b.height)fail('field bounds differ');return Number(v.data[y*b.width+x]);})};};
 const elevation=sample('elevation'),moisture=sample('moisture');return{elevation,moisture};
}
export function produceMarsh(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='poisson,rng,paths,mask')fail('genuine bounded PL16 source missing');
 const work=w.executed.budget.usage,limits=w.executed.budget.limits;if(Object.keys(work).some(k=>work[k]>limits[k]))fail('source budget exceeded');
 const geo=geography(o.view,f.bounds),network=Uint8Array.from(raw.value.data),nd=distanceField(network),upstreamWater=Uint8Array.from({length:4096},(_,i)=>waterAt(f,i)),waterDistance=distanceField(upstreamWater);
 const p=palette(f),mud=p.ground('surface-mud'),peat=p.ground('surface-dirt'),moss=p.ground('surface-moss'),timber=p.ground('surface-wood-floor'),water=p.wall('surface-shallow-water-as-wall'),reeds=p.decor('reed-clump'),grass=p.decor('tall-grass'),fern=p.decor('fern');
 const owners=biomeOwners(f,['reed-margin','peat-hummock','willow-shelter']),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<300)fail('insufficient unreserved wetland');
 // Quantiles calibrate three regional habitats; their positions derive from
 // actual G22 moisture/height and hydrography, not independent prop scatter.
 const wet=i=>geo.moisture.data[i]*18-geo.elevation.data[i]*9-waterDistance[i]*.5+field(i%64,i>>6,seed^415,12)*2;
 const reed=new Set(cells.slice().sort((a,b)=>wet(b)-wet(a)||a-b).slice(0,Math.floor(cells.length*.32)));
 const shelter=i=>field(i%64,i>>6,seed^7261,15)*7+geo.moisture.data[i]*3+Math.min(waterDistance[i],8)*.18;
 const grove=new Set(cells.filter(i=>!reed.has(i)).sort((a,b)=>shelter(b)-shelter(a)||a-b).slice(0,Math.floor(cells.length*(.18+(floor-1)*.065))));
 let boardwalkCells=0;const foliage=[];
 for(const i of cells){const kind=reed.has(i)?'reed-margin':grove.has(i)?'willow-shelter':'peat-hummock',onPath=!!network[i];paint(f,i,onPath?timber:kind==='reed-margin'?mud:kind==='willow-shelter'?moss:peat,0,!onPath&&hash(i,761,seed)<(kind==='reed-margin'?.26:kind==='willow-shelter'?.13:.035)?kind==='reed-margin'?reeds:kind==='willow-shelter'?fern:grass:0);f.biomeMap[i]=owners[kind];boardwalkCells+=Number(onPath);if(kind==='willow-shelter'&&nd[i]>1&&hash(i,764,seed)<.025+(floor-1)*.045)foliage.push(i);}
 // Seasonal inundation occupies wet low hollows, preserving all original
 // open components. PL16 paths stay dry. Optional sites have no minimum count.
 const pools=[];let poolCells=0;
 for(const site of sites(seed^6157,['drowned-hollow'],13)){
  const c=Math.round(site.y)*64+Math.round(site.x);if(!writable(f,o,c)||geo.moisture.data[c]<.69||waterDistance[c]>14||field(site.x,site.y,seed^4181,9)<.38)continue;
  const shape={...site,rx:site.rx*(.43+floor*.16),ry:site.ry*(.43+floor*.16)},area=around(c,10).filter(i=>oval(i%64,i>>6,shape)<1),accepted=[];
  for(const i of area.sort((a,b)=>oval(a%64,a>>6,shape)-oval(b%64,b>>6,shape)||a-b))if(writable(f,o,i)&&nd[i]>1&&canFlood(f,i)){paint(f,i,mud,water);accepted.push(i);}
  if(accepted.length){pools.push({...shape,cells:accepted});poolCells+=accepted.length;}
 }
 // Willow trunks stand in sheltered moss away from timber and channel cells.
 // Their collision is honest and connection-preserving; sparse foliage can be
 // absent from one shelter while another becomes an unexpected small copse.
 const willows=[];let willowBinding=f.objectBindings.findIndex(b=>b?.asset==='core:obstacle-willow-tree'&&b?.collision==='blocking');if(willowBinding<0){willowBinding=f.objectBindings.length;f.objectBindings.push({asset:'core:obstacle-willow-tree',collision:'blocking'});}
 for(const i of foliage)if(open(f,i)&&canFlood(f,i)){f.objectMap[i]=willowBinding;f.objectCollisionMask[i]=1;willows.push(i);}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adj(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const destinationIndex=safe.filter(i=>d[i]>=40).sort((a,b)=>(Math.min(d[b],110)*.04-nd[b]*.3-waterDistance[b]*.09+wet(b)*.05)-(Math.min(d[a],110)*.04-nd[a]*.3-waterDistance[a]*.09+wet(a)*.05)||a-b)[0];
 if(destinationIndex===undefined||boardwalkCells<20)fail('no remote reachable wetland signal');
 const deck=around(destinationIndex,1).filter(i=>writable(f,o,i)&&open(f,i));for(const i of deck)paint(f,i,timber);f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),sourceAppliedCells:cells.filter(i=>network[i]),rawSource:{pipelineId:'PL16',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:digest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work,limits},networkRows:Array.from({length:64},(_,y)=>Array.from(network.slice(y*64,y*64+64)).join('')),upstreamWaterRows:Array.from({length:64},(_,y)=>Array.from(upstreamWater.slice(y*64,y*64+64)).join('')),geography:{elevationId:geo.elevation.id,moistureId:geo.moisture.id,elevationHash:digest(geo.elevation.data),moistureHash:digest(geo.moisture.data)},pools,poolCells,willows,deck,boardwalkCells,semantics:'canonical D1 G22 saturated basin and river/trough ownership; real PL16 branching timber; moisture-height-shore ecology; Depth inundation and willow shelter, remote physical fog-signal deck'};
 sources.set(f,{rawHash:digest(raw),upstreamWater,network,geography:r.geography});f.compatibility={...f.compatibility,weatherContent:r};return r;
}
export function verifyMarsh(f,profile,goal,landmarks,typedSource,expectedFloor){
 const r=f.compatibility?.weatherContent,parent=sources.get(f);if(!r||r.floor!==expectedFloor||r.chapter!==profile.chapters[expectedFloor-1]||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source differs');
 const actual=typedSource?.executed?.outputs?.mask,raw={type:'binary-mask',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:Uint8Array.from(r.networkRows?.join('')??'',Number)}};
 if(!Array.isArray(r.networkRows)||r.networkRows.length!==64||r.networkRows.some(s=>typeof s!=='string'||!/^[01]{64}$/.test(s))||r.rawSource.nodeOrder?.join(',')!=='poisson,rng,paths,mask'||digest(raw)!==r.rawSource.outputHash||!actual&&!parent||actual&&digest(actual)!==r.rawSource.outputHash||parent&&parent.rawHash!==r.rawSource.outputHash)fail('PL16 network differs from actual executed source');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('final objective detached or too near');
 if(!Array.isArray(r.upstreamWaterRows)||r.upstreamWaterRows.length!==64||r.upstreamWaterRows.some(s=>typeof s!=='string'||!/^[01]{64}$/.test(s)))fail('upstream water witness missing');
 let waterCells=0,boardwalkCells=0,reedCells=0;const biomes=new Map(),grounds={};
 for(let i=0;i<4096;i++){if((parent?.upstreamWater[i]||r.upstreamWaterRows[i>>6][i%64]==='1')&&!waterAt(f,i))fail('upstream G22 water overwritten');waterCells+=Number(waterAt(f,i));if(open(f,i)){const m=material(f,i);grounds[m]=(grounds[m]??0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);boardwalkCells+=Number(m==='surface-wood-floor'&&r.networkRows[i>>6][i%64]==='1');reedCells+=Number(f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-reed-clump');}}
 if(!Array.isArray(r.sourceAppliedCells)||r.sourceAppliedCells.length<20||r.sourceAppliedCells.some(i=>r.networkRows[i>>6]?.[i%64]!=='1'||!open(f,i)||material(f,i)!=='surface-wood-floor'))fail('actual source timber ribbon overwritten');
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),d=distances(f,r.spawnIndex),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,record=landmarks?.landmarks?.find(v=>v.id===profile.destinationLandmarkId),actualWillows=r.willows.filter(i=>f.objectBindings[f.objectMap[i]]?.asset==='core:obstacle-willow-tree'&&f.objectCollisionMask[i]);
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<40||[...biomes.values()].filter(n=>n/total>.03).length<3||waterCells<20||boardwalkCells<20||reedCells<10||r.deck.length<4||r.deck.some(i=>!open(f,i)||material(f,i)!=='surface-wood-floor')||actualWillows.length!==r.willows.length||r.pools.some(p=>p.cells.some(i=>!waterAt(f,i))))fail('physical wetland requirement missing '+JSON.stringify({asset,biomes:[...biomes],waterCells,boardwalkCells,reedCells,distance:d[r.destinationIndex]}));
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geography:r.geography,waterCells,boardwalkCells,reedCells,willowCount:actualWillows.length,optionalPoolCount:r.pools.length,poolCells:r.poolCells,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,deckCells:r.deck}],finalMapSha256:goal.finalMapSHA};
}
