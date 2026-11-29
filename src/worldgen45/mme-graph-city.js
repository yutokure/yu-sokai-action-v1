// World-owned, bounded city parcels around the genuine PL16 proximity graph.
// The formal G31 carrier owns river/watershed/roads; this producer never cuts it.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {hash,paint,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const W=64,N=W*W,parents=new WeakMap();
const scene='mega-mega-expansion-t23:t23-w04-graph-city';
const channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap','protectedRouteMask'];
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const fail=m=>{const e=new TypeError('T23 graph city: '+m);e.code='E_ABSTRACT_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const flat=color=>({palette:Object.fromEntries(['base','secondary','line','accent','emissive','outline'].map(k=>[k,color]))});
export const graphNeighbours=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
export function graphPlain(v){if(ArrayBuffer.isView(v))return Array.from(v);if(Array.isArray(v))return v.map(graphPlain);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,graphPlain(x)]));return v;}
function bind(f,kind,raw){const a=f[kind+'Bindings'],v=normalizeBinding(kind,raw);if(!a.length)a.push(null);let n=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(n<0){if(a.length>=256)fail('binding budget');n=a.length;a.push(v);}return n;}

export function validateGraphContent(p,id){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t23-graph-content-v1'||p.world!=='W04'||p.geographyPreset!=='G31'||id!=null&&id!=='mme-23-04'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('implemented W04/G31 identity/chapters required');
 if(p.destinationLandmarkId!=='graph-junction-observatory'||p.landmarkAsset!=='core:obstacle-probability-monolith'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('real mathematical junction landmark required');
 const s=p.source;
 if(!exact(s,['kind','pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.kind!=='runtime-raw'||s.pipelineId!=='PL16'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.bindingId!=='w04-graph-streets'||s.resourceRef!=='mega-mega-expansion-t23:pl16-graph-streets'||s.projectionRevision!=='pl16-site-parcels-and-branch-plazas-v1')fail('exact genuine Runtime PL16 required');
 return p;
}

// Each source site owns a nearest-site parcel. Native graph-edge distance and
// degree>=3 node plazas remove cells before components are formed; no accepted
// component is clipped by the carrier, ownership boundary or final safe frame.
export function projectGraphParcels(outputs,seed,floor,override={}){
 const raw=outputs?.mask,graph=outputs?.graph,points=outputs?.points,paths=outputs?.paths;
 if(![1,2,3].includes(floor)||raw?.type!=='binary-mask'||raw.value.width!==W||raw.value.height!==W||raw.value.data.length!==N||Array.from(raw.value.data).some(v=>v!==0&&v!==1)||graph?.type!=='graph'||points?.type!=='point-set'||paths?.type!=='path-set')fail('actual finite PL16 endpoints required');
 const sites=graph.value.points,edges=graph.value.edges;
 if(!Array.isArray(sites)||sites.length<4||sites.length>96||digest(sites)!==digest(points.value.items.map(({id,x,y})=>({id,x,y})).sort((a,b)=>a.x-b.x||a.y-b.y||a.id.localeCompare(b.id)))||paths.value.items.length!==edges.length||edges.length>282||graph.value.algorithm!=='relative-neighborhood-graph')fail('genuine graph/sites/paths relation absent');
 const degree=sites.map(()=>0);for(const e of edges){if(!Number.isInteger(e.from)||!Number.isInteger(e.to)||e.from<0||e.to>=sites.length||e.from>=e.to)fail('finite original graph edge');degree[e.from]++;degree[e.to]++;}
 const streetWidth=override.streetWidth??[2,1,0][floor-1],plazaRadius=override.plazaRadius??[1,2,3][floor-1];
 if(!Number.isInteger(streetWidth)||streetWidth<0||streetWidth>2||!Number.isInteger(plazaRadius)||plazaRadius<1||plazaRadius>3)fail('bounded physical projection parameters');
 const distance=new Int16Array(N).fill(127),q=[];for(let i=0;i<N;i++)if(raw.value.data[i]){distance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of graphNeighbours(q[h]))if(distance[j]>distance[q[h]]+1){distance[j]=distance[q[h]]+1;q.push(j);}
 const owner=new Int16Array(N),plaza=new Int16Array(N).fill(-1),sourceNodes=sites.map((p,n)=>({node:n,x:Math.round(p.x-raw.value.bounds.x),y:Math.round(p.y-raw.value.bounds.y),degree:degree[n]}));
 for(let i=0;i<N;i++){
  const x=i%W,y=i>>6;let best=Infinity;
  for(const p of sourceNodes){const d=(x-p.x)**2+(y-p.y)**2;if(d<best){owner[i]=p.node;best=d;}if(p.degree>=3&&Math.abs(x-p.x)+Math.abs(y-p.y)<=plazaRadius&&(plaza[i]<0||p.node<plaza[i]))plaza[i]=p.node;}
 }
 const seen=new Uint8Array(N),parcels=[];
 for(let i=0;i<N;i++)if(!seen[i]&&distance[i]>streetWidth&&plaza[i]<0){const cells=[i],node=owner[i];seen[i]=1;for(let h=0;h<cells.length;h++)for(const j of graphNeighbours(cells[h]))if(!seen[j]&&owner[j]===node&&distance[j]>streetWidth&&plaza[j]<0){seen[j]=1;cells.push(j);}cells.sort((a,b)=>a-b);parcels.push({anchor:i,node,degree:degree[node],cells,complete:cells.every(j=>j%W>1&&j%W<62&&(j>>6)>1&&(j>>6)<62)});}
 return{streetWidth,plazaRadius,sourceNodes,degree,owner:Array.from(owner),distance:Array.from(distance),plaza:Array.from(plaza),parcels};
}

function admissible(f,walls,budget){
 const blocked=new Set(walls),edges=[...new Set(walls.flatMap(graphNeighbours).filter(i=>!blocked.has(i)&&open(f,i)))];if(!edges.length)return false;
 const todo=new Set(edges.slice(1)),seen=new Uint8Array(N),q=[edges[0]];seen[edges[0]]=1;
 for(let n=0;n<q.length&&todo.size;n++)for(const j of graphNeighbours(q[n])){if(++budget.visits>budget.maximumVisits)fail('bounded parcel admission exhausted');if(!seen[j]&&!blocked.has(j)&&open(f,j)){seen[j]=1;q.push(j);todo.delete(j);}}
 return !todo.size;
}

function translateCarrier(f,rows,route){
 const appearance=[];
 for(const row of rows){const i=row[0],changes=[],set=(channel,after)=>{const kind={floorMaterialMap:'floor',wallMaterialMap:'wall',objectMap:'object',decorationMap:'decoration'}[channel],before=f[channel][i];if(before!==after){changes.push({channel,before,after,beforeBinding:structuredClone(f[kind+'Bindings'][before]??null),afterBinding:structuredClone(f[kind+'Bindings'][after]??null)});f[channel][i]=after;}};
  if(f.floorMask[i])set('floorMaterialMap',bind(f,'floor',{asset:route[i]?'core:floor-stripes':'core:floor-voronoi',appearance:flat(route[i]?'#c3aa80':'#1f3641')}));
  if(f.wallMask[i])set('wallMaterialMap',bind(f,'wall',{asset:'core:wall-monochrome-block',appearance:flat('#101f29')}));
  if(f.objectMap[i])set('objectMap',bind(f,'object',{asset:'core:obstacle-tessellation-block',collision:f.objectCollisionMask[i]?'blocking':'passable'}));
  if(f.decorationMap[i])set('decorationMap',0);if(changes.length)appearance.push({index:i,changes});
 }return appearance;
}

export function produceGraphCity(f,o){
 const{profile,seed,floor}=o;validateGraphContent(profile);const w=o.typedSource,outputs=graphPlain(w?.executed?.outputs);
 if(f.bounds.width!==W||f.bounds.height!==W||o.landMask?.length!==N||o.semanticMask?.length!==N||o.sceneRef!==scene||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed.nodeOrder.join(',')!=='poisson,rng,paths,mask'||w.executed.trace.some(n=>n.mode!=='raw'))fail('actual64 G31/Scene/Raw PL16 witness required');
 for(const[k,max]of Object.entries(w.executed.budget.limits))if((w.executed.budget.usage[k]??0)>max)fail('original PL16 work budget exceeded');
 const source=projectGraphParcels(outputs,seed,floor),land=Array.from(o.landMask),originalOpen=Array.from({length:N},(_,i)=>Number(open(f,i))),protectedRoute=Array.from(f.protectedRouteMask),free=Uint8Array.from({length:N},(_,i)=>Number(i%W>1&&i%W<62&&(i>>6)>1&&(i>>6)<62&&land[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i]));
 const originalReadonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...channels.map(k=>f[k][i])]),owners=biomeOwners(f,['quiet-plane','boundary-band','radial-interstice']);
 const quiet=bind(f,'floor',{asset:'core:floor-voronoi',appearance:flat('#1f3641')}),street=bind(f,'floor',{asset:'core:floor-stripes',appearance:flat('#759c9b')}),plaza=bind(f,'floor',{asset:'core:floor-radial-sectors',appearance:flat('#c3aa80')}),wall=bind(f,'wall',{asset:'core:wall-monochrome-block',appearance:{palette:{base:'#dad4c0',secondary:'#9eada9',line:'#6a8a8b',accent:'#d1aa65',emissive:'#d1e3d2',outline:'#203c46'}}}),glyph=bind(f,'decoration',{asset:'core:decor-geometric-glyph'});
 const roles=new Int8Array(N).fill(-1);
 for(let i=0;i<N;i++)if(free[i]){const role=source.plaza[i]>=0?2:source.distance[i]<=source.streetWidth+1?1:0;roles[i]=role;paint(f,i,[quiet,street,plaza][role]);f.biomeMap[i]=owners[['quiet-plane','boundary-band','radial-interstice'][role]];}
 const parcels=[],rejected=[],budget={visits:0,maximumVisits:4000000};
 for(const c of source.parcels.sort((a,b)=>hash(a.anchor,230407,seed)-hash(b.anchor,230407,seed))){let reason;
  if(!c.complete)reason='whole-parcel-boundary';else if(c.cells.some(i=>!free[i]))reason='formal-owner-or-nonland';else if(c.cells.length<2)reason='subcell-parcel';else if(hash(c.node,230409,seed)>(c.degree>=3?.94:.48))reason='source-degree-absence';else if(!admissible(f,c.cells,budget))reason='original-connectivity';
  if(reason){rejected.push({anchor:c.anchor,node:c.node,degree:c.degree,cells:c.cells.length,reason});continue;}for(const i of c.cells)paint(f,i,quiet,wall);parcels.push(c);
 }
 if(!parcels.length)fail('genuine physical Graph parcels absent '+JSON.stringify({free:free.reduce((a,b)=>a+b,0),rejected}));
 const safe=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&graphNeighbours(i).every(j=>open(f,j)));
 const hubs=source.sourceNodes.filter(p=>p.degree>=3).sort((a,b)=>(a.x-40)**2+(a.y-32)**2-((b.x-40)**2+(b.y-32)**2)||b.degree-a.degree||a.node-b.node);
 let center,destinationIndex,spawnIndex;
 for(const hub of hubs){const candidates=safe.filter(i=>source.plaza[i]===hub.node).sort((a,b)=>(a%W-hub.x)**2+((a>>6)-hub.y)**2-((b%W-hub.x)**2+((b>>6)-hub.y)**2)||a-b);
  for(const target of candidates){const dd=distances(f,target),starts=safe.filter(i=>roles[i]===0&&dd[i]>=32).sort((a,b)=>dd[b]-dd[a]||a-b);if(starts.length){center=hub;destinationIndex=target;spawnIndex=starts[0];break;}}
  if(center)break;
 }
 if(!center)fail('reachable genuine branch plaza/remote sparse entry absent');
 for(const p of source.sourceNodes){const i=p.y*W+p.x;if(p.degree>=3&&free[i]&&open(f,i)&&i!==destinationIndex&&i!==spawnIndex&&hash(p.node,230411,seed)<.27)f.decorationMap[i]=glyph;}
 for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const appearance=translateCarrier(f,originalReadonly,protectedRoute),preservedGraphCells=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&(source.distance[i]<=source.streetWidth||source.plaza[i]>=0));
 const r={schemaVersion:profile.schemaVersion,world:'W04',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},center,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL16',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputsSha256:digest(outputs),nodeOrder:structuredClone(w.executed.nodeOrder),trace:graphPlain(w.executed.trace),work:graphPlain(w.executed.budget.usage),limits:graphPlain(w.executed.budget.limits)},rawOutputs:outputs,sourceProjection:{revision:profile.source.projectionRevision,streetWidth:source.streetWidth,plazaRadius:source.plazaRadius,siteCount:source.sourceNodes.length,edgeCount:outputs.graph.value.edges.length,graphCycleRank:outputs.graph.value.edges.length-source.sourceNodes.length+1,preservedGraphCells,degree:source.degree},geography:{land,originalOpen,semanticMask:Array.from(o.semanticMask),protectedRoute},free:Array.from(free),roles:Array.from(roles),parcels,rejected,budget,originalReadonly,readonly:originalReadonly.map(row=>[row[0],...channels.map(k=>f[k][row[0]])]),appearance,presentationSceneRef:o.sceneRef,authority:'Formal G31 hub-and-spoke, river/watershed/land and owned roads remain. Genuine PL16 Poisson/RNG/paths/mask endpoints control nearest-site parcels, degree-conditioned absence and node plazas. Each admitted parcel is complete and preserves original surrounding connectivity. Free native street/plaza cells stay open; full raw graph topology across unavailable carrier cells is not claimed. Same source/root narrows street shoulders and enlarges branch plazas. No forced tour, clipping, non-Euclidean or R1 behavior.'};
 f.compatibility={...f.compatibility,abstractContent:r};parents.set(f,digest(r));return r;
}

