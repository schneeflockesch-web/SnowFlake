'use strict';
/* Отрисовка: приглушённая «нарисованная» зима. Земля кэшируется кусками, постройки объектов — спрайтами.
   При сильном отдалении включается обзорная карта. */
const cv=document.getElementById('cv');
let ctx=cv.getContext('2d',{alpha:false});          // портреты карточек временно подменяют холст
const cam={x:10,y:54,z:28,w:1,h:1,dpr:1};
const CH=16, CPX=32, OV=4;
const R={chunks:new Map(),borders:[],over:document.createElement('canvas'),sprites:null,quality:2,fx:null,feet:null,flakes:[],t:0};
function pool(n){const items=Array.from({length:n},()=>({t:0,m:1,k:'',x:0,y:0,x2:0,y2:0,r:0}));let i=0;
  return {items,get(){const p=items[i];i=(i+1)%n;return p;},clear(){for(const p of items)p.t=0;}};}
R.fx=pool(BALANCE_CONFIG.limits.effects); R.feet=pool(BALANCE_CONFIG.limits.footprints);
const shellsFx=pool(BALANCE_CONFIG.limits.projectiles);
for(let i=0;i<BALANCE_CONFIG.limits.snowflakes;i++)R.flakes.push({x:Math.random(),y:Math.random(),s:1+Math.random()*1.6,v:.03+Math.random()*.05});

EV.fx=(k,x,y,r,x2,y2)=>{if(k==='boom')addDecal(x,y,r);if(!onScreen(x,y,6))return;const p=R.fx.get();p.k=k;p.x=x;p.y=y;p.r=r;p.x2=x2;p.y2=y2;p.t=p.m=k==='boom'?.45:k==='flank'?.8:.12;};
EV.shell=(x,y,x2,y2)=>{const p=shellsFx.get();p.x=x;p.y=y;p.x2=x2;p.y2=y2;p.t=p.m=.6;};
EV.territory=()=>{};                    // цвета границ берутся заново каждый кадр

const decals=[];                          // воронки и остовы техники
function addDecal(x,y,r){decals.push({x,y,r,t:G.time,a:Math.random()*6.3});if(decals.length>160)decals.shift();}
function onScreen(x,y,pad=2){return Math.abs(x-cam.x)<cam.w/cam.z/2+pad&&Math.abs(y-cam.y)<cam.h/cam.z/2+pad;}
/* ниже этого масштаба — обзорная карта (и слишком много кусков земли не помещается в память) */
const detailZoom=()=>Math.max(11,Math.sqrt(cam.w*cam.h/(256*40)));
const isOverview=()=>cam.z<detailZoom();
const fitZoom=()=>Math.min(cam.w/MW,cam.h/MH);
function clampCam(){
  cam.z=Math.max(fitZoom(),Math.min(64,cam.z));
  const hw=cam.w/cam.z/2,hh=cam.h/cam.z/2;
  cam.x=hw*2>=MW?MW/2:Math.max(hw,Math.min(MW-hw,cam.x));
  cam.y=hh*2>=MH?MH/2:Math.max(hh,Math.min(MH-hh,cam.y));
}
const toWorld=(sx,sy)=>{const r=cv.getBoundingClientRect();return [cam.x+(sx-r.left-cam.w/2)/cam.z,cam.y+(sy-r.top-cam.h/2)/cam.z];};
const toScreen=(x,y)=>{const r=cv.getBoundingClientRect();return [r.left+cam.w/2+(x-cam.x)*cam.z,r.top+cam.h/2+(y-cam.y)*cam.z];};
function resize(){
  const el=cv.parentNode;cam.w=Math.max(1,el.clientWidth);cam.h=Math.max(1,el.clientHeight);
  cam.dpr=Math.min(window.devicePixelRatio||1,R.quality>1?2:R.quality>0?1.25:.8);
  cv.width=Math.round(cam.w*cam.dpr);cv.height=Math.round(cam.h*cam.dpr);
  if(G)clampCam();
}

/* ---------- земля ---------- */
const hash=(x,y,s=0)=>{let h=Math.imul(x+101*s,374761393)^Math.imul(y+17,668265263);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0;};
const frac=(x,y,s)=>(hash(x,y,s)%1000)/1000;
const tileAt=(x,y)=>inMap(x,y)?MAP.tiles[idx(x,y)]:T.SNOW;
function resetWorld(){decals.length=0;R.chunks.clear();R.fx.clear();R.feet.clear();shellsFx.clear();R.sprites??=makeSprites();buildBorders();paintOverview();}
/* слой из пересекающихся кругов даёт мягкие природные очертания */
function blobLayer(g,x0,y0,type,radius,color,jit=.18,only){
  g.fillStyle=color;g.beginPath();
  for(let y=y0-2;y<y0+CH+2;y++)for(let x=x0-2;x<x0+CH+2;x++){
    if(!type(tileAt(x,y))||(only&&!only(x,y)))continue;
    const px=(x-x0+.5+(frac(x,y,1)-.5)*jit)*CPX,py=(y-y0+.5+(frac(x,y,2)-.5)*jit)*CPX,r=radius*CPX*(.92+frac(x,y,3)*.18);
    g.moveTo(px+r,py);g.arc(px,py,r,0,7);
  }
  g.fill();
}
function glow(g,x,y,r,color,a){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(${color},${a})`);q.addColorStop(1,`rgba(${color},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}
const wet=t=>t===T.WATER||t===T.ICE||t===T.BRIDGE||t===T.ICEROAD;
function roads(g,x0,y0){
  const path=new Path2D(), road=(x,y)=>{const t=tileAt(x,y);return t===T.ROAD||t===T.BRIDGE||t===T.RAIL||t===T.ICEROAD;};
  for(let y=y0-2;y<y0+CH+2;y++)for(let x=x0-2;x<x0+CH+2;x++){
    if(tileAt(x,y)!==T.ROAD)continue;
    /* узел дороги тянется к соседям — ступеньки по клеткам превращаются в плавные изгибы */
    const c=(a,b)=>{let sx=a*2,sy=b*2,n=2;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if((dx||dy)&&road(a+dx,b+dy)){sx+=a+dx;sy+=b+dy;n++;}
      return [(sx/n-x0+.5)*CPX,(sy/n-y0+.5)*CPX];};
    const link=(a,b)=>{path.moveTo(...c(x,y));path.lineTo(...c(a,b));};
    let any=false;
    for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
      if(!road(x+dx,y+dy))continue;
      if(dx&&dy&&(road(x+dx,y)||road(x,y+dy)))continue;
      link(x+dx,y+dy);any=true;
    }
    if(!any){path.moveTo(...c(x,y));path.lineTo(...c(x,y));}
  }
  g.lineCap=g.lineJoin='round';
  const stroke=(w,col)=>{g.lineWidth=w*CPX;g.strokeStyle=col;g.stroke(path);};
  stroke(1.34,'#f4f9fc');stroke(1.02,'#b8b0a8');stroke(.8,'#a79a8c');stroke(.44,'#8a7a6c');stroke(.2,'#b3a89b');
  g.setLineDash([3,9]);stroke(.62,'#6f62574d');g.setLineDash([]);
}
function paintGround(g,x0,y0){
  g.fillStyle='#dbe5ec';g.fillRect(0,0,CH*CPX,CH*CPX);
  /* крупные пятна тона: координаты мировые, поэтому стыков между кусками не видно */
  for(let j=Math.floor(y0/5)-2;j<=Math.floor((y0+CH)/5)+2;j++)for(let i=Math.floor(x0/5)-2;i<=Math.floor((x0+CH)/5)+2;i++){
    const h=hash(i,j,7),x=(i*5+frac(i,j,8)*5-x0)*CPX,y=(j*5+frac(i,j,9)*5-y0)*CPX,r=(3+frac(i,j,10)*4)*CPX;
    glow(g,x,y,r,['255,255,255','128,160,190','255,226,196','178,204,226'][h%4],[.75,.34,.22,.5][h%4]);
  }
  /* мелкая фактура: комья, сухая трава, камешки */
  for(let y=y0;y<y0+CH;y++)for(let x=x0;x<x0+CH;x++){
    const h=hash(x,y),px=(x-x0)*CPX,py=(y-y0)*CPX;
    g.fillStyle=h&1?'#ffffffaa':'#7f9bb52e';g.fillRect(px+h%27,py+(h>>5)%27,3+(h>>9)%4,2);
    g.fillRect(px+(h>>11)%29,py+(h>>16)%29,2,2);
    if(h%19===0){g.strokeStyle='#857e5f';g.lineWidth=1.3;g.beginPath();const bx=px+6+(h>>7)%20,by=py+12+(h>>12)%16;
      for(let k=-2;k<=2;k++){g.moveTo(bx+k*1.6,by);g.lineTo(bx+k*3.4,by-6-(k&1)*3);}g.stroke();}
    else if(h%53===0){const bx=px+8+(h>>7)%16,by=py+8+(h>>12)%16;g.fillStyle='#4d575544';g.beginPath();g.ellipse(bx+3,by+3,6,4,0,0,7);g.fill();g.fillStyle='#7d8380';g.beginPath();g.ellipse(bx,by,5,4,0,0,7);g.fill();g.fillStyle='#dfe4e2';g.beginPath();g.ellipse(bx-1,by-2,3.5,2,0,0,7);g.fill();}
  }
  const is=v=>t=>t===v;
  /* сугробы: пологие наносы с мягким гребнем и тенью */
  blobLayer(g,x0,y0,is(T.DRIFT),.86,'#e7eff5',.3);
  g.lineCap='round';
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(tileAt(x,y)!==T.DRIFT||hash(x,y,31)%3)continue;
    const px=(x-x0+.5+(frac(x,y,32)-.5)*.7)*CPX,py=(y-y0+.5+(frac(x,y,33)-.5)*.7)*CPX,w=(.7+frac(x,y,34)*.6)*CPX;
    const ridge=(dy,col,lw)=>{g.strokeStyle=col;g.lineWidth=lw;g.beginPath();g.moveTo(px-w,py+dy+w*.12);g.quadraticCurveTo(px-w*.1,py+dy-w*.34,px+w,py+dy+w*.2);g.stroke();};
    ridge(7,'#7f9fc066',8);ridge(0,'#ffffff',5);
  }
  /* лесная подстилка */
  blobLayer(g,x0,y0,is(T.FOREST),1.05,'#86a0ae40',.5);blobLayer(g,x0,y0,is(T.FOREST),.78,'#6b858f4d',.5);
  /* вода и лёд: заснеженный берег, отмель, глубина */
  blobLayer(g,x0,y0,wet,1.1,'#f6fbfe',.14);blobLayer(g,x0,y0,wet,.93,'#8fb3c6',.1);
  blobLayer(g,x0,y0,wet,.8,'#3f7f9c',.1);
  const deep=(x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>wet(tileAt(x+a,y+b)));
  blobLayer(g,x0,y0,t=>t===T.WATER||t===T.BRIDGE,.82,'#2b5d80',.3,deep);
  const ice=t=>t===T.ICE||t===T.ICEROAD;
  blobLayer(g,x0,y0,ice,.82,'#a8cfe0',.1);blobLayer(g,x0,y0,ice,.6,'#bfe0ee',.45,deep);
  for(let y=y0;y<y0+CH;y++)for(let x=x0;x<x0+CH;x++){
    const t=tileAt(x,y),h=hash(x,y,11),px=(x-x0)*CPX,py=(y-y0)*CPX;
    if(t===T.ICE&&h%3===0){g.strokeStyle='#e3eef0aa';g.lineWidth=1;g.beginPath();g.moveTo(px+h%32,py+(h>>5)%32);g.lineTo(px+(h>>9)%32,py+(h>>13)%32);g.lineTo(px+(h>>17)%32,py+(h>>21)%32);g.stroke();}
    if(t===T.WATER){
      if(h%3===0){g.strokeStyle='#8aa6b066';g.lineWidth=1.5;g.beginPath();g.moveTo(px+5,py+9+h%14);g.quadraticCurveTo(px+13,py+5+h%14,px+22,py+9+h%14);g.stroke();}
      if(h%17===0){g.fillStyle='#c3d3d6';g.beginPath();g.ellipse(px+16,py+16,4+h%6,3+(h>>4)%3,h%7,0,7);g.fill();}
    }
  }
  /* топи: бурая вода, кочки и камыш */
  blobLayer(g,x0,y0,is(T.SWAMP),.98,'#a9b4a4',.3);blobLayer(g,x0,y0,is(T.SWAMP),.72,'#7d8a74',.5);
  for(let y=y0;y<y0+CH;y++)for(let x=x0;x<x0+CH;x++){
    if(tileAt(x,y)!==T.SWAMP)continue;const h=hash(x,y,71),px=(x-x0)*CPX,py=(y-y0)*CPX;
    if(h%3===0){g.fillStyle='#4f6259';g.beginPath();g.ellipse(px+h%26+3,py+(h>>5)%26+3,7,4,0,0,7);g.fill();g.fillStyle='#ffffff55';g.fillRect(px+h%26,py+(h>>5)%26+1,6,1.5);}
    if(h%4===1){g.strokeStyle='#8a7443';g.lineWidth=1.4;g.beginPath();for(let k=0;k<4;k++){const bx=px+6+k*4+(h>>9)%12,by=py+18+(h>>13)%10;g.moveTo(bx,by);g.lineTo(bx+(k-2),by-9-k%2*3);}g.stroke();}
  }
  /* развалины: остовы стен, пустые окна, копоть */
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(tileAt(x,y)!==T.RUIN)continue;const h=hash(x,y,73),px=(x-x0)*CPX,py=(y-y0)*CPX;
    g.fillStyle=['#8d8884','#7f7b79','#98928c','#857a73'][hash(x>>2,y>>2)%4];g.fillRect(px,py,CPX+1,CPX+1);
    if(tileAt(x,y+1)!==T.RUIN){g.fillStyle='#3f3a39';g.fillRect(px,py+CPX-9,CPX+1,11);g.fillStyle='#1f1d1e';g.fillRect(px+6,py+CPX-7,7,7);g.fillRect(px+19,py+CPX-7,7,7);}
    if(h%3===0){g.fillStyle='#5b5452';g.beginPath();g.moveTo(px+h%20,py+4);g.lineTo(px+h%20+13,py+8+(h>>6)%9);g.lineTo(px+h%20+2,py+19);g.fill();}
    if(h%5===1){g.fillStyle='#2b262666';g.beginPath();g.arc(px+16,py+16,7+h%6,0,7);g.fill();}
    g.fillStyle='#f4f9fc';if(tileAt(x,y-1)!==T.RUIN)g.fillRect(px,py,CPX+1,5);if(h%4===2)g.fillRect(px+(h>>8)%18,py+(h>>12)%18,12,7);
  }
  roads(g,x0,y0);drawHighways(g,x0,y0);
  /* колея к постройкам: утоптанная полоса и две борозды по сглаженной линии пути */
  g.lineCap=g.lineJoin='round';
  for(const track of G?.tracks||[]){
    if(!track.some(([x,y])=>x>x0-4&&x<x0+CH+4&&y>y0-4&&y<y0+CH+4))continue;
    let p=track;
    for(let pass=0;pass<3;pass++)p=p.map((q,i)=>i&&i<p.length-1?[(p[i-1][0]+q[0]*2+p[i+1][0])/4,(p[i-1][1]+q[1]*2+p[i+1][1])/4]:q);
    for(const [w,c,off] of [[CPX*.7,'#b7a58c70',0],[3.4,'#8a765f',-5.5],[3.4,'#8a765f',5.5]]){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();
      p.forEach(([x,y],i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,
        px=(x-x0)*CPX-(b[1]-a[1])/l*off,py=(y-y0)*CPX+(b[0]-a[0])/l*off;const bare=tileAt(track[Math.min(i,track.length-1)][0]|0,track[Math.min(i,track.length-1)][1]|0)===T.ROAD;i&&!bare?g.lineTo(px,py):g.moveTo(px,py);});
      g.stroke();
    }
  }
  /* ледовая переправа: накатанный снег поверх льда, колеи, трещины и вехи */
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(tileAt(x,y)!==T.ICEROAD)continue;const h=hash(x,y,83),px=(x-x0+.5)*CPX,py=(y-y0+.5)*CPX;
    g.fillStyle='#dcecf4d0';g.beginPath();g.arc(px,py,CPX*.62,0,7);g.fill();
    g.fillStyle='#9fbccd';for(let k=0;k<3;k++)g.fillRect(px-12+((h>>(k*5))%22),py-12+((h>>(k*5+3))%22),5,2);
    if(h%4===0){g.strokeStyle='#5f86a0';g.lineWidth=1;g.beginPath();g.moveTo(px-10,py-6+h%9);g.lineTo(px-1,py+h%7);g.lineTo(px+4,py-7);g.moveTo(px-1,py+h%7);g.lineTo(px+9,py+9);g.stroke();}
    if(h%7===0){g.fillStyle='#6b4b32';g.fillRect(px+11,py-14,2.5,11);g.fillStyle='#d2533f';g.fillRect(px+13,py-14,6,4);}
  }
  /* рельсы: насыпь, шпалы и два стальных прутка вдоль соседних клеток */
  const rail=(x,y)=>tileAt(x,y)===T.RAIL;
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(!rail(x,y))continue;const cx=(x-x0+.5)*CPX,cy=(y-y0+.5)*CPX;
    g.fillStyle='#8b8580';g.beginPath();g.arc(cx,cy,CPX*.72,0,7);g.fill();
  }
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(!rail(x,y))continue;const cx=(x-x0+.5)*CPX,cy=(y-y0+.5)*CPX,along=(rail(x-1,y)?1:0)+(rail(x+1,y)?1:0)>=(rail(x,y-1)?1:0)+(rail(x,y+1)?1:0);
    g.fillStyle='#5a4636';for(let i=-1;i<=1;i++)along?g.fillRect(cx+i*11-2.5,cy-10,5,20):g.fillRect(cx-10,cy+i*11-2.5,20,5);
    g.strokeStyle='#d7dde0';g.lineWidth=2.4;g.beginPath();
    for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){if(!rail(x+dx,y+dy)||(dx&&dy&&(rail(x+dx,y)||rail(x,y+dy))))continue;
      const l=Math.hypot(dx,dy),nx=-dy/l*6,ny=dx/l*6;for(const s of [-1,1]){g.moveTo(cx+nx*s,cy+ny*s);g.lineTo(cx+dx*CPX+nx*s,cy+dy*CPX+ny*s);}}
    g.stroke();
  }
  /* мосты: дощатый настил с перилами */
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(tileAt(x,y)!==T.BRIDGE)continue;const px=(x-x0)*CPX,py=(y-y0)*CPX;
    const open=(a,b)=>{const t=tileAt(a,b);return t===T.WATER||t===T.ICE;};
    g.fillStyle='#22333c44';if(open(x,y+1))g.fillRect(px+2,py+CPX,CPX,7);
    for(let k=0;k<4;k++){g.fillStyle=['#77634d','#6c5945','#7f6b54','#705d49'][hash(x*4+k,y)%4];g.fillRect(px,py+k*8,CPX,7);}
    g.fillStyle='#4c3d30';if(open(x-1,y))g.fillRect(px,py,4,CPX);if(open(x+1,y))g.fillRect(px+CPX-4,py,4,CPX);
    if(open(x,y-1))g.fillRect(px,py,CPX,4);if(open(x,y+1))g.fillRect(px,py+CPX-4,CPX,4);
    g.fillStyle='#dfe4e244';g.fillRect(px+hash(x,y)%18,py+(hash(x,y,3)%24),12,3);
  }
  /* скалы: сначала общая тень и основание, затем гранёные вершины */
  g.save();g.translate(7,9);blobLayer(g,x0,y0,is(T.ROCK),.72,'#2c373c4d',.3);g.restore();
  blobLayer(g,x0,y0,is(T.ROCK),.78,'#7a8794',.4);
  for(let y=y0-1;y<y0+CH+1;y++)for(let x=x0-1;x<x0+CH+1;x++){
    if(tileAt(x,y)!==T.ROCK||hash(x,y,14)%4===0)continue;const h=hash(x,y,13),k=.6+frac(x,y,15)*.75,flip=h&32?-1:1,px=(x-x0+.5)*CPX+(h%11-5),py=(y-y0+.5)*CPX+((h>>4)%11-5);
    const P=(c,pts)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<pts.length;i+=2)g[i?'lineTo':'moveTo'](px+pts[i]*k*flip,py+pts[i+1]*k);g.fill();};
    P('#8f9daa',[-15,8, -7,-12, 6,-15, 16,2, 8,13, -8,14]);
    P('#56677a',[1,-2, 6,-15, 16,2, 8,13]);
    P('#f4f9fc',[-11,-3, -7,-12, 6,-15, 3,-5, -3,-7]);
  }
}
function chunk(cx,cy){
  const key=cy*1000+cx; let c=R.chunks.get(key);
  if(c){R.chunks.delete(key);R.chunks.set(key,c);return c;}
  c=R.chunks.size>=C.limits.chunks?R.chunks.values().next().value:document.createElement('canvas');
  if(R.chunks.size>=C.limits.chunks)R.chunks.delete(R.chunks.keys().next().value);
  c.width=c.height=CH*CPX;const g=c.getContext('2d'),x0=cx*CH,y0=cy*CH;
  paintGround(g,x0,y0);
  /* деревья рисуются сверху вниз, с запасом за край куска, чтобы кроны не обрезались */
  for(let y=y0-3;y<y0+CH+3;y++)for(let x=x0-3;x<x0+CH+3;x++){
    if(!inMap(x,y))continue;
    const h=hash(x,y,21),forest=tileAt(x,y)===T.FOREST;
    if(!forest&&!(tileAt(x,y)===T.SNOW&&h%97===0))continue;
    const s=R.sprites.trees[h%R.sprites.trees.length],k=(forest?.82:.62)+((h>>6)%40)/100;
    const px=(x-x0+.5+(frac(x,y,22)-.5)*.6)*CPX,py=(y-y0+.5+(frac(x,y,23)-.5)*.6)*CPX;
    g.drawImage(s,px-s.width*k/2,py-s.height*k*.66,s.width*k,s.height*k);
  }
  R.chunks.set(key,c);return c;
}

