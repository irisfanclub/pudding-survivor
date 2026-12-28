'use strict';
(function(root){
 const Base=typeof module!=='undefined'?require('./battle'):Battle;
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const T=typeof module!=='undefined'?require('./trial'):root.SurvivorTrial;
 const E=typeof module!=='undefined'?require('./enemies'):root.SurvivorEnemies;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const near=(list,p,r,pred=()=>true)=>list.filter(e=>e.hp&&dist(e,p)<=r&&pred(e)).sort((a,b)=>dist(a,p)-dist(b,p));
 const LIMITS=Object.freeze({shots:128,castShots:6,hits:14,perEnemy:4,blasts:2,floors:12,maxLife:3});
 const TRIAL_LIMITS=Object.freeze({...LIMITS,shots:192,castShots:16,hits:36,perEnemy:6,blasts:2});
 class AlphaBattle extends Base{
  limits(g,cast){const trial=g.progress.catalog.data.trial,c=cast?.c;const limits=cast?.ultimate?{...TRIAL_LIMITS,castShots:24,hits:60}:trial?TRIAL_LIMITS:LIMITS;return trial&&c?.split&&c.echo?{...limits,perEnemy:8}:limits}
  constructor(){super({catalog:A.catalog});this.casts=0;this.cool=0;this.delayed=[];this.floors=[];this.stats={kills:0,direct:0,area:0,casts:0,projectiles:0,chain:0,split:0,returns:0,blasts:0,pierces:0,pickups:0,peakShots:0};this.audit=[];this.still=0;this.running=0;this.pickCount=0;this.snackCount=0;this.killCount=0;this.timers={};this.hungryUntil=-1;this.bossReached=false;this.clear=false;this.abandoned=false}
  config(g){const ids=[...g.progress.build.selected];const c=g.progress.catalog.data.trial?T.compile(ids,g.progress.gearRanks):A.compile(ids),skill=g.progress.build.skill('magicBolt');c.base=skill.damage*g.progress.factor('damage');c.range=skill.range*g.progress.factor('range');c.speed=skill.projectileSpeed*c.speedMul;c.radius=skill.impactRadius*c.radiusMul;c.all=c.allMul;c.directFactor=c.directMul;if(c.still)c.directFactor*=this.still>=.8?1.4:.8;if(c.running)c.directFactor*=this.running>=1?1.25:.8;return c}
  hurt(g,e,damage,ox,oy,splash=false,ctx={}){
   const actual=this.adjustDamage?this.adjustDamage(g,e,Math.max(1,Math.round(damage))):Math.max(1,Math.round(damage));if(!Number.isFinite(damage)||damage<=0||!e.hp)return null;
   const dealt=Math.min(e.hp,actual),hit=super.hurt(g,e,actual,ox,oy,splash,ctx);
   if(hit){this.stats[splash?'area':'direct']+=dealt;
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
   const c=cast.c;const p={x:pos.x,y:pos.y,dx:Math.cos(angle),dy:Math.sin(angle),angle,age:0,distance:0,travel:0,cast,visual:'spell',factor,child,range:c.range*rangeScale,pierce:c.pierce,chain:c.chain,falloff:1,seen:new Set(),backSeen:new Set(),returning:false,orbit:child?0:c.orbit||0,orbitAngle:angle,first:!child&&cast.shots===0};cast.shots++;this.shots.push(p);this.stats.projectiles++;return p
  }
  fire(g,target,c){
   if(this.shots.length>=this.limits(g).shots)return false;
   if(c.hungry&&this.hungryUntil>=g.time){c.directFactor*=1.4;this.hungryUntil=-1}
   const cast={id:++this.casts,c,shots:0,hits:0,blasts:0,floor:false,split:false,pickups:0,perEnemy:new Map(),sparkUsed:false,rootBlast:false,firstHit:false,mark:new Set(),moldDone:false};this.stats.casts++;
   this.audit.push(cast);if(this.audit.length>120)this.audit.shift();
   const a=ang(g,target);
   for(let i=0;i<c.count;i++){const theta=c.orbit?a+i*Math.PI:a+(i-(g.progress.catalog.data.trial?Math.floor((c.count-1)/2):(c.count-1)/2))*c.spread*Math.PI/180;this.spawnShot(g,cast,g,theta,c.direct)}
   if(c.echo&&cast.id%(c.echoEvery||3)===0)this.delayed.push({when:g.time+.2,cast,angle:a});
   return true
  }
  collected(g,n){if(!n)return;const c=this.config(g);
   if(c.hungry){this.pickCount=Math.min(5,this.pickCount+n);if(this.pickCount>=5&&g.time>=(this.timers.hungry||0)){this.pickCount=0;this.hungryUntil=g.time+5;this.timers.hungry=g.time+2}}
   if(c.snack){this.snackCount=Math.min(6,this.snackCount+n);if(this.snackCount>=6&&g.time>=(this.timers.snack||0)){this.snackCount=0;this.hp=Math.min(this.maxHp,this.hp+Math.round(this.maxHp*.04));this.timers.snack=g.time+3}}
  }
  contact(g,e,damage){const c=this.config(g);
   if(c.shield&&g.time>=(this.timers.shield||0)){this.timers.shield=g.time+(c.shieldCooldown||12);return}
   const old=this.hp;this.hp=Math.max(0,this.hp-damage);if(old>this.hp&&c.retaliate&&g.time>=(this.timers.retaliate||0)){this.timers.retaliate=g.time+4;this.blast(g,g,c,1.2,.35)}
  }
  directHit(g,p,e){const cast=p.cast,c=cast.c,seen=p.returning?p.backSeen:p.seen;
   if(cast.hits>=this.limits(g,cast).hits||seen.has(e)||(cast.perEnemy.get(e)||0)>=this.limits(g,cast).perEnemy)return false;
   seen.add(e);cast.hits++;cast.perEnemy.set(e,(cast.perEnemy.get(e)||0)+1);
   const distFactor=c.longshot?(p.travel>.75*c.range?1.35:p.travel<.25*c.range?.75:1):1;
   const hit=this.hurt(g,e,c.base*c.all*c.directFactor*(p.returning&&c.returnBonus?1/.85:1)*p.factor*p.falloff*distFactor,p.x,p.y,false,{cast});
   if(!hit)return false;if(this.clear)return true;
   if(c.slow){e.slowUntil=g.time+(c.slowDuration||1.5);e.slowFactor=e.boss?.9:(c.slowFactor||.75)}
   if(c.shove&&!e.boss&&g.time>=(e.shoveUntil||0)){e.shoveUntil=g.time+.5;const a=ang(g,e);e.x+=Math.cos(a)*c.range*.1;e.y+=Math.sin(a)*c.range*.1}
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
  updateShot(g,p,dt){if(this.clear)return false;
   const cast=p.cast,c=cast.c;p.age+=dt;if(p.age>=LIMITS.maxLife||cast.hits>=this.limits(g,cast).hits)return false;
   const start={x:p.x,y:p.y};
   if(p.returning){p.returnAge+=dt;if(p.returnAge>1||dist(p,g)<c.speed*dt+8)return false;p.angle=ang(p,g)}
   else if(p.orbit&&p.age<=p.orbit){p.orbitAngle+=dt*7.85;p.x=g.x+Math.cos(p.orbitAngle)*c.range*.3;p.y=g.y+Math.sin(p.orbitAngle)*c.range*.3;p.angle=p.orbitAngle;p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle)}
   else if(p.orbit){p.orbit=0;const aim=near(this.enemies,p,c.range)[0];p.angle=aim?ang(p,aim):p.orbitAngle;p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle)}
   if(!(p.orbit&&p.age<=p.orbit)){
    if(!p.returning&&p.chainTarget?.hp&&!p.seen.has(p.chainTarget)){p.angle=ang(p,p.chainTarget)}else if(!p.returning&&c.homing){const target=near(this.enemies,p,c.range,e=>!p.seen.has(e))[0];if(target){const a=ang(p,target),diff=Math.atan2(Math.sin(a-p.angle),Math.cos(a-p.angle));p.angle+=clamp(diff,-(c.turnRate||Math.PI/2)*dt,(c.turnRate||Math.PI/2)*dt)}}
    p.dx=Math.cos(p.angle);p.dy=Math.sin(p.angle);p.x+=p.dx*c.speed*dt;p.y+=p.dy*c.speed*dt;if(!p.returning){p.distance+=c.speed*dt;p.travel+=c.speed*dt}
   }
   if(c.pickup&&cast.pickups<2){for(const pudding of [...g.puddings]){if(cast.pickups>=2)break;if(dist(p,pudding)<c.range*.12&&g.collectRemote(pudding)){cast.pickups++;this.stats.pickups++;this.remote=(this.remote||0)+1}}}
   const dx=p.x-start.x,dy=p.y-start.y,den=dx*dx+dy*dy||1;
   const found=this.enemies.map(e=>{const t=clamp(((e.x-start.x)*dx+(e.y-start.y)*dy)/den,0,1);return{e,t,d:Math.hypot(e.x-start.x-t*dx,e.y-start.y-t*dy)}}).filter(o=>o.e.hp&&o.d<c.radius+(o.e.archdemon?45:10)&&!(p.returning?p.backSeen:p.seen).has(o.e)&&(cast.perEnemy.get(o.e)||0)<this.limits(g,cast).perEnemy).sort((a,b)=>a.t-b.t);
   for(const {e} of found){if(!e.hp)continue;if(!this.directHit(g,p,e))continue;if(this.clear)return false;p.chainTarget=null;if(cast.hits>=this.limits(g,cast).hits)return false;
    if(p.pierce>0){p.pierce--;p.falloff*=c.falloff||.65;this.stats.pierces++;continue}
    if(!p.returning&&p.chain>0){const next=near(this.enemies,e,c.range*.45,z=>!p.seen.has(z)&&(cast.perEnemy.get(z)||0)<this.limits(g,cast).perEnemy)[0];if(next){p.chain--;p.falloff*=c.falloff||.65;this.stats.chain++;this.signal?.('chain');if(g.progress.catalog.data.trial)this.bursts.push({x:e.x,y:e.y,t:0,visualOnly:true,kind:'chain',endX:next.x,endY:next.y});p.x=e.x;p.y=e.y;p.angle=ang(p,next);p.chainTarget=next;return true}}
    if(p.returning)return false;return this.endShot(g,p)
   }
   if(!p.returning&&p.distance>=p.range)return this.endShot(g,p);
   return true
  }
  tick(g,v,dt){
   if(!this.hp||this.clear||g.progress.choices.length)return;
   const c=this.config(g),combat=g.progress.catalog.data.combat;this.still=g.moving?0:this.still+dt;this.running=g.moving?this.running+dt:0;this.guard-=dt;this.next-=dt;this.cool-=dt;this.bursts=this.bursts.filter(h=>(h.t+=dt)<combat.burstLife);
   if(!this.arena){E.wave(this,g,v);if(this.horde)E.reinforce(this,g,v)}if(!this.arena&&g.time>=120&&!this.bossReached){this.bossReached=true;this.enemies.push({x:g.x+Math.min(180,v.w*.35),y:g.y,knight:true,boss:true,hp:g.progress.catalog.data.trial?3500:950,max:g.progress.catalog.data.trial?3500:950,speed:g.progress.catalog.data.trial?125:67,face:0,flash:0,age:0,type:'knight'})}
   const candidates=E.move(this,g,v,dt);if(!this.hp)return;
   const target=candidates.filter(x=>x.visible&&x.enemy.hp&&x.distance<c.range).sort((a,b)=>(g.progress.catalog.data.trial?Number(!!b.enemy.boss)-Number(!!a.enemy.boss):0)||a.distance-b.distance)[0]?.enemy;
   if(this.cool<=0&&target&&this.fire(g,target,c)){let interval=g.progress.build.skill('magicBolt').cooldown*c.interval/Math.max(.001,g.progress.factor('rate'));if(c.desperate&&this.hp/this.maxHp<.35)interval*=.75;if(c.feast&&this.hp===this.maxHp)interval*=.8;this.cool=Math.max(g.progress.catalog.data.trial?.12:.18,interval)}
   this.delayed=this.delayed.filter(d=>{if(d.when>g.time)return true;for(let i=0;i<(d.cast.c.echoCount||1);i++)this.spawnShot(g,d.cast,g,d.angle+(i-((d.cast.c.echoCount||1)-1)/2)*.25,d.cast.c.echoFactor||.55,true);return false});
   const batch=[...this.shots];const alive=new Set();this.remote=0;
   for(const p of batch){if(this.clear)break;if(this.updateShot(g,p,dt))alive.add(p)}
   const original=new Set(batch);this.shots=this.shots.filter(p=>!original.has(p)||alive.has(p)).slice(0,this.limits(g).shots);
   if(this.remote){this.collected(g,this.remote);g.progress.gain(this.remote,this.hp,this.maxHp)}
   if(this.clear){g.puddings=[];g.effects=[];return}
   const affected=new Set();this.floors=this.floors.filter(f=>{if(g.time>=f.next&&f.next<=f.until+.001){f.next+=.5;for(const e of near(this.enemies,f,f.radius).slice(0,24))if(!affected.has(e)&&g.time+1e-6>=(e.floorUntil||0)){affected.add(e);e.floorUntil=g.time+.5;this.hurt(g,e,f.c.base*f.c.all*.12,f.x,f.y,true)}}return g.time<f.until});
   this.stats.peakShots=Math.max(this.stats.peakShots,this.shots.length);
   this.enemies=this.enemies.filter(e=>e.hp);this.hits=this.hits.filter(h=>(h.t+=dt)<combat.hitLife);if(this.bursts.length>combat.maxBursts)this.bursts.splice(0,this.bursts.length-combat.maxBursts);
  }
 }
 const api={AlphaBattle,LIMITS};if(typeof module!=='undefined')module.exports=api;else root.SurvivorAlphaBattle=api;
})(globalThis);
