'use strict';
(function(root){
 const A=SurvivorTrial,P=SurvivorAlphaProgress;
 const $=id=>document.getElementById(id), panel=$('alpha-menu'), body=$('alpha-content');
 let debugReady=false,normalStartButton=null;
 let save=P.fresh(),mode='normal',core='01',extra=[],onBegin=()=>{},onRetry=()=>{},context=null,report='';
 let onPreviewStage=()=>{},onPrepare=()=>Promise.resolve(),warning=null,damaged=false;
 const t=(ja,en)=>save.language==='ja'?ja:en;
 function warn(){
  if(!warning){warning=text('div','','save-alert');warning.setAttribute('role','alert');document.body.append(warning)}
  warning.textContent=damaged?t('保存データを読み込めません。上書きせず一時プレイ中です。設定から復元できます。','Unreadable save. Playing temporarily without overwriting it. Restore in Settings.'):t('保存できません。閉じる前に設定からバックアップしてください。','Not saved. Back up in Settings before closing.')
 }
 try{
  const raw=localStorage.getItem(P.saveKey);
  if(raw!==null){
   try{save=P.validate(JSON.parse(raw))}
   catch{damaged=true;warn()}
  }
 }catch{warn()}
 let dirtyName=false,refreshName=null;
 addEventListener('storage',event=>{
  if(dirtyName||damaged||event.key!==P.saveKey||!event.newValue)return;
  let latest;
  try{latest=P.validate(JSON.parse(event.newValue))}catch{return}
  if(!latest.playerNumber)return;
  save.playerName=latest.playerName;save.playerNumber=latest.playerNumber;
  refreshName?.()
 });
 function persist(earned=0){
  if(damaged){warn();return false}
  try{
   save=P.store(localStorage,save,false,{keepProfile:!dirtyName,earned});dirtyName=false;
   warning?.remove();warning=null;return true
  }catch{warn();return false}
 }
 if(!save.audioV13){save.bgm=.25;save.sfx=.8;save.audioV13=true;persist()}
 const label=i=>t(i.nameJa,i.nameEn);
 let hero='iris';
 const stageOpen=n=>P.stageAvailable(save,n);
 const dorianOpen=()=>P.dorianAvailable(save);
 const gearOpen=id=>P.coreAvailable(save,id);
 const unlocks=()=>A.ids.filter(id=>A.allows(hero,id)&&gearOpen(id));
 // Reuse the same media element through menu, battle and result. Mobile Safari
 // grants playback permission per element; creating five separate players can
 // leave the result tracks blocked after an asynchronous battle transition.
 const music='assets__bravery-heart.mp3',homeMusic='assets__maou_loop_bgm_fantasy10.mp3',bossTrack='assets__boss-bgm-v38.mp3',victoryTrack='assets__victory-bgm.mp3?v=43',defeatTrack='assets__defeat-bgm.mp3?v=43',catacombTrack='assets__battleThemeA_loop.ogg',mausoleumTrack='assets__sb_goliath_loop.ogg';
 const player=new Audio();player.id='bgm-player';player.hidden=true;document.body?.append(player);
 let resultMusicButton=null,resultMusicStatus=null;
 function musicState({track,pending,failure,playing}){
  const stopped=!!track&&player.paused&&!pending;
  if(resultMusicButton)resultMusicButton.hidden=!track||save.bgm===0||(!failure&&!stopped);
  if(resultMusicStatus){
   const state=!track?t('停止','Stopped'):save.bgm===0?t('音量0%','Muted'):failure?t('再生できません。再生ボタンで再試行','Playback blocked. Tap Play BGM to retry'):playing?t('再生中','Playing'):stopped?t('停止中・再試行可','Stopped · tap to retry'):t('読み込み中','Loading');
   resultMusicStatus.textContent='BGM: '+state+' · '+Math.floor(player.currentTime||0)+'s';
  }
 }
 const compatibleTrack=track=>track===catacombTrack||track===mausoleumTrack?track.replace('.ogg','.mp3'):null;
 const playable=track=>compatibleTrack(track)&&player.canPlayType?.('audio/ogg; codecs="vorbis"')===''?compatibleTrack(track):track;
 const bgm=SurvivorBGM.create(player,{volume:save.bgm,notify:musicState,fallback:track=>compatibleTrack(track)||(track===bossTrack?music:null),isHidden:()=>document.hidden});
 const prepareBossMusic=area=>bgm.prepare(playable(area===3?mausoleumTrack:bossTrack));
 const selectMusic=track=>bgm.select(playable(track)),resumeMusic=()=>bgm.resume(true),pauseMusic=()=>bgm.select(null);
 const setMusicVolume=volume=>bgm.setVolume(volume),bossMusic=()=>selectMusic(bossTrack),graveMusic=area=>selectMusic(area===2?catacombTrack:area===3?mausoleumTrack:music),retryResultMusic=()=>bgm.resume(true);
 document.addEventListener('visibilitychange',()=>bgm.visibility(document.hidden));
 window.addEventListener('online',()=>bgm.recover());
 window.addEventListener('focus',()=>bgm.recover());
 window.addEventListener('pagehide',()=>bgm.visibility(true));
 window.addEventListener('pageshow',()=>bgm.visibility(document.hidden));
 const sfx=SurvivorSFX.create(()=>save.sfx);
 document.addEventListener('visibilitychange',()=>sfx.restore());
 window.addEventListener('pageshow',()=>sfx.restore());
 window.addEventListener('focus',()=>sfx.restore());
 // Touch activation may first be available on release, after pointerdown.
 document.addEventListener('pointerup',()=>{sfx.restore();resumeMusic()},{capture:true,passive:true});
 const sound=kind=>sfx.play(typeof kind==='string'?kind:'pickup');
 let rampageTimer,impactTimer;
 function rampage(){
  const overlay=$('rampage-cutin');
  clearTimeout(rampageTimer);clearTimeout(impactTimer);
  overlay.hidden=false;overlay.classList.remove('active');void overlay.offsetWidth;overlay.classList.add('active');
  sound('rampageWhoosh');impactTimer=setTimeout(()=>sound('rampageImpact'),65);
  rampageTimer=setTimeout(()=>{overlay.hidden=true;overlay.classList.remove('active')},1000);
 }
 document.addEventListener('pointerdown',()=>{sfx.unlock();resumeMusic()},{capture:true,passive:true});
 document.addEventListener('keydown',()=>{sfx.unlock();resumeMusic()},{capture:true,passive:true});
 document.addEventListener('click',e=>{resumeMusic();const button=e.target.closest?.('button');if(button&&!button.disabled&&!button.dataset.sfxPreview){sfx.unlock();sound('click')}},{capture:true});
 function text(tag,value,cls){let e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e}
 function btn(value,fn,cls='paper-button'){let e=text('button',value,cls);e.type='button';e.onclick=fn;return e}
 function show(title,...nodes){refreshName=null;body.querySelectorAll('video').forEach(video=>video.pause());normalStartButton=null;resultMusicButton=null;resultMusicStatus=null;panel.hidden=false;body.replaceChildren(text('h1',title),...nodes);body.scrollTop=0;body.classList.toggle('home',title==='Pudding Survivor');panel.dataset.stage='';body.classList.remove('stage-screen')}
 function grid(){return text('div','','paper-grid')}
 // Presentation only. Keep combat values, IDs and unlock data in the catalog.
 const gearCopy={
  '01':['扇状に魔法弾を放つ。','Fire a fan of magic bolts.','敵を貫通しない。','Bolts do not pierce.'],
  '02':['一直線に並んだ敵を短剣で貫く。','Throw daggers through a line of enemies.','連射は遅く、貫通するたびに威力が下がる。','Fires slowly. Each hit weakens the dagger.'],
  '03':['稲妻が敵から敵へ飛び移る。','Lightning jumps from enemy to enemy.','単体の敵には弱い。','Less effective against a lone enemy.'],
  '04':['着弾すると爆発し、周囲の敵を巻き込む。','Each shot explodes on impact, hitting nearby enemies.','連射が遅い。','Fires slowly.'],
  '05':['魔珠が周囲と内側の敵を攻撃。立ち止まると回転が速くなり、威力も上がる。','Orbs hit enemies on and inside their orbit. Stand still to make them spin faster and hit harder.','遠くの敵には届かず、骨竜には通常攻撃が弱まる。','Short reach. Basic attacks are weaker against the Grave Dragon.'],
  '06':['投げた刃が戻ってくる。行きも帰りも敵を斬る。','Blades cut through enemies on the way out and back.'],
  'blood':['同じ敵に3発当てるか、直撃で倒すと爆発。爆発でも吸血する。','Blood bolts explode on the third hit to a foe or on a direct kill. Blasts also heal you.','敵を貫通しない。','Bolts do not pierce.'],
  'iv':['最大5体から同時に吸血。つなぐ敵が少ないほど、1体への威力が上がる。','Drain up to 5 enemies at once. Fewer targets mean more damage per enemy.','被ダメージ＋15%。','Take 15% more damage.'],
  '31':['魔法を捨て、目の前の敵をまとめて殴る。','Trade magic for punches that hit everyone in front of you.','近接攻撃のみ。攻撃補助は装備できない。','Melee only. No attack supports.'],
  '32':['移動中はアイリス自身が回転して攻撃。雑魚にぶつかってもダメージを受けない。','Iris spins as she moves, hitting enemies and ignoring contact with regular foes.','止まると回転も止まる。敵の攻撃とボスへの接触は防げない。','Standing still stops the spin. Attacks and boss contact still hurt.'],
  '33':['受けるダメージを半減し、被弾すると爆発。残りHPが少ないほど強力に。','Take half damage and explode when hit. Lower HP makes the blast stronger.','通常攻撃なし。攻撃補助は装備できない。','No basic attacks or attack supports.'],
  '34':['足が速くなり、走った跡に炎を残して追っ手を焼く。','Run faster and leave a trail of fire that burns pursuers.','通常攻撃なし。攻撃補助は装備できない。','No basic attacks or attack supports.'],
  '11':['攻撃が最初の敵に当たると、弾が2つに分かれる。','The first hit of each attack releases two smaller bolts.','分裂弾は威力が低い。','Split bolts deal less damage.'],
  '13':['3回撃つごとに追加の弾を放つ。','Fire extra shots every third attack.','攻撃間隔が少し長くなる。','Attacks take slightly longer.'],
  '17':['同じ敵に何度も当てて凍らせ、追撃で砕く。','Repeated hits freeze enemies. Hit them again to shatter them.','直撃の威力が下がる。','Direct hits deal less damage.'],
  'friends':['自分で倒した雑魚が確率で仲間になり、ボスを優先して攻撃する。','Regular enemies you defeat may join you and target bosses first.','自分の攻撃力が15%下がる。','Your attacks deal 15% less damage.'],
  '25':['一定時間ごとに、ダメージを1回防ぐ。','Periodically block one hit.','プリンを拾える範囲が狭くなる。','Reduces pudding pickup range.'],
  '30':['敵を14体倒すか、ボスに14回攻撃を当てるとHPを回復。','Heal after 14 kills or 14 attacks that hit a boss.','最大HPが15%下がる。','Lose 15% of max HP.'],
  '24':['移動速度が上がる。','Move faster.','最大HPが10%下がる。','Lose 10% of max HP.'],
  'stat-power':['攻撃の威力が上がる。','Deal more damage.'],
  'stat-rate':['攻撃速度が上がる。','Attack faster.'],
  'stat-range':['遠くの敵にも攻撃が届く。','Reach enemies farther away.'],
  'stat-hp':['最大HPが増える。','Increase max HP.'],
  'stat-armor':['受けるダメージが減る。','Take less damage.'],
  'stat-regen':['毎秒、HPが少しずつ回復する。','Recover a little HP every second.'],
  'stat-pickup':['離れたプリンも引き寄せ、獲得経験値が増える。','Pull in pudding from farther away and gain more XP.']
 };
 function brief(i){
  const [ja,en,costJa='',costEn='']=gearCopy[i.id]||[i.plusJa,i.plusEn,i.minusJa,i.minusEn];
  return [t(ja,en),t(costJa,costEn)]
 }
 const irisUlt={
  '05':['魔珠を全方向に放ち、敵を押し返す。','Launch orbs in all directions to knock enemies back.'],
  '06':['全方向に魔刃を3連射する。','Fire three volleys of blades in all directions.'],
  '31':['正面に衝撃波を3連発する。','Send three shockwaves forward.'],
  '32':['止まっても回転し続け、威力と移動速度が上がる。','Keep spinning even when still. Move faster and hit harder.'],
  '33':['無敵になり、連続で爆発する。','Become invincible and unleash repeated blasts.'],
  '34':['さらに加速し、強力な炎を広く残す。','Sprint faster and leave a wider, stronger trail of fire.']
 };
 function showUltimate(d,i,inBook){
  if(i.type!=='core')return;
  const iris=A.allows('iris',i.id),dorian=A.allows('dorian',i.id);
  if(iris&&(inBook||hero==='iris')){
   const effect=irisUlt[i.id]||['全方向に弾を連射する。','Fire volleys in all directions.'];
   d.append(text('small',(inBook?t('アイリスの魔力解放　','Iris RAMPAGE · '):t('魔力解放　','RAMPAGE · '))+t(...effect),'gain'))
  }
  if(dorian&&(inBook||hero==='dorian'))d.append(text('small',(inBook?t('ドリアンの魔力解放　','Dorian RAMPAGE · '):t('魔力解放　','RAMPAGE · '))+t('巨大コウモリに変身し、10秒間火力アップ。','Become a giant bat and deal more damage for 10 seconds.'),'gain'))
 }
 function icon(i){const el=text('span','','gear-art');if(i.statIcon){el.classList.add('stat-gear-art');el.style.backgroundImage='url(assets__stat-gear__'+i.id.slice(5)+'.png)'}else if(i.glyph){el.classList.add('new-gear-art','art-'+i.glyph);}else el.style.backgroundPosition=(((i.icon%5)/4)*100)+'% '+(i.icon<5?'0%':'100%');el.setAttribute('aria-hidden','true');return el}
 function card(i,fn,selected=false){let e=btn('',fn,'paper-card gear-card category-'+i.type+(selected?' selected':''));const [plus,minus]=brief(i);e.append(icon(i),text('strong',label(i)),text('small',plus,'gain'),text('small',minus,'cost'));if(i.unique)e.classList.add('unique-gear');if(i.flavorJa)e.append(text('small',t(i.flavorJa,i.flavorEn),'gear-flavor'));if(i.unlockJa)e.append(text('small',(P.coreAvailable(save,i.id)?t('解放済み: ','Unlocked: '):t('解放条件: ','Unlock: '))+t(i.unlockJa,i.unlockEn),'gear-unlock'));e.setAttribute('aria-pressed',selected);return e}
 function iris(){const art=document.createElement('img');art.alt='Iris';art.width=256;art.height=256;art.loading='eager';art.src=IrisHomeArt;return art}
 function setLanguage(l){save.language=l;document.documentElement.lang=l;persist();localize()}
 function localize(){
  document.documentElement.lang=save.language||'en';
  $('game').setAttribute('aria-label',t('プリン収集ゲーム。WASD・矢印キー、または画面ドラッグで移動。','Pudding collecting game. Move with WASD, arrow keys or touch drag.'));
  $('loading').textContent=t('アイリスを読み込み中…','Loading Iris…');
  $('reset').textContent=t('メニュー','Menu');$('again').textContent=t('ホームへ','Home');$('upgradetitle').textContent=t('レベルアップ！','Level Up!');
  $('upgrade').querySelector('p').textContent=t('装備を1つ選択','Choose one item');
  $('hint').querySelector('.desktop').textContent=t('WASD / 矢印キー · Spaceで魔力解放','WASD / arrows · Space: RAMPAGE');$('hint').querySelector('.mobile').textContent=t('ドラッグで移動 · 自動攻撃','Drag to move · Auto-fire');
 }
 // Preload real image files; the previous inline copies had corrupted image pixels.
 const resultImages={};
 for(const name of ['victory','defeat','dorian-victory','dorian-defeat']){
  const img=new Image();img.className='result-art';img.width=1254;img.height=1254;img.loading='eager';img.decoding='async';
  img.src=name.startsWith('dorian-')?'assets__dorian__'+name.slice(7)+'-v2.webp':'assets__'+name+'-v18.webp?v='+(name==='victory'?'34':'32');resultImages[name]=img;
 }
 function warmResultImages(){for(const img of Object.values(resultImages))if(typeof img.decode==='function')img.decode().catch(()=>{})}
 warmResultImages();
 function resultIllustration(won,character){
  const dorian=character==='dorian';
  const img=resultImages[(dorian?'dorian-':'')+(won?'victory':'defeat')];
  if(dorian)img.alt=won?t('ワインを片手にプリンを味わうドリアン','Dorian enjoying pudding with a glass of wine'):t('割れたワイングラスを手に崩れたプリンを見つめるドリアン','Dorian holding a broken wine glass and looking at a ruined pudding');
  else img.alt=won?t('プリンを抱きしめて喜ぶアイリス','Iris hugging a huge pudding'):t('空の皿を抱え泣くアイリス','Iris crying over an empty plate');
  img.decoding='sync';return img
 }
 // Keep the same responsive image alive across menu/result transitions.
 let trainingStart;
 function trainingIntro(){
  const first=!save.trainingOffered;
  function remember(){if(first){save.trainingOffered=true;persist()}}
  trainingStart=btn(t('訓練を始める','Start training'),()=>{
   if(!debugReady)return;
   remember();panel.hidden=true;selectMusic(music);sfx.restore();
   onBegin({mode:'training',ids:['01','stat-power','stat-rate','stat-hp','stat-regen'],unlocked:A.ids,stage:1})
  },'paper-button primary');
  trainingStart.disabled=!debugReady;
  show(t('アイリスの戦闘訓練','Iris’s combat training'),
   text('p',t('初めてなら、まずは中庭で練習しよう！','First time? Try a short lesson in the courtyard.')),
   text('p',t('移動・自動攻撃・装備強化・右下の魔力解放を練習できます。','Practice moving, auto-attacks, upgrades and the RAMPAGE button at the bottom right.')),
   text('small',t('敗北なし。戦績や装備の解放には影響しません。','No defeat. Training does not affect your records or unlocks.')),
   trainingStart,btn(first?t('スキップ','Skip'):t('戻る','Back'),()=>{remember();home()}))
 }
 function endTraining(done){
  onRetry();selectMusic(homeMusic);
  if(!done){home();return}
  show(t('訓練クリア！','Training complete!'),text('p',t('魔力が100%になったら右下のボタンで魔力解放！','At 100% power, use the RAMPAGE button at the bottom right!')),
   btn(t('プレイ開始','Play'),chooseStage,'paper-button primary'),btn(t('ホームへ','Home'),home))
 }
 const version=135;
 let welcoming=true;
 const heroKey='pudding-survivor:last-hero';
 try{if(welcoming&&dorianOpen()&&localStorage.getItem(heroKey)==='dorian')hero='dorian'}catch{}
 const noticeKey='pudding-survivor:news-read';
 let readNotice=0;
 try{readNotice=Number(localStorage.getItem(noticeKey))||0}catch{}
 function updates(){
  return [
   [version,t('ホームとセーブの修正','Home and save fixes'),t('通常の冒険は途中でホームに戻っても、集めたプリンが手元に残ります。','Keep collected puddings when returning home early from a normal adventure.'),t('別の画面で設定を変えると名前が元に戻る不具合を修正。所持品の表示と戦闘レポートの版番号も修正しました。','Fixed name rollbacks when changing settings in another tab, inventory visibility and the battle report version.')],
   [132,t('ゲーム素材の整理','Asset organization'),t('画像や音源を整理しました。装備や敵の性能は変わりません。','Reorganized graphics and audio without changing equipment or enemy stats.')],
   [131,t('ユニーク装備の目印','Unique equipment badges'),t('図鑑・所持品・装備選択で、解放済みのユニーク装備に金色のUが付きます。','Unlocked unique items now carry a gold U in the codex, inventory and equipment selection.')],
   [130,t('実績の鍵','Awards icon'),t('ロック中の鍵を見やすい黄色に変更しました。','Changed the lock to yellow for better visibility.')],
   [129,t('プレイヤー名と通貨表示','Player name and currencies'),t('左上の名前をタップすると変更できます。ジェムとゴールドは現在、表示のみです。','Tap your name to edit it. Gems and gold are display only for now.')],
   [128,t('お知らせを追加','Update history'),t('ホーム右上のメガホンから、過去の更新内容を確認できます。','Open the megaphone on the home screen to review past updates.')],
   [127,t('ホーム画面をリニューアル','A new home'),t('ソファでくつろぐアイリスとドリアンに待機アニメーションを追加。','Iris and Dorian now relax on the sofa with new idle animations.'),t('右の矢印か横スワイプでキャラを切り替え、そのまま冒険に出発できます。','Tap the arrow or swipe to switch heroes before your adventure.'),t('通常プレイで集めたプリンの合計をホームに表示します。','The home screen tracks puddings collected in normal runs.')],
   [126,t('ドリアン参戦','Dorian joins the fight'),t('第1ステージをクリアすると、ドリアンと専用武器が解放されます。','Clear Stage 1 to unlock Dorian and his signature weapon.')],
   [80,t('バランス調整｜プリン','Balance · Puddings'),t('敵が落とすプリンから獲得できる経験値を調整しました。','Adjusted the XP earned from puddings dropped by enemies.')],
   [75,t('バランス調整｜第2ステージ','Balance · Stage 2'),t('グレイブドラゴンのブレスが追いかけてくる速度を下げました。','Slowed the tracking speed of the Grave Dragon’s breath.'),t('次のエリアへ移動すると、HPが全回復するようになりました。','Moving to the next area now fully restores HP.')],
   [74,t('バランス調整｜武器と敵','Balance · Weapons and enemies'),t('帰還の魔刃と旋回の魔珠の威力を下げました。','Reduced the damage of the returning blade and orbiting orbs.'),t('通常の敵とボスのHP・攻撃力を引き上げました。','Increased HP and attack power for enemies and bosses.'),t('ステージごとにレベルアップに必要な経験値を調整しました。','Adjusted the XP required to level up in each stage.')]
  ]
 }
 function addNotices(room,action){
  const list=updates(),latest=list[0][0],name=t('お知らせ','News');
  const trigger=action('news',name,open);
  trigger.append(text('span',name,'room-caption'));
  trigger.setAttribute('aria-haspopup','dialog');
  const badge=text('span','!','news-badge');
  if(readNotice<latest){trigger.append(badge);trigger.setAttribute('aria-label',name+t('（未読）',' (unread)'))}
  room.append(trigger);
  function open(){
   const box=document.createElement('dialog'),heading=text('header'),feed=text('div','','news-feed');
   box.className='news-window';box.setAttribute('aria-label',name);
   const close=btn('×',()=>box.close(),'news-close');close.setAttribute('aria-label',t('閉じる','Close'));
   heading.append(text('strong',name),close);feed.tabIndex=0;
   for(const [version,title,...items] of list){
    const entry=text('article'),head=text('h3'),rows=text('ul');
    head.append(text('span','Ver. '+version),title);
    for(const line of items)rows.append(text('li',line));
    entry.append(head,rows);feed.append(entry)
   }
   box.append(heading,feed);room.append(box);
   box.onclose=()=>{box.remove();trigger.focus()};
   box.showModal();badge.remove();trigger.setAttribute('aria-label',name);
   readNotice=latest;try{localStorage.setItem(noticeKey,String(latest))}catch{}
  }
 }
 function onboarding(){
  if(!save.language){show('Language / 言語',btn('日本語',()=>{setLanguage('ja');home()}),btn('English',()=>{setLanguage('en');home()}));return true}
  localize();
  if(!save.trainingOffered&&!save.runs&&!save.ultimateTutorialDone&&!save.guideMask){trainingIntro();return true}
  return false
 }
 function home(){
  if(!welcoming){
   selectMusic(homeMusic);
   
   if(onboarding())return
  }
  const room=text('div','','lounge'),stage=text('div','','room-scene'),avatar=text('div','','room-face');
  const roster=characterRoster.filter(c=>c.playable&&(c.id!=='dorian'||dorianOpen()));
  const art={iris:'Iris_home_Blender_v3',dorian:'Dorian_home_Blender_v5'};
  let current,swapping=false,start;
  function paint(dir=0){
   const entry=roster.find(c=>c.id===hero)||roster[0];
   hero=entry.id;avatar.replaceChildren(...avatar.querySelectorAll('.ivory-frame'),entry.art());avatar.title=entry.title();
   const film=document.createElement('video'),path='assets__lounge__'+art[hero];
   film.muted=film.defaultMuted=film.loop=film.playsInline=film.autoplay=true;
   film.poster=path+'.webp';film.src=path+'.mp4';film.setAttribute('aria-label',entry.title());
   const last=current;current=film;stage.append(film);film.play().catch(()=>{});
   if(last){
    last.pause();swapping=true;
    const end=()=>{last.remove();swapping=false};
    if(!film.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)end();
    else{
     const opts={duration:340,easing:'cubic-bezier(.22,.7,.25,1)'};
     last.animate([{transform:'translateX(0)'},{transform:'translateX('+(-dir*100)+'%)'}],opts);
     film.animate([{transform:'translateX('+(dir*100)+'%)'},{transform:'translateX(0)'}],opts).finished.then(end,end);
    }
   }
  }
  function cycle(dir){
   if(swapping||roster.length<2)return;
   hero=roster[(roster.findIndex(c=>c.id===hero)+dir+roster.length)%roster.length].id;
   try{localStorage.setItem(heroKey,hero)}catch{}
   sound('select');paint(dir)
  }
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY]};
  stage.onpointercancel=()=>start=null;
  stage.onpointerup=e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))cycle(dx<0?1:-1);else current.play().catch(()=>{})};
  function decorate(room){
   let seq=0;
   for(const node of room.querySelectorAll('.room-btn,.room-player,.room-face,.room-count')){
    const face=node.matches('.room-face'),red=node.matches('.quest'),wide=node.matches('.room-player'),coin=node.matches('.room-count'),nav=node.closest('nav'),locked=node.matches('.medal');
    const w=wide?560:coin?202:120,h=wide?100:coin?82:nav?140:node.matches('.news')?136:120,x=w/2,y=h/2;
    const uid='ivory'+seq++,url=id=>'url(#'+uid+id+')';
    const gradient=(id,colors)=>'<linearGradient id="'+uid+id+'" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>';
    const base=red?['ff7772','a80824','850c1d','600316','ba1529']:locked?['f6edde','dfd5c4','c6b9ad','a49590']:['ffffff','fff5de','f5e7d0','e6cfb5','fff0d0'];
    let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true" class="ivory-frame"><defs>'+gradient('g',['fffac2','ffb739','fff6ab','bf6616','ffdb67','9c5017','ffef92'])+gradient('b',base)+'</defs>';
    function plate(i,fill,line,sw){
     const c=coin?16:wide?12:red?20:13,shape=face?'<circle cx="60" cy="60" r="'+(60-i)+'"':'<path d="M'+(i+c)+' '+i+' H'+(w-i-c)+' Q'+(w-i-c*.7)+' '+(i+c*.7)+' '+(w-i)+' '+(i+c)+' V'+(h-i-c)+' Q'+(w-i-c*.7)+' '+(h-i-c*.7)+' '+(w-i-c)+' '+(h-i)+' H'+(i+c)+' Q'+(i+c*.7)+' '+(h-i-c*.7)+' '+i+' '+(h-i-c)+' V'+(i+c)+' Q'+(i+c*.7)+' '+(i+c*.7)+' '+(i+c)+' '+i+'Z"';
     svg+=shape+' stroke-linejoin="round" fill="'+fill+'" stroke="'+line+'" stroke-width="'+sw+'"/>';
    }
    plate(4,url('g'),'#361521',4);plate(6,'none','#fff3a5',1.6);plate(10,url('b'),'#683018',2.6);plate(13,'none',red?'#ec4443':'#fff9ed',2);
    function jewel(a,b,k){
     svg+='<g transform="translate('+a+' '+b+') scale('+k+')"><path d="M0 -13L13 0L0 13L-13 0Z" fill="'+url('g')+'" stroke="#491a12" stroke-width="1.7"/><path d="M0 -7L6 0L0 7L-6 0Z" fill="#c30325" stroke="#721018" stroke-width="1.6"/><path d="M0 -6L-5 0L0 -1L4 0Z" fill="#ff6464"/><circle cx="-1.5" cy="-2" r="1.3" fill="white"/></g>'
    }
    if(!coin&&!face)for(const [a,b,u,v] of [[0,0,1,1],[w,0,-1,1],[0,h,1,-1],[w,h,-1,-1]]){
     svg+='<path transform="translate('+a+' '+b+') scale('+u+' '+v+')" d="M5 22L6 6L22 5L15 10L11 11Z" fill="'+url('g')+'" stroke="#864013" stroke-width="1.2"/>'
    }
    if(!coin)jewel(x,6,red?1.32:wide?1.4:face?1:.74);
    if(!wide&&!coin)jewel(x,h-6,red?1:.69);
    if(red||face||node.matches('.news')){jewel(6,y,.77);jewel(w-6,y,.77)}
    if(coin&&node.previousElementSibling)jewel(0,y,1.08);
    node.insertAdjacentHTML('afterbegin',svg+'</svg>');
   }
  }
  function iconArt(id){
   const el=text('span','','room-icon');
   el.setAttribute('aria-hidden','true');
   if(id==='menu'||id==='arrow'){
    const d=id==='menu'?'M12 16H52M12 32H52M12 48H52':'M21 9L45 32L21 55';
    el.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'" stroke="#37110c" stroke-width="7"/><path d="'+d+'" stroke="#74371e" stroke-width="3"/></svg>'
   }else el.classList.add('room-sprite','i-'+id);
   return el
  }
  function action(id,name,fn){
   const b=btn('',fn,'room-btn '+id);b.setAttribute('aria-label',name);b.append(iconArt(id));return b
  }
  room.append(stage);
  show('',room);body.firstElementChild.remove();panel.dataset.stage='lounge';paint();
  if(welcoming){
   stage.inert=true;
   const gate=btn('',()=>{
    if(!welcoming)return;
    welcoming=false;selectMusic(homeMusic);current.play().catch(()=>{});
    gate.disabled=true;
    if(onboarding())return;
    stage.inert=false;controls();room.classList.add('arrive');
    setTimeout(()=>{gate.remove();room.classList.remove('arrive')},510)
   },'start-gate');
   gate.setAttribute('aria-label','TAP TO START');
   const logo=text('span','Pudding','start-logo');
   logo.append(text('span','SURVIVOR'));
   gate.append(logo,text('span','TAP TO START','start-call'),text('span','v'+version,'start-version'));
   room.append(gate)
  }else controls();
  function controls(){
  const bar=profileBar(room,avatar,action,iconArt);
  const nav=text('nav','','room-nav');
  for(const [key,name,fn] of [['book',t('図鑑','Codex'),book],['quest',t('冒険','Adventure'),()=>{mode='normal';chooseStage()}],['bag',t('所持品','Inventory'),inventory],['medal',t('実績','Awards'),null]]){
   const b=action(key,name,fn);b.append(text('span',name));b.disabled=!fn;nav.append(b)
  }
  room.append(bar,nav);
  addNotices(room,action);
  if(roster.length>1)room.append(action('arrow',t('キャラ切替','Switch hero'),()=>cycle(1)));
  decorate(room);
  refreshName=bar.refreshName;
  }
 }
 function profileBar(room,avatar,action,iconArt){
  if(!save.playerNumber){save.playerNumber=100000+Math.floor(Math.random()*900000);persist()}
  const fallback=()=>t('プレイヤー','Player')+save.playerNumber;
  const bar=text('div','','room-bar'),profile=text('div','','room-profile'),wallet=text('div','','room-wallet');
  const nameButton=btn('',editName,'room-player');
  function displayName(){
   const value=save.playerName||fallback();
   nameButton.replaceChildren(...nameButton.querySelectorAll('.ivory-frame'),text('b',value),text('span',''));
   nameButton.setAttribute('aria-label',t('名前変更','Edit name')+' · '+value)
  }
  function editName(){
   const box=document.createElement('dialog'),form=document.createElement('form'),input=document.createElement('input');
   box.className='news-window edit-player';
   const title=t('プレイヤー名','Player name');
   box.setAttribute('aria-label',title);
   input.setAttribute('aria-label',title);input.autocomplete='off';input.placeholder=fallback();input.value=save.playerName;
   const hint=text('small',t('12文字まで。空欄で保存すると初期名に戻ります。','Up to 12 characters. Save a blank name to reset it.'));
   const cancel=btn(t('キャンセル','Cancel'),()=>box.close()),submit=btn(t('保存','Save'),null,'paper-button primary');
   submit.type='submit';
   function check(){
    const v=input.value.trim();
    submit.disabled=Array.from(v).length>12||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
    input.setAttribute('aria-invalid',String(submit.disabled))
   }
   input.oninput=check;
   input.onkeydown=e=>e.stopPropagation();
   form.onsubmit=e=>{
    e.preventDefault();check();if(submit.disabled)return;
    save.playerName=input.value.trim();dirtyName=true;persist();displayName();box.close()
   };
   const row=text('div','','profile-actions');row.append(cancel,submit);
   form.append(input,hint,row);box.append(text('header',title),form);
   box.onclose=()=>{box.remove();nameButton.focus()};
   room.append(box);box.showModal();input.focus();input.select()
  }
  bar.refreshName=displayName;displayName();
  for(const [id,label,amount] of [['pudding',t('プリン','Puddings'),save.puddingCount],['gem',t('ジェム','Gems'),save.gems],['gold',t('ゴールド','Gold'),save.gold]]){
   const counter=text('div','','room-count'),full=amount.toLocaleString();
   counter.title=label+' '+full;counter.setAttribute('aria-label',counter.title);
   const value=full.length>7?new Intl.NumberFormat(t('ja','en'),{notation:'compact',maximumSignificantDigits:3}).format(amount):full;
   if(value.length>4)counter.classList.add('long');
   if(value.length>6)counter.classList.add('longer');
   counter.append(iconArt(id),text('span',value));wallet.append(counter)
  }
  profile.append(nameButton,wallet);
  const menu=action('menu',t('メニュー','Menu'),settings);
  menu.append(text('span',t('メニュー','Menu'),'room-caption'));
  bar.append(avatar,profile,menu);
  return bar
 }
 function inventory(){
  const nodes=[],detail=text('div','','gear-detail-host');
  for(const group of A.categories){
   const grid=text('div','','gear-picker-grid');
   for(const id of group.ids.filter(gearOpen)){
    const item=A.catalog.equipment.get(id);
    grid.append(gearTile(item,()=>{detail.replaceChildren(gearDetail(item,true));detail.scrollIntoView({block:'nearest'})}))
   }
   nodes.push(grid)
  }
  show(t('所持品','Inventory'),...nodes,detail,btn(t('戻る','Back'),home))
 }
 function fanSupport(){
  const support=text('aside','','fan-support');support.append(text('strong','Support Iris Fan Club!'));
  const link=text('a','','fan-youtube');link.href='https://www.youtube.com/@irisfanclub';link.target='_blank';link.rel='noopener noreferrer';link.append(text('span','▶','youtube-mark'),text('span','Iris Fan Club'));support.append(link);
  const codeRow=text('div','','fan-code');const copy=btn(t('コピー','Copy'),async()=>{try{await navigator.clipboard.writeText('IRISFC777');copy.textContent=t('コピー済み！','Copied!');setTimeout(()=>{if(copy.isConnected)copy.textContent=t('コピー','Copy')},1400)}catch{copy.textContent=t('コピーできません','Copy failed')}},'paper-button copy-code');copy.setAttribute('aria-live','polite');codeRow.append(text('span','Creator Code: IRISFC777'),copy);support.append(codeRow,text('small',t('Hero Wars: Alliance 公式Webショップ用のコードです。このゲーム内では使用できません。','For the Hero Wars: Alliance official web shop, not for use in this game.')));
  return support
 }
 const characterRoster=[{id:'iris',playable:true,art:iris,title:()=>t('アイリス','Iris'),detail:()=>t('強大な魔力を持つ魔法使い。その力の大半をプリンのために使っている。','A mage of immense power. She uses most of it for pudding.')},{id:'dorian',playable:true,art:()=>{const img=document.createElement('img');img.src='assets__dorian-portrait.png';img.alt=t('ドリアン','Dorian');img.width=256;img.height=256;return img},title:()=>t('ドリアン','Dorian'),detail:()=>t('『Vampire Survivors』と間違えて参戦したようです。','Looks like he joined the wrong game. He thought this was Vampire Survivors.')}];
 let selectedStage=1;
 function stageTitle(n){return t('第'+n+'ステージ','Stage '+n)}
 function chooseStage(){
  const list=text('div','','paper-grid stage-pick-grid');
  const entries=[
   {n:1,ja:'中庭・大悪魔',en:'Courtyard · Archdemon',art:'assets__courtyard-preview.webp'},
   {n:2,ja:'墓場 · 地下納骨堂 · 骨竜',en:'Graveyard · Catacombs · Grave Dragon',art:'assets__catacomb-approved-preview.webp'},
   {n:3,ja:'',en:'',art:null}
  ];
  for(const e of entries){
   const available=stageOpen(e.n),b=btn('',()=>{if(!stageOpen(e.n))return;selectedStage=e.n;onPreviewStage(e.n);selected=[];selectStage(0,hero==='dorian'?'blood':null)},'paper-card stage-pick-card'+(available?'':' locked'));
   b.disabled=!available;b.dataset.stageChoice=String(e.n);
   if(e.art){const img=document.createElement('img');img.src=e.art;img.alt='';img.className='stage-pick-art';b.append(img)}
   b.append(text('strong',stageTitle(e.n)));
   if(e.ja)b.append(text('small',t(e.ja,e.en)));
   b.append(text('span',e.n===3?'COMING SOON':available?t('選択可能','Available'):t('第1ステージクリアで解放','Clear Stage 1 to unlock'),'stage-pick-state'));
   list.append(b);
  }
  show(t('ステージ選択','Select stage'),list,btn(t('戻る','Back'),home));panel.dataset.stage='stage-select';
 }
 function drainProgress(){
  const value=Math.floor(save.dorianDrain||0);
  const box=text('div','','drain-progress');
  box.append(text('small',t('点滴の解放まで　累計吸血 ','Unlock IV · HP drained ')+value.toLocaleString('en-US')+' / 5,000 HP'));
  const bar=text('progress');bar.max=P.drainTarget;bar.value=value;bar.setAttribute('aria-label',t('累計吸血量','HP drained'));box.append(bar);return box
 }

 let selected=[];
 const stageNames=[['メイン武器','Main weapon'],['攻撃補助','Attack support'],['生存能力','Survival']];
 const stageDescriptions=[['アイコンで詳細を開き、装備ボタンで決定','Tap an icon, then Equip this item'],['2種類を選択','Choose two items'],['2種類を選択','Choose two items']];
 const groupIds=k=>A.categories[k].ids.filter(id=>A.allows(hero,id)),groupSelected=k=>selected.filter(id=>groupIds(k).includes(id)),required=k=>k===0?1:2;
 function steps(current){const el=text('div','','step-track');for(let k=0;k<3;k++){const group=groupSelected(k),skip=k===1&&selected.some(id=>id==='31'||id==='33'||id==='34'),cell=text('div',t(...stageNames[k]),'step step-'+k+(k===current?' current':'')+(group.length===required(k)||skip?' done':''));cell.append(text('small',skip?t('使用不可','Not allowed'):group.length+'/'+required(k)));el.append(cell)}return el}
 const secret=i=>i.id!=='iv'&&i.unique&&!gearOpen(i.id);
 const mysteryName=()=>t('？？？','???');
 function mysteryIcon(){const el=text('span','?','gear-art mystery-icon');el.setAttribute('aria-hidden','true');return el}
 function uniqueCount(){
  const items=A.ids.filter(id=>A.catalog.equipment.get(id).unique);
  const count=items.filter(id=>P.coreAvailable(save,id)).length;
  return text('span',t('ユニーク収集数','Uniques collected')+'  '+count+' / '+items.length,'unique-count')
 }
 function tip(bit,ja,en){
  if(mode!=='normal'||(save.guideMask&bit))return [];
  save.guideMask|=bit;persist();
  const note=btn('',()=>note.remove(),'first-tip');
  note.append(text('span',t(ja,en)),text('span','×','tip-close'));
  return [note]
 }
 function levelTip(){
  return tip(4,'装備を1つ選んで強化しよう。最大Lv5まで成長するよ！','Choose one item to upgrade. Each item can reach Lv. 5.')
 }
 function battleTip(ids=[]){
  const move=ids.includes('34'),counter=ids.includes('33');
  const ja=move?'移動して炎を残そう！':counter?'ダメージを受けると爆発で反撃！':'敵を避けよう！ 攻撃は自動だよ。';
  const en=move?'Move to leave a trail of fire.':counter?'Taking damage triggers an explosion.':'Dodge enemies. You attack automatically.';
  const [note]=tip(2,ja+' プリンを集めてレベルアップ！',en+' Collect puddings to level up.');
  if(note){note.classList.add('battle-tip');document.body.append(note);setTimeout(()=>note.remove(),3000)}
 }
 function equipmentIcon(item,locked=false){
  const art=icon(item);
  if(!item.unique||locked||!gearOpen(item.id))return art;
  const wrap=text('span','','unique-emblem'),badge=text('span','U','unique-letter');
  badge.setAttribute('aria-label',t('ユニーク','Unique'));
  badge.title=t('ユニーク','Unique');
  wrap.append(art,badge);
  return wrap
 }
 function gearTile(i,onClick,chosen=false,locked=false){const b=btn('',onClick,'paper-card gear-tile category-'+i.type+(chosen?' selected':'')+(locked?' gear-locked':'')+(i.unique?' unique-gear':''));b.append(secret(i)?mysteryIcon():equipmentIcon(i,locked),text('strong',secret(i)?mysteryName():label(i)));if(chosen)b.append(text('span',t('装備中','Equipped'),'tile-lock'));if(locked)b.append(text('span',t('未解放','Locked'),'tile-lock'));b.setAttribute('aria-pressed',String(chosen));return b}
 function gearDetail(i,inBook=false){const d=text('div','','gear-detail');if(!i){d.append(text('p',t('装備アイコンを選択してください','Select an equipment icon.')));return d}
  if(secret(i)){
   const title=text('div','','gear-detail-title');title.append(mysteryIcon(),text('strong',mysteryName()));
   d.append(title,text('small',t('解放条件：','Unlock: ')+t(i.unlockJa,i.unlockEn),'gear-unlock'));return d
  }
  const title=text('div','','gear-detail-title');title.append(equipmentIcon(i),text('strong',label(i)));const [effect,cost]=brief(i);
  d.append(title,text('p',effect));
  if(cost)d.append(text('small',cost,'cost'));
  showUltimate(d,i,inBook);
  if(i.id==='iv'||i.id==='blood'){
   d.append(text('small',t('ドリアン専用','Dorian only'),'gear-unlock'));
   if(!gearOpen(i.id)){
    d.append(text('small',i.id==='blood'?t('第1ステージクリアでドリアンと同時に解放','Clear Stage 1 to unlock with Dorian'):t('ドリアンの吸血で累計5,000 HP回復。満タン時の余剰や装備による回復は対象外。','Restore 5,000 HP with Dorian’s life steal. Excess healing and equipment healing do not count.'),'gear-unlock'));
    if(i.id==='iv')d.append(drainProgress())
   }
  }
  if(i.flavorJa)d.append(text('small',t(i.flavorJa,i.flavorEn),'gear-flavor'));
  if(i.unlockJa&&!gearOpen(i.id))d.append(text('small',t('解放条件　','Unlock · ')+t(i.unlockJa,i.unlockEn),'gear-unlock'));
  return d
 }
 function selectStage(k,focusId=null){
  if(k===1&&selected.some(id=>id==='31'||id==='33'||id==='34'))k=2;
  const a=text('div','','gear-picker-grid'),d=text('div','','gear-detail-host'),controls=text('div','','gear-picker-controls');
  const next=btn(t('次へ','Next'),()=>{if(groupSelected(k).length!==required(k))return;if(k===0)selectStage(selected.some(id=>id==='31'||id==='33'||id==='34')?2:1);else if(k===1)selectStage(2);else confirmLoadout()},'paper-button primary');
  const available=id=>unlocks().includes(id)&&A.valid([...selected.filter(x=>k===0?!groupIds(0).includes(x)&&!groupIds(1).includes(x):!groupIds(k).includes(x)),id]);
  let focus=focusId;
  function redraw(){
   const group=groupSelected(k);a.replaceChildren();
   for(const id of groupIds(k)){const i=A.catalog.equipment.get(id),b=gearTile(i,()=>{focus=id;redraw()},group.includes(id),!unlocks().includes(id));b.classList.toggle('focused',focus===id);a.append(b)}
   const i=A.catalog.equipment.get(focus),detail=gearDetail(i);d.replaceChildren(detail);
   if(i){const chosen=group.includes(i.id),allowed=available(i.id),canAdd=allowed&&(k===0||group.length<required(k));
    const equip=btn(chosen?t('この装備を外す','Unequip'):t('これを装備する','Equip this item'),()=>{if(chosen)selected=selected.filter(id=>id!==i.id);else if(canAdd){if(k===0){selected=selected.filter(x=>!groupIds(0).includes(x));selected.unshift(i.id);selected=selected.filter(x=>!groupIds(1).includes(x)||A.valid([i.id,x]))}else selected.push(i.id)}redraw()});
    equip.disabled=!chosen&&!canAdd;if(chosen||canAdd)detail.insertBefore(equip,detail.children[1]);
    if(!allowed&&!chosen)detail.append(text('small',unlocks().includes(i.id)?t('この武器には非対応','Not compatible with this weapon'):t('未解放の装備','Locked equipment'),'gear-note'));
    if(!chosen&&allowed&&k>0&&group.length===required(k))detail.append(text('small',t('別の装備を外してから選択','Remove another item first'),'gear-note'));
   }
   next.disabled=group.length!==required(k);controls.replaceChildren(steps(k),uniqueCount(),text('p',t(...stageDescriptions[k]),'stage-help'))
  }
  redraw();show(t(stageNames[k][0]+'を選択','Choose '+stageNames[k][1].toLowerCase()),...(k===0?tip(1,'武器1つ、攻撃補助2つ、生存能力2つを選ぼう。戦闘中に強化できるよ。攻撃補助が使えない武器は生存能力の選択に進むよ。','Pick 1 weapon, 2 attack supports and 2 survival items. Upgrade them during battle. Weapons without support slots skip straight to survival items.'):[]),controls,a,d,next,btn(t('戻る','Back'),()=>{if(k===0)chooseStage();else selectStage(k===2&&selected.some(id=>id==='31'||id==='33'||id==='34')?0:k-1)}));panel.dataset.stage=A.categories[k].type;body.classList.add('stage-screen')
 }
 function confirmLoadout(){
  const a=text('div','','gear-picker-grid'),d=text('div','','gear-detail-host'),focus=id=>d.replaceChildren(gearDetail(A.catalog.equipment.get(id)));for(const id of selected){const i=A.catalog.equipment.get(id);a.append(gearTile(i,()=>focus(id),true))}
  focus(selected[0]);const button=btn(debugReady?t('戦闘開始','Start battle'):t('読み込み中…','Loading…'),()=>start(selected),'paper-button primary');button.disabled=!debugReady||!A.completeLoadout(selected);
  show(t('装備選択完了','Loadout ready'),text('p',stageTitle(selectedStage),'stage-help'),steps(-1),a,d,button,btn(t('戻る','Back'),()=>selectStage(2)));normalStartButton=button;panel.dataset.stage='ready';body.classList.add('stage-screen')
 }
 async function start(ids){
  if(!debugReady||(hero==='dorian'&&!dorianOpen())||!stageOpen(selectedStage)||!A.completeLoadout(ids)||ids.some(id=>!unlocks().includes(id))||!normalStartButton||normalStartButton.disabled)return;
  const stage=selectedStage,button=normalStartButton,loadout=[...ids];button.disabled=true;button.textContent=t('読み込み中…','Loading…');
  try{await onPrepare(stage,loadout)}catch{if(normalStartButton===button){button.disabled=false;button.textContent=t('読み込み失敗・再試行','Load failed · Retry')}return}
  if(normalStartButton!==button)return;warmResultImages();panel.hidden=true;selectMusic(music);sfx.restore();onBegin({mode,hero,ids:loadout,unlocked:unlocks(),stage});
 }
 function book(){const nodes=[uniqueCount()],d=text('div','','gear-detail-host');d.append(gearDetail(null));for(let k=0;k<3;k++){nodes.push(text('h2',t(...stageNames[k])));const a=text('div','','gear-picker-grid');for(const id of A.categories[k].ids){const i=A.catalog.equipment.get(id);a.append(gearTile(i,()=>{d.replaceChildren(gearDetail(i,true));d.scrollIntoView({block:'nearest',behavior:'smooth'})},false,!gearOpen(id)))}nodes.push(a)}nodes.push(d,btn(t('戻る','Back'),home));show(t('装備図鑑','Spellbook')+' · '+A.ids.length,...nodes)}
 function volumeFields(){const fields=[];for(const k of ['bgm','sfx']){let l=text('label',k==='bgm'?'BGM':t('効果音','Sound effects'),'volume-label');let input=document.createElement('input');input.type='range';input.min=0;input.max=100;input.value=Math.round((save[k]??.6)*100);input.oninput=()=>{save[k]=+input.value/100;if(k==='bgm')setMusicVolume(save[k]);else sfx.setVolume();persist()};l.append(input);fields.push(l)}return fields}
 function saveMenu(){
  const info=text('p',t('進行はこのブラウザに保存されます。引き継ぎ先で同じファイルを復元してください。戦闘途中の状態は含みません。','Progress is stored in this browser. Restore the file on another device to transfer it. Active runs are not included.'));
  const status=text('p','','save-status');status.setAttribute('role','status');
  const actions=text('div','','save-actions');
  const download=btn(t('バックアップを作成','Create backup'),async()=>{
   try{
    const json=await P.backup(save);
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');
    a.href=url;a.download='Pudding-Survivor-'+Date.now()+'.json';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent=t('端末にJSONファイルが保存されたことを確認してください。','Check that the JSON file was saved on your device.')
   }catch{status.textContent=t('バックアップを作成できませんでした。','Could not create a backup.')}
  });
  const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
  const choose=btn(t('ファイルから復元','Restore from file'),()=>file.click());
  file.onchange=async()=>{
   const f=file.files?.[0];file.value='';if(!f)return;
   choose.disabled=true;status.textContent='';actions.replaceChildren();
   try{
    if(f.size>65536)throw Error('size');
    const data=await P.restore(await f.text());
    if(!actions.isConnected)return;
    const merged=P.merge(save,data);
    const acquired=merged.coreUnlocks.filter(id=>!save.coreUnlocks.includes(id)).map(id=>secret(A.catalog.equipment.get(id))?mysteryName():label(A.catalog.equipment.get(id)));
    status.textContent=t('現在の解放内容を残し、言語・音量はファイルの設定にします。追加解放：','Keep current unlocks and use the file’s language and sound settings. New unlocks: ')+(acquired.join(' / ')||t('なし','None'))+
     t('。プレイ回数 ',' · Runs ')+merged.runs+t('、ステージ2 ',' · Stage 2 ')+(merged.stage1Cleared?t('解放済み','unlocked'):t('未解放','locked'))+
     (damaged?t('。読み込めなかった端末データを置き換えます。',' This replaces unreadable local data.'):'');
    const apply=btn(t('復元を確定','Confirm restore'),()=>{
     try{save=P.store(localStorage,P.merge(save,data),damaged);dirtyName=false}
     catch{warn();status.textContent=t('復元できません。ファイルを保管してください。','Restore failed. Keep your file.');return}
     damaged=false;warning?.remove();warning=null;actions.replaceChildren();
     localize();setMusicVolume(save.bgm);sfx.setVolume();
     show(t('復元完了','Backup restored'),btn(t('ホームへ','Home'),home))
    },'paper-button primary');
    actions.append(apply,btn(t('キャンセル','Cancel'),()=>{actions.replaceChildren();status.textContent=''}))
   }catch{status.textContent=t('ファイルが破損しているか、対応していません。進行は変更されていません。','Invalid or unsupported backup. Progress has not changed.')}
   finally{choose.disabled=false}
  };
  show(t('セーブデータ','Save data'),info,download,choose,file,status,actions,btn(t('戻る','Back'),settings))
 }
 const prizes=[];
 function rollUnique(enemy){
  if(mode!=='normal')return;
  const id=P.drawUnique(save,enemy,mode);if(!id)return;
  pendingUnlocks.push(id);
  prizes.push({id,saved:persist()});
  if(prizes.length===1)openPrize()
 }
 function openPrize(){
  const {id,saved}=prizes[0],item=A.catalog.equipment.get(id);
  const dialog=text('dialog','','gold-drop'),stage=text('div','','prize-stage');
  dialog.setAttribute('aria-label',t('ユニーク装備獲得','Unique equipment unlocked'));
  dialog.oncancel=e=>e.preventDefault();
  const box=text('div','','prize-box');box.setAttribute('aria-hidden','true');
  box.append(text('span','','prize-lid'),text('span','♦','prize-lock'));
  const shine=text('div','','prize-rays'),flash=text('div','','prize-flash');
  const info=text('div','','prize-info');
  const done=btn(t('続ける','Continue'),()=>{
   if(done.disabled||!dialog.isConnected)return;
   dialog.close?.();dialog.remove();prizes.shift();
   if(prizes.length)openPrize()
  },'prize-ok');
  done.disabled=true;
  info.append(text('strong',label(item)),text('p',t(item.flavorJa,item.flavorEn)),
    text('small',saved?t('次のプレイから使用可能','Available next run'):t('一時獲得・未保存','Unlocked for this session · not saved')),done);
  const crest=text('div','','prize-crest');crest.append(icon(item));
  stage.append(text('div',t('ユニーク装備獲得','UNIQUE UNLOCKED'),'prize-title'),shine,box,crest,info,flash);
  dialog.append(stage);document.body.append(dialog);dialog.showModal?.();
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  sound('ready');
  setTimeout(()=>{if(dialog.isConnected)sound('equip')},reduced?0:920);
  setTimeout(()=>{if(dialog.isConnected){done.disabled=false;done.focus?.()}},reduced?250:1550)
 }
 function settings(){const fields=[btn(t('戦闘訓練','Training'),trainingIntro),...volumeFields(),fanSupport(),text('small','v'+version+t(' · 非公式ファンゲーム',' · Unofficial fan game'))];fields.unshift(btn(t('セーブデータ・引き継ぎ','Save & transfer'),saveMenu));fields.push(text('p',t('BGM：魔王魂 ひとときの休息（ホーム）／bravery heart（通常戦闘）／オリジナル（ボス戦）／RandomMind Medieval: Victory Theme・Defeat Theme（CC0）','BGM: MaouDamashii — Fantasy 10 (home) / bravery heart (battle) / original boss theme / RandomMind — Medieval: Victory Theme & Defeat Theme (CC0).')),text('p',t('2-2：Battle Theme A — cynicmusic（CC0）／配布元：https://opengameart.org/content/battle-theme-a ／ループ加工済み（0.35秒クロスフェード）','2-2: Battle Theme A — cynicmusic (CC0) / Source: https://opengameart.org/content/battle-theme-a / Loop edited (0.35 s crossfade)')),text('p',t('2-3：Goliath — Scott Buckley（CC BY 4.0）／配布元：https://www.scottbuckley.com.au/library/goliath/ ／ライセンス：https://creativecommons.org/licenses/by/4.0/ ／ループ加工済み（0.35秒クロスフェード）','2-3: Goliath — Scott Buckley (CC BY 4.0) / Source: https://www.scottbuckley.com.au/library/goliath/ / License: https://creativecommons.org/licenses/by/4.0/ / Loop edited (0.35 s crossfade)')),btn(t('効果音を試す','Preview SFX'),sound),btn(t('言語を変更','Change language'),()=>{show('Language / 言語',btn('日本語',()=>{setLanguage('ja');settings()}),btn('English',()=>{setLanguage('en');settings()}),btn(t('戻る','Back'),settings))}),btn(t('戻る','Back'),home));show(t('設定','Settings'),...tip(16,'このブラウザに自動保存されます。サイトデータを削除すると進行が失われるので、定期的にバックアップを作成してください。','Progress autosaves in this browser. Clearing site data erases your progress. Back up regularly.'),...fields)}
 function battleMenu(resume,leave){
  function menu(){show(t('一時停止','Paused'),btn(t('戦闘再開','Resume'),()=>{panel.hidden=true;resume()},'paper-button primary'),btn(t('音量設定','Audio settings'),audio),btn(t('ホームに戻る','Return home'),confirmLeave));panel.dataset.stage='pause'}
  function audio(){show(t('音量設定','Audio settings'),...volumeFields(),btn(t('効果音を試す','Preview SFX'),sound),btn(t('戻る','Back'),menu));panel.dataset.stage='pause'}
  function confirmLeave(){show(t('戦闘を終了してホームに戻りますか？','End this run and return home?'),btn(t('ホームに戻る','Return home'),leave),btn(t('キャンセル','Cancel'),menu));panel.dataset.stage='pause'}
  menu()
 }
 const upgradeNames={damage:['魔力','魔法ダメージ +20%'],rate:['速射','攻撃速度 +15%'],speed:['俊足','移動速度 +10%'],range:['長射程','射程 +15%'],pickup:['プリン磁石','回収範囲 +25%'],maxHp:['体力','最大HP +20%'],heal:['甘い回復','最大HPの30%回復']};
 function upgradeText(u){
  const n=u.nextRank;
  if(!(n>1))return [label(u),brief(u)[0]];
  const power=['威力アップ','More damage'],wide=['攻撃範囲が広がる','Wider attack'];
  const simple={
   '04':n===3?['二次爆発を追加','Adds a second explosion']:['爆発が広がる','Larger explosions'],
   '13':n===2?['2回撃つごとに追加弾','Extra shots every other attack']:['追加弾の威力アップ','Stronger extra shots'],
   '17':n===2?['雑魚が長く凍る','Regular enemies stay frozen longer']:['粉砕の範囲が広がる','Shatter hits a wider area'],
   '31':[power,['攻撃速度アップ','Faster punches'],wide,['威力アップ＋敵を押し返す','Stronger punches with knockback']][n-2],
   '32':[power,wide,['回転攻撃のヒット数が増える','Hits more often'],['回転の威力と範囲アップ','Stronger, wider spin']][n-2],
   '33':['爆発の威力と範囲アップ','Stronger, wider blasts'],
   '34':['炎が強く、広く、長く残る','Stronger, wider, longer-lasting flames'],
   'blood':power,'iv':power,
   'friends':['仲間になりやすくなり、人数と時間も増える','Recruit more often, keep more allies, and keep them longer']
  }[u.id];
  const step=simple||[u.upgrade[n-2].ja,u.upgrade[n-2].en];
  return [label(u)+' Lv'+n,t(...step)]
 }
 function discover(ids,runMode){if(runMode!=='normal')return;for(const id of ids)if(!save.discovered.includes(id))save.discovered.push(id);persist()}
 let pendingUnlocks=[];
 function recordKills(kills,runMode){if(runMode!=='normal'||kills<1000||P.coreAvailable(save,'05'))return;pendingUnlocks.push(...P.recordCoreUnlocks(save,{mode:runMode,kills}));persist()}
 const settledRuns=new WeakSet();
 function settlePuddings(g,runMode){
  if(runMode!=='normal'||settledRuns.has(g))return;
  settledRuns.add(g);
  const earned=Number.isSafeInteger(g.score)&&g.score>0?g.score:0;
  if(!persist(earned))save.puddingCount=Math.min(Number.MAX_SAFE_INTEGER,save.puddingCount+earned)
 }
 function result(g,f,runMode,seed,stage=selectedStage){pauseMusic();const ids=[...g.progress.build.selected];discover(ids,runMode);const coreUnlocked=[...pendingUnlocks,...P.recordCoreUnlocks(save,{stage,clear:!!f.clear&&f.hp>0&&!f.abandoned,mode:runMode,kills:f.stats.kills,dragonDefeated:f.dragonDefeated})];pendingUnlocks=[];const stageUnlocked=P.recordStageClear(save,{stage,clear:!!f.clear&&f.hp>0&&!f.abandoned,mode:runMode});const ivUnlocked=P.recordDrain(save,g,runMode);if(runMode!=='test'&&(g.time>=90||f.clear))save.runs++;if(runMode==='normal')settlePuddings(g,runMode);else persist();
 const seconds=Math.floor(f.clear?(g.clearTime??g.time):g.time),minutes=Math.floor(seconds/60),time=(f.clear?String(minutes).padStart(2,'0'):minutes)+':'+String(seconds%60).padStart(2,'0');
 report=['Pudding Survivor v'+version,t('結果','Result')+' · '+(f.clear?t('勝利','Victory'):f.abandoned?t('途中終了','Ended early'):t('敗北','Defeat')),stageTitle(stage),t('時間','Time')+' · '+time,'Lv. '+g.progress.level,t('プリン','Puddings')+' · '+g.score,t('撃破数','Kills')+' · '+f.stats.kills,ids.map(id=>label(A.catalog.equipment.get(id))+' Lv'+g.progress.gearRanks[id]).join(', ')].join('\n');
 const list=text('div','','result-gear');for(const id of ids){const i=A.catalog.equipment.get(id),item=text('div','','result-item category-'+i.type);item.append(icon(i),text('span',label(i)),text('small','Lv. '+g.progress.gearRanks[id]));list.append(item)}
 const stats=text('div','','result-stats');for(const [name,value] of [[f.clear?t('クリアタイム','Clear time'):t('生存時間','Time survived'),time],[t('総討伐数','Total kills'),String(f.stats.kills)],[t('最終レベル','Final level'),String(g.progress.level)]]){const cell=text('div','','result-stat');cell.append(text('small',name),text('strong',value));stats.append(cell)}
 const won=f.clear,abandoned=!won&&f.abandoned;const banner=text('div','','result-illustration');if(!abandoned){banner.append(resultIllustration(won,g.progress.hero));if(won){const confetti=text('div','','victory-confetti');confetti.setAttribute('aria-hidden','true');for(let i=0;i<12;i++)confetti.append(text('i',''));banner.append(confetti)}}
 const details=text('div','','result-details');details.append(text('p',stageTitle(stage),'stage-result-label'),stats);if(stageUnlocked)details.append(text('p',t('第2ステージ解放！','Stage 2 unlocked!'),'stage-unlock-notice'));if(stageUnlocked||ivUnlocked){
  const notice=text('div','','stage-unlock-notice dorian-unlock');
  notice.setAttribute('role','status');
  const portrait=stageUnlocked?new Image():icon(A.catalog.equipment.get('iv'));if(stageUnlocked){portrait.src='assets__dorian-portrait.png';portrait.alt=''}
  notice.append(portrait,text('strong',stageUnlocked?t('ドリアン参戦！「血の魔法弾」も解放！','Dorian and Blood Bolt unlocked!'):t('点滴解放！「献血にご協力ください。」','IV unlocked! Please Donate Blood.')));
  details.append(notice)
 }
 if(runMode==='normal'&&g.progress.hero==='dorian'&&!gearOpen('iv'))details.append(drainProgress());
 for(const id of coreUnlocked)details.append(text('p',t('装備解放！ ','Equipment unlocked! ')+label(A.catalog.equipment.get(id)),'stage-unlock-notice'));details.append(text('h2',t('獲得装備','Equipment')),list);
 const area=document.createElement('textarea');area.readOnly=true;area.value=report;area.hidden=true;const copy=btn(t('戦闘レポートをコピー','Copy battle report'),async()=>{try{await navigator.clipboard.writeText(report);copy.textContent=t('コピー済み','Copied')}catch{area.hidden=false;area.select()}},'paper-button report-copy');
 const actions=text('div','','result-actions');actions.append(btn(t('リトライ','Retry'),()=>{onRetry();selectMusic(homeMusic);selectedStage=stage;selected=[];selectStage(0)},'paper-button primary'),btn(t('ホームへ','Home'),()=>{onRetry();home()}),copy,area);const playBgm=btn(t('BGMを再生','Play BGM'),retryResultMusic,'paper-button report-copy');playBgm.hidden=true;
 if(!abandoned)actions.append(playBgm);
 if(!abandoned&&runMode==='normal')details.append(...tip(8,'敵を倒すと、まれに金の宝箱が出現！ ユニーク装備は自動で手に入るよ。','Enemies sometimes drop golden chests. The unique item inside is yours automatically!'));
 details.append(actions);
 const layout=text('div','','result-layout');if(!abandoned)layout.append(banner);layout.append(details);show(won?'VICTORY!':abandoned?t('戦闘終了','Run ended'):'GAME OVER',layout);panel.dataset.stage=won?'victory-v18':abandoned?'ended-v18':'defeat-v18';
 if(!abandoned){resultMusicButton=playBgm;selectMusic(won?victoryTrack:defeatTrack);}
 }

 const api={settlePuddings,endTraining,levelTip,battleTip,prizeActive:()=>prizes.length>0,rollUnique,spinStorm:sfx.spinStorm,home,setDebugReady:()=>{debugReady=true;if(trainingStart)trainingStart.disabled=false;if(normalStartButton){normalStartButton.disabled=false;normalStartButton.textContent=t('戦闘開始','Start battle')}},battleMenu,localize,t,brief,icon,upgradeText,discover,recordKills,resetUnlockNotices:()=>{pendingUnlocks=[]},result,sound,rampage,bossMusic,prepareBossMusic,graveMusic,startGraveIntro:age=>sfx.startGraveIntro(age),stopGraveIntro:()=>sfx.stopGraveIntro(),pause:pauseMusic,setBegin:f=>onBegin=f,setPreviewStage:f=>onPreviewStage=f,setPrepare:f=>onPrepare=f,setRetry:f=>onRetry=f,ultimateTutorialDone:()=>save.ultimateTutorialDone===true,completeUltimateTutorial:()=>{save.ultimateTutorialDone=true;persist()}};root.SurvivorAlphaUI=api;
})(globalThis);
