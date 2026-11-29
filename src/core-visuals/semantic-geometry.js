// Name-bound geometry: variants change construction proportions, never category.
// Coordinates are local to the unit footprint; Canvas and SVG share these commands.
import {semanticLandmark,materialState} from './semantic-landmarks.js';
const nameOf = asset => asset.id.replace(/^core:(?:floor|wall|obstacle|decor)-/,'');
const has = (name,...words) => words.some(w=>name.includes(w));
function pen(commands) {
  const add=(type,v)=>commands.push(Object.freeze({type,...v}));
  return {
    r:(x,y,width,height,fill='body',stroke='outline',radius=.03)=>add(radius?'roundedRect':'rect',{x,y,width,height,fill,stroke,radius,lineWidth:.035}),
    l:(x1,y1,x2,y2,stroke='line',lineWidth=.04)=>add('line',{x1,y1,x2,y2,stroke,lineWidth}),
    c:(x,y,radius,fill='body',stroke='outline')=>add('circle',{x,y,radius,fill,stroke,lineWidth:.03}),
    e:(x,y,radiusX,radiusY,fill='body',stroke='outline',lineWidth=.03)=>add('ellipse',{x,y,radiusX,radiusY,fill,stroke,lineWidth}),
    p:(points,fill='body',stroke='outline',alpha=1)=>add('polygon',{points,fill,stroke,lineWidth:.035,...(alpha<1?{alpha}:{})})
  };
}

export function compileSemanticPattern(asset,source,commands,random,state='normal') {
  if(!source.semantic)return false;
  const n=nameOf(asset),local=[];
  const p=pen(local);
  // Broad variation affects silhouette proportions (up to 5 logical pixels), not tiny fingerprint marks.
  const v=(random()-.5)*.10;
  if(semanticLandmark(asset.kind,n,p)){
    if(asset.kind==='object')local.unshift(Object.freeze({type:'ellipse',x:.5,y:.87,radiusX:.34,radiusY:.07,fill:'shadow',stroke:null,lineWidth:.03}));
  }
  else if(asset.kind==='object')object(n,p,v);
  else if(asset.kind==='decoration')decoration(n,p,v,state);
  else if(asset.kind==='floor'){floor(n,p,v);floorCue(n,p);}
  else if(asset.kind==='wall'){wall(n,p,v);wallCue(n,p);}
  materialState(asset,local,p,state);
  // Material construction varies broad interior dimensions while keeping tile seams fixed.
  const warp = (t,amount) => t + Math.sin(Math.PI*t)*amount;
  const vx=(random()-.5)*.10,vy=(random()-.5)*.10;
  for(const c of local){
    const d={...c};
    if(c.type==='rect'||c.type==='roundedRect'){
      d.x=warp(c.x,vx);d.y=warp(c.y,vy);d.width=warp(c.x+c.width,vx)-d.x;d.height=warp(c.y+c.height,vy)-d.y;
    }else if(c.type==='line'){
      d.x1=warp(c.x1,vx);d.x2=warp(c.x2,vx);d.y1=warp(c.y1,vy);d.y2=warp(c.y2,vy);
    }else if(c.type==='polygon')d.points=c.points.map(([x,y])=>[warp(x,vx),warp(y,vy)]);
    else{d.x=warp(c.x,vx);d.y=warp(c.y,vy);if(c.radius)d.radius=c.radius*(1+vx);if(c.radiusX){d.radiusX=c.radiusX*(1+vx);d.radiusY=c.radiusY*(1+vy);}}
    commands.push(Object.freeze(d));
  }
  return true;
}