/* ---------- спрайты (64 точки на тайл) ---------- */
const SP=64;
function sprite(w,h,paint){const c=document.createElement('canvas');c.width=Math.ceil(w*SP);c.height=Math.ceil(h*SP);const g=c.getContext('2d');g.translate(c.width/2,c.height/2);g.scale(SP,SP);paint(g);return c;}
const poly=(g,c,...p)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g[i?'lineTo':'moveTo'](p[i],p[i+1]);g.fill();};
const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
const oval=(g,x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();};
const SHADOW='#1f2c3347';
/* домик с двускатной крышей в три четверти */
function house(g,x,y,w,h,roof,wall='#9a7453',chimney=true){
  poly(g,SHADOW,x-w/2+.25,y-h/2+.35, x+w/2+.7,y-h/2+.35, x+w/2+.7,y+h/2+.62, x-w/2+.25,y+h/2+.35);
  box(g,x-w/2,y,w,h/2+.25,wall);
  for(let ly=y+.04;ly<y+h/2+.2;ly+=.14){box(g,x-w/2,ly,w,.045,'#00000030');box(g,x-w/2,ly+.05,w,.025,'#ffffff1f');}
  box(g,x+w*.22,y,w*.28,h/2+.25,'#00000022');
  for(const ex of [x-w/2-.05,x+w/2-.07])box(g,ex,y,.12,h/2+.25,'#5a3f2c');
  box(g,x-w/2,y+h/2+.17,w,.11,'#4a4038');box(g,x-w/2-.1,y+h/2+.25,w+.2,.09,'#f4f9fc');
  for(let k=-1;k<=1;k+=2){const wx=x+k*w*.27-.15,wy=y+h/2-.2;box(g,wx,wy,.3,.29,'#e8e0d0');box(g,wx+.035,wy+.035,.23,.22,'#ffc766');box(g,wx+.035,wy+.035,.23,.08,'#ffe4a8');box(g,wx+.135,wy+.035,.03,.22,'#6a4a30');box(g,wx+.035,wy+.135,.23,.025,'#6a4a30');box(g,wx-.02,wy+.27,.34,.06,'#f4f9fc');}
  box(g,x-.13,y+h/2-.13,.26,.38,'#e0d3bd');box(g,x-.095,y+h/2-.1,.19,.35,'#5b3b29');oval(g,x+.055,y+h/2+.09,.022,.022,'#f2d48a');
  poly(g,roof[0],x-w/2-.18,y-h*.12, x+w/2+.18,y-h*.12, x+w/2+.18,y+h*.3, x-w/2-.18,y+h*.3);
  poly(g,roof[1],x-w/2-.18,y-h*.58, x+w/2+.18,y-h*.58, x+w/2+.18,y-h*.12, x-w/2-.18,y-h*.12);
  for(let lx=x-w/2;lx<x+w/2+.1;lx+=.24)box(g,lx,y-h*.12,.03,h*.42,'#0000002b');
  poly(g,'#f7fbff',x-w/2-.18,y-h*.6, x+w/2+.18,y-h*.6, x+w/2+.18,y-h*.14, x+w*.32,y+h*.04, x+w*.14,y-h*.14, x-w*.05,y-h*.2, x-w*.2,y+h*.06, x-w*.34,y-h*.1, x-w/2-.18,y-h*.04);
  poly(g,'#cfe1f2',x+w*.1,y-h*.6, x+w/2+.18,y-h*.6, x+w/2+.18,y-h*.14, x+w*.32,y+h*.04, x+w*.18,y-h*.2);
  box(g,x-w/2-.18,y-h*.14,w+.36,.05,'#b9d2e8');box(g,x-w/2-.18,y+h*.27,w+.36,.1,'#f7fbff');
  for(let lx=x-w/2;lx<x+w/2;lx+=.31)poly(g,'#e2f2ff',lx,y+h*.36, lx+.07,y+h*.36, lx+.035,y+h*.36+.07+(Math.abs(lx*13)%1)*.08);
  if(chimney){box(g,x+w*.22,y-h*.74,.25,.42,'#8a4f3e');box(g,x+w*.22+.15,y-h*.74,.1,.42,'#6b3b30');for(let i=0;i<3;i++)box(g,x+w*.22,y-h*.66+i*.11,.25,.02,'#00000033');box(g,x+w*.22-.04,y-h*.79,.33,.11,'#f7fbff');}
}
const ROOFS=[['#963f37','#b8574a'],['#35587c','#4a759c'],['#7d5a35','#9d7648'],['#2f6656','#44826e']];
function crate(g,x,y,s=.45){box(g,x+.1,y+.12,s,s,SHADOW);box(g,x,y,s,s,'#8c7150');box(g,x+.05,y+.05,s-.1,s-.1,'#a1835d');box(g,x+.05,y+s/2-.03,s-.1,.06,'#6f5940');box(g,x,y,s,.09,'#dfe4e2');}
function sandbags(g,r,gaps){for(let i=0;i<22;i++){const a=i/22*6.283;if(gaps(a))continue;const x=Math.cos(a)*r,y=Math.sin(a)*r*.8;oval(g,x+.08,y+.12,.27,.18,SHADOW);oval(g,x,y,.27,.18,'#918769');oval(g,x-.03,y-.05,.19,.09,'#dbe0dd');}}
function makeSprites(){
  const spruce=v=>sprite(2,2.6,g=>{
    const tall=1+v%3*.14,[dark,lit]=[['#173b35','#2f6253'],['#1c4038','#3a6b55'],['#22402f','#44694a'],['#163843','#2c5d68'],['#2a4332','#52724a'],['#1a3a33','#35604f']][v];
    const q=g.createRadialGradient(.38,.52,0,.38,.52,.75);q.addColorStop(0,'#21406066');q.addColorStop(1,'#21406000');oval(g,.38,.52,.75,.32,q);
    box(g,-.08,.2,.16,.4,'#4a3527');box(g,-.08,.2,.06,.4,'#6b503b');
    for(let k=0;k<4;k++){const w=.74-k*.14,y=.4-k*.3*tall,top=y-.55*tall;
      const edge=[-w,y+.02, -w*.72,y-.05, -w*.42,y-.17, 0,top, w*.42,y-.17, w*.72,y-.05, w,y+.02];
      poly(g,dark,...edge, w*.55,y+.01, w*.36,y+.1, w*.14,y+.03, -.05,y+.13, -w*.28,y+.03, -w*.55,y+.09, -w*.68,y+.01);
      poly(g,lit, 0,top, -w*.42,y-.17, -w*.72,y-.05, -w,y+.02, -w*.55,y-.01, -w*.2,y+.02, -.02,y-.12);
      poly(g,'#f7fbff', 0,top, -w*.42,y-.17, -w*.78,y-.03, -w*.5,y-.07, -w*.36,y-.03, -w*.2,y-.15, -w*.04,y-.11, .03,y-.24);
      poly(g,'#c3d9ee', 0,top, .03,y-.24, w*.18,y-.1, w*.34,y-.13, w*.76,y-.03, w*.42,y-.17);}
    oval(g,0,.38-.9*tall-.14,.045,.07,'#fff');
  });
  const birch=v=>sprite(2,2.6,g=>{
    oval(g,.36,.54,.5,.18,'#21406040');
    const limb=(x,y,x2,y2,w)=>{g.strokeStyle='#5d5049';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();};
    poly(g,'#e9ecea',-.075,.55,-.03,-.75,.03,-.75,.085,.55);poly(g,'#aab6bd',.015,.55,.008,-.75,.03,-.75,.085,.55);
    for(const y of [.36,.14,-.08,-.3,-.5])box(g,-.05+(y*7%2)*.02,y,.07,.035,'#3b342f');
    for(const [x,y,x2,y2] of [[0,-.2,-.5,-.62],[0,-.35,.46,-.82],[0,-.52,-.3,-1.02],[0,-.68,.2,-1.12],[0,0,.55,-.34],[-.28,-.43,-.6,-.45+v*.06],[.26,-.6,.6,-.62]]){
      limb(x,y,x2,y2,.035);limb((x+x2)/2,(y+y2)/2,x2*.85,y2-.2,.018);oval(g,x2,y2-.02,.1,.04,'#f7fbffdd');}
    limb(0,-.75,.02,-1.16,.03);
  });
  const bush=v=>sprite(2,2.6,g=>{
    oval(g,.2,.55,.55,.2,'#21406040');
    g.strokeStyle=['#6a5142','#7a4a3c'][v];g.lineWidth=.035;g.beginPath();for(let k=-5;k<=5;k++){g.moveTo(k*.035,.52);g.lineTo(k*.11,.08+Math.abs(k)*.035);}g.stroke();
    for(const [x,y,r] of [[-.3,.22,.17],[.02,.1,.22],[.31,.24,.16],[-.06,.3,.18]]){oval(g,x,y+.05,r,r*.55,'#a9c4dc');oval(g,x,y,r,r*.55,'#f7fbff');}
    if(v)for(const [x,y] of [[-.25,.36],[.2,.34],[.36,.4]])oval(g,x,y,.035,.035,'#c33b35');
  });
  const trees=[spruce(0),spruce(1),spruce(2),spruce(3),spruce(4),spruce(5),spruce(0),spruce(1),spruce(2),spruce(3),birch(0),birch(1),bush(0),bush(1)];
  const post=sprite(6,6,g=>{
    oval(g,0,.1,2.2,1.8,'#8f928866');oval(g,0,.1,1.7,1.4,'#9a958699');
    sandbags(g,1.65,a=>Math.abs(a-1.57)<.5);
    poly(g,SHADOW,-.8,.1,.35,-.75,1.45,.55,.2,.7);
    poly(g,'#6c7358',-1,.35,-.25,-.75,.05,.45);poly(g,'#596047',-.25,-.75,.65,.3,.05,.45);poly(g,'#dfe4e2',-.62,-.2,-.25,-.75,.17,-.25,-.25,-.4);
    poly(g,'#343a2b',-.55,.39,-.27,-.15,0,.43);
    crate(g,.6,-.35);crate(g,.75,.2,.4);crate(g,-1.3,.45,.36);
  });
  const towns=[0,1].map(v=>sprite(12,12,g=>{
    oval(g,0,0,4.9,4.4,'#b9aa9a59');
    for(const [x,y,w,h,r] of [[-2.9,-2.9,1.9,1.5,0],[-.95,-3.6,1.3,1.1,2],[2.4,-2.7,2.3,1.6,1],[-3.5,1.2,1.5,1.3,3],[-2,2.9,2.1,1.4,1],[2,1.7,1.6,1.4,0],[3.4,3,1.5,1.2,2],[3.7,-.9,1.2,1.1,3]])
      house(g,x+(v?.25:0),y+(v?.2:0),w,h,ROOFS[(r+v)%4],['#9a7453','#b08a60','#86654a','#a37c57'][(r+v*2)%4]);
    for(let i=0;i<14;i++){box(g,.9+i*.24,4.15,.07,.36,'#5d4e3f');box(g,-4.6+i*.22,-1.05,.07,.34,'#5d4e3f');}
    box(g,.9,4.27,3.3,.06,'#5d4e3f');box(g,-4.6,-.93,3,.06,'#5d4e3f');
    oval(g,1.05,-.8,.48,.34,SHADOW);oval(g,.95,-.9,.45,.33,'#8d8f8c');oval(g,.95,-.93,.28,.19,'#33474f');box(g,.55,-1.5,.07,.6,'#5d4e3f');box(g,1.28,-1.5,.07,.6,'#5d4e3f');poly(g,'#7b4f45',.4,-1.4,.95,-1.82,1.5,-1.4);
    crate(g,-1.35,1.1,.4);crate(g,-.95,1.35,.34);
  }));
  const factory=sprite(11,9,g=>{
    oval(g,0,.3,4.8,3.4,'#8c8a8166');
    poly(g,SHADOW,-2.9,-1.2,3.9,-1.2,4.4,2.7,-2.6,2.4);
    box(g,-3.1,-.2,6,2.3,'#86685a');for(let y=0;y<2.2;y+=.22)box(g,-3.1,-.2+y,6,.03,'#6c5248');
    for(let i=0;i<7;i++){box(g,-2.8+i*.82,.9,.42,.55,'#35393a');box(g,-2.76+i*.82,.94,.34,.47,i%3?'#d9b36c':'#4b5a60');}
    box(g,-.55,1.3,1.1,.8,'#3d3a36');box(g,-.5,1.35,.48,.75,'#54504a');box(g,.02,1.35,.48,.75,'#54504a');
    for(let i=0;i<4;i++){const x=-3.25+i*1.55;poly(g,'#59646a',x,-1.9,x+1.55,-1.15,x+1.55,.05,x,-.7);poly(g,'#dfe5e4',x,-1.9,x+1.55,-1.15,x+1.55,-.75,x+.7,-1.05,x+.35,-1.35,x,-1.35);poly(g,'#90a9ae',x,-.7,x+1.55,.05,x+1.55,.2,x,-.55);box(g,x,-1.9,.09,1.35,'#414b50');}
    for(const x of [1.9,2.75]){box(g,x+.25,-2.7,.55,1.6,SHADOW);box(g,x,-3.5,.55,2.3,'#7a5c51');box(g,x+.34,-3.5,.21,2.3,'#634a42');box(g,x-.07,-3.6,.69,.18,'#3b3431');box(g,x,-2.7,.55,.14,'#c9cfcd');}
    oval(g,-3.75,1.1,.75,.55,SHADOW);oval(g,-3.9,.9,.7,.5,'#6f7b80');oval(g,-3.9,.75,.7,.45,'#8b989d');oval(g,-4,.68,.45,.25,'#dfe5e4');
    crate(g,3.2,1.5,.6);crate(g,3.75,1.1,.5);crate(g,3.45,2.2,.45);crate(g,-2.2,2.45,.5);
    for(let i=0;i<20;i++){box(g,-4.6+i*.47,3.15,.09,.45,'#54483c');}box(g,-4.6,3.28,9,.06,'#54483c');
  });
  const spring=sprite(7,6,g=>{
    oval(g,0,.1,2.7,2.1,'#8c968666');oval(g,0,.1,1.95,1.45,'#a5a89c');oval(g,0,.1,1.6,1.15,'#4f7f86');oval(g,-.1,.02,1.15,.8,'#66a0a2');oval(g,-.2,-.06,.55,.38,'#8cc4bf');
    g.strokeStyle='#d8f0ec99';g.lineWidth=.045;for(const r of [.3,.62]){g.beginPath();g.ellipse(-.2,-.06,r*1.4,r,0,.3,5.4);g.stroke();}
    for(let i=0;i<15;i++){const a=i/15*6.283,x=Math.cos(a)*1.78,y=.1+Math.sin(a)*1.33,r=.2+(i*7%5)*.035;oval(g,x+.08,y+.1,r,r*.72,SHADOW);oval(g,x,y,r,r*.72,'#7d8482');oval(g,x-.03,y-.07,r*.7,r*.4,'#dde3e1');}
    g.strokeStyle='#7a754f';g.lineWidth=.06;for(const [x,y] of [[-2.2,-.5],[2.1,.8],[-1.6,1.4],[1.7,-1.2]])for(let k=-3;k<=3;k++){g.beginPath();g.moveTo(x+k*.05,y+.2);g.lineTo(x+k*.13,y-.35-(k&1)*.14);g.stroke();}
    box(g,-.1,-2.25,.14,.9,'#5d4e3f');poly(g,'#7b4f45',-.55,-2.1,-.03,-2.55,.5,-2.1);
  });
  const village=sprite(8,7,g=>{
    oval(g,0,0,3.3,2.7,'#b9aa9a59');
    house(g,-1.7,-1.3,1.5,1.2,ROOFS[2]);house(g,1.6,-.9,1.4,1.15,ROOFS[0],'#b08a60');house(g,-.3,1.5,1.6,1.2,ROOFS[3],'#86654a');
    for(let i=0;i<9;i++)box(g,1.3+i*.22,1.75,.07,.34,'#5d4e3f');box(g,1.3,1.87,1.85,.06,'#5d4e3f');crate(g,-2.6,.7,.4);
  });
  const mine=sprite(9,8,g=>{
    oval(g,0,.3,3.9,2.9,'#7f7a7066');
    poly(g,SHADOW,-1.2,1.4,.3,-1,2.6,1.9,.4,2.1);
    g.strokeStyle='#4c4036';g.lineWidth=.2;g.beginPath();g.moveTo(-1.5,1.5);g.lineTo(-.3,-2.2);g.lineTo(.9,1.5);g.moveTo(-1.05,.2);g.lineTo(.45,.2);g.moveTo(-.7,-.9);g.lineTo(.1,-.9);g.stroke();
    oval(g,-.3,-2.25,.42,.42,'#3a3430');oval(g,-.3,-2.25,.2,.2,'#8c9296');
    poly(g,'#4b443d',-1,1.7,-.95,.7,-.3,.3,.35,.7,.4,1.7);box(g,-.65,.85,.7,.85,'#1d1a18');
    for(const [x,y,r,c] of [[2.2,-.4,1,'#5e564e'],[2.7,.5,.8,'#6b6259'],[-2.6,.9,.9,'#554d47']]){oval(g,x+.15,y+.2,r,r*.65,SHADOW);oval(g,x,y,r,r*.65,c);oval(g,x-.2,y-.2,r*.55,r*.3,'#b4977a');oval(g,x-.3,y-.35,r*.3,r*.14,'#dfe4e2');}
    house(g,-2.5,-1.5,1.5,1.1,ROOFS[1]);
    box(g,-.5,2.15,3.4,.07,'#3f3a36');box(g,-.5,2.5,3.4,.07,'#3f3a36');box(g,1.2,1.95,.9,.55,'#5b6064');oval(g,1.65,1.98,.38,.2,'#b4977a');
  });
  const bridge=sprite(12,6,g=>{
    box(g,-4.9,-1.7,9.8,4,SHADOW);
    for(let x=-5,i=0;x<5;x+=.32,i++){box(g,x,-1.85,.3,3.7,['#77634d','#6c5945','#7f6b54','#705d49'][(i*7)%4]);}
    box(g,-5,-.55,10,.16,'#4c3d3055');box(g,-5,.4,10,.16,'#4c3d3055');
    for(let i=0;i<14;i++)box(g,-4.7+i*.7,-1.5+(i*5%7)*.42,.45,.09,'#dfe4e266');
    for(const y of [-2,2]){box(g,-4.6,y-.09,9.2,.18,'#4c3d30');for(let x=-4.6;x<=4.6;x+=1.15)box(g,x-.07,y-.3,.14,.45,'#6b5844');}
    for(const x of [-5,5])for(const y of [-2,2]){box(g,x-.25,y-.25,.7,.9,SHADOW);box(g,x-.4,y-.55,.8,.9,'#7d8280');box(g,x-.4,y-.6,.8,.3,'#dfe4e2');oval(g,x,y-.62,.14,.14,'#e9c27a');}
    house(g,-2.6,-2.3,1.1,.8,ROOFS[1],'#77776a',false);
  });
  return {trees,post,towns,factory,spring,village,mine,bridge};
}

