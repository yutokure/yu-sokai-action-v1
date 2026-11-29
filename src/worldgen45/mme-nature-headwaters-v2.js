import { canonicalRiverRecords, selectCanonicalRiver } from './mme-k1-terminal.js';
import {hash,field,relief,palette,writable,paint,sites,oval,receipt,biomeOwners} from './mme-nature-fields.js';
export function produceHeadwatersV2(f,o){const selected=selectCanonicalRiver(canonicalRiverRecords(o.view,o.plan)),points=selected.river.points,source=selected.river.source,p=palette(f),moss=p.ground('surface-moss'),forest=p.ground('surface-forest-floor'),grass=p.ground('surface-grass'),rock=p.ground('surface-rough-rock'),root=p.wall('wall-root'),stone=p.wall('wall-cave-rock');const dec=['reed-clump','fern','moss-patch','pebble-cluster','small-mushroom','leaf-litter'].map(p.decor),s=o.seed,patches=sites(s^993,['seep','clearing','boulder-field','drip-grove'],12);let trees=0;
 const owners=biomeOwners(f,['bank','gallery','slope']);
 // Includes field/site evaluation in addition to real river point distances.
 o.meter?.chargeProducerWork(4096*(points.length*5+120+patches.length*18),4096*4);
 for(let i=0;i<4096;i++){if(!writable(f,o,i))continue;const x=i%64,y=i>>6,wx=x+f.bounds.x,wy=y+f.bounds.y;let d=Infinity;for(const a of points)d=Math.min(d,Math.hypot(wx-a.x,wy-a.y));const spring=Math.hypot(wx-source.x,wy-source.y),h=relief(x,y,s^454),humidity=field(x,y,s^331,12);
 let wet=d<2+humidity*5,canopy=field(x,y,s^771,17)>(.54-(o.floor===2?.15:.04)),stony=h>.62&&d>3;
 for(const a of patches)if(oval(x,y,a)<1){if(a.kind==='seep'&&h<.6)wet=true;if(a.kind==='clearing')canopy=false;if(a.kind==='boulder-field'&&d>4)stony=true;if(a.kind==='drip-grove')canopy=true;}
 const n=hash(x,y,s),tree=canopy&&d>2.2&&spring>4&&n<(o.floor===2?.39:.26),wall=stony&&d>4&&n<.25?stone:tree?root:0;paint(f,i,stony?rock:wet?moss:canopy?forest:grass,wall,!wall&&n>.82?dec[stony?3:wet?0:canopy?n>.94?4:5:1]:0);f.biomeMap[i]=owners[stony?'slope':wet?'bank':'gallery'];trees+=Number(tree);}
 return receipt(f,o,{canonicalFeatureId:selected.river.canonicalFeatureId,source:{...source},riverPoints:points.length,trees,sites:patches,authority:'unreserved-formal-land-only; actual K1 source and protected prefix unchanged'});}