function object(n,p,v) {
  p.e(.5,.85,.34,.09,'shadow',null);
  const frame=(fill='body')=>p.r(.18-v,.18,.64+v*2,.64,fill);
  const door=()=>{frame();p.l(.5,.22,.5,.78,'outline');p.l(.44,.48,.44,.6,'trim');p.l(.56,.48,.56,.6,'trim');};
  if(has(n,'lava-vent','hydrothermal-vent')){
    p.p([[.17,.76],[.35,.3],[.62,.25],[.83,.76]],'surface');p.e(.5,.3,.18,.10,n==='lava-vent'?'warning':'fluid');p.e(.5,.13,.13,.10,'emissive',null);
  }else if(n==='shipwreck-section'){
    p.p([[.14,.64],[.21,.31],[.5,.13],[.69,.37],[.58,.77],[.32,.87]],'trunk');p.l(.5,.26,.5,.69,'metal',.075);p.l(.28,.42,.62,.42,'trim',.06);p.l(.24,.62,.64,.62,'trim',.06);
  }else if(n==='vehicle-wreck'){
    p.r(.25,.21,.50,.54,'metal');p.r(.31,.3,.38,.18,'panel');for(const [x,y]of [[.22,.34],[.78,.34],[.22,.68],[.78,.68]])p.r(x-.065,y-.1,.13,.20,'outline');p.l(.31,.56,.70,.72,'warning',.065);
  }else if(n==='driftwood-pile'){
    for(const [x1,y1,x2,y2]of [[.16,.47,.8,.62],[.27,.72,.64,.25],[.25,.32,.76,.72]])p.l(x1,y1,x2,y2,'trunk',.14);
  }else if(n==='torii'){
    p.l(.24,.25,.24,.85,'body',.10);p.l(.76,.25,.76,.85,'body',.10);p.l(.12,.15,.88,.15,'accent',.12);p.l(.19,.34,.81,.34,'body',.09);
  }else if(n==='stone-lantern'){
    p.r(.29,.76,.42,.12,'surface');p.r(.43,.47,.14,.29,'body');p.r(.28,.28,.44,.22,'surface');p.r(.37,.34,.26,.10,'emissive',null);p.p([[.19,.27],[.5,.10],[.81,.27]],'trim');
  }else if(n==='fume-hood'){
    p.r(.14,.15,.72,.67,'metal');p.r(.23,.34,.54,.32,'panel');p.r(.19,.17,.62,.12,'trim');p.r(.33,.53,.12,.12,'fluid');p.r(.55,.50,.12,.15,'warning');
  }else if(n==='street-kiosk'){
    p.p([[.09,.33],[.23,.12],[.77,.12],[.91,.33]],'fabric');p.r(.21,.34,.58,.45,'body');p.r(.3,.4,.4,.22,'panel');p.r(.17,.72,.66,.10,'surface');
  }else if(n==='wind-pump'){
    p.p([[.33,.86],[.5,.29],[.67,.86]],null,'metal');p.c(.5,.3,.24,'trim');for(let i=0;i<6;i++){const a=i*Math.PI/3;p.l(.5,.3,.5+Math.cos(a)*.30,.3+Math.sin(a)*.30,'metal',.065);}
  }else if(n==='iron-cage'){
    p.r(.15,.18,.7,.66,null,'metal');for(const x of [.30,.5,.7])p.l(x,.2,x,.82,'metal',.055);p.l(.17,.52,.83,.52,'trim',.06);
  }else if(n==='gravestone'||n==='grave-monument'){
    p.r(.27,.2,.46,.62,'surface','outline',.15);p.l(.5,.3,.5,.61,'trim',.06);p.l(.38,.40,.62,.40,'trim',.06);if(n==='grave-monument')p.r(.12,.80,.76,.10,'body');
  }else if(has(n,'celestial-globe','constellation-device','astrolabe')){
    p.c(.5,.4,.29,'body');p.e(.5,.4,.29,.12,null,'trim');p.e(.5,.4,.13,.29,null,'emissive');p.r(.37,.75,.26,.09,'metal');p.l(.5,.7,.5,.77,'metal',.06);
  }else if(has(n,'forcefield-emitter','firewall-node','portal-node','signal-tower','void-anchor','data-pillar','hologram-obelisk','neon-block','glitch-cube','wireframe-pyramid','polygon-sculpture','tessellation-block','recursive-cube','mirror-prism','dream-door','giant-toy-block','kinetic-mobile','floating-island-anchor','probability-monolith','impossible-column','avatar-terminal','biotech-pod')){
    abstractObject(n,p,v);
  }else if(has(n,'medical-bed')||n==='bed'){
    p.r(.22-v,.12,.56+v*2,.76,'body');p.r(.26-v,.18,.48+v*2,.64,'fabric');p.r(.30,.20,.40,.19,'trim');p.r(.26-v,.47,.48+v*2,.30,'accent');
    if(n==='medical-bed')p.l(.30,.77,.70,.77,'emissive',.07);
    else{p.r(.20,.08,.60,.09,'body');p.r(.20,.81,.60,.09,'body');}
  }else if(n==='chair'||has(n,'throne')){
    p.r(.25-v,.16,.50+v*2,.20,'body');p.r(.29-v,.39,.42+v*2,.39,'fabric');p.l(.25,.32,.25,.76,'trim',.06);p.l(.75,.32,.75,.76,'trim',.06);
    if(has(n,'throne'))p.p([[.25,.16],[.30,.04],[.5,.13],[.7,.04],[.75,.16]],'accent');
  }else if(n==='sofa'){
    p.r(.1-v,.18,.8+v*2,.55,'body');p.r(.2,.36,.6,.32,'fabric');p.r(.09,.24,.14,.48,'trim');p.r(.77,.24,.14,.48,'trim');p.l(.5,.38,.5,.66,'outline');
  }else if(has(n,'cupboard','wardrobe','filing-cabinet','chemical-cabinet','locker')){
    door();if(has(n,'locker'))for(const x of [.29,.67]){p.l(x,.28,x+.06,.28,'line');p.l(x,.34,x+.06,.34,'line');}
    if(n==='filing-cabinet')for(const y of [.36,.57])p.l(.22,y,.78,y,'outline');
  }else if(has(n,'bookshelf','server-rack','memory-stack')){
    frame(has(n,'server')?'metal':'body');
    for(const y of [.29,.50,.71]){
      p.r(.24,y-.05,.52,.14,has(n,'bookshelf')?'surface':'panel');
      if(has(n,'bookshelf'))for(const x of [.29,.40,.53,.66])p.r(x,y-.06,.07,.15,x<.5?'fabric':'accent',null,0);
      else {p.l(.28,y,.56,y,'line');p.c(.70,y,.035,'emissive',null);}
    }
  }else if(has(n,'bench')&&!has(n,'lab')){
    p.r(.12-v,.24,.76+v*2,.15,'body');p.r(.12-v,.46,.76+v*2,.25,'surface');p.l(.16,.57,.84,.57,'trim');p.l(.20,.73,.20,.82,'body',.07);p.l(.8,.73,.8,.82,'body',.07);
  }else if(has(n,'table','desk','workbench','lab-bench','tea-stand')){
    if(has(n,'round','low-table'))p.e(.5,.48,.36+v,.29,'surface');else p.r(.08-v,.25,.84+v*2,.49,'surface');
    if(has(n,'desk','workbench','lab')){p.r(.19,.34,.22,.23,'trim');p.r(.59,.33,.21,.16,'panel');}
    if(has(n,'holo'))p.p([[.32,.42],[.5,.26],[.68,.42],[.5,.6]],null,'emissive');
  }else if(has(n,'crate','container','pallet')){
    frame('surface');if(has(n,'pallet'))for(const y of [.3,.46,.62,.78])p.l(.22,y,.78,y,'trim',.06);
    else if(has(n,'container'))for(const x of [.3,.45,.6,.75])p.l(x,.24,x,.76,'trim');
    else{p.l(.22,.24,.78,.76,'trim',.055);p.l(.78,.24,.22,.76,'trim',.055);}
  }else if(has(n,'barrel','fuel-drum')){
    for(const x of [.32-v,.66+v]){p.e(x,.48,.19,.3,'body');p.l(x-.15,.34,x+.15,.34,'metal',.05);p.l(x-.15,.61,x+.15,.61,'metal',.05);}
  }else if(has(n,'coffin','sarcophagus')){
    p.p([[.34,.10],[.66,.10],[.79,.3],[.68,.86],[.32,.86],[.21,.3]],'body');p.l(.5,.3,.5,.65,'trim',.055);p.l(.37,.43,.63,.43,'trim',.055);
  }else if(has(n,'well','fountain')){
    p.c(.5,.5,.33+v,'surface');p.c(.5,.5,.23,'fluid');if(n==='well'){p.l(.22,.2,.22,.8,'body',.07);p.l(.78,.2,.78,.8,'body',.07);p.l(.19,.24,.81,.24,'body',.08);}
    else{p.c(.5,.5,.08,'emissive');p.l(.5,.38,.5,.2,'fluid',.08);}
  }else if(has(n,'gate','portcullis','arch','portal-frame','airlock-frame')){
    p.r(.1-v,.14,.17,.7,'body');p.r(.73+v,.14,.17,.7,'body');p.r(.12-v,.08,.76+v*2,.18,'trim');
    if(has(n,'moon','portal','airlock'))p.e(.5,.46,.22,.32,null,'emissive');
    else if(has(n,'portcullis'))for(const x of [.34,.5,.66])p.l(x,.27,x,.84,'metal',.06);
  }else if(has(n,'screen','bus-shelter','canopy','market-stall')){
    p.r(.1-v,.18,.8+v*2,.25,'fabric');p.l(.18,.43,.18,.83,'body',.07);p.l(.82,.43,.82,.83,'body',.07);
    if(has(n,'screen')){p.r(.16,.35,.68,.45,'fabric');p.l(.39,.36,.39,.77,'trim');p.l(.62,.36,.62,.77,'trim');}
    else p.r(.22,.61,.56,.12,'surface');
  }else if(has(n,'tree','cypress','bamboo-grove','hedge','stump','fallen-log','root-cluster','thorn-thicket','cactus','mushroom','planter','giant-lily','kelp','bonsai')){
    vegetationObject(n,p,v);
  }else if(has(n,'machine-press')){
    p.r(.12,.72,.76,.15,'metal');p.r(.15,.15,.15,.59,'metal');p.r(.70,.15,.15,.59,'metal');p.r(.23,.12,.54,.22,'panel');p.r(.41,.34,.18,.2,'metal');p.r(.33,.65,.34,.07,'warning');
  }else if(has(n,'boiler','storage-tank','specimen-tank','vat','cryo-pod','stasis-pod','containment-pod')){
    p.r(.25-v,.14,.5+v*2,.68,has(n,'pod','specimen')?'fluid':'metal');p.e(.5,.16,.25+v,.10,'trim');p.l(.30,.76,.7,.76,'trim',.06);
    if(has(n,'boiler')){p.l(.75,.35,.88,.35,'pipe',.09);p.l(.88,.35,.88,.7,'pipe',.09);p.c(.5,.45,.12,'panel');p.l(.5,.45,.58,.38,'warning');}
    else if(has(n,'pod')){p.r(.38,.30,.24,.40,'body');p.c(.5,.28,.07,'trim');}
  }else if(has(n,'vending','candy-machine')){
    frame('metal');p.r(.24,.24,.36,.4,'panel');for(const y of [.35,.53])for(const x of [.33,.50])p.r(x-.045,y-.055,.09,.11,'accent',null);p.r(.66,.35,.08,.20,'warning');p.r(.30,.71,.35,.06,'outline',null);
  }else if(has(n,'console','scanner','terminal','life-support','data-pillar','kiosk')){
    frame('metal');p.r(.25,.26,.5,.30,'panel');p.l(.32,.42,.43,.34,'emissive');p.l(.43,.34,.65,.46,'emissive');p.r(.25,.65,.5,.09,'trim');
  }else if(has(n,'turbine','centrifuge','gear','clockwork','generator','reactor','carousel','logic-core')){
    p.c(.5,.47,.30+v,'metal');for(let i=0;i<4;i++){const a=i*Math.PI/2;p.p([[.5,.47],[.5+Math.cos(a)*.28,.47+Math.sin(a)*.28],[.5+Math.cos(a+.65)*.19,.47+Math.sin(a+.65)*.19]],'panel');}
    p.c(.5,.47,.10,has(n,'reactor','logic')?'emissive':'trim');p.r(.21,.79,.58,.08,'metal');
  }else if(has(n,'pipe','valve','pump','hydrothermal-vent','lava-vent')){
    p.l(.18,.5,.82,.5,'pipe',.16);p.l(.5,.18,.5,.82,'pipe',.14);p.c(.5,.5,.20,'metal');p.l(.37,.5,.63,.5,'warning');p.l(.5,.37,.5,.63,'warning');
  }else if(has(n,'furnace','hearth')){
    frame('surface');p.r(.27,.32,.46,.4,'outline');p.p([[.36,.69],[.34,.48],[.47,.58],[.56,.36],[.66,.69]],'warning',null);p.r(.14,.78,.72,.12,'trim');
  }else if(has(n,'satellite-dish','astrolabe','globe','constellation')){
    p.l(.5,.55,.5,.85,'metal',.09);p.e(.5,.38,.33+v,.22,'surface');p.l(.5,.38,.72,.17,'metal',.05);p.c(.74,.15,.05,'emissive');
  }else if(has(n,'conveyor','drone-dock','rover-station')){
    p.r(.13,.26,.74,.48,'metal');for(const x of [.25,.4,.55,.7])p.l(x,.31,x,.69,'trim',.065);p.p([[.37,.39],[.63,.5],[.37,.61]],'warning');
  }else if(has(n,'cart','crane-base','wind-pump','gallows','torture-rack','weapon-rack','armor-stand','drum-stand','bell')){
    utilityObject(n,p,v);
  }else if(has(n,'barricade','traffic-barrier','iron-cage')){
    p.r(.13,.25,.74,.5,'metal');for(const x of [.26,.43,.60,.77])p.l(x,.29,x-.12,.71,'warning',.07);if(has(n,'cage'))p.l(.2,.5,.8,.5,'trim');
  }else if(has(n,'statue','totem','gravestone','monument','column','obelisk','pillar','spire','monolith')){
    p.r(.2,.76,.6,.13,'surface');
    if(has(n,'statue','totem')){p.c(.5,.24,.13,'body');p.p([[.38,.37],[.62,.37],[.71,.72],[.29,.72]],'body');p.l(.34,.43,.19,.6,'trim',.06);p.l(.66,.43,.81,.6,'trim',.06);}
    else{p.p([[.29-v,.73],[.29-v,.25],[.5,.08],[.71+v,.25],[.71+v,.73]],has(n,'ice','crystal','prism')?'emissive':'body');p.l(.42,.28,.42,.67,'trim',.06);}
  }else if(has(n,'egg','nest','chitin','organic','vein','synapse','tentacle','eye-stalk','spore','living')){
    organicObject(n,p,v);
  }else if(has(n,'altar','pedestal','shrine')){
    p.r(.15-v,.41,.7+v*2,.25,'surface');p.r(.26,.66,.48,.15,'body');p.c(.5,.30,.11,'emissive');
  }else if(has(n,'dumpster','scrap','wreck','driftwood','shipwreck')){
    if(n==='dumpster'){frame();p.r(.12,.16,.76,.12,'trim');p.l(.32,.35,.32,.70,'metal');p.l(.67,.35,.67,.70,'metal');}
    else for(const [x,y,w,h] of [[.12,.56,.46,.23],[.39,.32,.4,.22],[.23,.19,.24,.20]])p.r(x+v,y,w,h,'secondary');
  }else if(has(n,'rock','boulder','stone','obsidian','coral','anemone','shell','fossil','crystal')){
    naturalObject(n,p,v);
  }else {
    // Deliberately abstract objects retain broad non-card silhouettes.
    p.p([[.12-v,.67],[.24,.2],[.65+v,.11],[.87,.62],[.57,.85]],'body');
    p.p([[.29,.59],[.40,.31],[.65,.41],[.59,.67]],null,'accent');
    if(has(n,'mirror','dream-door'))p.r(.34,.2,.34,.56,'surface');
    if(has(n,'kinetic'))p.l(.5,.13,.5,.76,'trim',.055);
  }
}

