'use strict';
(function(root){
 const COURT_BOSS_AT=75;
 const court=(b,g)=>g.progress.catalog.data.trial&&!b.arena&&!b.graveyardDebug&&!b.graveCombat&&g.progress.stage===1;
 const waveTime=(b,g)=>court(b,g)?Math.min(g.time,COURT_BOSS_AT)*120/COURT_BOSS_AT+Math.max(0,g.time-COURT_BOSS_AT):g.time;
 function definition(catalog,e){return catalog.enemies.get(e.type)||catalog.enemies.get(e.knight?'knight':'swordsman')}
 function phaseHp(phases,time){const a=phases.filter(p=>time>=p.at).at(-1)||phases[0],z=phases.find(p=>p.at>time);return z?a.hp+(z.hp-a.hp)*(time-a.at)/(z.at-a.at):a.hp}
 const courtHp=[1,1.5,1.7,2.2,3,4.5,4.5].map((hp,i)=>({at:i*20,hp}));
 function spawn(b,g,v,position){
  const catalog=g.progress.catalog,w=catalog.data.waves,phase=catalog.data.trial?catalog.data.phases.filter(p=>waveTime(b,g)>=p.at).at(-1):null,serial=b.serial++,def=catalog.enemies.get(phase?(serial%phase.knightEvery===phase.knightEvery-1?'knight':'swordsman'):w.pattern[serial%w.pattern.length]),knight=def.knight;
  if(b.graveyardDebug&&!knight)return null;
  let a=b.serial===1?0:b.serial===2?Math.PI:g.random()*Math.PI*2;
  if(catalog.data.alpha)a=b.serial*2.4+(g.random()-.5)*.65;
  const dx=Math.cos(a),dy=Math.sin(a),r=(v.edgeDistance?v.edgeDistance(g.x,g.y,dx,dy):Math.min(((dx>0?v.x+v.w:v.x)-g.x)/dx,dy===0?Infinity:((dy>0?v.y+v.h:v.y)-g.y)/dy))+w.spawnMargin;
  // Keep the original spawn direction unless it would place a new enemy too close.
  if(catalog.data.trial&&!position&&(!Number.isFinite(r)||Math.hypot(dx*r,dy*r)<100)){
   position=locate(g,v,a)||{x:g.x+dx*Math.max(100,Number.isFinite(r)?r:100),y:g.y+dy*Math.max(100,Number.isFinite(r)?r:100)};
  }
  if(b.debugBlocked?.(position?.x??g.x+dx*r,position?.y??g.y+dy*r))return null;
  b.enemies.push({x:position?.x??g.x+dx*r,y:position?.y??g.y+dy*r,knight,...(catalog.data.alpha?{lane:((b.serial%7)-3)*.14}:{}),hp:phase?Math.round(def.hp*phaseHp(court(b,g)?courtHp:catalog.data.phases,waveTime(b,g))):def.hp,max:phase?Math.round(def.hp*phaseHp(court(b,g)?courtHp:catalog.data.phases,waveTime(b,g))):def.hp,speed:catalog.data.alpha?def.speed*(.78+b.serial%5*.055)*(phase?.speed||1):def.speed,contact:phase?Math.round(def.contact*phase.contact):undefined,face:0,flash:0,age:0,born:g.time,type:def.id});if(b.decorateEnemy)b.decorateEnemy(b.enemies.at(-1),g,serial);return b.enemies.at(-1)
 }
 function wave(b,g,v){const w=g.progress.catalog.data.waves;if(b.next<=0){const phase=g.progress.catalog.data.trial?g.progress.catalog.data.phases.filter(p=>waveTime(b,g)>=p.at).at(-1):null;const batch=phase?phase.batch:Math.min(w.maxBatch,(g.progress.catalog.data.alpha&&b.serial%6===0?2:1)+Math.floor(g.time/w.stepSeconds));for(let i=0;i<batch&&b.enemies.length<(b.horde?enemyCap(b):w.maxEnemies);i++)b.spawn(g,v);b.next=phase?phase.interval*(court(b,g)&&g.time<25 ? .85 : 1):b.serial===1?w.firstInterval:Math.max(w.minInterval,w.interval-g.time*w.acceleration)}}
 // Stage 4: bounded, off-screen reinforcements; no changes to enemy stats.
 const HORDE_CAP=76, TAU=Math.PI*2, arc=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const enemyCap=b=>(b.graveyardDebug||b.graveCombat||b.arena?HORDE_CAP:60)-(b.bossReached?0:1);
 function offscreen(v,x,y,pad=0){return v.visible?!v.visible(x,y,pad):x<v.x-pad||x>v.x+v.w+pad||y<v.y-pad||y>v.y+v.h+pad}
 function heading(g){return {right:0,down:Math.PI/2,left:Math.PI,up:-Math.PI/2}[g.face]??0}
 function room(g,a){const x=Math.cos(a),y=Math.sin(a);return Math.min(Math.abs(x)<1e-8?Infinity:((x>0?2368:32)-g.x)/x,Math.abs(y)<1e-8?Infinity:((y>0?1968:42)-g.y)/y)}
 function escapeHeading(g,preferred){if(room(g,preferred)>350)return preferred;let best=preferred,score=-Infinity;for(let i=0;i<16;i++){const a=i*TAU/16,r=room(g,a);if(r<350)continue;const q=Math.min(r,700)-arc(a,preferred)*100;if(q>score){score=q;best=a}}return best}
 function locate(g,v,desired,allow=()=>true){
  let best=null,score=Infinity;
  for(let i=0;i<72;i++){const a=desired+(i===0?0:Math.ceil(i/2)*(i%2?1:-1)*TAU/72);if(!allow(a))continue;
   const dx=Math.cos(a),dy=Math.sin(a),edge=v.edgeDistance?v.edgeDistance(g.x,g.y,dx,dy):Math.min(Math.abs(dx)<1e-8?Infinity:((dx>0?v.x+v.w:v.x)-g.x)/dx,Math.abs(dy)<1e-8?Infinity:((dy>0?v.y+v.h:v.y)-g.y)/dy);
   const r=Math.max(270,edge+78),x=g.x+dx*r,y=g.y+dy*r;
   if(x<32||x>2368||y<42||y>1968||!offscreen(v,x,y,52))continue;
   const err=arc(a,desired);if(err<score){best={x,y,a};score=err;if(err<1e-7)break}
  }return best
 }
 function safeSummon(g,x,y,minDistance=100){
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  let px=clamp(x,32,2368),py=clamp(y,42,1968);
  if(Math.hypot(px-g.x,py-g.y)>=minDistance)return {x:px,y:py};
  const a=Math.atan2(y-g.y,x-g.x),r=Math.max(minDistance,Math.hypot(x-g.x,y-g.y));
  for(let i=0;i<36;i++){const t=a+(i===0?0:Math.ceil(i/2)*(i%2?1:-1)*TAU/36);
   px=clamp(g.x+Math.cos(t)*r,32,2368);py=clamp(g.y+Math.sin(t)*r,42,1968);
   if(Math.hypot(px-g.x,py-g.y)>=minDistance-1e-7)return {x:px,y:py}
  }return null
 }
 function hordeState(){return {next:16,active:null,index:0,recycleAt:0,peak:0,events:[],recycled:0,recycledForward:0,maxAlive:0}}
 function reinforce(b,g,v){
  const h=b.horde;if(!h||!g.progress.catalog.data.trial)return;
  if(g.time>=h.next&&!h.active){
   const phase=g.progress.catalog.data.phases.filter(p=>waveTime(b,g)>=p.at).at(-1);
   // Extra arrivals target ~2–3x the usual rate during the event; boss phase uses a longer, sparse surge.
   const late=Math.min(3,Math.floor(Math.max(0,waveTime(b,g)-120)/18));
   const duration=waveTime(b,g)>=120?12.5+late:1.5,count=waveTime(b,g)>=120?12+late:Math.max(3,Math.round(duration*phase.batch/phase.interval*1.08));
   const event={time:g.time,pattern:['ring','pincer','wave'][h.index++%3],planned:count,spawned:0,skipped:0};
   h.events.push(event);h.active={event,remaining:count,next:g.time,until:g.time+duration,duration,escape:escapeHeading(g,heading(g))};h.next=g.time+18
  }
  const a=h.active;
  if(a){
   if(g.time>a.until||!a.remaining){a.event.skipped+=a.remaining;h.active=null}
   else if(g.time>=a.next){
    const escape=escapeHeading(g,a.escape),i=a.event.planned-a.remaining;
    // Ring reserves a 100-degree escape sector; pincer attacks from the flanks; wave is one-sided.
    const desired=a.event.pattern==='ring'?escape+Math.PI+(i/Math.max(1,a.event.planned-1)-.5)*Math.PI*1.35:a.event.pattern==='pincer'?escape+(i%2?1:-1)*(Math.PI/2+Math.floor(i/2)%3*.18):escape+Math.PI+(i%5-2)*.23;
    const allowed=t=>arc(t,escape)>=Math.PI*5/18&&(a.event.pattern==='ring'||arc(t,desired)<=Math.PI/3);
    const pos=locate(g,v,desired,allowed)||locate(g,v,desired,t=>arc(t,escape)>=Math.PI*5/18);
    if(pos&&b.enemies.length<enemyCap(b)){if(spawn(b,g,v,pos))a.event.spawned++;else a.event.skipped++}
    else a.event.skipped++;
    a.remaining--;a.next+=a.duration/a.event.planned
   }
  }
  // Recycle distant normal enemies only. Replacement retains HP/type/stats, not projectiles or attacks.
  if(g.time>=h.recycleAt){h.recycleAt=g.time+.42;
   const range=Math.max(680,Math.hypot(v.w/2,v.h/2)+230),front=escapeHeading(g,heading(g));
   let n=0;
   for(let i=0;i<b.enemies.length&&n<3;i++){
    const e=b.enemies[i];if(!e.hp||e.boss||e.role==='elite'||!offscreen(v,e.x,e.y,145)||Math.hypot(e.x-g.x,e.y-g.y)<range)continue;
    const desired=front+(h.recycled%3-1)*.80,old=Math.atan2(e.y-g.y,e.x-g.x);
    const pos=locate(g,v,desired,t=>arc(t,old)>Math.PI/3&&arc(t,front)<Math.PI/2);
    if(!pos||b.debugBlocked?.(pos.x,pos.y))continue;
    const fresh={...e,x:pos.x,y:pos.y,age:0,born:g.time,face:0,flash:0,kx:0,ky:0,telegraph:null,dash:null,thrownSword:null,recoverUntil:0,actionAt:g.time+1.5};
    b.enemies[i]=fresh;e.hp=0; // invalidate old projectile targets without calling hurt/kill
    b.hazards=b.hazards.filter(z=>z.owner!==e);b.hostile=b.hostile.filter(z=>z.owner!==e);
    h.recycled++;if(arc(pos.a,front)<Math.PI/2)h.recycledForward++;n++
   }
  }
  h.maxAlive=Math.max(h.maxAlive,b.enemies.length)
 }
 function move(b,g,v,dt){
  const c=g.progress.catalog.data.combat,candidates=[];
  for(const e of b.enemies){
   const ox=e.x,oy=e.y;
   const frozen=e.frozenUntil>g.time;
   const drag=Math.exp(-c.knockbackDrag*dt);if(!frozen&&!e.telegraph&&!e.dash){e.x+=(e.kx||0)*(1-drag);e.y+=(e.ky||0)*(1-drag);}e.kx=(e.kx||0)*drag;e.ky=(e.ky||0)*drag;
   e.age+=dt;e.flash-=dt;let x=g.x-e.x,y=g.y-e.y,d=Math.hypot(x,y)||.001;
   if(g.progress.catalog.data.alpha&&!e.boss){
    if(e.lane===undefined){e.lane=((b.serial%7)-3)*.14;e.speed*=.78+(b.serial%5)*.055}
    const turn=e.lane*Math.min(1,Math.max(0,(d-55)/130))*Math.cos(e.age*1.65);
    const old=x;x=x*Math.cos(turn)-y*Math.sin(turn);y=old*Math.sin(turn)+y*Math.cos(turn)
   }
   if(!frozen&&!b.specialMove?.(g,e,dt,d)&&d>c.stopRadius){e.face=Math.abs(x)>Math.abs(y)?(x<0?2:3):(y<0?1:0);const speed=e.speed*(e.slowUntil>g.time?(e.slowFactor||1):1);e.x+=x/d*dt*speed;e.y+=y/d*dt*speed}
   if(b.debugMove){const q=b.debugMove(ox,oy,e.x,e.y);e.x=q.x;e.y=q.y;d=Math.hypot(g.x-e.x,g.y-e.y)}
   candidates.push({enemy:e,distance:d,visible:v.visible?v.visible(e.x,e.y):e.x>v.x&&e.x<v.x+v.w&&e.y>v.y&&e.y<v.y+v.h})
   if(!frozen&&!e.telegraph&&d<c.contactRadius&&b.guard<=0&&(!b.spinning||e.boss)&&!(g.escapeUntil>g.time)){if(b.contact)b.contact(g,e,e.contact??definition(g.progress.catalog,e).contact);else b.hp=Math.max(0,b.hp-definition(g.progress.catalog,e).contact);b.guard=g.progress.catalog.data.trial?.65:c.guard;if(!b.hp)return candidates}
  }
  for(let i=0;i<b.enemies.length;i++)for(let j=0;j<i;j++){
   let a=b.enemies[i],z=b.enemies[j],x=a.x-z.x,y=a.y-z.y,d=Math.hypot(x,y);
   if(d>0&&d<c.separationRadius){let push=(c.separationRadius-d)*c.separationForce/d;if(!(a.frozenUntil>g.time)&&!a.telegraph&&!a.dash){const q=b.debugMove?.(a.x,a.y,a.x+x*push,a.y+y*push);a.x=q?.x??a.x+x*push;a.y=q?.y??a.y+y*push}if(!(z.frozenUntil>g.time)&&!z.telegraph&&!z.dash){const q=b.debugMove?.(z.x,z.y,z.x-x*push,z.y-y*push);z.x=q?.x??z.x-x*push;z.y=q?.y??z.y-y*push}}
  }
  return candidates
 }
 const api={COURT_BOSS_AT,court,waveTime,definition,spawn,wave,move,phaseHp,reinforce,hordeState,enemyCap,locate,offscreen,safeSummon,escapeHeading,HORDE_CAP};if(typeof module!=='undefined')module.exports=api;else root.SurvivorEnemies=api;
})(globalThis);
