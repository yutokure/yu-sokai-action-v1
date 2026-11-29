import { verifyTerrainSeal } from './mme-nature-fields.js';
import { produceRecoveryV2 } from './mme-nature-recovery-v2.js';
import { normalizeBinding } from '../core-visuals/bindings.js';

// A stable burn front retreats across the same terrain. Seed perturbs its edge;
// Floor changes the ecological thresholds and physical vegetation, never seed.
export function produceRecoveryLandscape(f,options) {
  if(options.profile.schemaVersion==='t01-nature-content-v2')return produceRecoveryV2(f,options);
  const {profile,landMask,semanticMask,seed,floor}=options;
  const add=(kind,raw)=>{const table=f[`${kind}Bindings`],v=normalizeBinding(kind,raw);let i=table.findIndex((r,i)=>i>0&&JSON.stringify(r)===JSON.stringify(v));if(i<0){i=table.length;table.push(v);}return i;};
  const tile=(kind,id)=>add(kind,{materialSet:'yu-standard-tiles:standard-materials',material:id});
  const ground=[tile('floor','surface-barren-ground'),tile('floor','surface-grass'),tile('floor','surface-forest-floor')];
  const walls=[tile('wall','wall-earth-bank'),tile('wall','wall-root'),tile('wall','surface-dense-forest-as-wall')];
  const decor=['core:decor-ash-pile','core:decor-seedling','core:decor-sapling'].map(asset=>add('decoration',{asset}));
  const rows=f.compatibility?.worldgen45?.semanticProjection?.biomeCategoryLedger?.categories??[];
  const owners=['scar','pioneer','survivor'].map(id=>rows.find(r=>r.categoryId===id || r.categoryId.endsWith('-'+id))?.categoryIndex);
  if(owners.some(i=>!Number.isSafeInteger(i)))throw Error('Recovery landscape lost its formal succession categories');
  const spawn=[10,12],target=[51,49],counts=[0,0,0],blockers=[0,0,0];
  const front=[[.54,.82],[.29,.69],[.12,.38]][floor-1];
  for(let y=2;y<62;y++)for(let x=2;x<62;x++){
    const i=y*64+x;if(!landMask[i]||semanticMask[i]||f.protectedRouteMask[i])continue;
    let n=Math.imul(x+137,374761393)^Math.imul(y+271,668265263)^seed;n=Math.imul(n^n>>>13,1274126177);n=((n^n>>>16)>>>0)/4294967296;
    const t=(x+y-22)/80+.065*Math.sin(x*.18+seed%17)+.045*Math.sin(y*.23);
    const cls=t<front[0]?0:t<front[1]?1:2;
    const route=Math.abs(y-(12+(x-10)*37/41+3*Math.sin((x-10)*Math.PI/41)))<2.3;
    const endpoints=Math.hypot(x-10,y-12)<4||Math.hypot(x-51,y-49)<4;
    const blocked=!route&&!endpoints&&n<([.07,.12,.21][cls]);
    f.floorMask[i]=Number(!blocked);f.wallMask[i]=Number(blocked);f.objectCollisionMask[i]=0;f.objectMap[i]=0;
    f.floorMaterialMap[i]=ground[cls];f.wallMaterialMap[i]=blocked?walls[cls]:0;f.biomeMap[i]=owners[cls];
    f.decorationMap[i]=!blocked&&!endpoints&&n>.80?decor[cls]:0;
    counts[cls]++;blockers[cls]+=Number(blocked);
  }
  const receipt={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],
    spawnIndex:spawn[1]*64+spawn[0],destinationIndex:target[1]*64+target[0],destinationLandmarkId:profile.destinationLandmarkId,
    landmarkAsset:profile.landmarkAsset,ecologyCells:{scar:counts[0],pioneer:counts[1],forest:counts[2]},physicalBlocks:blockers,
    authority:'unreserved-formal-land-only; retreating burn front'};
  f.decorationMap[receipt.spawnIndex]=0;
  f.compatibility={...f.compatibility,natureContent:receipt};return receipt;
}

export function verifyRecoveryLandscape(f,profile,goal) {
  verifyTerrainSeal(f,'E_RECOVERY_LANDSCAPE');
  const r=f.compatibility?.natureContent,counts={scar:0,pioneer:0,forest:0},blocks={scar:0,pioneer:0,forest:0};
  const rows=f.compatibility?.worldgen45?.semanticProjection?.biomeCategoryLedger?.categories??[];
  const owner=cls=>rows.find(row=>row.categoryId===cls||row.categoryId.endsWith('-'+cls))?.categoryIndex;
  const ids={scar:owner('scar'),pioneer:owner('pioneer'),forest:owner('survivor')};
  const fail=message=>{const e=new Error(message);e.code='E_RECOVERY_LANDSCAPE';throw e;};
  if(r?.world!=='W03'||profile.world!=='W03'||goal?.status!=='POSTWRITE_VERIFIED'||goal.routeProof.distance<40)fail('recovery landscape lacks its real long approach');
  for(const p of goal.route){const i=p.y*64+p.x;if(!f.floorMask[i]||f.wallMask[i]||f.objectCollisionMask[i])fail('recovery route blocked');}
  let saplings=0;
  for(let i=0;i<4096;i++){
    for(const [cls,id]of Object.entries(ids))if(f.biomeMap[i]===id){counts[cls]++;blocks[cls]+=Number(!!f.wallMask[i]);}
    if(f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-sapling')saplings++;
  }
  if(profile.schemaVersion==='t01-nature-content-v1' && (Object.values(counts).some(n=>n<30)||Object.values(blocks).some(n=>n<4)||saplings<10))fail('burn / pioneers / living woodland lack physical evidence');
  if(f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset)fail('survivor destination missing');
  return{status:'POSTWRITE_VERIFIED',version:profile.schemaVersion==='t01-nature-content-v2'?'W03-recovery-v2':'W03-recovery-v1',floor:r.floor,ecologyCells:counts,physicalBlocks:blocks,saplings,
    routeEdges:goal.routeProof.distance,finalMapSha256:goal.finalMapSHA};
}
