// Quiet loose-leaf page garden. Geometry and black fractures are read from the
// actual physical map; no blinking, scrolling text or simulated filesystem.
import {hash} from './mme-nature-fields.js';
export const isDigitalGarden=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-19-04'&&p.artifact.descriptor.bindings?.digitalContent?.world==='W04';
const cache=new WeakMap();
export function gardenRenderView(map){const f=map?.worldMap?.fragment,r=f?.compatibility?.digitalContent;if(!f||r?.world!=='W04')return null;let v=cache.get(f);if(v?.receipt===r)return v;const folded=new Uint8Array(4096),bridges=new Uint8Array(4096);for(const a of r.folds)for(const i of a.cells)folded[i]=1;for(const i of r.native.bridges)bridges[i]=1;v={fragment:f,receipt:r,folded,bridges};cache.set(f,v);return v;}
export function drawDigitalGardenBase(c,o){if(!isDigitalGarden(o.profile))return false;const v=gardenRenderView(o.map);if(!v)return false;const{x,y,left,top,size,tile}=o;if(x<0||y<0||x>=64||y>=64)return false;const i=y*64+x,r=v.receipt,wall=tile?.terrainKind==='wall',noise=hash(x,y,o.seed^190451)*4;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(!r.native.land[i]&&!v.bridges[i]){c.fillStyle='#090b18';c.fillRect(0,0,1.01,1.01);if((x+y*3)%11===0){c.fillStyle='#18192a';c.fillRect(.47,.49,.04,.025);}}
 else if(v.folded[i]){if(r.floor===3){c.fillStyle='#242230';c.fillRect(0,0,1.01,1.01);c.strokeStyle='#514554';c.lineWidth=.04;c.strokeRect(.06,.06,.88,.78);c.fillStyle='#0c0e1b';c.fillRect(.14,.17,.74,.58);}else{c.fillStyle='#615568';c.fillRect(0,0,1.01,1.01);c.fillStyle='#c6bdb2';c.fillRect(.04,.04,.91,.68);c.fillStyle='#ded3bf';c.beginPath();c.moveTo(.65,.04);c.lineTo(.95,.33);c.lineTo(.65,.33);c.closePath();c.fill();c.strokeStyle='#827583';c.lineWidth=.035;for(let n=0;n<3;n++){c.beginPath();c.moveTo(.15,.27+n*.13);c.lineTo(.55,.27+n*.13);c.stroke();}c.fillStyle='#36303e';c.fillRect(0,.78,1,.22);}}
 else if(wall){c.fillStyle='#383341';c.fillRect(0,0,1.01,1.01);c.fillStyle='#736475';c.fillRect(.04,.06,.92,.06);c.fillStyle='#1e1d2c';c.fillRect(0,.8,1,.2);}
 else{c.fillStyle=v.bridges[i]?'#a6a0ad':r.roleAt[i]===1?`rgb(${49+noise},${46+noise},${63+noise})`:r.roleAt[i]===2?`rgb(${89+noise},${85+noise},${98+noise})`:`rgb(${137+noise},${128+noise},${125+noise})`;c.fillRect(0,0,1.01,1.01);
  if(r.free[i]&&r.seams[i]){c.fillStyle='#bdafb8';c.fillRect(.46,.45,.08,.1);}
  if(v.bridges[i]){c.strokeStyle='#e1d5c4';c.lineWidth=.025;c.strokeRect(.09,.1,.82,.8);}
  else if(r.free[i]){const label=r.labels[i];c.strokeStyle='#6b5d70';c.lineWidth=.035;c.beginPath();for(const[dx,dy]of[[1,0],[0,1]]){const xx=x+dx,yy=y+dy,j=yy*64+xx;if(xx<64&&yy<64&&r.labels[j]!==label){c.moveTo(dx?1:0,dy?1:0);c.lineTo(1,1);}}c.stroke();}
 }
 c.restore();return true;}
