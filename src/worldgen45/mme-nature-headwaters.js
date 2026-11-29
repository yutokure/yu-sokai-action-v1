import { produceHeadwatersV2 } from './mme-nature-headwaters-v2.js';
import { canonicalRiverRecords, selectCanonicalRiver } from './mme-k1-terminal.js';
import { normalizeBinding } from '../core-visuals/bindings.js';

// Real K1 points, not a decorative river invented beside an unrelated goal.
// The K1 execution guard is part of semanticMask and is never written here.
export function produceHeadwaters(f,options) {
  if(options.profile.schemaVersion==='t01-nature-content-v2')return produceHeadwatersV2(f,options);
  const {profile,landMask,semanticMask,seed,floor,view,plan,meter}=options;
  const selected=selectCanonicalRiver(canonicalRiverRecords(view,plan));
  const points=selected.river.points, source=selected.river.source;
  const add=(kind,raw)=>{const table=f[`${kind}Bindings`],v=normalizeBinding(kind,raw);let i=table.findIndex((r,i)=>i>0&&JSON.stringify(r)===JSON.stringify(v));if(i<0){i=table.length;table.push(v);}return i;};
  const ground=id=>add('floor',{materialSet:'yu-standard-tiles:standard-materials',material:id});
  const moss=ground('surface-moss'), forest=ground('surface-forest-floor'),gravel=ground('surface-rough-rock');
  const wall=add('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-root'});
  const fern=add('decoration',{asset:'core:decor-fern'});
  let changed=0,trees=0;
  meter?.chargeProducerWork(4096*(points.length*5+24),4096*4);
  for(let y=2;y<62;y++)for(let x=2;x<62;x++){
    const i=y*64+x;if(!landMask[i]||semanticMask[i]||f.protectedRouteMask[i])continue;
    const wx=x+f.bounds.x,wy=y+f.bounds.y;
    const d=Math.min(...points.map(p=>Math.hypot(wx-p.x,wy-p.y)));
    const spring=Math.hypot(wx-source.x,wy-source.y);
    let n=Math.imul(x+137,374761393)^Math.imul(y+271,668265263)^seed;
    n=Math.imul(n^n>>>13,1274126177);n=((n^n>>>16)>>>0)/4294967296;
    const tree=d>(floor===1?6:floor===2?1.8:2.5)&&n<(floor===1?.15:floor===2?.42:.32)&&spring>4;
    const old=f.floorMask[i]+2*f.wallMask[i];
    f.floorMask[i]=Number(!tree);f.wallMask[i]=Number(tree);f.objectMap[i]=0;f.objectCollisionMask[i]=0;
    f.floorMaterialMap[i]=d<(floor===1?5:3)?moss:floor===3&&d>9?gravel:forest;
    f.wallMaterialMap[i]=tree?wall:0;f.decorationMap[i]=!tree&&n>.86&&d>3?fern:0;
    changed+=Number(old!==f.floorMask[i]+2*f.wallMask[i]);trees+=Number(tree);
  }
  const receipt={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],
    canonicalFeatureId:selected.river.canonicalFeatureId,source:{...source},riverPoints:points.length,
    trees,changedCells:changed,authority:'unreserved-formal-land-only; K1 prefix unchanged'};
  f.compatibility={...f.compatibility,natureContent:receipt};return receipt;
}
