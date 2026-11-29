// Copper maintenance plate. Exact W02 opt-in; no animation or fake wiring.
import {hash} from './mme-nature-fields.js';
export const isDigitalCircuit=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-02'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W02';
const cache=new WeakMap();
export function circuitRenderView(map){const f=map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(!f||r?.world!=='W02')return null;let v=cache.get(f);if(v?.receipt===r)return v;const raw=Uint8Array.from(r.mazeRows.join(''),Number),pads=new Uint8Array(4096),jumpers=new Uint8Array(4096),buses=new Uint8Array(4096);for(const i of r.addressBuses)buses[i]=1;for(const i of r.padCells)pads[i]=1;for(const i of r.opened)jumpers[i]=1;v={receipt:r,fragment:f,free:r.free,raw,pads,jumpers,buses};cache.set(f,v);return v;}
export function drawDigitalCircuitBase(c,o){
 if(!isDigitalCircuit(o.profile))return false;const v=circuitRenderView(o.map);if(!v)return false;const{x,y,left,top,size,tile}=o,i=y*64+x;if(x<0||x>=64||y<0||y>=64||!v.free[i])return false;
 const wall=tile?.terrainKind==='wall';if(wall&&!tile?.wallMaterialId?.includes('wall-server-array'))return false;const noise=hash(x,y,o.seed^190251)*4;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(wall){
  c.fillStyle=`rgb(${21+noise},${41+noise},${34+noise})`;c.fillRect(0,0,1.01,1.01);c.fillStyle='#2e5142';c.fillRect(.04,.05,.92,.73);c.strokeStyle='#486550';c.lineWidth=.025;c.strokeRect(.04,.05,.92,.73);c.fillStyle='#152b24';c.fillRect(0,.80,1,.20);
  if(x%2===0&&y%2===0&&hash(x,y,o.seed^190253)>.65){c.fillStyle='#59745b';c.fillRect(.39,.32,.22,.14);}
 }else{
  c.fillStyle=v.pads[i]?'#4b4930':v.buses[i]?'#334234':v.jumpers[i]?'#263e30':`rgb(${15+noise},${28+noise},${24+noise})`;c.fillRect(0,0,1.01,1.01);
  if(v.raw[i]||v.jumpers[i]){
   const neighbors=[];for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<64&&yy>=0&&yy<64){const j=yy*64+xx;if(v.free[j]&&(v.raw[j]||v.jumpers[j])&&!v.fragment.wallMask[j])neighbors.push([dx,dy]);}}
   c.strokeStyle=v.jumpers[i]?'#8eab83':'#b68b55';c.lineWidth=v.jumpers[i]?.12:.07;c.lineCap='square';c.beginPath();for(const[dx,dy]of neighbors){c.moveTo(.5,.5);c.lineTo(.5+dx*.52,.5+dy*.52);}c.stroke();
   if(v.pads[i]){c.strokeStyle='#cfb66e';c.lineWidth=.035;c.strokeRect(.20,.20,.60,.60);}
   else if(neighbors.length<=1){c.fillStyle='#dbbd80';c.beginPath();c.arc(.5,.5,.10,0,Math.PI*2);c.fill();}
  }
 }
 c.restore();return true;
}