/* ---------- территории: соты вокруг объектов ---------- */
const sideColor=s=>s<0?'#9aa29f':C.sideColors[s];
const LIGHT=['#8cc2ff','#f3948a','#f1c45a'], HPBAR=['#86cf94','#e07a70','#e8b94f'];
function buildBorders(){
  const list=[...G.bases,...G.outposts].map(()=>({fill:new Path2D(),edge:new Path2D(),x0:1e9,y0:1e9,x1:-1e9,y1:-1e9}));
  const DIR=[[1,0,0],[1,-1,-60],[0,-1,-120],[-1,0,180],[-1,1,120],[0,1,60]];
  const corner=(h,deg,k)=>[h.x+Math.cos(deg*Math.PI/180)*HEX*k,h.y+Math.sin(deg*Math.PI/180)*HEX*k];
  for(const h of MAP.hexes.values()){
    const t=list[h.site];
    for(let i=0;i<6;i++){const p=corner(h,i*60-30,1.005);i?t.fill.lineTo(...p):t.fill.moveTo(...p);}
    t.fill.closePath();
    t.x0=Math.min(t.x0,h.x-HEX);t.x1=Math.max(t.x1,h.x+HEX);t.y0=Math.min(t.y0,h.y-HEX);t.y1=Math.max(t.y1,h.y+HEX);
    for(const [dq,dr,a] of DIR){
      const n=MAP.hexes.get((h.q+dq)+','+(h.r+dr));
      if(!n||n.site!==h.site){t.edge.moveTo(...corner(h,a-30,.955));t.edge.lineTo(...corner(h,a+30,.955));}
    }
  }
  R.borders=list;
}
function drawTerritory(over){
  const hw=cam.w/cam.z/2,hh=cam.h/cam.z/2;
  ctx.lineCap='round';
  R.borders.forEach((t,i)=>{
    if(t.x1<cam.x-hw||t.x0>cam.x+hw||t.y1<cam.y-hh||t.y0>cam.y+hh)return;
    const s=sectorSide(i);
    if(s>=0){ctx.globalAlpha=over?.3:.12;ctx.fillStyle=sideColor(s);ctx.fill(t.fill);}
    ctx.globalAlpha=s>=0?.7:.34;ctx.strokeStyle=s>=0?sideColor(s):'#2f3d44';
    ctx.lineWidth=Math.max(s>=0?.26:.14,(s>=0?2.2:1)/cam.z);ctx.stroke(t.edge);
  });
  /* линия фронта поверх границ */
  if(warOn()){
    ctx.globalAlpha=.85;ctx.strokeStyle='#d8402f';ctx.lineWidth=Math.max(.42,3.4/cam.z);ctx.beginPath();
    for(const l of frontEdges())if(Math.abs(l.x1-cam.x)<hw+3&&Math.abs(l.y1-cam.y)<hh+3){ctx.moveTo(l.x1,l.y1);ctx.lineTo(l.x2,l.y2);}
    ctx.stroke();
  }
  ctx.globalAlpha=1;ctx.lineCap='butt';
}
function drawPressure(){
  if(cam.z<9)return;
  for(const u of G.units)if(u.ech&&u.ech.wait<=0){rect(u.x-.55,u.y+.05,1.1,.3,'#2b3338');circle(u.x-.32,u.y+.38,.12,'#11181c');circle(u.x+.32,u.y+.38,.12,'#11181c');}
  for(const h of G.broken||[]){const x=h.i%MW+.5,y=(h.i/MW|0)+.5;seg(x-.35,y-.35,x+.35,y+.35,'#ff5a47',.18);seg(x+.35,y-.35,x-.35,y+.35,'#ff5a47',.18);}
  for(const i in G.press||{}){
    const p=G.press[i],c=sectorSite(+i);if(p<8||(G.fog&&sectorSide(+i)!==0&&!canSee(0,c.x,c.y)))continue;
    const w=5,y=c.y+4.2;rect(c.x-w/2,y,w,.55,'rgba(12,20,28,.6)');rect(c.x-w/2,y,w*p/100,.55,sectorSide(+i)===0?'#ff5a47':'#ffd34d');
  }
  for(const i in G.breach||{})if(G.breach[i].until>G.time){const c=sectorSite(+i);text('ПРОРЫВ',c.x,c.y+5.6,.9);}
}
const OVCOL=['#dbe5ec','#a79a8c','#a8cfe0','#36708f','#7a8794','#7f9d97','#eef5fa','#77634d','#77706c','#7d8a74','#3d3f45','#6fb3d6','#a8997f'];
function paintOverview(){
  const c=R.over;c.width=MW*OV;c.height=MH*OV;const g=c.getContext('2d');
  g.fillStyle=OVCOL[0];g.fillRect(0,0,c.width,c.height);
  for(const [t,r] of [[T.DRIFT,.8],[T.FOREST,.8],[T.ICE,.85],[T.WATER,.85],[T.ROCK,.8],[T.SWAMP,.85],[T.RUIN,.8],[T.ROAD,.7],[T.BRIDGE,.8],[T.RAIL,.9],[T.ICEROAD,.75],[T.TRACK,.45]]){
    g.fillStyle=OVCOL[t];g.beginPath();
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(MAP.tiles[idx(x,y)]===t){const px=(x+.5)*OV,py=(y+.5)*OV;g.moveTo(px+r*OV,py);g.arc(px,py,r*OV,0,7);}
    g.fill();
  }
  for(let y=0;y<MH;y+=2)for(let x=0;x<MW;x+=2)if(MAP.tiles[idx(x,y)]===T.FOREST){const h=hash(x,y);if(h%3===0)continue;poly(g,'#2f5a50',x*OV+h%5,y*OV+9,x*OV+4+h%5,y*OV,x*OV+8+h%5,y*OV+9);}
}
const ICONS={post:'⚑',village:'⌂',town:'♜',factory:'⚙',mine:'◆',spring:'≈',bridge:'∩'};

