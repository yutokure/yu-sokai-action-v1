// Authored links come only from consecutive K2 geometry, never floor adjacency.
const order = (a,b) => a.y-b.y || a.x-b.x;
const key = p => `${p.x},${p.y}`;
const edgeKey = (a,b) => a<b ? `${a}:${b}` : `${b}:${a}`;
export function normalizeMMERouteGraph(features, consume = () => {}) {
  const points=new Map(), links=[];
  if(features.length>16) throw new RangeError('MME route: feature cap exceeded');
  for(const f of [...features].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)) {
    if(!f.points.length || f.points.length>65 || f.partial) throw new Error('MME route: incomplete/overlong K2 segment');
    for(let i=0;i<f.points.length;i++) {
      consume();const p=f.points[i];
      if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y))throw new Error('MME route: invalid actual cell');
      points.set(key(p),{x:p.x,y:p.y});
      if(i){const q=f.points[i-1];if(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)!==1)throw new Error('MME route: noncardinal/broken K2 segment');links.push([key(q),key(p)]);}
    }
  }
  const cells=[...points.values()].sort(order), ids=new Map(cells.map((p,i)=>[key(p),i])), unique=new Map();
  if(cells.length>1024) throw new RangeError('MME route: graph cell cap exceeded');
  for(const [p,q]of links){consume();const a=ids.get(p),b=ids.get(q);unique.set(edgeKey(a,b),a<b?[a,b]:[b,a]);}
  const edges=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),adj=cells.map(()=>[]);
  for(const [a,b]of edges){adj[a].push(b);adj[b].push(a);}adj.forEach(a=>a.sort((a,b)=>a-b));
  const junctions=adj.flatMap((a,i)=>a.length!==2?[i]:[]), parent=cells.map(()=>-1), depth=cells.map(()=>-1);
  let components=0,witness=null;
  for(let root=0;root<cells.length;root++)if(depth[root]<0){
    components++;depth[root]=0;const stack=[{v:root,next:0}];
    while(stack.length){consume();const frame=stack.at(-1),v=frame.v;if(frame.next>=adj[v].length){stack.pop();continue;}
      const n=adj[v][frame.next++];if(n===parent[v])continue;
      if(depth[n]<0){parent[n]=v;depth[n]=depth[v]+1;stack.push({v:n,next:0});}
      else if(depth[n]<depth[v]&&!witness){
        const cycle=[v];let p=v;while(p!==n){consume();p=parent[p];if(p<0)throw Error('MME route: graph traversal invariant');cycle.push(p);}
        const branches=cycle.filter(i=>adj[i].length>=3).sort((a,b)=>a-b);
        if(branches.length>=2){const s=branches[0],r=branches[1],a=cycle.indexOf(s),b=cycle.indexOf(r);
          const lo=Math.min(a,b),hi=Math.max(a,b);let one=cycle.slice(lo,hi+1),two=[...cycle.slice(hi),...cycle.slice(0,lo+1)];
          if(one[0]!==s)one.reverse();if(two[0]!==s)two.reverse();
          const paths=[one,two].sort((a,b)=>a.length-b.length||a.join(',').localeCompare(b.join(',')));
          witness={split:s,rejoin:r,paths};
        }
      }
    }
  }
  const starts=new Set(junctions),used=new Set(),segments=[];
  const trace = (start,next) => {const vertices=[start];let previous=start,current=next;used.add(edgeKey(previous,current));
    while(true){consume();vertices.push(current);if(current===start||adj[current].length!==2)break;
      const n=adj[current].find(x=>x!==previous),e=edgeKey(current,n);if(used.has(e))break;used.add(e);previous=current;current=n;}
    if(vertices[0]>vertices.at(-1))vertices.reverse();segments.push({from:vertices[0],to:vertices.at(-1),vertices});};
  for(const start of [...starts].sort((a,b)=>a-b))for(const next of adj[start])if(!used.has(edgeKey(start,next)))trace(start,next);
  for(let start=0;start<cells.length;start++)for(const next of adj[start])if(!used.has(edgeKey(start,next)))trace(start,next);
  segments.sort((a,b)=>a.from-b.from||a.to-b.to||a.vertices.join(',').localeCompare(b.vertices.join(',')));
  return {schemaVersion:'mme-authored-route-graph-v1',cells,edges,junctions,segments,components,cycleRank:edges.length-cells.length+components,witness};
}

