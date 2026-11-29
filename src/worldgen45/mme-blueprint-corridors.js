import {admitsClosedMMERawConsumerBinding} from './mme-raw-consumer-contract.js';
// A closed World04 consumer of genuine PL25 graph hierarchy. Existing G31
// roads/water remain authoritative; drafted buildings never cut a goal route.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {palette,paint,hash,field,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
export const blueprintDigest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
const fail=m=>{const e=new TypeError('T21 blueprint: '+m);e.code='E_ART_MEDIUM_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export const blueprintNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
export const BLUEPRINT_GRAPH={
 inputs:{bounds:'region-bounds'},
 nodes:[{id:'sites',kernel:'worldgen-research-algorithms:poisson-disk-kernel',params:{minDistance:9,attempts:16,maxPoints:40}},{id:'mesh',kernel:'worldgen-research-algorithms:delaunay-kernel'},{id:'grammar',kernel:'worldgen-research-algorithms:graph-grammar-kernel',params:{steps:1,rule:'subdivide-edges',maxPoints:154,maxEdges:228}},{id:'tree',kernel:'worldgen-research-algorithms:minimum-spanning-tree-kernel'},{id:'paths',adapter:'graph-to-paths'},{id:'mask',adapter:'paths-to-mask-v2'}],
 edges:[['sites','points','mesh','points'],['mesh','graph','grammar','graph'],['grammar','graph','tree','graph'],['tree','graph','paths','graph'],['paths','paths','mask','paths']].map(([a,b,c,d])=>({from:{node:a,port:b},to:{node:c,port:d}})),
 outputs:Object.fromEntries([['mask','mask','mask','binary-mask'],['sites','sites','points','point-set'],['mesh','mesh','graph','graph'],['grammar','grammar','graph','graph'],['tree','tree','graph','graph'],['paths','paths','paths','path-set']].map(([name,node,port,type])=>[name,{node,port,type}])),
 budget:{candidates:1280,cells:5000,evaluations:9000,iterations:40,nodes:6,steps:1},
 runtimeEnvelope:{schemaVersion:'pipeline-runtime-envelope-v1',maxOutputCells:4096,maxMemoryBytes:1048576}
};
export function validateBlueprintContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t21-art-medium-content-v1'||p.world!=='W04'||p.geographyPreset!=='G31'||id&&id!=='mme-21-04'||p.chapters?.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80))fail('closed W04/G31 identity required');
 if(p.destinationLandmarkId!=='unfinished-master-drawing'||p.landmarkAsset!=='core:obstacle-navigation-console'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.places[0].nameJa!=='未完成の工業原図台')fail('actual master drawing identity differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL25'||s.bindingId!=='w04-blueprint-hierarchy'||s.resourceRef!=='mega-mega-expansion-t21:pl25-blueprint-hierarchy'||!['pl25-drafted-service-bays-v1','pl25-drafted-service-bays-v2'].includes(s.projectionRevision)||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256))fail('genuine PL25 Raw contract differs');return p;
}
export function admitsBlueprintRawPipeline(profile,logicalWorldId,reference,bindings,materialized,compiled){
 if(profile?.world!=='W04'||logicalWorldId!=='mme-21-04')return false;validateBlueprintContent(profile,logicalWorldId);
 if(!admitsClosedMMERawConsumerBinding('t21-blueprint-w04-v1',logicalWorldId,reference,bindings))return false;
 const graph=Object.fromEntries(Object.keys(BLUEPRINT_GRAPH).map(k=>[k,materialized?.[k]]));
 return blueprintDigest(graph)===blueprintDigest(BLUEPRINT_GRAPH)&&compiled.nodes.length===6&&Object.keys(compiled.outputs).length===6;
}
export function readBlueprintHierarchy(executed){
 const o=executed?.outputs;if(!o||executed.nodeOrder.join(',')!=='sites,mesh,grammar,tree,paths,mask'||o.mask?.type!=='binary-mask'||o.mask.value.data.length!==4096||o.tree?.type!=='graph'||o.grammar?.type!=='graph'||o.mesh?.type!=='graph'||o.sites?.type!=='point-set'||o.paths?.type!=='path-set')fail('actual six-node bounded PL25 readout absent');
 const tree=o.tree.value,grammar=o.grammar.value,mesh=o.mesh.value,sites=o.sites.value;
 if(blueprintDigest(executed.budget.limits)!==blueprintDigest(BLUEPRINT_GRAPH.budget)||Object.entries(executed.budget.usage).some(([k,n])=>executed.budget.limits[k]!==undefined&&n>executed.budget.limits[k]))fail('closed PL25 work envelope exceeded');
 if(tree.points.length!==grammar.points.length||tree.edges.length!==tree.points.length-1||grammar.points.length!==mesh.points.length+mesh.edges.length||grammar.edges.length!==mesh.edges.length*2||sites.items.length!==mesh.points.length||sites.items.length<10||sites.items.length>40)fail('genuine subdivided spanning hierarchy differs');
 const degree=new Int16Array(tree.points.length);for(const e of tree.edges){degree[e.from]++;degree[e.to]++;}
 const midpointIds=new Set(grammar.points.filter(p=>p.grammarParent).map(p=>p.id));
 const segments=tree.edges.map(e=>({id:e.id,a:plain(tree.points[e.from]),b:plain(tree.points[e.to]),stub:Boolean(midpointIds.has(tree.points[e.from].id)&&degree[e.from]===1||midpointIds.has(tree.points[e.to].id)&&degree[e.to]===1)}));
 const stubs=segments.filter(e=>e.stub),trunks=segments.filter(e=>!e.stub);if(!stubs.length||!trunks.length)fail('both genuine trunks and half-edge stubs required');
 return{sites:plain(sites.items),segments,stubs,trunks,mesh:plain(mesh),grammar:plain(grammar),tree:plain(tree),mask:Array.from(o.mask.value.data),paths:plain(o.paths.value)};
}
const distance=(x,y,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);};
function canRaise(f,i,budget){budget.attempts++;const ns=blueprintNeighbours(i).filter(j=>open(f,j)),q=ns.slice(0,1),seen=new Set(q),x=i%64,y=i>>6;for(let h=0;h<q.length;h++)for(const j of blueprintNeighbours(q[h])){if(++budget.visits>budget.maximumVisits)fail('local threshold admission work exceeded');if(j!==i&&Math.abs(j%64-x)<=2&&Math.abs((j>>6)-y)<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}}return ns.every(j=>seen.has(j));}
const channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap','protectedRouteMask'],parents=new WeakMap();
export function produceBlueprintContent(f,o){
 const{profile,seed,floor,typedSource:w}=o;validateBlueprintContent(profile);if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw')fail('genuine finite source binding missing');
 const legacy=profile.source.projectionRevision==='pl25-drafted-service-bays-v1',source=readBlueprintHierarchy(w.executed),originalOpen=Array.from({length:4096},(_,i)=>Number(open(f,i))),free=originalOpen.map((v,i)=>Number(v&&i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i])),readonly=free.map((v,i)=>!v?[i,...channels.map(k=>f[k][i])]:null).filter(Boolean);
 const p=palette(f),base=p.ground('surface-concrete'),line=p.ground('surface-polished-stone'),bay=p.ground('surface-metal-floor'),wall=p.wall('wall-concrete'),scroll=p.decor('scroll'),gear=p.decor('small-gear'),owners=biomeOwners(f,['blank-paper','pale-wash','cut-paper']),nearTrunk=[],nearStub=[],roles=new Int8Array(4096).fill(-1),raised=[],rooms=[],doors=[],sheets=[],gears=[],admission={attempts:0,visits:0,maximumVisits:4096*25*4};
 for(let i=0;i<4096;i++){const x=f.bounds.x+i%64,y=f.bounds.y+(i>>6);nearTrunk[i]=Math.min(...source.trunks.map(e=>distance(x,y,e.a,e.b)));nearStub[i]=Math.min(...source.stubs.map(e=>distance(x,y,e.a,e.b)));}
 for(let i=0;i<4096;i++)if(free[i]){const role=nearTrunk[i]<1.3?1:nearStub[i]<2.1?2:0;roles[i]=role;paint(f,i,[base,line,bay][role]);f.biomeMap[i]=owners[['blank-paper','pale-wash','cut-paper'][role]];}
 // Building outlines are fitted to original sites; all relationship lines and
 // G31 roads remain open. The widest original incident segment determines a
 // doorway, independent of where the later technical Goal will be selected.
 for(const s of source.sites){const x=s.x-f.bounds.x,y=s.y-f.bounds.y,cx=Math.round(x),cy=Math.round(y);if(cx<6||cx>57||cy<6||cy>57||hash(cx,cy,seed^21401)>.87)continue;
  const incident=source.segments.filter(e=>e.a.id===s.id||e.b.id===s.id),lead=incident.find(e=>!e.stub)??incident[0];if(!lead)continue;const other=lead.a.id===s.id?lead.b:lead.a,dx=other.x-s.x,dy=other.y-s.y,side=Math.abs(dx)>Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north'),rx=2+Math.floor(hash(cx,21403,seed)*3),ry=2+Math.floor(hash(cy,21407,seed)*3),made=[],opening=[];
  for(let yy=cy-ry;yy<=cy+ry;yy++)for(let xx=cx-rx;xx<=cx+rx;xx++){const i=yy*64+xx;if(!free[i])continue;const border=Math.min(xx-(cx-rx),cx+rx-xx,yy-(cy-ry),cy+ry-yy),isDoor=side==='east'?xx>=cx+rx-1&&Math.abs(yy-cy)<=1:side==='west'?xx<=cx-rx+1&&Math.abs(yy-cy)<=1:side==='south'?yy>=cy+ry-1&&Math.abs(xx-cx)<=1:yy<=cy-ry+1&&Math.abs(xx-cx)<=1;
   if(isDoor||!legacy&&source.mask[i]||nearTrunk[i]<[1.4,1.05,.75][floor-1]||nearStub[i]<.65){opening.push(i);continue;}
   const thickness=floor===3&&hash(cx,cy,seed^21411)<.64?2:1,outline=border<thickness&&(floor>1||(side==='east'||side==='west'?yy<=cy:xx<=cx));
   if(outline&&(legacy||open(f,i))&&canRaise(f,i,admission)){paint(f,i,bay,wall);f.biomeMap[i]=owners['cut-paper'];raised.push(i);made.push(i);}else if(open(f,i)&&border>=thickness){paint(f,i,bay);f.biomeMap[i]=owners['cut-paper'];}
  }if(made.length)rooms.push({siteId:s.id,cx,cy,rx,ry,doorSide:side,cells:made,openings:opening});doors.push(...opening);
 }
 // A drafting sheet or dropped gear is conditional on a real quiet bay.
 for(const r of rooms){
  const interior=[];for(let y=r.cy-r.ry+1;y<r.cy+r.ry;y++)for(let x=r.cx-r.rx+1;x<r.cx+r.rx;x++){const i=y*64+x;if(free[i]&&open(f,i)&&nearTrunk[i]>1.25&&nearStub[i]>.8)interior.push(i);}
  const i=legacy?r.cy*64+r.cx:interior.sort((a,b)=>hash(a,21413,seed)-hash(b,21413,seed)||a-b)[0];
  if(i!==undefined&&free[i]&&open(f,i)&&nearTrunk[i]>1&&(legacy?hash(i,21413,seed)<.22:hash(r.cx,r.cy,seed^21429)<.3)&&(legacy||hash(seed,21421,991)<.72)){f.decorationMap[i]=scroll;sheets.push(i);}
 }
 for(let i=0;i<4096;i++)if(free[i]&&open(f,i)&&nearStub[i]<.8&&nearTrunk[i]>2&&hash(i,21417,seed)<.012&&(legacy||!f.decorationMap[i]&&hash(seed,21423,991)<.76)){f.decorationMap[i]=gear;gears.push(i);}
 const safe=free.map((v,i)=>v&&open(f,i)&&blueprintNeighbours(i).length===4&&blueprintNeighbours(i).every(j=>open(f,j))?i:-1).filter(i=>i>=0),first=safe.slice().sort((a,b)=>hash(a,21419,seed)-hash(b,21419,seed))[0];if(first===undefined)fail('no safe actual drawing entrance');const probe=distances(f,first),spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex),dest=safe.filter(i=>d[i]>=40&&roles[i]===2).sort((a,b)=>d[b]-d[a]||a-b),destinationIndex=dest[0];if(destinationIndex===undefined)fail('no remote service drawing bay');for(const i of[spawnIndex,destinationIndex])f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W04',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:blueprintDigest(profile.source),rawSource:{pipelineId:'PL25',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,rawSha256:blueprintDigest(w.executed.outputs),context:plain(w.executed.context),nodeOrder:plain(w.executed.nodeOrder),work:plain(w.executed.budget.usage),limits:plain(w.executed.budget.limits)},source,free,readonly,channels,originalOpen,formalLand:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),roles:Array.from(roles),raised,rooms,doors:legacy?doors:[...new Set(doors)].filter(i=>open(f,i)),sheets:legacy?sheets:sheets.filter(i=>f.decorationMap[i]===scroll),gears:legacy?gears:gears.filter(i=>f.decorationMap[i]===gear),admission,terrainSeal:terrainFingerprint(f)};
 f.compatibility={...f.compatibility,artMediumContent:r};parents.set(f,{receipt:blueprintDigest(r),rawHash:r.rawSource.rawSha256});return r;
}
export function verifyBlueprintContent(f,p,goal,landmarks,typedSource,expectedFloor){
 validateBlueprintContent(p);const r=f.compatibility?.artMediumContent,parent=parents.get(f);if(!r||!parent||r.world!=='W04'||r.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||parent.receipt!==blueprintDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==blueprintDigest(p.source))fail('private physical/source/Floor parent changed');
 if(!typedSource?.executed||blueprintDigest(typedSource.executed.outputs)!==parent.rawHash||blueprintDigest(readBlueprintHierarchy(typedSource.executed))!==blueprintDigest(r.source))fail('actual PL25 authority altered');
 for(const row of r.readonly)for(let n=0;n<channels.length;n++)if(f[channels[n]][row[0]]!==row[n+1])fail('unowned formal G31 road/water changed');
 for(const i of r.raised)if(!r.free[i]||!f.wallMask[i]||open(f,i)||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-concrete')fail('actual drafted wall erased');
 const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),record=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||d[r.destinationIndex]<40||!record?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('real remote original drawing detached from Goal');
 if(r.raised.length<16||r.rooms.length<2||Object.values(shares).filter(n=>n>.03).length<3)fail('actual hierarchy/drafted walls/three habitats absent');
 return{status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,formalLandSha256:blueprintDigest(r.formalLand),sourceHierarchySha256:blueprintDigest(r.source),originalSites:r.source.sites.length,trunkSegments:r.source.trunks.length,halfEdgeStubs:r.source.stubs.length,draftedWallCells:r.raised.length,draftedBays:r.rooms.length,doorOpeningCells:r.doors.length,admission:r.admission,readonlyCells:r.readonly.length,reachableCells:total,biomeShares:shares,biomeCount:Object.keys(shares).length,optionalSheets:r.sheets.length,optionalGears:r.gears.length,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:goal.finalMapSHA};
}