function vegetationObject(n,p,v){
  if(n==='fallen-log'){
    p.r(.14,.34,.74,.34,'trunk');p.e(.17,.51,.11,.21,'trim');p.e(.17,.51,.055,.12,null,'bark');p.l(.29,.42,.80,.42,'bark',.065);p.l(.69,.35,.77,.24,'trunk',.09);
  }else if(has(n,'stump','root')){
    p.e(.5,.48,.33+v,.23,'trunk');p.e(.5,.48,.20,.13,null,'trim');
    if(has(n,'root'))for(const x of [.2,.4,.6,.8])p.l(.5,.55,x,.85,'trunk',.07);
  }else if(has(n,'cactus')){
    if(has(n,'round')){p.c(.5,.48,.32+v,'leaf');for(const x of [.38,.5,.62])p.l(x,.26,x,.71,'stem');}
    else{p.r(.42,.13,.16,.68,'leaf');p.l(.28,.37,.28,.58,'leaf',.12);p.l(.28,.58,.5,.58,'leaf',.12);p.l(.73,.27,.73,.48,'leaf',.12);p.l(.5,.48,.73,.48,'leaf',.12);}
  }else if(has(n,'mushroom')){
    p.r(.4,.43,.20,.37,'stem');p.e(.5,.38,.36+v,.22,'petal');p.c(.37,.31,.06,'trim',null);p.c(.61,.39,.065,'trim',null);
  }else if(has(n,'bamboo','kelp','thorn')){
    for(const x of [.26,.5,.74]){p.l(x,.83,x+v,.16,'stem',.075);p.l(x,.48,x+.12,.34,'leaf',.06);p.l(x,.68,x-.13,.55,'leaf',.06);}
  }else if(has(n,'hedge','planter','giant-lily','bonsai')){
    p.r(.13,.48,.74,.32,'surface');p.e(.35,.4,.24,.22,'leaf');p.e(.63,.4,.25,.22,'body');if(has(n,'lily'))p.c(.5,.32,.11,'petal');
  }else {
    p.r(.44,.45,.12,.39,'trunk');
    if(has(n,'conifer','cypress'))p.p([[.5,.08],[.19-v,.68],[.81+v,.68]],'leaf');
    else if(has(n,'palm','willow'))for(const [x,y] of [[.12,.29],[.3,.12],[.7,.12],[.88,.29]]){p.l(.5,.31,x,y,'leaf',.12);if(has(n,'willow'))p.l(x,y,x,.63,'leaf',.06);}
    else{if(n==='baobab-tree')p.r(.33,.38,.34,.46,'trunk');p.c(.32,.35,.24+v,'leaf');p.c(.65,.35,.23-v,'leaf');p.c(.5,.23,.24,'body');}
  }
}
function utilityObject(n,p,v){
  if(has(n,'cart')){p.r(.20,.26,.6,.45,'surface');p.c(.2,.70,.11,'metal');p.c(.8,.70,.11,'metal');p.l(.5,.71,.5,.93,'body',.06);}
  else if(has(n,'bell','drum')){p.r(.20,.16,.60,.12,'body');p.l(.26,.28,.26,.8,'body',.06);p.l(.74,.28,.74,.8,'body',.06);p.p([[.4,.3],[.6,.3],[.72,.65],[.28,.65]],'metal');p.c(.5,.7,.05,'accent');}
  else if(has(n,'armor')){p.c(.5,.2,.1,'metal');p.p([[.23,.33],[.41,.29],[.59,.29],[.77,.33],[.67,.55],[.59,.47],[.59,.76],[.41,.76],[.41,.47],[.33,.55]],'metal');}
  else if(has(n,'weapon')){p.r(.16,.70,.68,.1,'body');for(const x of [.30,.5,.7]){p.l(x,.2,x,.72,'metal',.06);p.l(x-.08,.57,x+.08,.57,'trim',.07);}}
  else{p.l(.25,.85,.25,.18,'metal',.08);p.l(.75,.85,.75,.18,'metal',.08);p.l(.2,.2,.8,.2,'trim',.1);p.l(.5,.25,.5,.63,'accent',.06);p.c(.5,.65,.12,'metal');}
}
function organicObject(n,p,v){
  if(has(n,'egg','pod','cocoon'))for(const x of [.31,.64])p.e(x,.49,.18+v,.28,'membrane');
  else if(has(n,'eye')){for(const x of [.25,.5,.75]){p.l(x,.8,x,.35,'vein',.07);p.e(x,.3,.13,.09,'eye');p.c(x,.3,.045,'outline',null);}}
  else{p.e(.5,.5,.32+v,.31,'tissue');for(const x of [.25,.5,.75])p.l(.5,.52,x,.85,'vein',.065);p.c(.5,.39,.12,'bioluminescent');}
}
function naturalObject(n,p,v){
  if(n==='crystal-cluster'||n==='obsidian-cluster'){
    for(const [x,y,h] of [[.27,.75,.37],[.52,.8,.66],[.74,.72,.44]])p.p([[x-.12,y],[x-.12,y-h+.1],[x,y-h],[x+.12,y-h+.1],[x+.12,y]],n==='crystal-cluster'?'emissive':'surface');
  }else if(has(n,'shell')){p.e(.5,.5,.34+v,.26,'surface');for(const x of [.25,.4,.6,.75])p.l(.5,.72,x,.31,'trim');}
  else if(has(n,'fossil')){p.l(.16,.5,.84,.5,'trim',.08);for(const x of [.3,.46,.62,.78]){p.l(x,.5,x-.07,.25,'body',.065);p.l(x,.5,x-.07,.75,'body',.065);}}
  else if(has(n,'coral','anemone')){for(const [x,y] of [[.18,.32],[.37,.2],[.63,.2],[.82,.32]])p.l(.5,.79,x,y,'petal',.14);p.c(.5,.50,.14,'body');}
  else{p.p([[.14,.67],[.23-v,.26],[.6,.14],[.85+v,.48],[.7,.80],[.28,.84]],has(n,'ice','crystal')?'emissive':'surface');p.l(.25,.28,.6,.52,'trim',.065);}
}

function abstractObject(n,p,v){
  if(has(n,'portal-node','dream-door')){p.r(.16,.12,.68,.70,'body');p.e(.5,.46,.24,.31,'panel','emissive');p.e(.5,.46,.13,.21,null,'accent');}
  else if(has(n,'tower','pillar','obelisk','column','monolith')){
    p.p([[.25,.80],[.30,.18],[.50,.06],[.70,.18],[.75,.80]],'panel','outline');
    if(has(n,'impossible')){p.l(.3,.27,.65,.70,'trim',.08);p.l(.65,.27,.3,.70,'trim',.08);}
    else for(const y of [.3,.49,.68])p.l(.34,y,.66,y,has(n,'holo','probability')?'emissive':'line',.055);
    p.r(.18,.80,.64,.07,'metal');
  }else if(has(n,'emitter','firewall-node','void-anchor')){
    p.r(.17,.62,.66,.18,'metal');p.c(.5,.40,.23,'panel');p.c(.5,.40,.12,'emissive');p.l(.20,.3,.20,.58,'accent',.07);p.l(.8,.3,.8,.58,'accent',.07);
  }else if(has(n,'pyramid','sculpture','mirror-prism')){
    const pts=has(n,'pyramid')?[[.5,.1],[.9,.80],[.1,.80]]:[[.36,.1],[.77,.31],[.65,.83],[.2,.62]];
    p.p(pts,has(n,'wireframe')?null:'surface','line');p.l(.5,.18,.5,.73,'emissive',.055);p.l(.23,.7,.7,.34,'accent',.04);
  }else if(has(n,'cube','block','toy')){
    p.p([[.20,.29],[.66,.14],[.86,.34],[.4,.5]],'trim');p.p([[.20,.29],[.4,.5],[.4,.85],[.20,.64]],'secondary');p.p([[.4,.5],[.86,.34],[.86,.68],[.4,.85]],'body');
    if(has(n,'recursive'))p.r(.49,.50,.22,.18,null,'accent');
  }else if(n==='kinetic-mobile'){
    p.l(.5,.14,.5,.80,'metal',.055);p.l(.2,.26,.8,.26,'metal',.05);p.l(.23,.28,.23,.55,'metal');p.l(.77,.28,.77,.65,'metal');p.c(.23,.58,.12,'accent');p.p([[.67,.66],[.87,.66],[.77,.83]],'trim');
  }else if(n==='biotech-pod'){
    p.e(.5,.46,.29,.34,'membrane');p.e(.5,.46,.16,.24,'fluid');p.l(.34,.24,.66,.7,'vein',.05);
  }else if(n==='avatar-terminal'){
    p.r(.16,.16,.68,.64,'panel');p.c(.5,.35,.10,'emissive');p.p([[.37,.48],[.63,.48],[.68,.67],[.32,.67]],'emissive',null);
  }else{
    // Floating island has suspended ground and a lower root/anchor.
    p.p([[.12,.3],[.35,.18],[.77,.2],[.88,.37],[.68,.48],[.35,.48]],'leaf');p.p([[.24,.43],[.77,.43],[.5,.82]],'surface');
  }
}

