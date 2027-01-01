'use strict';
(function(root){
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const Base=typeof module!=='undefined'?require('./progression').Progression:Progression;
 const BaseGame=typeof module!=='undefined'?require('./game').Game:Game;
 const saveKey='pudding-survivor-alpha-v1';
 const drainTarget=5000;
 function dorianAvailable(s){return s.stage1Cleared===true}
 function recordDrain(s,g,mode){
  if(mode!=='normal'||g.progress.hero!=='dorian'||!dorianAvailable(s))return false;
  const before=s.dorianDrain||0;
  // Only consume the actual healing once, including fractional HP.
  const amount=g.dorianDrain||0;g.dorianDrain=0;
  s.dorianDrain=Math.min(drainTarget,Math.round((before+amount)*1000)/1000);
  return before<drainTarget&&s.dorianDrain===drainTarget
 }
 const dropIds=['32','friends','33','34'],gated=['05','06','31',...dropIds];
 function drawUnique(s,e,mode,random=Math.random){
  if(mode!=='normal')return null;
  const pool=dropIds.filter(id=>!s.coreUnlocks.includes(id));
  const chance=e.dragon?.25:e.archdemon?.15:e.boss?.05:e.role==='elite'?.01:.0001;
  if(!pool.length||random()>=chance)return null;
  const id=pool[Math.floor(random()*pool.length)];
  s.coreUnlocks.push(id);
  return id
 }
 // Allow only known save fields, never HTML, run state or arbitrary object keys.
 function validate(s){
  // Early v1 saves predate stage progress and weapon unlocks.
  if(s?.version===1)s={stage1Cleared:false,coreUnlocks:[],...s};
  const list=(key,ok)=>Array.isArray(s[key])&&s[key].length<=128&&s[key].every(id=>typeof id==='string'&&ok(id));
  const gear=id=>id==='blood'||id==='iv'||A.catalog.equipment.has(id)||id==='stat-move';
  if(s&&typeof s==='object'){
   for(const key of ['gems','gold'])if(key in s&&(!Number.isSafeInteger(s[key])||s[key]<0))throw Error('Invalid currency');
   if('playerNumber'in s&&s.playerNumber!==0&&(!Number.isInteger(s.playerNumber)||s.playerNumber<100000||s.playerNumber>999999))throw Error('Invalid number');
   if('playerName'in s&&(typeof s.playerName!=='string'||Array.from(s.playerName).length>12||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s.playerName)))throw Error('Invalid name');
  }
  if(!s||('puddingCount'in Object(s)&&(!Number.isSafeInteger(s.puddingCount)||s.puddingCount<0))||s.version!==1||!Number.isSafeInteger(s.runs)||s.runs<0||
    typeof s.stage1Cleared!=='boolean'||('dorianDrain'in s&&(!Number.isFinite(s.dorianDrain)||s.dorianDrain<0||s.dorianDrain>drainTarget))||![null,'ja','en'].includes(s.language)||
    ![s.bgm,s.sfx].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||
    !list('unlocked',gear)||!list('coreUnlocks',id=>gated.includes(id))||
    !list('discovered',id=>gear(id)||gated.includes(id)||/^stat-(power|rate|range|hp|armor|regen|pickup)$/.test(id))||
    ('guideMask'in s&&(!Number.isInteger(s.guideMask)||s.guideMask<0||s.guideMask>31))||
    ['trainingOffered','ultimateTutorialDone','audioV13'].some(k=>k in s&&typeof s[k]!=='boolean'))throw Error('Invalid save');
  const clean={};
  for(const k of [...Object.keys(fresh()),'trainingOffered','ultimateTutorialDone','audioV13'])if(Object.hasOwn(s,k))clean[k]=s[k];
  return load(JSON.stringify(clean))
 }
 function merge(current,incoming){
  const next=validate(incoming);
  for(const k of ['unlocked','coreUnlocks','discovered'])next[k]=[...new Set([...current[k],...next[k]])];
  next.stage1Cleared ||= current.stage1Cleared;
  next.dorianDrain=Math.max(current.dorianDrain||0,next.dorianDrain);
  next.ultimateTutorialDone=!!(current.ultimateTutorialDone||next.ultimateTutorialDone);
  if(current.trainingOffered)next.trainingOffered=true;
  next.guideMask|=current.guideMask;
  next.runs=Math.max(current.runs,next.runs);
  next.puddingCount=Math.max(current.puddingCount||0,next.puddingCount||0);
  if(!next.playerNumber){next.playerNumber=current.playerNumber||0;next.playerName=current.playerName||''}
  for(const key of ['gems','gold'])next[key]=Math.max(current[key]||0,next[key]||0);
  return next
 }
 function store(storage,candidate,replaceDamaged=false,{keepProfile=false,earned=0}={}){
  const raw=storage.getItem(saveKey);
  let next=validate(candidate);
  if(raw!==null){
   let prior;
   try{prior=validate(JSON.parse(raw))}catch(err){if(!replaceDamaged)throw err}
   if(prior){
    next=merge(prior,next);
    // A stale tab updating audio or progress must not undo a newer rename.
    if(keepProfile&&prior.playerNumber){
     next.playerName=prior.playerName;
     next.playerNumber=prior.playerNumber;
    }
   }
  }
  if(!Number.isSafeInteger(earned)||earned<0)throw Error('Invalid run total');
  next.puddingCount=Math.min(Number.MAX_SAFE_INTEGER,next.puddingCount+earned);
  const value=JSON.stringify(next);
  storage.setItem(saveKey,value);
  if(storage.getItem(saveKey)!==value)throw Error('Save not confirmed');
  return next
 }
 async function digest(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 }
 async function backup(s){
  const data=validate(s);
  return JSON.stringify({game:'Pudding Survivor',format:1,data,checksum:await digest(data)},null,2)
 }
 async function restore(raw){
  if(typeof raw!=='string'||raw.length>65536)throw Error('Invalid size');
  const f=JSON.parse(raw);
  if(f?.game!=='Pudding Survivor'||f.format!==1||typeof f.checksum!=='string'||await digest(f.data)!==f.checksum)throw Error('Invalid backup');
  return validate(f.data)
 }
 function fresh(){return {version:1,guideMask:0,unlocked:[...A.initial],discovered:[],runs:0,puddingCount:0,playerName:'',playerNumber:0,gems:0,gold:0,dorianDrain:0,stage1Cleared:false,coreUnlocks:[],language:null,bgm:.6,sfx:.6}}
 const migrateGearId=id=>id==='stat-move'?'24':id;
 function load(raw){try{const s=JSON.parse(raw);if(s?.version!==1)return fresh();return {...fresh(),...s,puddingCount:Number.isSafeInteger(s.puddingCount)&&s.puddingCount>=0?s.puddingCount:0,dorianDrain:Number.isFinite(s.dorianDrain)?Math.min(drainTarget,Math.max(0,s.dorianDrain)):0,unlocked:[...new Set([...A.initial,...(Array.isArray(s.unlocked)?s.unlocked:[]).map(migrateGearId)].filter(id=>A.catalog.equipment.has(id)))],discovered:[...new Set((Array.isArray(s.discovered)?s.discovered:[]).map(migrateGearId).filter(id=>id==="blood"||id==="iv"||A.catalog.equipment.has(id)||gated.includes(id)||/^stat-(power|rate|range|hp|armor|regen|pickup)$/.test(id)))],coreUnlocks:[...new Set([...(Array.isArray(s.coreUnlocks)?s.coreUnlocks:[]),...(s.stage1Cleared===true?['06']:[])].filter(id=>gated.includes(id)))],runs:Number.isSafeInteger(s.runs)&&s.runs>=0?s.runs:0,stage1Cleared:s.stage1Cleared===true,language:['ja','en'].includes(s.language)?s.language:null,bgm:typeof s.bgm==='number'?Math.max(0,Math.min(1,s.bgm)):.6,sfx:typeof s.sfx==='number'?Math.max(0,Math.min(1,s.sfx)):.6}}catch{return fresh()}}
 function stageAvailable(save,stage){return stage===1||stage===2&&save.stage1Cleared===true}
 function recordStageClear(save,{stage,clear,mode}){if(mode!=='normal'||stage!==1||clear!==true||save.stage1Cleared)return false;save.stage1Cleared=true;return true}
 function recordCoreUnlocks(save,{stage,clear,mode,kills,dragonDefeated}){if(mode!=='normal')return [];const unlocked=[];save.coreUnlocks??=[];for(const [id,ok] of [['06',stage===1&&clear===true],['05',kills>=1000],['31',stage===2&&clear===true&&dragonDefeated===true]])if(ok&&!save.coreUnlocks.includes(id)){save.coreUnlocks.push(id);unlocked.push(id)}return unlocked}
 function coreAvailable(save,id){
  if(id==='blood')return dorianAvailable(save);
  if(id==='iv')return dorianAvailable(save)&&save.dorianDrain>=drainTarget;
  return !gated.includes(id)||save.coreUnlocks?.includes(id)||id==='06'&&save.stage1Cleared===true}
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
 const api={drainTarget,recordDrain,dorianAvailable,AlphaProgression,AlphaGame,fresh,load,finish,stageAvailable,recordStageClear,recordCoreUnlocks,coreAvailable,saveKey,dropIds,drawUnique,validate,store,merge,backup,restore};if(typeof module!=='undefined')module.exports=api;else root.SurvivorAlphaProgress=api;
})(globalThis);
