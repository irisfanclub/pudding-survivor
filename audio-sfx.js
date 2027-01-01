'use strict';
(function(root){
 const PRESETS={bladeUltimate:[1050,240,.15,.27,'triangle'],orbUltimate:[260,780,.32,.32,'triangle'],punchUltimate:[155,37,.24,.48,'sawtooth'],dragonCharge:[85,420,1.1,.37,'triangle'],dragonBeam:[130,90,.68,.34,'sawtooth'],dragonCrack:[90,40,.55,.32,'triangle'],dragonSpike:[210,43,.27,.48,'sawtooth'],dragonWing:[105,55,.4,.28,'triangle'],dragonDive:[230,55,.45,.37,'sawtooth'],dragonImpact:[72,21,.85,.52,'triangle'],dragonSummon:[140,330,.8,.32,'sine'],click:[880,460,.065,.34,'triangle'],ready:[660,1320,.26,.36,'sine'],pickup:[760,1160,.12,.18,'sine'],fire:[500,230,.055,.105,'triangle'],hit:[205,95,.07,.22,'triangle'],kill:[440,125,.13,.24,'triangle'],blast:[100,34,.24,.30,'sawtooth'],freeze:[1320,880,.15,.24,'sine'],shatter:[1800,410,.21,.30,'triangle'],boss:[150,60,.3,.27,'triangle'],rumble:[55,32,.95,.26,'triangle'],roar:[105,36,.72,.31,'sawtooth'],demonDeathCry:[168,39,1.08,.34,'sawtooth'],demonDeathGroan:[92,29,1.15,.27,'triangle'],demonSink:[65,24,1.55,.30,'sawtooth'],demonSeal:[118,28,.42,.34,'triangle'],hurt:[125,70,.14,.33,'sawtooth'],ultimate:[220,1000,.42,.34,'triangle'],event:[720,1100,.25,.24,'sine'],victory:[420,1480,.48,.30,'triangle'],defeat:[560,95,.55,.28,'triangle']};
 const SAMPLES=Object.freeze(["click", "select", "equip", "pickup", "fire", "stormFire", "stormChain", "hit", "kill", "blast", "freeze", "shatter", "boss", "rumble", "roar", "demonDeathCry", "demonDeathGroan", "demonSink", "demonSeal", "hurt", "ultimate", "ready", "event", "level", "warp", "chain", "demonFire", "demonDash", "demonDive", "magma", "demonSummon", "demonSweep", "portal", "portalOpened", "victory", "defeat"]);
 const GAIN={boneImpact:.55,click:.82,select:.65,equip:.65,pickup:.45,fire:.20,stormFire:.20,stormChain:.22,hit:.25,kill:.34,blast:.55,freeze:.52,shatter:.55,boss:.60,rumble:.85,roar:.85,demonDeathCry:.92,demonDeathGroan:.82,demonSink:.72,demonSeal:.78,hurt:.60,ultimate:.75,ready:.68,event:.55,level:.78,warp:.68,chain:.22,demonFire:.46,demonDash:.68,demonDive:.85,magma:.55,demonSummon:.62,demonSweep:.65,portal:.65,portalOpened:.95,victory:.85,defeat:.78};
 const aliases={rampageWhoosh:'demonDash',rampageImpact:'demonDive',boneImpact:'hit'};
 const PRIORITY=new Set(['bladeUltimate','orbUltimate','punchUltimate','dragonCharge','dragonBeam','dragonCrack','dragonSpike','dragonWing','dragonDive','dragonImpact','dragonSummon','boneImpact','rampageWhoosh','rampageImpact','click','select','equip','ready','ultimate','hurt','victory','defeat','level','warp','portal','portalOpened','rumble','roar','demonDeathCry','demonDeathGroan','demonSink','demonSeal','demonDive']);
 const gaps={rampageWhoosh:0,rampageImpact:0,click:.055,ready:.5,fire:.13,stormFire:.13,stormChain:.16,hit:.10,kill:.12,pickup:.10,chain:.16,demonFire:.13,select:.08,equip:.1};
 function create(volume,AudioCtor=()=>root.AudioContext||root.webkitAudioContext){
  let ctx,compressor,master,active=[],last={},resuming=null,resumeAt=0,loading=false,graveIntroSource=null,graveIntroSerial=0;
  const buffers=new Map(),bytes=new Map(),decodes=new Map(),cueRequests={};
  // Fetch locally packaged sounds up front, decode on the first user gesture.
  if(root.document&&typeof root.fetch==='function')for(const k of SAMPLES){
   bytes.set(k,root.fetch('assets__sfx__'+k+'.mp3?v=37').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).catch(()=>null));
  }
  if(root.document&&typeof root.fetch==='function'){
   bytes.set('graveIntro',root.fetch('assets__grave-intro__intro-sfx.mp3').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null));
  }
  function stopGraveIntro(){graveIntroSerial++;if(graveIntroSource){try{graveIntroSource.stop()}catch{}graveIntroSource=null}}
  function startGraveIntro(age){
   stopGraveIntro();const serial=graveIntroSerial;if(!volume()||root.document?.hidden)return;
   const pending=unlock(false);if(!ctx)return;const owner=ctx;
   Promise.resolve(pending).then(()=>decodes.get('graveIntro')).then(buffer=>{
    if(!buffer||serial!==graveIntroSerial||ctx!==owner||ctx.state!=='running'||root.document?.hidden)return;
    const offset=Math.max(0,age());if(offset>=Math.min(8.4,buffer.duration))return;
    const osc=ctx.createBufferSource();osc.buffer=buffer;osc.connect(compressor);graveIntroSource=osc;
    osc.onended=()=>{osc.disconnect();if(graveIntroSource===osc)graveIntroSource=null};osc.start(ctx.currentTime,offset);
   }).catch(()=>{});
  }
  function prime(){if(loading||!ctx?.decodeAudioData)return;loading=true;for(const [kind,request] of bytes)decodes.set(kind,request.then(data=>data?ctx.decodeAudioData(data.slice(0)):null).then(buffer=>{if(buffer)buffers.set(kind,buffer);return buffer}).catch(()=>null));}
  // Procedural wind: filtered noise, alternating gusts and rolling low thunder.
  let storm,wind;
  function spinStorm(left){
   if(storm&&(!left||storm.context!==ctx)){
    const {source,gain,context}=storm,t=context.currentTime;storm=null;
    gain.gain.setTargetAtTime(.0001,t,.018);source.stop(t+.09)
   }
   if(!left||storm||!ctx||ctx.state!=='running'||!volume())return;
   if(!wind){
    const sr=24000;wind=ctx.createBuffer(2,5*sr,sr);
    for(let ch=0;ch<2;ch++){
     const samples=wind.getChannelData(ch);let low=0,mid=0,deep=0,seed=8371+ch;
     for(let i=0;i<samples.length;i++){
      const t=i/sr,n=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
      const swell=.5+.5*Math.sin(5*t+ch*2+Math.sin(9*t));
      low+=.053*(n-low);mid+=(.12+.22*swell)*(n-mid);deep+=.017*(low-deep);
      const rumble=Math.exp(-t*3)+(t>2.35?.75*Math.exp(-(t-2.35)*3):0);
      const env=Math.min(1,t*22,(5-t)*3.2);
      samples[i]=env*Math.tanh((mid-low)*(.17+.39*swell)+low*.8+deep*(1+4*rumble))
     }
    }
   }
   const source=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
   source.buffer=wind;gain.gain.value=0;gain.gain.linearRampToValueAtTime(.54,t+.04);
   source.connect(gain).connect(compressor);storm={source,gain,context:ctx};
   source.onended=()=>{source.disconnect();gain.disconnect();if(storm?.source===source)storm=null};
   source.start(t,Math.max(0,5-left))
  }
  function setVolume(){if(master)master.gain.setTargetAtTime?.(.84*Math.max(0,Math.min(1,volume())),ctx.currentTime,.015);}
  function status(){return {ready:buffers.size,total:SAMPLES.length,active:active.filter(v=>v.end>(ctx?.currentTime??0)).length};}
  // A suspended Web Audio clock cannot measure its own recovery timeout.
  function unlock(gesture=true){try{
   if(ctx?.state==='closed'){
    ctx=compressor=master=resuming=null;active=[];last={};
   }
   if(!ctx){
    const C=AudioCtor();if(!C)return null;
    const next=new C(),bus=next.createDynamicsCompressor(),gain=next.createGain();
    bus.threshold.value=-16;bus.knee.value=24;bus.ratio.value=12;bus.attack.value=.003;bus.release.value=.12;
    gain.gain.value=.84*Math.max(0,Math.min(1,volume()));bus.connect(gain).connect(next.destination);
    ctx=next;compressor=bus;master=gain;prime();
    // Recover even when no new attack arrives after a browser interruption.
    next.addEventListener?.('statechange',()=>{
     if(ctx===next&&(next.state==='suspended'||next.state==='interrupted')&&!root.document?.hidden)unlock(false);
    });
   }
   if(ctx.state==='running'){resuming=null;return null}
   const now=Date.now();
   if(resuming&&!gesture&&now-resumeAt<1500)return resuming;
   resumeAt=now;
   const request=Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{if(resuming===request)resuming=null});
   resuming=request;return request
  }catch{return null}}
  function restore(){if(ctx&&!root.document?.hidden&&ctx.state!=='running')unlock(true)}
  function play(kind='pickup'){
   if(!volume()||root.document?.hidden)return;
   const pending=unlock(false);if(!ctx)return;
   if(ctx.state==='running'){emit(kind);return}
   if(pending&&PRIORITY.has(kind)){
    const owner=ctx,at=Date.now();
    pending.then(()=>{if(owner===ctx&&ctx.state==='running'&&!root.document?.hidden&&Date.now()-at<450)emit(kind)});
   }
  }
  function emit(kind){if(!volume()||ctx.state!=='running')return;const now=ctx.currentTime;
   // On the first gesture, a RAMPAGE sample may still be decoding. Play only
   // within the cut-in window; rapid replay supersedes old pending cues.
   if(aliases[kind]&&!buffers.has(aliases[kind])){const serial=cueRequests[kind]=(cueRequests[kind]||0)+1;decodes.get(aliases[kind])?.then(buffer=>{if(buffer&&cueRequests[kind]===serial&&ctx.currentTime-now<.45)emit(kind)});return;}
   if(aliases[kind])cueRequests[kind]=(cueRequests[kind]||0)+1;
   if(now-(last[kind]??-100)<(gaps[kind]??.15))return;
   active=active.filter(v=>v.end>now);
   if(active.length>=5){if(!PRIORITY.has(kind))return;let ix=active.findIndex(v=>!PRIORITY.has(v.kind));if(ix<0){if(kind!=='ready'&&kind!=='click'&&kind!=='portalOpened'&&!aliases[kind])return;ix=active.findIndex(v=>v.kind!=='ready');if(ix<0)return;}const v=active.splice(ix,1)[0];try{v.gain.gain.cancelScheduledValues(now);v.gain.gain.setTargetAtTime(.0001,now,.004);v.osc.stop(now+.018)}catch{}}
   last[kind]=now;
   // A dedicated two-pulse cue shares the SFX volume and one voice slot.
   if(kind==='ready'){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';
    for(const [delay,hz,duration] of [[0,880,.14],[.17,1320,.36]]){
     const t=now+delay;
     osc.frequency.setValueAtTime(hz,t);
     gain.gain.setValueAtTime(.0001,t);
     gain.gain.linearRampToValueAtTime(.55,t+.009);
     gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    }
    osc.connect(gain).connect(compressor);osc.start(now);osc.stop(now+.54);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
    active.push({kind,osc,gain,end:now+.54});return;
   }
   const sample=buffers.get(aliases[kind]||kind);
   if(sample&&ctx.createBufferSource){try{
    const osc=ctx.createBufferSource(),gain=ctx.createGain();osc.buffer=sample;
    gain.gain.setValueAtTime((kind==='rampageWhoosh'?.9:kind==='rampageImpact'?.95:GAIN[kind])??.6,now);
    osc.connect(gain).connect(compressor);osc.start(now);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};active.push({kind,osc,gain,end:now+sample.duration});return;
   }catch{}}
   if(aliases[kind]||kind==='stormFire'||kind==='stormChain')return;
   const [f1,f2,len,amp,wave]=PRESETS[aliases[kind]||kind]||PRESETS.pickup;
   try{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=wave;osc.frequency.setValueAtTime(f1,now);osc.frequency.exponentialRampToValueAtTime(f2,now+len);
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(kind==='chain'?amp*.5:amp,now+.005);gain.gain.exponentialRampToValueAtTime(.0001,now+len);osc.connect(gain).connect(compressor);osc.start(now);osc.stop(now+len+.005);osc.onended=()=>{osc.disconnect();gain.disconnect()};active.push({kind,osc,gain,end:now+len+.005})
   }catch{}
  }return {spinStorm,unlock,play,status,setVolume,restore,startGraveIntro,stopGraveIntro}
 }
 const api={create,PRESETS,SAMPLES};if(typeof module!=='undefined')module.exports=api;else root.SurvivorSFX=api
})(globalThis);
