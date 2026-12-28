'use strict';
(function(root){
 class SkillRegistry{
  constructor(){this.attacks=new Map();this.projectiles=new Map();this.effects=new Map();this.targets=new Map()}
  register(map,id,fn){if(this[map].has(id)||typeof fn!=='function')throw Error('Invalid or duplicate '+map+' handler '+id);this[map].set(id,fn);return this}
  invoke(map,id,...args){const fn=this[map].get(id);if(!fn)throw Error('Unknown '+map+' handler '+id);return fn(...args)}
 }
 function createRegistry(){
  return new SkillRegistry()
   .register('targets','nearest',({candidates,range})=>{let target=null,min=range;for(const c of candidates)if(c.visible&&c.distance<min){min=c.distance;target=c.enemy}return target})
   .register('targets','self',({g})=>g)
   .register('attacks','projectile',({battle,g,target,spec,state})=>{
    const charged=spec.chargeEvery>0&&((state.volley+1)%spec.chargeEvery===0);state.volley++;
    battle.shots.push({x:g.x,y:g.y,target,damage:spec.damage*g.progress.factor('damage'),charged,age:0,skillId:spec.id,spec,visual:spec.visual});return true
   })
   .register('projectiles','homingPierce',(ctx,p)=>{
    const {battle,g,dt,spec}=ctx;p.age=(p.age||0)+dt;if(p.age>spec.life)return false;
    const step=spec.projectileSpeed*dt;
    if(p.target){
     const e=p.target;if(!e.hp)return false;
     const x=e.x-p.x,y=e.y-p.y,d=Math.hypot(x,y);
     if(d){p.dx=x/d;p.dy=y/d}else if(!p.dx&&!p.dy){p.dx=1;p.dy=0}
     if(d<step+spec.impactRadius){
      const hit=battle.hurt(g,e,p.damage,g.x,g.y,false,{...ctx,projectile:p});
      p.x=e.x;p.y=e.y;p.first=e;p.target=null;p.remaining=spec.pierceDistance;p.pierces=spec.pierceCount;
      battle.dispatch('impact',{...ctx,projectile:p,enemy:e,hit});return p.pierces>0
     }
    }else{
     p.remaining-=step;
     for(const e of battle.enemies){
      if(!e.hp||e===p.first||p.pierced?.has(e))continue;
      const x=e.x-p.x,y=e.y-p.y,t=Math.max(0,Math.min(step,x*p.dx+y*p.dy));
      if(Math.hypot(x-t*p.dx,y-t*p.dy)<spec.pierceRadius){
       battle.hurt(g,e,p.damage,p.x,p.y,false,{...ctx,projectile:p});
       p.pierces=(p.pierces??1)-1;if(p.pierces<=0)return false;(p.pierced ||= new Set()).add(e)
      }
     }
     if(p.remaining<=0)return false
    }
    p.x+=p.dx*step;p.y+=p.dy*step;return true
   })
   .register('effects','nova',({battle,g,projectile:p,enemy:e,hit,config,...rest})=>{
    if(config.chargedOnly&&!p.charged)return;
    if(hit){hit.nova=true;if(config.radius!==100)hit.novaRadius=config.radius}
    for(const other of battle.enemies)if(other!==e&&Math.hypot(other.x-e.x,other.y-e.y)<=config.radius)battle.hurt(g,other,p.damage*config.damageFactor,e.x,e.y,true,{...rest,battle,g,spec:p.spec||rest.spec})
   })
 }
 class SkillRuntime{
  constructor(registry){this.registry=registry;this.states=new Map()}
  state(id){if(!this.states.has(id))this.states.set(id,{cool:0,volley:0});return this.states.get(id)}
  advance(build,dt){for(const id of build.skillIds)this.state(id).cool-=dt}
  update(battle,g,candidates,dt){
   for(const id of g.progress.build.skillIds){
    const spec=g.progress.build.skill(id),state=this.state(id);if(state.cool>0)continue;
    const ctx={battle,g,candidates,dt,spec,state,range:spec.range*g.progress.factor('range')};
    const target=this.registry.invoke('targets',spec.target,ctx);if(!target)continue;
    if(this.registry.invoke('attacks',spec.handler,{...ctx,target})){state.cool=spec.cooldown/Math.max(.000001,g.progress.factor('rate'));battle.dispatch('cast',{...ctx,target})}
   }
  }
 }
 const api={SkillRegistry,SkillRuntime,createRegistry};if(typeof module!=='undefined')module.exports=api;else root.SurvivorSkills=api
})(globalThis);
