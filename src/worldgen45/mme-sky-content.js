import {validateSkyWaterways,prepareSkyWaterwayTopology,produceSkyWaterways,verifySkyWaterways} from './mme-sky-waterways.js';
import {validateSkyLake,prepareSkyLakeTopology,produceSkyLake,verifySkyLake} from './mme-sky-lake.js';
import {validateSkyStorm,prepareSkyStormTopology,produceSkyStorm,verifySkyStorm} from './mme-sky-storm.js';
import {validateSkyCanopy,prepareSkyCanopyTopology,produceSkyCanopy,verifySkyCanopy} from './mme-sky-canopy.js';
import {validateSkyTemple,produceSkyTemple,verifySkyTemple,prepareSkyTempleTopology} from './mme-sky-temple.js';
// Closed T13 custom G27 successor. Genuine PL14 and actual Geography Fields
// determine the finite island/bridge/air authority; original carrier is retained.
import { executeAlgorithmAdapter } from './algorithm-adapters.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, distances, biomeOwners, terrainFingerprint } from './mme-nature-fields.js';

export const skyPlain = v => ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(skyPlain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k,a])=>[k,skyPlain(a)])) : v;
export const skyDigest = v => mmeSha256Hex(canonicalMMESerialize(skyPlain(v)));
const fail = message => { const e=Error(message);e.code='E_SKY_CONTENT';throw e; };
const exact = (v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const square=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const md=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const material=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;

export function requireSkyFoundation(c) {
 if(!exact(c,['schemaVersion','generationVersion'])||c.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')fail('Sky content requires explicit mme-generation-v2');return c;
}
export function requireSkyGeography(s,profile){if(profile?.world==='W06'){if(s!==undefined)fail('W06 G14 is D0; no D2 geographyStructure may be declared');return s;}if(profile?.world==='W05'){if(s!==undefined)fail('W05 G04 is D0; no D2 geographyStructure may be declared');return s;}if(profile?.world==='W04'){if(!exact(s,['schemaVersion','mode','presetId'])||s.schemaVersion!=='mme-geography-structure-v1'||s.mode!=='custom'||s.presetId!=='G28')fail('W04 requires custom G28');return s;}if(profile?.world==='W03'){if(!exact(s,['schemaVersion','mode','presetId'])||s.schemaVersion!=='mme-geography-structure-v1'||s.mode!=='custom'||s.presetId!=='G25')fail('W03 requires custom G25');return s;}if(profile?.world==='W02'){if(!exact(s,['schemaVersion','mode','presetId'])||s.schemaVersion!=='mme-geography-structure-v1'||s.mode!=='custom'||s.presetId!=='G26')fail('W02 requires custom G26');return s;}if(!exact(s,['schemaVersion','mode','presetId'])||s.schemaVersion!=='mme-geography-structure-v1'||s.mode!=='custom'||s.presetId!=='G27')fail('Sky successor requires explicit custom G27 authority');return s;}
export function validateSkyContent(p,id) {
 if(p?.world==='W06')return validateSkyWaterways(p,id??'mme-13-06');
 if(p?.world==='W05')return validateSkyLake(p,id??'mme-13-05');
 if(p?.world==='W04')return validateSkyStorm(p,id??'mme-13-04');
 if(p?.world==='W03')return validateSkyCanopy(p,id??'mme-13-03');
 if(p?.world==='W02')return validateSkyTemple(p,id??'mme-13-02');id??='mme-13-01';
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t13-sky-content-v1'||p.world!=='W01'||id!=='mme-13-01')fail('Sky content identity or unknown fields differ');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x.trim()||x.length>100))fail('Sky content needs three bounded chapters');
 if(p.destinationLandmarkId!=='wind-relay'||p.landmarkAsset!=='core:obstacle-standing-stone'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||typeof x.nameJa!=='string'||!x.nameJa||x.nameJa.length>100))fail('W01 physical relay identity differs');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL14'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w01-island-network'||s.resourceRef!=='mega-mega-expansion-t13:pl14-island-network'||s.projectionRevision!=='pl14-source-archipelago-v2')fail('W01 genuine PL14 source identity differs');return p;
}
export function validateSkyRaw(outputs) {
 if(!outputs||Object.keys(outputs).sort().join(',')!=='delaunay,mask,paths,points,tree'||outputs.points?.type!=='point-set'||outputs.delaunay?.type!=='graph'||outputs.tree?.type!=='graph'||outputs.paths?.type!=='path-set'||outputs.mask?.type!=='binary-mask'||outputs.mask.value.data.length!==4096)fail('Sky PL14 typed endpoints missing');
 const points=outputs.points.value,del=outputs.delaunay.value,tree=outputs.tree.value,paths=outputs.paths.value.items,n=points.items.length;
 if(n<2||n>64||points.algorithm!=='poisson-disk'||del.algorithm!=='delaunay'||del.algorithmVersion!=='delaunay-v2'||tree.algorithm!=='minimum-spanning-tree'||tree.edges.length!==n-1||paths.length!==n-1||skyDigest(tree.points)!==skyDigest(del.points)||skyDigest(points.items.slice().sort((a,b)=>a.id.localeCompare(b.id)))!==skyDigest(del.points.slice().sort((a,b)=>a.id.localeCompare(b.id))))fail('Sky PL14 algorithms/finite tree differ');
 const parents=Array.from({length:n},(_,i)=>i),find=i=>parents[i]===i?i:parents[i]=find(parents[i]),edges=new Set(del.edges.map(e=>`${e.from}:${e.to}`));
 for(let k=0;k<tree.edges.length;k++){const e=tree.edges[k],a=find(e.from),b=find(e.to);if(a===b||!edges.has(`${e.from}:${e.to}`)||skyDigest(paths[k].points)!==skyDigest([tree.points[e.from],tree.points[e.to]]))fail('Sky MST is not a connected genuine Delaunay subset');parents[a]=b;}
 const replay=executeAlgorithmAdapter('paths-to-mask-v2',{paths:outputs.paths,bounds:{type:'region-bounds',value:outputs.mask.value.bounds}}).outputs.mask;
 if(skyDigest(replay)!==skyDigest(outputs.mask))fail('Sky PL14 mask is detached from its actual paths');
 return outputs;
}
function components(mask) {
 const seen=new Uint8Array(4096),out=[];for(let i=0;i<4096;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let k=0;k<q.length;k++)for(const j of adj(q[k]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out;
}
function distanceField(mask) {const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let k=0;k<q.length;k++)for(const j of adj(q[k]))if(d[j]>d[q[k]]+1){d[j]=d[q[k]]+1;q.push(j);}return d;}
function canBlock(f,i) {const ns=adj(i).filter(j=>open(f,j)),domain=new Set(square(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let k=0;k<q.length;k++)for(const j of adj(q[k]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
// World-specific custom G27 authority: the finite interior is projected from
// genuine PL14. The original Geography carrier is retained separately below.
export function deriveSkyTopology(outputs,bounds,seed,geoFields,expansion={steps:0,reach:null,visits:0}) {
 validateSkyRaw(outputs);
 const elevation=Object.entries(geoFields??{}).find(([id])=>id.includes('elevation'))?.[1],ev=elevation?.value??elevation;if(!ev?.data||ev.data.length!==4096)fail('Sky custom projection requires actual G27 elevation Field');const geoAt=i=>Number(ev.data[i]);
 const sourceBounds=outputs.mask.value.bounds,sites=outputs.points.value.items.map(p=>({id:p.id,x:6+(p.x-sourceBounds.x)*51/63,y:6+(p.y-sourceBounds.y)*51/63})),byId=new Map(sites.map(p=>[p.id,p])),tree=outputs.tree.value,links=tree.edges.map((e,k)=>({index:k,a:byId.get(tree.points[e.from].id),b:byId.get(tree.points[e.to].id)})),neighbors=new Map(sites.map(p=>[p.id,[]]));
 for(const e of links){const length=Math.hypot(e.a.x-e.b.x,e.a.y-e.b.y);neighbors.get(e.a.id).push({id:e.b.id,length});neighbors.get(e.b.id).push({id:e.a.id,length});}
 const root=sites.slice().filter(p=>p.x>13&&p.x<50&&p.y>13&&p.y<50).sort((a,b)=>hash(Math.round(a.x*99),Math.round(a.y*99),seed^19131)-hash(Math.round(b.x*99),Math.round(b.y*99),seed^19131))[0]??sites[0],cost=new Map([[root.id,0]]),q=[root.id];
 for(let k=0;k<q.length;k++)for(const n of neighbors.get(q[k]))if(!cost.has(n.id)){cost.set(n.id,cost.get(q[k])+n.length);q.push(n.id);}
 const reach=expansion.reach??(20+28*hash(341,67,seed)+8*(geoAt(Math.round(root.y)*64+Math.round(root.x))-.5)),ordered=sites.slice().sort((a,b)=>cost.get(a.id)-cost.get(b.id)||a.id.localeCompare(b.id)),required=new Set(ordered.filter((p,i)=>cost.get(p.id)<=reach||i<5).map(p=>p.id)),distant=new Set(sites.filter(p=>!required.has(p.id)&&neighbors.get(p.id).some(n=>required.has(n.id))&&hash(Math.round(p.x*31),Math.round(p.y*31),seed^431)<.38).map(p=>p.id)),selected=sites.filter(p=>required.has(p.id)||distant.has(p.id));
 const rootCenter=Math.round(root.y)*64+Math.round(root.x),rootPrecinct=new Set(square(rootCenter,3)),land=new Uint8Array(4096),bodyByCell=new Array(4096).fill(null),bodies=selected.map(p=>({siteId:p.id,center:Math.round(p.y)*64+Math.round(p.x),required:required.has(p.id),radius:(p.id===root.id?4.8:(2.1+1.9*hash(Math.round(p.x*17),Math.round(p.y*17),seed^671))*(.8+.4*geoAt(Math.round(p.y)*64+Math.round(p.x)))),cells:[]}));
 for(let i=0;i<4096;i++){const x=i%64,y=i>>6;if(x<=1||x>=62||y<=1||y>=62)continue;let candidates=[];for(const body of bodies){const p=byId.get(body.siteId),dx=x-p.x,dy=y-p.y,angle=hash(body.center,78,seed)*Math.PI,along=dx*Math.cos(angle)+dy*Math.sin(angle),across=-dx*Math.sin(angle)+dy*Math.cos(angle),r=body.radius*(.72+.24*field(x,y,seed^body.center,3)+.22*geoAt(i)),metric=Math.hypot(along,across*(.8+.4*hash(body.center,79,seed)));if(metric<=r)candidates.push({body,metric});}
  if(rootPrecinct.has(i)){candidates=[{body:bodies.find(b=>b.siteId===root.id),metric:0}];}
  else if(square(rootCenter,4).includes(i))candidates=candidates.filter(c=>c.body.siteId===root.id);
  candidates.sort((a,b)=>a.metric-b.metric);if(candidates.length){land[i]=1;bodyByCell[i]=candidates[0].body.siteId;candidates[0].body.cells.push(i);}
 }
 const projectedPaths=outputs.paths.value.items.filter((_,k)=>required.has(links[k].a.id)&&required.has(links[k].b.id)).map((path,k)=>({...path,points:path.points.map(p=>({x:bounds.x+6+(p.x-sourceBounds.x)*51/63,y:bounds.y+6+(p.y-sourceBounds.y)*51/63}))}));
 const typedPaths={type:'path-set',value:{...outputs.paths.value,items:projectedPaths}},mask=Uint8Array.from(executeAlgorithmAdapter('paths-to-mask-v2',{paths:typedPaths,bounds:{type:'region-bounds',value:bounds}}).outputs.mask.value.data),bridges=Uint8Array.from(mask,(v,i)=>v&&!land[i]?1:0),air=Uint8Array.from(land,(v,i)=>!v&&!bridges[i]?1:0);
 const passable=Uint8Array.from(land,(v,i)=>v||bridges[i]?1:0),connected=[],seen=new Uint8Array(4096),walk=[rootCenter];seen[rootCenter]=1;for(let k=0;k<walk.length;k++)for(const j of adj(walk[k]))if(passable[j]&&!seen[j]){seen[j]=1;walk.push(j);}connected.push(...walk);const spanX=Math.max(...connected.map(i=>i%64))-Math.min(...connected.map(i=>i%64))+1,spanY=Math.max(...connected.map(i=>i>>6))-Math.min(...connected.map(i=>i>>6))+1,visits=expansion.visits+4096*selected.length;
 if((connected.length<384||spanX<24||spanY<24)&&required.size<sites.length){if(expansion.steps>=63||visits>16777216)fail('Sky custom projection finite growth budget exceeded');const next=ordered.find(p=>!required.has(p.id));return deriveSkyTopology(outputs,bounds,seed,geoFields,{steps:expansion.steps+1,reach:cost.get(next.id)+1e-8,visits});}
 if(connected.length<384||spanX<24||spanY<24)fail('PL14 source cannot support sufficient actual connected island country');
 return {schemaVersion:'t13-source-archipelago-v2',authority:'W01 finite interior derived from actual PL14; not formal G27 fidelity',projectionWork:{passes:expansion.steps+1,cellSiteVisits:visits,limits:{passes:64,cellSiteVisits:16777216}},connectedCarrierCells:connected.length,sites,rootSiteId:root.id,rootCenter,reach,requiredSiteIds:[...required],distantSiteIds:[...distant],bodies,bodyByCell,projectedPaths,land,bridges,air,mask};
}
export function prepareSkyTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan,floor=1}) {
 if(profile?.world==='W06')return prepareSkyWaterwayTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan,floor});
 if(profile?.world==='W05')return prepareSkyLakeTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan,floor});
 if(profile?.world==='W04')return prepareSkyStormTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan,floor});
 if(profile?.world==='W03')return prepareSkyCanopyTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan,floor});
 if(profile?.world==='W02')return prepareSkyTempleTopology(f,{profile,typedSource,seed,expectedTopology,repairableFloorMask,semanticMask,view,plan});
 validateSkyContent(profile);const intent=view.settlementIntent?.value??view.settlementIntent;if(!plan||skyDigest(intent?.anchors)!==skyDigest(plan.settlementIntent?.anchors)||Object.keys(view.primaryNaturalFeatures??{}).length||Object.keys(view.secondaryFeatures??{}).length||Object.keys(view.ecotonePlans??{}).length)fail('Sky custom carrier must have only its authenticated reference anchor and no foreign K1/K2/ecotone');const carrierAnchors=(intent?.anchors??[]).map(a=>(a.y-f.bounds.y)*64+a.x-f.bounds.x),allowedAnchors=new Set(carrierAnchors);if(semanticMask.some((v,i)=>v&&!allowedAnchors.has(i))||expectedTopology.declaredRidgeMask.some(Boolean)||expectedTopology.materializedProtectedRouteMask.some(Boolean))fail('Sky custom authority cannot erase an existing K1/K2/ridge owner');const geoFields=skyPlain(view.fieldSnapshots),t=deriveSkyTopology(typedSource?.executed?.outputs,f.bounds,seed,geoFields),original=skyPlain(expectedTopology),p=palette(f),grass=p.ground('surface-grass'),bridge=p.ground('surface-wood-floor'),air=p.wall('surface-deep-water-as-wall');
 const derivedExpectedTopology={bounds:{...f.bounds},formalLandMask:Uint8Array.from(t.land),materializedProtectedRouteMask:Uint8Array.from(t.bridges),expectedPassableMask:Uint8Array.from(t.land,(v,i)=>v||t.bridges[i]?1:0),declaredRidgeMask:new Uint8Array(4096)};
 for(let i=0;i<4096;i++){paint(f,i,t.bridges[i]?bridge:grass,t.air[i]?air:0);f.protectedRouteMask[i]=t.bridges[i];f.biomeMap[i]=0;repairableFloorMask[i]=t.land[i];}
 f.compatibility={...f.compatibility,skyTopology:{schemaVersion:t.schemaVersion,authority:t.authority,discardedCarrierAnchors:carrierAnchors,originalSemanticMask:Array.from(semanticMask),geoFields,geoFieldsSha256:skyDigest(geoFields),originalGeographyExpectedTopology:original,originalCarrierSha256:skyDigest(original),derived:skyPlain(t),derivedSha256:skyDigest(t)}};return derivedExpectedTopology;
}

