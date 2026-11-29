// Static urban interfaces: no flicker, fake motion, or collision-only facade.
import {hash} from './mme-nature-fields.js';
export const isDigitalBoundary=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-06'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W06';
export function drawDigitalBoundaryBase(c,o){
 if(!isDigitalBoundary(o.profile))return false;const f=o.map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(r?.world!=='W06')return false;const{x,y,left,top,size,tile}=o;if(x<0||x>=64||y<0||y>=64)return false;const i=y*64+x,role=r.roleAt[i],wall=tile?.terrainKind==='wall',grain=hash(x,y,o.seed^190631)*5;c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(!r.native.land[i]&&wall){c.fillStyle='#101c2a';c.fillRect(0,0,1.01,1.01);c.fillStyle='#273e51';c.fillRect(.1,.58,.28,.025);}
 else if(r.wallMask[i]||r.coreMask[i]){c.fillStyle=role===1?'#515963':role===2?'#46657c':'#283745';c.fillRect(0,0,1.01,1.01);c.fillStyle='#12212d';c.fillRect(.08,.18,.84,.6);c.strokeStyle=role===1?'#e0ded1':role===2?'#83d5e6':'#c28ab1';c.lineWidth=.035;c.strokeRect(.08,.18,.84,.6);c.beginPath();c.moveTo(.5,.18);c.lineTo(.5,.78);c.moveTo(.08,.45);c.lineTo(.92,.45);c.stroke();c.fillStyle='#111a24';c.fillRect(0,.84,1,.16);}
 else if(wall){c.fillStyle='#3b414e';c.fillRect(0,0,1.01,1.01);c.fillStyle='#656b78';c.fillRect(.03,.08,.94,.08);c.fillStyle='#1d2836';c.fillRect(0,.84,1,.16);}
 else{c.fillStyle=role===1?`rgb(${175+grain},${175+grain},${166+grain})`:role===2?`rgb(${75+grain},${105+grain},${122+grain})`:role===3?`rgb(${59+grain},${52+grain},${78+grain})`:'#7c8791';c.fillRect(0,0,1.01,1.01);c.strokeStyle=role===1?'#92958e':role===2?'#466174':'#4f465d';c.lineWidth=.018;c.strokeRect(.04,.04,.92,.92);if(r.seams[i]){c.strokeStyle='#b7e2df';c.lineWidth=.04;c.beginPath();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<64&&yy>=0&&yy<64&&r.seams[yy*64+xx]){c.moveTo(.5,.5);c.lineTo(.5+dx*.51,.5+dy*.51);}}c.stroke();}else if(r.native.protectedRoute[i]){c.strokeStyle='#c4c9c8';c.lineWidth=.04;c.beginPath();c.moveTo(.2,.73);c.lineTo(.8,.73);c.stroke();}}
 c.restore();return true;
}