/* ---------- объекты (координаты в тайлах) ---------- */
const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
const circle=(x,y,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();};
const tri=(a,b,c,d,e,f,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineTo(e,f);ctx.fill();};
const seg=(x,y,x2,y2,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();};
const oval2=(x,y,rx,ry,c)=>oval(ctx,x,y,rx,ry,c);
const stamp=(s,x,y)=>ctx.drawImage(s,x-s.width/SP/2,y-s.height/SP/2,s.width/SP,s.height/SP);
function bar(x,y,w,k,c){rect(x-w/2-.04,y-.04,w+.08,.2,'#11191fcc');rect(x-w/2,y,w*Math.max(0,Math.min(1,k)),.12,c);}
/* подпись на тёмной плашке постоянного экранного размера */
function plate(str,x,y,color='#eef2ef'){
  const s=Math.max(.5,11.5/cam.z);ctx.font=`600 ${s}px system-ui,sans-serif`;ctx.textAlign='center';
  const w=ctx.measureText(str).width+s*.9;
  ctx.fillStyle='#141c20c4';ctx.beginPath();ctx.roundRect?ctx.roundRect(x-w/2,y-s*.95,w,s*1.35,s*.35):ctx.rect(x-w/2,y-s*.95,w,s*1.35);ctx.fill();
  ctx.fillStyle=color;ctx.fillText(str,x,y);
}
function text(str,x,y,size,color='#f2f7fa'){ctx.font=`600 ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.lineWidth=size*.28;ctx.strokeStyle='#152029cc';ctx.strokeText(str,x,y);ctx.fillStyle=color;ctx.fillText(str,x,y);}
function flag(x,y,side){
  oval2(x+.25,y+.05,.3,.09,SHADOW);seg(x,y,x,y-2,'#3b332b',.11);circle(x,y-2,.09,'#d8c37f');
  const wv=Math.sin(R.t*3+x)*.09,f=side<0?null:C.factions[G.sides[side].faction];
  const band=(dy,h,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,y+dy);ctx.quadraticCurveTo(x+.55,y+dy+wv,x+1.15,y+dy-wv);ctx.lineTo(x+1.15,y+dy+h-wv);ctx.quadraticCurveTo(x+.55,y+dy+h+wv,x,y+dy+h);ctx.fill();};
  if(!f){band(-1.95,.6,'#b9bdb8');return;}
  band(-1.95,.34,f.flag[0]);band(-1.61,.34,f.flag[1]);rect(x,y-1.95,.24,.68,sideColor(side));
}
const hidden=o=>o.side>0&&(!canSee(0,o.x,o.y)||!!C.units[o.role].stealth&&!G.units.some(u=>u.side===0&&Math.hypot(u.x-o.x,u.y-o.y)<(C.units[u.role].detect||(u.role==='gunboat'?8:3.5))));
function drawShip(u,col,kick){
  const sub_=u.role==='sub',k=u.role==='destroyer'?1.45:u.role==='lander'?1.15:1;ctx.scale(k,k);
  if(u.x!==u.px||u.y!==u.py){ctx.globalAlpha=.55;for(let i=0;i<4;i++){const t=(R.t*1.3+i/4)%1;oval2(-1.1-t*1.4,(i%2?1:-1)*t*.6,.16+t*.2,.08+t*.1,'#e6f3f8');}ctx.globalAlpha=1;}
  if(sub_){oval2(0,0,1.15,.3,'#2b3840');oval2(0,-.03,1.0,.2,'#44555f');rect(-.2,-.17,.45,.34,'#26333b');circle(.02,0,.11,col);seg(.1,0,.5,0,'#a9bcc6',.04);return;}
  if(u.role==='lander'){poly(ctx,'#2b3338',-1,-.5,.75,-.5,1.05,-.3,1.05,.3,.75,.5,-1,.5);rect(-.9,-.4,1.65,.8,'#8d969b');rect(-.35,-.3,1.0,.6,'#5d666b');rect(.95,-.3,.14,.6,'#c4cbc6');rect(-.85,-.22,.4,.44,'#c4cbc6');rect(-.85,-.22,.12,.44,col);
    const n=Math.min(8,u.cargo?.length||0);for(let i=0;i<n;i++)circle(-.22+(i%4)*.26,-.12+(i>3?.24:0),.09,'#d5dad5');return;}
  poly(ctx,'#232c32',-.95,-.38,.5,-.38,1.2,0,.5,.38,-.95,.38);poly(ctx,'#aab4ba',-.88,-.3,.46,-.3,1.02,0,.46,.3,-.88,.3);
  rect(-.45,-.2,.6,.4,'#7b878e');rect(-.3,-.13,.28,.26,'#e4eaec');rect(-.88,-.3,.2,.6,col);circle(.45,0,.19,'#2b3338');seg(.45,0,1.0-kick*.2,0,'#1d252a',.11);
  if(u.role==='destroyer'){rect(-.62,-.13,.18,.26,'#2b3338');circle(-.5,0,.14,'#2b3338');seg(-.5,0,-.95,0,'#1d252a',.09);rect(.02,-.05,.14,.1,'#46535a');}
  if(kick>.35)tri(1.05,-.14,1.55,0,1.05,.14,'#ffd978');
}
/* шинель, каска и броня — у каждой страны свои: на белом снегу сторона читается сразу */
const LOOK={ru:{coat:'#a8844f',dark:'#6e5331',hull:'#7f9256',deep:'#4c5a33'},de:{coat:'#6f7f86',dark:'#454f56',hull:'#8d979c',deep:'#565f66'},
  fr:{coat:'#5b84b8',dark:'#39597f',hull:'#7894ad',deep:'#47607a'},us:{coat:'#75793f',dark:'#4a4f27',hull:'#8a8c4e',deep:'#55572c'}};
const lookOf=s=>LOOK[G.sides[s].faction]||LOOK.ru;
function helmet(f){
  if(f==='ru'){circle(.03,0,.175,'#3a2b1f');circle(.03,0,.14,'#7a5a38');circle(.05,0,.09,'#9c7a50');circle(.14,0,.035,'#c8302c');}
  else if(f==='de'){circle(.01,0,.18,'#262d31');circle(.02,0,.145,'#5d6a70');circle(.06,0,.1,'#77858b');circle(.0,-.04,.04,'#aab7bc');}
  else if(f==='fr'){circle(.03,0,.175,'#22344c');circle(.03,0,.14,'#4f78ab');rect(-.1,-.022,.25,.044,'#8fb4da');circle(.02,-.055,.035,'#c4dcf0');}
  else{circle(.03,0,.175,'#262a16');circle(.03,0,.145,'#6b7038');circle(.02,-.03,.085,'#8d9250');}
}
function drawPlane(u,col,kick){
  const L=lookOf(u.side),r=u.role,big=r==='bomber',k=big?1.3:r==='recon'?.92:1;ctx.scale(k,k);
  /* плавный контур: крыло, хвостовое оперение, фюзеляж */
  const shape=(c,pts)=>{ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=4)ctx.quadraticCurveTo(pts[i],pts[i+1],pts[i+2],pts[i+3]);ctx.fill();ctx.strokeStyle='#17222ccc';ctx.lineWidth=.045;ctx.stroke();};
  const span=r==='recon'?1.2:big?1.15:1.02,back=r==='air'?.34:.14;
  shape(L.hull,[.34,0, .36,-.2, -back*.2,-span*.55, -back,-span, -back-.12,-span-.04, -back-.22,-span+.02, -back-.14,-span*.5, -.2,0, -back-.14,span*.5, -back-.22,span-.02, -back-.12,span+.04, -back,span, -back*.2,span*.55, .36,.2, .34,0]);
  for(const s of [-1,1]){oval2(-back-.05,s*span*.78,.1,.13,col);oval2(-back-.05,s*span*.78,.045,.06,'#f7fbff');oval2(.04,s*span*.36,.1,.14,'#eef5fab0');}
  shape(L.deep,[-.66,0, -.68,-.12, -.8,-.42, -.95,-.4, -.98,-.28, -.9,-.08, -.95,0, -.9,.08, -.98,.28, -.95,.4, -.8,.42, -.68,.12, -.66,0]);
  if(big||r==='recon')for(const s of [-.46,.46]){shape(L.deep,[.34,s, .34,s-.12, .1,s-.12, -.16,s-.08, -.16,s, -.16,s+.08, .1,s+.12, .34,s+.12, .34,s]);ctx.globalAlpha=.4;oval2(.4,s,.04,.3,'#f7fbff');ctx.globalAlpha=1;}
  shape(L.hull,[.96,0, .9,-.17, .45,-.18, -.3,-.15, -1,-.04, -1.04,0, -1,.04, -.3,.15, .45,.18, .9,.17, .96,0]);
  rect(-.62,-.1,.12,.2,col);rect(-.8,-.015,.3,.03,col);seg(-.5,-.06,.5,-.09,'#ffffff55',.04);
  oval2(.2,0,.22,.09,'#1f3346');oval2(.23,-.025,.12,.035,'#bfe6ff');
  if(!big&&r!=='recon'){circle(.94,0,.09,'#20282e');ctx.globalAlpha=.4;oval2(1.02,0,.05,.46,'#f7fbff');ctx.globalAlpha=1;}
  else if(r==='bomber')circle(.8,0,.09,'#bfe6ff');
  if(kick>.3){if(big||r==='air'){circle(.45,-.5,.12,'#ffe08a');circle(.45,.5,.12,'#ffe08a');}else circle(1.12,0,.14,'#ffe08a');}
}
function drawWrecks(){
  for(const w of G.wrecks||[]){
    if(w.s!==0&&!canSee(0,w.x,w.y))continue;
    const a=1-Math.max(0,(G.time-w.t)-C.wreck.ttl+15)/15;
    ctx.save();ctx.globalAlpha=a;ctx.translate(w.x,w.y);
    ctx.fillStyle='rgba(30,26,22,.35)';ctx.beginPath();ctx.ellipse(0,.12,.75,.45,0,0,7);ctx.fill();
    ctx.fillStyle='#4a4540';ctx.save();ctx.rotate(.5);ctx.fillRect(-.45,-.25,.9,.5);ctx.restore();
    ctx.fillStyle='#2b2825';ctx.beginPath();ctx.arc(.12,-.08,.2,0,7);ctx.fill();
    ctx.strokeStyle=w.s===0?'#7fc7ff':'#ffcf5a';ctx.lineWidth=.07;ctx.beginPath();ctx.arc(0,0,.62,0,7);ctx.stroke();
    const p=Math.max(0,...Object.entries(w.work).map(([s,v])=>v/(+s===w.s?C.wreck.evac:C.wreck.trophy)));
    if(p>0){ctx.strokeStyle='#8be08b';ctx.lineWidth=.14;ctx.beginPath();ctx.arc(0,0,.62,-1.57,-1.57+6.28*Math.min(1,p));ctx.stroke();}
    ctx.restore();
  }
}
function drawUnit(u,alpha){
  if(u.camo&&u.side!==0&&!camoSeenBy(0,u))return;
  const x=u.px+(u.x-u.px)*alpha,y=u.py+(u.y-u.py)*alpha;
  if(!onScreen(x,y)||hidden(u))return;
  const b=C.units[u.role],col=sideColor(u.side),inf=b.type==='inf';
  if(u.goods&&cam.z>=12)circle(x,y-.85,.22,{food:'#ffd34d',fuel:'#9fd8ff',wood:'#c48a54'}[u.goods.k]);
  if(u.train&&cam.z>=15){drawTrain(u,x,y,col);return;}
  if(u.chute>G.time){const h=(u.chute-G.time)*.9;oval2(x,y+.15,.35,.18,SHADOW);circle(x,y-h,.24,col);
    ctx.fillStyle='#eef1e6';ctx.beginPath();ctx.arc(x,y-h-1,.8,Math.PI,0);ctx.fill();seg(x-.78,y-h-1,x,y-h,'#8b8f86',.05);seg(x+.78,y-h-1,x,y-h,'#8b8f86',.05);seg(x,y-h-1,x,y-h,'#8b8f86',.05);return;}
  if(cam.z<15){circle(x,y,inf?.34:.6,'#1c252a');circle(x,y,inf?.26:.48,col);if(sel.units.has(u.id))circle(x,y,.18,'#fff');return;}
  if(sel.units.has(u.id)){ctx.strokeStyle='#ffd978';ctx.lineWidth=.1;ctx.beginPath();ctx.arc(x,y,inf?.58:1,0,7);ctx.stroke();}
  const moving=u.x!==u.px||u.y!==u.py, since=G.time-(u.fired??-9), kick=since>=0&&since<.22?1-since/.22:0;
  const walk=moving?Math.sin(R.t*11+u.id*1.7):0;
  /* поза округляется, чтобы спрайт можно было переиспользовать */
  const TAU=6.2832,N=48,q=v=>((Math.round(v/TAU*N)%N)+N)%N;
  const ai=q(u.a),wi=Math.round(walk*3),ki=Math.ceil(kick*3),turret=!inf&&since<1.6&&u.ta!==undefined?q(u.ta):-1;
  const anim=(b.type==='air'||b.cat==='sea')?((R.t*16|0)%4)+':'+(moving?1:0):moving&&!inf?(R.t*12|0)%3:0;
  if(u.id<0){ctx.save();ctx.translate(x,y);paintUnit(u,b,col,inf,0,0,false,false);ctx.restore();}  /* портрет карточки: без кэша, в полном качестве */
  else stampSprite(`u|${u.role}|${u.side}|${G.sides[u.side].faction}|${ai}|${wi}|${ki}|${turret}|${anim}`,x,y,b.type==='air'?3.4:b.cat==='sea'?3.2:inf?1.5:2.4,
    ()=>paintUnit({...u,a:ai/N*TAU,ta:turret<0?undefined:turret/N*TAU},b,col,inf,wi/3,ki/3,turret>=0,moving));
  if(u.helping>G.time){const p=G.units.find(o=>o.id===u.pid);if(p){ctx.setLineDash([.18,.14]);seg(x,y,p.x,p.y,u.role==='medic'?'#7fe3a0':'#ffd978',.07);ctx.setLineDash([]);text(u.role==='medic'?'+':'⚒',p.x,p.y-.75-((R.t%1)*.3),.45,u.role==='medic'?'#9df5ba':'#ffe39a');}}
  if(u.role==='officer'&&cam.z>=18){ctx.strokeStyle='#f2d48a55';ctx.lineWidth=.07;ctx.setLineDash([.5,.4]);ctx.beginPath();ctx.arc(x,y,C.units.officer.radius,0,7);ctx.stroke();ctx.setLineDash([]);}
  if(u.hold&&u.side===0&&cam.z>=18){ctx.strokeStyle='#a8ddf8';ctx.lineWidth=.09;ctx.beginPath();ctx.arc(x,y,inf?.6:1.05,-2.3,-.85);ctx.stroke();}
  const top=y-(inf?.68:1.05);
  if(u.hp<u.max)bar(x,top,inf?.8:1.4,u.hp/u.max,HPBAR[u.side]);
  if(u.fire&&cam.z>=15){const f=Math.sin(R.t*9+u.id)*.05;seg(x-.62,y+.42,x-.34,y+.5,'#5a3b25',.08);tri(x-.6,y+.42,x-.48,y+.08+f,x-.36,y+.42,'#ff9a3c');tri(x-.55,y+.42,x-.48,y+.22-f,x-.41,y+.42,'#ffe08a');}
  if(frozen(u)&&cam.z>=15){text('❄',x-.45,y+.3,.46,'#9fd8ff');}
  if(pinned(u)&&cam.z>=15){seg(x-.2,top-.34,x,top-.18,'#ff9a4d',.09);seg(x,top-.18,x+.2,top-.34,'#ff9a4d',.09);seg(x-.2,top-.52,x,top-.36,'#ff9a4d',.09);seg(x,top-.36,x+.2,top-.52,'#ff9a4d',.09);}
  const rank=rankOf(u);
  if(u.spec&&cam.z>=18)text({assault:'»',guard:'■',marksman:'◎'}[u.spec],x+.52,top+.06,.34,'#ffd34d');
  if(u.side===0&&u.mor<C.dev.mor.low&&cam.z>=15)text('▼',x-.5,y-.1,.4,'#ff6a55');
  for(let i=0;i<rank;i++){const cy=top-.12-i*.13;seg(x+.22,cy,x+.36,cy+.1,'#ffd34d',.07);seg(x+.36,cy+.1,x+.5,cy,'#ffd34d',.07);}
  if(u.sq&&u.side===0&&cam.z>=18){circle(x-.4,top-.14,.19,'#101c28');text(String(u.sq),x-.4,top-.03,.32,'#ffd978');}
  if(u.dry&&u.side===0&&cam.z>=18){circle(x+.45,y+.3,.19,'#7a2a24');text('!',x+.45,y+.41,.32,'#fff');}
  if(b.type==='air'&&u.side===0&&u.fuel<C.air.fuel*tm(0,'airFuel')*.5)bar(x,y+.9,1,u.fuel/(C.air.fuel*tm(0,'airFuel')),'#8fc4ee');
  if(u.job&&u.job.t>0){const need=WAR.time[u.job.k];bar(x,y+.55,1,u.job.t/need,'#ffd978');}
}
/* паровоз и два вагона вдоль направления движения */
function drawTrain(u,x,y,col){
  ctx.save();ctx.translate(x,y);ctx.rotate(u.a);
  for(const off of [-3.5,-1.8]){oval2(off,.2,.85,.55,SHADOW);rect(off-.75,-.5,1.5,1,'#6d5138');rect(off-.65,-.38,1.3,.76,'#8a6a48');rect(off-.08,-.5,.16,1,col);rect(off+.75,-.07,.2,.14,'#2a2d30');}
  oval2(0,.22,1.15,.62,SHADOW);rect(-.95,-.55,.75,1.1,'#2f353a');rect(-.82,-.42,.48,.84,col);rect(-.2,-.38,1.15,.76,'#3d444a');circle(.62,0,.17,'#15181a');rect(.95,-.45,.14,.9,'#b4442f');
  ctx.restore();
  for(let i=0;i<4;i++){const q=(R.t*.8+i/4)%1;ctx.globalAlpha=.5*(1-q);circle(x+Math.cos(u.a)*.62-q*1.4,y+Math.sin(u.a)*.62-q*1.6,.2+q*.55,'#e4e8ea');}
  ctx.globalAlpha=1;
  if(u.hp<u.max)bar(x,y-1.1,1.8,u.hp/u.max,HPBAR[u.side]);
}
/* само изображение бойца или машины вокруг точки (0,0) */
function paintUnit(u,b,col,inf,walk,kick,aim,moving){
  ctx.save();
  const ship=b.cat==='sea';
  if(R.quality>0&&!ship)oval2(b.type==='air'?.9:.14,b.type==='air'?1.3:.2,inf?.34:.82,inf?.2:.46,SHADOW);
  ctx.strokeStyle=col;ctx.lineWidth=.08;ctx.beginPath();if(!ship)ctx.ellipse(0,.16,inf?.38:.85,inf?.22:.46,0,0,7);ctx.stroke();
  ctx.rotate(u.a);
  if(ship)drawShip(u,col,kick);
  else if(inf){
    ctx.scale(1.3,1.3);
    const fk=G.sides[u.side].faction,L=lookOf(u.side),guerrilla=u.role==='partisan',winter=u.role==='sniper'||u.role==='ski', coat=guerrilla?'#6b4f35':u.role==='engineer'?'#c08a3c':winter?'#eef4f8':L.coat;
    if(u.role==='ski'){seg(-.58,-.2,.58,-.2,'#5b4330',.07);seg(-.58,.2,.58,.2,'#5b4330',.07);}
    else{oval2(walk*.24,-.14,.14,.09,'#22282b');oval2(-walk*.24,.14,.14,.09,'#22282b');}   // ноги шагают
    ctx.translate(-kick*.09,0);ctx.rotate(walk*.09);
    rect(-.32,-.18,.2,.36,'#2c2418');rect(-.29,-.14,.14,.28,'#8a7048');rect(-.25,-.14,.04,.28,'#5c4a2f');                     // вещмешок
    oval2(0,0,.22,.34,'#17222c');oval2(0,0,.175,.29,coat);oval2(.05,-.08,.08,.13,'#ffffff30');rect(-.03,-.27,.07,.54,L.dark);
    seg(0,-.25,.26,-.06,coat,.12);seg(0,.25,.22,.14,coat,.12);circle(.27,-.05,.055,'#c9a489');circle(.23,.14,.055,'#c9a489'); // руки
    rect(-.1,-.32,.2,.09,col);rect(-.1,.23,.2,.09,col);
    if(u.role==='mg'){seg(.05,.12,.68,.12,'#1d252a',.13);seg(.54,.02,.54,.28,'#1d252a',.06);circle(.2,.24,.09,'#2e3a30');}
    else if(u.role==='at'){seg(-.34,.18,.72,.18,'#46523d',.17);seg(.6,.18,.74,.18,'#1d252a',.2);}
    else if(u.role==='spec'){if(C.factions[G.sides[u.side].faction].special){circle(-.3,0,.16,'#7a4632');seg(.05,.18,.6,.18,'#4c3428',.12);}else{circle(.4,.2,.15,'#2e3a30');seg(.3,.2,.66,.2,'#2e3a30',.16);}}
    else if(u.role==='sniper'){seg(-.12,.13,.9,.13,'#2d2a22',.07);rect(.14,.04,.24,.06,'#0f1418');oval2(-.22,0,.14,.3,'#e8eeea');}
    else if(u.role==='engineer'){seg(-.3,.2,.5,.2,'#6a4b2e',.07);rect(.46,.09,.2,.22,'#9aa4a8');rect(-.42,-.24,.14,.14,'#7a3b30');}
    else if(u.role==='smg'){seg(.02,.13,.5,.13,'#2d2a22',.1);circle(.24,.17,.11,'#1d252a');}
    else if(u.role==='medic'){rect(-.36,-.2,.24,.4,'#f4f9fc');rect(-.3,-.05,.12,.1,'#c8302c');rect(-.275,-.1,.07,.2,'#c8302c');}
    else if(u.role==='officer'){seg(.2,.14,.42,.14,'#1d252a',.08);rect(-.16,-.33,.3,.07,'#f2d48a');rect(-.16,.26,.3,.07,'#f2d48a');seg(-.2,-.2,.05,.2,'#5b3a26',.05);}
    else if(u.role==='mechanic'){seg(0,.2,.45,.2,'#9aa4a8',.09);circle(.5,.2,.1,'#9aa4a8');circle(.54,.2,.045,'#3a4246');rect(-.42,-.2,.14,.4,'#c23b31');}
    else if(u.role==='dog'){seg(.05,.13,.4,.13,'#33302a',.085);seg(.1,-.25,.45,-.55,'#3b2a1c',.03);oval2(.5,-.62,.27,.12,'#6b4a2f');oval2(.34,-.62,.14,.11,'#2b1e14');circle(.79,-.62,.11,'#7a5636');circle(.88,-.62,.045,'#1d1712');seg(.26,-.62,.06,-.68+walk*.1,'#4a3220',.06);}
    else{seg(-.04,.13,.62,.13,'#33302a',.085);seg(.4,.13,.66,.13,'#1d252a',.05);}
    if(winter){circle(.03,0,.175,'#4a6072');circle(.03,0,.145,'#f7fbff');circle(.09,0,.06,'#c9a489');}
    else if(guerrilla){circle(.03,0,.175,'#2b1e14');circle(.03,0,.14,'#8c6a46');circle(.0,-.03,.07,'#c29c70');rect(.05,-.12,.04,.24,'#c8302c');}
    else helmet(fk);
    if(kick>.45&&u.role!=='spec')tri(.66,.04,1.0+kick*.2,.13,.66,.22,'#ffe08a');
  } else if(b.type==='air'){
    drawPlane(u,col,kick);
  } else if(u.role==='truck'){
    for(const s of [-.5,.3]){rect(-.62,s,.34,.2,'#1c2123');rect(.22,s,.34,.2,'#1c2123');}
    rect(-.78,-.38,1.52,.76,'#252b2d');rect(-.72,-.33,.9,.66,lookOf(u.side).coat);for(let i=0;i<4;i++)rect(-.66+i*.22,-.33,.06,.66,'#ffffff55');
    rect(.24,-.34,.46,.68,'#c4cbc6');rect(.5,-.28,.13,.56,'#34495a');rect(.24,-.34,.14,.68,col);
  } else {
    const k=u.role==='heavy'?1.3:u.role==='apc'||u.role==='aacar'?.85:u.role==='rocket'?.95:1;ctx.scale(k,k);
    const roll=moving?(R.t*1.6)%.2:0;
    if(u.role==='apc'){rect(-.8,-.5,.62,.2,'#1c2123');rect(-.8,.3,.62,.2,'#1c2123');for(let i=0;i<3;i++){rect(-.76+i*.2+roll,-.5,.06,.2,'#475054');rect(-.76+i*.2+roll,.3,.06,.2,'#475054');}
      rect(.34,-.46,.34,.18,'#1c2123');rect(.34,.28,.34,.18,'#1c2123');rect(-.72,-.36,1.36,.72,'#262d30');rect(-.6,-.32,1.2,.64,lookOf(u.side).hull);rect(-.6,-.32,1.2,.09,'#ffffff40');oval2(.2,.16,.16,.1,'#eef5fac0');rect(-.6,-.32,.24,.64,col);tri(.6,-.32,.98,0,.6,.32,lookOf(u.side).deep);
      circle(0,0,.18,'#252b2d');circle(0,0,.14,lookOf(u.side).deep);seg(.05,0,.62-kick*.1,0,'#27323a',.09);if(kick>.4)tri(.64,-.1,1.0,0,.64,.1,'#ffe08a');}
    else if(u.role==='rocket'){const L=lookOf(u.side);
      for(const s of [-.5,.3]){rect(-.66,s,.36,.2,'#1c2123');rect(.28,s,.36,.2,'#1c2123');}
      rect(-.82,-.36,1.55,.72,'#151c20');rect(-.76,-.31,.95,.62,L.hull);rect(.26,-.33,.44,.66,L.deep);rect(.52,-.26,.12,.52,'#bfe6ff');rect(.26,-.33,.12,.66,col);
      for(let i=0;i<5;i++){rect(-.9+kick*.05,-.28+i*.135,1.2,.06,'#2b3338');circle(.3,-.25+i*.135,.035,'#c23b31');}
      if(kick>.2)for(let i=0;i<4;i++)circle(-1.05-i*.22,(i%2-.5)*.4,.18+i*.05,i<2?'#ffd978':'#cfd8dd99');}
    else{
      for(const s of [-.57,.29]){rect(-.82,s,1.6,.28,'#252b2d');for(let i=0;i<8;i++)rect(-.82+i*.2+roll,s,.08,.28,'#475054');rect(-.82,s+.11,1.6,.06,'#1c2123');}
      const L=lookOf(u.side);rect(-.74,-.42,1.46,.84,'#151c20');rect(-.68,-.36,1.34,.72,L.hull);rect(-.68,-.36,1.34,.1,'#ffffff40');rect(-.68,.26,1.34,.1,'#00000033');rect(-.68,-.36,.3,.72,col);rect(.34,-.36,.32,.72,L.deep);
      oval2(-.2,-.2,.2,.11,'#eef5fac0');oval2(.22,.2,.17,.1,'#eef5fac0');oval2(.52,-.18,.09,.08,'#eef5fac0');rect(-.6,-.26,.18,.2,'#848e89');rect(-.6,.06,.18,.2,'#848e89');rect(.44,-.2,.12,.12,'#848e89');
      if(aim)ctx.rotate(u.ta-u.a);      // башня смотрит на цель
      ctx.translate(-kick*.1,0);                          // откат башни
      circle(-.02,0,.36,'#151c20');circle(-.02,0,.3,L.deep);circle(-.05,-.04,.23,L.hull);oval2(-.14,.1,.11,.08,'#eef5fac0');
      const len=(u.role==='spg'?1.45:u.role==='heavy'?1.05:u.role==='flametank'?.55:.86)-kick*.22;if(u.role==='spg')rect(-.5,-.36,.55,.72,L.hull);
      if(u.role==='aacar'){for(const d of [-.16,.1]){rect(.15,d,.82-kick*.12,.06,'#252b2d');rect(.88,d-.015,.12,.09,'#252b2d');}}
      else if(u.role==='flametank'){rect(.2,-.11,len,.22,'#5a4034');circle(.22+len,0,.13,'#ff9d3d');for(const d of [-.24,.06])rect(-.72,d,.26,.18,'#a8432f');}
      else{rect(.2,-.08,len,.16,'#252b2d');rect(.2+len-.12,-.11,.12,.22,'#252b2d');}
      circle(-.12,0,.13,col);circle(.06,-.11,.07,'#e9eeec');seg(-.26,.2,-.6,.34,'#252b2d',.03);
      if(kick>.35){tri(.2+len,-.2,.75+len+kick*.3,0,.2+len,.2,'#ffd978');circle(.3+len,0,.14,'#fff3c4');}
    }
  }
  ctx.restore();
}
function flames(x,y,s){
  for(let i=0;i<3;i++){const f=Math.sin(R.t*9+i*2.3+x);tri(x+(i-1)*s*.7-s*.35,y,x+(i-1)*s*.7+f*s*.2,y-s*(1.1+f*.35),x+(i-1)*s*.7+s*.35,y,i===1?'#ffb03a':'#e8742f');}
}
function drawTraces(){
  for(const d of decals){
    if(!onScreen(d.x,d.y,4))continue;
    const age=G.time-d.t;if(age>150||age<0)continue;
    ctx.globalAlpha=Math.min(1,(150-age)/40);
    const r=d.r||1;
    oval2(d.x,d.y,r*.75,r*.55,'#4a514f88');oval2(d.x,d.y,r*.45,r*.32,'#2b2f2ecc');
    for(let i=0;i<7;i++){const a=d.a+i*.9;circle(d.x+Math.cos(a)*r*(.7+i%3*.18),d.y+Math.sin(a)*r*(.5+i%2*.15),.08+r*.04,'#3a3f3eaa');}
    if(r>=1.2&&r<2.5){ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);rect(-.55,-.32,1.1,.64,'#33302c');rect(-.3,-.2,.5,.4,'#1f1d1b');rect(.1,-.05,.75,.1,'#1f1d1b');ctx.restore();
      if(age<25&&R.quality>0){smoke(d.x,d.y,.16,2);if(age<9)flames(d.x,d.y,.3);}}
    ctx.globalAlpha=1;
  }
  for(const p of G.pontoons){
    for(const [i] of p.cells){const x=i%MW,y=(i/MW)|0;if(!onScreen(x,y,2))continue;oval2(x+.5,y+.62,.62,.34,'#27343c');rect(x,y+.14,1.02,.72,'#9a7349');for(let k=0;k<3;k++)rect(x+.06+k*.33,y+.14,.05,.72,'#5d432a');}
    if(p.hp<SAB.pontoon.hp&&onScreen(p.x,p.y))bar(p.x,p.y-.9,1.4,p.hp/SAB.pontoon.hp,'#ffd978');
  }
  for(const w of G.wires){
    if(!onScreen(w.x,w.y,2))continue;
    ctx.strokeStyle='#3b3f43';ctx.lineWidth=.07;
    for(const dy of [-.35,.35]){ctx.beginPath();for(let k=0;k<6;k++)ctx.ellipse(w.x-1+k*.4,w.y+dy,.26,.3,0,0,7);ctx.stroke();}
    for(const dx of [-1.2,0,1.2])rect(w.x+dx-.06,w.y-.6,.12,1.2,'#6b4b32');
    seg(w.x-1.2,w.y+.62,w.x+1.2,w.y+.62,sideColor(w.s),.08);
  }
  for(const m of G.mines){
    if(!onScreen(m.x,m.y,2)||!mineSeen(0,m))continue;
    oval2(m.x,m.y+.08,.34,.22,'#00000040');circle(m.x,m.y,.24,'#3f4a32');circle(m.x,m.y,.1,sideColor(m.s));
    for(let k=0;k<4;k++){const a=k*1.571+.78;seg(m.x+Math.cos(a)*.22,m.y+Math.sin(a)*.22,m.x+Math.cos(a)*.36,m.y+Math.sin(a)*.36,'#2b3222',.07);}
  }
  for(const t of G.trenches)if(t.lv>1){oval2(t.x,t.y+.1,1.9,1.45,'#5b4a38aa');for(let i=0;i<10;i++){const a=i*.628;oval2(t.x+Math.cos(a)*1.7,t.y+Math.sin(a)*1.3,.3,.18,t.lv>2?'#7d858c':'#9a8c66');}if(t.lv>2){rect(t.x-.6,t.y-1.5,1.2,.5,'#6e4f33');rect(t.x-.7,t.y-1.62,1.4,.18,'#f7fbff');}}
  for(const t of G.trenches){
    if(!onScreen(t.x,t.y,3))continue;
    oval2(t.x,t.y+.1,1.55,1.05,'#6d5a44');oval2(t.x,t.y,1.2,.75,'#3d3125');oval2(t.x,t.y+.12,1.0,.52,'#57462f');
    for(let i=0;i<14;i++){const a=i/14*6.283;if(a>1.1&&a<2.1)continue;oval2(t.x+Math.cos(a)*1.4,t.y+Math.sin(a)*.95,.27,.19,'#4f463a');oval2(t.x+Math.cos(a)*1.4,t.y+Math.sin(a)*.95-.05,.23,.15,'#b9a986');}
  }
}
/* туман: крошечная маска «не видно», растянутая на карту, даёт мягкие края */
let fogCv=null,fogStamp=-1,fogMap=null;
function drawFog(){
  if(!G.fog||!MAP.vis)return;
  if(fogCv&&(fogCv.width!==VW||fogCv.height!==VH)){fogCv=null;fogStamp=-1;}
  fogCv??=Object.assign(document.createElement('canvas'),{width:VW,height:VH});
  if(fogStamp!==MAP.visT||fogMap!==MAP){
    fogStamp=MAP.visT;fogMap=MAP;
    const g=fogCv.getContext('2d'),img=g.createImageData(VW,VH),v=MAP.vis[0];
    for(let i=0;i<v.length;i++){img.data[i*4]=22;img.data[i*4+1]=34;img.data[i*4+2]=52;img.data[i*4+3]=v[i]?0:96;}
    g.putImageData(img,0,0);
  }
  ctx.imageSmoothingEnabled=true;ctx.drawImage(fogCv,0,0,VW*VC,VH*VC);
}
/* кольца котлов и точки маршрутов конвоев */
function drawCauldrons(){
  for(const o of G.outposts)if(o.strike>G.time&&cam.z>=10&&(!G.fog||o.owner===0||canSee(0,o.x,o.y)))text('ЗАБАСТОВКА',o.x,o.y-3.4,.75);
  if(G.joint){const o=G.outposts[G.joint.site];ctx.strokeStyle='#6fe08a';ctx.lineWidth=.3;ctx.setLineDash([.8,.5]);ctx.lineDashOffset=-R.t*2;ctx.beginPath();ctx.arc(o.x,o.y,3+.3*Math.sin(R.t*3),0,7);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;text(`ОБЩАЯ ЦЕЛЬ ${Math.ceil(G.joint.until-G.time)} с`,o.x,o.y-4.2,.75);}
  for(const c of G.cauldrons||[]){
    if(c.side!==0&&G.fog&&!canSee(0,c.x,c.y))continue;
    const col=c.side===0?'#ff4d3d':'#ffd34d';
    ctx.globalAlpha=.1+.05*Math.sin(R.t*4);circle(c.x,c.y,c.r+1,col);ctx.globalAlpha=1;
    ctx.strokeStyle=col;ctx.lineWidth=.22;ctx.setLineDash([.7,.4]);ctx.lineDashOffset=-R.t;ctx.beginPath();ctx.arc(c.x,c.y,c.r+1,0,7);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;
    if(cam.z>=10)text(`КОТЁЛ ${c.t} с`,c.x,c.y-c.r-1.6,.8);
  }
  const cv=G.sides[0].convoy;
  if(cv)cv.routes.forEach((p,i)=>{ctx.globalAlpha=i===cv.route?1:.45;circle(p.x,p.y,.55,'#08182a');circle(p.x,p.y,.4,'#ffd34d');text(String(i+1),p.x,p.y+.22,.62);ctx.globalAlpha=1;});
}
function drawBuilding(b){
  const d=C.buildings[b.type],n=d.size;if(!onScreen(b.x,b.y,3))return;
  const col=sideColor(b.side),x=b.tx+.08,y=b.ty+.08,s=n-.16;
  if(b.ruined&&R.quality>0){smoke(b.x,b.y-.3,.14*n,2.4);flames(b.x,b.y+.2,.28*n);}
  const live=b.id<0||b.type==='repair'||b.type==='oil'||b.type==='radar'; /* портреты и анимированные — без кэша */
  const ang=d.tower?Math.round((b.a||0)*8)/8:0,stars=d.tower?Math.min(5,Math.ceil(Object.values(b.up||{}).reduce((a,v)=>a+v,0)/3)):0;
  if(live)paintBuilding(b);
  else stampSprite(`b|${b.type}|${b.side}|${G.sides[b.side].faction}|${b.build>0}|${!!b.ruined}|${ang}|${stars}|${d.tower&&bup(b,'barrel')?1:0}|${b.tier||0}`,b.x,b.y,n*.7+1.6,
    ()=>paintBuilding({...b,tx:-n/2,ty:-n/2,x:0,y:0,a:ang}));
  if(!b.ruined&&b.type==='factory'&&R.quality>1&&b.build<=0)smoke(x+s-.25,y-.3,.13);
  if(b.type==='airfield'&&!b.ruined&&(R.t*2|0)%2)circle(x+s-.52,y+.06,.09,'#ffd34d');
  const max=bldStats(b).hp;
  if(b.build>0)bar(b.x,b.ty-.3,s,1-b.build/d.build,'#8fc4ee');else if(!b.ruined&&b.hp<max-1)bar(b.x,b.ty-.3,s,b.hp/max,HPBAR[b.side]);
  if(b.work>0&&!b.ruined){bar(b.x,b.ty-.55,s,1-b.work/b.workAll,'#ffb547');if(cam.z>=14)text('🏗',b.tx+.25,b.ty+.3,.5);}
  if(b.tier&&b.build<=0)for(let i=0;i<=b.tier;i++){const sx=b.tx+.12+i*.27,sy=b.ty+n+.02;circle(sx,sy,.13,'#08182a');circle(sx,sy,.085,'#ffd34d');}
  if(isRaw(b)&&b.side===0&&!b.ruined&&b.build<=0&&!rawNear(b)&&cam.z>=12){
    /* штабель на складе: растёт по мере заполнения */
    const fill=(b.store||0)/storeCap(b),c={food:'#d9b45a',fuel:'#6f7f8a',wood:'#9a6a40'}[rawKey(b)];
    for(let i=0;i<Math.ceil(fill*6);i++){const cx=b.tx+n+.05+(i%2)*.3,cy=b.ty+n-.35-(i/2|0)*.28;rect(cx,cy,.26,.24,c);rect(cx,cy,.26,.06,'#f7fbff');}
    if(fill>=1){circle(b.x,b.ty-.35,.3,'#c9473d');text('!',b.x,b.ty-.34,.42,'#fff');}
    else if(R.quality>0&&b.type==='oil'&&b.tier)smoke(b.x+n*.3,b.ty,.1);
  }
  if(b.lv>1&&cam.z>=18)text(b.type==='airfield'?'✈ '+b.lv:''+b.lv,b.tx+n-.2,b.ty+n-.05,.45);
}
function paintBuilding(b){
  const d=C.buildings[b.type],n=d.size;
  const x=b.tx+.08,y=b.ty+.08,s=n-.16,col=sideColor(b.side);
  if(b.type==='airfield'&&!b.ruined){
    ctx.globalAlpha=b.build>0?.55:1;rect(x,y,s,s,'#7d8185');rect(x+.1,b.y-.35,s-.2,.95,'#4b5054');for(let i=0;i<5;i++)rect(x+.3+i*.52,b.y+.09,.28,.07,'#e9ecec');
    ctx.fillStyle='#5f6a55';ctx.beginPath();ctx.arc(x+.7,y+.75,.6,Math.PI,0);ctx.fill();rect(x+.1,y+.75,1.2,.18,'#3c4436');
    rect(x+s-.75,y+.15,.45,.75,'#8a8f93');rect(x+s-.85,y+.1,.65,.28,col);
    if(cam.z>=18||b.id>=0)text('✈',x+.7,y+1.5,.55);if(b.tier)TIER_ART.airfield(x,y,col,b.tier);ctx.globalAlpha=1;return;
  }
  oval2(b.x+.2,b.y+.3,n*.62,n*.5,'#8a867755');
  ctx.globalAlpha=b.build>0?.55:1;
  if(b.ruined){rect(x,y+.2,s,s-.2,'#5d6164');for(let i=0;i<6;i++)rect(x+((i*37)%9)/10*s,y+((i*53)%7)/8*s,s*.3,s*.14,i%2?'#383e42':'#8b8f8e');}
  else if(PAINT[b.type]){PAINT[b.type](x,y,col);}
  else if(d.tower){
    for(let i=0;i<10;i++){const a=i*.628;oval2(b.x+Math.cos(a)*.45,b.y+Math.sin(a)*.4,.18,.12,'#8f8567');oval2(b.x+Math.cos(a)*.43,b.y+Math.sin(a)*.37,.11,.05,'#dbe0dd');}
    circle(b.x,b.y,.33,'#686e68');
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a||0);
    if(b.type==='tmg'){rect(0,-.14,.66,.08,'#1d262b');rect(0,.07,.66,.08,'#1d262b');}
    else if(b.type==='tat'){rect(-.1,-.08,.95,.16,'#1d262b');rect(.05,-.3,.11,.6,'#8d958f');}
    else if(b.type==='tfl'){rect(0,-.09,.55,.18,'#5a4034');circle(.62,0,.11,'#ff9d3d');circle(-.28,-.22,.13,'#7a4632');circle(-.28,.22,.13,'#7a4632');}
    else if(b.type==='tart'){rect(-.15,-.14,.8,.28,'#1d262b');seg(-.1,0,-.58,-.32,'#454e50',.1);seg(-.1,0,-.58,.32,'#454e50',.1);}
    else if(b.type==='ttank'){rect(-.42,-.3,.72,.6,'#4d5746');rect(.2,-.07,.8,.14,'#1d262b');rect(.92,-.1,.12,.2,'#1d262b');}
    else if(b.type==='tmor'){seg(-.05,0,.42,0,'#1d262b',.22);circle(.44,0,.12,'#0f1417');seg(.2,0,.05,-.34,'#454e50',.07);seg(.2,0,.05,.34,'#454e50',.07);circle(-.36,.22,.1,'#59604a');circle(-.36,-.22,.1,'#59604a');}
    else{rect(0,-.13,.72,.07,'#1d262b');rect(0,.07,.72,.07,'#1d262b');seg(-.4,-.4,.4,.4,'#454e50',.08);}
    circle(0,0,.21,col);circle(-.05,-.06,.08,'#ffffff66');
    if(bup(b,'barrel'))rect(.05,-.035,.7,.07,'#1d262b');ctx.restore();
    const stars=Math.min(5,Math.ceil(Object.values(b.up||{}).reduce((a,v)=>a+v,0)/3));for(let i=0;i<stars;i++)circle(b.x-.35+i*.17,b.y+.55,.06,'#ffd34d');
  } else {
    const roof={barracks:['#4f6b3d','#678650'],factory:['#3f586e','#56738c'],house:['#963f37','#b8574a'],plant:['#96702c','#bb9140'],hospital:['#c9d6de','#e8f1f6'],warehouse:['#7d5a35','#9d7648'],port:['#2f6656','#44826e'],lab:['#46489a','#6265bb'],station:['#5b3f3a','#7a5850']}[b.type]||ROOFS[0];
    house(ctx,b.x,b.y-.05,s*.86,s*.72,roof,b.type==='hospital'?'#e3ddd0':'#a37c57',false);
    rect(x+.02,y+.02,.12,.5,'#4a3b2e');rect(x+.14,y+.02,.42,.28,col);
    if(b.type==='hospital'){rect(b.x-.11,b.y-.62,.22,.62,'#b4463c');rect(b.x-.31,b.y-.42,.62,.22,'#b4463c');}
    else{circle(b.x,b.y-.22,.34,'#141c20cc');text({plant:'▣',barracks:'⚔',factory:'⚙',house:'⌂',warehouse:'▦',port:'⚓',lab:'⚗',station:'╪'}[b.type],b.x,b.y-.06,.46);}
    if(b.type==='plant'){rect(x+s-.3,b.y+.15,.34,.34,'#9a7d4e');rect(x-.02,b.y+.2,.3,.3,'#8c7150');}
    if(b.type==='factory'){rect(x+s-.4,y-.25,.3,.75,'#634a42');}
    if(b.type==='station'){rect(x-.15,y+s-.28,s+.3,.2,'#8a8f93');for(const k of [0,.12])seg(x-.3,y+s+.04+k,x+s+.3,y+s+.04+k,'#3b332b',.05);rect(x+s-.22,y-.2,.16,.85,'#6d5a48');circle(x+s-.14,y-.14,.14,'#f7fbff');}
  }
  if(!b.ruined&&b.tier)TIER_ART[b.type]?.(x,y,col,b.tier);
  ctx.globalAlpha=1;
}
function smoke(x,y,r,rise=1.3){for(let i=0;i<4;i++){const t=(R.t*.32+i/4+x*.1)%1;circle(x+t*.8,y-t*rise,r*(1+t*2.2),`rgba(208,212,212,${.42*(1-t)})`);}}
function drawSite(o){
  if(!onScreen(o.x,o.y,9))return;
  const col=sideColor(o.owner),Rc=C.capture.radius;
  if(o.owner>=0){ctx.globalAlpha=.1;circle(o.x,o.y,Rc,col);ctx.globalAlpha=1;}
  ctx.strokeStyle=o.owner<0?'#4d5a5e':col;ctx.globalAlpha=.55;ctx.lineWidth=.11;ctx.setLineDash([.45,.4]);ctx.beginPath();ctx.arc(o.x,o.y,Rc,0,7);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  const sp=R.sprites;
  if(o.kind==='post')stamp(sp.post,o.x,o.y);
  else if(o.kind==='village'){stamp(sp.village,o.x,o.y);if(R.quality>1)smoke(o.x-1.34,o.y-2.1,.1);}
  else if(o.kind==='mine'){stamp(sp.mine,o.x,o.y);if(R.quality>1&&o.owner>=0)smoke(o.x-2.1,o.y-2.3,.12);}
  else if(o.kind==='bridge'&&o.down){ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.a*Math.PI/180+Math.PI/2);
    for(const s of [-1,1]){rect(s*3.6-.7,-1.1,1.4,2.2,'#6b543b');for(let i=0;i<4;i++)rect(s*(2.9-((i*7)%3)*.25)-.25,-1+i*.55,.6,.22,'#8a6c49');}
    for(let i=0;i<6;i++)oval2(Math.sin(i*4.1)*2.2,Math.cos(i*2.7)*1.1,.3,.14,'#4c3b29');ctx.restore();}
  else if(o.kind==='bridge'){ctx.save();ctx.translate(o.x,o.y);let a=(o.a+90)%180;if(a>90)a-=180;ctx.rotate(a*Math.PI/180);stamp(sp.bridge,0,0);ctx.restore();}
  else if(o.kind==='town'){stamp(sp.towns[(o.x|0)%2],o.x,o.y);
    if(R.quality>1){smoke(o.x-2.45,o.y-3.95,.1);smoke(o.x+2.95,o.y-3.8,.1);smoke(o.x-1.5,o.y+1.9,.1);}}
  else if(o.kind==='factory'){stamp(sp.factory,o.x,o.y);
    if(o.owner>=0&&R.quality>0){smoke(o.x+2.18,o.y-3.6,.2,2.2);smoke(o.x+3.03,o.y-3.6,.2,2.2);}}
  else{stamp(sp.spring,o.x,o.y);
    if(R.quality>0)for(let i=0;i<5;i++){const t=(R.t*.22+i/5)%1;circle(o.x-.8+i*.38+Math.sin(R.t+i)*.15,o.y-.1-t*1.5,.16+t*.4,`rgba(236,246,244,${.3*Math.sin(t*3.14)})`);}}
  if(o.kind==='bridge'&&!o.down&&o.dhp<bridgeMax(o))bar(o.x,o.y-2.4,2.4,o.dhp/bridgeMax(o),'#c9a36a');
  if(o.owner===0&&o.stock>0&&cam.z>=16){rect(o.x-2.4,o.y+.5,.55,.45,'#8c7150');rect(o.x-2.35,o.y+.55,.45,.12,'#b08d60');}
  if(o.owner>=0&&o.hp<=0&&C.sites[o.kind].gun)text('✖',o.x,o.y+.3,.9,'#f2b5ae');
  if(o.owner>=0&&R.quality>0&&G.time-(o.hit??-99)<12&&o.hp<fortHp(o)*.5){smoke(o.x+.8,o.y-.6,.25,2.4);flames(o.x+.8,o.y,.5);flames(o.x-1,o.y+.6,.35);}
  const [fx,fy]={post:[-.1,.1],village:[.2,.2],town:[-.9,.4],factory:[-1.4,3],mine:[3,2.2],spring:[1.9,.1],bridge:[.9,-1.6]}[o.kind];
  flag(o.x+fx,o.y+fy,o.owner);
  const low={post:2.9,village:3.6,town:5.3,factory:4.2,mine:3.9,spring:2.9,bridge:3.9}[o.kind];
  if(o.owner>=0&&o.hp>0&&o.hp<fortHp(o))bar(o.x,o.y+low-.75,2.4,o.hp/fortHp(o),'#e0c97a');
  if(o.cap>0){ctx.strokeStyle='#141c20aa';ctx.lineWidth=.5;ctx.beginPath();ctx.arc(o.x,o.y,Rc,0,7);ctx.stroke();
    ctx.strokeStyle=sideColor(o.capSide);ctx.lineWidth=.32;ctx.beginPath();ctx.arc(o.x,o.y,Rc,-1.57,-1.57+6.283*o.cap/C.capture.time);ctx.stroke();}
  if(cam.z>=13)plate(ICONS[o.kind]+' '+(o.capital?'Столица':o.kind==='post'?'':C.sites[o.kind].name)+' '+o.name+(o.lv>1?' · '+o.lv:'')+(o.down?' — взорван':'')+(o.cut?' · ✂ отрезан':''),o.x,o.y+low,o.owner<0?'#e4e8e4':LIGHT[o.owner]);
}
function drawBase(b){
  if(b.unused)return;
  if(!onScreen(b.x,b.y,6))return;const col=sideColor(b.side);
  stampSprite(`hq|${b.side}|${G.sides[b.side].faction}`,b.x,b.y,4.4,()=>paintBase({x:0,y:0,side:b.side},col));
  if(G.out[b.side]){circle(b.x,b.y,1.6,'#2b2f30cc');if(R.quality>0)smoke(b.x,b.y,.3,2.4);plate('Разрушенный штаб',b.x,b.y+3.5);return;}
  flag(b.x+.2,b.y-.9,b.side);
  bar(b.x,b.y+2.45,3.4,b.hp/b.max,HPBAR[b.side]);
  plate(b.side?'Штаб: '+fac(b.side).name:'Ваш штаб',b.x,b.y+3.5,LIGHT[b.side]);
}
function paintBase(b,col){
  oval2(b.x,b.y+.2,3.4,2.6,'#8a867766');
  sandbagRing(b.x,b.y+.1,2.55);
  house(ctx,b.x,b.y,2.7,2,['#35587c','#4a759c'],'#b08a60',true);
  for(const dx of [-1.75,1.75]){rect(b.x+dx-.4,b.y-1.2,.8,1.55,'#a25a48');rect(b.x+dx+.08,b.y-1.2,.32,1.55,'#7f4236');for(let i=0;i<8;i++)rect(b.x+dx-.4,b.y-1.05+i*.18,.8,.025,'#00000040');rect(b.x+dx-.5,b.y-1.42,1,.3,'#5b3a33');tri(b.x+dx-.56,b.y-1.38,b.x+dx,b.y-2.1,b.x+dx+.56,b.y-1.38,'#35587c');tri(b.x+dx-.56,b.y-1.38,b.x+dx,b.y-2.1,b.x+dx-.04,b.y-1.38,'#f7fbff');rect(b.x+dx-.15,b.y-.8,.3,.36,'#e8e0d0');rect(b.x+dx-.11,b.y-.76,.22,.29,'#ffc766');}
  rect(b.x-.55,b.y-.72,1.1,.3,col);
}
function sandbagRing(x,y,r){for(let i=0;i<26;i++){const a=i/26*6.283;if(Math.abs(a-1.57)<.45)continue;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.82;oval2(px+.07,py+.1,.27,.17,SHADOW);oval2(px,py,.27,.17,'#8f8567');oval2(px-.02,py-.05,.18,.08,'#dbe0dd');}}
/* ---------- обзорная карта: значки постоянного экранного размера ---------- */
function drawOverview(){
  const z=cam.z,px=1/z;                              // один экранный пиксель в тайлах
  for(const u of G.units)if(!hidden(u))rect(u.x-1.5*px,u.y-1.5*px,3*px,3*px,sideColor(u.side));
  for(const b of G.blds)rect(b.x-2.5*px,b.y-2.5*px,5*px,5*px,sideColor(b.side));
  const mark=(x,y,r,fill,ch,cap,capCol)=>{
    circle(x,y,(r+1.5)*px,'#11191ce6');circle(x,y,r*px,fill);
    if(cap>0){ctx.strokeStyle=capCol;ctx.lineWidth=3*px;ctx.beginPath();ctx.arc(x,y,(r+3)*px,-1.57,-1.57+6.283*cap);ctx.stroke();}
    ctx.font=`700 ${r*1.35*px}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#10181c';ctx.fillText(ch,x,y+px*.5);ctx.textBaseline='alphabetic';
  };
  const small=cam.z<3?.75:1;
  for(const o of G.outposts)mark(o.x,o.y,(o.capital?10:8)*small,o.owner<0?'#d5d8d2':LIGHT[o.owner],ICONS[o.kind],o.cap/C.capture.time,o.capSide<0?'#fff':LIGHT[o.capSide]);
  for(const b of G.bases)if(!G.out[b.side])mark(b.x,b.y,11,LIGHT[b.side],'★',0);
}

