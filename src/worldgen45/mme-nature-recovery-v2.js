import {hash,field,relief,palette,writable,paint,sites,oval,selectJourney,receipt} from './mme-nature-fields.js';
// Multiple fire lobes grow across an eroded upland. Humid gullies survive;
// pioneer/young vegetation advances by distribution, not a moving straight line.
export function produceRecoveryV2(f,o){const p=palette(f),grounds=['surface-barren-ground','surface-grass','surface-forest-floor'].map(p.ground),walls=['wall-earth-bank','wall-root','surface-dense-forest-as-wall'].map(p.wall),rock=p.ground('surface-rough-rock'),moss=p.ground('surface-moss');const dec=['ash-pile','seedling','sapling','leaf-litter','pebble-cluster'].map(p.decor);
 const rows=f.compatibility.worldgen45.semanticProjection.biomeCategoryLedger.categories,owners=['scar','pioneer','survivor'].map(id=>rows.find(r=>r.categoryId===id||r.categoryId.endsWith('-'+id))?.categoryIndex);if(owners.some(i=>!Number.isSafeInteger(i)))throw Error('recovery formal categories missing');
 const s=o.seed,patches=sites(s^553,['fire-pocket','refuge','gully','stone-shelf'],18),counts=[0,0,0],blocks=[0,0,0];
 for(let i=0;i<4096;i++){if(!writable(f,o,i))continue;const x=i%64,y=i>>6,wet=field(x,y,s^711,14),h=relief(x,y,s^882);let shelf=false,gully=false;let severity=field(x,y,s^331,21)*.8+h*.3-wet*.12;
 for(const a of patches)if(oval(x,y,a)<1){severity+=a.kind==='fire-pocket'?.13:a.kind==='refuge'?-.17:0;if(a.kind==='gully'){gully=true;severity-=.14;}if(a.kind==='stone-shelf'&&h>.43)shelf=true;}
 const cls=severity>[.46,.59,.70][o.floor-1]?0:severity>[.26,.39,.52][o.floor-1]?1:2,n=hash(x,y,s),cliff=!gully&&(shelf||h>.66&&wet<.5);
 const blocked=n<(cliff?.44:[.09,.12,.27][cls]),g=cliff?rock:gully?moss:grounds[cls],d=blocked?0:n>.77?dec[cliff?4:cls===2&&hash(x,y,s^99)>.6?3:cls]:0;
 paint(f,i,g,blocked?walls[cliff?0:cls]:0,d);f.biomeMap[i]=owners[cls];counts[cls]++;blocks[cls]+=Number(blocked);}
 const ends=selectJourney(f,o,i=>f.biomeMap[i]===owners[2]?1:0);return receipt(f,o,{...ends,ecologyCells:{scar:counts[0],pioneer:counts[1],forest:counts[2]},physicalBlocks:blocks,sites:patches});}
