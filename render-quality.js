'use strict';
// Display density affects only raster pixels. All positions and input remain CSS/world units.
(function(root){
 function plan(w,h,dpr=1,{legacy=false,canvas=false}={}){
  w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
  // 2x supersampling for typical displays, bounded by pixel and texture budgets.
  const budget=canvas?5500000:6400000;
  const scale=!legacy&&w*h*4<=budget&&Math.max(w,h)*2<=4096?2:1;
  return {width:w,height:h,scale,bufferWidth:w*scale,bufferHeight:h*scale};
 }
 function camera(w,h,scale,x,y,world){
  const zoom=Math.max(.78,Math.min(1.35,w/470,h/630));
  const vw=w/zoom,vh=h/zoom;
  return {zoom,renderZoom:zoom*scale,x:Math.max(0,Math.min(Math.max(0,world.w-vw),x-vw/2)),y:Math.max(0,Math.min(Math.max(0,world.h-vh),y-vh/2)),w:vw,h:vh};
 }
 const api={plan,camera};if(typeof module==='object'&&module.exports)module.exports=api;else root.SurvivorRenderQuality=api;
})(globalThis);
