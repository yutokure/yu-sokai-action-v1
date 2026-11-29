// A small visual vocabulary: broad shapes, readable at 32/48px, no ID fingerprints.
export const REVIEW_CLUSTERS = Object.freeze({
  statues:['tribal-totem','knight-statue','guardian-statue','gargoyle-statue'],
  columns:['sandstone-pillar','basalt-spire','coral-column','stone-column','ruined-column','magic-obelisk','chitin-spire','vein-column'],
  biotech:['synapse-node','hive-nest','tentacle-root','spore-tower'],
  walls:['prism-wall','polygon-wall','tessellated-wall','hex-column-wall','voronoi-wall'],
  liquids:['fluid-stain','ectoplasm','oil-stain','chemical-spill','slime-patch','acid-puddle','membrane-film','tide-foam'],
  glyphs:['floor-rune','wall-rune','tribal-mark','knot-charm','rune-glyph','floating-rune','alien-glyph']
});

// Reusable alphabet primitives, with stable culture and topology (variation is elsewhere).
export function glyph(p, alphabet, form) {
  const stroke=(points,colour='accent',width=.065)=>points.slice(1).forEach(([x,y],i)=>p.l(...points[i],x,y,colour,width));
  const ring=(x,y,r,colour='emissive')=>p.c(x,y,r,null,colour);
  if(alphabet==='tribal'){
    if(form==='knot'){
      p.e(.39,.48,.17,.25,null,'accent');p.e(.61,.48,.17,.25,null,'line');
      stroke([[.27,.7],[.35,.83],[.50,.72],[.65,.83],[.73,.7]]);
    }else{
      stroke([[.23,.76],[.30,.29],[.47,.18],[.44,.68]]);
      stroke([[.44,.49],[.71,.31],[.77,.58]],'line');p.c(.65,.76,.06,'accent',null);
    }
  }else if(alphabet==='alien'){
    stroke([[.19,.74],[.34,.52],[.28,.21],[.58,.31],[.72,.16]],'vein',.085);
    p.e(.65,.56,.18,.12,null,'bioluminescent');stroke([[.61,.66],[.56,.84]],'vein');p.c(.83,.36,.05,'eye',null);
  }else if(alphabet==='tech'){
    stroke([[.2,.73],[.2,.25],[.5,.25],[.5,.59],[.8,.59]],'emissive');
    p.r(.71,.18,.12,.12,'line',null,0);p.r(.40,.73,.12,.12,'accent',null,0);
  }else if(form==='floor'){
    ring(.5,.5,.34);p.p([[.5,.24],[.70,.62],[.30,.62]],null,'accent');p.c(.5,.5,.045,'line',null);
  }else if(form==='wall'){
    stroke([[.25,.32],[.5,.18],[.75,.32]],'emissive');stroke([[.5,.18],[.5,.79]]);
    stroke([[.28,.56],[.5,.72],[.72,.56]],'line');
  }else if(form==='floating'){
    p.p([[.5,.12],[.74,.43],[.5,.68],[.26,.43]],null,'emissive');
    stroke([[.34,.84],[.5,.74],[.66,.84]],'line');p.c(.5,.40,.055,'accent',null);
  }else{
    ring(.5,.43,.23);stroke([[.5,.20],[.5,.77]]);stroke([[.32,.82],[.5,.68],[.68,.82]],'line');
  }
}

