// W05's production interpretation of the existing semantic mycelial material.
// Neighbour connections come from the actual floor cells. The shared Core
// asset, its old look in other Worlds, collision and fungal certificates stay
// intact. Absolute edge hashes make strands join across tile/chunk boundaries.
export function drawNaturalMycelium(c,{x,y,left,top,size,seed,connects}) {
 const hash=(a,b)=>{let n=Math.imul(a+137,374761393)^Math.imul(b+271,668265263)^seed;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;};
 const u=.35+hash(x,y)*.3,v=.35+hash(y,x)*.3;
 c.save();c.translate(left,top);c.scale(size,size);
 c.fillStyle='#495341';c.fillRect(0,0,1.01,1.01);
 c.fillStyle='rgba(160,171,119,.10)';c.beginPath();c.ellipse(u,v,.39,.27,hash(x+9,y)*2,0,Math.PI*2);c.fill();
 const edges=[{dx:0,dy:-1,x:.3+hash(x,y)*.4,y:0},{dx:1,dy:0,x:1,y:.3+hash(x+1,y)*.4},
  {dx:0,dy:1,x:.3+hash(x,y+1)*.4,y:1},{dx:-1,dy:0,x:0,y:.3+hash(x,y)*.4}];
 c.lineCap='round';
 for(const e of edges){if(!connects(x+e.dx,y+e.dy))continue;
  c.strokeStyle='#c3c7a0';c.lineWidth=.025;c.beginPath();c.moveTo(u,v);
  c.bezierCurveTo(u+e.dx*.18+.07,v+e.dy*.12-.06,e.x-e.dx*.16,e.y-e.dy*.14,e.x,e.y);c.stroke();
  c.strokeStyle='rgba(189,192,141,.7)';c.lineWidth=.012;c.beginPath();c.moveTo(u*.7+e.x*.3,v*.7+e.y*.3);
  c.quadraticCurveTo(u-.13,v+.12,u+e.dy*.24,v-e.dx*.22);c.stroke();
 }
 c.restore();
}
