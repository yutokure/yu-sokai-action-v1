// T22 W04: solid weighted power cells; walk their shared outer grain boundaries.
// Original PL43 and site reconstruction execute at authoring time, not Gameplay.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {hash,field,palette,writable,open,paint,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {GRAIN_SOURCE_SHA256,GRAIN_LIBRARY} from './mme-grain-library.generated.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap(),READONLY=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap'];
// Trusted generated data is frozen before caching its digest; no MOD can write it.
const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))if(x&&typeof x==='object')freeze(x);Object.freeze(v);}return v;};
freeze(GRAIN_LIBRARY);const GRAIN_POOL_SHA256=digest(GRAIN_LIBRARY.templates);
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const fail=m=>{const e=Error('T22 grain boundaries: '+m);e.code='E_MICROSCOPIC_CONTENT';throw e;};
export const grainAdjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
export function grainCanBlock(f,i,{localFastPath=true}={}){
 const ns=grainAdjacent(i).filter(j=>open(f,j));if(ns.length<2)return false;
 // A local path is a sufficient global path, never a heuristic acceptance.
 // Any unresolved neighbourhood falls back to the original full-domain BFS.
 if(localFastPath)for(const radius of[1,2]){
  const x=i%64,y=i>>6,loX=Math.max(0,x-radius),hiX=Math.min(63,x+radius),loY=Math.max(0,y-radius),hiY=Math.min(63,y+radius),width=hiX-loX+1,seen=new Uint8Array(width*(hiY-loY+1)),slot=j=>((j>>6)-loY)*width+j%64-loX,q=[ns[0]];seen[slot(ns[0])]=1;
  for(let h=0;h<q.length;h++)for(const j of grainAdjacent(q[h]))if(j!==i&&j%64>=loX&&j%64<=hiX&&(j>>6)>=loY&&(j>>6)<=hiY&&!seen[slot(j)]&&open(f,j)){seen[slot(j)]=1;q.push(j);}
  if(ns.every(j=>seen[slot(j)]))return true;
 }
 const q=[ns[0]],seen=new Uint8Array(4096);seen[ns[0]]=1;for(let h=0;h<q.length;h++)for(const j of grainAdjacent(q[h]))if(j!==i&&!seen[j]&&open(f,j)){seen[j]=1;q.push(j);}return ns.every(j=>seen[j]);
}
function binding(f,kind,material,tint){const v=normalizeBinding(kind,material.startsWith('core:')?{asset:material,appearance:{tint}}:{materialSet:'yu-standard-tiles:standard-materials',material,appearance:{tint}}),a=f[`${kind}Bindings`];if(!a.length)a.push(null);let i=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(i<0){if(a.length>=256)fail('binding budget');i=a.length;a.push(v);}return i;}
export function validateGrainContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t22-microscopic-content-v1'||p.world!=='W04'||p.geographyPreset!=='G34'||id&&id!=='mme-22-04')fail('implemented World04/G34 required');
 if(p.chapters?.length!==3||p.chapters.some(v=>typeof v!=='string'||!v||v.length>80))fail('three physical Floor distributions required');
 if(p.destinationLandmarkId!=='triple-junction-prism'||p.landmarkAsset!=='core:obstacle-prism-pillar'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa||p.places[0].nameJa.length>80)fail('physical triple-junction prism required');
 const s=p.source;if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL43'||s.file!=='authoring/mme/content/sources/t22-grain-pl43.v1.json'||s.fileSha256!==GRAIN_SOURCE_SHA256||s.poolId!=='t22-grain-pl43-sixteen-v1'||s.poolSha256!==GRAIN_POOL_SHA256||s.projectionRevision!=='pl43-outer-grain-boundaries-v3')fail('genuine sealed PL43 source required');return p;
}
export function grainProjection(t,transform){
 const labels=new Uint32Array(4096);for(let y=0;y<64;y++)for(let x=0;x<64;x++){let u=transform.flipX?63-x:x,v=transform.flipY?63-y:y;if(transform.transpose)[u,v]=[v,u];labels[y*64+x]=t.raw.value.data[v*64+u];}
 const seam=new Uint8Array(4096),junctions=[];for(let i=0;i<4096;i++){seam[i]=Number(grainAdjacent(i).some(j=>labels[j]!==labels[i]));const x=i%64,y=i>>6;if(x<63&&y<63&&new Set([labels[i],labels[i+1],labels[i+64],labels[i+65]]).size>=3)junctions.push(i);}
 const distance=new Int16Array(4096).fill(-1),q=[];for(let i=0;i<4096;i++)if(seam[i]){distance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of grainAdjacent(q[h]))if(distance[j]<0){distance[j]=distance[q[h]]+1;q.push(j);}
 return{labels,seam,distance,junctions};
}
const GRAIN_MATERIALS=new Set(['core:wall-crystal-lattice','core:wall-prism-wall','core:wall-polygon-wall','core:wall-hex-column-wall']);
const solidGrain=(f,i)=>!!(f.wallMask[i]&&!f.floorMask[i]&&GRAIN_MATERIALS.has(f.wallBindings[f.wallMaterialMap[i]]?.asset));
export function grainFacets(labels,t,owned){
 const map=new Map(),sites=new Map(t.sites.map(s=>[s.label,s]));for(let i=0;i<4096;i++){const label=labels[i],a=map.get(label)??{label,n:0,x:0,y:0,xx:0,yy:0,xy:0};const x=i%64,y=i>>6;a.n++;a.x+=x;a.y+=y;a.xx+=x*x;a.yy+=y*y;a.xy+=x*y;map.set(label,a);}
 const facets=[...map.values()].map(a=>{const x=a.x/a.n,y=a.y/a.n,angle=.5*Math.atan2(2*(a.xy/a.n-x*y),a.xx/a.n-x*x-(a.yy/a.n-y*y)),site=sites.get(a.label);if(!site)fail('original weighted site missing');return{label:a.label,cells:a.n,centroid:{x,y},angle,bin:Math.min(2,Math.floor((angle+Math.PI/2)/Math.PI*3)),weight:site.weight};});
 const used=new Set(owned.map(i=>labels[i])),weights=facets.filter(a=>used.has(a.label)).map(a=>a.weight).sort((a,b)=>a-b),weightThreshold=weights[Math.floor(weights.length*.6)],wideLabels=facets.filter(a=>used.has(a.label)&&a.weight>=weightThreshold).map(a=>a.label);return{facets,weightThreshold,wideLabels};
}
export function nearbyGrainCounts(f,labels,i,owned,radius=4){const near=new Map(),x=i%64,y=i>>6;for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(Math.abs(dx)+Math.abs(dy)>radius||x+dx<0||x+dx>=64||y+dy<0||y+dy>=64)continue;const j=(y+dy)*64+x+dx;if(owned.has(j)&&solidGrain(f,j))near.set(labels[j],(near.get(labels[j])??0)+1);}return[...near].sort((a,b)=>a[0]-b[0]);}
export function nearbyGrainLabels(f,labels,i,owned){return nearbyGrainCounts(f,labels,i,owned).map(a=>a[0]);}
export function grainSourceContact(f,labels,i,owned,junctions){
 const near=nearbyGrainCounts(f,labels,i,owned,5).filter(a=>a[1]>=2),at=junctions.map(j=>({j,d:Math.abs(j%64-i%64)+Math.abs((j>>6)-(i>>6))})).filter(a=>a.d<=3).sort((a,b)=>a.d-b.d||a.j-b.j);
 for(const{j,d}of at){const rawLabels=new Set([labels[j],labels[j+1],labels[j+64],labels[j+65]]),actual=near.filter(a=>rawLabels.has(a[0]));if(actual.length>=3)return{sourceJunction:j,sourceDistance:d,sourceGrainLabels:[...rawLabels].sort((a,b)=>a-b),actualGrainLabels:actual.map(a=>a[0]),actualGrainCellCounts:actual};}return null;
}
// Read actual solid interiors and gaps. A flat floorplate, coloured labels,
// disconnected pillar scatter or thick single rectangle cannot satisfy it.
export function measureGrainBoundaries(f,labels,sourceDistance,owned){
 const ownedSet=new Set(owned),solid=i=>ownedSet.has(i)&&solidGrain(f,i),seen=new Uint8Array(4096),components=[];
 for(const i of owned)if(!seen[i]&&solid(i)){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of grainAdjacent(q[h]))if(!seen[j]&&solid(j)&&labels[j]===labels[i]){seen[j]=1;q.push(j);}if(q.length>=12)components.push({label:labels[i],cells:q.length});}
 let interior=0,blockedInterior=0,seamFloor=0,sourceSeam=0,twoGrainGap=0;const tripleCells=[];
 for(const i of owned){sourceSeam+=Number(sourceDistance[i]===0);if(sourceDistance[i]>=2){interior++;blockedInterior+=Number(solid(i));}if(!open(f,i))continue;seamFloor+=Number(sourceDistance[i]===0);const near=nearbyGrainLabels(f,labels,i,ownedSet);if(near.length>=2)twoGrainGap++;if(near.length>=3)tripleCells.push(i);}
 const sorted=components.map(c=>c.cells).sort((a,b)=>a-b),coverage=interior?blockedInterior/interior:0;
 const solidGrains=new Set(components.map(c=>c.label)).size;
 return{solidGrains,solidComponents:components.length,components,grainAreaRange:sorted.length?[sorted[0],sorted.at(-1)]:[],interiorCells:interior,blockedInteriorCells:blockedInterior,interiorSolidShare:coverage,sourceSeamCells:sourceSeam,seamOpenShare:sourceSeam?seamFloor/sourceSeam:0,seamFloorCells:seamFloor,twoGrainGapCells:twoGrainGap,tripleCells,triplePointFloorCells:tripleCells.length,physical:solidGrains>=3&&blockedInterior>=180&&coverage>=.45&&sourceSeam>0&&seamFloor/sourceSeam>=.9&&seamFloor>=80&&twoGrainGap>=80&&tripleCells.length>=1};
}
export function produceGrainBoundaries(f,o){
 const{profile,seed:s,floor}=o;validateGrainContent(profile);if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.typedSource)fail('finite formalG34/build-time source required');
 const carrier=JSON.parse(JSON.stringify(o.plan?.settlementIntent));if(!carrier?.anchors?.some(a=>a.id==='entrance')||!carrier.anchors.some(a=>a.id==='core')||!f.protectedRouteMask.some(Boolean))fail('genuine formal G34 districts/roads missing');
 const originalDistrict=Array.from(f.biomeMap);
 const sourceIndex=Math.floor(hash(220401,220403,s)*16),t=GRAIN_LIBRARY.templates[sourceIndex],transform={flipX:hash(220405,0,s)>.5,flipY:hash(220407,0,s)>.5,transpose:hash(220409,0,s)>.5},mapped=grainProjection(t,transform),{labels,seam,distance,junctions}=mapped;
 const owned=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&open(f,i)),allowed=new Set(owned),readonly=Array.from({length:4096},(_,i)=>allowed.has(i)?null:[i,...READONLY.map(k=>f[k][i])]).filter(Boolean),moisture=i=>field(f.bounds.x+i%64,f.bounds.y+(i>>6),s^220411,13)+(originalDistrict[i]%3)*.035;
 const etchedBays=[];for(const i of junctions)if(allowed.has(i)&&moisture(i)>.42&&hash(labels[i],220413,s)<.1)etchedBays.push({index:i,radius:1.6+hash(labels[i],220415,s)*1.6});
 const facetData=grainFacets(labels,t,owned),facetByLabel=new Map(facetData.facets.map(a=>[a.label,a])),wideLabels=new Set(facetData.wideLabels),facetMaterials=['core:wall-crystal-lattice','core:wall-prism-wall','core:wall-polygon-wall'],crystals=facetMaterials.map((m,i)=>binding(f,'wall',m,['#8fa7d4','#a89fc5','#8ab1b9'][i])),inclusionMaterial=binding(f,'wall','core:wall-hex-column-wall','#c0a879'),dry=binding(f,'floor','surface-polished-stone','#293c67'),film=binding(f,'floor','surface-ice','#598294'),junction=binding(f,'floor','surface-sand','#8b718c');
 const radius=floor===2?1:0,bodyCells=[],connectivityGaps=[];
 const candidates=owned.filter(i=>distance[i]>(floor===3&&wideLabels.has(labels[i])?1:radius)&&!(floor===3&&etchedBays.some(b=>Math.hypot(i%64-b.index%64,(i>>6)-(b.index>>6))<=b.radius))).sort((a,b)=>distance[b]-distance[a]||a-b);
 for(const i of candidates){if(grainAdjacent(i).some(j=>f.protectedRouteMask[j])||!grainCanBlock(f,i)){connectivityGaps.push(i);continue;}paint(f,i,dry,crystals[facetByLabel.get(labels[i]).bin]);bodyCells.push(i);}
 const physical=measureGrainBoundaries(f,labels,distance,owned);if(!physical.physical)fail('actual solid grains/shared boundaries absent '+JSON.stringify(physical));
 const junctionDistance=new Int16Array(4096).fill(99);for(const i of owned)for(const j of junctions)junctionDistance[i]=Math.min(junctionDistance[i],Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6)));
 const walkable=owned.filter(i=>open(f,i)),wetCut=walkable.map(moisture).sort((a,b)=>a-b)[Math.floor(walkable.length*.5)],inclusions=[];
 for(const facet of facetData.facets)if(facet.cells>=48&&facet.weight>=facetData.weightThreshold&&hash(facet.label,220421,s)<.08){const eligible=bodyCells.filter(i=>labels[i]===facet.label&&distance[i]<=2&&moisture(i)>wetCut&&grainAdjacent(i).some(j=>open(f,j))).sort((a,b)=>moisture(b)-moisture(a)||a-b);if(eligible.length){const i=eligible[0];f.wallMaterialMap[i]=inclusionMaterial;inclusions.push({index:i,label:facet.label,weight:facet.weight,facetBin:facet.bin});}}
 const owners=biomeOwners(f,['dry-grain-contact','hydrated-grain-film','triple-junction']),finalBiome=[];
 for(const i of owned){const habitat=junctionDistance[i]<=2?'triple-junction':moisture(i)>wetCut?'hydrated-grain-film':'dry-grain-contact';f.biomeMap[i]=owners[habitat];finalBiome.push([i,owners[habitat]]);if(open(f,i))paint(f,i,habitat==='triple-junction'?junction:habitat==='hydrated-grain-film'?film:dry);}
 const p=palette(f),shard=p.decor('prism-shard'),dust=p.decor('small-crystal');for(const i of walkable)if(hash(i,220417,s)<(junctionDistance[i]<=2?.025:.006))f.decorationMap[i]=junctionDistance[i]<=2?shard:dust;
 const safe=walkable.filter(i=>grainAdjacent(i).length===4&&grainAdjacent(i).every(j=>open(f,j))),contacts=new Map(safe.filter(i=>junctionDistance[i]<=3).map(i=>[i,grainSourceContact(f,labels,i,allowed,junctions)]).filter(a=>a[1])),focus=[...contacts.keys()];let journey=null,best=-1;
 for(const destinationIndex of focus){const d=distances(f,destinationIndex),spawnIndex=safe.reduce((a,b)=>d[b]>d[a]?b:a,destinationIndex);if(d[spawnIndex]>=44&&d[spawnIndex]>best){best=d[spawnIndex];journey={spawnIndex,destinationIndex};}if(best>=72)break;}if(!journey)fail('real shared triple-point has no distant safe approach');
 for(const i of[journey.spawnIndex,journey.destinationIndex,...grainAdjacent(journey.destinationIndex)])f.decorationMap[i]=0;
 const requiredContact=contacts.get(journey.destinationIndex);if(!requiredContact)fail('prism source and actual three-grain contact absent');
 const rawSource={pipelineId:'PL43',execution:'build-time',runtimeExecution:false,templateId:t.id,sourceSeed:t.sourceSeed,rawHash:t.rawHash,interpretationHash:t.interpretationHash,weightedSitesSha256:digest(t.sites),reconstructedLabelCells:t.reconstructedLabelCells,nodeOrder:t.nodeOrder,trace:t.trace,work:t.budget,librarySha256:GRAIN_LIBRARY.librarySha256};
 const projection={revision:profile.source.projectionRevision,carrier,originalDistrict,sourceIndex,transform,labels:Array.from(labels),distance:Array.from(distance),junctions,facetData,inclusions,requiredContact,etchedBays,floorEtchedBays:floor===3?etchedBays.length:0,radius,bodyCells,connectivityGaps,owned,readonly,wetCut,finalBiome,physical,semantics:'Original power-distance interiors become solid grains; shared label-equality seams and real source triple points remain outer walking space. Width/conditional etching vary by Floor; no prescribed objective route is carved.'};
 const r={schemaVersion:profile.schemaVersion,world:'W04',seed:s,floor,chapter:profile.chapters[floor-1],...journey,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:journey.destinationIndex},sourceSha256:digest(profile.source),rawSource,projection,projectionSha256:digest(projection),terrainSeal:terrainFingerprint(f)};f.compatibility={...f.compatibility,microscopicContent:r};parents.set(f,{profile:digest(profile),projection:r.projectionSha256,raw:digest(rawSource),seed:s,floor});return r;
}
export function verifyGrainBoundaries(f,p,g,l){
 const r=f.compatibility?.microscopicContent,a=parents.get(f);if(!a||r?.world!=='W04'||r.seed!==a.seed||r.floor!==a.floor||digest(p)!==a.profile||r.sourceSha256!==digest(p.source)||digest(r.projection)!==a.projection||r.projectionSha256!==a.projection||digest(r.rawSource)!==a.raw||r.terrainSeal!==terrainFingerprint(f))fail('genuine producer/source/final terrain witness changed');
 const t=GRAIN_LIBRARY.templates[r.projection.sourceIndex],rebuilt=grainProjection(t,r.projection.transform);if(digest(grainFacets(rebuilt.labels,t,r.projection.owned))!==digest(r.projection.facetData))fail('facets detached from source grain principal axes/weights');
 if(digest(Array.from(rebuilt.labels))!==digest(r.projection.labels)||digest(Array.from(rebuilt.distance))!==digest(r.projection.distance)||digest(rebuilt.junctions)!==digest(r.projection.junctions)||t.rawHash!==r.rawSource.rawHash||digest(t.sites)!==r.rawSource.weightedSitesSha256)fail('physical partition detached from original weighted field');
 if(g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual Goal detached from grain-boundary journey');
 const proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);if(!proof?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('actual triple-junction prism absent');
 for(const row of r.projection.readonly)if(READONLY.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G34 land/water/road carrier changed');for(const[i,owner]of r.projection.finalBiome)if(f.biomeMap[i]!==owner)fail('source/relative-moisture habitat changed');for(const i of r.projection.bodyCells)if(!f.wallMask[i]||f.floorMask[i]||!GRAIN_MATERIALS.has(f.wallBindings[f.wallMaterialMap[i]]?.asset)||rebuilt.distance[i]<=(r.floor===3&&r.projection.facetData.wideLabels.includes(rebuilt.labels[i])?1:r.projection.radius))fail('solid original grain erased');
 const contact=r.projection.requiredContact,actualContact=grainSourceContact(f,rebuilt.labels,r.destinationIndex,new Set(r.projection.owned),rebuilt.junctions);if(!actualContact||digest(actualContact)!==digest(contact))fail('required prism detached from actual three source grains');
 for(const i of r.projection.bodyCells){const inclusion=r.projection.inclusions.find(a=>a.index===i),facet=r.projection.facetData.facets.find(a=>a.label===rebuilt.labels[i]),expected=inclusion?'core:wall-hex-column-wall':['core:wall-crystal-lattice','core:wall-prism-wall','core:wall-polygon-wall'][facet.bin];if(f.wallBindings[f.wallMaterialMap[i]]?.asset!==expected)fail('source grain facet/inclusion material changed');}
 const physical=measureGrainBoundaries(f,rebuilt.labels,rebuilt.distance,r.projection.owned),d=distances(f,r.spawnIndex),counts=new Map();let reachable=0;for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0){reachable++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);}
 if(!physical.physical||g.playerBfs4Distance<40||[...counts.values()].filter(n=>n/reachable>=.03).length<3)fail('solid grains/shared walking gaps/three significant habitats absent '+JSON.stringify({physical,distance:g.playerBfs4Distance,counts:[...counts]}));
 return{status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,physicalGrains:physical,sourceJunctionCells:r.projection.junctions.length,requiredContact:contact,facetBins:[...new Set(r.projection.facetData.facets.map(a=>a.bin))],inclusions:r.projection.inclusions.length,bodyCells:r.projection.bodyCells.length,etchedBays:r.projection.floorEtchedBays,optionalEtchOpportunities:r.projection.etchedBays.length,connectivityGaps:r.projection.connectivityGaps.length,readonlyCarrierCells:r.projection.readonly.length,finalBiomeProjectionCells:r.projection.finalBiome.length,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/reachable])),biomeCount:counts.size,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,reachable:true,distance:g.playerBfs4Distance}],biologicalSimulation:false};
}
