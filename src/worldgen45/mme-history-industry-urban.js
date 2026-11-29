// World04-only urban construction. All proposals consume genuine PL19 parcels
// and Gabriel incidence. Optional failures leave the natural delta open.
import {paint,open,hash,distances} from './mme-nature-fields.js';
export const neighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
export function waterDistance(f,landMask){
 const d=new Int16Array(4096).fill(-1),q=[];
 for(let i=0;i<4096;i++)if(!landMask[i]||/water|river/.test((f.floorBindings[f.floorMaterialMap[i]]?.material??'')+' '+(f.wallBindings[f.wallMaterialMap[i]]?.material??''))){d[i]=0;q.push(i);}
 for(let h=0;h<q.length;h++)for(const j of neighbours(q[h]))if(d[j]<0){d[j]=d[q[h]]+1;q.push(j);}return d;
}
export function parcelIncidence(quarters,graph){
 const degree=new Map(graph.points.map(p=>[p.id,0]));for(const e of graph.edges){const a=graph.points[e.from],b=graph.points[e.to];degree.set(a.id,degree.get(a.id)+1);degree.set(b.id,degree.get(b.id)+1);}
 return quarters.map(q=>({...q,degree:degree.get(graph.points.find(p=>p.id===q.id)?.id)??0}));
}
export function extendCargo({f,owned,cut,at,quarters,points,seed,floor,tow,water}){
 const wet=new Set(cut.waterCells),banks=new Set(cut.bankCells),branches=[];
 const proposals=quarters.map(q=>{const p=points.find(p=>p.id===q.id)??{x:q.bounds.x+q.bounds.width/2+f.bounds.x,y:q.bounds.y+q.bounds.height/2+f.bounds.y},x=p.x-f.bounds.x-cut.center%64,y=p.y-f.bounds.y-(cut.center>>6);return{q,u:Math.round(cut.vertical?y:x),v:cut.vertical?x:y};})
  .filter(a=>Math.abs(a.u)<=cut.activeHalf-3&&Math.abs(a.v)>=3&&Math.abs(a.v)<=15)
  .sort((a,b)=>Math.abs(a.v)-Math.abs(b.v)||b.q.degree-a.q.degree||hash(a.u,a.v,seed)-hash(b.u,b.v,seed));
 for(const a of proposals){
  // A branch serves a real adjacent parcel; sparse/remote parcels may have none.
  if(hash(a.q.bounds.x,a.q.bounds.y,seed^1421)>.38+.07*a.q.degree)continue;
  const side=a.v<0?-1:1,width=a.q.bounds.width+a.q.bounds.height>16?2:1;
  const length=Math.max(3,Math.min(8,Math.round(Math.abs(a.v))-(4-floor)));
  const cells=[],rim=[];
  for(let step=1;step<=length;step++)for(let k=0;k<width;k++)cells.push(at(a.u+k,side<0?-step:1+step));
  for(let step=1;step<=length+1;step++)for(const u of [a.u-1,a.u+width])rim.push(at(u,side<0?-step:1+step));
  for(let k=-1;k<=width;k++)rim.push(at(a.u+k,side<0?-length-1:length+2));
  const waterCells=[...new Set(cells)],bankCells=[...new Set(rim)],footprint=[...new Set([...waterCells,...bankCells])];
  if(waterCells.some(i=>!owned.has(i)||wet.has(i))||footprint.some(i=>i<0||!open(f,i)||/water|river/.test(f.floorBindings[f.floorMaterialMap[i]]?.material??''))||bankCells.some(i=>wet.has(i)))continue;
  // Keep a land strip between independent fingers; no geometric promise is
  // inferred from a marker or a rejected proposal.
  if(waterCells.some(i=>neighbours(i).some(j=>wet.has(j)&&!cut.waterCells.includes(j))))continue;
  for(const i of footprint)if(owned.has(i))paint(f,i,tow);
  for(const i of waterCells){paint(f,i,0,water);wet.add(i);banks.delete(i);}
  for(const i of bankCells)banks.add(i);
  branches.push({sourceRoomId:a.q.id,sourceDegree:a.q.degree,u:a.u,side,width,length,waterCells,bankCells,footprint});
 }
 cut.branches=branches;cut.waterCells=[...wet];cut.bankCells=[...banks].filter(i=>!wet.has(i));
 cut.towBanks=cut.towBanks.map(a=>a.filter(i=>!wet.has(i)));cut.endBanks=cut.endBanks.map(a=>a.filter(i=>!wet.has(i)));
 cut.footprint=[...new Set([...cut.footprint,...branches.flatMap(b=>b.footprint)])];return cut;
}
export function buildWorkBlocks({f,owned,reserved,quarters,sourceStreet,naturalWater,cut,engine,seed,floor,wood,brick,tow}){
 const blocks=[],access=[engine,...cut.bankCells],sourceDistance=new Int16Array(4096).fill(-1),q=[];
 for(let i=0;i<4096;i++)if(sourceStreet[i]){sourceDistance[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of neighbours(q[h]))if(sourceDistance[j]<0){sourceDistance[j]=sourceDistance[q[h]]+1;q.push(j);}
 const nearWater=waterDistance(f,new Uint8Array(4096).fill(1));
 for(const parcel of quarters.slice().sort((a,b)=>b.degree-a.degree||a.id.localeCompare(b.id))){
  const b=parcel.bounds,center=Math.max(0,Math.min(4095,Math.floor(b.y+b.height/2)*64+Math.floor(b.x+b.width/2))),waterAccess=Math.min(nearWater[center],naturalWater[center]);
  if(b.width<3||b.height<3||waterAccess>12||hash(b.x,b.y,seed^1422)>.38+.055*parcel.degree+(floor===2?.18:floor===3?.08:0))continue;
  const odd=v=>2*Math.floor((v-1)/2)+1,width=odd(Math.min(b.width,parcel.degree>=5?7:5)),height=odd(Math.min(b.height,floor===3?7:5));
  if(width<3||height<3)continue;
  const options=[];
  for(let y=b.y;y+height<=b.y+b.height;y++)for(let x=b.x;x+width<=b.x+b.width;x++){
   const body=[];for(let yy=y;yy<y+height;yy++)for(let xx=x;xx<x+width;xx++)body.push(yy*64+xx);
   if(body.some(i=>!owned.has(i)||reserved.has(i)||!open(f,i)))continue;
   const top=y*64+x+(width>>1),bottom=(y+height-1)*64+x+(width>>1),left=(y+(height>>1))*64+x,right=left+width-1;
   const vertical=sourceDistance[top]+sourceDistance[bottom]<=sourceDistance[left]+sourceDistance[right],doors=vertical?[top,bottom]:[left,right];
   if(doors.some(i=>neighbours(i).filter(j=>!body.includes(j)).every(j=>!open(f,j))))continue;
   options.push({body,doors,x,y,width,height,vertical,score:doors.reduce((v,i)=>v+sourceDistance[i],0)});
  }
  options.sort((a,b)=>a.score-b.score||hash(a.x,a.y,seed)-hash(b.x,b.y,seed));const fit=options[0];if(!fit)continue;
  const previous=fit.body.map(i=>[i,f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i]]),wallCells=[];
  for(const i of fit.body){paint(f,i,wood);if((i%64===fit.x||i%64===fit.x+fit.width-1||(i>>6)===fit.y||(i>>6)===fit.y+fit.height-1)&&!fit.doors.includes(i)){paint(f,i,wood,brick);wallCells.push(i);}}
  for(const i of fit.doors)paint(f,i,tow);
  const d=distances(f,engine);if([...access,...fit.doors].some(i=>d[i]<0)){for(const [i,fm,wm,fg,wg]of previous){f.floorMask[i]=fm;f.wallMask[i]=wm;f.floorMaterialMap[i]=fg;f.wallMaterialMap[i]=wg;}continue;}
  const forecourt=[];for(const door of fit.doors)for(const j of neighbours(door))if(!fit.body.includes(j)&&owned.has(j)&&open(f,j)&&!reserved.has(j)){paint(f,j,tow);forecourt.push(j);reserved.add(j);}
  for(const i of fit.body)reserved.add(i);access.push(...fit.doors);blocks.push({...fit,sourceRoomId:parcel.id,sourceDegree:parcel.degree,waterAccess,wallCells,forecourt});
 }
 return{blocks,nearWater,sourceDistance};
}
