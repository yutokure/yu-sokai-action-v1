import {field,hash} from './mme-nature-fields.js';
// A World-owned utility overlay over the ordinary floor. It never replaces
// the G20 shore surface, props, collision or the common stair portal.
export const isIceMoonIntakePresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-17-04'&&p.artifact.descriptor.bindings?.planetContent?.world==='W04'&&['pl39-fissure-service-terraces-v1','pl39-fissure-service-terraces-v2','pl39-fissure-service-terraces-v3','pl39-fissure-service-terraces-v4'].includes(p.artifact.descriptor.bindings.planetContent.source?.projectionRevision);
export function drawIceMoonIntakeOverlay(c,o){
 if(!isIceMoonIntakePresentation(o.profile)||o.tile?.unknown||o.tile?.terrainKind==='wall'||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.x>=64||o.y<0||o.y>=64)return false;
 const f=o.map?.worldMap?.fragment,r=f?.compatibility?.planetContent,i=o.y*64+o.x;
 if(f?.bounds?.width!==64||f.bounds.height!==64||r?.world!=='W04'||!Array.isArray(r.intake)||r.intake.length<3||r.intake.length>13||!r.intake.includes(i)||!f.floorMask[i]||f.wallMask[i]||f.objectCollisionMask[i])return false;
 const first=i===r.intake[0],last=i===r.intake.at(-1),asset=first?f.objectBindings[f.objectMap[i]]?.asset:f.decorationBindings[f.decorationMap[i]]?.asset;
 if(asset!==(first?'core:obstacle-life-support-unit':'core:decor-pipe-segment'))return false;
 const arms=[];
 for(const [dx,dy]of[[0,-1],[1,0],[0,1],[-1,0]]){const x=o.x+dx,y=o.y+dy,j=y*64+x;if(x<0||y<0||x>=64||y>=64)continue;if(r.intake.includes(j)||last&&r.geology?.fissures?.[j])arms.push([dx,dy]);}
 if(!arms.length)return false;
 c.save();c.translate(o.left,o.top);c.scale(o.size,o.size);
 c.lineCap='butt';c.lineJoin='round';
 for(const [color,width,offset]of[['#102534',.28,.035],['#c4ccd0',.19,0],['#657d8b',.105,0],['#a4e0ec',.027,-.028]]){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  for(const [dx,dy]of arms){c.moveTo(.5,.5+offset);c.lineTo(.5+dx*.53,.5+dy*.53+offset);}c.stroke();
 }
 c.fillStyle='#263f50';c.fillRect(.37,.37,.26,.26);c.strokeStyle='#e0b56c';c.lineWidth=.035;c.strokeRect(.37,.37,.26,.26);
 if(last){c.fillStyle='#8fd3e3';c.fillRect(.43,.43,.14,.14);c.strokeStyle='#162b3c';c.lineWidth=.024;for(const x of[.45,.5,.55]){c.beginPath();c.moveTo(x,.43);c.lineTo(x,.57);c.stroke();}}
 c.restore();return true;
}

