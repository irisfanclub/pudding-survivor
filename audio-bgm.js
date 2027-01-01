'use strict';
(function(root){
 // Keep a single, gesture-authorized media element for every screen and run.
 function create(player,{volume=1,notify=()=>{},fallback=()=>null,isHidden=()=>false}={}){
  let requested=null,track=null,epoch=0,pending=null,timer=null,failures=0,failure='',hidden=false,level=1,needsLoad=false,prepared=null;
  const clear=()=>{if(timer!==null)clearTimeout(timer);timer=null};
  const visible=()=>!hidden&&!isHidden();
  const allowed=()=>!!track&&level>0&&visible();
  const invalidate=()=>{epoch++;clearTimeout(watch);watch=null;pending=null;clear()};
  const state=()=>({track,requested,pending:!!pending,failure,playing:!!track&&!player.paused&&!player.error&&player.readyState>=2&&!player.seeking});
  const changed=()=>notify(state());
  const later=(fn,ms)=>{clear();const id=epoch;timer=setTimeout(()=>{timer=null;if(id===epoch)fn()},ms);timer?.unref?.()};
  // Some mobile players remain "playing" with a frozen media clock.
  let watch=null;
  function monitor(){
   clearTimeout(watch);watch=null;
   if(!allowed()||failure||pending)return;
   const id=epoch,pos=player.currentTime;
   watch=setTimeout(()=>{
    if(id!==epoch||!allowed()||failure||pending)return;
    if(player.paused||player.ended){clear();resume();return}
    if(player.currentTime===pos){failed('PlaybackTimeout');return}
    failures=0;monitor();
   },3000);
   watch?.unref?.();
  }
  let stopping=false;
  function stop(){
   invalidate();stopping=true;
   try{player.pause()}finally{stopping=false}
  }
  function load(source=track){
   stop();player.src=source;player.loop=true;player.preload='auto';needsLoad=false;
   // Explicitly reset MediaError and any outstanding play promise, even for the same URL.
   player.load();
  }
  function failed(name){
   invalidate();failure=name;needsLoad=name!=='NotAllowedError'&&name!=='AbortError';player.pause();changed();
   if(!allowed()||name==='NotAllowedError')return;
   if(++failures<=2){later(()=>resume(),150*failures);return}
   const substitute=fallback(requested);
   if(substitute&&track===requested&&name!=='AbortError'){
    track=substitute;failures=0;failure='';needsLoad=true;resume();return;
   }
   // Keep trying the selected track after a long outage, without a tight loop.
   needsLoad=true;
   later(()=>resume(),Math.min(15000,1000*2**Math.min(4,failures-3)));
  }
  function started(){
   pending=null;clear();failure='';monitor();changed();
  }
  function checkStart(attempt){
   if(pending!==attempt||!allowed())return;
   if(!player.paused&&player.currentTime!==attempt.pos){started();return}
   if(player.paused||player.error){failed('PlaybackTimeout');return}
   if(++attempt.checks>=4){failed('PlaybackTimeout');return}
   later(()=>checkStart(attempt),2000);
  }
  // Preload on the same gesture-authorized element during an intro.
  // Do not let gestures or focus events play it until the fight begins.
  function prepare(next){
   if(!next||prepared===next)return;
   select(null);
   try{load(next);prepared=next}catch{prepared=null}
  }
  function recover(){
   if(allowed()&&failure!=='NotAllowedError'&&(failure||player.paused||player.error)){
    resume(true);
   }
  }
  function resume(force=false){
   if(!allowed())return;
   if(force&&player.paused&&!failure)invalidate();
   if(force&&failure){clear();if(failure==='NotAllowedError')failures=0}
   if(pending||timer!==null)return;
   if(failure==='NotAllowedError'&&!force)return;
   if(player.ended){try{player.currentTime=0}catch{needsLoad=true}}
   if(player.error)needsLoad=true;
   if(needsLoad){try{load()}catch(e){failed(e?.name||'LoadError');return}}
   if(!player.paused&&!player.ended&&!failure){if(watch===null)monitor();changed();return}
   failure='';
   const id=epoch,attempt={pos:player.currentTime,checks:0};pending=attempt;
   try{
    const promise=player.play();
    // A stuck play promise must not block all subsequent gestures or runs.
    if(pending===attempt)later(()=>checkStart(attempt),2000);
    Promise.resolve(promise).then(()=>{
     if(id!==epoch||pending!==attempt)return;
     if(player.paused){failed('AbortError');return}
     started();
    },e=>{
     if(id!==epoch||pending!==attempt)return;
     failed(e?.name||'PlaybackError');
    });
   }catch(e){if(id===epoch&&pending===attempt)failed(e?.name||'PlaybackError')}
   changed();
  }
  function select(next){
   if(!next)prepared=null;
   if(requested===next){resume(true);changed();return}
   const ready=next&&prepared===next&&!player.error;
   prepared=null;
   stop();requested=track=next;failure='';failures=0;needsLoad=!!next&&!ready;
   if(next){
    // Load muted/hidden tracks too, so a later gesture starts the intended track.
    if(needsLoad)try{load()}catch(e){failed(e?.name||'LoadError')}
    resume();
   }
   changed();
  }
  function setVolume(v){
   level=Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
   player.volume=level;player.muted=level===0;
   if(!level)stop();else resume(true);
   changed();
  }
  function visibility(value){
   hidden=!!value;
   if(!visible())stop();else resume(true);
   changed();
  }
  player.addEventListener('error',()=>{
   // Queued errors from a replaced source must not poison the new track.
   if(track&&player.error&&allowed()&&!needsLoad)failed('MediaError');
  });
  player.addEventListener('playing',()=>{
   if(!allowed()){stop();changed();return}
   if(player.error||player.paused||player.readyState<2)return;
   started();
  });
  // Stalled/waiting events are advisory. The clock monitor owns stall detection,
  // so a delayed event cannot replace the retry or pending-play timer.
  for(const event of ['waiting','stalled'])player.addEventListener(event,changed);
  player.addEventListener('pause',()=>{
   if(!stopping&&allowed()&&!needsLoad&&player.paused&&!failure&&!player.ended){
    invalidate();later(()=>resume(),250);
   }
   changed();
  });
  for(const event of ['seeking','emptied','timeupdate','volumechange','loadeddata','canplay'])player.addEventListener(event,changed);
  // Native looping is preferred. Recover if the browser reports a genuine end.
  player.addEventListener('ended',()=>{if(allowed()&&player.ended){try{player.currentTime=0}catch{}resume(true)}changed()});
  player.loop=true;player.preload='auto';setVolume(volume);
  return {select,prepare,resume,recover,setVolume,visibility,state};
 }
 const api={create};if(typeof module!=='undefined')module.exports=api;else root.SurvivorBGM=api;
})(globalThis);
