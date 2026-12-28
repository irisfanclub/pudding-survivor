'use strict';
(function(root){
 const projectileVisuals=new Map();
 function registerProjectile(id,handler){if(projectileVisuals.has(id)||typeof handler.create!=='function'||typeof handler.update!=='function')throw Error('Invalid projectile visual '+id);projectileVisuals.set(id,handler)}
 registerProjectile('spell',{create:scene=>scene.add.image(0,0,'spell').setOrigin(52/96,.5).setDepth(3000),update:(v,p,scene)=>v.setDisplaySize(96*(p.cast?.ultimate?1.0:p.charged?1.7:1.2),60*(p.cast?.ultimate?1.0:p.charged?1.7:1.2)).setAlpha(p.cast?.ultimate?Math.min(.9,.27+(p.travel||0)/100*.63):1).setPosition(scene.projectX(p.x,p.y),scene.projectY(p.y,p.x)-37).setRotation(scene.projectAngle(p.dy||0,p.dx||0))});
 function syncCombat(fight,syncObjects){
  syncObjects(this.shotViews,fight.shots,p=>projectileVisuals.get(p.visual||'spell').create(this,p),(v,p)=>projectileVisuals.get(p.visual||'spell').update(v,p,this));
  syncObjects(this.hitViews,fight.hits,()=>this.add.graphics().setDepth(2997),(v,h)=>{
   v.clear().setPosition(this.projectX(h.x,h.y),this.projectY(h.y,h.x)-36).setAlpha(Math.max(0,1-h.t*4));
   const r=9+h.t*75;v.fillStyle(0xfff2b9,.9).lineStyle(2,0x56314f,1).beginPath();
   for(let i=0;i<12;i++){const a=i*Math.PI/6,rr=r*(i%2?.26:1);i?v.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):v.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}v.closePath().fillPath().strokePath();
   v.lineStyle(2,0xfff0dc,1);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;v.lineBetween(Math.cos(a)*(r+3),Math.sin(a)*(r+3),Math.cos(a)*(r+11),Math.sin(a)*(r+11))}

  });
  syncObjects(this.burstViews,fight.bursts,h=>{
   const fx=this.add.graphics()
   const label=this.add.text(0,0,h.visualOnly?'':String(Math.round(h.damage)),{fontFamily:'system-ui',fontSize:h.dead?'26px':h.damage>=50?'28px':'19px',fontStyle:'bold',color:h.dead?'#ffe479':h.splash?'#ecc1ff':'#ffffff',stroke:'#301539',strokeThickness:4,resolution:Number(document.getElementById('game')?.dataset.renderScale)||1}).setOrigin(.5,1)
   const group=this.add.container(this.projectX(h.x,h.y),this.projectY(h.y,h.x)-(h.nova?0:35),[fx,label]).setDepth(2999)
   group.fx=fx;group.label=label;return group
  },(v,h)=>{
   const t=h.t/.55,f=v.fx.clear().setScale(1,this.projectionTilt()),fade=Math.max(0,1-t)
   v.label.setPosition(Math.sin(h.x)*13,-(h.knight?66:48)-42*t).setScale(1+.36*Math.sin(Math.min(1,t*4)*Math.PI)).setAlpha(Math.min(1,fade*3))
   if(h.kind==='chain'&&t<.5){const a=this.projectionAngle(),x=h.endX-h.x,y=h.endY-h.y,dx=x*Math.cos(a)-y*Math.sin(a),dy=x*Math.sin(a)+y*Math.cos(a);f.lineStyle(6,0x3179df,fade).beginPath().moveTo(0,0).lineTo(dx*.33-dy*.12,dy*.33+dx*.12).lineTo(dx*.66+dy*.12,dy*.66-dx*.12).lineTo(dx,dy).strokePath();f.lineStyle(2,0xe4ffff,fade).beginPath().moveTo(0,0).lineTo(dx*.33-dy*.12,dy*.33+dx*.12).lineTo(dx*.66+dy*.12,dy*.66-dx*.12).lineTo(dx,dy).strokePath()}
   if(h.nova&&t<.65){
    const r=(h.novaRadius??100)*(1-(1-t/.65)**3),ice=h.kind==='ice',ult=h.kind==='ultimate',danger=h.kind==='danger',outer=ice?0x48bdee:ult?0x8c43fb:danger?0xea2e47:0xff7c22,inner=ice?0xcaf8ff:ult?0xf0a1ff:0xffdf54,opacity=(1-t/.65);
    // Inked expanding impact ring; the center is translucent to preserve enemy readability.
    f.fillStyle(outer,.13*opacity).fillCircle(0,0,r);
    f.lineStyle(4,0x442744,opacity).strokeCircle(0,0,r);f.lineStyle(3,inner,opacity).strokeCircle(0,0,r*.94);
    if(ice){for(let i=0;i<10;i++){const a=i*.628+h.x,rr=r*(.46+i%3*.18),x=Math.cos(a)*rr,y=Math.sin(a)*rr,w=7+4*opacity;f.fillStyle(i%2?0xbeefff:0x72c8f0,opacity).lineStyle(2,0x3a698d,opacity).beginPath().moveTo(x-w,y+3).lineTo(x-2,y-w*1.8).lineTo(x+w,y-3).lineTo(x+3,y+w).closePath().fillPath().strokePath();f.lineStyle(1,0xf9ffff,opacity).lineBetween(x-2,y-w*1.8,x+3,y+w)}}
    else{const count=ult?16:12;for(let i=0;i<count;i++){const a=i*Math.PI*2/count,rr=r*(.62+(i%3)*.10),x=Math.cos(a)*rr,y=Math.sin(a)*rr,w=Math.max(3,r*.085);f.fillStyle(outer,.75*opacity).lineStyle(2,0x4c2c43,opacity).beginPath().moveTo(x-Math.sin(a)*w,y+Math.cos(a)*w).lineTo(x+Math.cos(a)*w*2.5,y+Math.sin(a)*w*2.5).lineTo(x+Math.sin(a)*w,y-Math.cos(a)*w).lineTo(x-Math.cos(a)*w,y-Math.sin(a)*w).closePath().fillPath().strokePath();f.fillStyle(inner,opacity).fillTriangle(x-3,y+2,x+4,y-3,x,y-7)}}
    if(ult){f.lineStyle(2,0xfcc6ff,opacity).strokeCircle(0,0,r*.72);for(let i=0;i<8;i++){const a=i*Math.PI/4;f.lineStyle(3,0xe3a0ff,opacity).lineBetween(Math.cos(a)*r*.4,Math.sin(a)*r*.4,Math.cos(a)*r*.84,Math.sin(a)*r*.84)}}
    else if(!ice&&t<.22){f.fillStyle(inner,.65*opacity).fillCircle(0,0,r*.19)}

   }
   if(h.dead)for(let i=0;i<14;i++){
    const a=i*2.4+h.x,r=(24+i*3)*(1-fade**3)
    const x=Math.cos(a)*r,y=Math.sin(a)*r-22*t;f.fillStyle([0xffde86,0xc056ff,0xffefff][i%3],fade).fillTriangle(x-4,y+2,x+8,y-2,x,y-8)
   }
  })
 }
 root.SurvivorCombatView={syncCombat,registerProjectile};
})(globalThis);
