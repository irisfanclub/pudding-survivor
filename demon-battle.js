'use strict';
(function(root){
 const {BattleV13,ATTACK}=typeof module!=='undefined'?require('./battle-v13'):root.SurvivorBattleV13;
 const {blocked,moveArena}=typeof module!=='undefined'?require('./stage-flow'):root.SurvivorStageFlow;
 const PICKUP_RADIUS=typeof module!=='undefined'?require('./game').PICKUP:PICKUP;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const face=a=>Math.abs(Math.cos(a))>Math.abs(Math.sin(a))?(Math.cos(a)<0?2:3):(Math.sin(a)<0?1:0);
 const CFG=Object.freeze({hp:8320,armor:.8,speed:165,summonHp:910,summonCap:8,lavaRadius:82,lavaLife:14,slowDuration:5,slowFactor:.65,roar:1.5,intro:4.2,death:4.5});
 const PATTERNS=[['demonFire','demonSweep','demonDive','demonFire','demonDash','demonDive'],['demonFire','demonDive','magma','demonFire','demonDash','demonSummon','demonFire','demonDive']];
 const spec={
  demonSweep:{life:.72,radius:175,half:1.05,damage:31},
  demonFire:{life:.62,radius:360,half:.70,damage:23},
  demonDive:{life:.87,radius:130,damage:37},
  demonDash:{life:.68,length:450,width:55,damage:37},
  magma:{life:.8,radius:CFG.lavaRadius,damage:12},
  demonSummon:{life:1,radius:135},
 };
 class DemonBattle extends BattleV13{
  constructor(arena){super();this.arena=arena;this.horde=null;this.eventAt=Infinity;this.next=Infinity;this.bossReached=true;this.magma=[];this.slowUntil=0;this.stats.demonActions={};this.stats.demonPhases=0;this.started=false}
  start(g){if(this.started)return;this.started=true;this.cool=0;this.stats.demonActions={};this.stats.demonPhases=0;
   const x=clamp(g.x+130,this.arena.border+50,this.arena.w-this.arena.border-50),y=clamp(g.y+120,this.arena.border+50,this.arena.h-this.arena.border-50);
   this.enemies.push({x,y,archdemon:true,boss:true,knight:true,type:'knight',phase:1,hp:CFG.hp,max:CFG.hp,speed:CFG.speed,contact:17,face:2,age:0,flash:0,actionAt:g.time+.65,recoverUntil:0,actionIndex:0,motion:'idle'});this.signal('boss')
  }
  adjustDamage(g,e,v){if(!e.archdemon)return v;if(e.phase===1)return Math.min(v,e.hp-e.max/2);return Math.max(1,Math.round(v*CFG.armor))}
  hurt(g,e,...args){if(e.archdemon&&e.roarUntil>g.time)return null;const hit=super.hurt(g,e,...args);if(e.archdemon){e.kx=e.ky=0;if(hit?.dead)this.defeatedDemon={x:e.x,y:e.y,phase:e.phase,face:e.face,lift:e.diveLift||0};}if(e.archdemon&&e.hp&&e.phase===1&&e.hp<=e.max/2){e.phase=2;e.roarUntil=g.time+CFG.roar;e.actionAt=e.roarUntil+.45;e.actionIndex=0;e.telegraph=null;e.demonDash=null;e.dive=null;e.fireVolley=null;e.diveLift=0;e.motion='idle';e.sweepStart=undefined;e.kx=e.ky=0;e.frozenUntil=0;this.hazards=this.hazards.filter(h=>h.owner!==e);this.stats.demonPhases++;this.signal('boss')}return hit}
  bounds(x,y,pad=45){const b=this.arena.border+pad;return {x:clamp(x,b,this.arena.w-b),y:clamp(y,b,this.arena.h-b)}}
  attack(g,e,type){
   const a=angle(e,g),s=spec[type],p=type==='demonDive'?this.bounds(g.x,g.y,22):e;
   const h={...s,type,x:p.x,y:p.y,angle:a,t:0,owner:e};if(e.phase===2){h.life*=.82;if(type==='demonFire')h.half=.84;if(h.damage)h.damage=Math.round(h.damage*1.12)}
   if(h.damage)h.damage*=.85;
   if(type==='demonDash'){const target=this.bounds(e.x+Math.cos(a)*s.length,e.y+Math.sin(a)*s.length);h.length=dist(e,target);h.angle=angle(e,target);if(h.length<50){e.actionAt=g.time+.4;return}}
   if(type==='magma'){const spots=[];for(let i=0;i<4;i++){const a=i*Math.PI*2/4+g.time*.17,r=i===0?0:145;spots.push(this.bounds(g.x+Math.cos(a)*r,g.y+Math.sin(a)*r,CFG.lavaRadius+5))}h.spots=spots;h.x=spots[0].x;h.y=spots[0].y}
   e.telegraph=h;e.motion=type==='demonSweep'?'sweep':'idle';if(type==='demonSweep')e.sweepStart=g.time;
   this.hazards.push(h)
  }
  resolve(g,e,h){
   const {type,angle:a}=h;this.stats.demonActions[type]=(this.stats.demonActions[type]||0)+1;this.signal('bossShake');if(type!=='demonFire'&&type!=='demonDive')this.signal(type);
   const blast=(x,y,r)=>this.bursts.push({x,y,t:0,nova:true,novaRadius:r,kind:'danger',visualOnly:true});
   if(type==='demonSweep'){const err=Math.abs(Math.atan2(Math.sin(angle(h,g)-a),Math.cos(angle(h,g)-a)));if(dist(h,g)<h.radius+ATTACK.playerRadius&&(err<h.half||dist(h,g)<ATTACK.playerRadius))this.harm(g,h.damage,'demonSweep',e);e.sweepEnd=g.time+.4;h.done=false;h.impactUntil=g.time+.18}
   if(type==='demonFire'){e.fireVolley={next:g.time,remaining:3,index:0,base:a,damage:h.damage};this.fireWave(g,e)}
   if(type==='demonDive'){e.dive={x:e.x,y:e.y,tx:h.x,ty:h.y,t:0,duration:.32,radius:h.radius,damage:h.damage};h.done=false;h.t=h.life;h.life+=.32;h.landing=true;e.telegraph=null}
   if(type==='demonDash')e.demonDash={a,length:h.length,left:h.length,speed:e.phase===2?950:840,width:h.width,damage:h.damage,hit:false};
   if(type==='magma')for(const p of h.spots){if(this.magma.length>=9)this.magma.shift();this.magma.push({...p,radius:CFG.lavaRadius,until:g.time+CFG.lavaLife,next:0,damage:h.damage})}
   if(type==='demonSummon'){for(let i=0;i<3;i++){if(this.enemies.filter(z=>z.demonMinion&&z.hp).length>=CFG.summonCap)break;for(let k=0;k<12;k++){const a=i*2.094+k*.52+g.time*.1,p=this.bounds(e.x+Math.cos(a)*170,e.y+Math.sin(a)*170,18);if(dist(p,g)<115||blocked(this.arena,p.x,p.y,18)||this.enemies.some(z=>dist(z,p)<42))continue;this.enemies.push({...p,demonMinion:true,type:'swordsman',knight:false,role:'elite',hp:CFG.summonHp,max:CFG.summonHp,speed:118,contact:13,face:0,age:0,flash:0,lane:0,born:g.time});blast(p.x,p.y,36);break}}}
   e.actionAt=g.time+(e.phase===2?.70:.95);e.recoverUntil=g.time+.18
  }
  fireWave(g,e){const v=e.fireVolley;if(!v||g.time+1e-8<v.next)return;this.signal('demonFire');const phase=e.phase===2,n=phase?7:5,a=v.base+(v.index-1)*.19;for(let i=0;i<n;i++)this.bullet(e.x,e.y,a+(i-(n-1)/2)*(phase?.21:.25),phase?365:325,v.damage,e);v.index++;v.remaining--;v.next=g.time+(phase?.17:.22);if(!v.remaining)e.fireVolley=null}
  specialMove(g,e,dt,d){
   if(!e.archdemon)return super.specialMove(g,e,dt,d);
   e.kx=e.ky=0;
   if(e.roarUntil>g.time){e.motion='idle';return true}
   if(e.fireVolley){this.fireWave(g,e);return true}
   if(e.dive){const m=e.dive;m.t+=dt;const t=Math.min(1,m.t/m.duration);e.x=m.x+(m.tx-m.x)*t;e.y=m.y+(m.ty-m.y)*t;e.diveLift=Math.sin(t*Math.PI)*80;e.motion='fly';if(t===1){this.signal('demonDive');e.dive=null;e.diveLift=0;this.hazards=this.hazards.filter(h=>!h.landing);this.bursts.push({x:e.x,y:e.y,t:0,visualOnly:true,nova:true,novaRadius:m.radius,kind:'danger'});if(dist(e,g)<m.radius+ATTACK.playerRadius)this.harm(g,m.damage,'demonDive',e)}return true}
   if(e.demonDash){const m=e.demonDash,n=Math.min(m.speed*dt,m.left),x=e.x,y=e.y,p=this.bounds(x+Math.cos(m.a)*n,y+Math.sin(m.a)*n);Object.assign(e,p);m.left-=n;e.motion='fly';if(!m.hit&&this.segment(g,x,y,e.x,e.y)<m.width+ATTACK.playerRadius){this.harm(g,m.damage,'demonDash',e);m.hit=true}if(m.left<=.01||dist({x,y},e)<.001)e.demonDash=null;return true}
   if(e.telegraph){const h=e.telegraph;h.t+=dt;if(h.t>=h.life){e.telegraph=null;h.done=true;this.resolve(g,e,h)}return true}
   if(e.sweepEnd>g.time){e.motion='sweep';return true}
   const a=angle(e,g);e.face=face(a);
   if(g.time>=e.actionAt){const pattern=PATTERNS[e.phase-1];this.attack(g,e,pattern[e.actionIndex++%pattern.length]);return true}
   if(d>155&&g.time>=e.recoverUntil){const n=Math.min(d-155,e.speed*dt);Object.assign(e,this.bounds(e.x+Math.cos(a)*n,e.y+Math.sin(a)*n));e.motion='fly'}else e.motion='idle';return true
  }
  moveHostile(g,p,dt){if(p.kind!=='fireball')return super.moveHostile(g,p,dt);const x=p.x,y=p.y,previousAge=p.age;p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;return !this.hitHostile(g,p,x,y,previousAge)&&p.age<4&&p.x>0&&p.x<this.arena.w&&p.y>0&&p.y<this.arena.h}
  stepPlayer(g,dt,dx,dy){
   g.time+=dt;const slow=this.slowUntil>g.time?CFG.slowFactor:1;const mag=Math.max(1,Math.hypot(dx,dy));moveArena(g,this.arena,dt,dx*slow/mag,dy*slow/mag);
   let n=0;const r=PICKUP_RADIUS*g.progress.factor('pickup');for(const p of [...g.puddings])if(dist(p,g)<r&&g.collectRemote(p))n++;
   for(const e of g.effects)e.t+=dt;g.effects=g.effects.filter(e=>e.t<.72);return n
  }
  tick(g,v,dt){if(!this.hp||this.clear||g.progress.choices.length)return;this.start(g);
   this.magma=this.magma.filter(p=>g.time<p.until);this.hazards=this.hazards.filter(h=>!h.impactUntil||g.time<h.impactUntil);
   for(const p of this.magma)if(dist(p,g)<p.radius+ATTACK.playerRadius){this.slowUntil=g.time+CFG.slowDuration;if(g.time>=p.next&&this.harm(g,p.damage,'magma',{boss:true}))p.next=g.time+.85}
   if(!this.hp)return;
   super.tick(g,v,dt);
   for(const e of this.enemies)if(!e.archdemon){const p=this.bounds(e.x,e.y,15);Object.assign(e,p)}
   for(const p of g.puddings){const z=this.bounds(p.x,p.y,15);Object.assign(p,z);if(blocked(this.arena,p.x,p.y,3)){for(let i=0;i<16;i++){const a=i*Math.PI/8,pt=this.bounds(p.x+Math.cos(a)*90,p.y+Math.sin(a)*90,15);if(!blocked(this.arena,pt.x,pt.y,3)){Object.assign(p,pt);break}}}}
   if(this.clear){this.magma=[];this.hazards=[];this.hostile=[]}
  }
 }
 const api={DemonBattle,CFG,PATTERNS,spec};if(typeof module!=='undefined')module.exports=api;else root.SurvivorDemonBattle=api
})(globalThis);
