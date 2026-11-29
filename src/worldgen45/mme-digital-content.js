import {validateBoundaryContent,produceBoundaryContent,verifyBoundaryContent} from './mme-digital-boundary.js';
import {validateComputationContent,produceComputationContent,verifyComputationContent} from './mme-digital-computation.js';
import {validateGardenContent,produceGardenContent,verifyGardenContent} from './mme-digital-garden.js';
import {validateCoolingContent,produceCoolingContent,verifyCoolingContent} from './mme-digital-cooling.js';
import {validateCircuitContent,produceCircuitContent,verifyCircuitContent} from './mme-digital-circuit.js';
// T19 is an explicit content opt-in. The shared PL26 source is an unchanged,
// genuinely executed build asset; this consumer never runs heavy grammar.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {palette,paint,hash,writable,open,biomeOwners,terrainFingerprint} from './mme-nature-fields.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {HIGHWAY_RAW_TEMPLATES,HIGHWAY_SOURCE_FILE_SHA256,HIGHWAY_POOL_ID,HIGHWAY_POOL_SHA256} from './mme-highway-library.generated.js';
import {validateHighwayTemplate,highwaySourceReceipt,highwayPathCells} from './mme-highway-source.js';

export const digitalDigest=v=>mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x))));
export function digitalError(m){const e=Error('T19: '+m);e.code='E_DIGITAL_CONTENT';throw e;}
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export function requireDigitalFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')digitalError('explicit generation-v2 required');}
export function validateDigitalContent(p,id=null){
 if(p?.world==='W06')return validateBoundaryContent(p,id);
 if(p?.world==='W05')return validateComputationContent(p,id);
 if(p?.world==='W04')return validateGardenContent(p,id);
 if(p?.world==='W03')return validateCoolingContent(p,id);
 if(p?.world==='W02')return validateCircuitContent(p,id);
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t19-digital-content-v1'||p.world!=='W01'||p.geographyPreset!=='G14'||id&&id!=='mme-19-01'||p.chapters?.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='confluence-exchange'||p.landmarkAsset!=='core:obstacle-avatar-terminal'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)digitalError('implemented W01/G14/exchange identity required');
 const s=p.source;
 if(!exact(s,['kind','pipelineId','file','fileSha256','poolId','poolSha256','projectionRevision'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL26'||s.file!=='authoring/mme/content/sources/t16-highway-pl26.v1.json'||s.fileSha256!==HIGHWAY_SOURCE_FILE_SHA256||s.poolId!==HIGHWAY_POOL_ID||s.poolSha256!==HIGHWAY_POOL_SHA256||s.projectionRevision!=='pl26-data-confluence-v1')digitalError('unchanged genuine shared PL26/v2 source required');
 return p;
}
const all=()=>Array.from({length:4096},(_,i)=>i),adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const md=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
export function digitalSearch(mask,start){const d=new Int16Array(4096).fill(-1),q=[];if(!mask[start])return{distance:d,reached:q};d[start]=0;q.push(start);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(mask[j]&&d[j]<0){d[j]=d[q[h]]+1;q.push(j);}return{distance:d,reached:q};}
const maskOf=f=>Uint8Array.from(all(),i=>Number(open(f,i)));
export function memoryBankDetour(mask,bank){
 const cells=new Set(bank.cells),before=mask.slice();for(const i of cells)before[i]=1;
 const runs=[];
 for(const step of[1,64])for(const i of cells){if(cells.has(i-step)||(step===1&&i%64===0)||i<64)continue;let end=i;while(cells.has(end+step)&&(step===64||end%64<63))end+=step;const from=i-step,to=end+step;if(to>=4096||step===1&&end%64===63||!mask[from]||!mask[to])continue;runs.push({from,to,span:1+(end-i)/step});}
 for(const candidate of runs.slice(0,32)){const a=digitalSearch(before,candidate.from).distance[candidate.to],b=digitalSearch(mask,candidate.from).distance[candidate.to];if(a>=0&&b-a>=2)return{...candidate,beforeDistance:a,afterDistance:b,extra:b-a,counterfactual:'final-map-with-only-this-source-room-bank-reopened'};}
 return null;
}
function binding(f,kind,row){const b=normalizeBinding(kind,row),a=f[kind+'Bindings'];if(!a.length)a.push(null);let n=a.findIndex((v,i)=>i&&digitalDigest(v)===digitalDigest(b));if(n<0){if(a.length>=256)digitalError('binding budget');n=a.length;a.push(b);}return n;}
const fields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap','protectedRouteMask'];
const proofs=new WeakMap();
export function digitalPoint(p,turn,mirror){let x=p.x+32,y=p.y+32;if(mirror)x=63-x;return turn===0?[x,y]:turn===1?[63-y,x]:turn===2?[63-x,63-y]:[y,63-x];}
export function confluenceProjection(t,turn,mirror){
 validateHighwayTemplate(t);const paths=t.rawOutputs.paths.value.items.map(p=>({id:p.id,parent:p.id.replace(/-(?:a|b)-1-(?:a|b)-2$/,''),cells:highwayPathCells(p.points).map(i=>{const[x,y]=digitalPoint({x:i%64-32,y:(i>>6)-32},turn,mirror);return y*64+x;})}));
 const graph=t.rawOutputs.graph.value,degree=new Int16Array(graph.points.length);for(const e of graph.edges){degree[e.from]++;degree[e.to]++;}
 const nodes=graph.points.map((p,n)=>{const[x,y]=digitalPoint(p,turn,mirror);return{id:p.id,ordinal:n,index:Math.round(y)*64+Math.round(x),x,y,degree:degree[n],parents:graph.edges.filter(e=>e.from===n||e.to===n).map(e=>e.id)};});
 const distance=new Int16Array(4096).fill(-1),q=[];for(const i of new Set(paths.flatMap(p=>p.cells))){distance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(distance[j]<0){distance[j]=distance[q[h]]+1;q.push(j);}
 return{paths,nodes,distance};
}
// A block is admitted only if every formerly adjacent floor remains in one
// connected component. This preserves the actual walk graph, without carving.
function removable(mask,cells){const s=new Set(cells),boundary=[...new Set(cells.flatMap(adj).filter(i=>mask[i]&&!s.has(i)))];if(boundary.length<2)return false;const next=mask.slice();for(const i of cells)next[i]=0;const d=digitalSearch(next,boundary[0]).distance;return boundary.every(i=>d[i]>=0);}
export function produceDigitalContent(f,o){
 if(o.profile?.world==='W06')return produceBoundaryContent(f,o);
 if(o.profile?.world==='W05')return produceComputationContent(f,o);
 if(o.profile?.world==='W04')return produceGardenContent(f,o);
 if(o.profile?.world==='W03')return produceCoolingContent(f,o);
 if(o.profile?.world==='W02')return produceCircuitContent(f,o);
 const{profile,seed,floor}=o;validateDigitalContent(profile);if(f.bounds.x!==-32||f.bounds.y!==-32||f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.typedSource)digitalError('finite64 build-only source required');
 const slot=Math.floor(hash(1901,26,seed)*HIGHWAY_RAW_TEMPLATES.length),t=validateHighwayTemplate(HIGHWAY_RAW_TEMPLATES[slot]),turn=Math.floor(hash(1901,27,seed)*4),mirror=hash(1901,28,seed)>.5,projection=confluenceProjection(t,turn,mirror);
 const free=Uint8Array.from(all(),i=>Number(writable(f,o,i))),readonly=all().filter(i=>!free[i]).map(i=>[i,...fields.map(k=>f[k][i])]),originalOpen=maskOf(f),p=palette(f),deck=p.floorAsset('core:floor-neon-grid'),lane=p.floorAsset('core:floor-packet-lane'),port=p.floorAsset('core:floor-data-stream'),archive=p.floorAsset('core:floor-circuit-grid'),bank=binding(f,'wall',{asset:'core:wall-data-wall'}),packet=p.decor('data-packets'),sheet=p.decor('data-sheet'),owners=biomeOwners(f,['packet-trunk','switching-yard','archive-bank']);
 const sourceCells=new Set(projection.paths.flatMap(p=>p.cells)),nodes=projection.nodes.filter(n=>n.index>=0&&n.index<4096&&n.degree>=3&&free[n.index]&&adj(n.index).every(i=>free[i]));
 if(!nodes.length)digitalError('no native-land genuine degree-three exchange');
 const junctionDistance=Int16Array.from(all(),i=>Math.min(...nodes.map(n=>md(i,n.index))));
 for(const i of all())if(free[i]){const zone=projection.distance[i]<=1?'packet-trunk':junctionDistance[i]<=6?'switching-yard':'archive-bank';paint(f,i,zone==='packet-trunk'?lane:zone==='switching-yard'?port:archive);f.biomeMap[i]=owners[zone];}
 let mask=maskOf(f);const banks=[],work={cells:4096,blockCandidates:0,blockSearches:0,maxBlockCandidates:40,sourceSegments:projection.paths.length,maxSourceSegments:456,maxDetourSearches:40*32*2,maxDetourCellVisits:40*32*2*4096};
 for(const[n,room]of t.rawOutputs.rooms.value.items.entries()){
  work.blockCandidates++;if(hash(n,190103,seed)>.72)continue;const b=room.bounds,cells=[];
  for(let y=b.y+1;y<b.y+b.height-1;y++)for(let x=b.x+1;x<b.x+b.width-1;x++){
   const[xx,yy]=digitalPoint({x,y},turn,mirror),i=yy*64+xx;
   if(i<0||i>=4096||!free[i]||projection.distance[i]<3||junctionDistance[i]<3)continue;
   // D1 is an open input fan; D2 is a write-cache corridor; D3 is a
   // compact read-only archive with slots. These alter traversal, not tint.
   const localX=x-b.x,localY=y-b.y,chosen=floor===1?localY===Math.floor(b.height/2):floor===2?localX%3!==0:localY%3!==0;
   if(chosen)cells.push(i);
  }
  if(cells.length<2)continue;work.blockSearches++;if(!removable(mask,cells))continue;
  for(const i of cells){paint(f,i,deck,bank);mask[i]=0;}banks.push({roomId:room.id,cells,role:floor===1?'input-buffer':floor===2?'write-cache':'read-only-pages'});
 }
 const sourceArms=node=>node.parents.map(parent=>({parent,cells:[...new Set(projection.paths.filter(p=>p.parent===parent).flatMap(p=>p.cells))].filter(i=>free[i]&&open(f,i)&&md(i,node.index)>=2&&md(i,node.index)<=7)})).filter(p=>p.cells.length>=2);
 const candidates=nodes.filter(n=>sourceArms(n).length>=3&&adj(n.index).every(i=>open(f,i))).sort((a,b)=>hash(a.ordinal,190107,seed)-hash(b.ordinal,190107,seed)||a.ordinal-b.ordinal);let destination,spawnIndex;
 const safe=all().filter(i=>free[i]&&open(f,i)&&adj(i).every(j=>open(f,j)));
 for(const n of candidates){const d=digitalSearch(mask,n.index).distance,safeFar=safe.filter(i=>d[i]>=36).sort((a,b)=>d[b]-d[a]||a-b);if(safeFar.length){destination=n;spawnIndex=safeFar[Math.floor(hash(n.ordinal,190109,seed)*Math.min(8,safeFar.length))];break;}}
 if(!destination)digitalError('distant physical three-stream exchange unavailable '+JSON.stringify({slot,turn,mirror,nodes:nodes.length,candidates:candidates.length,banks:banks.length}));
 const causalBanks=banks.map(b=>({sourceRoom:b.roomId,witness:memoryBankDetour(mask,b)})).filter(b=>b.witness);if(!causalBanks.length)digitalError('no real memory bank changes traversal');
 const details=[];for(const i of all())if(free[i]&&open(f,i)&&i!==spawnIndex&&i!==destination.index){if(sourceCells.has(i)&&hash(i,190113,seed)<.075){f.decorationMap[i]=packet;details.push(i);}else if(projection.distance[i]>=3&&adj(i).some(j=>f.wallMask[j])&&hash(i,190117,seed)<.12){f.decorationMap[i]=sheet;details.push(i);}}
 f.decorationMap[spawnIndex]=0;f.decorationMap[destination.index]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],gameplaySeed:seed,spawnIndex,destinationIndex:destination.index,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destination.index},sourceSha256:digitalDigest(profile.source),source:highwaySourceReceipt(t,slot),slot,turn,mirror,exchange:{...destination,arms:sourceArms(destination)},sourceCells:[...sourceCells].filter(i=>free[i]),banks,causalBanks,details,readonly,readonlyFields:fields,free:Array.from(free),landMask:Array.from(o.landMask),originalOpen:Array.from(originalOpen),terrainSeal:terrainFingerprint(f),work,geography:{kind:o.view.landmassSnapshot.value.kind,landSha256:digitalDigest(o.view.landmassSnapshot.value.data),fields:Object.keys(o.view.fields),architecture:o.view.biomeArchitecture.strategy},authority:'Original G14 K1 channels and inland water are untouched. Real PL26/v2 relative-neighbourhood graph and quarter segments become land-supported packet lanes and at least three physically open arms at the exchange. Input buffers/write caches/read-only pages change room-owned collision. No water recolour, invented river simulation, fixed itinerary or Runtime grammar.'};
 f.compatibility={...f.compatibility,digitalContent:r};proofs.set(f,digitalDigest(r));return r;
}
export function verifyDigitalContent(f,p,g,l){
 if(p?.world==='W06')return verifyBoundaryContent(f,p,g,l);
 if(p?.world==='W05')return verifyComputationContent(f,p,g,l);
 if(p?.world==='W04')return verifyGardenContent(f,p,g,l);
 if(p?.world==='W03')return verifyCoolingContent(f,p,g,l);
 if(p?.world==='W02')return verifyCircuitContent(f,p,g,l);
 validateDigitalContent(p);const r=f.compatibility?.digitalContent;
 if(!r||proofs.get(f)!==digitalDigest(r)||r.sourceSha256!==digitalDigest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)digitalError('actual source/parent/terrain/goal seal differs');
 const t=validateHighwayTemplate(HIGHWAY_RAW_TEMPLATES[r.slot]),projection=confluenceProjection(t,r.turn,r.mirror),node=projection.nodes.find(n=>n.id===r.exchange.id),mask=maskOf(f),d=digitalSearch(mask,r.spawnIndex).distance;
 if(!node||node.degree<3||node.index!==r.destinationIndex||digitalDigest(highwaySourceReceipt(t,r.slot))!==digitalDigest(r.source))digitalError('true graph confluence/source changed');
 for(const row of r.readonly)for(let k=0;k<fields.length;k++)if(f[fields[k]][row[0]]!==row[k+1])digitalError('readonly G14 channel/carrier changed');
 for(const arm of r.exchange.arms){if(!node.parents.includes(arm.parent)||arm.cells.length<2||arm.cells.some(i=>!open(f,i)||!r.sourceCells.includes(i)||d[i]<0))digitalError('physical graph stream arm lost');}
 for(const b of r.banks)for(const i of b.cells)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-data-wall'||!r.free[i])digitalError('real memory-bank collision lost');
 for(const c of r.causalBanks){const bank=r.banks.find(b=>b.roomId===c.sourceRoom);if(!bank||digitalDigest(memoryBankDetour(mask,bank))!==digitalDigest(c.witness)||c.witness.extra<2)digitalError('causal source-room memory detour lost');}
 const counts={};for(const i of all())if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total]));
 if(Object.values(shares).filter(n=>n>=.03).length<3)digitalError('three substantial reached Biomes missing '+JSON.stringify(shares));
 const landmark=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);if(!landmark?.reachable||d[r.destinationIndex]<35||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)digitalError('actual reachable exchange terminal missing');
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:g.finalMapSHA,sourceSha256:r.sourceSha256,source:r.source,slot:r.slot,turn:r.turn,mirror:r.mirror,graphJunction:r.exchange.id,graphDegree:r.exchange.degree,physicalArms:r.exchange.arms.map(a=>({parent:a.parent,cells:a.cells.length})),packetLaneCells:r.sourceCells.length,causalDetours:r.causalBanks,memoryBanks:r.banks.map(b=>({sourceRoom:b.roomId,role:b.role,cells:b.cells.length})),biomeShares:shares,biomeCount:Object.keys(counts).length,readonlyCells:r.readonly.length,details:r.details.length,geography:r.geography,work:r.work,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],runtimeGrammarExecuted:false};
}
