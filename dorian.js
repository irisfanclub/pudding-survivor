'use strict';
(function(root){
 const pi=Math.PI,S=Math.sin,C=Math.cos,ink='#15142a';
 function preload(scene){
  for(const id of ['up','down','left','right','bat','bat-left','bat-right','bat-up'])
   scene.load.spritesheet('dorian-'+id,'assets__dorian__'+id+'.png',{frameWidth:192,frameHeight:192});
  scene.load.image('dorian-idle','assets__dorian-portrait.png');
  for(const id of ['blood','iv'])scene.load.image('dorian-'+id,'assets__dorian__'+id+'.png');
 }
 function pose(p,game,face){
  const remaining=game.batUntil-game.time;
  if(remaining>0){
   p.setTexture(face==='down'?'dorian-bat':'dorian-bat-'+face,Math.floor(game.time/.14)%4).setDisplaySize(138,138).setPosition(0,-137+3*S(10*game.time));
   p.setAlpha(remaining<=2&&Math.floor((2-remaining)*4)%2===0?.4:1);
  }else{
   if(!game.moving&&face==='down')p.setTexture('dorian-idle');
   else p.setTexture('dorian-'+face,game.moving?Math.floor(game.time/.16)%4:1);
   p.setDisplaySize(92,92).setPosition(0,-90)
  }
 }
 root.SurvivorCombatView.registerProjectile('blood',{
  create:s=>s.add.image(0,0,'dorian-blood').setDepth(3000),
  update:(v,p,s)=>v.setDisplaySize(36,36).setPosition(s.projectX(p.x,p.y),s.projectY(p.y,p.x)-37).setRotation(s.projectAngle(p.dy,p.dx)+pi/4)
 });
 // Draw the approved previews in world coordinates, using a local texture for the flexible tubes.
 function paintTools(g){
function oval(x,y,w,h,col,l=0){g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fillStyle=col;g.fill();if(l){g.strokeStyle=ink;g.lineWidth=l;g.stroke()}}
function drop(x,y,s,a=0){
 g.save();g.translate(x,y);g.rotate(a);g.scale(s,s)
 let p=new Path2D('M0 -1.6 C-.2 -.9 -1 -.4 -1 .2 A1 1 0 1 0 1 .2 C1 -.4 .2 -.9 0 -1.6Z')
 g.strokeStyle='#360d29';g.lineWidth=.32;g.stroke(p);g.fillStyle='#a00835';g.fill(p);oval(0,.02,.83,.81,'#ff2145');oval(-.31,-.24,.2,.29,'#fff4d8');g.restore()
}
function burst(t,R){
 if(t<0||t>.92)return
 g.save();let u=t/.92,h=Math.min(1,u*3),r=R*(1-(1-h)**3)
 g.globalAlpha=1-u;
 for(let i=0;i<16;i++){
  let a=i*pi/8+.08*S(i*7),d=r*(.63+.21*C(7*i))+u*26;
  g.save();g.rotate(a);g.translate(0,d);g.scale(1,1+1.4*(1-h));drop(0,0,(7+5*(i%2))*(1-u*u));g.restore()
 }
 if(u<.39){
  let f=S(pi*u/.39);g.beginPath()
  for(let i=0;i<24;i++){let a=i*pi/12,d=f*(i%2?32:104+19*C(i));g.lineTo(C(a)*d,S(a)*d)}
  g.closePath();g.fillStyle='#ff3040';g.fill();g.scale(.67,.67);g.fillStyle='#fff3bd';g.fill()
 }
 g.restore()
}
function tube(x,y,X,Y,k,t,r){
let d=Math.hypot(X-x,Y-y)||1,a=(X-x)/d,b=(Y-y)/d,h=Math.min(82,d*.24)+S(5*t+k)*6;
let p=new Path2D();p.moveTo(x,y);
let end;
for(let j=1;j<=90;j++){let u=j*r/90,m=4*u*(1-u),w=m*(S(6*u+4*t+k)*6+((k%2)?1:-1)*14);
end=[x+(X-x)*u-b*w,y+(Y-y)*u+a*w+m*h];p.lineTo(...end)}
g.save();g.lineCap='round';
function stroke(w,col){g.lineWidth=w;g.strokeStyle=col;g.stroke(p)}
stroke(10,'#101220');stroke(7.4,'#97d3dfdc');stroke(5.2,'#39526ccc');
if(r>=1&&(k==6?t>0:t<0)){g.setLineDash([23,36]);g.lineDashOffset=-(t*156+k*13);stroke(4.6,'#ff2646');g.setLineDash([])}
g.translate(-1,-1.8);stroke(1.2,'#ffffff9c');g.restore();
if(k!=6){g.save();g.translate(...end);g.rotate(Math.atan2(b,a));g.fillStyle='#e4f6ff';g.fillRect(-1,-1.5,13,3);g.fillStyle=ink;g.fillRect(-12,-7,15,14);g.fillStyle='#5ad2da';g.fillRect(-10,-5,11,10);g.fillStyle='#dcffff';g.fillRect(-9,-4,9,3);g.restore()}}
 return {tube,burst,drop}
 }
 function draw(s,game,b){
  const t=game.time,iv=game.progress.gearRanks?.iv,bat=game.batUntil>t;
  if(b.bloodFx)b.bloodFx=b.bloodFx.filter(f=>t-f.at<.92);
  const marked=game.progress.gearRanks?.blood?b.enemies.filter(e=>e.hp&&e.bloodMarks):[];
  const on=game.progress.hero==='dorian'&&(iv||marked.length||b.bloodFx?.length);
  if(!on){s.dorianLayer?.setVisible(false);s.ivStand?.setVisible(false);s.ivHandle?.clear();return}
  const x=s.player.x,y=s.player.y;
  if(!s.dorianLayer){
   const tex=s.textures.createCanvas('dorian-fx',640,640);
   s.dorianLayer=s.add.image(0,0,'dorian-fx');
   s.dorianTools=paintTools(tex.context);
   s.ivHandle=s.add.graphics();
   s.ivStand=s.add.image(0,0,'dorian-iv').setDisplaySize(66,99);
  }
  const layer=s.dorianLayer,tex=layer.texture,g=tex.context,{tube,drop,burst}=s.dorianTools;
  layer.setDisplaySize(1024,1024).setVisible(true).setPosition(x,y).setDepth(iv?s.player.depth-.1:3002);
  g.clearRect(0,0,640,640);g.save();g.scale(.625,.625);g.translate(512-x,512-y);
  const point=e=>{
   const v=s.enemyViews.get(e);
   return {x:v?.x??s.projectX(e.x,e.y),y:(v?.y??s.projectY(e.y,e.x))-(e.boss?65:30)}
  };
  for(const e of marked){
   const p=point(e);if(s.enemyViews.get(e)?.visible===false)continue;
   for(let i=0;i<e.bloodMarks;i++)drop(p.x+12*(i-(e.bloodMarks-1)/2),p.y-(e.boss?58:34),5)
  }
  for(const f of b.bloodFx||[]){
   g.save();g.translate(s.projectX(f.x,f.y),s.projectY(f.y,f.x)-30);g.scale(.5,.5);burst(t-f.at,(f.radius||80)*2);g.restore()
  }
  s.ivHandle.clear();
  const stand=s.ivStand;stand.setVisible(!!iv);
  if(iv){
   if(s.ivRun!==game||s.ivFight!==b||Math.hypot(x-stand.x,y-stand.y)>145){
    s.ivRun=game;s.ivFight=b;s.ivLinks=new Map();s.ivTime=t;stand.setPosition(x+38,y-49)
   }
   const dt=Math.max(0,Math.min(.1,t-s.ivTime)),ease=1-Math.exp(-dt*14);s.ivTime=t;
   stand.setPosition(x+38+Math.max(-5,Math.min(12,(stand.x-x-38)*(1-ease))),y-49+Math.max(-7,Math.min(7,(stand.y-y+49)*(1-ease)))).setDepth(s.player.depth+.1);
   const X=stand.x+10,Y=stand.y+2,links=s.ivLinks;
   const targets=(b.ivTargets||[]).filter(e=>e.hp&&b.enemies.includes(e));
   for(const e of targets)if(!links.has(e))links.set(e,{r:0,k:links.size%5});
   if(!bat){
    const grip=s.ivHandle.setDepth(s.player.depth+.05);
    grip.lineStyle(4,0x15142a,1).lineBetween(stand.x-16,stand.y+3,x+15,y-32);
    grip.lineStyle(2,0x918da1,1).lineBetween(stand.x-16,stand.y+3,x+15,y-32)
   }
   g.translate(X,Y);g.scale(.5,.5);
   for(const [e,l] of links){
    const active=targets.includes(e);
    if(active)Object.assign(l,point(e));
    l.r=Math.min(1,l.r+dt*(active?8:-6));
    if(l.r<=0){if(!active)links.delete(e);continue}
    tube(0,0,(l.x-X)*2,(l.y-Y)*2,l.k,-t,l.r)
   }
   tube(0,0,(x+15-X)*2,(y-(bat?54:34)-Y)*2,6,t,1)
  }
  g.restore();tex.refresh()
 }
 root.SurvivorDorian={preload,pose,draw};
})(globalThis);
