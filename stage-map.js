'use strict';
(function(root){
 const hash=(x,y)=>{let n=Math.imul(x+139,374761393)^Math.imul(y+227,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 function path(ctx,pts,fill,stroke,width=1){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
 function tile(ctx,a,x0,y0,w,h){
  const b=a.border,step=104,palette=['#303036','#39383e','#28282e','#343138','#3e393b','#29272c'];
  ctx.save();ctx.translate(-x0,-y0);ctx.fillStyle='#aa3023';ctx.fillRect(x0,y0,w,h);
  // Slow-looking layered lava flows, baked once; no per-frame textures.
  for(let y=Math.floor(y0/34)*34-40;y<y0+h+40;y+=34)for(let x=Math.floor(x0/105)*105-105;x<x0+w+105;x+=105){
   const n=hash(x,y);ctx.beginPath();ctx.moveTo(x,y+5*n);ctx.bezierCurveTo(x+25,y-12,x+61,y+24,x+105,y+4);ctx.strokeStyle=n>.53?'#f67b2d':'#d94a22';ctx.lineWidth=n>.8?7:3;ctx.stroke();
   if(n>.72){ctx.fillStyle='#ffbe4c';ctx.beginPath();ctx.ellipse(x+35,y+6,8,3,-.2,0,Math.PI*2);ctx.fill()}
  }
  ctx.fillStyle='#201f25';ctx.fillRect(b,b,a.w-2*b,a.h-2*b);
  ctx.save();ctx.beginPath();ctx.rect(b,b,a.w-2*b,a.h-2*b);ctx.clip();
  const point=(i,j)=>[i*step+(hash(i,j)-.5)*34,j*step+(hash(j,i)-.5)*34];
  for(let j=Math.floor(y0/step)-1;j<=Math.ceil((y0+h)/step)+1;j++)for(let i=Math.floor(x0/step)-1;i<=Math.ceil((x0+w)/step)+1;i++){
   const p=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],r=hash(i+2,j+8);
   path(ctx,p,palette[Math.floor(r*palette.length)%palette.length],'#18171c',3);
   const q=p.map(([x,y])=>[x*.94+(i+.5)*step*.06,y*.94+(j+.5)*step*.06]);path(ctx,q,null,'#464149',1);ctx.beginPath();ctx.moveTo(...q[0]);ctx.lineTo(...q[1]);ctx.strokeStyle='#514951';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.moveTo(...q[3]);ctx.lineTo(...q[2]);ctx.strokeStyle='#211e25';ctx.lineWidth=4;ctx.stroke();
   // Only some shared joints glow, distinguishing harmless thin cracks from the lava rim.
   if(r>.57){const edge=r>.82?[p[1],p[2]]:[p[0],p[1]],m=[(edge[0][0]+edge[1][0])/2+5,(edge[0][1]+edge[1][1])/2-7];ctx.beginPath();ctx.moveTo(...edge[0]);ctx.lineTo(...m);ctx.lineTo(...edge[1]);ctx.lineJoin='round';ctx.strokeStyle='#683121';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#e66a2c';ctx.lineWidth=2.5;ctx.stroke();if(r>.85){ctx.strokeStyle='#ffb449';ctx.lineWidth=1;ctx.stroke()}}
   for(let k=0;k<3;k++){const fx=(i+.12+hash(i+k,j+5)*.73)*step,fy=(j+.12+hash(i-3,j+k)*.72)*step;ctx.fillStyle=k===0?'#4e484b':'#242326';ctx.fillRect(fx,fy,2+3*r,1+2*r)}
  }
  ctx.restore();
  // The visibly thick rim matches the non-walkable lava boundary.
  ctx.strokeStyle='#1e181e';ctx.lineWidth=11;ctx.strokeRect(b,b,a.w-2*b,a.h-2*b);
  ctx.strokeStyle='#ed7330';ctx.lineWidth=3;ctx.strokeRect(b-6,b-6,a.w-2*b+12,a.h-2*b+12);
  ctx.strokeStyle='#554344';ctx.lineWidth=4;ctx.strokeRect(b+5,b+5,a.w-2*b-10,a.h-2*b-10);
  ctx.restore();
 }
 function rock(scene,r){
  // Local rock footprint corresponds to the circular obstacle in simulation.
  // Upper vertices have additional true vertical height, not a squashed sprite.
  const iso=scene.projectionTilt(),p=scene.projectPoint(r.x,r.y),g=scene.add.graphics().setPosition(p.x,p.y).setDepth(p.y+r.r*iso*.28),s=r.r;
  const flat=(x,y,h=0)=>{const q=scene.projectPoint(x*s,y*s);return [q.x,q.y-h*s]};
  const base=[flat(-.94,-.25),flat(-.6,-.78),flat(.19,-.93),flat(.88,-.36),flat(.98,.29),flat(.55,.80),flat(-.57,.84),flat(-.99,.27)];
  const crown=[flat(-.68,-.23,.67),flat(-.35,-.55,.93),flat(.28,-.56,1.04),flat(.62,-.22,.68),flat(.47,.28,.55),flat(-.28,.36,.47)];
  const poly=(pts,fill,stroke=0x1c1920,width=2)=>{g.fillStyle(fill,1).lineStyle(width,stroke,1).beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath().fillPath().strokePath()};
  g.fillStyle(0x100b12,.38).fillEllipse(s*.24,s*.15,s*2.22,s*2.05*iso).fillStyle(0x120d15,.5).fillEllipse(0,0,s*1.95,s*1.83*iso);
  poly([base[0],base[1],base[2],base[3],base[4],base[5],base[6],base[7]],0x312b34);
  poly([crown[0],base[0],base[7],base[6],crown[5]],0x45404a);
  poly([crown[5],base[6],base[5],crown[4]],0x3a343e);
  poly([crown[4],base[5],base[4],base[3],crown[3]],0x28242c);
  poly([crown[0],crown[1],crown[2],crown[3],crown[4],crown[5]],0x5c555e);
  poly([crown[0],crown[1],crown[2],flat(-.02,-.02,.62),crown[5]],0x6b626b);
  poly([crown[2],crown[3],crown[4],flat(-.02,-.02,.62)],0x45414a);
  g.lineStyle(2,0x8b7777,.85).lineBetween(...crown[0],...crown[1]).lineBetween(...crown[1],...crown[2]);
  const a=flat(-.32,.24,.38),b=flat(-.15,.57,.21),c=flat(-.22,.72,.05);
  g.lineStyle(3,0x21191d,1).lineBetween(...a,...b).lineBetween(...b,...c);
  g.lineStyle(1.2,0xc56c47,.85).lineBetween(...b,...c);
  return g;
 }
 const api={tile,rock};if(typeof module!=='undefined')module.exports=api;else root.SurvivorStageMap=api;
})(globalThis);
