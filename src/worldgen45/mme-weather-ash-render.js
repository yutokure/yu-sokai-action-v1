// Actual W03 ash/tuff, eroded basalt and contour cultivation. Terrain channels
// remain authoritative; this static display does not create walkable banks.
import {hash,field} from './mme-nature-fields.js';
import {selectAshSource} from './mme-weather-ash-source.js';
export const isAshPresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-15-03'&&p.artifact.descriptor.bindings?.weatherContent?.world==='W03';
const ground=t=>(t?.floorMaterialId??'').split('/').at(-1),wall=t=>(t?.wallMaterialId??'').split('/').at(-1),water=t=>t?.terrainKind==='wall'&&/water|river|swamp/.test(wall(t)),blocked=t=>t?.terrainKind==='wall';
const colors={'surface-ash':[177,168,155],'surface-rough-rock':[89,80,77],'surface-barren-ground':[112,97,87],'surface-dirt':[137,119,96],'surface-farmland':[133,116,92],'surface-grass':[112,122,87],'surface-moss':[100,112,83],'surface-gravel':[129,117,102],'surface-sand':[155,144,124]};
const rgb=a=>`rgb(${a.map(n=>Math.round(n)).join(',')})`,mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const caches=new WeakMap(),SIZE=32,MAX=4096;
function sourceControl(o,cache){
 const r=o.map?.worldMap?.fragment?.compatibility?.weatherContent;
 if(r?.world!=='W03')return null;
 const key=`${r.rawSource.poolSha256}:${r.rawSource.templateId}:${r.rawSource.thermalSha256}:${r.rawSource.consumerSeed}:${r.wind}`;
 if(cache.sourceKey!==key||cache.plotArray!==r.plots){
  const actual=selectAshSource(o.profile.artifact.descriptor.bindings.weatherContent.source,r.rawSource.consumerSeed);
  if(actual.id!==r.rawSource.templateId||actual.receipt.thermalSha256!==r.rawSource.thermalSha256)throw Error('W03 display source differs from verified terrain');
  const plots=new Map();for(const p of r.plots)for(const i of p.cells)plots.set(i,p);
  if(plots.size>4096)throw Error('W03 plot display exceeds finite frame');
  cache.control={thermal:actual.thermal.value.data,plots,wind:r.wind};cache.sourceKey=key;cache.plotArray=r.plots;cache.sprites.clear();
  cache.stats.sourceRasterBytes=actual.thermal.value.data.byteLength;cache.stats.plotIndexEntries=plots.size;
 }
 return cache.control;
}
function paintAsh(c,o,control){
 const{tile,x,y,left,top,size,seed,tileAt}=o,material=ground(tile),height=(wx,wy)=>{const xx=clamp(Math.floor(wx),0,63),yy=clamp(Math.floor(wy),0,63);return control.thermal[yy*64+xx];},h=height(x,y),tone=field(x,y,seed^812,15)*9-4.5;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(water(tile)){
  c.fillStyle=rgb([48+tone*.4,53+tone*.4,63+tone*.4]);c.fillRect(0,0,1.01,1.01);
  c.lineWidth=.012;c.strokeStyle='rgba(175,169,166,.13)';const phase=Math.sin(x*.7+y*.22+seed)*.08;
  for(let k=0;k<2;k++){const yy=.24+k*.48+phase;c.beginPath();c.moveTo(0,yy);c.bezierCurveTo(.3,yy-.025,.65,yy+.03,1,yy);c.stroke();}
 }else if(blocked(tile)){
  const type=wall(tile),isAsh=type==='surface-ash-as-wall',isStone=type==='wall-stone',base=isAsh?[152,139,122]:isStone?[102,90,77]:[79,66,64];
  c.fillStyle=rgb(base.map(v=>v+tone));c.fillRect(0,0,1.01,1.01);
  const same=(a,b)=>blocked(tileAt(a,b))&&wall(tileAt(a,b))===type,south=!same(x,y+1),north=!same(x,y-1),west=!same(x-1,y);
  const cap=isAsh?[190,179,161]:isStone?[142,128,107]:[111,91,84];c.fillStyle=rgb(cap.map(v=>v+tone+h*4));c.beginPath();c.moveTo(west?.07:0,north?.10:0);c.lineTo(1,north?.06:0);c.lineTo(1,south?(isAsh?.82:.66):1);c.lineTo(0,south?(isAsh?.88:.74):1);c.closePath();c.fill();
  c.strokeStyle=isAsh?'rgba(220,208,187,.30)':'rgba(37,28,29,.36)';c.lineWidth=isAsh?.016:.024;
  for(let k=0;k<(isAsh?2:3);k++){const yy=.20+k*.24+Math.sin(x*.7+y*.2+k)*.035;c.beginPath();c.moveTo(0,yy);c.lineTo(.55,yy-.025-h*.03);c.lineTo(1,yy+.015);c.stroke();}
  if(!isAsh){const a=.2+hash(x,y,seed^814)*.5;c.strokeStyle='rgba(36,26,26,.36)';c.beginPath();c.moveTo(a,.04);c.lineTo(a+.08,.35);c.lineTo(a-.03,.62);c.stroke();}
 }else{
  const base=colors[material]??colors['surface-dirt'];
  const sample=(wx,wy)=>{
   const ix=Math.floor(wx-.5),iy=Math.floor(wy-.5),u=wx-.5-ix,v=wy-.5-iy,at=(a,b)=>{const t=tileAt(a,b);return blocked(t)?base:colors[ground(t)]??base;};
   const color=mix(mix(at(ix,iy),at(ix+1,iy),u),mix(at(ix,iy+1),at(ix+1,iy+1),u),v),hh=height(wx,wy),soft=field(wx,wy,seed^815,18)*10-5,windBand=Math.sin((wx*control.wind*.7+wy*.19+hh*3)*3)*1.7;
   const plot=control.plots.get(clamp(Math.floor(wy),0,63)*64+clamp(Math.floor(wx),0,63));
   const furrow=material==='surface-farmland'&&plot?Math.sin((-(wx-plot.x)*Math.sin(plot.angle)+(wy-plot.y)*Math.cos(plot.angle))*Math.PI)*4:0;
   return color.map((n,k)=>n+soft+windBand+(hh-.5)*(k===0?7:4)+furrow);
  };
  if(typeof ImageData==='function'&&(typeof OffscreenCanvas==='function'||typeof document!=='undefined')){
   const lattice=Array.from({length:5},(_,yy)=>Array.from({length:5},(_,xx)=>sample(x+xx/4,y+yy/4))),pixels=new Uint8ClampedArray(SIZE*SIZE*4);
   for(let yy=0;yy<SIZE;yy++)for(let xx=0;xx<SIZE;xx++){const u=(xx+.5)/8,v=(yy+.5)/8,ix=Math.min(3,Math.floor(u)),iy=Math.min(3,Math.floor(v)),col=mix(mix(lattice[iy][ix],lattice[iy][ix+1],u-ix),mix(lattice[iy+1][ix],lattice[iy+1][ix+1],u-ix),v-iy),grain=(hash(x*32+xx,y*32+yy,seed^818)-.5)*1.5,j=(yy*SIZE+xx)*4;for(let k=0;k<3;k++)pixels[j+k]=col[k]+grain;pixels[j+3]=255;}
   const texture=typeof OffscreenCanvas==='function'?new OffscreenCanvas(SIZE,SIZE):document.createElement('canvas');texture.width=texture.height=SIZE;texture.getContext('2d').putImageData(new ImageData(pixels,SIZE,SIZE),0,0);c.drawImage(texture,0,0,1.01,1.01);
  }else{c.fillStyle=rgb(sample(x+.5,y+.5));c.fillRect(0,0,1.01,1.01);}
  if(material==='surface-ash'){
   c.strokeStyle='rgba(231,219,198,.22)';c.lineWidth=.018;
   for(let k=0;k<3;k++){const yy=.16+k*.30+Math.sin(x*.3+y*.2+h*3)*.045;c.beginPath();c.moveTo(0,yy);c.bezierCurveTo(.28,yy-.035*control.wind,.7,yy+.025,1,yy-.02*control.wind);c.stroke();}
  }
  const plot=control.plots.get(y*64+x);
  if(material==='surface-farmland'&&plot){
   const nx=-Math.sin(plot.angle),ny=Math.cos(plot.angle),tx=Math.cos(plot.angle),ty=Math.sin(plot.angle);c.strokeStyle='rgba(66,49,34,.26)';c.lineWidth=.018;
   for(let row=-12;row<=12;row++){const xx=plot.x+nx*(row+.35)-x,yy=plot.y+ny*(row+.35)-y;c.beginPath();c.moveTo(xx-tx*14,yy-ty*14);c.lineTo(xx+tx*14,yy+ty*14);c.stroke();}
  }
  if(material==='surface-rough-rock'){c.strokeStyle='rgba(49,36,35,.20)';c.lineWidth=.014;const a=hash(x,y,seed^821);c.beginPath();c.moveTo(a,.36);c.lineTo(a+.16,.28);c.lineTo(a+.24,.30);c.stroke();}
 }
 c.restore();return true;
}
export function drawAshBase(c,o){
 // W03 is a finite64×64 play crop. Cache admission never extends into the
 // larger Geography frame; the natural ceiling is4096local sprites/16MiB.
 if(!isAshPresentation(o.profile)||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.y<0||o.x>=64||o.y>=64||o.map?.worldMap?.fragment?.bounds?.width!==64||o.map?.worldMap?.fragment?.bounds?.height!==64)return false;
 const owner=o.map??o.profile;let cache=caches.get(owner);
 if(!cache){cache={sprites:new Map(),stats:{schemaVersion:'t15-ash-base-cache-v2',requests:0,hits:0,builds:0,evictions:0,entries:0,maxEntries:MAX,logicalRgbaBytes:0,sourceRasterBytes:0,plotIndexEntries:0,buildMs:0}};caches.set(owner,cache);if(o.map)o.map.weatherAshRenderStats=cache.stats;}
 const control=sourceControl(o,cache);if(!control)return false;const near=new Map(),ids=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const t=dx||dy?o.tileAt(o.x+dx,o.y+dy):o.tile;near.set(`${o.x+dx},${o.y+dy}`,t);ids.push(`${t?.terrainKind??''}:${t?.floorMaterialId??''}:${t?.wallMaterialId??''}`);}
 const key=`${o.profile.artifact.provenance?.foundation?.generationIdentity??'W03'}|${cache.sourceKey??'diagnostic'}|${o.seed}|${o.x},${o.y}|${ids.join('|')}`,stats=cache.stats;stats.requests++;let sprite=cache.sprites.get(key);
 if(sprite){cache.sprites.delete(key);cache.sprites.set(key,sprite);stats.hits++;}
 else{const start=performance.now();if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SIZE,SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SIZE;}else return paintAsh(c,o,control);
  paintAsh(sprite.getContext('2d'),{...o,left:0,top:0,size:SIZE,tileAt:(a,b)=>near.get(`${a},${b}`)??o.tileAt(a,b)},control);cache.sprites.set(key,sprite);stats.builds++;stats.buildMs+=performance.now()-start;while(cache.sprites.size>MAX){cache.sprites.delete(cache.sprites.keys().next().value);stats.evictions++;}stats.entries=cache.sprites.size;stats.logicalRgbaBytes=stats.entries*SIZE*SIZE*4;
 }
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}
