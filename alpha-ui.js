'use strict';
(function(root){
 const A=SurvivorTrial,P=SurvivorAlphaProgress;
 const $=id=>document.getElementById(id), panel=$('alpha-menu'), body=$('alpha-content');
 let raw;try{raw=localStorage.getItem(P.saveKey)}catch{}
 const build=root.SurvivorRelease||{debug:false,channel:'public',version:'Alpha v0.1.0',revision:'v45'};
 const debugEnabled=build.debug===true&&new URLSearchParams(location.search).get('debug')==='1';let debugReady=false,debugButtons=[];
 let save=P.load(raw),mode='normal',core='01',extra=[],onBegin=()=>{},onRetry=()=>{},context=null;
 const persist=()=>{if(debugEnabled)return;try{localStorage.setItem(P.saveKey,JSON.stringify(save))}catch{}};
 if(!save.audioV13){save.bgm=.25;save.sfx=.8;save.audioV13=true;persist()}
 const t=(ja,en)=>save.language==='ja'?ja:en;
 const label=i=>t(i.nameJa,i.nameEn), desc=i=>t(i.descriptionJa.replace(/([0-9]+(?:\.[0-9]+)?)D/g,(_,n)=>Math.round(Number(n)*100)+'%基礎威力').replace(/([0-9]+(?:\.[0-9]+)?)R/g,(_,n)=>Math.round(Number(n)*100)+'%基礎射程').replace(/×0\.65/g,'−35%'),i.descriptionEn);
 const unlocks=()=>A.ids;
 // Reuse the same media element through menu, battle and result. Mobile Safari
 // grants playback permission per element; creating five separate players can
 // leave the result tracks blocked after an asynchronous battle transition.
 const music='assets__bravery-heart.mp3',homeMusic='assets__maou_loop_bgm_fantasy10.mp3',bossTrack='assets__boss-bgm-v38.mp3',victoryTrack='assets__victory-bgm.mp3?v=43',defeatTrack='assets__defeat-bgm.mp3?v=43';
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
 const bgm=SurvivorBGM.create(player,{volume:save.bgm,notify:musicState,fallback:track=>track===bossTrack?music:null,isHidden:()=>document.hidden});
 const selectMusic=track=>bgm.select(track),resumeMusic=()=>bgm.resume(true),pauseMusic=()=>bgm.select(null);
 const setMusicVolume=volume=>bgm.setVolume(volume),bossMusic=()=>selectMusic(bossTrack),retryResultMusic=()=>bgm.resume(true);
 document.addEventListener('visibilitychange',()=>bgm.visibility(document.hidden));
 window.addEventListener('pagehide',()=>bgm.visibility(true));
 window.addEventListener('pageshow',()=>bgm.visibility(document.hidden));
 const sfx=SurvivorSFX.create(()=>save.sfx);
 document.addEventListener('visibilitychange',()=>sfx.restore());
 window.addEventListener('pageshow',()=>sfx.restore());
 window.addEventListener('focus',()=>sfx.restore());
 // Touch activation may first be available on release, after pointerdown.
 document.addEventListener('pointerup',()=>sfx.restore(),{capture:true,passive:true});
 const sound=kind=>sfx.play(typeof kind==='string'?kind:'pickup');
 let rampageTimer,impactTimer;
 function rampage(){
  const overlay=$('rampage-cutin');
  clearTimeout(rampageTimer);clearTimeout(impactTimer);
  overlay.hidden=false;overlay.classList.remove('active');void overlay.offsetWidth;overlay.classList.add('active');
  sound('rampageWhoosh');impactTimer=setTimeout(()=>sound('rampageImpact'),65);
  rampageTimer=setTimeout(()=>{overlay.hidden=true;overlay.classList.remove('active')},600);
 }
 document.addEventListener('pointerdown',()=>{sfx.unlock();resumeMusic()},{capture:true,passive:true});
 document.addEventListener('keydown',()=>{sfx.unlock();resumeMusic()},{capture:true,passive:true});
 document.addEventListener('click',e=>{resumeMusic();const button=e.target.closest?.('button');if(button&&!button.disabled&&!button.dataset.sfxPreview){sfx.unlock();sound('click')}},{capture:true});
 function text(tag,value,cls){let e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e}
 function btn(value,fn,cls='paper-button'){let e=text('button',value,cls);e.type='button';e.onclick=fn;return e}
 function show(title,...nodes){resultMusicButton=null;resultMusicStatus=null;panel.hidden=false;body.replaceChildren(text('h1',title),...nodes);body.scrollTop=0;body.classList.toggle('home',title==='Pudding Survivor');panel.dataset.stage='';body.classList.remove('stage-screen')}
 function grid(){return text('div','','paper-grid')}
 function brief(i){return [t(i.plusJa,i.plusEn),t(i.minusJa,i.minusEn)]}
 function icon(i){const el=text('span','','gear-art');el.style.backgroundPosition=(((i.icon%5)/4)*100)+'% '+(i.icon<5?'0%':'100%');el.setAttribute('aria-hidden','true');return el}
 function card(i,fn,selected=false){let e=btn('',fn,'paper-card gear-card category-'+i.type+(selected?' selected':''));const [plus,minus]=brief(i);e.append(icon(i),text('strong',label(i)),text('small',plus,'gain'),text('small',minus,'cost'));e.setAttribute('aria-pressed',selected);return e}
 function iris(){const art=document.createElement('img');art.alt='Iris';art.width=256;art.height=256;art.loading='eager';art.src=IrisHomeArt;return art}
 function setLanguage(l){save.language=l;save.languageConfirmed=true;document.documentElement.lang=l;persist();localize()}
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
 for(const name of ['victory','defeat']){
  const img=new Image();img.className='result-art';img.width=1254;img.height=1254;img.loading='eager';img.decoding='async';
  img.src='assets__'+name+'-v18.webp?v='+(name==='victory'?'34':'32');resultImages[name]=img;
 }
 function warmResultImages(){for(const img of Object.values(resultImages))if(typeof img.decode==='function')img.decode().catch(()=>{})}
 warmResultImages();
 function resultIllustration(won,alt){const img=resultImages[won?'victory':'defeat'];img.alt=alt;img.decoding='sync';return img}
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
 function home(){selectMusic(homeMusic);if(save.languageConfirmed!==true||!save.language){show('Language / 言語',btn('English',()=>{setLanguage('en');home()}),btn('日本語',()=>{setLanguage('ja');home()}));return}localize();
  const layout=text('div','','home-layout'),hero=text('div','','home-keyvisual');homeArt.alt=t('魔法を放つアイリスと空中のプリン','Iris casting magic among floating puddings');hero.append(homePicture);
  const puddings=text('div','','home-floating-puddings');puddings.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)puddings.append(text('span','','home-floating-pudding'));hero.append(puddings);
  const particles=text('div','','home-sparks');particles.setAttribute('aria-hidden','true');for(let i=0;i<7;i++)particles.append(text('i','✦'));hero.append(particles);
  const menu=text('div','','home-actions');menu.append(text('p',t('プリンを集め、魔法を組み合わせて生き残れ。','Collect pudding. Combine spells. Survive.')),btn(t('プレイ開始','Play'),()=>{mode='normal';character()},'paper-button primary home-play'),btn(t('装備図鑑','Spellbook'),book),btn(t('設定','Settings'),settings));layout.append(hero,menu);
  const support=text('aside','','fan-support');support.append(text('strong',t('Iris Fan Clubを応援！','Support Iris Fan Club!')));
  const link=text('a','','fan-youtube');link.href='https://www.youtube.com/@irisfanclub';link.target='_blank';link.rel='noopener noreferrer';link.append(text('span','▶','youtube-mark'),text('span','Iris Fan Club'));support.append(link);
  const codeRow=text('div','','fan-code');const copy=btn(t('コピー','Copy'),async()=>{try{await navigator.clipboard.writeText('IRISFC777');copy.textContent=t('コピー済み！','Copied!');setTimeout(()=>{if(copy.isConnected)copy.textContent=t('コピー','Copy')},1400)}catch{copy.textContent=t('コピーできません','Copy failed')}},'paper-button copy-code');copy.setAttribute('aria-live','polite');codeRow.append(text('span',t('クリエイターコード：IRISFC777','Creator Code: IRISFC777')),copy);support.append(codeRow,text('small',t('Hero Wars: Alliance 公式Webショップ用のコードです。このゲーム内では使用できません。','For the Hero Wars: Alliance official web shop, not for use in this game.')));
  show('Pudding Survivor',layout,support,text('small',build.version+(build.channel==='development'?' · '+build.revision+' DEV':'')+' · '+t('非公式ファンゲーム','Unofficial fan game'),'home-version'));body.firstElementChild.replaceChildren(text('span','Iris: ','title-iris'),text('span','Pudding Survivor','title-pudding'));panel.dataset.stage='home-v18';warmHomeArt();
 }
 const characterRoster=[{playable:true,art:iris,title:()=>t('アイリス','Iris'),detail:()=>t('魔法弾で自動攻撃','Auto-fires magic bolts')},{playable:false,art:()=>{const img=document.createElement('img');img.src='assets__mystery-portrait.png';img.alt='';img.width=256;img.height=256;return img},title:()=> 'COMING SOON'}];
 // Development menu is available only from the dedicated URL; never writes normal save data.
 let debugIds=['01','11','24'],debugRank=1;
 /* Development-only code omitted. */
 function character(){const a=text('div','','character-roster');for(const entry of characterRoster){const i=text('article','','char-card roster-card'+(entry.playable?' available':' unavailable'));const frame=text('div','','roster-art');frame.append(entry.art());i.append(frame);if(entry.playable){i.append(text('strong',entry.title()));i.append(text('small',entry.detail()),btn(t('初期装備を選ぶ','Choose equipment'),()=>{sound('select');selected=[];selectStage(0)},'paper-button primary roster-action'))}else{const lock=text('span','','roster-lock');lock.setAttribute('aria-hidden','true');i.append(lock);const disabled=btn('COMING SOON',null,'paper-button roster-action');disabled.disabled=true;disabled.setAttribute('aria-label','COMING SOON');i.append(disabled);i.setAttribute('aria-disabled','true')}a.append(i)}show(t('キャラクター選択','Select character'),a,btn(t('戻る','Back'),home))}

 let selected=[];
 const stageNames=[['攻撃装備','Attack'],['補助装備','Support'],['特殊装備','Special']];
 const stageDescriptions=[['攻撃方法を決める','Choose how to attack'],['魔法弾に効果を追加','Add a spell effect'],['生存能力を選ぶ','Choose a survival effect']];
 function steps(current){const el=text('div','','step-track');for(let k=0;k<3;k++){const cell=text('div',String(k+1)+' '+t(...stageNames[k]),'step step-'+k+(k===current?' current':'')+(selected[k]?' done':''));if(selected[k]){const i=A.catalog.equipment.get(selected[k]);cell.append(text('small',label(i)))}el.append(cell)}return el}
 function selectStage(k){const a=grid();a.classList.add('choice-grid');for(const id of A.categories[k].ids){const i=A.catalog.equipment.get(id);a.append(card(i,()=>{sound('equip');selected[k]=id;selected=selected.slice(0,k+1);if(k<2)selectStage(k+1);else confirmLoadout()},selected[k]===id))}
 show(t(stageNames[k][0]+'を選択','Choose '+stageNames[k][1].toLowerCase()+' equipment'),steps(k),text('p',t(...stageDescriptions[k]),'stage-help'),a,btn(t('戻る','Back'),()=>{if(k===0)character();else selectStage(k-1)}));panel.dataset.stage=A.categories[k].type;body.classList.add('stage-screen')}
 function confirmLoadout(){const a=grid();for(const id of selected){const i=A.catalog.equipment.get(id);a.append(card(i,()=>selectStage(selected.indexOf(id)),true))}const nodes=[steps(-1),a,text('p',t('移動：画面ドラッグ／WASD・矢印キー。攻撃は自動。魔力100%でRAMPAGEボタンまたはSpace。','Move: drag / WASD / arrow keys. Attack automatically. At 100% power, tap RAMPAGE or press Space.'),'stage-help'),btn(t('戦闘開始','Start battle'),()=>start(selected),'paper-button primary')];nodes.push(btn(t('戻る','Back'),()=>selectStage(2)));show(t('装備選択完了','Loadout ready'),...nodes);panel.dataset.stage='ready';body.classList.add('stage-screen')}
 function start(ids){if(!A.valid(ids))return;warmResultImages();panel.hidden=true;selectMusic(music);sfx.restore();onBegin({mode,ids,unlocked:unlocks()})}
 function book(){const nodes=[];for(let k=0;k<3;k++){nodes.push(text('h2',t(...stageNames[k])));const a=grid();for(const id of A.categories[k].ids){const i=A.catalog.equipment.get(id);const e=card(i,()=>{});e.disabled=true;e.append(text("small",'Lv2 · '+t(i.upgrade[0].ja,i.upgrade[0].en)),text("small",'Lv3 · '+t(i.upgrade[1].ja,i.upgrade[1].en)));a.append(e)}nodes.push(a)}nodes.push(btn(t('戻る','Back'),home));show(t('装備図鑑','Spellbook')+' · 10',...nodes)}
 function volumeFields(){const fields=[];for(const k of ['bgm','sfx']){let l=text('label',k==='bgm'?'BGM':t('効果音','Sound effects'),'volume-label');let input=document.createElement('input');input.type='range';input.min=0;input.max=100;input.value=Math.round((save[k]??.6)*100);input.oninput=()=>{save[k]=+input.value/100;if(k==='bgm')setMusicVolume(save[k]);else sfx.setVolume();persist()};l.append(input);fields.push(l)}return fields}
 function howTo(){show(t('遊び方','How to play'),
  text('p',t('移動：PCはWASDまたは矢印キー。スマホは戦闘画面をドラッグ。魔法弾は自動発射。','Move with WASD or arrow keys on PC, or drag on the battlefield on mobile. Magic bolts fire automatically.')),
  text('p',t('プリンを集めてレベルアップし、装備を選択・強化。魔力100%でRAMPAGEボタンまたはSpaceを押す。','Collect puddings to level up and choose or upgrade equipment. At 100% power, tap RAMPAGE or press Space.')),
  text('p',t('第1ステージのボスを倒したら魔法陣へ。HPが全回復し、装備と成長を引き継いで大悪魔戦に挑む。残ったプリンは消えます。','Defeat the Stage 1 boss and enter the portal. HP is restored and your equipment and progress carry over to the Archdemon fight. Leftover puddings disappear.')),
  text('p',t('メニューで一時停止・音量調整・ホームへ戻れます。','Use Menu to pause, change audio volume or return home.')),btn(t('戻る','Back'),settings))}
 function credits(){const a=text('a',t('素材ライセンス一覧（詳細）','Detailed asset credits and licenses'));a.href='credits.html';a.target='_blank';a.rel='noopener noreferrer';
  show(t('クレジット・権利表記','Credits & rights'),
   text('p',t('非公式ファンゲーム。NEXTERSとの提携・協賛・承認はなく、NEXTERSは本作品に責任を負いません。','Unofficial fan game. Not affiliated with, supported, sponsored or approved by NEXTERS. NEXTERS is not responsible or liable for this game.')),
   text('p',t('Hero Warsのキャラクター等の権利は各権利者に帰属します。','Rights to Hero Wars characters and related IP belong to their respective owners.')),
   text('p',t('音楽：魔王魂／森田交一、RandomMind（CC0）、本作専用オリジナル曲。効果音：Kenney、artisticdude、Ogrebane（CC0）。','Music: MaouDamashii / Koichi Morita, RandomMind (CC0), and original game theme. SFX: Kenney, artisticdude, Ogrebane (CC0).')),
   text('p',t('IRISFC777はHero Wars: Alliance公式ショップ用です。利用はIris Fan Clubの支援につながる場合があります。','IRISFC777 is for the official Hero Wars: Alliance shop. Using it may support Iris Fan Club.')),a,btn(t('戻る','Back'),settings))}
 function settings(){const fields=volumeFields();fields.push(btn(t('遊び方','How to play'),howTo),btn(t('クレジット・権利表記','Credits & rights'),credits),btn(t('効果音を試す','Preview SFX'),sound),btn(t('言語を変更','Change language'),()=>{show('Language / 言語',btn('日本語',()=>{setLanguage('ja');settings()}),btn('English',()=>{setLanguage('en');settings()}),btn(t('戻る','Back'),settings))}),btn(t('戻る','Back'),home));show(t('設定','Settings'),...fields)}
 function battleMenu(resume,leave){
  function menu(){show(t('一時停止','Paused'),btn(t('戦闘再開','Resume'),()=>{panel.hidden=true;resume()},'paper-button primary'),btn(t('音量設定','Audio settings'),audio),btn(t('ホームに戻る','Return home'),confirmLeave));panel.dataset.stage='pause'}
  function audio(){show(t('音量設定','Audio settings'),...volumeFields(),btn(t('効果音を試す','Preview SFX'),sound),btn(t('戻る','Back'),menu));panel.dataset.stage='pause'}
  function confirmLeave(){show(t('戦闘を終了してホームに戻りますか？','End this run and return home?'),btn(t('ホームに戻る','Return home'),leave),btn(t('キャンセル','Cancel'),menu));panel.dataset.stage='pause'}
  menu()
 }
 const upgradeNames={damage:['魔力','魔法ダメージ +20%'],rate:['速射','攻撃速度 +15%'],speed:['俊足','移動速度 +10%'],range:['長射程','射程 +15%'],pickup:['プリン磁石','回収範囲 +25%'],maxHp:['体力','最大HP +20%'],heal:['甘い回復','最大HPの30%回復']};
 function upgradeText(u){return [label(u)+(u.nextRank>1?' Lv'+u.nextRank:''),u.nextRank>1?t(u.upgrade[u.nextRank-2].ja,u.upgrade[u.nextRank-2].en):brief(u)[0]]}
 function discover(ids,runMode){if(runMode==='test')return;for(const id of ids)if(!save.discovered.includes(id))save.discovered.push(id);persist()}
 // Render only the public result fields, using the existing result artwork.
 function resultImageBlob(won,statRows,gearRows){
  const art=resultImages[won?'victory':'defeat'];
  const render=()=>{
   if(!art.naturalWidth||!art.naturalHeight)throw new Error('Result artwork unavailable');
   const canvas=document.createElement('canvas'),w=1200,rows=Math.ceil(gearRows.length/2),h=Math.max(760,420+rows*64+70);
   canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)throw new Error('Canvas unavailable');
   const ink='#291832',paper=won?'#fff3d6':'#e5d8ee',accent=won?'#f4ba45':'#9675ba';
   c.fillStyle=ink;c.fillRect(0,0,w,h);c.fillStyle=paper;c.fillRect(16,16,w-32,h-32);
   const put=(s,x,y,size,color=ink,weight=800,max=1000,align='left')=>{c.font=weight+' '+size+'px system-ui, sans-serif';c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(String(s),x,y,max)};
   put('IRIS: PUDDING SURVIVOR',600,52,27,ink,900,1080,'center');
   put(won?'VICTORY!':'GAME OVER',600,110,62,ink,950,1080,'center');
   c.fillStyle=ink;c.fillRect(35,154,538,538);const fit=Math.min(530/art.naturalWidth,530/art.naturalHeight);
   c.drawImage(art,39+(530-art.naturalWidth*fit)/2,158+(530-art.naturalHeight*fit)/2,art.naturalWidth*fit,art.naturalHeight*fit);
   statRows.forEach(([label,value],i)=>{const x=594+(i%2)*286,y=158+Math.floor(i/2)*100;c.fillStyle=ink;c.fillRect(x,y,272,90);c.fillStyle='#fff9e2';c.fillRect(x+3,y+3,266,84);put(label,x+136,y+24,21,ink,750,245,'center');put(value,x+136,y+59,35,ink,900,245,'center')});
   put(t('獲得装備','Equipment'),594,386,28,ink,900,560);
   gearRows.forEach(([name,rank],i)=>{const x=594+(i%2)*286,y=420+Math.floor(i/2)*64;c.fillStyle=accent;c.fillRect(x,y,272,55);put(name,x+10,y+18,22,ink,800,250);put('Lv. '+rank,x+10,y+40,18,ink,700,250)});
   put('Alpha v0.1.0 · Unofficial Fan Game',600,h-30,19,ink,600,1080,'center');
   return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG export failed')),'image/png'));
  };
  return art.complete&&art.naturalWidth?Promise.resolve().then(render):Promise.resolve().then(()=>art.decode()).then(render);
 }
 function resultShareActions(won,statRows,gearRows){
  const status=text('small','','result-share-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.gridColumn='1/-1';status.hidden=true;
  let cached=null;
  const png=()=>cached||(cached=resultImageBlob(won,statRows,gearRows).catch(error=>{cached=null;throw error}));
  const announce=value=>{status.textContent=value;status.hidden=false};
  const filename='pudding-survivor-'+(won?'victory':'defeat')+'.png';
  const copy=btn(t('結果画像をコピー','Copy result image'),async()=>{
   copy.disabled=true;try{
    if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('Clipboard image unsupported');
    // Call write during the click gesture; the PNG may finish asynchronously (Safari).
    await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);announce(t('画像をコピーしました','Image copied'));
   }catch{announce(t('コピーできない場合は画像を保存してください','Copy unavailable. Use Save image instead.'))}finally{copy.disabled=false}
  });
  const download=btn(t('結果画像を保存','Save result image'),async()=>{
   download.disabled=true;try{const blob=await png(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);announce(t('画像の保存を開始しました','Image download started'))}catch{announce(t('画像を保存できませんでした','Could not save image'))}finally{download.disabled=false}
  });
  return [copy,download,status];
 }
 function result(g,f,runMode){pauseMusic();const ids=[...g.progress.build.selected];discover(ids,runMode);const newly=[];if(runMode!=='test'&&(g.time>=90||f.clear))save.runs++;persist();
 const seconds=Math.floor(f.clear?(g.clearTime??g.time):g.time),minutes=Math.floor(seconds/60),time=(f.clear?String(minutes).padStart(2,'0'):minutes)+':'+String(seconds%60).padStart(2,'0');
 const list=text('div','','result-gear');for(const id of ids){const i=A.catalog.equipment.get(id),item=text('div','','result-item category-'+i.type);item.append(icon(i),text('span',label(i)),text('small','Lv. '+g.progress.gearRanks[id]));list.append(item)}
 const statRows=[[f.clear?t('クリアタイム','Clear time'):t('生存時間','Time survived'),time],[t('総討伐数','Total kills'),String(f.stats.kills)],[t('最終レベル','Final level'),String(g.progress.level)],[t('獲得プリン数','Puddings collected'),String(g.score)]];
 const stats=text('div','','result-stats');for(const [name,value] of statRows){const cell=text('div','','result-stat');cell.append(text('small',name),text('strong',value));stats.append(cell)}
 const won=f.clear,abandoned=!won&&f.abandoned;const banner=text('div','','result-illustration');if(!abandoned){banner.append(resultIllustration(won,won?t('プリンを抱きしめて喜ぶアイリス','Iris hugging a huge pudding'):t('空の皿を抱え泣くアイリス','Iris crying over an empty plate')));if(won){const confetti=text('div','','victory-confetti');confetti.setAttribute('aria-hidden','true');for(let i=0;i<12;i++)confetti.append(text('i',''));banner.append(confetti)}}
 const details=text('div','','result-details');details.append(stats,text('h2',t('獲得装備','Equipment')),list);
 const actions=text('div','','result-actions');actions.append(btn(t('リトライ','Retry'),()=>{onRetry();selectMusic(homeMusic);selected=[];selectStage(0)},'paper-button primary'),btn(t('ホームへ','Home'),()=>{onRetry();home()}));const playBgm=btn(t('BGMを再生','Play BGM'),retryResultMusic,'paper-button report-copy');playBgm.hidden=true;
 if(!abandoned){actions.append(...resultShareActions(won,statRows,ids.map(id=>[label(A.catalog.equipment.get(id)),g.progress.gearRanks[id]])),playBgm);}
 const bgmStatus=debugEnabled&&!abandoned?text('small','','result-bgm-status'):null;if(bgmStatus)actions.append(bgmStatus);
 details.append(actions);
 const layout=text('div','','result-layout');if(!abandoned)layout.append(banner);layout.append(details);show(won?'VICTORY!':abandoned?t('戦闘終了','Run ended'):'GAME OVER',layout);panel.dataset.stage=won?'victory-v18':abandoned?'ended-v18':'defeat-v18';
 if(!abandoned){resultMusicButton=playBgm;resultMusicStatus=bgmStatus;selectMusic(won?victoryTrack:defeatTrack);}
 }

 const api={home,setDebugReady:()=>{debugReady=true;for(const b of debugButtons)b.disabled=false},battleMenu,localize,t,brief,icon,upgradeText,discover,result,sound,rampage,bossMusic,pause:pauseMusic,setBegin:f=>onBegin=f,setRetry:f=>onRetry=f,ultimateTutorialDone:()=>debugEnabled||save.ultimateTutorialDone===true,completeUltimateTutorial:()=>{save.ultimateTutorialDone=true;persist()}};root.SurvivorAlphaUI=api;
})(globalThis);
