// W02: consumes the actual compiler-pinned PL07 Raw typed output. Its connected
// path raster defines the open chamber/bank skeleton; no endpoint is read until
// terrain has finished. Formal G24 water and semantic owners remain untouched.
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {mmeSha256Hex,canonicalMMESerialize} from './mme-contract.js';
import {palette,paint,hash,field,writable,open,selectJourney,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const fail=m=>{const e=Error(m);e.code='E_WORLD_TREE_CONTENT';throw e;};
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const rootAt=(f,i)=>!!(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root');
const waterAt=(f,i)=>!!(f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??''));
const rawSha=output=>mmeSha256Hex(canonicalMMESerialize({type:output.type,bounds:output.value.bounds,width:output.value.width,height:output.value.height,data:Array.from(output.value.data)}));
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
export function aquiferGeometry(f,index){let roots=0,water=0,mycelial=0,walkable=0,turns=0,junctions=0;for(const i of around(index,5)){roots+=Number(rootAt(f,i));water+=Number(waterAt(f,i));if(!open(f,i))continue;walkable++;mycelial+=Number(f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-swamp');const dirs=adjacent(i).filter(j=>open(f,j));if(dirs.length===2&&Math.abs(dirs[0]-dirs[1])!==2&&Math.abs(dirs[0]-dirs[1])!==128)turns++;if(dirs.length===3)junctions++;}return{rootWalls:roots,waterCells:water,mycelialCells:mycelial,walkable,turns,junctions};}
export function produceRootAquifer(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask')fail('W02 genuine bounded PL07 source missing');
 const network=Uint8Array.from(raw.value.data),networkDistance=distanceField(network),waterMask=Uint8Array.from({length:4096},(_,i)=>!o.landMask[i]&&waterAt(f,i)),waterDistance=distanceField(waterMask);
 const p=palette(f),shade=p.ground('surface-forest-floor'),fungus=p.ground('surface-swamp'),bank=p.ground('surface-sand'),root=p.wall('wall-root');
 const mushroom=p.decor('small-mushroom'),stone=p.decor('pebble-cluster'),leaf=p.decor('leaf-litter');
 const owners=biomeOwners(f,['root-shade','mycelial-soil','root-water']);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 // Moisture follows actual sea distance plus the connected PL07 fissures.
 // Quantile boundaries preserve useful ecological extent while their irregular
 // shapes follow geology, rather than placing equal rectangular Biomes.
 const wetScore=i=>waterDistance[i]+networkDistance[i]*.8+field(i%64,i>>6,s^7901,12)*7;
 const wet=cells.slice().sort((a,b)=>wetScore(a)-wetScore(b)||a-b),banks=new Set(wet.slice(0,Math.floor(wet.length*.30)));
 const fungalScore=i=>field(i%64,i>>6,s^1361,9)*12-networkDistance[i]*.7+(floor-1)*.5;
 const moist=cells.filter(i=>!banks.has(i)).sort((a,b)=>fungalScore(b)-fungalScore(a)||a-b),fungal=new Set(moist.slice(0,Math.floor(cells.length*(.29+(floor-1)*.025))));
 const candidates=[];
 // G24 can contain separate shore islands. Preserve the largest broad cave
 // bank while small detached pockets receive denser root substrate; this
 // changes no coastline and never creates an endpoint-directed causeway.
 const component=new Int16Array(4096).fill(-1),components=[];
 for(let i=0;i<4096;i++)if(component[i]<0&&(open(f,i)||writable(f,o,i))){const id=components.length,q=[i];component[i]=id;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(component[j]<0&&(open(f,j)||writable(f,o,j))){component[j]=id;q.push(j);}const xs=q.map(j=>j%64),ys=q.map(j=>j>>6);components.push({id,size:q.length,broad:Math.max(...xs)-Math.min(...xs)>=20&&Math.max(...ys)-Math.min(...ys)>=20});}
 const major=components.filter(c=>c.broad).sort((a,b)=>b.size-a.size)[0]?.id??components.sort((a,b)=>b.size-a.size)[0]?.id;
 for(const i of cells){const x=i%64,y=i>>6,kind=banks.has(i)?'root-water':fungal.has(i)?'mycelial-soil':'root-shade';
   const mat=kind==='root-water'?bank:kind==='mycelial-soil'?fungus:shade;
   paint(f,i,mat,0,hash(x,y,s^55)<(kind==='mycelial-soil'?.25:.07)?kind==='mycelial-soil'?mushroom:kind==='root-water'?stone:leaf:0);f.biomeMap[i]=owners[kind];
   // Wide PL07 junction chambers and the wettest shore are kept open. Roots
   // thicken into dry unmarked substrate with Depth. Candidate acceptance
   // preserves local connectivity; no route-to-goal carving is performed.
   if(networkDistance[i]>5-floor&&waterDistance[i]>2&&field(x,y,s^993,7)>(component[i]===major?.70:.38)-(floor-1)*.045)candidates.push(i);
 }
 let rootCells=0;
 for(const i of candidates.sort((a,b)=>hash(a,731,s)-hash(b,731,s))){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),seen=new Set(ns.slice(0,1)),q=[...seen];for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}if(ns.every(j=>seen.has(j))){paint(f,i,shade,root,0);rootCells++;}}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const rootNear=i=>around(i,5).filter(j=>rootAt(f,j)).length;
 const choose=(score,used,min=0)=>safe.filter(i=>d[i]>=min&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)).map(i=>({i,score:score(i)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
 const primary=choose(i=>rootNear(i)*2+networkDistance[i]*.2+Math.min(d[i],60)*.1,new Set([spawnIndex]),28),used=new Set([spawnIndex,primary]);
 const mycelial=choose(i=>aquiferGeometry(f,i).mycelialCells+Math.min(d[i],40)*.05,used);used.add(mycelial);
 const aquifer=choose(i=>aquiferGeometry(f,i).waterCells*3-waterDistance[i]*3+Math.min(d[i],40)*.1,used);
 if([spawnIndex,primary,mycelial,aquifer].some(i=>i===undefined)||rootCells<30||rootNear(primary)<5||aquiferGeometry(f,mycelial).mycelialCells<12||aquiferGeometry(f,aquifer).waterCells<5)fail('W02 root/chamber/mycelium/aquifer did not physically materialize');
 const landmarkIndices={'underground-root':primary,'mycelial-layer':mycelial,'underground-water':aquifer};
 const rawOutputHash=rawSha(raw),projectedNetworkCells=cells.filter(i=>network[i]).length;
 f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:mmeSha256Hex(canonicalMMESerialize(profile.source)),rootCells,
  rawSource:{pipelineId:'PL07',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawOutputHash,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,budgetRevision:'pl07-w02-bounded-v1',rawBounds:raw.value.bounds,rawConnectionCells:network.reduce((a,b)=>a+b,0),projectedNetworkCells},
  networkRows:Array.from({length:64},(_,y)=>Array.from(network.slice(y*64,y*64+64)).join('')),networkOpenCells:Array.from({length:4096},(_,i)=>i).filter(i=>network[i]&&open(f,i)).length,
  semantics:'PL07 connected fissures and junction chambers; blocked formal aquifer, walkable mineral banks, moisture-conditioned mycelial floor; no diving'}};
 for(const i of [...Object.values(landmarkIndices),spawnIndex])f.decorationMap[i]=0;
 return f.compatibility.worldTreeContent;
}
export function verifyRootAquifer(f,profile,goal,landmarks){
 const r=f.compatibility?.worldTreeContent;
 if(!r||r.world!=='W02'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==mmeSha256Hex(canonicalMMESerialize(profile.source)))fail('aquifer terrain/source seal differs from final channels');
 if(k1FinalMapSHA(f)!==goal?.finalMapSHA)fail('aquifer final channels differ from the certified physical map');
 if(goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('aquifer objective detached from final map');
 const embedded={type:'binary-mask',value:{bounds:r.rawSource?.rawBounds,width:64,height:64,data:Uint8Array.from((r.networkRows??[]).join(''),Number)}};
 if(!Array.isArray(r.networkRows)||r.networkRows.length!==64||r.networkRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x))||rawSha(embedded)!==r.rawSource?.outputHash||r.rawSource?.nodeOrder?.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask')fail('aquifer Raw source witness changed');
 const d=distances(f,r.spawnIndex),counts={},biomes=new Map();let roots=0,waterCells=0,networkOpenCells=0;
 for(let i=0;i<4096;i++){roots+=Number(rootAt(f,i));waterCells+=Number(waterAt(f,i));if(open(f,i)){const mat=f.floorBindings[f.floorMaterialMap[i]]?.material;counts[mat]=(counts[mat]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);networkOpenCells+=Number(r.networkRows[i>>6][i%64]==='1');}}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);
 if(roots<30||waterCells<30||(counts['surface-swamp']||0)<30||(counts['surface-sand']||0)<30||biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||networkOpenCells<10||networkOpenCells!==r.networkOpenCells)fail('aquifer physical ecology or PL07 projection missing '+JSON.stringify({roots,waterCells,counts,biomes:[...biomes],networkOpenCells,expected:r.networkOpenCells}));
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],a=f.objectBindings[f.objectMap[i]],record=landmarks?.landmarks?.find(x=>x.id===place.id),geometry=aquiferGeometry(f,i);if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||a?.asset!==place.asset||!record?.reachable)fail('required aquifer place missing/unreachable: '+place.id);if(place.id==='underground-root'&&geometry.rootWalls<5||place.id==='mycelial-layer'&&geometry.mycelialCells<12||place.id==='underground-water'&&geometry.waterCells<5)fail('aquifer marker lost its physical context: '+place.id);return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],rootsNearby:geometry.rootWalls,geometry,asset:a.asset};});
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rootCells:roots,waterCells,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places,rawSource:r.rawSource,networkOpenCells,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA};
}
