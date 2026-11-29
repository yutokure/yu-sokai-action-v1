import { karstReachable } from './mme-nature-karst.js';
import { produceValleyV2 } from './mme-nature-valley-v2.js';
import { verifyTerrainSeal } from './mme-nature-fields.js';
import { normalizeBinding } from '../core-visuals/bindings.js';

const plans=[
 {split:[32,39],join:[45,35],upper:[[32,39],[31,31],[38,26],[45,30],[45,35]],lower:[[32,39],[32,46],[41,47],[45,35]],target:[50,29],radius:5},
 {split:[33,36],join:[47,30],upper:[[33,36],[31,23],[40,18],[47,30]],lower:[[33,36],[32,44],[43,43],[47,30]],target:[53,26],radius:6},
 {split:[32,33],join:[46,22],upper:[[32,33],[29,20],[36,13],[44,15],[46,22]],lower:[[32,33],[33,42],[44,39],[49,29],[46,22]],target:[52,17],radius:7}
];
// Cardinal, deterministic paths are physical branch centerlines, not a route
// teleporter. Both are later checked against the final collision channels.
function raster(points){const out=[];for(let n=1;n<points.length;n++){
 let [x,y]=points[n-1];const [tx,ty]=points[n],dx=Math.abs(tx-x),dy=Math.abs(ty-y);let nx=0,ny=0;
 if(!out.length)out.push({x,y});
 while(x!==tx||y!==ty){if(x!==tx&&(y===ty||(nx+.5)/Math.max(1,dx)<(ny+.5)/Math.max(1,dy))){x+=Math.sign(tx-x);nx++;}else{y+=Math.sign(ty-y);ny++;}out.push({x,y});}
 }return out;}
export function valleyVisible(f,from,to){const d=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(d*5));for(let n=1;n<steps;n++){
 const x=Math.floor(from.x+(to.x-from.x)*n/steps),y=Math.floor(from.y+(to.y-from.y)*n/steps),i=y*64+x;
 if(x<0||y<0||x>=64||y>=64||!f.floorMask[i]||f.wallMask[i]||f.objectCollisionMask[i])return false;
 }return true;}