/* ---------- смена дня и ночи (только вид) ---------- */
function nightLevel(){
  const p=(G.time%C.sim.dayLength)/C.sim.dayLength;        // 0..0,5 день, вечер, ночь, рассвет
  return p<.5?0:p<.65?(p-.5)/.15:p<.88?1:(1-p)/.12;
}
let lamp=null;
function drawNight(over){
  const n=nightLevel();if(n<=0)return;
  const x=cam.x-cam.w/cam.z,y=cam.y-cam.h/cam.z,w=2*cam.w/cam.z,h=2*cam.h/cam.z;
  rect(x,y,w,h,`rgba(200,105,50,${.16*Math.sin(n*Math.PI)})`);     // закат и рассвет
  rect(x,y,w,h,`rgba(10,22,56,${n*(over?.3:.48)})`);
  if(over||R.quality<1)return;
  if(!lamp){lamp=document.createElement('canvas');lamp.width=lamp.height=64;const g=lamp.getContext('2d');glow(g,32,32,32,'255,190,100',.6);}
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=n*.75;
  const light=(lx,ly,r)=>{if(onScreen(lx,ly,r))ctx.drawImage(lamp,lx-r,ly-r,r*2,r*2);};
  for(const b of G.bases)if(!G.out[b.side])light(b.x,b.y,5);
  for(const t of G.trenches)light(t.x,t.y,2);
  for(const u of G.units)if(C.units[u.role].type==='tank'&&!hidden(u))light(u.x+Math.cos(u.a)*2.4,u.y+Math.sin(u.a)*2.4,1.7);
  for(const b of G.blds)if(!b.ruined)light(b.x,b.y,2.2);
  for(const o of G.outposts)if(o.kind==='town'||o.kind==='village')light(o.x,o.y,o.kind==='town'?6:4);else if(o.owner>=0)light(o.x,o.y,3.5);
  for(const u of G.units)if(C.units[u.role].type!=='inf'&&!hidden(u))light(u.x+Math.cos(u.a),u.y+Math.sin(u.a),1.3);
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}

