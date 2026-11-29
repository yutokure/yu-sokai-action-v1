// A real G06 atoll carries a pale, walkable shallow sea-floor. Its central
// lagoon and outer abyss remain blocked water. Build-time PL20 DLA rasters
// grow branching reef bodies along the current and leave several sand lanes.
// Endpoints are selected from the completed terrain; they never carve a route.
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const fail=m=>{const e=Error(`T11 coral atoll: ${m}`);e.code='E_OCEAN_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const parents=new WeakMap();
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const wallAt=(f,i,m)=>!!f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material===m;
const groundAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function motif(stamp){const points=[];for(let y=0;y<stamp.height;y++)for(let x=0;x<stamp.width;x++)if(stamp.rows[y][x]==='1')points.push([x,y]);return{stamp,minX:Math.min(...points.map(p=>p[0])),minY:Math.min(...points.map(p=>p[1])),width:Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))+1,height:Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]))+1};}
function sample(a,x,y){const dx=x-a.x,dy=y-a.y,u=(dx*a.c+dy*a.sn)/a.rx+.5,v=(-dx*a.sn+dy*a.c)/a.ry+.5,sx=Math.floor(a.m.minX+(u+a.shear*(v-.5))*a.m.width),sy=Math.floor(a.m.minY+v*a.m.height);return sx>=0&&sx<a.m.stamp.width&&sy>=0&&sy<a.m.stamp.height&&a.m.stamp.rows[sy][sx]==='1';}
function channels(f){const ns=[];for(let i=0;i<4096;i++)if(open(f,i)){const a=adjacent(i).filter(j=>open(f,j));if(a.length>=3)ns.push(i);}return ns;}
export function produceCoralAtoll(f,o){
 const {profile,seed:s,floor}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||o.landMask?.length!==4096||o.semanticMask?.length!==4096||![1,2,3].includes(floor))fail('bounded formal atoll context missing');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<400)fail('insufficient unreserved formal atoll floor');
 const upstream=Array.from({length:4096},(_,i)=>!o.landMask[i]?[i,f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.objectCollisionMask[i]]:null).filter(Boolean);
 const waterMask=Uint8Array.from({length:4096},(_,i)=>!o.landMask[i]),shore=distanceField(waterMask);
 const p=palette(f);
 // T11-only surface appearances retain the exact material and collision roles.
 // Cool pale sand reads as a sea-floor; subdued teal vegetation cannot be
 // mistaken for the bright terrestrial moss of the near-coast baseline.
 const ground=(material,appearance)=>{const binding=normalizeBinding('floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance});let id=f.floorBindings.findIndex(x=>JSON.stringify(x)===JSON.stringify(binding));if(id<0){id=f.floorBindings.length;f.floorBindings.push(binding);}return id;};
 const sand=ground('surface-sand',{hsv:{hue:10,saturation:.42,value:1.05},tint:'#b8e5e8'}),flat=ground('surface-shallow-water',{hsv:{hue:0,saturation:.65,value:.95},tint:'#d2eced'}),meadow=ground('surface-moss',{hsv:{hue:78,saturation:.58,value:.78},tint:'#c1dce2'}),rubble=ground('surface-gravel',{hsv:{hue:0,saturation:.5,value:.9},tint:'#d8bbb7'}),coral=p.wall('wall-coral');
 const sprig=p.decor('coral-sprig'),shell=p.decor('seashell-scatter'),star=p.decor('starfish'),grass=p.decor('seaweed'),pearl=p.decor('pearl-shell');
 const owners=biomeOwners(f,['reef-flat','lagoon-sand','kelp-meadow']);
 // A broad current-facing half of the ring grows reef. Seed changes the current,
 // coral nursery, colony scale and shoreline intersections. There is no counted
 // list of mandatory colonies: the one required meaning is a materialized reef.
 const current=hash(11,901,s)*Math.PI*2,cx=-f.bounds.x,cy=-f.bounds.y;
 const opportunities=cells.filter(i=>shore[i]>=2).sort((a,b)=>field(b%64,b>>6,s^9317,12)-field(a%64,a>>6,s^9317,12)||a-b);
 const colonies=[];
 for(const i of opportunities){
  const x=i%64,y=i>>6,face=Math.cos(Math.atan2(y-cy,x-cx)-current);
  if(face<-.25||hash(i,737,s)>.022||colonies.some(a=>Math.hypot(a.x-x,a.y-y)<9))continue;
  const m=motif(profile.source.stamps[hash(i,771,s)>.5?1:0]),angle=current+(hash(i,772,s)-.5)*1.5;
  colonies.push({m,x,y,angle,c:Math.cos(angle),sn:Math.sin(angle),rx:12+hash(i,773,s)*14+(floor-1)*2.4,ry:8+hash(i,774,s)*9+(floor-1)*1.2,shear:(hash(i,775,s)-.5)*.6});
 }
 // If the current offers no nursery, the largest broad cell catchment supplies
 // the required reef body. This is one semantic required-system placement, not
 // a fixed quota for optional scenery or a fabricated DLA raster.
 if(!colonies.length){const i=opportunities[0],m=motif(profile.source.stamps[hash(99,771,s)>.5?1:0]);if(i===undefined)fail('atoll has no broad coral nursery');colonies.push({m,x:i%64,y:i>>6,angle:current,c:Math.cos(current),sn:Math.sin(current),rx:22+(floor-1)*2.4,ry:16+(floor-1)*1.2,shear:0});}
 const body=new Uint8Array(4096);for(const i of cells)body[i]=Number(colonies.some(a=>sample(a,i%64,i>>6)));
 const bodyDistance=distanceField(body),shelter=i=>field(i%64,i>>6,s^6217,13)*12+shore[i]*.6-bodyDistance[i]*.25+(floor-1)*.85;
 const gardens=new Set(cells.filter(i=>!body[i]).sort((a,b)=>shelter(b)-shelter(a)||a-b).slice(0,Math.floor(cells.length*(.17+(floor-1)*.04))));
 const candidates=[];let reefFloorCells=0;
 for(const i of cells){const x=i%64,y=i>>6,kind=bodyDistance[i]<=1?'reef-flat':gardens.has(i)?'kelp-meadow':'lagoon-sand';
  const ground=kind==='reef-flat'?flat:kind==='kelp-meadow'?meadow:sand;
  const decor=hash(i,801,s)<(kind==='kelp-meadow'?.2:kind==='reef-flat'?.1:.035)?kind==='kelp-meadow'?grass:kind==='reef-flat'?sprig:hash(i,802,s)<.3?star:shell:0;
  paint(f,i,ground,0,decor);f.biomeMap[i]=owners[kind];reefFloorCells+=Number(kind==='reef-flat');
  // Thick DLA interiors become coral walls. Thin branches remain walkable reef
  // flat. Connectivity-preserving accretion leaves naturally eroded apertures.
  if(body[i]&&adjacent(i).filter(j=>body[j]).length>=2&&field(x,y,s^3527,6)>.29-(floor-1)*.025)candidates.push(i);
 }
 const reefWalls=[];
 for(const i of candidates.sort((a,b)=>hash(a,991,s)-hash(b,991,s)))if(canBlock(f,i)){paint(f,i,rubble,coral);reefWalls.push(i);}
 // Optional sand bowls are depressions in lee-side meadow. Their count, scale,
 // contact with reefs and even presence vary; they never become blocked water.
 const bowls=[];
 for(const a of sites(s^9123,['sand-bowl'],9)){const c=Math.round(a.y)*64+Math.round(a.x);if(!writable(f,o,c)||!gardens.has(c)||bodyDistance[c]<2||hash(c,882,s)<.35)continue;const shape={...a,rx:a.rx*.65,ry:a.ry*.55},drawn=[];for(const i of around(c,7))if(writable(f,o,i)&&open(f,i)&&oval(i%64,i>>6,shape)<1&&bodyDistance[i]>1){paint(f,i,sand,0,hash(i,803,s)<.09?pearl:0);f.biomeMap[i]=owners['lagoon-sand'];drawn.push(i);}if(drawn.length)bowls.push({x:a.x,y:a.y,rx:shape.rx,ry:shape.ry,cells:drawn});}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 // The entry is chosen from the finished floor beside an actual coral shoulder,
 // where clear sand, reef mass and a deep-water margin can orient a first visit.
 // It is still a distant endpoint of generated terrain; no cell or route changes.
 const reefVisible=safe.filter(i=>around(i,6).filter(j=>wallAt(f,j,'wall-coral')).length>=3&&shore[i]<=9);
 const spawnIndex=reefVisible.sort((a,b)=>probe[b]-probe[a]||a-b)[0];if(spawnIndex===undefined)fail('no safe reef-visible marine entry');const d=distances(f,spawnIndex);
 const destinationIndex=safe.filter(i=>d[i]>=40&&around(i,4).filter(j=>wallAt(f,j,'wall-coral')).length>=2).map(i=>({i,score:Math.min(d[i],85)*.07-Math.hypot(i%64-cx,(i>>6)-cy)*.22+field(i%64,i>>6,s^3901,7)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
 if(destinationIndex===undefined||reefWalls.length<20)fail('genuine reef lacks a distant reachable lagoon approach '+JSON.stringify({walls:reefWalls.length,safe:safe.length}));
 f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 const projection={presentationRevision:'cool-seafloor-v2',entrySelection:'generated-reef-shoulder',current,center:{x:cx,y:cy},colonies:colonies.map(a=>({stampId:a.m.stamp.id,x:a.x,y:a.y,angle:a.angle,rx:a.rx,ry:a.ry,shear:a.shear})),reefWalls,bodyRows:Array.from({length:64},(_,y)=>Array.from(body.slice(y*64,y*64+64)).join('')),sandBowls:bowls};
 const r={schemaVersion:profile.schemaVersion,world:'W01',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),projection,projectionSha256:digest(projection),upstreamWater:upstream,upstreamWaterSha256:digest(upstream),reefFloorCells,semantics:'G06 annular shallow sea-floor; unchanged deep lagoon/outer water; genuine build-time PL20 coral bodies conditioned by current/shore, sand channels and lee meadows; endpoints selected after generation; no diving or fixed itinerary'};
 f.compatibility={...f.compatibility,oceanContent:r};parents.set(f,{sourceSha256:r.sourceSha256,projectionSha256:r.projectionSha256,upstreamWaterSha256:r.upstreamWaterSha256,seed:s,floor});return r;
}
export function verifyCoralAtoll(f,profile,goal,landmarks){
 const r=f.compatibility?.oceanContent,parent=parents.get(f);
 if(!parent||r?.world!=='W01'||r.seed!==parent.seed||r.floor!==parent.floor||r.sourceSha256!==parent.sourceSha256||r.sourceSha256!==digest(profile.source)||r.projectionSha256!==parent.projectionSha256||digest(r.projection)!==parent.projectionSha256||r.upstreamWaterSha256!==parent.upstreamWaterSha256||digest(r.upstreamWater)!==parent.upstreamWaterSha256||r.terrainSeal!==terrainFingerprint(f))fail('actual parent/source/terrain projection witness differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('actual objective detached from coral landscape');
 for(const [i,...v] of r.upstreamWater)if(digest([f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.objectCollisionMask[i]])!==digest(v))fail('formal deep water was changed');
 const owners=new Map(),grounds={},d=distances(f,r.spawnIndex);let coralWalls=0,deepWater=0,sourceCoralWalls=0;
 for(let i=0;i<4096;i++){
  if(wallAt(f,i,'wall-coral')){coralWalls++;if(r.projection.bodyRows[i>>6][i%64]==='1')sourceCoralWalls++;}
  deepWater+=Number(wallAt(f,i,'surface-deep-water-as-wall'));
  if(open(f,i)){owners.set(f.biomeMap[i],(owners.get(f.biomeMap[i])??0)+1);const g=groundAt(f,i);grounds[g]=(grounds[g]??0)+1;}
 }
 const total=[...owners.values()].reduce((a,b)=>a+b,0),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,nearReef=around(r.destinationIndex,4).filter(i=>wallAt(f,i,'wall-coral')).length;
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<40||coralWalls<20||sourceCoralWalls<20||deepWater<100||nearReef<2||[...owners.values()].filter(n=>n/total>.03).length<3)fail('FinalMap reef, sea-floor/biomes or required lagoon focus missing '+JSON.stringify({asset,coralWalls,deepWater,nearReef,owners:[...owners],distance:d[r.destinationIndex]}));
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,source:{pipelineId:'PL20',location:'build-time',file:profile.source.file,fileSha256:profile.source.fileSha256,stamps:profile.source.stamps.map(x=>({id:x.id,outputHash:x.outputHash}))},projectionSha256:r.projectionSha256,coralWalls,sourceCoralWalls,deepWaterCells:deepWater,grounds,biomeCount:owners.size,biomeShares:Object.fromEntries([...owners].map(([id,n])=>[id,n/total])),sandChannelJunctions:channels(f).length,optionalSandBowls:r.projection.sandBowls.length,colonies:r.projection.colonies.map(x=>({...x})),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,nearbyCoralWalls:nearReef}],finalMapSha256:goal.finalMapSHA};
}