function decoration(n,p,v,state){
  if(n==='slender-tree'||n==='tiered-conifer'){
    vegetationDecoration(n,p,v,state);
  }else if(n==='ink-splash'){
    p.p([[.18,.47],[.39,.42],[.39,.18],[.53,.37],[.76,.26],[.67,.49],[.86,.70],[.59,.66],[.41,.86],[.37,.65],[.16,.73]],'secondary');
    p.c(.22,.22,.045,'secondary',null);p.c(.84,.40,.045,'secondary',null);
  }else if(n==='snow-drift'||n==='ash-pile'){
    p.e(.40,.62,.29,.16,n==='snow-drift'?'trim':'outline');p.e(.62,.57,.23,.21,n==='snow-drift'?'emissive':'secondary');
  }else if(n==='pebble-cluster'||n==='seashell-scatter'){
    for(const [x,y,r]of [[.3,.37,.12],[.63,.45,.15],[.43,.7,.10]])p.e(x,y,r,r*.7,n==='seashell-scatter'?'trim':'surface');
  }else if(n==='mud-bubbles'){
    p.e(.5,.65,.33,.16,'body');p.c(.37,.46,.08,'fluid');p.c(.65,.55,.10,'fluid');
  }else if(n==='chain-hook'){
    p.l(.5,.16,.5,.49,'metal',.08);p.e(.5,.62,.17,.16,null,'metal');p.l(.5,.78,.68,.65,'trim',.05);
  }else if(n==='weighing-scale'){
    p.l(.5,.2,.5,.79,'metal',.06);p.l(.21,.29,.79,.29,'trim',.06);for(const x of [.25,.75]){p.l(x,.3,x,.55,'metal');p.e(x,.58,.16,.08,'surface');}p.r(.32,.79,.36,.06,'body');
  }else if(n==='test-tube-rack'||n==='sample-vials'){
    p.r(.16,.66,.68,.12,'metal');for(const x of [.3,.5,.7]){p.r(x-.06,.23,.12,.43,'trim');p.r(x-.045,.46,.09,.17,'fluid',null);}
  }else if(n==='medical-supplies'){
    p.r(.20,.27,.60,.47,'trim');p.l(.5,.35,.5,.65,'warning',.10);p.l(.35,.50,.65,.50,'warning',.10);
  }else if(n==='feather-scatter'||n==='leaf-litter'){
    for(const [x,y,a] of [[.3,.37,1],[.64,.60,-1]]){p.p([[x-.13,y+.17],[x-.08,y-.10],[x+.16,y-.17],[x+.11,y+.08]],n==='leaf-litter'?'leaf':'trim');p.l(x-.1,y+.13,x+.11,y-.13,'stem');}
  }else if(n==='rat-hole'){
    p.e(.5,.59,.26,.17,'outline','body');p.l(.27,.75,.73,.75,'surface',.075);
  }else if(has(n,'small-crystal','prism-shard','frost-rime','sulfur-deposit','volcanic-bomb')){
    if(n==='volcanic-bomb'){p.c(.5,.55,.24,'surface');p.l(.4,.4,.58,.7,'warning',.06);}
    else for(const x of [.3,.6])p.p([[x-.12,.74],[x-.08,.36],[x,.23],[x+.12,.48],[x+.10,.74]],has(n,'sulfur')?'warning':'emissive');
  }else if(n==='star-map'||n==='constellation-mark'){
    const pts=[[.2,.26],[.5,.36],[.75,.2],[.65,.75],[.3,.64]];for(let i=1;i<pts.length;i++)p.l(...pts[i-1],...pts[i],'line');for(const [x,y]of pts)p.c(x,y,.05,'emissive');
  }else if(n==='warning-beacon'){
    p.r(.27,.69,.46,.09,'metal');p.r(.37,.37,.26,.30,'warning');p.e(.5,.35,.14,.08,'emissive');p.l(.2,.27,.3,.32,'warning');p.l(.7,.32,.8,.27,'warning');
  }else if(n==='avatar-silhouette'){
    p.c(.5,.25,.13,'emissive');p.p([[.35,.43],[.65,.43],[.72,.75],[.28,.75]],'emissive');
  }else if(n==='paper-crane'){
    p.p([[.1,.53],[.4,.48],[.5,.18],[.58,.43],[.9,.29],[.70,.66],[.44,.73]],'trim');p.l(.41,.49,.68,.64,'line');
  }else if(n==='toy-brick'){
    p.r(.16,.35,.68,.40,'accent');for(const x of [.31,.65])p.e(x,.35,.10,.06,'trim');
  }else if(n==='candy-piece'){
    p.c(.5,.5,.2,'petal');p.p([[.3,.5],[.11,.3],[.11,.7]],'trim');p.p([[.7,.5],[.89,.3],[.89,.7]],'trim');
  }else if(n==='eye-symbol'){
    p.e(.5,.5,.32,.17,null,'emissive');p.c(.5,.5,.10,'accent');
  }else if(n==='crest-plaque'){
    p.p([[.22,.2],[.78,.2],[.72,.65],[.5,.82],[.28,.65]],'body');p.p([[.5,.3],[.63,.61],[.37,.61]],'accent');
  }else if(n==='street-lamp'||has(n,'hanging-lantern')){
    p.r(.38,.80,.24,.09,'metal');p.l(.5,.81,.5,.26,'metal',.075);p.l(.5,.27,.75,.27,'metal',.065);p.r(.62,.11,.25,.18,'metal');p.r(.65,.16,.19,.10,'emissive',null);
  }else if(n==='traffic-cone'){
    p.r(.19,.75,.62,.12,'outline');p.p([[.30,.74],[.5,.17+v],[.70,.74]],'warning');p.l(.40,.48,.60,.48,'trim',.085);
  }else if(n==='mailbox'||n==='parking-meter'||n==='fire-hydrant'){
    p.l(.5,.83,.5,.48,'metal',.095);p.r(.26-v,.19,.48+v*2,.36,'body');p.l(.35,.38,.65,.38,'outline',.055);
    if(n==='fire-hydrant'){p.l(.22,.52,.78,.52,'warning',.09);p.c(.5,.20,.1,'warning');}
    if(n==='parking-meter')p.r(.38,.25,.24,.14,'panel');
  }else if(has(n,'manhole','drain')){
    if(has(n,'manhole')){p.c(.5,.5,.30+v,'metal');p.c(.5,.5,.21,null,'outline');p.l(.32,.5,.68,.5,'trim');}
    else{p.r(.15,.35,.70,.30,'metal');for(const x of [.25,.4,.55,.7])p.l(x,.38,x,.62,'outline',.06);}
  }else if(has(n,'trash-bag','cardboard','sack','basket','bucket','food-basket','fish-basket','fruit-display','bread-tray')){
    if(has(n,'trash-bag','sack')){p.p([[.37,.23],[.63,.23],[.79,.68],[.70,.82],[.30,.82],[.21,.68]],'body');p.l(.38,.22,.62,.22,'trim',.07);}
    else if(has(n,'cardboard')){p.r(.17,.42,.38,.38,'body');p.r(.46,.20,.37,.57,'secondary');p.l(.50,.35,.78,.35,'trim');}
    else{p.e(.5,.52,.30+v,.23,'body');p.e(.5,.48,.24,.16,'surface');p.e(.5,.40,.25,.22,null,'trim');if(has(n,'fruit','food','bread','fish'))for(const x of [.33,.50,.67])p.c(x,.5,.08,'accent');}
  }else if(has(n,'rug','blanket','cushion','tapestry','cloth','fabric-roll')){
    p.r(.12-v,.25,.76+v*2,.50,'fabric');p.r(.21,.33,.58,.34,null,'trim');
    if(has(n,'cushion'))p.l(.2,.33,.8,.68,'accent');else for(const x of [.18,.35,.52,.69,.82]){p.l(x,.18,x,.25,'fabric');p.l(x,.75,x,.82,'fabric');}
  }else if(n==='cup'||has(n,'bottle','vial','canister')){
    if(n==='cup'){p.e(.48,.47,.23,.19,'trim');p.e(.48,.45,.15,.11,'body');p.e(.75,.49,.12,.10,null,'trim');}
    else{p.r(.33,.34,.34,.45,'body');p.r(.42,.17,.16,.20,'trim');p.r(.38,.46,.24,.15,'accent',null);}
  }else if(has(n,'dish','pottery','bowl','offering-tray')){
    p.e(.5,.52,.33+v,.24,'trim');p.e(.5,.52,.24,.16,'body');if(has(n,'dish-set'))p.c(.76,.23,.12,'trim');
  }else if(has(n,'candle','brazier-flame','incense')){
    const positions=has(n,'cluster')?[.3,.5,.7]:[.5];for(const x of positions){p.r(x-.065,.40,.13,.36,'trim');p.p([[x-.07,.35],[x,.13],[x+.07,.35]],'warning',null);}p.e(.5,.78,.29,.06,'metal');
  }else if(n==='broom'||n==='firewood'){
    if(n==='broom'){p.l(.36,.22,.56,.65,'trunk',.065);p.p([[.43,.60],[.64,.58],[.79,.83],[.36,.87]],'surface');}
    else for(const y of [.35,.54,.73]){p.l(.22,y,.77,y-.14,'trunk',.11);p.c(.23,y,.05,'trim');}
  }else if(has(n,'book','scroll','paper','newspaper','blueprint','poster','data-sheet','page','label')){
    p.r(.22-v,.16,.56+v*2,.65,has(n,'book')?'fabric':'trim');p.l(.31,.21,.31,.76,'outline');p.l(.38,.32,.7,.32,'line');p.l(.38,.47,.7,.47,'line');
    if(has(n,'book-stack'))p.r(.15,.75,.68,.12,'accent');
  }else if(has(n,'shield','crossed-weapons','smith-tools','tool-set','tool-case')){
    if(has(n,'shield')){p.p([[.2,.2],[.8,.2],[.73,.66],[.5,.86],[.27,.66]],'metal');p.l(.5,.24,.5,.73,'accent',.065);}
    else{p.l(.22,.23,.78,.79,'metal',.08);p.l(.78,.23,.22,.79,'metal',.08);p.l(.18,.61,.39,.81,'trim',.07);p.l(.62,.82,.84,.62,'trim',.07);}
  }else if(has(n,'road-sign','signboard','escape-marker','arrow','road-marking','guidance','airlock-marking')){
    p.p([[.17,.42],[.56,.42],[.56,.24],[.86,.5],[.56,.76],[.56,.58],[.17,.58]],'trim');
    if(has(n,'road-sign','signboard'))p.l(.5,.73,.5,.91,'metal',.07);
  }else if(has(n,'warning-stripe','hazard','biohazard')){
    if(has(n,'stripe'))for(const x of [.25,.45,.65])p.l(x-.08,.72,x+.08,.28,'warning',.095);
    else{p.p([[.5,.16],[.86,.78],[.14,.78]],null,'warning');p.l(.5,.36,.5,.57,'warning',.08);p.c(.5,.69,.04,'warning');}
  }else if(has(n,'small-gear','gear-train','valve-wheel','pressure-gauge','op-art-disc')){
    p.c(.5,.5,.27+v,'metal');p.c(.5,.5,.12,'panel');for(let i=0;i<6;i++){const a=i*Math.PI/3;p.l(.5+Math.cos(a)*.15,.5+Math.sin(a)*.15,.5+Math.cos(a)*.34,.5+Math.sin(a)*.34,'trim',.065);}
    if(has(n,'gauge'))p.l(.5,.5,.65,.32,'warning');
  }else if(has(n,'microscope')){
    p.r(.24,.74,.52,.09,'metal');p.l(.64,.72,.64,.33,'metal',.08);p.l(.62,.34,.40,.21,'metal',.12);p.l(.40,.21,.31,.39,'panel',.1);p.r(.28,.56,.41,.07,'trim');
  }else if(has(n,'camera','monitor','screen')){
    p.r(.17,.26,.66,.43,'metal');p.r(.23,.32,.54,.30,'panel');if(has(n,'camera')){p.c(.52,.47,.12,'emissive');p.l(.73,.63,.88,.79,'metal',.07);}else p.l(.5,.70,.5,.83,'metal',.065);
  }else if(has(n,'cable','rope','chain','pipe','rivet','circuit','data-packets','node-pulse')){
    if(has(n,'coil')){p.e(.5,.5,.31,.25,null,'body');p.e(.5,.5,.20,.16,null,'trim');}
    else{p.l(.12,.69,.35,.69,'metal',.07);p.l(.35,.69,.35,.29,'metal',.07);p.l(.35,.29,.84,.29,'metal',.07);if(has(n,'circuit','node','packet')){p.c(.35,.69,.07,'emissive');p.c(.84,.29,.07,'emissive');}}
  }else if(has(n,'coin')){for(const [x,y] of [[.32,.6],[.52,.47],[.67,.66]])p.c(x,y,.13,'warning');
  }else if(has(n,'skull','bone')){
    if(n==='skull'){p.c(.5,.43,.26,'trim');p.r(.36,.62,.28,.16,'trim');p.e(.39,.43,.07,.08,'outline',null);p.e(.61,.43,.07,.08,'outline',null);}
    else{p.l(.2,.7,.8,.3,'trim',.065);for(const [x,y] of [[.2,.7],[.8,.3]])p.c(x,y,.09,'trim');}
  }else if(has(n,'cobweb')){
    for(const [x,y] of [[.15,.15],[.85,.15],[.85,.85],[.15,.85]])p.l(.5,.5,x,y,'trim');p.p([[.5,.19],[.81,.5],[.5,.81],[.19,.5]],null,'trim');
  }else if(has(n,'fern','grass','clover','moss','ivy','vine','sapling','bush','flower','seedling','root-sprout','lichen','bramble','daisy','tulip','rose','sunflower','lotus','lily','herb','crop','wheat','pumpkin','mushroom','plant','bonsai','berry','reed','cattail','duckweed','mangrove','seaweed','kelp','coral','sponge','barnacle','cactus','tumbleweed','potted')){
    vegetationDecoration(n,p,v,state);
  }else if(has(n,'puddle','spill','fluid-stain','oil-stain','slime','membrane','ectoplasm','tide-foam')){
    p.e(.44,.53,.28+v,.17,'fluid',null);p.e(.69,.63,.17,.13,'fluid',null);p.l(.28,.49,.51,.44,'emissive');
  }else if(has(n,'snow','ash','mud','salt','pebble','rubble','scrap','shards','fragments','debris','confetti','glass')){
    for(const [x,y,r] of [[.27,.38,.13],[.61,.27,.12],[.69,.68,.15],[.32,.71,.10]])p.p([[x-r,y+r],[x,y-r],[x+r,y+r]],has(n,'snow','salt','glass')?'trim':'secondary');
  }else if(has(n,'starfish','seashell','pearl-shell','shell-fossil')){
    if(n==='starfish')p.p(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,r=i%2?.12:.33;return [.5+Math.cos(a)*r,.5+Math.sin(a)*r];}),'accent');
    else{p.e(.5,.5,.30,.23,'trim');for(const x of [.30,.45,.6,.75])p.l(.5,.72,x,.33,'body');}
  }else if(has(n,'egg','cocoon','eye-growth','tentacle','spore','tissue','tooth','pollen','bioluminescent')){
    if(has(n,'eye')){p.e(.5,.5,.33,.19,'eye');p.c(.5,.5,.12,'vein');}
    else if(has(n,'egg','cocoon','pollen'))p.e(.5,.5,.23+v,.31,'membrane');
    else if(has(n,'bioluminescent')){p.c(.5,.5,.23,'tissue');p.c(.5,.5,.14,'bioluminescent');}
    else if(has(n,'tooth'))for(const x of [.27,.50,.73])p.p([[x-.09,.73],[x,.23],[x+.09,.73]],'trim');
    else for(const x of [.25,.5,.75]){p.l(x,.80,.5,.48,'vein',.06);p.c(x,.35,.10,'bioluminescent');}
  }else if(has(n,'banner','drape','hanging-goods','canopy-trim')){
    p.l(.17,.18,.83,.18,'metal',.06);p.p([[.23,.21],[.77,.21],[.70,.72],[.50,.85],[.30,.72]],'fabric');p.l(.5,.32,.5,.66,'accent',.07);
  }else if(has(n,'steam','mist','cloud','wisp','smoke')){
    for(const [x,y,r] of [[.32,.57,.19],[.52,.39,.22],[.69,.59,.18]])p.c(x+v,y,r,'fluid',null);
  }else if(has(n,'crack','scratch','scar','fissure','rust','rat-hole','graffiti','ink-splash')){
    p.l(.19,.18,.48,.39,'outline',.07);p.l(.48,.39,.33,.55,'outline',.07);p.l(.33,.55,.75,.81,'outline',.07);p.l(.48,.39,.78,.34,'accent',.045);
  }else if(has(n,'antenna','probe','micro-drone','beacon','light')){
    p.r(.27,.38,.46,.32,'metal');p.c(.5,.45,.11,'emissive');p.l(.5,.36,.5,.16,'metal',.055);if(has(n,'drone'))for(const x of [.20,.8])p.c(x,.5,.14,'trim');
  }else{
    symbolDecoration(n,p,v);
  }
}

