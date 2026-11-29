// W01 owns these static base assets. They consume real materials/plant IDs,
// never rewrite collision, and remain identical at Normal/Low/true FX OFF.
import {hash,field} from './mme-nature-fields.js';
export const isMarshPresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-15-01'&&p.artifact.descriptor.bindings?.weatherContent?.world==='W01';
const ground=t=>(t?.floorMaterialId??'').split('/').at(-1),water=t=>/water/.test(t?.wallMaterialId??'');
const colors={'surface-mud':[79,94,77],'surface-dirt':[107,112,79],'surface-moss':[64,101,76],'surface-grass':[92,116,77],'surface-riverbank':[94,107,82],'surface-gravel':[104,110,91],'surface-trail':[110,114,83],'surface-river':[69,105,103],'surface-shallow-water':[69,105,103]};
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t),rgb=a=>`rgb(${a.map(n=>Math.round(n)).join(',')})`;
function paintMarshBase(c,{tile,profile,x,y,left,top,size,seed,tileAt}){
 if(!isMarshPresentation(profile))return false;
 const role=ground(tile),isWater=tile.terrainKind==='wall'&&water(tile);if(tile.terrainKind==='wall'&&!isWater||!isWater&&role!=='surface-wood-floor'&&!colors[role])return false;
 c.save();c.beginPath();c.rect(left,top,size+.5,size+.5);c.clip();
 if(isWater){c.fillStyle=rgb([33,62,64].map(v=>v+field(x,y,seed^931,11)*9));c.fillRect(left,top,size+1,size+1);c.strokeStyle='rgba(156,183,164,.14)';c.lineWidth=Math.max(.6,size*.012);for(let k=0;k<2;k++){const yy=(k+.25+hash(x,k,seed)*.35)*size/2;c.beginPath();c.moveTo(left,top+yy);c.bezierCurveTo(left+size*.3,top+yy-size*.035,left+size*.6,top+yy+size*.035,left+size,top+yy);c.stroke();}}
 else if(role==='surface-wood-floor'){
  // Weathered transverse planks follow the actual branching timber network.
  // Fine irregular grain replaces the indoor parquet atlas completely.
  c.fillStyle='#9b9f86';c.fillRect(left,top,size+1,size+1);
  const wood=(a,b)=>ground(tileAt(a,b))==='surface-wood-floor',horizontal=Number(wood(x-1,y))+Number(wood(x+1,y))>=Number(wood(x,y-1))+Number(wood(x,y+1));
  c.strokeStyle='rgba(63,76,63,.55)';c.lineWidth=Math.max(.65,size*.018);
  for(let k=0;k<4;k++){const q=(k+.12+hash(horizontal?x:y,k,seed)*.12)*size/4;c.beginPath();if(horizontal){c.moveTo(left+q,top);c.lineTo(left+q,top+size);}else{c.moveTo(left,top+q);c.lineTo(left+size,top+q);}c.stroke();}
  c.strokeStyle='rgba(218,222,189,.28)';c.lineWidth=Math.max(.45,size*.012);
  for(let k=0;k<5;k++){const a=hash(x,k,seed^933),b=hash(y,k,seed^934);c.beginPath();if(horizontal){c.moveTo(left+a*size,top+b*size);c.lineTo(left+Math.min(1,a+.14)*size,top+b*size);}else{c.moveTo(left+a*size,top+b*size);c.lineTo(left+a*size,top+Math.min(1,b+.14)*size);}c.stroke();}
  c.strokeStyle='rgba(47,65,54,.40)';c.lineWidth=Math.max(1,size*.04);for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]])if(!wood(x+dx,y+dy)){c.beginPath();if(dx){c.moveTo(left+(dx<0?0:size),top);c.lineTo(left+(dx<0?0:size),top+size);}else{c.moveTo(left,top+(dy<0?0:size));c.lineTo(left+size,top+(dy<0?0:size));}c.stroke();}
 }else{
  // Bilinear habitat color crosses cell borders. Smooth environmental fields
  // provide texture; no random full-tile tint squares or quality-only patches.
  const sample=(wx,wy)=>{const ix=Math.floor(wx-.5),iy=Math.floor(wy-.5),u=wx-.5-ix,v=wy-.5-iy,at=(a,b)=>colors[ground(tileAt(a,b))]??colors[role];const base=mix(mix(at(ix,iy),at(ix+1,iy),u),mix(at(ix,iy+1),at(ix+1,iy+1),u),v),n=(field(wx,wy,seed^371,7)-.5)*13+(field(wx,wy,seed^372,2)-.5)*6;return base.map(k=>k+n);};
  for(let gy=0;gy<4;gy++)for(let gx=0;gx<4;gx++){c.fillStyle=rgb(sample(x+(gx+.5)/4,y+(gy+.5)/4));c.fillRect(left+gx*size/4,top+gy*size/4,size/4+.5,size/4+.5);}
  c.strokeStyle='rgba(44,65,44,.17)';c.lineWidth=Math.max(.45,size*.011);for(let k=0;k<5;k++){const a=hash(x,k,seed^381),b=hash(y,k,seed^382);c.beginPath();c.moveTo(left+a*size,top+b*size);c.lineTo(left+(a+.035)*size,top+(b-.025)*size);c.stroke();}
 }
 c.restore();return true;
}
// Per-map lifetime: no cross-Floor/reload sprite reuse. Static quality changes
// intentionally reuse identical assets. Logical RGBA admission is 4MiB; browser
// Canvas/key overhead is separate and is not represented as a whole-heap cap.
const baseSprites=new WeakMap(),SPRITE_SIZE=32,MAX_SPRITES=1024;
export function drawMarshBase(c,o){
 const {tile,profile,x,y,left,top,size,seed,map}=o;
 if(!isMarshPresentation(profile))return false;
 const role=ground(tile),isWater=tile.terrainKind==='wall'&&water(tile);
 if(tile.terrainKind==='wall'&&!isWater||!isWater&&role!=='surface-wood-floor'&&!colors[role])return false;
 const owner=map??profile;let record=baseSprites.get(owner);
 if(!record){const stats={schemaVersion:'t15-marsh-base-cache-v1',requests:0,hits:0,builds:0,evictions:0,neighbourReads:0,entries:0,maxEntries:MAX_SPRITES,spritePixels:SPRITE_SIZE*SPRITE_SIZE,logicalRgbaBytes:0,buildMs:0};record={sprites:new Map(),stats};baseSprites.set(owner,record);if(map)map.weatherMarshRenderStats=stats;}
 const {sprites,stats}=record;stats.requests++;
 const near=new Map(),signature=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const t=dx===0&&dy===0?tile:o.tileAt(x+dx,y+dy);near.set(`${x+dx},${y+dy}`,t);signature.push(`${t?.terrainKind??'unknown'}:${t?.floorMaterialId??''}:${t?.wallMaterialId??''}`);if(dx||dy)stats.neighbourReads++;}
 const generation=profile.artifact.provenance?.foundation?.generationIdentity??profile.artifact.descriptor.logicalWorldId,key=`${generation}|${seed}|${x},${y}|${signature.join('|')}`;
 let sprite=sprites.get(key);
 if(sprite){sprites.delete(key);sprites.set(key,sprite);stats.hits++;}
 else{
  const start=performance.now();
  if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SPRITE_SIZE,SPRITE_SIZE);
  else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SPRITE_SIZE;}
  else return paintMarshBase(c,o);
  const target=sprite.getContext('2d');paintMarshBase(target,{...o,left:0,top:0,size:SPRITE_SIZE,tileAt:(a,b)=>near.get(`${a},${b}`)??o.tileAt(a,b)});sprites.set(key,sprite);stats.builds++;stats.buildMs+=performance.now()-start;
  while(sprites.size>MAX_SPRITES){sprites.delete(sprites.keys().next().value);stats.evictions++;}
  stats.entries=sprites.size;stats.logicalRgbaBytes=sprites.size*SPRITE_SIZE*SPRITE_SIZE*4;
 }
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,left,top,size+.5,size+.5);c.restore();return true;
}
export function drawMarshWillow(c,{x,y,left,top,size,seed}){
 c.save();c.translate(left,top);c.scale(size,size);
 c.fillStyle='rgba(18,40,28,.25)';c.beginPath();c.ellipse(.51,.88,.36,.10,0,0,Math.PI*2);c.fill();
 c.strokeStyle='#4a5040';c.lineWidth=.085;c.lineCap='round';c.beginPath();c.moveTo(.46,.85);c.bezierCurveTo(.54,.65,.43,.49,.53,.32);c.stroke();
 c.strokeStyle='#65705a';c.lineWidth=.025;c.beginPath();c.moveTo(.48,.72);c.lineTo(.36,.46);c.moveTo(.49,.62);c.lineTo(.68,.40);c.stroke();
 for(let k=0;k<6;k++){const a=k/6*Math.PI*2,px=.5+Math.cos(a)*.22,py=.32+Math.sin(a)*.10;c.fillStyle=['#718458','#819166','#607b57'][k%3];c.beginPath();c.ellipse(px,py,.22,.17,a*.12,0,Math.PI*2);c.fill();}
 for(let k=0;k<13;k++){const px=.12+k*.062,py=.25+Math.abs(px-.5)*.14,end=.53+hash(x+k,y,seed^491)*.22;c.strokeStyle=k%3===0?'#9aaa78':'#5c7954';c.lineWidth=.017;c.beginPath();c.moveTo(px,py);c.bezierCurveTo(px-.04,py+.11,px+.035,end-.09,px-.025,end);c.stroke();}
 c.restore();
}
export function drawMarshReeds(c,{x,y,left,top,size,seed}){
 c.save();c.translate(left,top);c.scale(size,size);c.lineCap='round';for(let k=0;k<7;k++){const px=.2+hash(x,k,seed^521)*.6,tip=.22+hash(y,k,seed^522)*.31;c.strokeStyle=k%2?'#7d8759':'#92966b';c.lineWidth=.022;c.beginPath();c.moveTo(px,.86);c.bezierCurveTo(px-.02,.64,px+.04,.4,px+.04,tip);c.stroke();c.strokeStyle='#605c3e';c.lineWidth=.042;c.beginPath();c.moveTo(px+.04,tip);c.lineTo(px+.04,tip-.10);c.stroke();}c.restore();
}
