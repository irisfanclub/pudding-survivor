'use strict';
(function(root){
 // The approved reference has two ground axes, one rising to the right
 // (about -15 degrees) and the other descending steeply to the right.
 // Relative to v50's map axes: yaw -30 degrees, elevation asin(.48).
 const A=Math.PI/12,C=Math.cos(A),S=Math.sin(A),T=.48;
 const project=(x,y)=>({x:C*x-S*y,y:T*(S*x+C*y)});
 const inverse=(x,y)=>({x:C*x+S*y/T,y:-S*x+C*y/T});
 function input(x,y){const n=Math.min(1,Math.hypot(x,y));if(!n)return {x:0,y:0};const p=inverse(x,y),m=Math.hypot(p.x,p.y);return {x:p.x/m*n,y:p.y/m*n}}
 function viewport(cx,cy,w,h){const l=cx-w/2,r=cx+w/2,t=cy-h/2,b=cy+h/2;
  const visible=(x,y,pad=0)=>{const p=project(x,y);return p.x>=l-pad&&p.x<=r+pad&&p.y>=t-pad&&p.y<=b+pad};
  const edgeDistance=(x,y,dx,dy)=>{const p=project(x,y),d=project(dx,dy);return Math.max(0,Math.min(Math.abs(d.x)<1e-9?Infinity:(d.x>0?r-p.x:l-p.x)/d.x,Math.abs(d.y)<1e-9?Infinity:(d.y>0?b-p.y:t-p.y)/d.y))};
  const ps=[inverse(l,t),inverse(r,t),inverse(r,b),inverse(l,b)],xs=ps.map(p=>p.x),ys=ps.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),visible,edgeDistance}
 }
 const map=(GA,x,y,z=0)=>{const w=GA.world(x,y),p=project(w.x,w.y);return {x:p.x,y:p.y-z*GA.scale}};
 function bounds(GA){const q=[[0,0],[1672,0],[1672,941],[0,941]].map(([x,y])=>map(GA,x,y));let xs=q.map(p=>p.x),ys=q.map(p=>p.y);return {x:Math.min(...xs)-100,y:Math.min(...ys)-210,w:Math.max(...xs)-Math.min(...xs)+200,h:Math.max(...ys)-Math.min(...ys)+350}}
 function draw(scene,GA,area,CV){
  const atlas=scene.textures.get(area===2?'catacomb-atlas':'mausoleum-atlas').getSourceImage(),B=bounds(GA);
  const q=(x,y,z=0)=>map(GA,x,y,z),S=GA.scale;
  // Existing atlas pixels are sampled as textures. Ground and vertical
  // walls use separate meshes; no rotating a flattened background.
  let serial=0;
  function canvas(name,w,h,fn){const key='grave-angle-'+area+'-'+name+'-'+serial++,t=scene.textures.createCanvas(key,Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h)));fn(t.getContext('2d'));t.refresh();t.setFilter(Phaser.Textures.FilterMode.LINEAR);scene.arenaKeys.push(key);return {key,image:t.getSourceImage()}}
  function show(tex,x,y,w,h,d){const o=scene.add.image(x,y,tex.key).setOrigin(0).setDisplaySize(w,h).setDepth(d);scene.arenaViews.push(o);return o}
  if(area===3){
   show({key:'mausoleum-approved'},B.x,B.y,B.w,B.h,-100);
   scene.cameras.main.setBackgroundColor('#211a2b');
   scene.cameras.main.setBounds(B.x,B.y,B.w,B.h);
   return B
  }
  if(area===2){
   const sidePosts=[[[426,533,50],[481,577,33],[529,622,53]],[[490,515,42],[605,607,45]],[[1016,367,51],[1066,411,34],[1113,460,52]],[[1072,347,43],[1191,448,46]]];
   const key='catacomb-approved',original=scene.textures.get(key).getSourceImage();
   const sx=B.w/1619,sy=B.h/972;
   // Project the extra half-width onto the approved painting's transverse axis.
   const lanes=CV.connections.filter(b=>b.axis==='y').map(b=>{
    const a=q(b.range[0],b.y),z=q(b.range[2],b.y);
    return [Math.round((z.x-a.x)*.15/1.3/sx),Math.round((z.y-a.y)*.15/1.3/sy)]
   });
   const sides=[
    [[423,550],[446,560],[468,574],[488,589],[507,608],[530,633]],
    [[490,523],[516,536],[545,557],[573,582],[601,608]],
    [[1016,385],[1036,396],[1058,410],[1078,426],[1095,445],[1112,467]],
    [[1072,358],[1100,373],[1133,399],[1163,427],[1190,452]]
   ];
   const shift=i=>lanes[i>>1].map(v=>i%2?v:-v);
   const move=(points,i)=>points.map(([x,y])=>[x+shift(i)[0],y+shift(i)[1]]);
   // Keep masonry rigid along each rail. Stretch the paving between rails,
   // feathering the displacement into nearby river and landing tiles.
   const widened=canvas('side-decks',1619,972,c=>{
    c.drawImage(original,0,0);
    for(const [i,x0,y0] of [[0,365,450],[2,953,285]]){
     const w=292,h=250,patch=c.getImageData(x0,y0,w,h),out=patch.data,src=out.slice();
     const fields=[i,i+1].map(j=>{
      const d=new Float32Array(w*h).fill(58);
      function stroke(x,y,u,v){
       const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
       for(let k=0;k<=n;k++){
        const a=Math.round(x+(u-x)*k/n)-x0,b=Math.round(y+(v-y)*k/n)-y0;
        for(let yy=Math.max(0,b-58);yy<=Math.min(h-1,b+58);yy++)
         for(let xx=Math.max(0,a-58);xx<=Math.min(w-1,a+58);xx++){
          const ix=yy*w+xx,r=(xx-a)**2+(yy-b)**2;
          if(r<d[ix]*d[ix])d[ix]=Math.sqrt(r);
         }
       }
      }
      const path=move(sides[j],j);
      path.slice(1).forEach(([x,y],k)=>stroke(path[k][0],path[k][1]+11,x,y+11));
      for(const p of sidePosts[j]){
       const [x,y]=move([p],j)[0];stroke(x,y-14,x,y+p[2])
      }
      return d
     });
     const smooth=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)};
     const [dx,dy]=lanes[i>>1];
     for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const ix=y*w+x,a=fields[0][ix],b=fields[1][ix],near=Math.min(a,b);
      if(near>=58)continue;
      const amount=(a>b?1:-1)*smooth((58-near)/37)*smooth((Math.min(x,y,w-1-x,h-1-y)-1)/26)
          *smooth(Math.abs(a-b)/20);
      const u=x-dx*amount,v=y-dy*amount,l=Math.floor(u),t=Math.floor(v),fx=u-l,fy=v-t;
      for(let ch=0;ch<3;ch++){
       const p=4*(t*w+l)+ch;
       out[4*ix+ch]=(1-fy)*((1-fx)*src[p]+fx*src[p+4])+fy*((1-fx)*src[p+4*w]+fx*src[p+4*w+4])
      }
     }
     c.putImageData(patch,x0,y0)
    }
   });
   const src=widened.image;
   show(widened,B.x,B.y,B.w,B.h,-100);
   scene.puddingObstacles=[];
   // Clip the original artwork in its own pixel space. Only the visible
   // foreground edge draws again in front of actors behind its foot line.
   function cut(points,foot){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    const t=canvas('foreground',w,h,c=>{
     c.translate(-x,-y);c.beginPath();points.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.closePath();c.clip();c.drawImage(src,0,0)
    });
    show(t,B.x+x*sx,B.y+y*sy,w*sx,h*sy,B.y+foot*sy);
    scene.puddingObstacles.push({left:B.x+x*sx,right:B.x+(x+w)*sx,top:B.y+y*sy,bottom:B.y+(y+h)*sy});
   }
   function parapet(line){
    for(let i=1;i<line.length;i++){
     const [x,y]=line[i-1],[u,v]=line[i];
     cut([[x,y],[u,v],[u,v+24],[x,y+24]],Math.max(y,v)+29)
    }
   }
   parapet([[650,446],[673,431],[699,418],[721,410],[746,403],[770,399],[793,398]]);
   parapet([[916,678],[943,658],[967,646],[991,637],[1018,629],[1047,625],[1075,624]]);
   // Rear parapets can also hide actors approaching the bridge from the far
   // side. Sample the approved artwork at its native coordinates and sort
   // each short section by its own ground contact, as for near parapets.
   parapet([[591,392],[619,375],[644,366],[672,356],[701,349],[733,342]]);
   parapet([[856,630],[882,612],[909,602],[935,591],[964,580],[1010,570]]);
   sides.forEach((line,i)=>parapet(move(line,i)));
   const shifted=sidePosts.flatMap((list,i)=>list.map(p=>[...move([p],i)[0],p[2]]));
   for(const [x,y,h] of [...[[652,425,54],[707,404,35],[747,396,34],[793,378,52],[920,654,55],[969,632,34],[1015,621,36],[1074,612,55],[591,382,52],[644,357,34],[690,345,34],[735,333,52],[856,620,52],[916,589,34],[963,577,34],[1010,559,52]],...shifted]){
    const w=h<40?11:16;
    cut([[x-w,y],[x,y-8],[x+w,y],[x+w,y+7],[x+w-4,y+10],[x+w-4,y+h-6],[x+w,y+h],[x,y+h+5],[x-w,y+h],[x-w+3,y+10],[x-w,y+7]],y+h+4)
   }
   scene.cameras.main.setBackgroundColor('#211a2b');scene.cameras.main.setBounds(B.x,B.y,B.w,B.h);return B
  }
  function path(c,ps){c.beginPath();ps.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath()}
  function poly(c,ps,fill,stroke){path(c,ps);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.1;c.stroke()}}
  // Affine texture mapping onto any plane, including upright wall faces.
  function face(c,im,sx,sy,sw,sh,p0,p1,p2,shade=0){
   c.save();const p3={x:p1.x+p2.x-p0.x,y:p1.y+p2.y-p0.y};
   path(c,[p0,p1,p3,p2]);c.clip();c.transform(p1.x-p0.x,p1.y-p0.y,p2.x-p0.x,p2.y-p0.y,p0.x,p0.y);
   c.drawImage(im,sx,sy,sw,sh,0,0,1,1);if(shade){c.fillStyle='rgba(16,9,27,'+shade+')';c.fillRect(0,0,1,1)}c.restore()
  }
  // Remove the original isometric diamond projection from the top face.
  // The same real stone artwork is then projected in the new direction.
  const stones=[0,1,2,3,4,5,6,7].map(i=>canvas('tile-'+i,80,80,c=>{
   const col=i%4,row=Math.floor(i/4),base=area===2?71:71,spacing=area===2?114:108,top=[base+col*spacing,(area===2?105:109)+row*91],half=area===2?51:48,dy=32;
   const ax=half,ay=dy,bx=-half,by=dy,det=ax*by-bx*ay;
   c.setTransform(80*by/det,-80*ay/det,-80*bx/det,80*ax/det,0,0);c.translate(-top[0],-top[1]);c.drawImage(atlas,0,0)
  }).image);
  const stone=stones[0],pick=(x,y)=>{const n=Math.abs(Math.floor(x/64)*17+Math.floor(y/64)*31)%13;return stones[n<7?0:n<10?2:n<12?4:3]};
  // Draw world-coordinate geometry into a standalone canvas, with exact
  // screen-space depth. Upright posts/rails never inherit the floor shear.
  function mesh(name,ps,fn,depth){const xs=ps.map(p=>p.x),ys=ps.map(p=>p.y),x=Math.floor(Math.min(...xs))-2,y=Math.floor(Math.min(...ys))-2,w=Math.ceil(Math.max(...xs))-x+3,h=Math.ceil(Math.max(...ys))-y+3;
   const t=canvas(name,w,h,c=>{c.translate(-x,-y);fn(c,x,y)});show(t,x,y,w,h,depth);return t}
  // Recessed scenery continues past the camera limits. All scenery lives
  // behind the existing collision islands and uses their projection.
  function glow(c,p,w,h,color){
   c.save();c.translate(p.x,p.y);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'transparent');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  const hash=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n)};
  function rim(c,a,b,color,width=1){
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  function masonry(c,a,b,d,e,tint){
   c.save();path(c,[a,b,e,d]);c.clip();
   const mix=(u,v,k)=>({x:u.x+(v.x-u.x)*k,y:u.y+(v.y-u.y)*k});
   const rows=Math.max(1,Math.round((d.y-a.y)/17)),cols=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.y-a.y)/36));
   for(let j=0;j<rows;j++){
    const u=mix(a,d,j/rows),v=mix(b,e,j/rows),l=mix(a,d,(j+1)/rows),r=mix(b,e,(j+1)/rows);
    for(let i=-1;i<cols;i++){
     const t=(i+(j%2)*.5)/cols,k=t+1/cols,p=mix(u,v,t),s=mix(u,v,k),f=mix(l,r,t),h=mix(l,r,k);
     const light=hash(i+Math.floor(a.x),j);
     poly(c,[p,s,h,f],tint,'#2a1c39');
     c.save();c.globalAlpha=.24+light*.28;face(c,stones[light>.68?2:0],4,4,70,69,p,s,f,.16);c.restore();
     rim(c,p,s,'rgba(245,195,255,.28)',1.5);rim(c,f,h,'#302039',1.6)
    }
   }
   const shadow=c.createLinearGradient(a.x,a.y,d.x,d.y);
   shadow.addColorStop(0,'#180d2b99');shadow.addColorStop(.28,'#27193311');shadow.addColorStop(1,area===2?'#7d23ba77':'#130c26aa');
   poly(c,[a,b,e,d],shadow);c.restore()
  }
  const below=canvas('outer-vault',1920,1320,c=>{
   const scale=1920/(B.w+1100);
   c.scale(scale,1320/(B.h+900));c.translate(550-B.x,450-B.y);
   c.fillStyle='#352541';c.fillRect(B.x-550,B.y-450,B.w+1100,B.h+900);
   for(let y=-2400;y<3500;y+=150)for(let x=-2400;x<4200;x+=150){
    const p=q(x,y,-166),s=q(x+151,y,-166),d=q(x,y+151,-166);
    if(area===2)face(c,atlas,21+Math.floor(hash(x,y)*3)*159,351,139,131,p,s,d,.64);
    else face(c,pick(x,y),2,2,76,76,p,s,d,.54)
   }
   // Distant tiers with visible recessed arches, pillars and purple light.
   for(let row=-4;row<=5;row++){
    const y=row*410-125;
    for(let i=-17;i<27;i++){
     const x=i*184+(row%2)*92;
     if(area===2&&x<1640&&x+184>40&&y>0&&y<960)continue;
     const a=q(x,y,8),b=q(x+184,y,8),d=q(x,y,-166),e=q(x+184,y,-166);
     poly(c,[a,b,e,d],'#271b37');
     if(area===2)face(c,atlas,918+(i%2===0?0:296),99,145,188,a,b,d,.47);
     else face(c,atlas,i%2===0?1061:918,352,137,159,a,b,d,.48);
     poly(c,[q(x,y-27,8),q(x+184,y-27,8),b,a],'#5b466d','#241b32');
     rim(c,a,b,'#90759c',2);
     glow(c,d,105,32,'#11091ede');
     if((i+row)%3===0){
      const p=q(x+16,y,-62);
      glow(c,p,126,120,'#ac36f497');glow(c,p,27,32,'#ee95ff');
      glow(c,q(x+16,y+32,-166),95,48,'#9432d68a')
     }
    }
   }
   c.fillStyle='rgba(18,12,36,.36)';c.fillRect(B.x-550,B.y-450,B.w+1100,B.h+900);
  });
  show(below,B.x-550,B.y-450,B.w+1100,B.h+900,-125);
  function contact(x,y,w,h,depth=-77,z=0){
   const p=q(x,y,z);mesh('contact',[{x:p.x-w,y:p.y-h},{x:p.x+w*1.6,y:p.y+h*1.7}],c=>{
    glow(c,{x:p.x+w*.25,y:p.y+h*.22},w*1.2,h*1.35,'#180e2abb');glow(c,p,w*.68,h*.6,'#11091df5')
   },depth)
  }
  const wall=(c,x0,y0,x1,y1,z0,z1,color)=>{
   const a=q(x0,y0,z1),b=q(x1,y1,z1),d=q(x0,y0,z0),e=q(x1,y1,z0);poly(c,[a,b,e,d],color,'#392842');
   c.save();c.strokeStyle='#9b82a0';c.lineWidth=1.4;c.beginPath();c.moveTo(a.x,a.y+1);c.lineTo(b.x,b.y+1);c.stroke();c.restore();
   if(z1-z0>12)masonry(c,a,b,d,e,color);
   rim(c,a,b,'#d0abc9',1.3);rim(c,d,e,'#261832',1.6);
  };
  const region=(x0,y0,x1,y1,z)=>[q(x0,y0,z),q(x1,y0,z),q(x1,y1,z),q(x0,y1,z)];
  function floor(name,r,z=0){const [x0,y0,x1,y1]=r,ps=region(...r,z);mesh(name,ps,(c,x,y)=>{
    tileRectLocal(c,r,z,x,y);
    c.save();path(c,ps);c.clip();
    const g=c.createLinearGradient(ps[0].x,ps[0].y,ps[3].x,ps[3].y);
    g.addColorStop(0,'#160f29aa');g.addColorStop(.48,'#25143233');g.addColorStop(1,'#36194466');
    poly(c,ps,g);
    for(let i=0;i<4;i++){
     const a=ps[i],b=ps[(i+1)%4];rim(c,a,b,'#29163266',16);rim(c,a,b,'#cc9fc999',4);
    }
    if(area===3)glow(c,q(836,510),390,183,'#b241fa80');
    c.restore()
   },-90)}
  function tileRectLocal(c,r,z,ox,oy,step=64){const [x0,y0,x1,y1]=r;for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const xx=Math.min(x+step,x1),yy=Math.min(y+step,y1),a=q(x,y,z),b=q(xx,y,z),d=q(x,yy,z);c.save();c.setTransform(1,0,0,1,0,0);const local=p=>({x:p.x-ox,y:p.y-oy});face(c,pick(x,y),2,2,76,76,local(a),local(b),local(d),((Math.floor(x/step)+Math.floor(y/step)*3)%4)*.025);c.restore();poly(c,[a,b,q(xx,yy,z),d],'rgba(0,0,0,0)','#574263')}}
  function block(name,r,z0,z1,depth,colors=['#745d81','#55415f','#967da0']){
   const ps=[...region(...r,z0),...region(...r,z1)];mesh(name,ps,(c)=>{const [x0,y0,x1,y1]=r;wall(c,x0,y1,x1,y1,z0,z1,colors[0]);wall(c,x0,y0,x0,y1,z0,z1,colors[1]);const cap=region(...r,z1);poly(c,cap,colors[2],'#392344');rim(c,cap[3],cap[2],'#efc8df',1.7);rim(c,cap[0],cap[3],'#bf9abd',1.3)},depth);
  }
  function sprite(name,sx,sy,sw,sh,px,py,w,h,z=0,mask=null){const p=q(px,py,z),d=q(px,py).y;
   contact(px,py,w*.62,w*.19,-76,z);
   if(name==='torch'||name==='flame-post'){
    const center=q(px,py,z+h*.73),radius=w*1.55;
    mesh('firelight',[{x:center.x-radius,y:center.y-radius},{x:center.x+radius,y:center.y+radius}],c=>{
     glow(c,center,radius,radius,'#c143ff76');glow(c,p,radius,radius*.4,'#e16eff58')
    },-73)
   }
   const tex=canvas(name,sw,sh,c=>{if(mask){path(c,mask.map(([x,y])=>({x:x-sx,y:y-sy})));c.clip()}c.drawImage(atlas,sx,sy,sw,sh,0,0,sw,sh)});show(tex,p.x-w*S/2,p.y-h*S,w*S,h*S,d)}
  function rail(b){
   const [x0,y0,x1,y1]=b.range,axis=b.axis;
   const len=axis==='x'?x1-x0:y1-y0,n=Math.ceil(len/30);
   const height=(x,y)=>CV.elevation({x:Math.max(x0,Math.min(x1,x)),y:Math.max(y0,Math.min(y1,y))});
   // preserve the entire original walkable corridor. Rails are outside it.
   const r=axis==='x'?[x0,y0-9,x1,y1+9]:[x0-9,y0,x1+9,y1];
   // Sloped bridge deck: tile strips follow the same crest as Iris.
   for(let j=0;j<n;j++){const a=(axis==='x'?x0:y0)+len*j/n,v=(axis==='x'?x0:y0)+len*(j+1)/n,rr=axis==='x'?[a,r[1],v,r[3]]:[r[0],a,r[2],v];
    const z0=height(rr[0],rr[1]),z1=height(rr[2],rr[3]),p0=q(rr[0],rr[1],z0),p1=q(rr[2],rr[1],axis==='x'?z1:z0),p2=q(rr[0],rr[3],axis==='x'?z0:z1),p3=q(rr[2],rr[3],z1);
    const arch=t=>-70+61*Math.sqrt(Math.max(0,1-Math.pow((t-.5)/.39,2))),h0=arch(j/n),h1=arch((j+1)/n);
    const side=axis==='x'?[q(rr[0],rr[3],z0),q(rr[2],rr[3],z1),q(rr[2],rr[3],h1),q(rr[0],rr[3],h0)]:[q(rr[0],rr[1],z0),q(rr[0],rr[3],z1),q(rr[0],rr[3],h1),q(rr[0],rr[1],h0)];
    mesh('bridge-support',[...side,p0,p1,p2,p3],(c,ox,oy)=>{masonry(c,side[0],side[1],side[3],side[2],'#594364');
    const [u,v,m,k]=side,inner=t=>({x:t.x+8,y:t.y-5});
    poly(c,[k,m,inner(m),inner(k)],'#29162f','#211329');
    rim(c,k,m,'#b68abd',3);rim(c,u,v,'#e1b7dc',2);c.save();c.setTransform(1,0,0,1,0,0);const l=p=>({x:p.x-ox,y:p.y-oy});face(c,stone,2,2,76,76,l(p0),l(p1),l(p2));c.restore();poly(c,[p0,p1,p3,p2],'rgba(0,0,0,0)','#564365')},-75)
   }
   for(const edge of [0,1])for(let j=0;j<n;j++){
    const a=(axis==='x'?x0:y0)+len*j/n,v=(axis==='x'?x0:y0)+len*(j+1)/n;
    const rr=axis==='x'?[a,edge?y1+1:y0-9,v,edge?y1+9:y0-1]:[edge?x1+1:x0-9,a,edge?x1+9:x0-1,v],mx=(rr[0]+rr[2])/2,my=(rr[1]+rr[3])/2,z=height(mx,my);
    block('rail',rr,z+6,z+23,q(mx,my).y);
    if(j===0||j===n-1||j%3===0){const pr=axis==='x'?[mx-10,edge?y1+1:y0-17,mx+10,edge?y1+17:y0-1]:[edge?x1+1:x0-17,my-10,edge?x1+17:x0-1,my+10];contact(mx,my,16,6,-74,z);block('post',pr,z,z+42,q(mx,my).y+.5,['#786389','#594666','#aa91b4']);
     const lip=[pr[0]-2,pr[1]-2,pr[2]+2,pr[3]+2];
     block('post-cap',lip,z+36,z+44,q(mx,my).y+.65,['#a785ad','#664a75','#cfaed1']);
     block('post-foot',lip,z,z+7,q(mx,my).y+.6)
    }
   }
  }
  if(area===2){
   // Water is lower than the land by 70 units. Four existing islands
   // and exactly four existing bridge corridors remain in the same locations.
   const water=[-55,30,1720,980],ps=region(...water,-70);
   mesh('river',ps,(c,ox,oy)=>{const [x0,y0,x1,y1]=water;for(let y=y0;y<y1;y+=142)for(let x=x0;x<x1;x+=142){const xx=Math.min(x+142,x1),yy=Math.min(y+142,y1),l=p=>({x:p.x-ox,y:p.y-oy});c.save();c.setTransform(1,0,0,1,0,0);face(c,atlas,21,350,140,133,l(q(x,y,-70)),l(q(xx,y,-70)),l(q(x,yy,-70)),.32);c.restore()}},-100);
   for(const r of CV.land){const [x0,y0,x1,y1]=r,rr=[x0-12,y0-12,x1+12,y1+12];block('bank',rr,-70,0,-95);floor('island',rr);
    const bank=region(...rr,-70);mesh('bank-reflection',bank,c=>{
     for(const [a,b] of [[bank[3],bank[2]],[bank[0],bank[3]]]){
      c.save();c.shadowColor='#c144ff';c.shadowBlur=14;rim(c,a,b,'#d67aff',3);c.restore()
     }
    },-96)}
   for(const b of CV.connections)rail(b);
   // Preserve back ossuary wall, corner pillars and tombs from original
   // artwork. Existing atlas decorations are kept outside walkable cells.
   for(const [x,y] of [[92,173],[944,173]])for(let i=0;i<3;i++){
    const a=q(x+i*200,y,145),b=q(x+(i+1)*200,y,145),d=q(x+i*200,y,0),e=q(x+(i+1)*200,y,0);
    mesh('ossuary-wall',[a,b,d,e],(c,ox,oy)=>{const l=p=>({x:p.x-ox,y:p.y-oy});c.save();c.setTransform(1,0,0,1,0,0);face(c,atlas,915+i*145,98,145,191,l(a),l(b),l(d));c.restore()},-74)
   }
   for(const [x,y] of [[99,826],[1569,826]])sprite('pillar',920,345,90,150,x,y,70,118,0,[[925,357],[962,345],[997,355],[1000,442],[1008,475],[995,492],[920,491],[920,464],[927,444]]);
   for(const [x,y] of [[705,206],[967,206],[698,682],[979,682],[265,377],[371,575],[1303,377],[1406,575]])sprite('flame-post',1036,854,62,141,x,y,34,77,0,[[1050,855],[1062,849],[1080,859],[1090,878],[1098,897],[1097,916],[1085,927],[1086,985],[1047,992],[1041,982],[1048,923],[1039,912],[1037,898],[1045,879]]);
   for(const [x,y] of [[230,826],[1450,826]])sprite('tomb',1030,535,90,137,x,y,80,122,0,[[1043,563],[1065,536],[1096,541],[1118,562],[1091,669],[1037,657]]);
   for(const [x,y] of [[98,180],[1569,180],[98,826],[1569,826],[600,382],[1060,382],[620,542],[1050,542]])sprite('rubble',1274,670,88,81,x,y,54,49,0,[[1283,715],[1299,685],[1325,671],[1347,678],[1362,711],[1353,742],[1319,751],[1276,743]]);
  }else{
   // 2-3: keep the original rectangular playable floor, central seal and
   // mausoleum backdrop, but give them the same physical ground projection.
   const r=[138,285,1534,865];block('arena-base',r,-48,0,-95);floor('arena-floor',r);
   contact(836,321,183,44,-81);
   const center=[836,510],rx=318,ry=205,rr=[center[0]-rx,center[1]-ry,center[0]+rx,center[1]+ry],ps=region(...rr,1);
   mesh('seal',ps,(c,ox,oy)=>{c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';const l=p=>({x:p.x-ox,y:p.y-oy});const im=canvas('seal-texture',230,205,d=>{d.drawImage(atlas,460,94,230,205,0,0,230,205);const z=d.getImageData(0,0,230,205);for(let i=0;i<z.data.length;i+=4){const R=z.data[i],G=z.data[i+1],B=z.data[i+2];z.data[i+3]=Math.max(0,Math.min(255,(R-G-15)*2.2+(B-G-22)*1.1))}d.putImageData(z,0,0)}).image;face(c,im,0,0,230,205,l(ps[0]),l(ps[1]),l(ps[3]));c.restore()},-85);
   for(let i=0;i<6;i++){const x=138+i*225,y=285,a=q(x,y,170),b=q(x+225,y,170),d=q(x,y,0),e=q(x+225,y,0);mesh('wall',[a,b,d,e],(c,ox,oy)=>{const l=p=>({x:p.x-ox,y:p.y-oy});c.save();c.setTransform(1,0,0,1,0,0);face(c,atlas,i%2?1061:918,350,140,166,l(a),l(b),l(d));c.restore()},-74)}
   // The existing dragon sarcophagus and staircase stay at the far end.
   const coffin=canvas('sarcophagus-source',346,197,c=>{path(c,[[970,207],[1010,155],[1045,155],[1059,127],[1087,123],[1135,102],[1190,110],[1241,126],[1268,154],[1308,206],[1302,289],[970,289]].map(([x,y])=>({x:x-965,y:y-100})));c.clip();c.drawImage(atlas,965,100,346,197,0,0,346,197)});
   const ca=q(650,307,196),cb=q(1022,307,196),cd=q(650,307,0),ce=q(1022,307,0);
   mesh('sarcophagus',[ca,cb,cd,ce],(c,ox,oy)=>{const l=p=>({x:p.x-ox,y:p.y-oy});c.save();c.setTransform(1,0,0,1,0,0);face(c,coffin.image,0,0,346,197,l(ca),l(cb),l(cd));c.restore()},q(836,307).y);

   for(let i=0;i<4;i++)block('altar-step',[650,307+i*10,1022,319+i*10],0,38-i*9,q(836,319+i*10).y,['#897296','#604e72','#aa91b4']);
   for(const [x,y] of [[238,300],[1434,300],[238,840],[1434,840]])sprite('pillar',452,351,96,171,x,y,75,134,0,[[459,356],[535,352],[546,365],[541,384],[536,485],[546,506],[535,519],[457,519],[452,505],[461,482],[463,376]]);
   for(const [x,y] of [[586,290],[1086,290],[155,810],[1517,810]])sprite('torch',36,568,86,149,x,y,74,128,0,[[72,570],[86,586],[91,608],[105,632],[119,650],[117,665],[109,674],[109,711],[44,716],[38,705],[47,672],[40,663],[38,649],[52,634],[52,611],[66,593]]);
  }
  scene.cameras.main.setBackgroundColor('#211a2b');scene.cameras.main.setBounds(B.x,B.y,B.w,B.h);return B
 }
 // Puddings have a small footprint but must clear the entire visible foreground
 // silhouette. Keep the original position if it already fits; otherwise search
 // the nearest clear point in the same walkable corridor.
 function puddingPoint(GA,CV,p){const q=project(p.x,p.y);return {x:q.x,y:q.y-CV.elevation(GA.pixel(p.x,p.y))*GA.scale}}
 function placePudding(GA,CV,p,others,obstacles){
  const origin=project(p.x,p.y), nearby=others.map(o=>puddingPoint(GA,CV,o));
  function fits(x,y){
   const w=inverse(x,y);
   if(GA.blocked(2,w.x,w.y))return null;
   for(const [dx,dy] of [[-16,0],[16,0],[0,-6],[0,6],[-12,-5],[12,5],[-12,5],[12,-5]]){
    const q=inverse(x+dx,y+dy);if(GA.blocked(2,q.x,q.y))return null;
   }
   const q=puddingPoint(GA,CV,w);
   if(obstacles.some(b=>q.x+20>b.left&&q.x-20<b.right&&q.y+15>b.top&&q.y-22<b.bottom))return null;
   if(nearby.some(b=>Math.abs(q.x-b.x)<38&&Math.abs(q.y-b.y)<31))return null;
   return w
  }
  function connected(w){
   const n=Math.max(1,Math.ceil(Math.hypot(w.x-p.x,w.y-p.y)/8));
   for(let i=1;i<n;i++)if(GA.blocked(2,p.x+(w.x-p.x)*i/n,p.y+(w.y-p.y)*i/n))return false;
   return true
  }
  const original=fits(origin.x,origin.y);if(original)return original;
  let fallback=null;
  for(let r=10;r<=260;r+=10){
   const count=Math.ceil(2*Math.PI*r/10);
   for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count,w=fits(origin.x+Math.cos(a)*r,origin.y+Math.sin(a)*r);
    if(w){if(connected(w))return w;fallback??=w}
   }
  }
  if(fallback)return fallback;
  // Extremely crowded drops: use the nearest remaining clear walkable tile.
  let best=null,distance=Infinity;
  for(const rect of CV.land)for(let y=rect[1]+20;y<rect[3]-20;y+=24)for(let x=rect[0]+20;x<rect[2]-20;x+=24){
   const w=GA.world(x,y),s=project(w.x,w.y),d=Math.hypot(s.x-origin.x,s.y-origin.y);
   if(d<distance&&fits(s.x,s.y)){best=w;distance=d}
  }
  return best||p
 }
 const api={A,C,S,T,project,inverse,input,viewport,map,bounds,draw,puddingPoint,placePudding};if(typeof module!=='undefined')module.exports=api;else root.SurvivorGraveyardPerspective=api;
})(globalThis);