/* ---------- атмосфера (только вид) ---------- */
let cloud=null,warm=null;
function drawWater(){
  const hw=cam.w/cam.z/2,hh=cam.h/cam.z/2;ctx.lineWidth=.07;ctx.strokeStyle='#e8f8ff';ctx.lineCap='round';
  for(let y=Math.floor(cam.y-hh);y<=cam.y+hh;y++)for(let x=Math.floor(cam.x-hw);x<=cam.x+hw;x++){
    if(tileAt(x,y)!==T.WATER)continue;const h=hash(x,y,41);if(h%5)continue;
    const k=Math.sin(R.t*1.7+h%628/100);if(k<=0)continue;
    const px=x+.2+(h>>5)%50/100,py=y+.3+(h>>11)%40/100;ctx.globalAlpha=k*.6;ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px+.22,py-.12,px+.45,py);ctx.stroke();
  }
  ctx.globalAlpha=1;ctx.lineCap='butt';
}
function drawSparkles(){
  const s=5,hw=cam.w/cam.z/2,hh=cam.h/cam.z/2;ctx.fillStyle='#fff';
  for(let j=Math.floor((cam.y-hh)/s);j<=(cam.y+hh)/s;j++)for(let i=Math.floor((cam.x-hw)/s);i<=(cam.x+hw)/s;i++){
    const h=hash(i,j,51),x=i*s+h%500/100,y=j*s+(h>>9)%500/100,k=Math.sin(R.t*2.2+h%628/100);
    if(k<.75||tileAt(x|0,y|0)!==T.SNOW)continue;const r=(k-.75)*.9;
    ctx.globalAlpha=(k-.75)*4;ctx.fillRect(x-r,y-.025,r*2,.05);ctx.fillRect(x-.025,y-r,.05,r*2);
  }
  ctx.globalAlpha=1;
}
function drawClouds(){
  if(!cloud){cloud=document.createElement('canvas');cloud.width=cloud.height=128;const g=cloud.getContext('2d');
    for(const [x,y,r] of [[50,60,42],[80,70,36],[68,44,30],[40,80,28]])glow(g,x,y,r,'36,66,110',.2);}
  const W=110,hw=cam.w/cam.z/2,hh=cam.h/cam.z/2,d=R.t*.7;
  for(let j=Math.floor((cam.y-hh-30)/W);j<=(cam.y+hh)/W;j++)for(let i=Math.floor((cam.x-hw-40-d)/W);i<=(cam.x+hw-d)/W;i++){
    const h=hash(i,j,61);ctx.drawImage(cloud,i*W+d+h%60,j*W+(h>>8)%60,40,30);}
}
/* тёплый свет солнца слева сверху и холодная тень по краям */
function drawLight(){
  if(!warm||warm.w!==cam.w||warm.h!==cam.h){
    const c=document.createElement('canvas');c.width=Math.max(1,cam.w>>2);c.height=Math.max(1,cam.h>>2);const g=c.getContext('2d');
    glow(g,0,0,Math.max(c.width,c.height)*.95,'255,214,150',.2);
    const v=g.createRadialGradient(c.width/2,c.height/2,Math.min(c.width,c.height)*.45,c.width/2,c.height/2,Math.hypot(c.width,c.height)*.6);
    v.addColorStop(0,'rgba(20,50,90,0)');v.addColorStop(1,'rgba(20,50,90,.28)');g.fillStyle=v;g.fillRect(0,0,c.width,c.height);
    warm={c,w:cam.w,h:cam.h};
  }
  ctx.drawImage(warm.c,0,0,cam.w,cam.h);
}

