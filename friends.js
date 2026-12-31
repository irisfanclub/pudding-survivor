'use strict';
(function(root){
 const grave=typeof module==='undefined'?root.SurvivorGraveyardCombat:require('./graveyard-combat');
 const levels=[[30,5,25],[35,7,30],[40,10,35],[45,12,40],[50,15,45]];
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 const edge=(a,b)=>dist(a,b)-(b.dragon?120:b.archdemon?85:0);
 function recruit(b,g,e){
  const rank=g.progress.gearRanks.friends;
  if(!rank||e.boss||e.friend||e.recruited||e.hp>0)return;
  const [chance,cap,life]=levels[rank-1],friends=b.friends??=[];
  if(friends.length>=cap||g.random()>=chance/100)return;
  e.recruited=true;
  // Revoke missiles belonging to the former hostile, including returning swords.
  b.hostile=b.hostile.filter(p=>p.owner!==e);
  const gc=b.graveCombat;
  if(gc?.curses)gc.curses=gc.curses.filter(p=>p.owner!==e);
  if(gc?.bolts)gc.bolts=gc.bolts.filter(p=>p.owner!==e);
  if(gc?.attacks)gc.attacks=gc.attacks.filter(p=>p.owner!==e);
  const kind=e.graveKind||(e.knight?'slam':e.role==='ranged'?'sword':e.role==='dash'?'dash':'melee');
  const spec=grave.D[kind]||({
   slam:{range:125,damage:25,wind:1.1,interval:6},sword:{range:380,damage:15,wind:.8,interval:4.2},
   dash:{range:260,damage:20,wind:.85,interval:5},melee:{range:36,damage:e.contact||10,wind:.14,interval:.65}
  })[kind];
  friends.push({friend:true,type:e.type,knight:e.knight,graveKind:e.graveKind,kind,
   spec:{...spec,damage:spec.damage*4,wind:spec.wind/2,interval:spec.interval/2},x:e.x,y:e.y,
   speed:(e.speed||spec.speed||139)*1.5,face:e.face||0,hp:1,max:1,age:0,walk:0,born:g.time,until:g.time+life,ready:g.time+.15});
 }
 // Player targets and friendly targets are deliberately never put in this list.
 const eligible=(b,e)=>e&&e.hp>0&&!e.friend&&!e.airborne&&b.enemies.includes(e);
 function strike(b,g,a,e){
  if(!b.clear&&eligible(b,e))b.hurt(g,e,a.spec.damage,a.x,a.y,false,{friend:true,noFreeze:true})
 }
 function move(b,a,x,y){
  if(a.graveKind&&b.graveCombat?.getNav){
   const nav=b.graveCombat.getNav(a.spec.radius);
   Object.assign(a,nav.move(a,x,y))
  }else if(b.arena){
   const flow=typeof module==='undefined'?root.SurvivorStageFlow:require('./stage-flow');
   if(!flow.blocked(b.arena,x,y,13)){a.x=x;a.y=y}
  }else{a.x=x;a.y=y}
 }
 function pursue(b,a,e,dt){
  const distance=dist(a,e),step=Math.min(a.speed*dt,Math.max(0,edge(a,e)-a.spec.range*.48));
  if(step<=0||!distance)return;
  move(b,a,a.x+(e.x-a.x)*step/distance,a.y+(e.y-a.y)*step/distance);
  a.moving=true;a.walk+=dt
 }
 function release(b,g,a,h){
  const k=a.kind,d=a.spec;
  a.lastStrike={time:g.time,angle:h.angle};a.attack=null;
  if(['sword','archer','dash'].includes(k)){
   const length=k==='sword'?330:k==='dash'?260:600;
   a.flight={x:a.x,y:a.y,dx:Math.cos(h.angle),dy:Math.sin(h.angle),left:length,length,seen:new Set()};return
  }
  const center=k==='cart'?h:a,r=d.blast||d.range;
  if(k==='melee'&&eligible(b,h.target)&&edge(a,h.target)<=r){
   strike(b,g,a,h.target);return
  }
  (b.friendFx??=[]).push({x:center.x,y:center.y,r,angle:h.angle,half:d.half||Math.PI,at:g.time});
  for(const e of b.enemies){
   if(!e.hp||edge(center,e)>r)continue;
   const diff=angle(a,e)-h.angle;
   if(d.half&&Math.cos(diff)<Math.cos(d.half))continue;
   strike(b,g,a,e);if(k==='melee')break
  }
 }
 function travel(b,g,a,dt){
  const p=a.flight,k=a.kind,step=Math.min(p.left,dt*(k==='dash'?610:k==='archer'?440:380));
  p.x+=p.dx*step;p.y+=p.dy*step;p.left-=step;
  if(k==='dash'){move(b,a,p.x,p.y);p.x=a.x;p.y=a.y}
  for(const e of b.enemies){
   if(!e.hp||e.airborne||p.seen.has(e)||edge(p,e)>(k==='dash'?40:21))continue;
   strike(b,g,a,e);p.seen.add(e);
   if(k==='archer'){a.flight=null;return}
  }
  if(p.left<=0){
   if(k==='sword'&&!p.back){p.back=true;p.dx*=-1;p.dy*=-1;p.left=p.length;p.seen.clear()}
   else a.flight=null
  }
 }
 function tick(b,g,dt){
  const now=g.time;
  if(b.friendFx)b.friendFx=b.friendFx.filter(f=>now-f.at<.45);
  if(!b.friends?.length)return;
  b.friends=b.friends.filter(a=>{
   if(a.until>now)return true;
   (b.friendFx??=[]).push({x:a.x,y:a.y,fade:true,at:now});return false
  });
  const boss=b.enemies.find(e=>e.boss&&e.hp>0&&!e.airborne&&!e.friend);
  for(const a of b.friends){
   if(b.clear)break;
   a.age=now-a.born;a.moving=false;
   if(a.flight){travel(b,g,a,dt);continue}
   const gap=dist(a,g);
   a.returning=!boss&&(a.returning?gap>180:gap>480);
   if(a.returning){
    if(a.attack){a.attack=null;a.ready=now}
    const nav=a.graveKind&&b.graveCombat?.getNav?.(a.spec.radius);
    const way=nav?.waypoint(a,g)||g,t=angle(a,way),step=Math.min(a.speed*dt,dist(a,way));
    move(b,a,a.x+Math.cos(t)*step,a.y+Math.sin(t));a.moving=true;a.walk+=dt;continue
   }
   if(boss&&a.attack&&a.attack.target!==boss){a.attack=null;a.ready=now}
   if(a.attack&&a.graveKind){if(now>=a.attack.end)release(b,g,a,a.attack);continue}
   let target=boss,best=boss?edge(a,boss):Infinity;
   if(!boss)for(const e of b.enemies)if(e.hp&&!e.airborne&&edge(a,e)<best){best=edge(a,e);target=e}
   const d=a.spec;
   if(!a.graveKind){
    // Maintain contact during the wind-up and re-aim at release.
    const reach=a.kind==='sword'?330:d.range;
    if(a.attack){
     const h=a.attack;
     if(!target){a.attack=null;a.ready=now;continue}
     if(!eligible(b,h.target)||edge(a,h.target)>reach)h.target=target;
     pursue(b,a,h.target,dt);h.angle=angle(a,h.target);
     if(now>=h.end){
      if(edge(a,h.target)<=reach)release(b,g,a,h);
      else {a.attack=null;a.ready=now}
     }
     continue
    }
    if(target&&best<=reach&&now>=a.ready){
     a.attack={target,angle:angle(a,target),start:now,end:now+d.wind};
     a.ready=now+d.interval;continue
    }
    if(target){pursue(b,a,target,dt);continue}
   }
   if(a.kind==='wraith'&&target&&best<=d.range*2&&now>=(a.curseAt||0)){
    a.castPose={time:now,angle:angle(a,target)};a.curseAt=now+4;
    (b.friendFx??=[]).push({x:target.x,y:target.y,r:100,angle:0,half:Math.PI,at:now});
    for(const e of b.enemies)if(eligible(b,e)&&!e.boss&&dist(e,target)<=100){
     e.slowUntil=Math.max(e.slowUntil||0,now+3);e.slowFactor=.35
    }
   }
   if(target&&best<=d.range){
    if(now>=a.ready){
     a.attack={target,x:target.x,y:target.y,angle:angle(a,target),start:now,end:now+d.wind};
     a.ready=now+d.interval;
    }
    continue
   }
   const goal=target||g;if(!target&&dist(a,g)<80)continue;
   const nav=a.graveKind&&b.graveCombat?.getNav?.(d.radius),way=nav?nav.waypoint(a,goal)||goal:goal;
   const t=angle(a,way),s=Math.min(dist(a,way),a.speed*dt);
   move(b,a,a.x+Math.cos(t)*s,a.y+Math.sin(t)*s);a.moving=true;a.walk+=dt
  }
 }
 const api={recruit,tick,levels};if(typeof module==='undefined')root.SurvivorFriends=api;else module.exports=api
})(globalThis);
