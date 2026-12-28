'use strict';
(function(root){
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const Base=typeof module!=='undefined'?require('./progression').Progression:Progression;
 const BaseGame=typeof module!=='undefined'?require('./game').Game:Game;
 const saveKey='pudding-survivor-alpha-v1';
 function fresh(){return {version:1,unlocked:[...A.initial],discovered:[],runs:0,language:null,bgm:.6,sfx:.6}}
 function load(raw){try{const s=JSON.parse(raw);if(s?.version!==1)return fresh();return {...fresh(),...s,unlocked:[...new Set([...A.initial,...(Array.isArray(s.unlocked)?s.unlocked:[])].filter(id=>A.catalog.equipment.has(id)))],discovered:(Array.isArray(s.discovered)?s.discovered:[]).filter(id=>A.catalog.equipment.has(id)),runs:Number.isSafeInteger(s.runs)&&s.runs>=0?s.runs:0,language:['ja','en'].includes(s.language)?s.language:null,bgm:typeof s.bgm==='number'?Math.max(0,Math.min(1,s.bgm)):.6,sfx:typeof s.sfx==='number'?Math.max(0,Math.min(1,s.sfx)):.6}}catch{return fresh()}}
 function finish(save,result){if(result.mode==='test')return [];if(result.seconds>=90||result.clear)save.runs++;const unlocked=[];for(const g of A.groups)if(save.runs>=g.runs||g.seconds&&result.seconds>=g.seconds||g.boss&&result.boss){for(const id of g.ids)if(!save.unlocked.includes(id)){save.unlocked.push(id);unlocked.push(id)}}return unlocked}
 class AlphaProgression extends Base{
  constructor(random,unlocked){super(random,A.catalog);this.unlocked=unlocked;this.rerolls=1;this.history=[];this.fraction=0;this.equipType=null}
  setEquipment(ids,battle){if(!A.validLoadout(ids)||!super.setEquipment(ids))return false;if(battle){const ratio=battle.hp/battle.maxHp;const next=Math.round(100*this.factor('maxHp'));battle.maxHp=next;battle.hp=Math.min(next,Math.max(ratio>0?1:0,Math.round(next*ratio)))}this.history.push([...ids]);return true}
  gain(n,hp,maxHp){this.fraction+=n*this.factor('xp');const xp=Math.floor(this.fraction+1e-9);this.fraction-=xp;super.gain(xp,hp,maxHp)}
  fill(hp,maxHp){
   const ids=[...this.build.selected],eq=A.catalog.equipment;
   const options=[];const acquired=A.slots.find(s=>s.type!=='core'&&s.levels.includes(this.level));const exchange=this.level>=14&&(this.level-14)%3===0;
   if(acquired||exchange){const types=acquired?[acquired.type]:A.slots.filter(s=>s.type!=='core').map(s=>s.type);let pool=[...eq.values()].filter(i=>types.includes(i.type)&&this.unlocked.includes(i.id)&&!ids.includes(i.id)).map(i=>{
    const same=ids.filter(id=>eq.get(id).type===i.type);const slot=A.slots.find(s=>s.type===i.type);
    const replacements=same.length>=slot.limit?same.filter(old=>A.validLoadout([...ids.filter(id=>id!==old),i.id])):A.validLoadout([...ids,i.id])?[null]:[];
    return {...i,id:'gear:'+i.id,gearId:i.id,replacements,symbol:i.type==='technique'?'✦':'◇'}
   }).filter(i=>i.replacements.length);
   const tags=new Set(ids.flatMap(id=>eq.get(id).tags));for(const pred of [i=>i.tags.some(t=>tags.has(t)),i=>!i.tags.some(t=>tags.has(t)),()=>true]){let a=pool.filter(pred);if(!a.length)a=pool;if(!a.length)break;let i=a[Math.floor(this.random()*a.length)];options.push(i);pool=pool.filter(x=>x!==i)}
   }
   const upgrades=A.catalog.data.upgrades.filter(u=>u.kind!=='heal'||hp<maxHp);this.normal=[];for(let i=0;i<3&&upgrades.length;i++)this.normal.push(upgrades.splice(Math.floor(this.random()*upgrades.length),1)[0]);
   this.choices=[...options,...this.normal.slice(0,3-options.length)];
   this.canSkip=options.length>0&&exchange;return true
  }
  offer(hp,maxHp){if(this.choices.length||this.xp<this.need)return false;this.xp-=this.need;this.level++;this.need=5+2*(this.level-1);return this.fill(hp,maxHp)}
  reroll(hp,maxHp){if(!this.rerolls||!this.choices.length)return false;this.rerolls--;return this.fill(hp,maxHp)}
  skip(){if(!this.canSkip)return false;this.choices=this.normal;this.canSkip=false;return true}
  choose(id,battle,replace){const option=this.choices.find(i=>i.id===id);if(!option)return false;if(!option.gearId)return super.choose(id,battle);if(!option.replacements.includes(replace))return false;const ids=[...this.build.selected].filter(i=>i!==replace);if(!this.setEquipment([...ids,option.gearId],battle))return false;this.choices=[];this.offer(battle.hp,battle.maxHp);return true}
 }
 class AlphaGame extends BaseGame{
  constructor(random,unlocked){super(random,A.catalog);this.unlocked=unlocked;this.progress=new AlphaProgression(random,unlocked)}
  reset(){super.reset();if(this.unlocked)this.progress=new AlphaProgression(this.random,this.unlocked)}
  collectRemote(p){const i=this.puddings.indexOf(p);if(i<0)return false;this.puddings.splice(i,1);this.score++;this.effects.push({x:p.x,y:p.y,t:0});if(!p.drop)this.spawn();return true}
 }
 const api={AlphaProgression,AlphaGame,fresh,load,finish,saveKey};if(typeof module!=='undefined')module.exports=api;else root.SurvivorAlphaProgress=api;
})(globalThis);
