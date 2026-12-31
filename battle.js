'use strict';
const BattleDependencies=typeof module!=='undefined'?{...require('./catalog'),...require('./skills'),enemy:require('./enemies')}:{...SurvivorCatalog,...SurvivorSkills,enemy:SurvivorEnemies};
class Battle{
 constructor({registry=BattleDependencies.createRegistry(),catalog=BattleDependencies.defaultCatalog}={}){
  this.registry=registry;this.runtime=new BattleDependencies.SkillRuntime(registry);this.hp=catalog.data.combat.maxHp;this.maxHp=this.hp;
  this.guard=0;this.next=0;this.enemies=[];this.shots=[];this.hits=[];this.serial=0;this.bursts=[];this.effectBudget=1024;this.effectDepth=0
 }
 get cool(){return this.runtime.state('magicBolt').cool} set cool(v){this.runtime.state('magicBolt').cool=v}
 get volley(){return this.runtime.state('magicBolt').volley} set volley(v){this.runtime.state('magicBolt').volley=v}
 spawn(g,v){return BattleDependencies.enemy.spawn(this,g,v)}
 dispatch(trigger,ctx){
  const effects=ctx.spec?.effectsByTrigger?.[trigger];if(!effects?.length||this.effectDepth>=8)return;
  this.effectDepth++;try{for(const config of effects){if(this.effectBudget<=0)break;this.effectBudget--;this.registry.invoke('effects',config.type,{...ctx,config,battle:this})}}finally{this.effectDepth--}
 }
 hurt(g,e,damage,ox,oy,splash=false,ctx={}){
  if(!e.hp||!Number.isFinite(damage)||damage<=0)return null;
  const catalog=g.progress.catalog,c=catalog.data.combat,def=BattleDependencies.enemy.definition(catalog,e);
  e.hp=Math.max(0,e.hp-damage);if(e.hp<1e-8)e.hp=0;
  const a=Math.atan2(e.y-oy,e.x-ox),push=def.knockback*(splash?c.splashPush:1);
  e.kx=Math.cos(a)*push;e.ky=Math.sin(a)*push;e.flash=c.flash;
  const hit={x:e.x,y:e.y,t:0,damage,splash,friend:!!ctx.friend,dead:!e.hp,knight:e.knight};this.hits.push({...hit});this.bursts.push(hit);
  if(!e.hp){
   const reduced=g.progress.catalog.data.trial&&!this.arena&&!this.graveyardDebug&&!e.boss;
   const probability=e.dropChance??(reduced?.3:1);
   if(!g.puddingClosed&&(probability===1||g.random()<probability)){
    // Preserve the first two upgrades, then slow XP growth in the courtyard only.
    const courtyardDrop=reduced&&BattleDependencies.enemy.court(this,g)&&e.dropXp==null;
    if(courtyardDrop)this.courtDrops=(this.courtDrops||0)+1;
    const p={x:Math.max(36,Math.min(2364,e.x)),y:Math.max(42,Math.min(1968,e.y)),phase:0,drop:true,xp:e.dropXp??(courtyardDrop&&this.courtDrops>18 ? .6 : reduced ? 1/.3 : 1)};if(g.debugDropPlacement)Object.assign(p,g.debugDropPlacement(p));g.puddings.push(p)}
  }
  const event={...ctx,battle:this,g,enemy:e,hit,damage,splash};this.dispatch('hit',event);if(hit.dead)this.dispatch('kill',event);return hit
 }
 tick(g,v,dt){
  if(!this.hp||g.progress.choices.length)return;
  const build=g.progress.build,c=g.progress.catalog.data.combat;this.effectBudget=1024;
  this.next-=dt;this.guard-=dt;this.runtime.advance(build,dt);this.bursts=this.bursts.filter(h=>(h.t+=dt)<c.burstLife);
  BattleDependencies.enemy.wave(this,g,v);const candidates=BattleDependencies.enemy.move(this,g,v,dt);if(!this.hp)return;
  this.runtime.update(this,g,candidates,dt);
  this.shots=this.shots.filter(p=>{const spec=p.spec||build.skill(p.skillId||'magicBolt');if(!spec)return false;return this.registry.invoke('projectiles',spec.behavior,{battle:this,g,dt,spec},p)});
  if(this.bursts.length>c.maxBursts)this.bursts.splice(0,this.bursts.length-c.maxBursts);
  this.enemies=this.enemies.filter(e=>e.hp);this.hits=this.hits.filter(h=>(h.t+=dt)<c.hitLife)
 }
}
if(typeof module!=='undefined')module.exports=Battle
