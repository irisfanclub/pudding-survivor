'use strict';
(function(root){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),R=13;
 const WARP={fadeStart:.9,swap:1.55,end:2.35};
 function arenaFor(view){
  const w=Math.ceil(Math.max(960,2*view.w)),h=Math.ceil(Math.max(960,2*view.h)),border=78;
  const r=Math.round(clamp(Math.min(w,h)*.052,45,78));
  return {w,h,border,rocks:[[.24,.27],[.76,.27],[.24,.73],[.76,.73]].map(([x,y],i)=>({x:w*x,y:h*y,r:r*(i%2?.92:1),variant:i}))};
 }
 function blocked(arena,x,y,r=R){
  const b=arena.border+r;
  return x<b||y<b||x>arena.w-b||y>arena.h-b||arena.rocks.some(a=>Math.hypot(x-a.x,y-a.y)<a.r+r);
 }
 function moveArena(g,arena,dt,dx,dy){
  const mag=Math.hypot(dx,dy),ox=g.x,oy=g.y;
  if(mag>.08){
   g.face=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
   const f=210*(g.escapeUntil>g.time?2:g.spinUntil>g.time?1.3:1)*g.progress.factor('speed')*dt/Math.max(1,mag),mx=dx*f,my=dy*f,n=Math.max(1,Math.ceil(Math.hypot(mx,my)/6));
   for(let i=0;i<n;i++){const x=g.x+mx/n,y=g.y+my/n;if(!blocked(arena,x,g.y))g.x=x;if(!blocked(arena,g.x,y))g.y=y}
  }
  g.moving=Math.hypot(g.x-ox,g.y-oy)>.02;g.walk=g.moving?g.walk+dt:0;
 }
 function clearCombat(f){
  f.escapeTrail=null;f.ivTargets=[];f.bloodFx=[];
  if(f.friends){f.friends=[];f.friendFx=[]}
  for(const k of ['enemies','shots','hits','bursts','hazards','hostile','floors','delayed','damagePopups','killTimes','audit'])f[k]=[];
  f.event=null;f.eventAt=Infinity;f.ultimateBurst=null;f.remote=0;f.guard=0;f.next=Infinity;f.cool=Infinity;f.timers={};
 }
 class StageFlow{
  constructor(){this.phase='battle';this.stage=1;this.portal=null;this.arena=null;this.elapsed=0;this.clearAge=0;this.armed=true}
  clear(g,f,world){
   if(this.phase!=='battle'||!f.clear||!f.hp)return false;
   const p=f.bossDefeat||g;this.portal={x:clamp(p.x,36,world.w-36),y:clamp(p.y,42,world.h-32)};
   this.phase='collect';this.clearAge=0;this.armed=true;
   g.beginAreaCollection?.(); // Close the area before any automatic collection.
   clearCombat(f);return true
  }
  distance(g){return this.portal?Math.hypot(g.x-this.portal.x,g.y-this.portal.y):Infinity}
  recovery(dt,g){this.clearAge+=dt;if(this.distance(g)>65)this.armed=true;return this.distance(g)<42}
  begin(g){if(this.phase!=='collect'||g.areaCollection||g.progress?.choices.length)return false;this.phase='warp';this.elapsed=0;g.moving=false;g.walk=0;g.puddings=[];g.effects=[];return true}
  advance(dt){if(this.phase!=='warp')return {swap:false,done:false,opacity:0};const prev=this.elapsed;this.elapsed+=dt;
   const swap=prev<WARP.swap&&this.elapsed>=WARP.swap,done=this.elapsed>=WARP.end;
   const opacity=this.elapsed<WARP.fadeStart?0:this.elapsed<WARP.swap?clamp((this.elapsed-WARP.fadeStart)/(WARP.swap-WARP.fadeStart),0,1):clamp(1-(this.elapsed-WARP.swap)/(WARP.end-WARP.swap),0,1);
   return {swap,done,opacity}
  }
  arrive(g,oldFight,view,makeFight){
   this.arena=arenaFor(view);this.stage=2;g.openPuddingArea?.();g.x=this.arena.w/2;g.y=this.arena.h/2;g.face='down';g.moving=false;g.walk=0;g.puddings=[];g.effects=[];
   const f=makeFight();f.stats=oldFight.stats;f.energy=oldFight.energy;f.ultimateReadyAt=oldFight.ultimateReadyAt;f.bossChargeAt=oldFight.bossChargeAt;f.maxHp=oldFight.maxHp;f.hp=f.maxHp;
   return f
  }
  finishIntro(){this.phase='arena';this.elapsed=0}
  finish(){this.phase='intro';this.portal=null;this.elapsed=0}
 }
 const api={StageFlow,arenaFor,blocked,moveArena,clearCombat,WARP};if(typeof module!=='undefined')module.exports=api;else root.SurvivorStageFlow=api;
})(globalThis);
