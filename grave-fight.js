'use strict';
(function(root){
const node=typeof module!=='undefined',G=node?require('./graveyard-combat'):root.SurvivorGraveyardCombat,A=node?require('./graveyard-areas'):root.SurvivorGraveyardAreas,P=node?require('./graveyard-perspective'):root.SurvivorGraveyardPerspective;
const tau=Math.PI*2,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),offset=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)}),block=(x,y)=>A.blocked(3,x,y),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const footprint=[[-76,0],[76,0],[-57,-34],[57,-34],[0,5],[0,-40]].map(([x,y])=>P.inverse(x,y));
const dragonBlocked=(x,y)=>block(x,y)||footprint.some(p=>block(x+p.x,y+p.y));
const CFG=[{charge:1.5,beam:2.8,turn:10,damage:14,width:68,spikes:18,warn:1.2,life:7,spikeDamage:12,diveR:240,diveDamage:32,lock:1.5,recover:1.5,gap:2.2},{charge:1.2,beam:3.4,turn:12,damage:18,width:86,spikes:24,warn:1,life:10,spikeDamage:16,diveR:300,diveDamage:40,lock:1.75,recover:1.2,gap:1.3}];
// Mouth anchors in the actual 443 px runtime cells, not the original sheets.
// Rear-facing mouths are occluded; their anchors are behind the head/wing.
const chargeM=[[222,273],[144,275],[64,261],[73,238],[221,176],[370,221],[374,268],[0,0]];
const fireM=[[222,280],[129,287],[80,276],[75,257],[221,176],[366,207],[366,270],[0,0]];
const midM=[[163,280],[86,282],[66,273],[78,240],[280,271],[338,271],[362,275],[387,212]];
const facing=(a,n)=>{const p=P.project(Math.cos(a),Math.sin(a));return (Math.round(Math.atan2(-p.x,p.y)/tau*n)+n)%n};
function pose(a,active,previous){const count=active?16:8;let n=facing(a,count);
 // A small deadband stops rapid image/beam flips at sector boundaries.
 if(Number.isInteger(previous)&&previous>=0&&previous<count){const p=P.project(Math.cos(a),Math.sin(a)),delta=Math.atan2(-p.x,p.y)-previous*tau/count;if(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=Math.PI/count+Math.PI/90)n=previous}
 let key=active?'dragon-fire':'dragon-charge',frame=n,flip=false,m;
 if(active&&n%2){key='dragon-mid';const i=(n-1)/2;frame=i<4?i:11-i;m=midM[frame]}
 else{frame=active?n/2:n;const arr=active?fireM:chargeM;m=arr[frame];if(frame===7){frame=1;flip=true;m=[443-arr[1][0],arr[1][1]]}}
 const screenAngle=n*tau/count,world=P.inverse(-Math.sin(screenAngle),Math.cos(screenAngle));
 return {key,frame,flip,m:m.map(v=>v/443),a:Math.atan2(world.y,world.x),n,back:active?n>=6&&n<=10:n>=3&&n<=5}
}
const SIZE=330,ORIGIN=.84;
class Dragon extends G.Combat{
 constructor(b,g,p){super(3,[],g.time);this.boss={...p,dragon:true,boss:true,knight:true,type:'knight',hp:22000,max:22000,phase:1,age:0,flash:0,face:0,speed:157.5};b.enemies=[this.boss];b.bossReached=true;this.index=0;this.clock=0;this.nextCast=.6;this.spikes=[];this.summonAt=0;this.heading=angle(p,g);this.hitSpike=false;this.shake=0;}
 wave(){}
 active(s){return this.clock>=s.at&&this.clock<s.until}
 obstacle(x,y,r=10){return this.spikes.some(s=>this.active(s)&&Math.hypot(x-s.x,y-s.y)<s.r+r)}
 playerMove(ox,oy,x,y){return A.move((u,v)=>{if(block(u,v))return true;if(this.obstacle(u,v)){this.hitSpike=true;return true}return false},ox,oy,x,y)}
 getNav(r=12){const blocked=(x,y)=>block(x,y)||this.obstacle(x,y,r);return {block:blocked,waypoint:(e,g)=>{if(G.lineSafe(blocked,e,g))return g;for(const sign of [-1,1])for(let i=1;i<=4;i++){const q=offset(e,angle(e,g)+sign*i*Math.PI/6,100);if(G.lineSafe(blocked,e,q))return q}return null},move:(e,x,y)=>A.move(blocked,e.x,e.y,x,y)}}
 damage(b,g,e,k,n){super.damage(b,g,e,k,n*(e.raised?1.5:1))}
 resolve(b,g,h){super.resolve(b,g,h);if(h.owner.raised)h.owner.actionAt=h.start+G.D[h.owner.graveKind].interval*.75}
 summon(b,g){for(let i=0;i<6&&b.enemies.length<9;i++){let p;for(let j=0;j<48;j++){const q=offset(this.boss,i*tau/6+j*2.4,190+60*(j%5));if(!block(q.x,q.y)&&!this.obstacle(q.x,q.y,24)&&dist(q,g)>140&&b.enemies.every(e=>dist(q,e)>65)){p=q;break}}if(!p)continue;const k=i<4?'knight':'archer',d=G.D[k],hp=G.HP[2][k]*3;b.enemies.push({...p,lastSafeX:p.x,lastSafeY:p.y,raised:true,graveKind:k,type:i<4?'knight':'swordsman',knight:i<4,hp,max:hp,speed:d.speed*1.2,face:0,age:0,walk:0,flash:0,born:g.time,ready:g.time+1,actionAt:g.time+1+g.random()*d.interval*.75,dropChance:d.drop,dropXp:d.xp/d.drop});b.serial++}}
 // Two opposite exits, perpendicular to the breath where the terrain allows.
 cage(g,cfg){
  const base=angle(this.boss,g)+Math.PI/2;
  const clear=(a,r)=>{const p=offset(g,a,r);return !A.blocked(3,p.x,p.y,[],28)&&!this.obstacle(p.x,p.y,28)};
  for(const turn of [0,1,-1,2,-2,3,-3]){
   const axis=base+turn*Math.PI/8;
   if(![axis,axis+Math.PI].every(a=>[40,80,120,160,200,240,280].every(r=>clear(a,r))))continue;
   const posts=[];
   for(const side of [0,Math.PI])for(let j=2;j<=8;j++){
    const a=axis+side+j*Math.PI/10;
    if(!clear(a,200))continue;
    const p=offset(g,a,200),at=this.clock+cfg.warn;
    if(dist(p,this.boss)<85)continue;
    posts.push({...p,r:25,kind:j%3,warn:this.clock,at,until:at+cfg.charge+cfg.beam+.5,damage:cfg.spikeDamage,emerged:false});
   }
   this.spikes.push(...posts);return
  }
  // At an edge leave the player room to move instead of sealing the wall.
 }
 // Scatter across the full arena, preserving broad gaps and excluding player/boss footprints.
 planSpikes(g,b,cfg){const list=[];for(let i=0;i<cfg.spikes;i++){const r=25+(i%3)*5;let p;for(let j=0;j<900;j++){const q=i===0&&j<4?offset(this.boss,angle(this.boss,g)+clamp((this.orbitRate||0)*cfg.warn,-2.7,2.7),[165,195,145,230][j]):{x:150+g.random()*2100,y:100+g.random()*1800};if(block(q.x,q.y)||[0,1,2,3,4,5,6,7].some(k=>{const z=offset(q,k*tau/8,r+85);return block(z.x,z.y)})||dist(q,g)<135||b.enemies.some(e=>dist(q,e)<r+100)||[...list,...this.spikes].some(s=>dist(q,s)<s.r+r+95))continue;p=q;break}if(!p)continue;const at=this.clock+cfg.warn+Math.floor(i/(cfg.spikes/3))*.45;list.push({...p,r,kind:i%3,at,warn:at-cfg.warn,until:at+cfg.life,damage:cfg.spikeDamage,emerged:false})}this.spikes.push(...list)}
 // One geometry for the sprite, ground warning, beam and damage.
 beamGeometry(c){
  const e=this.boss,active=c.mode==='fire',old=c.beamSample;
  if(old&&old.a===c.a&&old.active===active&&old.x===e.x&&old.y===e.y&&old.width===c.cfg.width)return old.geometry;
  const art=pose(c.a,active,old?.active===active?old.geometry.art.n:undefined),a=art.a,p=P.project(e.x,e.y),mouth={x:p.x+(art.m[0]-.5)*SIZE,y:p.y+(art.m[1]-ORIGIN)*SIZE};
  const dir={x:Math.cos(a),y:Math.sin(a)},forward=P.project(dir.x*64,dir.y*64);
  // The ground contact is vertically below the actual mouth; retain the
  // front/back depth of the body. Height is purely visual.
  const ground={x:mouth.x,y:p.y+forward.y},height=ground.y-mouth.y,start=P.inverse(ground.x,ground.y);
  let len=0;while(len<2200&&!block(start.x+dir.x*(len+5),start.y+dir.y*(len+5)))len+=5;
  const end=offset(start,a,len),half=c.cfg.width/2;
  const strip=(scale=1)=>[offset(start,a-Math.PI/2,half*scale),offset(end,a-Math.PI/2,half*scale),offset(end,a+Math.PI/2,half*scale),offset(start,a+Math.PI/2,half*scale)];
  const geometry={art,mouth,start,end,dir,half,height,poly:strip(),strip,len};
  c.beamSample={a:c.a,active,x:e.x,y:e.y,width:c.cfg.width,geometry};return geometry
 }
 beamHits(q,g){const dx=g.x-q.start.x,dy=g.y-q.start.y,along=dx*q.dir.x+dy*q.dir.y,cross=Math.abs(-dx*q.dir.y+dy*q.dir.x);return q.len>0&&along>=0&&along<=q.len&&cross<=q.half+10}
 begin(b,g,k,cfg){const e=this.boss,a=this.heading;this.cast={kind:k,a,start:this.clock,age:0,cfg,x:e.x,y:e.y,mode:'charge'};if(k==='breath')b.signal('dragonCharge');if(k==='spikes'){if(e.phase===2)this.cage(g,cfg);else this.planSpikes(g,b,cfg);b.signal('dragonCrack')}if(k==='dive')b.signal('dragonWing');if(k==='summon'){this.cast.a=angle(e,g);b.signal('roar')}}
 tick(b,g,v,dt){const e=this.boss,cfg=CFG[e.phase-1];b.enemies=b.enemies.filter(m=>m!==e);const targets=super.tick(b,g,v,dt);b.enemies.unshift(e);e.flash-=dt;e.age+=dt;e.kx=e.ky=0;
 const bearing=angle(e,g);
 if(this.lastBearing!=null&&dt>0)this.orbitRate=.85*(this.orbitRate||0)+.15*Math.atan2(Math.sin(bearing-this.lastBearing),Math.cos(bearing-this.lastBearing))/dt;
 this.lastBearing=bearing;
 const hit=(n,k)=>b.harm(g,n/1.4,k,e);
 if(this.hitSpike||this.spikes.some(s=>this.active(s)&&dist(s,g)<=s.r+12)){hit(cfg.spikeDamage,'boneSpike');this.hitSpike=false}
 if(!e.hp)return targets;
 if(e.phase===1&&e.hp<=e.max/2&&!e.airborne){e.phase=2;this.cast=null;this.index=0;this.nextCast=this.clock+1.5;this.transition=true;this.spikes=this.spikes.filter(s=>s.emerged);this.spikes.forEach(s=>s.until=Math.min(s.until,this.clock));}
 const C=CFG[e.phase-1],t=this.clock+=dt;
 for(const s of this.spikes){if(!s.emerged&&t>=s.at){s.emerged=true;if(dist(s,g)<s.r+14){hit(s.damage,'boneSpike');s.until=t}b.signal('dragonSpike');this.shake=Math.max(this.shake,.12)}}
 this.spikes=this.spikes.filter(s=>t<s.until+.65);
 const frozen=e.frozenUntil>g.time;
 if(frozen&&!e.airborne&&this.cast&&this.cast.kind!=='spikes'){this.cast=null;this.nextCast=t+1}
 if(!frozen||e.airborne){
 if(!this.cast&&t>=this.nextCast){const seq=e.phase===1?['spikes','breath','dive']:['dive','spikes','summon'];let k=seq[this.index++%seq.length];if(k==='summon'&&(t<this.summonAt||b.enemies.length>3))k='breath';this.begin(b,g,k,C)}
 const c=this.cast;
 if(!c){const a=angle(e,g);this.heading=a;const step=dt*157.5*(e.slowUntil>g.time?e.slowFactor:1),p=offset(e,a,Math.min(step,Math.max(0,dist(e,g)-130)));Object.assign(e,A.move(dragonBlocked,e.x,e.y,p.x,p.y))}
 else{const u=c.age=t-c.start,k=c.kind,F=c.cfg;let done=false;
 if(k==='breath'){const diff=Math.atan2(Math.sin(angle(e,g)-c.a),Math.cos(angle(e,g)-c.a)),rate=Math.min(F.turn*Math.PI/180,(e.phase===1?40:50)/Math.max(100,dist(e,g)));c.a+=clamp(diff,-rate*dt,rate*dt);this.heading=c.a;
 if(u>=F.charge&&u<F.charge+F.beam){if(c.mode!=='fire'){c.mode='fire';b.signal('dragonBeam');c.nextSound=t+.65}if(t>=c.nextSound){b.signal('dragonBeam');c.nextSound=t+.65}const q=this.beamGeometry(c);if(this.beamHits(q,g))hit(F.damage,'laserBreath')}
 else if(u>=F.charge+F.beam)c.mode='end';done=u>=F.charge+F.beam+.6}
 if(k==='spikes')done=u>=(e.phase===2?F.warn:F.warn+.9+.3);
 if(k==='summon'){if(u>=.9&&!c.spawned){c.spawned=true;this.summon(b,g);this.summonAt=t+24;b.signal('dragonSummon')}done=u>=1.5}
 if(k==='dive'){const prep=.65,asc=.55,land=prep+asc+F.lock;const dive=.4;
 if(u<prep){c.mode='prep';c.a=angle(e,g)}
 else if(u<prep+asc){c.mode='launch';e.airborne=true;e.height=190*clamp((u-prep)/asc,0,1)}
 else if(u<land){if(!c.target){let q=offset(e,angle(e,g)+clamp((this.orbitRate||0)*.6,-1,1),dist(g,e));if(dragonBlocked(q.x,q.y)){let best={x:e.x,y:e.y};for(let i=0;i<64;i++){const p=offset(q,i*tau/16,60+Math.floor(i/16)*50);if(!dragonBlocked(p.x,p.y)&&dist(p,q)<dist(best,q))best=p}q=best}c.target=q;c.from={x:e.x,y:e.y};c.a=angle(e,q);b.signal('dragonDive')}
 const z=clamp((u-prep-asc)/F.lock,0,1);e.x=lerp(c.from.x,c.target.x,z);e.y=lerp(c.from.y,c.target.y,z);c.mode=u>=land-dive?'drop':'flight';e.height=c.mode==='drop'?190*clamp((land-u)/dive,0,1):190+8*Math.sin(u*12)}
 else{e.airborne=false;e.height=0;c.mode='land';if(!c.landed){c.landed=true;c.target??={x:e.x,y:e.y};e.x=c.target.x;e.y=c.target.y;b.signal('dragonImpact');this.shake=.5;if(dist(c.target,g)<=F.diveR)hit(F.diveDamage,'dragonDive')}done=u>=land+(e.phase===1?F.recover:c.second?2.4:.65)}
 this.heading=c.a}
 if(done){
  this.cast=null;this.nextCast=t+F.gap;e.airborne=false;e.height=0;
  if(e.phase===2&&!frozen){
   if(k==='dive'&&!c.second){
    this.begin(b,g,'dive',F);this.cast.second=true;this.cast.mode='prep'
   }else if(k==='spikes'||k==='summon'){
    this.heading=angle(e,g);this.begin(b,g,'breath',F)
   }
  }
 }
 }
 if(!e.airborne&&dist(e,g)<63)hit(25,'dragonContact')
 }
 if(!e.airborne)targets.push({enemy:e,distance:dist(e,g),visible:v.visible(e.x,e.y,100)});return targets
 }
 draw(f,s,project,b,g,back=f){const e=this.boss,c=this.cast,t=this.clock;
 const ring=(p,r,col,alpha,fill=false)=>{const pts=Array.from({length:48},(_,i)=>{const q=offset(p,i*tau/47,r);return project(q.x,q.y)});if(fill)s.fillStyle(col,alpha*.25).fillPoints(pts,true);s.lineStyle(3,col,alpha).strokePoints(pts,true)};
 const dust=(p,age,n,scale)=>{const q=project(p.x,p.y);for(let i=0;i<n;i++){const a=i*2.399,r=age*scale*(.6+(i%5)*.15),z=Math.sin(Math.min(1,age)*Math.PI)*45;f.fillStyle(i%3?0xa89687:0xd79bff,Math.max(0,1-age)).fillCircle(q.x+Math.cos(a)*r,q.y+Math.sin(a)*r*.48-z,3+i%4)}};
 for(const p of this.spikes){const a=t-p.at;if(t<p.warn)continue;const q=project(p.x,p.y);if(a<0){ring(p,p.r+10,0xf49cff,.9,true);for(let i=0;i<7;i++){const k=i*2.4,v=offset(p,k,p.r+13);const z=project(v.x,v.y);s.lineStyle(3,0xc864ff,.85).lineBetween(q.x,q.y,z.x,z.y)}}else if(a<.6)dust(p,a/.6,14,72);else if(t>=p.until)dust(p,(t-p.until)/.65,16,55)}
 for(const m of b.enemies)if(m.raised){const q=project(m.x,m.y);if(g.time<m.ready){ring(m,46,0xd47bff,.9,true);ring(m,32,0xf3baff,.7)}for(let i=0;i<24;i++){const a=i*2.4+t*2,h=(t*.9+i*.137)%1,x=q.x+Math.cos(a)*(28-10*h),y=q.y-10-h*85+Math.sin(a)*10;f.fillStyle(i%3?0xa23bff:0xffb4ff,.45*(1-h)).fillCircle(x,y,4+5*(1-h));f.fillStyle(0xe4b1ff,.8*(1-h)).fillCircle(x,y,1.8)}}
 if(!c)return;const u=c.age;
 if(c.kind==='breath'&&c.mode!=='end'){const q=this.beamGeometry(c),m=q.mouth,active=c.mode==='fire',layer=q.art.back?back:f;
 s.fillStyle(active?0xa82cff:0xe179ee,active?.35:.15).fillPoints(q.poly.map(p=>project(p.x,p.y)),true).lineStyle(2,0xeab1ff,.8).strokePoints(q.poly.map(p=>project(p.x,p.y)),true);
 if(active){if(q.len>0){
  // Use the same projected polygon as the ground hit area, lifted to
  // mouth height. The beam cannot drift away from the sampled pose.
  const elevated=scale=>q.strip(scale).map(p=>{const z=project(p.x,p.y);return {x:z.x,y:z.y-q.height}});
  const pulse=.04*Math.sin(t*45);
  for(const [scale,col,alpha] of [[1,0x7b20ff,.45],[.8+pulse,0xb437ff,.8],[.5+pulse,0xdd7dff,.95],[.2,0xffe7ff,1]])layer.fillStyle(col,alpha).fillPoints(elevated(scale),true);
  layer.fillStyle(0xffd9ff,.9).fillCircle(m.x,m.y,9);
  for(let i=0;i<30;i++){const z=(t*2+i*.137)%1,side=Math.sin(i*6+t*20)*q.half*.8,p=offset(offset(q.start,q.art.a,z*q.len),q.art.a+Math.PI/2,side),v=project(p.x,p.y);layer.fillStyle(0xffc9ff,.75).fillCircle(v.x,v.y-q.height,2+i%3)}
 }}
 else{const r=8+17*clamp(u/c.cfg.charge,0,1);layer.fillStyle(0xad30ff,.4).fillCircle(m.x,m.y,r*1.6).fillStyle(0xf0a1ff,.85).fillCircle(m.x,m.y,r*.6).fillStyle(0xffffff,.9).fillCircle(m.x,m.y,r*.25);for(let i=0;i<16;i++){const a=i*2.4+t*5,z=r*(1+((i*.37-t*2)%1+1)%1);layer.fillStyle(0xe5afff,.8).fillCircle(m.x+Math.cos(a)*z,m.y+Math.sin(a)*z,2)}}
 }
 if(c.kind==='dive'&&c.target){const F=c.cfg,land=.65+.55+F.lock;if(u<land){ring(c.target,F.diveR,0xffa8e6,.9,true);ring(c.target,42,0xffffff,.8)}else{const age=u-land;if(age<.65){ring(c.target,F.diveR,0xf1b5ff,1-age/.65,true);ring(c.target,F.diveR*age/.65,0xf1b5ff,1-age/.7);ring(c.target,F.diveR*age/.65*.85,0xa22bff,.8);dust(c.target,age/.65,36,180)}}}
 if(c.kind==='summon'&&u<.9){ring(e,150,0xe688ff,.9,true);ring(e,115,0xac35ff,.8)}
 }
}
Dragon.pose=pose;Dragon.facing=facing;Dragon.SIZE=SIZE;Dragon.ORIGIN=ORIGIN;Dragon.CFG=CFG;
if(node)module.exports=Dragon;else root.GraveFight=Dragon;
})(globalThis);
