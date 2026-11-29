import { verifyTerrainSeal } from './mme-nature-fields.js';
import { produceMeadowV2 } from './mme-nature-meadow-v2.js';
// T01 production content. Opt-in, finite 64x64 landscape writer. Technical
// witnesses keep their original recipes. Geography owns land/water and K1/K2;
// this writer owns only unreserved land, before the final landmark/goal readers.
import { produceHiddenValley } from './mme-nature-valley.js';
import { produceKarstLandscape } from './mme-nature-karst.js';
import { produceRecoveryLandscape } from './mme-nature-recovery.js';
import { produceHeadwaters } from './mme-nature-headwaters.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';

export const NATURE_CONTENT_SCHEMA = 't01-nature-content-v1';
const fail = message => { const e = new Error(message); e.code = 'E_NATURE_CONTENT'; throw e; };
export function validateNatureContent(p, logicalWorldId = null) {
  const keys = ['schemaVersion', 'world', 'chapters', 'destinationLandmarkId', 'landmarkAsset'];
  if (!p || Object.keys(p).length !== keys.length || keys.some(k => !Object.hasOwn(p,k))
    || ![NATURE_CONTENT_SCHEMA,'t01-nature-content-v2'].includes(p.schemaVersion) || !['W01','W02','W03','W04','W05','W06'].includes(p.world)
    || !Array.isArray(p.chapters) || p.chapters.length !== 3 || p.chapters.some(s => typeof s !== 'string' || !s.length || s.length > 80)
    || !/^[a-z][a-z0-9-]{0,63}$/.test(p.destinationLandmarkId)) fail('invalid production landscape contract');
  if (logicalWorldId && logicalWorldId !== `mme-01-${p.world.slice(1)}`) fail('landscape belongs to another World');
  if (CORE_VISUAL_LIBRARY.asset(p.landmarkAsset).kind !== 'object') fail('destination requires a registered object');
  return p;
}
const noise = (x,y,seed) => {
  let n = Math.imul(x+137,374761393) ^ Math.imul(y+271,668265263) ^ seed;
  n = Math.imul(n ^ n>>>13,1274126177); return ((n ^ n>>>16)>>>0)/4294967296;
};
function binding(f,kind,raw) {
  const table = f[`${kind}Bindings`], v = normalizeBinding(kind,raw);
  let i = table.findIndex((r,i) => i>0 && JSON.stringify(r)===JSON.stringify(v));
  if(i<0) { if(table.length>=256) fail('material table full'); i=table.length; table.push(v); }
  return i;
}
const material = (f,kind,id) => binding(f,kind,{materialSet:'yu-standard-tiles:standard-materials',material:id});
function ellipse(x,y,cx,cy,rx,ry) {return ((x-cx)/rx)**2+((y-cy)/ry)**2;}

