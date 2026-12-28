'use strict';
(function(root){
 const {defaultCatalog}=typeof module!=='undefined'?require('./catalog'):root.SurvivorCatalog;
 const matches=(m,s)=>!(m.skill&&m.skill!==s.id)&&!(m.tag&&!s.tags?.includes(m.tag));
 class Build{
  constructor(catalog=defaultCatalog){this.catalog=catalog;this.selected=new Set();this.compile()}
  valid(ids){
   for(const id of ids){const d=this.catalog.equipment.get(id);if(!d||!(d.requiresAll||[]).every(v=>ids.has(v))||(d.requiresAny?.length&&!d.requiresAny.some(v=>ids.has(v)))||(d.excludes||[]).some(v=>ids.has(v)))return false}
   const reached=new Set();let changed=true;
   while(changed){changed=false;for(const id of ids){if(reached.has(id))continue;const d=this.catalog.equipment.get(id);if((d.requiresAll||[]).every(v=>reached.has(v))&&(!d.requiresAny?.length||d.requiresAny.some(v=>reached.has(v)))){reached.add(id);changed=true}}}
   return reached.size===ids.size
  }
  setEquipment(ids){const next=new Set(ids);if(!this.valid(next))return false;const previous=this.selected;this.selected=next;try{this.compile()}catch(error){this.selected=previous;this.compile();throw error}return true}
  equip(id){return this.setEquipment([...this.selected,id])}
  unequip(id){return this.setEquipment([...this.selected].filter(v=>v!==id))}
  compile(){
   const items=[...this.catalog.equipment.values()].filter(e=>this.selected.has(e.id));
   this.activeSynergies=[...this.catalog.synergies.values()].filter(s=>(s.requiresAll||[]).every(id=>this.selected.has(id))&&(!s.requiresAny?.length||s.requiresAny.some(id=>this.selected.has(id)))&&!(s.excludes||[]).some(id=>this.selected.has(id)));
   const active=[...items,...this.activeSynergies],modifiers=active.flatMap(d=>d.modifiers||[]),skills=new Set(this.catalog.data.defaultSkills);
   for(const d of active)for(const id of d.grantSkills||[])skills.add(id);
   for(const d of active)for(const id of d.disableSkills||[])skills.delete(id);
   this.skillIds=[...skills];this.playerModifiers=new Map();
   for(const m of modifiers)if((m.scope||'player')==='player'){if(!this.playerModifiers.has(m.stat))this.playerModifiers.set(m.stat,[]);this.playerModifiers.get(m.stat).push(m)}
   this.skillCache=new Map();
   for(const id of this.skillIds){
    const skill=this.catalog.skills.get(id),copy={...skill,effects:[...(skill.effects||[])]};
    const local=modifiers.filter(m=>m.scope==='skill'&&matches(m,skill));
    for(const key of new Set(local.map(m=>m.stat))){if(!Number.isFinite(copy[key]))throw Error('Non-numeric skill stat '+key);copy[key]=this.apply(copy[key],local.filter(m=>m.stat===key))}
    for(const d of active)for(const effect of d.effects||[])if(matches(effect,skill))copy.effects.push(effect);
    const effectsByTrigger={};for(const effect of copy.effects)(effectsByTrigger[effect.trigger] ||= []).push(effect);
    copy.effectsByTrigger=effectsByTrigger;this.skillCache.set(id,copy)
   }
  }
  apply(base,mods){if(!mods?.length)return base;let add=0,mul=1;for(const m of mods){if(m.op==='add')add+=m.value;else mul*=m.value}return (base+add)*mul}
  playerFactor(id,base){return this.apply(base,this.playerModifiers.get(id))}
  skill(id){return this.skillCache.get(id)}
 }
 const api={Build};if(typeof module!=='undefined')module.exports=api;else root.SurvivorBuild=api
})(globalThis);
