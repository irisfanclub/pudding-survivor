'use strict';
(function(root){
 // 2-2 uses the existing composed arena artwork rather than rebuilding
 // the room from independently stretched tiles. All coordinates are in its
 // 1672 x 941 map pixels, before the common orthographic camera.
 const W=1672,H=941;
 const connections=[
  {axis:'x',x:836,y:259,range:[706,210,966,302]},
  {axis:'x',x:836,y:741,range:[695,690,977,786]},
  {axis:'y',x:330,y:470,range:[255.6,362,380.4,575]},
  {axis:'y',x:1350,y:470,range:[1296.5,362,1413.5,575]}
 ];
 const land=[[104,185,715,376],[956,185,1564,376],[104,548,714,819],[958,548,1564,819]];
 const inside=(p,b)=>p.x>=b[0]&&p.x<=b[2]&&p.y>=b[1]&&p.y<=b[3];
 // Only the deck becomes wider. Outside the former near-post footprints,
 // the original floor is preserved. The near components move forward by 56
 // map pixels; their stone height and camera angle do not change.
 const EXTRA=56;
 function elevation(p){
  for(const b of connections)if(b.axis==='x'&&inside(p,b.range)){
   const half=p.x<b.x?b.x-b.range[0]:b.range[2]-b.x;
   if(p.x<=b.range[0]||p.x>=b.range[2])return 0;
   return 14*Math.cos(Math.PI*.5*(p.x-b.x)/half);
  }
  return 0;
 }
 // The bridge posts are obstacles only where they touch the ground, not
 // throughout their tall visible silhouettes.
 const posts=[
  [719,361,22],[963,361,22],[711,865,22],[979,865,22],
  [222,568,24],[409,568,24],[1268,568,24],[1450,568,24],
  [232,405,19],[437,405,19],[1233,405,19],[1437,405,19]
 ];
 function walkable(p){
  return (land.some(r=>inside(p,r))||connections.some(b=>inside(p,b.range)))&&
   !posts.some(([x,y,r])=>Math.hypot(x-p.x,y-p.y)<r);
 }
 function draw(scene,GA){
  const source=scene.textures.get('catacomb-arena').getSourceImage(),r=GA.rect,S=GA.scale;
  const depth=y=>r.y+y*S;
  const add=(tex,x,y,w,h,d)=>{
   const a=scene.add.image(r.x+x*S,r.y+y*S,tex).setOrigin(0).setDisplaySize(w*S,h*S).setDepth(d);
   scene.arenaViews.push(a);return a
  };
  function canvas(key,w,h,fn){
   const t=scene.textures.createCanvas(key,Math.ceil(w),Math.ceil(h));fn(t.getContext('2d'));
   t.refresh();t.setFilter(Phaser.Textures.FilterMode.LINEAR);scene.arenaKeys.push(key);return t
  }
  function path(c,points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
  const layers=[];
  function layer(name,points,ground,foreground=false,dy=0){
   const poly=points.map(([x,y])=>[x,y+dy]);
   const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
   const x=Math.floor(Math.min(...xs)),y=Math.floor(Math.min(...ys)),w=Math.ceil(Math.max(...xs))-x,h=Math.ceil(Math.max(...ys))-y;
   const key='catacomb-'+name;
   canvas(key,w,h,c=>{c.translate(-x,-y);path(c,poly);c.clip();c.drawImage(source,0,dy)});
   add(key,x,y,w,h,foreground?depth(ground):-80);
   layers.push({name,poly,depth:foreground?ground:-80});
  }
  // Source map geometry, matching the illustrated curve and post outlines.
  const horizontal=[
   {name:'north',deck:[[714,202],[756,179],[796,166],[837,164],[877,168],[920,180],[962,205],[962,277],[916,254],[837,242],[755,255],[714,282]],
    back:[[739,189],[764,176],[795,167],[837,164],[881,169],[919,181],[943,192],[943,204],[919,191],[879,181],[837,176],[795,180],[764,188],[739,202]],
    front:[[736,253],[760,240],[796,231],[837,229],[877,231],[911,239],[945,253],[945,279],[916,269],[881,260],[837,257],[795,260],[760,269],[736,283]],
    posts:[[[696,216],[741,213],[746,222],[746,249],[741,253],[741,291],[746,297],[742,302],[698,302],[695,296],[695,255],[693,247],[693,225]],[[942,215],[981,217],[989,226],[989,252],[983,257],[983,293],[988,298],[983,303],[943,303],[938,297],[941,255],[938,249],[938,225]]]},
   {name:'south',deck:[[704,684],[756,662],[797,645],[838,641],[881,645],[919,660],[966,681],[966,772],[916,751],[837,736],[756,750],[704,777]],
    back:[[735,672],[764,655],[798,645],[838,641],[880,646],[916,658],[945,674],[945,686],[916,670],[880,660],[838,655],[797,658],[764,670],[735,686]],
    front:[[730,747],[760,735],[799,726],[837,723],[880,726],[917,736],[949,749],[949,776],[917,767],[879,756],[837,751],[798,756],[760,765],[730,779]],
    posts:[[[681,703],[724,701],[734,710],[734,744],[727,752],[727,791],[733,800],[726,806],[682,806],[676,800],[680,752],[676,743],[676,716]],[[952,703],[996,704],[1004,714],[1004,743],[997,752],[997,794],[1003,801],[995,806],[953,806],[947,800],[950,752],[946,743],[946,716]]]}
  ];
  // Clean the old near-post locations with adjacent parts of the same
  // original floor. Only the narrow pillar silhouette is replaced.
  const repairOffsets=[[[-150,24],[149,25]],[[-157,-26],[67,21]]];
  const repairs=[];
  for(const [n,b] of horizontal.entries())b.posts.forEach((p,i)=>{
   const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),x=Math.min(...xs)-10,y=Math.min(...ys)-7,w=Math.max(...xs)-x+10,h=Math.max(...ys)-y+9;
   const [dx,dy]=repairOffsets[n][i],key='catacomb-floor-repair-'+n+'-'+i;
   const patch=canvas(key,w,h,c=>{
    c.drawImage(source,x+dx,y+dy,w,h,0,0,w,h);
    c.globalCompositeOperation='destination-in';
    const gx=c.createLinearGradient(0,0,w,0);gx.addColorStop(0,'transparent');gx.addColorStop(10/w,'#fff');gx.addColorStop(1-10/w,'#fff');gx.addColorStop(1,'transparent');c.fillStyle=gx;c.fillRect(0,0,w,h);
    const gy=c.createLinearGradient(0,0,0,h);gy.addColorStop(0,'transparent');gy.addColorStop(7/h,'#fff');gy.addColorStop(1-8/h,'#fff');gy.addColorStop(1,'transparent');c.fillStyle=gy;c.fillRect(0,0,w,h);
   });
   repairs.push({patch,x,y,w,h})
  });
  canvas('catacomb-floor',W,H,c=>{
   c.drawImage(source,0,0);
   for(const {patch,x,y,w,h} of repairs)c.drawImage(patch.getSourceImage(),x,y,w,h)
  });
  add('catacomb-floor',0,0,W,H,-100);
  const lineY=(line,x)=>{
   for(let i=1;i<line.length;i++)if(x<=line[i][0]){
    const [a,b]=line[i-1],[u,v]=line[i];return b+(v-b)*(x-a)/(u-a)
   }
   return line[line.length-1][1]
  };
  const walkSurfaces=[
   {rear:[[736,202],[764,188],[795,179],[837,176],[881,181],[919,191],[946,204]],front:[[736,253],[760,240],[796,231],[837,229],[877,231],[911,239],[946,253]]},
   {rear:[[730,686],[764,670],[798,658],[838,655],[880,660],[916,670],[950,687]],front:[[730,747],[760,735],[799,726],[837,723],[880,726],[917,736],[950,749]]}
  ];
  for(const [n,b] of horizontal.entries()){
   const {rear,front}=walkSurfaces[n],x0=rear[0][0],x1=rear[rear.length-1][0],top=Math.min(...rear.map(p=>p[1])),bottom=Math.max(...front.map(p=>p[1]))+EXTRA;
   const key='catacomb-'+b.name+'-wide-deck';
   canvas(key,x1-x0,bottom-top+1,c=>{
    // Expand just the stone walkway between the original rear and near
    // rail. Sampling each column follows the arch without skewing the floor.
    for(let x=x0;x<x1;x++){
     const a=lineY(rear,x+.5),z=lineY(front,x+.5);
     const mid=a+(z-a)*.50,span=z-a;
     // Repeat one usable stone row to keep the tile aspect ratio, rather
     // than making every stone twice as tall.
     c.drawImage(source,x,a,1,mid-a,x-x0,a-top,1,mid-a+1);
     c.drawImage(source,x,a+span*.20,1,span*.60,x-x0,mid-top,1,EXTRA+1);
     c.drawImage(source,x,mid,1,z-mid,x-x0,mid-top+EXTRA,1,z-mid+1);
    }
   });
   add(key,x0,top,x1-x0,bottom-top+1,-78);
   // The rear rail stays at the original height and the near parapet/stone
   // arch and pillars move as independent, depth-sorted sprites.
   layer(b.name+'-rear-rail',b.back,0);
   const g=Math.max(...b.front.map(([,y])=>y))+EXTRA;
   layer(b.name+'-front-rail',b.front,g,true,EXTRA);
   b.posts.forEach((p,i)=>layer(b.name+'-front-pillar-'+i,p,Math.max(...p.map(([,y])=>y))+EXTRA,true,EXTRA));
  }
  // The vertical bridges remain the original size and angle. Segment the
  // side rails by their bases so a character can walk in front of each post.
  const vertical=[
   {name:'west',deck:[[263,411],[436,401],[421,544],[237,558]],
    left:[[267,407],[284,408],[272,432],[260,458],[250,486],[248,514],[233,517],[239,483],[249,453],[259,428]],
    right:[[417,405],[433,403],[422,428],[411,454],[400,486],[398,519],[379,518],[386,487],[396,459],[407,430]],
    posts:[[[202,505],[213,501],[243,500],[252,511],[251,534],[246,538],[245,575],[238,580],[204,579],[197,572],[199,535],[194,529],[194,514]],[[367,507],[381,500],[403,502],[418,513],[417,534],[412,539],[412,574],[404,580],[371,580],[363,575],[365,538],[360,531],[360,516]]]},
   {name:'east',deck:[[1233,405],[1406,401],[1450,555],[1269,559]],
    left:[[1232,406],[1247,407],[1264,432],[1280,462],[1296,490],[1304,519],[1285,519],[1279,490],[1264,463],[1249,433]],
    right:[[1386,405],[1405,405],[1420,430],[1434,459],[1448,489],[1457,519],[1438,520],[1430,491],[1415,460],[1400,432]],
    posts:[[[1254,506],[1267,500],[1291,501],[1307,511],[1308,535],[1303,539],[1304,574],[1297,580],[1264,579],[1255,573],[1256,539],[1250,532],[1250,513]],[[1427,506],[1442,500],[1464,502],[1480,514],[1480,534],[1475,540],[1475,575],[1468,580],[1435,580],[1425,574],[1427,539],[1421,531],[1421,513]]]}
  ];
  for(const b of vertical){
   layer(b.name+'-deck',b.deck,0,false);
   // Feet behind the rail are naturally occluded. The front-most pillar
   // stays separate from the small raised rail.
   for(const [name,poly] of [['left',b.left],['right',b.right]]){
    // Clip the original outline into short depth bands.
    const ys=poly.map(p=>p[1]);
    for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y+=16){
     // Sutherland-Hodgman clip against the two horizontal boundaries.
     const clip=(p,value,keep)=>{const o=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],ia=keep(a[1],value),ib=keep(b[1],value);if(ia)o.push(a);if(ia!==ib){const t=(value-a[1])/(b[1]-a[1]);o.push([a[0]+(b[0]-a[0])*t,value])}}return o};
     const section=clip(clip(poly,y,(a,b)=>a>=b),y+16,(a,b)=>a<=b);
     if(section.length>=3)layer(b.name+'-'+name+'-'+y,section,y+19,true);
    }
   }
   b.posts.forEach((p,i)=>layer(b.name+'-front-pillar-'+i,p,Math.max(...p.map(([,y])=>y)),true));
  }
  scene.cameras.main.setBackgroundColor('#211a2b');
  scene.cameras.main.setBounds(r.x-190,r.y-190,r.w+380,r.h+380);
  return layers;
 }
 const api={land,connections,posts,walkable,elevation,draw};
 if(typeof module!=='undefined')module.exports=api;else root.SurvivorCatacombView=api;
})(globalThis);
