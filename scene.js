'use strict';
(() => {
const canvas=document.getElementById('game'),stick=document.getElementById('stick'),knob=document.getElementById('knob'),loading=document.getElementById('loading');
const UI=SurvivorAlphaUI,A=SurvivorTrial,{TrialGame:AlphaGame}=SurvivorTrial,{BattleV13:AlphaBattle}=SurvivorBattleV13;let game=new AlphaGame(Math.random,A.ids),running=false,menuPaused=false,tutorialPaused=false,readyAnnounced=false,runMode='normal',runStage=1,seed=0;const keys=new Set(),moves=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD']);
let width=window.innerWidth,height=window.innerHeight,pointer=null,scene=null;
const legacyRender=false,debugHitboxes=false;
const {swordPolygon,FIREBALL_SIZE,SWORD_SPIN,ATTACK}=SurvivorBattleV13;
const quality=SurvivorRenderQuality;let display=quality.plan(width,height,window.devicePixelRatio,{legacy:legacyRender});
let joy={x:0,y:0,ox:0,oy:0},fight=new AlphaBattle();
const {StageFlow}=SurvivorStageFlow,{DemonBattle}=SurvivorDemonBattle;let flow=new StageFlow(),warpStarted=0,introStarted=0,introAge=0,deathAge=0,deathStarted=0,deathBoss=null;
const ISO=.75,Y=y=>y*ISO,isoView=SurvivorCourtyardView;
const threeQuarter=()=>true,activeView=()=>graveyardDebug&&graveArea>1?SurvivorGraveyardPerspective:isoView,tilt=()=>activeView().T,theta=()=>activeView().A;
const project=(x,y)=>activeView().project(x,y),PX=(x,y)=>project(x,y).x,PY=(x,y)=>project(x,y).y;
const projectAngle=(y,x)=>{const p=project(x,y);return Math.atan2(p.y,p.x)};
let screenFace='down',graveyardDebug=false,graveArea=0,graveIntro=null,graveIntroStarted=0,graveIntroAge=0,clearCollectionNext=null;
const GA=SurvivorGraveyardAreas;
const areaLabel=()=>[null,UI.t('2-1 墓場','2-1 Graveyard'),UI.t('2-2 地下納骨堂','2-2 Catacombs'),UI.t('2-3 ボスエリア','2-3 Boss arena')][graveArea];
function clearGraveIntro(){
 if(!graveIntro)return;
 UI.stopGraveIntro();graveIntro.destroy();graveIntro=null;scene?.playerRing?.setVisible(true);
 const b=SurvivorGraveyardPerspective.bounds(GA);scene?.cameras.main.setBounds(b.x,b.y,b.w,b.h);
 document.body.classList.remove('grave-intro');stageStatus.hidden=true;stageStatus.style.opacity='';
}
function startGraveIntro(){
 if(graveIntro)return;
 flow.phase='grave-intro';clearInput();tutorialPaused=false;game.moving=false;game.walk=0;
 scene.playerRing.setVisible(false);document.body.classList.add('grave-intro');
 stageStatus.hidden=true;stageStatus.style.opacity='';UI.prepareBossMusic(3);
 graveIntro=SurvivorGraveIntro.create(scene,GA);graveIntroStarted=performance.now();graveIntroAge=0;
 scene.cameras.main.removeBounds();scene.cameraView();
 UI.startGraveIntro(()=>Math.max(0,(performance.now()-graveIntroStarted)/1000));
}
// The floor drawing and navigation share one obstacle layout for every retry.
const graveProps=[null,[],[],[]],graveDecor=[];
for(let i=1;i<24;i+=3)for(let j=1;j<20;j+=3){
 if(Math.abs(i-12)<2&&Math.abs(j-10)<2)continue;
 const n=(i*29+j*17+i*j)%11,p=isoView.project((i+.35)*100,(j+.4)*100);
 const solid=[2,3,7,8].includes(n);
 graveDecor.push({n,p,solid});
 if(solid)graveProps[1].push({...isoView.inverse(p.x,p.y-6),r:n===2||n===3?21:15})
}
async function preparePaths(){
 for(const area of [1,2])await SurvivorGraveyardCombat.prepareNav(area,graveProps[area])
}
function setupGraveArea(area){
 fight.escapeTrail=null;game.escapeUntil=0;
 clearGraveIntro();game.openPuddingArea();
 graveyardDebug=true;graveArea=area;flow.stage=2;fight.graveyardDebug=true;fight.debugArea=area;
 if(area<3)scene.warmArea(area+1);
 scene.restoreCourtyard();const props=area===1?scene.drawGraveyard(): (scene.drawGraveArea(area),graveProps[area]);
 const block=(x,y)=>GA.blocked(area,x,y,props);game.debugBlocked=block;game.debugMove=area===2?GA.moveCatacombPlayer:(...v)=>GA.move(block,...v);
 game.debugDropPlacement=area===2?p=>SurvivorGraveyardPerspective.placePudding(GA,SurvivorCatacombView,p,game.puddings,scene.puddingObstacles||[]):null;
 fight.debugBlocked=area===1?block:null;fight.debugMove=area===1?game.debugMove:null;
 fight.orbPoints=[];fight.orbField=null;fight.graveCombat=area<=2?new SurvivorGraveyardCombat.Combat(area,props,game.time,fight.stats.kills):null;
 if(fight.graveCombat){fight.cool=0;fight.guard=0;fight.event=null;fight.ultimateBurst=null;}
 Object.assign(game,GA.start(area),{moving:false,walk:0});screenFace='down';
 hidePortalNotice();flow.portal=null;flow.clearAge=0;setText(battleTime,areaLabel());if(area===3)UI.prepareBossMusic(3);else UI.graveMusic(area);if(fight.graveCombat)updateGraveObjective();
 if(area===1){
  const n=game.puddings.length;game.puddings=game.puddings.filter(p=>!block(p.x,p.y));while(game.puddings.length<n&&game.spawn()){}
 }else{game.puddings=[];game.effects=[]}
 if(area===3&&flow.phase!=='warp')startGraveIntro();
}
function updateGraveObjective(){
 const combat=fight.graveCombat;if(!graveyardDebug||!combat||combat.boss)return;
 const {target,value,complete}=combat.objective(fight,game);
 if(complete&&!flow.portal&&fight.hp&&!game.puddingClosed){flow.portal=GA.portal(graveArea);startAreaCollection('grave-portal')}
 const count=graveArea===1?UI.t('生存 '+value+'/'+target+'秒','Survive '+value+'/'+target+'s'):UI.t('撃破 '+value+'/'+target,'Kills '+value+'/'+target);
 setText(battleTime,areaLabel()+' · '+count);
}
const portalNotice=document.getElementById('portal-notice'),portalOpen=document.getElementById('portal-open');
let portalNoticeTimer;
function hidePortalNotice(){clearTimeout(portalNoticeTimer);portalNotice.hidden=true;portalOpen.hidden=true}
function showPortalNotice(){
 hidePortalNotice();portalNotice.querySelector('small').textContent=UI.t('魔法陣に入り、次のエリアへ','Enter the portal to proceed.');
 portalOpen.textContent=UI.t('魔法陣解放','PORTAL OPEN');
 portalNotice.hidden=false;portalOpen.hidden=false;
 portalNoticeTimer=setTimeout(()=>{portalNotice.hidden=true},3000);
}
const MAP_MARGIN={left:46,right:46,top:78,bottom:56};
const stageStatus=document.getElementById('stage-status'),warpCover=document.getElementById('warp-cover');
const canMove=()=>flow.phase==='battle'||flow.phase==='collect'||flow.phase==='arena'||flow.phase==='pudding-collect';
function startAreaCollection(next){clearCollectionNext=next;game.beginAreaCollection();flow.phase='pudding-collect';clearInput();tutorialPaused=false;fight.orbPoints=[];fight.orbField=null;stageStatus.textContent=UI.t('プリン全回収！','COLLECTING PUDDINGS!');stageStatus.hidden=false;}
function resetStage(){if(scene)scene.balanceStart=null;scene?.graveDeathView?.destroy();if(scene){scene.graveDeathView=null;scene.playerRing?.setVisible(true)}clearCollectionNext=null;clearGraveIntro();fight.graveCombat=null;graveyardDebug=false;graveArea=0;game.debugBlocked=null;game.debugMove=null;game.debugDropPlacement=null;hidePortalNotice();flow=new StageFlow();introStarted=0;introAge=0;deathAge=0;deathBoss=null;screenFace='down';stageStatus.hidden=true;warpCover.hidden=true;document.body.classList.remove('stage-warping','grave-death');scene?.restoreCourtyard()}
const upgrade=document.querySelector('#upgrade'),xpBar=document.querySelector('#xpbar'),xpLabel=document.querySelector('#xlabel'),levelLabel=document.querySelector('#lvl');
const end=document.querySelector('#end'),life=document.querySelector('#life'),hp=document.querySelector('#hp');
const loadout=document.querySelector('#loadout'),battleTime=document.querySelector('#battle-time'),u=document.querySelector('#ultimate'),guide=document.querySelector('#ultimate-guide'),bossHUD=document.querySelector('#boss-hud'),bossFill=bossHUD.querySelector('i'),bossText=bossHUD.querySelector('b'),eventHUD=document.querySelector('#event-hud');
const eventNames={pudding:['プリン大量出現！','Pudding rain!'],swarm:['敵の大群！','Enemy swarm!']};
const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value},setWidth=(el,value)=>{if(el.style.width!==value)el.style.width=value};
let gearSignature='';
function progressHUD(){
 const p=game.progress;setText(levelLabel,'LV. '+p.level);setText(xpLabel,p.need===Number.MAX_SAFE_INTEGER?'MAX':p.xp+' / '+p.need);setWidth(xpBar,Math.min(100,p.xp/p.need*100)+'%');const signature=UI.t('ja','en')+'|'+[...p.build.selected].map(id=>id+':'+p.gearRanks[id]).join(',');if(signature===gearSignature)return;gearSignature=signature;loadout.replaceChildren(...[...p.build.selected].map(id=>{const i=A.catalog.equipment.get(id),el=document.createElement('div');el.className='hud-gear category-'+i.type;el.title=UI.t(i.nameJa,i.nameEn);const rank=document.createElement('span');rank.textContent=p.gearRanks[id];el.append(UI.icon(i),rank);return el}))
}
function showUpgrade(){
 const p=game.progress;UI.sound('level');clearInput();progressHUD();upgrade.hidden=false;
 document.querySelector('#upgradelevel').textContent=UI.t('レベル ','LEVEL ')+p.level;document.querySelector('#upgrade').querySelector('p').textContent=UI.t('所持装備 '+p.build.selected.size+'/'+(['31','33','34'].some(id=>p.build.selected.has(id))?3:5)+' · 1つ選択','Equipment '+p.build.selected.size+'/'+(['31','33','34'].some(id=>p.build.selected.has(id))?3:5)+' · Choose one');
 const slots=document.querySelector('#choices');slots.replaceChildren();
 for(const u of p.choices){
  const button=document.createElement('button');button.type='button';button.className='upgrade-card';
  const icon=document.createElement('span');icon.className='ability-icon';icon.textContent=u.symbol;icon.setAttribute('aria-hidden','true');
  const text=document.createElement('span');text.className='ability-text';
  const name=document.createElement('strong');name.textContent=UI.upgradeText(u)[0];
  const details=document.createElement('small');details.textContent=UI.upgradeText(u)[1];
  details.className='gain';text.append(name,details);
  if(u.nextRank===1){const cost=document.createElement('small');cost.className='cost';cost.textContent=UI.brief(u)[1];text.append(cost)}
  button.classList.add('category-'+u.type);button.append(UI.icon(u),text);
  const tag=document.createElement('span');tag.className='rank';tag.textContent=u.nextRank===1?UI.t('新規','NEW'):'Lv'+u.nextRank;button.append(tag)
  button.onclick=()=>{if(!p.choose(u.id,fight))return;UI.sound('equip');UI.discover([...p.build.selected],runMode);health();clearInput();progressHUD();if(p.choices.length)showUpgrade();else{upgrade.hidden=true;updateCombatHUD();if(!tutorialPaused)canvas.focus()}};
  slots.append(button)
 }
 const actions=document.querySelector('#upgrade-actions');actions.replaceChildren(...(lesson?[]:UI.levelTip()));if(lesson)upgrade.querySelector('p').textContent=UI.t(...lessons.upgrade);
 slots.firstElementChild?.focus({preventScroll:true})
}
function health(){
 life.style.width=(100*fight.hp/fight.maxHp)+'%';hp.textContent=Math.ceil(fight.hp)+' / '+fight.maxHp
 if(running&&!fight.hp){fight.clear=false;running=false;hidePortalNotice();stageStatus.hidden=true;clearInput();upgrade.hidden=true;updateCombatHUD();UI.result(game,fight,runMode,seed,runStage)}
}
document.querySelector('#again').onclick=()=>document.querySelector('#reset').click()

function clearInput(){keys.clear();pointer=null;joy.x=joy.y=0;stick.classList.remove('active');stick.style.left='';stick.style.top='';stick.style.bottom='';knob.style.transform=''}
let lesson=null;
const lessonNote=document.querySelector('#lesson-note'),skipLesson=document.querySelector('#skip-lesson');
const lessons={
 move:['指でドラッグ、または矢印キーで移動しよう！','Drag or use the arrow keys to move.'],
 attack:['攻撃は自動！ 敵を避けながら3体倒そう。','Attacks are automatic! Dodge and defeat 3 enemies.'],
 pickup:['プリンに近づいて回収しよう！','Move to the pudding to collect it!'],
 upgrade:['好きな装備を1つ強化しよう！','Choose an item to upgrade!'],
 ready:['',''],burst:['敵を一掃！','RAMPAGE!'],done:['','']
};
function showLesson(){
 const phase=lesson?.phase;
 lessonNote.hidden=!phase||phase==='ready'||phase==='upgrade';
 skipLesson.hidden=!lesson;
 if(lesson){
  setText(lessonNote,UI.t(...lessons[phase]));
  setText(skipLesson,UI.t('訓練をスキップ','Skip training'));
  setText(battleTime,UI.t('戦闘訓練','Training'))
 }
}
function finishLesson(done){
 if(!lesson)return;
 lesson=null;showLesson();UI.endTraining(done)
}
skipLesson.onclick=()=>finishLesson(false);
function pointAtUltimate(){
 if(!tutorialPaused)return;
 const rect=u.getBoundingClientRect();
 guide.style.setProperty('--ux',(rect.left+rect.width/2)+'px');
 guide.style.setProperty('--uy',rect.top+'px')
}
window.addEventListener('resize',()=>requestAnimationFrame(pointAtUltimate));
if(typeof ResizeObserver!=='undefined')new ResizeObserver(pointAtUltimate).observe(u);
function ultimate(){
 if(UI.prizeActive()||!running||menuPaused||lesson&&lesson.phase!=='ready')return;
 if((flow.phase==='battle'||flow.phase==='arena')&&fight.activate(game)){
  if(lesson){lesson.phase='burst';lesson.elapsed=0;showLesson()}
  if(tutorialPaused){UI.completeUltimateTutorial();tutorialPaused=false}
  canvas.focus({preventScroll:true});if(game.progress.hero!=='dorian')UI.rampage();updateCombatHUD()
 }
}
IrisTraining.bindButton(u,ultimate);
window.addEventListener('keydown',e=>{if(UI.prizeActive())return;if(running&&!menuPaused&&e.code==='Space'){e.preventDefault();if(!e.repeat)ultimate()}if(running&&!menuPaused&&!tutorialPaused&&canMove()&&moves.has(e.code)){e.preventDefault();keys.add(e.code)}});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
canvas.addEventListener('pointerdown',e=>{if(UI.prizeActive()||!running||menuPaused||tutorialPaused||!canMove()||pointer!==null||game.progress.choices.length||!fight.hp)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);joy.ox=clamp(e.clientX,58,width-58);joy.oy=clamp(e.clientY,58,height-58);stick.classList.add('active');stick.style.left=(joy.ox-56)+'px';stick.style.top=(joy.oy-56)+'px';stick.style.bottom='auto';updateJoy(e)});
function updateJoy(e){const x=e.clientX-joy.ox,y=e.clientY-joy.oy,m=Math.max(1,len(x,y)/41);joy.x=x/m/41;joy.y=y/m/41;knob.style.transform='translate('+joy.x*35+'px,'+joy.y*35+'px)'}
canvas.addEventListener('pointermove',e=>{if(e.pointerId===pointer)updateJoy(e)});for(let evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{if(e.pointerId===pointer)clearInput()});
document.getElementById('reset').addEventListener('click',()=>{
 if(lesson){finishLesson(false);return}if(!running){UI.home();return}if(UI.prizeActive()||menuPaused||!canMove())return;
 menuPaused=true;clearInput();
 UI.battleMenu(()=>{menuPaused=false;clearInput();if(!tutorialPaused&&!game.progress.choices.length)canvas.focus()},
 ()=>{running=false;menuPaused=false;tutorialPaused=false;fight.abandoned=true;UI.settlePuddings(game,runMode);SurvivorStageFlow.clearCombat(fight);fight.magma=[];game.puddings=[];game.effects=[];resetStage();scene?.sync();clearInput();upgrade.hidden=true;updateCombatHUD();UI.home()})
});
 function seeded(n){return()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
 // Reset the finished simulation immediately, before initial equipment selection.
 UI.setRetry(()=>{running=false;menuPaused=false;tutorialPaused=false;readyAnnounced=false;game=new AlphaGame(Math.random,A.ids);game.clearTime=0;fight=new AlphaBattle();resetStage();seed=0;clearInput();end.hidden=true;upgrade.hidden=true;document.querySelector('#choices').replaceChildren();document.querySelector('#upgrade-actions').replaceChildren();health();progressHUD();document.querySelector('#battle-time').textContent='0:00';scene?.cameras.main.resetFX();scene?.sync();updateCombatHUD()});
 UI.setBegin(({mode,hero='iris',ids,unlocked,stage=1})=>{
  menuPaused=false;tutorialPaused=false;readyAnnounced=false;seed=Math.floor(Math.random()*4294967296);runMode=mode;runStage=stage===2?2:1;
  UI.resetUnlockNotices();game=new AlphaGame(seeded(seed),unlocked,runStage);game.clearTime=0;fight=new AlphaBattle();resetStage();if(runMode==='normal')game.onUniqueKill=e=>{UI.rollUnique(e);if(UI.prizeActive())clearInput()};game.progress.hero=hero;game.progress.setEquipment(ids,fight);UI.discover(ids,runMode);lesson=runMode==='training'?new IrisTraining.Training(game,fight):null;
  clearInput();end.hidden=true;upgrade.hidden=true;running=true;document.querySelector('#battle-time').textContent='0:00';
  showLesson();  if(runStage===2)setupGraveArea(1);
  health();progressHUD();scene?.sync();updateCombatHUD();canvas.focus();if(runMode==='normal')UI.battleTip(ids)
 });
 UI.home();
 document.addEventListener('contextmenu',e=>{if(running&&e.target.closest?.('#game,#hud,#ultimate,#ultimate-guide,#upgrade,#alpha-menu'))e.preventDefault()});
function updateCombatHUD(){
 const dorian=game.progress.hero==='dorian';
 document.body.classList.toggle('dorian-run',dorian&&running);
 const charged=running&&(flow.phase==='battle'||flow.phase==='arena')&&fight.energy>=100&&!fight.cooldown(game)&&!fight.ultimateBurst,ready=charged&&!game.progress.choices.length;
 if(u.disabled===ready)u.disabled=!ready;
 if(ready&&!readyAnnounced){readyAnnounced=true;UI.sound('ready')}
 if(ready&&(lesson||!UI.ultimateTutorialDone())&&!tutorialPaused){
  tutorialPaused=true;u.focus({preventScroll:true});
  guide.querySelector('span').textContent=UI.t('敵を倒すと魔力がたまるよ。100%になったら右下をタップして魔力解放！','Defeat enemies to charge power. At 100%, tap RAMPAGE at the bottom right!');
  if(dorian)guide.querySelector('span').textContent=game.progress.build.selected.has('05')?UI.t('右下をタップして巨大コウモリに変身！10秒間、魔珠の威力＋50％。','Tap to transform for 10s. +50% orb damage.'):UI.t('右下をタップして巨大コウモリに変身！10秒間、攻撃力＋25％・攻撃速度＋20％。','Tap to transform for 10s. +25% damage and +20% attack speed.');
  guide.querySelector('small').textContent=UI.t('PCではスペースキーでも発動','On PC, you can also press Space.');
  requestAnimationFrame(pointAtUltimate)
 }
 if(!charged)readyAnnounced=false;if(!ready)tutorialPaused=false;
 if(guide.hidden===tutorialPaused)guide.hidden=!tutorialPaused;u.classList.toggle('ultimate-ready',ready);u.classList.toggle('ultimate-teach',tutorialPaused);guide.setAttribute('aria-hidden',String(!tutorialPaused));
 const charge=Math.floor(fight.energy)+'%';if(u.style.getPropertyValue('--charge')!==charge)u.style.setProperty('--charge',charge);setText(u,game.batUntil>game.time?UI.t('変身中 ','Bat ')+Math.ceil(game.batUntil-game.time)+'s':dorian&&ready?UI.t('変身！','Transform!'):fight.cooldown(game)>0?UI.t('再使用まで ','Cooldown ')+Math.ceil(fight.cooldown(game))+'s · '+Math.floor(fight.energy)+'%':ready?UI.t('魔力解放！','RAMPAGE!'):UI.t('魔力 ','POWER ')+Math.floor(fight.energy)+'%');
 const boss=fight.enemies.find(e=>e.boss&&e.hp),bar=bossHUD;if(bar.hidden===!!boss)bar.hidden=!boss;if(boss){setWidth(bossFill,(100*boss.hp/boss.max)+'%');setText(bossText,(boss.dragon?'GRAVE DRAGON · '+(boss.phase===2?'II':'I'):boss.archdemon?UI.t('大悪魔','ARCHDEMON')+' · '+(boss.phase===2?'II':'I'):UI.t('ボス','BOSS'))+' '+Math.ceil(boss.hp)+' / '+boss.max+(boss.frozenUntil>game.time?' ❄ '+UI.t('凍結中','FROZEN'):boss.freezeNeed?' ❄ '+boss.freezeStack+'/'+boss.freezeNeed:''))}
 const banner=eventHUD,event=fight.event;if(banner.hidden===!!event)banner.hidden=!event;setText(banner,event?UI.t(...eventNames[event.type]):'');

 for(const [kind,n] of Object.entries(fight.sounds))if(n&&kind!=='bossShake')UI.sound(kind);if(scene&&(fight.sounds.rumble&&fight.counterFx||fight.sounds.punchUltimate||fight.sounds.ultimate||fight.sounds.boss||fight.sounds.bossShake||fight.sounds.blast>=3)&&!matchMedia('(prefers-reduced-motion:reduce)').matches)scene.cameras.main.shake(105,.0025);fight.sounds={};
}

// The simulation remains deterministic and independent from rendering. Phaser owns
// the frame loop, texture loading, world camera, display list, and sprite rendering.
const mapPresence=new WeakMap();
function syncObjects(map, items, create, update, visible){
 let present=mapPresence.get(map);if(!present){present=new Set();mapPresence.set(map,present)}for(const item of items)present.add(item);
 for(const [item,view] of map)if(!present.has(item)){view.destroy();map.delete(item)}
 for(const item of items){let view=map.get(item);if(visible&&!visible(item)){if(view&&view.visible)view.setVisible(false);continue}if(!view){view=create(item);map.set(item,view)}else if(visible&&!view.visible)view.setVisible(true);update(view,item)}present.clear()
}
function tile(i,j){let a=((i*73856093)^(j*19349663))>>>0;return [0xb9a396,0xbda79a,0xc1aa9a,0xb6a094][a%4]}
if(typeof Phaser==='undefined'){loading.textContent=UI.t('ゲームエンジンを読み込めません。再読み込みしてください。','Could not load the game engine. Reload to try again.');return}
// Only static, coplanar floor images. Keep actors, ledges and effects in Phaser's
// normal depth order. WebGL already batches these textures.
function cacheFloor(scene,tiles){
 if(scene.game.renderer.type!==Phaser.CANVAS||!tiles.length)return;
 let surface=null,ctx=null,last=null;
 const release=()=>{
  if(surface)surface.width=surface.height=0;
  surface=ctx=last=null;
 };
 scene.releaseFloor?.();
 const native=tiles[0].renderCanvas;
 function render(renderer,obj,cam,parent){
  if(scene.releaseFloor!==release){scene.releaseFloor?.();scene.releaseFloor=release}
  const m=cam.matrix,target=renderer.currentContext,w=target.canvas.width,h=target.canvas.height;
  if(parent||m.b||m.c||m.a<=0||m.d<=0||cam.alpha!==1||cam.roundPixels||cam.renderRoundPixels||w*h>6500000){
   if(w*h>6500000)release();
   return native.call(obj,renderer,obj,cam,parent)
  }
  const frame=scene.game.loop.frame;
  if(last?.frame===frame&&last.cam===cam)return;
  const pad=Math.min(192,Math.ceil(Math.min(w,h)*.12));
  const x=m.e-m.a*cam.scrollX,y=m.f-m.d*cam.scrollY;
  // Avoid allocating beyond the mobile canvas budget, including overscan.
  if((w+2*pad)*(h+2*pad)>9000000||Math.max(w,h)+2*pad>4096){
   release();return native.call(obj,renderer,obj,cam,parent)
  }
  if(!last||last.cam!==cam||last.w!==w||last.h!==h||last.ax!==m.a||last.ay!==m.d||
     Math.abs(x-last.x)>pad-2||Math.abs(y-last.y)>pad-2){
   if(!surface||surface.width!==w+2*pad||surface.height!==h+2*pad){
    release();surface=document.createElement('canvas');
    surface.width=w+2*pad;surface.height=h+2*pad;
    ctx=surface.getContext('2d');
    if(!ctx){release();return native.call(obj,renderer,obj,cam,parent)}
   }
   ctx.clearRect(0,0,surface.width,surface.height);
   const matrix=new Phaser.GameObjects.Components.TransformMatrix().copyFrom(m);
   matrix.e+=pad;matrix.f+=pad;
   const view={matrix,scrollX:cam.scrollX,scrollY:cam.scrollY,alpha:1,roundPixels:false,renderRoundPixels:false};
   renderer.currentContext=ctx;
   try{
    for(const tile of tiles){
     const left=x+tile.x*m.a,top=y+tile.y*m.d;
     if(left>w+pad||top>h+pad||left+tile.displayWidth*m.a< -pad||top+tile.displayHeight*m.d< -pad)continue;
     renderer.batchSprite(tile,tile.frame,view);
    }
   }finally{renderer.currentContext=target}
   last={cam,w,h,ax:m.a,ay:m.d,x,y};
  }
  last.frame=frame;
  // Copy at native buffer density; never rescale the cached pixels.
  target.save();target.resetTransform();
  target.drawImage(surface,Math.round(x-last.x)-pad,Math.round(y-last.y)-pad);
  target.restore();
 }
 for(const tile of tiles)tile.renderCanvas=render;
}

class PuddingScene extends Phaser.Scene{
 constructor(){super({key:'PuddingSurvivor'});}
 preload(){
  const cell=legacyRender?256:512;
  this.load.spritesheet('directions',legacyRender?'assets__directions.png?v=3':'assets__directions-hd.png?v=17',{frameWidth:cell,frameHeight:cell});
  this.load.spritesheet('walk',legacyRender?'assets__iris-chibi.png':'assets__iris-chibi-hd.png?v=17',{frameWidth:cell,frameHeight:cell});
  SurvivorDorian.preload(this);this.load.image('idle','assets__iris-idle.png');
  this.load.image('core-blade-projectile','assets__core-blade-projectile.png?v=72');
  this.load.image('courtyard','assets__courtyard.png');
  this.load.image('demon-front-source','assets__boss-atlas.png');
  this.load.image('demon-side-source','assets__boss-side.png');
  this.load.image('demon-back-source','assets__boss-back.png');
  this.load.json('demon-rig','assets__demon-rig.json');
  this.load.spritesheet('foes','assets__enemy-run.png',{frameWidth:256,frameHeight:256});
  this.load.on('loaderror',()=>{this.failed=true;loading.textContent=UI.t('アイリスの画像を読み込めません。再読み込みしてください。','Could not load the Iris artwork. Reload to try again.')});
 }
 queueWeaponAssets(ids){
  const needed=[];
  const sheet=(key,path,frames=true)=>{
   needed.push(key);
   if(this.textures.exists(key))return;
   if(frames)this.load.spritesheet(key,path,{frameWidth:256,frameHeight:256});
   else this.load.image(key,path);
  };
  if(ids.includes('31'))sheet('iris-punch','assets__iris-punch-v76.png');
  if(ids.includes('32')){
   sheet('iris-balance','assets__iris-balance-v84.png');
   sheet('iris-spin','assets__iris-spin-v83.png',false);
  }
  if(ids.includes('33')){
   sheet('counter-smoke','assets__counter-smoke-v91.png');
   sheet('iris-counter','assets__iris-counter-v89.png');
  }
  if(ids.includes('34'))sheet('escape','assets__escape-v92.png');
  return needed
 }
 setupSpin(){
  if(this.spinReady)return;
  {
   const sheet=this.textures.get('iris-spin');
   // Horizontal boot anchors, same baseline in each 440px row.
   [223,656,1090,1552,223,667,1124,1552].forEach((x,i)=>sheet.add(i,0,x-199,i<4?0:440,398,440))
  }
  this.spinReady=true;
 }
 // One Phaser loader per scene. Only hold it for the current batch.
 withLoader(task){
  const work=this.loaderTail.then(task);
  this.loaderTail=work.catch(()=>{});
  return work
 }
 async prepareRun(stage,ids){
  const area=stage===2?this.prepareArea(1):Promise.resolve();
  const weapon=this.withLoader(async()=>{
  const needed=this.queueWeaponAssets(ids);
  if(needed.some(key=>!this.textures.exists(key))){
   await new Promise(resolve=>{this.load.once('complete',resolve);this.load.start()});
   if(needed.some(key=>!this.textures.exists(key)))throw Error('Weapon assets')
  }
  if(ids.includes('32'))this.setupSpin();
  });
  await Promise.all([area,weapon])
 }
 graveFiles(area){
  const files=[],load={};
  for(const type of ['image','spritesheet'])load[type]=(...args)=>files.push({type,args});
  if(area===1){
   load.image('graveyard','assets__graveyard.png');
   load.spritesheet('black-knight','assets__black-knight.png',{frameWidth:640,frameHeight:640});
  }
  if(area<3){
   for(const key of area===1?['knight','archer']:['cart','wraith','curse'])
    load.spritesheet('attack-'+key,'assets__attack-'+key+'.png',{frameWidth:320,frameHeight:320});
   for(const key of area===1?['archer']:['cart','wraith']){
    const cell=key==='cart'?320:256;
    load.spritesheet('stage2-'+key,'assets__stage2-'+key+'.png',{frameWidth:cell,frameHeight:cell});
   }
  }
  if(area>1){
   const key=area===2?'catacomb':'mausoleum';
   for(const suffix of ['approved','arena','atlas'])load.image(key+'-'+suffix,'assets__'+key+'-'+suffix+'.png');
  }
  if(area===3){
   SurvivorGraveIntro.preload({load});
   SurvivorGraveDeath.preload({load});
   for(const k of ['charge','fire','mid','launch','flight','dive'])load.spritesheet('dragon-'+k,'assets__dragon-battle__'+k+'.png',{frameWidth:443,frameHeight:443});
   for(let i=0;i<3;i++)load.image('dragon-spike-'+i,'assets__dragon-battle__spike-'+i+'.png');
  }
  return files
 }
 queueGraveAssets(){
  // Debug supports direct entry into any area.
  for(const area of [1,2,3])for(const {type,args} of this.graveFiles(area))this.load[type](...args)
 }
 async loadAreaFiles(area){
  const files=this.graveFiles(area),size=area===1?files.length:1;
  for(let i=0;i<files.length;i+=size){
   if(area!==1)await new Promise(resolve=>setTimeout(resolve,48));
   await this.withLoader(async()=>{
    const batch=files.slice(i,i+size).filter(f=>!this.textures.exists(f.args[0]));
    if(!batch.length)return;
    for(const {type,args} of batch)this.load[type](...args);
    await new Promise(resolve=>{this.load.once('complete',resolve);this.load.start()});
    if(batch.some(f=>!this.textures.exists(f.args[0])))throw Error('Stage 2-'+area+' assets')
   })
  }
  if(area===1)this.textures.get('black-knight').setFilter(Phaser.Textures.FilterMode.LINEAR)
 }
 prepareArea(area){
  if(this.readyAreas.has(area))return Promise.resolve();
  if(this.areaJobs.has(area))return this.areaJobs.get(area);
  const paths=area<3?SurvivorGraveyardCombat.prepareNav(area,graveProps[area],area===2?3:7):null;
  const job=Promise.allSettled([paths,this.loadAreaFiles(area)]).then(results=>{
   const error=results.find(r=>r.status==='rejected');
   if(error)throw error.reason;
   this.readyAreas.add(area);this.retryAt.delete(area)
  }).finally(()=>this.areaJobs.delete(area));
  this.areaJobs.set(area,job);return job
 }
 warmArea(area){
  if(this.readyAreas.has(area)||this.areaJobs.has(area)||performance.now()<(this.retryAt.get(area)||0))return;
  this.prepareArea(area).catch(()=>this.retryAt.set(area,performance.now()+2000))
 }
 waitForArea(area){
  if(this.readyAreas.has(area))return false;
  this.warmArea(area);
  portalOpen.hidden=false;
  portalOpen.textContent=this.retryAt.has(area)?UI.t('読み込み再試行中…','Retrying…'):UI.t('読み込み中…','Loading…');
  return true
 }
 create(){
  if(this.failed){return}
  this.load.removeAllListeners('loaderror');
  this.loaderTail=Promise.resolve();
  this.readyAreas=new Set();
  this.areaJobs=new Map();this.retryAt=new Map();
  UI.setPreviewStage(stage=>{if(stage===2)this.warmArea(1)});
  UI.setPrepare((stage,ids)=>this.prepareRun(stage,ids));
  scene=this;
  this.dragonBackFx=this.add.graphics().setDepth(0);this.dragonSpikeViews=new Map();this.graveFx=this.add.graphics().setDepth(3001);this.graveCurseFx=this.add.graphics().setDepth(-1);this.puddingViews=new Map();this.enemyViews=new Map();this.shotViews=new Map();this.hitViews=new Map();this.burstViews=new Map();this.effectViews=new Map();this.floorViews=new Map();this.hazardViews=new Map();this.magmaViews=new Map();this.hostileViews=new Map();this.damageViews=new Map();
  this.groundViews=[];this.arenaViews=[];this.arenaKeys=[];this.courtyardEdges=[];this.drawGround();cacheFloor(this,this.groundViews);this.events.once("shutdown",()=>this.releaseFloor?.());this.courtyardEdges=this.drawEdges(WORLD,false);this.introGround=this.add.graphics().setDepth(-.5);this.introFx=this.add.graphics().setDepth(2900);
  this.makeTextures();this.makeSwordTextures();
  const shadow=this.makeShadow(40,16,.48),playerRing=this.add.graphics();playerRing.lineStyle(1.5,0xfff7dc,.78).strokeEllipse(0,-1,42,15*ISO).lineStyle(1,0x51314d,.65).strokeEllipse(0,-1,46,18*ISO);
  this.playerSprite=this.add.sprite(0,-90,'idle').setOrigin(.5,0).setDisplaySize(92,92);
  this.portalSeal=this.add.graphics().setDepth(-2);this.warpGlow=this.add.graphics();this.ultimateSeal=this.add.graphics().setDepth(-2);this.playerMarker=this.add.graphics();this.playerRing=playerRing;this.player=this.add.container(game.x,game.y,[shadow,playerRing,this.playerSprite,this.playerMarker]);
  this.setMapBounds(WORLD);
  this.scale.on('resize',()=>{this.cameraView();});
  window.addEventListener('resize',()=>{display=quality.plan(window.innerWidth,window.innerHeight,window.devicePixelRatio,{legacy:legacyRender,canvas:this.game.renderer.type===Phaser.CANVAS});width=display.width;height=display.height;canvas.dataset.renderScale=String(display.scale);this.scale.resize(display.bufferWidth,display.bufferHeight);this.cameraView();this.sync()});
  for(const key of ['idle','walk','directions','foes','courtyard'])this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
  this.sync();progressHUD();
  const ready=()=>{loading.hidden=true;UI.setDebugReady()};
  ready();
  canvas.dataset.renderScale=String(display.scale);canvas.dataset.engine='Phaser '+Phaser.VERSION;canvas.dataset.renderer=this.game.renderer.type===Phaser.WEBGL?'WebGL':'Canvas';
 }
 drawGraveyard(){
  for(const v of [...this.groundViews,...this.courtyardEdges])v.setVisible(false);
  const P=isoView,b=P.bounds(WORLD.w,WORLD.h),pad=150;
  const tex=this.textures.createCanvas('grave-floor',Math.ceil(b.w)+2*pad,Math.ceil(b.h)+2*pad),ctx=tex.getContext('2d');
  const atlas=this.textures.get('graveyard').getSourceImage();
  ctx.fillStyle='#382940';ctx.fillRect(0,0,tex.width,tex.height);
  ctx.translate(pad-b.x,pad-b.y);
  const tiles=[[68,16,286,180],[365,16,279,179],[656,17,275,177],[948,20,256,171]];
  const point=(i,j)=>P.project(i*100,j*100);
  function place(rect,p,w){
   const [x,y,a,h]=rect;
   ctx.drawImage(atlas,x,y,a,h,p.x-w/2,p.y-h*w/a,w,h*w/a)
  }
  for(let i=-1;i<=24;i++)for(let j=-1;j<=20;j++){
   const p=point(i+.5,j+.5),n=((i*73856093)^(j*19349663))>>>0;
   const path=Math.abs(i-11.5)<1||Math.abs(j-9.5)<1;
   const tile=tiles[path?0:n%11===0?3:1+n%2];
   ctx.drawImage(atlas,...tile,p.x-73,p.y-42,146,84)
  }
  const props=[[49,232,170,162],[420,241,144,144],[580,197,139,199],[742,208,132,186],[1114,209,274,193],[18,611,304,264],[331,645,192,198],[1395,647,104,194],[1505,619,111,218],[1630,648,142,197],[894,244,185,132]];
  const items=[];
  for(let i=0;i<24;i++)for(const j of [-.24,20.24])items.push([i+.5,j,i]);
  for(let j=0;j<20;j++)for(const i of [-.24,24.24])items.push([i,j+.5,j]);
  items.sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
  for(const [i,j,n] of items)place(n%4===0?[324,396,355,206]:[32,416,284,183],point(i,j),105);
  for(const {n,p,solid} of graveDecor){
   const [x,y,w,h]=props[n],width=[49,46,45,46,79,103,77,41,41,49,55][n];
   const key='grave-prop-'+n;
   if(!this.textures.get('graveyard').has(key))this.textures.get('graveyard').add(key,0,x,y,w,h);
   this.arenaViews.push(this.add.image(p.x,p.y,'graveyard',key).setOrigin(.5,1).setDisplaySize(width,width*h/w).setDepth(solid?p.y-4:-30))
  }
  tex.refresh();this.arenaKeys.push('grave-floor');
  this.arenaViews.push(this.add.image(b.x-pad,b.y-pad,'grave-floor').setOrigin(0).setDepth(-100))
  cacheFloor(this,this.arenaViews.filter(t=>t.depth===-100));
  return graveProps[1]
 }
 drawGraveArea(area){
  for(const v of [...this.groundViews,...this.courtyardEdges])v.setVisible(false);
  SurvivorGraveyardPerspective.draw(this,GA,area,SurvivorCatacombView);
  if(area===2)cacheFloor(this,this.arenaViews.filter(t=>t.depth===-100));
 }
 drawGround(){
  const source=this.textures.get('courtyard').getSourceImage(),unit=600,P=isoView;
  for(let cy=0;cy<WORLD.h;cy+=unit)for(let cx=0;cx<WORLD.w;cx+=unit){
   const w=Math.min(unit,WORLD.w-cx),h=Math.min(unit,WORLD.h-cy),raw=document.createElement('canvas');raw.width=w;raw.height=h;const ctx=raw.getContext('2d');
   ctx.save();ctx.translate((cx/unit)%2?unit:0,(cy/unit)%2?unit:0);ctx.scale((cx/unit)%2?-1:1,(cy/unit)%2?-1:1);ctx.drawImage(source,0,0,unit,unit);ctx.restore();
   P.paths(ctx,WORLD,cx,cy,w,h);
   const corners=[P.project(0,0),P.project(w,0),P.project(w,h),P.project(0,h)],left=Math.floor(Math.min(...corners.map(p=>p.x))),top=Math.floor(Math.min(...corners.map(p=>p.y))),right=Math.ceil(Math.max(...corners.map(p=>p.x))),bottom=Math.ceil(Math.max(...corners.map(p=>p.y)));
   const key='floor-'+cx+'-'+cy,tex=this.textures.createCanvas(key,right-left,bottom-top),out=tex.getContext();out.setTransform(P.C,P.T*P.S,-P.S,P.T*P.C,-left,-top);out.drawImage(raw,0,0);tex.refresh();tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
   const q=P.project(cx,cy);this.groundViews.push(this.add.image(q.x+left,q.y+top,key).setOrigin(0).setDepth(-100));
  }
 }
 projectY(y,x=0){return PY(x,y)}
  projectX(x,y=0){return PX(x,y)}
  projectPoint(x,y){return project(x,y)}
  projectionTilt(){return tilt()}
  projectionAngle(){return theta()}
  projectAngle(y,x){return projectAngle(y,x)}
  setMapBounds(world){const m=MAP_MARGIN,b=isoView.bounds(world.w,world.h);this.cameras.main.setBounds(b.x-m.left,b.y-m.top,b.w+m.left+m.right,b.h+m.top+m.bottom)}
  makeShadow(w,h,opacity=.42){
   // All actors cast a small diagonal shadow to the lower right; a dark footprint anchors the feet.
   const g=this.add.graphics(),c=0x38283d;g.fillStyle(c,opacity*.52).fillEllipse(w*.29,h*.20,w*1.34,h*ISO*1.3);
   g.fillStyle(c,opacity).fillEllipse(0,-1,w*.80,h*ISO);return g
  }
  drawCourtyardEdges(world){
   const P=isoView,out=[],b=16,W=world.w,H=world.h,B=P.bounds(W,H);
   const ground=this.add.graphics().setDepth(-102);out.push(ground);
   // Graphics have no intrinsic bounds. Cull static decorations in projected world space.
   const bounded=(g,x,y,r)=>{
    const render=g.willRender;
    g.willRender=function(camera){
     const v=camera.worldView;
     return render.call(this,camera)&&(!v||!v.width||(x+r>=v.x&&x-r<=v.right&&y+r>=v.y&&y-r<=v.bottom))
    };
    return g
   };
   let dec,cellX,cellY;
   const poly=(g,pts,fill,stroke=null)=>{g.fillStyle(fill,1);if(stroke!==null)g.lineStyle(1.8,stroke,1);g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath().fillPath();if(stroke!==null)g.strokePath()};
   const q=(x,y,z=0)=>{const p=P.project(x,y);p.y-=z;return p};
   ground.fillStyle(0x7b8559,1).fillRect(B.x-900,B.y-900,B.w+1800,B.h+1800);
   poly(ground,[q(0,0),q(W,0),q(W,H),q(0,H)],0xbba18a);
   // Exterior grass and miniature shrubs are strictly outside the existing map.
   for(let j=-5;j<=Math.ceil(H/100)+5;j++)for(let i=-5;i<=Math.ceil(W/100)+5;i++){
    const n=P.hash(i,j),x=i*100+25+n*43,y=j*100+30+P.hash(j,i)*40;if(x>=0&&x<=W&&y>=0&&y<=H)continue;
    const p=q(x,y),cx=Math.floor(p.x/384),cy=Math.floor(p.y/384);
    if(!dec||cx!==cellX||cy!==cellY){
     cellX=cx;cellY=cy;
     dec=bounded(this.add.graphics().setDepth(-101),cx*384+192,cy*384+192,240);out.push(dec)
    }
    dec.fillStyle(n>.5?0x63734c:0x8e986b,.74).fillEllipse(p.x,p.y,20+n*26,8+n*10);
    if(n>.72){dec.fillStyle(0x46593d,.6).fillEllipse(p.x+6,p.y+3,34,14);dec.fillStyle(0x647e45,1).fillEllipse(p.x,p.y-6,29,23).fillEllipse(p.x-8,p.y-2,22,17);dec.fillStyle(0x95a762,.9).fillEllipse(p.x-5,p.y-10,14,8)}
    else{dec.lineStyle(1.5,0x586841,.8).lineBetween(p.x,p.y,p.x-6,p.y-8).lineBetween(p.x,p.y,p.x+2,p.y-11).lineBetween(p.x,p.y,p.x+7,p.y-6)}
   }
   const wall=(x1,y1,x2,y2,ox,oy,far)=>{
    const length=Math.hypot(x2-x1,y2-y1),n=Math.ceil(length/77),height=far?54:30;
    for(let i=0;i<n;i++){
     const u=i/n,v=(i+1)/n,ax=x1+(x2-x1)*u,ay=y1+(y2-y1)*u,bx=x1+(x2-x1)*v,by=y1+(y2-y1)*v;
     const a=q(ax,ay),bb=q(bx,by),at=q(ax,ay,height),bt=q(bx,by,height),ao=q(ax+ox,ay+oy,height),bo=q(bx+ox,by+oy,height),ab=q(ax+ox,ay+oy),bbo=q(bx+ox,by+oy);
     const g=this.add.graphics().setDepth(far?-88:Math.max(a.y,bb.y)+1);out.push(bounded(g,a.x,a.y,180));
     // Actual inner face, capped top and visible exterior face.
     poly(g,[a,bb,bt,at],0x9b8069,0x645043);
     poly(g,[ab,bbo,bo,ao],0x806550,0x514138);
     poly(g,[at,bt,bo,ao],0xc4b096,0x645043);
     g.lineStyle(2,0xdbc7a9,.9).lineBetween(ao.x,ao.y,bo.x,bo.y);
     g.lineStyle(1,0x665240,.75).lineBetween(a.x,a.y-height*.48,bb.x,bb.y-height*.48);
     if(far&&i%4===0){const mx=(ax+bx)/2,my=(ay+by)/2,p=q(mx+ox*.6,my+oy*.6,height);g.fillStyle(0x655f49,.8).fillEllipse(p.x,p.y-3,15,7);g.fillStyle(0x6e844d,1).fillEllipse(p.x-4,p.y-6,11,11).fillEllipse(p.x+5,p.y-5,13,10)}
    }
   };
   wall(b,b,W-b,b,0,-22,true);wall(b,b,b,H-b,-22,0,true);wall(b,H-b,W-b,H-b,0,22,false);wall(W-b,b,W-b,H-b,22,0,false);
   // Corner piers have upright stone faces, making the camera angle obvious.
   for(const [x,y] of [[b,b],[W-b,b],[b,H-b],[W-b,H-b]]){
    const h=72,r=20,near=x===W-b||y===H-b,g=this.add.graphics().setDepth(near?q(x+r,y+r).y+2:-87);out.push(g);
    const p=[q(x-r,y-r),q(x+r,y-r),q(x+r,y+r),q(x-r,y+r)],top=p.map(v=>({x:v.x,y:v.y-h}));
    poly(g,[p[1],p[2],top[2],top[1]],0x7e6653,0x574337);poly(g,[p[2],p[3],top[3],top[2]],0xa38c70,0x574337);poly(g,top,0xd1b99a,0x665043);
    g.lineStyle(2,0xe4cdb0,.8).lineBetween(top[0].x,top[0].y,top[1].x,top[1].y);g.lineStyle(1,0x65503f,.8).lineBetween(p[1].x,p[1].y-31,p[2].x,p[2].y-31).lineBetween(p[2].x,p[2].y-31,p[3].x,p[3].y-31);
   }
   return out;
  }
  drawEdges(world,lava){
   if(!lava)return this.drawCourtyardEdges(world);
   const P=isoView,b=world.border,W=world.w,H=world.h,B=P.bounds(W,H),out=[];
   const q=(x,y,z=0)=>{const p=P.project(x,y);return {x:p.x,y:p.y-z}};
   const poly=(g,pts,fill,stroke=0x21181e)=>{g.fillStyle(fill,1).lineStyle(1.6,stroke,1).beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath().fillPath().strokePath()};
   const outer=this.add.graphics().setDepth(-102);out.push(outer);
   outer.fillStyle(0x511b22,1).fillRect(B.x-900,B.y-900,B.w+1800,B.h+1800);
   // Molten surrounds beyond the map, with a raised basalt platform at the existing collision border.
   for(let j=-8;j<=Math.ceil(H/72)+8;j++)for(let i=-8;i<=Math.ceil(W/72)+8;i++){
    const x=i*72,y=j*72;if(x>=0&&x<=W&&y>=0&&y<=H)continue;
    const n=P.hash(i,j),a=q(x,y),c=q(x+46+n*26,y+10),d=q(x+80,y);
    outer.lineStyle(n>.76?5:2,n>.64?0xf4772d:0x9c3024,.75).beginPath().moveTo(a.x,a.y).lineTo(c.x,c.y).lineTo(d.x,d.y).strokePath();
   }
   const rim=(x1,y1,x2,y2,ox,oy,near)=>{
    const n=Math.ceil(Math.hypot(x2-x1,y2-y1)/76);
    for(let i=0;i<n;i++){
     const u=i/n,v=(i+1)/n,ax=x1+(x2-x1)*u,ay=y1+(y2-y1)*u,bx=x1+(x2-x1)*v,by=y1+(y2-y1)*v;
     const a=q(ax,ay),c=q(bx,by),d=q(bx+ox,by+oy),e=q(ax+ox,ay+oy),down=p=>({x:p.x,y:p.y+30});
     const g=this.add.graphics().setDepth(near?Math.max(a.y,c.y)+1:-89);out.push(g);
     if(near){poly(g,[e,d,down(d),down(e)],0x332730);g.lineStyle(2,0xe66c35,.85).lineBetween(e.x+3,e.y+6,d.x-3,d.y+20)}
     poly(g,[a,c,d,e],i%3===0?0x665254:0x514247);
     g.lineStyle(2,0xa17a69,.8).lineBetween(a.x,a.y,c.x,c.y);
    }
   };
   rim(b,b,W-b,b,0,-20,false);rim(b,b,b,H-b,-20,0,false);
   rim(b,H-b,W-b,H-b,0,20,true);rim(W-b,b,W-b,H-b,20,0,true);
   return out;
  }
  restoreCourtyard(){
  this.releaseFloor?.();
  this.deathView?.destroy();this.deathView=null;
  for(const v of this.arenaViews||[])v.destroy();for(const key of this.arenaKeys||[])this.textures.remove(key);
  this.arenaViews=[];this.arenaKeys=[];for(const v of [...(this.groundViews||[]),...(this.courtyardEdges||[])])v.setVisible(true);this.introGround?.clear();this.introFx?.clear();
  this.portalSeal?.clear();this.warpGlow?.clear();this.setMapBounds(WORLD);this.cameras.main.setBackgroundColor('#342530').resetFX();
 }
 drawArena(a){
  for(const v of [...this.groundViews,...this.courtyardEdges])v.setVisible(false);
  const unit=600,P=isoView;
  for(let y=0;y<a.h;y+=unit)for(let x=0;x<a.w;x+=unit){
   const w=Math.min(unit,a.w-x),h=Math.min(unit,a.h-y),key='lava-'+x+'-'+y,raw=document.createElement('canvas');raw.width=w;raw.height=h;
   SurvivorStageMap.tile(raw.getContext('2d'),a,x,y,w,h);
   const corners=[P.project(0,0),P.project(w,0),P.project(w,h),P.project(0,h)],left=Math.floor(Math.min(...corners.map(p=>p.x))),top=Math.floor(Math.min(...corners.map(p=>p.y))),right=Math.ceil(Math.max(...corners.map(p=>p.x))),bottom=Math.ceil(Math.max(...corners.map(p=>p.y)));
   const tex=this.textures.createCanvas(key,right-left,bottom-top),ctx=tex.getContext();ctx.setTransform(P.C,P.T*P.S,-P.S,P.T*P.C,-left,-top);ctx.drawImage(raw,0,0);tex.refresh();tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
   const q=P.project(x,y);this.arenaKeys.push(key);this.arenaViews.push(this.add.image(q.x+left,q.y+top,key).setOrigin(0).setDepth(-100));
  }
  for(const r of a.rocks)this.arenaViews.push(SurvivorStageMap.rock(this,r));
  this.arenaViews.push(...this.drawEdges(a,true));this.setMapBounds(a);
 }
 drawPortal(){
  const f=this.portalSeal,w=this.warpGlow;f.clear();w.clear();
  if((flow.stage!==1&&!graveyardDebug)||!flow.portal)return;
  const {x,y}=flow.portal,t=flow.phase==='warp'?flow.elapsed:graveyardDebug?game.time:flow.clearAge,warping=flow.phase==='warp',pulse=.7+.3*Math.sin(t*3),r=52+(warping?Math.min(18,t*20):0);
  f.setPosition(PX(x,y),PY(x,y)).fillStyle(0x8e42dd,.17+.08*pulse).fillEllipse(0,0,r*2,r*2*tilt());
  f.lineStyle(8,0x9a42ff,.18).strokeEllipse(0,0,r*2,r*2*tilt());
  f.lineStyle(3,0xe4a6ff,.9).strokeEllipse(0,0,r*2,r*2*tilt()).lineStyle(2,0xba84ff,.9).strokeEllipse(0,0,r*1.62,r*1.62*tilt());
  for(let i=0;i<6;i++){const a=t*.16+i*Math.PI/3,b=a+2*Math.PI/3;f.lineStyle(2,0xdeaeff,.8).lineBetween(Math.cos(a)*r*.8,Math.sin(a)*r*.8*tilt(),Math.cos(b)*r*.8,Math.sin(b)*r*.8*tilt())}
  for(let i=0;i<12;i++){const a=i*Math.PI/6+t*.22;f.fillStyle(0xffe0ff,.8).fillCircle(Math.cos(a)*r*.92,Math.sin(a)*r*.92*tilt(),2)}
  if(warping){
   const a=Math.min(1,t/.65),cy=PY(game.x,game.y)-48;w.setPosition(PX(game.x,game.y),cy).setDepth(PY(game.x,game.y)+2);
   w.fillStyle(0xa65bff,.14*a).fillEllipse(0,0,86+30*a,120+40*a);
   w.fillStyle(0xc97bff,.16*a).fillEllipse(0,0,58,124);
   w.lineStyle(3,0xf8d9ff,.65*a).strokeEllipse(0,0,65+8*pulse,120);
   for(let i=0;i<9;i++){const v=t*1.4+i*.73;w.fillStyle(0xffe3ff,.85*a).fillCircle(Math.cos(v)*33,-((t*76+i*19)%128)+55,2.5)}
  }
 }
 makeTextures(){
  // Existing procedural pudding and spell shapes, cached once as Phaser textures.
  const bake=(key,w,h,draw)=>{const density=legacyRender?1:2,texture=this.textures.createCanvas(key,w*density,h*density),ctx=texture.getContext();ctx.scale(density,density);draw(ctx);texture.refresh();texture.setFilter(Phaser.Textures.FilterMode.LINEAR)};
  const ellipse=(ctx,x,y,rx,ry,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()};
  bake('pudding',40,36,ctx=>{
   ctx.translate(20,19);ctx.lineJoin='round';ctx.lineCap='round';
   ellipse(ctx,0,7,18,6,'#795244');ellipse(ctx,0,5,17,6,'#fff0c9');ellipse(ctx,0,4,12,4,'#d6a16d');
   ctx.beginPath();ctx.moveTo(-10,-12);ctx.quadraticCurveTo(-10,-3,-14,2);ctx.quadraticCurveTo(0,10,14,2);ctx.quadraticCurveTo(10,-3,10,-12);ctx.closePath();ctx.fillStyle='#ffc85e';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#553038';ctx.stroke();
   ctx.fillStyle='#d99242';ctx.beginPath();ctx.moveTo(6,-9);ctx.quadraticCurveTo(7,1,12,2);ctx.quadraticCurveTo(7,5,3,5);ctx.quadraticCurveTo(7,-4,6,-9);ctx.fill();
   ellipse(ctx,0,-12,10,4,'#553038');ellipse(ctx,0,-12,8.5,3,'#a75936');ellipse(ctx,-3,-13,4,1.4,'#e29a5b');ctx.strokeStyle='#fff4be';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(-7,-1);ctx.stroke();
  });
  bake('spell',96,60,ctx=>{
   ctx.translate(52,30);ctx.lineJoin='round';ctx.lineCap='round';
   const shape=(points,fill,stroke,width=2)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()};
   shape([[-42,-1],[-23,-7],[-9,-16],[8,-14],[19,-4],[19,5],[7,15],[-9,13],[-24,7]],'#9847d8','#3e214f',3);
   shape([[-28,0],[-9,-8],[4,-9],[13,0],[3,9],[-10,7]],'#f0a7ff','#6e3496',1.5);
   ellipse(ctx,4,-2,7,6,'#fff9ee');ellipse(ctx,-12,-10,3,2,'#f9ceff');
   ctx.strokeStyle='#e3a0ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-35,-10);ctx.lineTo(-21,-13);ctx.moveTo(-29,12);ctx.lineTo(-17,14);ctx.stroke();
  });
  bake('ember',64,64,ctx=>{
   ctx.translate(32,32);ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-25,0);ctx.quadraticCurveTo(-12,-4,-16,-16);ctx.quadraticCurveTo(-4,-13,-2,-23);ctx.quadraticCurveTo(12,-17,16,-5);ctx.quadraticCurveTo(23,10,10,17);ctx.quadraticCurveTo(-8,20,-17,9);ctx.closePath();ctx.fillStyle='#ee5c3d';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#51293d';ctx.stroke();ellipse(ctx,1,0,10,9,'#ffbf42');ellipse(ctx,3,-2,6,5,'#fff2b4');
  });

 }
 makeSwordTextures(){
  const source=this.textures.get('foes').getSourceImage();
  const masks=[[[3,158],[22,164],[42,168],[59,156],[75,157],[84,170],[82,190],[66,208],[39,214],[8,204],[2,188]],[[158,158],[169,154],[187,169],[212,173],[226,173],[224,199],[209,213],[182,207],[161,190],[150,176]],[[70,112],[85,131],[103,138],[109,137],[116,143],[117,155],[107,163],[92,154],[79,146],[70,134]],[[181,116],[184,135],[175,150],[163,156],[150,165],[141,157],[140,144],[151,138],[166,133]]];
  const trace=(ctx,poly,ox=0,oy=0)=>{ctx.beginPath();poly.forEach(([x,y],i)=>i?ctx.lineTo(x-ox,y-oy):ctx.moveTo(x-ox,y-oy));ctx.closePath()};
  for(let face=0;face<4;face++){const key='swordsman-empty-'+face;const t=this.textures.createCanvas(key,256,256),ctx=t.context;ctx.drawImage(source,0,(face+4)*256,256,256,0,0,256,256);ctx.globalCompositeOperation='destination-out';trace(ctx,masks[face]);ctx.fill();ctx.globalCompositeOperation='source-over';t.refresh()}
  const t=this.textures.createCanvas('thrown-sword',88,66),ctx=t.context;trace(ctx,masks[0],0,151);ctx.clip();ctx.drawImage(source,0,4*256+151,88,66,0,0,88,66);t.refresh();
 }
 makePudding(){
  const shadow=this.makeShadow(27,10,.29),body=this.add.image(0,0,'pudding').setOrigin(.5,19/36).setDisplaySize(40,36);
  const group=this.add.container(0,0,[shadow,body]);group.bodySprite=body;return group;
 }
 makeEnemy(e){
  if(e.dragon){
   const sprite=this.add.image(0,0,'grave-intro-pose-4').setOrigin(.5,412/512).setDisplaySize(400,400);
   const hurtbox=this.add.graphics().setVisible(debugHitboxes);const shadow=this.add.image(0,0,'grave-intro-boss_shadow').setAlpha(.87),feet=[0,1].map(()=>this.add.image(0,0,'grave-intro-foot_shadow').setAlpha(.95));
   SurvivorGraveIntro.positionShadows(shadow,feet,SurvivorGraveIntro.shadowLayout());
   return Object.assign(this.add.container(0,0,[shadow,...feet,sprite,hurtbox]),{enemySprite:sprite,shadow,feet,hurtbox,walkDistance:0,walkFace:0,walkIndex:0})
  }
  if(e.archdemon){
   SurvivorDemonRig.prepare(this);
   const shadow=this.makeShadow(140,50,.55),aura=this.add.graphics(),sprite=this.add.image(0,0,'demon-render').setOrigin(.5,365/384).setDisplaySize(320,320),ice=this.add.graphics();
   const group=this.add.container(0,0,[shadow,aura,sprite,ice]);Object.assign(group,{enemySprite:sprite,shadow,aura,ice,bodySize:276,stamp:-1});return group
  }
  const size=e.graveKind?({knight:103,archer:93,cart:114,wraith:105}[e.graveKind]):e.boss?160:e.knight?103:85,shadow=this.makeShadow(size*.49,size*.19,.42);const insignia=this.add.graphics();if(e.boss||e.role==='elite'){const r=size*.34;insignia.fillStyle(e.boss?0x762c4e:0xb48a34,.25).fillEllipse(0,-1,r*2,r*.58*ISO).lineStyle(3,0x3a233d,.95).strokeEllipse(0,-1,r*2,r*.58*ISO).lineStyle(2,e.boss?0xff776b:0xffda59,1).strokeEllipse(0,-1,r*1.8,r*.48*ISO);for(const sign of [-1,1])insignia.fillStyle(0xffd46a).fillTriangle(sign*r,-1,sign*(r+8),-6,sign*(r+8),4)}
  const sprite=this.add.sprite(0,-size*.95,'foes',e.knight?0:24).setOrigin(.5,0).setDisplaySize(size,size);
  const bw=e.boss?76:e.knight?44:34;const bar=this.add.rectangle(0,-size+1,bw,9,0x36263c).setStrokeStyle(1,0xffe9c2,.8);
  const fill=this.add.rectangle(-bw/2+2,-size+1,bw-4,5,e.boss?0xff526a:0xfca35d).setOrigin(0,.5);
  const ice=this.add.graphics(),aura=e.raised?this.add.sprite(0,0,'foes').setOrigin(.5,0).setAlpha(.55).setTintFill(0xb53aff):null;const group=this.add.container(0,0,[shadow,insignia,...(aura?[aura]:[]),sprite,ice,bar,fill]);Object.assign(group,{enemySprite:sprite,bar,fill,ice,aura,bodySize:size});return group;
 }
 cameraView(){
  const world=flow.arena||WORLD,p=project(game.x,game.y),v=quality.camera(width,height,display.scale,game.x,Y(game.y),world);
  if(flow.phase==='death'&&deathBoss){const target=project(deathBoss.x,deathBoss.y),k=clamp(deathAge/.55,0,1),n=k*k*(3-2*k);p.x+=(target.x-p.x)*n;p.y+=(target.y-83-p.y)*n}
  if(threeQuarter()){
   const angled=graveyardDebug&&graveArea>1,b=angled?SurvivorGraveyardPerspective.bounds(GA):isoView.bounds(world.w,world.h),m=angled?{left:0,right:0,top:0,bottom:0}:MAP_MARGIN;
   const zoom=angled?Math.max(Math.min(v.zoom,1.03),height/(b.h+90)):Math.max(v.zoom,width/(b.w+m.left+m.right),height/(b.h+m.top+m.bottom)),vw=width/zoom,vh=height/zoom;
   if(flow.phase==='grave-intro'&&graveIntro){const z=Math.min(zoom,width/440,height/440),x=graveIntro.x,y=graveIntro.y-110;this.cameras.main.setZoom(z*display.scale).centerOn(x,y);return activeView().viewport(x,y,width/z,height/z)}
   if(flow.phase==='grave-death'&&deathBoss){const q=project(deathBoss.x,deathBoss.y),z=SurvivorGraveDeath.zoom(zoom,width,height),k=clamp(deathAge/.45,0,1),ease=k*k*(3-2*k),nz=zoom+(z-zoom)*ease;this.cameras.main.setZoom(nz*display.scale).centerOn(q.x,q.y-126);return activeView().viewport(q.x,q.y-126,width/nz,height/nz)}
   const cx=angled&&vw>b.w?b.x+b.w/2:clamp(p.x,b.x-m.left+vw/2,b.x+b.w+m.right-vw/2),cy=angled&&vh>b.h?b.y+b.h/2:clamp(p.y,b.y-m.top+vh/2,b.y+b.h+m.bottom-vh/2);
   this.cameras.main.setZoom(zoom*display.scale).centerOn(cx,cy);
   return activeView().viewport(cx,cy,vw,vh);
  }
  const zoom=Math.max(v.zoom,width/(world.w+MAP_MARGIN.left+MAP_MARGIN.right),height/(Y(world.h)+MAP_MARGIN.top+MAP_MARGIN.bottom)),vw=width/zoom,vh=height/zoom;
  this.cameras.main.setZoom(zoom*display.scale).centerOn(p.x,p.y);
  return {x:clamp(game.x-vw/2,0,Math.max(0,world.w-vw)),y:clamp((Y(game.y)-vh/2)/ISO,0,Math.max(0,world.h-vh/ISO)),w:vw,h:vh/ISO};
 }
 syncEscape(p,face,active){
  if(!active){
   if(this.escapeView){
    const {front,back,ground,pool}=this.escapeView;
    front.setVisible(false);back.setVisible(false);ground.clear();
    for(const s of pool)s.setVisible(false);
    this.escapeView.stop=null;
   }
   return
  }
  if(!this.escapeView){
   const flame=()=>this.add.image(0,0,'escape',30).setOrigin(.5,.93);
   const front=flame(),back=flame();
   this.player.addAt(back,this.player.getIndex(p));this.player.add(front);
   this.escapeView={front,back,ground:this.add.graphics().setDepth(-3),pool:[],stop:null};
  }
  const fx=this.escapeView,t=game.time,boost=game.escapeUntil>t;
  if(game.moving)fx.stop=null;
  else if(fx.stop==null||t<fx.stop)fx.stop=t;
  const pat=game.moving?0:Math.floor((t-fx.stop)*9+1e-8)%6;
  const row={down:0,left:1,up:2,right:3}[face];
  p.setTexture('escape',game.moving?row*6+Math.floor(game.walk*(boost?18:13))%6:24+pat);
  const squash=!game.moving&&(pat===2||pat===4);
  const size=(squash?18:boost?60:43)*(1+.07*Math.sin(t*18));
  const over=!game.moving||face==='up';
  fx.front.setVisible(over);fx.back.setVisible(!over);
  const side=face==='left'?1:face==='right'?-1:0;
  const offset=game.moving?(side*17|| (face==='down'?13:0)):4;
  (over?fx.front:fx.back).setFrame(30+Math.floor(t*14)%6)
   .setPosition(offset,(squash?-22:-28)+(game.moving?1.5*Math.sin(game.walk*27):0))
   .setDisplaySize(size,over?size*.71:size).setRotation(game.moving?side*.76:0);
  const floor=fx.ground.clear(),points=fight.escapeTrail?.points||[];
  let used=0,last=null;
  if(fight.hp&&!fight.clear&&(flow.phase==='arena'||flow.phase==='battle')){
   for(let i=points.length-1;i>=0;i--){
    const a=points[i],width=a.width*(boost?3:1),fade=Math.min(1,(a.end-t)*4);
    if(fade<=0)continue;
    const lift=graveyardDebug&&graveArea===2?SurvivorCatacombView.elevation(GA.pixel(a.x,a.y))*GA.scale:0;
    const x=PX(a.x,a.y),y=PY(a.x,a.y)-lift;
    floor.fillStyle(boost?0xff8b15:0xeb4a09,.22*fade).fillEllipse(x,y,width,width*tilt());
    if(last&&Math.hypot(a.x-last.x,a.y-last.y)<width*.32&&i>0)continue;
    last=a;
    const sprite=fx.pool[used]??=this.add.image(0,0,'escape',30).setOrigin(.5,.91).setDepth(-2);
    const h=width*(boost?.56:.88);
    sprite.setVisible(true).setPosition(x,y).setFrame(30+Math.floor(t*12+a.start*21)%6)
     .setDisplaySize(width*1.32,h*(.8+.2*Math.sin(17*a.start+6*t))).setAlpha(.87*fade);
    used++;
   }
  }
  for(;used<fx.pool.length;used++)fx.pool[used].setVisible(false);
 }
 syncCounter(p,face){
  if(!game.progress.build.selected.has('33')){
   if(this.soot){
    this.soot.aura.clear();this.soot.fire.clear();
    for(const sprite of this.soot.smoke)sprite.setVisible(false);
    this.soot.last=null;
   }
   return
  }
  if(!this.soot){
   const aura=this.add.graphics(),fire=this.add.graphics().setDepth(3090);
   this.player.addAt(aura,this.player.getIndex(p));
   const smoke=Array.from({length:2},()=>{
    const sprite=this.add.image(0,0,'counter-smoke',0).setOrigin(.5,1);
    this.player.addAt(sprite,this.player.getIndex(p));
    return sprite
   });
   this.soot={aura,smoke,fire};
  }
  const {aura,smoke,fire}=this.soot,t=game.time,tau=2*Math.PI;
  aura.clear();fire.clear();
  const x=face==='left'?5:face==='right'?-5:1.5,y=-69+(game.moving?Math.sin(game.walk*2)*1.4:0);
  aura.setPosition(x,y).setAlpha(p.alpha);
  const missing=1-fight.hp/fight.maxHp;
  for(let i=0;i<4;i++)aura.fillStyle(0xff2508,missing*.13).fillEllipse(-x,-y-44,68+i*7,86+i*8);
  // Track screen-space travel independently of camera panning.
  const state=this.soot,prev=state.last,pos=project(game.x,game.y),dt=prev?t-prev.t:0;
  if(!prev||dt<0||dt>.25||Math.hypot(pos.x-prev.x,pos.y-prev.y)>90){
   state.wind=state.lift=0;
  }else if(dt>0){
   const smooth=1-Math.exp(-9*dt),speed=Math.max(210*dt,Math.hypot(pos.x-prev.x,pos.y-prev.y));
   state.wind+=((game.moving?(prev.x-pos.x)/speed:0)-state.wind)*smooth;
   state.lift+=((game.moving?(prev.y-pos.y)/speed:0)-state.lift)*smooth;
  }
  state.last={x:pos.x,y:pos.y,t};
  // Crossfade two frames of one plume at the same crown attachment.
  const phase=t*3.8%6,n=Math.floor(phase),mix=phase-n;
  const angle=state.wind*.66+.055*Math.sin(t*2.8);
  const height=111-state.lift*25+6*Math.sin(t*2);
  for(let k=0;k<2;k++){
   const frame=(n+k)%6,base=[262,256,251,262,256,251][frame]/512;
   smoke[k].setVisible(true).setFrame(frame).setOrigin(base,1)
    .setPosition(0,-74).setDisplaySize(133,height).setRotation(angle)
    .setAlpha(.98*Math.sqrt(k?mix:1-mix));
  }
  const f=fight.counterFx;
  if(!f||t<f.start||t-f.start>=.48||fight.clear)return;
  const u=(t-f.start)/.48,k=1-u,r=f.radius;
  fire.setPosition(PX(f.x,f.y),PY(f.x,f.y)).setScale(1,tilt());
  fire.fillStyle(0xff5714,.22*k).fillCircle(0,0,r);
  fire.lineStyle(3,0xffd272,.92*k).strokeCircle(0,0,r);
  fire.lineStyle(10*k,0xff7415,k).strokeCircle(0,0,r*(1-k**5));
  for(let i=0;i<30;i++){
   const a=tau*i/30+f.start,d=r*(.2+.54*(1-k**4))*(.78+.22*Math.sin(i*7)),
    cx=d*Math.cos(a),cy=d*Math.sin(a)-u*r*.14,size=r*(.09+.045*Math.cos(i*4))*k;
   fire.fillStyle(0xb82b12,k*.82).fillCircle(cx,cy,size*1.28);
   fire.fillStyle(0xff8517,k).fillCircle(cx,cy,size);
   fire.fillStyle(0xfff3ac,k).fillCircle(cx,cy,size*.64);
   fire.lineStyle(3,0xffdb62,k).lineBetween(cx*1.14,cy*1.14,cx*1.32,cy*1.32);
  }
 }
 sync(){
  const view=this.cameraView();this.drawPortal();
  const p=this.playerSprite;
  const spin=fight.spinning&&fight.hp&&!fight.clear&&(flow.phase==='battle'||flow.phase==='arena');
  const spinFrame=a=>Math.floor(a*4/Math.PI+8.5)%8;
  const renderFace=threeQuarter()?screenFace:game.face;
  const balancing=game.progress.build.selected.has('32')&&!spin&&!game.moving&&fight.hp&&!fight.clear&&(flow.phase==='battle'||flow.phase==='arena');
  if(!balancing)this.balanceStart=null;
  else this.balanceStart??=game.time;
  p.setPosition(0,balancing?-92:-90);
  if(spin&&!this.whirl){
   this.whirl=this.add.graphics();this.player.add(this.whirl);
   this.spinEcho=[1,2,3].map(i=>{
    const echo=this.add.sprite(0,-90,'idle').setOrigin(.5,0).setTint(0xcc98ff);
    this.player.addAt(echo,2);return echo
   })
  }
  if(this.whirl){
   const fx=this.whirl.clear(),a=fight.spinAngle||0,boost=fight.spinBoost;
   this.spinEcho.forEach((echo,i)=>{
    echo.setVisible(!!spin);if(!spin)return;
    const t=a-(i+1)*.77;
    echo.setTexture('iris-spin',spinFrame(t));
    const r=(boost?12:7)*(i+1);
    echo.setDisplaySize(83.22,92).setPosition(r*Math.cos(t),-90+r*tilt()*Math.sin(t)).setAlpha(.32-i*.08)
   });
   if(spin){
    const R=fight.spinReach,T=tilt();

    for(let i=0;i<(boost?9:3);i++){
     const h=boost?i/9:0,r=R*(1-h*.48),start=a+i*2.094+h*7;
     for(let j=0;j<12;j++){
      const t=start+j*.15,z=-h*132-5,dy=boost?j*1.2:0;
      fx.lineStyle((boost?8:4)*(j+1)/12,j>9?0xffeaff:0xaf60ff,(j+1)*.064)
       .lineBetween(Math.cos(t)*r,Math.sin(t)*r*T+z-dy,Math.cos(t+.15)*r,Math.sin(t+.15)*r*T+z-dy-(boost?1.2:0))
     }
    }
    for(let i=0;i<(boost?24:9);i++){
     const life=(game.time*1.4+i*.618)%1,t=a+i*2.4,r=R*(1-life*.44);
     fx.fillStyle(i%3?0xeebaff:0xffde8b,1-life).fillCircle(Math.cos(t)*r,Math.sin(t)*r*T-life*(boost?152:50),2.6)
    }
   }
  }
  // Punch hit and ULT releases stamp the same simulation time and world angle.
  // Anticipation is visual only; never delay or repeat damage.
  const pm=fight.punchMotion,pa=pm?game.time-pm.at:Infinity;
  const fist=game.progress.build.selected.has('31')&&(flow.phase==='battle'||flow.phase==='arena');
  let punchFrame=-1,punchFace=renderFace;
  if(fist&&pa>=-1e-8&&pa<.20){const q=project(Math.cos(pm.angle),Math.sin(pm.angle));punchFace=Math.abs(q.x)>Math.abs(q.y)?q.x>0?'right':'left':q.y>0?'down':'up';punchFrame=pa<.085?2:pa<.165?3:0}
  else if(fist&&fight.cool>0&&fight.cool<=.09&&fight.enemies.some(e=>SurvivorAlphaBattle.punchHits(game,e,game.attackFaceAngle??Math.PI/2,game.progress.gearRanks['31']>=4?125:110,game.progress.gearRanks['31']>=4?Math.PI/3:Math.PI/4)))punchFrame=1;
  const escaping=game.progress.build.selected.has('34');
  if(!escaping&&this.escapeView)this.syncEscape(p,renderFace,false);
  if(escaping)this.syncEscape(p,renderFace,true);
  else if(game.progress.build.selected.has('33')){
   const row={down:0,left:1,up:2,right:3}[renderFace];
   p.setTexture('iris-counter',row*7+(game.moving?game.frame()+1:0));
  }else if(balancing)p.setTexture('iris-balance',Math.floor(Math.max(0,game.time-this.balanceStart)*16)%32);
  else if(spin)p.setTexture('iris-spin',spinFrame(fight.spinAngle));
  else if(punchFrame>=0)p.setTexture('iris-punch',({down:0,up:1,right:2,left:3}[punchFace])*4+punchFrame);
  else if(renderFace==='down'){
   if(game.moving)p.setTexture('walk',game.frame());else p.setTexture('idle');
  }else{const row={left:0,up:1,right:2}[renderFace];p.setTexture('directions',row*7+(game.moving?game.frame()+1:0));}
  p.setDisplaySize(balancing?100:spin?83.22:92,balancing?100:92).setAlpha(fight.guard>0&&Math.floor(fight.guard*12)%2?.45:1);
  this.syncCounter(p,renderFace);
  if(game.progress.hero==='dorian')SurvivorDorian.pose(p,game,renderFace);

  this.ultimateSeal.clear().setPosition(PX(game.x,game.y),PY(game.x,game.y)).setScale(1,tilt());
  if(fight.ultimateBurst){const age=game.time-fight.ultimateBurst.start,r=68+4*Math.sin(age*20),f=this.ultimateSeal;
   f.fillStyle(0xa561ff,.13).fillCircle(0,0,r).lineStyle(3,0xe6b3ff,.85).strokeCircle(0,0,r).lineStyle(2,0x7748bb,.9).strokeCircle(0,0,r-8);
   for(let n=0;n<8;n++){const a=n*Math.PI/4+age*1.4,b=a+Math.PI/4;f.lineStyle(2,0xffd78b,.8).lineBetween(Math.cos(a)*(r-8),Math.sin(a)*(r-8),Math.cos(b)*(r-8),Math.sin(b)*(r-8))}
  }
  const bridgeLift=graveyardDebug&&graveArea===2?SurvivorCatacombView.elevation(GA.pixel(game.x,game.y))*GA.scale:0;
  this.player.setPosition(PX(game.x,game.y),PY(game.x,game.y)-bridgeLift).setDepth(PY(game.x,game.y));this.playerRing.setScale(1,tilt()/ISO);this.playerMarker.clear();if(fight.slowUntil>game.time)this.playerMarker.lineStyle(3,0xff7135,1).strokeEllipse(0,-1,48,19*ISO);if(flow.phase!=='grave-death'&&(debugHitboxes||fight.hostile.some(p=>Math.hypot(p.x-game.x,p.y-game.y)<120)))this.playerMarker.lineStyle(2,0xffffff,.9).strokeEllipse(0,-25,ATTACK.playerRadius*2,ATTACK.playerRadius*2*tilt());
  syncObjects(this.puddingViews,game.puddings,()=>this.makePudding(),(v,p)=>{
   const x=PX(p.x,p.y),y=PY(p.x,p.y),lift=graveyardDebug&&graveArea===2?SurvivorCatacombView.elevation(GA.pixel(p.x,p.y))*GA.scale:0;if(v.x!==x||v.y!==y-lift)v.setPosition(x,y-lift);if(v.depth!==y)v.setDepth(y);v.bodySprite.y=p.collectLift===undefined?Math.sin(game.time*3+p.phase)*2:-p.collectLift;v.bodySprite.setDisplaySize(40*(p.collectScale??1),36*(p.collectScale??1));if(p.collectLift!==undefined)v.setDepth(3100);
  },p=>view.visible(p.x,p.y,180));
  syncObjects(this.enemyViews,fight.friends?.length&&!fight.clear&&fight.hp?[...fight.enemies,...fight.friends]:fight.enemies,e=>this.makeEnemy(e),(v,e)=>{
   const size=v.bodySize,s=v.enemySprite,ep=project(e.x,e.y);
   if(threeQuarter()){const dx=v.lastX===undefined?PX(game.x,game.y)-ep.x:ep.x-v.lastX,dy=v.lastY===undefined?PY(game.x,game.y)-ep.y:ep.y-v.lastY;if(Math.hypot(dx,dy)>.25)v.renderFace=Math.abs(dx)>Math.abs(dy)?dx<0?2:3:dy<0?1:0;v.lastX=ep.x;v.lastY=ep.y}else v.renderFace=e.face;
   const poseAim=e.attack??(e.friend&&game.time-e.lastStrike?.time<.24?e.lastStrike:null);
   if((e.graveKind||e.friend)&&poseAim){const aim=project(Math.cos(poseAim.angle),Math.sin(poseAim.angle));v.renderFace=Math.abs(aim.x)>Math.abs(aim.y)?aim.x<0?2:3:aim.y<0?1:0}
   const visualFace=v.renderFace??e.face;const visible=e.boss||e.archdemon||view.visible(e.x,e.y,240);if(v.visible!==visible)v.setVisible(visible);if(!visible)return;v.setPosition(ep.x,ep.y-(graveyardDebug&&graveArea===2?SurvivorCatacombView.elevation(GA.pixel(e.x,e.y))*GA.scale:0));if(v.depth!==ep.y)v.setDepth(ep.y);
   if(e.dragon){
    const state=fight.graveCombat,c=state.cast,G=SurvivorGraveIntro;
    const dx=v.worldX===undefined?0:e.x-v.worldX,dy=v.worldY===undefined?0:e.y-v.worldY;
    v.worldX=e.x;v.worldY=e.y;
    const distance=Math.hypot(dx,dy),moving=distance>.025,roar=state.clock<state.roarEnd;
    const direction=(x,y)=>Math.abs(x)>Math.abs(y)?x<0?2:3:y<0?1:0;
    if(moving){const d=project(dx,dy);v.walkFace=direction(d.x,d.y);v.walkDistance+=distance;v.walkIndex=G.walkFrame(v.walkDistance);v.hasWalked=true;}
    if(c&&v.castRef!==c){const d=project(Math.cos(c.a),Math.sin(c.a));v.walkFace=direction(d.x,d.y);v.castRef=c;}
    if(!c)v.castRef=null;
    // Match the final movie pose exactly until the first step; retain the approved frontal attack art.
    const frontPose=roar||c&&v.walkFace===0||!v.hasWalked&&!c;
    if(frontPose){
     const pose=roar?3:!c?4:c.kind==='breath'&&c.age>=1.2?3:c.age<.4?0:c.age<.7?1:2;
     s.setTexture('grave-intro-pose-'+pose).setOrigin(.5,412/512).setDisplaySize(400,400);
     G.positionShadows(v.shadow,v.feet,G.shadowLayout());
    }else{
     const frame=moving?v.walkIndex:0,face=v.walkFace;
     s.setTexture('grave-walk',face*8+frame).setOrigin(G.WALK_ORIGINS[face]/256,220/256).setDisplaySize(G.WALK_SIZE,G.WALK_SIZE);
     G.positionShadows(v.shadow,v.feet,G.shadowLayout(face,frame));
    }
    s.setFlipX(false).setPosition(0,0);v.shadow.setAlpha(.87);v.feet.forEach(f=>f.setVisible(true));
    if(c?.kind==='breath'&&c.mode!=='end'){
     const art=state.beamGeometry(c).art;
     s.setTexture(art.key,art.frame).setFlipX(art.flip).setOrigin(.5,GraveFight.ORIGIN).setDisplaySize(GraveFight.SIZE,GraveFight.SIZE);
     G.positionShadows(v.shadow,v.feet,G.shadowLayout());
    }else if(c?.kind==='dive'){
     const p=project(Math.cos(c.a),Math.sin(c.a)),face=direction(p.x,p.y),mode=c.mode;
     const key=mode==='prep'||mode==='launch'?'dragon-launch':mode==='flight'?'dragon-flight':'dragon-dive';
     const frame=face+((mode==='launch'||mode==='land'||mode==='flight'&&Math.floor(c.age*7)%2)?4:0);
     s.setTexture(key,frame).setOrigin(.5,mode==='prep'?.79:mode==='land'?.87:.84).setDisplaySize(330,330).setPosition(0,-(e.height||0));
     v.shadow.setAlpha(.85-Math.min(.5,(e.height||0)/400));v.feet.forEach(f=>f.setVisible(!e.airborne));
     if(e.airborne)v.setDepth(ep.y+200);
    }else if(c?.kind==='summon'||c?.kind==='spikes'){
     s.setTexture('grave-intro-pose-'+(c.age<.25?0:c.age<.5?1:c.age<.9?2:c.age<1.3?3:4)).setOrigin(.5,412/512).setDisplaySize(400,400);
     G.positionShadows(v.shadow,v.feet,G.shadowLayout());
    }
    v.hurtbox.clear();if(debugHitboxes&&!e.airborne){const r=SurvivorAlphaBattle.DRAGON_HIT_RADIUS;v.hurtbox.lineStyle(2,0x55ff8e,.95).strokeEllipse(0,0,r*2,r*2*tilt())}
    s.setAlpha(e.flash>0?.78:1);
    if(e.frozenUntil>game.time)s.setTint(0x91eaff);else s.clearTint();
    return
   }
   if(e.archdemon){
    const phase=e.phase===2,roar=e.roarUntil>game.time,frozen=e.frozenUntil>game.time;
    const intro=flow.phase==='intro',aim=e.telegraph?.angle??e.demonDash?.a??e.fireVolley?.base??Math.atan2(game.y-e.y,game.x-e.x),rAim=project(Math.cos(aim),Math.sin(aim)),bossFace=intro?0:Math.abs(rAim.x)>Math.abs(rAim.y)?rAim.x<0?2:3:rAim.y<0?1:0,stamp=intro?Math.floor(introAge*24):frozen?v.stamp:Math.floor(e.age*16),key=bossFace+'|'+e.motion+'|'+phase+'|'+intro;
    if(v.stamp!==stamp||v.key!==key){SurvivorDemonRig.draw(this,{...e,face:bossFace},game,intro?introAge:null);v.stamp=stamp;v.key=key}
    const rise=intro?clamp((introAge-1.1)/1.65,0,1):1,lift=clamp((e.diveLift||0)/80,0,1);v.shadow.setAlpha(intro?rise:.85-lift*.35).setScale(1+lift*.26,1+lift*.26);s.setCrop(0,0,384,intro?Math.max(1,384-(1-rise)*204):384).setVisible(rise>0).setAlpha(intro?Math.min(1,rise*2.5):1);s.setPosition(0,-(e.diveLift||0)+(1-rise)*170).setDisplaySize(320*(roar?1+.045*Math.sin(game.time*19):1),320*(roar?1+.045*Math.sin(game.time*19):1));
    if(frozen)s.setTint(0x8ed9ff);else if(e.flash>0)s.setTintFill(0xffeadf);else s.clearTint();
    v.aura.clear();if(phase){const r=68+5*Math.sin(game.time*6),alpha=roar?.48:.25;v.aura.fillStyle(0xea471d,alpha).fillEllipse(0,-3,r*2,r*.65).lineStyle(roar?5:3,0xff6430,.85).strokeEllipse(0,-3,r*2,r*.65);for(let i=0;i<8;i++){const a=i*Math.PI/4+game.time*.4;v.aura.fillStyle(0xff973c,.7).fillCircle(Math.cos(a)*r,-20+Math.sin(a)*r*.3-(game.time*46+i*13)%55,3+(i%3))}}
    v.ice.clear();if(frozen)v.ice.fillStyle(0x73ddff,.28).lineStyle(3,0xc8fbff,.85).fillEllipse(0,-115,115,190).strokeEllipse(0,-115,115,190);
    return
   }
   if(e.graveKind){
    const k=e.graveKind,phase=e.frozenUntil>game.time||!e.moving?0:Math.floor(e.walk/.15)%4;
    const foot={knight:1,archer:229/256,cart:271/320,wraith:232/256}[k];
    const h=e.attack, elapsed=game.time-e.lastStrike?.time;
    let pose=null,frame=visualFace,anchor=foot,aim;
    if(!(e.frozenUntil>game.time)){
     if(k==='knight'&&h){
      pose=k;frame=visualFace*4+(game.time-h.start>=.45?1:0);
     }else if(k==='archer'&&h)pose=k;
     else if(k==='cart'&&h&&(game.time-h.start)/(h.end-h.start)>.25&&game.time-h.start<.615){
      pose=k;anchor=1;
     }else if(k==='wraith'&&game.time-e.castPose?.time<.55){
      pose='curse';aim=e.castPose.angle;
     }else if((k==='knight'||k==='wraith')&&elapsed<(k==='knight'?.53:.18)){
      pose=k;aim=e.lastStrike.angle;
     }
     if(aim!==undefined){
      const a=project(Math.cos(aim),Math.sin(aim));
      frame=Math.abs(a.x)>Math.abs(a.y)?a.x<0?2:3:a.y<0?1:0;
      if(k==='knight')frame=frame*4+(elapsed<.18?2:3);
     }
     if(pose==='knight')anchor=[.94,.95,.917,.935][frame>>2];
    }
    if(pose)s.setTexture('attack-'+pose,frame).setDisplaySize(size,size).setPosition(0,-size*anchor);
    else s.setTexture(k==='knight'?'black-knight':'stage2-'+k,visualFace*4+phase).setDisplaySize(size,size).setPosition(0,-size*foot);
    v.setAlpha(Math.min(1,Math.max(.08,(game.time-e.born)/.8)));
   }else if(graveyardDebug&&flow.stage===2&&e.knight&&!e.boss&&!e.archdemon){
    const phase=e.frozenUntil>game.time?0:Math.floor(e.age/.15)%4;
    s.setTexture('black-knight',visualFace*4+phase).setDisplaySize(size,size);
    s.setPosition(0,-size*600/640);
   }else{
   if((e.thrownSword||e.friend&&e.kind==='sword'&&e.flight)&&!e.knight)s.setTexture('swordsman-empty-'+visualFace);else s.setTexture('foes',(visualFace+(e.knight?0:4))*6+Math.floor((e.frozenUntil>game.time?0:e.age)/(e.knight?.12:.09))%6);s.setDisplaySize(size,size);
   s.x=e.knight?-[27,-25,11,-7][visualFace]*size/256:0;
   }
   const frozen=e.frozenUntil>game.time;const ratio=Math.min(1,(e.freezeStack||0)/(e.freezeNeed||3));
   if(this.game.renderer.type===Phaser.CANVAS){s.setAlpha(e.flash>0?.75:1)}else if(frozen){s.setTint(0x8ed9ff)}else if(e.flash>0){s.setTintFill(0xfff4ff)}else if(ratio){s.setTint(ratio>.5?0x91ceea:0xc4e9ff)}else if(e.demonMinion){s.setTint(0xff7667)}else if(e.role==='elite'){s.setTint(0xffd76b)}else{s.clearTint()}
   const iceKey=(frozen?'F':ratio)+'|'+!!e.demonMinion+'|'+e.role+'|'+!!e.boss;if(v.iceKey!==iceKey){v.iceKey=iceKey;v.ice.clear();
   if(frozen){const w=size*.30,h=size*.70;v.ice.fillStyle(0x82e2ff,.48).lineStyle(3,0xdefbff,1).beginPath().moveTo(-w,-h*.76).lineTo(-w*.18,-h).lineTo(w*.76,-h*.88).lineTo(w,-h*.2).lineTo(w*.4,1).lineTo(-w*.8,1).closePath().fillPath().strokePath();v.ice.lineStyle(2,0xffffff,.92).lineBetween(-w*.18,-h,-w*.42,-h*.44).lineBetween(-w*.42,-h*.44,w*.4,-h*.2)}
   else if(ratio){v.ice.fillStyle(0x64dbff,.22+ratio*.35).fillEllipse(0,-size*.36,size*.46,size*.65);v.ice.lineStyle(3,0x86eaff).lineBetween(-size*.2,-size*.8,-size*.2+size*.4*ratio,-size*.8)}
   if(e.demonMinion){v.ice.lineStyle(3,0xff492d,1).strokeEllipse(0,0,55,17*tilt()).fillStyle(0xd73523,.2).fillEllipse(0,0,55,17*tilt())}
   if(e.role==='elite'||e.boss){const y=-size-9;v.ice.fillStyle(0x35243c).fillTriangle(-9,y,-9,y-10,0,y-4).fillTriangle(9,y,9,y-10,0,y-4).fillTriangle(-8,y,8,y,0,y-13);v.ice.fillStyle(e.boss||e.demonMinion?0xff657b:0xffd45f).fillTriangle(-6,y-2,6,y-2,0,y-10)}
   }
   if(e.raised&&v.aura){v.aura.setTexture(s.texture.key,s.frame.name).setPosition(s.x,s.y-3).setDisplaySize(size*1.12,size*1.12).setAlpha(.44+.18*Math.sin(game.time*9));if(!frozen&&e.flash<=0)s.setTint(0xe0b0ff)}
   if(e.friend)SurvivorFriendView.sync(this,v,e,game.time,project);
   v.bar.setVisible(e.hp<e.max);v.fill.setVisible(e.hp<e.max).setScale(e.hp/e.max,1);
  });
  SurvivorFriendView.effects(this,fight,game.time,project,tilt());
  this.drawGraveCombat();SurvivorCombatView.syncCombat.call(this,fight,syncObjects);SurvivorDorian.draw(this,game,fight);
  syncObjects(this.hazardViews,fight.hazards,()=>this.add.graphics().setDepth(3002),(v,h)=>{v.clear().setPosition(PX(h.x,h.y),PY(h.x,h.y)).setScale(1,tilt());const pulse=.18+.25*(h.t/h.life);v.fillStyle(h.impactUntil?0xff8738:0x9f2644,h.impactUntil?.65:pulse).lineStyle(3,h.impactUntil?0xffd29a:0xff3955,1);if(h.type==='magma'){for(const q of h.spots){const dx=q.x-h.x,dy=q.y-h.y,rx=activeView().C*dx-activeView().S*dy,ry=activeView().S*dx+activeView().C*dy;v.fillCircle(rx,ry,h.radius).strokeCircle(rx,ry,h.radius)}}else if(h.type==='demonSweep'||h.type==='demonFire'){const a=h.angle+theta();v.beginPath().moveTo(0,0).arc(0,0,h.radius,a-h.half,a+h.half,false).closePath().fillPath().strokePath()}else if(h.type==='dash'||h.type==='demonDash'){const length=h.length,a=h.angle+theta(),dx=Math.cos(a),dy=Math.sin(a),w=h.width;v.beginPath().moveTo(-dy*w,dx*w).lineTo(dx*length-dy*w,dy*length+dx*w).lineTo(dx*length+dy*w,dy*length-dx*w).lineTo(dy*w,-dx*w).closePath().fillPath().strokePath()}else if(h.type==='fan'||h.type==='sword'){const r=h.type==='fan'?h.radius:330,a=h.angle+theta(),half=h.type==='fan'?Math.PI/4:.14;v.beginPath().moveTo(0,0).arc(0,0,r,a-half,a+half,false).closePath().fillPath().strokePath()}else{v.fillCircle(0,0,h.radius).strokeCircle(0,0,h.radius)}})
  syncObjects(this.magmaViews,fight.magma||[],()=>this.add.graphics().setDepth(-1),(v,h)=>{v.clear().setPosition(PX(h.x,h.y),PY(h.x,h.y)).setScale(1,tilt());v.fillStyle(0x8f211d,.95).fillCircle(0,0,h.radius).lineStyle(4,0xff9a35,.95).strokeCircle(0,0,h.radius-2);v.fillStyle(0xf75a23,.8).fillCircle(0,0,h.radius*.82);for(let i=0;i<6;i++){const a=i*1.05+game.time*.4;v.fillStyle(0xffba46,.75).fillEllipse(Math.cos(a)*h.radius*.55,Math.sin(a)*h.radius*.55,18+4*Math.sin(game.time*5+i),8)}});
  syncObjects(this.hostileViews,fight.hostile,p=>{const ring=this.add.graphics(),body=p.kind==='sword'?this.add.image(0,0,'thrown-sword').setDisplaySize(39,29):this.add.image(0,0,'ember').setDisplaySize(FIREBALL_SIZE,FIREBALL_SIZE);const v=this.add.container(0,0,[body,ring]).setDepth(3003);v.ring=ring;v.body=body;return v},(v,p)=>{v.setPosition(PX(p.x,p.y),PY(p.x,p.y)-25).setScale(1,tilt());v.ring.clear().lineStyle(debugHitboxes?2:1,debugHitboxes?0x55ff8e:0xff5949,debugHitboxes?1:.65);if(p.kind==='sword'){v.body.setRotation(p.age*SWORD_SPIN+theta());if(debugHitboxes){const points=swordPolygon(0,0,p.age*SWORD_SPIN+theta());v.ring.beginPath().moveTo(...points[0]);for(const point of points.slice(1))v.ring.lineTo(...point);v.ring.closePath().strokePath()}}else{v.body.setRotation(Math.atan2(p.vy,p.vx)+theta());v.ring.strokeCircle(0,0,p.radius)}},p=>view.visible(p.x,p.y,180));
  syncObjects(this.damageViews,fight.damagePopups,p=>this.add.text(0,0,p.value?'-'+p.value:UI.t('防御','BLOCK'),{fontFamily:'system-ui',fontSize:'23px',fontStyle:'bold',color:p.value?'#ff6666':'#fff6d9',stroke:'#351b2b',strokeThickness:4,resolution:legacyRender?1:2}).setOrigin(.5).setDepth(3005),(v,p)=>v.setPosition(PX(p.x,p.y),PY(p.x,p.y)-65-p.t*48).setAlpha(1-p.t/.7));
  syncObjects(this.floorViews,fight.floors,()=>this.add.graphics().setDepth(-1),(v,f)=>{v.clear().setPosition(PX(f.x,f.y),PY(f.x,f.y)).setScale(1,tilt()).fillStyle(0xe2a334,.26).fillCircle(0,0,f.radius).lineStyle(2,0xffca68,.75).strokeCircle(0,0,f.radius)});
  syncObjects(this.effectViews,game.effects,()=>this.add.text(0,0,'+1',{fontFamily:'system-ui',fontSize:'18px',fontStyle:'bold',color:'#fff2c1',stroke:'#74442d',strokeThickness:3,resolution:legacyRender?1:2}).setOrigin(.5,1).setDepth(3002),(v,e)=>{
   v.setPosition(PX(e.x,e.y),PY(e.x,e.y)-19-e.t*40).setAlpha(1-e.t/.72);
  });
 }
 drawGraveCombat(){
  const fx=this.graveFx.clear(),seal=this.graveCurseFx.clear(),back=this.dragonBackFx?.clear()||fx,state=fight.graveCombat;
  if(this.dragonSpikeViews)syncObjects(this.dragonSpikeViews,state?.spikes?.filter(p=>state.clock>=p.at&&state.clock<p.until+.65)||[],p=>this.add.image(0,0,'dragon-spike-'+p.kind).setOrigin(.5,1),(v,p)=>{const z=project(p.x,p.y),age=state.clock-p.at,fade=clamp((p.until+.65-state.clock)/.65,0,1),rise=clamp(age/.18,0,1),h=135+p.kind*15;v.setPosition(z.x,z.y).setDepth(z.y+.2).setDisplaySize(h*v.width/v.height,h*rise).setAlpha(fade)});
  if(!state)return;
  if(state.boss){back.setDepth(project(state.boss.x,state.boss.y).y-.5)}
  state.draw?.(fx,seal,project,fight,game,back);const point=(p)=>project(p.x,p.y);
  for(const c of state.curses){
   const p=point(c),r=c.radius,t=game.time,fade=clamp((c.until-t)*4,0,1),pulse=.8+.2*Math.sin(t*7),T=tilt();
   const pos=(a,rad)=>[p.x+Math.cos(a)*rad,p.y+Math.sin(a)*rad*T];
   const ring=(rad,w,col,a)=>seal.lineStyle(w,col,a*fade).strokeEllipse(p.x,p.y,2*rad,2*rad*T);
   const line=(a,b,w,col,alpha)=>seal.lineStyle(w,col,alpha*fade).lineBetween(a[0],a[1],b[0],b[1]);
   seal.fillStyle(0x211032,.58*fade).fillEllipse(p.x,p.y,r*2,r*2*T).fillStyle(0x7518ac,.23*fade).fillEllipse(p.x,p.y,r*1.78,r*1.78*T);
   ring(r,12,0x8b21e5,.17*pulse);ring(r,4,0xcb54ff,pulse);ring(r-5,1.5,0xffc3ff,.95);ring(r*.78,2.5,0xe36aff,.9);ring(r*.71,1.5,0x9d51da,.8);
   // Interlocking runic band and eight-point ritual star.
   for(let i=0;i<16;i++){
    const a=i*Math.PI/8+t*.22,l=a-.04,h=a+.04,outer=r*.92,inner=r*.82;
    line(pos(a,inner),pos(a,outer),2,0xe19bff,.86);line(pos(l,outer),pos(h,outer),2,0xf5b4ff,.9);
    line(pos(a-.075,r*.86),pos(a+.075,r*.86),1.5,0xd877ff,.8);
   }
   for(let i=0;i<8;i++){const a=i*Math.PI/4;line(pos(a,r*.70),pos(a+Math.PI*.75,r*.70),2,0xd477ff,.74);const q=pos(a,r*.98);seal.fillStyle(0xffc8ff,.9*fade).fillCircle(q[0],q[1],3)}
   ring(r*.37,3,0xbc56f8,.9);ring(r*.32,1,0xffb8ff,.8);
   // Inlaid crossed scythes, using the same ground projection.
   for(const sign of [-1,1]){
    line([p.x-sign*r*.21,p.y+r*.20*T],[p.x+sign*r*.19,p.y-r*.23*T],4,0xf2c5ff,.94);
    seal.lineStyle(3,0xeca0ff,.9*fade).beginPath();
    for(let i=0;i<=16;i++){const a=-Math.PI*.98+i*Math.PI*.75/16,x=p.x+sign*(r*.18+Math.cos(a)*r*.24),y=p.y+(-r*.22+Math.sin(a)*r*.19)*T;if(!i)seal.moveTo(x,y);else seal.lineTo(x,y)}seal.strokePath();
   }
  }
  for(const e of fight.enemies){if(!e.graveKind||game.time>=e.ready)continue;const p=point(e),age=Math.max(0,(game.time-e.born)/.8);for(let i=0;i<10;i++){const a=i*2.399,rr=14+age*32;fx.fillStyle(i%2?0x612b90:0xac5df2,(1-age)*.45).fillCircle(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr*tilt()-age*48,7+age*9)}}
  for(const h of state.attacks){if(h.kind==='archer')continue;const p=point(h),amount=clamp((game.time-h.start)/(h.end-h.start),0,1),color=0xff665c;
   if(h.kind==='cart'){
    fx.fillStyle(color,.14+amount*.22).fillEllipse(p.x,p.y,h.radius*2,h.radius*2*tilt()).lineStyle(3,color,.9).strokeEllipse(p.x,p.y,h.radius*2,h.radius*2*tilt());
    const t=clamp((amount-.25)/.75,0,1),src=point(h.owner),x=src.x+(p.x-src.x)*t,y=src.y+(p.y-src.y)*t-30*(1-t)-Math.sin(t*Math.PI)*95;
    if(amount>.25)fx.lineStyle(5,0xe4d8b5,1).lineBetween(x-6,y-5,x+6,y+5).fillStyle(0xe4d8b5,1).fillCircle(x-6,y-5,4).fillCircle(x+6,y+5,4);
   }else{
    fx.fillStyle(color,.12+amount*.25).lineStyle(2,color,.8).beginPath().moveTo(p.x,p.y);
    for(let i=0;i<=24;i++){const a=h.angle-h.half+i*h.half*2/24,q=point({x:h.x+Math.cos(a)*h.radius,y:h.y+Math.sin(a)*h.radius});fx.lineTo(q.x,q.y)}
    fx.closePath().fillPath().strokePath();
   }
  }
  for(const h of state.slashes){const alpha=clamp((h.until-game.time)/.18,0,1),color=h.kind==='wraith'?0xde9aff:0xf9e3cb;fx.lineStyle(12,color,alpha*.35).beginPath();for(let i=0;i<=24;i++){const a=h.angle-h.half+i*h.half*2/24,q=point({x:h.x+Math.cos(a)*h.radius,y:h.y+Math.sin(a)*h.radius});if(i===0)fx.moveTo(q.x,q.y-20);else fx.lineTo(q.x,q.y-20)}fx.strokePath()}
  for(const b of state.bolts){const size=1.3,p=point(b),q=point({x:b.x-b.vx*.045*size,y:b.y-b.vy*.045*size});
   fx.lineStyle(4*size,0x241c25,1).lineBetween(q.x,q.y-24,p.x,p.y-24).lineStyle(2*size,0xfffbd8,1).lineBetween(q.x,q.y-24,p.x,p.y-24)
    .fillStyle(0x241c25,1).fillCircle(p.x,p.y-24,3*size).fillStyle(0xffe769,1).fillCircle(p.x,p.y-24,2*size)}
 }
 drawIntro(){
   const ground=this.introGround.clear(),fx=this.introFx.clear(),boss=fight.enemies.find(e=>e.archdemon);if(!boss||flow.phase!=='intro')return;const t=introAge,{x,y}=project(boss.x,boss.y),power=clamp(t/.9,0,1),fade=1-clamp((t-3.2)/1,0,1);
   ground.setPosition(x,y).setScale(1,tilt());fx.setPosition(x,y);ground.fillStyle(0xff3b12,.24*power*fade).fillCircle(0,0,108+18*Math.sin(t*8)).fillStyle(0x250d17,.85*power).fillEllipse(0,0,135,80);
   for(let i=0;i<10;i++){const a=i*Math.PI/5,rr=34+power*(49+(i%3)*18),x1=Math.cos(a)*rr,y1=Math.sin(a)*rr;ground.lineStyle(7,0x170e15,power).beginPath().moveTo(0,0).lineTo(x1*.4+9,y1*.4-9).lineTo(x1*.66-6,y1*.66+7).lineTo(x1,y1).strokePath();ground.lineStyle(2,0xff6c22,power*fade).beginPath().moveTo(0,0).lineTo(x1*.4+9,y1*.4-9).lineTo(x1*.66-6,y1*.66+7).lineTo(x1,y1).strokePath()}
   if(t>.65){for(let i=0;i<18;i++){const a=i*2.4,k=((t-.65)*.65+i*.137)%1,rad=28+k*85,px=Math.cos(a)*rad,py=Math.sin(a)*rad*tilt()-k*95;fx.fillStyle(i%3===0?0x2a252e:0x8c3e32,.32*(1-k)*fade).fillCircle(px,py,12+k*22);if(i%2===0){fx.fillStyle(i%4?0xff8025:0xffd368,(1-k)*fade).fillTriangle(px-6,py+10,px+6,py+10,px+3,py-16);fx.fillStyle(0x3a3139,fade*(1-k)).fillTriangle(px-5,py,px+7,py+2,px+1,py-8)}}}
   if(t>2.85){const k=clamp((t-2.85)/.65,0,1);fx.lineStyle(5,0xffac65,(1-k)*.9).strokeEllipse(0,-85,100+k*240,40+k*100)}
  }
 startGraveDeath(){
  if(flow.phase==='grave-death')return;
  deathBoss=fight.bossDefeat||fight.graveCombat?.boss||game;
  deathAge=0;deathStarted=performance.now();flow.phase='grave-death';document.body.classList.add('grave-death');this.playerRing.setVisible(false);
  clearInput();game.moving=false;game.walk=0;stageStatus.hidden=true;
  // Preserve result/audit data; only remove live combat objects.
  for(const k of ['enemies','shots','hits','bursts','hazards','hostile','floors','delayed','damagePopups','magma','orbPoints'])fight[k]=[];
  fight.graveCombat=null;fight.event=null;fight.ultimateBurst=null;fight.orbField=null;fight.sounds={};fight.punchMotion=null;
  UI.pause();this.sync();updateCombatHUD();
  const q=project(deathBoss.x,deathBoss.y);this.graveDeathView=SurvivorGraveDeath.create(this,q.x,q.y);
  this.graveDeathView.draw(0);
 }
 finishGraveDeath(){
  this.graveDeathView?.destroy();this.graveDeathView=null;deathBoss=null;document.body.classList.remove('grave-death');this.playerRing.setVisible(true);flow.phase='finished';running=false;clearInput();
  this.cameras.main.resetFX();this.cameraView();UI.result(game,fight,runMode,seed,runStage)
 }
 startDeath(){
  if(flow.phase==='death')return;
  deathBoss=fight.defeatedDemon||{...(fight.bossDefeat||game),lift:0};deathAge=0;deathStarted=performance.now();flow.phase='death';
  clearInput();game.moving=false;game.walk=0;game.puddings=[];game.effects=[];upgrade.hidden=true;stageStatus.hidden=true;
  SurvivorStageFlow.clearCombat(fight);fight.magma=[];fight.slowUntil=0;fight.sounds={};
  UI.pause();this.sync();updateCombatHUD();
  this.deathView=this.makeEnemy({...deathBoss,archdemon:true});
  const p=project(deathBoss.x,deathBoss.y);this.deathView.setPosition(p.x,p.y).setDepth(p.y);
  this.drawDeath();UI.sound('demonDeathCry');UI.sound('rumble');
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(600,.007)
 }
 drawDeath(){
  if(!deathBoss||!this.deathView)return;const t=deathAge,v=this.deathView,s=v.enemySprite,p=project(deathBoss.x,deathBoss.y),g=this.introGround.clear(),fx=this.introFx.clear();
  this.cameraView();const open=clamp((t-.12)/.65,0,1)*(1-clamp((t-3.6)/.75,0,1)),rise=clamp(t/.50,0,1),dwindle=1-clamp((t-3.1)/.75,0,1);
  g.setPosition(p.x,p.y).setScale(1,tilt());fx.setPosition(p.x,p.y);
  // The open fissure sits on the same ground plane as the boss's feet.
  if(open>0){
   g.fillStyle(0xdb341b,.20*open).fillEllipse(0,0,245*open,190*open);
   for(let i=0;i<9;i++){const a=i*Math.PI*2/9+.25,r=(95+(i%3)*29)*open,x=Math.cos(a)*r,y=Math.sin(a)*r;
    g.lineStyle(8,0x180e16,open).beginPath().moveTo(0,0).lineTo(x*.40+9*open,y*.40-6*open).lineTo(x*.72-5*open,y*.72+8*open).lineTo(x,y).strokePath();
    g.lineStyle(2,0xff7130,.9*open).beginPath().moveTo(0,0).lineTo(x*.40+9*open,y*.40-6*open).lineTo(x*.72-5*open,y*.72+8*open).lineTo(x,y).strokePath()
   }
   g.fillStyle(0x1c0d18,.98).fillEllipse(0,0,192*open,137*open).lineStyle(4,0xf65d26,.9*open).strokeEllipse(0,0,192*open,137*open)
  }
  const stamp=Math.floor(t*24);if(v.stamp!==stamp){SurvivorDemonRig.draw(this,{face:0,motion:'death',deathAge:t},game);v.stamp=stamp}
  s.setCrop().setVisible(t<3.62).setPosition(0,-deathBoss.lift*(1-rise)).setAlpha(1).setDisplaySize(320,320);
  if(t<.19&&Math.floor(t*30)%2===0)s.setTintFill(0xffc3a1);else s.clearTint();
  v.shadow.setAlpha(.8*(1-clamp((t-1.1)/2.5,0,1)));v.aura.clear();v.ice.clear();
  if(t>.35&&t<4.4){
   for(let i=0;i<19;i++){const a=i*2.399,k=((t-.35)*.52+i*.104)%1,r=(40+k*76)*open,x=Math.cos(a)*r,y=Math.sin(a)*r*tilt()-k*92,opacity=(1-k)*open*(.35+.65*dwindle);
    fx.fillStyle(i%3===0?0x30252d:0x894139,.36*opacity).fillCircle(x,y,9+k*23);
    if(i%2===0){fx.fillStyle(i%4?0xff7631:0xffd172,.85*opacity).fillTriangle(x-4,y+7,x+4,y+7,x+1,y-11);fx.fillStyle(0x332b34,.85*opacity).fillTriangle(x-4,y,x+6,y+2,x+1,y-7)}
   }
  }
 }
 finishDeath(){
  this.deathView?.destroy();this.deathView=null;this.introGround.clear();this.introFx.clear();deathBoss=null;flow.phase='finished';running=false;clearInput();stageStatus.hidden=true;this.cameras.main.resetFX();
  UI.result(game,fight,runMode,seed,runStage)
 }
  update(_time,delta){
  if(UI.prizeActive()){UI.spinStorm(0);return}
  UI.spinStorm(running&&!menuPaused&&!tutorialPaused&&!document.hidden&&!game.progress.choices.length&&fight.hp&&!fight.clear&&(flow.phase==='battle'||flow.phase==='arena')&&game.spinUntil>game.time?game.spinUntil-game.time:0);
  if(this.failed||!this.player||!running)return;
  const dt=Math.min(delta/1000,.05);
  if(flow.phase==='grave-intro'){
   const prev=graveIntroAge,t=graveIntroAge=Math.min(SurvivorGraveIntro.DUR,Math.max(prev,(performance.now()-graveIntroStarted)/1000));
   if(t>=.9)screenFace='left';
   this.sync();graveIntro.draw(t);
   const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
   if(!reduced&&prev<3.25&&t>=3.25&&t<4.15)this.cameras.main.shake((4.15-t)*1000,.008);
   if(!reduced&&prev<4.9&&t>=4.9&&t<5.23)this.cameras.main.shake((5.23-t)*1000,.0035);
   if(t>=7.24){stageStatus.textContent='GRAVE DRAGON';stageStatus.hidden=false;stageStatus.style.opacity=String(clamp(Math.min((t-7.24)/.20,(8.4-t)/.26),0,1))}
   if(t>=SurvivorGraveIntro.DUR){
    const spawn=SurvivorGraveyardPerspective.inverse(graveIntro.x,graveIntro.y);
    clearGraveIntro();fight.graveCombat=new GraveFight(fight,game,spawn);game.debugMove=(...v)=>fight.graveCombat?.boss?fight.graveCombat.playerMove(...v):GA.move((x,y)=>GA.blocked(3,x,y),...v);fight.cool=0;fight.guard=0;flow.phase='battle';flow.elapsed=0;this.playerRing.setVisible(true);
    document.body.classList.remove('grave-intro');stageStatus.hidden=true;stageStatus.style.opacity='';
    clearInput();UI.graveMusic(3);this.sync();updateCombatHUD();canvas.focus()
   }
   return
  }
  if(flow.phase==='grave-death'){
   const prev=deathAge;deathAge=Math.min(SurvivorGraveDeath.DUR,Math.max(prev,(performance.now()-deathStarted)/1000));
   this.cameraView();this.graveDeathView?.draw(deathAge);
   for(const [t,sound] of SurvivorGraveDeath.CUES)if(prev<t&&deathAge>=t)UI.sound(sound);
   const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
   if(!reduced&&prev<.17&&deathAge>=.17)this.cameras.main.shake(550,.004);
   if(!reduced&&prev<3.87&&deathAge>=3.87)this.cameras.main.flash(220,240,210,255);
   if(!reduced&&prev<4.36&&deathAge>=4.36)this.cameras.main.shake(550,.007);
   if(deathAge>=SurvivorGraveDeath.DUR)this.finishGraveDeath();return
  }
  if(flow.phase==='death'){
   const prev=deathAge;deathAge=Math.min(SurvivorDemonBattle.CFG.death,Math.max(deathAge,(performance.now()-deathStarted)/1000));this.drawDeath();
   if(prev<.82&&deathAge>=.82)UI.sound('demonDeathGroan');
   if(prev<1.65&&deathAge>=1.65)UI.sound('demonSink');
   if(prev<3.6&&deathAge>=3.6){UI.sound('demonSeal');if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(330,.005)}
   if(deathAge>=SurvivorDemonBattle.CFG.death)this.finishDeath();return
  }
  if(flow.phase==='warp'){
   const result=flow.advance(Math.max(0,(performance.now()-warpStarted)/1000-flow.elapsed));warpCover.style.opacity=String(result.opacity);
   if(graveyardDebug){
    if(result.swap){SurvivorStageFlow.clearCombat(fight);fight.magma=[];setupGraveArea(graveArea+1);fight.hp=fight.maxHp;health();progressHUD()}
    if(result.done){flow.phase='battle';flow.elapsed=0;warpCover.hidden=true;document.body.classList.remove('stage-warping');clearInput();if(graveArea===3)startGraveIntro()}
    this.sync();return
   }
   if(result.swap){const view=quality.camera(width,height,display.scale,game.x,game.y,WORLD);fight=flow.arrive(game,fight,{w:view.w,h:view.h},()=>new DemonBattle(flow.arena));screenFace='down';this.drawArena(flow.arena);health();progressHUD();document.querySelector('#battle-time').textContent=UI.t('大悪魔の領域','ARCHDEMON ARENA');}
   this.sync();
   if(result.done){UI.prepareBossMusic(1);flow.finish();introAge=0;introStarted=performance.now();fight.start(game);const e=fight.enemies.find(e=>e.archdemon);if(e){e.face=0;e.motion='idle'}this.sync();warpCover.hidden=true;document.body.classList.remove('stage-warping');clearInput();fight.sounds={};if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(850,.006);UI.sound('rumble')}
   return
  }
  if(flow.phase==='intro'){const prev=introAge;introAge=Math.min(SurvivorDemonBattle.CFG.intro,Math.max(introAge,(performance.now()-introStarted)/1000));this.sync();this.drawIntro();if(prev<2.85&&introAge>=2.85){UI.sound('roar');if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(500,.009)}if(introAge>=SurvivorDemonBattle.CFG.intro){flow.finishIntro();UI.bossMusic();this.introGround.clear();this.introFx.clear();const e=fight.enemies.find(e=>e.archdemon);if(e){e.motion='idle';e.actionAt=game.time+.65}clearInput();this.sync();updateCombatHUD();canvas.focus()}return}
  if(flow.phase==='pudding-collect'){
   if(menuPaused)return;if(game.progress.choices.length){if(upgrade.hidden)showUpgrade();return}
   const x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0),move=activeView().input(x,y);
   if(clearCollectionNext==='demon-death')SurvivorStageFlow.moveArena(game,fight.arena,dt,move.x,move.y);
   else{const time=game.time;game.step(dt,move.x,move.y,()=>true);game.time=time}
   const a=game.advanceAreaCollection(dt,fight);
   if(a.count)UI.sound();progressHUD();health();this.sync();updateCombatHUD();
   if(!a.done)return;
   if(game.progress.choices.length){showUpgrade();return}
   const next=clearCollectionNext;clearCollectionNext=null;clearInput();stageStatus.hidden=true;
   if(next==='court-portal'){flow.phase='collect';stageStatus.textContent=UI.t('ステージクリア','STAGE CLEAR');stageStatus.hidden=false;setText(battleTime,UI.t('魔法陣へ移動','Enter the portal'));UI.sound('portal')}
   if(next==='grave-portal'){flow.phase='battle';showPortalNotice();UI.sound('portalOpened')}
   if(next==='demon-death'){this.startDeath();return}
   if(next==='dragon-result'){this.startGraveDeath();return}
   this.sync();return
  }
  if(menuPaused||tutorialPaused||!fight.hp||game.progress.choices.length)return;
  if(graveyardDebug&&flow.portal&&flow.distance(game)<42&&!game.areaCollection&&this.waitForArea(graveArea+1))return;
  if(flow.phase==='battle'||flow.phase==='arena')game.clearTime+=dt;
  const x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),y=joy.y+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
  const move=activeView().input(x,y);if(Math.hypot(x,y)>.08)screenFace=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up';const facing=activeView().input(screenFace==='right'?1:screenFace==='left'?-1:0,screenFace==='down'?1:screenFace==='up'?-1:0);game.attackFaceAngle=Math.atan2(facing.y,facing.x);
  if(lesson){
   const previous=lesson.phase;
   lesson.step(game,fight,this.cameraView(),dt,move);
   if(previous!==lesson.phase){showLesson();progressHUD();if(lesson.phase==='upgrade')UI.sound()}
   if(lesson.phase==='done'){finishLesson(true);return}
   this.sync();updateCombatHUD();if(game.progress.choices.length)showUpgrade();return
  }
  if(flow.phase==='arena'){
   const n=fight.stepPlayer(game,dt,move.x,move.y);if(n){fight.collected(game,n);UI.sound();game.progress.gain(n,fight.hp,fight.maxHp);progressHUD()}
   if(game.progress.choices.length){this.sync();showUpgrade();return}
   const prev=fight.hp,priorScore=game.score;fight.tick(game,this.cameraView(),dt);UI.recordKills(fight.stats.kills,runMode);
   const boss=fight.enemies.find(e=>e.archdemon);stageStatus.hidden=!(boss?.roarUntil>game.time);setText(stageStatus,UI.t('第2形態','PHASE II'));
   if(!fight.hp)fight.clear=false;if(prev!==fight.hp)health();if(game.score!==priorScore){UI.sound();progressHUD()}
   if(running&&fight.clear&&fight.hp){startAreaCollection('demon-death');this.sync();return}this.sync();updateCombatHUD();
   if(running&&game.progress.choices.length)showUpgrade();return
  }
  const slow=fight.graveCombat?.slow(game)??1;const collected=game.step(dt,move.x*slow,move.y*slow,(flow.phase==='collect'||graveyardDebug&&flow.portal)?()=>flow.distance(game)<42:null);
  if(graveyardDebug&&flow.portal&&flow.distance(game)<42&&!game.areaCollection&&!game.progress.choices.length){
   if(this.waitForArea(graveArea+1)){this.sync();return}
   hidePortalNotice();flow.phase='collect';flow.begin(game);UI.sound('warp');warpStarted=performance.now();clearInput();tutorialPaused=false;stageStatus.hidden=true;warpCover.hidden=false;warpCover.style.opacity='0';document.body.classList.add('stage-warping');this.sync();return
  }
  if(collected){fight.collected(game,collected);UI.sound();game.progress.gain(game.lastPickupXp??collected,fight.hp,fight.maxHp);progressHUD();}
  const view=this.cameraView();
  if(game.progress.choices.length){this.sync();showUpgrade();return}
  if(flow.phase==='collect'){
   const entered=flow.recovery(dt,game);stageStatus.hidden=flow.clearAge>2.6;this.sync();
   if(entered&&flow.begin(game)){UI.sound('warp');warpStarted=performance.now();clearInput();tutorialPaused=false;stageStatus.hidden=true;warpCover.hidden=false;warpCover.style.opacity='0';document.body.classList.add('stage-warping');this.sync()}return
  }
  const remain=Math.max(0,SurvivorEnemies.COURT_BOSS_AT-Math.floor(game.time));if(!graveyardDebug||!fight.graveCombat)setText(battleTime,graveyardDebug?areaLabel():fight.bossReached?UI.t('ボス','BOSS'):UI.t('ボスまで ','Boss in ')+Math.floor(remain/60)+':'+String(remain%60).padStart(2,'0'));
  const prev=fight.hp,priorScore=game.score,wasBoss=fight.bossReached;if(!graveyardDebug||graveArea<=2||fight.graveCombat?.boss)fight.tick(game,view,dt);UI.recordKills(fight.stats.kills,runMode);
  if(graveArea===3&&fight.graveCombat?.boss){
   const state=fight.graveCombat;
   if(state.shake){if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(state.shake*1000,state.shake>.2?.009:.003);state.shake=0}
   if(state.transition){state.transition=false;state.roarEnd=state.clock+1.4;UI.sound('roar');if(!matchMedia('(prefers-reduced-motion:reduce)').matches)this.cameras.main.shake(500,.006)}
   if(fight.clear&&fight.hp){
    startAreaCollection('dragon-result');this.sync();return
   }
  }
  if(!wasBoss&&fight.bossReached&&fight.hp&&!fight.clear)UI.bossMusic();
  if(prev!==fight.hp)health();
  if(running&&fight.graveCombat)updateGraveObjective();
  if(!graveyardDebug&&running&&fight.clear&&flow.clear(game,fight,WORLD)){
   startAreaCollection('court-portal');
  }
  if(game.score!==priorScore){UI.sound();progressHUD()}this.sync();updateCombatHUD();if(running&&game.progress.choices.length)showUpgrade();

 }
}
const probe=document.createElement('canvas');
let renderer=Phaser.CANVAS;
try{const gl=probe.getContext('webgl')||probe.getContext('experimental-webgl');if(gl){renderer=Phaser.WEBGL;gl.getExtension('WEBGL_lose_context')?.loseContext()}}catch{}
display=quality.plan(width,height,window.devicePixelRatio,{legacy:legacyRender,canvas:renderer===Phaser.CANVAS});
new Phaser.Game({
 type:renderer,canvas,width:display.bufferWidth,height:display.bufferHeight,backgroundColor:'#342530',
 scale:{mode:Phaser.Scale.NONE,width:display.bufferWidth,height:display.bufferHeight},render:{antialias:true,antialiasGL:true,pixelArt:false,roundPixels:false},
 input:{keyboard:false,mouse:false,touch:false},scene:[PuddingScene],audio:{noAudio:true},banner:false
});
})();
