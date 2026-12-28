'use strict';
const ProgressionDeps=typeof module!=='undefined'?{...require('./catalog'),...require('./build')}:{...SurvivorCatalog,...SurvivorBuild};
const UPGRADES=ProgressionDeps.defaultCatalog.data.upgrades;
class Progression{
 constructor(random=Math.random,catalog=ProgressionDeps.defaultCatalog){this.random=random;this.catalog=catalog;this.build=new ProgressionDeps.Build(catalog);this.level=1;this.xp=0;this.need=5;this.choices=[];this.ranks={};}
 factor(id){const u=this.catalog.upgrades.get(id);return this.build.playerFactor(id,1+(this.ranks[id]||0)*(u?.amount||0))}
 gain(n,hp,maxHp){this.xp+=n;this.offer(hp,maxHp)}
 offer(hp,maxHp){
  if(this.choices.length||this.xp<this.need)return false;
  this.xp-=this.need;this.level++;this.need=5+2*(this.level-1)
  const pool=this.catalog.data.upgrades.filter(u=>u.kind!=='heal'||hp<maxHp)
  const count=Math.min(3,pool.length);for(let i=0;i<count;i++){const k=Math.floor(this.random()*pool.length);this.choices.push(pool.splice(k,1)[0])}
  return true
 }
 syncHealth(battle){const next=Math.max(1,Math.round(this.catalog.data.combat.maxHp*this.factor('maxHp')));battle.hp=Math.max(0,Math.min(next,battle.hp+next-battle.maxHp));battle.maxHp=next}
 setEquipment(ids,battle){if(!this.build.setEquipment(ids))return false;if(battle)this.syncHealth(battle);return true}
 choose(id,battle){
  if(!this.choices.some(u=>u.id===id))return false;
  const upgrade=this.catalog.upgrades.get(id);if(!upgrade)return false;
  if(upgrade.kind==='heal')battle.hp=Math.min(battle.maxHp,battle.hp+Math.round(battle.maxHp*upgrade.amount*Math.max(0,this.factor('heal'))))
  else{
   this.ranks[id]=(this.ranks[id]||0)+1;
   if(upgrade.kind==='maxHp')this.syncHealth(battle)
  }
  this.choices=[];this.offer(battle.hp,battle.maxHp);return true
 }
}
if(typeof module!=='undefined')module.exports={Progression,UPGRADES}
