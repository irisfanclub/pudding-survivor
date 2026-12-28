'use strict';
(function(root){
 const PRESETS={click:[880,460,.065,.34,'triangle'],ready:[660,1320,.26,.36,'sine'],pickup:[760,1160,.12,.18,'sine'],fire:[500,230,.055,.105,'triangle'],hit:[205,95,.07,.22,'triangle'],kill:[440,125,.13,.24,'triangle'],blast:[100,34,.24,.30,'sawtooth'],freeze:[1320,880,.15,.24,'sine'],shatter:[1800,410,.21,.30,'triangle'],boss:[150,60,.3,.27,'triangle'],rumble:[55,32,.95,.26,'triangle'],roar:[105,36,.72,.31,'sawtooth'],demonDeathCry:[168,39,1.08,.34,'sawtooth'],demonDeathGroan:[92,29,1.15,.27,'triangle'],demonSink:[65,24,1.55,.30,'sawtooth'],demonSeal:[118,28,.42,.34,'triangle'],hurt:[125,70,.14,.33,'sawtooth'],ultimate:[220,1000,.42,.34,'triangle'],event:[720,1100,.25,.24,'sine'],victory:[420,1480,.48,.30,'triangle'],defeat:[560,95,.55,.28,'triangle']};
 const SAMPLES=Object.freeze(["click", "select", "equip", "pickup", "fire", "hit", "kill", "blast", "freeze", "shatter", "boss", "rumble", "roar", "demonDeathCry", "demonDeathGroan", "demonSink", "demonSeal", "hurt", "ultimate", "ready", "event", "level", "warp", "chain", "demonFire", "demonDash", "demonDive", "magma", "demonSummon", "demonSweep", "portal", "victory", "defeat"]);
 const GAIN={click:.82,select:.65,equip:.65,pickup:.45,fire:.20,hit:.25,kill:.34,blast:.55,freeze:.52,shatter:.55,boss:.60,rumble:.85,roar:.85,demonDeathCry:.92,demonDeathGroan:.82,demonSink:.72,demonSeal:.78,hurt:.60,ultimate:.75,ready:.68,event:.55,level:.78,warp:.68,chain:.44,demonFire:.46,demonDash:.68,demonDive:.85,magma:.55,demonSummon:.62,demonSweep:.65,portal:.65,victory:.85,defeat:.78};
 const aliases={rampageWhoosh:'demonDash',rampageImpact:'demonDive'};
 const PRIORITY=new Set(['rampageWhoosh','rampageImpact','click','select','equip','ready','ultimate','hurt','victory','defeat','level','warp','portal','rumble','roar','demonDeathCry','demonDeathGroan','demonSink','demonSeal','demonDive']);
 const gaps={rampageWhoosh:0,rampageImpact:0,click:.055,ready:.5,fire:.13,hit:.10,kill:.12,pickup:.10,chain:.16,demonFire:.13,select:.08,equip:.1};
 function create(volume,AudioCtor=()=>root.AudioContext||root.webkitAudioContext){
  let ctx,compressor,master,active=[],last={},resuming=null,resumeAt=0,loading=false;
  const buffers=new Map(),bytes=new Map(),decodes=new Map(),cueRequests={};
  // Fetch locally packaged sounds up front, decode on the first user gesture.
  if(root.document&&typeof root.fetch==='function')for(const k of SAMPLES){
   bytes.set(k,root.fetch('assets__sfx__'+k+'.mp3?v=37').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).catch(()=>null));
  }
  function prime(){if(loading||!ctx?.decodeAudioData)return;loading=true;for(const [kind,request] of bytes)decodes.set(kind,request.then(data=>data?ctx.decodeAudioData(data.slice(0)):null).then(buffer=>{if(buffer)buffers.set(kind,buffer);return buffer}).catch(()=>null));}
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
   if(active.length>=5){if(!PRIORITY.has(kind))return;let ix=active.findIndex(v=>!PRIORITY.has(v.kind));if(ix<0){if(kind!=='click'&&!aliases[kind])return;ix=0;}const v=active.splice(ix,1)[0];try{v.gain.gain.cancelScheduledValues(now);v.gain.gain.setTargetAtTime(.0001,now,.004);v.osc.stop(now+.018)}catch{}}
   last[kind]=now;
   const sample=buffers.get(aliases[kind]||kind);
   if(sample&&ctx.createBufferSource){try{
    const osc=ctx.createBufferSource(),gain=ctx.createGain();osc.buffer=sample;
    gain.gain.setValueAtTime((kind==='rampageWhoosh'?.9:kind==='rampageImpact'?.95:GAIN[kind])??.6,now);
    osc.connect(gain).connect(compressor);osc.start(now);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};active.push({kind,osc,gain,end:now+sample.duration});return;
   }catch{}}
   if(aliases[kind])return;
   const [f1,f2,len,amp,wave]=PRESETS[aliases[kind]||kind]||PRESETS.pickup;
   try{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=wave;osc.frequency.setValueAtTime(f1,now);osc.frequency.exponentialRampToValueAtTime(f2,now+len);
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(amp,now+.005);gain.gain.exponentialRampToValueAtTime(.0001,now+len);osc.connect(gain).connect(compressor);osc.start(now);osc.stop(now+len+.005);osc.onended=()=>{osc.disconnect();gain.disconnect()};active.push({kind,osc,gain,end:now+len+.005})
   }catch{}
  }return {unlock,play,status,setVolume,restore}
 }
 const api={create,PRESETS,SAMPLES};if(typeof module!=='undefined')module.exports=api;else root.SurvivorSFX=api
})(globalThis);
