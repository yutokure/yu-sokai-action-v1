// Static glacier legibility is independent of snowfall, quality and audio.
// Dark fractures remain walls; the display never creates a snow bridge.
import {hash,field} from './mme-nature-fields.js';
export const isSnowPresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-15-04'&&p.artifact.descriptor.bindings?.weatherContent?.world==='W04';
const material=t=>(t?.floorMaterialId??'').split('/').at(-1),water=t=>t?.terrainKind==='wall'&&/water|ocean|river/.test(t?.wallMaterialId??''),wall=t=>t?.terrainKind==='wall',rgb=a=>`rgb(${a.map(n=>Math.round(n)).join(',')})`;
function paintSnow(c,o){
 const{tile,x,y,left,top,size,seed,tileAt}=o,r=o.map?.worldMap?.fragment?.compatibility?.weatherContent,wind=r?.wind??1,role=material(tile),shade=(field(x,y,seed^0x4f01,18)-.5)*12;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(water(tile)){
  c.fillStyle=rgb([21+shade,49+shade,70+shade]);c.fillRect(0,0,1.01,1.01);c.strokeStyle='rgba(102,177,205,.28)';c.lineWidth=.018;
  for(let k=0;k<2;k++){const yy=.2+k*.45+hash(x,k,seed)*.1;c.beginPath();c.moveTo(0,yy);c.lineTo(.45,yy-.035);c.lineTo(.65,yy+.03);c.lineTo(1,yy-.02);c.stroke();}
  c.strokeStyle='rgba(211,235,244,.60)';c.lineWidth=.055;for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]])if(!water(tileAt(x+dx,y+dy))){c.beginPath();if(dx){c.moveTo(dx<0?0:1,0);c.lineTo(dx<0?0:1,1);}else{c.moveTo(0,dy<0?0:1);c.lineTo(1,dy<0?0:1);}c.stroke();}
 }else if(wall(tile)){
  const south=!wall(tileAt(x,y+1)),west=!wall(tileAt(x-1,y)),north=!wall(tileAt(x,y-1));
  c.fillStyle=rgb([70+shade,125+shade,153+shade]);c.fillRect(0,0,1.01,1.01);c.fillStyle=rgb([168+shade,206+shade,218+shade]);c.beginPath();c.moveTo(west?.08:0,north?.08:0);c.lineTo(1,north?.03:0);c.lineTo(1,south?.65:1);c.lineTo(0,south?.76:1);c.closePath();c.fill();
  c.strokeStyle='rgba(238,250,249,.40)';c.lineWidth=.025;for(let k=0;k<2;k++){const yy=.20+k*.29;c.beginPath();c.moveTo(0,yy);c.lineTo(.45,yy+.03);c.lineTo(1,yy-.02);c.stroke();}
  c.strokeStyle='rgba(24,77,111,.48)';c.lineWidth=.028;const xx=.2+hash(x,y,seed^0x4f02)*.6;c.beginPath();c.moveTo(xx,.02);c.lineTo(xx-.08,.29);c.lineTo(xx+.09,.64);c.stroke();
 }else{
  const snow=role==='surface-snow',ice=role==='surface-ice',base=snow?[225,235,234]:ice?[157,198,210]:[137,153,157];c.fillStyle=rgb(base.map(n=>n+shade));c.fillRect(0,0,1.01,1.01);
  if(snow){c.strokeStyle='rgba(130,166,184,.25)';c.lineWidth=.025;for(let k=0;k<3;k++){const yy=.12+k*.31+Math.sin(x*.29+y*.21)*.06;c.beginPath();c.moveTo(0,yy);c.bezierCurveTo(.3,yy-.045*wind,.72,yy+.05*wind,1,yy+.015);c.stroke();}}
  else if(ice){c.strokeStyle='rgba(52,121,151,.26)';c.lineWidth=.016;const a=hash(x,y,seed^0x4f03);c.beginPath();c.moveTo(a,0);c.lineTo(a+.12,.32);c.lineTo(a-.08,.7);c.lineTo(a+.05,1);c.stroke();c.strokeStyle='rgba(233,250,249,.32)';c.lineWidth=.025;c.beginPath();c.moveTo(0,.3);c.lineTo(1,.3+Math.sin(x*.4+y*.23)*.12);c.stroke();}
  else{for(let k=0;k<4;k++){const a=hash(x,k,seed^0x4f04),b=hash(y,k,seed^0x4f05);c.fillStyle=k%2?'rgba(61,88,107,.30)':'rgba(224,231,227,.35)';c.beginPath();c.ellipse(a,b,.045,.025,.2,0,Math.PI*2);c.fill();}}
 }
 c.restore();return true;
}
const caches=new WeakMap(),SIZE=32,MAX=4096;
export function drawSnowBase(c,o){
 if(!isSnowPresentation(o.profile)||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.y<0||o.x>=64||o.y>=64||o.map?.worldMap?.fragment?.bounds?.width!==64||o.map?.worldMap?.fragment?.bounds?.height!==64)return false;
 let cache=caches.get(o.map);if(!cache){cache={sprites:new Map(),stats:{schemaVersion:'t15-snow-base-cache-v1',requests:0,hits:0,builds:0,evictions:0,entries:0,maxEntries:MAX,logicalRgbaBytes:0,buildMs:0}};caches.set(o.map,cache);o.map.weatherSnowRenderStats=cache.stats;}
 const near=new Map(),ids=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const t=dx||dy?o.tileAt(o.x+dx,o.y+dy):o.tile;near.set(`${o.x+dx},${o.y+dy}`,t);ids.push(`${t?.terrainKind??''}:${t?.floorMaterialId??''}:${t?.wallMaterialId??''}`);}
 const r=o.map.worldMap.fragment.compatibility.weatherContent,key=`${o.profile.artifact.provenance?.foundation?.generationIdentity}|${o.seed}|${r.floor}|${r.wind}|${o.x},${o.y}|${ids.join('|')}`,stats=cache.stats;stats.requests++;let sprite=cache.sprites.get(key);
 if(sprite){cache.sprites.delete(key);cache.sprites.set(key,sprite);stats.hits++;}else{const start=performance.now();if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SIZE,SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SIZE;}else return paintSnow(c,o);paintSnow(sprite.getContext('2d'),{...o,left:0,top:0,size:SIZE,tileAt:(a,b)=>near.get(`${a},${b}`)??o.tileAt(a,b)});cache.sprites.set(key,sprite);stats.builds++;stats.buildMs+=performance.now()-start;while(cache.sprites.size>MAX){cache.sprites.delete(cache.sprites.keys().next().value);stats.evictions++;}stats.entries=cache.sprites.size;stats.logicalRgbaBytes=stats.entries*SIZE*SIZE*4;}
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}