// Presentation-v2 is explicitly selected by the new Scene, while old saved
// Scene-v1 profiles keep their canonical dark standard-material appearance.
const PRESSURE_SCENE='mega-mega-expansion-t17:t17-w04-ice-moon-v2',PRESSURE_MAX=1024,PRESSURE_SIZE=48,pressureCaches=new WeakMap();
export const isIceMoonPressurePresentation=p=>isIceMoonIntakePresentation(p)&&p.artifact.descriptor.bindings.visualSceneRef===PRESSURE_SCENE;
function paintPressure(c,o,mask,seed){
 const shade=(field(o.x,o.y,seed^170471,11)-.5)*20,tone=(r,g,b)=>`rgb(${[r,g,b].map(v=>Math.round(v+shade)).join(',')})`,south=Boolean(mask&4),east=Boolean(mask&2);
 c.save();c.translate(o.left,o.top);c.scale(o.size,o.size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 c.fillStyle=tone(57,92,119);c.fillRect(0,0,1.01,1.01);
 c.fillStyle=tone(172,212,226);c.beginPath();c.moveTo(0,0);c.lineTo(east?1.01:.87,0);c.lineTo(east?1.01:.89,south?1.01:.76);for(let n=8;n>=0;n--){const x=n/8;c.lineTo(x,south?1.01:.74+Math.sin((o.x+x)*3.4+o.y*.8)*.035);}c.closePath();c.fill();
 c.fillStyle='rgba(226,247,252,.23)';c.beginPath();c.moveTo(0,.08);c.lineTo(1,.02);c.lineTo(.71,.49);c.lineTo(.05,.69);c.closePath();c.fill();
 c.lineWidth=.028;c.strokeStyle='rgba(69,131,158,.50)';for(let n=0;n<3;n++){const y=.14+n*.21+Math.sin(o.x*.2+o.y*.3)*.03;c.beginPath();c.moveTo(-.03,y);c.lineTo(.32,y+.045);c.lineTo(.64,y-.01);c.lineTo(1.04,y+.08);c.stroke();}
 if(!south){c.lineWidth=.035;c.strokeStyle='rgba(231,249,253,.92)';c.beginPath();c.moveTo(0,.74);c.lineTo(.30,.77);c.lineTo(.65,.72);c.lineTo(1,.76);c.stroke();c.lineWidth=.019;c.strokeStyle='rgba(140,190,211,.72)';for(const x of[.19,.46,.79]){c.beginPath();c.moveTo(x,.80);c.lineTo(x-.045,.99);c.stroke();}}
 if(!(mask&1)){c.lineWidth=.033;c.strokeStyle='rgba(238,252,255,.85)';c.beginPath();c.moveTo(0,.025);c.lineTo(1,.025);c.stroke();}
 if(!(mask&8)){c.fillStyle='rgba(231,249,253,.34)';c.fillRect(0,0,.035,south?1:.74);}
 for(let n=0;n<3;n++){c.fillStyle='rgba(239,251,253,.43)';c.beginPath();c.ellipse(.13+hash(o.x,n,seed^170473)*.65,.11+hash(o.y,n,seed^170477)*.49,.012,.008,0,0,Math.PI*2);c.fill();}
 c.restore();return true;
}
export function drawIceMoonPressureBase(c,o){
 if(!isIceMoonPressurePresentation(o.profile)||o.tile?.unknown||o.tile?.terrainKind!=='wall'||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.y<0||o.x>=64||o.y>=64)return false;
 const f=o.map?.worldMap?.fragment,r=f?.compatibility?.planetContent,i=o.y*64+o.x;
 if(f?.bounds?.width!==64||f.bounds.height!==64||r?.world!=='W04'||!Array.isArray(r.plateCells)||!r.geology?.land?.[i]||r.geology.semanticMask?.[i]||!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-ice')return false;
 let cache=pressureCaches.get(o.map);if(!cache){cache={owned:new Set(r.plateCells),sprites:new Map(),stats:{schemaVersion:'t17-ice-moon-pressure-render-v2',requests:0,hits:0,builds:0,entries:0,maxEntries:PRESSURE_MAX,logicalRgbaBytes:0}};pressureCaches.set(o.map,cache);o.map.iceMoonPressureRenderStats=cache.stats;}
 if(!cache.owned.has(i))return false;
 let mask=0;for(const [n,[dx,dy]]of [[0,-1],[1,0],[0,1],[-1,0]].entries()){const x=o.x+dx,y=o.y+dy,j=y*64+x;if(x>=0&&y>=0&&x<64&&y<64&&cache.owned.has(j)&&f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-ice')mask|=1<<n;}
 const key=`${i}|${mask}|${o.tile.wallAppearance?.tint??''}`,stats=cache.stats;stats.requests++;let sprite=cache.sprites.get(key);
 if(sprite)stats.hits++;else{
  if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(PRESSURE_SIZE,PRESSURE_SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=PRESSURE_SIZE;}else return paintPressure(c,o,mask,r.seed);
  paintPressure(sprite.getContext('2d'),{...o,left:0,top:0,size:PRESSURE_SIZE},mask,r.seed);cache.sprites.set(key,sprite);stats.builds++;while(cache.sprites.size>PRESSURE_MAX)cache.sprites.delete(cache.sprites.keys().next().value);stats.entries=cache.sprites.size;stats.logicalRgbaBytes=stats.entries*PRESSURE_SIZE*PRESSURE_SIZE*4;
 }
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}