import { assertGoalNetworkParent, chargeGoalNetworkWork } from './mme-goal-verifier.js';
import { canonicalMMESerialize } from './mme-contract.js';
import { cscStructuralTerminals } from './mme-csc.js';
import { verifyCanalFinalMap } from './mme-canal-producer.js';

function fail(code,message){const error=new Error(message);error.code=code;throw error;}
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y;
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const freeze=value=>{if(value && typeof value==='object' && !Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const stable=value=>canonicalMMESerialize(value);

function segment(a,b){
  const points=[],dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y);
  if(dx&&dy)fail('E_NETWORK_GRAPH','diagonal graph segment');
  for(let x=a.x,y=a.y;;x+=dx,y+=dy){points.push({x,y});if(x===b.x&&y===b.y)break;}
  return points;
}
function chain(points){
  const result=[];
  for(let i=0;i<points.length-1;i++){const part=segment(points[i],points[i+1]);result.push(...(i?part.slice(1):part));}
  if(new Set(result.map(key)).size!==result.length)fail('E_NETWORK_GRAPH','canonical edge path revisits a cell');
  return result;
}
function axisAt(cells,index){
  if(index<=0||index>=cells.length-1)return null;
  const before=cells[index-1],after=cells[index+1];
  if(before.x===after.x&&before.y!==after.y)return'vertical';
  if(before.y===after.y&&before.x!==after.x)return'horizontal';
  return'multi-arm';
}
function physicalCrossings(networks){
  const crossings=[];
  for(let li=0;li<networks.length;li++)for(let ri=li+1;ri<networks.length;ri++){
    const left=networks[li],right=networks[ri];
    for(const le of left.edges)for(const re of right.edges){
      const rightAt=new Map(re.cells.map((p,i)=>[key(p),i]));
      for(let i=1;i<le.cells.length-1;i++){
        const cell=le.cells[i],j=rightAt.get(key(cell));
        if(j===undefined)continue;
        if(j===0||j===re.cells.length-1)fail('E_NETWORK_CROSSING','edge intersects another network terminal');
        const la=axisAt(le.cells,i),ra=axisAt(re.cells,j);
        if(la===ra)continue;
        if(la==='multi-arm'&&ra==='multi-arm')fail('E_NETWORK_CROSSING','two bent edges overlap without a supported crossing owner');
        if(left.family===right.family)fail('E_NETWORK_CROSSING','same-family junction needs an explicit supported owner');
        const walkable=le.collisionRole==='walkable'?left:re.collisionRole==='walkable'?right:null;
        if(!walkable)fail('E_NETWORK_CROSSING','separated crossing has no walkable owner');
        crossings.push({kind:'separated-crossing',geometry:la==='multi-arm'||ra==='multi-arm'?'bent-through':'transverse',cell:{...cell},
          leftNetwork:left.id,leftFamily:left.family,leftEdge:le.id,leftIncidence:la,rightNetwork:right.id,rightFamily:right.family,
          rightEdge:re.id,rightIncidence:ra,walkableOwner:walkable.id,utilityAdjacency:false});
      }
    }
  }
  crossings.sort((a,b)=>a.cell.y-b.cell.y||a.cell.x-b.cell.x||a.leftNetwork.localeCompare(b.leftNetwork)||a.leftEdge.localeCompare(b.leftEdge));
  if(crossings.length>8)fail('E_NETWORK_CROSSING','physical crossing cap exceeded');
  return crossings;
}

function createCanonicalGraph({bounds,base,entry,stairs,split,join,networks}){
  if(!Array.isArray(networks)||!networks.length||!split||!join)fail('E_NETWORK_GRAPH','this Stage adapter requires its authored refuge graph');
  const families=new Set(networks.map(spec=>spec?.family));
  if(families.has('canal')) {
    if(networks.length!==2||families.size!==2||!families.has('road'))fail('E_NETWORK_FAMILY','the bounded canal Consumer requires one road and one canal network');
  } else if(networks.length!==2||!families.has('road')||!families.has('data')) {
    fail('E_NETWORK_GRAPH','the existing refuge adapter requires its road/data graph');
  }
  const paths={
    road:chain([entry,split,{x:base.x+2,y:base.y+3},{x:base.x+8,y:base.y+3},join,{x:base.x+10,y:base.y+7},{x:base.x+14,y:base.y+7},stairs]),
    data:chain([entry,split,{x:base.x+2,y:base.y+3},{x:base.x+2,y:base.y+2},{x:base.x+5,y:base.y+2},
      {x:base.x+5,y:base.y+11},{x:base.x+8,y:base.y+11},join,{x:base.x+10,y:base.y+7},{x:base.x+14,y:base.y+7},stairs])
  };
  const out=[];
  for(const spec of [...networks].sort((a,b)=>a.id.localeCompare(b.id))){
    if(!['road','data','canal'].includes(spec.family))fail('E_NETWORK_FAMILY','this Stage adapter does not implement this network family');
    if(!Array.isArray(spec.nodes)||!Array.isArray(spec.edges)||!spec.nodes.length||!spec.edges.length||spec.nodes.length>16||spec.edges.length>24)fail('E_NETWORK_GRAPH','signed network adapter needs bounded terminals and edges');
    const terminalSet=new Set(spec.nodes.map(node=>node.terminal));
    const canal=spec.family==='canal';
    if(!canal&&(spec.nodes.length!==2||spec.edges.length!==1||terminalSet.size!==2||!terminalSet.has('entry')||!terminalSet.has('destination')))
      fail('E_NETWORK_TERMINAL','road/data network needs one entry and one destination terminal');
    const terminals={entry, destination:stairs};
    const nodes=spec.nodes.map(node=>{
      const cell=canal
        ? node.anchor?.coordinateFrame==='goal-bounds-local-v1'
          ? {x:base.x+node.anchor.x,y:base.y+node.anchor.y} : null
        : terminals[node.terminal];
      if(!cell)fail(canal?'E_NETWORK_GEOMETRY':'E_NETWORK_TERMINAL',canal?'canal node lacks an authenticated bank anchor':'unknown authored terminal');
      const direction=spec.family==='data'?(node.terminal==='entry'?'out':'in'):'both';
      return{id:node.id,terminal:node.terminal,family:spec.family,cell:{...cell},port:{family:spec.family,direction}};
    });
    const edges=spec.edges.map(edge=>{
      const from=spec.nodes.find(node=>node.id===edge.from),to=spec.nodes.find(node=>node.id===edge.to);
      if(canal) {
        if(edge.direction!=='both'||edge.collisionRole!=='water-nonwalkable-with-bank'||edge.coordinateFrame!=='goal-bounds-local-v1'
          ||!Array.isArray(edge.routePoints))fail('E_NETWORK_GEOMETRY','canal edge lacks a bounded physical water route');
      } else {
        if(from?.terminal!=='entry'||to?.terminal!=='destination')fail('E_NETWORK_TERMINAL','edge endpoints must preserve entry-to-destination ownership');
        if((spec.family==='road'&&(edge.direction!=='both'||edge.collisionRole!=='walkable'))
          ||(spec.family==='data'&&(edge.direction!=='a-to-b'||edge.collisionRole!=='nonblocking-connection')))
          fail('E_NETWORK_FAMILY','edge direction or collision ownership does not match its network family');
      }
      const cells=canal
        ? chain(edge.routePoints.map(p=>({x:base.x+p.x,y:base.y+p.y})))
        : paths[spec.family].map(p=>({...p}));
      const fromNode=nodes.find(node=>node.id===edge.from),toNode=nodes.find(node=>node.id===edge.to);
      if(!fromNode||!toNode||!same(cells[0],fromNode.cell)||!same(cells.at(-1),toNode.cell))fail('E_NETWORK_TERMINAL','edge path endpoints differ from their authored terminals');
      return{id:edge.id,from:edge.from,to:edge.to,direction:edge.direction,collisionRole:edge.collisionRole,cells};
    });
    out.push({id:spec.id,family:spec.family,nodes,edges});
  }
  const road=out.find(row=>row.family==='road'),data=out.find(row=>row.family==='data'),canal=out.find(row=>row.family==='canal');
  if(!road||(!canal&&!data))fail('E_NETWORK_FAMILY','canonical refuge graph requires road/data or road/canal');
  const graph={schemaVersion:'mme-typed-network-final-v1',bounds:{...bounds},networks:out,crossings:[],adjacencies:[]};
  graph.crossings=physicalCrossings(out);
  return graph;
}

// Data ports follow the authored edge direction; road ports are bidirectional.
// For the 11.4 refuge graph this is entry=out / destination=in, unchanged.
function portDirection(spec,nodeId){
  if(spec.family!=='data')return'both';
  const from=spec.edges.some(edge=>edge.from===nodeId),to=spec.edges.some(edge=>edge.to===nodeId);
  return from&&to?'both':from?'out':'in';
}
const isCSCGraph=(networks,structural)=>Boolean(structural)&&networks.every(spec=>spec.nodes.every(node=>structural.ports.has(node.terminal)));

// MEX-11.6: road/data edges between CSC door ports follow the exact corridor
// witness (threshold -> approach -> corridor -> approach -> threshold). The
// graph never creates or repaints a path; it reuses the claimed corridor.
function createStructuralGraph({bounds,structural,networks}){
  const local=p=>({x:p.x-bounds.x,y:p.y-bounds.y}),out=[];
  for(const spec of [...networks].sort((a,b)=>a.id.localeCompare(b.id))){
    if(!['road','data'].includes(spec.family))fail('E_NETWORK_FAMILY','CSC terminal graph supports road and data only');
    const nodes=spec.nodes.map(node=>{
      const port=structural.ports.get(node.terminal);
      if(!port)fail('E_NETWORK_TERMINAL','unknown CSC door terminal');
      return{id:node.id,terminal:node.terminal,family:spec.family,cell:local(port.cell),port:{family:spec.family,direction:portDirection(spec,node.id)}};
    });
    const edges=spec.edges.map(edge=>{
      const from=spec.nodes.find(node=>node.id===edge.from),to=spec.nodes.find(node=>node.id===edge.to);
      if((spec.family==='road'&&(edge.direction!=='both'||edge.collisionRole!=='walkable'))
        ||(spec.family==='data'&&(edge.direction!=='a-to-b'||edge.collisionRole!=='nonblocking-connection')))
        fail('E_NETWORK_FAMILY','edge direction or collision ownership does not match its network family');
      const corridor=structural.corridors.find(c=>(c.fromDoor===from.terminal&&c.toDoor===to.terminal)||(c.fromDoor===to.terminal&&c.toDoor===from.terminal));
      if(!corridor)fail('E_NETWORK_TERMINAL','CSC terminals are not joined by a declared corridor');
      const path=corridor.fromDoor===from.terminal?corridor.path:[...corridor.path].reverse();
      const cells=[structural.ports.get(from.terminal).cell,...path,structural.ports.get(to.terminal).cell].map(local);
      return{id:edge.id,from:edge.from,to:edge.to,direction:edge.direction,collisionRole:edge.collisionRole,cells};
    });
    out.push({id:spec.id,family:spec.family,nodes,edges});
  }
  const graph={schemaVersion:'mme-typed-network-final-v1',bounds:{...bounds},networks:out,crossings:[],adjacencies:[]};
  graph.crossings=physicalCrossings(out);
  return graph;
}

// Select the canonical graph while the actual refuge producer still owns its
// candidate. Crossings are derived from all road/data edge incidences.
export function selectTypedNetwork({fragment,candidate,networks,structural=null}){
  if(Array.isArray(networks)&&isCSCGraph(networks,structural)){
    if(!candidate)fail('E_NETWORK_GRAPH','typed networks need an authenticated objective budget parent');
    return freeze(createStructuralGraph({bounds:fragment.bounds,structural,networks}));
  }
  if(!candidate||candidate.kind!=='refuge'||!Array.isArray(networks))fail('E_NETWORK_GRAPH','typed networks need the actual refuge producer');
  const {x:ox,y:oy}=fragment.bounds,b=candidate.bounds,local=p=>({x:p.x-ox,y:p.y-oy});
  const target=local(candidate.target),stairs={x:target.x,y:target.y-1};
  return freeze(createCanonicalGraph({bounds:fragment.bounds,base:{x:b.x-ox,y:b.y-oy},entry:local(candidate.entry),stairs,
    split:local(candidate.split),join:local(candidate.rejoin),networks}));
}

function expectedFromGoal(fragmentBounds,goalCertificate,declarations){
  const {x:ox,y:oy}=fragmentBounds,b=goalCertificate.bounds;
  return createCanonicalGraph({bounds:fragmentBounds,base:{x:b.x-ox,y:b.y-oy},entry:goalCertificate.spawn,stairs:goalCertificate.stairs,
    split:{x:goalCertificate.split.x-ox,y:goalCertificate.split.y-oy},
    join:{x:goalCertificate.rejoin.x-ox,y:goalCertificate.rejoin.y-oy},networks:declarations});
}

function validateDeclaredCrossings(declarations,expected,{goalCertificate,fragmentBounds}){
  const actualPairs=new Set(expected.map(c=>[c.leftNetwork,c.leftEdge,c.rightNetwork,c.rightEdge].join('/')));
  const canalGeometry=declarations.some(network=>network.family==='canal'&&network.edges.some(edge=>edge.coordinateFrame==='goal-bounds-local-v1'));
  const declaredCanalCrossings=[];
  let count=0;
  for(const network of declarations)for(const crossing of network.crossings||[]){
    count++;
    const key=[network.id,crossing.edgeId,crossing.otherNetworkId,crossing.otherEdgeId].join('/');
    const reverse=[crossing.otherNetworkId,crossing.otherEdgeId,network.id,crossing.edgeId].join('/');
    if(!actualPairs.has(key)&&!actualPairs.has(reverse))fail('E_NETWORK_CROSSING','authored crossing declaration has no physical intersection');
    const rows=expected.filter(row=>(row.leftNetwork===network.id&&row.leftEdge===crossing.edgeId&&row.rightNetwork===crossing.otherNetworkId&&row.rightEdge===crossing.otherEdgeId)
      ||(row.rightNetwork===network.id&&row.rightEdge===crossing.edgeId&&row.leftNetwork===crossing.otherNetworkId&&row.leftEdge===crossing.otherEdgeId));
    if(!rows.length||rows.some(row=>row.kind!==crossing.kind||row.walkableOwner!==crossing.walkableOwner||row.utilityAdjacency!==crossing.utilityAdjacency))
      fail('E_NETWORK_CROSSING','authored crossing semantics differ from the physical crossing');
    if(network.family==='canal'&&canalGeometry){
      const offset={x:goalCertificate.bounds.x-fragmentBounds.x,y:goalCertificate.bounds.y-fragmentBounds.y};
      const authored={x:offset.x+crossing.cell.x,y:offset.y+crossing.cell.y};
      if(rows.length!==1||!same(rows[0].cell,authored))fail('E_NETWORK_CROSSING','authored canal bridge cell differs from its exact physical intersection');
      declaredCanalCrossings.push(`${network.id}/${crossing.edgeId}/${crossing.otherNetworkId}/${crossing.otherEdgeId}/${authored.x},${authored.y}`);
    }
  }
  if(count>8)fail('E_NETWORK_CROSSING','authored crossing declaration cap exceeded');
  if(canalGeometry){
    const actualCanalCrossings=expected.filter(row=>row.leftFamily==='canal'||row.rightFamily==='canal')
      .map(row=>`${row.leftFamily==='canal'?row.leftNetwork:row.rightNetwork}/${row.leftFamily==='canal'?row.leftEdge:row.rightEdge}/${row.leftFamily==='canal'?row.rightNetwork:row.leftNetwork}/${row.leftFamily==='canal'?row.rightEdge:row.leftEdge}/${row.cell.x},${row.cell.y}`);
    if(actualCanalCrossings.length!==declaredCanalCrossings.length
      ||actualCanalCrossings.some(key=>!declaredCanalCrossings.includes(key)))
      fail('E_NETWORK_CROSSING','physical canal crossings must each have one exact authored bridge declaration');
  }
}

// The Runtime verifier reconstructs the canonical producer graph, checks all
// ports/terminals/edge endpoints, and matches the declared crossing set to
// every actual transverse physical crossing. Unknown families fail closed.
export function verifyTypedNetwork({fragment,graph,declarations,goalCertificate,structuralCertificate=null,producerReceipt=null}){
  if(!graph||graph.schemaVersion!=='mme-typed-network-final-v1'||!Array.isArray(graph.networks))fail('E_NETWORK_GRAPH','typed graph missing');
  assertGoalNetworkParent(goalCertificate,fragment);
  // CSC door terminals resolve only through the post-write CSC certificate of
  // this exact final map; the corridor witnesses come from that certificate.
  const structural=structuralCertificate?cscStructuralTerminals(structuralCertificate,fragment):null;
  const cscGraph=Array.isArray(declarations)&&isCSCGraph(declarations,structural);
  const localPort=terminal=>{const port=structural?.ports.get(terminal);return port?{x:port.cell.x-fragment.bounds.x,y:port.cell.y-fragment.bounds.y}:null;};
  const {width,height}=fragment.bounds,area=width*height;
  if(area>4096||!graph.bounds||graph.bounds.x!==fragment.bounds.x||graph.bounds.y!==fragment.bounds.y||graph.bounds.width!==width||graph.bounds.height!==height)
    fail('E_NETWORK_GRAPH','network map bounds mismatch');
  if(!Array.isArray(declarations)||!declarations.length||declarations.length>16||graph.networks.length!==declarations.length)fail('E_NETWORK_GRAPH','graph/declaration mismatch');
  if(!Array.isArray(graph.crossings)||graph.crossings.length>8||!Array.isArray(graph.adjacencies)||graph.adjacencies.length>24*24)fail('E_NETWORK_GRAPH','typed graph bounds exceeded');
  let nodeCount=0,edgeCount=0,visits=0;const unique=new Set(),seenNetworkIds=new Set();
  for(const spec of declarations){
    if(!spec||typeof spec.id!=='string'||!Array.isArray(spec.nodes)||!Array.isArray(spec.edges)||!Array.isArray(spec.crossings)
      ||spec.nodes.length>16||spec.edges.length>24)fail('E_NETWORK_GRAPH','declaration bounds exceeded');
    if(seenNetworkIds.has(spec.id))fail('E_NETWORK_GRAPH','duplicate network declaration');seenNetworkIds.add(spec.id);
    const network=graph.networks.find(row=>row?.id===spec.id);visits+=graph.networks.length;
    if(!network||network.family!==spec.family)fail('E_NETWORK_FAMILY','network family differs from authored binding');
    if(!['road','data','canal'].includes(spec.family))fail('E_NETWORK_FAMILY','this Runtime adapter supports road, data and bounded canal geometry');
    if(!Array.isArray(network.nodes)||!Array.isArray(network.edges))fail('E_NETWORK_GRAPH','network records missing');
    nodeCount+=network.nodes.length;edgeCount+=network.edges.length;
    if(network.nodes.length>16||network.edges.length>24||network.edges.length!==spec.edges.length)fail('E_NETWORK_GRAPH','graph has extra or missing records');
    const nodeIds=new Set();
    for(const nodeSpec of spec.nodes){
      visits+=network.nodes.length;
      if(nodeIds.has(nodeSpec.id))fail('E_NETWORK_GRAPH','duplicate authored terminal');nodeIds.add(nodeSpec.id);
      const node=network.nodes.find(row=>row?.id===nodeSpec.id);
      if(!node||node.terminal!==nodeSpec.terminal)fail('E_NETWORK_TERMINAL','authored terminal is absent');
      const expectedCell=cscGraph?localPort(node.terminal):spec.family==='canal'
        ? {x:goalCertificate.bounds.x-fragment.bounds.x+nodeSpec.anchor.x,y:goalCertificate.bounds.y-fragment.bounds.y+nodeSpec.anchor.y}
        : node.terminal==='entry'?goalCertificate.spawn:node.terminal==='destination'?goalCertificate.stairs:null;
      if(!expectedCell||!same(node.cell,expectedCell))fail('E_NETWORK_TERMINAL','terminal does not bind to actual objective Region');
      const direction=portDirection(spec,nodeSpec.id);
      if(node.family!==network.family||node.port?.family!==network.family||node.port.direction!==direction)fail('E_NETWORK_PORT','terminal family/direction is wrong');
    }
    if(network.nodes.length!==spec.nodes.length)fail('E_NETWORK_GRAPH','graph has extra terminal records');
    const edgeIds=new Set();
    for(const edgeSpec of spec.edges){
      visits+=network.edges.length+network.nodes.length*2;
      if(edgeIds.has(edgeSpec.id))fail('E_NETWORK_GRAPH','duplicate authored edge');edgeIds.add(edgeSpec.id);
      const edge=network.edges.find(row=>row?.id===edgeSpec.id),from=network.nodes.find(node=>node.id===edgeSpec.from),to=network.nodes.find(node=>node.id===edgeSpec.to);
      if(!from||!to)fail('E_NETWORK_TERMINAL','edge terminal missing');
      if(!edge||edge.from!==edgeSpec.from||edge.to!==edgeSpec.to||edge.direction!==edgeSpec.direction||edge.collisionRole!==edgeSpec.collisionRole)
        fail('E_NETWORK_GRAPH','edge identity or direction changed');
      const fromDirection=from.port.direction,toDirection=to.port.direction;
      if(edge.direction==='a-to-b'&&(!['out','both'].includes(fromDirection)||!['in','both'].includes(toDirection)))fail('E_NETWORK_PORT','directed edge disagrees with terminal ports');
      if(edge.direction==='both'&&(fromDirection!=='both'||toDirection!=='both'))fail('E_NETWORK_PORT','bidirectional edge disagrees with terminal ports');
      if(!Array.isArray(edge.cells)||!edge.cells.length||edge.cells.length>256||!same(edge.cells[0],from.cell)||!same(edge.cells.at(-1),to.cell))
        fail('E_NETWORK_CONTINUITY','edge is detached from its ports');
      for(let i=0;i<edge.cells.length;i++){
        const p=edge.cells[i];visits++;
        if(!Number.isSafeInteger(p?.x)||!Number.isSafeInteger(p?.y)||p.x<0||p.y<0||p.x>=width||p.y>=height)fail('E_NETWORK_CONTINUITY','edge cell outside map');
        const at=p.y*width+p.x;
        if((spec.family!=='canal'&&(!fragment.floorMask[at]||fragment.wallMask[at]||fragment.objectCollisionMask[at]))
          ||(i&&dist(p,edge.cells[i-1])!==1))fail('E_NETWORK_CONTINUITY','walkable edge disconnected on final collision');
        unique.add(key(p));
      }
    }
  }
  if(nodeCount>16||edgeCount>24||unique.size>2048)fail('E_NETWORK_GRAPH','typed graph bounds exceeded');
  const expected=cscGraph?createStructuralGraph({bounds:fragment.bounds,structural,networks:declarations}):expectedFromGoal(fragment.bounds,goalCertificate,declarations);
  validateDeclaredCrossings(declarations,expected.crossings,{goalCertificate,fragmentBounds:fragment.bounds});
  if(graph.crossings.length!==expected.crossings.length||stable(graph.crossings)!==stable(expected.crossings))fail('E_NETWORK_CROSSING','Producer crossing declarations differ from the exact Runtime intersections');
  if(graph.adjacencies.length!==0)fail('E_NETWORK_CROSSING','typed network crossings cannot create undeclared utility adjacency');
  if(stable(graph.networks)!==stable(expected.networks))fail('E_NETWORK_GRAPH','Runtime edges differ from the canonical Producer graph');
  const canalCertificate=declarations.some(spec=>spec.family==='canal')
    ? verifyCanalFinalMap(fragment,{graph,declarations,goalCertificate,producerReceipt}) : null;
  const metered=chargeGoalNetworkWork(goalCertificate,visits+nodeCount+edgeCount+graph.crossings.length,unique.size*32,graph);
  return Object.freeze({schemaVersion:'mme-network-final-certificate-v2',status:'POSTWRITE_VERIFIED',finalMapSHA:goalCertificate.finalMapSHA,
    descriptorSha256:goalCertificate.descriptorSha256,graphSHA:metered.graphSHA,nodeCount,edgeCount,crossingCount:graph.crossings.length,
    uniqueCells:unique.size,budgets:metered.budgets,...(canalCertificate?{canalCertificate}:{})});
}