export function semanticLandmark(kind,n,p) {
  if(kind==='object'){
    if(REVIEW_CLUSTERS.statues.includes(n)){
      p.r(.15,.80,.70,.11,'surface');
      if(n==='tribal-totem'){
        for(const [y,w] of [[.14,.38],[.36,.5],[.60,.38]]){p.r(.5-w/2,y,w,.21,'body');p.l(.5-w/3,y+.08,.5+w/3,y+.08,'trim',.06);}
        p.p([[.25,.15],[.5,.05],[.75,.15]],'trim');
      }else if(n==='knight-statue'){
        p.r(.40,.12,.20,.20,'metal');p.l(.42,.23,.58,.23,'outline',.05);
        p.p([[.31,.35],[.65,.35],[.63,.66],[.37,.66]],'body');
        p.l(.44,.65,.42,.8,'metal',.09);p.l(.57,.65,.60,.8,'metal',.09);
        p.l(.23,.18,.23,.74,'trim',.065);p.l(.14,.55,.32,.55,'metal',.07);
        p.p([[.65,.38],[.84,.40],[.80,.67],[.69,.73],[.62,.61]],'trim');
      }else if(n==='guardian-statue'){
        p.r(.38,.15,.24,.22,'body');p.p([[.19,.4],[.35,.33],[.65,.33],[.81,.4],[.74,.76],[.26,.76]],'body');
        p.p([[.30,.43],[.70,.43],[.66,.69],[.5,.78],[.34,.69]],'surface');p.l(.5,.46,.5,.69,'trim',.075);
      }else{
        // Crouched body, bat wings and horns; negative spaces separate the wings.
        p.p([[.43,.43],[.16,.19],[.06,.63],[.24,.51],[.32,.69]],'surface');
        p.p([[.57,.43],[.84,.19],[.94,.63],[.76,.51],[.68,.69]],'surface');
        p.e(.5,.64,.20,.15,'body');p.c(.5,.42,.13,'body');
        p.p([[.39,.34],[.36,.16],[.48,.31]],'trim');p.p([[.52,.31],[.64,.16],[.61,.34]],'trim');
        p.l(.38,.70,.29,.79,'body',.085);p.l(.62,.70,.71,.79,'body',.085);
      }
      return true;
    }
    if(REVIEW_CLUSTERS.columns.includes(n)){
      if(n==='sandstone-pillar'){
        p.p([[.16,.83],[.20,.25],[.32,.13],[.73,.18],[.83,.83]],'surface');
        for(const [y,x]of [[.34,.23],[.52,.20],[.71,.18]])p.l(x,y,.77,y+.035,'trim',.065);
      }else if(n==='basalt-spire'){
        p.p([[.30,.87],[.23,.31],[.40,.06],[.64,.12],[.76,.41],[.66,.87]],'outline');
        p.p([[.4,.06],[.53,.18],[.55,.83],[.35,.83]],'surface');
      }else if(n==='coral-column'){
        p.l(.5,.86,.5,.20,'body',.15);p.l(.5,.58,.20,.33,'body',.12);p.l(.5,.47,.80,.26,'body',.12);
        p.l(.2,.33,.18,.16,'body',.095);p.l(.8,.26,.85,.11,'body',.095);p.c(.51,.64,.055,'outline',null);
      }else if(n==='stone-column'){
        p.r(.32,.26,.36,.51,'body');p.r(.18,.13,.64,.16,'surface');p.r(.19,.76,.62,.13,'surface');p.l(.44,.32,.44,.7,'trim',.065);
      }else if(n==='ruined-column'){
        p.p([[.30,.78],[.30,.31],[.41,.39],[.49,.21],[.58,.36],[.7,.30],[.66,.78]],'body');
        p.r(.2,.78,.6,.10,'surface');p.p([[.76,.69],[.9,.82],[.75,.88]],'surface');p.l(.50,.37,.58,.65,'outline',.065);
      }else if(n==='magic-obelisk'){
        p.p([[.26,.85],[.38,.25],[.5,.06],[.62,.25],[.74,.85]],'body');
        p.p([[.5,.31],[.60,.48],[.5,.65],[.4,.48]],null,'emissive');p.r(.18,.85,.64,.07,'surface');
      }else if(n==='chitin-spire'){
        for(const [y,w]of [[.23,.19],[.43,.28],[.66,.35]])p.p([[.5-w,y+.15],[.5-w-.1,y-.03],[.5,y-.18],[.5+w+.1,y-.03],[.5+w,y+.15]],'membrane','vein');
      }else{
        p.l(.45,.86,.55,.17,'tissue',.19);p.l(.48,.58,.19,.34,'vein',.08);p.l(.52,.44,.83,.20,'vein',.08);p.l(.46,.72,.78,.60,'vein',.075);p.l(.49,.8,.56,.24,'bioluminescent',.045);
      }
      return true;
    }
    if(REVIEW_CLUSTERS.biotech.includes(n)){
      if(n==='synapse-node'){
        for(const [x,y,mx,my]of [[.1,.20,.34,.37],[.86,.18,.68,.38],[.13,.79,.31,.61],[.87,.74,.70,.56]]){p.l(.5,.49,mx,my,'vein',.06);p.l(mx,my,x,y,'tissue',.055);p.l(mx,my,x,y+.13,'vein',.04);}
        p.c(.5,.49,.15,'bioluminescent','vein');
      }else if(n==='hive-nest'){
        p.p([[.12,.8],[.17,.51],[.32,.28],[.65,.23],[.83,.47],[.91,.8]],'tissue');
        for(const [x,y] of [[.33,.56],[.58,.42],[.69,.65]])p.p([[x-.1,y-.07],[x,y-.13],[x+.1,y-.07],[x+.1,y+.07],[x,y+.13],[x-.1,y+.07]],'outline','membrane');
      }else if(n==='tentacle-root'){
        p.e(.5,.79,.23,.08,'tissue');
        for(const pts of [[[.48,.79],[.26,.52],[.16,.19],[.28,.12]],[[.52,.79],[.62,.54],[.86,.47],[.91,.29]],[[.5,.77],[.46,.49],[.55,.24]],[[.43,.79],[.20,.81],[.12,.65]]]){
          pts.slice(1).forEach(([x,y],i)=>p.l(...pts[i],x,y,'vein',.12-i*.025));
        }
      }else{
        p.p([[.37,.86],[.42,.35],[.58,.35],[.65,.86]],'vein');p.e(.5,.28,.34,.18,'membrane');
        p.e(.5,.33,.27,.055,'tissue');p.c(.30,.11,.04,'bioluminescent',null);p.c(.65,.08,.045,'bioluminescent',null);
      }
      return true;
    }
    if(n==='moon-gate'){
      p.r(.08,.76,.84,.15,'surface');p.e(.5,.46,.37,.37,null,'body',.12);p.e(.5,.46,.30,.30,null,'trim');
      // Paired broad arcs read as masonry while leaving the central passage open.
      p.r(.10,.44,.12,.34,'body');p.r(.78,.44,.12,.34,'body');return true;
    }
    if(n==='round-table'){
      p.l(.5,.52,.5,.83,'body',.12);p.l(.5,.79,.29,.88,'body',.065);p.l(.5,.79,.71,.88,'body',.065);
      p.e(.5,.48,.36,.26,'body');p.e(.5,.42,.36,.24,'surface');p.e(.5,.42,.27,.16,null,'trim');return true;
    }
  }
  if(kind==='wall' && REVIEW_CLUSTERS.walls.includes(n)){
    p.r(.03,.03,.94,.94,'base');
    if(n==='prism-wall'){
      p.p([[.08,.84],[.37,.10],[.58,.10],[.28,.9]],'secondary','line');p.p([[.28,.9],[.58,.1],[.88,.24],[.6,.91]],'accent','line');
      p.l(.58,.46,.93,.35,'emissive',.065);p.l(.60,.53,.94,.65,'line',.065);
    }else if(n==='polygon-wall'){
      p.p([[.07,.09],[.67,.08],[.45,.64],[.09,.84]],'secondary','line');p.p([[.67,.08],[.91,.35],[.86,.92],[.45,.64]],'accent','line');
    }else if(n==='tessellated-wall'){
      for(const y of [.08,.48])for(const x of [.08,.48]){
        p.p([[x,y],[x+.4,y],[x+.4,y+.4]],'secondary','line');p.p([[x,y],[x+.4,y+.4],[x,y+.4]],'accent','line');
      }
    }else if(n==='hex-column-wall'){
      for(const [x,y] of [[.28,.28],[.72,.28],[.50,.66]])p.p(Array.from({length:6},(_,i)=>[x+Math.cos(i*Math.PI/3)*.23,y+Math.sin(i*Math.PI/3)*.23]),'secondary','line');
    }else{
      for(const pts of [[[.05,.08],[.49,.07],[.41,.35],[.07,.53]],[[.49,.07],[.94,.06],[.93,.48],[.41,.35]],[[.07,.53],[.41,.35],[.66,.73],[.29,.95],[.06,.9]],[[.41,.35],[.93,.48],[.94,.94],[.66,.73]],[[.29,.95],[.66,.73],[.94,.94]]])p.p(pts,'secondary','line');
    }
    return true;
  }
  if(kind==='decoration' && REVIEW_CLUSTERS.liquids.includes(n)){
    if(n==='oil-stain'){
      p.e(.5,.59,.38,.16,'outline',null);p.l(.24,.57,.49,.48,'metal',.045);p.l(.50,.48,.76,.55,'secondary',.045);
    }else if(n==='acid-puddle'){
      p.e(.48,.64,.33,.19,'fluid','bioluminescent');for(const [x,y,r]of [[.28,.47,.07],[.53,.33,.10],[.72,.50,.065]])p.c(x,y,r,null,'bioluminescent');
    }else if(n==='slime-patch'){
      p.e(.50,.64,.31,.20,'tissue','vein');p.e(.28,.64,.15,.13,'membrane');p.e(.68,.58,.18,.21,'membrane');p.e(.46,.53,.11,.08,'fluid',null);
    }else if(n==='ectoplasm'){
      p.p([[.12,.83],[.28,.48],[.37,.13],[.59,.24],[.60,.55],[.88,.70],[.66,.68],[.45,.86],[.36,.66]],'fluid',null,.58);
      p.e(.47,.37,.12,.15,null,'emissive');
    }else if(n==='chemical-spill'){
      p.p([[.25,.3],[.8,.48],[.68,.77],[.17,.64]],'fluid','outline');p.r(.14,.18,.27,.19,'metal');
      p.p([[.54,.46],[.68,.67],[.4,.67]],'warning','outline');p.l(.54,.52,.54,.60,'outline',.045);
    }else if(n==='membrane-film'){
      p.p([[.17,.19],[.56,.29],[.86,.13],[.71,.64],[.83,.83],[.42,.70],[.15,.84],[.25,.46]],'membrane','vein',.56);
      p.l(.25,.46,.71,.64,'tissue',.05);p.l(.56,.29,.42,.70,'vein',.045);
    }else if(n==='tide-foam'){
      for(const [x,y,r]of [[.13,.64,.07],[.28,.49,.09],[.42,.60,.1],[.57,.44,.07],[.69,.56,.1],[.84,.37,.075],[.81,.74,.065]])p.c(x,y,r,null,'emissive');
    }else{
      p.p([[.16,.36],[.4,.42],[.75,.28],[.86,.55],[.65,.65],[.36,.58],[.12,.68]],'fluid',null);p.c(.74,.78,.07,'fluid',null);
    }
    return true;
  }
  if(kind==='decoration' && /rune|glyph|tribal-mark|knot-charm/.test(n)){
    glyph(p,n==='alien-glyph'?'alien':/tribal|knot/.test(n)?'tribal':/tech|digital|binary|code|data/.test(n)?'tech':'arcane',n==='knot-charm'?'knot':n==='floor-rune'?'floor':n==='wall-rune'?'wall':n==='floating-rune'?'floating':'rune');return true;
  }
  return false;
}

