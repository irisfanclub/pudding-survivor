'use strict';
(function(root){
const TAU=Math.PI*2;const smooth=x=>x*x*(3-2*x);const mix=(a,b,t)=>a+(b-a)*t;let motion='idle',time=0,parts={},config,ctx;
function getKeyframes(t,frames){for(let i=1;i<frames.length;i++)if(t<=frames[i][0])return mix(frames[i-1][1],frames[i][1],smooth((t-frames[i-1][0])/(frames[i][0]-frames[i-1][0])));return frames.at(-1)[1]}
function pose(t,mode){
 const a=t*TAU/1.75,fast=t*TAU/.62,flight=mode==='fly',flap=flight?fast:a;
 const amp=flight?.105:.05,wingScale=1-(1-Math.cos(flap))*(flight?.055:.025);
 let p={bob:-48+Math.sin(flap)*(flight?9:6),shift:flight?Math.sin(t*TAU/3.2)*43:0,tilt:flight?.028*Math.cos(t*TAU/3.2):0,head:Math.sin(a)*.009,wingL:Math.sin(flap)*amp,wingR:-Math.sin(flap)*amp,wingScale,armL:Math.sin(a)*.014,armR:-Math.sin(a)*.018,legL:Math.sin(a)*.009,legR:-Math.sin(a)*.009,sweep:0};
 if(mode==='death'){
  const falter=Math.max(0,1-t/3.6),tremor=Math.sin(t*49)*falter,slump=Math.min(1,Math.max(0,(t-.18)/1.3)),fold=Math.min(1,Math.max(0,(t-.75)/2.4));
  p.bob+=6+tremor*8; p.tilt=-.11*slump+.042*Math.sin(t*10)*falter;
  p.head=-.21*Math.sin(Math.min(1,t/.72)*Math.PI/2)+.34*slump+.04*tremor;
  p.armL=.23*Math.sin(t*8)*falter-.35*slump; p.armR=-.26*Math.sin(t*8+.5)*falter+.41*slump;
  p.wingScale=1-.42*fold; p.wingL=.24*fold+.12*Math.sin(t*13)*falter; p.wingR=-.24*fold-.12*Math.sin(t*13+.6)*falter;
  p.legL=.09*falter; p.legR=-.13*falter;
 }
 if(mode==='sweep'){
  const u=t%2.35;
  p.armR=getKeyframes(u,[[0,0],[.45,-.77],[.67,-.88],[.89,.76],[1.10,.62],[1.65,0],[2.35,0]]);
  p.armL=getKeyframes(u,[[0,0],[.56,.03],[.89,-.12],[1.30,-.03],[1.65,0],[2.35,0]]);
  p.tilt=getKeyframes(u,[[0,0],[.6,-.06],[.87,.09],[1.45,0],[2.35,0]]);
  p.bob+=getKeyframes(u,[[0,0],[.6,4],[.89,-7],[1.45,0],[2.35,0]]);
  p.sweep=u>.72&&u<1.02?Math.sin((u-.72)/.30*Math.PI):0
 }
 return p
}
// Every layer consists only of pixels from the approved PNG. A binary ownership
// map avoids semi-transparent seams and preserves the original pose at rest.
function split(im,cfg=config,target=parts){
 const w=im.naturalWidth,h=im.naturalHeight,src=document.createElement('canvas');src.width=w;src.height=h;
 const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(im,0,0);const data=sc.getImageData(0,0,w,h).data;
 const names=Object.keys(cfg.rig),owner=new Int8Array(w*h);owner.fill(-1);
 const mask=document.createElement('canvas');mask.width=w;mask.height=h;const mc=mask.getContext('2d',{willReadFrequently:true});
 names.forEach((name,k)=>{const poly=cfg.rig[name].mask;if(!poly)return;mc.clearRect(0,0,w,h);mc.beginPath();poly.forEach(([x,y],i)=>i?mc.lineTo(x,y):mc.moveTo(x,y));mc.closePath();mc.fill();const d=mc.getImageData(0,0,w,h).data;
  for(let i=0;i<owner.length;i++)if(owner[i]<0&&d[4*i+3]>=128)owner[i]=k;
 });
 const torso=names.indexOf('torso');for(let i=0;i<owner.length;i++)if(owner[i]<0)owner[i]=torso;
 names.forEach((name,k)=>{const layer=document.createElement('canvas');layer.width=w;layer.height=h;const lc=layer.getContext('2d');const out=lc.createImageData(w,h);
  for(let i=0;i<owner.length;i++)if(owner[i]===k&&data[i*4+3])out.data.set(data.subarray(i*4,i*4+4),i*4);lc.putImageData(out,0,0);const reduced=document.createElement('canvas');reduced.width=Math.ceil(w/2);reduced.height=Math.ceil(h/2);reduced.getContext('2d').drawImage(layer,0,0,reduced.width,reduced.height);target[name]={image:reduced,w,h};
 });
}
function drawPart(name,angle=0,sx=1,pivot=config.rig[name].pivot){const im=parts[name];if(!im)return;ctx.save();ctx.translate(...pivot);ctx.rotate(angle);ctx.scale(sx,1);ctx.drawImage(im.image,-pivot[0],-pivot[1],im.w,im.h);ctx.restore()}
// The approved side and back PNGs retain their original body pixels.
const views={
 side:{file:'boss-side.png',center:[510,625],rig:{
  wingR:{pivot:[612,414],mask:[[570,343],[630,321],[667,267],[682,198],[641,185],[649,139],[651,85],[675,75],[675,0],[1194,0],[1194,648],[1090,648],[1070,730],[855,730],[818,660],[728,626],[720,521],[684,486],[638,475],[630,424],[602,406]]},
  torso:{pivot:[510,625],mask:null}}},
 back:{file:'boss-back.png',center:[639,655],rig:{
  wingL:{pivot:[550,410],mask:[[0,0],[485,0],[485,155],[460,247],[473,302],[522,358],[561,392],[601,440],[576,448],[547,430],[516,425],[486,417],[447,420],[420,454],[410,512],[404,565],[380,541],[348,527],[307,540],[290,603],[252,693],[218,693],[218,668],[0,668]]},
  wingR:{pivot:[731,410],mask:[[800,0],[1199,0],[1199,710],[996,710],[977,642],[960,567],[938,528],[913,561],[891,540],[870,565],[864,515],[852,454],[827,430],[798,433],[774,451],[750,446],[722,454],[686,441],[723,391],[773,350],[807,294],[820,226],[799,162]]},
  torso:{pivot:[639,655],mask:null}}}
};
let direction='front';
function drawDirectionPart(v,name,angle=0,sx=1){
 const im=v.parts[name];if(!im)return;const [x,y]=v.rig[name].pivot;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,1);ctx.drawImage(im.image,-x,-y,im.w,im.h);ctx.restore()
}
function renderDirection(p){
 const v=views[direction==='back'?'back':'side'];if(!v.parts)return;
 ctx.save();ctx.translate(400+p.shift,config.originY+p.bob);ctx.rotate(p.tilt);
 ctx.scale(config.scale*(direction==='right'?-1:1),config.scale);ctx.translate(-v.center[0],-v.center[1]);
 const flight=motion==='fly';
 // Rotate around the wing roots and compress their span at the downstroke.
 // Body, legs, hands and axe are held in the original airborne pose.
 const a=Math.sin(time*TAU/(flight?.62:1.75))*(flight?.085:.035);
 // A slight outward bias keeps each wing firmly overlapping its root.
 const span=1-(1-Math.cos(time*TAU/(flight?.62:1.75)))*(flight?.038:.015);
 if(v.parts.wingL)drawDirectionPart(v,'wingL',a,span);
 drawDirectionPart(v,'wingR',-a,span);
 drawDirectionPart(v,'torso');
 ctx.restore()
}
function renderBoss(p){
 if(direction!=='front'){renderDirection(p);return;}
 ctx.save();ctx.translate(400+p.shift,config.originY+p.bob);ctx.rotate(p.tilt);ctx.scale(config.scale,config.scale);ctx.translate(-config.center[0],-config.center[1]);
 drawPart('wingL',p.wingL,p.wingScale);drawPart('wingR',p.wingR,p.wingScale);
 drawPart('legL',p.legL);drawPart('legR',p.legR);
 drawPart('armL',p.armL);
 const a=config.rig.armR.pivot;drawPart('axe',p.armR,1,a);drawPart('armR',p.armR,1,a);
 drawPart('torso');drawPart('head',p.head);
 ctx.restore();
 if(p.sweep){ctx.save();ctx.globalAlpha=p.sweep*.8;ctx.strokeStyle='#ff903c';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.ellipse(400+p.shift,340+p.bob,195,66,.15,-.30,2.65);ctx.stroke();ctx.strokeStyle='#ffe3a1';ctx.lineWidth=3;ctx.stroke();ctx.restore()}
}

 function prepare(scene){
  if(scene.textures.exists('demon-render'))return;
  config=scene.cache.json.get('demon-rig');
  split(scene.textures.get('demon-front-source').getSourceImage());
  for(const [name,v] of Object.entries(views)){v.parts={};split(scene.textures.get('demon-'+name+'-source').getSourceImage(),v,v.parts)}
  const tex=scene.textures.createCanvas('demon-render',384,384);ctx=tex.getContext();tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
 }
 function draw(scene,e,g,intro=null){
  const tex=scene.textures.get('demon-render');if(!ctx||!tex)return;
  direction=e.motion==='death'?'front':(['front','back','left','right'][e.face]||'front');
  motion=e.motion||'idle';if(motion==='sweep'&&direction!=='front')motion='idle';
  time=motion==='death'?e.deathAge:intro!==null?intro:motion==='sweep'?Math.max(0,g.time-(e.sweepStart||g.time)):e.age;
  const p=pose(time,motion);if(intro!==null){const open=Math.max(0,Math.min(1,(intro-2.2)/.65));p.wingScale=.48+.52*smooth(open);p.wingL=-.22*(1-open);p.wingR=.22*(1-open);if(intro>2.85&&intro<3.6){p.head=-.1;p.armR=-.18;p.armL=.18;p.bob+=Math.sin(intro*35)*5}}const k=276/(1322*config.scale)*1.2;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,384,384);
  ctx.save();
  const sinking=motion==='death'?Math.max(0,Math.min(1,(time-1.05)/2.55)):0;
  if(motion==='death'){ctx.beginPath();ctx.rect(0,0,384,365);ctx.clip()}
  ctx.translate(192-(400+p.shift)*k,365-510*k+390*smooth(sinking));ctx.scale(k,k);renderBoss(p);ctx.restore();tex.refresh()
 }
 root.SurvivorDemonRig={prepare,draw};
})(globalThis);