function vegetationDecoration(n,p,v,state){
  // Reusable small-tree vocabularies (WGCP-D): palette slots decide species colour, not the geometry.
  if(n==='slender-tree'){
    // Narrow pale-capable trunk with short dark bark ticks and a small sparse crown.
    p.r(.45,.27,.10,.62,'stem');
    for(const [x,y,w] of [[.45,.42,.06],[.50,.53,.05],[.45,.64,.055],[.50,.75,.05]])p.l(x,y,x+w,y,'outline',.035);
    p.l(.5,.47,.63,.37,'stem',.04);p.l(.5,.58,.37,.47,'stem',.04);
    p.e(.5,.17,.17+v,.11,'leaf');p.e(.34,.31,.10,.07,'leaf');p.e(.66,.26,.11,.07,'leaf');p.e(.62,.40,.07,.05,'leaf');
  }else if(n==='tiered-conifer'){
    // Short dark trunk under three stacked tapered tiers: a narrow layered conifer silhouette.
    p.r(.46,.78,.08,.12,'stem');
    p.p([[.5,.40],[.16-v,.82],[.84+v,.82]],'leaf');
    p.p([[.5,.22],[.23,.60],[.77,.60]],'leaf');
    p.p([[.5,.06],[.31,.38],[.69,.38]],'leaf');
  }else if(n==='coral-sprig'){
    p.l(.5,.82,.5,.28,'petal',.10);p.l(.5,.61,.24,.38,'petal',.09);p.l(.5,.51,.77,.29,'petal',.09);
    p.l(.24,.38,.22,.24,'petal',.075);p.l(.77,.29,.81,.16,'petal',.075);p.l(.5,.36,.38,.20,'petal',.075);
  }else if(n==='sponge'){
    p.p([[.18,.68],[.22,.36],[.39,.20],[.69,.24],[.83,.46],[.78,.78],[.45,.85]],'petal');
    for(const [x,y,r] of [[.37,.40,.08],[.62,.43,.10],[.43,.67,.07],[.69,.70,.055]])p.c(x,y,r,'outline',null);
  }else if(n==='barnacles'){
    for(const [x,y,r] of [[.31,.58,.20],[.58,.35,.18],[.70,.66,.18]]){p.c(x,y,r,'petal');p.e(x,y,r*.40,r*.57,'outline',null);}
  }else if(has(n,'seedling','root-sprout','herb')){
    p.l(.5,.81,.5,.45,'stem',.05);p.e(.36,.45,.16,.09,'leaf');p.e(.64,.39,.16,.09,'leaf');
  }else if(has(n,'lily','lotus','duckweed','clover','moss','lichen')){
    p.e(.5,.55,.31+v,.20,'leaf');if(has(n,'lily','lotus'))p.c(.5,.41,.14,'petal');
  }else if(has(n,'mushroom')){
    p.r(.43,.47,.14,.3,'stem');p.e(.5,.4,.28+v,.17,'petal');p.c(.39,.35,.055,'trim',null);
  }else if(has(n,'cactus')){p.r(.43,.18,.14,.61,'leaf');p.l(.29,.37,.29,.55,'leaf',.095);p.l(.29,.55,.49,.55,'leaf',.095);
  }else if(has(n,'grass','crop','reed')&&!has(n,'wheat')){
    for(const [x,h] of [[.23,.45],[.41,.70],[.57,.63],[.75,.48]])p.p([[x-.035,.85],[x+.06,.85-h],[x+.035,.85]],'leaf',null);
  }else if(has(n,'wheat','cattail','fern','seaweed','kelp','ivy','vine','root','bramble')){
    for(const x of [.28,.5,.72]){p.l(x,.83,x+v,.22,'stem',.045);p.l(x,.55,x-.13,.42,'leaf',.065);p.l(x,.42,x+.13,.27,'leaf',.065);if(has(n,'wheat','cattail'))p.e(x,.24,.055,.13,'flowerCenter');}
  }else if(has(n,'sapling','bush','bonsai','mangrove','tumbleweed','planter')){
    p.l(.5,.77,.5,.37,'stem',.065);p.e(.5,.37,.27+v,.21,'leaf');
  }else{
    p.l(.5,.81,.5,.37,'stem',.055);p.e(.36,.63,.13,.075,'leaf');
    if(n==='tulip')p.p([[.3,.25],[.43,.36],[.5,.19],[.57,.36],[.7,.25],[.67,.48],[.33,.48]],'petal');
    else{const petals=state==='withered'?3:n==='sunflower'?8:5;const cy=state==='withered'?.47:.36;for(let i=0;i<petals;i++){const a=i*Math.PI*2/petals;p.c(.5+Math.cos(a)*.14,cy+Math.sin(a)*.14,(state==='withered'?.07:n==='rose'?.12:.10)+v/3,n==='sunflower'?'flowerCenter':'petal',null);}p.c(.5,cy,n==='sunflower'?.13:.08,n==='sunflower'?'body':'flowerCenter');}
  }
  if(has(n,'potted','planter'))p.p([[.28,.66],[.72,.66],[.65,.88],[.35,.88]],'surface');
}

