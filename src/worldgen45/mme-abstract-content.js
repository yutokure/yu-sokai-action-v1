import {validateConcentricContent,produceConcentricFracture,verifyConcentricFracture} from './mme-concentric-fracture.js';
import {validateSpiralContent,produceSpiralBraid,verifySpiralBraid} from './mme-spiral-braid.js';
import {validateGraphContent,produceGraphCity,verifyGraphCity} from './mme-graph-city.js';
import {validateRecursiveContent,produceRecursiveGarden,verifyRecursiveGarden} from './mme-recursive-garden.js';
// T23 opts in explicitly; no change to the square collision grid or old Worlds.
import {validateDirectionalContent,produceDirectionalPlane,verifyDirectionalPlane} from './mme-directional-plane.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {hash,paint,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {HEX_SOURCE_SHA256,HEX_POOL_SHA256,HEX_POOL_ID,HEX_TEMPLATES} from './mme-hex-library.generated.js';
export const abstractDigest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const fail=m=>{const e=new TypeError('T23 abstract: '+m);e.code='E_ABSTRACT_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const N=4096,W=64,parents=new WeakMap(),channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'];
export const hexNeighbours=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
function bind(f,kind,raw){const v=normalizeBinding(kind,raw),a=f[`${kind}Bindings`];if(!a.length)a.push(null);let n=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(n<0){if(a.length>=256)fail('binding budget');n=a.length;a.push(v);}return n;}
let checked=false;
export function validateAbstractContent(p,id){
 if(p?.world==='W05')return validateSpiralContent(p,id);
 if(p?.world==='W06')return validateConcentricContent(p,id);
 if(p?.world==='W04')return validateGraphContent(p,id);
 if(p?.world==='W03')return validateRecursiveContent(p,id);
 if(p?.world==='W02')return validateDirectionalContent(p,id);
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t23-abstract-content-v1'||p.world!=='W01'||p.geographyPreset!=='G34'||id!=null&&id!=='mme-23-01')fail('implemented W01/G34 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='hex-congruence-sculpture'||p.landmarkAsset!=='core:obstacle-polygon-sculpture'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('three chapters and genuine mathematical landmark required');
 const s=p.source;if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL42'||s.file!=='authoring/mme/content/sources/t23-hex-pl42.v1.json'||s.fileSha256!==HEX_SOURCE_SHA256||s.poolSha256!==HEX_POOL_SHA256||s.poolId!==HEX_POOL_ID||s.projectionRevision!=='pl42-six-sided-insets-v1')fail('sealed actual PL42 source required');
 if(!checked){if(HEX_TEMPLATES.length!==6||abstractDigest(HEX_TEMPLATES)!==HEX_POOL_SHA256)fail('source pool digest');for(const t of HEX_TEMPLATES){if(t.raw?.type!=='categorical-field'||t.raw.value.data.length!==N||t.interpreted?.type!=='tile-map'||t.interpreted.value.data.length!==N||abstractDigest(t.raw)!==t.receipt.rawSha256||abstractDigest(t.interpreted)!==t.receipt.interpretedSha256||t.receipt.nodeOrder.join(',')!=='partition')fail('source execution receipt');for(let i=0;i<N;i++)if(!Number.isInteger(t.raw.value.data[i])||t.interpreted.value.data[i]!==Number(hexNeighbours(i).some(j=>t.raw.value.data[i]!==t.raw.value.data[j])))fail('original opaque-label equality converter');}checked=true;}return p;
}
export function requireAbstractFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')fail('explicit generation-v2 required');}
export function projectHexSource(p,seed,floor){validateAbstractContent(p);if(![1,2,3].includes(floor))fail('unsupported Floor');const base=Math.floor(hash(2301,11,seed)*6),template=HEX_TEMPLATES[(base+floor-1)%6],turn=Math.floor(hash(2301,13,seed)*4),flip=hash(2301,17,seed)<.5,sourceIndex=[];for(let i=0;i<N;i++){let x=i%W,y=i>>6;if(flip)x=63-x;for(let n=0;n<turn;n++)[x,y]=[63-y,x];sourceIndex.push(y*W+x);}return{template,sourceIndex,labels:sourceIndex.map(i=>template.raw.value.data[i]),seams:sourceIndex.map(i=>template.interpreted.value.data[i]),transform:{base,turn,flip,depthPhase:floor-1}};}
export function hexFootprint(cx,cy,r){
 // Six half-planes make a pointy hexagon, rasterized on the unchanged square grid.
 const inside=(x,y)=>Math.abs(y)<=r&&Math.sqrt(3)*Math.abs(x)+Math.abs(y)<=2*r;
 const coordinates=[];for(let y=Math.ceil(cy-r);y<=Math.floor(cy+r);y++)for(let x=Math.ceil(cx-r*1.16);x<=Math.floor(cx+r*1.16);x++)if(inside(x-cx,y-cy))coordinates.push({x,y});
 // Never silently clip a nominal figure: one foreign/border coordinate rejects all.
 if(coordinates.some(({x,y})=>x<=1||x>=62||y<=1||y>=62))return{cells:[],rim:[],interior:[],complete:false};
 const cells=coordinates.map(({x,y})=>y*W+x),set=new Set(cells),rim=cells.filter(i=>hexNeighbours(i).some(j=>!set.has(j)));return{cells,rim,interior:cells.filter(i=>!rim.includes(i)),complete:true};
}
export function deriveHexRegions(labels,seams,free){const groups=new Map();for(let i=0;i<N;i++){const label=labels[i];if(!groups.has(label))groups.set(label,[]);groups.get(label).push(i);}return[...groups].map(([label,cells])=>({label,cells,owned:cells.filter(i=>free[i]),interior:cells.filter(i=>free[i]&&!seams[i]),cx:cells.reduce((n,i)=>n+i%W,0)/cells.length,cy:cells.reduce((n,i)=>n+(i>>6),0)/cells.length})).sort((a,b)=>a.cy-b.cy||a.cx-b.cx);}
function admissible(f,walls,budget){const blocked=new Set(walls),edges=[...new Set(walls.flatMap(hexNeighbours).filter(i=>!blocked.has(i)&&open(f,i)))];if(!edges.length)return false;const todo=new Set(edges.slice(1)),seen=new Uint8Array(N),q=[edges[0]];seen[edges[0]]=1;for(let n=0;n<q.length&&todo.size;n++)for(const j of hexNeighbours(q[n])){if(++budget.visits>budget.maximumVisits)fail('bounded geometry budget exhausted');if(!seen[j]&&!blocked.has(j)&&open(f,j)){seen[j]=1;q.push(j);todo.delete(j);}}return !todo.size;}
export function produceAbstractContent(f,o){
 if(o.profile?.world==='W05')return produceSpiralBraid(f,o);
 if(o.profile?.world==='W06')return produceConcentricFracture(f,o);
 if(o.profile?.world==='W04')return produceGraphCity(f,o);
 if(o.profile?.world==='W03')return produceRecursiveGarden(f,o);
 if(o.profile?.world==='W02')return produceDirectionalPlane(f,o);
 const{profile,seed,floor}=o;validateAbstractContent(profile);if(f.bounds.width!==W||f.bounds.height!==W||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('actual64 G34 required');
 const source=projectHexSource(profile,seed,floor),originalOpen=Array.from({length:N},(_,i)=>Number(open(f,i))),land=Array.from(o.landMask),protectedRoute=Array.from(f.protectedRouteMask),free=Uint8Array.from({length:N},(_,i)=>Number(i%W>1&&i%W<62&&(i>>6)>1&&(i>>6)<62&&land[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i])),readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...channels.map(k=>f[k][i])]);
 if(!['mega-mega-expansion-t23:t23-w01-hex-boundaries','mega-mega-expansion-t23:t23-w01-hex-boundaries-v2','mega-mega-expansion-t23:t23-w01-hex-boundaries-v3'].includes(o.sceneRef))fail('closed mathematical presentation Scene required');
 const v2=['mega-mega-expansion-t23:t23-w01-hex-boundaries-v2','mega-mega-expansion-t23:t23-w01-hex-boundaries-v3'].includes(o.sceneRef),flat=color=>({palette:Object.fromEntries(['base','secondary','line','accent','emissive','outline'].map(k=>[k,color]))});
 const regions=deriveHexRegions(source.labels,source.seams,free),owners=biomeOwners(f,['quiet-plane','boundary-band','facet-garden']),cream=bind(f,'floor',{asset:'core:floor-checker',...(v2?{appearance:flat('#e8e3d6')}:{} )}),facet=bind(f,'floor',{asset:'core:floor-hex-grid',...(v2?{appearance:flat('#c9d7d3')}:{} )}),seam=bind(f,'floor',{asset:'core:floor-stripes',...(v2?{appearance:flat('#c4c7b8')}:{} )}),inlay=bind(f,'decoration',{asset:'core:decor-tessellation-inlay'}),glyph=bind(f,'decoration',{asset:'core:decor-geometric-glyph'}),wall=bind(f,'wall',{asset:'core:wall-polygon-wall',...(v2?{appearance:{palette:{base:'#324c5a',secondary:'#56727b',line:'#243745',accent:'#9cb9b4',emissive:'#cedbd0',outline:'#142735'}}}:{} )}),roles=new Int8Array(N).fill(-1),ownedSeams=[];
 for(const d of regions){const kind=hash(Math.round(d.cx),Math.round(d.cy),seed^23019)<.5?0:2;for(const i of d.owned){roles[i]=source.seams[i]?1:kind;paint(f,i,source.seams[i]?seam:kind===0?cream:facet);f.biomeMap[i]=owners[['quiet-plane','boundary-band','facet-garden'][roles[i]]];if(source.seams[i])ownedSeams.push(i);}}
 const used=new Uint8Array(N),figures=[],rejected=[],budget={visits:0,maximumVisits:2000000},candidates=[];
 for(const d of regions){const centers=d.interior.slice().sort((a,b)=>(a%W-d.cx)**2+((a>>6)-d.cy)**2-((b%W-d.cx)**2+((b>>6)-d.cy)**2));for(const center of centers.slice(0,8)){const radius=2+hash(center,230121+floor,seed)*1.4,shape=hexFootprint(center%W,center>>6,radius);if(shape.complete&&shape.interior.length&&shape.cells.every(i=>free[i]&&source.labels[i]===d.label)){candidates.push({label:d.label,center,radius,...shape});break;}}}
 candidates.sort((a,b)=>b.cells.length-a.cells.length||hash(a.center,230123,seed)-hash(b.center,230123,seed));
 for(const c of candidates){if(c.cells.some(i=>used[i]))continue;const primary=!figures.length;if(!primary&&hash(c.center,230127,seed)>[.40,.60,.78][floor-1])continue;
  const angle=hash(c.center,230131,seed)*Math.PI*2,gates=c.rim.filter(i=>{const a=Math.atan2((i>>6)-(c.center>>6),i%W-c.center%W),delta=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));return Math.abs(delta)<.58||Math.abs(delta)>2.60;}),walls=c.rim.filter(i=>!gates.includes(i));
  if(!gates.length||walls.length<4||!admissible(f,walls,budget)){rejected.push({center:c.center,reason:'original-connectivity'});continue;}
  for(const i of c.cells){used[i]=1;paint(f,i,facet,walls.includes(i)?wall:0);f.biomeMap[i]=owners['facet-garden'];if(!walls.includes(i)&&!gates.includes(i)&&i!==c.center&&hash(i,230137,seed)<.08)f.decorationMap[i]=inlay;}
  figures.push({...c,gates,walls,primary});
 }
 if(!figures.length)fail('genuine source-supported six-sided garden absent '+JSON.stringify({free:free.reduce((a,b)=>a+b,0),candidates:candidates.length}));
 const primary=figures[0],destinationIndex=primary.center,dd=distances(f,destinationIndex),starts=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&dd[i]>=32&&hexNeighbours(i).filter(j=>open(f,j)).length>=2).sort((a,b)=>dd[b]-dd[a]||a-b);if(!starts.length)fail('remote source garden entry absent');const spawnIndex=starts[0];
 for(const i of ownedSeams)if(open(f,i)&&!used[i]&&hash(i,230139,seed)<.012)f.decorationMap[i]=glyph;
 for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const appearance=v2?translateHexCarrierAppearance(f,{readonly,land,protectedRoute,presentationSceneRef:o.sceneRef}):null;
 const r={schemaVersion:profile.schemaVersion,world:'W01',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:abstractDigest(profile.source),rawSource:source.template.receipt,sourceProjection:{templateId:source.template.id,transform:source.transform,sourceIndex:source.sourceIndex},labels:source.labels,seams:source.seams,geography:{land,originalOpen,semanticMask:Array.from(o.semanticMask),protectedRoute},free:Array.from(free),readonly,roles:Array.from(roles),regions,figures,rejected,ownedSeams,budget,authority:'G34 formal non-grid provinces/streets and protected ownership remain real. PL42 original opaque-label equality defines district/seam geometry. Complete six-half-plane insets fit source interiors, with two angular apertures and connectivity-proven blocking outlines. Collision remains the existing square four-neighbour grid; no hex movement, fixed tour, non-Euclidean or R1 capability.'};
 if(v2){r.presentationSceneRef=o.sceneRef;r.originalReadonly=readonly;r.readonly=readonly.map(row=>[row[0],...channels.map(k=>f[k][row[0]])]);r.appearance=appearance;r.authority+=' Appearance-v2 translates only explicit display channels on original unowned cells through sealed old/new binding rows; original collision, land, routes, Biomes and formal ownership stay exact.';}
 f.compatibility={...f.compatibility,abstractContent:r};parents.set(f,abstractDigest(r));return r;
}
export function verifyAbstractContent(f,p,goal,landmarks){
 if(p?.world==='W05')return verifySpiralBraid(f,p,goal,landmarks);
 if(p?.world==='W06')return verifyConcentricFracture(f,p,goal,landmarks);
 if(p?.world==='W04')return verifyGraphCity(f,p,goal,landmarks);
 if(p?.world==='W03')return verifyRecursiveGarden(f,p,goal,landmarks);
 if(p?.world==='W02')return verifyDirectionalPlane(f,p,goal,landmarks);
 validateAbstractContent(p);const r=f.compatibility?.abstractContent;if(!r||r.world!=='W01'||parents.get(f)!==abstractDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==abstractDigest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*W+goal.spawn.x!==r.spawnIndex||goal.target.y*W+goal.target.x!==r.destinationIndex)fail('private original parent/source/terrain/Goal changed');
 if(r.presentationSceneRef){if(!['mega-mega-expansion-t23:t23-w01-hex-boundaries-v2','mega-mega-expansion-t23:t23-w01-hex-boundaries-v3'].includes(r.presentationSceneRef))fail('unimplemented appearance Scene');verifyHexCarrierAppearance(f,r);}
 const source=projectHexSource(p,r.seed,r.floor);if(abstractDigest(source.labels)!==abstractDigest(r.labels)||abstractDigest(source.seams)!==abstractDigest(r.seams)||source.template.id!==r.sourceProjection.templateId||abstractDigest(source.sourceIndex)!==abstractDigest(r.sourceProjection.sourceIndex))fail('genuine PL42 projection changed');
 if(abstractDigest(deriveHexRegions(source.labels,source.seams,Uint8Array.from(r.free)))!==abstractDigest(r.regions))fail('source-derived regions changed');
 for(const row of r.readonly)for(const[n,k]of channels.entries())if(f[k][row[0]]!==row[n+1])fail('unowned formal carrier altered');
 for(const h of r.figures){const expected=hexFootprint(h.center%W,h.center>>6,h.radius);if(!expected.complete||abstractDigest(expected.cells)!==abstractDigest(h.cells)||abstractDigest(expected.rim)!==abstractDigest(h.rim)||h.cells.some(i=>!r.free[i]||r.labels[i]!==h.label))fail('source-supported complete hex geometry changed');for(const i of h.walls)if(!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-polygon-wall')fail('real hex boundary erased');for(const i of h.gates)if(!open(f,i))fail('hex aperture blocked');}
 const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<N;i++){if(r.geography.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]))fail('protected route erased');if(!r.geography.land[i]&&Boolean(open(f,i))!==Boolean(r.geography.originalOpen[i]))fail('invented out-of-land passage');if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;}
 const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);if(!r.figures.length||r.destinationIndex!==r.figures[0].center||d[r.destinationIndex]<32||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(x=>x>=.03).length<3)fail('real remote hex landmark/three reached Biomes absent');
 if(r.budget.maximumVisits!==2000000||r.budget.visits>2000000)fail('geometry budget changed');
 const isV3=r.presentationSceneRef==='mega-mega-expansion-t23:t23-w01-hex-boundaries-v3',presentation=r.presentationSceneRef?{appearanceTranslation:{revision:isV3?'t23-w01-matte-carrier-v3':'t23-w01-matte-carrier-v2',cells:r.appearance.length,rowsSha256:abstractDigest(r.appearance),allowedChannels:['floorMaterialMap','wallMaterialMap','objectMap','decorationMap'],hardChannelsRetained:['floorMask','wallMask','objectCollisionMask','biomeMap','protectedRouteMask'],originalReadonlySha256:abstractDigest(r.originalReadonly)}}:{};
 return snapshot({...presentation,...(isV3?{usedAssets:verifyAbstractUsedAssets(f)}:{}),status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,sourceProjection:{templateId:r.sourceProjection.templateId,transform:r.sourceProjection.transform,sourceIndexSha256:abstractDigest(r.sourceProjection.sourceIndex)},regions:r.regions.map(d=>({label:d.label,area:d.cells.length,owned:d.owned.length,cx:d.cx,cy:d.cy})),figures:r.figures.map(h=>({center:h.center,radius:h.radius,area:h.cells.length,walls:h.walls.length,gates:h.gates.length,primary:h.primary})),boundaryBandCells:r.ownedSeams.length,preservedCarrierCells:r.readonly.length,biomeShares:shares,admission:r.budget,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex]}],collisionTopology:'square-four-neighbour',runtimeHeavyExecuted:false});
}