export function skyProjection(outputs,bounds,seed,geoFields) {const t=deriveSkyTopology(outputs,bounds,seed,geoFields);return {sites:t.sites,mask:t.mask,distance:distanceField(t.mask),topology:t};}
export function produceSkyContent(f,o) {
 if(o.profile?.world==='W06')return produceSkyWaterways(f,o);
 if(o.profile?.world==='W05')return produceSkyLake(f,o);
 if(o.profile?.world==='W04')return produceSkyStorm(f,o);
 if(o.profile?.world==='W03')return produceSkyCanopy(f,o);
 if(o.profile?.world==='W02')return produceSkyTemple(f,o);
 const {profile,seed:s,floor}=o,w=o.typedSource;validateSkyContent(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||Object.keys(w.binding.scope).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.nodeOrder.join(',')!=='poisson,delaunay,mst,paths,mask')fail('Sky requires bounded actual preserve-raw PL14 execution');
 const raw=skyPlain(validateSkyRaw(w.executed.outputs)),{sites,mask,distance}=skyProjection(raw,f.bounds,s,f.compatibility.skyTopology.geoFields),p=palette(f),grass=p.ground('surface-grass'),shelf=p.ground('surface-gravel'),trail=p.ground('surface-trail'),relay=p.ground('surface-polished-stone'),rock=p.wall('wall-stone'),owners=biomeOwners(f,['wind-shelf','cloud-meadow','stone-landing']),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),edgeDistance=distanceField(Uint8Array.from(o.landMask,x=>!x)),initialRoute=Array.from(f.protectedRouteMask),initialLand=Array.from(o.landMask);
 const initialOpen=Uint8Array.from({length:4096},(_,i)=>open(f,i)),openComponents=components(initialOpen).sort((a,b)=>b.filter(i=>initialRoute[i]).length-a.filter(i=>initialRoute[i]).length||b.length-a.length),main=new Set(openComponents[0]??[]);
 const available=cells.filter(i=>main.has(i));if(available.length<70)fail('G27 lacks a substantial connected island country');
 // The three ecology distributions follow coast exposure and actual Raw trail
 // proximity. Quantiles guarantee substantial Biomes, not optional prop counts.
 const exposed=new Set(available.slice().sort((a,b)=>edgeDistance[a]-edgeDistance[b]||field(a%64,a>>6,s,14)-field(b%64,b>>6,s,14)).slice(0,Math.floor(available.length*.23)));
 const landing=new Set(available.filter(i=>!exposed.has(i)).sort((a,b)=>distance[a]-distance[b]||field(a%64,a>>6,s^431,10)-field(b%64,b>>6,s^431,10)).slice(0,Math.floor(available.length*.24)));
 const paths=[],ecologyCells=[];for(const i of cells){const habitat=exposed.has(i)?'wind-shelf':landing.has(i)?'stone-landing':'cloud-meadow';paint(f,i,mask[i]?trail:habitat==='wind-shelf'?shelf:habitat==='stone-landing'?relay:grass);f.biomeMap[i]=owners[habitat];ecologyCells.push({index:i,habitat});if(mask[i])paths.push(i);}
 // A relay is a genuine stone wind screen with an open lee and side exits.
 // Its centre remains close to an original Poisson site. Wind rotates between
 // Floors: the U screen and its open lee rotate as a real shelter/use change.
 const baseBearing=Math.floor(hash(73,331,s)*4);
 const clearanceScore=center=>{const footprints=[0,1,2].map(turn=>new Set(square(center,3).filter(i=>{const b=(baseBearing+turn)%4,dx=i%64-center%64,dy=(i>>6)-(center>>6),u=b===0?dx:b===1?dy:b===2?-dx:-dy,v=b%2?dx:dy;return !mask[i]&&(u===-3||Math.abs(v)===3&&u<=0);})));return Math.min(...[0,1].map(k=>[...new Set([...footprints[k],...footprints[k+1]])].filter(i=>footprints[k].has(i)!==footprints[k+1].has(i)).length));};
 const opportunities=sites.map((site,n)=>{const candidates=available.filter(i=>Math.hypot(i%64-site.x,(i>>6)-site.y)<=4.5&&square(i,3).every(j=>writable(f,o,j)&&main.has(j))).sort((a,b)=>clearanceScore(b)-clearanceScore(a)||Math.hypot(a%64-site.x,(a>>6)-site.y)-Math.hypot(b%64-site.x,(b>>6)-site.y)||a-b);return candidates.length?{site,n,center:candidates[0],clearance:clearanceScore(candidates[0])}:null;}).filter(Boolean).sort((a,b)=>b.clearance-a.clearance||hash(a.n,118,s)-hash(b.n,118,s));
 if(!opportunities.length)fail('No physical relay precinct fits a genuine PL14 site');
 const selected=[opportunities[0],...opportunities.slice(1).filter(c=>hash(c.n,119,s)<.32)],screens=[],reserved=new Set(),windBearing=(baseBearing+floor-1)%4,windAxis=windBearing%2?'y':'x';
 for(const opportunity of selected){const {center,site,n}=opportunity;if(screens.some(c=>md(c.center,center)<10))continue;const radius=3,area=square(center,radius),walls=[],floorCells=[];
  for(const i of area){if(!writable(f,o,i)||!main.has(i))continue;const dx=i%64-center%64,dy=(i>>6)-(center>>6),u=windBearing===0?dx:windBearing===1?dy:windBearing===2?-dx:-dy,v=windAxis==='x'?dy:dx,windward=u===-radius,wing=Math.abs(v)===radius&&u<=0;
   if((windward||wing)&&i!==center&&!mask[i]){paint(f,i,relay,rock);walls.push(i);}else{paint(f,i,mask[i]?trail:relay);floorCells.push(i);}
   f.biomeMap[i]=owners['stone-landing'];reserved.add(i);
  }
  // Plan the complete U precinct atomically. If a coast-side access would
  // be severed, open the first wall bordering that side. Unlike incremental
  // one-cell blocking this preserves useful multi-cell wind screens.
  for(let pass=0;pass<49;pass++){
   const reachable=distances(f,center),lost=available.filter(i=>open(f,i)&&reachable[i]<0);
   if(!lost.length)break;
   const lostSet=new Set(lost),door=walls.find(i=>adj(i).some(j=>lostSet.has(j))&&adj(i).some(j=>reachable[j]>=0));
   if(door===undefined)fail('Relay wall plan disconnected an island');
   walls.splice(walls.indexOf(door),1);paint(f,door,relay);floorCells.push(door);
  }
  screens.push({siteId:site.id,site,center,windAxis,windBearing,walls,floorCells,required:screens.length===0});
 }
 const primary=screens[0];if(!primary||primary.walls.length<3)fail('Required relay has no physical stone screen');
 const target=primary.center,d=distances(f,target),spawn=available.filter(i=>d[i]>=25&&adj(i).every(j=>open(f,j))&&!reserved.has(i)).sort((a,b)=>d[b]-d[a]||hash(a,193,s)-hash(b,193,s))[0];if(spawn===undefined)fail('Relay has no distant real entry');
 const fern=p.decor('clover-patch'),pebble=p.decor('pebble-cluster'),shrubs=[];
 const binding=normalizeBinding('object',{asset:'core:obstacle-broadleaf-tree',collision:'blocking'});let shrub=f.objectBindings.findIndex((v,i)=>i&&skyDigest(v)===skyDigest(binding));if(shrub<0){if(!f.objectBindings.length)f.objectBindings.push(null);shrub=f.objectBindings.length;f.objectBindings.push(binding);}
 for(const i of available){if(!open(f,i)||reserved.has(i)||md(i,spawn)<3||distance[i]<=1)continue;const wet=field(i%64,i>>6,s^943,11),chance=hash(i,194,s);if(!exposed.has(i)&&wet>.46&&chance<(.018+.014*(floor-1))&&canBlock(f,i)){f.objectMap[i]=shrub;f.objectCollisionMask[i]=1;shrubs.push(i);}else if(chance>.94)f.decorationMap[i]=exposed.has(i)?pebble:fern;}
 // Required derived land components join the actual source crossing decks.
 // All required Poisson nuclei are independently checked below.
 const islands=components(o.landMask),requiredIslands=islands.filter(c=>c.some(i=>adj(i).some(j=>initialRoute[j]))).map(c=>{const walk=c.filter(i=>open(f,i));return {landCells:c,representative:walk.sort((a,b)=>edgeDistance[b]-edgeDistance[a]||a-b)[0]};});
 const fromSpawn=distances(f,spawn);if(requiredIslands.some(c=>c.representative===undefined||fromSpawn[c.representative]<0))fail('A required source-derived island became disconnected');
 const rawSource={pipelineId:'PL14',delaunayVersion:raw.delaunay.value.algorithmVersion,bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:skyPlain(w.executed.trace),work:skyPlain(w.executed.budget.usage),limits:skyPlain(w.executed.budget.limits),outputsHash:skyDigest(raw)};
 const sourceProjection={sites,paths,screens,shrubs,ecologyCells,initialLand,initialRoute,requiredIslands,windAxis};
 f.compatibility={...f.compatibility,skyContent:{schemaVersion:profile.schemaVersion,world:'W01',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{'wind-relay':target},terrainSeal:terrainFingerprint(f),sourceSha256:skyDigest(profile.source),rawSource,rawOutputs:raw,sourceProjection,sourceProjectionHash:skyDigest(sourceProjection),semantics:'G27 custom: actual PL14 subtree sites/paths own irregular required islands and branch bridges; excluded adjacent sites can form distant views. Source air remains blocked; rotating windbreak precincts and exposure ecology follow these new islands.'}};
 for(const i of [spawn,target])f.decorationMap[i]=0;return f.compatibility.skyContent;
}
export function verifySkyContent(f,profile,goal,landmarks) {
 if(profile?.world==='W06')return verifySkyWaterways(f,profile,goal,landmarks);
 if(profile?.world==='W05')return verifySkyLake(f,profile,goal,landmarks);
 if(profile?.world==='W04')return verifySkyStorm(f,profile,goal,landmarks);
 if(profile?.world==='W03')return verifySkyCanopy(f,profile,goal,landmarks);
 if(profile?.world==='W02')return verifySkyTemple(f,profile,goal,landmarks);
 validateSkyContent(profile);const r=f.compatibility?.skyContent,sc=r?.sourceProjection;if(!r||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==skyDigest(profile.source)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('Sky content terrain/source/objective seal differs');
 if(!sc||skyDigest(sc)!==r.sourceProjectionHash||skyDigest(r.rawOutputs)!==r.rawSource.outputsHash||r.rawSource.nodeOrder.join(',')!=='poisson,delaunay,mst,paths,mask')fail('Sky genuine Raw/projection witness changed');
 const projected=skyProjection(r.rawOutputs,f.bounds,r.seed,f.compatibility.skyTopology?.geoFields);if(skyDigest(projected.sites)!==skyDigest(sc.sites))fail('Sky Poisson sites detached');
 if(![1,2,3].includes(r.floor)||r.chapter!==profile.chapters[r.floor-1])fail('Sky Floor chapter differs');
 const expectedBearing=(Math.floor(hash(73,331,r.seed)*4)+r.floor-1)%4;
 const topology=projected.topology,stored=f.compatibility.skyTopology;if(!stored||skyDigest(stored.geoFields)!==stored.geoFieldsSha256||skyDigest(stored.originalGeographyExpectedTopology)!==stored.originalCarrierSha256||stored.derivedSha256!==skyDigest(topology)||skyDigest(stored.derived)!==stored.derivedSha256||skyDigest(sc.initialLand)!==skyDigest(Array.from(topology.land))||skyDigest(sc.initialRoute)!==skyDigest(Array.from(topology.bridges)))fail('Sky custom source topology authority differs');
 const d=distances(f,r.spawnIndex);for(const body of topology.bodies)if(body.required&&d[body.center]<0)fail('Required actual PL14 island nucleus became unreachable');if(components(topology.land).length<3)fail('Sky island bodies collapsed into one landmass');for(const island of sc.requiredIslands)if(d[island.representative]<0||!island.landCells.some(i=>adj(i).some(j=>sc.initialRoute[j]))||island.landCells.some(i=>!sc.initialLand[i]))fail('Required island connection was lost');
 let air=0;for(let i=0;i<4096;i++){if(sc.initialRoute[i]&&(!f.protectedRouteMask[i]||!open(f,i)))fail('Source crossing deck changed');if(!sc.initialLand[i]&&!sc.initialRoute[i]){air++;if(open(f,i))fail('Unowned sky is walkable');}}
 for(const i of sc.paths)if(!projected.mask[i]||!sc.initialLand[i]||!open(f,i)||material(f,i)!=='surface-trail')fail('Raw PL14 island trail disappeared');
 for(const screen of sc.screens){const area=square(screen.center,3),claimed=[...screen.walls,...screen.floorCells];if(screen.windBearing!==expectedBearing||claimed.length!==49||new Set(claimed).size!==49||area.some(i=>!claimed.includes(i))||screen.walls.some(i=>{const dx=i%64-screen.center%64,dy=(i>>6)-(screen.center>>6),b=screen.windBearing,u=b===0?dx:b===1?dy:b===2?-dx:-dy,v=b%2?dx:dy;return projected.mask[i]||!(u===-3||Math.abs(v)===3&&u<=0);}))fail('Sky wind screen geometry/lee/Floor differs');if(!projected.sites.some(p=>p.id===screen.siteId&&Math.hypot(p.x-screen.center%64,p.y-(screen.center>>6))<=4.5)||screen.walls.some(i=>!f.wallMask[i]||material(f,i)!=='wall-stone')||screen.floorCells.some(i=>!open(f,i)||!['surface-trail','surface-polished-stone'].includes(material(f,i))))fail('Physical source-relative wind screen changed');}
 for(const i of sc.shrubs)if(!f.objectCollisionMask[i]||f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-broadleaf-tree')fail('Sky physical shrub changed');
 const primary=sc.screens.find(x=>x.required),index=r.landmarkIndices['wind-relay'],record=landmarks?.landmarks?.find(x=>x.id==='wind-relay');if(!primary||index!==primary.center||primary.walls.length<3||primary.floorCells.length<10||!open(f,index)||d[index]<25||f.objectBindings[f.objectMap[index]]?.asset!==profile.landmarkAsset||!record?.reachable)fail('Required relay has lost its physical context');
 const counts=new Map();for(let i=0;i<4096;i++)if(d[i]>=0)counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);const total=[...counts.values()].reduce((a,b)=>a+b,0);if(counts.size<3||[...counts.values()].some(n=>n/total<.03))fail('Three substantial connected sky Biomes missing');
 return {status:'POSTWRITE_VERIFIED',authority:{mode:'custom',presetId:'G27',originalCarrierSha256:stored.originalCarrierSha256,derivedSha256:stored.derivedSha256,geoFieldsSha256:stored.geoFieldsSha256,fidelityScope:'Common Geography fidelity describes original carrier; final topology below is PL14/G27-Field-derived custom authority.'},requiredNucleusCount:topology.requiredSiteIds.length,distantOpportunityCount:topology.distantSiteIds.length,projectionWork:topology.projectionWork,world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/total])),places:[{id:'wind-relay',index,distance:d[index],asset:profile.landmarkAsset,walls:primary.walls.length,terraceCells:primary.floorCells.length}],requiredIslandCount:sc.requiredIslands.length,derivedLandComponentCount:components(sc.initialLand).length,unwalkableAirCells:air,sourceTrailCells:sc.paths.length,screenCount:sc.screens.length,screenWallCells:sc.screens.reduce((a,b)=>a+b.walls.length,0),shrubs:sc.shrubs.length,rawSource:r.rawSource,sourceProjectionHash:r.sourceProjectionHash,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA};
}
