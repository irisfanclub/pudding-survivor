'use strict';
(function(root){
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const P=typeof module!=='undefined'?require('./alpha-progress'):root.SurvivorAlphaProgress;
 const {createCatalog}=typeof module!=='undefined'?require('./catalog'):root.SurvivorCatalog;
 const BaseGame=typeof module!=='undefined'?require('./game').Game:Game;
 const categories=[{type:'core',ids:['01','02','03','04']},{type:'technique',ids:['11','13','17']},{type:'relic',ids:['25','30','24']}];
 const ids=categories.flatMap(c=>c.ids);
 // The v0.2 archive remains untouched. Trial versions of relics are distinct definitions.
 const names={
 '01':['三叉の魔石','Fork Crystal','3方向に魔法弾','1発の威力が低い','Fire 3 bolts','Lower damage per bolt'],
 '02':['貫通の短剣','Piercing Dagger','敵2体を追加貫通','貫通後は威力低下','Pierce 2 extra foes','Damage decreases after each pierce'],
 '03':['雷の指輪','Storm Ring','敵から敵へ2回連鎖','単体火力が低い','Chain twice','Lower single-target damage'],
 '04':['爆炎の宝珠','Blast Orb','着弾時に爆発','発射間隔 +40%','Blast on impact','Fire interval +40%'],
 '11':['分裂の魔導書','Splitting Tome','1射の初命中で2発分裂','分裂弾は低威力','Split into 2 bolts on first hit per cast','Weaker split bolts'],
 '13':['反響の鏡','Echo Mirror','3射に1回、追加2〜3発','発射間隔 +6%','2–3 extra bolts every 3 casts','Fire interval +6%'],
 '17':['氷結の杖','Frost Wand','通常5〜12射・ボス18〜30射で凍結 → 粉砕','直撃威力 −10%','Freeze: 5–12 casts on mobs, 18–30 on bosses; then shatter','Direct damage −10%'],
 '25':['守護の盾','Ward Shield','12秒に1回、攻撃無効','回収範囲 −30%','Block a hit every 12s','Pickup radius −30%'],
 '30':['吸魂の首飾り','Soul Pendant','14体撃破／ボス14射命中でHP2回復','最大HP −15%','Heal 2 HP per 14 kills or 14 casts hitting a boss','Max HP −15%'],
 '24':['疾風のブーツ','Gale Boots','移動速度 +15%','最大HP −10%','Move speed +15%','Max HP −10%']
 };
 const ranks={
 '01':[{ja:'弾数 3 → 5',en:'3 → 5 bolts'},{ja:'弾数 5 → 7',en:'5 → 7 bolts'}],
 '02':[{ja:'2発・追加貫通4',en:'2 bolts · pierce 4 extra enemies'},{ja:'3発・追加貫通6',en:'3 bolts · pierce 6 extra enemies'}],
 '03':[{ja:'2発・4回連鎖',en:'2 bolts · 4 chains'},{ja:'3発・6回連鎖',en:'3 bolts · 6 chains'}],
 '04':[{ja:'爆発範囲 +25%',en:'Blast radius +25%'},{ja:'二次爆発を追加',en:'Add a secondary blast'}],
 '11':[{ja:'分裂弾 2 → 3発',en:'2 → 3 split bolts'},{ja:'分裂弾 3 → 4発',en:'3 → 4 split bolts'}],
 '13':[{ja:'2射に1回、追加弾',en:'Extra bolts every 2 casts'},{ja:'追加弾の威力を強化',en:'Stronger extra bolts'}],
 '17':[{ja:'通常敵の凍結時間延長',en:'Longer freeze on normal enemies'},{ja:'粉砕範囲150（雷・爆炎は100→150）',en:'Shatter radius 150 (Storm / Blast: 100 → 150)'}],
 '25':[{ja:'防御間隔 12 → 9秒',en:'Block cooldown 12 → 9s'},{ja:'防御間隔 9 → 6秒',en:'Block cooldown 9 → 6s'}],
 '30':[{ja:'撃破・ボス命中の回復条件 14 → 12',en:'Heal every 12 kills or distinct casts that hit a boss'},{ja:'回復量 2 → 3 HP',en:'Heal 3 HP'}],
 '24':[{ja:'移動速度 +15% → +25%',en:'Move speed +15% → +25%'},{ja:'移動速度 +25% → +35%',en:'Move speed +25% → +35%'}]
 };
 const M=(stat,value)=>({stat,op:'multiply',value});
 const items=ids.map((id,k)=>{const original=A.catalog.equipment.get(id),[nameJa,nameEn,plusJa,minusJa,plusEn,minusEn]=names[id];const item={...original,nameJa,nameEn,plusJa,minusJa,plusEn,minusEn,icon:k,upgrade:ranks[id],unlock:0};
 if(id==='01')Object.assign(item,{descriptionJa:'3方向に基礎威力67%の魔法弾。拡散16.5度、Lv2以降11.25度。発射間隔+15%。',descriptionEn:'3 bolts, 67% base damage each; spread 16.5°, 11.25° from Lv2. Fire interval +15%.'});
 if(id==='02')Object.assign(item,{descriptionJa:'基礎威力120%、追加貫通2体。貫通ごとに威力85%、Lv3では92%。発射間隔+25%。',descriptionEn:'120% base damage; pierce 2 extra foes. Retain 85% damage per pierce, 92% at Lv3. Fire interval +25%.'});
 if(id==='03')Object.assign(item,{descriptionJa:'基礎威力80%、2回連鎖。連鎖ごとに威力85%、Lv3では92%。',descriptionEn:'80% base damage; chain twice. Retain 85% damage per jump, 92% at Lv3.'});
 if(id==='04')Object.assign(item,{descriptionJa:'直撃95%と爆発105%の基礎威力。発射間隔+40%。Lv3で二次爆発。',descriptionEn:'95% direct and 105% blast base damage. Fire interval +40%. Secondary blast at Lv3.'});
 if(id==='13')Object.assign(item,{descriptionJa:'3射に1回追加2〜3発、威力55%。発射間隔+6%。分裂併用時は同じ敵への命中上限8。',descriptionEn:'2–3 extra bolts every 3 casts at 55% base damage. Fire interval +6%. With Split, up to 8 direct hits per foe per cast.'});
 if(id==='11')Object.assign(item,{cast:{split:true},tags:['split','projectile'],descriptionJa:'1射につき初命中時に分裂。分裂弾は基礎威力45%。反響併用時は同じ敵に最大8命中（通常6）。',descriptionEn:'Split once per cast; child bolts deal 45% base damage. With Echo, up to 8 direct hits per enemy per cast (normally 6).'});
 if(id==='17')Object.assign(item,{cast:{freeze:true,directMul:.9},tags:['freeze','shatter'],descriptionJa:'通常敵5射・騎士8射・強敵12射、ボス18→24→30射の命中で凍結。通常敵は次の射撃で粉砕、ボスは最低0.6秒停止後に粉砕。雷・爆炎は初期から範囲100、Lv3は全装備で範囲150。',descriptionEn:'Freeze after 5 casts on normal foes, 8 on knights, 12 on elites, 18/24/30 on bosses. Shatter on a later cast; bosses stop for at least 0.6s. Storm and Blast have radius 100 from Lv1; Lv3 expands shatter radius to 150.'});
 if(id==='30')Object.assign(item,{cast:{soul:true},modifiers:[M('maxHp',.85)],descriptionJa:'敵14体撃破またはボスに異なる14射命中でHP2回復。それぞれ別カウント。最大HP−15%。',descriptionEn:'Heal 2 HP per 14 kills or 14 distinct casts hitting a boss; separate counters. Max HP −15%.'});
 if(id==='24')Object.assign(item,{cast:{boots:true},modifiers:[M('maxHp',.9)],excludes:[],descriptionJa:'移動速度+15%。最大HP−10%。',descriptionEn:'Move speed +15%. Max HP −10%.'});
 return item});
 const phases=[
 {at:0,hp:1,speed:1,contact:1,interval:.85,batch:1,knightEvery:6},
 {at:20,hp:1.5,speed:1.05,contact:1.1,interval:.72,batch:1,knightEvery:5},
 {at:40,hp:2.2,speed:1.15,contact:1.15,interval:.60,batch:2,knightEvery:5},
 {at:60,hp:3.2,speed:1.19,contact:1.25,interval:.53,batch:2,knightEvery:4},
 {at:80,hp:4.5,speed:1.25,contact:1.28,interval:.49,batch:2,knightEvery:4},
 {at:100,hp:6,speed:1.30,contact:1.3,interval:.43,batch:3,knightEvery:3},
 {at:120,hp:6,speed:1.25,contact:1.3,interval:1.65,batch:1,knightEvery:4},
 ];
 const catalog=createCatalog({...A.catalog.data,trial:true,phases,equipment:items,slots:[{type:'core',limit:1},{type:'technique',limit:3},{type:'relic',limit:3}],upgrades:[],skills:A.catalog.data.skills.map(s=>({...s,damage:26,cooldown:.23})),enemies:A.catalog.data.enemies.map(e=>({...e,hp:e.knight?48:14,speed:e.knight?90:135,contact:e.knight?12:8}))});
 function valid(ids){return new Set(ids).size===ids.length&&ids.every(id=>catalog.equipment.has(id))&&catalog.data.slots.every(s=>ids.filter(id=>catalog.equipment.get(id).type===s.type).length<=s.limit)}
 function compile(ids,levels){const c={...A.compile(ids.filter(id=>!['24','30','11','17'].includes(id)))};const lv=id=>(levels[id]||1)-1;
 if(ids.includes('01')){c.count=3+2*lv('01');c.spread=lv('01')?11.25:16.5;c.direct=.67}
 if(ids.includes('02')){c.pierce=2+2*lv('02');c.falloff=lv('02')===2?.92:.85;c.count=1+lv('02');c.spread=12}
 if(ids.includes('03')){c.chain=2+2*lv('03');c.falloff=lv('03')===2?.92:.85;c.count=1+lv('03');c.spread=12}
 if(ids.includes('04')){c.direct=.95;c.blast=1.05;c.blastRadius=.36;if(lv('04')>=1)c.blastRadius*=1.25;if(lv('04')===2)c.secondaryBlast=true}
 if(ids.includes('11')){c.split=true;c.splitCount=2+lv('11');c.splitFactor=.45;c.splitRange=.75}
 if(ids.includes('13')){c.interval=c.interval/1.12*1.06;c.echoEvery=lv('13')>=1?2:3;c.echoFactor=lv('13')===2?.8:.55;c.echoCount=ids.includes('01')?3:2}
 if(ids.includes('17')){c.freeze=true;c.freezeHits=5;c.freezeDuration=lv('17')>=1?3:2;c.iceBurst=lv('17')===2||ids.includes('04')||ids.includes('03');c.iceBurstRadius=lv('17')===2?150:100;c.directMul*=.9}
 if(ids.some(id=>['01','02','03','04'].includes(id)))c.directMul*=1+.12*lv(ids.find(id=>['01','02','03','04'].includes(id)));
 if(ids.includes('25'))c.shieldCooldown=12-3*lv('25');
 if(ids.includes('30')){c.soul=true;c.soulKills=lv('30')>=1?12:14;c.soulHeal=lv('30')===2?3:2;c.soulBossCasts=c.soulKills}
 return c}
 class TrialProgression extends P.AlphaProgression{
 constructor(random){super(random,ids);const Build=(typeof module!=='undefined'?require('./build'):root.SurvivorBuild).Build;this.catalog=catalog;this.build=new Build(catalog);this.gearRanks={};this.need=5;this.rerolls=0;}
 setEquipment(list,battle){if(!valid(list)||!this.build.setEquipment(list))return false;for(const id of list)this.gearRanks[id] ||=1;if(battle){const ratio=battle.hp/battle.maxHp;battle.maxHp=Math.round(100*this.factor('maxHp'));battle.hp=Math.min(battle.maxHp,Math.max(battle.hp>0?1:0,Math.round(ratio*battle.maxHp)))}this.history.push(list.map(id=>id+' Lv'+this.gearRanks[id]));return true}
 factor(id){let n=super.factor(id);if(id==='speed'&&this.gearRanks['24'])n*=1+.15+.10*(this.gearRanks['24']-1);return n}
 fill(){const active=[...this.build.selected], eq=catalog.equipment;let pool=[...eq.values()].filter(i=>!this.disabledIds?.has(i.id)).filter(i=>active.includes(i.id)?this.gearRanks[i.id]<3:i.type!=='core'&&valid([...active,i.id])).map(i=>({...i,gearId:i.id,nextRank:(this.gearRanks[i.id]||0)+1,replacements:[null]}));this.choices=[];for(let k=0;k<3&&pool.length;k++)this.choices.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);return !!this.choices.length}
 offer(){if(this.choices.length||this.xp<this.need)return false;this.xp-=this.need;this.level++;this.need=5+Math.floor(this.level*2.8);if(!this.fill()){this.xp=0;this.need=Number.MAX_SAFE_INTEGER;return false}return true}
 choose(id,battle){const option=this.choices.find(i=>i.id===id);if(!option)return false;const active=[...this.build.selected];if(active.includes(id)){this.gearRanks[id]++;this.history.push(active.map(id=>id+' Lv'+this.gearRanks[id]))}else if(!this.setEquipment([...active,id],battle))return false;this.choices=[];this.offer();return true}
 }
 class TrialGame extends BaseGame{
 constructor(random=Math.random){super(random,catalog);this.progress=new TrialProgression(random)}
 reset(){super.reset();this.progress=new TrialProgression(this.random)}
 collectRemote(p){return P.AlphaGame.prototype.collectRemote.call(this,p)}
 }
 const api={catalog,categories,ids,names,ranks,valid,compile,TrialGame,TrialProgression,phases};if(typeof module!=='undefined')module.exports=api;else root.SurvivorTrial=api;
})(globalThis);
