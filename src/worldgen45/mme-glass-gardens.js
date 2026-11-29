// World02: genuine build-time PL31 whole facilities become rooms in a seeded
// arcade network. Heavy WFC never executes on the gameplay thread. The builder
// pins the source library; strict consumers re-derive its Raw doors/receipts.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { validatePSCDoorSidecar, validatePSCBuildReceipt } from './mme-psc-structure.js';
import { preflightMaterializedStamp } from './pipeline-stamp-consumer.js';
import { typedTileMapOutputHash } from './mme-typed-output-hash.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const fail=m=>{const e=Error(m);e.code='E_FAIRY_TALE_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>(y+Math.floor(i/w))*64+x+i%w);
const normals={north:-64,south:64,west:-1,east:1};
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function compactGlassTemplate(t) {
  preflightMaterializedStamp(t.artifact);validatePSCDoorSidecar(t.semanticSidecar,t.artifact);validatePSCBuildReceipt(t.buildReceipt,{artifact:t.artifact,sidecar:t.semanticSidecar});
  const a=t.artifact,s=t.semanticSidecar,r=t.buildReceipt;
  return{id:a.artifactId,width:a.width,height:a.height,rows:s.rawCells,rawOutputHash:r.rawOutputHash,artifactContentHash:a.contentHash,doorSidecarSha256:digest(s),buildReceiptSha256:digest(r),buildSeed:r.buildSeed,definitionHash:r.sourcePipelineDefinitionHash,work:r.budgetUsage};
}
const artifact=t=>({artifactId:t.id,width:t.width,height:t.height,cells:t.rows.map(row=>[...row].map(v=>v==='0'?'0':'1').join(''))});
const entrances=t=>{const out=[];for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++){const v=Number(t.rows[y][x]),normal=v===2&&y===0?'north':v===3&&y===t.height-1?'south':v===4&&x===0?'west':v===5&&x===t.width-1?'east':null;if(normal)out.push({id:`${normal}-${normal==='north'||normal==='south'?x:y}`,x,y,normal,rawValue:v});}return out;};
export function glassTemplateComponents(t) {
  const a=artifact(t),w=a.width,h=a.height,seen=new Set(),out=[];
  for(let i=0;i<w*h;i++)if(a.cells[Math.floor(i/w)][i%w]==='1'&&!seen.has(i)){
    const q=[i];seen.add(i);for(let k=0;k<q.length;k++){const j=q[k],x=j%w,y=Math.floor(j/w);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h){const n=j+dx+dy*w;if(a.cells[y+dy][x+dx]==='1'&&!seen.has(n)){seen.add(n);q.push(n);}}}
    out.push({cells:q,doors:entrances(t).filter(e=>q.includes(e.y*w+e.x))});
  }return out;
}
export function validateGlassContent(p,id=null) {
  if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','source'])||p.schemaVersion!=='t04-fairy-tale-content-v1'||p.world!=='W02'
    ||id&&id!=='mme-04-02'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)
    ||p.destinationLandmarkId!=='glass-heart'||p.landmarkAsset!=='core:obstacle-mirror-prism')fail('invalid W02 glass identity/destination');
  const s=p.source;
  if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL31'||s.file!=='authoring/mme/content/sources/t04-glass-pl31.v1.json'
    ||!/^[a-f0-9]{64}$/.test(s.fileSha256)||!['pl31-whole-glass-gardens-v1','pl31-whole-glass-gardens-v2'].includes(s.projectionRevision)||!Array.isArray(s.templates)||s.templates.length!==4)fail('W02 requires its finite genuine PL31 source library');
  if(digest(s.templates)!=='ffbc3a7a9aeb08cd4b9309e034438956af5a91290bce66be4c1ca4b61d6ae17b')fail('genuine sealed PL31 source bytes changed');
  for(const t of s.templates){const data=t.rows.flatMap(row=>[...row].map(Number));if(typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data}})!==t.rawOutputHash)fail('PL31 typed Raw hash changed');}
  return p;
}
function components(mask){const seen=new Set(),out=[];for(let i=0;i<4096;i++)if(mask[i]&&!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(mask[j]&&!seen.has(j)){seen.add(j);q.push(j);}out.push(q);}return out;}
const successorProjection=profile=>profile.source.projectionRevision==='pl31-whole-glass-gardens-v2';
const gardenBloomBias=(profile,floor)=>.30+(successorProjection(profile) ? .10 : .15)*(floor-1);
function gardenFloorSpan(template){
  const xs=template.rows.flatMap(row=>[...row].flatMap((value,x)=>value==='1'?[x]:[]));
  const minX=Math.min(...xs),maxX=Math.max(...xs);if(!(maxX>minX))fail('whole PL31 garden needs an actual spatial floor extent');return{minX,maxX};
}
function plantedGardenCell(modern,span,room,n,index,seed,bias){
  const x=n%room.width,noise=field(index%64,index>>6,seed^916,9);
  // The successor measures the real source floor, rather than its enclosing
  // wall box. A bounded coherent gradient retains dry and flowering regions
  // as Depth grows; no counts, quotas or seed-specific placement are imposed.
  const score=modern?Math.max(0,Math.min(1,(x-span.minX)/(span.maxX-span.minX)))*.75+noise*.25:x/(room.width-1)*.55+noise*.45;
  return score<bias;
}
export function produceGlassContent(f,o) {
  const {profile,seed,floor}=o;validateGlassContent(profile);
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('bounded glass Geography/Floor required');
  const p=palette(f),walk=p.ground('surface-polished-stone'),dry=p.ground('surface-sand'),bloom=p.ground('surface-grass');
  // Binding identity carries the glass geometry even at True FX OFF.
  const binding=normalizeBinding('wall',{asset:'core:wall-crystal-lattice',appearance:{hsv:{hue:185,saturation:.45,value:1.2}}});
  let glass=f.wallBindings.findIndex(x=>x&&JSON.stringify(x)===JSON.stringify(binding));if(glass<0){if(f.wallBindings.length>=256)fail('glass binding budget');glass=f.wallBindings.length;f.wallBindings.push(binding);}
  const owners=biomeOwners(f,['glass-walk','dry-conservatory','bloom-conservatory']);
  const writable=Uint8Array.from({length:4096},(_,i)=>Number(o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i]));
  const base=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i)));
  const readonlyFields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap'];
  const readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!writable[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
  const templateAdmission=profile.source.templates.map(t=>({id:t.id,accepted:glassTemplateComponents(t).every(c=>c.doors.length>0),components:glassTemplateComponents(t).map(c=>({cells:c.cells.length,doors:c.doors.length}))}));
  const templates=profile.source.templates.filter(t=>templateAdmission.find(a=>a.id===t.id).accepted);
  if(templates.length<2)fail('PL31 has insufficient physically enterable templates');
  const occupied=new Uint8Array(4096),reserve=new Uint8Array(4096),rooms=[],placementProbability=.45+.1*(floor-1);
  const candidates=Array.from({length:54*54},(_,n)=>(5+Math.floor(n/54))*64+5+n%54).sort((a,b)=>hash(a,611,seed)-hash(b,611,seed)||a-b);
  // Finite opportunities, not a room quota. Whole footprints plus a one-cell
  // external arcade must fit the genuine G29 floors and semantic ownership.
  let candidateAttempts=0;
  for(const i of candidates){
    candidateAttempts++;if(hash(i,612,seed)>placementProbability)continue;
    const t=templates[Math.floor(hash(i,613,seed)*templates.length)],a=artifact(t),x=i%64,y=i>>6,w=a.width,h=a.height;
    if(x+w>=63||y+h>=63)continue;const halo=rect(x-1,y-1,w+2,h+2);
    if(halo.some(j=>!base[j]||!writable[j]||reserve[j]))continue;
    const cells=rect(x,y,w,h),room={id:`glass-${i}`,templateId:a.artifactId,x,y,width:w,height:h,cells,doors:entrances(t).map(e=>{const threshold=(y+e.y)*64+x+e.x,delta=normals[e.normal];return{...e,threshold,inside:threshold-delta,approach:threshold+delta,jambs:Math.abs(delta)===1?[threshold-64,threshold+64]:[threshold-1,threshold+1]};})};
    for(const j of halo)reserve[j]=1;for(const j of cells)occupied[j]=rooms.length+1;rooms.push(room);
  }
  if(!rooms.length)fail('G29 has no whole PL31 garden footprint '+JSON.stringify({base:base.reduce((a,b)=>a+b),writable:writable.reduce((a,b)=>a+b)}));
  const outside=Uint8Array.from(base,(v,i)=>Number(v&&!occupied[i]));
  // Retain formal/protected open cells; connect source door approaches and the
  // room halos by shortest paths on the original open domain. Seed controls
  // equal-cost choices. No endpoint/goal participates in this network.
  const fixedOpen=Array.from({length:4096},(_,i)=>i).filter(i=>outside[i]&&!writable[i]);
  const network=new Set(fixedOpen.slice(0,1));
  const halos=rooms.map(r=>rect(r.x-1,r.y-1,r.width+2,r.height+2).filter(i=>!occupied[i]));
  if(!network.size)network.add(halos[0][0]);
  const targets=[...fixedOpen,...halos.flat()],connectors=[];
  for(const target of targets){if(network.has(target)&&target!==targets[0])continue;
    const q=[target],parent=new Int32Array(4096).fill(-1);parent[target]=target;let end=network.has(target)?target:-1;
    for(let h=0;h<q.length&&end<0;h++)for(const j of adj(q[h]).sort((a,b)=>hash(a,614,seed)-hash(b,614,seed)))if(outside[j]&&parent[j]<0){parent[j]=q[h];q.push(j);if(network.has(j)){end=j;break;}}
    if(end<0)fail('formal shell separates a required door approach from the arcade');
    const path=[];for(let j=end;;j=parent[j]){path.push(j);network.add(j);if(j===target)break;}if(path.length>1)connectors.push(path);
  }
  // A halo is itself an arcade loop. Connect every read-only floor component
  // explicitly; initial seeds in different components must not bypass a join.
  for(const halo of halos)for(const i of halo)network.add(i);
  const networkComponents=components(Uint8Array.from({length:4096},(_,i)=>Number(network.has(i))));
  // Two-cell shoulders grow with depth at seed-conditioned existing arcades.
  const shoulderProbability=.10+.10*(floor-1);
  const shoulders=[];for(const i of [...network])for(const j of adj(i))if(outside[j]&&writable[j]&&!network.has(j)&&hash(j,615,seed)<shoulderProbability){network.add(j);shoulders.push(j);}
  const sourceCells=[],corridorCells=[],tissue=[];
  for(let i=0;i<4096;i++)if(writable[i]){paint(f,i,walk,glass);f.biomeMap[i]=owners['glass-walk'];tissue.push(i);}
  for(const i of network)if(writable[i]){paint(f,i,walk);f.biomeMap[i]=owners['glass-walk'];corridorCells.push(i);}
  const modern=successorProjection(profile),bloomBias=gardenBloomBias(profile,floor),flowers=p.decor('rose'),shard=p.decor('prism-shard');
  for(const r of rooms){const t=templates.find(t=>t.id===r.templateId),a=artifact(t),span=modern?gardenFloorSpan(t):null;
    for(let n=0;n<r.cells.length;n++){const i=r.cells[n],value=Number.parseInt(t.rows[Math.floor(n/r.width)][n%r.width],16);
      const planted=plantedGardenCell(modern,span,r,n,i,seed,bloomBias);
      const ground=planted?bloom:dry;paint(f,i,ground,value===0?glass:0);f.biomeMap[i]=owners[planted?'bloom-conservatory':'dry-conservatory'];
      if(value&&hash(i,616,seed)<(planted?.14:.025))f.decorationMap[i]=planted?flowers:shard;
      sourceCells.push([i,value,r.id]);
    }
    for(const d of r.doors){paint(f,d.threshold,walk);f.biomeMap[d.threshold]=owners['glass-walk'];}
  }
  // Entry and destination are selected from the completed generated gardens.
  // Every actual source floor must be reachable through its original doors.
  const mask=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i))),parts=components(mask);
  const safe=rooms.flatMap(r=>r.cells).filter(i=>open(f,i)&&adj(i).length===4&&adj(i).every(j=>open(f,j)));
  if(!safe.length)fail('glass gardens have no safe landing');
  const origin=safe.sort((a,b)=>hash(a,618,seed)-hash(b,618,seed)||a-b)[0],probe=distances(f,origin);
  const landingCandidates=[...network].filter(i=>open(f,i)&&i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62);
  let spawnIndex=landingCandidates.sort((a,b)=>probe[b]-probe[a]||a-b)[0];
  if(spawnIndex===undefined)spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0];
  const entryLanding=[spawnIndex,...adj(spawnIndex)].filter(i=>writable[i]&&!occupied[i]&&base[i]);
  for(const i of entryLanding){paint(f,i,walk);f.biomeMap[i]=owners['glass-walk'];if(!corridorCells.includes(i))corridorCells.push(i);}
  const d=distances(f,spawnIndex),destinationIndex=safe.filter(i=>d[i]>=24).sort((a,b)=>d[b]-d[a]||hash(a,619,seed)-hash(b,619,seed))[0];
  if(destinationIndex===undefined||sourceCells.some(([i,v])=>v&&d[i]<0))fail('PL31 garden/source floor unreachable '+JSON.stringify({rooms:rooms.length,components:parts.map(c=>c.length),max:Math.max(...d)}));
  for(const i of [spawnIndex,destinationIndex])if(writable[i])f.decorationMap[i]=0;
  const projection={entryLanding,rooms,sourceCells,corridorCells,shoulders,tissue:tissue.filter(i=>f.wallMask[i]&&!occupied[i]),readonly,readonlyFields,templateAdmission,candidateAttempts,placementProbability,shoulderProbability,bloomBias,connectors,initialBaseComponents:components(base).map(c=>c.length),networkComponents:networkComponents.map(c=>c.length)};
  f.compatibility={...f.compatibility,fairyTaleContent:{schemaVersion:profile.schemaVersion,world:'W02',floor,gameplaySeed:seed,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),projection,projectionSha256:digest(projection),terrainSeal:terrainFingerprint(f),semantics:'Whole Raw Boundary WFC glass conservatories connected by a seeded arcade network inside formal G29 shells; dry and flowering enclosed gardens, no visiting order'}};
  return f.compatibility.fairyTaleContent;
}
export function verifyGlassContent(f,profile,goal,landmarks) {
  validateGlassContent(profile);const r=f.compatibility?.fairyTaleContent,p=r?.projection;
  if(!r||r.world!=='W02'||r.sourceSha256!==digest(profile.source)||r.terrainSeal!==terrainFingerprint(f)||p&&digest(p)!==r.projectionSha256
    ||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('glass physical/source/goal seal changed');
  if(p.placementProbability!==.45+.1*(r.floor-1)||p.shoulderProbability!==.10+.10*(r.floor-1)||p.bloomBias!==gardenBloomBias(profile,r.floor)||p.candidateAttempts!==2916)fail('glass physical Depth/finite attempts differ');
  for(const row of p.readonly)for(let n=0;n<p.readonlyFields.length;n++)if(f[p.readonlyFields[n]][row[0]]!==row[n+1])fail('formal shell/water/protected ownership changed');
  const d=distances(f,r.spawnIndex),doors=[],byBiome=new Map(),modern=successorProjection(profile),owners=modern?biomeOwners(f,['glass-walk','dry-conservatory','bloom-conservatory']):null;
  for(const room of p.rooms){const t=profile.source.templates.find(t=>t.id===room.templateId);if(!t||room.width!==t.width||room.height!==t.height||room.cells.join(',')!==rect(room.x,room.y,room.width,room.height).join(','))fail('garden whole footprint detached from PL31');
    const span=modern?gardenFloorSpan(t):null;
    for(let n=0;n<room.cells.length;n++){const i=room.cells[n],v=Number.parseInt(t.rows[Math.floor(n/room.width)][n%room.width],16);if(v===0?!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-crystal-lattice':!open(f,i)||d[i]<0)fail('original PL31 wall/floor was replaced');
      if(modern&&v<=1){const planted=plantedGardenCell(true,span,room,n,i,r.gameplaySeed,p.bloomBias);if(material(f,i)!==(planted?'surface-grass':'surface-sand')||f.biomeMap[i]!==owners[planted?'bloom-conservatory':'dry-conservatory'])fail('successor garden spatial planting/real Biome ownership changed');}
    }
    for(const e of entrances(t)){const threshold=(room.y+e.y)*64+room.x+e.x,delta=normals[e.normal],inside=threshold-delta,approach=threshold+delta,jambs=Math.abs(delta)===1?[threshold-64,threshold+64]:[threshold-1,threshold+1];
      if([inside,threshold,approach].some(i=>!open(f,i)||d[i]<0)||jambs.some(i=>!f.wallMask[i])||material(f,threshold)!=='surface-polished-stone')fail('physical directional door/jamb/approach missing');doors.push({roomId:room.id,threshold,normal:e.normal,inside,approach,jambs});}
  }
  for(const i of p.corridorCells)if(!open(f,i)||d[i]<0||material(f,i)!=='surface-polished-stone')fail('glass arcade disconnected/repainted');
  for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0)byBiome.set(f.biomeMap[i],(byBiome.get(f.biomeMap[i])??0)+1);
  const total=[...byBiome.values()].reduce((a,b)=>a+b,0),record=landmarks?.landmarks?.find(l=>l.id===profile.destinationLandmarkId),binding=f.objectBindings[f.objectMap[r.destinationIndex]];
  if(byBiome.size<3||!record?.reachable||binding?.asset!==profile.landmarkAsset||d[r.destinationIndex]<24||!p.rooms.some(room=>room.cells.includes(r.destinationIndex)))fail('physical garden Biomes/destination missing');
  if(modern&&[...byBiome.values()].some(n=>n/total<.03))fail('successor garden requires all three reachable physical Biomes at minimum 3% extent');
  return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,projectionSha256:r.projectionSha256,roomCount:p.rooms.length,doorCount:doors.length,corridorCells:p.corridorCells.length,glassTissueCells:p.tissue.length,readonlyCells:p.readonly.length,physicalDoors:doors,biomeCount:byBiome.size,reachableBiomeCells:Object.fromEntries(byBiome),biomeShares:Object.fromEntries([...byBiome].map(([i,n])=>[i,n/total])),destination:{index:r.destinationIndex,distance:d[r.destinationIndex],asset:binding.asset},templateAdmission:p.templateAdmission,rawSource:{pipelineId:'PL31',execution:'build-time',templateHashes:profile.source.templates.map(t=>({id:t.id,rawOutputHash:t.rawOutputHash,definitionHash:t.definitionHash,work:t.work}))},depth:{placementProbability:p.placementProbability,shoulderProbability:p.shoulderProbability,bloomBias:p.bloomBias}};
}