function snapshot(v){const copy=structuredClone(v),freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};return freeze(copy);}
export function verifyGraphUsedAssets(f){const allowed={floor:new Set(['core:floor-voronoi','core:floor-stripes','core:floor-radial-sectors']),wall:new Set(['core:wall-monochrome-block']),object:new Set(['core:obstacle-probability-monolith','core:obstacle-tessellation-block']),decoration:new Set(['core:decor-geometric-glyph'])},rows=[];
 for(const[kind,map,table,mask]of[['floor','floorMaterialMap','floorBindings','floorMask'],['wall','wallMaterialMap','wallBindings','wallMask'],['object','objectMap','objectBindings','objectMap'],['decoration','decorationMap','decorationBindings','decorationMap']]){const counts=new Map();for(let i=0;i<N;i++)if(f[mask][i]){const asset=f[table]?.[f[map][i]]?.asset;if(!allowed[kind].has(asset))fail(`nonmathematical actual ${kind} asset ${asset??'missing'} at${i}`);counts.set(asset,(counts.get(asset)??0)+1);}rows.push({kind,assets:[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([asset,cells])=>({asset,cells}))});}return{schemaVersion:'t23-actual-used-mathematical-assets-v1',rows,nonMathematicalCells:0};
}
export function graphPhysicalMetrics(f,spawn,center){
 const d=distances(f,spawn),cells=Array.from({length:N},(_,i)=>i).filter(i=>d[i]>=0);let edges=0;for(const i of cells){if(i%W<63&&d[i+1]>=0)edges++;if(i<N-W&&d[i+W]>=0)edges++;}
 const manhattan=Math.abs(spawn%W-center%W)+Math.abs((spawn>>6)-(center>>6));
 return{scope:'Final collision cell graph, not the source RNG graph',reachableCells:cells.length,undirectedEdges:edges,cellGraphCycleRank:edges-cells.length+1,centerDistance:d[center],centerManhattan:manhattan,directness:manhattan/d[center],detourCells:d[center]-manhattan,centerOpenApproaches:graphNeighbours(center).filter(i=>d[i]>=0).length};
}
export function verifyGraphCity(f,p,goal,landmarks){
 validateGraphContent(p);const r=f.compatibility?.abstractContent;
 if(!r||r.world!=='W04'||parents.get(f)!==digest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||r.presentationSceneRef!==scene||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*W+goal.spawn.x!==r.spawnIndex||goal.target.y*W+goal.target.x!==r.destinationIndex)fail('private original Graph/source/terrain/Goal changed');
 const s=projectGraphParcels(r.rawOutputs,r.seed,r.floor);
 if(digest(r.rawOutputs)!==r.rawSource.outputsSha256||s.streetWidth!==r.sourceProjection.streetWidth||s.plazaRadius!==r.sourceProjection.plazaRadius||r.rawSource.nodeOrder.join(',')!=='poisson,rng,paths,mask'||r.rawSource.trace.some(n=>n.mode!=='raw'))fail('actual source/projection witness changed');
 for(const c of r.parcels){const parent=s.parcels.find(x=>x.anchor===c.anchor);if(!parent?.complete||digest(parent)!==digest(c)||c.cells.some(i=>!r.free[i]||!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-monochrome-block'))fail('complete genuine Graph parcel erased');}
 for(const i of r.sourceProjection.preservedGraphCells)if(!open(f,i))fail('native street or node plaza erased');
 const originals=new Map(r.originalReadonly.map(row=>[row[0],row])),seen=new Set();
 for(const row of r.appearance){const original=originals.get(row.index);if(!original||seen.has(row.index))fail('appearance domain changed');seen.add(row.index);for(const c of row.changes){const kind={floorMaterialMap:'floor',wallMaterialMap:'wall',objectMap:'object',decorationMap:'decoration'}[c.channel];if(!kind||original[channels.indexOf(c.channel)+1]!==c.before||f[c.channel][row.index]!==c.after||digest(f[kind+'Bindings'][c.before]??null)!==digest(c.beforeBinding)||digest(f[kind+'Bindings'][c.after]??null)!==digest(c.afterBinding))fail('carrier display witness changed');}}
 for(const row of r.originalReadonly)for(const key of['floorMask','wallMask','objectCollisionMask','biomeMap','protectedRouteMask'])if(f[key][row[0]]!==row[channels.indexOf(key)+1])fail('display altered original hard channel');
 for(const row of r.readonly)for(const[n,k]of channels.entries())if(f[k][row[0]]!==row[n+1])fail('unowned formal carrier altered');
 const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<N;i++){if(r.geography.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]))fail('protected route erased');if(!r.geography.land[i]&&Boolean(open(f,i))!==Boolean(r.geography.originalOpen[i]))fail('invented out-of-land passage');if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;}
 const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([id,n])=>[id,n/total])),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(!r.parcels.length||r.center.degree<3||s.plaza[r.destinationIndex]!==r.center.node||d[r.destinationIndex]<32||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(v=>v>=.03).length<3||r.budget.maximumVisits!==4000000||r.budget.visits>4000000)fail('real branch center/remote entry/three reached Biomes/budget absent '+JSON.stringify({shares}));
 return snapshot({status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,sourceProjection:{revision:r.sourceProjection.revision,streetWidth:s.streetWidth,plazaRadius:s.plazaRadius,siteCount:s.sourceNodes.length,edgeCount:r.sourceProjection.edgeCount,graphCycleRank:r.sourceProjection.graphCycleRank,preservedGraphCells:r.sourceProjection.preservedGraphCells.length},center:r.center,physical:graphPhysicalMetrics(f,r.spawnIndex,r.destinationIndex),parcels:r.parcels.map(c=>({anchor:c.anchor,node:c.node,degree:c.degree,cells:c.cells.length})),parcelCells:r.parcels.reduce((n,c)=>n+c.cells.length,0),preservedCarrierCells:r.readonly.length,appearanceTranslation:{revision:'t23-w04-mathematical-carrier-v1',cells:r.appearance.length,rowsSha256:digest(r.appearance),originalReadonlySha256:digest(r.originalReadonly)},usedAssets:verifyGraphUsedAssets(f),biomeShares:shares,admission:r.budget,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex]}],collisionTopology:'square-four-neighbour',runtimeHeavyExecuted:false});
}