function symbolDecoration(n,p,v){
  if(has(n,'spark','stardust','star','dream')){
    for(const [x,y,r] of [[.27,.33,.16],[.7,.6,.20]])p.p([[x,y-r],[x+.055,y-.05],[x+r,y],[x+.055,y+.05],[x,y+r],[x-.05,y+.05],[x-r,y],[x-.05,y-.05]],'emissive',null);
  }else if(has(n,'moon')){p.c(.5,.5,.29,'emissive');p.c(.63,.4,.25,'base',null);}
  else if(has(n,'sun')){p.c(.5,.5,.18,'warning');for(let i=0;i<8;i++){const a=i*Math.PI/4;p.l(.5+Math.cos(a)*.25,.5+Math.sin(a)*.25,.5+Math.cos(a)*.37,.5+Math.sin(a)*.37,'warning',.05);}}
  else if(has(n,'circle','ring','ripple','concentric','op-art','spiral')){
    p.c(.5,.5,.33,null,'line');p.c(.5,.5,.20,null,'emissive');p.c(.5,.5,.08,'accent');
    if(has(n,'fairy'))for(const [x,y]of [[.22,.27],[.73,.31],[.70,.74],[.26,.70]]){p.r(x-.03,y,.06,.1,'stem');p.e(x,y,.09,.05,'petal');}
  }else if(has(n,'wireframe','geometric','polygon','tessellation','color-block')){
    p.p([[.5,.14],[.84,.34],[.76,.75],[.27,.83],[.16,.4]],has(n,'inlay')?'secondary':null,'line');p.l(.5,.14,.5,.65,'accent');p.l(.16,.4,.76,.75,'emissive');
  }else if(has(n,'pixel','binary','code','recursive','noise')){
    for(const [x,y]of [[.23,.25],[.57,.25],[.23,.6],[.68,.67]])p.r(x,y,.13,.16,has(n,'binary')?'emissive':'accent',null,0);
    if(has(n,'recursive'))p.r(.16,.17,.70,.67,null,'line');
  }else if(has(n,'cursor','scan','beam','trail','ribbon')){
    if(has(n,'cursor'))p.p([[.27,.17],[.30,.80],[.47,.62],[.66,.86],[.75,.79],[.55,.55],[.79,.48]],'emissive');
    else{p.l(.16,.70,.34,.46,'emissive',.08);p.l(.34,.46,.7,.54,'emissive',.08);p.l(.7,.54,.88,.27,'emissive',.08);}
  }else if(has(n,'rune','glyph','symbol','mark','charm')){
    p.l(.24,.22,.76,.76,'accent',.065);p.l(.24,.76,.76,.22,'emissive',.065);p.l(.5,.16,.5,.85,'line',.065);
    if(has(n,'wall','floor'))p.r(.16,.16,.68,.68,null,'outline');
  }else if(has(n,'floating-card')){p.r(.25,.17,.50,.65,'trim');p.p([[.5,.32],[.64,.49],[.5,.66],[.36,.49]],'accent');}
  else if(has(n,'spell','page')){p.l(.2,.73,.45,.23,'emissive',.085);p.c(.66,.45,.14,null,'accent');}
  else if(has(n,'fairy')){p.c(.5,.5,.26,null,'leaf');for(const [x,y]of [[.22,.27],[.73,.31],[.70,.74],[.26,.70]])p.e(x,y,.09,.06,'petal');}
  else{p.p([[.24,.27],[.70,.17],[.81,.57],[.49,.82],[.16,.58]],null,'emissive');p.l(.25,.53,.65,.31,'accent',.06);}
}

function floor(n,p,v){
  p.r(0,0,1,1,'base',null,0);
  if(['hex-grid','triangle-tessellation','isometric-cubes','maze','voronoi','truchet','fractal','impossible-stairs','topographic-lines','noise-contours','shattered-plane','chitin-plate','organic-rib','vein-network','mycelial-web','clockwork-mosaic','scrap-composite','glass-deck','logic-gate-matrix','wireframe-floor'].includes(n)){
    specialFloor(n,p,v);
  }else if(has(n,'hatch','threshold','containment','specimen','decontamination','portal','reactor-ring')){
    p.r(.1,.1,.8,.8,'secondary','outline',.08);p.r(.21,.21,.58,.58,'base','line',.04);
    if(has(n,'threshold'))p.l(.1,.5,.9,.5,'warning',.11);else{p.l(.37,.3,.37,.7,'emissive',.06);p.l(.63,.3,.63,.7,'emissive',.06);}
  }else if(has(n,'trench','channel','conduit','track','rail','lane','route','guideline','stream','packet','cable','wire','network','link','circuit','maze')){
    const vertical=!has(n,'lane','rail','guideline','route');
    if(vertical){p.r(.31+v,0,.38,1,'secondary',null,0);p.l(.34+v,0,.34+v,1,'line',.05);p.l(.66+v,0,.66+v,1,'line',.05);}
    else{p.r(0,.31+v,1,.38,'secondary',null,0);p.l(0,.34+v,1,.34+v,'line',.05);p.l(0,.66+v,1,.66+v,'line',.05);}
    if(has(n,'route','guideline','lane'))p.p([[.35,.25],[.66,.5],[.35,.75]],'accent',null);
    else if(has(n,'circuit','link','maze','network')){p.l(.5,.5,.85,.5,'emissive',.065);p.c(.85,.5,.07,'accent');}
    else if(has(n,'coolant','plasma','energy'))p.l(.5,0,.5,1,'emissive',.10);
  }else if(has(n,'grate','grid','mesh','drain','conveyor','turbine')){
    const count=has(n,'mesh','grid')?4:3;for(let i=1;i<count;i++){const x=i/count;p.l(x,0,x,1,'line',.055);if(has(n,'grid','mesh'))p.l(0,x,1,x,'secondary',.055);}
    if(has(n,'conveyor','turbine'))p.p([[.2,.34],[.5,.58],[.8,.34],[.8,.5],[.5,.74],[.2,.5]],'accent',null);
  }else if(has(n,'membrane','hive','cellular','chitin','mycelial','synaptic','organic','spore','egg','coral','bio-')){
    for(const [x,y] of [[.25,.27],[.73,.32],[.5,.77]])p.e(x,y,.23+v/2,.21,'tissue','vein');
    if(has(n,'spore','egg'))for(const x of [.27,.72])p.c(x,.3,.08,'bioluminescent');else p.l(.25,.27,.5,.77,'vein',.065);
  }else if(has(n,'concentric','orbit','ripple','ring','radial','interference','moire','topographic','contour','cloud')){
    for(const r of [.17,.33,.47])p.e(.5+v,.5,r,r*.8,null,has(n,'ripple','orbit')?'emissive':'line');
    if(has(n,'radial')){p.l(.1,.5,.9,.5,'accent',.07);p.l(.5,.1,.5,.9,'accent',.07);}
  }else if(has(n,'stripes','scanline','binary','zigzag','wave','truchet')){
    if(has(n,'zigzag','wave'))for(const y of [.22,.5,.78]){p.l(0,y,.3,y-.13,'line',.06);p.l(.3,y-.13,.7,y+.13,'line',.06);p.l(.7,y+.13,1,y,'line',.06);}
    else for(const y of [.2,.5,.8])p.r(0,y+v,1,.10,'secondary',null,0);
  }else if(has(n,'hex','triangle','tessellation','penrose','kagome','octagon','rhomb','polygon','voronoi','shattered','fractal','prism')){
    const sides=has(n,'triangle','kagome')?3:has(n,'hex')?6:has(n,'octagon')?8:4;
    for(const [x,y] of [[.27,.28],[.72,.73]])p.p(Array.from({length:sides},(_,i)=>{const a=i*Math.PI*2/sides;return [x+Math.cos(a)*(.26+v),y+Math.sin(a)*(.26+v)];}),'secondary','line');
    if(has(n,'shattered'))p.l(.05,.75,.93,.1,'outline',.07);
  }else if(has(n,'checker','pixel','voxel','memory','bauhaus','cubes','block','square','phase')){
    for(let y=0;y<2;y++)for(let x=0;x<2;x++)p.r(x*.5+.035,y*.5+.035,.43,.43,(x+y)%2?'secondary':'accent',null,0);
  }else if(has(n,'glass','hologram','forcefield','quantum','energy','void','glitch','dream','symbol','recursive','probability','impossible')){
    p.r(.09,.09,.82,.82,null,'emissive');p.p([[.20,.62],[.49,.20],[.82,.67]],null,'accent');
    if(has(n,'recursive'))p.r(.25,.25,.5,.5,null,'line');else p.l(.17,.83,.83,.17,'line',.05);
  }else{
    // Manufactured deck/panel/tile joints use large construction seams.
    p.r(.05,.07,.9,.39+v,'secondary','line',.025);p.r(.05,.54+v,.9,.39-v,'base','line',.025);
    if(has(n,'pressure','hydraulic'))p.l(.5,.1,.5,.9,'accent',.08);
    if(has(n,'solar'))p.l(.2,.25,.8,.25,'emissive',.065);
    if(has(n,'sterile','laboratory'))p.l(.2,.5,.8,.5,'trim',.055);
  }
}