export function produceNatureContent(f,options) {
  const {profile,landMask,semanticMask,seed,floor}=options;
  validateNatureContent(profile);
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||landMask?.length!==4096||semanticMask?.length!==4096)fail('bounded Geography context required');
  if(profile.schemaVersion==='t01-nature-content-v2' && profile.world==='W01')return produceMeadowV2(f,options);
  if(profile.world==='W02')return produceHeadwaters(f,options);
  if(profile.world==='W03')return produceRecoveryLandscape(f,options);
  if(profile.world==='W04')return produceKarstLandscape(f,options);
  if(profile.world==='W06')return produceHiddenValley(f,options);
  validateNatureContent(profile);
  if(f.bounds.width!==64 || f.bounds.height!==64 || ![1,2,3].includes(floor)
    || landMask?.length!==4096 || semanticMask?.length!==4096) fail('bounded Geography context required');
  const grass=material(f,'floor','surface-grass'), forest=material(f,'floor','surface-forest-floor');
  const moss=material(f,'floor','surface-moss'), rock=material(f,'floor','surface-rough-rock');
  const root=material(f,'wall','wall-root');
  const fern=binding(f,'decoration',{asset:'core:decor-fern'});
  const pebble=binding(f,'decoration',{asset:'core:decor-pebble-cluster'});
  const target = [[49,13],[48,20],[46,17]][floor-1], spawn=[9,51];
  const reserved = i=>semanticMask[i] || f.protectedRouteMask[i];
  const land = i=>landMask[i] && i%64>1 && i%64<62 && (i>>6)>1 && (i>>6)<62;
  let changed=0, trees=0, wetland=0, sheltered=0;
  // Groves have broken, curved edges and generous entrances. They never form
  // a maze. Each Floor changes the spatial relation of open meadow / wet swale
  // / sheltered interior, rather than resampling a rectangle with another seed.
  const groves = floor===1 ? [[21,19,8,6],[48,12,9,8],[46,42,7,10]]
    : floor===2 ? [[23,40,10,8],[47,20,12,12],[18,14,7,7]]
    : [[23,37,9,10],[45,17,14,12],[12,13,7,9]];
  for(let y=2;y<62;y++) for(let x=2;x<62;x++) {
    const i=y*64+x;
    if(!land(i) || reserved(i)) continue;
    const old=f.floorMask[i]+2*f.wallMask[i]+4*f.objectCollisionMask[i];
    f.floorMask[i]=1; f.wallMask[i]=0; f.objectCollisionMask[i]=0; f.objectMap[i]=0; f.decorationMap[i]=0;
    const n=noise(x,y,seed), wave=Math.sin(y*.19+seed%29)*2;
    const swale=Math.abs(x-(30+wave)) < (floor===2?5:3) && y>20 && y<51;
    let ground=swale?moss:grass, tree=false, cover=false;
    for(const [cx,cy,rx,ry] of groves) {
      const d=ellipse(x,y,cx,cy,rx,ry), edge=1+.12*Math.sin(x*.7+y*.4+seed%17);
      if(d<edge) {
        cover=true; ground=forest;
        // Open south-west entrance and internal clearing reveal the destination.
        const gap=x<cx && y>cy;
        if(d>.48 && !gap && n<.78 || d<.42 && n<.09) tree=true;
      }
    }
    if(floor===3 && y<10 && !cover) ground=rock;
    const nearSpawn=Math.hypot(x-spawn[0],y-spawn[1])<4;
    const nearGoal=Math.hypot(x-target[0],y-target[1])<4;
    // Broad diagonal lee approach remains naturally open; other paths remain
    // choices through the meadow, rather than a carved one-cell protected line.
    const approach=Math.abs(x-(9+(51-y)*.91))<2.3;
    if(nearSpawn || nearGoal || approach) tree=false;
    f.floorMaterialMap[i]=ground;
    f.wallMaterialMap[i]=tree?root:0; f.wallMask[i]=Number(tree); f.floorMask[i]=Number(!tree);
    if(!tree && !nearSpawn && !nearGoal && n<.11) f.decorationMap[i]=ground===rock?pebble:fern;
    trees+=Number(tree); wetland+=Number(swale); sheltered+=Number(cover);
    changed+=Number(old!==f.floorMask[i]+2*f.wallMask[i]);
  }
  const destination=target[1]*64+target[0], entry=spawn[1]*64+spawn[0];
  if(!land(entry) || !land(destination) || reserved(destination)) fail('authored meadow entry/destination conflicts with Geography');
  f.decorationMap[entry]=0;
  f.compatibility={...f.compatibility,natureContent:{schemaVersion:NATURE_CONTENT_SCHEMA,world:profile.world,floor,
    chapter:profile.chapters[floor-1],spawnIndex:entry,destinationIndex:destination,destinationLandmarkId:profile.destinationLandmarkId,
    landmarkAsset:profile.landmarkAsset,changedCells:changed,trees,wetland,sheltered,authority:'unreserved-formal-land-only'}};
  return f.compatibility.natureContent;
}

// Read the actual final channels. Producer counters alone cannot pass content.
export function verifyNatureContent(f,profile,goal) {
  validateNatureContent(profile);
  verifyTerrainSeal(f);
  const r=f.compatibility?.natureContent;
  if(!r || r.world!==profile.world || goal?.status!=='POSTWRITE_VERIFIED') fail('missing post-write content/goal');
  const open=i=>f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i];
  if(goal.spawn.y*64+goal.spawn.x!==r.spawnIndex || goal.target.y*64+goal.target.x!==r.destinationIndex
    || goal.routeProof.distance<24 || !goal.route.every(p=>open(p.y*64+p.x))) fail('content objective route is broken');
  const counts={};let treeWalls=0;
  for(let i=0;i<4096;i++) {
    if(f.wallMask[i] && f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root')treeWalls++;
    if(!open(i))continue;
    const name=f.floorBindings[f.floorMaterialMap[i]]?.material;counts[name]=(counts[name]||0)+1;
  }
  if(profile.schemaVersion==='t01-nature-content-v1' && (treeWalls<100 || (counts['surface-grass']||0)<1000 || (counts['surface-forest-floor']||0)<100
    || (counts['surface-moss']||0)<50)) fail('meadow / wetland / shelter has lost its physical extent');
  if(f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset) fail('destination tree missing');
  return {status:'POSTWRITE_VERIFIED',world:profile.world,floor:r.floor,chapter:r.chapter,treeWalls,grounds:counts,
    routeEdges:goal.routeProof.distance,finalMapSha256:goal.finalMapSHA};
}
