'use strict';
const Progress=typeof module!=='undefined'?require('./progression').Progression:Progression;
const WORLD={w:2400,h:2000}, SPEED=210, PICKUP=48, MAX_PUDDINGS=45;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), len=(x,y)=>Math.hypot(x,y);
class Game {
 constructor(random=Math.random,catalog){this.random=random;this.catalog=catalog;this.reset()}
 reset(){this.spinUntil=0;this.progress=new Progress(this.random,this.catalog);this.x=WORLD.w/2;this.y=WORLD.h/2;this.face='down';this.score=0;this.time=0;this.walk=0;this.moving=false;this.puddings=[];this.effects=[];this.puddings.push({x:this.x,y:this.y-94,phase:0},{x:this.x+110,y:this.y+25,phase:1},{x:this.x-105,y:this.y+40,phase:2});while(this.puddings.length<MAX_PUDDINGS)this.spawn()}
 spawn(){for(let i=0;i<80;i++){const x=70+this.random()*(WORLD.w-140),y=70+this.random()*(WORLD.h-140);if(!this.debugBlocked?.(x,y)&&len(x-this.x,y-this.y)>90 && !this.puddings.some(p=>len(x-p.x,y-p.y)<65)){this.puddings.push({x,y,phase:this.random()*6.28});return true}}return false}
 step(dt,dx,dy,stopPickup=null){this.lastPickupXp=0;if(this.progress.choices.length)return 0;this.time+=dt;const mag=len(dx,dy);let oldX=this.x,oldY=this.y;if(mag>.08){if(Math.abs(dx)>Math.abs(dy))this.face=dx>0?'right':'left';else this.face=dy>0?'down':'up';let f=SPEED*(this.escapeUntil>this.time?2:this.spinUntil>this.time?1.3:1)*this.progress.factor('speed')*dt/Math.max(1,mag);this.x=clamp(this.x+dx*f,36,WORLD.w-36);this.y=clamp(this.y+dy*f,42,WORLD.h-32)}if(this.debugMove){const q=this.debugMove(oldX,oldY,this.x,this.y);this.x=q.x;this.y=q.y}this.moving=len(this.x-oldX,this.y-oldY)>0.02;if(this.moving)this.walk+=dt;else this.walk=0;if(stopPickup?.())return 0;let count=0,refill=0;this.puddings=this.puddings.filter(p=>{if(len(this.x-p.x,this.y-p.y)<PICKUP*this.progress.factor('pickup')){this.score++;if(!p.drop)refill++;count++;this.lastPickupXp+=p.xp??1;this.effects.push({x:p.x,y:p.y,t:0});return false}return true});for(let i=0;i<refill;i++)this.spawn();for(const e of this.effects)e.t+=dt;this.effects=this.effects.filter(e=>e.t<.72);return count}
 frame(){return Math.floor(this.walk/(this.face==='down'?.11:.089))%6}
}
if(typeof module!=='undefined')module.exports={Game,WORLD,SPEED,PICKUP,MAX_PUDDINGS};