function snapshot(value){const copy=structuredClone(value);const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};return freeze(copy);}

// An explicit World-owned display successor, never a collision/ownership exemption.
const flatPalette=color=>({palette:Object.fromEntries(['base','secondary','line','accent','emissive','outline'].map(k=>[k,color]))});
const naturalObject=/rock|boulder|stone|stump|tree|coral|kelp|grass|plant|shell|root|crystal/i;
const naturalDecoration=/rock|pebble|stone|grass|flower|moss|leaf|reed|water|ripple|foam|coral|kelp|shell|root|sand|lily/i;
const naturalDecorationV3=new RegExp(naturalDecoration.source+'|seaweed','i');
function translateHexCarrierAppearance(f,{readonly,land,protectedRoute,presentationSceneRef}){
 const decorationRule=presentationSceneRef==='mega-mega-expansion-t23:t23-w01-hex-boundaries-v3'?naturalDecorationV3:naturalDecoration;
 const rows=[];
 const axis=bind(f,'floor',{asset:'core:floor-stripes',appearance:flatPalette('#91a2a8')}),plain=bind(f,'floor',{asset:'core:floor-checker',appearance:flatPalette('#e8e3d6')}),voidWall=bind(f,'wall',{asset:'core:wall-polygon-wall',appearance:flatPalette('#101c2c')});
 for(const original of readonly){const i=original[0],changes=[];
  const set=(channel,after)=>{const kind={floorMaterialMap:'floor',wallMaterialMap:'wall',objectMap:'object',decorationMap:'decoration'}[channel],before=f[channel][i];if(before===after)return;changes.push({channel,before,after,beforeBinding:structuredClone(f[kind+'Bindings'][before]??null),afterBinding:structuredClone(f[kind+'Bindings'][after]??null)});f[channel][i]=after;};
  if(f.floorMask[i])set('floorMaterialMap',protectedRoute[i]?axis:plain);
  if(f.wallMask[i])set('wallMaterialMap',voidWall);
  const ob=f.objectBindings[f.objectMap[i]]?.asset;if(ob&&naturalObject.test(ob))set('objectMap',bind(f,'object',{asset:'core:obstacle-tessellation-block',collision:f.objectCollisionMask[i]?'blocking':'passable'}));
  const decor=f.decorationBindings[f.decorationMap[i]]?.asset;if(decor&&decorationRule.test(decor))set('decorationMap',0);
  if(changes.length)rows.push({index:i,land:Boolean(land[i]),protectedRoute:Boolean(protectedRoute[i]),changes});
 }
 return rows;
}
export function verifyHexCarrierAppearance(f,r){
 if(!Array.isArray(r.appearance)||!Array.isArray(r.originalReadonly))fail('explicit appearance witnesses absent');
 const decorationRule=r.presentationSceneRef==='mega-mega-expansion-t23:t23-w01-hex-boundaries-v3'?naturalDecorationV3:naturalDecoration;
 const originals=new Map(r.originalReadonly.map(row=>[row[0],row])),allowed={floorMaterialMap:'floor',wallMaterialMap:'wall',objectMap:'object',decorationMap:'decoration'},changed=new Set();
 for(const row of r.appearance){const original=originals.get(row.index);if(!original||changed.has(row.index)||row.land!==Boolean(r.geography.land[row.index])||row.protectedRoute!==Boolean(r.geography.protectedRoute[row.index]))fail('appearance domain/ownership differs');changed.add(row.index);
  const seen=new Set();for(const c of row.changes){const kind=allowed[c.channel];if(!kind||seen.has(c.channel)||c.before!==original[channels.indexOf(c.channel)+1]||f[c.channel][row.index]!==c.after||abstractDigest(f[kind+'Bindings'][c.before]??null)!==abstractDigest(c.beforeBinding)||abstractDigest(f[kind+'Bindings'][c.after]??null)!==abstractDigest(c.afterBinding))fail('appearance channel/binding witness differs');seen.add(c.channel);
   if(c.channel==='floorMaterialMap'){const expected=normalizeBinding('floor',{asset:row.protectedRoute?'core:floor-stripes':'core:floor-checker',appearance:flatPalette(row.protectedRoute?'#91a2a8':'#e8e3d6')});if(!f.floorMask[row.index]||abstractDigest(expected)!==abstractDigest(c.afterBinding))fail('appearance floor target differs');}
   if(c.channel==='wallMaterialMap'){const expected=normalizeBinding('wall',{asset:'core:wall-polygon-wall',appearance:flatPalette('#101c2c')});if(!f.wallMask[row.index]||abstractDigest(expected)!==abstractDigest(c.afterBinding))fail('appearance wall target differs');}
   if(c.channel==='objectMap'&&(!naturalObject.test(c.beforeBinding?.asset??'')||c.afterBinding?.asset!=='core:obstacle-tessellation-block'||c.afterBinding.collision!==(f.objectCollisionMask[row.index]?'blocking':'passable')))fail('appearance object collision or named source differs');
   if(c.channel==='decorationMap'&&(!decorationRule.test(c.beforeBinding?.asset??'')||c.after!==0||c.afterBinding!==null))fail('appearance decoration rule differs');
  }
 }
 for(const original of r.originalReadonly)for(const key of['floorMask','wallMask','objectCollisionMask','biomeMap'])if(f[key][original[0]]!==original[channels.indexOf(key)+1])fail('appearance altered original hard channel');
 for(const original of r.originalReadonly)for(const key of Object.keys(allowed)){const before=original[channels.indexOf(key)+1],after=f[key][original[0]];if(before!==after&&!r.appearance.find(row=>row.index===original[0])?.changes.some(c=>c.channel===key&&c.before===before&&c.after===after))fail('unlisted appearance mutation');}
 return true;
}

