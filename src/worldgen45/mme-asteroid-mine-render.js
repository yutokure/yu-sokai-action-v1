// World-owned physical ore and engineered cargo spans. No terrain or RNG writes.
import {hash} from './mme-nature-fields.js';
const SCENE='mega-mega-expansion-t17:t17-w05-asteroid-mine',CARRIER_SCENE=SCENE+'-v2',REV='pl09-islet-extraction-fronts-v1',SIZE=48,MAX=768,caches=new WeakMap();
export const isAsteroidMinePresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-17-05'&&p.artifact.descriptor.bindings?.planetContent?.world==='W05'&&p.artifact.descriptor.bindings.planetContent.source?.projectionRevision===REV&&[SCENE,CARRIER_SCENE].includes(p.artifact.descriptor.bindings.visualSceneRef);
function paint(c,o,role,mask,seed){c.save();c.translate(o.left,o.top);c.scale(o.size,o.size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(role==='span'){
  c.fillStyle='#101a27';c.fillRect(0,0,1.01,1.01);c.fillStyle='#79838a';c.fillRect(.015,.015,.98,.98);
  c.strokeStyle='#c5bb9c';c.lineWidth=.045;c.strokeRect(.04,.04,.92,.92);
  const horizontal=Boolean(mask&10),vertical=Boolean(mask&5);c.strokeStyle='#344654';c.lineWidth=.075;
  if(horizontal)for(const y of [.22,.78]){c.beginPath();c.moveTo(0,y);c.lineTo(1,y);c.stroke();}
  if(vertical)for(const x of [.22,.78]){c.beginPath();c.moveTo(x,0);c.lineTo(x,1);c.stroke();}
  c.strokeStyle='#c2b58e';c.lineWidth=.024;for(let n=0;n<5;n++){const t=.1+n*.2;c.beginPath();if(horizontal){c.moveTo(t,.3);c.lineTo(t,.7);}else{c.moveTo(.3,t);c.lineTo(.7,t);}c.stroke();}
  c.fillStyle='#d9ac58';for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]])if(!(mask&(1<<([[0,-1],[1,0],[0,1],[-1,0]].findIndex(a=>a[0]===dx&&a[1]===dy))))){if(dx)c.fillRect(dx<0?0:.95,0,.05,1);else c.fillRect(0,dy<0?0:.95,1,.05);}
 }else if(role==='rim'){
  c.fillStyle='#03070d';c.fillRect(0,0,1.01,1.01);
 }else if(role==='carrier'){
  c.fillStyle='#8e897b';c.fillRect(0,0,1.01,1.01);c.fillStyle='#a6a08e';for(let n=0;n<14;n++){const x=hash(o.x,n,seed^170581),y=hash(o.y,n,seed^170583);c.fillRect(x,y,.018,.012);}
  c.strokeStyle='rgba(82,83,77,.35)';c.lineWidth=.014;c.beginPath();c.moveTo(.1,.71);c.lineTo(.49,.65);c.lineTo(.87,.76);c.stroke();
 }else{
  const shade=Math.floor(hash(o.x,o.y,seed^170579)*18),tone=(r,g,b)=>`rgb(${r+shade},${g+shade},${b+shade})`;
  c.fillStyle=tone(42,57,67);c.fillRect(0,0,1.01,1.01);c.fillStyle=tone(112,131,135);c.beginPath();c.moveTo(0,.02);c.lineTo(1,.02);c.lineTo(1,mask&4?1:.75);c.lineTo(.58,mask&4?1:.8);c.lineTo(0,mask&4?1:.71);c.closePath();c.fill();
  c.strokeStyle='#bec4b6';c.lineWidth=.025;c.beginPath();c.moveTo(0,.09);c.lineTo(.33,.16);c.lineTo(.63,.06);c.lineTo(1,.14);c.stroke();
  c.strokeStyle='#d8ac61';c.lineWidth=.04;c.beginPath();c.moveTo(.05,.37);c.lineTo(.34,.28);c.lineTo(.57,.48);c.lineTo(.96,.4);c.stroke();
  c.strokeStyle='#536874';c.lineWidth=.028;c.beginPath();c.moveTo(.28,.12);c.lineTo(.38,.4);c.lineTo(.23,.69);c.moveTo(.68,.05);c.lineTo(.62,.38);c.lineTo(.8,.69);c.stroke();
  if(!(mask&4)){c.fillStyle='#354b57';c.fillRect(0,.8,1,.21);c.strokeStyle='#90a6a5';c.lineWidth=.03;c.beginPath();c.moveTo(0,.77);c.lineTo(.57,.82);c.lineTo(1,.77);c.stroke();}
 }
 c.restore();}
