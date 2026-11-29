// W02's layered slate, low heath and rain gutters are static physical assets.
// They remain identical under Normal/Low/true FX OFF. No collision is inferred
// from colour and no accepted Core material is changed.
import {hash,field} from './mme-nature-fields.js';
export const isRidgePresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-15-02'&&p.artifact.descriptor.bindings?.weatherContent?.world==='W02';
const ground=t=>(t?.floorMaterialId??'').split('/').at(-1),water=t=>t?.terrainKind==='wall'&&/water/.test(t?.wallMaterialId??''),cliff=t=>t?.terrainKind==='wall'&&!water(t);
const colors={'surface-rough-rock':[121,132,137],'surface-gravel':[133,140,135],'surface-grass':[99,120,101],'surface-mud':[91,112,114],'surface-dirt':[126,129,111],'surface-riverbank':[123,132,118],'surface-river':[83,111,118]};
const rgb=a=>`rgb(${a.map(n=>Math.round(n)).join(',')})`,mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
function paintRidge(c,o){
 const {tile,x,y,left,top,size,seed,tileAt}=o,isWater=water(tile),isCliff=cliff(tile),role=ground(tile);
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 const light=field(x,y,seed^611,14)*12-6;
 if(isWater){
  const deep=/deep|ocean/.test(tile.wallMaterialId??'');c.fillStyle=rgb((deep?[35,57,72]:[48,82,94]).map(v=>v+light));c.fillRect(0,0,1.01,1.01);
  c.lineWidth=.012;c.strokeStyle='rgba(166,192,190,.24)';
  // Small oblique rain/flow marks have coherent direction, not glitter/noise.
  for(let k=0;k<2;k++){const yy=.22+k*.44+hash(x,k,seed)*.12;c.beginPath();c.moveTo(.1,yy);c.bezierCurveTo(.35,yy-.08,.6,yy+.03,.92,yy-.06);c.stroke();}
  for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]])if(!water(tileAt(x+dx,y+dy))){c.strokeStyle='rgba(32,48,54,.38)';c.lineWidth=.06;c.beginPath();if(dx){c.moveTo(dx<0?0:1,0);c.lineTo(dx<0?0:1,1);}else{c.moveTo(0,dy<0?0:1);c.lineTo(1,dy<0?0:1);}c.stroke();}
 }else if(isCliff){
  c.fillStyle=rgb([63+light,77+light,88+light]);c.fillRect(0,0,1.01,1.01);
  // Connected rock ribs have a bright upper shelf and a lower dark scarp;
  // only actual outside edges get the pronounced face, so masses read whole.
  const south=!cliff(tileAt(x,y+1)),west=!cliff(tileAt(x-1,y)),north=!cliff(tileAt(x,y-1));
  c.fillStyle=rgb([103+light,118+light,125+light]);c.beginPath();c.moveTo(west?.10:0,north?.12:0);c.lineTo(1,north?.04:0);c.lineTo(1,south?.68:1);c.lineTo(0,south?.79:1);c.closePath();c.fill();
  c.strokeStyle='rgba(186,198,190,.24)';c.lineWidth=.018;for(let k=0;k<3;k++){const yy=.22+k*.24+field(x+k,y,seed^617,4)*.06;c.beginPath();c.moveTo(0,yy);c.lineTo(.36,yy-.05);c.lineTo(1,yy+.015);c.stroke();}
  c.strokeStyle='rgba(24,40,51,.48)';c.lineWidth=.028;const xx=.25+hash(x,y,seed^619)*.5;c.beginPath();c.moveTo(xx,.04);c.lineTo(xx-.13,.39);c.lineTo(xx+.04,.74);c.stroke();
 }else{
  // Smooth material transitions apply only to walkable ground; an actual wall
  // never bleeds its collision colour into an invented floor. Wide geological
  // bands cross cell seams in world coordinates rather than using a tile atlas.
  const base=colors[role]??colors['surface-gravel'];
  const sample=(wx,wy)=>{const ix=Math.floor(wx-.5),iy=Math.floor(wy-.5),u=wx-.5-ix,v=wy-.5-iy,at=(a,b)=>{const t=tileAt(a,b);return t?.terrainKind==='wall'?base:colors[ground(t)]??base;};const b=mix(mix(at(ix,iy),at(ix+1,iy),u),mix(at(ix,iy+1),at(ix+1,iy+1),u),v),strata=Math.sin((wx+wy*.36)*3+field(wx,wy,seed^621,8)*2)*2.2,shadow=field(wx,wy,seed^622,18)*12-6;return b.map(k=>k+strata+shadow);};
  // Sample the environmental colour on a small lattice, then interpolate each
  // cached pixel. This removes visible subcell rectangles without re-sampling
  // environmental fields or neighbours for every pixel/frame.
  if(typeof ImageData==='function'&&(typeof OffscreenCanvas==='function'||typeof document!=='undefined')){
   const grid=Array.from({length:5},(_,yy)=>Array.from({length:5},(_,xx)=>sample(x+xx/4,y+yy/4))),bytes=new Uint8ClampedArray(32*32*4);
   for(let yy=0;yy<32;yy++)for(let xx=0;xx<32;xx++){
    const u=(xx+.5)/8,v=(yy+.5)/8,ix=Math.min(3,Math.floor(u)),iy=Math.min(3,Math.floor(v)),col=mix(mix(grid[iy][ix],grid[iy][ix+1],u-ix),mix(grid[iy+1][ix],grid[iy+1][ix+1],u-ix),v-iy),grain=(hash(x*32+xx,y*32+yy,seed^634)-.5)*2.4,index=(yy*32+xx)*4;
    for(let k=0;k<3;k++)bytes[index+k]=col[k]+grain;bytes[index+3]=255;
   }
   const texture=typeof OffscreenCanvas==='function'?new OffscreenCanvas(32,32):document.createElement('canvas');texture.width=texture.height=32;texture.getContext('2d').putImageData(new ImageData(bytes,32,32),0,0);c.drawImage(texture,0,0,1.01,1.01);
  }else{c.fillStyle=rgb(sample(x+.5,y+.5));c.fillRect(0,0,1.01,1.01);}
  if(role==='surface-grass'){
   c.strokeStyle='rgba(57,85,66,.30)';c.lineWidth=.016;for(let k=0;k<4;k++){const a=hash(x,k,seed^625),b=hash(y,k,seed^626);c.beginPath();c.moveTo(a,b);c.lineTo(a+.055,b-.07);c.stroke();}
  }else{
   c.strokeStyle='rgba(49,72,83,.20)';c.lineWidth=.014;for(let k=0;k<2;k++){const a=hash(x,k,seed^629),b=hash(y,k,seed^630);c.beginPath();c.moveTo(a,b);c.lineTo(a+.16,b-.05);c.lineTo(a+.23,b-.035);c.stroke();}
  }
 }
 c.restore();return true;
}
// Bounded logical RGBA admission, not a browser-heap claim. Map lifetime and
// actual 3x3 terrain/material identity prevent stale water/cliff/Floor sprites.
const caches=new WeakMap(),SIZE=32,MAX=1024;
export function drawRidgeBase(c,o){
 if(!isRidgePresentation(o.profile))return false;
 const owner=o.map??o.profile;let cache=caches.get(owner);if(!cache){cache={sprites:new Map(),stats:{schemaVersion:'t15-ridge-base-cache-v1',requests:0,hits:0,builds:0,evictions:0,entries:0,maxEntries:MAX,logicalRgbaBytes:0,buildMs:0}};caches.set(owner,cache);if(o.map)o.map.weatherRidgeRenderStats=cache.stats;}
 const near=new Map(),ids=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const t=dx||dy?o.tileAt(o.x+dx,o.y+dy):o.tile;near.set(`${o.x+dx},${o.y+dy}`,t);ids.push(`${t?.terrainKind??''}:${t?.floorMaterialId??''}:${t?.wallMaterialId??''}`);}
 const key=`${o.profile.artifact.provenance?.foundation?.generationIdentity??'W02'}|${o.seed}|${o.x},${o.y}|${ids.join('|')}`,stats=cache.stats;stats.requests++;let sprite=cache.sprites.get(key);
 if(sprite){cache.sprites.delete(key);cache.sprites.set(key,sprite);stats.hits++;}else{
  const start=performance.now();if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SIZE,SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SIZE;}else return paintRidge(c,o);
  paintRidge(sprite.getContext('2d'),{...o,left:0,top:0,size:SIZE,tileAt:(a,b)=>near.get(`${a},${b}`)??o.tileAt(a,b)});cache.sprites.set(key,sprite);stats.builds++;stats.buildMs+=performance.now()-start;while(cache.sprites.size>MAX){cache.sprites.delete(cache.sprites.keys().next().value);stats.evictions++;}stats.entries=cache.sprites.size;stats.logicalRgbaBytes=stats.entries*SIZE*SIZE*4;
 }
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}
