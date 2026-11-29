// Ceramic execution decks, dark native water and amber closed-loop aisles.
// Geometry is read only from the actual map; no blinking or simulated CPU.
import {hash} from './mme-nature-fields.js';
export const isDigitalComputation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-05'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W05';
export function drawDigitalComputationBase(c,o){
 if(!isDigitalComputation(o.profile))return false;const f=o.map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(r?.world!=='W05')return false;const{x,y,left,top,size,tile}=o;if(x<0||x>=64||y<0||y>=64)return false;const i=y*64+x,wall=tile?.terrainKind==='wall',grain=hash(x,y,o.seed^190531)*5;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(!r.native.land[i]){const inner=Math.hypot(x-31.5,y-31.5)<17;c.fillStyle=inner?'#101725':'#080e1a';c.fillRect(0,0,1.01,1.01);if((x*3+y)%13===0){c.fillStyle=inner?'#25374c':'#172636';c.fillRect(.44,.49,.12,.015);}}
 else if(r.bankMask[i]){c.fillStyle='#292735';c.fillRect(0,0,1.01,1.01);c.fillStyle='#c4b6a0';c.fillRect(.07,.04,.86,.65);c.fillStyle='#726780';c.fillRect(.13,.13,.74,.34);c.fillStyle='#dfaa68';c.fillRect(.2,.53,.6,.035);c.fillStyle='#403849';c.fillRect(.07,.72,.86,.15);c.strokeStyle='#a4948a';c.lineWidth=.025;for(let n=0;n<3;n++){c.beginPath();c.moveTo(.22+n*.22,.18);c.lineTo(.22+n*.22,.4);c.stroke();}}
 else if(wall){c.fillStyle='#49414a';c.fillRect(0,0,1.01,1.01);c.fillStyle='#8c7b68';c.fillRect(.035,.06,.93,.09);c.strokeStyle='#302b38';c.lineWidth=.035;c.beginPath();c.moveTo(.15,.24);c.lineTo(.84,.24);c.moveTo(.5,.24);c.lineTo(.5,.79);c.stroke();c.fillStyle='#272530';c.fillRect(0,.81,1,.19);}
 else{const role=r.roles[i];c.fillStyle=role===1?`rgb(${137+grain},${126+grain},${112+grain})`:role===2?`rgb(${97+grain},${95+grain},${105+grain})`:role===3?`rgb(${63+grain},${76+grain},${91+grain})`:'#82817f';c.fillRect(0,0,1.01,1.01);c.strokeStyle='#5a515a';c.lineWidth=.015;c.strokeRect(.025,.025,.95,.95);
  if(r.loopMask[i]){c.strokeStyle='#efbd79';c.lineWidth=.07;c.lineCap='square';c.beginPath();let connected=0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<64&&yy>=0&&yy<64&&r.loopMask[yy*64+xx]){c.moveTo(.5,.5);c.lineTo(.5+dx*.51,.5+dy*.51);connected++;}}if(!connected){c.moveTo(.4,.5);c.lineTo(.6,.5);}c.stroke();}
  else if(r.native.protectedRoute[i]){c.strokeStyle='#c9cdc2';c.lineWidth=.04;c.beginPath();c.moveTo(.15,.75);c.lineTo(.85,.75);c.stroke();}
 }
 c.restore();return true;
}
