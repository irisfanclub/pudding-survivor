'use strict';
(function(root){
 // Cache a soft white silhouette for each actual animation frame, including
 // attack poses. Works with both Canvas and WebGL without tint support.
 function mask(scene,s){
  const f=s.frame,id='ally:'+s.texture.key+':'+f.name;
  if(scene.textures.exists(id))return id;
  const tex=scene.textures.createCanvas(id,160,160),ctx=tex.context;
  ctx.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,16,16,128,128);
  ctx.globalCompositeOperation='source-in';ctx.fillStyle='white';ctx.fillRect(0,0,160,160);
  ctx.globalCompositeOperation='source-over';
  const copy=document.createElement('canvas');copy.width=copy.height=160;
  copy.getContext('2d').drawImage(ctx.canvas,0,0);
  ctx.shadowColor='white';ctx.shadowBlur=12;
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;ctx.drawImage(copy,3*Math.cos(a),3*Math.sin(a));ctx.shadowBlur=i<2?12:0
  }
  tex.refresh();return id
 }
 function sync(scene,v,a,time,project){
  const s=v.enemySprite,r=v.bodySize;
  if(!v.glow){
   v.glow=scene.add.image(0,0,mask(scene,s));v.addAt(v.glow,2);
   v.badge=scene.add.graphics();v.add(v.badge)
  }
  const t=time-a.born,h=-r-9+Math.sin(t*5)*3;
  v.setAlpha(Math.min(1,(a.until-time)*4));
  let lean=0;
  if(!a.graveKind){
   const age=time-a.lastStrike?.time,h=a.attack||(age<.24?a.lastStrike:null);
   if(h){
    const dir=project(Math.cos(h.angle),Math.sin(h.angle)),sign=dir.x>=0?1:-1;
    const progress=a.attack?Math.min(1,(time-h.start)/a.spec.wind):0;
    const swing=a.attack?-Math.sin(progress*Math.PI/2):Math.sin(Math.PI*age/.24);
    lean=sign*swing*.22;
    s.x+=dir.x*swing*10+Math.sin(lean)*r;s.y=-r*.95+dir.y*swing*10;
   }else s.y=-r*.95
  }
  s.setRotation(lean);v.glow.setTexture(mask(scene,s)).setOrigin(.5,.1).setPosition(s.x,s.y).setRotation(lean).setDisplaySize(r*1.25,r*1.25).setAlpha(.83+.16*Math.sin(t*7));
  const fx=v.badge.clear();
  for(let i=0;i<9;i++){
   const u=(t*.87+i*.618)%1;
   fx.fillStyle(0xffffff,Math.sin(Math.PI*u)).fillCircle(Math.cos(i*2.4+t)*r*.34,-r*u,1+i%3)
  }
  for(const [color,k] of [[0x67390b,1.25],[0xffcd28,1]]){
   fx.fillStyle(color,1).fillCircle(-4*k,h,5*k).fillCircle(4*k,h,5*k).fillTriangle(-9*k,h,9*k,h,0,h+10*k)
  }
  fx.fillStyle(0xfffaaf,1).fillCircle(-4,h-2,2);
  const elapsed=time-a.lastStrike?.time;
  if(!a.graveKind&&elapsed<.26){
   const q=elapsed/.26,dir=project(Math.cos(a.lastStrike.angle),Math.sin(a.lastStrike.angle));
   const center=Math.atan2(dir.y,dir.x),end=center-1.25+Math.min(1,q*1.8)*2.5;
   for(let i=0;i<9;i++){
    const u=end-i*.16;
    fx.lineStyle(6-i*.55,i<3?0xffffff:0xffcd28,1-q)
     .lineBetween(40*Math.cos(u),-32+28*Math.sin(u),40*Math.cos(u-.17),-32+28*Math.sin(u-.17))
   }
  }
  if(t<.32)fx.fillStyle(0xffffff,.75*(1-t/.32)).fillCircle(0,-r*.5,r*(.23+t))
 }
 function effects(scene,b,time,project,T){
  if(!b.friends&&!scene.allyFx)return;
  scene.allyFx??=scene.add.graphics().setDepth(2999);
  const f=scene.allyFx.clear();if(b.clear||!b.hp)return;
  for(const a of b.friends||[]){
   const p=a.flight;if(!p||a.kind==='dash')continue;
   const q=project(p.x,p.y),end=project(p.x-25*p.dx,p.y-25*p.dy);
   f.lineStyle(7,0xffc63b,.7).lineBetween(q.x,q.y-38,end.x,end.y-38);
   f.lineStyle(3,0xffffff,1).lineBetween(q.x,q.y-38,end.x,end.y-38)
  }
  for(const e of b.friendFx||[]){
   const q=project(e.x,e.y),u=(time-e.at)/.45;
   if(e.fade){
    for(let i=0;i<24;i++)f.fillStyle(0xffffff,1-u).fillCircle(q.x+Math.cos(i*2.4)*u*55,q.y-38-u*(30+i*3)+Math.sin(i)*25,3*(1-u))
   }else{
    const r=e.r*(.65+.35*u);
    f.lineStyle(5,0xfff5ba,1-u).beginPath();
    for(let i=0;i<=24;i++){
     const t=e.angle+e.half*(i/12-1),p=project(e.x+r*Math.cos(t),e.y+r*Math.sin(t));
     if(!i)f.moveTo(p.x,p.y-15);else f.lineTo(p.x,p.y-15)
    }
    f.strokePath()
   }
  }
 }
 root.SurvivorFriendView={sync,effects}
})(globalThis);
