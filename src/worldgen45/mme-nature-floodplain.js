export { applyFloodplainBiomes } from './mme-nature-floodplain-v2.js';
import { produceFloodplainV2 } from './mme-nature-floodplain-v2.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { fungalGeometry } from './mme-fungal-producer.js';
const segment=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/Math.max(1,dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};

// World-owned underlay, before the existing W05-F sparse writer and its ledger.
// The entire signed organism envelope and nucleus compound are reserved. Its
// certified branches connect through the guard to the larger natural colony.
export function produceFungalFloodplain(f,options) {
 if(options.profile.schemaVersion==='t01-nature-content-v2')return produceFloodplainV2(f,options);
 const {profile,selection,landMask,semanticMask,seed,floor}=options;
 const add=(kind,raw)=>{const table=f[`${kind}Bindings`],v=normalizeBinding(kind,raw);let i=table.findIndex((r,i)=>i>0&&JSON.stringify(r)===JSON.stringify(v));if(i<0){i=table.length;table.push(v);}return i;};
 const web=add('floor',{asset:'core:floor-mycelial-web'}),ground=add('floor',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-mud'});
 const dry=add('floor',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-forest-floor'}),moss=add('floor',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-moss'});
 const mushroom=add('decoration',{asset:'core:decor-small-mushroom'}),root=add('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-root'});
 const pb=selection.patchBounds,cx=pb.x-f.bounds.x+8,cy=pb.y-f.bounds.y+8,geometry=fungalGeometry(floor,selection.variant);
 const west=[Math.max(4,cx-24),Math.min(59,cy+12)],south=[Math.max(4,cx-8),Math.min(59,cy+25)],east=[Math.min(59,cx+22),Math.min(59,cy+14)];
 const paths=[[[cx-8,cy-1],[cx-16,cy+1],west]];
 if(floor>=2)paths.push([[cx,cy+8],[cx-2,cy+17],south]);
 if(floor>=3)paths.push([[cx+8,cy-1],[cx+15,cy+5],east]);
 let written=0;const ownership=new Uint8Array(4096);
 for(let y=2;y<62;y++)for(let x=2;x<62;x++){
  const i=y*64+x,lx=x-(pb.x-f.bounds.x),ly=y-(pb.y-f.bounds.y);
  if(!landMask[i]||semanticMask[i]||f.protectedRouteMask[i]||geometry.envelope.has(`${lx},${ly}`)
    ||lx>=3&&lx<=13&&ly>=3&&ly<=14)continue;
  ownership[i]=1;
  const dx=x-cx,dy=y-cy;
  const shape=(dx/(9+floor*3))**2+(dy/(7+floor*2))**2;
  const lobe=((dx+12)/(floor===1?7:10+floor))**2+((dy-6)/(floor===1?5:8+floor))**2;
  const branch=paths.some(path=>path.slice(1).some((b,j)=>segment(x,y,path[j],b)<(floor===1?1.25:1.8)));
  const gap=Math.hypot(dx+11,dy-9)<(floor===1?2.2:3.1)||floor===3&&Math.hypot(dx-12,dy-8)<3.3;
  const tissue=!gap&&(shape<1+.08*Math.sin(dy*.35)||lobe<1||branch);
  const n=((Math.imul(x+seed,374761393)^Math.imul(y+17,668265263))>>>0)/4294967296;
  const blocked=!tissue&&shape>1.8&&n<.06&&Math.hypot(x-8,y-51)>4;
  f.floorMask[i]=Number(!blocked);f.wallMask[i]=Number(blocked);f.objectCollisionMask[i]=0;f.objectMap[i]=0;
  f.floorMaterialMap[i]=tissue?web:gap?dry:shape<1.5?moss:ground;f.wallMaterialMap[i]=blocked?root:0;
  f.decorationMap[i]=tissue&&n>.91?mushroom:0;written+=Number(tissue);
 }
 const receipt={schemaVersion:profile.schemaVersion,world:'W05',floor,chapter:profile.chapters[floor-1],spawnIndex:51*64+8,
  nucleusCentre:{x:cx,y:cy+1},worldTissueWritten:written,outerBranchTips:paths.map(p=>({x:p.at(-1)[0],y:p.at(-1)[1]})),
  authority:'unreserved formal land; signed fungal envelope and compound reserved'};
 f.decorationMap[receipt.spawnIndex]=0;f.compatibility={...f.compatibility,natureContent:receipt};return {receipt,ownership};
}

export function verifyFungalFloodplain(f,profile,goal,fungal) {
 const fail=m=>{const e=new Error(m);e.code='E_FUNGAL_LANDSCAPE';throw e;};
 const receipt=f.compatibility?.natureContent;
 if(receipt?.world!=='W05'||profile.world!=='W05'||goal?.status!=='POSTWRITE_VERIFIED'||fungal?.status!=='W05_F_FINAL_MAP_VERIFIED')fail('floodplain lacks the authentic W05-F nucleus/loop and Goal');
 const tissue=new Set();
 for(let i=0;i<4096;i++)if(f.floorMask[i]&&!f.wallMask[i]&&f.floorBindings[f.floorMaterialMap[i]]?.asset==='core:floor-mycelial-web')tissue.add(i);
 const webAssetCells=tissue.size;
 const geometry=fungalGeometry(fungal.floor,fungal.variant);
 for(const k of geometry.tissue){const [x,y]=k.split(',').map(Number),i=(fungal.patchBounds.y-f.bounds.y+y)*64+fungal.patchBounds.x-f.bounds.x+x;
  if(f.floorMask[i]&&!f.wallMask[i])tissue.add(i);}
 if(profile.schemaVersion==='t01-nature-content-v1'&&tissue.size<150)fail('natural colony has no substantial outer tissue');
 const start=[...tissue][0],seen=new Set([start]),q=[start];
 for(let h=0;h<q.length;h++){const i=q[h],x=i%64,y=i>>6;for(const [dx,dy]of[[0,-1],[1,0],[0,1],[-1,0]]){const nx=x+dx,ny=y+dy,j=ny*64+nx;if(nx<0||ny<0||nx>=64||ny>=64||!tissue.has(j)||seen.has(j))continue;seen.add(j);q.push(j);}}
 if(seen.size!==tissue.size)fail(`outer tissue disconnected (${seen.size}/${tissue.size})`);
 const xs=[...tissue].map(i=>i%64),ys=[...tissue].map(i=>i>>6),box=(Math.max(...xs)-Math.min(...xs)+1)*(Math.max(...ys)-Math.min(...ys)+1);
 if(tissue.size/box>.78)fail('colony has reverted to a rectangular filled patch');
 return{status:'POSTWRITE_VERIFIED',version:profile.schemaVersion==='t01-nature-content-v2'?'W05-floodplain-v2.1':'W05-floodplain-v1',floor:receipt.floor,tissueCells:tissue.size,webAssetCells,connectedTissueCells:seen.size,
  boundingBoxCells:box,fillRatio:tissue.size/box,nucleus:fungalIdentity(fungal),routeEdges:goal.routeProof.distance,finalMapSha256:goal.finalMapSHA};
}
const fungalIdentity=f=>({assemblyId:f.assemblyId,receiptStatus:f.status});
