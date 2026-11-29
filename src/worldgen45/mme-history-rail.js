// T07 W05: a source-derived railway inside the complete formal G33 city.
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {validateRailSource,railTemplates,expandRailTemplate,railGraph,railDigest,railSourceReceipt} from './mme-history-rail-source.js';
const fail=m=>{const e=Error(m);e.code='E_HISTORY_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const md=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const around=(i,r)=>{const a=[];for(let y=(i>>6)-r;y<=(i>>6)+r;y++)for(let x=i%64-r;x<=i%64+r;x++)if(x>=0&&x<64&&y>=0&&y<64)a.push(y*64+x);return a;};
const mat=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const asset=(f,k,i)=>f[k+'Bindings'][f[k+'MaterialMap'][i]]?.asset;
const frame=(i,vertical)=>(x,y)=>{const xx=i%64+(vertical?y:x),yy=(i>>6)+(vertical?x:y);return xx<0||xx>=64||yy<0||yy>=64?-1:yy*64+xx;};
const rectangle=(at,hx,hy)=>{const a=[];for(let y=-hy;y<=hy;y++)for(let x=-hx;x<=hx;x++)a.push(at(x,y));return a;};
export function validateRailContent(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t07-history-content-v1'||p.world!=='W05'||id&&id!=='mme-07-05')fail('W05 identity/schema differs');
 if(p.chapters?.length!==3||p.chapters.some(c=>typeof c!=='string'||!c||c.length>80)||p.destinationLandmarkId!=='brickworks-hall'||p.landmarkAsset!=='core:obstacle-low-table'||p.places?.map(p=>p.id).join(',')!=='rail-transfer,brickworks-hall')fail('W05 physical rail/brickworks places differ');
 for(const a of p.places)if(!exact(a,['id','nameJa','asset'])||typeof a.nameJa!=='string'||!a.nameJa||a.asset!==({'rail-transfer':'core:obstacle-barrel-stack','brickworks-hall':'core:obstacle-low-table'}[a.id]))fail('W05 place asset differs');validateRailSource(p.source);return p;
}
export function validateRailProductBinding(bindings,worldGeographyRef){
 if(bindings.historyContent?.world!=='W05')return;
 const g=bindings.geographyStructure,locals=bindings.localSources??bindings.localSourceBindings,pipes=bindings.pipelines??bindings.pipelineBindings;
 if(worldGeographyRef!=='mega-mega-expansion-t07:t07-w05-world'||g?.schemaVersion!=='mme-geography-structure-v1'||g.mode!=='formal'||g.presetId!=='G33'||locals?.length!==0||pipes?.length!==0)fail('W05 exact formal G33 and sealed-only no Runtime source binding required');
}
export function validateRailScene(s){
 if(s?.id!=='t07-rail-brickworks')fail('W05 dedicated Scene required');
 try{for(const id of ['core:floor-cargo-rail','core:obstacle-furnace','core:obstacle-low-table','core:obstacle-cargo-crate','core:decor-cargo-label'])CORE_VISUAL_LIBRARY.appearance(id,{}, {scene:s,theme:s.coreStyle.theme});}catch(e){fail('W05 Scene reference does not resolve: '+e.message);}return s;
}
// The finite raster law is the existing original paths-to-mask-v2 integer law.
// Splitting each complete edge at its actual grammar midpoint preserves the
// original two Raw half-edge rasters rather than inventing a new straight edge.
export function railSegment(a,b){
 const cells=[],put=(x,y)=>{if(x>=-32&&x<32&&y>=-32&&y<32){const i=(y+32)*64+x+32;if(!cells.includes(i))cells.push(i);}};
 let x0=Math.round(a.x),y0=Math.round(a.y),x1=Math.round(b.x),y1=Math.round(b.y);if(x1<x0||x1===x0&&y1<y0)[x0,y0,x1,y1]=[x1,y1,x0,y0];
 const dx=x1-x0,dy=y1-y0,xMajor=Math.abs(dx)>=Math.abs(dy),len=xMajor?dx:Math.abs(dy),start=xMajor?x0:Math.min(y0,y1),end=xMajor?x1:Math.max(y0,y1),[ax,ay,bx,by]=xMajor||y0<=y1?[x0,y0,x1,y1]:[x1,y1,x0,y0];let previous=null;
 for(let v=start;v<=end;v++){const minor=len===0?(xMajor?ay:ax):xMajor?ay+Math.floor((2*(v-ax)*(by-ay)+len)/(2*len)):ax+Math.floor((2*(v-ay)*(bx-ax)+len)/(2*len));if(xMajor)put(v,minor);else put(minor,v);if(previous!==null&&minor!==previous){if(xMajor)put(v,previous);else put(previous,v);}previous=minor;}return{cells,vertical:!xMajor};
}
function edgeRaster(g,e){const a=g.points.get(e.a),b=g.points.get(e.b);if(e.id.includes('-a-1')||e.id.includes('-b-1'))return railSegment(a,b);const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},aa=railSegment(a,m),bb=railSegment(m,b);return{cells:[...new Set([...aa.cells,...bb.cells])],vertical:aa.vertical};}
export function railSpine(g){
 const ns=new Map([...g.points.keys()].filter(id=>id.startsWith('point-')).map(id=>[id,[]]));for(const e of g.trunks){ns.get(e.a).push([e.b,e]);ns.get(e.b).push([e.a,e]);}
 const from=start=>{const q=[start],distance=new Map([[start,0]]),parent=new Map();for(let h=0;h<q.length;h++)for(const [id,e]of ns.get(q[h]))if(!distance.has(id)){distance.set(id,distance.get(q[h])+e.w);parent.set(id,{id:q[h],edge:e.id});q.push(id);}const far=[...distance].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0][0];return{far,distance,parent};};
 const a=from([...ns.keys()].sort()[0]).far,b=from(a),edges=[],nodes=[b.far];let p=b.far;while(p!==a){const x=b.parent.get(p);if(!x)fail('genuine PL25 full-edge trunk is disconnected');edges.push(x.edge);p=x.id;nodes.push(p);}return{a,b:b.far,edges,nodes,length:b.distance.get(b.far),neighbours:ns};
}
function canBlock(f,cells){const blocked=new Set(cells),ring=new Set(cells.flatMap(adj).filter(j=>open(f,j)&&!blocked.has(j)));if(!ring.size)return false;const start=ring.values().next().value,q=[start],seen=new Uint8Array(4096);seen[start]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(!seen[j]&&!blocked.has(j)&&open(f,j)){seen[j]=1;q.push(j);}return [...ring].every(i=>seen[i]);}
function object(f,id){const b=normalizeBinding('object',{asset:id,collision:'blocking'});let n=f.objectBindings.findIndex((a,n)=>n&&railDigest(a)===railDigest(b));if(n<0){if(!f.objectBindings.length)f.objectBindings.push(null);n=f.objectBindings.length;f.objectBindings.push(b);}return n;}
function nearest(i,cells){let at=-1,d=Infinity;for(const j of cells){const n=md(i,j);if(n<d||n===d&&j<at){at=j;d=n;}}return{index:at,distance:d};}
function buildHouse(f,o,{center,hx,hy,vertical,reserved,railCells,wood,brick,required=false}){
 const at=frame(center,vertical),cells=rectangle(at,hx,hy);if(cells.some(i=>i<0||!o.allowed[i]||reserved.has(i)||railCells.has(i)))return null;
 const walls=cells.filter(i=>{const x=vertical?(i>>6)-(center>>6):i%64-center%64,y=vertical?i%64-center%64:(i>>6)-(center>>6);return Math.abs(x)===hx||Math.abs(y)===hy;}),doors=[at(-hx,0),at(hx,0)],body=walls.filter(i=>!doors.includes(i));
 if(!canBlock(f,body))return null;for(const i of cells)paint(f,i,wood);for(const i of body)paint(f,i,wood,brick);
 const furnaces=[at(0,-1)],tables=[at(hx>2?1:-1,1)],furniture=[];
 for(const [id,indices]of [['core:obstacle-furnace',furnaces],['core:obstacle-low-table',tables]])for(const i of indices){if(i===center||!open(f,i)||!canBlock(f,[i]))continue;f.objectMap[i]=object(f,id);f.objectCollisionMask[i]=1;furniture.push({index:i,asset:id});}
 for(const i of cells)reserved.add(i);return{center,hx,hy,vertical,cells,walls:body,doors,furniture,required};
}
export function produceRailContent(f,o){
 validateRailContent(o.profile);if(o.typedSource!=null)fail('W05 sealed source cannot claim a Runtime typed witness');const{profile,seed:s,floor}=o;if(f.bounds.width!==64||f.bounds.height!==64||f.bounds.x!==-32||f.bounds.y!==-32||![1,2,3].includes(floor))fail('W05 requires its finite64 window and three Floors');
 const templateIndex=Math.floor(hash(57,1521,s)*16),template=railTemplates(profile.source)[templateIndex],g=railGraph(template),spine=railSpine(g),spineIds=new Set(spine.edges),allowed=Uint8Array.from({length:4096},(_,i)=>Number(writable(f,o,i))),cells=Array.from({length:4096},(_,i)=>i).filter(i=>allowed[i]);
 const readonlyFields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap','protectedRouteMask'],readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!allowed[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const p=palette(f),grass=p.ground('surface-grass'),street=p.ground('surface-cobblestone'),ballast=p.ground('surface-gravel'),wood=p.ground('surface-wood-floor'),owners=biomeOwners(f,['old-street','courtyard','abandoned-yard']);
 const brick=f.wallBindings.length;f.wallBindings.push(normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-brick',appearance:{tint:'#d49472',hsv:{hue:0,saturation:1.1,value:1.35}}}));
 const railBinding=vertical=>{const b=normalizeBinding('floor',{asset:'core:floor-cargo-rail',orientation:vertical?90:0,appearance:{palette:{base:'#9a8669',secondary:'#674e37',line:'#4d5050',accent:'#b29b75',emissive:'#b29b75',outline:'#322e28'}}});let n=f.floorBindings.findIndex(x=>x&&railDigest(x)===railDigest(b));if(n<0){n=f.floorBindings.length;f.floorBindings.push(b);}return n;},railIds=[railBinding(false),railBinding(true)];
 const rasters=new Map([...g.trunks,...g.stubs].map(e=>[e.id,edgeRaster(g,e)])),mainMask=new Uint8Array(4096);for(const id of spine.edges)for(const i of rasters.get(id).cells)mainMask[i]=1;
 const mainCells=cells.filter(i=>mainMask[i]),mainSet=new Set(mainCells),grid=new Uint8Array(4096),railDistance=Array.from({length:4096},(_,i)=>nearest(i,mainCells).distance);
 if(mainCells.length<24)fail('W05 genuine PL25 diameter lacks a substantial owned rail carrier');
 for(const i of cells){const x=i%64-32,y=(i>>6)-32;grid[i]=Number(((x%12)+12)%12<2||((y%12)+12)%12<2);paint(f,i,grid[i]?street:grass);}
 const rail=new Map(),addRail=id=>{const r=rasters.get(id);for(const i of r.cells)if(allowed[i]){rail.set(i,{edge:id,vertical:r.vertical});paint(f,i,railIds[Number(r.vertical)]);}};
 for(const id of spine.edges)addRail(id);
 const reserved=new Set(),hallOptions=[];
 const sourcePoints=[...g.points.values()].filter(p=>p.id.startsWith('point-'));
 for(const i of cells)if(railDistance[i]>=2&&railDistance[i]<=10){let point=null,pointDistance=Infinity;for(const p of sourcePoints){const distance=Math.hypot(p.x+32-i%64,p.y+32-(i>>6));if(distance<pointDistance||distance===pointDistance&&p.id.localeCompare(point.id)<0){point=p;pointDistance=distance;}}
  for(const vertical of[false,true]){const at=frame(i,vertical),area=rectangle(at,4,3);if(area.some(j=>j<0||!allowed[j]||mainSet.has(j)))continue;hallOptions.push({center:i,vertical,area,near:nearest(i,mainCells),sourcePoint:point.id,score:railDistance[i]+pointDistance*.3+hash(i,1522,s)*4});}}
 hallOptions.sort((a,b)=>a.score-b.score||a.center-b.center||Number(a.vertical)-Number(b.vertical));const fit=hallOptions[0];if(!fit)fail('W05 no owned9x7 works envelope beside genuine rail');
 for(const i of fit.area)paint(f,i,ballast);const hall=buildHouse(f,{allowed},{center:fit.center,hx:2+floor-1,hy:floor===3?3:2,vertical:fit.vertical,reserved,railCells:mainSet,wood,brick,required:true});if(!hall)fail('W05 required brick works enclosure cannot preserve real circulation');hall.sourcePoint=fit.sourcePoint;hall.maxEnvelope=fit.area;for(const i of fit.area)reserved.add(i);
 const fromHall=distances(f,hall.center),transferCandidates=cells.filter(i=>railDistance[i]===2&&md(i,hall.center)>=14&&around(i,1).length===9&&around(i,1).every(j=>allowed[j]&&!reserved.has(j)&&!mainSet.has(j))&&fromHall[i]>=14);
 transferCandidates.sort((a,b)=>hash(a,1523,s)-hash(b,1523,s));const transfer=transferCandidates[0];if(transfer===undefined)fail('W05 no real rail-side transfer apron');const apron=around(transfer,1);for(const i of apron){paint(f,i,wood);reserved.add(i);}
 const mainNodes=new Set(spine.nodes),servedNodes=new Set(mainNodes),branches=[],pending=g.trunks.filter(e=>!spineIds.has(e.id));
 for(let round=0;round<40&&pending.length;round++){let changed=false;for(let k=pending.length-1;k>=0;k--){const e=pending[k],a=servedNodes.has(e.a),b=servedNodes.has(e.b);if(!a&&!b)continue;pending.splice(k,1);changed=true;const endpoint=g.points.get(a?e.b:e.a),at=Math.max(0,Math.min(63,Math.round(endpoint.y)+32))*64+Math.max(0,Math.min(63,Math.round(endpoint.x)+32)),r=rasters.get(e.id),legal=r.cells.filter(i=>allowed[i]&&!reserved.has(i)).length/r.cells.length,affinity=1/(1+railDistance[at]/18),prob=(.24+.21*(floor-1))*affinity;
    if(legal===1&&hash(Number(e.id.slice(5)),1524,s)<prob){branches.push(e.id);addRail(e.id);servedNodes.add(e.a);servedNodes.add(e.b);}}
  if(!changed)break;
 }
 for(const e of g.stubs){const r=rasters.get(e.id),legal=r.cells.every(i=>!allowed[i]||!reserved.has(i));if(servedNodes.has(e.a)&&legal&&hash(Number(e.id.split('-')[1]),1525,s)<.20+.18*(floor-1)){branches.push(e.id);addRail(e.id);}}
 const workshops=[],blocks=new Map();for(const point of g.points.values())if(point.id.startsWith('point-')){const bx=Math.floor(point.x/12)*12+32,by=Math.floor(point.y/12)*12+32,key=`${bx}/${by}`;if(!blocks.has(key))blocks.set(key,{bx,by,sourcePoints:[]});blocks.get(key).sourcePoints.push(point.id);}
 for(const[key,block]of [...blocks].sort(([a],[b])=>a.localeCompare(b))){const cx=block.bx+5+Math.floor(hash(block.bx,block.by,s^1526)*3),cy=block.by+5+Math.floor(hash(block.by,block.bx,s^1527)*3);if(cx<5||cx>58||cy<5||cy>58)continue;const center=cy*64+cx,activity=(.40+.14*(floor-1))/(1+railDistance[center]/22);if(hash(block.bx,block.by,s^1528)>=activity)continue;const hx=hash(cx,cy,s^1529)<.5?2:3,hy=hash(cy,cx,s^1530)<.5?2:3,vertical=hash(cx,cy,s^1531)<.5,house=buildHouse(f,{allowed},{center,hx,hy,vertical,reserved,railCells:new Set(rail.keys()),wood,brick});if(house){house.block=key;house.sourcePoints=block.sourcePoints;workshops.push(house);}}
 // Ballast and walkable freight shoulders follow actual laid track. Buildings
 // and protected K2 pavement remain distinct from the authentic Raw source.
 const shoulders=new Set();for(const i of rail.keys())for(const j of adj(i))if(allowed[j]&&!rail.has(j)&&!reserved.has(j)&&open(f,j)){paint(f,j,ballast);shoulders.add(j);}
 const furniture=[];const safeReserved=new Set([...reserved,...rail.keys(),hall.center,transfer]);
 for(const i of cells){if(!open(f,i)||safeReserved.has(i)||adj(i).some(j=>rail.has(j))||railDistance[i]>4||grid[i]||hash(i,1532,s)>.045)continue;if(!canBlock(f,[i]))continue;const id=railDistance[i]<=3?'core:obstacle-cargo-crate':'core:obstacle-barrel-stack';f.objectMap[i]=object(f,id);f.objectCollisionMask[i]=1;furniture.push({index:i,asset:id});}
 // A real blocking freight unit is part of the required transfer meaning.
 const cargo=around(transfer,2).filter(i=>allowed[i]&&open(f,i)&&!safeReserved.has(i)&&!rail.has(i)&&!shoulders.has(i)&&md(i,transfer)>=2&&canBlock(f,[i])).sort((a,b)=>md(a,transfer)-md(b,transfer)||a-b)[0];if(cargo===undefined)fail('W05 transfer apron has no safe physical cargo');f.objectMap[cargo]=object(f,'core:obstacle-cargo-crate');f.objectCollisionMask[cargo]=1;furniture.push({index:cargo,asset:'core:obstacle-cargo-crate',requiredTransfer:true});
 const workCells=new Set([...hall.cells,...workshops.flatMap(h=>h.cells),...apron]);
 for(const i of cells)f.biomeMap[i]=owners[workCells.has(i)||rail.has(i)||shoulders.has(i)?'courtyard':grid[i]?'old-street':'abandoned-yard'];
 const decorations=[],label=p.decor('cargo-label'),leaves=p.decor('leaf-litter');for(const i of cells)if(open(f,i)&&!safeReserved.has(i)&&hash(i,1533,s)<.022){f.decorationMap[i]=shoulders.has(i)?label:leaves;decorations.push(i);}
 const d=distances(f,hall.center),spawn=cells.filter(i=>d[i]>=28&&!reserved.has(i)&&!rail.has(i)&&adj(i).every(j=>open(f,j))).sort((a,b)=>d[b]-d[a]+(hash(a,1534,s)-hash(b,1534,s))*8||a-b)[0];if(spawn===undefined)fail('W05 lacks a distant safe entry');
 const projection={templateIndex,templateId:template.id,spine:{a:spine.a,b:spine.b,edges:spine.edges,nodes:spine.nodes,length:spine.length},branches,allowed:Array.from(allowed),formalLand:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),readonlyFields,readonly,grid:Array.from(grid),railCells:[...rail].map(([index,v])=>({index,...v})),rawOmittedByOwnership:[...new Set([...spine.edges,...branches].flatMap(id=>rasters.get(id).cells))].filter(i=>!allowed[i]),shoulders:[...shoulders],hall,transfer:{index:transfer,apron,cargo,nearestMain:nearest(transfer,mainCells)},workshops,furniture,decorations};
 const rawSource=railSourceReceipt(template),r={schemaVersion:profile.schemaVersion,world:'W05',floor,gameplaySeed:s,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:hall.center,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{'rail-transfer':transfer,'brickworks-hall':hall.center},terrainSeal:terrainFingerprint(f),sourceSha256:railDigest(profile.source),rawSource,projection,projectionSha256:railDigest(projection)};
 f.compatibility={...f.compatibility,historyContent:r};return r;
}
export function verifyRailContent(f,profile,goal,landmarks){
 validateRailContent(profile);const r=f.compatibility?.historyContent,p=r?.projection;if(!r||r.world!=='W05'||r.sourceSha256!==railDigest(profile.source)||r.terrainSeal!==terrainFingerprint(f)||!p||railDigest(p)!==r.projectionSha256||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('W05 terrain/source/Goal seal changed');
 const template=railTemplates(profile.source)[p.templateIndex],g=railGraph(template),spine=railSpine(g);if(p.templateIndex!==Math.floor(hash(57,1521,r.gameplaySeed)*16)||p.templateId!==template.id||railDigest(r.rawSource)!==railDigest(railSourceReceipt(template))||railDigest(p.spine)!==railDigest({a:spine.a,b:spine.b,edges:spine.edges,nodes:spine.nodes,length:spine.length}))fail('W05 genuine selected build source/diameter differs');
 if(p.allowed.some((v,i)=>v!==Number(i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&p.formalLand[i]&&!p.semanticMask[i]&&!f.protectedRouteMask[i]))||railDigest(p.readonly.map(a=>a[0]))!==railDigest(p.allowed.flatMap((v,i)=>v?[]:[i])))fail('W05 complete formal ownership coverage differs');for(const row of p.readonly)for(let k=0;k<p.readonlyFields.length;k++)if(f[p.readonlyFields[k]][row[0]]!==row[k+1])fail('W05 formal G33/K1/K2 protected carrier changed');
 const railCells=new Set(p.railCells.map(x=>x.index));if(railCells.size!==p.railCells.length||new Set(p.branches).size!==p.branches.length||p.branches.some(id=>p.spine.edges.includes(id)))fail('W05 rail source/placement uniqueness lost');for(const c of p.railCells)if(!p.allowed[c.index]||!open(f,c.index)||asset(f,'floor',c.index)!=='core:floor-cargo-rail'||f.floorBindings[f.floorMaterialMap[c.index]].appearance.orientation!==(c.vertical?90:0))fail('W05 physical oriented rail is missing');
 const authentic=new Map([...g.trunks,...g.stubs].map(e=>[e.id,edgeRaster(g,e)])),expected=[...new Set([...p.spine.edges,...p.branches].flatMap(id=>{const v=authentic.get(id);if(!v)fail('W05 invented source edge');return v.cells;}))];if(railDigest(expected.filter(i=>p.allowed[i]).sort((a,b)=>a-b))!==railDigest([...railCells].sort((a,b)=>a-b)))fail('W05 actual laid source projection lost');
 for(const i of p.shoulders)if(!p.allowed[i]||!open(f,i)||mat(f,i)!=='surface-gravel'||!adj(i).some(j=>railCells.has(j)))fail('W05 actual ballast shoulder missing');
 const centers=new Set();for(const [n,h]of [p.hall,...p.workshops].entries()){
  if(!Number.isSafeInteger(h.center)||h.center<0||h.center>=4096||typeof h.vertical!=='boolean'||!Number.isSafeInteger(h.hx)||!Number.isSafeInteger(h.hy)||h.required!==(n===0)||centers.has(h.center))fail('W05 workshop enclosure identity/uniqueness lost');centers.add(h.center);
  const at=frame(h.center,h.vertical),expectedCells=rectangle(at,h.hx,h.hy),expectedDoors=[at(-h.hx,0),at(h.hx,0)],expectedWalls=expectedCells.filter(i=>{const x=h.vertical?(i>>6)-(h.center>>6):i%64-h.center%64,y=h.vertical?i%64-h.center%64:(i>>6)-(h.center>>6);return (Math.abs(x)===h.hx||Math.abs(y)===h.hy)&&!expectedDoors.includes(i);});
  if(railDigest(expectedCells)!==railDigest(h.cells)||railDigest(expectedDoors)!==railDigest(h.doors)||railDigest(expectedWalls)!==railDigest(h.walls)||h.cells.some(i=>i<0||!p.allowed[i]||railCells.has(i)))fail('W05 actual workshop rectangle/enclosure differs');
  if(n){const bx=Math.floor((h.center%64-32)/12)*12+32,by=Math.floor(((h.center>>6)-32)/12)*12+32,pointIds=[...g.points.values()].filter(p=>p.id.startsWith('point-')&&Math.floor(p.x/12)*12+32===bx&&Math.floor(p.y/12)*12+32===by).map(p=>p.id);if(![2,3].includes(h.hx)||![2,3].includes(h.hy)||h.block!==`${bx}/${by}`||!pointIds.length||railDigest(pointIds)!==railDigest(h.sourcePoints)||h.cells.some(i=>i%64<bx||i%64>=bx+12||(i>>6)<by||(i>>6)>=by+12))fail('W05 workshop is detached from a real source-containing G33 block');}
  else if(!g.points.has(h.sourcePoint)||!h.sourcePoint.startsWith('point-')||railDigest(rectangle(at,4,3))!==railDigest(h.maxEnvelope))fail('W05 required works source/envelope differs');
  for(const i of h.walls)if(!f.wallMask[i]||(f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-brick'||f.wallBindings[f.wallMaterialMap[i]]?.appearance?.tint!=='#d49472'))fail('W05 actual brick enclosure missing');
  for(const i of h.cells.filter(i=>!h.walls.includes(i)))if(!open(f,i)&&!h.furniture.some(a=>a.index===i)||mat(f,i)!=='surface-wood-floor')fail('W05 physical workshop interior/door missing');
  for(const i of h.doors)if(!open(f,i))fail('W05 real workshop doorway closed');
  const expectedFurniture=[{index:at(0,-1),asset:'core:obstacle-furnace'},{index:at(h.hx>2?1:-1,1),asset:'core:obstacle-low-table'}];if(railDigest(h.furniture)!==railDigest(expectedFurniture))fail('W05 real workshop kiln/workbench inventory differs');
  for(const a of h.furniture)if(f.objectBindings[f.objectMap[a.index]]?.asset!==a.asset||!f.objectCollisionMask[a.index])fail('W05 real kiln/workbench missing');
 }
 if(p.hall.hx!==r.floor+1||p.hall.hy!==(r.floor===3?3:2)||p.hall.furniture.filter(a=>a.asset==='core:obstacle-furnace').length!==1)fail('W05 actual industrial Depth/required kiln lost');
 if(new Set(p.furniture.map(a=>a.index)).size!==p.furniture.length)fail('W05 freight uniqueness lost');
 for(const a of p.furniture)if(!f.objectCollisionMask[a.index]||f.objectBindings[f.objectMap[a.index]]?.asset!==a.asset)fail('W05 actual freight disappeared');if(p.transfer.apron.length!==9||p.transfer.apron.some(i=>!open(f,i)||mat(f,i)!=='surface-wood-floor')||p.transfer.nearestMain.distance!==2||!p.furniture.some(x=>x.index===p.transfer.cargo&&x.requiredTransfer))fail('W05 rail transfer context lost');
 const expectedGrid=Array.from({length:4096},(_,i)=>p.allowed[i]?Number((((i%64-32)%12)+12)%12<2||(((((i>>6)-32)%12)+12)%12)<2):0);if(railDigest(expectedGrid)!==railDigest(p.grid))fail('W05 world-origin12-cell streets changed');
 const uses=biomeOwners(f,['old-street','courtyard','abandoned-yard']),workCells=new Set([...p.hall.cells,...p.workshops.flatMap(h=>h.cells),...p.transfer.apron]),shoulders=new Set(p.shoulders);for(let i=0;i<4096;i++)if(p.allowed[i]){const use=workCells.has(i)||railCells.has(i)||shoulders.has(i)?'courtyard':p.grid[i]?'old-street':'abandoned-yard';if(f.biomeMap[i]!==uses[use])fail('W05 Biome does not match actual rail/work/street land use');}
 if(railDigest(around(p.transfer.index,1))!==railDigest(p.transfer.apron)||p.transfer.apron.some(i=>!p.allowed[i])||!around(p.transfer.index,2).includes(p.transfer.cargo)||md(p.transfer.cargo,p.transfer.index)<2)fail('W05 real transfer footprint/cargo relation differs');
 const d=distances(f,r.spawnIndex),biomes=new Map();for(let i=0;i<4096;i++)if(d[i]>=0)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);const total=[...biomes.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/total]));if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||d[r.destinationIndex]<24||p.railCells.length<24)fail('W05 three real land uses/industrial distance/rail carrier lost');
 for(const h of [p.hall,...p.workshops])for(const i of h.doors)if(d[i]<0)fail('W05 workshop door is unreachable');
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],record=landmarks?.landmarks?.find(x=>x.id===place.id),a=f.objectBindings[f.objectMap[i]]?.asset;if(!record?.reachable||!open(f,i)||d[i]<0||a!==place.asset)fail('W05 physical required place unreachable');return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset:a};});
 return{status:'POSTWRITE_VERIFIED',world:'W05',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,finalMapSha256:goal.finalMapSHA,rail:{cells:p.railCells.length,mainSourceEdges:p.spine.edges.length,branchSourceEdges:p.branches.length,shoulders:p.shoulders.length,omittedOwned:p.rawOmittedByOwnership.length},hall:{center:p.hall.center,width:p.hall.hx*2+1,height:p.hall.hy*2+1,walls:p.hall.walls.length,doors:p.hall.doors.length,furniture:p.hall.furniture},workshops:p.workshops.length,freight:p.furniture.length,biomeCount:biomes.size,biomeShares:shares,places};
}
