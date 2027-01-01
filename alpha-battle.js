'use strict';
(function(root){
 const Base=typeof module!=='undefined'?require('./battle'):Battle;
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const T=typeof module!=='undefined'?require('./trial'):root.SurvivorTrial;
 const E=typeof module!=='undefined'?require('./enemies'):root.SurvivorEnemies;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Ground-space hurtbox for bosses; contact damage remains independent.
 const DRAGON_HIT_RADIUS=120,dragonRadius=e=>e.dragon?DRAGON_HIT_RADIUS:0;
 const bossRadius=e=>e.archdemon?85:dragonRadius(e);
 const edgeDistance=(p,e)=>Math.max(0,dist(p,e)-bossRadius(e));
 const bodyRadius=(e,fallback=10)=>bossRadius(e)||fallback;
 const coneHit=(p,e,a,cone)=>{const d=dist(p,e),r=bossRadius(e);return r&&d<=r||Math.abs(Math.atan2(Math.sin(ang(p,e)-a),Math.cos(ang(p,e)-a)))<=cone+(r?Math.asin(Math.min(1,r/d)):0)+1e-9};
 const punchHits=(p,e,a,range,cone)=>{
  if(!e.hp||e.dragon&&e.airborne)return false;
  const d=dist(p,e),r=bossRadius(e),delta=Math.abs(Math.atan2(Math.sin(ang(p,e)-a),Math.cos(ang(p,e)-a)));
  if(!r)return d<=range+bodyRadius(e,0)&&delta<=cone+1e-9;
  if(delta<=cone)return d<=range+r;
  const edge=delta-cone,k=clamp(d*Math.cos(edge),0,range);
  return Math.hypot(d*Math.sin(edge),d*Math.cos(edge)-k)<=r;
 };
 const near=(list,p,r,pred=()=>true)=>list.filter(e=>e.hp&&edgeDistance(p,e)<=r&&pred(e)).sort((a,b)=>edgeDistance(p,a)-edgeDistance(p,b));
 const LIMITS=Object.freeze({shots:128,castShots:6,hits:14,perEnemy:4,blasts:2,floors:12,maxLife:3});
 const TRIAL_LIMITS=Object.freeze({...LIMITS,shots:192,castShots:16,hits:36,perEnemy:6,blasts:2});
 class AlphaBattle extends Base{
  limits(g,cast){const trial=g.progress.catalog.data.trial,c=cast?.c;const limits=cast?.ultimate?{...TRIAL_LIMITS,castShots:24,hits:60}:trial?TRIAL_LIMITS:LIMITS;return trial&&c?.split&&c.echo?{...limits,perEnemy:8}:limits}
  constructor(){super({catalog:A.catalog});this.casts=0;this.cool=0;this.delayed=[];this.floors=[];this.stats={kills:0,direct:0,area:0,casts:0,projectiles:0,chain:0,split:0,returns:0,blasts:0,pierces:0,pickups:0,peakShots:0};this.audit=[];this.still=0;this.running=0;this.pickCount=0;this.snackCount=0;this.killCount=0;this.timers={};this.hungryUntil=-1;this.bossReached=false;this.clear=false;this.abandoned=false}
  config(g){const ids=[...g.progress.build.selected];const c=g.progress.catalog.data.trial?T.compile(ids,g.progress.gearRanks):A.compile(ids),skill=g.progress.build.skill('magicBolt');c.base=skill.damage*g.progress.factor('damage');c.range=skill.range*g.progress.factor('range');c.speed=skill.projectileSpeed*c.speedMul;c.radius=skill.impactRadius*c.radiusMul*(c.bladeSize||1);c.all=c.allMul;c.directFactor=c.directMul;if(c.weapon==='iv')c.range=200*g.progress.factor('range');
   if(g.batUntil>g.time){
    // Faster rotation can skip contacts at 60 Hz. Preserve the trajectory and scale each hit.
    if(c.weapon==='orb')c.base*=1.5;
    else{c.base*=1.25;c.interval/=1.2}
   }
   if(c.weapon==='orb'){const rate=Math.max(.001,g.progress.factor('rate'));c.orbitSpeed*=rate;c.orbCooldown/=rate;c.baseOrbitRadius=c.orbitRadius;c.orbitRadius*=g.progress.factor('range')}if(c.still)c.directFactor*=this.still>=.8?1.4:.8;if(c.running)c.directFactor*=this.running>=1?1.25:.8;return c}
  hurt(g,e,damage,ox,oy,splash=false,ctx={}){
   const actual=this.adjustDamage?this.adjustDamage(g,e,Math.max(1,Math.round(damage))):Math.max(1,Math.round(damage));if(!Number.isFinite(damage)||damage<=0||!e.hp)return null;
   const dealt=Math.min(e.hp,actual),hit=super.hurt(g,e,actual,ox,oy,splash,ctx);
   if(hit){
    if(g.progress.hero==='dorian'&&this.hp>0&&this.hp<this.maxHp){
     const before=this.hp;
     this.hp=Math.min(this.maxHp,before+dealt*.005);
     g.dorianDrain=(g.dorianDrain||0)+(this.hp-before);
    }
    this.stats[splash?'area':'direct']+=dealt;
    // Count at most once per successful cast against a boss, never per child or splash hit.
    if(g.progress.catalog.data.trial&&e.boss&&dealt>0&&ctx.cast?.c.soul&&!ctx.cast.soulBossSeen){
     ctx.cast.soulBossSeen=true;this.soulBossCount=(this.soulBossCount||0)+1;const c=ctx.cast.c;
     if(this.soulBossCount>=c.soulBossCasts){this.soulBossCount=0;this.hp=Math.min(this.maxHp,this.hp+c.soulHeal)}
    }
    if(hit.dead){this.stats.kills++;if(e.boss)this.clear=true;else if(g.progress.catalog.data.trial&&g.progress.gearRanks['30']){const c=this.config(g);this.soulCount=(this.soulCount||0)+1;if(this.soulCount>=c.soulKills){this.soulCount=0;this.hp=Math.min(this.maxHp,this.hp+c.soulHeal)}}}}
   return hit
  }
  blast(g,pos,c,factor,radius,cast=null){if(cast&&cast.blasts>=this.limits(g,cast).blasts)return;if(cast)cast.blasts++;this.stats.blasts++;
   const r=Math.min(c.range*radius*(c.mold?1.3:1),c.range*radius*1.6);
   const targets=near(this.enemies,pos,r).slice(0,24);this.bursts.push({x:pos.x,y:pos.y,t:0,damage:0,splash:true,nova:true,novaRadius:r,visualOnly:true});
   for(const e of targets)this.hurt(g,e,c.base*c.all*factor,pos.x,pos.y,true,{cast});
  }
  spawnShot(g,cast,pos,angle,factor,child=false,rangeScale=1){
   if(cast.shots>=this.limits(g,cast).castShots)return null;
   if(this.shots.length>=this.limits(g).shots){if(!cast.ultimate||child)return null;const ix=this.shots.findIndex(p=>!p.cast.ultimate||p.child);if(ix<0)return null;this.shots.splice(ix,1)}
   const c=cast.c;const p={x:pos.x,y:pos.y,dx:Math.cos(angle),dy:Math.sin(angle),angle,age:0,distance:0,travel:0,cast,visual:c.stormRing?'lightning':c.weapon==='blood'?'blood':c.weapon==='blade'?'blade':c.weapon==='orbVolley'?'orb-ultimate':c.weapon==='punchWave'?'punch-wave':'spell',factor,child,range:c.range*rangeScale,pierce:c.pierce,chain:c.chain,falloff:1,seen:new Set(),backSeen:new Set(),returning:false,orbit:child?0:c.orbit||0,orbitAngle:angle,first:!child&&cast.shots===0};cast.shots++;this.shots.push(p);this.stats.projectiles++;return p
  }
  fire(g,target,c){
   if(c.weapon==='punch')return this.punch(g,c);
   if(c.weapon==='orb')return false;
   if(this.shots.length>=this.limits(g).shots)return false;
   if(c.hungry&&this.hungryUntil>=g.time){c.directFactor*=1.4;this.hungryUntil=-1}
   const cast={id:++this.casts,c,shots:0,hits:0,blasts:0,floor:false,split:false,pickups:0,perEnemy:new Map(),sparkUsed:false,rootBlast:false,firstHit:false,mark:new Set(),moldDone:false};this.stats.casts++;
   this.audit.push(cast);if(this.audit.length>120)this.audit.shift();
   const a=ang(g,target);
   for(let i=0;i<c.count;i++){const theta=c.orbit?a+i*Math.PI:a+(i-(g.progress.catalog.data.trial?Math.floor((c.count-1)/2):(c.count-1)/2))*c.spread*Math.PI/180;this.spawnShot(g,cast,g,theta,c.direct)}
   if(c.echo&&cast.id%(c.echoEvery||3)===0)this.delayed.push({when:g.time+.2,cast,angle:a});
   return true
  }
  weaponCast(c,ultimate=false){const cast={id:++this.casts,c,ultimate,shots:0,hits:0,blasts:0,perEnemy:new Map(),mark:new Set()};this.stats.casts++;this.audit.push(cast);if(this.audit.length>120)this.audit.shift();return cast}
  punch(g,c,ultimate=false){
   const a=g.attackFaceAngle??({right:0,down:Math.PI/2,left:Math.PI,up:-Math.PI/2})[g.face]??Math.PI/2;
   const targets=this.enemies.filter(z=>punchHits(g,z,a,c.weaponRange,c.cone)).sort((x,y)=>dist(g,x)-dist(g,y));
   if(!targets.length)return false;
   const cast=this.weaponCast(c,ultimate);
   this.punchMotion={at:g.time,angle:a};
   for(const e of targets){if(cast.hits>=this.limits(g,cast).hits||this.clear)break;if(!e.hp)continue;cast.hits++;cast.perEnemy.set(e,1);
    const hit=this.hurt(g,e,c.base*c.all*c.directFactor*c.direct*(ultimate?2:1),g.x,g.y,false,{cast});
    if(hit&&e.hp&&!ultimate&&!e.boss&&c.punchPush){
     const direction=ang(g,e);
     e.kx=(e.kx||0)+Math.cos(direction)*c.punchPush;
     e.ky=(e.ky||0)+Math.sin(direction)*c.punchPush;
    }
   }
   this.bursts.push({x:g.x,y:g.y,t:0,visualOnly:true,kind:'punch',angle:a,reach:c.weaponRange,cone:c.cone});return true
  }
  spinAttack(g,c){
   this.spinTimers??=new WeakMap();
   let cast;
   for(const e of this.enemies){
    if(!e.hp||e.airborne||edgeDistance(g,e)>this.spinReach||g.time+1e-9<(this.spinTimers.get(e)||0))continue;
    cast??=this.weaponCast(c,this.spinBoost);
    this.spinTimers.set(e,g.time+c.spinDelay/g.progress.factor('rate'));
    cast.hits++;cast.perEnemy.set(e,1);
    this.hurt(g,e,c.base*c.direct*(this.spinBoost?2:1),g.x,g.y,false,{cast});
    if(this.clear)break
   }
  }
  orbit(g,c,ultimate=false){
   // Apply the stationary bonus only to normal orbit hits, never to the volley.
   const steady=!ultimate&&!g.moving&&this.still+1e-9>=.5;
   const speed=steady?1.25:1,delay=c.orbCooldown/speed;
   this.orbAngle=((this.orbAngle??0)+Math.max(0,g.time-(this.orbTime??g.time))*c.orbitSpeed*speed)%(2*Math.PI);this.orbTime=g.time;
   const points=Array.from({length:c.count},(_,i)=>{const a=this.orbAngle+i*2*Math.PI/c.count;return{startX:g.x+Math.cos(a)*c.baseOrbitRadius,startY:g.y+Math.sin(a)*c.baseOrbitRadius,x:g.x+Math.cos(a)*c.orbitRadius,y:g.y+Math.sin(a)*c.orbitRadius,radius:c.orbRadius}});
   this.orbPoints=points;this.orbField={x:g.x,y:g.y,radius:c.orbitRadius};this.orbCooldowns??=new Map();this.orbInnerCooldowns??=new Map();
   for(const map of [this.orbCooldowns,this.orbInnerCooldowns])for(const [e,until] of map)if(!e.hp||until<=g.time+1e-9)map.delete(e);
   let cast;
   for(const e of this.enemies){
    if(!e.hp||e.dragon&&e.airborne||this.orbCooldowns.has(e))continue;
    const contact=points.some(p=>{
     const dx=p.x-p.startX,dy=p.y-p.startY;
     const t=clamp(((e.x-p.startX)*dx+(e.y-p.startY)*dy)/(dx*dx+dy*dy||1),0,1);
     return Math.hypot(e.x-p.startX-t*dx,e.y-p.startY-t*dy)<=c.orbRadius+bodyRadius(e)
    });
    const inner=!contact&&edgeDistance(g,e)<=c.orbitRadius&&!this.orbInnerCooldowns.has(e);
    if(!contact&&!inner)continue;
    if(!cast)cast=this.weaponCast(c,ultimate);if(cast.hits>=this.limits(g,cast).hits)break;
    this.orbCooldowns.set(e,g.time+delay);this.orbInnerCooldowns.set(e,g.time+3*delay);
    cast.hits++;cast.perEnemy.set(e,1);this.hurt(g,e,c.base*c.all*c.directFactor*c.direct*(ultimate?2:steady?1.2:1)*(contact?1:.5)*(e.dragon&&!ultimate?.6:1),g.x,g.y,false,{cast});
    if(this.clear)break;
   }return !!cast
  }
  updateBlade(g,p,dt){
   const cast=p.cast,c=cast.c;p.age+=dt;if(p.age>=LIMITS.maxLife||(!cast.ultimate&&cast.hits>=this.limits(g,cast).hits))return false;
   const start={x:p.x,y:p.y},step=p.returning?Math.min(c.speed*dt,dist(p,g)):Math.min(c.speed*dt,Math.max(0,p.range-p.distance));
   if(p.returning)p.angle=ang(p,g);
   p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle);p.x+=p.dx*step;p.y+=p.dy*step;
   if(!p.returning){p.distance+=step;p.travel+=step}
   const dx=p.x-start.x,dy=p.y-start.y,den=dx*dx+dy*dy||1;
   // Reserve main blade hits independently of secondary projectile order.
   const independent=c.weapon==='blade'&&!cast.ultimate;
   const counts=independent?(p.returning?(cast.backCounts??=new Map()):(cast.outCounts??=new Map())):null;
   const leg=independent?(p.returning?p.backSeen:p.seen):p.returning?(cast.bladeBack??=new Set()):(cast.bladeOut??=new Set());
   for(const e of this.enemies){if(!e.hp||e.dragon&&e.airborne||leg.has(e))continue;const t=clamp(((e.x-start.x)*dx+(e.y-start.y)*dy)/den,0,1);if(Math.hypot(e.x-start.x-t*dx,e.y-start.y-t*dy)>c.radius+bodyRadius(e))continue;
    let tally;
    if(independent){
     tally=counts.get(e)||{main:0,child:0};
     const extra=Number(!!c.split)+Number(!!c.echo);
     if(p.child?tally.child>=extra:tally.main>=Math.min(3,this.limits(g,cast).perEnemy/2-extra))continue;
     p.falloff=p.child?.6:[1,.45,.2][tally.main];
    }
    if(this.directHit(g,p,e)){
     if(independent){tally[p.child?'child':'main']++;counts.set(e,tally)}
     else leg.add(e);
     if(c.weapon==='blade'||c.weapon==='orbVolley')this.bursts.push({x:e.x,y:e.y,t:0,visualOnly:true,kind:c.weapon==='blade'?'bladeSlash':'orbImpact',angle:p.angle});
     if(c.weapon==='orbVolley'&&e.hp&&!e.boss){const a=ang(g,e),x=e.x+Math.cos(a)*80,y=e.y+Math.sin(a)*80;if(e.graveKind&&this.graveCombat)this.graveCombat.push(e,x,y);else if(this.debugMove)Object.assign(e,this.debugMove(e.x,e.y,x,y));else if(this.arena?.rocks){const block=(typeof module!=='undefined'?require('./stage-flow'):root.SurvivorStageFlow).blocked,ox=e.x,oy=e.y;
      for(let i=1;i<=16;i++){const nx=ox+(x-ox)*i/16,ny=oy+(y-oy)*i/16;if(block(this.arena,nx,ny,10))break;e.x=nx;e.y=ny}
     }else{e.x=clamp(x,36,2364);e.y=clamp(y,42,1968)}e.kx=e.ky=0;}
    }if(this.clear)return false;if(cast.hits>=this.limits(g,cast).hits){if(!cast.ultimate)return false;break}
   }
   if(!p.returning&&p.distance>=p.range-1e-7){p.returning=true;this.stats.returns++}
   else if(p.returning&&dist(p,g)<=8)return false;
   return true
  }
  updatePunchWave(g,p,dt){
   const c=p.cast.c,cast=p.cast,prev=p.distance;p.age+=dt;p.distance=Math.min(p.range,p.distance+550*dt);
   for(const e of this.enemies){if(!e.hp||e.dragon&&e.airborne||p.seen.has(e))continue;
    const d=dist(p,e),edge=Math.max(0,d-bodyRadius(e,0));
    if(edge>p.distance+1e-8||d+bodyRadius(e,0)<prev-1e-8||!coneHit(p,e,p.angle,c.cone))continue;
    if(cast.hits>=this.limits(g,cast).hits||this.clear)break;
    p.seen.add(e);cast.hits++;cast.perEnemy.set(e,1);this.hurt(g,e,c.base*c.all*c.directFactor*p.factor,p.x,p.y,false,{cast})
   }
   return !this.clear&&p.age<.24;
  }
  collected(g,n){if(!n)return;const c=this.config(g);
   if(c.hungry){this.pickCount=Math.min(5,this.pickCount+n);if(this.pickCount>=5&&g.time>=(this.timers.hungry||0)){this.pickCount=0;this.hungryUntil=g.time+5;this.timers.hungry=g.time+2}}
   if(c.snack){this.snackCount=Math.min(6,this.snackCount+n);if(this.snackCount>=6&&g.time>=(this.timers.snack||0)){this.snackCount=0;this.hp=Math.min(this.maxHp,this.hp+Math.round(this.maxHp*.04));this.timers.snack=g.time+3}}
  }
  burnTrail(g,c){
   const now=g.time,boost=g.escapeUntil>now;
   const trail=this.escapeTrail??={points:[],next:new WeakMap()};
   const points=trail.points;
   while(points.length&&points[0].end<=now+1e-9)points.shift();
   const last=points[points.length-1];
   if(g.moving){
    // Keep a dense path even during a boosted sprint. Standing still never renews fire.
    const d=last?dist(last,g):0;
    if(!last||d>=10||now-last.start>=.075){
     const count=d<100?Math.max(1,Math.ceil(d/16)):1;
     for(let i=1;i<=count;i++){
      const u=i/count;
      points.push({x:last?last.x+(g.x-last.x)*u:g.x,y:last?last.y+(g.y-last.y)*u:g.y,
       start:now,end:now+c.trailLife,width:c.trailWidth});
     }
    }
   }
   if(!points.length)return;
   let cast;
   for(const e of this.enemies){
    if(this.clear)break;
    if(!e.hp||e.airborne||now+1e-8<(trail.next.get(e)??0))continue;
    const extra=bodyRadius(e,0);
    for(let i=points.length-1;i>=0;i--){
     const p=points[i],r=p.width*(boost?1.5:.5)+extra,dx=p.x-e.x,dy=p.y-e.y;
     if(dx*dx+dy*dy>r*r)continue;
     trail.next.set(e,now+.2);
     cast??=this.weaponCast(c,boost);cast.hits++;cast.perEnemy.set(e,1);
     this.hurt(g,e,c.base*c.direct*(boost?2:1),p.x,p.y,true,{cast});
     break;
    }
   }
  }
  counterBlast(g,c,ultimate=false){
   const radius=c.counterRadius*(ultimate?1.5:1),damage=c.base*c.direct*(2-this.hp/this.maxHp);
   const cast=this.weaponCast(c,ultimate);
   this.counterFx={x:g.x,y:g.y,start:g.time,radius,ultimate};
   this.stats.blasts++;this.signal('blast');this.signal('rumble');
   for(const enemy of [...this.enemies]){
    if(enemy.hp>0&&!enemy.airborne&&edgeDistance(g,enemy)<=radius)
     this.hurt(g,enemy,damage,g.x,g.y,true,{cast});
   }
  }
  contact(g,e,damage){const c=this.config(g);
   if(c.weapon==='iv')damage*=1.15;
   if(c.weapon==='counter'){
    if(this.ultimateBurst?.c.weapon==='counter'&&g.time<this.ultimateBurst.start+5)return;
    damage*=.5;
   }
   if(c.shield&&g.time>=(this.timers.shield||0)){this.timers.shield=g.time+(c.shieldCooldown||12);return}
   const old=this.hp;damage=Math.max(1,Math.round(damage*(2-g.progress.factor("damageReduction"))));this.hp=Math.max(0,this.hp-damage);if(old>this.hp&&this.hp&&c.weapon==='counter')this.counterBlast(g,c);if(old>this.hp&&c.retaliate&&g.time>=(this.timers.retaliate||0)){this.timers.retaliate=g.time+4;this.blast(g,g,c,1.2,.35)}
  }
  directHit(g,p,e){const cast=p.cast,c=cast.c,seen=p.returning?p.backSeen:p.seen;
   if(cast.hits>=this.limits(g,cast).hits||seen.has(e)||(cast.perEnemy.get(e)||0)>=this.limits(g,cast).perEnemy)return false;
   seen.add(e);cast.hits++;cast.perEnemy.set(e,(cast.perEnemy.get(e)||0)+1);
   const distFactor=c.longshot?(p.travel>.75*c.range?1.35:p.travel<.25*c.range?.75:1):1;
   const hit=this.hurt(g,e,c.base*c.all*c.directFactor*(p.returning&&c.returnBonus?1/.85:1)*p.factor*p.falloff*distFactor,p.x,p.y,false,{cast});
   if(!hit)return false;
   if(c.weapon==='blood'){
    e.bloodMarks=((e.bloodMarks||0)+1)%3;
    if(!e.bloodMarks||hit.dead){
     const power=e.bloodMarks ? 0.75 : 1.5,radius=e.bloodMarks ? 120 : 80;
     (this.bloodFx??=[]).push({x:e.x,y:e.y,at:g.time,radius});
     this.stats.blasts++;this.signal('blast');
     for(const victim of [...this.enemies]){
      if(victim.hp&&edgeDistance(e,victim)<=radius)this.hurt(g,victim,c.base*c.all*c.directFactor*power,e.x,e.y,true,{cast,noFreeze:true});
     }
    }
   }
   if(this.clear)return true;
   if(c.slow){e.slowUntil=g.time+(c.slowDuration||1.5);e.slowFactor=e.boss?.9:(c.slowFactor||.75)}
   if(c.shove&&!e.boss&&g.time>=(e.shoveUntil||0)){e.shoveUntil=g.time+.5;const a=ang(g,e);const x=e.x+Math.cos(a)*c.range*.1,y=e.y+Math.sin(a)*c.range*.1;if(e.graveKind&&this.graveCombat)this.graveCombat.push(e,x,y);else{e.x=x;e.y=y}}
   if(c.mark&&!cast.mark.has(e)){cast.mark.add(e);if(g.time>(e.markUntil||0))e.markCount=0;e.markUntil=g.time+4;e.markCount=(e.markCount||0)+1;if(e.markCount>=4&&g.time>=(e.markCool||0)){e.markCount=0;e.markCool=g.time+1;this.hurt(g,e,c.base*c.all*.8,e.x,e.y,true)}}
   if(hit.dead&&c.killBlast){this.killCount=Math.min(8,this.killCount+1);if(this.killCount>=8&&g.time>=(this.timers.kill||0)){this.killCount=0;this.timers.kill=g.time+1;this.blast(g,e,c,1.2,.35)}}
   if(!cast.firstHit){cast.firstHit=true;
    if(c.split&&!cast.split){cast.split=true;this.stats.split++;const n=c.splitCount||2;for(let i=0;i<n;i++){const offset=(i-(n-1)/2)*.7;this.spawnShot(g,cast,p,p.angle+offset,c.splitFactor||.28,true,c.splitRange||.5)}}
    if(c.blast){cast.rootBlast=true;this.blast(g,e,c,c.blast+(c.spark?.25:0),c.blastRadius,cast);if(c.secondaryBlast)this.blast(g,e,c,c.blast*.55,c.blastRadius*1.35,cast)}
    else if(c.spark){cast.sparkUsed=true;this.blast(g,e,c,.45,.24,cast)}
    if(c.floor&&this.floors.length<LIMITS.floors){cast.floor=true;this.floors.push({x:e.x,y:e.y,radius:c.range*.25*(c.mold?1.3:1),until:g.time+2,next:g.time+.5,c})}
   }else if(c.blast&&c.spark&&!cast.sparkUsed){cast.sparkUsed=true;this.blast(g,e,c,.45,.24,cast)}
   return true
  }
  endShot(g,p){const c=p.cast.c,cast=p.cast;
   if(p.first&&!p.returning){
    if(c.expiryBlast&&!cast.rootBlast){cast.rootBlast=true;this.blast(g,p,c,c.blast+(c.spark?.25:0),c.blastRadius,cast)}
    if(c.mold&&!c.blast&&!c.spark&&!c.floor&&!c.killBlast&&!c.retaliate&&cast.id%4===0&&!cast.moldDone){cast.moldDone=true;this.blast(g,p,c,.55,.25,cast)}
   }
   if(!p.returning&&c.returnDamage&&p.age<LIMITS.maxLife){p.returning=true;p.returnAge=0;p.factor=c.returnDamage;this.stats.returns++;return true}return false
  }
  updateShot(g,p,dt){if(this.clear)return false;if(p.cast.c.weapon==='blade'||p.cast.c.weapon==='orbVolley')return this.updateBlade(g,p,dt);if(p.cast.c.weapon==='punchWave')return this.updatePunchWave(g,p,dt);
   const cast=p.cast,c=cast.c;p.age+=dt;if(p.age>=LIMITS.maxLife||cast.hits>=this.limits(g,cast).hits)return false;
   const start={x:p.x,y:p.y};
   if(p.returning){p.returnAge+=dt;if(p.returnAge>1||dist(p,g)<c.speed*dt+8)return false;p.angle=ang(p,g)}
   else if(p.orbit&&p.age<=p.orbit){p.orbitAngle+=dt*7.85;p.x=g.x+Math.cos(p.orbitAngle)*c.range*.3;p.y=g.y+Math.sin(p.orbitAngle)*c.range*.3;p.angle=p.orbitAngle;p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle)}
   else if(p.orbit){p.orbit=0;const aim=near(this.enemies,p,c.range)[0];p.angle=aim?ang(p,aim):p.orbitAngle;p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle)}
   if(!(p.orbit&&p.age<=p.orbit)){
    if(!p.returning&&p.chainTarget?.hp&&!p.seen.has(p.chainTarget)){p.angle=ang(p,p.chainTarget)}else if(!p.returning&&c.homing){const target=near(this.enemies,p,c.range,e=>!p.seen.has(e))[0];if(target){const a=ang(p,target),diff=Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle));p.angle+=clamp(diff,-(c.turnRate||Math.PI/2)*dt,(c.turnRate||Math.PI/2)*dt)}}
    p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle);p.x+=p.dx*c.speed*dt;p.y+=p.dy*c.speed*dt;if(!p.returning){p.distance+=c.speed*dt;p.travel+=c.speed*dt}
   }
   if(c.pickup&&cast.pickups<2){for(const pudding of [...g.puddings]){if(cast.pickups>=2)break;if(dist(p,pudding)<c.range*.12&&g.collectRemote(pudding)){cast.pickups++;this.stats.pickups++;this.remote=(this.remote||0)+1;this.remoteXp=(this.remoteXp||0)+(pudding.xp??1)}}}
   const dx=p.x-start.x,dy=p.y-start.y,den=dx*dx+dy*dy||1;
   const found=this.enemies.map(e=>{const t=clamp(((e.x-start.x)*dx+(e.y-start.y)*dy)/den,0,1);return{e,t,d:Math.hypot(e.x-start.x-t*dx,e.y-start.y-t*dy)}}).filter(o=>o.e.hp&&!(o.e.dragon&&o.e.airborne)&&o.d<c.radius+bodyRadius(o.e)&&!(p.returning?p.backSeen:p.seen).has(o.e)&&(cast.perEnemy.get(o.e)||0)<this.limits(g,cast).perEnemy).sort((a,b)=>a.t-b.t);
   for(const {e} of found){if(!e.hp)continue;if(!this.directHit(g,p,e))continue;if(this.clear)return false;p.chainTarget=null;if(cast.hits>=this.limits(g,cast).hits)return false;
    if(p.pierce>0){p.pierce--;p.falloff*=c.falloff||.65;this.stats.pierces++;continue}
    if(!p.returning&&p.chain>0){const next=near(this.enemies,e,c.range*.45,z=>!p.seen.has(z)&&(cast.perEnemy.get(z)||0)<this.limits(g,cast).perEnemy)[0];if(next){p.chain--;p.falloff*=c.falloff||.65;this.stats.chain++;this.signal?.(c.stormRing?'stormChain':'chain');if(g.progress.catalog.data.trial)this.bursts.push({x:e.x,y:e.y,t:0,visualOnly:true,kind:c.stormRing?'lightning':'chain',endX:next.x,endY:next.y});p.x=e.x;p.y=e.y;p.angle=ang(p,next);if(c.stormRing)p.arcStart=p.travel;p.chainTarget=next;return true}}
    if(p.returning)return false;return this.endShot(g,p)
   }
   if(!p.returning&&p.distance>=p.range)return this.endShot(g,p);
   return true
  }
  drainTargets(g,c,candidates){
   const live=candidates.filter(x=>x.visible&&x.enemy.hp&&!x.enemy.airborne&&edgeDistance(g,x.enemy)<=c.range)
     .sort((a,b)=>a.distance-b.distance).map(x=>x.enemy);
   const active=(this.ivTargets||[]).filter(e=>live.includes(e));
   for(const e of live){if(active.length===5)break;if(!active.includes(e))active.push(e)}
   this.ivTargets=active;
   if(!active.length||this.cool>0)return;
   const cast=this.weaponCast(c),focus=[0,1.5,1.4,1.3,1.2,1][active.length];
   for(const e of active){
    if(this.clear)break;
    this.hurt(g,e,c.base*c.direct*c.directFactor*c.all*focus,g.x,g.y,false,{cast});
   }
   this.cool=.3*c.interval/g.progress.factor('rate');
  }
  tick(g,v,dt){
   if(!this.hp||this.clear||g.progress.choices.length)return;
   const c=this.config(g),combat=g.progress.catalog.data.combat;const regen=Math.max(0,g.progress.factor("regen")-1);if(this.hp<this.maxHp&&regen){this.regenCarry=(this.regenCarry||0)+this.maxHp*regen*dt;const gain=Math.floor(this.regenCarry+1e-9);if(gain){this.regenCarry-=gain;this.hp=Math.min(this.maxHp,this.hp+gain)}}else this.regenCarry=0;this.still=g.moving?0:this.still+dt;this.running=g.moving?this.running+dt:0;this.guard-=dt;this.next-=dt;this.cool-=dt;this.bursts=this.bursts.filter(h=>(h.t+=dt)<combat.burstLife);
   if(!this.training){   if(!this.graveCombat&&!this.arena&&(!this.graveyardDebug||this.debugArea===1)){E.wave(this,g,v);if(this.horde)E.reinforce(this,g,v)}if(!this.arena&&!this.graveyardDebug&&g.time+1e-9>=(E.court(this,g)?E.COURT_BOSS_AT:120)&&!this.bossReached){this.bossReached=true;this.enemies.push({x:g.x+Math.min(180,v.w*.35),y:g.y,knight:true,boss:true,hp:E.court(this,g)?3413:g.progress.catalog.data.trial?4550:950,max:E.court(this,g)?3413:g.progress.catalog.data.trial?4550:950,speed:g.progress.catalog.data.trial?125:67,face:0,flash:0,age:0,type:'knight'})}}
   if(c.weapon==='spin'){
    this.spinBoost=g.spinUntil>g.time;
    this.spinning=g.moving||this.spinBoost;
    this.spinReach=c.spinRadius*g.progress.factor('range')*(this.spinBoost?1.5:1);
    this.spinAngle=this.spinning?(this.spinAngle||0)+dt*(this.spinBoost?26:7+Math.min(1,this.running/2)*10):0;
   }
   const candidates=this.graveCombat?this.graveCombat.tick(this,g,v,dt):E.move(this,g,v,dt);if(!this.hp)return;
   const target=candidates.filter(x=>x.visible&&x.enemy.hp&&Math.max(0,x.distance-bossRadius(x.enemy))<c.range).sort((a,b)=>(g.progress.catalog.data.trial?Number(!!b.enemy.boss)-Number(!!a.enemy.boss):0)||a.distance-b.distance)[0]?.enemy;
   if(c.weapon==='iv')this.drainTargets(g,c,candidates);else if(c.weapon==='escape')this.burnTrail(g,c);else if(c.weapon==='spin'){if(this.spinning)this.spinAttack(g,c)}else if(c.weapon==='orb'){if(this.shots.some(p=>p.visual==='orb-ultimate')){this.orbPoints=[];this.orbField=null;this.orbTime=g.time}else this.orbit(g,c)}else if(c.weapon!=='counter'&&this.cool<=0&&(target||c.weapon==='punch')&&this.fire(g,target,c)){let interval=g.progress.build.skill('magicBolt').cooldown*c.interval/Math.max(.001,g.progress.factor('rate'));if(c.desperate&&this.hp/this.maxHp<.35)interval*=.75;if(c.feast&&this.hp===this.maxHp)interval*=.8;this.cool=Math.max(c.weapon==='blade'||c.weapon==='punch'?1/60:g.progress.catalog.data.trial?.12:.18,interval)}
   this.delayed=this.delayed.filter(d=>{if(d.when>g.time)return true;for(let i=0;i<(d.cast.c.echoCount||1);i++)this.spawnShot(g,d.cast,g,d.angle+(d.cast.c.weapon==="blade"?i:(i-((d.cast.c.echoCount||1)-1)/2))*.25,d.cast.c.echoFactor||.55,true);return false});
   const batch=[...this.shots];const alive=new Set();this.remote=0;this.remoteXp=0;
   for(const p of batch){if(this.clear)break;if(this.updateShot(g,p,dt))alive.add(p)}
   const original=new Set(batch);this.shots=this.shots.filter(p=>!original.has(p)||alive.has(p)).slice(0,this.limits(g).shots);
   if(this.remote){this.collected(g,this.remote);g.progress.gain(this.remoteXp,this.hp,this.maxHp)}
   if(this.clear)return
   const affected=new Set();this.floors=this.floors.filter(f=>{if(g.time>=f.next&&f.next<=f.until+.001){f.next+=.5;for(const e of near(this.enemies,f,f.radius).slice(0,24))if(!affected.has(e)&&g.time+1e-6>=(e.floorUntil||0)){affected.add(e);e.floorUntil=g.time+.5;this.hurt(g,e,f.c.base*f.c.all*.12,f.x,f.y,true)}}return g.time<f.until});
   this.stats.peakShots=Math.max(this.stats.peakShots,this.shots.length);
   this.enemies=this.enemies.filter(e=>e.hp);this.hits=this.hits.filter(h=>(h.t+=dt)<combat.hitLife);if(this.bursts.length>combat.maxBursts)this.bursts.splice(0,this.bursts.length-combat.maxBursts);
  }
 }
 const api={AlphaBattle,LIMITS,DRAGON_HIT_RADIUS,dragonRadius,edgeDistance,punchHits};if(typeof module!=='undefined')module.exports=api;else root.SurvivorAlphaBattle=api;
})(globalThis);
