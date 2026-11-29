// Airless impact terrain and small pressure modules have different ownership.
// The G11 passability, real relief, K1/K2 and protected cells are retained.
// A complete PL31 shell is admitted only on an existing connected shelf.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, open, distances, terrainFingerprint, biomeOwners } from './mme-nature-fields.js';
const W=64,N=W*W,digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),seals=new WeakMap();
const fail=message=>{const e=Error(`T17 lunar base: ${message}`);e.code='E_PLANET_CONTENT';throw e;};
export const lunarNeighbors=i=>[i%W?i-1:-1,i%W<W-1?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
const ns=lunarNeighbors;
export function lunarAround(i,r=1) { const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a; }
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*W+x+n%w);
const dirs={north:-W,south:W,west:-1,east:1};
const readonlyKeys=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap'];
const floorAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]],wallAt=(f,i)=>f.wallBindings[f.wallMaterialMap[i]];
export function lunarDoors(t) {
  const out=[];
  for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++) {
    const v=Number(t.rows[y][x]),normal=v===2&&y===0?'north':v===3&&y===t.height-1?'south':v===4&&x===0?'west':v===5&&x===t.width-1?'east':null;
    if(normal)out.push({x,y,normal,rawValue:v});
  }
  return out;
}
export function lunarTemplateComponents(t) {
  const seen=new Set(),out=[];
  for(let n=0;n<t.width*t.height;n++)if(t.rows[Math.floor(n/t.width)][n%t.width]!=='0'&&!seen.has(n)) {
    const q=[n];seen.add(n);
    for(let h=0;h<q.length;h++) {const i=q[h],x=i%t.width,y=Math.floor(i/t.width);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<t.width&&y+dy>=0&&y+dy<t.height){const j=i+dx+dy*t.width;if(t.rows[y+dy][x+dx]!=='0'&&!seen.has(j)){seen.add(j);q.push(j);}}}
    out.push({cells:q,doors:lunarDoors(t).filter(d=>q.includes(d.y*t.width+d.x))});
  }
  return out;
}
function canBlock(f,i) {
  const adjacent=ns(i).filter(j=>open(f,j));if(!adjacent.length)return false;
  const domain=new Set(lunarAround(i,2)),q=[adjacent[0]],seen=new Set(q);
  for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
  return adjacent.every(j=>seen.has(j));
}
function bind(f,kind,raw) {
  const value=normalizeBinding(kind,raw),bindings=f[`${kind}Bindings`];if(!bindings.length)bindings.push(null);
  let id=bindings.findIndex(x=>JSON.stringify(x)===JSON.stringify(value));if(id<0){id=bindings.length;bindings.push(value);}return id;
}
function put(f,i,asset) { f.objectMap[i]=bind(f,'object',{asset,collision:'passable'});f.objectCollisionMask[i]=0;f.decorationMap[i]=0; }
const quantile=(sorted,q)=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))];
export function produceLunarBase(f,o) {
  const {profile,seed,floor}=o;
  if(f.bounds.width!==W||f.bounds.height!==W||![1,2,3].includes(floor)||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('finite full64 G11 carrier required');
  const elevationEntry=Object.entries(o.view.fieldSnapshots).find(([id,v])=>id.endsWith('-elevation')||v.value.kind==='elevation'||v.value.fieldKind==='elevation');
  if(!elevationEntry||elevationEntry[1].value.data.length!==N)fail('genuine crater elevation absent');
  const elevation=Array.from(elevationEntry[1].value.data),slope=elevation.map((v,i)=>Math.max(...ns(i).map(j=>Math.abs(v-elevation[j]))));
  const originalOpen=Uint8Array.from({length:N},(_,i)=>Number(open(f,i))),protectedRoute=Array.from(f.protectedRouteMask);
  const free=Uint8Array.from({length:N},(_,i)=>Number(i%W>1&&i%W<62&&(i>>6)>1&&(i>>6)<62&&o.landMask[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i]));
  const cells=Array.from({length:N},(_,i)=>i).filter(i=>free[i]);if(cells.length<600)fail('crater has insufficient preexisting connected shelves');
  const readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyKeys.map(k=>f[k][i])]);
  const p=palette(f),dust=p.ground('surface-ash'),talus=p.ground('surface-gravel'),rock=p.ground('surface-rough-rock'),deck=p.floorAsset('core:floor-pressure-deck'),cable=p.floorAsset('core:floor-cable-tray');
  const cliff=p.wall('wall-cliff-rock'),bulkhead=bind(f,'wall',{asset:'core:wall-pressure-bulkhead',appearance:{palette:{base:'#b7bac2',secondary:'#e6e8e9',line:'#3c465b',outline:'#171d2b'}}});
  const pebble=p.decor('pebble-cluster'),grit=p.decor('rubble'),wire=p.decor('floor-cable');
  const owners=biomeOwners(f,['regolith-flat','exposed-bedrock','sheltered-deposit','artificial-surface']);
  const terrainScore=cells.map(i=>[i,elevation[i]*.72+slope[i]*.9+field(i%W,i>>6,seed^17021,19)*.08]);
  const sorted=terrainScore.map(v=>v[1]).sort((a,b)=>a-b),low=quantile(sorted,[.35,.46,.27][floor-1]),high=quantile(sorted,[.74,.62,.69][floor-1]),score=new Map(terrainScore),habitats=[];
  for(const i of cells) {
    const k=score.get(i)<low?'sheltered-deposit':score.get(i)>high?'exposed-bedrock':'regolith-flat';
    paint(f,i,k==='exposed-bedrock'?rock:k==='sheltered-deposit'?talus:dust);f.biomeMap[i]=owners[k];habitats.push([i,k]);
  }
  const templates=profile.source.templates.filter(t=>lunarTemplateComponents(t).every(c=>c.doors.length>0));
  if(!templates.length)fail('PL31 offers no complete externally accessible shell');
  const reserved=new Uint8Array(N),occupied=new Uint8Array(N),units=[];
  // The shelf score is actual low local slope next to a higher crater shoulder.
  // Different seeds select distinct good shelves; no fixed radial base layout.
  const candidates=cells.filter(i=>i%W>3&&i%W<52&&(i>>6)>3&&(i>>6)<52).map(i=>({i,shelf:(Math.max(...lunarAround(i,7).map(j=>elevation[j]))-elevation[i])*.8-slope[i]*2+hash(i,17031,seed)*.16})).sort((a,b)=>b.shelf-a.shelf||a.i-b.i);
  const trialOrder=candidates.map(c=>c.i);
  for(const origin of trialOrder) {
    if(units.length && hash(origin,17032,seed^floor)>.0012*[1,1.9,.55][floor-1])continue;
    const x=origin%W,y=origin>>6;
    const fits=templates.filter(t=>x+t.width<61&&y+t.height<61&&rect(x-1,y-1,t.width+2,t.height+2).every(j=>free[j]&&!reserved[j]&&open(f,j)));
    if(!fits.length)continue;
    const t=fits[Math.floor(hash(origin,17033,seed^floor*313)*fits.length)],body=rect(x,y,t.width,t.height),halo=rect(x-1,y-1,t.width+2,t.height+2).filter(j=>!body.includes(j));
    const u={id:`habitat-${origin}`,templateId:t.id,x,y,width:t.width,height:t.height,cells:body,halo,use:units.length?'support':'survey',shelfElevation:body.reduce((n,j)=>n+elevation[j],0)/body.length,maximumOriginalSlope:Math.max(...body.map(j=>slope[j])),shoulderRelief:Math.max(...lunarAround(origin,7).map(j=>elevation[j]))-elevation[origin]};
    u.doors=lunarDoors(t).map(d=>{const threshold=(y+d.y)*W+x+d.x,delta=dirs[d.normal];return {...d,threshold,inside:threshold-delta,approach:threshold+delta};});
    for(const j of [...body,...halo])reserved[j]=1;for(const j of body)occupied[j]=units.length+1;units.push(u);
    // Geometric packing and a bounded candidate list, rather than a requested
    // optional building count, terminate this finite placement process.
  }
  if(!units.length)fail('no genuine complete PL31 pressure base fits an actual shelf');
  const sourceCells=[];
  for(const u of units) {
    const t=templates.find(t=>t.id===u.templateId);
    for(const[n,i]of u.cells.entries()) {const v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);paint(f,i,u.use==='survey'?deck:cable,v===0?bulkhead:0);f.biomeMap[i]=owners['artificial-surface'];sourceCells.push([i,v,u.id,n]);}
    for(const i of u.halo){paint(f,i,talus);f.biomeMap[i]=owners['sheltered-deposit'];}
  }
  // Break up the high impact shoulder with source-relief-conditioned rock.
  // Local joins retain the natural walkable network and all original routes.
  const rimRocks=[];
  const rockCandidates=cells.filter(i=>!reserved[i]&&score.get(i)>high&&field(i%W,i>>6,seed^17041,8)>[.49,.40,.58][floor-1]).sort((a,b)=>score.get(b)-score.get(a)||a-b);
  for(const i of rockCandidates)if(canBlock(f,i)){paint(f,i,rock,cliff);f.biomeMap[i]=owners['exposed-bedrock'];rimRocks.push(i);}
  // Small secondary impact bowls are conditional local interruptions. They
  // may be absent, overlap or share a rim. Their low sides remain traversable.
  const bowls=[],bowlRocks=[];
  for(const i of trialOrder) {
    if(reserved[i]||!open(f,i)||hash(i,17043,seed)>.0017||field(i%W,i>>6,seed^17044,17)<.4||bowls.some(b=>Math.hypot(b.x-i%W,b.y-(i>>6))<b.radius+3))continue;
    const radius=2+hash(i,17045,seed)*4,angle=hash(i,17046,seed)*Math.PI*2,b={x:i%W,y:i>>6,radius,angle,cells:[],rim:[]};
    for(const j of lunarAround(i,Math.ceil(radius+1)))if(free[j]&&!reserved[j]) {
      const dx=j%W-b.x,dy=(j>>6)-b.y,r=Math.hypot(dx,dy),sun=dx*Math.cos(angle)+dy*Math.sin(angle);
      if(r<radius*.72&&open(f,j)){paint(f,j,talus);f.biomeMap[j]=owners['sheltered-deposit'];b.cells.push(j);}
      else if(r>=radius*.82&&r<=radius+1&&sun>0&&canBlock(f,j)){paint(f,j,rock,cliff);f.biomeMap[j]=owners['exposed-bedrock'];b.rim.push(j);bowlRocks.push(j);}
    }
    if(b.cells.length)bowls.push(b);
  }
  // Existing open paths provide optional cable runs; no corridor is excavated.
  const exterior=[],equipment=[];
  const survey=units[0],targetCandidates=survey.cells.filter(i=>open(f,i)&&ns(i).every(j=>open(f,j)));
  if(!targetCandidates.length)fail('real PL31 survey module has no safe console clearance');
  const mainDoor=survey.doors[0],dMain=distances(f,mainDoor.approach);
  for(const u of units.slice(1)) {
    const starts=u.doors.map(d=>d.approach).filter(i=>dMain[i]>=0),start=starts.sort((a,b)=>dMain[a]-dMain[b]||a-b)[0];
    if(start===undefined)fail('support module is disconnected from the survey base');
    const path=[start];let current=start;
    for(let h=0;h<N&&dMain[current]>0;h++){const next=ns(current).filter(i=>dMain[i]===dMain[current]-1).sort((a,b)=>hash(a,17051,seed)-hash(b,17051,seed))[0];if(next===undefined)fail('natural module approach chain broke');current=next;path.push(current);}
    for(const i of path)if(free[i]&&!occupied[i]&&open(f,i)){f.decorationMap[i]=wire;exterior.push(i);}
  }
  const doorSet=new Set(units.flatMap(u=>u.doors.flatMap(d=>[d.inside,d.threshold,d.approach])));
  for(const u of units)for(const i of u.cells)if(open(f,i)&&!doorSet.has(i)&&ns(i).filter(j=>open(f,j)).length>=3&&hash(i,17053,seed)<(u.use==='survey'?.09:.17)){const asset=u.use==='survey'?'core:obstacle-navigation-console':'core:obstacle-locker-bank';put(f,i,asset);equipment.push({index:i,asset,unitId:u.id});}
  const details=[];
  for(const i of cells)if(!reserved[i]&&open(f,i)&&hash(i,17055,seed)<.025&&slope[i]>.002){f.decorationMap[i]=field(i%W,i>>6,seed^17057,11)>.56?grit:pebble;details.push(i);}
  const safe=cells.filter(i=>!occupied[i]&&!reserved[i]&&open(f,i)&&ns(i).every(j=>open(f,j))),targetOrder=targetCandidates.sort((a,b)=>hash(a,17061,seed)-hash(b,17061,seed));let spawnIndex,destinationIndex;
  for(const target of targetOrder) {const d=distances(f,target),entries=safe.filter(i=>d[i]>=40).sort((a,b)=>Math.abs(d[a]-60)-Math.abs(d[b]-60)||hash(a,17063,seed)-hash(b,17063,seed));if(entries.length){spawnIndex=entries[0];destinationIndex=target;break;}}
  if(spawnIndex===undefined)fail('distant lunar surface approach to a real survey interior absent');
  for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
  // Presentation-only airless successor. The old G11 nonland mask remains a
  // nontraversable impact-shadow exclusion. Water/coast labels in legacy Raw
  // are explicitly retained as provenance, never represented as lunar oceans.
  const appearance=[];
  const barrenFloor=bind(f,'floor',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-ash',appearance:{tint:'#a4a7b0'}});
  const shadow=bind(f,'wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-cliff-rock',appearance:{tint:'#242838'}});
  for(let i=0;i<N;i++)if(!free[i]) {
    const changes={index:i};
    if(f.wallMask[i] && (wallAt(f,i)?.material?.includes('water')||wallAt(f,i)?.asset?.includes('coral'))){changes.oldWall=f.wallMaterialMap[i];f.wallMaterialMap[i]=shadow;}
    if(open(f,i)&&floorAt(f,i)?.material && !floorAt(f,i).material.includes('metal')){changes.oldFloor=f.floorMaterialMap[i];f.floorMaterialMap[i]=barrenFloor;}
    const ob=f.objectBindings[f.objectMap[i]]?.asset,decor=f.decorationBindings[f.decorationMap[i]]?.asset;
    if(ob&&/coral|seaweed|kelp|seashell/.test(ob)){changes.oldObject=f.objectMap[i];f.objectMap[i]=bind(f,'object',{asset:'core:obstacle-desert-rock-spire',collision:f.objectCollisionMask[i]?'blocking':'passable'});}
    if(decor&&/coral|seaweed|kelp|seashell/.test(decor)){changes.oldDecoration=f.decorationMap[i];f.decorationMap[i]=0;}
    if(Object.keys(changes).length>1)appearance.push(changes);
  }
  // Update the declared readonly channels only for the named appearance map;
  // collision/passability and ownership never receive this exception.
  const readonlyAppearance=readonly.map(row=>[row[0],...readonlyKeys.map(k=>f[k][row[0]])]);
  const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],seed,spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),landMask:Array.from(o.landMask),originalOpen:Array.from(originalOpen),protectedRoute,readonly:readonlyAppearance,originalReadonly:readonly,appearance,elevation,elevationResource:elevationEntry[0],slope,habitatThresholds:{low,high},habitats,units,sourceCells,rimRocks,bowls,bowlRocks,exterior,equipment:equipment.filter(e=>e.index!==destinationIndex&&e.index!==spawnIndex),details,authority:'G11 original passability/relief/K1/K2/protected cells retained; complete build-time Boundary WFC module translations on low-slope crater shoulders; optional modules/secondary impact bowls; new airless appearance map preserves collision and ownership, legacy macro-water labels are audit provenance rather than lunar liquid.'};
  f.compatibility={...f.compatibility,planetContent:r};seals.set(f,digest(r));return r;
}
export function verifyLunarBase(f,p,g,l) {
  const r=f.compatibility?.planetContent;
  if(!r||r.world!=='W01'||seals.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*W+g.spawn.x!==r.spawnIndex||g.target.y*W+g.target.x!==r.destinationIndex)fail('authenticated source/terrain/goal parent changed');
  for(const row of r.readonly)for(let n=0;n<readonlyKeys.length;n++)if(f[readonlyKeys[n]][row[0]]!==row[n+1])fail('unowned formal carrier changed');
  for(const row of r.originalReadonly)for(const k of['floorMask','wallMask','objectCollisionMask','biomeMap'])if(f[k][row[0]]!==row[readonlyKeys.indexOf(k)+1])fail('airless appearance altered original collision or biome ownership');
  const d=distances(f,r.spawnIndex),doors=[];
  for(const u of r.units) {
    const t=p.source.templates.find(t=>t.id===u.templateId);if(!t||u.cells.length!==t.width*t.height)fail('complete source shell missing');
    for(const[n,i]of u.cells.entries()) {const v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);if(i!==(u.y+Math.floor(n/t.width))*W+u.x+n%t.width||Boolean(f.wallMask[i])!==(v===0)||Boolean(f.floorMask[i])!==(v!==0)||v===0&&wallAt(f,i)?.asset!=='core:wall-pressure-bulkhead'||v!==0&&floorAt(f,i)?.asset!==(u.use==='survey'?'core:floor-pressure-deck':'core:floor-cable-tray')||!r.originalOpen[i]||!r.landMask[i]||r.protectedRoute[i])fail('whole genuine WFC shell or original shelf support changed');}
    for(const door of u.doors){if(t.rows[door.y][door.x]!==String(door.rawValue)||[door.inside,door.threshold,door.approach].some(i=>!open(f,i)||d[i]<0))fail('actual directional entrance or its natural exterior approach lost');doors.push(door);}
  }
  for(const i of [...r.rimRocks,...r.bowlRocks])if(!f.wallMask[i]||wallAt(f,i)?.material!=='wall-cliff-rock'||!r.originalOpen[i]||!r.landMask[i]||r.protectedRoute[i])fail('actual original-relief impact rim body lost');
  for(const i of r.exterior)if(!open(f,i)||d[i]<0)fail('natural exterior cable approach disconnected');
  for(const e of r.equipment)if(f.objectBindings[f.objectMap[e.index]]?.asset!==e.asset||f.objectCollisionMask[e.index])fail('real survey/support equipment lost');
  const counts={},materials={};
  for(let i=0;i<N;i++) {
    if(r.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]||d[i]<0))fail('formal route lost');
    if(!r.landMask[i]&&open(f,i)&&!r.originalOpen[i])fail('impact-shadow exclusion was filled');
    if(open(f,i)&&d[i]>=0){counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const m=floorAt(f,i)?.material??floorAt(f,i)?.asset;materials[m]=(materials[m]??0)+1;}
    if(/coral|seaweed|kelp|seashell/.test(f.objectBindings[f.objectMap[i]]?.asset??'')||/coral|seaweed|kelp|seashell/.test(f.decorationBindings[f.decorationMap[i]]?.asset??''))fail('marine decoration leaked into airless World');
  }
  const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total]));
  const proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),survey=r.units.find(u=>u.use==='survey');
  if(!survey?.cells.includes(r.destinationIndex)||!proof?.reachable||d[r.destinationIndex]<40||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(v=>v>=.03).length<3)fail('real distant pressure-base landmark or three substantial habitats lost');
  return {status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,terrainSeal:r.terrainSeal,finalMapSha256:g.finalMapSHA,biomeShares:shares,materials,units:r.units.map(u=>({id:u.id,templateId:u.templateId,x:u.x,y:u.y,width:u.width,height:u.height,use:u.use,shelfElevation:u.shelfElevation,maximumOriginalSlope:u.maximumOriginalSlope,shoulderRelief:u.shoulderRelief})),sourceCells:r.sourceCells.length,directionalDoors:doors.length,rimRockCells:r.rimRocks.length,secondaryImpactBowls:r.bowls.map(b=>({x:b.x,y:b.y,radius:b.radius,openCells:b.cells.length,rimCells:b.rim.length})),optionalCableCells:r.exterior.length,optionalEquipment:r.equipment.length,optionalDetails:r.details.length,habitatThresholds:r.habitatThresholds,elevationResource:r.elevationResource,elevationSha256:digest(r.elevation),airlessAppearanceCells:r.appearance.length,preservedCarrierCells:r.readonly.length,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],runtimeWFC:false,source:p.source.templates.map(t=>({id:t.id,rawOutputHash:t.rawOutputHash,buildSeed:t.buildSeed,definitionHash:t.definitionHash,work:t.work}))};
}
