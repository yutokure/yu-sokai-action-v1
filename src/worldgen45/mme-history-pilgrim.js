// World-owned PL12 projection; formal G26 remains the unmodified carrier.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),plain=v=>JSON.parse(JSON.stringify(v,(k,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const fail=m=>{const e=Error(m);e.code='E_HISTORY_CONTENT';throw e;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const md=(i,j)=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6));
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*64+x+n%w);
const area=(i,r)=>rect(i%64-r,(i>>6)-r,2*r+1,2*r+1).filter(j=>j>=0&&j<4096&&md(i,j)<=2*r);
const mat=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function validatePilgrimRoad(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t07-history-content-v1'||p.world!=='W03'||id&&id!=='mme-07-03')fail('T07 W03 identity/schema differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(c=>typeof c!=='string'||!c||c.length>80))fail('W03 three bounded chapters required');
 if(p.destinationLandmarkId!=='pilgrim-hospice'||p.landmarkAsset!=='core:obstacle-standing-stone'||p.places?.map(x=>x.id).join(',')!=='wayside-inn,pilgrim-hospice,stone-bridge')fail('W03 physical inn/hospice/bridge places differ');
 for(const a of p.places)if(!exact(a,['id','nameJa','asset'])||typeof a.nameJa!=='string'||!a.nameJa||CORE_VISUAL_LIBRARY.asset(a.asset)?.kind!=='object')fail('W03 actual place asset required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL12'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!(/^[a-f0-9]{64}$/).test(s.fileSha256)||s.bindingId!=='w03-pilgrim-rooms'||s.resourceRef!=='mega-mega-expansion-t07:pl12-pilgrim-road'||s.projectionRevision!=='pl12-pilgrim-road-v1')fail('W03 genuine PL12 source declaration required');return p;
}