export function drawAsteroidMineBase(c,o){
 if(!isAsteroidMinePresentation(o.profile)||o.tile?.unknown||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.x>=64||o.y<0||o.y>=64)return false;
 const f=o.map?.worldMap?.fragment,r=f?.compatibility?.planetContent,i=o.y*64+o.x;if(f?.bounds?.width!==64||f.bounds.height!==64||r?.world!=='W05'||!Array.isArray(r.ore)||!Array.isArray(r.spanCells))return false;
 let cache=caches.get(o.map);if(!cache){cache={ore:new Set(r.ore),spans:new Set(r.spanCells),blockedVoid:new Set(r.originalReadonly.filter(row=>!row[1]&&row[2]&&!row[7]&&!row[8]&&!r.geology?.land?.[row[0]]).map(row=>row[0])),carriers:new Set(r.originalReadonly.filter(row=>row[1]&&!row[2]&&!row[3]&&r.geology?.land?.[row[0]]&&f.floorBindings[f.floorMaterialMap[row[0]]]?.material==='surface-moss').map(row=>row[0])),sprites:new Map(),stats:{schemaVersion:'t17-asteroid-physical-render-v1',requests:0,hits:0,builds:0,entries:0,maxEntries:MAX,logicalRgbaBytes:0}};caches.set(o.map,cache);o.map.asteroidMineRenderStats=cache.stats;}
 const role=cache.ore.has(i)&&r.geology?.land?.[i]&&!r.geology.semanticMask?.[i]&&f.wallMask[i]&&!f.floorMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cave-rock'?'ore':cache.spans.has(i)&&!r.geology?.land?.[i]&&f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i]&&f.floorBindings[f.floorMaterialMap[i]]?.asset==='core:floor-cargo-rail'?'span':o.profile.artifact.descriptor.bindings.visualSceneRef===CARRIER_SCENE&&cache.carriers.has(i)&&r.geology?.land?.[i]&&r.geology.originalOpen?.[i]&&f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i]&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-moss'?'carrier':o.profile.artifact.descriptor.bindings.visualSceneRef===CARRIER_SCENE&&cache.blockedVoid.has(i)&&!r.geology?.land?.[i]&&!r.geology.originalOpen?.[i]&&!cache.spans.has(i)&&f.wallMask[i]&&!f.floorMask[i]&&!f.objectMap[i]&&!f.decorationMap[i]&&[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]].some(([dx,dy])=>o.x+dx>=0&&o.x+dx<64&&o.y+dy>=0&&o.y+dy<64&&cache.carriers.has((o.y+dy)*64+o.x+dx))?'rim':null;if(!role)return false;
 let mask=0;for(const[n,[dx,dy]]of [[0,-1],[1,0],[0,1],[-1,0]].entries()){const x=o.x+dx,y=o.y+dy,j=y*64+x;if(x>=0&&x<64&&y>=0&&y<64&&(role==='ore'?cache.ore.has(j)&&f.wallMask[j]:f.floorMask[j]&&!f.wallMask[j]&&!f.objectCollisionMask[j]))mask|=1<<n;}
 const key=`${i}|${role}|${mask}`,stats=cache.stats;stats.requests++;let sprite=cache.sprites.get(key);if(sprite)stats.hits++;else{
  if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SIZE,SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SIZE;}else{paint(c,o,role,mask,r.seed);return true;}
  paint(sprite.getContext('2d'),{...o,left:0,top:0,size:SIZE},role,mask,r.seed);cache.sprites.set(key,sprite);stats.builds++;while(cache.sprites.size>MAX)cache.sprites.delete(cache.sprites.keys().next().value);stats.entries=cache.sprites.size;stats.logicalRgbaBytes=stats.entries*SIZE*SIZE*4;
 }
 c.save();c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}

// The legacy underlay can extend beyond the finite window. Only the actual
// new-Scene native moss carrier opts out; no outside cell gains ownership.
export function isAsteroidMineCarrierCell(o){
 if(!isAsteroidMinePresentation(o.profile)||o.profile.artifact.descriptor.bindings.visualSceneRef!==CARRIER_SCENE||o.tile?.unknown||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.x>=64||o.y<0||o.y>=64)return false;
 const f=o.map?.worldMap?.fragment,r=f?.compatibility?.planetContent,i=o.y*64+o.x;
 return Boolean(f?.bounds?.width===64&&f.bounds.height===64&&r?.world==='W05'&&r.geology?.land?.[i]&&r.geology.originalOpen?.[i]&&f.floorMask[i]&&!f.wallMask[i]&&!f.objectCollisionMask[i]&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-moss'&&r.originalReadonly?.some(row=>row[0]===i&&row[1]&&!row[2]&&!row[3]));
}

// A borrowed underlay color remains owned by its real native source cell.
// Preserve all identity/material fields and never mutate the frozen source.
export function adaptAsteroidMineUnderlaySource(source,o){
 if(source?.state!=='materialized'||!isAsteroidMineCarrierCell(o))return source;
 return Object.freeze({...source,color:'#8e897b'});
}
