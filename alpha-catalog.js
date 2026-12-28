'use strict';
(function(root){
 const {createCatalog,defaultCatalog}=typeof module!=='undefined'?require('./catalog'):root.SurvivorCatalog;
 const {items}=typeof module!=='undefined'?require('./equipment-data'):root.SurvivorEquipmentData;
 const M=(stat,value)=>({stat,op:'multiply',value});
 // Declarative configuration; mechanics are interpreted by shared cast and event handlers.
 const rules={
 '01':{cast:{count:3,spread:25, direct:.45,interval:1.15},tags:['projectile','spread']},
 '02':{cast:{direct:1.2,pierce:2,interval:1.25},tags:['projectile','pierce']},
 '03':{cast:{direct:.8,chain:2},tags:['projectile','chain']},
 '04':{cast:{direct:.65,blast:.5,blastRadius:.3,interval:1.4,expiryBlast:true},tags:['projectile','blast']},
 '05':{cast:{count:2,direct:.6,orbit:.8,interval:1.35},tags:['projectile','orbit']},
 '06':{cast:{direct:.7,returnDamage:.8,interval:1.4},tags:['projectile','return']},
 '07':{cast:{split:true,directMul:.85},tags:['split','projectile']},
 '08':{cast:{pierce:1,interval:1.15},tags:['pierce']},
 '09':{cast:{chain:1,directMul:.85},tags:['chain']},
 '10':{cast:{spark:true,directMul:.85},tags:['blast']},
 '11':{cast:{homing:true,speedMul:.8},tags:['homing','projectile']},
 '12':{cast:{returnBonus:true,directMul:.85},tags:['return']},
 '13':{cast:{echo:true,interval:1.12},tags:['projectile','echo']},
 '14':{cast:{floor:true,directMul:.8},tags:['ground']},
 '15':{cast:{longshot:true},tags:['projectile','range']},
 '16':{cast:{radiusMul:1.35,directMul:.85},tags:['projectile','pierce']},
 '17':{cast:{slow:true,directMul:.9},tags:['control','ground']},
 '18':{cast:{pickup:true,directMul:.85},tags:['pickup','return']},
 '19':{cast:{killBlast:true},modifiers:[M('xp',.85)],tags:['blast','kill']},
 '20':{cast:{mark:true,interval:1.1},tags:['hit']},
 '21':{cast:{hungry:true},modifiers:[M('speed',.9)],tags:['pickup']},
 '22':{cast:{desperate:true},modifiers:[M('maxHp',.8)],excludes:['28'],tags:['health']},
 '23':{cast:{still:true},excludes:['24'],tags:['blast','movement']},
 '24':{cast:{running:true},excludes:['23'],tags:['movement','range']},
 '25':{cast:{shield:true},modifiers:[M('pickup',.7)],tags:['health']},
 '26':{cast:{shove:true,directMul:.8},tags:['control']},
 '27':{cast:{retaliate:true},modifiers:[M('maxHp',.85)],tags:['health','blast']},
 '28':{cast:{feast:true},modifiers:[M('maxHp',.8)],excludes:['22'],tags:['health']},
 '29':{cast:{mold:true,allMul:.85},tags:['blast','ground']},
 '30':{cast:{snack:true},modifiers:[M('xp',.85)],tags:['pickup','health']}
 };
 const initial=['01','02','04','07','08','09','10','11','14','16','17','19','20','21','23','24','25','26','29'];
 const groups=[{seconds:45,runs:1,ids:['03','12','22','27']},{seconds:90,runs:2,ids:['05','13','28']},{boss:true,runs:3,ids:['06','15','18','30']}];
 const slots=[{type:'core',limit:1,levels:[1]},{type:'technique',limit:2,levels:[2,8]},{type:'relic',limit:2,levels:[5,11]}];
 const equipment=items.map(i=>({...i,...rules[i.id],version:'0.2',unlock:initial.includes(i.id)?0:groups.findIndex(g=>g.ids.includes(i.id))+1}));
 const catalog=createCatalog({equipment,alpha:true,combat:{...defaultCatalog.data.combat,separationRadius:56,separationForce:.5},waves:{...defaultCatalog.data.waves,pattern:["swordsman","swordsman","swordsman","knight","swordsman"],interval:.58,minInterval:.39,acceleration:.003,stepSeconds:29,maxBatch:3,spawnMargin:55},slots,upgrades:defaultCatalog.data.upgrades,skills:[{...defaultCatalog.data.skills[0],damage:24,range:285,cooldown:.27,projectileSpeed:655,effects:[]}],enemies:defaultCatalog.data.enemies.map(e=>({...e,hp:e.knight?44:11}))});
 function validLoadout(ids){if(new Set(ids).size!==ids.length||ids.some(id=>!catalog.equipment.has(id)))return false;return slots.every(s=>ids.filter(id=>catalog.equipment.get(id).type===s.type).length<=s.limit)&&ids.every(id=>!(catalog.equipment.get(id).excludes||[]).some(other=>ids.includes(other)))}
 function compile(ids){const c={count:1,spread:0,direct:1,interval:1,pierce:0,chain:0,directMul:1,speedMul:1,radiusMul:1,allMul:1};for(const id of ids){for(const [k,v] of Object.entries(catalog.equipment.get(id).cast||{})){if(typeof v==='boolean')c[k]=v;else if(['pierce','chain'].includes(k))c[k]+=v;else if(['interval','directMul','speedMul','radiusMul','allMul'].includes(k))c[k]*=v;else c[k]=v}}c.pierce=Math.min(3,c.pierce);c.chain=Math.min(3,c.chain);if(c.returnBonus)c.returnDamage=c.returnDamage?c.returnDamage+.25:.55;return c}
 const api={catalog,initial,groups,slots,compile,validLoadout};if(typeof module!=='undefined')module.exports=api;else root.SurvivorAlphaCatalog=api;
})(globalThis);
