'use strict';
(function(root){
 class Training{
  constructor(g,b){
   this.phase='move';this.distance=0;this.elapsed=0;
   b.training=true;b.guard=Infinity;b.eventAt=Infinity;b.specialMove=()=>false;
   b.cool=Infinity;g.puddingClosed=true;
  }
  wave(g,b,n){
   b.shots.length=0;b.delayed.length=0;b.enemies.length=0;
   for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n,r=n===3?120:91+42*(i%2);
    b.enemies.push({x:g.x+r*Math.cos(a),y:g.y+r*Math.sin(a),type:'swordsman',knight:false,role:'swarm',born:g.time,hp:1,max:1,speed:n===3?96:0,contact:0,face:0,flash:0,age:0,lane:0})
   }
  }
  step(g,b,view,dt,move){
   const x=g.x,y=g.y;
   this.elapsed+=dt;
   const pickup=g.step(dt,move.x,move.y);
   // Keep the training group and the pickup inside the courtyard.
   g.x=Math.max(180,Math.min(2220,g.x));g.y=Math.max(180,Math.min(1820,g.y));
   if(this.phase==='move'){
    this.distance+=Math.hypot(g.x-x,g.y-y);
    if(this.distance>=60){this.wave(g,b,3);this.phase='attack';b.cool=.35;this.elapsed=0}
   }else if(this.phase==='attack'){
    for(const e of b.enemies){
     const d=Math.hypot(e.x-g.x,e.y-g.y);
     if(d>140){e.x=g.x+140*(e.x-g.x)/d;e.y=g.y+140*(e.y-g.y)/d}
    }
    b.tick(g,view,dt);
    if(!b.enemies.some(e=>e.hp)){
     this.phase='pickup';this.elapsed=0;b.cool=Infinity;
     g.puddings.push({x:g.x+72,y:g.y+72,xp:g.progress.need,drop:true,phase:0})
    }
   }else if(this.phase==='pickup'){
    if(pickup){
     b.collected(g,pickup);g.progress.gain(g.lastPickupXp,b.hp,b.maxHp);this.phase='upgrade'
    }else if(this.elapsed>5){
     const p=g.puddings[0],k=Math.min(1,5*dt);p.x+=(g.x-p.x)*k;p.y+=(g.y-p.y)*k
    }
   }else if(this.phase==='upgrade'&&!g.progress.choices.length){
    this.wave(g,b,30);this.phase='ready';b.energy=100
   }else if(this.phase==='burst'){
    b.tick(g,view,dt);
    if(this.elapsed>.65)for(const e of b.enemies)if(e.hp)b.hurt(g,e,e.hp,g.x,g.y,true);
    if(this.elapsed>1.75&&!b.enemies.some(e=>e.hp))this.phase='done'
   }
   if(this.phase!=='ready')b.energy=0;
  }
 }
 function bindButton(button,activate){
  button.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='touch'||button.disabled)return;
   e.preventDefault();activate()
  });
  button.addEventListener('click',e=>{
   if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)return;
   activate()
  })
 }
 const api={Training,bindButton};
 if(typeof module!=='undefined')module.exports=api;else root.IrisTraining=api
})(globalThis)
