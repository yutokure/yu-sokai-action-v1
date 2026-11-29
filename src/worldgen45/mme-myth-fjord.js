// A PL16 trail network follows a formal G15 fjord landscape. Coastline water
// and protected K1 cells are upstream-owned; rock clusters never replace them.
// Candidate formation is independent of objectives. Endpoints are selected only
// after the landscape exists, with no prescribed visitation sequence.
import { hash, field, palette, writable, paint, open, distances, selectJourney, terrainFingerprint, biomeOwners, sites, oval } from './mme-nature-fields.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
const fail=message=>{const e=Error(`T03 fjord: ${message}`);e.code='E_MYTH_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
const rawDigest=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
const stoneAt=(f,i)=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cliff-rock';
const waterAt=(f,i)=>!!(f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??''));
function acceptRock(f,index){
 const neighbors=adjacent(index).filter(i=>open(f,i)),domain=new Set(around(index,2)),seen=new Set(neighbors.slice(0,1)),q=[...seen];
 for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==index&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
 return neighbors.every(i=>seen.has(i));
}
export function produceFjord(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='poisson,rng,paths,mask')fail('genuine PL16/64x64 source missing');
 const network=Uint8Array.from(raw.value.data),networkDistance=distanceField(network),waterMask=Uint8Array.from({length:4096},(_,i)=>!o.landMask[i]),shoreDistance=distanceField(waterMask),upstreamWaterMask=Uint8Array.from({length:4096},(_,i)=>!o.landMask[i]&&waterAt(f,i));
 const p=palette(f),shore=p.ground('surface-gravel'),heath=p.ground('surface-grass'),grove=p.ground('surface-moss'),trail=p.ground('surface-trail'),frost=p.ground('surface-snow'),rock=p.wall('wall-cliff-rock'),poolWater=p.wall('surface-shallow-water-as-wall');
 const rune=p.decor('rune-glyph'),pebble=p.decor('pebble-cluster'),lichen=p.decor('clover-patch'),fern=p.decor('fern'),shell=p.decor('shell-fossil');
 const owners=biomeOwners(f,['tidal-stone','lichen-heath','mist-grove']);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 if(cells.length<300)fail('insufficient unreserved formal fjord land');
 // The coast-distance field and sheltered wet hollows shape connected, unequal
 // habitats; quantiles calibrate regional coverage, never point/prop quotas.
 const shoreScore=i=>shoreDistance[i]+field(i%64,i>>6,seed^6001,11)*3;
 const coast=new Set(cells.slice().sort((a,b)=>shoreScore(a)-shoreScore(b)||a-b).slice(0,Math.floor(cells.length*.29)));
 const moisture=i=>field(i%64,i>>6,seed^1987,14)*13-shoreDistance[i]*.24+(floor-1)*.8;
 const sheltered=new Set(cells.filter(i=>!coast.has(i)).sort((a,b)=>moisture(b)-moisture(a)||a-b).slice(0,Math.floor(cells.length*(.23+(floor-1)*.035))));
 const candidates=[];let trailCells=0,frostCells=0;
 for(const i of cells){const x=i%64,y=i>>6,kind=coast.has(i)?'tidal-stone':sheltered.has(i)?'mist-grove':'lichen-heath';
  const cold=floor===3&&!coast.has(i)&&!sheltered.has(i)&&field(x,y,seed^3091,8)>.53;
  const onTrail=!!network[i],ground=onTrail?trail:cold?frost:kind==='tidal-stone'?shore:kind==='mist-grove'?grove:heath;
  paint(f,i,ground,0,hash(x,y,seed^883)<(kind==='mist-grove'?.17:.055)?kind==='mist-grove'?fern:kind==='tidal-stone'?(hash(x,y,seed^884)<.3?shell:pebble):lichen:0);f.biomeMap[i]=owners[kind];trailCells+=Number(onTrail);frostCells+=Number(cold&&!onTrail);
  // Hummocks grow only away from source trails and wet foreshore, thickening
  // with Depth. The local test preserves all pre-existing walkable components.
  if(networkDistance[i]>1&&shoreDistance[i]>2&&field(x,y,seed^3527,6)>.72-(floor-1)*.065)candidates.push(i);
 }
 // Sheltered rock pools can be absent, single or plural. The candidate
 // ellipses are accepted only in broad wet hollows behind the foreshore, then
 // eroded cellwise without disconnecting the existing walkable land. This
 // leaves irregular shores and occasional land bridges, not a repeated pond.
 const pools=[];let poolCells=0;
 for(const site of sites(seed^8173,['rock-pool'],9)){
  const center=Math.round(site.y)*64+Math.round(site.x);
  if(!writable(f,o,center)||shoreDistance[center]<4||field(site.x,site.y,seed^1987,14)<.46||hash(center,771,seed)<.28)continue;
  const shape={...site,rx:site.rx*.65*(1+(floor-1)*.13),ry:site.ry*.65*(1+(floor-1)*.13)};
  const cells=around(center,7).filter(i=>oval(i%64,i>>6,shape)<1);
  if(!cells.length||cells.filter(i=>writable(f,o,i)).length/cells.length<.85)continue;
  const accepted=[];
  for(const i of cells.filter(i=>writable(f,o,i)).sort((a,b)=>oval(a%64,a>>6,shape)-oval(b%64,b>>6,shape)||a-b))if(acceptRock(f,i)){paint(f,i,shore,poolWater,0);accepted.push(i);}
  if(accepted.length){pools.push({x:site.x,y:site.y,rx:shape.rx,ry:shape.ry,angle:site.angle,cells:accepted});poolCells+=accepted.length;}
 }
 let rockCells=0;
 for(const i of candidates.filter(i=>open(f,i)).sort((a,b)=>hash(a,991,seed)-hash(b,991,seed)))if(acceptRock(f,i)){paint(f,i,shore,rock,0);rockCells++;}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 // The waystone belongs beside a deep inlet, yet uses a real long land route.
 // It is not placed across the water, and the shortest route is not carved.
 const primary=safe.filter(i=>d[i]>=40).map(i=>({i,s:Math.min(d[i],90)*.035-shoreDistance[i]*.8-networkDistance[i]*.5-Math.abs(Math.hypot(i%64-31.5,(i>>6)-31.5)-20)*.8+field(i%64,i>>6,seed^631,7)})).sort((a,b)=>b.s-a.s||a.i-b.i)[0]?.i;
 if(primary===undefined||rockCells<8||trailCells<20)fail('fjord has no remote, physically varied pilgrimage destination');
 const glyphs=[];
 for(const i of around(primary,2).filter(i=>i!==primary&&writable(f,o,i)&&open(f,i)&&!f.protectedRouteMask[i]).sort((a,b)=>hash(a,199,seed)-hash(b,199,seed)).slice(0,3)){f.decorationMap[i]=rune;glyphs.push(i);}
 if(!glyphs.length)fail('rune waystone cannot carry its actual glyphs');
 // Optional cairn echoes sample source crossroads on sheltered land. Count can
 // be zero; the required destination is the only invariant physical marker.
 const echoes=[];
 for(const i of cells)if(open(f,i)&&network[i]&&adjacent(i).filter(j=>network[j]).length>=3&&shoreDistance[i]>1&&hash(i,781,seed)<.035&&Math.abs(i%64-primary%64)+Math.abs((i>>6)-(primary>>6))>5){f.decorationMap[i]=rune;echoes.push(i);}
 f.decorationMap[spawnIndex]=0;f.decorationMap[primary]=0;
 const rawSource={pipelineId:'PL16',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage};
 const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:primary},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,networkRows:Array.from({length:64},(_,y)=>Array.from(network.slice(y*64,y*64+64)).join('')),upstreamWaterRows:Array.from({length:64},(_,y)=>Array.from(upstreamWaterMask.slice(y*64,y*64+64)).join('')),formalLandRows:Array.from({length:64},(_,y)=>Array.from(o.landMask.slice(y*64,y*64+64)).join('')),glyphs,echoes,pools,poolCells,trailCells,frostCells,rockCells,semantics:'formal G15 inlets retained; PL16 sparse natural trails; conditional foreshore, heath, sheltered moss and optional rock pools; connection-preserving basalt growth; one remote rune waystone, optional source-junction echoes'};
 f.compatibility={...f.compatibility,mythContent:receipt};return receipt;
}
export function verifyFjord(f,profile,goal,landmarks){
 const r=f.compatibility?.mythContent;
 if(!r||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source seal differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('final objective is detached or too near');
 if(!Array.isArray(r.networkRows)||r.networkRows.length!==64||r.networkRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x))||r.rawSource?.nodeOrder?.join(',')!=='poisson,rng,paths,mask')fail('raw network witness missing');
 const raw={type:'binary-mask',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:Uint8Array.from(r.networkRows.join(''),Number)}};
 if(rawDigest(raw)!==r.rawSource.outputHash)fail('raw PL16 output was altered');
 if(!Array.isArray(r.upstreamWaterRows)||r.upstreamWaterRows.length!==64||r.upstreamWaterRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x)))fail('formal projected fjord water witness missing');
 for(let i=0;i<4096;i++)if(r.upstreamWaterRows[i>>6][i%64]==='1'&&!waterAt(f,i))fail('a projected inlet water cell was replaced');
 let rockCells=0,waterCells=0,trailCells=0,frostCells=0;const biomes=new Map(),grounds={};
 for(let i=0;i<4096;i++){rockCells+=Number(stoneAt(f,i));waterCells+=Number(waterAt(f,i));if(open(f,i)){const m=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[m]=(grounds[m]??0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);if(m==='surface-trail'&&r.networkRows[i>>6][i%64]==='1')trailCells++;frostCells+=Number(m==='surface-snow');}}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),d=distances(f,r.spawnIndex),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 const actualGlyphs=around(r.destinationIndex,2).filter(i=>f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-rune-glyph');
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<40||biomes.size<3||[...biomes.values()].filter(n=>n/total>.03).length<3||rockCells<8||waterCells<20||trailCells<20||actualGlyphs.length<1)fail('final fjord physical requirement missing '+JSON.stringify({asset,biomes:[...biomes],rockCells,waterCells,trailCells,glyphs:actualGlyphs.length,distance:d[r.destinationIndex]}));
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rawSource:r.rawSource,sourceSha256:r.sourceSha256,rockCells,waterCells,trailCells,frostCells,optionalPoolCount:r.pools.length,poolCells:r.poolCells,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,glyphCells:actualGlyphs}],optionalEchoCount:r.echoes.length,finalMapSha256:goal.finalMapSHA};
}