// Material response is shared by nouns of the same construction, not by state alone.
export function stateMaterial(asset) {
  const n=asset.id;
  if(/machine|server|console|reactor|generator|terminal|scanner|vending|life-support/.test(n))return 'machine';
  if(/wood|log|tree|stump|bamboo|bed$|chair|table|desk|bench|crate|barrel|cupboard|bookshelf|cart|totem/.test(n))return 'wood';
  if(/alien|biotech|organic|vegetation|wetland/.test(asset.materialFamily) || /chitin|vein|coral|hive|tentacle|spore|synapse/.test(n))return 'organic';
  if(/industrial|laboratory|cyber|space/.test(asset.materialFamily)||/metal|iron|steel/.test(n))return 'metal';
  return 'stone';
}

export function materialState(asset,commands,p,state) {
  if(!['damaged','burnt','corroded','overgrown','withered'].includes(state))return;
  const material=stateMaterial(asset);
  const index=commands.findIndex(c=>(c.fill && !['shadow','outline'].includes(c.fill)) || (!c.fill && c.stroke && c.stroke!=='outline'));
  if(index<0)return;
  const body=commands[index];
  // Actual construction deformation. Preserve landmarks and most of the base silhouette.
  if(state==='damaged'||state==='withered'||state==='corroded'){
    let d={...body};
    if(body.points){d.points=body.points.map((point,i)=>i===1?[point[0]+.09,point[1]+.08]:point);}
    else if(body.width){d.width*=material==='organic'?.78:.90;d.x+=.035;}
    else if(body.radiusX){d.radiusY*=material==='organic'?.63:.83;d.y+=.055;}
    else if(body.radius){d.radius*=.86;}
    else if(body.type==='line'){d.x2=body.x2-.08;d.y2=body.y2+.08;}
    commands[index]=Object.freeze(d);
  }
  const x=body.x ?? body.points?.[0]?.[0] ?? .35,y=body.y ?? body.points?.[0]?.[1] ?? .5;
  const ax=Math.max(.18,Math.min(.7,x+.08)),ay=Math.max(.26,Math.min(.7,y+.12));
  if(state==='overgrown'){
    // Roots and vines attach to an actual surface anchor, rather than free-floating dots.
    p.l(ax,ay,ax+.14,ay+.15,'stem',.065);p.l(ax+.14,ay+.15,ax+.10,ay+.28,'stem',.06);
    p.e(ax+.03,ay+.07,.09,.045,'leaf',null);p.e(ax+.21,ay+.16,.085,.05,'leaf',null);
    if(material==='organic')p.e(ax+.11,ay+.26,.13,.065,'membrane','vein');
    else if(material==='stone')p.e(ax+.10,ay+.22,.14,.08,'leaf',null);
    else if(material==='machine')p.c(ax+.16,ay+.13,.07,'leaf','outline');
    else if(material==='metal')p.l(ax-.05,ay+.12,ax+.16,ay+.25,'stem',.055);
    return;
  }
  if(state==='burnt'){
    if(material==='wood'){p.p([[ax,ay],[ax+.12,ay-.03],[ax+.15,ay+.24],[ax+.02,ay+.20]],'outline',null);p.l(ax+.08,ay+.04,ax+.10,ay+.19,'bark',.06);}
    else if(material==='organic'){p.p([[ax,ay],[ax+.2,ay+.06],[ax+.13,ay+.26]],'outline',null);}
    else if(material==='machine'||material==='metal'){p.e(ax+.05,ay+.07,.13,.065,'outline',null);p.l(ax,ay+.16,ax+.20,ay+.16,'metal',.05);}
    else p.p([[ax,ay],[ax+.18,ay+.03],[ax+.11,ay+.13],[ax-.02,ay+.17]],'outline',null);
    return;
  }
  if(state==='corroded'){
    if(material==='metal'||material==='machine'){p.p([[ax,ay],[ax+.17,ay+.03],[ax+.07,ay+.13],[ax+.16,ay+.22],[ax-.04,ay+.18]],'warning','outline');}
    else if(material==='organic'){p.e(ax,ay,.11,.065,'vein',null);p.e(ax+.15,ay+.13,.065,.1,'outline',null);}
    else if(material==='wood'){p.l(ax,ay,ax+.05,ay+.23,'bark',.10);p.l(ax+.15,ay,ax+.10,ay+.18,'outline',.06);}
    else{p.p([[ax,ay],[ax+.16,ay],[ax+.08,ay+.13]],'outline',null);p.c(ax+.16,ay+.20,.05,'warning',null);}
    return;
  }
  if(material==='wood'){
    p.l(ax,ay,ax+.07,ay+.22,'outline',.06);p.l(ax+.07,ay+.22,ax-.04,ay+.31,'bark',.065);
    p.p([[ax+.13,ay+.17],[ax+.22,ay+.12],[ax+.26,ay+.27]],'trim','outline');
  }else if(material==='stone'){
    p.l(ax,ay,ax+.16,ay+.10,'outline',.065);p.l(ax+.16,ay+.10,ax+.09,ay+.25,'outline',.06);p.l(ax+.16,ay+.1,ax+.29,ay+.05,'outline',.055);
  }else if(material==='metal'||material==='machine'){
    p.p([[ax,ay],[ax+.22,ay+.03],[ax+.15,ay+.20],[ax+.02,ay+.14]],'outline','metal');
    if(material==='machine'){
      // Darken existing lamps as well as opening a panel, to express lost function.
      commands.forEach((c,i)=>{if(c.fill==='emissive'||c.fill==='light')commands[i]=Object.freeze({...c,fill:'outline'});});
      p.l(ax+.12,ay+.10,ax+.18,ay+.18,'warning',.065);
    }else p.l(ax+.05,ay+.07,ax+.15,ay+.15,'trim',.06);
  }else{
    p.p([[ax,ay],[ax+.19,ay+.08],[ax+.06,ay+.23]],'vein','outline');p.l(ax+.18,ay+.12,ax+.27,ay+.28,'tissue',.085);
  }
}