function specialFloor(n,p,v){
  if(n==='hex-grid'||n==='triangle-tessellation'){
    const sides=n==='hex-grid'?6:3;
    for(const [x,y]of [[.25,.27],[.75,.27],[.5,.75]])p.p(Array.from({length:sides},(_,i)=>{const a=i*Math.PI*2/sides-Math.PI/2;return [x+Math.cos(a)*.23,y+Math.sin(a)*.23];}),'secondary','line');
  }else if(n==='isometric-cubes'){
    for(const [x,y]of [[.27,.27],[.73,.68]]){p.p([[x-.2,y],[x,y-.12],[x+.2,y],[x,y+.12]],'trim');p.p([[x-.2,y],[x,y+.12],[x,y+.35],[x-.2,y+.23]],'secondary');p.p([[x,y+.12],[x+.2,y],[x+.2,y+.23],[x,y+.35]],'accent');}
  }else if(n==='maze'||n==='logic-gate-matrix'){
    for(const [x1,y1,x2,y2]of [[.1,.2,.7,.2],[.7,.2,.7,.8],[.25,.4,.5,.4],[.5,.4,.5,.65],[.1,.85,.5,.85],[.88,.05,.88,.55]])p.l(x1,y1,x2,y2,'line',.07);
    if(n==='logic-gate-matrix'){p.c(.7,.8,.07,'emissive');p.c(.5,.65,.07,'accent');}
  }else if(n==='voronoi'||n==='shattered-plane'||n==='scrap-composite'){
    p.p([[0,0],[.48,0],[.37,.36],[0,.64]],'secondary','line');p.p([[.48,0],[1,0],[1,.51],[.37,.36]],'base','line');p.p([[0,.64],[.37,.36],[.62,.69],[.27,1],[0,1]],'base','line');p.p([[.37,.36],[1,.51],[1,1],[.27,1],[.62,.69]],'secondary','line');
    if(n==='shattered-plane')p.l(.37,.36,.62,.69,'outline',.10);
  }else if(n==='truchet'){
    for(const [cx,cy]of [[0,0],[1,1]])for(let i=0;i<5;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;const s=cx===0?1:-1;p.l(cx+s*Math.cos(a)*.62,cy+s*Math.sin(a)*.62,cx+s*Math.cos(b)*.62,cy+s*Math.sin(b)*.62,'line',.07);}
  }else if(n==='fractal'){
    for(const [x,y,r]of [[.5,.49,.43],[.29,.7,.22],[.72,.7,.22],[.5,.33,.22]])p.p([[x,y-r],[x-r*.85,y+r*.5],[x+r*.85,y+r*.5]],null,'line');
  }else if(n==='impossible-stairs'){
    for(let i=0;i<5;i++)p.r(.12+i*.12,.75-i*.13,.32,.14,i%2?'secondary':'trim','outline',0);
  }else if(n==='topographic-lines'||n==='noise-contours'){
    for(const r of [.19,.34,.48])p.p([[.5-r,.52],[.44-r*.4,.5-r],[.5+r*.7,.5-r*.6],[.5+r,.56],[.51+r*.4,.5+r],[.5-r*.8,.5+r*.5]],null,'line');
  }else if(n==='chitin-plate'){
    for(const y of [.22,.51,.80])p.p([[.1,y-.12],[.5,y-.20],[.9,y-.12],[.83,y+.14],[.5,y+.20],[.17,y+.14]],'tissue','vein');
  }else if(n==='organic-rib'){
    p.l(.5,0,.5,1,'vein',.13);for(const y of [.25,.55,.85]){p.l(.5,y,.13,y-.14,'tissue',.10);p.l(.5,y,.87,y-.14,'tissue',.10);}
  }else if(n==='vein-network'||n==='mycelial-web'){
    for(const [x1,y1,x2,y2]of [[.2,0,.5,.48],[.95,.2,.5,.48],[.5,.48,.27,1],[.5,.48,.85,.9],[.5,.48,.2,.7]])p.l(x1,y1,x2,y2,n==='vein-network'?'vein':'line',n==='vein-network'?.10:.05);p.c(.5,.48,.10,'bioluminescent');
  }else if(n==='clockwork-mosaic'){
    for(const [x,y,r]of [[.28,.3,.2],[.73,.7,.22]]){p.c(x,y,r,'secondary');for(let i=0;i<6;i++){const a=i*Math.PI/3;p.l(x,y,x+Math.cos(a)*r,y+Math.sin(a)*r,'line',.05);}}
  }else if(n==='glass-deck'||n==='wireframe-floor'){
    p.r(.08,.08,.84,.84,'panel','line');p.l(.18,.66,.66,.18,'emissive',.06);p.l(.37,.81,.81,.37,'line',.06);if(n==='wireframe-floor'){p.l(.08,.08,.92,.92,'line');p.l(.08,.92,.92,.08,'line');}
  }
}

