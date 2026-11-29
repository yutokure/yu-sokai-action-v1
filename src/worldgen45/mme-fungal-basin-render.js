// W03 v2 presentation of genuine source-owned biology. It reads the actual
// core/fringe materials; liquid, original carrier and foreign roots keep their
// normal renderer. This changes no geography, collision or biological state.
import {hash,field} from './mme-nature-fields.js';
const CORE='core:wall-mycelial-wall',FRINGE='core:floor-mycelial-web',REV='pl37-basin-ecological-fronts-v2',SIZE=48,MAX=4096,caches=new WeakMap();
export const isFungalBasinPresentation=p=>p?.artifact?.descriptor?.logicalWorldId==='mme-17-03'&&p.artifact.descriptor.bindings?.planetContent?.world==='W03'&&p.artifact.descriptor.bindings.planetContent.source?.projectionRevision===REV;
const role=t=>t?.terrainKind==='wall'&&t.wallMaterialId===CORE?'core':t?.terrainKind!=='wall'&&t?.floorMaterialId===FRINGE?'fringe':null;
const rgb=v=>`rgb(${v.map(Math.round).join(',')})`;
function paint(c,o){const{tile,x,y,left,top,size,seed,tileAt}=o,isCore=role(tile)==='core',neighbors=[[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dy])=>role(tileAt(x+dx,y+dy))),shade=(field(x,y,seed^170351,14)-.5)*18;
 c.save();c.translate(left,top);c.scale(size,size);c.beginPath();c.rect(0,0,1.01,1.01);c.clip();
 if(isCore){
  // A continuous opaque body, with an exposed relief edge and broad fleshy
  // folds. The shape has no dark liquid holes, panel frame or centre glyph.
  c.fillStyle=rgb([91+shade,78+shade,116+shade]);c.fillRect(0,0,1.01,1.01);
  c.fillStyle=rgb([153+shade,135+shade,172+shade]);c.beginPath();c.moveTo(0,0);c.lineTo(1.01,0);c.lineTo(1.01,neighbors[2]==='core'?1.01:.71);for(let k=8;k>=0;k--){const a=k/8;c.lineTo(a,neighbors[2]==='core'?1.01:.72+Math.sin((a+x)*Math.PI*3.2+y*.3)*.06);}c.closePath();c.fill();
  c.lineWidth=.035;c.strokeStyle='rgba(209,186,215,.46)';for(let k=0;k<3;k++){const yy=.13+k*.22+Math.sin(x*.37+y*.19)*.04;c.beginPath();c.moveTo(-.04,yy);c.bezierCurveTo(.23,yy-.11,.64,yy+.12,1.04,yy-.03);c.stroke();}
  if(neighbors[2]!=='core'){c.strokeStyle='rgba(51,42,75,.7)';c.lineWidth=.045;c.beginPath();c.moveTo(0,.90);c.bezierCurveTo(.35,.79,.7,.98,1,.85);c.stroke();}
  for(let k=0;k<3;k++){const a=.13+hash(x,k,seed^170353)*.73,b=.12+hash(y,k,seed^170355)*.46,r=.035+hash(x+y,k,seed^170357)*.04;c.fillStyle=k===0?'rgba(205,235,202,.75)':'rgba(104,75,130,.38)';c.beginPath();c.ellipse(a,b,r,r*.64,.3,0,Math.PI*2);c.fill();}
 }else{
  // A flat translucent living mat: fine branching strands cross cell edges
  // toward actual neighboring core/fringe, so open ground has no raised lip.
  c.fillStyle=rgb([65+shade,99+shade,104+shade]);c.fillRect(0,0,1.01,1.01);const a=.35+hash(x,y,seed^170359)*.3,b=.34+hash(y,x,seed^170361)*.3;
  c.lineCap='round';c.lineWidth=.034;c.strokeStyle='rgba(170,214,193,.8)';for(let k=0;k<4;k++){if(!neighbors[k])continue;const end=[[a,0],[1,b],[a,1],[0,b]][k];c.beginPath();c.moveTo(a,b);c.bezierCurveTo(a+(end[0]-a)*.25+.10,b+(end[1]-b)*.5-.06,end[0]-.04,end[1]+.04,...end);c.stroke();}
  c.lineWidth=.018;c.strokeStyle='rgba(198,227,200,.56)';for(let k=0;k<3;k++){const aa=hash(x,k,seed^170363),bb=hash(y,k,seed^170365);c.beginPath();c.moveTo(a,b);c.quadraticCurveTo((aa+a)/2+.08,(bb+b)/2-.08,aa,bb);c.stroke();}
  for(let k=0;k<4;k++){c.fillStyle=k%2?'rgba(210,226,195,.56)':'rgba(127,178,164,.38)';c.beginPath();c.ellipse(hash(x,k,seed^170367),hash(y,k,seed^170369),.016,.011,0,0,Math.PI*2);c.fill();}
 }
 c.restore();return true;
}
export function drawFungalBasinBase(c,o){
 if(!isFungalBasinPresentation(o.profile)||o.tile?.unknown||!role(o.tile)||!Number.isInteger(o.x)||!Number.isInteger(o.y)||o.x<0||o.y<0||o.x>=64||o.y>=64)return false;
 const f=o.map?.worldMap?.fragment,r=f?.compatibility?.planetContent;if(f?.bounds?.width!==64||f.bounds.height!==64||r?.world!=='W03'||!r.settled||!r.fringe)return false;
 let cache=caches.get(o.map);if(!cache){cache={owned:new Set([...r.settled,...r.fringe]),sprites:new Map(),stats:{schemaVersion:'t17-fungal-basin-render-v2',requests:0,hits:0,builds:0,entries:0,maxEntries:MAX,logicalRgbaBytes:0}};caches.set(o.map,cache);o.map.fungalBasinRenderStats=cache.stats;}
 if(!cache.owned.has(o.y*64+o.x))return false;
 const near=new Map(),ids=[];for(const[dx,dy]of[[0,0],[0,-1],[1,0],[0,1],[-1,0]]){const t=dx||dy?o.tileAt(o.x+dx,o.y+dy):o.tile;near.set(`${o.x+dx},${o.y+dy}`,t);ids.push(role(t)??'substrate');}
 const key=`${o.x},${o.y}|${ids.join('|')}`,s=cache.stats;s.requests++;let sprite=cache.sprites.get(key);
 if(sprite)s.hits++;else{if(typeof OffscreenCanvas==='function')sprite=new OffscreenCanvas(SIZE,SIZE);else if(typeof document!=='undefined'){sprite=document.createElement('canvas');sprite.width=sprite.height=SIZE;}else return paint(c,o);paint(sprite.getContext('2d'),{...o,left:0,top:0,size:SIZE,tileAt:(x,y)=>near.get(`${x},${y}`)});cache.sprites.set(key,sprite);s.builds++;while(cache.sprites.size>MAX)cache.sprites.delete(cache.sprites.keys().next().value);s.entries=cache.sprites.size;s.logicalRgbaBytes=s.entries*SIZE*SIZE*4;}
 c.save();c.imageSmoothingEnabled=true;c.drawImage(sprite,o.left,o.top,o.size+.5,o.size+.5);c.restore();return true;
}
