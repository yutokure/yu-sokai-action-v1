// W01-only static presentation of the actual admitted source cells. There is
// no synthetic grid, animation, collision change or quality-dependent layout.
import {hash} from './mme-nature-fields.js';
export const isDigitalConfluence=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-01'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W01';
const sourceViews=new WeakMap();
export function digitalRenderView(map){
 const f=map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(!f||!r||r.world!=='W01')return null;
 let cached=sourceViews.get(f);if(cached?.receipt===r)return cached;
 const signal=new Uint8Array(4096);for(const i of r.sourceCells)signal[i]=1;
 cached={receipt:r,signal,free:r.free,fragment:f};sourceViews.set(f,cached);return cached;
}
export function drawDigitalConfluenceBase(c,o){
 if(!isDigitalConfluence(o.profile))return false;const view=digitalRenderView(o.map);if(!view)return false;
 const{x,y,left,top,size,tile}=o,i=y*64+x;if(x<0||x>=64||y<0||y>=64||!view.free[i])return false;
 const wall=tile?.terrainKind==='wall',wallId=tile?.wallMaterialId??'';if(wall&&!wallId.includes('wall-data-wall'))return false;
 const floor=tile?.floorMaterialId??'',isPort=floor.includes('floor-data-stream'),isLane=floor.includes('floor-packet-lane'),shade=hash(x,y,o.seed^190151)*5;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(wall){
  c.fillStyle='#18233a';c.fillRect(0,0,1.01,1.01);c.fillStyle='#25374f';c.fillRect(.04,.05,.92,.73);
  const at=(xx,yy)=>xx>=0&&xx<64&&yy>=0&&yy<64&&view.fragment.wallMask[yy*64+xx]&&view.fragment.wallBindings[view.fragment.wallMaterialMap[yy*64+xx]]?.asset==='core:wall-data-wall';
  c.strokeStyle='#64839a';c.lineWidth=.035;c.beginPath();if(!at(x,y-1)){c.moveTo(0,.06);c.lineTo(1,.06);}if(!at(x-1,y)){c.moveTo(.04,0);c.lineTo(.04,1);}if(!at(x+1,y)){c.moveTo(.96,0);c.lineTo(.96,1);}c.stroke();
  // Sparse stored bits sit on actual blocking banks, never on empty floor.
  for(let row=0;row<4;row++)for(let bit=0;bit<4;bit++)if(hash(x*4+bit,y*4+row,o.seed^190153)>.5){c.fillStyle=row===3?'#b35f9d':'#63899a';c.fillRect(.18+bit*.17,.17+row*.14,.10,.035);}
  if(!at(x,y+1)){c.fillStyle='#0a1120';c.fillRect(0,.80,1,.20);}
 }else{
  c.fillStyle=isPort?`rgb(${15+shade},${29+shade},${45+shade})`:isLane?`rgb(${10+shade},${23+shade},${36+shade})`:`rgb(${15+shade},${20+shade},${32+shade})`;c.fillRect(0,0,1.01,1.01);
  if(view.signal[i]){
   const connected=[];for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<64&&yy>=0&&yy<64&&view.signal[yy*64+xx])connected.push([dx,dy]);}
   // Every visible stroke ends on another actual signal-source cell.
   c.strokeStyle='#164c61';c.lineWidth=.29;c.lineCap='round';c.beginPath();for(const[dx,dy]of connected){c.moveTo(.5,.5);c.lineTo(.5+dx*.53,.5+dy*.53);}c.stroke();
   c.strokeStyle='#64d6dc';c.lineWidth=.065;c.beginPath();for(const[dx,dy]of connected){c.moveTo(.5,.5);c.lineTo(.5+dx*.53,.5+dy*.53);}c.stroke();
   c.fillStyle=connected.length>=3?'#d6e6dc':'#59a6be';c.beginPath();c.arc(.5,.5,connected.length>=3?.12:.045,0,Math.PI*2);c.fill();
  }
 }
 c.restore();return true;
}
