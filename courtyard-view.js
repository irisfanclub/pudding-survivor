'use strict';
(function(root){
 // Orthographic 3/4 projection: rotate the ground plane, then tilt it.
 // The original x/y world remains authoritative for simulation and collisions.
 const A=Math.PI/4,C=Math.cos(A),S=Math.sin(A),T=.58;
 const project=(x,y)=>({x:C*x-S*y,y:T*(S*x+C*y)});
 const inverse=(x,y)=>({x:C*x+S*y/T,y:-S*x+C*y/T});
 function input(x,y){const n=Math.min(1,Math.hypot(x,y));if(!n)return {x:0,y:0};const p=inverse(x,y),m=Math.hypot(p.x,p.y);return {x:p.x/m*n,y:p.y/m*n}}
 const bounds=(w,h)=>{const p=[project(0,0),project(w,0),project(w,h),project(0,h)],xs=p.map(q=>q.x),ys=p.map(q=>q.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}};
 function viewport(cx,cy,w,h){const l=cx-w/2,r=cx+w/2,t=cy-h/2,b=cy+h/2;
  const visible=(x,y,pad=0)=>{const p=project(x,y);return p.x>=l-pad&&p.x<=r+pad&&p.y>=t-pad&&p.y<=b+pad};
  const edgeDistance=(x,y,dx,dy)=>{const p=project(x,y),d=project(dx,dy);return Math.max(0,Math.min(Math.abs(d.x)<1e-9?Infinity:((d.x>0?r:l)-p.x)/d.x,Math.abs(d.y)<1e-9?Infinity:((d.y>0?b:t)-p.y)/d.y))};
  const corners=[inverse(l,t),inverse(r,t),inverse(r,b),inverse(l,b)],xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),visible,edgeDistance};
 }
 const hash=(i,j)=>{let n=Math.imul(i+129,73856093)^Math.imul(j+237,19349663);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 // Original courtyard texture is kept; hand-drawn stone paths create readable
 // diagonal vanishing axes and a solid courtyard floor, with no collision changes.
 function paths(ctx,world,cx,cy,w,h){
  const unit=84,half=126,midX=world.w/2,midY=world.h/2;
  const inPath=(x,y)=>Math.abs(x-midX)<half||Math.abs(y-midY)<half;
  const colors=['#bba38d','#c4ad94','#c1a58e','#ccb59b','#b29a84','#c5ac93'];
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.translate(-cx,-cy);
  // Clear lanes have no visual or physical obstruction.
  ctx.fillStyle='#8d7963';ctx.fillRect(midX-half,24,half*2,world.h-48);ctx.fillRect(24,midY-half,world.w-48,half*2);
  for(let j=Math.floor((cy-midY)/unit)-1;j<=Math.ceil((cy+h-midY)/unit)+1;j++)for(let i=Math.floor((cx-midX)/unit)-1;i<=Math.ceil((cx+w-midX)/unit)+1;i++){
   const x=midX+i*unit-42,y=midY+j*unit-42;if(!inPath(x+42,y+42)||x<16||y<16||x+unit>world.w-16||y+unit>world.h-16)continue;
   const n=hash(i,j),bevel=3+n*6,xx=x+2,yy=y+2,z=unit-4;
   const line=(points,fill,stroke)=>{ctx.beginPath();points.forEach(([a,b],k)=>k?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke()}};
   line([[xx+bevel,yy],[xx+z-bevel,yy],[xx+z,yy+bevel],[xx+z,yy+z-bevel],[xx+z-bevel,yy+z],[xx+bevel,yy+z],[xx,yy+z-bevel],[xx,yy+bevel]],colors[Math.floor(n*colors.length)],'#796755');
   ctx.strokeStyle='#e0cdb0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(xx+2,yy+bevel+1);ctx.lineTo(xx+bevel+1,yy+2);ctx.lineTo(xx+z-bevel-1,yy+2);ctx.stroke();
   ctx.strokeStyle='#8b7460';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(xx+z-2,yy+bevel);ctx.lineTo(xx+z-2,yy+z-bevel);ctx.lineTo(xx+z-bevel,yy+z-2);ctx.lineTo(xx+bevel,yy+z-2);ctx.stroke();
   if(n>.64){ctx.strokeStyle='#99836d';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x+12,y+35);ctx.lineTo(x+25,y+40);ctx.lineTo(x+30,y+52);ctx.stroke()}
  }
  ctx.restore();
 }
 const api={A,C,S,T,project,inverse,input,bounds,viewport,paths,hash};if(typeof module!=='undefined')module.exports=api;else root.SurvivorCourtyardView=api;
})(globalThis);
