'use strict';
(function(root){
 const data={
  upgrades:[
   {id:'damage',name:'Spell Power',symbol:'✦',description:'Magic damage +20%',amount:.20,kind:'stat'},
   {id:'rate',name:'Rapid Fire',symbol:'ϟ',description:'Attack speed +15%',amount:.15,kind:'stat'},
   {id:'speed',name:'Swift Steps',symbol:'➤',description:'Movement speed +10%',amount:.10,kind:'stat'},
   {id:'range',name:'Long Reach',symbol:'◎',description:'Attack range +15%',amount:.15,kind:'stat'},
   {id:'pickup',name:'Pudding Magnet',symbol:'◉',description:'Pickup radius +25%',amount:.25,kind:'stat'},
   {id:'maxHp',name:'Vitality',symbol:'♥',description:'Maximum HP +20%',amount:.20,kind:'maxHp'},
   {id:'heal',name:'Sweet Recovery',symbol:'✚',description:'Recover 30% of maximum HP',amount:.30,kind:'heal'}
  ],
  skills:[{id:'magicBolt',handler:'projectile',behavior:'homingPierce',target:'nearest',tags:['magic','projectile'],visual:'spell',damage:1,cooldown:.38,range:245,projectileSpeed:490,life:1.8,impactRadius:11,pierceRadius:21,pierceCount:1,pierceDistance:215,chargeEvery:3,effects:[{type:'nova',trigger:'impact',chargedOnly:true,radius:100,damageFactor:1}]}],
  defaultSkills:['magicBolt'],equipment:[],synergies:[],
  enemies:[{id:'swordsman',knight:false,hp:2,speed:139,contact:10,knockback:29},{id:'knight',knight:true,hp:6,speed:85,contact:20,knockback:13}],
  waves:{pattern:['swordsman','knight','swordsman'],interval:1.12,minInterval:.56,acceleration:.008,firstInterval:.35,stepSeconds:20,maxBatch:4,maxEnemies:80,spawnMargin:112},
  combat:{maxHp:100,guard:.85,contactRadius:32,stopRadius:14,separationRadius:37,separationForce:.45,knockbackDrag:15,flash:.12,splashPush:.65,hitLife:.25,burstLife:.55,maxBursts:64}
 };
 function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v)}return v}
 function index(items,label){const m=new Map();for(const d of items){if(!d?.id||m.has(d.id))throw Error('Invalid or duplicate '+label+' id: '+d?.id);m.set(d.id,d)}return m}
 function createCatalog(overrides={}){
  const d=freeze({...structuredClone(data),...structuredClone(overrides)});
  const c={data:d,upgrades:index(d.upgrades,'upgrade'),skills:index(d.skills,'skill'),equipment:index(d.equipment,'equipment'),synergies:index(d.synergies,'synergy'),enemies:index(d.enemies,'enemy')};
  for(const id of d.defaultSkills)if(!c.skills.has(id))throw Error('Unknown starting skill '+id);
  for(const id of d.waves.pattern)if(!c.enemies.has(id))throw Error('Unknown wave enemy '+id);
  for(const item of [...d.equipment,...d.synergies]){
   for(const id of [...(item.requiresAll||[]),...(item.requiresAny||[]),...(item.excludes||[])])if(!c.equipment.has(id))throw Error('Unknown equipment reference '+id);
   for(const id of [...(item.grantSkills||[]),...(item.disableSkills||[])])if(!c.skills.has(id))throw Error('Unknown skill reference '+id);
   for(const m of item.modifiers||[])if(!['add','multiply'].includes(m.op)||!Number.isFinite(m.value)||!m.stat||(m.scope&&!['player','skill'].includes(m.scope)))throw Error('Invalid modifier in '+item.id);
  }
  for(const item of [...d.skills,...d.equipment,...d.synergies])for(const e of item.effects||[])if(!e.type||!['cast','impact','hit','kill'].includes(e.trigger))throw Error('Invalid effect '+item.id);
  return c
 }
 const api={createCatalog,defaultCatalog:createCatalog()};if(typeof module!=='undefined')module.exports=api;else root.SurvivorCatalog=api;
})(globalThis);
