'use strict';
(function(root){
 const A=typeof module!=='undefined'?require('./alpha-catalog'):root.SurvivorAlphaCatalog;
 const P=typeof module!=='undefined'?require('./alpha-progress'):root.SurvivorAlphaProgress;
 const {createCatalog}=typeof module!=='undefined'?require('./catalog'):root.SurvivorCatalog;
 const BaseGame=typeof module!=='undefined'?require('./game').Game:Game;
 const categories=[{type:'core',ids:['01','02','03','04']},{type:'technique',ids:['11','13','17']},{type:'relic',ids:['25','30','24']}];
 const ids=categories.flatMap(c=>c.ids);
 const newIds=['06','05','31'];
 // The v0.2 archive remains untouched. Trial versions of relics are distinct definitions.
 const names={
 '01':['三叉の魔石','Fork Crystal','5方向に魔法弾','貫通なし','Fire 5 bolts','No piercing'],
 '02':['貫通の短剣','Piercing Dagger','敵3体を追加貫通','貫通後は威力低下','Pierce 3 extra foes','Damage decreases after each pierce'],
 '03':['雷の指輪','Storm Ring','敵から敵へ3回連鎖','単体火力が低い','Chain 3 times','Lower single-target damage'],
 '04':['爆炎の宝珠','Blast Orb','着弾時に爆発','発射間隔 +30%','Blast on impact','Fire interval +30%'],
 '11':['分裂の魔導書','Splitting Tome','1射の初命中で2発分裂','分裂弾は低威力','Split into 2 bolts on first hit per cast','Weaker split bolts'],
 '13':['反響の鏡','Echo Mirror','3射に1回、追加2〜3発','発射間隔 +6%','2–3 extra bolts every 3 casts','Fire interval +6%'],
 '17':['氷結の杖','Frost Wand','通常5〜12射・ボス18〜30射で凍結 → 粉砕','直撃威力 −10%','Freeze: 5–12 casts on mobs, 18–30 on bosses; then shatter','Direct damage −10%'],
 '25':['守護の盾','Ward Shield','12秒に1回、攻撃無効','回収範囲 −30%','Block a hit every 12s','Pickup radius −30%'],
 '30':['吸魂の首飾り','Soul Pendant','14体撃破／ボス14射命中でHP2回復','最大HP −15%','Heal 2 HP per 14 kills or 14 casts hitting a boss','Max HP −15%'],
 '24':['疾風のブーツ','Gale Boots','移動速度 +15%','最大HP −10%','Move speed +15%','Max HP −10%']
 };
 const ranks={
 '01':[{ja:'弾数 5 → 7',en:'5 → 7 bolts'},{ja:'弾数 7 → 9',en:'7 → 9 bolts'}],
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
 if(id==='01')Object.assign(item,{descriptionJa:'威力85%の魔法弾を9度間隔で5〜13発発射。',descriptionEn:'5–13 bolts at 85% damage, spaced 9° apart.'});
 if(id==='02')Object.assign(item,{descriptionJa:'基礎威力150%、追加貫通3体。貫通ごとに威力90%、Lv3では92%。発射間隔+25%。',descriptionEn:'150% base damage; pierce 3 extra foes. Retain 90% damage per pierce, 92% at Lv3. Fire interval +25%.'});
 if(id==='03')Object.assign(item,{descriptionJa:'基礎威力105%、3回連鎖。連鎖ごとに威力85%、Lv3では92%。',descriptionEn:'105% base damage; chain 3 times. Retain 85% damage per jump, 92% at Lv3.'});
 if(id==='04')Object.assign(item,{descriptionJa:'直撃115%と爆発105%の基礎威力。発射間隔+30%。爆発もLvごとに基礎威力の12%ずつ強化。Lv3で二次爆発。',descriptionEn:'115% direct and 105% blast base damage. Fire interval +30%. Blast gains 12% of base per rank. Secondary blast at Lv3.'});
 if(id==='13')Object.assign(item,{descriptionJa:'3射に1回追加2〜3発、威力55%。発射間隔+6%。分裂併用時は同じ敵への命中上限8。',descriptionEn:'2–3 extra bolts every 3 casts at 55% base damage. Fire interval +6%. With Split, up to 8 direct hits per foe per cast.'});
 if(id==='11')Object.assign(item,{cast:{split:true},tags:['split','projectile'],descriptionJa:'1射につき初命中時に分裂。分裂弾は基礎威力45%。反響併用時は同じ敵に最大8命中（通常6）。',descriptionEn:'Split once per cast; child bolts deal 45% base damage. With Echo, up to 8 direct hits per enemy per cast (normally 6).'});
 if(id==='17')Object.assign(item,{cast:{freeze:true,directMul:.9},tags:['freeze','shatter'],descriptionJa:'通常敵5射・騎士8射・強敵12射、ボス18→24→30射の命中で凍結。通常敵は次の射撃で粉砕、ボスは最低0.6秒停止後に粉砕。雷・爆炎は初期から範囲100、Lv3は全装備で範囲150。',descriptionEn:'Freeze after 5 casts on normal foes, 8 on knights, 12 on elites, 18/24/30 on bosses. Shatter on a later cast; bosses stop for at least 0.6s. Storm and Blast have radius 100 from Lv1; Lv3 expands shatter radius to 150.'});
 if(id==='30')Object.assign(item,{cast:{soul:true},modifiers:[M('maxHp',.85)],descriptionJa:'敵14体撃破またはボスに異なる14射命中でHP2回復。それぞれ別カウント。最大HP−15%。',descriptionEn:'Heal 2 HP per 14 kills or 14 distinct casts hitting a boss; separate counters. Max HP −15%.'});
 if(id==='24')Object.assign(item,{cast:{boots:true},modifiers:[M('maxHp',.9)],excludes:[],descriptionJa:'移動速度+15%。最大HP−10%。',descriptionEn:'Move speed +15%. Max HP −10%.'});
 return item});
 const newItems=[
 {id:'06',nameJa:'帰還の魔刃',nameEn:'Returning Blade',plusJa:'往路・復路で攻撃 / 威力90%',plusEn:'Hits outward and back / 90% damage',minusJa:'攻撃速度130%',minusEn:'130% attack speed',descriptionJa:'通常攻撃は各刃が往復各1回命中。同じ敵には片道3本まで（100%、45%、20%）。分裂・反響装備時は本体2本まで、派生は補助ごとに追加1枠、補助威力の60%。基礎威力90%、攻撃速度130%、飛距離285。アルティメット：全8方向へ3連射。',descriptionEn:'90% base damage; each normal blade hits once per leg. Up to 3 main hits per target per leg (100/45/20%). Split or Echo limits main hits to 2 and adds one secondary slot each at 60% of secondary damage. 130% attack speed, range 285. Ultimate: 3 volleys in 8 directions.',unlockJa:'第1ステージクリア',unlockEn:'Clear Stage 1',glyph:'blade',upgrade:[{ja:'魔刃1 → 2本',en:'1 → 2 blades'},{ja:'魔刃2 → 3本',en:'2 → 3 blades'}]},
 {id:'05',nameJa:'旋回の魔珠',nameEn:'Orbiting Orbs',plusJa:'魔珠が周囲を旋回 / 威力130%',plusEn:'Orbiting orbs / 130% damage',minusJa:'遠距離攻撃なし・同一敵0.1秒間隔',minusEn:'No ranged fire; 0.1s shared enemy cooldown',descriptionJa:'魔法弾の代わりに魔珠が周囲を旋回。基礎威力130%、同じ敵への基礎命中間隔0.1秒。回転速度3倍、基礎旋回半径120。円の内側にも威力50%（基礎0.3秒間隔、接触と重複なし）。アルティメット：8方向へ基礎威力600%で発射・帰還し、敵をノックバック。攻撃速度で旋回・命中間隔、射程で元の軌道から外側に接触範囲を延長。骨竜への通常攻撃は威力60%。',descriptionEn:'Orbs replace bolts. 130% base damage, shared 0.1s base hit cooldown per foe. Triple original rotation speed, base orbit radius 120. Inside the orbit: half damage every 0.3s at base speed, no stacking with contact. Ultimate: launch in eight directions at 600% base damage and return, knocking enemies back. Attack speed increases rotation and hit rate; range extends contact outward from the base orbit. Normal attacks deal 60% damage to the Grave Dragon.',unlockJa:'1回のプレイで1000体撃破',unlockEn:'Defeat 1,000 enemies in one run',glyph:'orb',upgrade:[{ja:'魔珠2 → 3個',en:'2 → 3 orbs'},{ja:'魔珠3 → 4個',en:'3 → 4 orbs'}],excludes:['11','13']},
 {id:'31',nameJa:'魔法使い、辞めました。',nameEn:'I Quit Being a Mage.',plusJa:'正面90度の範囲攻撃 / 威力1000%',plusEn:'90° frontal melee / 1,000% damage',minusJa:'魔法弾なし・攻撃補助装備不可',minusEn:'No magic bolts; no attack support',descriptionJa:'魔法弾を廃止し、正面90度・射程110の範囲内を拳で攻撃。基礎威力1000%、攻撃速度50%（基礎1秒に1回）。Lv5で威力1500%・速度65%・射程125・正面120度、軽いノックバック。攻撃補助装備を使用できない。アルティメット：前方衝撃波3連射。',descriptionEn:'Replace magic bolts with a melee strike in a 90° frontal sector, range 110. 1,000% damage, 50% attack speed (one strike per base second). Lv5: 1,500% damage, 65% speed, range 125, 120° arc and light knockback. Cannot use attack support equipment. Ultimate: three forward shockwaves.',unlockJa:'第2ステージ グレイブドラゴン討伐',unlockEn:'Defeat the Grave Dragon in Stage 2',glyph:'fist',unique:true,flavorJa:'魔法使いとかつまらん。拳で語ろう。✊',flavorEn:'Magic is boring. Let my fists do the talking. ✊',maxRank:5,upgrade:[{ja:'威力1200%',en:'1,200% damage'},{ja:'攻撃速度65%',en:'65% attack speed'},{ja:'射程125・正面120度',en:'Range 125 · 120° arc'},{ja:'威力1500%・通常攻撃で軽く押し出す',en:'1,500% damage · light knockback on punches'}],excludes:['11','13']}
 ].map(i=>({type:'core',tags:[],modifiers:[],...i}));
 {
  newIds.push('32','33','34');
  newItems.push({id:'34',type:'core',unique:true,tags:[],modifiers:[],glyph:'escape',maxRank:5,
   nameJa:'逃げるが勝ち。',nameEn:'Run for It!',plusJa:'移動速度＋30%・足跡が燃える',plusEn:'Move 30% faster and leave fire behind',
   minusJa:'通常攻撃なし・攻撃補助不可',minusEn:'No basic attacks or attack supports',
   descriptionJa:'移動跡に幅60の炎を4秒残し、0.2秒ごとに威力100%のダメージ。重複なし。移動速度＋30%。停止中は新しい炎が出ない。通常攻撃と攻撃補助なし。魔力解放「追いかけてくんな！」は5秒間、移動速度と威力2倍、幅3倍、接触ダメージ無効。',
   descriptionEn:'Move 30% faster. Moving leaves fire 60 wide for 4s, dealing 100% every 0.2s without stacking. No basic attack or attack supports. Ultimate: double speed and damage, triple width and ignore contact damage for 5s.',
   flavorJa:'戦略的撤退です。断じて逃げてません。',flavorEn:'A tactical retreat. Definitely not running away.',
   upgrade:[[120,4.5,70],[140,5,80],[160,5.5,90],[200,6,100]].map(([d,t,w])=>({ja:'威力'+d+'%・'+t+'秒・幅'+w,en:d+'% damage · '+t+'s · width '+w}))});
  newItems.push({id:'33',type:'core',unique:true,tags:[],modifiers:[],glyph:'counter',maxRank:5,
   nameJa:'私に触れるな。',nameEn:'Hands Off!',plusJa:'被弾で爆発・被ダメージ半減',plusEn:'Explode on damage · 50% damage reduction',
   minusJa:'通常攻撃なし・攻撃補助不可',minusEn:'No basic attacks or attack supports',
   descriptionJa:'HPが減るたびに威力500%・半径180の爆発で反撃。残りHPが少ないほど強化（最大2倍）。被ダメージ半減。通常攻撃・攻撃補助なし。魔力解放「もう許さない。」は5秒間無敵、半径1.5倍で0.5秒ごとに10回爆発。',
   descriptionEn:'Taking damage triggers a 500% blast within 180. Missing HP increases damage up to 2×. Take half damage. No basic attacks or attack supports. Ultimate: invulnerable for 5s with 10 blasts every 0.5s at 1.5× radius.',
   flavorJa:'触るなって言ったよね？',flavorEn:'I said hands off!',
   upgrade:[[600,200],[700,220],[800,240],[1000,260]].map(([d,r])=>({ja:'威力'+d+'%・半径'+r,en:d+'% damage · radius '+r}))});
  newItems.push({id:'32',type:'core',unique:true,tags:[],modifiers:[],glyph:'spin',maxRank:5,
   nameJa:'目が回るんですけど。',nameEn:'Getting Dizzy Here.',plusJa:'移動中に回転攻撃',plusEn:'Spin while moving',minusJa:'停止で回転解除',minusEn:'Stops when stationary',
   descriptionJa:'基礎威力105%。回転中は雑魚の接触だけ無効。ボス接触・敵の攻撃は有効。魔力解放「もう止まれません。」は5秒間自動回転、威力2倍、半径1.5倍、移動速度＋30%。',
   descriptionEn:'105% base damage. Spin to ignore mob contact. Boss contact and attacks still hurt. Rampage spins for 5s with double damage, 1.5× radius and +30% speed.',
   flavorJa:'誰か止めて。そろそろ吐きそう。',flavorEn:'Somebody stop me. I’m gonna hurl.',excludes:['11','13','17'],
   upgrade:[{ja:'威力126%',en:'126% damage'},{ja:'半径110',en:'Radius 110'},{ja:'命中間隔0.12秒',en:'0.12s hit interval'},{ja:'威力154%・半径125',en:'154% damage · radius 125'}]})
 }
 const dorianCores=['blood','iv'];
 const allows=(hero,id)=>hero==='dorian'?!['31','32','33','34'].includes(id):!dorianCores.includes(id);
 for(const id of dorianCores){
  const iv=id==='iv';
  newIds.push(id);
  newItems.push({id,type:'core',glyph:id,unique:iv,tags:[],modifiers:[],maxRank:5,excludes:iv?['11','13']:[],
   nameJa:iv?'献血にご協力ください。':'血の魔法弾',nameEn:iv?'Please Donate Blood.':'Blood Bolt',
   plusJa:iv?'最大5体から吸血':'3発で爆発・範囲威力150%',plusEn:iv?'Drain up to 5 enemies':'150% explosion on hit 3',
   minusJa:iv?'被ダメージ＋15％':'貫通なし',minusEn:iv?'Take 15% more damage':'No piercing',
   descriptionJa:iv?'射程200の点滴で0.3秒ごとに吸血。接続1〜5体の順に、各75・70・65・60・50％の威力。':'威力100％、射程285。同じ敵に3発命中すると半径80の爆発。直撃で撃破すると半径120、威力75％の爆発。3発目は通常の爆発のみ。爆発でも吸血。',
   descriptionEn:iv?'IV tubes hit every 0.3s within 200. With 1–5 targets, each takes 75/70/65/60/50% damage respectively.':'100% damage, range 285. Every third hit on one enemy causes a life-stealing blast within 80. Direct kills on hit 1 or 2 cause a 75% blast within 120.',
   flavorJa:iv?'ご安心ください。強制です。':'',flavorEn:iv?'Relax. It’s mandatory.':'',
   upgrade:[12,24,36,48].map(n=>({ja:'基礎威力 ＋'+n+'%',en:'Base damage +'+n+'%'}))})
 }
 items.push(...newItems);categories[0].ids.push(...newIds);ids.push(...newIds);
 const extraRanks={
 '01':[['弾数9 → 11','9 → 11 bolts'],['弾数11 → 13','11 → 13 bolts']],
 '02':[['4発・追加貫通8','4 bolts · pierce 8'],['5発・追加貫通10','5 bolts · pierce 10']],
 '03':[['4発・8回連鎖','4 bolts · 8 chains'],['5発・10回連鎖','5 bolts · 10 chains']],
 '04':[['爆発半径 基礎+40%','Blast radius +40%'],['爆発半径 基礎+55%','Blast radius +55%']],
 '06':[['魔刃3 → 4本','3 → 4 blades'],['魔刃4 → 5本','4 → 5 blades']],
 '05':[['魔珠4 → 5個','4 → 5 orbs'],['魔珠5 → 6個','5 → 6 orbs']],
 '11':[['分裂弾4 → 5発','4 → 5 split bolts'],['分裂弾5 → 6発','5 → 6 split bolts']],
 '13':[['追加弾威力90%','Echo damage 90%'],['追加弾威力100%','Echo damage 100%']],
 '17':[['粉砕半径175','Shatter radius 175'],['粉砕半径200','Shatter radius 200']],
 '25':[['防御間隔5秒','Block cooldown 5s'],['防御間隔4秒','Block cooldown 4s']],
 '30':[['10体撃破・10射でHP3回復','Heal 3 HP every 10 kills / casts'],['8体撃破・8射でHP4回復','Heal 4 HP every 8 kills / casts']],
 '24':[['移動速度+45%','Move speed +45%'],['移動速度+55%','Move speed +55%']]
 };
 for(const i of items){if(extraRanks[i.id]){i.maxRank=5;i.upgrade=[...i.upgrade,...extraRanks[i.id].map(([ja,en])=>({ja,en}))]}}
 const statSpecs=[
 ['stat-power','technique','魔力増幅','Power Boost','damage',20,'ATK'],
 ['stat-rate','technique','速射強化','Rapid Fire','rate',20,'SPD'],
 ['stat-range','technique','射程拡張','Long Reach','range',15,'RNG'],
 ['stat-hp','relic','生命力','Vitality','maxHp',15,'HP'],
 ['stat-armor','relic','ダメージ軽減','Damage Guard','damageReduction',5,'DEF'],
 ['stat-regen','relic','自然回復','Regeneration','regen',.5,'REC'],
 ['stat-pickup','relic','プリン磁石','Pudding Magnet','pickup',20,'MAG']
 ];
 for(const [id,type,nameJa,nameEn,stat,amount,statIcon] of statSpecs){
  const fmt=level=>Number((amount*level).toFixed(2))+'%',ja=level=>stat==='pickup'?'回収範囲 +'+fmt(level)+'・獲得経験値 +'+5*level+'%':stat==='regen'?'毎秒 最大HPの'+fmt(level)+'回復':stat==='damageReduction'?'被ダメージ −'+fmt(level):nameJa+' +'+fmt(level),en=level=>stat==='pickup'?'Pickup range +'+fmt(level)+' · XP +'+5*level+'%':stat==='regen'?fmt(level)+' max HP per second':stat==='damageReduction'?'Damage taken −'+fmt(level):nameEn+' +'+fmt(level);
  const item={id,type,nameJa,nameEn,stat,amount:amount/100,statIcon,tags:[],modifiers:[],maxRank:5,unlock:0,plusJa:ja(1),plusEn:en(1),minusJa:'',minusEn:'',descriptionJa:[1,2,3,4,5].map(n=>'Lv'+n+'：'+ja(n)).join(' / '),descriptionEn:[1,2,3,4,5].map(n=>'Lv'+n+': '+en(n)).join(' / '),upgrade:[2,3,4,5].map(n=>({ja:ja(n),en:en(n)}))};
  items.push(item);categories.find(c=>c.type===type).ids.push(id);ids.push(id)
 }

 if(newIds.includes('32')){
  const id='friends';categories[1].ids.push(id);ids.push(id);
  items.push({id,type:'technique',unique:true,tags:[],modifiers:[],glyph:'friends',maxRank:5,
   nameJa:'友達100人できるかな。',nameEn:'Can I Make 100 Friends?',
   plusJa:'撃破時30%で仲間化・5体・25秒',plusEn:'30% recruit chance · 5 allies · 25s',
   minusJa:'アイリスの攻撃力 −15%',minusEn:'Iris damage −15%',
   descriptionJa:'アイリスの攻撃力−15%。自分で倒した雑魚が30%で仲間に（5体・25秒）。離れると追従し、ボスを優先攻撃。白いオーラと金のハートが目印。仲間の攻撃は敵だけに命中。ボス・仲間による撃破は対象外。',
   descriptionEn:'Iris deals 15% less damage. Her non-boss kills have a 30% chance to recruit up to 5 allies for 25s. Allies regroup and prioritize bosses. White allies attack enemies only. Their kills cannot recruit.',
   flavorJa:'友達になろうよ。断る権利はないけど。',flavorEn:'Let’s be friends. You don’t get a say.',
   upgrade:[[35,7,30],[40,10,35],[45,12,40],[50,15,45]].map(([p,n,t])=>({ja:p+'%・最大'+n+'体・'+t+'秒',en:p+'% · '+n+' allies · '+t+'s'}))})
 }
 for(const i of items)if(P.dropIds.includes(i.id)){
  i.unlockJa='敵を倒すとまれに出る金の宝箱から自動獲得。敗北しても次のプレイから使用可能。';
  i.unlockEn='Automatically collected from rare golden chests on enemy kills. Available next run, even after defeat.';
 }
 const phases=[
 {at:0,hp:1,speed:1,contact:1,interval:.85,batch:1,knightEvery:6},
 {at:20,hp:1.5,speed:1.05,contact:1.1,interval:.72,batch:1,knightEvery:5},
 {at:40,hp:2.2,speed:1.15,contact:1.15,interval:.60,batch:2,knightEvery:5},
 {at:60,hp:3.2,speed:1.19,contact:1.25,interval:.53,batch:2,knightEvery:4},
 {at:80,hp:4.5,speed:1.25,contact:1.28,interval:.49,batch:2,knightEvery:4},
 {at:100,hp:6,speed:1.30,contact:1.3,interval:.43,batch:3,knightEvery:3},
 {at:120,hp:6,speed:1.25,contact:1.3,interval:1.65,batch:1,knightEvery:4},
 ];
 const catalog=createCatalog({...A.catalog.data,trial:true,phases,equipment:items,slots:[{type:'core',limit:1},{type:'technique',limit:2},{type:'relic',limit:2}],upgrades:[],skills:A.catalog.data.skills.map(s=>({...s,damage:45,cooldown:.5})),enemies:A.catalog.data.enemies.map(e=>({...e,hp:e.knight?48:14,speed:e.knight?90:135,contact:e.knight?12:8}))});
 function valid(ids){return (!ids.some(id=>id==='31'||id==='33'||id==='34')||!ids.some(id=>catalog.equipment.get(id)?.type==='technique'))&&new Set(ids).size===ids.length&&ids.every(id=>catalog.equipment.has(id))&&ids.every(id=>!newIds.includes(id)||!(catalog.equipment.get(id).excludes||[]).some(x=>ids.includes(x)))&&catalog.data.slots.every(s=>ids.filter(id=>catalog.equipment.get(id).type===s.type).length<=s.limit)}
 function completeLoadout(list){return valid(list)&&list.filter(id=>catalog.equipment.get(id).type==='core').length===1&&list.filter(id=>catalog.equipment.get(id).type==='technique').length===(list.some(id=>id==='31'||id==='33'||id==='34')?0:2)&&list.filter(id=>catalog.equipment.get(id).type==='relic').length===2}
 function compile(ids,levels){const c={...A.compile(ids.filter(id=>!['24','30','11','17',...newIds].includes(id)&&A.catalog.equipment.has(id)))};const lv=id=>(levels[id]||1)-1;
 if(ids.includes('01')){c.count=5+2*lv('01');c.spread=9;c.direct=.85;c.interval/=1.15}
 if(ids.includes('02')){c.direct=1.5;c.pierce=Math.max(3,2+2*lv('02'));c.falloff=lv('02')>=2?.92:.90;c.count=1+lv('02');c.spread=12}
 if(ids.includes('03')){c.stormRing=true;c.direct=1.05;c.chain=Math.max(3,2+2*lv('03'));c.falloff=lv('03')>=2?.92:.85;c.count=1+lv('03');c.spread=12}
 if(ids.includes('04')){c.direct=1.15;c.interval=c.interval/1.4*1.3;c.blast=1.05*(1+.12*lv('04'));c.blastRadius=.36;if(lv('04')>=1)c.blastRadius*=1.25;if(lv('04')>=2)c.secondaryBlast=true;if(lv('04')>=3)c.blastRadius=.36*(lv('04')===3?1.4:1.55)}
 if(ids.includes('11')){c.split=true;c.splitCount=2+lv('11');c.splitFactor=.45;c.splitRange=.75}
 if(ids.includes('13')){c.interval=c.interval/1.12*1.06;c.echoEvery=lv('13')>=1?2:3;c.echoFactor=[.55,.55,.8,.9,1][lv('13')];c.echoCount=ids.includes('01')?3:2}
 if(ids.includes('17')){c.freeze=true;c.freezeHits=5;c.freezeDuration=lv('17')>=1?3:2;c.iceBurst=lv('17')>=2||ids.includes('04')||ids.includes('03');c.iceBurstRadius=[100,100,150,175,200][lv('17')];c.directMul*=.9}
 if(ids.some(id=>['01','02','03','04'].includes(id)))c.directMul*=1+.12*lv(ids.find(id=>['01','02','03','04'].includes(id)));
 if(ids.includes('06'))Object.assign(c,{weapon:'blade',count:1+lv('06'),spread:12,direct:.9,interval:c.interval/1.3,bladeSize:1});
 if(ids.includes('05'))Object.assign(c,{weapon:'orb',count:2+lv('05'),direct:1.3,orbitRadius:120,orbRadius:16,orbCooldown:.1,orbitSpeed:11.4,split:false,echo:false});
 if(newIds.includes('32')&&ids.includes('32')){
  const n=lv('32');Object.assign(c,{weapon:'spin',direct:[1.05,1.26,1.26,1.26,1.54][n],spinRadius:[96,96,110,110,125][n],spinDelay:n>=3?.12:.15})
 }
 if(ids.includes('31'))Object.assign(c,{weapon:'punch',count:1,direct:[10,12,12,12,15][lv('31')],weaponRange:lv('31')>=3?125:110,cone:lv('31')>=3?Math.PI/3:Math.PI/4,interval:c.interval/(lv('31')>=2?.65:.5),punchPush:lv('31')===4?20:0,split:false,echo:false});
 if(ids.includes('25'))c.shieldCooldown=[12,9,6,5,4][lv('25')];
 if(ids.includes('30')){c.soul=true;c.soulKills=[14,12,12,10,8][lv('30')];c.soulHeal=[2,2,3,3,4][lv('30')];c.soulBossCasts=c.soulKills}
 if(newIds.includes('34')&&ids.includes('34')){
  const n=lv('34');Object.assign(c,{weapon:'escape',direct:[1,1.2,1.4,1.6,2][n],trailWidth:60+10*n,trailLife:[4,4.5,5,5.5,6][n]})
 }
 if(newIds.includes('33')&&ids.includes('33')){
  const n=lv('33');Object.assign(c,{weapon:'counter',direct:[5,6,7,8,10][n],counterRadius:180+20*n})
 }
 for(const id of dorianCores)if(ids.includes(id)){
  c.weapon=id;c.direct=id==='iv'?.5:1;c.directMul*=1+.12*lv(id)
 }
 return c}
 // Stage 1 has dense waves; Stage 2 starts a new run with fewer kills per area.
 function experienceNeed(stage,level){return stage===2?10+3*(level-1):25+10*(level-1)}
 class TrialProgression extends P.AlphaProgression{
 constructor(random,unlocked=ids,stage=1){super(random,unlocked);this.stage=stage;const Build=(typeof module!=='undefined'?require('./build'):root.SurvivorBuild).Build;this.catalog=catalog;this.build=new Build(catalog);this.gearRanks={};this.need=experienceNeed(this.stage,1);this.rerolls=0;}
 setEquipment(list,battle){if(!valid(list)||list.some(id=>!allows(this.hero,id)||!this.unlocked.includes(id))||!this.build.setEquipment(list))return false;for(const id of list)this.gearRanks[id] ||=1;if(battle){const ratio=battle.hp/battle.maxHp;battle.maxHp=Math.round(100*this.factor('maxHp'));battle.hp=Math.min(battle.maxHp,Math.max(battle.hp>0?1:0,Math.round(ratio*battle.maxHp)))}this.history.push(list.map(id=>id+' Lv'+this.gearRanks[id]));return true}
 // Accumulate only the bonus in twentieths of one XP, across pickups and areas.
 magnetRemainder=0;
 gain(n,hp,maxHp){
  if(!this.build.selected.has('stat-pickup'))return super.gain(n,hp,maxHp);
  const units=this.magnetRemainder+n*this.gearRanks['stat-pickup'];
  this.magnetRemainder=units%20;
  return super.gain(n+Math.floor(units/20),hp,maxHp)
 }
 factor(id){let n=super.factor(id);
 if(this.hero==='dorian'){
  if(id==='maxHp')n*=1.2;
  if(id==='damage')n*=.9;
  if(id==='range'&&!this.gearRanks.blood&&!this.gearRanks.iv)n*=.9;
 }
 if(id==='speed'&&this.gearRanks?.['34'])n*=1.3;if(id==='damage'&&this.gearRanks?.friends)n*=.85;if(id==='speed'&&this.gearRanks['24'])n*=1+.15+.10*(this.gearRanks['24']-1);for(const gear of this.build.selected){const item=catalog.equipment.get(gear);if(item?.stat===id)n*=1+item.amount*(this.gearRanks[gear]||1)}return n}
 fill(){const active=[...this.build.selected],eq=catalog.equipment;let pool=active.map(id=>eq.get(id)).filter(i=>!this.disabledIds?.has(i.id)&&this.gearRanks[i.id]<(i.maxRank||5)).map(i=>({...i,gearId:i.id,nextRank:this.gearRanks[i.id]+1,replacements:[null]}));this.choices=[];for(let k=0;k<3&&pool.length;k++)this.choices.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);return !!this.choices.length}
 offer(){if(this.choices.length||this.xp<this.need)return false;if(!this.fill()){this.xp=0;this.need=Number.MAX_SAFE_INTEGER;return false}this.xp-=this.need;this.level++;this.need=experienceNeed(this.stage,this.level);return true}
 choose(id,battle){const option=this.choices.find(i=>i.id===id);if(!option||!this.build.selected.has(id)||this.gearRanks[id]>=(catalog.equipment.get(id).maxRank||5))return false;const active=[...this.build.selected],old=battle?.maxHp;this.gearRanks[id]++;if(battle){const next=Math.round(100*this.factor('maxHp'));if(next!==old){battle.maxHp=next;battle.hp=Math.min(next,Math.max(battle.hp>0?1:0,Math.round(battle.hp*next/old)))}}this.history.push(active.map(id=>id+' Lv'+this.gearRanks[id]));this.choices=[];this.offer();return true}
 }
 class TrialGame extends BaseGame{
 constructor(random=Math.random,unlocked=ids,stage=1){super(random,catalog);this.unlocked=unlocked;this.stage=stage;this.progress=new TrialProgression(random,unlocked,stage);if(stage===1)this.puddings=[]}
 reset(){this.escapeUntil=0;this.puddingClosed=false;this.areaCollection=null;super.reset();this.progress=new TrialProgression(this.random,this.unlocked||ids,this.stage||1);if(this.stage===1)this.puddings=[]}
 spawn(){return this.puddingClosed?false:super.spawn()}
 collectRemote(p){if(this.puddingClosed)return false;return P.AlphaGame.prototype.collectRemote.call(this,p)}
 openPuddingArea(){this.puddingClosed=false;this.areaCollection=null}
 beginAreaCollection(){
  if(this.puddingClosed)return false;
  this.puddingClosed=true;
  const items=this.puddings.map((p,i)=>({p,x:p.x,y:p.y,start:(i%9)*.035,duration:.85+Math.min(.55,Math.hypot(p.x-this.x,p.y-this.y)/2200)}));
  this.areaCollection={items,age:0,count:0,xp:0};return true
 }
 advanceAreaCollection(dt,battle){
  const a=this.areaCollection;if(!a)return {done:true,count:0,xp:0};
  const previous=a.count;a.age+=Math.max(0,dt);
  a.items=a.items.filter(k=>{
   const t=Math.max(0,Math.min(1,(a.age-k.start)/k.duration)),ease=t*t*(3-2*t);
   k.p.x=k.x+(this.x-k.x)*ease;k.p.y=k.y+(this.y-k.y)*ease;k.p.collectLift=32*Math.sin(Math.PI*t)+24*t;k.p.collectScale=1-.65*t*t;
   if(t<1)return true;
   a.count++;a.xp+=k.p.xp??1;this.score++;return false
  });
  this.puddings=a.items.map(k=>k.p);
  const count=a.count-previous;
  if(a.items.length)return {done:false,count,xp:0};
  this.areaCollection=null;
  if(a.count){battle.collected?.(this,a.count);this.progress.gain(a.xp,battle.hp,battle.maxHp)}
  return {done:true,count,xp:a.xp,total:a.count}
 }
 }
 const api={allows,catalog,categories,ids,newIds,names,ranks,valid,compile,TrialGame,TrialProgression,phases,completeLoadout,experienceNeed};if(typeof module!=='undefined')module.exports=api;else root.SurvivorTrial=api;
})(globalThis);
