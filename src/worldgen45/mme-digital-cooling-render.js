// Static W03 physical readback: native cliff blocks, silver MST conduits and
// source-room server fins. No animation or simulated airflow/temperature.
import {hash} from './mme-nature-fields.js';
const cache=new WeakMap();
export const isDigitalCooling=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-03'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W03';
export function coolingRenderView(map){const f=map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(!f||r?.world!=='W03')return null;let v=cache.get(f);if(v?.receipt===r)return v;const fins=new Uint8Array(4096),conduits=new Uint8Array(4096);for(const fin of r.fins)for(const i of fin.cells)fins[i]=1;for(const i of r.sourceProjection.painted)conduits[i]=1;v={fragment:f,receipt:r,fins,conduits};cache.set(f,v);return v;}
export function drawDigitalCoolingBase(c,o){
 if(!isDigitalCooling(o.profile))return false;const v=coolingRenderView(o.map);if(!v)return false;const{x,y,left,top,size,tile}=o,i=y*64+x;if(x<0||x>=64||y<0||y>=64||!v.fragment.floorMask[i]&&!v.fragment.wallMask[i])return false;const wall=tile?.terrainKind==='wall';if(wall&&/water/.test(tile?.wallMaterialId??''))return false;
 const r=v.receipt,noise=hash(x,y,o.seed^190351)*5,role=r.roleAt[i],elevation=r.geology.elevation[i];c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(wall&&v.fins[i]){c.fillStyle='#252d37';c.fillRect(0,0,1.01,1.01);c.fillStyle='#777c83';c.fillRect(.04,.04,.92,.73);c.fillStyle='#303d48';for(let n=0;n<4;n++)c.fillRect(.13,.12+n*.14,.74,.065);c.fillStyle='#ba8a64';c.fillRect(.06,.04,.045,.72);c.fillStyle='#141c26';c.fillRect(0,.8,1,.20);}
 else if(wall){const h=Math.min(1,Math.max(0,elevation));c.fillStyle=`rgb(${29+h*28+noise},${39+h*27+noise},${48+h*23+noise})`;c.fillRect(0,0,1.01,1.01);c.fillStyle='#7a8790';c.globalAlpha=.32;c.fillRect(.02,.03,.96,.07);c.fillRect(.12,.41,.75,.035);c.globalAlpha=1;c.fillStyle='#1c2933';c.fillRect(0,.80,1,.20);}
 else{c.fillStyle=role===1?`rgb(${49+noise},${66+noise},${77+noise})`:role===3?`rgb(${54+noise},${48+noise},${51+noise})`:role===2?`rgb(${55+noise},${62+noise},${65+noise})`:`rgb(${39+noise},${53+noise},${64+noise})`;c.fillRect(0,0,1.01,1.01);
  if(v.conduits[i]){c.strokeStyle='#9bafb7';c.lineWidth=.075;c.lineCap='square';c.beginPath();for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]){const xx=x+dx,yy=y+dy,j=yy*64+xx;if(xx>=0&&xx<64&&yy>=0&&yy<64&&v.conduits[j]){c.moveTo(.5,.5);c.lineTo(.5+dx*.52,.5+dy*.52);}}c.stroke();c.fillStyle='#738c98';c.fillRect(.44,.44,.12,.12);}
  else if(role===3&&x%3===0&&y%3===0){c.fillStyle='#76605a';c.fillRect(.44,.44,.06,.06);}
 }
 c.restore();return true;
}
