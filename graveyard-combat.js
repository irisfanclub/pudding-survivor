'use strict';
(function(root){
 const GA=typeof module!=='undefined'?require('./graveyard-areas'):root.SurvivorGraveyardAreas;
 const C=typeof module!=='undefined'?require('./catacomb-view'):root.SurvivorCatacombView;
 const D=Object.freeze({
  knight:{hp:48,speed:90,damage:25,range:125,interval:6,spawn:1.5,radius:15,half:Math.PI/3,wind:1.1,drop:.25,xp:1},
  archer:{hp:14,speed:135,damage:15,range:600,interval:2.5,spawn:4,radius:12,wind:.8,drop:.35,xp:1},
  cart:{hp:40,speed:60,damage:25,range:700,interval:4,spawn:15,radius:22,wind:1.1,blast:125,drop:1,xp:2},
  wraith:{hp:30,speed:160,damage:25,range:160,interval:4,spawn:12,radius:15,half:Math.PI/2,wind:.8,drop:1,xp:2}
 });
 const HP={1:{knight:195,archer:130},2:{knight:293,archer:195,cart:228,wraith:163}};
 const CAPS={1:{knight:[12,20,30],archer:[3,5,8]},2:{knight:[14,22,31],archer:[4,7,11],cart:[1,2,3],wraith:[1,2,4]}};
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),arc=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
 const inWorld=(x,y,r=0)=>x>=36+r&&y>=42+r&&x<=2364-r&&y<=1968-r;
 function safe(area,x,y,props,r){
  if(!inWorld(x,y,r))return false;
  if(area===1)return !GA.blocked(1,x,y,props,r);
  if(GA.blocked(2,x,y))return false;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;if(GA.blocked(2,x+Math.cos(a)*r,y+Math.sin(a)*r))return false}
  return true
 }
 function lineSafe(block,a,b){const n=Math.max(1,Math.ceil(dist(a,b)/9));for(let i=1;i<=n;i++){const t=i/n;if(block(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t))return false}return true}
 // Navigation fields are shared by enemies with the same clearance.
 // Rebuild from the player's nearest legal point only when needed.
 const STEP=18;
 const graphs=new WeakMap();
 async function prepareNav(area,props,budget=7){
  let cache=graphs.get(props);
  if(!cache){cache=new Map();graphs.set(props,cache)}
  let last=performance.now();
  for(const r of new Set(Object.keys(HP[area]).map(k=>D[k].radius))){
   const key=area+':'+r;
   if(cache.has(key))continue;
   const nav=new Nav(area,props,r,true);
   for(const step of nav.build()){
    if(performance.now()-last>=budget){
     await new Promise(resolve=>setTimeout(resolve,0));last=performance.now()
    }
   }
   cache.set(key,{nodes:nav.nodes,edges:nav.edges})
  }
 }
 class Nav{
  constructor(area,props,r,defer=false){
   this.area=area;this.props=props;this.r=r;this.block=(x,y)=>!safe(area,x,y,props,r);
   this.w=area===2?Math.ceil(1672/STEP):Math.ceil(2400/STEP);this.h=area===2?Math.ceil(941/STEP):Math.ceil(2000/STEP);
   // Path fields belong to each combat. Only the immutable graph is shared.
   const graph=graphs.get(props)?.get(area+':'+r);
   if(graph){this.nodes=graph.nodes;this.edges=graph.edges;return}
   this.nodes=[];this.edges=[];
   if(!defer)for(const step of this.build()){}
  }
  *build(){
   for(let i=0;i<this.w*this.h;i++){
    const x=(i%this.w+.5)*STEP,y=(Math.floor(i/this.w)+.5)*STEP;
    const p=this.area===2?GA.world(x,y):{x,y};
    this.nodes.push(this.block(p.x,p.y)?null:p);
    if(i%128===127)yield;
   }
   for(let i=0;i<this.nodes.length;i++){
    const p=this.nodes[i],a=[];this.edges.push(a);
    if(!p)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
     const x=i%this.w+dx,y=Math.floor(i/this.w)+dy;
     if(x<0||x>=this.w||y<0||y>=this.h)continue;
     const j=y*this.w+x,q=this.nodes[j];
     if(q&&lineSafe(this.block,p,q))a.push(j)
    }
    if(i%32===31)yield;
   }
  }
  nearest(p){const t=this.area===2?GA.pixel(p.x,p.y):p,ix=Math.floor(t.x/STEP),iy=Math.floor(t.y/STEP);let best=-1,s=Infinity;
   for(let r=0;r<=8;r++){for(let y=Math.max(0,iy-r);y<=Math.min(this.h-1,iy+r);y++)for(let x=Math.max(0,ix-r);x<=Math.min(this.w-1,ix+r);x++){const j=y*this.w+x,q=this.nodes[j];if(q&&dist(p,q)<s){best=j;s=dist(p,q)}}if(best>=0&&r>=2)break}return best
  }
  refresh(g){
   const goal=this.nearest(g);if(goal===this.goal&&this.field)return;this.goal=goal;this.field=new Int32Array(this.nodes.length).fill(-1);if(goal<0)return;
   const q=[goal];this.field[goal]=0;for(let n=0;n<q.length;n++)for(const j of this.edges[q[n]])if(this.field[j]<0){this.field[j]=this.field[q[n]]+1;q.push(j)}
  }
  waypoint(e,g){
   if(lineSafe(this.block,e,g))return g;
   this.refresh(g);const i=this.nearest(e);if(i<0||this.field[i]<0)return null;
   const p=this.nodes[i],next=this.edges[i].filter(j=>this.field[j]>=0&&this.field[j]<this.field[i]).sort((a,b)=>this.field[a]-this.field[b])[0];
   if(next!==undefined&&lineSafe(this.block,e,this.nodes[next]))return this.nodes[next];
   return dist(e,p)>2?p:next!==undefined?this.nodes[next]:null
  }
  move(e,x,y){return GA.move(this.block,e.x,e.y,x,y)}
 }
 class Combat{
  constructor(area,props,time,killsAtStart=0){this.area=area;this.props=props;this.started=time;this.killsAtStart=killsAtStart;this.next={};this.nav=new Map();this.curses=[];this.attacks=[];this.bolts=[];this.slashes=[];this.landCursor=0}
  objective(b,g){
   const target=this.area===1?60:100;
   const value=this.area===1?Math.max(0,g.time-this.started):Math.max(0,b.stats.kills-this.killsAtStart);
   const complete=value+1e-8>=target;
   return {target,value:complete?target:Math.floor(value),complete};
  }
  getNav(r){if(!this.nav.has(r))this.nav.set(r,new Nav(this.area,this.props,r));return this.nav.get(r)}
  spawn(b,g,k,v){
   const def=D[k],r=def.radius;let p=null,fallback=null;
   for(let i=0;i<90;i++){
    let x,y;
    if(this.area===2){const land=C.land[(this.landCursor+i)%4],pad=25;({x,y}=GA.world(land[0]+pad+g.random()*(land[2]-land[0]-2*pad),land[1]+pad+g.random()*(land[3]-land[1]-2*pad)))}
    else{
     // Graveyard waves spawn around the active encounter, including the
     // visible screen wherever the 220-unit safety distance permits.
     const a=g.random()*Math.PI*2,d=225+g.random()*(i<65?195:325);
     x=g.x+Math.cos(a)*d;y=g.y+Math.sin(a)*d;
    }
    if(!safe(this.area,x,y,this.props,r)||Math.hypot(g.x-x,g.y-y)<220||b.enemies.some(e=>e.hp&&Math.hypot(e.x-x,e.y-y)<D[e.graveKind].radius+r+12))continue;
    if(this.area===1&&v?.visible&&!v.visible(x,y,-12)){fallback??={x,y};continue}
    p={x,y};this.landCursor=(this.landCursor+i+1)%4;break
   }
   p??=fallback;if(!p)return;
   const hp=HP[this.area][k];
   b.enemies.push({...p,lastSafeX:p.x,lastSafeY:p.y,graveKind:k,type:k==='knight'?'knight':'swordsman',knight:k==='knight',hp,max:hp,speed:def.speed,face:0,age:0,walk:0,flash:0,born:g.time,ready:g.time+.8,actionAt:g.time+.8+g.random()*def.interval,curseAt:g.time+.8+g.random()*8,dropChance:def.drop,dropXp:def.xp/def.drop});b.serial++;
  }
  wave(b,g,v){
   const elapsed=g.time-this.started,band=elapsed<40?0:elapsed<80?1:2;
   for(const [k,cap] of Object.entries(CAPS[this.area])){
    if(g.time+1e-8<(this.next[k]??this.started))continue;
    const n=b.enemies.filter(e=>e.hp&&e.graveKind===k).length,batch=k==='knight'?2+Math.floor(g.random()*2):1;
    for(let i=0;i<Math.min(batch,cap[band]-n);i++)this.spawn(b,g,k,v);
    this.next[k]=g.time+D[k].spawn/(this.area===2?.9:1)
   }
  }
  push(e,x,y){Object.assign(e,this.getNav(D[e.graveKind].radius).move(e,x,y));e.lastSafeX=e.x;e.lastSafeY=e.y}
  slow(g){return this.curses.some(c=>g.time<c.until&&dist(c,g)<=c.radius)?.35:1}
  damage(b,g,e,kind,amount){b.harm(g,amount/1.2,kind,e)}
  resolve(b,g,h){
   const e=h.owner,d=D[e.graveKind];e.lastStrike={time:g.time,angle:h.angle};e.attack=null;e.actionAt=h.start+d.interval;
   if(h.kind==='cart'){
    b.signal('boneImpact');
    if(dist(h,g)<=d.blast+10)this.damage(b,g,e,'boneCart',d.damage);
    b.bursts.push({x:h.x,y:h.y,t:0,visualOnly:true,nova:true,novaRadius:d.blast,kind:'danger'});
   }else if(h.kind==='archer'){
    const a=h.angle;this.bolts.push({x:h.x,y:h.y,vx:Math.cos(a)*440,vy:Math.sin(a)*440,age:0,owner:e,damage:d.damage});
   }else{
    this.slashes.push({...h,until:g.time+.18});
    if(dist(h,g)<=d.range+10&&arc(angle(h,g),h.angle)<=d.half)this.damage(b,g,e,h.kind==='knight'?'boneKnight':'reaperScythe',d.damage);
   }
  }
  tick(b,g,v,dt){
   this.wave(b,g,v);this.slashes=this.slashes.filter(h=>g.time<h.until);this.curses=this.curses.filter(c=>g.time<c.until);
   this.attacks=this.attacks.filter(h=>{if(!h.owner.hp||h.owner.frozenUntil>g.time){h.owner.attack=null;return false}if(g.time>=h.end){this.resolve(b,g,h);return false}return true});
   this.bolts=this.bolts.filter(p=>{const x=p.x,y=p.y;p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(b.segment(g,x,y,p.x,p.y)<=15){this.damage(b,g,p.owner,'crossbow',p.damage);return false}return inWorld(p.x,p.y)});
   for(const e of b.enemies){if(!e.hp)continue;const k=e.graveKind,d=D[k],nav=this.getNav(d.radius);e.age+=dt;e.flash-=dt;
    // Undo any shove from a weapon if it would cross a wall or river.
    if(!lineSafe(nav.block,{x:e.lastSafeX,y:e.lastSafeY},e)){e.x=e.lastSafeX;e.y=e.lastSafeY}
    const ox=e.x,oy=e.y,distTo=dist(e,g),visible=v.visible?v.visible(e.x,e.y,0):true,melee=k==='knight'||k==='wraith';
    const frozen=e.frozenUntil>g.time;
    if(g.time>=e.ready&&!frozen&&!e.attack){
     if(k==='wraith'&&visible&&distTo<=d.range*2&&g.time>=e.curseAt){e.castPose={time:g.time,angle:angle(e,g)};this.curses.push({owner:e,x:g.x,y:g.y,radius:100,until:g.time+3});e.curseAt=g.time+8}
     if((k==='archer'||distTo<=d.range)&&(!melee||visible)&&g.time>=e.actionAt){
      const aim=angle(e,g),h={kind:k,owner:e,x:k==='cart'?g.x:e.x,y:k==='cart'?g.y:e.y,angle:aim,start:g.time,end:g.time+d.wind,radius:k==='cart'?d.blast:d.range,half:d.half};
      e.attack=h;this.attacks.push(h);
     }else if(distTo>(melee?d.range*.78:d.range*.86)){
      const p=nav.waypoint(e,g);
      if(p){const a=angle(e,p),s=Math.min(dist(e,p),d.speed*(e.raised?1.2:1)*dt*(e.slowUntil>g.time?(e.slowFactor||1):1));Object.assign(e,nav.move(e,e.x+Math.cos(a)*s,e.y+Math.sin(a)*s))}
     }
    }
    const drag=Math.exp(-8*dt);if(!frozen&&!e.attack&&g.time>=e.ready)Object.assign(e,nav.move(e,e.x+(e.kx||0)*(1-drag),e.y+(e.ky||0)*(1-drag)));e.kx=(e.kx||0)*drag;e.ky=(e.ky||0)*drag;
    e.moving=Math.hypot(e.x-ox,e.y-oy)>.05;e.walk=e.moving?e.walk+dt:0;
    if(e.moving){const x=e.x-ox,y=e.y-oy;e.face=Math.abs(x)>Math.abs(y)?x<0?2:3:y<0?1:0}
    e.lastSafeX=e.x;e.lastSafeY=e.y;
    // Use the same catalog contact value, phase scaling and guard as Stage 1.
    const catalog=g.progress.catalog,c=catalog.data.combat;
    if(g.time>=e.ready&&!frozen&&!e.attack&&dist(e,g)<c.contactRadius&&b.guard<=0&&(!b.spinning||e.boss)&&!(g.escapeUntil>g.time)){
     const def=catalog.enemies.get(e.type),phase=catalog.data.trial?catalog.data.phases.filter(p=>g.time>=p.at).at(-1):null;
     b.contact(g,e,(phase?Math.round(def.contact*phase.contact):def.contact)*(e.raised?1.5:1));
     b.guard=catalog.data.trial?.65:c.guard;
     if(!b.hp)break;
    }
   }
   // Soft separation with the same footprint-aware movement constraints.
   for(let i=0;i<b.enemies.length;i++)for(let j=0;j<i;j++){
    const a=b.enemies[i],z=b.enemies[j];if(!a.hp||!z.hp)continue;const da=D[a.graveKind],dz=D[z.graveKind],dx=a.x-z.x,dy=a.y-z.y,m=Math.hypot(dx,dy),r=da.radius+dz.radius+5;
    if(m>=r)continue;const x=m?dx/m:1,y=m?dy/m:0,s=Math.min(4,(r-m)*.18);
    for(const [e,d,sign] of [[a,da,1],[z,dz,-1]])if(!e.attack&&g.time>=e.ready&&!(e.frozenUntil>g.time)){Object.assign(e,this.getNav(d.radius).move(e,e.x+x*s*sign,e.y+y*s*sign));e.lastSafeX=e.x;e.lastSafeY=e.y}
   }
   return b.enemies.map(e=>({enemy:e,distance:dist(e,g),visible:v.visible?v.visible(e.x,e.y):true}))
  }
 }
 const api={prepareNav,Combat,D,HP,CAPS,Nav,safe,lineSafe};if(typeof module!=='undefined')module.exports=api;else root.SurvivorGraveyardCombat=api;
})(globalThis);