/* ---------- кадр ---------- */
function draw(dt,alpha){
  R.t+=dt;
  const d=cam.dpr;ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#151d22';ctx.fillRect(0,0,cam.w,cam.h);
  if(!G)return;
  const k=cam.z*d,over=isOverview();ctx.setTransform(k,0,0,k,cv.width/2-cam.x*k,cv.height/2-cam.y*k);
  const x0=Math.max(0,((cam.x-cam.w/cam.z/2)/CH)|0),x1=Math.min(Math.ceil(MW/CH)-1,((cam.x+cam.w/cam.z/2)/CH)|0);
  const y0=Math.max(0,((cam.y-cam.h/cam.z/2)/CH)|0),y1=Math.min(Math.ceil(MH/CH)-1,((cam.y+cam.h/cam.z/2)/CH)|0);
  if(over){ctx.drawImage(R.over,0,0,MW,MH);drawTerritory(true);drawFog();drawNight(true);drawOverview();drawSelection();}
  else{
    /* новые куски земли строим по паре за кадр; пока их нет — видна грубая карта */
    let budget=R.chunks.size?2:99;
    for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){
      if(!R.chunks.has(cy*1000+cx)&&budget--<=0){ctx.drawImage(R.over,cx*CH*OV,cy*CH*OV,CH*OV,CH*OV,cx*CH,cy*CH,CH+.02,CH+.02);continue;}
      ctx.drawImage(chunk(cx,cy),cx*CH,cy*CH,CH+.03,CH+.03);
    }
    if(R.quality>0)drawWater();
    drawTerritory(false);
    if(R.quality>1)drawSparkles();
    drawWorld(dt,alpha);if(R.quality>1)drawClouds();drawFog();drawNight(false);drawSelection();
  }
  const w=G.weather;
  if(w.left>0&&onScreen(w.x,w.y,C.weather.radius)){const g=ctx.createRadialGradient(w.x,w.y,2,w.x,w.y,C.weather.radius);g.addColorStop(0,'#eef3f4aa');g.addColorStop(1,'#eef3f400');ctx.fillStyle=g;ctx.fillRect(w.x-C.weather.radius,w.y-C.weather.radius,C.weather.radius*2,C.weather.radius*2);}
  if(!over&&R.quality>1){ctx.strokeStyle='#ffffff55';ctx.lineWidth=.06;ctx.beginPath();
    const w0=cam.w/cam.z,h0=cam.h/cam.z;
    for(let i=0;i<26;i++){const px=cam.x-w0/2+((i*37.7+R.t*(3+i%4))%(w0+6))-3,py=cam.y-h0/2+((i*17.3)%h0)+Math.sin(R.t+i)*.4;ctx.moveTo(px,py);ctx.quadraticCurveTo(px+1,py-.25,px+2.2,py);}
    ctx.stroke();}
  /* снегопад в координатах экрана */
  ctx.setTransform(d,0,0,d,0,0);
  if(R.quality>0&&!over)drawLight();
  if(typeof drawYields==='function')drawYields(over);
  const storm=!over&&w.left>0&&Math.hypot(cam.x-w.x,cam.y-w.y)<C.weather.radius+cam.w/cam.z/2;
  if(R.quality>0&&!over){
    const n=Math.round(R.flakes.length*(R.quality>1?storm?1:.45:.2));ctx.fillStyle='#ffffffb0';
    for(let i=0;i<n;i++){const f=R.flakes[i];f.y+=f.v*dt*(storm?3:1);f.x+=(storm?.35:.02)*dt;if(f.y>1)f.y-=1;if(f.x>1)f.x-=1;ctx.fillRect(f.x*cam.w,f.y*cam.h,f.s,f.s);}
  }
  document.getElementById('frost').classList.toggle('storm',storm);
}
function drawWorld(dt,alpha){
  if(R.quality>1){
    for(const p of R.feet.items)if(p.t>0){p.t-=dt;ctx.globalAlpha=Math.min(.4,p.t/12);
      if(p.k==='tread'){const c=Math.cos(p.r),s=Math.sin(p.r);for(const w of [-.38,.38])seg(p.x-s*w-c*.25,p.y+c*w-s*.25,p.x-s*w+c*.25,p.y+c*w+s*.25,'#56646a',.17);}
      else circle(p.x,p.y,.09,'#56646a');}
    ctx.globalAlpha=1;
    for(const u of G.units)if(C.units[u.role].type!=='air'&&(u.x!==u.px||u.y!==u.py)&&Math.random()<dt*(C.units[u.role].type==='tank'?9:3)&&onScreen(u.x,u.y)&&!hidden(u)){const p=R.feet.get(),veh=C.units[u.role].type==='tank';p.k=veh?'tread':'';p.r=u.a;p.x=u.x+(veh?0:(Math.random()-.5)*.3);p.y=u.y+(veh?0:.2);p.t=veh?10:6;}
  }
  drawTraces();drawWalls();G.outposts.forEach(drawSite);drawSpecs();(G.posts||[]).forEach(drawPost);G.outposts.forEach(drawMood);drawCivs();drawPressure();drawCauldrons();drawWrecks();
  for(const o of G.outposts)if(o.owner>=0&&o.kind==='post'&&onScreen(o.x,o.y,4)){circle(o.x+1.5,o.y+1.1,.22,'#4a3a2e');flames(o.x+1.5,o.y+1.15,.28);}G.bases.forEach(drawBase);G.blds.forEach(drawBuilding);
  for(const u of G.units){
    ctx.globalAlpha=u.camo&&u.side===0?.55:1;
    drawUnit(u,alpha);ctx.globalAlpha=1;
    if(R.quality>1&&cam.z>=24&&C.units[u.role].type==='inf'&&!hidden(u)){const t=(R.t*.45+u.id*.137)%1;if(t<.4&&u.x===u.px&&onScreen(u.x,u.y))circle(u.x+Math.cos(u.a)*(.35+t*.6),u.y-.15-t*.4,.08+t*.25,`rgba(255,255,255,${.55*(1-t/.4)})`);}
  }
  for(const p of shellsFx.items)if(p.t>0){p.t-=dt*speedNow();const q=1-p.t/p.m,x=p.x+(p.x2-p.x)*q,y=p.y+(p.y2-p.y)*q-Math.sin(q*3.14)*2;circle(x,y,.14,'#1d252a');}
  for(const p of R.fx.items)if(p.t>0){
    p.t-=dt;const q=Math.max(0,p.t/p.m);
    if(p.k==='shot'){ctx.globalAlpha=q;seg(p.x,p.y,p.x2,p.y2,'#ffd978',.07);circle(p.x2,p.y2,.14,'#fff3c4');}
    else if(p.k==='flame'){ctx.globalAlpha=q*.85;seg(p.x,p.y,p.x2,p.y2,'#f08a3c',.35);circle(p.x2,p.y2,.45,'#ffb35c');}
    else if(p.k==='flank'){ctx.globalAlpha=Math.min(1,q*2);if(cam.z>=15)text(p.r>1.4?'в корму!':'в борт!',p.x,p.y-1.1-(1-q),.6,p.r>1.4?'#ff8a66':'#ffd34d');}
    else if(p.k==='hit'){ctx.globalAlpha=q*.5;circle(p.x,p.y,p.r,'#f4f8fa');}
    else{ctx.globalAlpha=q;circle(p.x,p.y,(p.r||1)*(1.2-q*.6),'#f2b56b');circle(p.x,p.y,(p.r||1)*(1.5-q),'#7d7a72aa');}
    ctx.globalAlpha=1;
  }
}
function drawSelection(){
  const thin=Math.max(.07,1.5/cam.z),k=(isNight()?WAR.nightSight:1);
  const ring=(x,y,r,c)=>{ctx.strokeStyle=c;ctx.lineWidth=thin;ctx.setLineDash([.8,.6]);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke();ctx.setLineDash([]);};
  const sight=u=>sightOf(u,u.side===0&&isNight()?Math.min(1,k+tv(0,'nightSight')):k);
  if(showSight){for(const u of G.units)if(u.side===0&&onScreen(u.x,u.y,30))ring(u.x,u.y,sight(u),'#9fd4f266');for(const o of G.outposts)if(o.owner===0&&onScreen(o.x,o.y,14))ring(o.x,o.y,11*k,'#9fd4f266');}
  else if(sel.units.size===1){const u=G.units.find(o=>sel.units.has(o.id));if(u)ring(u.x,u.y,sight(u),'#9fd4f2aa');}
  if(sel.obj?.kind==='bld'){const r=sel.obj.ref,st=chainStep(r);const rr=st?.radius||st?.rr||(r.type==='hospital'||r.type==='repair'?C.buildings[r.type].radius*(st?.reach||1):0);if(rr){ctx.strokeStyle='#ffd978';ctx.lineWidth=.14;ctx.setLineDash([.6,.45]);ctx.beginPath();ctx.arc(r.x,r.y,rr,0,7);ctx.stroke();ctx.setLineDash([]);}}
  for(const s of sel.objects()){const r=Math.max(s.r||1.2,10/cam.z);ctx.strokeStyle='#ffd978';ctx.lineWidth=thin*1.6;ctx.strokeRect(s.x-r,s.y-r,2*r,2*r);
    if(s.range){ctx.strokeStyle='#ffffff99';ctx.lineWidth=thin;ctx.beginPath();ctx.arc(s.x,s.y,s.range,0,7);ctx.stroke();}}
  if(sel.units.size){ctx.strokeStyle='#ffd978cc';ctx.lineWidth=thin;for(const u of G.units)if(sel.units.has(u.id)&&u.tx!==null){ctx.beginPath();ctx.arc(u.tx,u.ty,Math.max(.18,2/cam.z),0,7);ctx.stroke();}}
  /* цепочка приказов: пронумерованный маршрут, один на отряд */
  const shown=new Set();
  for(const u of G.units){
    if(!(u.task||u.queue)||!sel.units.has(u.id)||shown.has(u.gid))continue;shown.add(u.gid);
    const l=chainList(u);
    ctx.strokeStyle='#ffd978cc';ctx.lineWidth=Math.max(thin,2/cam.z);ctx.setLineDash([.5,.4]);ctx.beginPath();ctx.moveTo(u.x,u.y);for(const p of l)ctx.lineTo(p.x,p.y);if(u.loop&&l.length>1)ctx.lineTo(l[0].x,l[0].y);ctx.stroke();ctx.setLineDash([]);
    l.forEach((p,i)=>{if(l.findIndex(q=>Math.hypot(q.x-p.x,q.y-p.y)<.5)<i)return;
      const label=l.map((q,k)=>Math.hypot(q.x-p.x,q.y-p.y)<.5?(k+1)+STEP_ICON[q.a]:'').filter(Boolean).join(' '),r=Math.max(.5,11/cam.z),w=Math.max(r,label.length*r*.28);
      rect(p.x-w,p.y-r*2.1,w*2,r*1.3,'#08182ae0');text(label,p.x,p.y-r*1.15,r*.95,'#ffd978');circle(p.x,p.y,Math.max(.14,2.5/cam.z),'#ffd978');});
  }
  if(sel.place&&sel.place.tx!=null){const n=C.buildings[sel.place.type].size,bad=canPlace(0,sel.place.type,sel.place.tx,sel.place.ty);
    rect(sel.place.tx,sel.place.ty,n,n,bad?'#e0605566':'#7fd89366');ctx.strokeStyle=bad?'#e06055':'#7fd893';ctx.lineWidth=.12;ctx.strokeRect(sel.place.tx,sel.place.ty,n,n);
    const def=C.buildings[sel.place.type];if(def.tower){ctx.beginPath();ctx.lineWidth=.06;ctx.arc(sel.place.tx+.5,sel.place.ty+.5,def.range*mod(0,'range'),0,7);ctx.stroke();}}
}
