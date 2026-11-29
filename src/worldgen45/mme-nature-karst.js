import { produceKarstV2 } from './mme-nature-karst-v2.js';
import { verifyTerrainSeal } from './mme-nature-fields.js';
import { normalizeBinding } from '../core-visuals/bindings.js';

const routes=[[[25,32],[31,23],[37,23],[39,32],[51,32]],
 [[22,32],[30,44],[39,44],[39,26],[46,26],[51,32]],
 [[19,32],[28,44],[37,44],[38,20],[46,20],[51,32]]];
const pointDistance=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
export function produceKarstLandscape(f,options) {
 if(options.profile.schemaVersion==='t01-nature-content-v2')return produceKarstV2(f,options);
 const {profile,landMask,semanticMask,seed,floor}=options;
 const add=(kind,raw)=>{const table=f[`${kind}Bindings`],v=normalizeBinding(kind,raw);let i=table.findIndex((r,i)=>i>0&&JSON.stringify(r)===JSON.stringify(v));if(i<0){i=table.length;table.push(v);}return i;};
 const tile=(kind,id)=>add(kind,{materialSet:'yu-standard-tiles:standard-materials',material:id});
 const limestone=tile('wall','wall-cave-rock'),root=tile('wall','wall-root');
 const pavement=tile('floor','surface-gravel'),forest=tile('floor','surface-forest-floor'),moss=tile('floor','surface-moss');
 const fern=add('decoration',{asset:'core:decor-fern'}),pebbles=add('decoration',{asset:'core:decor-pebble-cluster'});
 const route=routes[floor-1],radius=[5,5.5,7][floor-1],pools=floor===1?[[34,23,4]]:floor===2?[[32,44,4.5],[41,29,3]]:[[30,44,5],[39,21,4]];
 let rockCells=0;
 for(let y=2;y<62;y++)for(let x=2;x<62;x++){
  const i=y*64+x;if(!landMask[i]||semanticMask[i]||f.protectedRouteMask[i])continue;
  const field=((x-(44-(floor-1)*2))/(16+(floor-1)*2.5))**2+((y-32)/(17+(floor-1)*3.5))**2;
  const mass=field<1+.035*Math.sin(y*.55+seed%17);
  const chamber=Math.hypot(x-51,y-32)<radius;
  const neck=Math.min(...route.slice(1).map((b,j)=>pointDistance(x,y,route[j],b)))<([1.35,1.1,1.15][floor-1]);
  const doline=pools.some(([cx,cy,r])=>Math.hypot(x-cx,y-cy)<r);
  const n=((Math.imul(x+seed,374761393)^Math.imul(y+7,668265263))>>>0)/4294967296;
  const blocked=mass?!chamber&&!neck&&!doline:n<.045&&Math.hypot(x-9,y-32)>4;
  f.floorMask[i]=Number(!blocked);f.wallMask[i]=Number(blocked);f.objectMap[i]=0;f.objectCollisionMask[i]=0;
  f.floorMaterialMap[i]=mass?chamber||doline?moss:pavement:forest;f.wallMaterialMap[i]=mass?limestone:root;
  f.decorationMap[i]=!blocked&&n>.9&&Math.hypot(x-51,y-32)>3?(mass?pebbles:fern):0;
  rockCells+=Number(mass&&blocked);
 }
 const receipt={schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],spawnIndex:32*64+9,
  destinationIndex:32*64+51,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,
  chamberRadius:radius,rockCells,dolines:pools.map(([x,y,r])=>({x,y,radius:r})),authority:'unreserved-formal-land-only; natural limestone neck and dolines'};
 f.decorationMap[receipt.spawnIndex]=0;f.compatibility={...f.compatibility,natureContent:receipt};return receipt;
}

export function karstReachable(f,start,target,blocked=new Set()) {
 const walk=i=>i>=0&&i<4096&&f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i]&&!blocked.has(i);
 const seen=new Set([start]),q=[start];if(!walk(start)||!walk(target))return false;
 for(let h=0;h<q.length;h++){const i=q[h];if(i===target)return true;const x=i%64,y=i>>6;
  for(const [dx,dy]of[[0,-1],[1,0],[0,1],[-1,0]]){const nx=x+dx,ny=y+dy,j=ny*64+nx;if(nx<0||ny<0||nx>=64||ny>=64||seen.has(j)||!walk(j))continue;seen.add(j);q.push(j);}}
 return false;
}
export function verifyKarstLandscape(f,profile,goal) {
 const fail=m=>{const e=new Error(m);e.code='E_KARST_LANDSCAPE';throw e;};
 verifyTerrainSeal(f,'E_KARST_LANDSCAPE');
 const r=f.compatibility?.natureContent;if(r?.world!=='W04'||goal?.status!=='POSTWRITE_VERIFIED'||goal.routeProof.distance<40)fail('karst approach is missing or too short');
 const open=i=>f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i];
 const cx=r.destinationIndex%64,cy=Math.floor(r.destinationIndex/64);
 if(!(r.chamberRadius>=5&&r.chamberRadius<=10))fail('invalid chamber radius');
 let interior=0;for(let y=cy-3;y<=cy+3;y++)for(let x=cx-3;x<=cx+3;x++)interior+=Number(open(y*64+x));
 if(interior<40)fail('limestone neck does not open into a real chamber');
 const threshold=[...goal.route].reverse().find(p=>Math.hypot(p.x-cx,p.y-cy)>=r.chamberRadius+1);
 if(!threshold)fail('chamber threshold missing');
 const cut=new Set();for(let y=threshold.y-3;y<=threshold.y+3;y++)for(let x=threshold.x-3;x<=threshold.x+3;x++)if(Math.hypot(x-threshold.x,y-threshold.y)<=2.6)cut.add(y*64+x);
 if(karstReachable(f,r.spawnIndex,r.destinationIndex,cut))fail('destination has an exterior bypass around the limestone neck');
 let limestone=0;for(let i=0;i<4096;i++)if(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cave-rock')limestone++;
 if(limestone<400||!karstReachable(f,r.spawnIndex,r.destinationIndex))fail('karst mass or real approach missing');
 if(f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset)fail('interior landmark missing');
 return{status:'POSTWRITE_VERIFIED',version:profile.schemaVersion==='t01-nature-content-v2'?'W04-karst-v2':'W04-karst-v1',floor:r.floor,interiorCells:interior,limestoneCells:limestone,
  neckThreshold:threshold,neckCutSeparates:true,routeEdges:goal.routeProof.distance,finalMapSha256:goal.finalMapSHA};
}
