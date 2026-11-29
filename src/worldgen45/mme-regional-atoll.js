// W05 opt-in: an inhabited sandy ring between two salt coasts. Genuine PL16
// trails remain open; community rainwater is held in land-side lined tanks.
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, distances, biomeOwners, terrainFingerprint } from './mme-nature-fields.js';
const parents=new WeakMap();
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,a])=>[k,plain(a)])):v;
const digest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
const fail=message=>{const e=Error(message);e.code='E_REGIONAL_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const material=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),q=ns.slice(0,1),seen=new Uint8Array(4096);if(q.length)seen[q[0]]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&!seen[j]&&open(f,j)){seen[j]=1;q.push(j);}return ns.every(j=>seen[j]);}
export function validateAtollContent(p,id){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||!exact(p.source,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||p.places?.some(v=>!exact(v,['id','nameJa','asset'])))fail('Atoll content has unknown/missing fields');
 if(p.schemaVersion!=='t06-regional-content-v1'||p.world!=='W05'||id!=='mme-06-05'||p.chapters?.length!==3||p.chapters.some(v=>typeof v!=='string'||!v.trim())||p.destinationLandmarkId!=='shared-water-court'||p.landmarkAsset!=='core:obstacle-well'||p.places?.length!==1||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.source.pipelineId!=='PL16'||p.source.bindingId!=='w05-atoll-trails'||p.source.resourceRef!=='mega-mega-expansion-t06:pl16-atoll-trails'||p.source.projectionRevision!=='pl16-atoll-water-ground-v2')fail('Invalid T06 W05 atoll identity');return p;
}
// Independent read of every empty-lune decision, endpoint and integer raster.
// Poisson is y/x ordered; the graph's real input normalizer is x/y/ID ordered.
export function validateAtollRaw(raw){
 if(!raw||Object.keys(raw).sort().join(',')!=='mask,paths,points,rng'||raw.points?.type!=='point-set'||raw.rng?.type!=='graph'||raw.paths?.type!=='path-set'||raw.mask?.type!=='binary-mask'||raw.mask.value.data?.length!==4096)fail('PL16 typed endpoints missing');
 const ps=raw.points.value,g=raw.rng.value,paths=raw.paths.value,b=raw.mask.value.bounds,n=ps.items.length,ordered=ps.items.slice().sort((a,b)=>a.x-b.x||a.y-b.y||a.id.localeCompare(b.id));
 if(b.width!==64||b.height!==64||digest(ps.bounds)!==digest(b)||digest(g.bounds)!==digest(b)||ps.algorithm!=='poisson-disk'||n<2||n>96||ps.count!==n||digest(ps.items)!==digest(ps.items.slice().sort((a,b)=>a.y-b.y||a.x-b.x))||digest(ordered)!==digest(g.points)||g.algorithm!=='relative-neighborhood-graph'||g.graphRule!=='empty-lune-max-distance'||paths.items.length!==g.edges.length||paths.count!==g.edges.length)fail('PL16 original Poisson/RNG identity differs');
 const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2,expected=[];let evaluations=0,blocked=0;
 for(let a=0;a<n;a++)for(let z=a+1;z<n;z++){
  const d=sq(g.points[a],g.points[z]);evaluations++;let obstruction=false;
  for(let k=0;k<n;k++)if(k!==a&&k!==z){evaluations++;if(Math.max(sq(g.points[a],g.points[k]),sq(g.points[z],g.points[k]))<d-1e-12){obstruction=true;break;}}
  if(obstruction)blocked++;else expected.push({id:`edge-${expected.length+1}`,from:a,to:z,weight:Math.sqrt(d)});
 }
 if(digest(expected)!==digest(g.edges)||g.evaluationCount!==evaluations||g.blockedPairCount!==blocked||g.candidatePairCount!==n*(n-1)/2||g.acceptedEdgeCount!==expected.length||g.worstCaseEvaluationCount!==n*(n-1)/2*(n-1)||g.memoryEstimateBytes>1048576||ps.memoryEstimateBytes>1048576)fail('PL16 graph violates true empty-lune rule/counters');
 const raster=new Uint8Array(4096),mark=(x,y)=>{if(x>=b.x&&x<b.x+64&&y>=b.y&&y<b.y+64)raster[(y-b.y)*64+x-b.x]=1;};
 for(let k=0;k<expected.length;k++){
  const e=expected[k],a=g.points[e.from],z=g.points[e.to];if(paths.items[k].id!==e.id||digest(paths.items[k].points)!==digest([a,z]))fail('PL16 path lost actual graph endpoints');
  let [x0,y0,x1,y1]=[Math.round(a.x),Math.round(a.y),Math.round(z.x),Math.round(z.y)];if(x1<x0||x1===x0&&y1<y0)[x0,y0,x1,y1]=[x1,y1,x0,y0];
  const majorX=Math.abs(x1-x0)>=Math.abs(y1-y0),flip=!majorX&&y0>y1,[ax,ay,bx,by]=flip?[x1,y1,x0,y0]:[x0,y0,x1,y1],length=majorX?bx-ax:by-ay,start=majorX?ax:ay,end=majorX?bx:by;let prior=null;
  for(let t=start;t<=end;t++){const offset=t-start,minor=(majorX?ay:ax)+(length?Math.floor((2*offset*(majorX?by-ay:bx-ax)+length)/(2*length)):0);if(majorX){mark(t,minor);if(prior!==null&&minor!==prior)mark(t,prior);}else{mark(minor,t);if(prior!==null&&minor!==prior)mark(prior,t);}prior=minor;}
 }
 if(Array.from(raster).some((v,i)=>v!==raw.mask.value.data[i]))fail('PL16 mask differs from full genuine edge raster');
 const seen=new Set([0]),q=[0];for(let h=0;h<q.length;h++)for(const e of expected){const j=e.from===q[h]?e.to:e.to===q[h]?e.from:-1;if(j>=0&&!seen.has(j)){seen.add(j);q.push(j);}}if(seen.size!==n)fail('PL16 genuine graph disconnected');return raw;
}
function geography(view,bounds,land){
 const fs=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,value:t.value??t})),e=fs.find(v=>v.value.fieldKind==='elevation'),m=fs.find(v=>v.value.fieldKind==='moisture'),macro=view.landmassSnapshot?.value;
 const sample=(v,i)=>{const b=v?.bounds??bounds,x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;return v?.data&&x>=0&&y>=0&&x<b.width&&y<b.height?Number(v.data[y*b.width+x]):null;};
 const elevation=Array.from({length:4096},(_,i)=>sample(e?.value,i)),moisture=Array.from({length:4096},(_,i)=>sample(m?.value,i));
 if(!e||!m||elevation.some(v=>!Number.isFinite(v))||moisture.some(v=>!Number.isFinite(v))||macro?.kind!=='crater-landmass'||macro.data?.length!==4096||macro.coastDistances?.length!==4096||Array.from(macro.data).some((v,i)=>v!==land[i]))fail('Actual G06 atoll/elevation/moisture missing');
 return{land:plain(macro.data),coastDistance:plain(macro.coastDistances),elevation,moisture,fieldIds:{elevation:e.id,moisture:m.id},fieldHashes:Object.fromEntries(fs.map(v=>[v.id,digest(v.value)])),macroHash:digest(macro)};
}
export function produceAtollContent(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource;validateAtollContent(profile,'mme-06-05');
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.executed?.nodeOrder.join(',')!=='poisson,rng,paths,mask')fail('Bounded genuine PL16 source missing');
 const raw=plain(validateAtollRaw(w.executed.outputs)),work=w.executed.budget.usage,limits=w.executed.budget.limits;if(work.nodes!==4||work.evaluations!==raw.rng.value.evaluationCount||Object.entries(work).some(([k,v])=>v>0&&(!Number.isFinite(limits[k])||v>limits[k])))fail('PL16 actual finite work differs');
 const geo=geography(o.view,f.bounds,o.landMask),{coastDistance,moisture,elevation}=geo,cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),mask=raw.mask.value.data,origin=raw.mask.value.bounds,sites=raw.points.value.items.map(p=>({...p,x:p.x-origin.x,y:p.y-origin.y}));
 const p=palette(f),sand=p.ground('surface-sand'),trail=p.ground('surface-trail'),soil=p.ground('surface-dirt'),grass=p.ground('surface-grass'),wood=p.ground('surface-wood-floor'),slab=p.ground('surface-polished-stone'),stone=p.ground('surface-cobblestone'),water=p.wall('surface-shallow-water-as-wall'),screen=p.wall('wall-wood'),bush=p.decor('potted-herb'),shell=p.decor('seashell-scatter'),pottery=p.decor('pottery-set'),rope=p.decor('rope-coil'),owners=biomeOwners(f,['waterbank','court-yard','garden-soil']);
 const networkDistance=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){networkDistance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(networkDistance[j]>networkDistance[q[h]]+1){networkDistance[j]=networkDistance[q[h]]+1;q.push(j);}
 const maxCoast=Math.max(...cells.map(i=>coastDistance[i])),groveThreshold=[.64,.51,.40][floor-1],grove=[];
 for(const i of cells){const green=coastDistance[i]>Math.max(2,maxCoast*.24)&&field(i%64,i>>6,s^1979,10)+moisture[i]*.23>groveThreshold,kind=coastDistance[i]<=2?'waterbank':green?'garden-soil':'court-yard';paint(f,i,mask[i]?trail:green?grass:sand,0,green&&hash(i,930,s)<.05?bush:!green&&coastDistance[i]<=2&&hash(i,931,s)<.035?shell:0);f.biomeMap[i]=owners[kind];if(green)grove.push(i);}
 // The mandatory catchment is a real land-side site, with source-linked apron,
 // an isolated lined tank, open collection slab and working deck. No saltwater
 // channel, claim of potable quality or hydraulic/NPC simulation is introduced.
 const opportunities=[];
 for(const site of sites){const c=Math.round(site.y)*64+Math.round(site.x);if(c<0||c>=4096||!writable(f,o,c)||!open(f,c))continue;
  for(const t of around(c,4)){const tx=t%64,ty=t>>6;if(tx<3||tx>57||ty<3||ty>57)continue;const tank=[t,t+1,t+64,t+65,t+128,t+129],rim=[...new Set(tank.flatMap(adjacent))].filter(i=>!tank.includes(i)),area=around(c,3);
   if(![...tank,...rim,...area].every(i=>writable(f,o,i)&&open(f,i))||tank.some(i=>mask[i])||tank.includes(c)||coastDistance[t]<2||Math.hypot(tx-site.x,ty-site.y)>5)continue;
   opportunities.push({siteId:site.id,center:c,tank,rim,area,score:coastDistance[t]+moisture[t]*2+hash(c,t,s)*.2});
  }
 }
 opportunities.sort((a,b)=>b.score-a.score||a.center-b.center||a.tank[0]-b.tank[0]);let primary;
 for(const candidate of opportunities){const saved=candidate.tank.map(i=>[i,f.floorMask[i],f.wallMask[i]]);let feasible=true;for(const i of candidate.tank){if(!canBlock(f,i)){feasible=false;break;}f.floorMask[i]=0;f.wallMask[i]=1;}for(const [i,a,b]of saved){f.floorMask[i]=a;f.wallMask[i]=b;}if(feasible){primary=candidate;break;}}
 if(!primary)fail('No genuine atoll site supports isolated communal tank');
 const reserved=new Set([...around(primary.center,4),...primary.tank,...primary.rim]),catchment=primary.area.filter(i=>!primary.tank.includes(i)),deck=[];
 for(const i of catchment){paint(f,i,mask[i]?trail:slab);f.biomeMap[i]=owners['court-yard'];}
 for(const i of primary.rim){paint(f,i,mask[i]?trail:stone);f.biomeMap[i]=owners['court-yard'];}
 for(const i of primary.tank)paint(f,i,slab,water);
 for(const i of around(primary.center,4))if(!primary.tank.includes(i)&&!primary.rim.includes(i)&&!catchment.includes(i)&&writable(f,o,i)&&open(f,i)&&!mask[i]&&coastDistance[i]>2){paint(f,i,wood);deck.push(i);}
 const shelters=[],screenCells=[],props=[],occupied=new Set(reserved);
 for(const site of sites){const center=Math.round(site.y)*64+Math.round(site.x);if(center<0||center>=4096||!writable(f,o,center)||coastDistance[center]<=2||hash(center,932,s)>.54)continue;
  const horizontal=Math.abs(site.x-31.5)>Math.abs(site.y-31.5),sign=horizontal?(site.x<31.5?-1:1):(site.y<31.5?-1:1),normal=horizontal?sign:64*sign,tangent=horizontal?64:1,area=around(center,2).filter(i=>writable(f,o,i)&&open(f,i));
  if(area.length<20||area.some(i=>occupied.has(i)))continue;const windward=[-2,-1,0,1,2].map(k=>center+normal*2+tangent*k).filter(i=>area.includes(i)&&!mask[i]),walls=[];
  for(const i of windward)if(hash(Math.floor(i/5),center,s)<[.35,.72,1][floor-1]&&canBlock(f,i)){paint(f,i,wood,screen);walls.push(i);screenCells.push(i);}
  if(!walls.length)continue;
  const floors=area.filter(i=>!walls.includes(i));for(const i of floors){paint(f,i,mask[i]?trail:wood);f.biomeMap[i]=owners['court-yard'];occupied.add(i);}for(const i of walls)occupied.add(i);
  const uses=coastDistance[center]>maxCoast*.45?'water-store':'shore-work-shelter';
  for(const i of floors)if(!mask[i]&&adjacent(i).some(j=>walls.includes(j))&&hash(i,934,s)<.22){const asset=uses==='water-store'?pottery:rope;f.decorationMap[i]=asset;props.push({index:i,siteId:site.id,asset:f.decorationBindings[asset].asset});}
  shelters.push({siteId:site.id,center,normal,use:uses,walls,floors});
 }
 // Coherent inland living windbreak thickets leave true source trails and a
 // one-cell verge open. Conditional terrain eligibility allows zero patches.
 const thicket=[];let palm=f.objectBindings.findIndex(v=>v?.asset==='core:obstacle-palm-tree');if(palm<0){palm=f.objectBindings.length;f.objectBindings.push(normalizeBinding('object',{asset:'core:obstacle-palm-tree',collision:'blocking'}));}
 for(const i of grove)if(!occupied.has(i)&&networkDistance[i]>=2&&coastDistance[i]>2&&hash(i,936,s)<.48&&field(i%64,i>>6,s^2413,6)>[.62,.52,.42][floor-1]&&canBlock(f,i)){paint(f,i,soil);f.objectMap[i]=palm;f.objectCollisionMask[i]=1;thicket.push(i);}
 const destinationIndex=primary.center,d=distances(f,destinationIndex),spawnIndex=cells.filter(i=>d[i]>=24&&open(f,i)&&adjacent(i).every(j=>open(f,j))&&!occupied.has(i)).sort((a,b)=>d[b]-d[a]||hash(a,935,s)-hash(b,935,s))[0];
 if(spawnIndex===undefined)fail('Atoll shared water ground lacks distant reachable entry');
 const trailCells=cells.filter(i=>mask[i]);for(const i of trailCells){if(!open(f,i))fail('PL16 source trail blocked during atoll writing');paint(f,i,trail);}
 // The source site's well marker is intentionally clear of its tank. The
 // marker is a shared draw-point, not the salt lagoon and not a simulated well.
 if(primary.tank.includes(destinationIndex)||!catchment.includes(destinationIndex))fail('Atoll draw-point lost collection ground');
 const sourceProjection={...geo,sites,trailCells,networkDistance:plain(networkDistance),primary:{...primary,catchment,deck},shelters,screenCells,grove,thicket,props,groveThreshold,maxCoast},rawSource={pipelineId:'PL16',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,work:plain(work),limits:plain(limits),outputsHash:digest(raw),endpointHashes:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,digest(v)])),pointCount:sites.length,edgeCount:raw.rng.value.edges.length,rawBounds:origin};
 f.compatibility={...f.compatibility,regionalContent:{schemaVersion:profile.schemaVersion,world:profile.world,seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},rawSource,rawOutputs:raw,sourceProjection,rawSourceHash:digest(rawSource),sourceProjectionHash:digest(sourceProjection),sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f)}};
 parents.set(f,{rawHash:digest(raw),projectionHash:digest(sourceProjection),seed:s,floor});f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;return f.compatibility.regionalContent;
}
export function verifyAtollContent(f,profile,goal,landmarks){
 validateAtollContent(profile,'mme-06-05');const r=f.compatibility?.regionalContent,parent=parents.get(f);
 if(!parent||r?.floor!==parent.floor||r?.seed!==parent.seed||digest(r.rawOutputs)!==parent.rawHash||digest(r.sourceProjection)!==parent.projectionHash)fail('Atoll final receipt detached from actual source/Floor');
 if(r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||r.chapter!==profile.chapters[parent.floor-1])fail('Atoll final terrain/objective/source seal differs');
 const raw=validateAtollRaw(r.rawOutputs),sc=r.sourceProjection,primary=sc.primary;if(digest(raw)!==r.rawSource.outputsHash||digest(r.rawSource)!==r.rawSourceHash||digest(sc)!==r.sourceProjectionHash||Object.entries(raw).some(([k,v])=>digest(v)!==r.rawSource.endpointHashes[k]))fail('Atoll genuine source changed');
 for(const i of sc.trailCells)if(!raw.mask.value.data[i]||!open(f,i)||material(f,i)!=='surface-trail')fail('Actual PL16 trail lost physical floor');
 for(const i of primary.tank)if(raw.mask.value.data[i]||!sc.land[i]||sc.coastDistance[i]<1||!f.wallMask[i]||material(f,i)!=='surface-shallow-water-as-wall')fail('Actual communal tank lost isolated blocked water');
 for(const i of primary.rim)if(!open(f,i)||material(f,i)!==(raw.mask.value.data[i]?'surface-trail':'surface-cobblestone'))fail('Actual communal tank lost its walkable lining');
 for(const i of primary.catchment)if(!open(f,i)||!['surface-trail','surface-polished-stone','surface-cobblestone'].includes(material(f,i)))fail('Actual communal catchment lost collection floor');
 for(const h of sc.shelters){if(!h.walls.length||!sc.sites.some(p=>p.id===h.siteId&&Math.hypot(h.center%64-p.x,(h.center>>6)-p.y)<=1)||h.walls.some(i=>!f.wallMask[i]||material(f,i)!=='wall-wood'||raw.mask.value.data[i])||h.floors.some(i=>!open(f,i)||material(f,i)!==(raw.mask.value.data[i]?'surface-trail':'surface-wood-floor')))fail('Actual Poisson working shelter lost screen/deck');}
 for(const i of sc.thicket)if(!f.objectCollisionMask[i]||f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-palm-tree'||raw.mask.value.data[i]||sc.networkDistance[i]<2||sc.coastDistance[i]<=2)fail('Actual inland windbreak lost source verge');
 for(const prop of sc.props)if(f.decorationBindings[f.decorationMap[prop.index]]?.asset!==prop.asset)fail('Actual shelter working goods changed');
 for(let i=0;i<4096;i++)if(!sc.land[i]&&open(f,i))fail('Actual G06 saltwater was filled');
 const d=distances(f,r.spawnIndex),owners=biomeOwners(f,['waterbank','court-yard','garden-soil']),biomes={},grounds={};for(let i=0;i<4096;i++)if(open(f,i)){biomes[f.biomeMap[i]]=(biomes[f.biomeMap[i]]??0)+1;grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}
 for(const [name,owner]of Object.entries(owners))if(Array.from(d).filter((v,i)=>v>=0&&open(f,i)&&f.biomeMap[i]===owner).length<8)fail('Atoll resident land use missing: '+name);
 if(!landmarks?.landmarks?.find(v=>v.id===profile.destinationLandmarkId)?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset||d[r.destinationIndex]<24||primary.center!==r.destinationIndex||!primary.catchment.includes(r.destinationIndex)||!sc.sites.some(p=>p.id===primary.siteId&&Math.hypot(primary.center%64-p.x,(primary.center>>6)-p.y)<=1)||primary.rim.some(i=>d[i]<0))fail('Atoll actual source-site water ground/progression missing');
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,sourceProjectionHash:r.sourceProjectionHash,rawSource:r.rawSource,trailCells:sc.trailCells.length,tankCells:primary.tank.length,catchmentCells:primary.catchment.length,deckCells:primary.deck.length,shelters:sc.shelters.length,screenCells:sc.screenCells.length,groveCells:sc.grove.length,thicketCells:sc.thicket.length,optionalGoods:sc.props.length,biomeCount:Object.keys(biomes).length,biomeCells:biomes,grounds,spawnIndex:r.spawnIndex,destinationIndex:r.destinationIndex,goalDistance:d[r.destinationIndex],finalMapSha256:goal.finalMapSHA};
}