export function produceHiddenValley(f,options){
 if(options.profile.schemaVersion==='t01-nature-content-v2')return produceValleyV2(f,options);
 const {profile,landMask,semanticMask,seed,floor}=options;
 const add=(kind,raw)=>{const table=f[`${kind}Bindings`],v=normalizeBinding(kind,raw);let i=table.findIndex((r,i)=>i>0&&JSON.stringify(r)===JSON.stringify(v));if(i<0){i=table.length;table.push(v);}return i;};
 const tile=(kind,id)=>add(kind,{materialSet:'yu-standard-tiles:standard-materials',material:id});
 const cliff=tile('wall','wall-cave-rock'),root=tile('wall','wall-root'),forest=tile('floor','surface-forest-floor'),moss=tile('floor','surface-moss'),gravel=tile('floor','surface-gravel');
 const fern=add('decoration',{asset:'core:decor-fern'}),seedling=add('decoration',{asset:'core:decor-sapling'});
 const p=plans[floor-1],upper=raster(p.upper),lower=raster(p.lower),entry=raster([[8,52],[20,49],p.split]),inner=raster([p.join,p.target]);
 const paths=[...upper,...lower,...entry,...inner],corridor=new Set();
 for(const a of paths)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)corridor.add((a.y+dy)*64+a.x+dx);
 const hiddenCells=[];
 for(let y=2;y<62;y++)for(let x=2;x<62;x++){
  const i=y*64+x;if(!landMask[i]||semanticMask[i]||f.protectedRouteMask[i])continue;
  const mass=x>26+2*Math.sin(y*.18)&&y>5&&y<58;
  const basin=Math.hypot(x-p.target[0],y-p.target[1])<p.radius;
  const n=((Math.imul(x+seed,374761393)^Math.imul(y+7,668265263))>>>0)/4294967296;
  const blocked=mass?!basin&&!corridor.has(i):n<.04&&!corridor.has(i)&&Math.hypot(x-8,y-52)>4;
  f.floorMask[i]=Number(!blocked);f.wallMask[i]=Number(blocked);f.objectMap[i]=0;f.objectCollisionMask[i]=0;
  const wet=basin||lower.some(a=>Math.hypot(x-a.x,y-a.y)<2);
  f.floorMaterialMap[i]=mass?(wet?moss:gravel):forest;f.wallMaterialMap[i]=mass?cliff:root;
  f.decorationMap[i]=!blocked&&n>.9&&!corridor.has(i)?(basin?seedling:fern):0;
  if(basin)hiddenCells.push(i);
 }
 const receipt={schemaVersion:profile.schemaVersion,world:'W06',floor,chapter:profile.chapters[floor-1],spawnIndex:52*64+8,
  destinationIndex:p.target[1]*64+p.target[0],destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,
  split:{x:p.split[0],y:p.split[1]},join:{x:p.join[0],y:p.join[1]},branchPaths:[upper,lower],hiddenCells,basinRadius:p.radius,
  authority:'unreserved-formal-land-only; real ridge occlusion and split/rejoin valley'};
 f.decorationMap[receipt.spawnIndex]=0;f.compatibility={...f.compatibility,natureContent:receipt};return receipt;
}
export function verifyHiddenValley(f,profile,goal){
 verifyTerrainSeal(f,'E_HIDDEN_VALLEY');
 const fail=m=>{const e=new Error(m);e.code='E_HIDDEN_VALLEY';throw e;};
 const r=f.compatibility?.natureContent,open=i=>f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i];
 if(r?.world!=='W06'||goal?.status!=='POSTWRITE_VERIFIED'||goal.routeProof.distance<40)fail('hidden valley approach missing');
 if(!r.hiddenCells.includes(r.destinationIndex)||r.hiddenCells.filter(open).length<60)fail('hidden seed basin missing');
 const from={x:goal.spawn.x+.5,y:goal.spawn.y+.5},target={x:r.destinationIndex%64+.5,y:Math.floor(r.destinationIndex/64)+.5};
 if(valleyVisible(f,from,target))fail('seed destination visible from exterior spawn');
 const [a,b]=r.branchPaths;const innerA=new Set(a.slice(1,-1).map(p=>p.y*64+p.x));
 if(b.slice(1,-1).some(p=>innerA.has(p.y*64+p.x)))fail('valley alternatives share their interior');
 for(const path of [a,b]){
  if(path.length<20||path[0].x!==r.split.x||path[0].y!==r.split.y||path.at(-1).x!==r.join.x||path.at(-1).y!==r.join.y)fail('split/rejoin endpoints missing');
  path.forEach((p,n)=>{if(!open(p.y*64+p.x)||n&&Math.abs(p.x-path[n-1].x)+Math.abs(p.y-path[n-1].y)!==1)fail('actual valley branch blocked');});
 }
 if(profile.schemaVersion==='t01-nature-content-v2'){
  if(goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('valley objective identity mismatch');
  const hidden=new Set(r.hiddenCells);
  if(r.hiddenCells.some(i=>i%64<3||i%64>60||(i>>6)<3||(i>>6)>60))fail('basin leaks through the World boundary');
  if([a,b].some(path=>path.slice(0,-1).some(p=>hidden.has(p.y*64+p.x))))fail('branch enters basin before rejoin');
  const cut=new Set();for(let y=r.join.y-3;y<=r.join.y+3;y++)for(let x=r.join.x-3;x<=r.join.x+3;x++)if(x>=0&&y>=0&&x<64&&y<64&&Math.hypot(x-r.join.x,y-r.join.y)<=2.6)cut.add(y*64+x);
  if(cut.has(r.spawnIndex)||cut.has(r.destinationIndex)||karstReachable(f,r.spawnIndex,r.destinationIndex,cut))fail('basin bypasses the real branch rejoin');
 }
 if(f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset)fail('seed sanctuary landmark missing');
 return{status:'POSTWRITE_VERIFIED',version:profile.schemaVersion==='t01-nature-content-v2'?'W06-hidden-valley-v2.1':'W06-hidden-valley-v1',floor:r.floor,hiddenFromSpawn:true,basinCells:r.hiddenCells.filter(open).length,
  ...(profile.schemaVersion==='t01-nature-content-v2'?{mergeCutSeparates:true}:{}),branches:a.length+'/'+b.length,routeEdges:goal.routeProof.distance,finalMapSha256:goal.finalMapSHA};
}