// Positive actual-use admission closes omissions in natural-asset name predicates.
// Unreferenced binding-table candidates are not actual World content.
export function verifyAbstractUsedAssets(f){
 const allowed={floor:new Set(['core:floor-checker','core:floor-hex-grid','core:floor-stripes']),wall:new Set(['core:wall-polygon-wall']),object:new Set(['core:obstacle-polygon-sculpture','core:obstacle-tessellation-block']),decoration:new Set(['core:decor-tessellation-inlay','core:decor-geometric-glyph'])},rows=[];
 for(const[kind,map,table,mask]of[['floor','floorMaterialMap','floorBindings','floorMask'],['wall','wallMaterialMap','wallBindings','wallMask'],['object','objectMap','objectBindings','objectMap'],['decoration','decorationMap','decorationBindings','decorationMap']]){const counts=new Map();for(let i=0;i<N;i++)if(f[mask][i]){const asset=f[table]?.[f[map][i]]?.asset;if(!allowed[kind].has(asset))fail(`nonmathematical actual ${kind} asset ${asset??'missing'} at cell ${i}`);counts.set(asset,(counts.get(asset)??0)+1);}rows.push({kind,assets:[...counts].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([asset,cells])=>({asset,cells}))});}
 return{schemaVersion:'t23-actual-used-mathematical-assets-v1',scope:'Actual mask-selected terrain and every nonzero object/decoration cell; unused binding entries excluded',rows,nonMathematicalCells:0};
}
