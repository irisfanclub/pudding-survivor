'use strict';
(function(root){
 const projectileVisuals=new Map();
 function registerProjectile(id,handler){if(projectileVisuals.has(id)||typeof handler.create!=='function'||typeof handler.update!=='function')throw Error('Invalid projectile visual '+id);projectileVisuals.set(id,handler)}
 // Fixed endpoints, stepped branching discharge. Never consume simulation RNG.
 function discharge(f,x,y,dx,dy,phase,seed,alpha,thin){
  const len=Math.hypot(dx,dy);if(len<1)return;
  const nx=-dy/len,ny=dx/len,amp=Math.min(len*.105,thin?5:10);
  const jitter=i=>Math.sin(seed*13.23+phase*4.13+i*17.77);
  const X=[x],Y=[y];
  for(let i=1;i<8;i++){
   const t=i/8+.055*jitter(i*3+7),bend=amp*((i%2?1:-1)*.36+.86*jitter(i*2.37));
   X.push(x+dx*t+nx*bend);Y.push(y+dy*t+ny*bend)
  }
  X.push(x+dx);Y.push(y+dy);
  function trace(w,c,a){
   f.lineStyle(w,c,alpha*a).beginPath().moveTo(x,y);
   for(let i=1;i<=8;i++)f.lineTo(X[i],Y[i]);
   f.strokePath()
  }
  if(!thin)trace(12,0x354aff,.24);
  trace(thin?4:6,0x139fff,.83);
  trace(thin?1.6:2.6,0xeaffff,1);
  if(!thin&&len>28)for(const i of [2,5]){
   const s=(i===2?1:-1)*amp*(1.55+.5*jitter(i+12));
   const a=X[i]+dx*.06+nx*s,b=Y[i]+dy*.06+ny*s;
   f.lineStyle(1.6,0xa6faff,alpha*.94).beginPath().moveTo(X[i],Y[i])
    .lineTo(a,b).lineTo(a+dx*.07,b+dy*.07).lineTo(a+dx*.14+nx*s*.7,b+dy*.14+ny*s*.7).strokePath()
  }
 }
 registerProjectile('lightning',{create:s=>s.add.graphics().setDepth(3000),update:(v,p,s)=>{
  const thin=p.child||p.cast.ultimate,span=Math.min(thin?61:94,p.travel-(p.arcStart||0));
  const x=s.projectX(p.x,p.y),y=s.projectY(p.y,p.x)-37;
  const tx=p.x-Math.cos(p.angle)*span,ty=p.y-Math.sin(p.angle)*span;
  const a=s.projectX(tx,ty)-x,b=s.projectY(ty,tx)-37-y;
  v.clear().setPosition(x,y);
  discharge(v,a,b,-a,-b,Math.floor(p.age*24),p.cast.id+p.angle,1,thin)
 }});
 registerProjectile('spell',{create:scene=>scene.add.image(0,0,'spell').setOrigin(52/96,.5).setDepth(3000),update:(v,p,scene)=>v.setDisplaySize(96*(p.cast?.ultimate?1.0:p.charged?1.7:1.2),60*(p.cast?.ultimate?1.0:p.charged?1.7:1.2)).setAlpha(p.cast?.ultimate?Math.min(.9,.27+(p.travel||0)/100*.63):1).setPosition(scene.projectX(p.x,p.y),scene.projectY(p.y,p.x)-37).setRotation(scene.projectAngle(p.dy||0,p.dx||0))});
 registerProjectile('blade',{create:scene=>{const trail=scene.add.graphics(),blade=scene.add.image(0,0,'core-blade-projectile').setDisplaySize(35,35);const group=scene.add.container(0,0,[trail,blade]).setDepth(3000);group.trail=trail;group.blade=blade;return group},update:(v,p,scene)=>{
  v.setPosition(scene.projectX(p.x,p.y),scene.projectY(p.y,p.x)-37).setRotation(scene.projectAngle(p.dy,p.dx));v.blade.setRotation(p.age*19);const f=v.trail.clear(),ult=p.cast.ultimate;
  f.fillStyle(0x9e48f6,.19).fillEllipse(-14,0,ult?55:39,23);f.lineStyle(ult?5:3,0xd78aff,.65).lineBetween(-23,0,-7,0);f.lineStyle(2,0xffe8ff,.8).lineBetween(-17,-3,0,-3)
 }});
 registerProjectile('orb-ultimate',{create:scene=>scene.add.graphics().setDepth(3000),update:(v,p,scene)=>{
  const r=p.cast.c.orbRadius,k=r/16;v.clear().setPosition(scene.projectX(p.x,p.y),scene.projectY(p.y,p.x)-36).setRotation(scene.projectAngle(p.dy,p.dx));
  v.fillStyle(0x8d43ed,.24).fillEllipse(-20*k,0,65*k,26*k);v.lineStyle(5*k,0xc676ff,.55).lineBetween(-32*k,0,-9*k,0);v.fillStyle(0x9a4add,.3).fillCircle(0,0,22*k);v.fillStyle(0x6432a3,1).fillCircle(0,0,r);v.fillStyle(0xc894ff,1).fillCircle(-2*k,-3*k,12*k);v.fillStyle(0xffedff,1).fillCircle(-6*k,-7*k,4*k);v.lineStyle(2*k,0x392257,1).strokeCircle(0,0,r)
 }});
 registerProjectile('punch-wave',{create:scene=>scene.add.graphics().setDepth(3000),update:(v,p,scene)=>{
  const a=p.angle+scene.projectionAngle(),r=p.distance,half=p.cast.c.cone,opacity=Math.min(1,(.24-p.age)/.04);
  v.clear().setPosition(scene.projectX(p.x,p.y),scene.projectY(p.y,p.x)-35).setScale(1,scene.projectionTilt());
  const arc=(radius,width,color,alpha)=>{v.lineStyle(width,color,alpha*opacity).beginPath();for(let i=0;i<=24;i++){const k=a-half+2*half*i/24,x=Math.cos(k)*radius,y=Math.sin(k)*radius;i?v.lineTo(x,y):v.moveTo(x,y)}v.strokePath()};
  arc(r,13,0xf8a834,.32);arc(r,7,0xf5b750,.92);arc(r,3,0xfff5cb,1);arc(Math.max(0,r-15),3,0xffc76b,.62);for(let i=0;i<7;i++){const k=a-half+2*half*i/6;v.lineStyle(2,0xffedba,opacity*.75).lineBetween(Math.cos(k)*Math.max(0,r-24),Math.sin(k)*Math.max(0,r-24),Math.cos(k)*r,Math.sin(k)*r)}
 }});
 function syncCombat(fight,syncObjects){
  this.orbFx??=this.add.graphics().setDepth(3000);const orbit=this.orbFx.clear();
  if(!fight.clear&&fight.hp&&fight.orbField){const p=fight.orbField,x=this.projectX(p.x,p.y),y=this.projectY(p.y,p.x),r=p.radius,ry=r*this.projectionTilt();orbit.fillStyle(0xa15bee,.075).fillEllipse(x,y,r*2,ry*2);orbit.lineStyle(1.5,0xc994ff,.32).strokeEllipse(x,y,r*2,ry*2)}
  if(!fight.clear&&fight.hp)for(const p of fight.orbPoints||[]){const x=this.projectX(p.x,p.y),y=this.projectY(p.y,p.x)-36,r=p.radius??16,k=r/16;if(Math.hypot(p.x-p.startX,p.y-p.startY)>1)orbit.lineStyle(2*r,0xbd8aff,.36).lineBetween(this.projectX(p.startX,p.startY),this.projectY(p.startY,p.startX)-36,x,y);orbit.fillStyle(0x9a4add,.25).fillCircle(x,y,22*k);orbit.fillStyle(0x6432a3,1).fillCircle(x,y,r);orbit.fillStyle(0xc894ff,1).fillCircle(x-2*k,y-3*k,12*k);orbit.fillStyle(0xffedff,1).fillCircle(x-6*k,y-7*k,4*k);orbit.lineStyle(2*k,0x392257,1).strokeCircle(x,y,r)}

  syncObjects(this.shotViews,fight.shots,p=>projectileVisuals.get(p.visual||'spell').create(this,p),(v,p)=>projectileVisuals.get(p.visual||'spell').update(v,p,this));
  syncObjects(this.hitViews,fight.hits,()=>this.add.graphics().setDepth(2997),(v,h)=>{
   v.clear().setPosition(this.projectX(h.x,h.y),this.projectY(h.y,h.x)-36).setAlpha(Math.max(0,1-h.t*4));
   const r=9+h.t*75;v.fillStyle(0xfff2b9,.9).lineStyle(2,0x56314f,1).beginPath();
   for(let i=0;i<12;i++){const a=i*Math.PI/6,rr=r*(i%2?.26:1);i?v.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):v.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}v.closePath().fillPath().strokePath();
   v.lineStyle(2,0xfff0dc,1);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;v.lineBetween(Math.cos(a)*(r+3),Math.sin(a)*(r+3),Math.cos(a)*(r+11),Math.sin(a)*(r+11))}

  });
  syncObjects(this.burstViews,fight.bursts,h=>{
   const fx=this.add.graphics()
   const label=this.add.text(0,0,h.visualOnly?'':String(Math.round(h.damage)),{fontFamily:'system-ui',fontSize:h.dead?'26px':h.damage>=50?'28px':'19px',fontStyle:'bold',color:h.friend?'#ffdf00':h.dead?'#ffe479':h.splash?'#ecc1ff':'#ffffff',stroke:'#301539',strokeThickness:4,resolution:Number(document.getElementById('game')?.dataset.renderScale)||1}).setOrigin(.5,1)
   const group=this.add.container(this.projectX(h.x,h.y),this.projectY(h.y,h.x)-(h.nova?0:35),[fx,label]).setDepth(2999)
   group.fx=fx;group.label=label;return group
  },(v,h)=>{
   const t=h.t/.55,f=v.fx.clear().setScale(1,this.projectionTilt()),fade=Math.max(0,1-t)
   v.label.setPosition(Math.sin(h.x)*13,-(h.knight?66:48)-42*t).setScale(1+.36*Math.sin(Math.min(1,t*4)*Math.PI)).setAlpha(Math.min(1,fade*3))
   if(h.kind==='bladeSlash'&&t<.35){const a=h.angle+this.projectionAngle(),opacity=1-t/.35;f.lineStyle(5,0xa655ed,.75*opacity).lineBetween(-Math.cos(a+.9)*21,-Math.sin(a+.9)*21,Math.cos(a+.9)*21,Math.sin(a+.9)*21);f.lineStyle(2,0xffe9ff,opacity).lineBetween(-Math.cos(a+.9)*26,-Math.sin(a+.9)*26,Math.cos(a+.9)*26,Math.sin(a+.9)*26)}
   if(h.kind==='orbImpact'&&t<.4){const opacity=1-t/.4,r=12+32*t/.4;f.fillStyle(0x9955f5,.25*opacity).fillCircle(0,0,r);f.lineStyle(3,0xe8bdff,opacity).strokeCircle(0,0,r);for(let i=0;i<6;i++){const k=i*Math.PI/3;f.fillStyle(0xf0c5ff,opacity).fillCircle(Math.cos(k)*r,Math.sin(k)*r,2)}}
   if(h.kind==='lightning'&&h.t<.18){
    const dx=this.projectX(h.endX,h.endY)-this.projectX(h.x,h.y);
    const dy=this.projectY(h.endY,h.endX)-this.projectY(h.y,h.x);
    f.setScale(1);
    discharge(f,0,0,dx,dy,Math.floor(h.t*27),h.x+h.y,1-h.t/.18,false)
   }
   if(h.kind==='chain'&&t<.5){const a=this.projectionAngle(),x=h.endX-h.x,y=h.endY-h.y,dx=x*Math.cos(a)-y*Math.sin(a),dy=x*Math.sin(a)+y*Math.cos(a);f.lineStyle(6,0x3179df,fade).beginPath().moveTo(0,0).lineTo(dx*.33-dy*.12,dy*.33+dx*.12).lineTo(dx*.66+dy*.12,dy*.66-dx*.12).lineTo(dx,dy).strokePath();f.lineStyle(2,0xe4ffff,fade).beginPath().moveTo(0,0).lineTo(dx*.33-dy*.12,dy*.33+dx*.12).lineTo(dx*.66+dy*.12,dy*.66-dx*.12).lineTo(dx,dy).strokePath()}
   if(h.kind==='punch'&&t<.45){const a=h.angle+this.projectionAngle(),r=h.reach,half=h.cone??Math.PI/3,opacity=1-t/.45;f.fillStyle(0xffe4a6,.30*opacity).lineStyle(3,0xf5b750,opacity).beginPath().moveTo(0,0);for(let i=0;i<=16;i++){const k=a-half+2*half*i/16;f.lineTo(Math.cos(k)*r,Math.sin(k)*r)}f.closePath().fillPath().strokePath();for(let i=0;i<7;i++){const k=a-half+2*half*i/6;f.lineStyle(3,0xffefd0,opacity).lineBetween(Math.cos(k)*r*.45,Math.sin(k)*r*.45,Math.cos(k)*r*.95,Math.sin(k)*r*.95)}}
   if(h.nova&&t<.65){
    const r=(h.novaRadius??100)*(1-(1-t/.65)**3),ice=h.kind==='ice',ult=h.kind==='ultimate',danger=h.kind==='danger',outer=ice?0x48bdee:ult?0x8c43fb:danger?0xea2e47:0xff7c22,inner=ice?0xcaf8ff:ult?0xf0a1ff:0xffdf54,opacity=(1-t/.65);
    // Inked expanding impact ring; the center is translucent to preserve enemy readability.
    f.fillStyle(outer,.13*opacity).fillCircle(0,0,r);
    f.lineStyle(4,0x442744,opacity).strokeCircle(0,0,r);f.lineStyle(3,inner,opacity).strokeCircle(0,0,r*.94);
    if(ice){for(let i=0;i<10;i++){const a=i*.628+h.x,rr=r*(.46+i%3*.18),x=Math.cos(a)*rr,y=Math.sin(a)*rr,w=7+4*opacity;f.fillStyle(i%2?0xbeefff:0x72c8f0,opacity).lineStyle(2,0x3a698d,opacity).beginPath().moveTo(x-w,y+3).lineTo(x-2,y-w*1.8).lineTo(x+w,y-3).lineTo(x+3,y+w).closePath().fillPath().strokePath();f.lineStyle(1,0xf9ffff,opacity).lineBetween(x-2,y-w*1.8,x+3,y+w)}}
    else{const count=ult?16:12;for(let i=0;i<count;i++){const a=i*Math.PI*2/count,rr=r*(.62+(i%3)*.10),x=Math.cos(a)*rr,y=Math.sin(a)*rr,w=Math.max(3,r*.085);f.fillStyle(outer,.75*opacity).lineStyle(2,0x4c2c43,opacity).beginPath().moveTo(x-Math.sin(a)*w,y+Math.cos(a)*w).lineTo(x+Math.cos(a)*w*2.5,y+Math.sin(a)*w*2.5).lineTo(x+Math.sin(a)*w,y-Math.cos(a)*w).lineTo(x-Math.cos(a)*w,y-Math.sin(a)*w).closePath().fillPath().strokePath();f.fillStyle(inner,opacity).fillTriangle(x-3,y+2,x+4,y-3,x,y-7)}}
    if(ult){f.lineStyle(2,0xfcc6ff,opacity).strokeCircle(0,0,r*.72);for(let i=0;i<8;i++){const a=i*Math.PI/4;f.lineStyle(3,0xe3a0ff,opacity).lineBetween(Math.cos(a)*r*.4,Math.sin(a)*r*.4,Math.cos(a)*r*.84,Math.sin(a)*r*.84)}}
    else if(!ice&&t<.22){f.fillStyle(inner,.65*opacity).fillCircle(0,0,r*.19)}

   }
   if(h.dead)for(let i=0;i<14;i++){
    const a=i*2.4+h.x,r=(24+i*3)*(1-fade**3)
    const x=Math.cos(a)*r,y=Math.sin(a)*r-22*t;f.fillStyle([0xffde86,0xc056ff,0xffefff][i%3],fade).fillTriangle(x-4,y+2,x+8,y-2,x,y-8)
   }
  })
 }
 root.SurvivorCombatView={syncCombat,registerProjectile};
})(globalThis);
