'use strict';
(function(root){
 // Keep a single, gesture-authorized media element for every screen and run.
 function create(player,{volume=1,notify=()=>{},fallback=()=>null,isHidden=()=>false}={}){
  let requested=null,track=null,epoch=0,pending=null,timer=null,failures=0,failure='',hidden=false,level=1,needsLoad=false;
  const clear=()=>{if(timer!==null)clearTimeout(timer);timer=null};
  const visible=()=>!hidden&&!isHidden();
  const allowed=()=>!!track&&level>0&&visible();
  const invalidate=()=>{epoch++;clearTimeout(watch);pending=null;clear()};
  const state=()=>({track,requested,pending:!!pending,failure,playing:!!track&&!player.paused&&!player.error&&player.readyState>=2&&!player.seeking});
  const changed=()=>notify(state());
  const later=(fn,ms)=>{clear();const id=epoch;timer=setTimeout(()=>{timer=null;if(id===epoch)fn()},ms)};
  // Some mobile players remain "playing" with a frozen media clock.
  let watch=null;
  function monitor(){
   clearTimeout(watch);watch=null;
   if(!allowed()||failure||pending)return;
   const id=epoch,pos=player.currentTime;
   watch=setTimeout(()=>{
    if(id!==epoch||!allowed()||failure||pending)return;
    if(player.paused){resume();return}
    if(player.currentTime===pos){failed('PlaybackTimeout');return}
    failures=0;monitor();
   },8000);
   watch?.unref?.();
  }
  function stop(){invalidate();player.pause();}
  function load(){
   invalidate();player.pause();player.src=track;player.loop=true;player.preload='auto';needsLoad=false;
   // Explicitly reset MediaError and any outstanding play promise, even for the same URL.
   player.load();
  }
  function failed(name){
   invalidate();failure=name;needsLoad=name!=='NotAllowedError';player.pause();changed();
   if(!allowed()||name==='NotAllowedError')return;
   if(++failures<=2){later(()=>resume(),150*failures);return}
   const substitute=fallback(requested);
   if(substitute&&track===requested&&name!=='AbortError'){
    track=substitute;failures=0;failure='';needsLoad=true;resume();
   }
  }
  function resume(force=false){
   if(!allowed())return;
   if(force&&failure){failures=0;clear();if(failure!=='NotAllowedError')needsLoad=true}
   if(pending||timer!==null)return;
   if(failure&&failures>2&&!force)return;
   if(player.error)needsLoad=true;
   if(needsLoad){try{load()}catch(e){failed(e?.name||'LoadError');return}}
   if(!player.paused&&!failure){if(watch===null)monitor();changed();return}
   failure='';
   const id=epoch,attempt={};pending=attempt;
   try{
    const promise=player.play();
    // A stuck play promise must not block all subsequent gestures or runs.
    later(()=>{if(pending===attempt)failed('PlaybackTimeout')},8000);
    Promise.resolve(promise).then(()=>{
     if(id!==epoch||pending!==attempt)return;
     pending=null;clear();failure='';monitor();changed();
    },e=>{
     if(id!==epoch||pending!==attempt)return;
     failed(e?.name||'PlaybackError');
    });
   }catch(e){if(id===epoch&&pending===attempt)failed(e?.name||'PlaybackError')}
   changed();
  }
  function select(next){
   if(requested===next){resume(true);changed();return}
   stop();requested=track=next;failure='';failures=0;needsLoad=!!next;
   if(next){
    // Load muted/hidden tracks too, so a later gesture starts the intended track.
    try{load()}catch(e){failed(e?.name||'LoadError')}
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
   failure='';if(!pending)clear();changed();
  });
  for(const event of ['waiting','stalled']){
   player.addEventListener(event,()=>{
    if(allowed()&&!pending&&!player.paused&&timer===null)
     later(()=>{if(allowed()&&!player.paused&&player.readyState<3)failed('PlaybackTimeout')},8000);
    changed();
   });
  }
  player.addEventListener('pause',()=>{
   if(allowed()&&!needsLoad&&player.paused&&!failure&&!pending&&!player.ended){
    clearTimeout(watch);watch=null;later(()=>resume(),250);
   }
   changed();
  });
  for(const event of ['seeking','emptied','timeupdate','volumechange','loadeddata','canplay'])player.addEventListener(event,changed);
  // Native looping is preferred. Recover if the browser reports a genuine end.
  player.addEventListener('ended',()=>{if(allowed()&&player.ended){try{player.currentTime=0}catch{}resume(true)}changed()});
  player.loop=true;player.preload='auto';setVolume(volume);
  return {select,resume,setVolume,visibility,state};
 }
 const api={create};if(typeof module!=='undefined')module.exports=api;else root.SurvivorBGM=api;
})(globalThis);
