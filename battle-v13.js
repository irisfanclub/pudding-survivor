'use strict';
(function(root){
 const {AlphaBattle,edgeDistance}=typeof module!=='undefined'?require('./alpha-battle'):root.SurvivorAlphaBattle;
 const E=typeof module!=='undefined'?require('./enemies'):root.SurvivorEnemies;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const BOSS_ROTATION=['dash','slam','barrage','summon'];
 const ATTACK=Object.freeze({sword:15,swordsmanDash:20,knight:25,bossDash:35,bossSlam:40,fireball:20,playerRadius:10,swordRadius:20,fireballRadius:21.3});
 // Exact polygon from the existing cropped sword texture (88 × 66), scaled to 39 × 29.
 const SWORD_POLYGON=[[3,158],[22,164],[42,168],[59,156],[75,157],[84,170],[82,190],[66,208],[39,214],[8,204],[2,188]].map(([x,y])=>[(x-44)*39/88,(y-151-33)*29/66]);
 const FIREBALL_SIZE=42*1.3, SWORD_SPIN=19;
 const attackMultiplier=e=>e?.boss?1.4:e?.role==='elite'?1.3:1.2;
 const swordPolygon=(x,y,a)=>SWORD_POLYGON.map(([u,v])=>[x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)]);
 function swordOverlap(g,x,y,a,r=ATTACK.playerRadius){
  const poly=swordPolygon(x,y,a);let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [ax,ay]=poly[j],[bx,by]=poly[i],dx=bx-ax,dy=by-ay,k=clamp(((g.x-ax)*dx+(g.y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
   if(Math.hypot(g.x-ax-k*dx,g.y-ay-k*dy)<=r)return true;
   if((ay>g.y)!==(by>g.y)&&g.x<(bx-ax)*(g.y-ay)/(by-ay)+ax)inside=!inside
  }return inside
 }
 const swordAnchor=e=>({x:e.x+[-22,19,-15,15][e.face||0],y:e.y});
 const bossPhase=e=>e.hp/e.max<=.25?3:e.hp/e.max<=.5?2:1;
 const bossSequence=e=>bossPhase(e)===1?BOSS_ROTATION:bossPhase(e)===2?['dash','slam','fan','barrage','summon']:['dash','slam','fan','dash','slam','barrage','summon'];
 class BattleV13 extends AlphaBattle{
  constructor(){super();this.horde=E.hordeState();this.hazards=[];this.hostile=[];this.energy=0;this.ultimateReadyAt=0;this.bossChargeAt=0;this.ultimateBurst=null;this.event=null;this.eventAt=25;this.eventCount=0;this.sounds={};this.stats={...this.stats,freeze:0,shatter:0,bossFreezes:0,bossShatters:0,peakKills:0,ultimateShots:0,ultimate:0,events:0,bossActions:{dash:0,slam:0,barrage:0,summon:0,fan:0},synergy:0,damageTaken:0,enemyActions:{sword:0,knight:0,dash:0},killBands:{},received:{},blocked:{},bossPhases:[0,0,0]};this.killTimes=[];this.damagePopups=[]}
  signal(kind){this.sounds[kind]=(this.sounds[kind]||0)+1}
  decorateEnemy(e,g,n){if(e.boss)return;const elapsed=E.waveTime(this,g);
   if(elapsed>=75&&n%17===0){e.role='elite';e.hp=e.max=Math.round(e.hp*2.2);e.speed*=.85}
   else if(elapsed>=55&&n%11===0&&!e.knight){e.role='split';e.hp=e.max=Math.round(e.hp*1.35)}
   else if(elapsed>=35&&n%7===0&&!e.knight){e.role='ranged';e.speed*=.82;e.actionAt=g.time+1.5}
   else if(elapsed>=18&&n%5===0&&!e.knight){e.role='dash';e.actionAt=g.time+1}
   else if(elapsed>=25&&n%4===0&&!e.knight){e.role='swarm';e.hp=e.max=Math.max(1,Math.round(e.hp*.46));e.speed*=1.06}
   if(g.progress.catalog.data.trial)e.hp=e.max=Math.round(e.max*1.3);
   if(E.court(this,g))e.hp=e.max=Math.max(1,Math.round(e.max*(e.role==='elite'||e.knight?70:65)/100));
  }
  summon(g,x,y,role='swarm',hp=18,scaled=false){if(this.graveyardDebug)return;if(this.enemies.length>=E.enemyCap(this))return;const pos=E.safeSummon(g,x,y);if(!pos)return;if(g.progress.catalog.data.trial&&!scaled)hp=Math.round(hp*1.3);
   // Split children already inherit their parent's reduced maximum.
   if(!scaled&&E.court(this,g))hp=Math.max(1,Math.round(hp*(role==='elite'?70:65)/100));
   const e={x:pos.x,y:pos.y,type:'swordsman',knight:false,role,born:g.time,hp,max:hp,speed:125,contact:8,face:0,flash:0,age:0,lane:0};this.enemies.push(e);return e}
  harm(g,amount,kind='attack',source={}){if(kind==='dragonContact'&&g.escapeUntil>g.time)return false;if(this.guard>0||!this.hp||this.ultimateBurst?.c.weapon==='counter'&&g.time<this.ultimateBurst.start+5)return false;this.contact(g,{type:'attack',attackKind:kind,boss:!!source.boss,role:source.role},amount);this.guard=.65;return true}
  bullet(x,y,a,speed=165,damage=ATTACK.fireball,source={boss:true}){if(this.hostile.length<110)this.hostile.push({kind:'fireball',x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,age:0,damage,radius:ATTACK.fireballRadius,source:{boss:!!source.boss,role:source.role}})}
  contact(g,e,damage){const before=this.hp;super.contact(g,e,Math.round(Math.round(damage*attackMultiplier(e))*(g.progress.catalog.data.trial?1.2:1)));const taken=before-this.hp,kind=e.attackKind||(e.boss?'bossContact':e.knight?'knightContact':'swordsmanContact');this.stats.damageTaken+=taken;if(taken){this.stats.received[kind]=(this.stats.received[kind]||0)+taken;this.damagePopups.push({x:g.x,y:g.y,t:0,value:taken});this.signal('hurt')}else if(before){this.stats.blocked[kind]=(this.stats.blocked[kind]||0)+1;this.damagePopups.push({x:g.x,y:g.y,t:0,value:0})}}
  sword(e,g){if(this.hostile.length>=110||e.thrownSword)return false;const a=angle(e,g);e.face=Math.abs(Math.cos(a))>Math.abs(Math.sin(a))?(Math.cos(a)<0?2:3):(Math.sin(a)<0?1:0);const origin=swordAnchor(e);const p={kind:'sword',owner:e,x:origin.x,y:origin.y,ox:origin.x,oy:origin.y,vx:Math.cos(a)*380,vy:Math.sin(a)*380,age:0,damage:ATTACK.sword,source:{boss:!!e.boss,role:e.role},radius:ATTACK.swordRadius,leg:0,hitLeg:-1};this.hostile.push(p);e.thrownSword=p;this.stats.enemyActions.sword++;return true}
  hazard(type,e,g,a=0){const boss=e.boss,phase=boss?bossPhase(e):0;const h={type,x:e.x,y:e.y,angle:a,radius:type==='slam'?195:type==='knight'?125:type==='fan'?240:90,length:boss?440:260,width:boss?57:40,t:0,life:type==='dash'?.85:type==='knight'?1.1:type==='sword'?.8:type==='fan'?.85:1,owner:e,phase};this.hazards.push(h);e.telegraph=h;return h}
  segment(p,x,y,nx,ny){const dx=nx-x,dy=ny-y,k=clamp(((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-x-k*dx,p.y-y-k*dy)}
  dashStep(g,e,dt){const d=e.dash;if(!d)return false;const step=Math.min(d.left,d.speed*dt),x=e.x,y=e.y;e.x=clamp(x+Math.cos(d.a)*step,32,2368);e.y=clamp(y+Math.sin(d.a)*step,42,1968);d.left-=step;if(!d.hit&&this.segment(g,x,y,e.x,e.y)<d.width+ATTACK.playerRadius){this.harm(g,d.damage,e.boss?'bossDash':'swordsmanDash',e);d.hit=true}if(d.left<=.01)e.dash=null;return true}
  specialMove(g,e,dt,d){
   if(e.dash){const prev=e.dash;this.dashStep(g,e,dt);if(!e.dash&&e.boss&&prev.followUp){this.hazard('slam',e,g,angle(e,g));e.followUpActive=true;}return true}
   if(e.telegraph){const h=e.telegraph;h.t+=dt;if(h.t>=h.life){e.telegraph=null;h.done=true;const a=h.angle;
   if(e.boss){this.stats.bossActions[h.type]++;this.stats.bossPhases[bossPhase(e)-1]++;this.signal('boss')}
   else if(h.type==='dash')this.stats.enemyActions.dash++;else if(h.type==='knight')this.stats.enemyActions.knight++;
   if(h.type==='dash')e.dash={left:h.length,a,speed:e.boss?850:610,width:h.width,damage:e.boss?ATTACK.bossDash:ATTACK.swordsmanDash,followUp:e.boss&&bossPhase(e)===3};
   if(h.type==='slam'||h.type==='knight'){this.bursts.push({x:h.x,y:h.y,t:0,visualOnly:true,nova:true,novaRadius:h.radius,kind:'danger'});if(dist(h,g)<h.radius+ATTACK.playerRadius)this.harm(g,e.boss?ATTACK.bossSlam:ATTACK.knight,e.boss?'bossSlam':'knight',e)}
   if(h.type==='barrage')for(let i=0;i<20;i++)this.bullet(e.x,e.y,a+i*Math.PI/10,275,ATTACK.fireball,e);
   if(h.type==='fan'){for(let i=0;i<7;i++)this.bullet(e.x,e.y,a+(i-3)*Math.PI/15,330,ATTACK.fireball,e)}
   if(h.type==='summon')for(let i=0;i<10;i++)this.summon(g,e.x+Math.cos(i*Math.PI/5)*115,e.y+Math.sin(i*Math.PI/5)*115,'swarm',55);
   if(h.type==='sword')this.sword(e,g);
   if(e.boss){const phase=bossPhase(e);e.recoverUntil=g.time+.40;e.actionAt=g.time+[0,1.55,1.15,.8][phase];if(e.followUpActive){e.followUpActive=false;e.actionIndex++;}}
   else{e.recoverUntil=g.time+.35;e.actionAt=g.time+(h.type==='knight'?6:h.type==='sword'?4.2:5);}
   }return true}
   if(e.boss){if(e.actionAt===undefined){e.actionAt=g.time+.25;e.actionIndex=0}if(g.time>=e.actionAt){const phase=bossPhase(e);if(e.attackPhase!==phase){e.attackPhase=phase;e.actionIndex=0}const sequence=bossSequence(e);this.hazard(sequence[e.actionIndex++%sequence.length],e,g,angle(e,g));return true}return g.time<e.recoverUntil}
   if(e.knight&&e.age>1.5&&d<165&&g.time>=(e.actionAt||0)){this.hazard('knight',e,g);return true}
   if(e.role==='ranged'&&e.thrownSword)return true;
   if(e.role==='ranged'&&d<380){if(!e.thrownSword&&g.time>=e.actionAt){this.hazard('sword',e,g,angle(e,g));return true}return d<270}
   if(e.role==='dash'&&d<300&&g.time>=e.actionAt){this.hazard('dash',e,g,angle(e,g));return true}return false
  }
  moveHostile(g,p,dt){const previousAge=p.age;p.age+=dt;const x=p.x,y=p.y;
   if(p.kind==='sword'&&p.age>=.85){p.leg=1;const target=p.owner.hp?swordAnchor(p.owner):{x:p.ox,y:p.oy},a=angle(p,target);p.vx=Math.cos(a)*440;p.vy=Math.sin(a)*440;
    if(dist(p,target)<=22+440*dt){p.x=target.x;p.y=target.y;this.hitHostile(g,p,x,y,previousAge);return false}}
   p.x+=p.vx*dt;p.y+=p.vy*dt;
   if(this.hitHostile(g,p,x,y,previousAge)&&p.kind!=='sword')return false;
   return p.age<4&&p.x>0&&p.x<2400&&p.y>0&&p.y<2000
  }
  hitHostile(g,p,x,y,previousAge=p.age){
   if(p.kind==='sword'){
    if(p.hitLeg===p.leg||this.guard>0)return false;
    // Center-line broad phase then sweep the rotating blade polygon in <= 2.5 px steps.
    if(this.segment(g,x,y,p.x,p.y)>25+ATTACK.playerRadius)return false;
    const a0=previousAge*SWORD_SPIN,a1=p.age*SWORD_SPIN,steps=Math.max(1,Math.ceil((Math.hypot(p.x-x,p.y-y)+25*Math.abs(a1-a0))/2.5));
    let hit=false;for(let i=0;i<=steps;i++){const f=i/steps;if(swordOverlap(g,x+(p.x-x)*f,y+(p.y-y)*f,a0+(a1-a0)*f)){hit=true;break}}
    if(!hit)return false;p.hitLeg=p.leg;
   }else if(this.segment(g,x,y,p.x,p.y)>p.radius+ATTACK.playerRadius)return false;
   this.harm(g,p.damage,p.kind==='sword'?(p.leg?'swordReturn':'swordOut'):'fireball',p.source||p.owner||{boss:p.kind==='fireball'});return true
  }
  updateHostile(g,dt){this.hostile=this.hostile.filter(p=>{const alive=this.moveHostile(g,p,dt);if(!alive&&p.owner?.thrownSword===p)p.owner.thrownSword=null;return alive})}
  hurt(g,e,damage,ox,oy,splash=false,ctx={}){
   if(this.clear||!e.hp||e.dragon&&e.airborne||!Number.isFinite(damage)||damage<=0)return null;
   const c=ctx.cast?.c||this.config(g),frozen=e.frozenUntil>g.time;
   let shatter=false;if(e.boss&&e.recoverUntil>g.time&&!frozen)damage*=1.12;
   if(frozen&&!ctx.noFreeze&&(!e.boss||g.time+1e-8>=(e.freezeStarted??-Infinity)+.60)&&(!ctx.cast||e.frozenCast!==ctx.cast.id)){shatter=true;e.frozenUntil=0;e.freezeStack=0;damage=e.boss?damage+Math.round(e.max*.03):Math.max(damage,e.hp);this.stats.shatter++;if(e.boss)this.stats.bossShatters++;this.signal('shatter');this.bursts.push({x:e.x,y:e.y,t:0,kind:'ice',nova:true,novaRadius:54,visualOnly:true})}
   e.firstHitTime??=g.time;const hit=super.hurt(g,e,damage,ox,oy,splash,ctx);if(!hit)return hit;
   this.signal('hit');
   if(e.boss&&g.time+1e-9>=this.bossChargeAt){
    this.charge(2);this.bossChargeAt=g.time+1;
   }
   if(hit.dead)g.onUniqueKill?.(e);
   if(hit.dead&&g.progress.gearRanks.friends&&!ctx.friend)(typeof module==='undefined'?root.SurvivorFriends:require('./friends')).recruit(this,g,e);
   if(hit.dead){if(e.dragon)this.dragonDefeated=true;if(e.boss){this.bossDefeat={x:e.x,y:e.y};}this.signal('kill');if(!e.boss)this.charge(e.role==='elite'?5:1);if(!e.boss){const k=Math.min(6,Math.floor(g.time/20)),band=this.stats.killBands[k]??={s:[],k:[]};band[e.knight?'k':'s'].push(g.time-e.firstHitTime)}this.killTimes.push(g.time);this.killTimes=this.killTimes.filter(t=>g.time-t<=.35);this.stats.peakKills=Math.max(this.stats.peakKills,this.killTimes.length);
    if(e.role==='elite'&&!g.puddingClosed){const reduced=!this.arena&&!this.graveyardDebug,n=reduced?(g.random()<.5?1:2):5;for(let i=0;i<n;i++)g.puddings.push({x:e.x+Math.cos(i*1.26)*35,y:e.y+Math.sin(i*1.26)*35,drop:true,phase:i,xp:reduced?5/n:1})}
    if(e.role==='split')for(let i=0;i<3;i++)this.summon(g,e.x+Math.cos(i*2.1)*32,e.y+Math.sin(i*2.1)*32,'swarm',Math.round(e.max*.25),true)
   }else if(c.freeze&&!ctx.noFreeze&&!shatter&&!frozen&&(!ctx.cast||!(ctx.cast.freezeSeen||=new Set()).has(e))){
    ctx.cast?.freezeSeen?.add(e);
    const need=e.boss?Math.min(30,18+6*(e.freezeResist||0)):e.role==='elite'?12:e.knight?8:5;e.freezeNeed=need;e.freezeStack=(e.freezeStack||0)+1;
    if(e.freezeStack>=need){e.freezeStack=0;e.freezeStarted=g.time;e.frozenUntil=g.time+(e.boss?1.5:c.freezeDuration||2);e.frozenCast=ctx.cast?.id;e.kx=e.ky=0;this.stats.freeze++;if(e.boss){e.freezeResist=(e.freezeResist||0)+1;this.stats.bossFreezes++}this.signal('freeze')}
   }
   // Secondary shatter splash is terminal: can kill but never trigger another shatter or freeze.
   if(shatter&&c.iceBurst&&!ctx.noFreeze){this.stats.synergy++;const radius=c.iceBurstRadius||100,targets=this.enemies.filter(z=>z!==e&&z.hp&&edgeDistance(e,z)<radius).slice(0,10);
    this.bursts.push({x:e.x,y:e.y,t:0,visualOnly:true,nova:true,novaRadius:radius,kind:'ice'});for(const z of targets)this.hurt(g,z,c.base*.8,e.x,e.y,true,{noFreeze:true})}
   return hit
  }
  blast(g,pos,c,factor,radius,cast=null){const n=this.stats.blasts;super.blast(g,pos,c,factor,radius,cast);if(this.stats.blasts>n){this.signal('blast');if(c.freeze&&c.blast)this.stats.synergy++}}
  fire(g,target,c){const ok=super.fire(g,target,c);if(ok)this.signal(c.stormRing?'stormFire':'fire');return ok}
  charge(amount){const value=this.energy+amount;this.energy=value>=100-1e-9?100:value}
  cooldown(g){return Math.max(0,this.ultimateReadyAt-g.time-1e-9)}
  activate(g){if(this.cooldown(g)>0||this.energy<100||!this.hp||this.clear||g.progress.choices.length||this.ultimateBurst)return false;
   this.energy=0;this.ultimateReadyAt=g.time+5;this.stats.ultimate++;this.signal('ultimate');
   if(g.progress.hero==='dorian'){
    g.batUntil=g.time+10;this.ultimateReadyAt=g.batUntil;return true
   }
   const c=this.config(g);
   if(c.weapon==='escape'){g.escapeUntil=g.time+5;return true}
   if(c.weapon==='spin'){g.spinUntil=g.time+5;return true}
   // Preserve pre-v96 ultimate damage independently of normal attack balance.
   for(const [id,power] of Object.entries({'01':.67,'02':1.2,'03':.8,'04':.95,'05':1.5}))if(g.progress.build.selected.has(id))c.direct=power;
   this.ultimateBurst={start:g.time,next:0,c:{...c,pierce:Math.max(3,c.pierce||0)}};
   this.ultimateWave(g);return true
  }
  ultimateWave(g){const u=this.ultimateBurst;if(!u)return;
   if(u.c.weapon==='counter'){
    while(u.next<10&&g.time+1e-8>=u.start+u.next*.5&&!this.clear){
     u.next++;this.stats.ultimateShots++;this.counterBlast(g,u.c,true);
    }
    if(g.time+1e-8>=u.start+5)this.ultimateBurst=null;
    return
   }
   const c=u.c,limit=c.weapon==='blade'||c.weapon==='punch'?3:c.weapon==='orb'?1:5,interval=c.weapon==='punch'?.5:.2;
   while(u.next<limit&&g.time+1e-8>=u.start+u.next*interval){
    const k=u.next++;
    if(c.weapon==='punch'){
     const a=g.attackFaceAngle??({right:0,down:Math.PI/2,left:Math.PI,up:-Math.PI/2})[g.face]??Math.PI/2;
     const cast=this.weaponCast({...c,weapon:'punchWave',range:110,cone:Math.PI/4},true),p=this.spawnShot(g,cast,g,a,c.direct*2);
     if(p){this.punchMotion={at:g.time,angle:a};this.stats.ultimateShots++;this.signal('punchUltimate')}continue
    }
    if(c.weapon==='orb'){
     this.orbPoints=[];this.orbField=null;const cast=this.weaponCast({...c,weapon:'orbVolley',range:285,radius:c.orbRadius,split:false,echo:false},true);
     for(let i=0;i<8;i++){const p=this.spawnShot(g,cast,g,i*Math.PI/4,c.direct*4);if(p)this.stats.ultimateShots++}
     this.signal('orbUltimate');continue
    }
    const cast={id:++this.casts,c,ultimate:true,shots:0,hits:0,blasts:0,perEnemy:new Map(),mark:new Set(),pickups:0};
    this.audit.push(cast);if(this.audit.length>120)this.audit.shift();
    if(c.weapon==='blade'){for(let i=0;i<8;i++){const a=i*Math.PI/4;const p=this.spawnShot(g,cast,g,a,c.direct*2);if(p)this.stats.ultimateShots++}this.signal('bladeUltimate');continue}
    for(let i=0;i<20;i++){const p=this.spawnShot(g,cast,g,i*Math.PI/10+k*Math.PI/50,c.direct*2,false,1.15);if(p)this.stats.ultimateShots++}
    this.bursts.push({x:g.x,y:g.y,t:0,visualOnly:true,nova:true,novaRadius:105,kind:'ultimate'});
   }
   if(u.next===limit&&(c.weapon!=='orb'||!this.shots.some(p=>p.visual==='orb-ultimate')))this.ultimateBurst=null
  }
  startEvent(g){const type=['pudding','swarm'][Math.floor(g.random()*4)];this.eventAt=g.time+27;
   // Removed event slots are no-ops; keep the remaining events' original odds.
   if(!type)return;this.event={type,until:g.time+7};this.stats.events++;this.signal('event');
   if(type==='pudding'&&!g.puddingClosed){const reduced=!this.arena&&!this.graveyardDebug,n=reduced?(g.random()<.2?5:4):14;for(let i=0;i<n;i++){let a=i*Math.PI*2/n,r=70+i%3*40;g.puddings.push({x:clamp(g.x+Math.cos(a)*r,36,2364),y:clamp(g.y+Math.sin(a)*r,42,1968),phase:i,drop:true,xp:14/n})}}
   if(type==='swarm')for(let i=0;i<12;i++){let a=i*Math.PI/6;this.summon(g,g.x+Math.cos(a)*240,g.y+Math.sin(a)*240,'swarm',Math.round(10*Math.min(6,1+E.waveTime(this,g)/25)))}
  }
  tick(g,v,dt){if(!this.hp||this.clear||g.progress.choices.length)return;
   this.charge(1.5*dt);
   if(!this.graveCombat&&(!this.graveyardDebug||this.debugArea===1)&&g.time>=this.eventAt&&E.waveTime(this,g)<115)this.startEvent(g);
   if(this.event&&g.time>=this.event.until)this.event=null;
   this.ultimateWave(g);
   super.tick(g,v,dt);
   if(this.hp&&!this.clear&&this.friends)(typeof module==='undefined'?root.SurvivorFriends:require('./friends')).tick(this,g,dt);
   this.hazards=this.hazards.filter(h=>!h.done&&h.owner.hp);
   this.damagePopups=this.damagePopups.filter(p=>(p.t+=dt)<.7);
   if(this.clear){this.hostile=[];return}this.updateHostile(g,dt);

  }
 }
 const api={BattleV13,BOSS_ROTATION,ATTACK,bossPhase,bossSequence,swordAnchor,swordPolygon,swordOverlap,FIREBALL_SIZE,SWORD_SPIN,attackMultiplier};if(typeof module!=='undefined')module.exports=api;else root.SurvivorBattleV13=api;
})(globalThis);