function component(f){const seen=new Uint8Array(4096);let largest=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}if(q.length>largest.length)largest=q;}return new Set(largest);}
function path(f,a,b){const d=distances(f,b);if(d[a]<0)fail('W03 fitted rest has no real approach');const out=[a];while(out.at(-1)!==b){const n=ns(out.at(-1)).find(i=>d[i]===d[out.at(-1)]-1);out.push(n);}return out;}
function blockable(f,i){const a=ns(i).filter(j=>open(f,j)),domain=new Set(area(i,2)),q=a.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return a.every(j=>seen.has(j));}
export function producePilgrimRoad(f,o){
 validatePilgrimRoad(o.profile);const {profile,seed:s,floor}=o,w=o.typedSource,outputs=w?.executed?.outputs,raw=outputs?.mask,rooms=outputs?.rooms,paths=outputs?.paths;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy??{}).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='scatter,tunnel,mask'||raw?.type!=='binary-mask'||raw.value.data.length!==4096||rooms?.type!=='room-set'||rooms.value.algorithm!=='room-scatter'||rooms.value.targetRoomCount!==28||paths?.type!=='path-set'||paths.value.algorithm!=='tunneling'||paths.value.count!==rooms.value.count-1)fail('W03 actual room-scatter/tunneling/thin mask required');
 const p=palette(f),grass=p.ground('surface-grass'),trail=p.ground('surface-trail'),road=p.ground('surface-cobblestone'),gravel=p.ground('surface-gravel'),wood=p.ground('surface-wood-floor'),stone=p.ground('surface-polished-stone'),wall=p.wall('wall-stone'),timber=p.wall('wall-wood'),water=p.wall('surface-deep-water-as-wall'),owners=biomeOwners(f,['old-street','courtyard','abandoned-yard']);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),owned=new Set(cells),main=component(f),sourceMask=Array.from(raw.value.data),sourceRooms=rooms.value.items.map(r=>({...r,localCenter:(r.center.y-f.bounds.y)*64+r.center.x-f.bounds.x}));
 const carrierWitness=Array.from({length:4096},(_,i)=>i).filter(i=>!owned.has(i)).map(i=>[i,f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]]);
 const wetness=Array.from({length:4096},(_,i)=>field(i%64,i>>6,s,14));
 // Habitat follows local dampness and the real source corridor. It is not a
 // random scatter of scenic objects, and protected formal K1/K2 is untouched.
 for(const i of cells){paint(f,i,sourceMask[i]?trail:grass);f.biomeMap[i]=owners[sourceMask[i]||wetness[i]<.37?'old-street':wetness[i]<.68?'courtyard':'abandoned-yard'];}
 // Reserve the required crossing before optional/required lodging fits.
 // Narrow banks admit the seven-cell runnel; broad terraces admit nine.
 const points=paths.value.items.flatMap(p=>p.points),distanceToSource=i=>Math.min(...points.map(p=>Math.abs(i%64+f.bounds.x-p.x)+Math.abs((i>>6)+f.bounds.y-p.y)));
 const bridgeOptions=[];for(const i of cells)for(const half of [4,3])if(i%64>=6&&i%64<=56&&(i>>6)>=7&&(i>>6)<=55&&main.has(i)&&rect(i%64-3,(i>>6)-half-1,8,2*half+3).every(j=>owned.has(j))){bridgeOptions.push({center:i,half,distance:distanceToSource(i)});break;}
 bridgeOptions.sort((a,b)=>a.distance-b.distance||hash(a.center,1304,s)-hash(b.center,1304,s));const crossing=bridgeOptions[0];if(!crossing)fail('W03 no ownership-safe local stone crossing');
 const reservation=new Set(rect(crossing.center%64-3,(crossing.center>>6)-crossing.half-1,8,2*crossing.half+3));
 // Room dimensions really come from PL12. Fitting admits the nearest complete
 // ownership-safe plot on this bank; it never claims that Raw includes a room floor.
 const fits=[];for(const r of sourceRooms){const rw=r.bounds.width+2+(floor===2?1:0),rh=r.bounds.height+2+(floor===3?1:0);let best;
  for(const i of cells){const x=i%64-Math.floor(rw/2),y=(i>>6)-Math.floor(rh/2);if(x<3||y<3||x+rw>61||y+rh>61||!main.has(i))continue;const apron=rect(x-1,y-1,rw+2,rh+2);if(!apron.every(j=>owned.has(j)&&!reservation.has(j)))continue;const score=md(i,r.localCenter);if(!best||score<best.fitDistance||score===best.fitDistance&&i<best.center)best={roomId:r.id,sourceBounds:r.bounds,sourceCenter:r.center,center:i,x,y,width:rw,height:rh,fitDistance:score};}
  if(best)fits.push(best);
 }
 const first=fits.slice().sort((a,b)=>hash(a.center,1301,s)-hash(b.center,1301,s))[0];if(!first)fail('W03 no complete real inn fit');
 const d0=distances(f,first.center),second=fits.filter(r=>d0[r.center]>=28).sort((a,b)=>d0[b.center]-d0[a.center]||a.roomId.localeCompare(b.roomId))[0];if(!second)fail('W03 no genuinely separated rest places');
 const selected=[{...first,role:'wayside-inn'},{...second,role:'pilgrim-hospice'}];
 // Optional rooms can remain empty, become a shelter or a low ruined wall.
 // Actual spacing and proximity to a thin PL12 path determine admission.
 for(const r of fits){if(selected.some(a=>md(a.center,r.center)<17)||hash(r.center,1302,s)>(floor===2?.30:floor===3?.16:.12))continue;if(!area(r.center,5).some(i=>sourceMask[i]))continue;selected.push({...r,role:floor===3?'old-rest':'optional-inn'});}
 const occupied=new Set(),inns=[],furniture=[];
 const object=id=>{const v=normalizeBinding('object',{asset:id,collision:'blocking'});let n=f.objectBindings.findIndex((x,n)=>n&&JSON.stringify(x)===JSON.stringify(v));if(n<0){if(!f.objectBindings.length)f.objectBindings.push(null);n=f.objectBindings.length;f.objectBindings.push(v);}return n;};
 const bed=object('core:obstacle-bed'),bench=object('core:obstacle-bench'),tree=object('core:obstacle-broadleaf-tree');
 for(const a of selected){const all=rect(a.x,a.y,a.width,a.height),interior=rect(a.x+1,a.y+1,a.width-2,a.height-2),door=a.y*64+a.center%64,door2=(a.y+a.height-1)*64+a.center%64,wallCells=[];
  for(const i of rect(a.x-1,a.y-1,a.width+2,a.height+2)){occupied.add(i);paint(f,i,gravel);}
  for(const i of all){const edge=i%64===a.x||i%64===a.x+a.width-1||(i>>6)===a.y||(i>>6)===a.y+a.height-1;const ruin=a.role==='old-rest'&&hash(i,1303,s)<.55;if(edge&&i!==door&&i!==door2&&!ruin){paint(f,i,wood,floor===3?wall:timber);wallCells.push(i);}else paint(f,i,wood);}
  // Two real doors and sleeping/resting furniture distinguish an inn from a marker.
  const resting=interior.filter(i=>md(i,a.center)>1&&ns(i).every(j=>all.includes(j)));
  for(const [n,i]of resting.slice(0,floor===2?2:1).entries()){const id=n?bench:bed;f.objectMap[i]=id;f.objectCollisionMask[i]=1;furniture.push({index:i,asset:f.objectBindings[id].asset,inn:a.roomId});}
  // Porch/court land use changes independently of furnishing across Floors.
  const porch=rect(a.x,a.y-1,a.width,1);for(const i of porch)paint(f,i,floor===1?gravel:floor===2?stone:trail);
  inns.push({...a,wallCells,interior,doorCells:[door,door2],porch,furnitureCells:resting.slice(0,floor===2?2:1)});
 }
 // A local two-cell drainage cut belongs wholly to the World writer. The
 // unbridgeable main G26 rift remains unchanged. A stone deck crosses its real
 // blocked water opening, with separate land banks and masonry parapets.
 const bridgeFit=crossing.center;
 const bx=bridgeFit%64,by=bridgeFit>>6,channel=rect(bx,by-crossing.half,2,2*crossing.half+1),deck=rect(bx,by,2,2),waterCells=channel.filter(i=>!deck.includes(i)),banks=[rect(bx-2,by,2,2),rect(bx+2,by,2,2)],parapets=[(by-1)*64+bx,(by-1)*64+bx+1,(by+2)*64+bx,(by+2)*64+bx+1];
 for(const i of reservation){occupied.add(i);paint(f,i,gravel);}
 for(const i of waterCells)paint(f,i,0,water);for(const i of [...deck,...banks.flat()])paint(f,i,stone);for(const i of parapets)paint(f,i,stone,wall);
 const bridge={sourcePathId:paths.value.items.slice().sort((a,b)=>Math.min(...a.points.map(p=>Math.abs(bx+f.bounds.x-p.x)+Math.abs(by+f.bounds.y-p.y)))-Math.min(...b.points.map(p=>Math.abs(bx+f.bounds.x-p.x)+Math.abs(by+f.bounds.y-p.y))))[0].id,center:bridgeFit,channel,deck,waterCells:waterCells.filter(i=>!parapets.includes(i)),banks,parapets,marker:banks[0][0]};
 // Fitted sites attach independently to the actual shore/source promenade.
 // No mandatory sequence through all structures is imposed.
 const promenade=cells.filter(i=>open(f,i)&&(sourceMask[i]||ns(i).some(j=>f.protectedRouteMask[j]))),approaches=[];
 for(const a of [...inns.map(a=>({id:a.roomId,index:a.doorCells[0]-64})),{id:'stone-bridge-left',index:banks[0][0]},{id:'stone-bridge-right',index:banks[1][0]}]){
  const d=distances(f,a.index),target=promenade.filter(i=>d[i]>=0&&!occupied.has(i)).sort((x,y)=>d[x]-d[y]||x-y)[0];if(target===undefined)fail('W03 no shore approach');const points=path(f,a.index,target);for(const i of points)if(owned.has(i)&&!occupied.has(i))paint(f,i,road);approaches.push({id:a.id,indices:points});
 }
 const landmarkIndices={'wayside-inn':inns[0].center,'pilgrim-hospice':inns[1].center,'stone-bridge':bridge.marker},di=distances(f,inns[1].center);
 const spawn=cells.filter(i=>main.has(i)&&open(f,i)&&!occupied.has(i)&&di[i]>=40&&ns(i).every(j=>open(f,j))).sort((a,b)=>di[b]-di[a]||a-b)[0];if(spawn===undefined)fail('W03 no distant journey entry');
 const reserved=new Set([spawn,...Object.values(landmarkIndices),...inns.flatMap(a=>[a.center,...ns(a.center),...a.doorCells]),...deck,...banks.flat()]);
 const deco=['grass-tuft','leaf-litter','hanging-lantern'].map(p.decor);
 for(const i of cells)if(open(f,i)&&!occupied.has(i)&&![...reserved].some(j=>md(i,j)<3)){
  const n=hash(i,1305,s);if(!sourceMask[i]&&wetness[i]>.61&&n<.016&&blockable(f,i)){f.objectMap[i]=tree;f.objectCollisionMask[i]=1;furniture.push({index:i,asset:'core:obstacle-broadleaf-tree'});}else if(n<.10)f.decorationMap[i]=deco[floor===3?1:0];
 }
 for(const a of inns){const d=distances(f,a.center);for(const i of cells)if(d[i]>=0&&d[i]<(floor===2?9:floor===3?6:7))f.biomeMap[i]=owners.courtyard;}
 // Whole-land cohorts retain three substantial uses; damp unused ground is a
 // quiet abandoned margin, while trail catchments are the historical road.
 for(const i of reserved)f.decorationMap[i]=0;
 const sc={schemaVersion:'t07-pl12-pilgrim-road-v1',sourceRooms,sourceMask,inns,bridge,approaches,carrierWitness,innSpacing:distances(f,inns[0].center)[inns[1].center]};
 f.compatibility={...f.compatibility,historyContent:{schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:inns[1].center,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL12',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,outputsSha256:digest(plain(outputs))},rawOutputs:plain(outputs),pilgrimSidecar:sc,pilgrimSidecarHash:digest(sc),furniture,semantics:'Complete formal G26 one-bank rift journey/K1/K2 retained; genuine PL12 rooms fit actual separated shelters and thin source paths govern quiet trail catchments. Local stone drainage bridge is distinct from the main rift. No mandatory visit itinerary.'}};return f.compatibility.historyContent;
}
export function verifyPilgrimRoad(f,p,g,l){
 const r=f.compatibility?.historyContent,sc=r?.pilgrimSidecar;
 if(!r||r.world!=='W03'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('W03 terrain/objective/source/final seal differs');
 if(!sc||digest(sc)!==r.pilgrimSidecarHash||digest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='scatter,tunnel,mask'||r.rawOutputs.rooms.value.algorithm!=='room-scatter'||r.rawOutputs.paths.value.algorithm!=='tunneling')fail('W03 genuine PL12 sidecar changed');
 for(const a of sc.carrierWitness)if(a.slice(1).some((v,n)=>v!==[f.floorMask,f.wallMask,f.floorMaterialMap,f.wallMaterialMap,f.biomeMap][n][a[0]]))fail('W03 formal G26 ownership changed');
 if(digest(sc.sourceMask)!==digest(r.rawOutputs.mask.value.data))fail('W03 thin source mask changed');
 const d=distances(f,r.spawnIndex),grounds={},biomes=new Map();for(let i=0;i<4096;i++)if(open(f,i)){const m=mat(f,i);grounds[m]=(grounds[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/total]));if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03))fail('W03 substantial road/rest/abandoned Biomes missing '+JSON.stringify(shares));
 const inns=sc.inns.map(a=>{const raw=r.rawOutputs.rooms.value.items.find(x=>x.id===a.roomId);if(!raw||digest(raw.bounds)!==digest(a.sourceBounds)||a.width!==raw.bounds.width+2+(r.floor===2?1:0)||a.height!==raw.bounds.height+2+(r.floor===3?1:0))fail('W03 inn detached from actual scatter room');
  if(a.interior.length<9||a.wallCells.length<6||a.wallCells.some(i=>!f.wallMask[i]||!['wall-wood','wall-stone'].includes(f.wallBindings[f.wallMaterialMap[i]]?.material))||a.interior.some(i=>!f.floorMask[i]||f.wallMask[i]||mat(f,i)!=='surface-wood-floor')||a.doorCells.some(i=>!open(f,i))||!a.furnitureCells.length||a.furnitureCells.some(i=>!['core:obstacle-bed','core:obstacle-bench'].includes(f.objectBindings[f.objectMap[i]]?.asset)||!f.objectCollisionMask[i])||d[a.center]<0)fail('W03 real sleeping inn/doors/interior missing');return {roomId:a.roomId,role:a.role,center:a.center,fitDistance:a.fitDistance,width:a.width,height:a.height,walls:a.wallCells.length,sleepingFurniture:a.furnitureCells.length,distance:d[a.center]};});
 const b=sc.bridge;if(!r.rawOutputs.paths.value.items.some(p=>p.id===b.sourcePathId)||b.deck.length!==4||b.waterCells.length<6||b.deck.some(i=>!open(f,i)||mat(f,i)!=='surface-polished-stone')||b.waterCells.some(i=>f.floorMask[i]||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='surface-deep-water-as-wall')||b.parapets.some(i=>!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-stone')||b.banks.flat().some(i=>!open(f,i)||mat(f,i)!=='surface-polished-stone'))fail('W03 actual stone deck/water opening/banks/parapets missing');
 // Independent bridge-only collision flood: both banks must connect via deck.
 const domain=new Set([...b.deck,...b.banks.flat()]),seen=new Set([b.banks[0][0]]),q=[...seen];for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}if(!b.banks[1].every(i=>seen.has(i)))fail('W03 stone crossing does not connect both banks');
 const spacing=distances(f,sc.inns[0].center)[sc.inns[1].center];if(spacing<28||spacing!==sc.innSpacing||g.playerBfs4Distance<40)fail('W03 inn interval or journey collapsed');
 for(const a of r.furniture)if(f.objectBindings[f.objectMap[a.index]]?.asset!==a.asset||!f.objectCollisionMask[a.index])fail('W03 actual rest furniture lost');
 const places=p.places.map(a=>{const i=r.landmarkIndices[a.id],rec=l?.landmarks?.find(x=>x.id===a.id);if(d[i]<0||!open(f,i)||f.objectBindings[f.objectMap[i]]?.asset!==a.asset||!rec?.reachable||a.id==='stone-bridge'&&!b.banks.flat().includes(i)||a.id!=='stone-bridge'&&!sc.inns.some(n=>n.role===a.id&&n.center===i))fail('W03 required physical place detached: '+a.id);return {...a,index:i,distance:d[i]};});
 return {status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,pilgrimSidecarHash:r.pilgrimSidecarHash,biomeCount:biomes.size,biomeShares:shares,grounds,places,inns,innSpacingCells:spacing,bridge:{deckCells:b.deck.length,waterOpeningCells:b.waterCells.length,bankCells:b.banks.flat().length,parapetCells:b.parapets.length,bothBanksConnected:true,mainRiftCrossed:false},sourceRoomCount:r.rawOutputs.rooms.value.count,sourcePathCount:r.rawOutputs.paths.value.count,furnitureCount:r.furniture.length,finalMapSha256:g.finalMapSHA};
}
