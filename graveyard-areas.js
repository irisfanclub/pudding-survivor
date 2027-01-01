'use strict';
(function(root){
 const C=typeof module!=='undefined'?require('./catacomb-view'):root.SurvivorCatacombView;
 const P=typeof module!=='undefined'?require('./courtyard-view'):root.SurvivorCourtyardView;
 const scale=.82, center=P.project(1200,1000), w=1672,h=941;
 const rect={x:center.x-w*scale/2,y:center.y-h*scale/2,w:w*scale,h:h*scale};
 const world=(x,y)=>P.inverse(rect.x+x*scale,rect.y+y*scale);
 const pixel=(x,y)=>{const p=P.project(x,y);return {x:(p.x-rect.x)/scale,y:(p.y-rect.y)/scale}};
 // Walkable feet positions, measured against existing illustrated stone surfaces.
 const lands=[[155,190,705,382],[967,190,1517,382],[155,567,705,809],[967,567,1517,809]];
 const bridges=[[685,204,987,249],[680,681,992,737],[273,365,381,590],[1286,365,1394,590]];
 // Inset from the coping of the approved 1619 x 971 arena artwork.
 const floorCorners=[[70,393],[1001,209],[1561,546],[548,826]];
 let arenaBounds;
 function outsideArena(x,y){
  const view=typeof module!=='undefined'?require('./graveyard-perspective'):root.SurvivorGraveyardPerspective;
  const b=arenaBounds||(arenaBounds=view.bounds(api)),p=view.project(x,y);
  const u=(p.x-b.x)*1619/b.w,v=(p.y-b.y)*971/b.h;
  return floorCorners.some(([a,b],i)=>{
   const [c,d]=floorCorners[(i+1)%4];
   return (c-a)*(v-b)<(d-b)*(u-a)
  })
 }
 function blocked(area,x,y,props=[],r=12){
  if(area===1)return props.some(p=>Math.hypot(x-p.x,y-p.y)<p.r+r);
  const p=pixel(x,y);
  if(area===2)return !C.walkable(p);
  return outsideArena(x,y);
 }
 function move(block,ox,oy,x,y){
  const n=Math.max(1,Math.ceil(Math.hypot(x-ox,y-oy)/5)),dx=(x-ox)/n,dy=(y-oy)/n;
  for(let i=0;i<n;i++){if(!block(ox+dx,oy))ox+=dx;if(!block(ox,oy+dy))oy+=dy}
  return {x:ox,y:oy}
 }
 // Bridge-local axes are aligned with the map, not the simulation XY axes.
 // The two banks overlap each deck. Start steering on dry land only.
 const lanes=C.connections.map(({axis,range})=>{
  const a=axis==='x'?0:1,b=1-a,lo=range[b],hi=range[b+2];
  const banks=C.land.filter(r=>r[b]<=lo&&r[b+2]>=hi).sort((r,s)=>r[a]-s[a]);
  return {horizontal:a===0,lo,hi,from:banks[0][a+2],to:banks[1][a]}
 });
 function moveCatacombPlayer(ox,oy,x,y){
  const length=Math.hypot(x-ox,y-oy);
  if(!length)return {x:ox,y:oy};
  const p=pixel(ox,oy),q=pixel(x,y);
  const lane=lanes.find(({horizontal:h,lo,hi,from,to})=>{
   const u=h?p.x:p.y,v=h?p.y:p.x;
   return u>=from-42&&u<=to+42&&v>=lo-36&&v<=hi+36
  });
  // Use the map axes on land too: the world axes run diagonally through walls.
  const {horizontal:h,lo,hi,from,to}=lane||{horizontal:true};
  const point=(u,v)=>h?{x:u,y:v}:{x:v,y:u};
  const free=(u,v)=>C.walkable(point(u,v));
  let u=h?p.x:p.y,v=h?p.y:p.x;
  const steps=Math.ceil(length/2),du=((h?q.x:q.y)-u)/steps,dv=((h?q.y:q.x)-v)/steps;
  const norm=(a,b)=>Math.hypot(h?a:b,(h?b:a)/P.T);
  const speed=norm(du,dv);
  for(let i=0;i<steps;i++){
   let a=du,b=dv;
   const gap=du>0?from-u:u-to;
   const offset=v<lo?lo-v:v>hi?hi-v:0;
   // Soft funnel: catch near misses, never pull a player travelling along
   // the bank or deliberately turning away. Keep the world speed unchanged.
   if(lane&&gap>=0&&gap<32&&offset&&Math.abs(offset)<=16+gap*.25&&
      Math.abs(du)>1e-8&&Math.sign(offset)*dv>=-.08*Math.abs(du)){
    const inward=Math.min(.85, (Math.abs(offset)+.5)/Math.max(gap,1));
    b=Math.sign(offset)*Math.max(Math.sign(offset)*dv,inward*Math.abs(du));
    const k=speed/norm(a,b);a*=k;b*=k;
   }
   if(free(u+a,v+b)){u+=a;v+=b;continue}
   // Follow the tangent of a round post, including a direct hit on its nose.
   // Measure speed before projection so diagonal input never gives a boost.
   const next=point(u+a,v+b);
   const post=C.posts.find(([x,y,r])=>Math.hypot(next.x-x,next.y-y)<r);
   if(post){
    const [cx,cy]=post,nu=u-(h?cx:cy),nv=v-(h?cy:cx);
    const cross=nu*b-nv*a,side=Math.abs(cross)<1e-8?1:Math.sign(cross);
    const k=side*speed/norm(-nv,nu);
    if(free(u-nv*k,v+nu*k)){u-=nv*k;v+=nu*k;continue}
   }
   // Slide at joystick speed along the unobstructed edge. Ignore roundoff
   // when input points exactly into a wall; never invent sideways input.
   const alongU=Math.sign(a)*speed/norm(1,0),alongV=Math.sign(b)*speed/norm(0,1);
   if(Math.abs(a)>1e-8&&free(u+alongU,v)){u+=alongU;continue}
   if(Math.abs(b)>1e-8&&free(u,v+alongV)){v+=alongV;continue}
   if(free(u+a,v))u+=a;
   else if(free(u,v+b))v+=b;
  }
  const out=point(u,v),result=world(out.x,out.y);
  return blocked(2,result.x,result.y)?{x:ox,y:oy}:result
 }
 const start=area=>area===1?{x:1200,y:1000}:area===2?world(470,675):world(835,755);
 const portal=area=>area===1?{x:1200,y:550}:area===2?world(1240,280):null;
 const api={rect,world,pixel,lands,bridges,blocked,move,moveCatacombPlayer,start,portal,scale};
 if(typeof module!=='undefined')module.exports=api;else root.SurvivorGraveyardAreas=api;
})(globalThis);
