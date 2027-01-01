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
 function persist(){

  if(damaged){warn();return false}
  try{
   save=P.store(localStorage,save);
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
 function show(title,...nodes){normalStartButton=null;resultMusicButton=null;resultMusicStatus=null;panel.hidden=false;body.replaceChildren(text('h1',title),...nodes);body.scrollTop=0;body.classList.toggle('home',title==='Pudding Survivor');panel.dataset.stage='';body.classList.remove('stage-screen')}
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
 const homePicture=document.createElement('picture'),homePortrait=document.createElement('source'),homeArt=new Image();
 const homeLandscape='assets__home-v18.webp?v=40',homePortraitSrc='assets__home-portrait.webp?v=40',homeFallback='assets__home-forest.png?v=40';
 homePortrait.media='(orientation: portrait)';homePortrait.srcset=homePortraitSrc;homeArt.className='home-artwork';homeArt.loading='eager';homeArt.decoding='sync';homeArt.fetchPriority='high';
 let homeFallbackStep=0;
 function recoverHomeArt(){
  if(homeFallbackStep===0){homeFallbackStep=1;homePortrait.remove();homeArt.src=homeLandscape}
  else if(homeFallbackStep===1){homeFallbackStep=2;homeArt.src=homeFallback}
 }
 homeArt.addEventListener('error',recoverHomeArt);homePicture.append(homePortrait,homeArt);homeArt.src=homeLandscape;
 function warmHomeArt(){
  if(homeArt.complete&&!homeArt.naturalWidth)recoverHomeArt();
  if(typeof homeArt.decode==='function')homeArt.decode().catch(()=>{if(homeArt.complete&&!homeArt.naturalWidth)recoverHomeArt()});
 }
 warmHomeArt();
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
 function home(){selectMusic(homeMusic);if(!save.language){show('Language / 言語',btn('日本語',()=>{setLanguage('ja');home()}),btn('English',()=>{setLanguage('en');home()}));return}localize();if(!save.trainingOffered&&!save.runs&&!save.ultimateTutorialDone&&!save.guideMask){trainingIntro();return}
  const layout=text('div','','home-layout'),hero=text('div','','home-keyvisual');homeArt.alt=t('魔法を放つアイリスと空中のプリン','Iris casting magic among floating puddings');hero.append(homePicture);
  const puddings=text('div','','home-floating-puddings');puddings.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)puddings.append(text('span','','home-floating-pudding'));hero.append(puddings);
  const particles=text('div','','home-sparks');particles.setAttribute('aria-hidden','true');for(let i=0;i<7;i++)particles.append(text('i','✦'));hero.append(particles);
  const menu=text('div','','home-actions');menu.append(text('p',t('プリンを集め、魔法を組み合わせて生き残れ。','Collect pudding. Combine spells. Survive.')),btn(t('プレイ開始','Play'),()=>{mode='normal';chooseStage()},'paper-button primary home-play'),btn(t('装備図鑑','Spellbook'),book),btn(t('設定','Settings'),settings));menu.insertBefore(btn(t('戦闘訓練','Training'),trainingIntro,'paper-button train-link'),menu.children[2]);layout.append(hero,menu);
  const support=text('aside','','fan-support');support.append(text('strong','Support Iris Fan Club!'));
  const link=text('a','','fan-youtube');link.href='https://www.youtube.com/@irisfanclub';link.target='_blank';link.rel='noopener noreferrer';link.append(text('span','▶','youtube-mark'),text('span','Iris Fan Club'));support.append(link);
  const codeRow=text('div','','fan-code');const copy=btn(t('コピー','Copy'),async()=>{try{await navigator.clipboard.writeText('IRISFC777');copy.textContent=t('コピー済み！','Copied!');setTimeout(()=>{if(copy.isConnected)copy.textContent=t('コピー','Copy')},1400)}catch{copy.textContent=t('コピーできません','Copy failed')}},'paper-button copy-code');copy.setAttribute('aria-live','polite');codeRow.append(text('span','Creator Code: IRISFC777'),copy);support.append(codeRow,text('small',t('Hero Wars: Alliance 公式Webショップ用のコードです。このゲーム内では使用できません。','For the Hero Wars: Alliance official web shop, not for use in this game.')));
  show('Pudding Survivor',layout,support,text('small',t('v126 · 非公式ファンゲーム','v126 · Unofficial fan game'),'home-version'));body.firstElementChild.replaceChildren(text('span','Iris: ','title-iris'),text('span','Pudding Survivor','title-pudding'));panel.dataset.stage='home-v18';warmHomeArt();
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
   const available=stageOpen(e.n),b=btn('',()=>{if(!stageOpen(e.n))return;selectedStage=e.n;onPreviewStage(e.n);selected=[];character()},'paper-card stage-pick-card'+(available?'':' locked'));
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
 function character(){
  const a=text('div','','character-roster');
  for(const entry of characterRoster){
   const dorian=entry.id==='dorian',available=entry.playable&&(!dorian||dorianOpen());
   const i=text('article','','char-card roster-card'+(available?' available':' unavailable'));
   const frame=text('div','','roster-art');frame.append(entry.art());
   i.append(frame,text('strong',entry.title()+(dorian?t('｜吸血鬼',' · Vampire'):'')),text('small',entry.detail()));
   if(dorian){
    const info=text('div','','dorian-info');
    info.append(text('small',t('吸血　与ダメージの0.5%を回復','Life steal · Heal 0.5% of damage dealt')),
     text('small',t('ULT　巨大コウモリに変身。10秒間、火力が約1.5倍。','ULT · Giant bat for 10s, about 1.5× damage per second.')));
    i.append(info);
    if(available&&!gearOpen('iv'))i.append(drainProgress())
   }
   if(available)i.append(btn(t('初期装備を選ぶ','Choose equipment'),()=>{sound('select');hero=entry.id;selected=[];selectStage(0,dorian?'blood':null)},'paper-button primary roster-action'));
   else{
    const lock=text('span','','roster-lock');lock.setAttribute('aria-hidden','true');
    const disabled=btn(t('第1ステージクリアで解放','Clear Stage 1 to unlock'),null,'paper-button roster-action');disabled.disabled=true;
    i.append(lock,disabled)
   }
   a.append(i)
  }
  show(t('キャラクター選択','Select character'),a,btn(t('戻る','Back'),chooseStage))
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
 function gearTile(i,onClick,chosen=false,locked=false){const b=btn('',onClick,'paper-card gear-tile category-'+i.type+(chosen?' selected':'')+(locked?' gear-locked':'')+(i.unique?' unique-gear':''));b.append(secret(i)?mysteryIcon():icon(i),text('strong',secret(i)?mysteryName():label(i)));if(chosen)b.append(text('span',t('装備中','Equipped'),'tile-lock'));if(locked)b.append(text('span',t('未解放','Locked'),'tile-lock'));b.setAttribute('aria-pressed',String(chosen));return b}
 function gearDetail(i,inBook=false){const d=text('div','','gear-detail');if(!i){d.append(text('p',t('装備アイコンを選択してください','Select an equipment icon.')));return d}
  if(secret(i)){
   const title=text('div','','gear-detail-title');title.append(mysteryIcon(),text('strong',mysteryName()));
   d.append(title,text('small',t('解放条件：','Unlock: ')+t(i.unlockJa,i.unlockEn),'gear-unlock'));return d
  }
  const title=text('div','','gear-detail-title');title.append(icon(i),text('strong',label(i)));const [effect,cost]=brief(i);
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
  redraw();show(t(stageNames[k][0]+'を選択','Choose '+stageNames[k][1].toLowerCase()),...(k===0?tip(1,'武器1つ、攻撃補助2つ、生存能力2つを選ぼう。戦闘中に強化できるよ。攻撃補助が使えない武器は生存能力の選択に進むよ。','Pick 1 weapon, 2 attack supports and 2 survival items. Upgrade them during battle. Weapons without support slots skip straight to survival items.'):[]),controls,a,d,next,btn(t('戻る','Back'),()=>{if(k===0)character();else selectStage(k===2&&selected.some(id=>id==='31'||id==='33'||id==='34')?0:k-1)}));panel.dataset.stage=A.categories[k].type;body.classList.add('stage-screen')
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
     try{save=P.store(localStorage,P.merge(save,data),damaged)}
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
 function settings(){const fields=volumeFields();fields.unshift(btn(t('セーブデータ・引き継ぎ','Save & transfer'),saveMenu));fields.push(text('p',t('BGM：魔王魂 ひとときの休息（ホーム）／bravery heart（通常戦闘）／オリジナル（ボス戦）／RandomMind Medieval: Victory Theme・Defeat Theme（CC0）','BGM: MaouDamashii — Fantasy 10 (home) / bravery heart (battle) / original boss theme / RandomMind — Medieval: Victory Theme & Defeat Theme (CC0).')),text('p',t('2-2：Battle Theme A — cynicmusic（CC0）／配布元：https://opengameart.org/content/battle-theme-a ／ループ加工済み（0.35秒クロスフェード）','2-2: Battle Theme A — cynicmusic (CC0) / Source: https://opengameart.org/content/battle-theme-a / Loop edited (0.35 s crossfade)')),text('p',t('2-3：Goliath — Scott Buckley（CC BY 4.0）／配布元：https://www.scottbuckley.com.au/library/goliath/ ／ライセンス：https://creativecommons.org/licenses/by/4.0/ ／ループ加工済み（0.35秒クロスフェード）','2-3: Goliath — Scott Buckley (CC BY 4.0) / Source: https://www.scottbuckley.com.au/library/goliath/ / License: https://creativecommons.org/licenses/by/4.0/ / Loop edited (0.35 s crossfade)')),btn(t('効果音を試す','Preview SFX'),sound),btn(t('言語を変更','Change language'),()=>{show('Language / 言語',btn('日本語',()=>{setLanguage('ja');settings()}),btn('English',()=>{setLanguage('en');settings()}),btn(t('戻る','Back'),settings))}),btn(t('戻る','Back'),home));show(t('設定','Settings'),...tip(16,'このブラウザに自動保存されます。サイトデータを削除すると進行が失われるので、定期的にバックアップを作成してください。','Progress autosaves in this browser. Clearing site data erases your progress. Back up regularly.'),...fields)}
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
 function result(g,f,runMode,seed,stage=selectedStage){pauseMusic();const ids=[...g.progress.build.selected];discover(ids,runMode);const coreUnlocked=[...pendingUnlocks,...P.recordCoreUnlocks(save,{stage,clear:!!f.clear&&f.hp>0&&!f.abandoned,mode:runMode,kills:f.stats.kills,dragonDefeated:f.dragonDefeated})];pendingUnlocks=[];const stageUnlocked=P.recordStageClear(save,{stage,clear:!!f.clear&&f.hp>0&&!f.abandoned,mode:runMode});const ivUnlocked=P.recordDrain(save,g,runMode);if(runMode!=='test'&&(g.time>=90||f.clear))save.runs++;persist();
 const seconds=Math.floor(f.clear?(g.clearTime??g.time):g.time),minutes=Math.floor(seconds/60),time=(f.clear?String(minutes).padStart(2,'0'):minutes)+':'+String(seconds%60).padStart(2,'0');
 report=['Pudding Survivor v126',t('結果','Result')+' · '+(f.clear?t('勝利','Victory'):f.abandoned?t('途中終了','Ended early'):t('敗北','Defeat')),stageTitle(stage),t('時間','Time')+' · '+time,'Lv. '+g.progress.level,t('プリン','Puddings')+' · '+g.score,t('撃破数','Kills')+' · '+f.stats.kills,ids.map(id=>label(A.catalog.equipment.get(id))+' Lv'+g.progress.gearRanks[id]).join(', ')].join('\n');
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

 const api={endTraining,levelTip,battleTip,prizeActive:()=>prizes.length>0,rollUnique,spinStorm:sfx.spinStorm,home,setDebugReady:()=>{debugReady=true;if(trainingStart)trainingStart.disabled=false;if(normalStartButton){normalStartButton.disabled=false;normalStartButton.textContent=t('戦闘開始','Start battle')}},battleMenu,localize,t,brief,icon,upgradeText,discover,recordKills,resetUnlockNotices:()=>{pendingUnlocks=[]},result,sound,rampage,bossMusic,prepareBossMusic,graveMusic,startGraveIntro:age=>sfx.startGraveIntro(age),stopGraveIntro:()=>sfx.stopGraveIntro(),pause:pauseMusic,setBegin:f=>onBegin=f,setPreviewStage:f=>onPreviewStage=f,setPrepare:f=>onPrepare=f,setRetry:f=>onRetry=f,ultimateTutorialDone:()=>save.ultimateTutorialDone===true,completeUltimateTutorial:()=>{save.ultimateTutorialDone=true;persist()}};root.SurvivorAlphaUI=api;
})(globalThis);
