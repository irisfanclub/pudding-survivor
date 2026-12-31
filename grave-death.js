'use strict';
(function(root){
const DUR=7, CUES=[[.17,'rumble'],[2.55,'roar'],[3.87,'blast'],[4.36,'rumble'],[4.46,'shatter'],[4.78,'shatter']];
function frame(t){return t<2.30?'pose-4':t<2.54?'pose-2':t<3.78?'pose-3':t<3.87?'pose-2':t<4.36?'collapse-0':t<4.78?'collapse-1':t<6.65?'collapse-2':'gone'}
function zoom(normal,w,h){return Math.max(normal,Math.min(normal*1.5,w/420,h/410))}
function preload(scene){for(let i=0;i<3;i++)scene.load.image('grave-death-collapse-'+i,'assets__grave-death__collapse-'+i+'.png')}
function create(scene,x,y){
 const W=1280,H=720,key='grave-death-render';if(scene.textures.exists(key))scene.textures.remove(key);
 const tex=scene.textures.createCanvas(key,960,540),c=tex.getContext(),images={};
 for(const n of ['pose-2','pose-3','pose-4','boss_shadow','foot_shadow','fog-0','fog-3','fog-6','fog-9','fog-12'])images[n]=scene.textures.get('grave-intro-'+n).getSourceImage();
 for(let i=0;i<3;i++)images['collapse-'+i]=scene.textures.get('grave-death-collapse-'+i).getSourceImage();
 const sprite=scene.add.image(x,y,key).setDisplaySize(W,H).setOrigin(.5,457/H).setDepth(y+.1);
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,k)=>a+(b-a)*k, ease=(a,b,t)=>{const s=clamp((t-a)/(b-a));return s*s*(3-2*s)}, env=(t,a,b,d,e)=>ease(a,b,t)*(1-ease(d,e,t));
let seed=919;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const p=Array.from({length:160},()=>({a:rand()*Math.PI*2,r:rand(),f:rand(),v:rand(),s:rand(),k:rand()}));
const dust=Array.from({length:20},()=>({a:rand()*Math.PI*2,r:rand(),f:rand(),s:rand()}));
function glow(x,y,r,color,a){if(a<=0)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(.23,'rgba('+color+','+(a*.65)+')');g.addColorStop(1,'rgba('+color+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function oval(x,y,rx,ry,col,a,w){c.save();c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.stroke();c.restore()}
function img(n,x,y,w,h,a=1){c.save();c.globalAlpha=a;c.drawImage(images[n],x,y,w,h);c.restore()}
function spark(x,y,s,a){if(a<=0)return;c.save();c.globalAlpha=a;glow(x,y,s*4,'204,63,255',.62);c.fillStyle='#edbaff';c.beginPath();c.moveTo(x,y-s*1.7);c.lineTo(x+s*.65,y);c.lineTo(x,y+s*1.7);c.lineTo(x-s*.65,y);c.closePath();c.fill();c.restore()}
let dissolveCanvas=null;const shards=Array.from({length:170},()=>({x:rand(),y:rand(),r:rand(),d:rand()}));
function collapse(idx,x,y,a=1){const i=images['collapse-'+idx],b={x:0,y:0,w:i.width,h:i.height};const sw=[515,545,540][idx], sh=b.h*sw/b.w;c.save();c.globalAlpha=a;if(idx===2&&a<.99){if(!dissolveCanvas){dissolveCanvas=document.createElement('canvas');dissolveCanvas.width=600;dissolveCanvas.height=330}let dc=dissolveCanvas.getContext('2d');dc.clearRect(0,0,600,330);dc.globalCompositeOperation='source-over';dc.drawImage(i,b.x,b.y,b.w,b.h,0,0,sw,sh);dc.globalCompositeOperation='destination-out';dc.fillStyle='black';for(const q of shards){let k=clamp((1-a-q.d*.67)*2.6);if(k<=0)continue;dc.beginPath();dc.arc(q.x*sw,q.y*sh,(3+q.r*17)*k,0,Math.PI*2);dc.fill()}dc.globalCompositeOperation='source-over';c.drawImage(dissolveCanvas,0,0,sw,sh,x-sw/2,y-sh,sw,sh)}else c.drawImage(i,b.x,b.y,b.w,b.h,x-sw/2,y-sh,sw,sh);c.restore()}
function draw(t){
 t=clamp(t,0,7);const impact=t-4.36,burst=t-3.87;
 c.setTransform(.75,0,0,.75,0,0);c.clearRect(0,0,W,H);
 const x=640,y=457,power=env(t,.68,2.5,3.86,4.12),fade=1-ease(5.65,6.65,t);
 const spriteRatio=400/(512*1.12);
 c.save();c.translate(x,y);c.scale(spriteRatio,spriteRatio);c.translate(-x,-y);
 // Ambient magic spill on the floor and contact shadows.
 c.save();c.globalCompositeOperation='screen';glow(x,y-27,310,'143,27,235',.19*power);c.restore();
 img('boss_shadow',x-162,y-70,324,95,.83*fade);img('foot_shadow',x-115,y-21,86,23,.8*fade);img('foot_shadow',x+29,y-21,86,23,.8*fade);
 if(burst>=0&&burst<1.1){for(const delay of [0,.13]){let k=clamp((burst-delay)/.95);if(burst<delay)continue;let r=35+435*(1-Math.pow(1-k,2));oval(x,y-4,r,r*.39,'#b334f3',(1-k)*.7,15*(1-k)+2);oval(x,y-4,r,r*.39,'#f5caff',(1-k)*.86,3)}}
 // Existing upright sprites and existing roar pose; original anchor is 412/512.
 let bodyT=t<3.87;let jit=2.5*Math.sin(t*33)*power+4*Math.sin(t*50)*env(t,0,.08,.38,.95);
 if(bodyT){const pose=t<2.30?'pose-4':t<2.54?'pose-2':t<3.78?'pose-3':'pose-2';let sc=1.12;let w=512*sc; c.save();c.translate(x+jit,y);c.rotate(.009*Math.sin(t*31)*env(t,0,.12,3.5,3.9));img(pose,-w/2,-412*sc,w,w);c.restore();
 }else if(t<4.36){collapse(0,x+jit,y)}else if(t<4.78){collapse(1,x,y+2)}else{collapse(2,x,y+2,fade)}
 // Purple energy gathers in the exposed rib cage, not in a new painted character.
 if(power>0){const cy=y-(t<2.54?134:155),pulse=.72+.28*Math.sin(t*18)**2;c.save();c.globalCompositeOperation='screen';glow(x,cy,124,'143,22,250',.72*power);glow(x,cy,54,'236,72,255',.8*power*pulse);glow(x,cy,17,'255,224,255',.92*power*pulse);
 for(let i=0;i<72;i++){let v=p[i],k=(t*(.42+.3*v.v)+v.f)%1,r=(1-k)*(90+125*v.r),a=v.a+k*2.6;let px=x+Math.cos(a)*r,py=cy+Math.sin(a)*r*.82;spark(px,py,1.5+2.5*v.s,power*Math.sin(Math.PI*k)*.9)}
 if(t>1.55){c.strokeStyle='#f0a9ff';c.lineWidth=1.3;for(let i=0;i<5;i++){let v=p[i],a=v.a+t*.18;c.globalAlpha=power*(.30+.55*Math.sin(t*9+i)**2);c.beginPath();c.moveTo(x,cy);for(let j=1;j<=5;j++){let r=j*14; c.lineTo(x+Math.cos(a)*r+Math.sin(t*26+j*13+i)*8,cy+Math.sin(a)*r+Math.cos(t*23+j*7+i)*7)}c.stroke()}}c.restore()}
 // Impact dust drawn in the same perspective, from stored intro fog sprites.
 if(impact>=0){for(let i=0;i<dust.length;i++){const v=dust[i],k=impact-v.f*.24;if(k<0)continue;const a=Math.exp(-k*1.8)*Math.min(1,k*8)*.78,r=75+Math.min(2,k)*(92+100*v.r),sz=76+v.s*75+k*55;let dx=x+Math.cos(v.a)*r,dy=y+Math.sin(v.a)*r*.31-k*16;img(['fog-0','fog-3','fog-6','fog-9','fog-12'][i%5],dx-sz/2,dy-sz/2,sz,sz*.66,a)}
 for(let i=0;i<31;i++){let v=p[i],k=impact-v.f*.13;if(k<0||k>1.65)continue;let r=70+v.r*100+(90+v.r*130)*k,dx=x+Math.cos(v.a)*r,dy=y+Math.sin(v.a)*r*.23-Math.max(0,(110+v.v*130)*k-210*k*k);c.save();c.translate(dx,dy);c.rotate(v.a+k*6);c.globalAlpha=(1-ease(1.1,1.65,k))*.9;c.fillStyle=i%2?'#b6a38b':'#76617f';c.strokeStyle='#493a44';c.lineWidth=1;c.beginPath();c.moveTo(-4-v.s*6,4);c.lineTo(-2,-4-v.s*7);c.lineTo(6+v.s*5,1);c.lineTo(3,6);c.closePath();c.fill();c.stroke();c.restore()}}
 if(t>4.65){c.save();c.globalCompositeOperation='screen';for(let i=0;i<145;i++){const v=p[i],k=(t-4.65-v.f*1.42)/1.35;if(k<=0||k>=1)continue;let r=30+v.r*214+k*34,px=x+Math.cos(v.a)*r+Math.sin(k*4+v.a)*24,py=y-10+Math.sin(v.a)*r*.22-k*(110+160*v.v);spark(px,py,1.1+3.1*v.s,Math.sin(Math.PI*k)*(.55+.45*v.k))}c.restore()}
 c.restore();
 
}
 let last=-1;
 return {sprite,draw(t){const stamp=Math.floor(t*30);if(stamp===last)return;last=stamp;draw(t);tex.refresh()},destroy(){sprite.destroy();if(scene.textures.exists(key))scene.textures.remove(key)}}
}
const api={DUR,CUES,frame,zoom,preload,create};if(typeof module!=='undefined')module.exports=api;else root.SurvivorGraveDeath=api;
})(globalThis);
