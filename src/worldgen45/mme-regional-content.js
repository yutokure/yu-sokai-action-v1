import {validateEarthenContent, produceEarthenContent, verifyEarthenContent} from './mme-regional-earthen.js';
import { validateAtollContent, produceAtollContent, verifyAtollContent } from './mme-regional-atoll.js';
import { validateGardenContent, produceGardenContent, verifyGardenContent } from './mme-regional-gardens.js';
import { validateTerraceContent, produceTerraceContent, verifyTerraceContent } from './mme-regional-terraces.js';
import { validateHarborContent, produceHarborContent, verifyHarborContent } from './mme-regional-harbor.js';
// T06 opt-in settlement producer. G14 owns its delta and protected water/route
// cells. PL14 owns the sampled sites and MST; this writer projects only onto
// unreserved formal land. No shared RNG, route template or post-hoc seed search.
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, distances, biomeOwners, terrainFingerprint } from './mme-nature-fields.js';
const regionalParents = new WeakMap();
const fail = message => { const e = Error(message); e.code = 'E_REGIONAL_CONTENT'; throw e; };
export const regionalPlain = v => ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(regionalPlain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k,a]) => [k,regionalPlain(a)])) : v;
export const regionalDigest = v => mmeSha256Hex(canonicalMMESerialize(regionalPlain(v)));
const adjacent = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const square = (i,r) => { const out=[];for(let y=(i>>6)-r;y<=(i>>6)+r;y++)for(let x=i%64-r;x<=i%64+r;x++)if(x>=0&&x<64&&y>=0&&y<64)out.push(y*64+x);return out; };
const material = (f,i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : f.floorBindings[f.floorMaterialMap[i]]?.material;
const water = (f,i) => !!f.wallMask[i] && material(f,i)==='surface-deep-water-as-wall';
function canBlock(f,i) { const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(square(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j)); }
export function validateRegionalContent(p,id='mme-06-01') {
 if(p?.world==='W06')return validateEarthenContent(p,id);
 if(p?.world==='W02')return validateGardenContent(p,id);
 if(p?.world==='W03')return validateTerraceContent(p,id);
 if(p?.world==='W05')return validateAtollContent(p,id);
 if(p?.world==='W04')return validateHarborContent(p,id);
 const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||!exact(p.source,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||p.places?.some(v=>!exact(v,['id','nameJa','asset'])))fail('Regional content has unknown or missing fields');
 if(!p||p.schemaVersion!=='t06-regional-content-v1'||p.world!=='W01'||id!=='mme-06-01'||p.chapters?.length!==3||p.chapters.some(v=>typeof v!=='string'||!v.trim())||p.destinationLandmarkId!=='shared-water-court'||p.landmarkAsset!=='core:obstacle-well'||p.places?.length!==1||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.source?.pipelineId!=='PL14'||p.source.bindingId!=='w01-court-network'||p.source.resourceRef!=='mega-mega-expansion-t06:pl14-waterside-streets'||p.source.projectionRevision!=='pl14-water-courts-v2')fail('Invalid T06 W01 regional content identity');
 return p;
}
export function validateRegionalRaw(outputs) {
 if(!outputs||Object.keys(outputs).sort().join(',')!=='delaunay,mask,paths,points,tree'||outputs.points?.type!=='point-set'||outputs.delaunay?.type!=='graph'||outputs.tree?.type!=='graph'||outputs.paths?.type!=='path-set'||outputs.mask?.type!=='binary-mask'||outputs.mask.value.data.length!==4096)fail('PL14 typed endpoints missing');
 const n=outputs.points.value.items.length,del=outputs.delaunay.value,tree=outputs.tree.value,paths=outputs.paths.value.items;
 if(n<2||n>64||tree.edges.length!==n-1||paths.length!==n-1||del.algorithm!=='delaunay'||tree.algorithm!=='minimum-spanning-tree'||outputs.points.value.algorithm!=='poisson-disk'||regionalDigest(tree.points)!==regionalDigest(del.points))fail('PL14 genuine site/tree identity differs');
 const parent=Array.from({length:n},(_,i)=>i),find=i=>parent[i]===i?i:parent[i]=find(parent[i]),edges=new Set(del.edges.map(e=>`${e.from}:${e.to}`));
 for(let k=0;k<tree.edges.length;k++){const e=tree.edges[k],a=find(e.from),b=find(e.to);if(a===b||!edges.has(`${e.from}:${e.to}`)||regionalDigest(paths[k].points)!==regionalDigest([tree.points[e.from],tree.points[e.to]]))fail('PL14 MST/path is not a connected Delaunay subset');parent[a]=b;}
 return outputs;
}
export function regionalProjection(outputs) {
 validateRegionalRaw(outputs);const bounds=outputs.mask.value.bounds,sites=outputs.points.value.items.map(p=>({id:p.id,x:p.x-bounds.x,y:p.y-bounds.y})),mask=Uint8Array.from(outputs.mask.value.data),distance=new Int16Array(4096).fill(127),q=[];
 for(let i=0;i<4096;i++)if(mask[i]){distance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(distance[j]>distance[q[h]]+1){distance[j]=distance[q[h]]+1;q.push(j);}
 return {sites,mask,distance};
}
// Read original K1 river/coast arrays in their own world-coordinate frame.
// Semantic river beds may be walkable in the current Host; we never turn them
// into barriers. New blocked feeder water reaches their unchanged edge.
function formalWaterCells(view,bounds) {
 const out=new Set();for(const typed of Object.values(view?.primaryNaturalFeatures??{})){const p=typed.value??typed;for(const key of ['riverMask','coastMask']){const v=p[key]?.value??p[key],b=v?.bounds??p.bounds??view.bounds??bounds,a=v?.data??v;if(!a||typeof a.length!=='number'||a.length!==b.width*b.height)continue;for(let j=0;j<a.length;j++)if(a[j]){const x=b.x+j%b.width-bounds.x,y=b.y+Math.floor(j/b.width)-bounds.y;if(x>=0&&x<64&&y>=0&&y<64)out.add(y*64+x);}}}return [...out].sort((a,b)=>a-b);
}
function feederPath(f,o,starts,sourceSet,avoid,max=24) {
 const parent=new Int32Array(4096).fill(-2),d=new Int16Array(4096),q=[];for(const i of starts){parent[i]=-1;q.push(i);}for(let h=0;h<q.length;h++){const i=q[h];if(adjacent(i).some(j=>sourceSet.has(j))){const path=[];for(let j=i;j>=0;j=parent[j])path.push(j);return path.reverse();}if(d[i]>=max)continue;for(const j of adjacent(i))if(parent[j]===-2&&!avoid.has(j)&&writable(f,o,j)&&open(f,j)){parent[j]=i;d[j]=d[i]+1;q.push(j);}}return null;
}
export function produceRegionalContent(f,o) {
 if(o.profile.world==='W06')return produceEarthenContent(f,o);
 if(o.profile.world==='W02')return produceGardenContent(f,o);
 if(o.profile.world==='W03')return produceTerraceContent(f,o);
 if(o.profile.world==='W05')return produceAtollContent(f,o);
 if(o.profile.world==='W04')return produceHarborContent(f,o);
 const {profile,seed:s,floor}=o,w=o.typedSource;validateRegionalContent(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.executed?.nodeOrder.join(',')!=='poisson,delaunay,mst,paths,mask')fail('Bounded genuine PL14 witness missing');
 const raw=regionalPlain(validateRegionalRaw(w.executed.outputs)),projection=regionalProjection(raw),{sites,mask,distance}=projection,work=w.executed.budget.usage,limits=w.executed.budget.limits;
 if(work.nodes!==5||Object.keys(work).some(k=>work[k]>limits[k]))fail('Actual PL14 work exceeds its v2 budget');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),p=palette(f),stone=p.ground('surface-cobblestone'),court=p.ground('surface-polished-stone'),earth=p.ground('surface-dirt'),grass=p.ground('surface-grass'),wood=p.ground('surface-wood-floor'),masonry=p.wall('surface-brick-as-wall'),canal=p.wall('surface-deep-water-as-wall'),fern=p.decor('fern'),owners=biomeOwners(f,['waterbank','court-yard','garden-soil']);
 const wet=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(!o.landMask[i]){wet[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(wet[j]>wet[q[h]]+1){wet[j]=wet[q[h]]+1;q.push(j);}
 // The delta's humidity and the actual network establish public quays, domestic
 // hardstanding and planted quiet ground. Floor changes use, not identity.
 const garden=new Set(cells.slice().sort((a,b)=>(field(b%64,b>>6,s^711,13)+distance[b]*.025)-(field(a%64,a>>6,s^711,13)+distance[a]*.025)).slice(0,Math.floor(cells.length*(.23+(floor-1)*.035))));
 for(const i of cells){const kind=garden.has(i)?'garden-soil':wet[i]<4||distance[i]<=1?'waterbank':'court-yard';paint(f,i,kind==='garden-soil'?earth:kind==='waterbank'?stone:grass,0,kind==='garden-soil'&&hash(i,773,s)<.12?fern:0);f.biomeMap[i]=owners[kind];}
 // Real sampled MST mask cells remain public streets. It is not a decorative
 // receipt: their floor material and collision are read again after all writers.
 for(const i of cells)if(mask[i]){paint(f,i,stone);f.biomeMap[i]=owners.waterbank;}
 const hydroCells=formalWaterCells(o.view,f.bounds),hydroSet=new Set(hydroCells),hydroDistance=new Int16Array(4096).fill(127),hq=[...hydroCells];for(const i of hq)hydroDistance[i]=0;for(let h=0;h<hq.length;h++)for(const j of adjacent(hq[h]))if(hydroDistance[j]>hydroDistance[hq[h]]+1){hydroDistance[j]=hydroDistance[hq[h]]+1;hq.push(j);}if(!hydroCells.length)fail('G14 real river/coast source cells missing');
 const safe=i=>square(i,3).length===49&&square(i,3).every(j=>writable(f,o,j)&&open(f,j)),bridgeCandidates=cells.filter(i=>mask[i]&&safe(i)).sort((a,b)=>hydroDistance[a]-hydroDistance[b]||hash(a,913,s)-hash(b,913,s)),bridges=[];
 // A bridge is a walkable three-cell deck across blocked water, with two stone
 // banks. Additional branch-side crossings are optional conditional candidates.
 for(const center of bridgeCandidates){if(bridges.length&&(hash(center,912,s)>.035||bridges.some(b=>Math.hypot(center%64-b.center%64,(center>>6)-(b.center>>6))<15)))continue;
  const horizontal=Number(!!mask[center-1])+Number(!!mask[center+1])>=Number(!!mask[center-64])+Number(!!mask[center+64]),along=horizontal?1:64,across=horizontal?64:1,deck=[center-along,center,center+along],waterCells=[];
  for(const a of [-1,0,1])for(let b=-(floor+1);b<=floor+1;b++)if(b)waterCells.push(center+a*along+b*across);
  if(!waterCells.every(i=>writable(f,o,i)&&open(f,i))||deck.some(i=>!writable(f,o,i)))continue;
  const banks=[center-2*along,center+2*along],avoid=new Set([...deck,...banks,...bridges.flatMap(b=>[...b.deck,...b.banks,...b.waterCells,...b.feederCells])]),feederCells=feederPath(f,o,waterCells,hydroSet,avoid);if(!feederCells)continue;
  // Whole footprint is clear with a one-cell walkable perimeter. Blocking this
  // rectangle preserves local connectivity, including the banks and the deck.
  for(const i of [...waterCells,...feederCells])paint(f,i,stone,canal);for(const i of deck){paint(f,i,wood);f.biomeMap[i]=owners.waterbank;}
  bridges.push({center,horizontal,deck,waterCells,banks,feederCells,sourceIndex:adjacent(feederCells.at(-1)).find(j=>hydroSet.has(j)),sourceCell:regionalPlain([f.floorMask[adjacent(feederCells.at(-1)).find(j=>hydroSet.has(j))],f.wallMask[adjacent(feederCells.at(-1)).find(j=>hydroSet.has(j))],f.floorMaterialMap[adjacent(feederCells.at(-1)).find(j=>hydroSet.has(j))],f.wallMaterialMap[adjacent(feederCells.at(-1)).find(j=>hydroSet.has(j))]])});
 }
 if(!bridges.length)fail('No genuine MST street can support a physical canal crossing');
 const primaryBridge=bridges[0],reachable=distances(f,primaryBridge.center),courts=[],wallCells=[];
 const opportunities=sites.map((site,n)=>{const base=Math.round(site.y)*64+Math.round(site.x),candidates=square(base,3).filter(i=>writable(f,o,i)&&open(f,i)&&adjacent(i).every(j=>open(f,j))&&Math.hypot(i%64-site.x,(i>>6)-site.y)<=4).map(center=>({center,area:square(center,3).filter(i=>writable(f,o,i)&&open(f,i)).length})).filter(c=>c.area>=40).sort((a,b)=>b.area-a.area||Math.hypot(a.center%64-site.x,(a.center>>6)-site.y)-Math.hypot(b.center%64-site.x,(b.center>>6)-site.y));return candidates.length?{site,n,...candidates[0]}:null;}).filter(Boolean).sort((a,b)=>Math.hypot(a.site.x-primaryBridge.center%64,a.site.y-(primaryBridge.center>>6))-Math.hypot(b.site.x-primaryBridge.center%64,b.site.y-(primaryBridge.center>>6)));
 // Use the closest actual Poisson household opportunity to the first crossing.
 // If its exact center is wet, a clear ground candidate stays within 5 cells
 // of the same sampled site; no replacement source graph is invented.
 let primary=opportunities[0];
 if(!primary){const candidates=cells.filter(i=>reachable[i]>=0&&square(i,2).every(j=>writable(f,o,j)&&open(f,j))).map(i=>({center:i,site:sites.slice().sort((a,b)=>Math.hypot(i%64-a.x,(i>>6)-a.y)-Math.hypot(i%64-b.x,(i>>6)-b.y))[0]})).filter(c=>Math.hypot(c.center%64-c.site.x,(c.center>>6)-c.site.y)<=5).sort((a,b)=>Math.hypot(a.center%64-primaryBridge.center%64,(a.center>>6)-(primaryBridge.center>>6))-Math.hypot(b.center%64-primaryBridge.center%64,(b.center>>6)-(primaryBridge.center>>6)));primary=candidates[0];}
 if(!primary)fail('No clear shared court at a real Poisson site');
 const chosen=[primary,...opportunities.filter(c=>c.center!==primary.center&&hash(c.n,388,s)<.32&&Math.hypot(c.center%64-primary.center%64,(c.center>>6)-(primary.center>>6))>9)];
 const herb=p.decor('potted-herb');
 for(const c of chosen){
  if(courts.some(v=>Math.hypot(c.center%64-v.center%64,(c.center>>6)-(v.center>>6))<9))continue;
  const radius=c===primary?3:2+(hash(c.center,309,s)>.5?1:0),interior=[],walls=[],gates=[],veranda=[],planters=[];
  const horizontal=(mask[c.center-1]??0)+(mask[c.center+1]??0)>=(mask[c.center-64]??0)+(mask[c.center+64]??0);
  for(const i of square(c.center,radius)){
   if(!writable(f,o,i)||!open(f,i)||bridges.some(b=>b.deck.includes(i)||b.waterCells.includes(i)||b.banks.includes(i)||b.feederCells.includes(i)))continue;
   const dx=i%64-c.center%64,dy=(i>>6)-(c.center>>6),edge=Math.max(Math.abs(dx),Math.abs(dy))===radius;
   const publicGate=horizontal?Math.abs(dx)===radius&&Math.abs(dy)<=(floor===1?1:0):Math.abs(dy)===radius&&Math.abs(dx)<=(floor===1?1:0);
   if(edge&&!mask[i]&&!publicGate&&canBlock(f,i)){paint(f,i,court,masonry);walls.push(i);wallCells.push(i);}
   else {const planted=floor===3&&!edge&&dx>0&&!mask[i];paint(f,i,mask[i]?stone:planted?earth:court,0,planted&&dy!==0?fern:0);f.biomeMap[i]=owners[mask[i]?'waterbank':planted?'garden-soil':'court-yard'];interior.push(i);if(edge)gates.push(i);}
  }
  const wallSet=new Set(walls);
  for(const i of interior)if(i!==c.center&&!gates.includes(i)&&!mask[i]&&adjacent(i).some(j=>wallSet.has(j))){paint(f,i,wood);veranda.push(i);if(hash(i,c.center,s)<.19){f.decorationMap[i]=herb;planters.push(i);}}
  if(!open(f,c.center))continue;
  courts.push({siteId:c.site.id,site:c.site,center:c.center,radius,interior,walls,gates,veranda,planters,required:c===primary});
 }
 if(!courts.some(c=>c.required))fail('Shared court failed to materialize');
 const aprons=[],basket=p.decor('fish-basket');for(const center of cells)if(hydroDistance[center]===1&&distance[center]<=2&&hash(center,419,s)<.12&&square(center,1).filter(i=>writable(f,o,i)&&open(f,i)).length>=6&&!courts.some(c=>square(c.center,c.radius).includes(center))&&!bridges.some(b=>[...b.deck,...b.banks].includes(center))){const ground=adjacent(center).filter(i=>writable(f,o,i)&&open(f,i)&&!bridges.some(b=>b.deck.includes(i)));if(ground.length<3||aprons.some(a=>Math.hypot(center%64-a.center%64,(center>>6)-(a.center>>6))<9))continue;for(const i of [center,...ground]){paint(f,i,stone);f.biomeMap[i]=owners.waterbank;}f.decorationMap[center]=basket;aprons.push({center,cells:[center,...ground],sourceIndex:adjacent(center).find(i=>hydroSet.has(i))});}
 const destinationIndex=primary.center,d=distances(f,destinationIndex),spawnIndex=cells.filter(i=>d[i]>=25&&!aprons.some(a=>a.center===i)&&!courts.some(c=>c.planters.includes(i))&&open(f,i)&&adjacent(i).every(j=>open(f,j))).sort((a,b)=>d[b]-d[a]||hash(a,177,s)-hash(b,177,s))[0];
 if(spawnIndex===undefined)fail('Shared court has no distant reachable entry');
 const linkCells=cells.filter(i=>mask[i]&&open(f,i)&&material(f,i)==='surface-cobblestone'),sourceProjection={sites,linkCells,bridges,courts,wallCells,hydroCells,aprons},rawSource={pipelineId:'PL14',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,work:regionalPlain(work),limits:regionalPlain(limits),outputsHash:regionalDigest(raw),endpointHashes:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,regionalDigest(v)])),pointCount:sites.length,treeEdgeCount:raw.tree.value.edges.length,rawBounds:raw.mask.value.bounds};
 f.compatibility={...f.compatibility,regionalContent:{schemaVersion:profile.schemaVersion,world:profile.world,seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},rawSource,rawOutputs:raw,sourceProjection,rawSourceHash:regionalDigest(rawSource),sourceProjectionHash:regionalDigest(sourceProjection),sourceSha256:regionalDigest(profile.source),terrainSeal:terrainFingerprint(f)}};
 regionalParents.set(f,{rawHash:regionalDigest(raw),hydroHash:regionalDigest(hydroCells),seed:s,floor});
 f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;return f.compatibility.regionalContent;
}
export function verifyRegionalContent(f,profile,goal,landmarks) {
 if(profile.world==='W06')return verifyEarthenContent(f,profile,goal,landmarks);
 if(profile.world==='W02')return verifyGardenContent(f,profile,goal,landmarks);
 if(profile.world==='W03')return verifyTerraceContent(f,profile,goal,landmarks);
 if(profile.world==='W05')return verifyAtollContent(f,profile,goal,landmarks);
 if(profile.world==='W04')return verifyHarborContent(f,profile,goal,landmarks);
 validateRegionalContent(profile);const r=f.compatibility?.regionalContent,parent=regionalParents.get(f);if(!parent||r?.floor!==parent.floor||r?.seed!==parent.seed||regionalDigest(r?.rawOutputs)!==parent.rawHash||regionalDigest(r?.sourceProjection?.hydroCells)!==parent.hydroHash)fail('Regional final receipt is detached from its actual source/Floor');
 if(!r||r.world!==profile.world||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==regionalDigest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('Regional final terrain/objective/source seal differs');
 if(r.chapter!==profile.chapters[parent.floor-1])fail('Actual Floor chapter differs');
 const projected=regionalProjection(r.rawOutputs),sc=r.sourceProjection;if(regionalDigest(r.rawOutputs)!==r.rawSource.outputsHash||regionalDigest(r.rawSource)!==r.rawSourceHash||regionalDigest(sc)!==r.sourceProjectionHash||regionalDigest(projected.sites)!==regionalDigest(sc.sites)||Object.entries(r.rawOutputs).some(([k,v])=>regionalDigest(v)!==r.rawSource.endpointHashes[k])||r.rawSource.bindingId!==profile.source.bindingId||r.rawSource.resourceRef!==profile.source.resourceRef)fail('Regional Raw source or physical projection changed');
 if(sc.linkCells.length<10||!sc.bridges.length||!sc.courts.some(c=>c.required))fail('Regional source projection missing real street/bridge/court');
 for(const i of sc.linkCells)if(!projected.mask[i]||!open(f,i)||material(f,i)!=='surface-cobblestone')fail('MST street lost physical floor');
 for(const b of sc.bridges)if(b.waterCells.length!==6*(r.floor+1)||!projected.mask[b.center]||b.deck.some(i=>!open(f,i)||material(f,i)!=='surface-wood-floor')||b.waterCells.some(i=>!water(f,i))||!b.feederCells.length||b.feederCells.some((i,n)=>!water(f,i)||n>0&&!adjacent(i).includes(b.feederCells[n-1]))||!b.waterCells.includes(b.feederCells[0])||!adjacent(b.feederCells.at(-1)).includes(b.sourceIndex)||!sc.hydroCells.includes(b.sourceIndex)||regionalDigest(b.sourceCell)!==regionalDigest([f.floorMask[b.sourceIndex],f.wallMask[b.sourceIndex],f.floorMaterialMap[b.sourceIndex],f.wallMaterialMap[b.sourceIndex]])||b.banks.some(i=>!open(f,i)))fail('Bridge deck, blocked canal or banks lost physical meaning');
 for(const c of sc.courts)if(!projected.sites.some(p=>p.id===c.siteId&&Math.hypot(c.center%64-p.x,(c.center>>6)-p.y)<=5)||!open(f,c.center)||c.walls.some(i=>!f.wallMask[i]||material(f,i)!=='surface-brick-as-wall')||c.gates.some(i=>!open(f,i))||c.veranda.some(i=>!open(f,i)||material(f,i)!=='surface-wood-floor'||!adjacent(i).some(j=>c.walls.includes(j)))||c.planters.some(i=>f.decorationBindings[f.decorationMap[i]]?.asset!=='core:decor-potted-herb'))fail('Poisson household court/gates/walls changed');
 for(const a of sc.aprons)if(f.decorationBindings[f.decorationMap[a.center]]?.asset!=='core:decor-fish-basket'||!sc.hydroCells.includes(a.sourceIndex)||!adjacent(a.center).includes(a.sourceIndex)||a.cells.some(i=>!open(f,i)||material(f,i)!=='surface-cobblestone'))fail('Working water-side apron lost physical relation');
 const d=distances(f,r.spawnIndex),landmark=landmarks?.landmarks?.find(v=>v.id===profile.destinationLandmarkId),binding=f.objectBindings[f.objectMap[r.destinationIndex]],biomes=new Map(),grounds={};
 for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}
 if(sc.bridges.some(b=>[...b.deck,...b.banks].some(i=>d[i]<0)))fail('Physical bridge or banks are unreachable from the actual entry');
 if(!landmark?.reachable||binding?.asset!==profile.landmarkAsset||d[r.destinationIndex]<24||biomes.size<3)fail('Regional real shared court/progression/resident biomes missing');
 return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,sourceProjectionHash:r.sourceProjectionHash,rawSource:r.rawSource,linkCells:sc.linkCells.length,bridges:sc.bridges.length,canalCells:sc.bridges.reduce((n,b)=>n+b.waterCells.length,0),courts:sc.courts.length,aprons:sc.aprons.length,verandaCells:sc.courts.reduce((n,c)=>n+c.veranda.length,0),planters:sc.courts.reduce((n,c)=>n+c.planters.length,0),wallCells:sc.wallCells.length,biomeCount:biomes.size,biomeCells:Object.fromEntries(biomes),grounds,spawnIndex:r.spawnIndex,destinationIndex:r.destinationIndex,goalDistance:d[r.destinationIndex],finalMapSha256:goal.finalMapSHA};
}