// Function-specific cues are large construction features, not uniqueness stamps.
function floorCue(n,p){
  if(n==='service-trench'){p.r(.36,.12,.26,.76,'outline',null);for(const y of [.27,.52,.77])p.l(.34,y,.66,y,'metal',.055);}
  else if(n==='data-stream'||n==='packet-lane')for(const y of [.2,.5,.8])p.r(.4,y-.065,.20,.13,'emissive',null,0);
  else if(n==='drainage-mesh')p.r(.1,.37,.8,.25,'outline');
  else if(n==='phase-grid')p.c(.5,.5,.22,null,'emissive');
  else if(n==='decontamination-grid'){p.l(.5,.32,.5,.68,'trim',.10);p.l(.32,.5,.68,.5,'trim',.10);for(const x of [.14,.83])p.l(x,.24,x,.76,'warning',.06);}
  else if(n==='containment-pad')p.p([[.5,.29],[.69,.65],[.31,.65]],null,'warning');
  else if(n==='reactor-ring'){p.c(.5,.5,.24,'panel','emissive');p.c(.5,.5,.09,'warning');}
  else if(n==='specimen-bay'){p.e(.5,.5,.20,.25,'fluid','line');p.e(.5,.5,.1,.14,'tissue');}
  else if(n==='gravity-lane'){p.p([[.43,.16],[.64,.16],[.64,.83],[.43,.83]],null,'emissive');}
  else if(n==='magnetic-track')for(const y of [.23,.52,.81])p.l(.28,y,.72,y,'metal',.085);
  else if(n==='cargo-rail')for(const x of [.2,.5,.8])p.l(x,.27,x,.73,'metal',.07);
  else if(n==='forcefield-plane'){p.r(.15,.15,.7,.7,null,'emissive');p.c(.5,.5,.13,'emissive');}
  else if(n==='cryogenic-deck'){p.l(.5,.17,.5,.45,'emissive',.07);p.l(.36,.2,.64,.42,'emissive',.06);p.l(.64,.2,.36,.42,'emissive',.06);}
  else if(n==='navigation-deck')p.p([[.32,.43],[.5,.16],[.68,.43],[.5,.35]],'emissive');
  else if(n==='reactor-deck'){p.c(.5,.5,.20,'panel');p.c(.5,.5,.11,'warning');}
  else if(n==='fabrication-bed'){p.r(.31,.28,.38,.44,'metal');p.l(.35,.38,.65,.38,'warning',.08);}
  else if(n==='pressure-deck')p.r(.23,.29,.54,.41,null,'metal');
  else if(n==='laboratory-tile'){p.r(.32,.14,.36,.24,'trim');p.l(.5,.16,.5,.36,'metal',.06);}
  else if(n==='sterile-seam')p.l(.15,.5,.85,.5,'emissive',.09);
  else if(n==='coolant-channel'){p.l(.44,.24,.58,.41,'fluid',.07);p.l(.58,.41,.44,.67,'fluid',.07);}
  else if(n==='plasma-conduit')p.p([[.62,.15],[.36,.53],[.58,.5],[.42,.84]],'warning',null);
  else if(n==='singularity-orbit')p.c(.5,.5,.16,'outline',null);
  else if(n==='moire'){p.e(.66,.5,.28,.37,null,'accent');}
  else if(n==='bauhaus'){p.c(.70,.30,.20,'emissive');}
  else if(n==='alien-hive')p.p([[.5,.26],[.73,.4],[.73,.64],[.5,.78],[.27,.64],[.27,.4]],null,'vein');
  else if(n==='cellular-matrix')p.c(.73,.32,.1,'eye');
  else if(n==='synaptic-bed')p.c(.5,.5,.16,'bioluminescent');
  else if(n==='bio-circuit')p.l(.2,.75,.80,.25,'vein',.09);
  else if(n==='energy-floor')p.c(.5,.5,.24,null,'emissive');
  else if(n==='hologram-floor')p.p([[.5,.18],[.79,.5],[.5,.82],[.21,.5]],null,'emissive');
  else if(n==='glitch-floor'){p.r(.12,.36,.43,.12,'emissive',null,0);p.r(.53,.66,.35,.12,'accent',null,0);}
  else if(n==='portal-matrix'){p.c(.5,.5,.20,null,'emissive');}
  else if(n==='binary-weave')p.l(.5,.05,.5,.95,'accent',.08);
  else if(n==='prism-channel'){p.p([[.39,.3],[.61,.3],[.68,.5],[.61,.7],[.39,.7],[.32,.5]],'emissive');}
}

function wallCue(n,p){
  if(n==='cryogenic-wall'){p.l(.5,.26,.5,.74,'emissive',.07);p.l(.31,.34,.69,.66,'emissive',.06);p.l(.69,.34,.31,.66,'emissive',.06);}
  else if(n==='decontamination-wall'){p.r(.17,.17,.66,.66,'panel');p.l(.5,.32,.5,.68,'trim',.10);p.l(.32,.5,.68,.5,'trim',.10);}
  else if(n==='laboratory-panel')p.r(.25,.28,.5,.4,'trim','line');
  else if(n==='navigation-wall')p.p([[.25,.35],[.74,.5],[.25,.66],[.35,.5]],'emissive');
  else if(n==='containment-wall')p.r(.15,.15,.7,.7,null,'warning');
  else if(n==='fabricator-wall'){p.r(.28,.23,.44,.50,'metal');p.l(.3,.6,.7,.6,'warning',.08);}
  else if(n==='void-frame'){p.r(.24,.24,.52,.52,'outline');p.r(.15,.15,.70,.7,null,'emissive');}
  else if(n==='voxel-wall')p.r(.2,.2,.3,.3,'accent');
  else if(n==='service-bay')p.r(.27,.26,.46,.46,'panel');
  else if(n==='symbolic-wall'){p.l(.23,.23,.77,.77,'line',.08);p.l(.77,.23,.23,.77,'line',.08);}
  else if(n==='circuit-trace-wall'){p.l(.2,.85,.2,.13,'emissive',.065);p.l(.2,.6,.72,.6,'emissive',.065);}
  else if(n==='code-rain-wall')for(const x of [.33,.67])p.l(x,.1,x,.9,'emissive',.05);
  else if(n==='data-wall')p.r(.27,.30,.46,.4,'panel','emissive');
  else if(n==='firewall-grid'){p.l(.1,.5,.9,.5,'warning',.075);p.l(.5,.1,.5,.9,'warning',.075);}
  else if(n==='neon-barrier')p.r(.14,.14,.72,.72,null,'emissive');
  else if(n==='turbine-wall')p.c(.5,.5,.22,'panel','trim');
  else if(n==='clockwork-wall'){p.c(.5,.5,.20,'metal');p.l(.5,.34,.5,.66,'warning',.07);p.l(.34,.5,.66,.5,'warning',.07);}
  else if(n==='hull-brace')p.r(.39,.12,.22,.76,'metal');
  else if(n==='docking-clamp-wall'){p.p([[.1,.25],[.36,.25],[.36,.42],[.64,.42],[.64,.25],[.9,.25],[.9,.75],[.1,.75]],'metal');}
}

function wall(n,p,v){
  const field=has(n,'forcefield','plasma','energy','phase','quantum','hologram','scanline','wave','shield','window','reactor-field');
  if(n==='chitin-wall'||n==='mycelial-wall'||n==='vein-wall'||n==='alien-hive-wall'||n==='organic-rib-wall'){
    p.r(.04,.04,.92,.92,'tissue');
    if(n==='chitin-wall')for(const y of [.3,.65])p.p([[.10,y-.17],[.5,y-.25],[.9,y-.17],[.82,y+.17],[.5,y+.23],[.18,y+.17]],'membrane','vein');
    else if(n==='alien-hive-wall')for(const [x,y]of [[.27,.29],[.73,.29],[.5,.73]])p.p(Array.from({length:6},(_,i)=>[x+Math.cos(i*Math.PI/3)*.2,y+Math.sin(i*Math.PI/3)*.2]),'membrane','vein');
    else if(n==='organic-rib-wall')for(const y of [.25,.5,.75])p.l(.12,y,.88,y,'membrane',.12);
    else{for(const [x,y]of [[.15,.15],[.85,.15],[.15,.85],[.85,.85]])p.l(.5,.5,x,y,n==='vein-wall'?'vein':'line',n==='vein-wall'?.12:.055);p.c(.5,.5,.13,'bioluminescent');}
  }else if(field){
    p.r(.06,.06,.88,.88,null,'emissive',.04);p.r(.1,.1,.80,.80,'panel',null,.02);p.l(.1,.18,.9,.18,'emissive',.065);p.l(.1,.82,.9,.82,'emissive',.065);
    if(has(n,'window','partition')){p.l(.5,.1,.5,.9,'metal',.09);p.l(.15,.74,.7,.2,'line',.07);}
    else if(has(n,'plasma','wave','quantum'))for(const y of [.32,.66]){p.l(.12,y,.31,y-.10,'emissive',.065);p.l(.31,y-.10,.64,y+.10,'emissive',.065);p.l(.64,y+.10,.88,y,'emissive',.065);}
    else if(has(n,'energy-lattice','forcefield')){for(const x of [.3,.7])p.p([[x,.2],[x+.18,.35],[x+.18,.65],[x,.8],[x-.18,.65],[x-.18,.35]],null,'emissive');}
    else for(const y of [.33,.50,.67])p.l(.12,y+v,.88,y-v,'emissive',.04);
  }else if(has(n,'biotech','chitin','vein','mycelial','cellular','organic','synaptic','hive')){
    p.r(.06,.06,.88,.88,'tissue','outline',.13);
    for(const x of [.22,.5,.78]){p.l(x,.13,.5,.88,'vein',.10);p.e(x,.36,.11,.17,'membrane');}p.c(.5,.54,.09,'bioluminescent');
  }else if(has(n,'pipe','conduit','cable','hydraulic','turbine','clockwork')){
    p.r(.04,.04,.92,.92,'base');for(const x of [.23,.5,.77]){p.l(x,.1,x,.9,'metal',.14);p.l(x-.08,.38,x+.08,.38,'trim',.06);}p.l(.1,.7,.9,.7,'warning',.06);
  }else if(has(n,'server','data','code','circuit','node','firewall','neon')){
    p.r(.04,.04,.92,.92,'base');for(const y of [.2,.43,.66]){p.r(.13,y,.74,.17,'panel');p.l(.2,y+.08,.55,y+.08,'line');p.c(.75,y+.08,.04,'emissive');}
  }else if(has(n,'vent','rib','brace','rack','airlock','pressure','hangar')){
    p.r(.04,.04,.92,.92,'base');for(const x of [.23,.5,.77])p.r(x-.075,.1,.15,.8,'metal');if(has(n,'brace','airlock')){p.l(.14,.15,.86,.85,'trim',.095);p.l(.86,.15,.14,.85,'trim',.095);}
  }else if(has(n,'crystal','prism','hex-column','triangle','polygon','tessellated','voronoi')){
    p.r(.04,.04,.92,.92,'base');p.p([[.1,.5],[.3,.12],[.7,.12],[.9,.5],[.7,.88],[.3,.88]],'secondary','line');p.l(.3,.12,.5,.5,'accent',.065);p.l(.7,.12,.5,.5,'line',.065);p.l(.5,.5,.5,.88,'line',.065);
  }else{
    p.r(.04,.04,.92,.92,'base');p.r(.12,.12,.76,.76,'secondary');p.l(.1,.50+v,.9,.50+v,'outline',.07);p.l(.5+v,.1,.5+v,.9,'outline',.07);
    if(has(n,'maze','fractal','recursive'))p.r(.25,.25,.5,.5,null,'line');
    if(has(n,'shattered','scrap','glitch'))p.l(.15,.82,.82,.17,'accent',.065);
  }
}
