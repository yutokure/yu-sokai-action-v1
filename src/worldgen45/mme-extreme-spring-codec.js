// Lossless complete typed PL24 Raw exports. Finite asset, never a terrain kernel.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const springPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(springPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,springPlain(x)])):v;
export const springDigest=v=>mmeSha256Hex(canonicalMMESerialize(springPlain(v)));
export function checkSpringRaw(o){
 for(const [name,type]of Object.entries({mask:'binary-mask',height:'scalar-field',eroded:'scalar-field'}))if(o?.[name]?.type!==type||o[name].value.width!==64||o[name].value.height!==64||o[name].value.data.length!==4096||o[name].value.data.some(x=>!Number.isFinite(x)))throw Error('finite complete PL24 Raw required: '+name);
 for(let i=0;i<4096;i++)if(o.mask.value.data[i]!==Number(o.eroded.value.data[i]>=.5))throw Error('PL24 original threshold differs');return o;
}
// Actual closed lowland components of the original .5 threshold, selected at
// authoring time. Surrounding upland is retained as the physical rock shell.
export function springBasins(raw){
 const a=checkSpringRaw(raw).mask.value.data,seen=new Uint8Array(4096),out=[];
 for(let i=0;i<4096;i++)if(!a[i]&&!seen[i]){
  const cells=[i];seen[i]=1;
  for(let n=0;n<cells.length;n++){const j=cells[n],x=j%64,y=j>>6;for(const[xx,yy]of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){const k=yy*64+xx;if(xx>=0&&xx<64&&yy>=0&&yy<64&&!a[k]&&!seen[k]){seen[k]=1;cells.push(k);}}}
  const minX=Math.min(...cells.map(i=>i%64)),maxX=Math.max(...cells.map(i=>i%64)),minY=Math.min(...cells.map(i=>i>>6)),maxY=Math.max(...cells.map(i=>i>>6));
  if(minX<5||minY<5||maxX>58||maxY>58||cells.length<18||cells.length>36||maxX-minX+1>8||maxY-minY+1>8)continue;
  const own=new Set(cells),ring=new Set();for(const c of cells)for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const x=c%64+dx,y=(c>>6)+dy,k=y*64+x;if(x>=0&&x<64&&y>=0&&y<64&&!own.has(k))ring.add(k);}
  const uplandRingShare=[...ring].filter(i=>a[i]===1).length/ring.size;
  if(uplandRingShare>=.9)out.push({cells,bounds:{x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1},uplandRingShare});
 }
 return out;
}
